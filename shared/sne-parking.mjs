export const pusaRoad = "Pusa Road";
export const transferStatuses = ["Pending", "Raised", "Done"];

export function isPusaRoad(center) {
  return /^pusa\s*road$/i.test(center.trim());
}
