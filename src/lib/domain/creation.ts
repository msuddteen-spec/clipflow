export function getCreationRecordId(requestId?: string) {
  return requestId ?? crypto.randomUUID();
}

export function buildMockProductAnalysis(input: { category?: string; sellingPoints: string[]; audience: string }) {
  return {
    source: "deterministic_form_analysis" as const,
    category: input.category ?? null,
    sellingPoints: input.sellingPoints,
    audience: input.audience,
  };
}
