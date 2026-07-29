"use client";
import { useParams } from "next/navigation";
import { SiamWorkbench } from "@/components/siam-workbench";
export default function ScenesPage() { const params = useParams<{ projectId: string }>(); return <SiamWorkbench projectId={params.projectId} />; }
