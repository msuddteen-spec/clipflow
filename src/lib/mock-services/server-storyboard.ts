import type { ProductRow, ProjectRow } from "@/types/database";

export type StoryboardGenerationInput = {
  product: ProductRow;
  project: ProjectRow;
};

export type StoryboardGenerationResult = {
  hookText: string;
  fullScript: string;
  estimatedDurationSeconds: number;
  scenes: Array<{
    sceneNumber: number;
    startSecond: number;
    endSecond: number;
    sceneType: "hook" | "problem" | "demo" | "benefit" | "proof" | "cta";
    visualDescription: string;
    voiceoverText: string;
    onScreenText: string;
    generationMethod: "ai_video" | "still_motion" | "storyboard_only";
    estimatedCostMinSatang: number;
    estimatedCostMaxSatang: number;
    rawImagePrompt: string;
    rawVideoPrompt: string;
  }>;
};

const sceneTypes = ["hook", "demo", "benefit", "cta", "cta"] as const;

export class MockStoryboardGenerator {
  async generate({ product, project }: StoryboardGenerationInput): Promise<StoryboardGenerationResult> {
    const sellingPoints = Array.isArray(product.selling_points) ? product.selling_points.filter((value): value is string => typeof value === "string") : [];
    const name = product.name;
    const point = sellingPoints[0] ?? "ใช้งานง่าย";
    const sceneCount = Math.min(Math.max(project.scene_count, 1), 5);
    const durationPerScene = project.target_duration_seconds / sceneCount;
    return {
      hookText: `ถ้ายังหา ${name} ที่ ${point} อยู่ ลองดูวิธีนี้ก่อน`,
      fullScript: `เริ่มจากปัญหาที่คนใช้เจอ แล้วแนะนำ ${name} พร้อมสาธิต ${point} ปิดท้ายด้วยคำชวนให้กดดูรายละเอียดสินค้า`,
      estimatedDurationSeconds: project.target_duration_seconds,
      scenes: Array.from({ length: sceneCount }, (_, index) => {
        const sceneNumber = index + 1;
        const startSecond = Number((index * durationPerScene).toFixed(1));
        const endSecond = Number(((index + 1) * durationPerScene).toFixed(1));
        const sceneType = sceneTypes[sceneCount === 4 ? index : Math.min(index, sceneTypes.length - 1)];
        const method = index === sceneCount - 1 ? "still_motion" : "ai_video";
        return {
          sceneNumber,
          startSecond,
          endSecond,
          sceneType,
          visualDescription: `${sceneType === "hook" ? "เปิดด้วยภาพสินค้าเด่น ๆ" : "สาธิตการใช้งานสินค้า"} ในเฟรมแนวตั้ง 9:16`,
          voiceoverText: sceneType === "hook" ? `นี่คือ ${name} ที่ช่วยให้เริ่มต้นได้ง่ายขึ้น` : `จุดเด่นคือ ${point} เหมาะกับ${product.target_audience ?? "คนที่ต้องการความสะดวก"}`,
          onScreenText: sceneType === "cta" ? "กดดูรายละเอียดสินค้าได้เลย" : point,
          generationMethod: method,
          estimatedCostMinSatang: method === "ai_video" ? 300 : 50,
          estimatedCostMaxSatang: method === "ai_video" ? 600 : 100,
          rawImagePrompt: `Thai TikTok Shop product scene for ${name}`,
          rawVideoPrompt: `Vertical product demonstration for ${name}`,
        };
      }),
    };
  }
}
