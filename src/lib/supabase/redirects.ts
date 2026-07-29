const REDIRECT_BASE = "https://clipflow.local";

export function safeNextPath(value: string | null | undefined, fallback = "/siam/project-blendie/scenes") {
  if (!value) return fallback;
  try {
    const url = new URL(value, REDIRECT_BASE);
    if (url.origin !== REDIRECT_BASE || !url.pathname.startsWith("/") || url.pathname.startsWith("//")) return fallback;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return fallback;
  }
}
