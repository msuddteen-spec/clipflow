export type ProjectStatus = "draft" | "ready" | "processing" | "complete";

export type Project = {
  id: string;
  title: string;
  product: string;
  date: string;
  duration: string;
  scenes: number;
  status: ProjectStatus;
  palette: string;
  emoji: string;
  category: string;
};

export type Scene = {
  id: number;
  title: string;
  shot: string;
  duration: string;
  voiceover: string;
  visual: string;
  emoji: string;
  tone: string;
};

export const projects: Project[] = [
  {
    id: "p1",
    title: "ครีมกันแดดมิเนอรัล",
    product: "Sunfolk Daily UV Cream",
    date: "วันนี้",
    duration: "00:28",
    scenes: 5,
    status: "draft",
    palette: "peach",
    emoji: "🧴",
    category: "สกินแคร์",
  },
  {
    id: "p2",
    title: "เครื่องปั่นพกพา",
    product: "Blendie Mini Blender",
    date: "10 พ.ค. 2567",
    duration: "00:31",
    scenes: 5,
    status: "ready",
    palette: "apricot",
    emoji: "🥤",
    category: "ไลฟ์สไตล์",
  },
  {
    id: "p3",
    title: "เบาะรองหลังเพื่อสุขภาพ",
    product: "Cloudrest Lumbar Pillow",
    date: "8 พ.ค. 2567",
    duration: "00:34",
    scenes: 6,
    status: "processing",
    palette: "slate",
    emoji: "🪑",
    category: "สุขภาพ",
  },
  {
    id: "p4",
    title: "น้ำหอมกลิ่นใหม่",
    product: "Atelier Noon Eau de Parfum",
    date: "5 พ.ค. 2567",
    duration: "00:27",
    scenes: 4,
    status: "complete",
    palette: "rose",
    emoji: "🫧",
    category: "ความงาม",
  },
];

export const scenes: Scene[] = [
  {
    id: 1,
    title: "เปิดด้วยปัญหาที่เจอทุกวัน",
    shot: "ภาพใกล้ผิวหน้าในแสงแดดช่วงสาย",
    duration: "4.2 วิ",
    voiceover: "ออกแดดทุกวัน แต่ไม่อยากให้ผิวหนักและมันใช่ไหม?",
    visual: "peach",
    emoji: "🌤️",
    tone: "เปิดเรื่อง",
  },
  {
    id: 2,
    title: "แนะนำตัวช่วยที่เบาสบาย",
    shot: "มือหยิบหลอดครีมจากกระเป๋าผ้า",
    duration: "3.6 วิ",
    voiceover: "ตัวนี้คือกันแดดมิเนอรัลที่เราใช้ทุกเช้า",
    visual: "lavender",
    emoji: "🧴",
    tone: "แนะนำสินค้า",
  },
  {
    id: 3,
    title: "โชว์เนื้อสัมผัส",
    shot: "ปาดเนื้อครีมบนหลังมือแบบ close-up",
    duration: "4.0 วิ",
    voiceover: "เนื้อบาง เกลี่ยง่าย ไม่ทิ้งคราบขาว",
    visual: "cream",
    emoji: "✨",
    tone: "จุดเด่น",
  },
  {
    id: 4,
    title: "ผลลัพธ์หลังทา",
    shot: "ผิวดูเป็นธรรมชาติพร้อมออกไปข้างนอก",
    duration: "3.8 วิ",
    voiceover: "ผิวดูสบาย ไม่วอก พร้อมลุยทุกกิจกรรม",
    visual: "sky",
    emoji: "☀️",
    tone: "ผลลัพธ์",
  },
  {
    id: 5,
    title: "ปิดด้วยคำชวนซื้อ",
    shot: "สินค้าเด่นพร้อมข้อความส่วนลดบนหน้าจอ",
    duration: "5.0 วิ",
    voiceover: "กดตะกร้าไว้ได้เลย วันนี้มีโปรพิเศษนะ",
    visual: "coral",
    emoji: "🛍️",
    tone: "ปิดการขาย",
  },
];

export const navItems = [
  { id: "dashboard", label: "หน้าหลัก", icon: "home" },
  { id: "projects", label: "โปรเจกต์ของฉัน", icon: "folder" },
  { id: "templates", label: "เทมเพลต", icon: "layout" },
  { id: "products", label: "สินค้า", icon: "shopping-bag" },
  { id: "clips", label: "สต็อกคลิป", icon: "images" },
  { id: "brand", label: "แบรนด์คิท", icon: "briefcase" },
  { id: "settings", label: "การตั้งค่า", icon: "settings" },
] as const;

export const steps = ["สินค้า", "สไตล์", "สตอรี่บอร์ด", "พร้อมสร้าง"];

export const formatThaiCurrency = (value: number) =>
  new Intl.NumberFormat("th-TH").format(value);
