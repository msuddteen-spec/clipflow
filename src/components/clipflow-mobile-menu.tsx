"use client";

import { FolderKanban, Home, Play, Plus, UserRound, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

const items = [
  { href: "/home", label: "หน้าหลัก", icon: Home },
  { href: "/projects", label: "โปรเจกต์", icon: FolderKanban },
  { href: "/results", label: "ผลลัพธ์", icon: Play },
  { href: "/account", label: "บัญชี", icon: UserRound },
];

export function ClipFlowMobileMenu({ activePath, onNavigate }: { activePath: string; onNavigate: (href: string) => void }) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  useEffect(() => { if (!open) return; const closeOnOutsideClick = (event: PointerEvent) => { if (!menuRef.current?.contains(event.target as Node)) setOpen(false); }; document.addEventListener("pointerdown", closeOnOutsideClick); return () => document.removeEventListener("pointerdown", closeOnOutsideClick); }, [open]);
  const navigate = (href: string) => { setOpen(false); onNavigate(href); };
  return <div ref={menuRef} className="cf-mobile-menu-wrap"><button className="cf-mobile-menu icon-button" aria-label={open ? "ปิดเมนู" : "เปิดเมนู"} aria-expanded={open} onClick={() => setOpen((value) => !value)}>{open ? <X size={21} /> : <span aria-hidden="true">☰</span>}</button>{open ? <div className="cf-mobile-menu-panel" role="menu"><div className="cf-mobile-menu-heading"><strong>เมนู ClipFlow</strong><small>ไปยังส่วนที่ต้องการได้เลย</small></div>{items.map(({ href, label, icon: Icon }) => <button key={href} type="button" role="menuitem" className={activePath === href || activePath.startsWith(`${href}/`) ? "cf-mobile-menu-item active" : "cf-mobile-menu-item"} onClick={() => navigate(href)}><Icon size={18} /><span>{label}</span></button>)}<button type="button" className="cf-mobile-menu-create" onClick={() => navigate("/create")}><Plus size={18} /> สร้างคลิปใหม่</button></div> : null}</div>;
}
