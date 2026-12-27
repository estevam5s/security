# CyberGuard AI

> Advanced AI-powered security scanner with [Shannon](https://github.com/KeygraphHQ/shannon) integration.  
> Analyzes Next.js / Node.js projects for vulnerabilities and generates professional security reports.

## Stack

- **Frontend:** Next.js 15 App Router · TypeScript · Tailwind CSS (dark cyber design system)
- **Backend:** Next.js API Routes · Server-Sent Events (real-time streaming)
- **AI:** Claude Sonnet via Anthropic SDK
- **Security:** Shannon CLI (KeygraphHQ) + Static analysis + HTTP probing
- **Storage:** JSON file store (zero external dependencies)

## Scanner Modules

| Module | What it does |
|---|---|
| **Static Analysis** | Scans source files for 15+ patterns: SQLi, XSS, hardcoded secrets, SSRF, path traversal, command injection, weak crypto... |
| **HTTP Probe** | Tests live endpoints: auth bypass, CORS, security headers, rate limiting, error disclosure |
| **Claude AI** | Semantic analysis of auth config, API routes, and attack chains using Claude Sonnet |
| **Shannon** | Deep security scan via [KeygraphHQ/shannon](https://github.com/KeygraphHQ/shannon) (requires installation) |

## Quick Start

```bash
# 1. Install dependencies
cd security
npm install

# 2. Configure environment
cp .env.example .env.local
# Edit .env.local — add your ANTHROPIC_API_KEY

# 3. (Optional) Install Shannon for deep scanning
npm install -g @keygraphy/shannon

# 4. Run the dev server
npm run dev
# → http://localhost:3001
```

## Environment Variables

```bash
ANTHROPIC_API_KEY=sk-ant-...        # Required for AI analysis and Shannon
SHANNON_BIN=shannon                 # Path to Shannon binary (default: shannon)
DATA_DIR=./.data                    # Where scan data is stored
```

## Usage

1. Open `http://localhost:3001`
2. Click **New Scan**
3. Choose target: local project path or remote URL
4. Select analysis modules (Static / HTTP / AI / Shannon)
5. Launch — watch real-time progress in the terminal log
6. View findings by severity, filter by source, export Markdown report

## Architecture

```
security/
├── app/
│   ├── page.tsx              ← Dashboard
│   ├── scans/
│   │   ├── page.tsx          ← Scan list
│   │   ├── new/page.tsx      ← New scan form
│   │   └── [id]/page.tsx     ← Live scan + report viewer
│   └── api/
│       ├── scans/            ← CRUD API
│       └── stream/[id]/      ← SSE real-time events
├── lib/
│   ├── scanner/
│   │   ├── index.ts          ← Orchestrator
│   │   ├── patterns.ts       ← Vulnerability patterns
│   │   ├── static-analyzer.ts
│   │   ├── http-probe.ts
│   │   ├── ai-analyzer.ts    ← Claude integration
│   │   └── shannon.ts        ← Shannon CLI integration
│   ├── db.ts                 ← JSON file store
│   ├── report-generator.ts   ← Markdown report
│   └── types.ts
└── components/
    ├── terminal-log.tsx      ← Real-time log viewer
    ├── finding-card.tsx      ← Expandable vulnerability card
    ├── scan-progress.tsx     ← Phase progress bar
    └── ui/severity-badge.tsx
```

## Shannon Integration

Shannon ([KeygraphHQ/shannon](https://github.com/KeygraphHQ/shannon)) is a Claude Code-based security scanner. CyberGuard AI integrates with it automatically if installed.

```bash
# Install Shannon
npm install -g @keygraphy/shannon

# Shannon uses the same ANTHROPIC_API_KEY
# It will be detected automatically by CyberGuard AI
```

If Shannon is not installed, CyberGuard falls back to its built-in static + AI analysis.

## Report Output

Each scan generates a Markdown report with:
- Risk score (0–100) and security grade (A–F)  
- All findings grouped by severity (Critical → Info)
- CVSS 3.1 scores, OWASP category, CWE reference
- Vulnerable code snippets and remediation guidance
- Attack chain analysis (AI-generated)
- Actionable recommendations checklist

Export via **Download Report** button or `GET /api/scans/:id`.
