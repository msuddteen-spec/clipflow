"use client";

import { useState } from "react";
import { Check, ChevronDown, Copy, Download, FileAudio, FileText, Film, Image as ImageIcon, Music2, Plus, Sparkles, Subtitles, Upload } from "lucide-react";
import { Badge, Button, Card } from "@/components/ui";
import { PageContainer } from "@/components/clipflow-shell";

type Scene = { id: string; title: string; kind: string; duration: string; image: string; prompt: string; continuity: string; voice: string; subtitle: string; status: string };

const scenes: Scene[] = [
  { id: "discovery", title: "แสงแรกเหนือสายน้ำ", kind: "Discovery", duration: "00:06", image: "#e9d7c9", prompt: "Cinematic wide shot of a quiet Thai riverside village at dawn, golden light breaking through mist, a young traveler standing on a wooden pier, gentle river ripples, realistic film still, vertical 9:16, no text", continuity: "เปิดจักรวาลสยามด้วยแสงสีทองและเสียงน้ำ ตัวละครยังไม่พูด ให้ผู้ชมรู้สึกว่ากำลังค้นพบบางสิ่ง", voice: "เสียงบรรยายหญิงไทยนุ่มลึก: เมื่อแสงแรกแตะผิวน้ำ ความลับของสยามก็เริ่มตื่นขึ้น", subtitle: "When the first light touches the water, Siam's secret begins to wake.", status: "พร้อมใช้" },
  { id: "knowledge", title: "ตำนานที่ลอยมากับคลื่น", kind: "Knowledge", duration: "00:08", image: "#d8d8e9", prompt: "Medium shot of the same Thai traveler opening an old palm-leaf manuscript beside the river, floating golden symbols reflected in water, mystical but grounded, cinematic lighting, vertical 9:16, keep costume and face consistent", continuity: "ต่อจาก Discovery: ใช้ท่านั่ง เสื้อผ้า และโทนแสงเดิม เพิ่มสมุดใบลานเป็นวัตถุเชื่อมฉาก", voice: "เสียงบรรยายชายไทยอบอุ่น: คนเฒ่าเล่าว่า ทุกสายน้ำจำเรื่องราวของผู้คนได้", subtitle: "The elders say every river remembers the stories of its people.", status: "ตรวจแล้ว" },
  { id: "crossing", title: "ประตูระหว่างภพ", kind: "Crossing", duration: "00:07", image: "#cadbd3", prompt: "Tracking shot as the traveler walks through a hidden archway of banyan roots, river village behind, subtle portal light ahead, Thai folklore realism, atmospheric depth, vertical 9:16, preserve character identity", continuity: "วัตถุจาก Knowledge ต้องอยู่ในมือซ้ายเมื่อเดินผ่านซุ้มไทร กล้องเคลื่อนจากขวาไปซ้าย", voice: "เสียงบรรยายหญิงไทยชวนติดตาม: แต่คืนนี้ สายน้ำกำลังพาเขาไปไกลกว่าความฝัน", subtitle: "But tonight, the river carries him farther than any dream.", status: "ร่าง" },
  { id: "echo", title: "เสียงเรียกจากอีกฟาก", kind: "Echo", duration: "00:09", image: "#d5cde0", prompt: "Close-up of the traveler looking across moonlit water, a distant silhouette under a banyan tree, restrained supernatural Thai atmosphere, cinematic shallow depth of field, vertical 9:16", continuity: "คงผ้าพาดไหล่และสมุดใบลาน เพิ่มแสงจันทร์แทนแสงทองเพื่อบอกว่าข้ามเวลาแล้ว", voice: "เสียงบรรยายชายไทยกระซิบ: แล้วเสียงนั้นก็เรียกชื่อเขาเป็นครั้งแรก", subtitle: "And then, for the first time, the voice called his name.", status: "ร่าง" },
];

const episodes = ["Episode 001 · แสงแรก", "Episode 002 · เมืองใต้น้ำ", "Episode 003 · ผู้เฝ้าประตู"];

function downloadText(filename: string, content: string) {
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const href = URL.createObjectURL(blob);
  const anchor = document.createElement("a"); anchor.href = href; anchor.download = filename; anchor.click(); URL.revokeObjectURL(href);
}

export function SiamWorkbench({ projectId }: { projectId: string }) {
  const [episode, setEpisode] = useState(episodes[0]);
  const [copied, setCopied] = useState("");
  const copy = async (value: string, label: string) => { await navigator.clipboard?.writeText(value); setCopied(label); window.setTimeout(() => setCopied(""), 1400); };
  return <PageContainer className="siam-workbench-page">
    <div className="siam-heading"><div><div className="siam-breadcrumb">Siam Universe <span>/</span> Season 01</div><h1>Scene Workbench</h1><p>เตรียมภาพตั้งต้นและ Prompt สำหรับ Google Flow ทีละซีน</p></div><div className="siam-heading-actions"><label className="siam-select"><span>{episode}</span><ChevronDown size={15} /><select value={episode} onChange={(event) => setEpisode(event.target.value)} aria-label="เลือก Episode">{episodes.map((item) => <option key={item}>{item}</option>)}</select></label><Button><Plus size={15} /> Episode ใหม่</Button></div></div>
    <div className="siam-workbench-toolbar"><div><strong>{episode.split(" · ")[0]}</strong><span> · {scenes.length} scenes · 00:30</span></div><div className="siam-toolbar-actions"><Badge tone="green"><Check size={13} /> 2 พร้อมส่ง</Badge><Button variant="outline" size="sm"><Upload size={14} /> อัปโหลดวิดีโอ</Button></div></div>
    <div className="siam-scene-stack">{scenes.map((scene, index) => <Card key={scene.id} className="siam-scene-row">
      <div className="siam-scene-preview"><div className="siam-scene-row-heading"><span className="siam-kicker"><Film size={14} /> SCENE {String(index + 1).padStart(2, "0")}</span><Badge tone={scene.status === "ร่าง" ? "neutral" : "green"}>{scene.status}</Badge></div><div className="siam-frame" style={{ background: scene.image }}><div className="siam-frame-glow" /><span className="siam-frame-label">ภาพตั้งต้น · 9:16</span><span className="siam-frame-mark">S</span></div><strong>{scene.title}</strong><small>{scene.kind} · {scene.duration}</small></div>
      <div className="siam-scene-details"><div className="siam-scene-detail-top"><div><span className="siam-kicker">GOOGLE FLOW</span><h2>{scene.title}</h2></div><div className="siam-inline-actions"><Button variant="outline" size="sm" onClick={() => downloadText(`${scene.id}-image-reference.txt`, `Siam Universe / ${scene.title}\nReference image path: storyboard-assets/${projectId}/${scene.id}.jpg`)}><Download size={14} /> ดาวน์โหลดรูป</Button><Button variant="outline" size="sm" onClick={() => copy(scene.prompt, `${scene.id}-prompt`)}>{copied === `${scene.id}-prompt` ? <><Check size={14} /> คัดลอกแล้ว</> : <><Copy size={14} /> คัดลอก Prompt</>}</Button></div></div><Field icon={<Sparkles size={14} />} label="Prompt Google Flow" value={scene.prompt} onCopy={() => copy(scene.prompt, `${scene.id}-prompt`)} copied={copied === `${scene.id}-prompt`} /><Field icon={<Sparkles size={14} />} label="Continuity" value={scene.continuity} onCopy={() => copy(scene.continuity, `${scene.id}-continuity`)} copied={copied === `${scene.id}-continuity`} /><div className="siam-scene-secondary"><Field icon={<FileAudio size={14} />} label="เสียงบรรยาย · ภาษาไทย" value={scene.voice} onCopy={() => copy(scene.voice, `${scene.id}-voice`)} copied={copied === `${scene.id}-voice`} /><Field icon={<Subtitles size={14} />} label="Subtitle · English" value={scene.subtitle} onCopy={() => copy(scene.subtitle, `${scene.id}-subtitle`)} copied={copied === `${scene.id}-subtitle`} /></div></div>
    </Card>)}</div>
    <div className="siam-bottom-kit"><KitItem icon={<Music2 />} title="Music prompt" detail="Suno · Thai mystical ambient" /><KitItem icon={<ImageIcon />} title="Cover image" detail="ยังไม่มี · อัปโหลดภาพปก" action={<Button variant="outline" size="sm"><Upload size={13} /> อัปโหลด</Button>} /><KitItem icon={<FileText />} title="Caption & Hashtags" detail="พร้อมคัดลอกสำหรับ TikTok" action={<Button variant="outline" size="sm" onClick={() => copy("เรื่องเล่าจากสายน้ำที่ไม่มีใครเคยเห็น ✦ #SiamUniverse #ThaiFolklore", "caption")}>{copied === "caption" ? "คัดลอกแล้ว" : <><Copy size={13} /> คัดลอก</>}</Button>} /></div>
  </PageContainer>;
}

function Field({ icon, label, value, onCopy, copied }: { icon: React.ReactNode; label: string; value: string; onCopy: () => void; copied: boolean }) { return <div className="siam-field"><div className="siam-field-label"><span>{icon} {label}</span><button onClick={onCopy}>{copied ? <><Check size={12} /> คัดลอกแล้ว</> : <><Copy size={12} /> คัดลอก</>}</button></div><p>{value}</p></div>; }
function KitItem({ icon, title, detail, action }: { icon: React.ReactNode; title: string; detail: string; action?: React.ReactNode }) { return <div className="siam-kit-item"><span className="siam-kit-icon">{icon}</span><div><strong>{title}</strong><small>{detail}</small></div>{action ?? <ChevronDown size={15} />}</div>; }
