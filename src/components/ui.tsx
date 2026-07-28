import * as React from "react";
import { cn } from "@/lib/utils";
import { Check, Clipboard, Play } from "lucide-react";

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "outline" | "soft" | "danger";
  size?: "sm" | "md" | "lg" | "icon";
};

export function Button({ className, variant = "primary", size = "md", ...props }: ButtonProps) {
  return (
    <button
      className={cn("button", `button-${variant}`, `button-${size}`, className)}
      {...props}
    />
  );
}

export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("surface-card", className)} {...props} />;
}

export function Badge({
  children,
  className,
  tone = "neutral",
}: {
  children: React.ReactNode;
  className?: string;
  tone?: "neutral" | "coral" | "green" | "lavender" | "blue";
}) {
  return <span className={cn("badge", `badge-${tone}`, className)}>{children}</span>;
}

export function ProgressBar({ value, color = "coral" }: { value: number; color?: "coral" | "lavender" | "green" }) {
  return (
    <div className="progress-track" aria-label={`${value}%`}>
      <div className={cn("progress-value", `progress-${color}`)} style={{ width: `${value}%` }} />
    </div>
  );
}

export function Divider({ className }: { className?: string }) {
  return <div className={cn("divider", className)} />;
}

export function Modal({
  open,
  title,
  description,
  children,
  onClose,
}: {
  open: boolean;
  title: string;
  description?: string;
  children: React.ReactNode;
  onClose: () => void;
}) {
  if (!open) return null;
  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
      <div className="modal-panel" role="dialog" aria-modal="true" onMouseDown={(event) => event.stopPropagation()}>
        <div className="modal-heading">
          <div>
            <h2>{title}</h2>
            {description ? <p>{description}</p> : null}
          </div>
          <button className="icon-button" onClick={onClose} aria-label="ปิด">
            <span aria-hidden="true">×</span>
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function EmptyState({ title, description, action }: { title: string; description: string; action?: React.ReactNode }) {
  return (
    <div className="empty-state">
      <div className="empty-icon">✦</div>
      <h3>{title}</h3>
      <p>{description}</p>
      {action}
    </div>
  );
}

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...props }, ref) { return <input ref={ref} className={cn("cf-input", className)} {...props} />; });
export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea({ className, ...props }, ref) { return <textarea ref={ref} className={cn("cf-textarea", className)} {...props} />; });
export function Label({ children, htmlFor, className }: { children: React.ReactNode; htmlFor?: string; className?: string }) { return <label htmlFor={htmlFor} className={cn("cf-label", className)}>{children}</label>; }
export function Separator({ className }: { className?: string }) { return <div className={cn("divider", className)} role="separator" />; }
export function Progress({ value, color = "lavender" }: { value: number; color?: "coral" | "lavender" | "green" }) { return <ProgressBar value={value} color={color} />; }
export function StatusBadge({ status, children }: { status: "success" | "warning" | "error" | "info" | "neutral"; children: React.ReactNode }) { return <Badge tone={status === "success" ? "green" : status === "warning" ? "coral" : status === "info" ? "blue" : status === "error" ? "coral" : "neutral"}>{children}</Badge>; }
export function Skeleton({ className }: { className?: string }) { return <div className={cn("skeleton", className)} aria-hidden="true" />; }
export function Alert({ children, tone = "info" }: { children: React.ReactNode; tone?: "info" | "warning" | "error" | "success" }) { return <div className={cn("cf-alert", `cf-alert-${tone}`)} role="status">{children}</div>; }
export function CopyButton({ value, label = "คัดลอก" }: { value: string; label?: string }) { const [copied, setCopied] = React.useState(false); const copy = async () => { await navigator.clipboard?.writeText(value); setCopied(true); window.setTimeout(() => setCopied(false), 1400); }; return <Button variant="outline" size="sm" onClick={copy}>{copied ? <><Check size={14} /> คัดลอกแล้ว</> : <><Clipboard size={14} /> {label}</>}</Button>; }
export function StepProgress({ current, total }: { current: number; total: number }) { return <div className="cf-step-progress">{Array.from({ length: total }).map((_, index) => <span key={index} className={index < current ? "active" : ""} />)}<small>{current} / {total}</small></div>; }
export function Switch({ checked, onCheckedChange }: { checked: boolean; onCheckedChange: (checked: boolean) => void }) { return <button type="button" role="switch" aria-checked={checked} className={cn("cf-switch", checked && "cf-switch-on")} onClick={() => onCheckedChange(!checked)}><span /></button>; }
export function Checkbox({ checked, onCheckedChange }: { checked: boolean; onCheckedChange: () => void }) { return <button type="button" role="checkbox" aria-checked={checked} className={cn("cf-checkbox", checked && "cf-checkbox-checked")} onClick={onCheckedChange}>{checked ? <Check size={13} /> : null}</button>; }
export function LoadingState({ label = "กำลังโหลดข้อมูล" }: { label?: string }) { return <div className="cf-state-card"><div className="loading-dots"><i /><i /><i /></div><strong>{label}</strong><small>ใช้เวลาอีกสักครู่นะคะ</small></div>; }
export function ErrorState({ title = "มีบางอย่างผิดพลาด", description = "ลองอีกครั้งหรือกลับไปตรวจข้อมูลก่อนนะคะ", action }: { title?: string; description?: string; action?: React.ReactNode }) { return <div className="cf-state-card cf-error-state"><div className="cf-state-icon">!</div><strong>{title}</strong><small>{description}</small>{action}</div>; }
export function VideoPreviewPlaceholder({ label = "ตัวอย่างวิดีโอ", tone = "lavender" }: { label?: string; tone?: string }) { return <div className={`cf-video-placeholder cf-tone-${tone}`}><span className="cf-video-play"><Play size={20} fill="currentColor" /></span><span>{label}</span><small>9:16 · 720p</small></div>; }
