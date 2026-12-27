import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        bg: {
          DEFAULT: "#050a0e",
          surface: "#0d1117",
          elevated: "#161b22",
          border: "#21262d",
        },
        cyber: {
          green:  "#00ff88",
          blue:   "#0ea5e9",
          purple: "#a855f7",
        },
        severity: {
          critical: "#ff2d55",
          high:     "#ff6b00",
          medium:   "#f59e0b",
          low:      "#3b82f6",
          info:     "#6b7280",
        },
      },
      fontFamily: {
        mono: ["JetBrains Mono", "Fira Code", "ui-monospace", "monospace"],
        sans: ["Inter", "system-ui", "sans-serif"],
      },
      animation: {
        "pulse-green": "pulse-green 2s ease-in-out infinite",
        "scan-line":   "scan-line 3s linear infinite",
        "glow":        "glow 2s ease-in-out infinite alternate",
        "typing":      "typing 1s steps(40, end)",
      },
      keyframes: {
        "pulse-green": {
          "0%, 100%": { boxShadow: "0 0 0 0 rgba(0,255,136,0.4)" },
          "50%":       { boxShadow: "0 0 0 8px rgba(0,255,136,0)" },
        },
        "scan-line": {
          "0%":   { transform: "translateY(-100%)" },
          "100%": { transform: "translateY(100vh)" },
        },
        "glow": {
          from: { textShadow: "0 0 10px #00ff88, 0 0 20px #00ff88" },
          to:   { textShadow: "0 0 20px #00ff88, 0 0 40px #00ff88, 0 0 60px #00ff88" },
        },
        "typing": {
          from: { width: "0" },
          to:   { width: "100%" },
        },
      },
      boxShadow: {
        "cyber-green":  "0 0 20px rgba(0,255,136,0.3)",
        "cyber-red":    "0 0 20px rgba(255,45,85,0.3)",
        "cyber-blue":   "0 0 20px rgba(14,165,233,0.3)",
      },
    },
  },
  plugins: [],
};

export default config;
