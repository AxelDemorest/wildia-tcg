/** Where a card shows on screen: its centre, its width, and how far it is turned, in degrees. */
export type CardGeometry = { x: number; y: number; width: number; rotate: number };

function round(value: number, digits = 3) {
  return Number(value.toFixed(digits));
}

/**
 * The transform that shows a card laid out at `to` exactly where it showed at `from`, for a card
 * whose parent turns it by `to.rotate`: the shift is along the parent's turned axes. Animated to
 * `none`, it glides the card itself into its place, so nothing is swapped when it lands.
 */
export function glideTransform(from: CardGeometry, to: CardGeometry): string {
  const dx = from.x - to.x;
  const dy = from.y - to.y;
  const angle = (to.rotate * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const x = round(dx * cos + dy * sin);
  const y = round(dy * cos - dx * sin);
  const rotate = round(from.rotate - to.rotate);
  const scale = round(from.width / Math.max(to.width, 1), 4);
  return `translate(${x}px, ${y}px) rotate(${rotate}deg) scale(${scale})`;
}
