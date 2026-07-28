"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Bell, BookOpen, CircleHelp, FolderKanban, Home, Play, Plus, Settings, Sparkles, UserRound, WalletCards } from "lucide-react";
import { Brand, Avatar } from "@/components/brand";
import { ClipFlowMobileMenu } from "@/components/clipflow-mobile-menu";
import { Button } from "@/components/ui";
import { usePrototype } from "@/providers/prototype-provider";
import { cn } from "@/lib/utils";

const navigation = [
  { href: "/home", label: "หน้าหลัก", icon: Home },
  { href: "/projects", label: "โปรเจกต์", icon: FolderKanban },
  { href: "/results", label: "ผลลัพธ์", icon: Play },
  { href: "/account", label: "บัญชี", icon: UserRound },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { hydrated, user } = usePrototype();
  useEffect(() => { if (!hydrated || pathname === "/login" || pathname === "/onboarding") return; if (!user) router.replace("/login"); else if (!user.onboardingCompleted) router.replace("/onboarding"); }, [hydrated, user, pathname, router]);
  if (!hydrated || (pathname !== "/login" && pathname !== "/onboarding" && !user)) return pathname === "/login" || pathname === "/onboarding" ? <>{children}</> : <div className="route-loading"><Brand /><div className="loading-dots"><i /><i /><i /></div></div>;
  if (pathname === "/login" || pathname === "/onboarding") return <>{children}</>;
  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`) || (href === "/projects" && pathname.startsWith("/create"));
  return <div className="cf-app-shell"><aside className="cf-sidebar"><Brand /><button className="cf-create-sidebar" onClick={() => router.push("/create")}><span><Plus size={19} /></span>สร้างคลิปใหม่</button><nav className="cf-sidebar-nav">{navigation.map(({ href, label, icon: Icon }) => <button key={href} className={cn("cf-nav-item", isActive(href) && "cf-nav-item-active")} onClick={() => router.push(href)}><Icon size={19} />{label}</button>)}</nav><div className="cf-sidebar-spacer" /><div className="cf-sidebar-note"><Sparkles size={16} /><span>ตรวจ Storyboard ก่อนสร้างวิดีโอ ช่วยลดค่าใช้จ่ายได้ค่ะ</span></div><div className="cf-sidebar-help"><button><CircleHelp size={17} />ศูนย์ช่วยเหลือ</button><button><BookOpen size={17} />คู่มือเริ่มต้น</button></div><button className="cf-profile" onClick={() => router.push("/account")}><Avatar /><span><strong>{user?.displayName ?? "มายด์"}</strong><small>Creator</small></span><Settings size={16} /></button></aside><div className="cf-main"><header className="cf-topbar"><ClipFlowMobileMenu activePath={pathname} onNavigate={(href) => router.push(href)} /><Brand compact /><div className="cf-topbar-actions"><button className="icon-button" aria-label="การแจ้งเตือน"><Bell size={19} /></button><button className="cf-wallet" onClick={() => router.push("/account")}><WalletCards size={16} /><span><small>เครดิตทดลอง</small><strong>{user ? "1 Scene ฟรี" : "เข้าสู่ระบบ"}</strong></span></button><button className="cf-avatar-button" onClick={() => router.push("/account")}><Avatar size="sm" /></button></div></header><main className="cf-main-content">{children}</main></div><nav className="cf-mobile-nav" aria-label="เมนูหลัก">{navigation.map(({ href, label, icon: Icon }) => <button key={href} className={cn("cf-mobile-nav-item", isActive(href) && "cf-mobile-nav-item-active")} onClick={() => router.push(href)}><Icon size={20} /><small>{label}</small></button>)}<button className="cf-mobile-create" onClick={() => router.push("/create")} aria-label="สร้างคลิปใหม่"><span><Plus size={23} /></span><small>สร้างคลิป</small></button></nav></div>;
}

export function PageContainer({ children, className }: { children: React.ReactNode; className?: string }) { return <div className={cn("cf-page-container", className)}>{children}</div>; }
export function MobilePageHeader({ title, backHref, action }: { title: string; backHref?: string; action?: React.ReactNode }) { const router = useRouter(); return <div className="cf-mobile-page-header"><button className="icon-button" onClick={() => backHref ? router.push(backHref) : router.back()} aria-label="ย้อนกลับ">‹</button><strong>{title}</strong><span>{action}</span></div>; }
export function StickyMobileActionBar({ children }: { children: React.ReactNode }) { return <div className="cf-sticky-action-bar">{children}</div>; }
export function PrimaryActionButton({ children, onClick, className, disabled }: { children: React.ReactNode; onClick?: () => void; className?: string; disabled?: boolean }) { return <Button size="lg" className={cn("cf-primary-action", className)} onClick={onClick} disabled={disabled}>{children}</Button>; }

export function RouteLoading() { return <div className="route-loading"><Brand /><div className="loading-dots"><i /><i /><i /></div></div>; }
