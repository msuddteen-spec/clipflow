"use client";
/* eslint-disable @next/next/no-img-element */

import { useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, ArrowRight, Camera, Check, ChevronRight, ImagePlus, Info, Link2, Palette, Plus, Sparkles, Trash2, Video, WandSparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { Alert, Badge, Button, Card, Input, Label, StepProgress, Textarea } from "@/components/ui";
import { PageContainer, StickyMobileActionBar } from "@/components/clipflow-shell";
import { usePrototype } from "@/providers/prototype-provider";
import { formatTHB, formatTHBRange } from "@/lib/formatting";
import { getProductImageValidationError, productFormSchema, type ProductFormValues } from "@/lib/validations/product";
import type { BudgetType } from "@/types/domain";

const schema = productFormSchema;
type FormValues = ProductFormValues;
const budgetOptions: Array<{ id: BudgetType | "10" | "20" | "50"; label: string; amount: number; note: string }> = [{ id: "free", label: "ฟรี", amount: 0, note: "Animatic Preview + สคริปต์" }, { id: "10", label: "฿10", amount: 1000, note: "วางแผนคลิปสั้น" }, { id: "20", label: "฿20", amount: 2000, note: "เหมาะกับคลิป 4 Scene" }, { id: "50", label: "฿50", amount: 5000, note: "เผื่อสร้างหลายเวอร์ชัน" }];

export function CreateProjectScreen() {
  const router = useRouter();
  const { createProject, generateStoryboard } = usePrototype();
  const [step, setStep] = useState(0);
  const [style, setStyle] = useState("ปัญหา → ทางออก");
  const [budget, setBudget] = useState<BudgetType | "10" | "20" | "50">("free");
  const [images, setImages] = useState<Array<{ id: string; url: string; name: string; file: File }>>([]);
  const [submitting, setSubmitting] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const requestId = useRef(crypto.randomUUID());
  const form = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: { productName: "", category: "", description: "", sellingPoints: "", audience: "", price: "", shopUrl: "", claims: "" } });
  const selectedBudget = budgetOptions.find((item) => item.id === budget) ?? budgetOptions[0];
  const estimate = budget === "free" ? [0, 0] : [Math.round(selectedBudget.amount * 0.8), selectedBudget.amount];

  const handleFiles = (files: FileList | null) => {
    if (!files) return;
    setImageError(null);
    const available = Array.from(files).slice(0, 8 - images.length);
    const invalid = available.map(getProductImageValidationError).find(Boolean);
    if (invalid) {
      setImageError(invalid);
      return;
    }
    const next = available.map((file) => ({ id: `${crypto.randomUUID()}-${file.name}`, url: URL.createObjectURL(file), name: file.name, file }));
    setImages((current) => [...current, ...next]);
  };

  const removeImage = (id: string) => setImages((current) => {
    const image = current.find((item) => item.id === id);
    if (image) URL.revokeObjectURL(image.url);
    return current.filter((item) => item.id !== id);
  });

  const next = async () => {
    setSubmitError(null);
    if (step === 0 && images.length === 0) {
      setImageError("กรุณาเพิ่มรูปสินค้าอย่างน้อย 1 รูป");
      return;
    }
    if (step === 1 && !(await form.trigger())) return;
    if (step < 3) {
      setStep((current) => current + 1);
      return;
    }
    setSubmitting(true);
    const values = form.getValues();
    try {
      const project = await createProject({ requestId: requestId.current, productName: values.productName, category: values.category, description: values.description, sellingPoints: values.sellingPoints, targetAudience: values.audience, priceSatang: values.price ? Math.round(Number(values.price) * 100) : undefined, tiktokShopUrl: values.shopUrl, prohibitedClaims: values.claims, name: values.productName, contentFormat: style, budgetType: budget === "free" ? "free" : "fixed", budgetLimitSatang: selectedBudget.amount, estimatedCostMinSatang: estimate[0], estimatedCostMaxSatang: estimate[1], sceneCount: 4, targetDurationSeconds: 18, maxRetries: 1, assetFiles: images.map((image) => image.file) });
      await generateStoryboard(project);
      router.push(`/projects/${project.id}/storyboard`);
    } catch {
      setSubmitError("บันทึกข้อมูลไม่สำเร็จ กรุณาตรวจข้อมูลและลองอีกครั้ง");
    } finally {
      setSubmitting(false);
    }
  };
  return <PageContainer className="cf-create-page"><div className="cf-create-top"><button className="cf-back-link" onClick={() => router.push("/home")}><ArrowLeft size={17} /> กลับหน้าหลัก</button><Badge tone="lavender">โปรเจกต์ใหม่</Badge><span>ข้อมูลจะถูกบันทึกในบัญชีของคุณ</span></div><div className="cf-page-heading"><div><h1>สร้างคลิปใหม่</h1><p>ตอบคำถามสั้น ๆ แล้วให้ ClipFlow ช่วยจัดโครงเรื่องให้ค่ะ</p></div><div className="cf-create-format"><Video size={17} /><span>แนวตั้ง 9:16 · <strong>720p</strong></span></div></div><StepProgress current={step + 1} total={4} />{submitError ? <Alert tone="error"><Info size={16} /> {submitError}</Alert> : null}<div className="cf-create-layout"><Card className="cf-create-main">{step === 0 ? <ImageStep images={images} onFiles={handleFiles} onRemove={removeImage} imageError={imageError} /> : step === 1 ? <DetailsStep form={form} /> : step === 2 ? <StyleBudgetStep style={style} onStyle={setStyle} budget={budget} onBudget={setBudget} /> : <ReviewStep form={form} images={images} style={style} budget={budget} estimate={estimate} />}</Card><CreateSummary step={step} budget={budget} estimate={estimate} /></div><StickyMobileActionBar><Button variant="ghost" disabled={step === 0 || submitting} onClick={() => setStep((current) => current - 1)}><ArrowLeft size={16} /> ย้อนกลับ</Button><Button size="lg" disabled={submitting} onClick={next}>{submitting ? "กำลังบันทึกข้อมูล..." : step === 3 ? "สร้าง Storyboard" : "ถัดไป"}<ArrowRight size={17} /></Button></StickyMobileActionBar><div className="cf-create-desktop-actions"><Button variant="ghost" disabled={step === 0 || submitting} onClick={() => setStep((current) => current - 1)}><ArrowLeft size={16} /> ย้อนกลับ</Button><Button size="lg" disabled={submitting} onClick={next}>{submitting ? "กำลังบันทึกข้อมูล..." : step === 3 ? "สร้าง Storyboard" : "ถัดไป"}<ArrowRight size={17} /></Button></div></PageContainer>;
}

function ImageStep({ images, onFiles, onRemove, imageError }: { images: Array<{ id: string; url: string; name: string }>; onFiles: (files: FileList | null) => void; onRemove: (id: string) => void; imageError: string | null }) { const cameraInputRef = useRef<HTMLInputElement>(null); return <div className="cf-form-step"><div className="cf-step-heading"><span className="cf-step-icon cf-step-coral"><ImagePlus size={21} /></span><div><h2>เพิ่มรูปสินค้า</h2><p>เริ่มต้นได้จากรูปสินค้าเพียง 1 รูป</p></div></div><div className="cf-upload-zone"><input id="product-images" type="file" accept=".jpg,.jpeg,.png,.webp,.heic,.heif,image/jpeg,image/png,image/webp,image/heic,image/heif" multiple onChange={(event) => onFiles(event.target.files)} /><label htmlFor="product-images"><span><ImagePlus size={25} /></span><strong>เลือกรูปจากคลัง</strong><small>เลือกจากแอปรูปภาพหรือไฟล์ในเครื่อง โดยจะไม่เปิดกล้องอัตโนมัติ</small><em>รองรับ JPG, PNG, WebP และรูปจาก iPhone (HEIC) · ไม่เกิน 10 MB ต่อรูป</em></label></div><input ref={cameraInputRef} hidden id="product-images-camera" type="file" accept="image/*" capture="environment" onChange={(event) => onFiles(event.target.files)} /><Button type="button" variant="outline" className="cf-camera-upload-button" onClick={() => cameraInputRef.current?.click()}><Camera size={17} /> ถ่ายรูปใหม่</Button>{imageError ? <small className="cf-field-error" role="alert">{imageError}</small> : null}{images.length ? <div className="cf-upload-previews">{images.map((image, index) => <div key={image.id} className="cf-upload-preview"><img src={image.url} alt={`Product image ${index + 1}`} /><button type="button" onClick={() => onRemove(image.id)} aria-label="ลบรูป"><Trash2 size={15} /></button>{index === 0 ? <Badge tone="lavender">รูปหลัก</Badge> : null}</div>)}</div> : <div className="cf-upload-empty"><ImagePlus size={18} /><span>แนะนำให้ใช้ภาพด้านหน้า แพ็กเกจ และภาพขณะใช้งาน</span></div>}<Alert tone="info"><Info size={16} /> รูปจะอัปโหลดอย่างปลอดภัยไปยังพื้นที่ส่วนตัวของคุณเมื่อกดสร้าง Storyboard</Alert></div>; }

function DetailsStep({ form }: { form: ReturnType<typeof useForm<FormValues>> }) { return <div className="cf-form-step"><div className="cf-step-heading"><span className="cf-step-icon cf-step-blue"><WandSparkles size={21} /></span><div><h2>เล่าเรื่องสินค้า</h2><p>ข้อมูลสั้น ๆ นี้ช่วยให้สคริปต์เป็นเสียงของแบรนด์คุณ</p></div></div><div className="cf-form-grid"><div><Label htmlFor="product-name">ชื่อสินค้า</Label><Input id="product-name" {...form.register("productName")} />{form.formState.errors.productName && <small className="cf-field-error">{form.formState.errors.productName.message}</small>}</div><div><Label htmlFor="category">หมวดหมู่ <span>ถ้ามี</span></Label><Input id="category" {...form.register("category")} placeholder="เช่น เครื่องใช้ไฟฟ้า" />{form.formState.errors.category && <small className="cf-field-error">{form.formState.errors.category.message}</small>}</div><div className="cf-form-wide"><Label htmlFor="description">คำอธิบายสินค้า <span>ถ้ามี</span></Label><Textarea id="description" rows={2} {...form.register("description")} placeholder="เล่าให้สั้น ๆ ว่าสินค้านี้ช่วยอะไร" />{form.formState.errors.description && <small className="cf-field-error">{form.formState.errors.description.message}</small>}</div><div><Label htmlFor="audience">กลุ่มลูกค้าหลัก</Label><select id="audience" className="cf-input" {...form.register("audience")}><option value="">เลือกกลุ่มลูกค้า</option><option>พนักงานออฟฟิศ</option><option>นักเรียน</option><option>คนอยู่หอ</option><option>คุณแม่</option><option>คนรักสุขภาพ</option></select>{form.formState.errors.audience && <small className="cf-field-error">{form.formState.errors.audience.message}</small>}</div><div className="cf-form-wide"><Label htmlFor="selling-points">จุดเด่นสินค้า</Label><Textarea id="selling-points" rows={3} {...form.register("sellingPoints")} />{form.formState.errors.sellingPoints && <small className="cf-field-error">{form.formState.errors.sellingPoints.message}</small>}<div className="cf-suggestion-row">{["พกพาสะดวก", "ใช้งานง่าย", "ล้างง่าย", "ชาร์จ USB-C", "ราคาเข้าถึงง่าย"].map((item) => <button key={item} type="button" onClick={() => form.setValue("sellingPoints", `${form.getValues("sellingPoints")}${form.getValues("sellingPoints") ? ", " : ""}${item}`)}><Plus size={12} /> {item}</button>)}</div></div><div><Label htmlFor="price">ราคา (บาท) <span>ถ้ามี</span></Label><Input id="price" inputMode="decimal" {...form.register("price")} />{form.formState.errors.price && <small className="cf-field-error">{form.formState.errors.price.message}</small>}</div><div><Label htmlFor="shop-url">ลิงก์ TikTok Shop <span>ถ้ามี</span></Label><div className="cf-input-with-icon"><Link2 size={15} /><Input id="shop-url" {...form.register("shopUrl")} placeholder="https://" /></div>{form.formState.errors.shopUrl && <small className="cf-field-error">{form.formState.errors.shopUrl.message}</small>}</div><div className="cf-form-wide"><Label htmlFor="claims">ข้อห้ามหรือข้อมูลที่ต้องระวัง <span>ถ้ามี</span></Label><Input id="claims" {...form.register("claims")} />{form.formState.errors.claims && <small className="cf-field-error">{form.formState.errors.claims.message}</small>}</div></div></div>; }

function StyleBudgetStep({ style, onStyle, budget, onBudget }: { style: string; onStyle: (value: string) => void; budget: BudgetType | "10" | "20" | "50"; onBudget: (value: BudgetType | "10" | "20" | "50") => void }) { return <div className="cf-form-step"><div className="cf-step-heading"><span className="cf-step-icon cf-step-lavender"><Palette size={21} /></span><div><h2>เลือกสไตล์และงบ</h2><p>เริ่มจากตัวเลือกที่เหมาะกับเป้าหมายของคลิป</p></div></div><h3 className="cf-subsection-title">รูปแบบการเล่าเรื่อง</h3><div className="cf-style-grid">{["AI เลือกให้", "ปัญหา → ทางออก", "รีวิวเหมือนผู้ใช้จริง", "สาธิตสินค้า", "3 จุดเด่น"].map((item) => <button key={item} className={style === item ? "selected" : ""} onClick={() => onStyle(item)}><span>{item === "สาธิตสินค้า" ? "🎥" : item === "3 จุดเด่น" ? "✦" : "💬"}</span><strong>{item}</strong>{style === item ? <Check size={15} /> : null}</button>)}</div><h3 className="cf-subsection-title">งบประมาณต่อโปรเจกต์</h3><div className="cf-budget-grid">{budgetOptions.map((option) => <button key={option.id} className={budget === option.id ? "selected" : ""} onClick={() => onBudget(option.id)}><strong>{option.label}</strong><small>{option.note}</small>{budget === option.id ? <Check size={15} /> : null}</button>)}</div>{budget === "free" ? <Alert tone="info"><Sparkles size={16} /> โหมดฟรีจะสร้าง Animatic Preview จากภาพ Storyboard พร้อมสคริปต์ ซับ และจังหวะคลิป แต่ยังไม่สร้าง AI Video จริง</Alert> : <Alert tone="warning"><Info size={16} /> ระบบจะแสดงค่าใช้จ่ายโดยประมาณก่อนทุกการสร้างวิดีโอ</Alert>}</div>; }

function ReviewStep({ form, images, style, budget, estimate }: { form: ReturnType<typeof useForm<FormValues>>; images: Array<{ url: string }>; style: string; budget: string; estimate: number[] }) { const values = form.getValues(); return <div className="cf-form-step"><div className="cf-step-heading"><span className="cf-step-icon cf-step-green"><Check size={21} /></span><div><h2>ตรวจสอบก่อนสร้าง</h2><p>แก้ไขข้อมูลได้ทุกส่วนก่อนสร้าง Storyboard</p></div></div><div className="cf-review-product"><span>{images[0] ? <img src={images[0].url} alt="รูปสินค้าหลัก" /> : "🥤"}</span><div><strong>{values.productName}</strong><small>{values.audience} · 4 Scene</small></div><Badge tone="lavender">720p</Badge></div><div className="cf-review-list"><ReviewRow label="จุดเด่นสินค้า" value={values.sellingPoints} /><ReviewRow label="รูปแบบ" value={style} /><ReviewRow label="ความยาว" value="18 วินาที" /><ReviewRow label="Retry สูงสุด" value="1 ครั้ง" /><ReviewRow label="งบ" value={budget === "free" ? "ฟรี · Animatic Preview" : formatTHB(estimate[1])} /></div><Alert tone="success"><Check size={16} /> คุณจะได้ตรวจ Storyboard ก่อนเริ่มสร้างวิดีโอจริงทุกครั้ง</Alert></div>; }
function ReviewRow({ label, value }: { label: string; value: string }) { return <div className="cf-review-row"><span>{label}</span><strong>{value}</strong><ChevronRight size={15} /></div>; }
function CreateSummary({ step, budget, estimate }: { step: number; budget: string; estimate: number[] }) { return <Card className="cf-create-summary"><div className="cf-card-heading"><div><span className="cf-card-kicker"><Sparkles size={15} /> สรุปโปรเจกต์</span><h2>{step + 1} / 4</h2></div><span className="cf-format-chip">720p</span></div><div className="cf-summary-detail"><span>รูปแบบ</span><strong>แนวตั้ง 9:16</strong><span>ความยาว</span><strong>18 วินาที</strong><span>จำนวน Scene</span><strong>4 Scene</strong><span>Retry</span><strong>1 ครั้ง</strong></div><div className="cf-summary-cost"><small>ค่าใช้จ่ายโดยประมาณ</small><strong>{budget === "free" ? "ฟรี" : formatTHBRange(estimate[0], estimate[1])}</strong><span>{budget === "free" ? "Animatic Preview เท่านั้น" : "ยืนยันอีกครั้งก่อนสร้าง"}</span></div></Card>; }
