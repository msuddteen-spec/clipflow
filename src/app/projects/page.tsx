"use client";
import { useMemo, useState } from "react";
import { Filter, Plus, Search, SlidersHorizontal } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button, EmptyState } from "@/components/ui";
import { PageContainer } from "@/components/clipflow-shell";
import { CFProjectCard } from "@/components/clipflow-dashboard";
import { usePrototype } from "@/providers/prototype-provider";
import { projectStatusLabels } from "@/types/domain";

export default function ProjectsPage() { const router = useRouter(); const { projects, products } = usePrototype(); const [query, setQuery] = useState(""); const [status, setStatus] = useState("all"); const filtered = useMemo(() => projects.filter((project) => (status === "all" || project.status === status) && project.name.toLowerCase().includes(query.toLowerCase())), [projects, query, status]); return <PageContainer><div className="cf-page-heading"><div><h1>โปรเจกต์ของฉัน</h1><p>จัดการไอเดีย สตอรี่บอร์ด และคลิปทั้งหมด</p></div><Button onClick={() => router.push("/create")}><Plus size={18} /> สร้างคลิปใหม่</Button></div><div className="cf-filter-row"><div className="cf-search"><Search size={17} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="ค้นหาโปรเจกต์" /></div><div className="cf-filter-select"><Filter size={15} /><select value={status} onChange={(event) => setStatus(event.target.value)}><option value="all">ทุกสถานะ</option>{Object.entries(projectStatusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></div><button className="cf-filter-mobile"><SlidersHorizontal size={17} /> ตัวกรอง</button></div>{filtered.length ? <div className="cf-project-grid cf-project-grid-all">{filtered.map((project) => <CFProjectCard key={project.id} project={project} product={products.find((product) => product.id === project.productId)} onClick={() => router.push(`/projects/${project.id}`)} />)}</div> : <EmptyState title="ยังไม่มีโปรเจกต์ที่ตรงกัน" description="ลองเปลี่ยนคำค้นหา หรือลองเริ่มสร้างคลิปใหม่จากรูปสินค้า" action={<Button onClick={() => router.push("/create")}>สร้างคลิปใหม่</Button>} />}</PageContainer>; }
