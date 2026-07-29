"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Bell, BookOpen, CircleHelp, Home, Settings, Sparkles, WalletCards } from "lucide-react";
import { Brand, Avatar } from "@/components/brand";
import { Button, ErrorState } from "@/components/ui";
import { usePrototype } from "@/providers/prototype-provider";
import { formatTHB } from "@/lib/formatting";
import { cn } from "@/lib/utils";

const siamRoute = "/siam/project-blendie/scenes";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname(); const router = useRouter();
  const { hydrated, user, wallet, dataError, retryBackendState, logout } = usePrototype();
  const handleLogout = async () => { await logout(); router.replace("/login"); };
  useEffect(() => { if (!hydrated || dataError || pathname === "/login" || pathname === "/onboarding") return; if (!user) router.replace("/login"); else if (!user.onboardingCompleted) router.replace("/onboarding"); }, [dataError, hydrated, user, pathname, router]);
  if (!hydrated || (pathname !== "/login" && pathname !== "/onboarding" && !user && !dataError)) return pathname === "/login" || pathname === "/onboarding" ? <>{children}</> : <div className="route-loading"><Brand /><div className="loading-dots"><i /><i /><i /></div></div>;
  if (pathname === "/login" || pathname === "/onboarding") return <>{children}</>;
  return <div className="cf-app-shell"><aside className="cf-sidebar"><Brand /><nav className="cf-sidebar-nav"><button className={cn("cf-nav-item", pathname.startsWith("/siam") && "cf-nav-item-active")} onClick={() => router.push(siamRoute)}><Home size={19} />Siam Universe</button></nav><div className="cf-sidebar-spacer" /><div className="cf-sidebar-note"><Sparkles size={16} /><span>Scene Workbench สำหรับเตรียมภาพและ Prompt ไปสร้างต่อใน Google Flow</span></div><div className="cf-sidebar-help"><button><CircleHelp size={17} />ศูนย์ช่วยเหลือ</button><button><BookOpen size={17} />คู่มือเริ่มต้น</button></div><button className="cf-profile" onClick={() => void handleLogout()}><Avatar src={user?.avatarUrl} name={user?.displayName} /><span><strong>{user?.displayName ?? "Siam Creator"}</strong><small>ออกจากระบบ</small></span><Settings size={16} /></button></aside><div className="cf-main"><header className="cf-topbar"><Brand compact /><div className="cf-topbar-actions"><button className="icon-button" aria-label="การแจ้งเตือน"><Bell size={19} /></button><button className="cf-wallet"><WalletCards size={16} /><span><small>เครดิตทดลอง</small><strong>{wallet.freeSceneCredits} Scene · {formatTHB(wallet.balanceSatang)}</strong></span></button><button className="cf-avatar-button" onClick={() => void handleLogout()}><Avatar size="sm" src={user?.avatarUrl} name={user?.displayName} /></button></div></header><main className="cf-main-content">{dataError ? <PageContainer><ErrorState title="เชื่อมต่อข้อมูลไม่สำเร็จ" description="โหลดข้อมูลจาก Supabase ไม่สำเร็จ กรุณาลองอีกครั้ง" action={<div className="cf-error-actions"><Button onClick={() => void retryBackendState().catch(() => undefined)}>ลองโหลดอีกครั้ง</Button><Button variant="outline" onClick={() => void handleLogout()}>ออกจากระบบ</Button></div>} /></PageContainer> : children}</main></div><nav className="cf-mobile-nav" aria-label="เมนูหลัก"><button className="cf-mobile-nav-item cf-mobile-nav-item-active" onClick={() => router.push(siamRoute)}><Home size={20} /><small>Siam Universe</small></button></nav></div>;
}

export function PageContainer({ children, className }: { children: React.ReactNode; className?: string }) { return <div className={cn("cf-page-container", className)}>{children}</div>; }
export function MobilePageHeader({ title, backHref, action }: { title: string; backHref?: string; action?: React.ReactNode }) { const router = useRouter(); return <div className="cf-mobile-page-header"><button className="icon-button" onClick={() => backHref ? router.push(backHref) : router.back()} aria-label="ย้อนกลับ">‹</button><strong>{title}</strong><span>{action}</span></div>; }
export function StickyMobileActionBar({ children }: { children: React.ReactNode }) { return <div className="cf-sticky-action-bar">{children}</div>; }
export function PrimaryActionButton({ children, onClick, className, disabled }: { children: React.ReactNode; onClick?: () => void; className?: string; disabled?: boolean }) { return <Button size="lg" className={cn("cf-primary-action", className)} onClick={onClick} disabled={disabled}>{children}</Button>; }
export function RouteLoading() { return <div className="route-loading"><Brand /><div className="loading-dots"><i /><i /><i /></div></div>; }
