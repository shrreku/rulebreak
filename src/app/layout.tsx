import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans, IBM_Plex_Serif } from "next/font/google";
import "./globals.css";
import { RuleBreakConvexProvider } from "@/lib/convexClient";

// Sans runs the interface, serif is reserved for quoted policy text,
// mono for values that came out of the solver.
const plexSans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-plex-sans",
  display: "swap",
});

const plexSerif = IBM_Plex_Serif({
  subsets: ["latin"],
  weight: ["400", "600"],
  variable: "--font-plex-serif",
  display: "swap",
});

const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-plex-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "RuleBreak: find the order that breaks your pricing policy",
  description:
    "Paste a pricing page, promo terms, carrier rate card, or SLA URL. RuleBreak cites each rule character for character, uses Z3 to prove which order loses money, then patches the policy and proves the fix.",
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${plexSans.variable} ${plexSerif.variable} ${plexMono.variable}`}
    >
      <body className="min-h-screen">
        <RuleBreakConvexProvider>{children}</RuleBreakConvexProvider>
      </body>
    </html>
  );
}
