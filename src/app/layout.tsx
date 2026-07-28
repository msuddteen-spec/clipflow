import type { Metadata } from "next";
import { Noto_Sans_Thai } from "next/font/google";
import "./globals.css";
import { PrototypeProvider } from "@/providers/prototype-provider";
import { AppShell } from "@/components/clipflow-shell";

const notoThai = Noto_Sans_Thai({ subsets: ["thai"], variable: "--font-noto-thai", display: "swap" });

export const metadata: Metadata = {
  title: "ClipFlow — สร้างคลิป TikTok Shop",
  description: "ต้นแบบแพลตฟอร์มสร้างคลิปสำหรับ TikTok Shop",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="th" className={notoThai.variable}><body><PrototypeProvider><AppShell>{children}</AppShell></PrototypeProvider></body></html>;
}
