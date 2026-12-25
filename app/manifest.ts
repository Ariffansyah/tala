import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Tala: find the quiet seat",
    short_name: "Tala",
    description: "Live noise on a map of your library or lab.",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#07404f",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
