"use client";

import {
  ArrowRight,
  ChevronRight,
  Clock3,
  Film,
  Lightbulb,
  MoreHorizontal,
  Play,
  Plus,
  Sparkles,
  WalletCards,
  Zap,
} from "lucide-react";
import { projects, type Project } from "@/lib/data";
import { Badge, Button, Card, ProgressBar } from "@/components/ui";
import { cn } from "@/lib/utils";

const statusCopy: Record<Project["status"], string> = {
  draft: "ร่าง",
  ready: "พร้อมโพสต์",
  processing: "กำลังสร้าง",
  complete: "เสร็จสิ้น",
};

const statusTone: Record<Project["status"], "neutral" | "coral" | "green" | "lavender" | "blue"> = {
  draft: "neutral",
  ready: "green",
  processing: "blue",
  complete: "lavender",
};

export function ProductThumbnail({ project, compact = false }: { project: Project; compact?: boolean }) {
  return (
    <div className={cn("product-thumb", `product-${project.palette}`, compact && "product-thumb-compact")}>
      <span className="thumb-orbit" />
      <span className="product-emoji">{project.emoji}</span>
      <span className="thumb-shine" />
    </div>
  );
}

function ProjectCard({ project, onOpen }: { project: Project; onOpen: () => void }) {
  return (
    <button className="project-card" onClick={onOpen}>
      <div className="project-card-media">
        <ProductThumbnail project={project} />
        <Badge tone={statusTone[project.status]} className="project-status">{statusCopy[project.status]}</Badge>
        <button className="card-menu" onClick={(event) => event.stopPropagation()} aria-label="เมนูโปรเจกต์"><MoreHorizontal size={18} /></button>
      </div>
      <div className="project-card-body">
        <div className="project-card-title"><strong>{project.title}</strong><span>{project.category}</span></div>
        <p>{project.date}</p>
        <div className="project-card-meta"><span><Film size={14} /> {project.scenes} ฉาก</span><span><Clock3 size={14} /> {project.duration}</span></div>
      </div>
    </button>
  );
}

export function Dashboard({ onCreate, onOpenProject }: { onCreate: () => void; onOpenProject: (project: Project) => void }) {
  return (
    <div className="screen-content dashboard-content">
      <section className="welcome-row">
        <div>
          <h1>สวัสดี, มายด์ <span className="wave">👋</span></h1>
          <p>มาสร้างวิดีโอปัง ๆ สำหรับ TikTok Shop กันเถอะ</p>
        </div>
        <div className="desktop-only welcome-actions"><Button variant="outline" size="sm"><Lightbulb size={16} /> ดูเคล็ดลับ</Button></div>
      </section>

      <section className="hero-actions-grid">
        <button className="new-project-card" onClick={onCreate}>
          <span className="new-project-icon"><Plus size={26} strokeWidth={2.2} /></span>
          <span className="new-project-copy"><strong>สร้างวิดีโอใหม่</strong><small>เริ่มโปรเจกต์ใหม่ 4 ขั้นตอนง่าย ๆ</small></span>
          <ArrowRight className="new-project-arrow" size={25} />
        </button>
        <Card className="tip-card">
          <div className="tip-art"><Sparkles size={22} /><span className="tip-phone"><Play size={24} fill="currentColor" /></span></div>
          <div className="tip-copy"><small>เคล็ดลับวันนี้</small><strong>ใช้สตอรี่บอร์ดแนวตั้ง 9:16<br />ช่วยดึงดูดสายตาได้มากขึ้น</strong><button>ดูเคล็ดลับเพิ่มเติม</button></div>
        </Card>
      </section>

      <section className="section-block">
        <div className="section-heading"><div><h2>โปรเจกต์ล่าสุด</h2><p>กลับไปทำงานต่อได้ทุกเมื่อ</p></div><Button variant="ghost" size="sm">ดูทั้งหมด <ChevronRight size={16} /></Button></div>
        <div className="project-grid">{projects.map((project) => <ProjectCard key={project.id} project={project} onOpen={() => onOpenProject(project)} />)}</div>
      </section>

      <section className="dashboard-lower-grid">
        <Card className="overview-card">
          <div className="section-heading compact-heading"><div><h2>ภาพรวมการใช้งาน</h2><p>7 วันที่ผ่านมา</p></div><Button variant="outline" size="sm">7 วันที่ผ่านมา <ChevronRight size={14} /></Button></div>
          <div className="metric-grid">
            <Metric icon={<Film size={17} />} color="coral" label="วิดีโอที่สร้าง" value="16" trend="+25%" detail="จากสัปดาห์ก่อน" />
            <Metric icon={<WalletCards size={17} />} color="lavender" label="ค่าใช้จ่ายรวม" value="1,260 บาท" trend="-10%" detail="จากสัปดาห์ก่อน" />
            <Metric icon={<Play size={17} fill="currentColor" />} color="blue" label="ยอดวิวรวม" value="128.3K" trend="+18%" detail="จากสัปดาห์ก่อน" />
          </div>
        </Card>
        <Card className="credits-card">
          <div className="credits-head"><div><h2>เครดิตคงเหลือ</h2><p>แพ็กเกจ Creator</p></div><Button variant="outline" size="sm">เติมเครดิต</Button></div>
          <div className="credits-total"><strong>1,250</strong><span>บาท</span></div>
          <ProgressBar value={63} />
          <div className="credits-meta"><span>ใช้ไป 750 บาท</span><span>จาก 2,000 บาท</span></div>
          <div className="credits-foot"><span>เริ่มต้น</span><strong>2,000 บาท/เดือน</strong></div>
        </Card>
      </section>

      <div className="dashboard-note"><Zap size={17} /><span>เคล็ดลับ: เริ่มจากสตอรี่บอร์ดที่ชัดเจน วิดีโอของคุณจะปิดการขายได้ดีขึ้น</span></div>
    </div>
  );
}

function Metric({ icon, color, label, value, trend, detail }: { icon: React.ReactNode; color: string; label: string; value: string; trend: string; detail: string }) {
  return <div className="metric-item"><div className={`metric-icon metric-${color}`}>{icon}</div><span>{label}</span><strong>{value}</strong><small className={trend.startsWith("-") ? "trend-down" : "trend-up"}>{trend} <em>{detail}</em></small></div>;
}

export function ProjectsPlaceholder({ onCreate }: { onCreate: () => void }) {
  return <div className="screen-content"><section className="page-title"><h1>โปรเจกต์ของฉัน</h1><p>จัดการไอเดียและวิดีโอทั้งหมดของคุณ</p><Button onClick={onCreate}><Plus size={18} /> สร้างวิดีโอใหม่</Button></section><div className="project-grid project-grid-wide">{projects.map((project) => <ProjectCard key={project.id} project={project} onOpen={() => undefined} />)}</div></div>;
}
