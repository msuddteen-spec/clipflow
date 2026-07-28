export type PersistedGenerationJobStatus = "queued" | "processing" | "succeeded" | "failed" | "cancelled";
export type GenerationStatus = "queued" | "running" | "completed" | "failed";

const TERMINAL_STATUSES: PersistedGenerationJobStatus[] = ["succeeded", "failed", "cancelled"];

const TRANSITIONS: Record<PersistedGenerationJobStatus, PersistedGenerationJobStatus[]> = {
  queued: ["processing"],
  processing: ["processing", "succeeded", "failed"],
  succeeded: ["succeeded"],
  failed: ["failed"],
  cancelled: ["cancelled"],
};

export function canTransitionGenerationJob(
  from: PersistedGenerationJobStatus,
  to: PersistedGenerationJobStatus,
  options: { retry?: boolean } = {},
) {
  if (from === "failed" && to === "queued") return options.retry === true;
  return TRANSITIONS[from].includes(to);
}

export function displayGenerationStatus(status: PersistedGenerationJobStatus): GenerationStatus | "cancelled" {
  if (status === "processing") return "running";
  if (status === "succeeded") return "completed";
  return status;
}

export function isGenerationTerminal(status: PersistedGenerationJobStatus) {
  return TERMINAL_STATUSES.includes(status);
}

export function shouldStopGenerationPolling(statuses: PersistedGenerationJobStatus[]) {
  return statuses.every(isGenerationTerminal);
}

export function advanceMockGenerationProgress(progress: number) {
  if (progress >= 100) return 100;
  if (progress < 35) return 35;
  if (progress < 70) return 70;
  return 100;
}

export function buildMockGeneratedAssetId(jobId: string) {
  return jobId;
}

export function canRetryGenerationScene(status: string, retryCount: number, maxRetries: number) {
  return ["failed", "ready_for_review", "rejected"].includes(status) && retryCount < maxRetries;
}
