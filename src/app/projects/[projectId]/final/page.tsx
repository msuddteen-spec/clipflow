"use client";
import { useParams, useSearchParams } from "next/navigation";
import { FinalScreen, PostingKitScreen } from "@/components/clipflow-final";
export default function FinalPage() { const params = useParams<{ projectId: string }>(); const query = useSearchParams(); return query.get("kit") === "1" ? <PostingKitScreen projectId={params.projectId} /> : <FinalScreen projectId={params.projectId} />; }
