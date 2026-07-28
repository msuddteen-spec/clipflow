export type User = {
  id: string;
  email: string;
  displayName: string;
  avatarUrl: string;
  onboardingCompleted: boolean;
  createdAt: string;
};

export type Product = {
  id: string;
  name: string;
  category: string;
  description: string;
  sellingPoints: string[];
  targetAudience: string;
  priceSatang: number;
  tiktokShopUrl?: string;
  prohibitedClaims: string[];
  createdAt: string;
  updatedAt: string;
};

export type ProductAsset = {
  id: string;
  productId: string;
  type: "image";
  url: string;
  previewUrl: string;
  filename: string;
  mimeType: string;
  isPrimary: boolean;
  createdAt: string;
};

export type ProjectMode = "quick" | "advanced";
export type ProjectStatus = "draft" | "analyzing" | "storyboard_ready" | "waiting_approval" | "generating" | "scene_review" | "assembling" | "completed" | "failed" | "archived";
export type BudgetType = "free" | "fixed" | "custom";

export type Project = {
  id: string;
  productId: string;
  name: string;
  mode: ProjectMode;
  status: ProjectStatus;
  contentFormat: string;
  targetDurationSeconds: number;
  sceneCount: number;
  resolution: "720p";
  maxRetries: number;
  budgetType: BudgetType;
  budgetLimitSatang: number;
  estimatedCostMinSatang: number;
  estimatedCostMaxSatang: number;
  actualCostSatang: number;
  createdAt: string;
  updatedAt: string;
};

export type StoryboardStatus = "draft" | "waiting_approval" | "approved";
export type Storyboard = { id: string; projectId: string; version: number; hookText: string; fullScript: string; estimatedDurationSeconds: number; status: StoryboardStatus; createdAt: string };

export type SceneType = "hook" | "problem" | "demo" | "benefit" | "proof" | "cta";
export type GenerationMethod = "ai_video" | "still_motion" | "storyboard_only";
export type SceneStatus = "draft" | "pending_approval" | "approved" | "skipped" | "queued" | "processing" | "ready_for_review" | "selected" | "rejected" | "failed";

export type Scene = {
  id: string;
  storyboardId: string;
  sceneNumber: number;
  startSecond: number;
  endSecond: number;
  type: SceneType;
  status: SceneStatus;
  visualDescription: string;
  voiceoverText: string;
  onScreenText: string;
  generationMethod: GenerationMethod;
  estimatedCostMinSatang: number;
  estimatedCostMaxSatang: number;
  previewImageUrl: string;
  previewVideoUrl?: string;
  rawImagePrompt: string;
  rawVideoPrompt: string;
  retryCount: number;
  maxRetries: number;
  createdAt: string;
  updatedAt: string;
};

export type GenerationJobType = "storyboard" | "video" | "audio" | "final_assembly";
export type GenerationJobStatus = "queued" | "processing" | "succeeded" | "failed" | "cancelled";
export type GenerationJob = { id: string; projectId: string; sceneId?: string; type: GenerationJobType; status: GenerationJobStatus; progress: number; attemptNumber: number; maxAttempts: number; estimatedCostSatang: number; actualCostSatang: number; errorMessage?: string; createdAt: string; startedAt?: string; completedAt?: string };

export type GeneratedAssetType = "storyboard_image" | "scene_video" | "scene_audio" | "final_video" | "clean_video" | "cover_image";
export type GeneratedAsset = { id: string; projectId: string; sceneId?: string; generationJobId: string; type: GeneratedAssetType; url: string; resolution: string; durationSeconds?: number; status: "candidate" | "selected" | "rejected"; createdAt: string };

export type PostingKit = { projectId: string; finalVideoUrl: string; cleanVideoUrl: string; covers: Array<{ id: string; label: string; url: string; selected: boolean }>; captions: Array<{ id: string; label: string; text: string; selected: boolean }>; hashtags: string[]; pinnedComments: string[]; replyTemplates: Array<{ question: string; reply: string }>; checklist: Array<{ id: string; label: string; checked: boolean }> };
export type CreditWallet = { userId: string; balanceSatang: number; freeSceneCredits: number; updatedAt: string };

export type GenerationCostSummary = { videoSceneCount: number; stillSceneCount: number; resolution: "720p"; maxRetries: number; minimumCostSatang: number; maximumCostSatang: number; walletBalanceSatang: number; budgetLimitSatang?: number };

export const sceneTypeLabels: Record<SceneType, string> = { hook: "Hook", problem: "ปัญหา", demo: "สาธิตสินค้า", benefit: "จุดเด่น", proof: "ความน่าเชื่อถือ", cta: "ปิดการขาย" };
export const projectStatusLabels: Record<ProjectStatus, string> = { draft: "ฉบับร่าง", analyzing: "กำลังวิเคราะห์", storyboard_ready: "Storyboard พร้อมแล้ว", waiting_approval: "รออนุมัติ", generating: "กำลังสร้างวิดีโอ", scene_review: "มี Scene รอตรวจ", assembling: "กำลังรวมคลิป", completed: "พร้อมโพสต์", failed: "มีบางอย่างผิดพลาด", archived: "เก็บถาวร" };
export const generationMethodLabels: Record<GenerationMethod, string> = { ai_video: "AI Video", still_motion: "ภาพนิ่ง Motion", storyboard_only: "Storyboard เท่านั้น" };
