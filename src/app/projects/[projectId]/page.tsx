"use client";
import { useParams } from "next/navigation";
import { ProjectOverview } from "@/components/clipflow-project";
export default function ProjectPage() { const params = useParams<{ projectId: string }>(); return <ProjectOverview projectId={params.projectId} />; }
