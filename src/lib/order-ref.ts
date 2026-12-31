/** Short order number shown to customers and staff, e.g. "VK-1A2B3C4D". */
export function orderRef(id: string): string {
  return `VK-${id.slice(0, 8).toUpperCase()}`;
}
