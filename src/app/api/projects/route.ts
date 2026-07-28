import { NextResponse } from "next/server";
import { z } from "zod";

import { getAuthContext } from "@/lib/supabase/context";
import { createAdminClient } from "@/lib/supabase/admin";
import { buildProductAssetPath, sanitizeStorageFilename } from "@/lib/storage-path";
import { mapProduct, mapProject } from "@/lib/supabase/mappers";
import { recordActivity, recordActivityOnce } from "@/lib/supabase/activity";
import { getProductImageValidationError, splitSellingPoints } from "@/lib/validations/product";
import { buildMockProductAnalysis, getCreationRecordId } from "@/lib/domain/creation";

const MAX_PRODUCT_IMAGES = 8;

const projectInputSchema = z.object({
  productId: z.string().uuid().optional(),
  requestId: z.string().uuid().optional(),
  productName: z.string().trim().min(1).max(160),
  category: z.string().trim().max(100).optional(),
  description: z.string().trim().max(2000).optional(),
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
    requestId: formValue(form, "requestId") || undefined,
    productName: formValue(form, "productName"),
    category: formValue(form, "category") || undefined,
    description: formValue(form, "description") || undefined,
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
  if (imageFiles.length < 1 || imageFiles.length > MAX_PRODUCT_IMAGES) return NextResponse.json({ error: "VALIDATION_ERROR", details: { images: ["กรุณาเพิ่มรูปสินค้า 1–8 รูป"] } }, { status: 400 });
  for (const file of imageFiles) {
    const validationError = getProductImageValidationError(file);
    if (validationError) return NextResponse.json({ error: "VALIDATION_ERROR", details: { images: [validationError] } }, { status: 400 });
  }

  const { supabase, user, workspace } = context;
  const existingProject = input.requestId
    ? await supabase.from("projects").select("*").eq("id", input.requestId).eq("workspace_id", workspace.id).maybeSingle()
    : { data: null, error: null };
  if (existingProject.error) return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });
  if (existingProject.data) {
    const [productResult, assetsResult] = await Promise.all([
      supabase.from("products").select("*").eq("id", existingProject.data.product_id).eq("workspace_id", workspace.id).single(),
      supabase.from("product_assets").select("*").eq("product_id", existingProject.data.product_id).eq("workspace_id", workspace.id).order("sort_order"),
    ]);
    if (productResult.error || !productResult.data || assetsResult.error) return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });
    return NextResponse.json({ project: mapProject(existingProject.data), product: mapProduct(productResult.data, assetsResult.data ?? []) });
  }

  const cleanup = async (paths: string[], assetIds: string[], createdProductId?: string) => {
    if (assetIds.length) await supabase.from("product_assets").delete().in("id", assetIds);
    if (paths.length) await supabase.storage.from("product-assets").remove(paths);
    if (createdProductId) {
      try {
        await createAdminClient().from("products").delete().eq("id", createdProductId).eq("workspace_id", workspace.id);
      } catch (error) {
        const safeError = error as { code?: string; message?: string };
        console.error("[projects] product cleanup failed", { code: safeError.code, message: safeError.message });
      }
    }
  };

  let productId = input.productId;
  let productWasCreated = false;
  if (productId) {
    const { data: existingProduct, error: productLookupError } = await supabase.from("products").select("id").eq("id", productId).eq("workspace_id", workspace.id).maybeSingle();
    if (productLookupError) return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });
    if (!existingProduct) return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  }

  let product;
  if (productId) {
    const result = await supabase.from("products").update({ name: input.productName, category: input.category || null, description: input.description || null, selling_points: splitSellingPoints(input.sellingPoints), target_audience: input.audience, price_satang: input.priceSatang ?? null, tiktok_shop_url: input.tiktokShopUrl || null, prohibited_claims: input.prohibitedClaims || null }).eq("id", productId).eq("workspace_id", workspace.id).select("*").single();
    if (result.error || !result.data) return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });
    product = result.data;
  } else {
    productId = getCreationRecordId(input.requestId);
    const result = await supabase.from("products").insert({ id: productId, workspace_id: workspace.id, created_by: user.id, name: input.productName, category: input.category || null, description: input.description || null, selling_points: splitSellingPoints(input.sellingPoints), target_audience: input.audience, price_satang: input.priceSatang ?? null, tiktok_shop_url: input.tiktokShopUrl || null, prohibited_claims: input.prohibitedClaims || null, status: "active" }).select("*").single();
    if (result.error?.code === "23505" && input.requestId) {
      const existing = await supabase.from("products").select("*").eq("id", productId).eq("workspace_id", workspace.id).single();
      if (existing.error || !existing.data) return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });
      product = existing.data;
      productWasCreated = false;
    } else if (result.error || !result.data) return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });
    else {
      product = result.data;
      productWasCreated = true;
    }
  }

  const uploadedPaths: string[] = [];
  const uploadedAssets = [];
  for (const [index, file] of imageFiles.entries()) {
    const assetId = crypto.randomUUID();
    const path = buildProductAssetPath(workspace.id, productId, assetId, sanitizeStorageFilename(file.name));
    const upload = await supabase.storage.from("product-assets").upload(path, await file.arrayBuffer(), { contentType: file.type, upsert: false });
    if (upload.error) {
      await cleanup(uploadedPaths, uploadedAssets.map((asset) => asset.id), productWasCreated ? productId : undefined);
      return NextResponse.json({ error: "STORAGE_UPLOAD_FAILED" }, { status: 400 });
    }
    uploadedPaths.push(path);
    const assetResult = await supabase.from("product_assets").insert({ id: assetId, workspace_id: workspace.id, product_id: productId, created_by: user.id, asset_type: "image", storage_bucket: "product-assets", storage_path: path, filename: file.name, mime_type: file.type, file_size_bytes: file.size, is_primary: false, sort_order: index }).select("*").single();
    if (assetResult.error || !assetResult.data) {
      await cleanup([...uploadedPaths], uploadedAssets.map((asset) => asset.id), productWasCreated ? productId : undefined);
      return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });
    }
    uploadedAssets.push(assetResult.data);
  }

  const projectId = getCreationRecordId(input.requestId);
  const projectResult = await supabase.from("projects").insert({ id: projectId, workspace_id: workspace.id, product_id: productId, created_by: user.id, name: input.projectName ?? input.productName, mode: "quick", status: "analyzing", content_format: input.contentFormat ?? "AI เลือกให้", target_duration_seconds: input.targetDurationSeconds, scene_count: input.sceneCount, resolution: "720p", max_retries: input.maxRetries, budget_type: input.budgetType, budget_limit_satang: input.budgetLimitSatang, estimated_cost_min_satang: input.estimatedCostMinSatang, estimated_cost_max_satang: input.estimatedCostMaxSatang, actual_cost_satang: 0, settings: { contentFormat: input.contentFormat ?? "AI เลือกให้", create_request_id: input.requestId ?? null, mock_analysis: buildMockProductAnalysis({ category: input.category, sellingPoints: splitSellingPoints(input.sellingPoints), audience: input.audience }) } }).select("*").single();
  if (projectResult.error?.code === "23505" && input.requestId) {
    await cleanup(uploadedPaths, uploadedAssets.map((asset) => asset.id));
    const existing = await supabase.from("projects").select("*").eq("id", projectId).eq("workspace_id", workspace.id).single();
    const [existingProduct, existingAssets] = await Promise.all([
      supabase.from("products").select("*").eq("id", existing.data?.product_id ?? "").eq("workspace_id", workspace.id).single(),
      supabase.from("product_assets").select("*").eq("product_id", existing.data?.product_id ?? "").eq("workspace_id", workspace.id).order("sort_order"),
    ]);
    if (existing.error || !existing.data || existingProduct.error || !existingProduct.data || existingAssets.error) return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });
    return NextResponse.json({ project: mapProject(existing.data), product: mapProduct(existingProduct.data, existingAssets.data ?? []) });
  }
  if (projectResult.error || !projectResult.data) {
    await cleanup(uploadedPaths, uploadedAssets.map((asset) => asset.id), productWasCreated ? productId : undefined);
    return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });
  }

  const clearPrimaryResult = await supabase.from("product_assets").update({ is_primary: false }).eq("product_id", productId).eq("workspace_id", workspace.id);
  if (clearPrimaryResult.error) {
    await cleanup(uploadedPaths, uploadedAssets.map((asset) => asset.id), productWasCreated ? productId : undefined);
    return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });
  }
  const primaryAsset = uploadedAssets[0];
  const primaryResult = await supabase.from("product_assets").update({ is_primary: true }).eq("id", primaryAsset.id).eq("product_id", productId).eq("workspace_id", workspace.id);
  if (primaryResult.error) {
    await cleanup(uploadedPaths, uploadedAssets.map((asset) => asset.id), productWasCreated ? productId : undefined);
    return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });
  }

  try {
    const activityInput = {
      workspaceId: workspace.id,
      userId: user.id,
      projectId: projectResult.data.id,
      entityType: "product",
      entityId: product.id,
    } as const;
    if (input.requestId) {
      await recordActivityOnce({ ...activityInput, action: productWasCreated ? "product_created" : "product_updated" }, `product-create:${input.requestId}`);
      await recordActivityOnce({ ...activityInput, action: "project_created", entityType: "project", entityId: projectResult.data.id }, `project-create:${input.requestId}`);
    } else {
      await recordActivity({ ...activityInput, action: productWasCreated ? "product_created" : "product_updated" });
      await recordActivity({ ...activityInput, action: "project_created", entityType: "project", entityId: projectResult.data.id });
    }
  } catch {
    return NextResponse.json({ error: "DATABASE_ERROR" }, { status: 500 });
  }

  return NextResponse.json({ project: mapProject(projectResult.data), product: mapProduct(product, uploadedAssets) });
}
