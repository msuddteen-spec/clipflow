import { NextResponse } from "next/server";

import { BootstrapStageError, ensureUserBootstrap } from "@/lib/supabase/bootstrap";
import { getAuthContext } from "@/lib/supabase/context";
import { mapJob, mapProduct, mapProject, mapScene, mapStoryboard, mapWallet, mapProfileToUser } from "@/lib/supabase/mappers";
import { createClient } from "@/lib/supabase/server";
import { isUnlimitedGenerationEnabled } from "@/lib/feature-flags/server";
import type { ProductAssetRow } from "@/types/database";

export async function GET() {
  const authClient = await createClient();
  const {
    data: { user: authUser },
  } = await authClient.auth.getUser();
  if (!authUser) return NextResponse.json({ error: "AUTH_REQUIRED" }, { status: 401 });

  try {
    await ensureUserBootstrap(authUser);
  } catch (error) {
    const code = error instanceof BootstrapStageError ? error.code : "DATABASE_ERROR";
    return NextResponse.json({ error: code }, { status: 500 });
  }

  const context = await getAuthContext();
  if (!context) return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });

  const { supabase, user, workspace } = context;
  const [profileResult, productsResult, assetsResult, projectsResult, storyboardsResult, scenesResult, jobsResult, walletResult] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).single(),
    supabase.from("products").select("*").eq("workspace_id", workspace.id).order("updated_at", { ascending: false }),
    supabase.from("product_assets").select("*").eq("workspace_id", workspace.id).order("sort_order"),
    supabase.from("projects").select("*").eq("workspace_id", workspace.id).order("updated_at", { ascending: false }),
    supabase.from("storyboards").select("*").eq("workspace_id", workspace.id).order("version", { ascending: false }),
    supabase.from("scenes").select("*").eq("workspace_id", workspace.id).order("scene_number"),
    supabase.from("generation_jobs").select("id,project_id,scene_id,created_by,job_type,status,progress,attempt_number,max_attempts,estimated_cost_satang,actual_cost_satang,error_message,created_at,started_at,completed_at,workspace_id,idempotency_key").eq("workspace_id", workspace.id).order("created_at", { ascending: false }),
    supabase.from("credit_wallets").select("*").eq("workspace_id", workspace.id).single(),
  ]);

  const firstError = [profileResult, productsResult, assetsResult, projectsResult, storyboardsResult, scenesResult, jobsResult, walletResult].find((result) => result.error)?.error;
  if (firstError || !profileResult.data || !walletResult.data) {
    return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });
  }

  const productAssets = (assetsResult.data ?? []) as ProductAssetRow[];
  const signedUrls = new Map<string, string>();
  await Promise.all(productAssets.map(async (asset) => {
    const { data } = await supabase.storage.from(asset.storage_bucket).createSignedUrl(asset.storage_path, 300);
    if (data?.signedUrl) signedUrls.set(asset.id, data.signedUrl);
  }));

  const products = (productsResult.data ?? []).map((product) => mapProduct(product, productAssets.filter((asset) => asset.product_id === product.id), signedUrls));
  const storyboardRows = storyboardsResult.data ?? [];
  const sceneRows = scenesResult.data ?? [];

  return NextResponse.json({
    user: mapProfileToUser(profileResult.data),
    unlimitedGeneration: isUnlimitedGenerationEnabled(),
    workspace: { id: workspace.id, name: workspace.name },
    products,
    projects: (projectsResult.data ?? []).map(mapProject),
    storyboards: storyboardRows.map(mapStoryboard),
    scenes: sceneRows.map((scene) => mapScene(scene, scene.preview_image_path ? signedUrls.get(scene.id) ?? "" : "")),
    jobs: (jobsResult.data ?? []).map(mapJob),
    wallet: mapWallet(walletResult.data, user.id),
  });
}
