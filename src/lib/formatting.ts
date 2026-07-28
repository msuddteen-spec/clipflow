export function formatTHB(satang: number): string {
  return new Intl.NumberFormat("th-TH", { style: "currency", currency: "THB", maximumFractionDigits: 2 }).format(satang / 100);
}

export function formatTHBRange(minSatang: number, maxSatang: number): string {
  return `${formatTHB(minSatang)}–${formatTHB(maxSatang)}`;
}

export function formatRelativeThai(iso: string): string {
  const hours = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 3_600_000));
  if (hours < 24) return `${hours} ชั่วโมงที่แล้ว`;
  return `${Math.round(hours / 24)} วันที่แล้ว`;
}

export function formatTime(seconds: number): string {
  return `00:${String(seconds).padStart(2, "0")}`;
}
