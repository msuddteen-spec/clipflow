import type { Metadata, Viewport } from "next";
import { Noto_Sans_Thai } from "next/font/google";
import "./globals.css";
import { PrototypeProvider } from "@/providers/prototype-provider";
import { AppShell } from "@/components/clipflow-shell";

const notoThai = Noto_Sans_Thai({ subsets: ["thai"], variable: "--font-noto-thai", display: "swap" });

export const metadata: Metadata = {
  title: "ClipFlow — สร้างคลิป TikTok Shop",
  description: "ต้นแบบแพลตฟอร์มสร้างคลิปสำหรับ TikTok Shop",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [{ url: "/icons/clipflow-mark.svg", type: "image/svg+xml" }],
    apple: [{ url: "/icons/clipflow-mark.svg", type: "image/svg+xml" }],
  },
  appleWebApp: {
    capable: true,
    title: "ClipFlow",
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#f7f5ff",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="th" className={notoThai.variable}><body><PrototypeProvider><AppShell>{children}</AppShell></PrototypeProvider></body></html>;
}
