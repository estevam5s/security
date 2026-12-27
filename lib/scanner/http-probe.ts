/**
 * HTTP probe engine.
 * Tests live endpoints for common security misconfigurations.
 */

import { uuid } from "@/lib/uuid";
import type { Finding, ScanConfig } from "../types";

interface ProbeResult {
  check:     string;
  passed:    boolean;
  finding?:  Finding;
  detail:    string;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

async function safeFetch(
  url: string,
  opts: RequestInit = {},
  timeoutMs = 10000,
): Promise<Response | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...opts, signal: controller.signal });
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function baseUrl(raw: string): string {
  try {
    const u = new URL(raw);
    return `${u.protocol}//${u.host}`;
  } catch {
    return raw;
  }
}

// ── Probe checks ──────────────────────────────────────────────────────────────

async function checkSecurityHeaders(url: string): Promise<ProbeResult[]> {
  const res = await safeFetch(url);
  if (!res) return [{ check: "security-headers", passed: false, detail: "Could not reach target" }];

  const results: ProbeResult[] = [];
  const headers = res.headers;

  const required = [
    { header: "x-frame-options",        name: "X-Frame-Options",        severity: "medium" as const },
    { header: "x-content-type-options",  name: "X-Content-Type-Options", severity: "low"    as const },
    { header: "strict-transport-security", name: "HSTS",                severity: "medium" as const },
    { header: "content-security-policy", name: "Content-Security-Policy", severity: "medium" as const },
    { header: "referrer-policy",         name: "Referrer-Policy",        severity: "low"    as const },
    { header: "permissions-policy",      name: "Permissions-Policy",     severity: "low"    as const },
  ];

  for (const { header, name, severity } of required) {
    const val = headers.get(header);
    if (!val) {
      results.push({
        check:  `missing-${header}`,
        passed: false,
        detail: `Header ${name} is missing`,
        finding: {
          id:          uuid(),
          severity,
          category:    "Missing Security Header",
          title:       `Missing HTTP Security Header: ${name}`,
          description: `The response does not include the ${name} header, which reduces browser-side protection.`,
          remediation: `Add "${name}" to your server's response headers.`,
          owasp:       "A05:2021",
          cwe:         "CWE-16",
          cvss:        severity === "medium" ? 4.3 : 2.6,
          status:      "open",
          source:      "http",
        },
      });
    } else {
      results.push({ check: `header-${header}`, passed: true, detail: `${name}: ${val}` });
    }
  }

  // Check for CSP quality
  const csp = headers.get("content-security-policy") ?? "";
  if (csp.includes("unsafe-eval")) {
    results.push({
      check:  "csp-unsafe-eval",
      passed: false,
      detail: "CSP contains unsafe-eval",
      finding: {
        id:          uuid(),
        severity:    "medium",
        category:    "Weak Content Security Policy",
        title:       "CSP Allows unsafe-eval",
        description: "The Content-Security-Policy includes 'unsafe-eval', which allows JavaScript eval() and reduces XSS protection.",
        remediation: "Remove 'unsafe-eval' from script-src. Refactor code to avoid eval(), new Function(), and setTimeout with strings.",
        owasp:       "A05:2021",
        cwe:         "CWE-16",
        cvss:        5.4,
        status:      "open",
        source:      "http",
      },
    });
  }

  return results;
}

async function checkCors(url: string): Promise<ProbeResult[]> {
  const res = await safeFetch(url, {
    headers: { Origin: "https://evil-attacker.com" },
  });
  if (!res) return [];

  const acao = res.headers.get("access-control-allow-origin") ?? "";
  if (acao === "*" || acao === "https://evil-attacker.com") {
    return [{
      check:  "cors-wildcard",
      passed: false,
      detail: `CORS reflects attacker origin: ${acao}`,
      finding: {
        id:          uuid(),
        severity:    "high",
        category:    "CORS Misconfiguration",
        title:       "CORS Allows Arbitrary Origins",
        description: `The server returns Access-Control-Allow-Origin: ${acao}, allowing any origin to make cross-origin requests. Combined with credentials, this allows cross-site request forgery.`,
        remediation: "Specify explicit allowed origins. Never use * for endpoints that handle authenticated requests.",
        owasp:       "A05:2021",
        cwe:         "CWE-942",
        cvss:        7.5,
        status:      "open",
        source:      "http",
      },
    }];
  }

  return [{ check: "cors", passed: true, detail: `CORS origin: ${acao || "not set"}` }];
}

async function checkAuthBypass(baseUrl: string): Promise<ProbeResult[]> {
  const adminPaths = [
    "/api/admin/stats",
    "/api/admin/analytics",
    "/api/admin/database",
    "/admin",
    "/api/admin",
  ];
  const results: ProbeResult[] = [];

  for (const p of adminPaths) {
    const res = await safeFetch(baseUrl + p, { method: "GET" }, 5000);
    if (!res) continue;

    if (res.status === 200) {
      const body = await res.text().catch(() => "");
      const isJson = res.headers.get("content-type")?.includes("json");

      results.push({
        check:  `auth-bypass-${p}`,
        passed: false,
        detail: `${p} returned HTTP ${res.status} without authentication`,
        finding: {
          id:          uuid(),
          severity:    "critical",
          category:    "Broken Access Control",
          title:       `Unauthenticated Access to ${p}`,
          description: `The endpoint ${p} returned HTTP 200 without any authentication token or session cookie. Response size: ${body.length} bytes. ${isJson ? "JSON data was returned." : ""}`,
          remediation: "Require authentication and admin role verification for all /api/admin/* routes. Verify server-side session, not just client-side routing.",
          owasp:       "A01:2021",
          cwe:         "CWE-306",
          cvss:        9.8,
          status:      "open",
          source:      "http",
          references:  [baseUrl + p],
        },
      });
    } else {
      results.push({
        check:  `auth-bypass-${p}`,
        passed: true,
        detail: `${p} returned HTTP ${res.status} (protected)`,
      });
    }
  }

  return results;
}

async function checkRateLimiting(url: string): Promise<ProbeResult[]> {
  // Fire 20 rapid requests and check for 429
  const publicPaths = ["/api/contact", "/api/newsletter", "/api/ai/chat"];
  const results: ProbeResult[] = [];

  for (const p of publicPaths) {
    const endpoint = url + p;
    const promises = Array.from({ length: 15 }, () =>
      safeFetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "test@test.com", messages: [] }),
      }, 5000)
    );

    const responses = await Promise.all(promises);
    const codes = responses.filter(Boolean).map((r) => r!.status);
    const has429 = codes.includes(429);

    if (!has429 && codes.some((c) => c !== 404 && c !== 405)) {
      results.push({
        check:  `rate-limit-${p}`,
        passed: false,
        detail: `${p} did not return 429 after 15 rapid requests (codes: ${[...new Set(codes)].join(", ")})`,
        finding: {
          id:          uuid(),
          severity:    "medium",
          category:    "Denial of Service",
          title:       `No Rate Limiting on ${p}`,
          description: `Sent 15 rapid requests to ${p}. No 429 Too Many Requests was returned, suggesting rate limiting is absent or not enforced.`,
          remediation: "Implement IP-based rate limiting. For production, use Redis-backed rate limiting (e.g., Upstash) for consistency across instances.",
          owasp:       "A05:2021",
          cwe:         "CWE-770",
          cvss:        5.3,
          status:      "open",
          source:      "http",
        },
      });
    } else {
      results.push({ check: `rate-limit-${p}`, passed: true, detail: `Rate limiting active (429 received or endpoint not found)` });
    }
  }

  return results;
}

async function checkErrorDisclosure(url: string): Promise<ProbeResult[]> {
  const res = await safeFetch(`${url}/api/admin/database`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sql: "INVALID SQL STATEMENT --" }),
  }, 5000);

  if (!res) return [];

  const body = await res.text().catch(() => "");
  const sensitivePatterns = [
    /at\s+\w+\s+\(.*\.js:\d+/,           // stack trace
    /SyntaxError|TypeError|ReferenceError/, // JS errors
    /pg_|postgresql|supabase|prisma/i,      // DB stack
    /ENOENT|EACCES|EPERM/,                 // filesystem
  ];

  for (const pattern of sensitivePatterns) {
    if (pattern.test(body)) {
      return [{
        check:  "error-disclosure",
        passed: false,
        detail: `Error response contains sensitive stack information`,
        finding: {
          id:          uuid(),
          severity:    "low",
          category:    "Information Disclosure",
          title:       "Internal Error Details Exposed in API Response",
          description: "Error responses contain internal details such as stack traces, file paths, or database error messages that help attackers understand the application internals.",
          remediation: "Catch errors server-side, log them internally, and return only generic error messages to clients.",
          owasp:       "A05:2021",
          cwe:         "CWE-209",
          cvss:        3.7,
          status:      "open",
          source:      "http",
        },
      }];
    }
  }

  return [{ check: "error-disclosure", passed: true, detail: "No sensitive error details in response" }];
}

// ── Main probe runner ─────────────────────────────────────────────────────────

export async function probeHttp(
  config:    ScanConfig,
  onFinding: (f: Finding) => void,
  onLog:     (msg: string) => void,
): Promise<{ endpointsTested: number; findings: Finding[] }> {
  const url = config.targetUrl;
  if (!url) return { endpointsTested: 0, findings: [] };

  const base = baseUrl(url);
  const allFindings: Finding[] = [];
  let endpointsTested = 0;

  const suites = [
    { name: "security headers",  fn: () => checkSecurityHeaders(base) },
    { name: "CORS policy",       fn: () => checkCors(base) },
    { name: "auth bypass",       fn: () => checkAuthBypass(base) },
    { name: "rate limiting",     fn: () => checkRateLimiting(base) },
    { name: "error disclosure",  fn: () => checkErrorDisclosure(base) },
  ];

  for (const suite of suites) {
    onLog(`[http] Running probe: ${suite.name}...`);
    try {
      const results = await suite.fn();
      endpointsTested += results.length;
      for (const r of results) {
        if (r.finding) {
          allFindings.push(r.finding);
          onFinding(r.finding);
          onLog(`[http] FAIL ${r.check}: ${r.detail}`);
        } else {
          onLog(`[http] PASS ${r.check}: ${r.detail}`);
        }
      }
    } catch (err) {
      onLog(`[http] Error in ${suite.name}: ${String(err)}`);
    }
  }

  onLog(`[http] Probed ${endpointsTested} checks, found ${allFindings.length} issues.`);
  return { endpointsTested, findings: allFindings };
}
