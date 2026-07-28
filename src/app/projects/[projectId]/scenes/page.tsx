"use client";
import { useParams } from "next/navigation";
import { SceneReviewScreen } from "@/components/clipflow-generation";
export default function ScenesPage() { const params = useParams<{ projectId: string }>(); return <SceneReviewScreen projectId={params.projectId} />; }
