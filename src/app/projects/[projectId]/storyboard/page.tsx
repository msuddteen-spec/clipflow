"use client";
import { useParams } from "next/navigation";
import { StoryboardScreen } from "@/components/clipflow-storyboard";
export default function StoryboardPage() { const params = useParams<{ projectId: string }>(); return <StoryboardScreen projectId={params.projectId} />; }
