"use client";

import { useState } from "react";
import { ArrowRight, Check, FileText, Image as ImageIcon, LockKeyhole, Play, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";

import { Brand } from "@/components/brand";
import { Alert, Button, StepProgress } from "@/components/ui";
import { isSupabaseConfigured } from "@/lib/env";
import { usePrototype } from "@/providers/prototype-provider";

export function LoginScreen() {
  const router = useRouter();
  const { login } = usePrototype();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);

  const handleLogin = async () => {
    setLoading(true);
    setError(false);
    try {
      const oauthStarted = await login();
      // A real OAuth flow redirects itself; this navigation is only for the local demo fallback.
      if (!oauthStarted || !isSupabaseConfigured()) router.push("/onboarding");
    } catch {
      setError(true);
      setLoading(false);
    }
  };

  return <div className="cf-auth-screen"><div className="cf-auth-orb cf-auth-orb-one" /><div className="cf-auth-orb cf-auth-orb-two" /><div className="cf-auth-card"><Brand /><div className="cf-auth-preview"><div className="auth-preview-top"><span><Sparkles size={13} /> ClipFlow</span><span>9:16</span></div><div className="auth-preview-body"><span className="auth-preview-image"><ImageIcon size={25} /></span><div><strong>ครีมกันแดดมิเนอรัล</strong><small>กำลังสร้าง Storyboard...</small></div><span className="auth-preview-check"><Check size={15} /></span></div><div className="auth-preview-script"><FileText size={15} /><span>“เนื้อบางเบา พร้อมลุยทุกวัน”</span></div></div><h1>สร้างคลิปขายสินค้า<br />ได้ง่ายขึ้น</h1><p className="cf-auth-copy">อัปโหลดรูปสินค้า ตรวจ Storyboard ก่อนสร้างจริง และรับชุดพร้อมโพสต์ในที่เดียว</p><div className="cf-auth-benefits"><span><Check size={14} /> AI ช่วยคิด Hook และสคริปต์</span><span><Check size={14} /> ตรวจทุก Scene ก่อนเสียค่า Generate</span><span><Check size={14} /> รับวิดีโอ Caption และภาพปกพร้อมใช้</span></div>{error ? <Alert tone="error">เข้าสู่ระบบไม่สำเร็จ กรุณาลองอีกครั้ง</Alert> : null}<Button className="cf-google-button" size="lg" disabled={loading} onClick={handleLogin}><span className="google-mark">G</span> {loading ? "กำลังเชื่อมต่อ..." : "เข้าสู่ระบบด้วย Google"} <ArrowRight size={18} /></Button><p className="cf-privacy"><LockKeyhole size={13} /> เราจะไม่โพสต์หรือเข้าถึงไฟล์อื่นโดยไม่ได้รับอนุญาต</p><small className="cf-auth-footer">© 2024 ClipFlow · ความเป็นส่วนตัว · ช่วยเหลือ</small></div></div>;
}

export function OnboardingScreen() {
  const router = useRouter();
  const { completeOnboarding } = usePrototype();
  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const items = [{ title: "อัปโหลดรูปสินค้า", description: "เริ่มต้นได้จากรูปสินค้าเพียง 1 รูป", visual: "📷", tone: "peach", detail: "เราใช้รูปของคุณเพื่อช่วยวางภาพ Storyboard เท่านั้น" }, { title: "ตรวจ Storyboard ก่อนสร้างจริง", description: "แก้ไขและอนุมัติแต่ละ Scene ก่อนใช้เครดิต", visual: "🧩", tone: "lavender", detail: "คุณเป็นคนตัดสินใจทุก Scene ก่อนเริ่มสร้างวิดีโอ" }, { title: "รับชุดพร้อมโพสต์", description: "ดาวน์โหลดวิดีโอ Caption Hashtag และภาพปกได้ในที่เดียว", visual: "🎁", tone: "sky", detail: "เตรียมของให้ครบ เพื่อให้คุณโพสต์ได้อย่างมั่นใจ" }];
  const finish = async () => { setLoading(true); try { await completeOnboarding(); router.push("/siam/project-blendie/scenes"); } finally { setLoading(false); } };
  const current = items[step];
  return <div className="cf-onboarding"><div className="cf-onboarding-top"><Brand /><button disabled={loading} onClick={finish}>ข้ามการแนะนำ</button></div><div className="cf-onboarding-body"><div className={`cf-onboarding-visual cf-tone-${current.tone}`}><span className="onboarding-orbit orbit-one" /><span className="onboarding-orbit orbit-two" /><strong>{current.visual}</strong><small>0{step + 1}</small></div><div className="cf-onboarding-copy"><StepProgress current={step + 1} total={3} /><h1>{current.title}</h1><p>{current.description}</p><span className="cf-onboarding-detail"><Sparkles size={15} /> {current.detail}</span><div className="cf-onboarding-actions"><Button variant="ghost" disabled={step === 0 || loading} onClick={() => setStep((value) => value - 1)}>ย้อนกลับ</Button><Button size="lg" disabled={loading} onClick={() => step === 2 ? finish() : setStep((value) => value + 1)}>{loading ? "กำลังบันทึก..." : step === 2 ? "เริ่มสร้างคลิป" : "ถัดไป"}<ArrowRight size={18} /></Button></div></div></div><div className="cf-onboarding-footer"><span>ขั้นตอนที่ {step + 1} จาก 3</span><span><Play size={14} fill="currentColor" /> สร้างด้วยความสร้างสรรค์</span></div></div>;
}
