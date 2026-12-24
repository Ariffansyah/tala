import type { Metadata, Viewport } from "next";
import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import { Newsreader } from "next/font/google";
import "./globals.css";

const title = Newsreader({ subsets: ["latin"], axes: ["opsz"], variable: "--font-title" });

export const metadata: Metadata = {
  title: "Tala: find the quiet seat",
  description:
    "Live noise on a map of your library or lab. Spare phones do the listening, and no audio ever leaves them.",
};

export const viewport: Viewport = {
  themeColor: "#3a1c31",
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

const DISPLAY_SCRIPT = `(function(d,m){var t,s;try{t=localStorage.getItem("tala-theme");s=localStorage.getItem("tala-motion")}catch(e){}d.theme=t||(m("(prefers-color-scheme: dark)").matches?"dark":"light");d.motion=s||(m("(prefers-reduced-motion: reduce)").matches?"still":"moving")})(document.documentElement.dataset,matchMedia)`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${GeistSans.variable} ${GeistMono.variable} ${title.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: DISPLAY_SCRIPT }} />
      </head>
      <body className="min-h-dvh bg-paper font-sans text-ink antialiased">{children}</body>
    </html>
  );
}
