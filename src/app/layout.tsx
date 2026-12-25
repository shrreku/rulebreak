import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { RuleBreakConvexProvider } from "@/lib/convexClient";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "RuleBreak — Live Pricing, Promo & Policy Loophole Prover",
  description:
    "Paste any pricing page, promo terms, carrier rate card, or SLA URL. Compiles rules with exact verbatim citations, proves money-losing loopholes via Z3 SMT, and auto-patches with an UNSAT proof.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable}`}>
      <body className="min-h-screen antialiased">
        <RuleBreakConvexProvider>{children}</RuleBreakConvexProvider>
      </body>
    </html>
  );
}
