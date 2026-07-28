import { NextResponse } from "next/server";
import { z } from "zod";

import { getAuthContext } from "@/lib/supabase/context";
import { buildProductAssetPath, sanitizeStorageFilename } from "@/lib/storage-path";
import { mapProduct, mapProject } from "@/lib/supabase/mappers";
import { recordActivity } from "@/lib/supabase/activity";

const projectInputSchema = z.object({
  productId: z.string().uuid().optional(),
  productName: z.string().trim().min(1).max(160),
  sellingPoints: z.string().trim().min(1).max(1500),
  audience: z.string().trim().min(1).max(160),
  priceSatang: z.coerce.number().int().min(0).optional(),
  tiktokShopUrl: z.union([z.literal(""), z.string().url()]).optional(),
  prohibitedClaims: z.string().max(1500).optional(),
  projectName: z.string().trim().min(1).max(160).optional(),
  contentFormat: z.string().trim().max(100).optional(),
  budgetType: z.enum(["free", "fixed", "custom"]),
  budgetLimitSatang: z.coerce.number().int().min(0),
  estimatedCostMinSatang: z.coerce.number().int().min(0),
  estimatedCostMaxSatang: z.coerce.number().int().min(0),
  sceneCount: z.coerce.number().int().min(1).max(12).default(4),
  targetDurationSeconds: z.coerce.number().int().positive().max(180).default(18),
  maxRetries: z.coerce.number().int().min(0).max(3).default(1),
});

function formValue(form: FormData, key: string) {
  const value = form.get(key);
  return typeof value === "string" ? value : undefined;
}

export async function POST(request: Request) {
  const context = await getAuthContext();
  if (!context) return NextResponse.json({ error: "AUTH_REQUIRED" }, { status: 401 });

  const form = await request.formData();
  const parsed = projectInputSchema.safeParse({
    productId: formValue(form, "productId") || undefined,
    productName: formValue(form, "productName"),
    sellingPoints: formValue(form, "sellingPoints"),
    audience: formValue(form, "audience"),
    priceSatang: formValue(form, "priceSatang") || undefined,
    tiktokShopUrl: formValue(form, "tiktokShopUrl") || "",
    prohibitedClaims: formValue(form, "prohibitedClaims") ?? "",
    projectName: formValue(form, "projectName") || undefined,
    contentFormat: formValue(form, "contentFormat") || undefined,
    budgetType: formValue(form, "budgetType"),
    budgetLimitSatang: formValue(form, "budgetLimitSatang") ?? "0",
    estimatedCostMinSatang: formValue(form, "estimatedCostMinSatang") ?? "0",
    estimatedCostMaxSatang: formValue(form, "estimatedCostMaxSatang") ?? "0",
    sceneCount: formValue(form, "sceneCount") ?? "4",
    targetDurationSeconds: formValue(form, "targetDurationSeconds") ?? "18",
    maxRetries: formValue(form, "maxRetries") ?? "1",
  });
  if (!parsed.success) return NextResponse.json({ error: "VALIDATION_ERROR", details: parsed.error.flatten().fieldErrors }, { status: 400 });

  const input = parsed.data;
  const imageFiles = form.getAll("images").filter((value): value is File => value instanceof File && value.size > 0);
  if (imageFiles.length < 1 || imageFiles.length > 8) return NextResponse.json({ error: "VALIDATION_ERROR" }, { status: 400 });
  for (const file of imageFiles) {
    if (!file.type.startsWith("image/") || file.size > 10 * 1024 * 1024) {
      return NextResponse.json({ error: "VALIDATION_ERROR" }, { status: 400 });
    }
  }

  const { supabase, user, workspace } = context;
  let productId = input.productId;
  let productWasCreated = false;
  if (productId) {
    const { data: existingProduct, error: productLookupError } = await supabase.from("products").select("id").eq("id", productId).eq("workspace_id", workspace.id).maybeSingle();
    if (productLookupError) return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });
    if (!existingProduct) productId = undefined;
  }

  let product;
  if (productId) {
    const result = await supabase.from("products").update({ name: input.productName, selling_points: input.sellingPoints.split(/,|\n/).map((item) => item.trim()).filter(Boolean), target_audience: input.audience, price_satang: input.priceSatang ?? null, tiktok_shop_url: input.tiktokShopUrl || null, prohibited_claims: input.prohibitedClaims || null }).eq("id", productId).eq("workspace_id", workspace.id).select("*").single();
    if (result.error || !result.data) return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });
    product = result.data;
  } else {
    const result = await supabase.from("products").insert({ workspace_id: workspace.id, created_by: user.id, name: input.productName, selling_points: input.sellingPoints.split(/,|\n/).map((item) => item.trim()).filter(Boolean), target_audience: input.audience, price_satang: input.priceSatang ?? null, tiktok_shop_url: input.tiktokShopUrl || null, prohibited_claims: input.prohibitedClaims || null, status: "active" }).select("*").single();
    if (result.error || !result.data) return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });
    product = result.data;
    productId = product.id;
    productWasCreated = true;
  }

  const uploadedPaths: string[] = [];
  const uploadedAssets = [];
  for (const [index, file] of imageFiles.entries()) {
    const assetId = crypto.randomUUID();
    const path = buildProductAssetPath(workspace.id, productId, assetId, sanitizeStorageFilename(file.name));
    const upload = await supabase.storage.from("product-assets").upload(path, await file.arrayBuffer(), { contentType: file.type, upsert: false });
    if (upload.error) {
      if (uploadedPaths.length) await supabase.storage.from("product-assets").remove(uploadedPaths);
      return NextResponse.json({ error: "STORAGE_UPLOAD_FAILED" }, { status: 400 });
    }
    uploadedPaths.push(path);
    const assetResult = await supabase.from("product_assets").insert({ id: assetId, workspace_id: workspace.id, product_id: productId, created_by: user.id, asset_type: "image", storage_bucket: "product-assets", storage_path: path, filename: file.name, mime_type: file.type, file_size_bytes: file.size, is_primary: false, sort_order: index }).select("*").single();
    if (assetResult.error || !assetResult.data) {
      await supabase.storage.from("product-assets").remove([path]);
      return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });
    }
    uploadedAssets.push(assetResult.data);
  }

  const projectResult = await supabase.from("projects").insert({ workspace_id: workspace.id, product_id: productId, created_by: user.id, name: input.projectName ?? input.productName, mode: "quick", status: "analyzing", content_format: input.contentFormat ?? "AI เลือกให้", target_duration_seconds: input.targetDurationSeconds, scene_count: input.sceneCount, resolution: "720p", max_retries: input.maxRetries, budget_type: input.budgetType, budget_limit_satang: input.budgetLimitSatang, estimated_cost_min_satang: input.estimatedCostMinSatang, estimated_cost_max_satang: input.estimatedCostMaxSatang, actual_cost_satang: 0, settings: { contentFormat: input.contentFormat ?? "AI เลือกให้" } }).select("*").single();
  if (projectResult.error || !projectResult.data) {
    await supabase.from("product_assets").delete().in("id", uploadedAssets.map((asset) => asset.id));
    await supabase.storage.from("product-assets").remove(uploadedPaths);
    return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });
  }

  const clearPrimaryResult = await supabase.from("product_assets").update({ is_primary: false }).eq("product_id", productId).eq("workspace_id", workspace.id);
  if (clearPrimaryResult.error) return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });
  const primaryAsset = uploadedAssets[0];
  const primaryResult = await supabase.from("product_assets").update({ is_primary: true }).eq("id", primaryAsset.id).eq("product_id", productId).eq("workspace_id", workspace.id);
  if (primaryResult.error) return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });

  try {
    await recordActivity({
      workspaceId: workspace.id,
      userId: user.id,
      projectId: projectResult.data.id,
      action: productWasCreated ? "product_created" : "product_updated",
      entityType: "product",
      entityId: product.id,
    });
    await recordActivity({
      workspaceId: workspace.id,
      userId: user.id,
      projectId: projectResult.data.id,
      action: "project_created",
      entityType: "project",
      entityId: projectResult.data.id,
    });
  } catch {
    return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });
  }

  return NextResponse.json({ project: mapProject(projectResult.data), product: mapProduct(product, uploadedAssets) });
}
