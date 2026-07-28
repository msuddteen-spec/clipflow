import type { Scene, Storyboard } from "@/types/domain";
export const mockStoryboards: Storyboard[] = [
  { id: "story-sunfolk-v1", projectId: "project-sunfolk", version: 1, hookText: "ออกแดดทุกวัน แต่ไม่อยากให้ผิวหนักและมันใช่ไหม?", fullScript: "เปิดด้วยปัญหาผิวช่วงกลางวัน แล้วแนะนำกันแดดเนื้อบางที่ใช้ง่ายทุกเช้า", estimatedDurationSeconds: 18, status: "waiting_approval", createdAt: "2024-05-12T06:30:00.000Z" },
  { id: "story-blendie-v1", projectId: "project-blendie", version: 1, hookText: "เช้าที่รีบมาก ก็ยังได้สมูทตี้แก้วโปรด", fullScript: "พกเครื่องปั่นไปออฟฟิศ ชงง่าย ล้างง่าย แล้วกลับไปทำงานต่อ", estimatedDurationSeconds: 18, status: "approved", createdAt: "2024-05-10T08:00:00.000Z" },
];

const now = "2024-05-12T06:30:00.000Z";
const sceneBase = [
  ["scene-sun-1", "hook", "เปิดด้วยภาพคนรีบออกจากบ้านในแสงแดด", "ออกแดดทุกวัน แต่ไม่อยากให้ผิวหนักและมันใช่ไหม?", "กันแดดที่หยิบใช้ได้ทุกเช้า", "ai_video"],
  ["scene-sun-2", "problem", "โชว์ผิวและเนื้อครีมก่อนทา", "เราอยากได้กันแดดที่เบาและเกลี่ยง่าย", "เนื้อบางเบา เกลี่ยง่าย", "still_motion"],
  ["scene-sun-3", "benefit", "ปาดเนื้อครีมบนหลังมือแบบ close-up", "เนื้อบาง ไม่ทิ้งคราบขาว พร้อมออกไปข้างนอก", "ไม่ทิ้งคราบขาว", "ai_video"],
  ["scene-sun-4", "cta", "หยิบสินค้าใส่กระเป๋าพร้อมขึ้นรถ", "กดตะกร้าไว้ได้เลย วันนี้มีโปรพิเศษนะ", "กดตะกร้าไว้ได้เลย", "still_motion"],
] as const;

export const mockScenes: Scene[] = sceneBase.map(([id, type, visualDescription, voiceoverText, onScreenText, generationMethod], index) => ({ id, storyboardId: "story-sunfolk-v1", sceneNumber: index + 1, startSecond: index * 4, endSecond: index * 4 + 4, type, status: "pending_approval", visualDescription, voiceoverText, onScreenText, generationMethod, estimatedCostMinSatang: generationMethod === "ai_video" ? 400 : 150, estimatedCostMaxSatang: generationMethod === "ai_video" ? 800 : 350, previewImageUrl: "", rawImagePrompt: `ภาพสินค้าในฉากที่ ${index + 1}`, rawVideoPrompt: `วิดีโอแนวตั้งสำหรับฉากที่ ${index + 1}`, retryCount: 0, maxRetries: 1, createdAt: now, updatedAt: now }));
