import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "گزارش‌یار | Report Desk",
    short_name: "گزارش‌یار",
    description: "Academic attendance and weekly reports",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f9faf9",
    theme_color: "#075354",
    icons: [
      { src: "/app-icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/app-icon-512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/app-icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
