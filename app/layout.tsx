import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title:       "CyberGuard AI — Security Scanner",
  description: "Advanced AI-powered security scanner with Shannon integration",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className="dark">
      <body className="scan-overlay">
        {children}
      </body>
    </html>
  );
}
