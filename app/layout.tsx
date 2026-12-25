import type { Metadata, Viewport } from "next";
import { Schibsted_Grotesk } from "next/font/google";
import { DisplayScript } from "@/components/DisplayScript";
import "./globals.css";

const grotesk = Schibsted_Grotesk({ subsets: ["latin"], variable: "--font-grotesk" });

export const metadata: Metadata = {
  title: "Tala: find the quiet seat",
  description:
    "Live noise on a map of your library or lab. Spare phones do the listening, and no audio ever leaves them.",
};

export const viewport: Viewport = {
  themeColor: "#07404f",
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={grotesk.variable} suppressHydrationWarning>
      <head>
        <DisplayScript />
      </head>
      <body className="min-h-dvh bg-paper font-sans text-ink antialiased">{children}</body>
    </html>
  );
}
