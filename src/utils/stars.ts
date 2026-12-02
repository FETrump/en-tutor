/**
 * 依答错次数折算星级：宽容策略，答错也至少 1 星避免挫败。
 * @param errors 本关累计答错次数
 * @returns 1–3 星
 */
export function calcStars(errors: number): number {
  if (errors <= 1) return 3
  if (errors <= 4) return 2
  return 1
}
