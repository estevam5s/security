/**
 * Vulnerability pattern definitions for static analysis.
 * Each pattern maps to a Finding template.
 */

import type { Severity } from "../types";

export interface VulnPattern {
  id:          string;
  regex:       RegExp;
  severity:    Severity;
  category:    string;
  title:       string;
  description: string;
  remediation: string;
  owasp:       string;
  cwe:         string;
  cvss:        number;
  /** File extensions to apply this pattern to (undefined = all) */
  extensions?: string[];
  /** Skip if this regex matches too (reduce false positives) */
  skipIf?:     RegExp;
}

export const PATTERNS: VulnPattern[] = [
  // ── Injection ───────────────────────────────────────────────────────────────
  {
    id:          "sqli-template-literal",
    regex:       /`[^`]*\$\{[^}]+\}[^`]*`[\s\S]{0,200}(?:WHERE|FROM|SELECT|INSERT|UPDATE|DELETE|DROP|TRUNCATE)/gi,
    severity:    "critical",
    category:    "SQL Injection",
    title:       "SQL Injection via Template Literal",
    description: "User-controlled data interpolated directly into a SQL query string using a template literal. An attacker can inject arbitrary SQL.",
    remediation:  "Use parameterized queries or an ORM with prepared statements. Never interpolate user input into SQL strings.",
    owasp:       "A03:2021",
    cwe:         "CWE-89",
    cvss:        9.8,
    extensions:  [".ts", ".tsx", ".js", ".jsx"],
  },
  {
    id:          "sqli-string-concat",
    regex:       /(?:query|sql|rawQuery)\s*[+=]\s*["'][^"']*["']\s*\+\s*(?:req|request|params|body|query|user)/gi,
    severity:    "critical",
    category:    "SQL Injection",
    title:       "SQL Injection via String Concatenation",
    description: "User input concatenated into a SQL query without sanitization.",
    remediation:  "Replace with parameterized queries or ORM methods.",
    owasp:       "A03:2021",
    cwe:         "CWE-89",
    cvss:        9.8,
    extensions:  [".ts", ".tsx", ".js", ".jsx"],
  },

  // ── XSS ─────────────────────────────────────────────────────────────────────
  {
    id:          "xss-inner-html",
    regex:       /innerHTML\s*=\s*(?!["'`][^$])/g,
    severity:    "high",
    category:    "Cross-Site Scripting (XSS)",
    title:       "Potential XSS via innerHTML Assignment",
    description:  "Assigning dynamic data to innerHTML can lead to XSS if the data contains unsanitized user input.",
    remediation:  "Use textContent instead of innerHTML, or sanitize with DOMPurify before assignment.",
    owasp:       "A03:2021",
    cwe:         "CWE-79",
    cvss:        7.4,
    extensions:  [".ts", ".tsx", ".js", ".jsx"],
  },
  {
    id:          "xss-dangerous-html",
    regex:       /dangerouslySetInnerHTML\s*=\s*\{\s*\{\s*__html\s*:/g,
    severity:    "medium",
    category:    "Cross-Site Scripting (XSS)",
    title:       "dangerouslySetInnerHTML Usage",
    description:  "Using dangerouslySetInnerHTML with unsanitized data enables XSS. Verify the value is statically defined or sanitized.",
    remediation:  "Ensure the __html value is sanitized with DOMPurify or is a compile-time constant. Never use with user input.",
    owasp:       "A03:2021",
    cwe:         "CWE-79",
    cvss:        5.4,
    extensions:  [".tsx", ".jsx"],
  },
  {
    id:          "xss-html-template-interpolation",
    regex:       /`[\s\S]*?\$\{(?:req|request|body|params|query|user|data)\.[^}]+\}[\s\S]*?`/g,
    severity:    "high",
    category:    "HTML Injection / XSS",
    title:       "User Data Interpolated Into HTML Template",
    description:  "User-controlled data is embedded in an HTML string without HTML escaping. An attacker can inject arbitrary HTML/script tags.",
    remediation:  "Escape all user data with an escapeHtml() function before HTML interpolation: replace &, <, >, \", '.",
    owasp:       "A03:2021",
    cwe:         "CWE-116",
    cvss:        7.3,
    extensions:  [".ts", ".tsx", ".js", ".jsx"],
  },

  // ── Hardcoded Secrets ───────────────────────────────────────────────────────
  {
    id:          "hardcoded-api-key",
    regex:       /(?:api[_-]?key|apikey|secret[_-]?key|private[_-]?key)\s*[:=]\s*["'][A-Za-z0-9_\-/.+]{20,}["']/gi,
    severity:    "critical",
    category:    "Hardcoded Secret",
    title:       "Hardcoded API Key",
    description:  "A potential API key or secret is hardcoded in source code. If committed to version control, this exposes credentials to anyone with repository access.",
    remediation:  "Move to environment variables (.env.local). Add .env to .gitignore. Rotate the exposed key immediately.",
    owasp:       "A02:2021",
    cwe:         "CWE-798",
    cvss:        9.1,
    skipIf:      /process\.env\.|example|placeholder|your[_-]|<|xxx/i,
  },
  {
    id:          "hardcoded-password",
    regex:       /(?:password|passwd|pwd)\s*[:=]\s*["'][^"']{6,}["']/gi,
    severity:    "critical",
    category:    "Hardcoded Secret",
    title:       "Hardcoded Password",
    description:  "A plaintext password is hardcoded in source code.",
    remediation:  "Use environment variables. Never commit passwords to source control.",
    owasp:       "A02:2021",
    cwe:         "CWE-259",
    cvss:        9.1,
    skipIf:      /example|placeholder|test|dummy|fake|mock|your[_-]|<|xxx|hash\(/i,
  },

  // ── Auth / Access Control ───────────────────────────────────────────────────
  {
    id:          "auth-bypass-skip",
    regex:       /\/\/\s*(?:TODO|FIXME|HACK|TEMP)\s*.*(?:auth|check|verify|validate|protect)/gi,
    severity:    "high",
    category:    "Broken Access Control",
    title:       "Commented Auth Check (TODO/FIXME)",
    description:  "A TODO/FIXME comment indicates an auth or validation check that was intentionally skipped or deferred.",
    remediation:  "Implement the auth check before deploying to production.",
    owasp:       "A01:2021",
    cwe:         "CWE-306",
    cvss:        7.5,
  },
  {
    id:          "jwt-none-alg",
    regex:       /(?:alg|algorithm)\s*[:=]\s*["']none["']/gi,
    severity:    "critical",
    category:    "JWT Security",
    title:       "JWT 'none' Algorithm Accepted",
    description:  "The JWT 'none' algorithm disables signature verification, allowing tokens to be forged.",
    remediation:  "Explicitly reject tokens with alg=none. Use a strong algorithm like RS256 or ES256.",
    owasp:       "A07:2021",
    cwe:         "CWE-347",
    cvss:        9.8,
  },
  {
    id:          "no-rate-limit",
    regex:       /export\s+async\s+function\s+(?:POST|GET|PUT|DELETE|PATCH)\s*\((?![\s\S]{0,200}(?:rateLimit|isRateLimited|rateLimiter|throttle|limit))/g,
    severity:    "medium",
    category:    "Denial of Service",
    title:       "API Handler Without Rate Limiting",
    description:  "This API handler does not appear to implement rate limiting. Public endpoints without rate limiting are vulnerable to abuse and DoS.",
    remediation:  "Add rate limiting per IP using a sliding window. Consider Upstash Redis for multi-instance deployments.",
    owasp:       "A05:2021",
    cwe:         "CWE-770",
    cvss:        5.3,
    extensions:  [".ts", ".tsx"],
  },

  // ── SSRF ────────────────────────────────────────────────────────────────────
  {
    id:          "ssrf-fetch-user-input",
    regex:       /fetch\s*\(\s*(?:req|request|body|params|query|searchParams)\./g,
    severity:    "high",
    category:    "SSRF",
    title:       "SSRF: fetch() Called with User-Controlled URL",
    description:  "The URL passed to fetch() appears to come from user input. An attacker can use this to probe internal services.",
    remediation:  "Validate the URL against an allowlist of permitted hosts/prefixes before fetching. Block requests to 169.254.169.254 and private IP ranges.",
    owasp:       "A10:2021",
    cwe:         "CWE-918",
    cvss:        8.6,
    extensions:  [".ts", ".tsx", ".js"],
  },
  {
    id:          "ssrf-url-construction",
    regex:       /new\s+URL\s*\(\s*(?:req|request|body|params|query|searchParams)\./g,
    severity:    "high",
    category:    "SSRF",
    title:       "SSRF: URL Constructed from User Input",
    description:  "A URL object is constructed using user-supplied input, which could lead to SSRF.",
    remediation:  "Validate and sanitize the URL. Use an allowlist of permitted hosts.",
    owasp:       "A10:2021",
    cwe:         "CWE-918",
    cvss:        7.5,
  },

  // ── Path Traversal ──────────────────────────────────────────────────────────
  {
    id:          "path-traversal",
    regex:       /(?:readFile|readFileSync|createReadStream|writeFile|writeFileSync)\s*\([^)]*(?:req|request|params|query|body)\.[^)]+/g,
    severity:    "high",
    category:    "Path Traversal",
    title:       "Path Traversal via User-Controlled Filename",
    description:  "A file operation uses a path derived from user input without sanitization, allowing directory traversal (../../etc/passwd).",
    remediation:  "Use path.resolve() and verify the resolved path starts with the expected base directory. Use path.basename() for filename-only inputs.",
    owasp:       "A01:2021",
    cwe:         "CWE-22",
    cvss:        8.6,
    extensions:  [".ts", ".tsx", ".js"],
  },

  // ── Command Injection ───────────────────────────────────────────────────────
  {
    id:          "command-injection",
    regex:       /(?:exec|execSync|spawn|spawnSync|execFile)\s*\([^)]*(?:req|request|params|query|body|user)\./g,
    severity:    "critical",
    category:    "Command Injection",
    title:       "Command Injection via User Input",
    description:  "A shell command is constructed using user-controlled data. An attacker can execute arbitrary OS commands.",
    remediation:  "Never pass user input to shell commands. Use execFile with separate arguments array. Validate and allowlist any inputs.",
    owasp:       "A03:2021",
    cwe:         "CWE-78",
    cvss:        9.8,
  },

  // ── Crypto ──────────────────────────────────────────────────────────────────
  {
    id:          "weak-hash-md5",
    regex:       /(?:createHash|md5)\s*\(\s*["']md5["']/gi,
    severity:    "medium",
    category:    "Weak Cryptography",
    title:       "MD5 Hash Usage",
    description:  "MD5 is a broken cryptographic hash function. Do not use it for passwords or security-sensitive operations.",
    remediation:  "Use SHA-256 or SHA-3 for general hashing. Use bcrypt, scrypt, or Argon2 for password hashing.",
    owasp:       "A02:2021",
    cwe:         "CWE-327",
    cvss:        5.9,
  },
  {
    id:          "weak-hash-sha1",
    regex:       /createHash\s*\(\s*["']sha1["']/gi,
    severity:    "medium",
    category:    "Weak Cryptography",
    title:       "SHA-1 Hash Usage",
    description:  "SHA-1 is considered weak for security purposes and has known collision attacks.",
    remediation:  "Use SHA-256 or stronger.",
    owasp:       "A02:2021",
    cwe:         "CWE-327",
    cvss:        4.0,
  },

  // ── Information Disclosure ──────────────────────────────────────────────────
  {
    id:          "error-message-disclosure",
    regex:       /(?:return|res\.json|NextResponse\.json)\s*\(\s*\{[^}]*error\s*:\s*(?:err|error|e)\s*\.\s*message/g,
    severity:    "low",
    category:    "Information Disclosure",
    title:       "Stack Trace / Error Message Exposed to Client",
    description:  "The raw error.message is returned to the client, which may reveal internal paths, library versions, or database schema details.",
    remediation:  "Log the full error server-side. Return a generic error message to the client.",
    owasp:       "A05:2021",
    cwe:         "CWE-209",
    cvss:        3.7,
  },

  // ── CORS ─────────────────────────────────────────────────────────────────────
  {
    id:          "cors-wildcard",
    regex:       /Access-Control-Allow-Origin['":\s]*[*]/g,
    severity:    "medium",
    category:    "CORS Misconfiguration",
    title:       "Wildcard CORS Origin",
    description:  "Using Access-Control-Allow-Origin: * allows any origin to make cross-origin requests to this endpoint.",
    remediation:  "Specify an explicit list of allowed origins instead of using a wildcard.",
    owasp:       "A05:2021",
    cwe:         "CWE-942",
    cvss:        5.4,
  },

  // ── Open Redirect ───────────────────────────────────────────────────────────
  {
    id:          "open-redirect",
    regex:       /(?:redirect|location)\s*\(\s*(?:req|request|params|query|body|searchParams)\./gi,
    severity:    "medium",
    category:    "Open Redirect",
    title:       "Open Redirect via User Input",
    description:  "A redirect URL is constructed from user input without validation, allowing phishing attacks.",
    remediation:  "Validate redirect URLs against an allowlist. Use relative paths or verify the host matches your domain.",
    owasp:       "A01:2021",
    cwe:         "CWE-601",
    cvss:        4.7,
  },
];
