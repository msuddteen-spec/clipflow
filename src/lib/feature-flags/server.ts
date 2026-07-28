import "server-only";

export function isUnlimitedGenerationEnabled() {
  const configuredValue = process.env.CLIPFLOW_UNLIMITED_GENERATION;
  if (process.env.NODE_ENV !== "production" && configuredValue === undefined) return true;
  return configuredValue?.trim().toLowerCase() === "true";
}
