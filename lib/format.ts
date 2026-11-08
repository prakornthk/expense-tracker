/** แสดงจำนวนเงิน THB จากหน่วยสตางค์ เช่น 6000 → ฿60.00 */
export function formatThb(satang: number): string {
  return new Intl.NumberFormat("th-TH", {
    style: "currency",
    currency: "THB",
  }).format(satang / 100);
}
