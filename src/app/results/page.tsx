"use client";

import { ArrowRight, CheckCircle2, Film, Lightbulb, WalletCards } from "lucide-react";
import { useRouter } from "next/navigation";

import { Button, Card, EmptyState, StatusBadge } from "@/components/ui";
import { PageContainer } from "@/components/clipflow-shell";
import { SimpleResultsSummary } from "@/components/clipflow-dashboard";
import { usePrototype } from "@/providers/prototype-provider";
import { formatTHB } from "@/lib/formatting";

export default function ResultsPage() {
  const router = useRouter();
  const { projects } = usePrototype();
  const completed = projects.find((project) => project.status === "completed");

  return <PageContainer>
    <div className="cf-page-heading">
      <div><h1>ผลลัพธ์</h1><p>ดูคลิปที่พร้อมโพสต์และสิ่งที่ควรทำต่อ</p></div>
      <StatusBadge status="success">{projects.filter((project) => project.status === "completed").length} คลิปพร้อมโพสต์</StatusBadge>
    </div>
    <SimpleResultsSummary />
    {completed ? <>
      <div className="cf-results-grid">
        <Card className="cf-results-focus">
          <div className="cf-card-heading"><div><span className="cf-card-kicker"><CheckCircle2 size={15} /> ผลงานล่าสุด</span><h2>{completed.name}</h2></div><StatusBadge status="success">พร้อมโพสต์</StatusBadge></div>
          <div className="cf-result-video"><span>🎬</span><button onClick={() => router.push(`/projects/${completed.id}/final`)}><Film size={18} fill="currentColor" /> ดูวิดีโอ</button></div>
          <div className="cf-result-meta"><span>ความละเอียด <strong>720p</strong></span><span>ต้นทุน AI <strong>{formatTHB(completed.actualCostSatang)}</strong></span><span>ความยาว <strong>00:{String(completed.targetDurationSeconds).padStart(2, "0")}</strong></span></div>
          <button className="cf-text-link" onClick={() => router.push(`/projects/${completed.id}/final`)}>เปิดชุดพร้อมโพสต์ <ArrowRight size={15} /></button>
        </Card>
        <Card className="cf-insight-card"><Lightbulb size={21} /><div><h2>สิ่งที่ควรทำต่อ</h2><p>ลองสร้าง Hook มากกว่า 1 แบบ แล้วทดสอบกับกลุ่มเป้าหมายของสินค้า</p><button onClick={() => router.push("/create")}>สร้างเวอร์ชันใหม่ <ArrowRight size={15} /></button></div></Card>
      </div>
      <div className="cf-results-note"><WalletCards size={17} /><span>ต้นทุนและผลลัพธ์แสดงจากข้อมูลของโปรเจกต์ที่บันทึกไว้</span></div>
    </> : <EmptyState title="ยังไม่มีคลิปพร้อมโพสต์" description="เมื่อสร้างวิดีโอสำเร็จ ผลลัพธ์และชุดพร้อมโพสต์จะแสดงที่หน้านี้" action={<Button onClick={() => router.push("/create")}>สร้างคลิปใหม่</Button>} />}
  </PageContainer>;
}
