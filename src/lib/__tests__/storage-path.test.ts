import { describe, expect, it } from "vitest";

import { buildProductAssetPath, sanitizeStorageFilename } from "@/lib/storage-path";

const workspaceId = "11111111-1111-4111-8111-111111111111";
const productId = "22222222-2222-4222-8222-222222222222";
const assetId = "33333333-3333-4333-8333-333333333333";

describe("workspace-scoped storage paths", () => {
  it("sanitizes a filename and keeps the workspace as the first segment", () => {
    expect(sanitizeStorageFilename("หน้าสินค้า / ใหม่?.jpg")).toBe(".jpg");
    expect(buildProductAssetPath(workspaceId, productId, assetId, "product photo.jpg")).toBe(`${workspaceId}/${productId}/${assetId}-product-photo.jpg`);
  });

  it("rejects non-UUID path components", () => {
    expect(() => buildProductAssetPath("not-a-workspace", productId, assetId, "photo.jpg")).toThrow();
  });
});
