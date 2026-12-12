// Cup data and geometry. All lengths are in millimetres.
// Sizes are typical industry dimensions, not a specific manufacturer's spec.

export type SizeId = "4oz" | "8oz" | "12oz" | "16oz";

export type CupSize = {
  id: SizeId;
  ml: number;
  top: number; // top (rim) diameter
  bottom: number; // bottom diameter
  height: number;
};

export const CUP_SIZES: CupSize[] = [
  { id: "4oz", ml: 120, top: 62, bottom: 45, height: 60 },
  { id: "8oz", ml: 240, top: 80, bottom: 56, height: 92 },
  { id: "12oz", ml: 360, top: 90, bottom: 60, height: 110 },
  { id: "16oz", ml: 480, top: 90, bottom: 60, height: 136 },
];

export function getSize(id: SizeId): CupSize {
  return CUP_SIZES.find((s) => s.id === id) ?? CUP_SIZES[1];
}

export type CupColour = { id: string; name: string; hex: string };

export const CUP_COLOURS: CupColour[] = [
  { id: "white", name: "White", hex: "#FFFFFF" },
  { id: "kraft", name: "Kraft", hex: "#C49A6C" },
  { id: "black", name: "Black", hex: "#1C1C1C" },
  { id: "forest", name: "Forest green", hex: "#1F4D3A" },
  { id: "terracotta", name: "Terracotta", hex: "#B5553A" },
];

export type Wall = "single" | "double";
export type Lid = "none" | "white" | "black";
export type Sides = "front" | "both";

/** Is a colour dark enough that light ink should go on top of it? */
export function isDark(hex: string): boolean {
  const n = parseInt(hex.replace("#", ""), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  // Relative luminance (sRGB approximation)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 140;
}

/**
 * The side wall of a paper cup is a cone with its tip cut off (a frustum).
 * Unrolled flat, it becomes part of a ring: a "fan".
 *
 *   slant  = length of the side wall
 *   outer  = radius of the big arc (the rim edge)
 *   inner  = radius of the small arc (the bottom edge)
 *   angle  = how wide the fan opens, in radians
 */
export function fanGeometry(size: CupSize) {
  const { top, bottom, height } = size;
  const slant = Math.sqrt(height ** 2 + ((top - bottom) / 2) ** 2);
  const outer = (slant * top) / (top - bottom);
  const inner = outer - slant;
  const angle = (Math.PI * top) / outer; // arc length of rim = π × top diameter
  return { slant, outer, inner, angle };
}
