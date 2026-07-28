"use client";

import { MoreHorizontal } from "lucide-react";
import { useEffect, useRef, useState } from "react";

export function ClipFlowMenu({ label, items }: { label: string; items: Array<{ label: string; onSelect?: () => void; danger?: boolean }> }) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  useEffect(() => { if (!open) return; const closeOnOutsideClick = (event: PointerEvent) => { if (!menuRef.current?.contains(event.target as Node)) setOpen(false); }; document.addEventListener("pointerdown", closeOnOutsideClick); return () => document.removeEventListener("pointerdown", closeOnOutsideClick); }, [open]);
  return <div ref={menuRef} className="cf-dropdown-menu" onClick={(event) => event.stopPropagation()}><button type="button" className="icon-button" aria-label={label} aria-expanded={open} onClick={() => setOpen((value) => !value)}><MoreHorizontal size={17} /></button>{open ? <div className="cf-dropdown-panel" role="menu">{items.map((item) => <button key={item.label} type="button" role="menuitem" className={item.danger ? "cf-dropdown-item cf-dropdown-item-danger" : "cf-dropdown-item"} onClick={() => { item.onSelect?.(); setOpen(false); }}>{item.label}</button>)}</div> : null}</div>;
}
