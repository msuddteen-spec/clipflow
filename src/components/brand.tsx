/* eslint-disable @next/next/no-img-element */
import { Play } from "lucide-react";

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <div className={compact ? "brand brand-compact" : "brand"}>
      <span className="brand-mark" aria-hidden="true"><Play size={18} fill="currentColor" /></span>
      <span className="brand-word">ClipFlow</span>
    </div>
  );
}

export function Avatar({ size = "md", src, name = "ผู้ใช้" }: { size?: "sm" | "md" | "lg"; src?: string; name?: string }) {
  return <div className={`avatar avatar-${size}`} aria-label={name}>{src ? <img src={src} alt="" /> : name.slice(0, 1)}</div>;
}
