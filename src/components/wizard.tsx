"use client";

import * as React from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { ArrowLeft, ArrowRight, Check, ImagePlus, Info, Link2, Mic2, Palette, Sparkles, Upload, Video, WandSparkles } from "lucide-react";
import { Button, Card, Divider } from "@/components/ui";
import { steps } from "@/lib/data";
import { cn } from "@/lib/utils";

const projectSchema = z.object({
  title: z.string().min(2, "ใส่ชื่อโปรเจกต์อย่างน้อย 2 ตัวอักษร"),
  product: z.string().min(2, "ใส่ชื่อสินค้าหรือแบรนด์"),
  audience: z.string().min(1, "เลือกกลุ่มเป้าหมาย"),
});

type ProjectForm = z.infer<typeof projectSchema>;

export function Stepper({ active }: { active: number }) {
  return <div className="wizard-stepper">{steps.map((step, index) => <div key={step} className={cn("wizard-step", index <= active && "wizard-step-done", index === active && "wizard-step-current")}><span>{index < active ? <Check size={15} /> : index + 1}</span><small>{step}</small>{index < steps.length - 1 ? <i /> : null}</div>)}</div>;
}

export function ProjectWizard({ onBack, onComplete }: { onBack: () => void; onComplete: () => void }) {
  const [step, setStep] = React.useState(0);
  const [style, setStyle] = React.useState("friendly");
  const form = useForm<ProjectForm>({ resolver: zodResolver(projectSchema), defaultValues: { title: "ครีมกันแดดมิเนอรัล", product: "Sunfolk Daily UV Cream", audience: "ผู้หญิงวัยทำงาน 25–34 ปี" } });
  const next = async () => {
    if (step === 0) {
      const valid = await form.trigger();
      if (!valid) return;
    }
    if (step === 3) onComplete();
    else setStep((current) => current + 1);
  };

  return (
    <div className="workflow-shell screen-content">
      <div className="workflow-header"><button className="back-link" onClick={onBack}><ArrowLeft size={17} /> กลับหน้าหลัก</button><span className="workflow-kicker"><Sparkles size={15} /> โปรเจกต์ใหม่</span><span className="workflow-save">บันทึกอัตโนมัติแล้ว</span></div>
      <div className="wizard-title"><div><h1>สร้างวิดีโอใหม่</h1><p>ตอบคำถามสั้น ๆ แล้วให้เราช่วยจัดโครงเรื่องให้คุณ</p></div><div className="wizard-format"><Video size={17} /><span><small>รูปแบบวิดีโอ</small><strong>แนวตั้ง 9:16 · 720p</strong></span></div></div>
      <Stepper active={step} />
      <div className="wizard-layout"><Card className="wizard-main">{step === 0 ? <ProductStep form={form} /> : step === 1 ? <StyleStep value={style} onChange={setStyle} /> : step === 2 ? <StoryboardPlanStep /> : <FinalStep style={style} />}</Card><WizardAside step={step} /></div>
      <div className="wizard-footer"><Button variant="ghost" onClick={() => step === 0 ? onBack() : setStep((current) => current - 1)}><ArrowLeft size={17} /> ย้อนกลับ</Button><Button size="lg" onClick={next}>{step === 3 ? "ดูสตอรี่บอร์ด" : "ถัดไป"}<ArrowRight size={18} /></Button></div>
    </div>
  );
}

function ProductStep({ form }: { form: ReturnType<typeof useForm<ProjectForm>> }) {
  return <div className="form-step"><div className="step-heading"><span className="step-icon step-icon-coral"><ShoppingBagIcon /></span><div><h2>เริ่มจากสินค้า</h2><p>เล่าให้เรารู้ว่าคุณอยากขายอะไร แล้วเราจะช่วยวางเรื่องให้</p></div></div><div className="form-stack"><label>ชื่อโปรเจกต์<input {...form.register("title")} placeholder="เช่น ครีมกันแดดซัมเมอร์" />{form.formState.errors.title ? <em className="field-error">{form.formState.errors.title.message}</em> : null}</label><label>ชื่อสินค้า / แบรนด์<input {...form.register("product")} placeholder="ชื่อสินค้าของคุณ" />{form.formState.errors.product ? <em className="field-error">{form.formState.errors.product.message}</em> : null}</label><label>กลุ่มเป้าหมาย<select {...form.register("audience")}><option value="ผู้หญิงวัยทำงาน 25–34 ปี">ผู้หญิงวัยทำงาน 25–34 ปี</option><option value="นักศึกษาและวัยเริ่มทำงาน">นักศึกษาและวัยเริ่มทำงาน</option><option value="คุณแม่ยุคใหม่">คุณแม่ยุคใหม่</option></select></label><div className="upload-box"><span><ImagePlus size={22} /></span><div><strong>เพิ่มรูปสินค้า</strong><small>ลากไฟล์มาวาง หรือเลือกจากเครื่องของคุณ</small></div><Button variant="outline" size="sm"><Upload size={15} /> เลือกรูป</Button></div><div className="input-with-icon"><Link2 size={17} /><input placeholder="วางลิงก์สินค้า (ถ้ามี)" /></div></div></div>;
}

function StyleStep({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const options = [{ id: "friendly", title: "เป็นกันเอง", copy: "เหมือนเพื่อนแนะนำของดีให้เพื่อน", icon: "😊", colors: "#ffe7df" }, { id: "clean", title: "คลีน & พรีเมียม", copy: "เรียบหรู สบายตา เน้นคุณภาพ", icon: "✦", colors: "#eceaff" }, { id: "energetic", title: "สนุก & สดใส", copy: "จังหวะไว สีสันชวนหยุดดู", icon: "⚡", colors: "#e5f0ff" }];
  return <div className="form-step"><div className="step-heading"><span className="step-icon step-icon-lavender"><Palette size={21} /></span><div><h2>เลือกสไตล์วิดีโอ</h2><p>เลือกโทนที่เข้ากับแบรนด์และกลุ่มคนดูของคุณ</p></div></div><div className="style-options">{options.map((option) => <button type="button" key={option.id} className={cn("style-option", value === option.id && "style-option-selected")} onClick={() => onChange(option.id)}><span className="style-preview" style={{ background: option.colors }}>{option.icon}</span><span><strong>{option.title}</strong><small>{option.copy}</small></span><span className="radio-dot" /></button>)}</div><div className="sound-choice"><div className="sound-icon"><Mic2 size={19} /></div><div><strong>เพลงประกอบ</strong><small>ให้ระบบเลือกเพลงที่กำลังเป็นที่นิยม</small></div><button className="toggle" aria-label="เปิดเพลงประกอบ"><span /></button></div></div>;
}

function StoryboardPlanStep() {
  return <div className="form-step"><div className="step-heading"><span className="step-icon step-icon-blue"><WandSparkles size={20} /></span><div><h2>กำหนดโครงเรื่อง</h2><p>เราจะแบ่งวิดีโอออกเป็นฉากสั้น ๆ ให้ตรวจสอบได้ง่าย</p></div></div><div className="plan-list"><PlanRow number="01" title="เปิดด้วยปัญหา" copy="หยุดสายตาคนดูใน 3 วินาทีแรก" active /><PlanRow number="02" title="แนะนำสินค้า" copy="โชว์สินค้าและจุดเด่นที่น่าจดจำ" active /><PlanRow number="03" title="สาธิตการใช้" copy="ทำให้คนดูเห็นภาพว่าสินค้าช่วยอย่างไร" active /><PlanRow number="04" title="ปิดการขาย" copy="ชวนกดตะกร้าด้วยข้อเสนอที่ชัดเจน" active /></div><div className="info-callout"><Info size={17} /><span>คุณจะได้ตรวจสอบทุกฉากก่อนเริ่มสร้างวิดีโอจริง</span></div></div>;
}

function PlanRow({ number, title, copy, active }: { number: string; title: string; copy: string; active?: boolean }) {
  return <div className={cn("plan-row", active && "plan-row-active")}><span className="plan-number">{number}</span><div><strong>{title}</strong><small>{copy}</small></div><Check size={17} /></div>;
}

function FinalStep({ style }: { style: string }) {
  return <div className="form-step"><div className="step-heading"><span className="step-icon step-icon-green"><Check size={20} /></span><div><h2>พร้อมสร้างสตอรี่บอร์ด</h2><p>ตรวจสอบรายละเอียดให้เรียบร้อยก่อนดูโครงเรื่องที่เราวางให้</p></div></div><div className="review-summary"><ReviewRow label="สินค้า" value="Sunfolk Daily UV Cream" /><ReviewRow label="กลุ่มเป้าหมาย" value="ผู้หญิงวัยทำงาน 25–34 ปี" /><ReviewRow label="สไตล์" value={style === "friendly" ? "เป็นกันเอง" : style === "clean" ? "คลีน & พรีเมียม" : "สนุก & สดใส"} /><ReviewRow label="รูปแบบ" value="แนวตั้ง 9:16 · 720p" /><ReviewRow label="จำนวนฉาก" value="5 ฉาก · ประมาณ 00:28" /></div><div className="info-callout info-callout-purple"><Sparkles size={17} /><span>การสร้างสตอรี่บอร์ดครั้งนี้ไม่มีค่าใช้จ่าย คุณจะได้ตรวจสอบก่อนทุกครั้ง</span></div></div>;
}

function ReviewRow({ label, value }: { label: string; value: string }) { return <div className="review-row"><span>{label}</span><strong>{value}</strong><Check size={16} /></div>; }

function WizardAside({ step }: { step: number }) {
  return <aside className="wizard-aside"><div className="aside-heading"><Sparkles size={16} /><strong>สรุปโปรเจกต์</strong></div><div className="aside-product"><span>🧴</span><div><strong>Sunfolk Daily UV Cream</strong><small>สกินแคร์ · 5 ฉาก</small></div></div><Divider /><div className="aside-detail"><span>คุณภาพวิดีโอ</span><strong>720p HD</strong></div><div className="aside-detail"><span>อัตราส่วน</span><strong>9:16 แนวตั้ง</strong></div><div className="aside-detail"><span>ลองสร้างซ้ำได้</span><strong>สูงสุด 1 ครั้ง</strong></div><div className="aside-note"><Info size={15} /> ปรับแก้สตอรี่บอร์ดได้ก่อนเริ่มสร้างวิดีโอ</div><div className="aside-progress"><span>ความคืบหน้า</span><strong>{step + 1} / 4</strong><div className="progress-track"><div className="progress-value progress-lavender" style={{ width: `${((step + 1) / 4) * 100}%` }} /></div></div></aside>;
}

function ShoppingBagIcon() { return <span className="bag-glyph">▣</span>; }
