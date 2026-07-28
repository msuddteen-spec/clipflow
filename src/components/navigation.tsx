"use client";

import {
  Bell,
  BookOpen,
  BriefcaseBusiness,
  ChevronDown,
  CircleHelp,
  FolderKanban,
  Home,
  Images,
  LayoutTemplate,
  Menu,
  Settings,
  ShoppingBag,
  Sparkles,
  UserRound,
} from "lucide-react";
import { navItems } from "@/lib/data";
import { Brand, Avatar } from "@/components/brand";
import { Button } from "@/components/ui";
import { cn } from "@/lib/utils";

type NavId = (typeof navItems)[number]["id"];

const iconMap = {
  home: Home,
  folder: FolderKanban,
  layout: LayoutTemplate,
  "shopping-bag": ShoppingBag,
  images: Images,
  briefcase: BriefcaseBusiness,
  settings: Settings,
};

export function AppSidebar({ active, onNavigate, onLogout }: { active: string; onNavigate: (id: string) => void; onLogout: () => void }) {
  return (
    <aside className="sidebar">
      <Brand />
      <nav className="sidebar-nav" aria-label="เมนูหลัก">
        {navItems.map((item) => {
          const Icon = iconMap[item.icon as keyof typeof iconMap];
          return (
            <button key={item.id} className={cn("nav-link", active === item.id && "nav-link-active")} onClick={() => onNavigate(item.id)}>
              <Icon size={19} strokeWidth={active === item.id ? 2.4 : 1.8} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
      <div className="sidebar-spacer" />
      <div className="sidebar-help">
        <button className="help-link"><CircleHelp size={18} /><span>ศูนย์ช่วยเหลือ</span></button>
        <button className="help-link"><BookOpen size={18} /><span>คู่มือเริ่มต้น</span></button>
      </div>
      <button className="profile-chip" onClick={onLogout} title="ออกจากระบบ">
        <Avatar />
        <span className="profile-meta"><strong>มายด์</strong><small>Creator</small></span>
        <ChevronDown size={16} className="muted-icon" />
      </button>
    </aside>
  );
}

export function MobileNav({ active, onNavigate, onCreate }: { active: string; onNavigate: (id: string) => void; onCreate: () => void }) {
  const items: Array<{ id: string; label: string; icon: typeof Home }> = [
    { id: "dashboard", label: "หน้าหลัก", icon: Home },
    { id: "projects", label: "โปรเจกต์", icon: FolderKanban },
    { id: "create", label: "สร้างวิดีโอ", icon: Sparkles },
    { id: "templates", label: "เทมเพลต", icon: LayoutTemplate },
    { id: "profile", label: "ฉัน", icon: UserRound },
  ];
  return (
    <nav className="mobile-nav" aria-label="เมนูมือถือ">
      {items.map((item) => {
        const Icon = item.icon;
        if (item.id === "create") {
          return <button key={item.id} className="mobile-create" onClick={onCreate} aria-label="สร้างวิดีโอใหม่"><span><Sparkles size={22} /></span><small>{item.label}</small></button>;
        }
        return <button key={item.id} className={cn("mobile-link", active === item.id && "mobile-link-active")} onClick={() => onNavigate(item.id)}><Icon size={20} /><small>{item.label}</small></button>;
      })}
    </nav>
  );
}

export function TopBar({ onMenu, onLogout }: { onMenu?: () => void; onLogout: () => void }) {
  return (
    <header className="topbar">
      <button className="mobile-menu icon-button" onClick={onMenu} aria-label="เปิดเมนู"><Menu size={22} /></button>
      <Brand compact />
      <div className="topbar-actions">
        <button className="icon-button" aria-label="การแจ้งเตือน"><Bell size={19} /></button>
        <button className="icon-button topbar-help" aria-label="ช่วยเหลือ"><CircleHelp size={19} /></button>
        <button className="credit-pill" onClick={onLogout} title="ออกจากระบบ"><span className="credit-dot">฿</span><span><small>เครดิตคงเหลือ</small><strong>1,250 บาท</strong></span><ChevronDown size={15} /></button>
      </div>
    </header>
  );
}

export function MobileHeader({ title, onBack, action }: { title: string; onBack?: () => void; action?: React.ReactNode }) {
  return <div className="mobile-header"><Button variant="ghost" size="icon" onClick={onBack} aria-label="ย้อนกลับ">‹</Button><strong>{title}</strong><div>{action}</div></div>;
}

export type { NavId };
