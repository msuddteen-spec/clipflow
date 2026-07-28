"use client";

import { useState } from "react";
import { Bell, Check, ChevronRight, CircleHelp, LogOut, RefreshCw, ShieldCheck, SlidersHorizontal, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";

import { Alert, Button, Card, Separator, StatusBadge, Switch } from "@/components/ui";
import { Avatar } from "@/components/brand";
import { PageContainer } from "@/components/clipflow-shell";
import { usePrototype } from "@/providers/prototype-provider";
import { formatTHB } from "@/lib/formatting";

export default function AccountPage() {
  const router = useRouter();
  const { user, wallet, logout, resetDemo } = usePrototype();
  const [alerts, setAlerts] = useState(true);
  const signOut = async () => { await logout(); router.push("/login"); };
  return <PageContainer><div className="cf-page-heading"><div><h1>บัญชี</h1><p>ตั้งค่าการใช้งาน ClipFlow ให้เข้ากับคุณ</p></div><Avatar size="lg" src={user?.avatarUrl} name={user?.displayName} /></div><div className="cf-account-grid"><Card className="cf-account-profile"><div className="cf-profile-large"><Avatar size="lg" src={user?.avatarUrl} name={user?.displayName} /><div><h2>{user?.displayName ?? "ผู้ใช้ ClipFlow"}</h2><p>{user?.email}</p><StatusBadge status="success"><Check size={13} /> เชื่อมต่อ Google แล้ว</StatusBadge></div></div><Separator /><AccountRow icon={<SlidersHorizontal size={17} />} label="ภาษาของแอป" value="ไทย" /><AccountRow icon={<span>฿</span>} label="สกุลเงินเริ่มต้น" value="THB" /><AccountRow icon={<span>HD</span>} label="ความละเอียดเริ่มต้น" value="720p" /><AccountRow icon={<RefreshCw size={17} />} label="Retry สูงสุด" value="1 ครั้ง" /><AccountRow icon={<ShieldCheck size={17} />} label="สถานะ Onboarding" value={user?.onboardingCompleted ? "เสร็จแล้ว" : "ยังไม่เสร็จ"} /></Card><Card className="cf-account-settings"><h2>การแจ้งเตือนและความเป็นส่วนตัว</h2><div className="cf-setting-toggle"><span><Bell size={17} /><strong>แจ้งเตือนเมื่อสร้างเสร็จ</strong><small>ช่วยให้คุณกลับมาตรวจ Scene ได้ทันที</small></span><Switch checked={alerts} onCheckedChange={setAlerts} /></div><div className="cf-setting-link"><span><ShieldCheck size={17} /><strong>ข้อมูลและไฟล์ของคุณ</strong><small>บันทึกใน Supabase แบบจำกัดสิทธิ์ตามพื้นที่ส่วนตัว</small></span><ChevronRight size={17} /></div><div className="cf-setting-link"><span><CircleHelp size={17} /><strong>ศูนย์ช่วยเหลือ</strong><small>อ่านคำแนะนำการใช้งาน ClipFlow</small></span><ChevronRight size={17} /></div><Separator /><div className="cf-budget-card"><div><strong>เครดิตทดลองคงเหลือ</strong><small>ใช้ได้สำหรับ AI Video ตามเงื่อนไขของโปรเจกต์</small></div><span>{wallet.freeSceneCredits} Scene · {formatTHB(wallet.balanceSatang)}</span></div><Alert tone="info">ระบบยังไม่เรียกเก็บเงินจริง และการสร้าง AI Video ยังเป็นโหมดจำลอง</Alert></Card></div><Card className="cf-danger-zone"><div><h2>จัดการข้อมูลต้นแบบ</h2><p>ล้างเฉพาะร่างที่ค้างในเบราว์เซอร์ ระบบจะไม่ลบข้อมูลในฐานข้อมูล</p></div><Button variant="outline" onClick={resetDemo}><Trash2 size={16} /> รีเซ็ตร่างในเครื่อง</Button><Button variant="ghost" onClick={signOut}><LogOut size={16} /> ออกจากระบบ</Button></Card></PageContainer>;
}

function AccountRow({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) { return <div className="cf-account-row"><span className="cf-account-row-icon">{icon}</span><span><strong>{label}</strong><small>{value}</small></span><ChevronRight size={16} /></div>; }
