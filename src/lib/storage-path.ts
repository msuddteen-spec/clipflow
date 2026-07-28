const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function sanitizeStorageFilename(filename: string) {
  const normalized = filename.normalize("NFKC").replace(/[^a-zA-Z0-9._-]+/g, "-");
  return normalized.replace(/^-+|-+$/g, "").slice(0, 100) || "image";
}

function assertUuid(value: string, label: string) {
  if (!UUID_PATTERN.test(value)) throw new Error(`${label} must be a UUID`);
}

export function buildProductAssetPath(workspaceId: string, productId: string, assetId: string, filename: string) {
  assertUuid(workspaceId, "workspaceId");
  assertUuid(productId, "productId");
  assertUuid(assetId, "assetId");
  return `${workspaceId}/${productId}/${assetId}-${sanitizeStorageFilename(filename)}`;
}

export function buildStoryboardAssetPath(workspaceId: string, projectId: string, storyboardId: string, sceneId: string) {
  assertUuid(workspaceId, "workspaceId");
  assertUuid(projectId, "projectId");
  assertUuid(storyboardId, "storyboardId");
  assertUuid(sceneId, "sceneId");
  return `${workspaceId}/${projectId}/${storyboardId}/${sceneId}.webp`;
}

export function buildGeneratedAssetPath(workspaceId: string, projectId: string, sceneId: string, assetId: string, extension = "mp4") {
  assertUuid(workspaceId, "workspaceId");
  assertUuid(projectId, "projectId");
  assertUuid(sceneId, "sceneId");
  assertUuid(assetId, "assetId");
  return `${workspaceId}/${projectId}/${sceneId}/${assetId}.${sanitizeStorageFilename(extension)}`;
}
