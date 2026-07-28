"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertCircle, ArrowLeft, ArrowRight, Check, Clock3, Image as ImageIcon, Info, Pause, RefreshCw, Video, XCircle } from "lucide-react";
import { useRouter } from "next/navigation";

import { Alert, Badge, Button, Card, Progress, StatusBadge, VideoPreviewPlaceholder } from "@/components/ui";
import { PageContainer, StickyMobileActionBar } from "@/components/clipflow-shell";
import { usePrototype } from "@/providers/prototype-provider";
import type { GenerationJob, GeneratedAsset, Project, Scene } from "@/types/domain";

type GenerationSnapshot = { project: Project; jobs: GenerationJob[]; scenes: Scene[]; assets: GeneratedAsset[] };

const statusLabel: Record<GenerationJob["status"], string> = {
  queued: "รอคิว",
  processing: "กำลังสร้าง",
  succeeded: "พร้อมตรวจ",
  failed: "สร้างไม่สำเร็จ",
  cancelled: "ยกเลิกแล้ว",
};

function jobStatus(job?: GenerationJob) {
  return job?.status ?? "queued";
}

function SceneJobRow({ scene, job }: { scene: Scene; job?: GenerationJob }) {
  const status = jobStatus(job);
  return <Card className="cf-generation-row">
    <span className="cf-generation-thumb"><span>{scene.sceneNumber === 1 ? "☀️" : scene.sceneNumber === 2 ? "🧴" : scene.sceneNumber === 3 ? "✨" : "🛍️"}</span></span>
    <span className="cf-generation-row-copy"><strong>Scene {scene.sceneNumber} · {scene.onScreenText}</strong><small>{statusLabel[status]}</small></span>
    <span className={`cf-generation-status cf-generation-status-${status}`}>
      {status === "succeeded" ? <Check size={15} /> : status === "processing" ? <span className="mini-spinner" /> : status === "failed" ? <AlertCircle size={15} /> : <Clock3 size={15} />}
    </span>
    {status === "processing" ? <div className="cf-row-progress"><Progress value={job?.progress ?? 0} color="lavender" /></div> : null}
  </Card>;
}

export function GenerationScreen({ projectId }: { projectId: string }) {
  const router = useRouter();
  const { findProject, projectScenes, jobs: initialJobs, refreshGeneration, executeGenerationJob, unlimitedGeneration } = usePrototype();
  const project = findProject(projectId);
  const [snapshot, setSnapshot] = useState<GenerationSnapshot | null>(null);
  const [error, setError] = useState(false);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let timer: number | undefined;
    const tick = async () => {
      try {
        const next = await refreshGeneration(projectId);
        if (cancelled) return;
        setSnapshot(next);
        const active = next.jobs.filter((job) => job.status === "queued" || job.status === "processing");
        if (active.length) {
          await executeGenerationJob(active[0].id);
          if (!cancelled) timer = window.setTimeout(() => void tick(), 900);
        }
      } catch {
        if (!cancelled) setError(true);
      }
    };
    void tick();
    return () => { cancelled = true; if (timer !== undefined) window.clearTimeout(timer); };
  }, [executeGenerationJob, projectId, refreshGeneration]);

  const fallbackScenes = projectScenes(projectId);
  const scenes = snapshot?.scenes.length ? snapshot.scenes : fallbackScenes;
  const jobs = snapshot?.jobs ?? initialJobs.filter((job) => job.projectId === projectId);
  const queued = jobs.filter((job) => job.status === "queued").length;
  const running = jobs.filter((job) => job.status === "processing").length;
  const completed = jobs.filter((job) => job.status === "succeeded").length;
  const failed = jobs.filter((job) => job.status === "failed").length;
  const total = jobs.length;
  const done = total > 0 && queued + running === 0;
  const progress = total ? Math.round(jobs.reduce((sum, job) => sum + job.progress, 0) / total) : 0;

  if (!project) return <PageContainer><div className="cf-empty-state"><h2>กำลังโหลดโปรเจกต์</h2><p>กำลังอ่านข้อมูลจากระบบ</p></div></PageContainer>;
  return <PageContainer className="cf-generation-page">
    <div className="cf-create-top"><button className="cf-back-link" onClick={() => router.push(`/projects/${projectId}/storyboard`)}><ArrowLeft size={17} /> กลับไป Storyboard</button><Badge tone="lavender">กำลังสร้าง</Badge><span>คุณออกจากหน้านี้ได้ งานจะยังอยู่ในระบบ</span></div>
    {unlimitedGeneration ? <Alert tone="info"><Info size={16} /> ช่วงทดสอบ: สร้าง Scene ได้ฟรีไม่จำกัด</Alert> : null}
    {error ? <Alert tone="error"><AlertCircle size={16} /> โหลดความคืบหน้าไม่สำเร็จ กรุณาลองรีเฟรชอีกครั้ง</Alert> : null}
    <div className="cf-page-heading"><div><h1>{done ? (failed ? "ตรวจผลการสร้าง Scene" : "สร้าง Scene เสร็จแล้ว") : "กำลังสร้าง Scene"}</h1><p>{done ? "ตรวจแต่ละ Scene และเลือกเวอร์ชันที่ต้องการใช้" : "ระบบกำลังทำงานเฉพาะ Scene ที่คุณอนุมัติ"}</p></div><div className="cf-generation-progress-number">{progress}%</div></div>
    <div className="cf-generation-overview"><div className="cf-generation-ring" style={{ background: `conic-gradient(var(--cf-primary) ${progress * 3.6}deg, #e9e7f9 0deg)` }}><div><strong>{progress}%</strong><small>{done ? "เสร็จแล้ว" : "กำลังสร้าง"}</small></div></div><div className="cf-generation-copy"><h2>{done ? (failed ? "มี Scene ที่ต้องลองใหม่" : "พร้อมตรวจคุณภาพ") : "กำลังเปลี่ยน Storyboard ให้เป็นคลิป"}</h2><p>{done ? "Scene ที่เสร็จแล้วถูกบันทึกไว้ให้คุณตรวจต่อได้" : "ความคืบหน้าจะถูกบันทึกไว้ แม้คุณปิดหน้านี้"}</p><div className="cf-generation-bar"><div><span>ความคืบหน้ารวม</span><strong>{progress}%</strong></div><Progress value={progress} color="lavender" /></div><div className="cf-generation-stages"><GenerationStage label="อ่าน Storyboard" done={total > 0} /><GenerationStage label="สร้างภาพเคลื่อนไหว" done={done} active={!done} /><GenerationStage label="ตรวจคุณภาพ Scene" done={done && failed === 0} active={done && failed > 0} /></div></div></div>
    <section className="cf-generation-scenes"><div className="cf-section-title"><div><h2>สถานะของแต่ละ Scene</h2><p>ทั้งหมด {total} · รอคิว {queued} · กำลังสร้าง {running} · พร้อมตรวจ {completed} · ไม่สำเร็จ {failed}</p></div><StatusBadge status={done && !failed ? "success" : failed ? "error" : "info"}>{done ? (failed ? "ต้องตรวจอีกครั้ง" : "พร้อมตรวจ") : "กำลังทำงาน"}</StatusBadge></div><div className="cf-generation-list">{scenes.filter((scene) => jobs.some((job) => job.sceneId === scene.id)).map((scene) => <SceneJobRow key={scene.id} scene={scene} job={jobs.find((item) => item.sceneId === scene.id)} />)}</div></section>
    <div className="cf-generation-desktop-action"><Button disabled={!done} onClick={() => router.push(`/projects/${projectId}/scenes`)}>ตรวจผลลัพธ์ <ArrowRight size={16} /></Button></div>
    <StickyMobileActionBar><Button variant="outline" onClick={() => setLeaving(true)}><Pause size={15} /> ออกจากหน้านี้</Button><Button disabled={!done} onClick={() => router.push(`/projects/${projectId}/scenes`)}>ตรวจผลลัพธ์ <ArrowRight size={16} /></Button></StickyMobileActionBar>
    {leaving ? <Card className="cf-leave-toast"><Info size={16} /> งานจะยังอยู่ในระบบ คุณกลับมาตรวจได้ภายหลัง <button onClick={() => setLeaving(false)}>ตกลง</button></Card> : null}
  </PageContainer>;
}

function GenerationStage({ label, done, active }: { label: string; done?: boolean; active?: boolean }) { return <div className={`cf-stage ${done ? "done" : active ? "active" : ""}`}><span>{done ? <Check size={13} /> : active ? <span className="mini-spinner" /> : null}</span><strong>{label}</strong><small>{done ? "เสร็จแล้ว" : active ? "กำลังทำงาน" : "รอคิว"}</small></div>; }

export function SceneReviewScreen({ projectId }: { projectId: string }) {
  const router = useRouter();
  const { findProject, projectScenes, selectScene, retryScene, unlimitedGeneration, refreshGeneration } = usePrototype();
  const project = findProject(projectId);
  const [snapshot, setSnapshot] = useState<GenerationSnapshot | null>(null);
  const [retryOpen, setRetryOpen] = useState<string | null>(null);
  const [previewAsset, setPreviewAsset] = useState<GeneratedAsset | null>(null);
  const [retrying, setRetrying] = useState(false);
  useEffect(() => { void refreshGeneration(projectId).then(setSnapshot).catch(() => undefined); }, [projectId, refreshGeneration]);
  const scenes = snapshot?.scenes.length ? snapshot.scenes : projectScenes(projectId);
  const assets = useMemo(() => snapshot?.assets ?? [], [snapshot?.assets]);
  const selectedCount = scenes.filter((scene) => scene.status === "selected" || scene.status === "skipped").length;
  const assetByScene = useMemo(() => new Map(assets.map((asset) => [asset.sceneId, asset])), [assets]);
  if (!project) return <PageContainer><div className="cf-not-found">ไม่พบโปรเจกต์นี้</div></PageContainer>;
  const confirmRetry = async () => { if (!retryOpen) return; setRetrying(true); try { await retryScene(retryOpen); router.push(`/projects/${projectId}/generate`); } finally { setRetrying(false); setRetryOpen(null); } };
  return <PageContainer><div className="cf-create-top"><button className="cf-back-link" onClick={() => router.push(`/projects/${projectId}/generate`)}><ArrowLeft size={17} /> กลับไปความคืบหน้า</button><Badge tone="blue">ผลลัพธ์จาก Mock Provider</Badge><span>ตรวจและเลือกเวอร์ชันที่ต้องการใช้</span></div><div className="cf-page-heading"><div><h1>ตรวจ Scene ที่สร้างเสร็จ</h1><p>ทุก Asset ถูกบันทึกไว้ในโปรเจกต์นี้แล้ว</p></div><StatusBadge status={selectedCount === scenes.length ? "success" : "warning"}>{selectedCount} / {scenes.length} พร้อมรวม</StatusBadge></div><Alert tone="info"><Info size={16} /> วิดีโอในหน้านี้เป็นตัวอย่างจากระบบจำลอง ยังไม่ได้เชื่อมต่อผู้ให้บริการวิดีโอจริง</Alert><div className="cf-scene-review-grid">{scenes.map((scene) => { const job = snapshot?.jobs.find((item) => item.sceneId === scene.id); const asset = assetByScene.get(scene.id); const ready = job?.status === "succeeded"; return <Card key={scene.id} className="cf-scene-review-card"><VideoPreviewPlaceholder label={asset ? `Mock Video · ${asset.resolution}` : ready ? "กำลังเตรียมตัวอย่าง" : "ยังไม่มีวิดีโอ"} tone={scene.sceneNumber % 2 ? "peach" : "lavender"} /><div className="cf-scene-review-heading"><div><strong>Scene {scene.sceneNumber}</strong><small>{scene.endSecond - scene.startSecond} วินาที · สร้างครั้งที่ {scene.retryCount + 1}</small></div><Badge tone={scene.status === "selected" ? "green" : scene.status === "failed" ? "coral" : ready ? "blue" : "neutral"}>{scene.status === "selected" ? "เลือกแล้ว" : scene.status === "failed" ? "สร้างไม่สำเร็จ" : ready ? "พร้อมตรวจ" : "รอการสร้าง"}</Badge></div><p className="cf-scene-review-copy">{scene.voiceoverText}</p><div className="cf-scene-review-meta"><span><Video size={14} /> {unlimitedGeneration ? "ฟรีช่วงทดสอบ" : "บันทึกตามการใช้งาน"}</span><span><RefreshCw size={14} /> เหลือ {Math.max(0, scene.maxRetries - scene.retryCount)} ครั้ง</span></div>{scene.status === "failed" ? <Alert tone="error"><AlertCircle size={15} /> Scene นี้สร้างไม่สำเร็จ คุณสามารถลองใหม่ได้</Alert> : null}<div className="cf-scene-review-actions"><Button onClick={() => selectScene(scene.id)} disabled={!ready || scene.status === "selected"}><Check size={15} /> ใช้ Scene นี้</Button><Button variant="outline" disabled={scene.retryCount >= scene.maxRetries || retrying} onClick={() => setRetryOpen(scene.id)}><RefreshCw size={15} /> ลองสร้างใหม่</Button><Button variant="ghost" size="sm" disabled={!ready} onClick={() => asset && setPreviewAsset(asset)}><ImageIcon size={14} /> ดูตัวอย่าง</Button></div></Card>; })}</div><div className="cf-scene-review-desktop-action"><Button disabled={selectedCount !== scenes.length} onClick={() => router.push(`/projects/${projectId}/final?assembling=1`)}>รวมเป็นวิดีโอสุดท้าย <ArrowRight size={16} /></Button></div><StickyMobileActionBar><Button variant="outline" onClick={() => router.push(`/projects/${projectId}/storyboard`)}><ArrowLeft size={15} /> แก้ Storyboard</Button><Button disabled={selectedCount !== scenes.length} onClick={() => router.push(`/projects/${projectId}/final?assembling=1`)}>รวมเป็นวิดีโอสุดท้าย <ArrowRight size={16} /></Button></StickyMobileActionBar>{previewAsset ? <div className="cf-confirm-overlay" onClick={() => setPreviewAsset(null)}><Card className="cf-confirm-card" onClick={(event) => event.stopPropagation()}><VideoPreviewPlaceholder label={`Mock Video · ${previewAsset.resolution}`} tone="lavender" /><h2>ตัวอย่าง Scene</h2><p>Asset นี้บันทึกในโปรเจกต์แล้ว และพร้อมนำไปเลือกใช้</p><Button onClick={() => setPreviewAsset(null)}>ปิดตัวอย่าง</Button></Card></div> : null}{retryOpen ? <div className="cf-confirm-overlay"><Card className="cf-confirm-card"><XCircle size={24} /><h2>ยืนยันการลองสร้างใหม่</h2><p>{unlimitedGeneration ? "ช่วงทดสอบ: สร้าง Scene ได้ฟรีไม่จำกัด" : "ระบบจะตรวจสิทธิ์การลองใหม่ก่อนเริ่มงาน"}</p><div className="cf-modal-actions"><Button variant="outline" onClick={() => setRetryOpen(null)}>กลับไป</Button><Button disabled={retrying} onClick={() => void confirmRetry()}>{retrying ? "กำลังส่งงาน..." : "ยืนยันและลองใหม่"}</Button></div></Card></div> : null}</PageContainer>;
}
