import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "ClipFlow — สร้างคลิป TikTok Shop",
    short_name: "ClipFlow",
    description: "สร้าง Storyboard และคลิปสำหรับ TikTok Shop ได้ง่ายขึ้น",
    id: "/",
    start_url: "/home",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f7f5ff",
    theme_color: "#f7f5ff",
    lang: "th",
    icons: [
      { src: "/icons/clipflow-mark.svg", sizes: "192x192", type: "image/svg+xml", purpose: "maskable" },
      { src: "/icons/clipflow-mark.svg", sizes: "512x512", type: "image/svg+xml", purpose: "maskable" },
    ],
  };
}
