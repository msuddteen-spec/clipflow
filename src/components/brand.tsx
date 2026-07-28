import { Play } from "lucide-react";

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <div className={compact ? "brand brand-compact" : "brand"}>
      <span className="brand-mark" aria-hidden="true"><Play size={18} fill="currentColor" /></span>
      <span className="brand-word">ClipFlow</span>
    </div>
  );
}

export function Avatar({ size = "md" }: { size?: "sm" | "md" | "lg" }) {
  return <div className={`avatar avatar-${size}`} aria-label="มายด์">ม</div>;
}
