"use client";
import { useParams } from "next/navigation";
import { GenerationScreen } from "@/components/clipflow-generation";
export default function GeneratePage() { const params = useParams<{ projectId: string }>(); return <GenerationScreen projectId={params.projectId} />; }
