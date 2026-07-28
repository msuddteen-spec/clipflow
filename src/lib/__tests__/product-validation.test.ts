import { describe, expect, it } from "vitest";

import { getProductImageValidationError, productFormSchema, splitSellingPoints } from "@/lib/validations/product";

describe("product creation validation", () => {
  it("requires a product name, selling point, and audience", () => {
    const result = productFormSchema.safeParse({ productName: "", sellingPoints: "", audience: "" });
    expect(result.success).toBe(false);
  });

  it("accepts optional product fields when valid", () => {
    const result = productFormSchema.safeParse({ productName: "เครื่องปั่นพกพา", category: "เครื่องใช้ไฟฟ้า", description: "ปั่นเครื่องดื่มได้ง่าย", sellingPoints: "พกพาสะดวก, ล้างง่าย", audience: "พนักงานออฟฟิศ", price: "890", shopUrl: "https://shop.example.test/item", claims: "หลีกเลี่ยงคำกล่าวอ้างเกินจริง" });
    expect(result.success).toBe(true);
  });

  it("splits selling points into clean deterministic values", () => {
    expect(splitSellingPoints("พกพาสะดวก, ล้างง่าย\nชาร์จ USB-C")).toEqual(["พกพาสะดวก", "ล้างง่าย", "ชาร์จ USB-C"]);
  });
});

describe("product image validation", () => {
  it.each([
    ["photo.jpg", "image/jpeg"],
    ["photo.jpeg", "image/jpeg"],
    ["photo.png", "image/png"],
    ["photo.webp", "image/webp"],
    ["photo.heic", "image/heic"],
    ["photo.heif", "image/heif"],
  ])("accepts %s", (name, type) => {
    expect(getProductImageValidationError({ name, type, size: 1024 })).toBeNull();
  });

  it("rejects a mismatched MIME type or unsupported extension", () => {
    expect(getProductImageValidationError({ name: "photo.jpg", type: "image/png", size: 1024 })).toContain("JPG");
    expect(getProductImageValidationError({ name: "photo.gif", type: "image/gif", size: 1024 })).toContain("JPG");
  });

  it("rejects files over 10 MB", () => {
    expect(getProductImageValidationError({ name: "photo.webp", type: "image/webp", size: 10 * 1024 * 1024 + 1 })).toContain("10 MB");
  });
});
