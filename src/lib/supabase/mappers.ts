import type { CreditWallet, GeneratedAsset, GenerationJob, Product, ProductAsset, Project, Scene, Storyboard, User } from "@/types/domain";
import type { CreditWalletRow, GeneratedAssetRow, GenerationJobRow, ProductAssetRow, ProductRow, ProjectRow, SceneRow, StoryboardRow } from "@/types/database";

function stringArray(value: unknown) {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

export function mapProfileToUser(row: { id: string; email: string | null; display_name: string | null; avatar_url: string | null; onboarding_completed: boolean; created_at: string }): User {
  return { id: row.id, email: row.email ?? "", displayName: row.display_name ?? "ผู้ใช้ ClipFlow", avatarUrl: row.avatar_url ?? "", onboardingCompleted: row.onboarding_completed, createdAt: row.created_at };
}

export function mapProduct(row: ProductRow, assets: ProductAssetRow[] = [], signedUrls = new Map<string, string>()): Product & { assets: ProductAsset[] } {
  const mappedAssets = assets.map((asset): ProductAsset => ({
    id: asset.id,
    productId: asset.product_id,
    type: "image",
    url: signedUrls.get(asset.id) ?? "",
    previewUrl: signedUrls.get(asset.id) ?? "",
    filename: asset.filename ?? "product-image",
    mimeType: asset.mime_type ?? "image/jpeg",
    isPrimary: asset.is_primary,
    createdAt: asset.created_at,
  }));
  return {
    id: row.id,
    name: row.name,
    category: row.category ?? "สินค้า",
    description: row.description ?? "",
    sellingPoints: stringArray(row.selling_points),
    targetAudience: row.target_audience ?? "",
    priceSatang: row.price_satang ?? 0,
    tiktokShopUrl: row.tiktok_shop_url ?? undefined,
    prohibitedClaims: row.prohibited_claims?.split(/\r?\n|,/).map((item) => item.trim()).filter(Boolean) ?? [],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    assets: mappedAssets,
  };
}

export function mapProject(row: ProjectRow): Project {
  return {
    id: row.id,
    productId: row.product_id,
    name: row.name,
    mode: row.mode as Project["mode"],
    status: row.status as Project["status"],
    contentFormat: row.content_format ?? "AI เลือกให้",
    targetDurationSeconds: row.target_duration_seconds,
    sceneCount: row.scene_count,
    resolution: "720p",
    maxRetries: row.max_retries,
    budgetType: row.budget_type as Project["budgetType"],
    budgetLimitSatang: row.budget_limit_satang ?? 0,
    estimatedCostMinSatang: row.estimated_cost_min_satang,
    estimatedCostMaxSatang: row.estimated_cost_max_satang,
    actualCostSatang: row.actual_cost_satang,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapStoryboard(row: StoryboardRow): Storyboard {
  return { id: row.id, projectId: row.project_id, version: row.version, hookText: row.hook_text ?? "", fullScript: row.full_script ?? "", estimatedDurationSeconds: row.estimated_duration_seconds ?? 0, status: row.status as Storyboard["status"], createdAt: row.created_at };
}

export function mapScene(row: SceneRow, signedUrl = ""): Scene {
  return { id: row.id, storyboardId: row.storyboard_id, sceneNumber: row.scene_number, startSecond: Number(row.start_second), endSecond: Number(row.end_second), type: row.scene_type as Scene["type"], status: row.status as Scene["status"], visualDescription: row.visual_description ?? "", voiceoverText: row.voiceover_text ?? "", onScreenText: row.on_screen_text ?? "", generationMethod: row.generation_method as Scene["generationMethod"], estimatedCostMinSatang: row.estimated_cost_min_satang, estimatedCostMaxSatang: row.estimated_cost_max_satang, previewImageUrl: signedUrl, rawImagePrompt: row.raw_image_prompt ?? "", rawVideoPrompt: row.raw_video_prompt ?? "", retryCount: row.retry_count, maxRetries: row.max_retries, createdAt: row.created_at, updatedAt: row.updated_at };
}

export function mapJob(row: Pick<GenerationJobRow, "id" | "project_id" | "scene_id" | "job_type" | "status" | "progress" | "attempt_number" | "max_attempts" | "estimated_cost_satang" | "actual_cost_satang" | "error_message" | "created_at" | "started_at" | "completed_at">): GenerationJob {
  return { id: row.id, projectId: row.project_id, sceneId: row.scene_id ?? undefined, type: row.job_type as GenerationJob["type"], status: row.status as GenerationJob["status"], progress: row.progress, attemptNumber: row.attempt_number, maxAttempts: row.max_attempts, estimatedCostSatang: row.estimated_cost_satang, actualCostSatang: row.actual_cost_satang, errorMessage: row.error_message ?? undefined, createdAt: row.created_at, startedAt: row.started_at ?? undefined, completedAt: row.completed_at ?? undefined };
}

export function mapGeneratedAsset(row: GeneratedAssetRow): GeneratedAsset {
  return { id: row.id, projectId: row.project_id, sceneId: row.scene_id ?? undefined, generationJobId: row.generation_job_id ?? "", type: row.asset_type as GeneratedAsset["type"], url: "", resolution: row.resolution ?? "720p", durationSeconds: row.duration_seconds ?? undefined, status: row.status as GeneratedAsset["status"], createdAt: row.created_at };
}

export function mapWallet(row: CreditWalletRow, userId: string): CreditWallet {
  return { userId, balanceSatang: row.balance_satang, freeSceneCredits: row.free_scene_credits, updatedAt: row.updated_at };
}
