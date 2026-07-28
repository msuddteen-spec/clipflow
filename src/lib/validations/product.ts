import { z } from "zod";

export const MAX_PRODUCT_IMAGE_BYTES = 10 * 1024 * 1024;

export const PRODUCT_IMAGE_TYPES = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".heic": "image/heic",
  ".heif": "image/heif",
} as const;

export const productFormSchema = z.object({
  productName: z.string().trim().min(2, "กรุณาใส่ชื่อสินค้าอย่างน้อย 2 ตัวอักษร").max(160, "ชื่อสินค้ายาวเกินไป"),
  category: z.string().trim().max(100, "หมวดหมู่ยาวเกินไป").optional(),
  description: z.string().trim().max(2000, "คำอธิบายยาวเกินไป").optional(),
  sellingPoints: z.string().trim().min(2, "กรุณาเพิ่มจุดเด่นสินค้าอย่างน้อย 1 ข้อ").max(1500, "จุดเด่นสินค้ายาวเกินไป"),
  audience: z.string().trim().min(1, "กรุณาเลือกกลุ่มลูกค้า").max(160, "กลุ่มลูกค้ายาวเกินไป"),
  price: z
    .string()
    .trim()
    .refine((value) => value === "" || (/^\d+(?:\.\d{1,2})?$/.test(value) && Number(value) >= 0), "กรุณาใส่ราคาเป็นตัวเลขที่ถูกต้อง")
    .optional(),
  shopUrl: z.string().trim().refine((value) => value === "" || z.string().url().safeParse(value).success, "กรุณาใส่ลิงก์ TikTok Shop ให้ถูกต้อง").optional(),
  claims: z.string().trim().max(1500, "ข้อมูลที่ต้องระวังยาวเกินไป").optional(),
});

export type ProductFormValues = z.infer<typeof productFormSchema>;

export function getProductImageValidationError(file: Pick<File, "name" | "type" | "size">) {
  const extension = file.name.slice(file.name.lastIndexOf(".")).toLowerCase();
  const expectedMime = PRODUCT_IMAGE_TYPES[extension as keyof typeof PRODUCT_IMAGE_TYPES];

  if (!expectedMime || file.type !== expectedMime) return "รองรับเฉพาะไฟล์ JPG, PNG, WebP หรือรูปจาก iPhone (HEIC) เท่านั้น";
  if (file.size > MAX_PRODUCT_IMAGE_BYTES) return "รูปสินค้าต้องมีขนาดไม่เกิน 10 MB";
  return null;
}

export function splitSellingPoints(value: string) {
  return value.split(/,|\n/).map((item) => item.trim()).filter(Boolean);
}
