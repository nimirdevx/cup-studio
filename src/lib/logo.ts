// Everything about the customer's logo: uploaded images, typed text logos,
// and painting the logo onto the flat "wrap" that goes around the 3D cup.

import { fanGeometry, type CupSize, type Sides } from "./cups";

export type Logo = {
  /** Something canvas can draw: an <img> or another <canvas>. */
  source: CanvasImageSource;
  /** PNG/SVG data URL, used inside the print template. */
  dataUrl: string;
  width: number;
  height: number;
};

export type TextStyle = "plain" | "badge";

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
export const ACCEPTED_TYPES = ["image/png", "image/jpeg", "image/svg+xml", "image/webp"];

/** Read an uploaded file into a Logo. Throws an Error with a user-facing message. */
export async function logoFromFile(file: File): Promise<Logo> {
  if (!ACCEPTED_TYPES.includes(file.type)) {
    throw new Error("Use a PNG, JPG, SVG or WebP file.");
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error("That file is over 5 MB. Try a smaller version of your logo.");
  }
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Couldn't read that file. Try another one."));
    reader.readAsDataURL(file);
  });
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("That image couldn't be opened. Try a PNG or JPG."));
    el.src = dataUrl;
  });
  // SVGs without a width/height report 0, so give them a sensible size.
  const width = img.naturalWidth || 512;
  const height = img.naturalHeight || 512;
  return { source: img, dataUrl, width, height };
}

/** Turn typed text (for example a café name) into a logo image. */
export function logoFromText(text: string, ink: string, style: TextStyle, fontFamily: string): Logo {
  const label = text.trim() || "Your logo";
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d")!;
  const fontSize = 160;
  const font = `600 ${fontSize}px ${fontFamily}`;
  ctx.font = font;
  const textWidth = Math.ceil(ctx.measureText(label).width);

  if (style === "badge") {
    // Name inside a circle with a thin inner ring, like a coffee shop stamp.
    const size = Math.max(textWidth + 260, 760);
    canvas.width = size;
    canvas.height = size;
    ctx.strokeStyle = ink;
    ctx.fillStyle = ink;
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size / 2 - 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size / 2 - 52, 0, Math.PI * 2);
    ctx.stroke();
    const fit = Math.min(fontSize, (fontSize * (size - 240)) / textWidth);
    ctx.font = `600 ${fit}px ${fontFamily}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, size / 2, size / 2);
  } else {
    canvas.width = textWidth + 40;
    canvas.height = Math.round(fontSize * 1.35);
    ctx.font = font;
    ctx.fillStyle = ink;
    ctx.textBaseline = "middle";
    ctx.fillText(label, 20, canvas.height / 2);
  }

  return {
    source: canvas,
    dataUrl: canvas.toDataURL("image/png"),
    width: canvas.width,
    height: canvas.height,
  };
}

export type Placement = {
  /** Logo height as a share of the cup's side wall (0.15 to 0.7). */
  scale: number;
  /** Where the logo's centre sits, from the bottom (0) to the rim (1). */
  lift: number;
  sides: Sides;
};

/** Logo size in mm on the cup wall, keeping it inside the wall. */
export function logoSizeMm(logo: Logo, size: CupSize, place: Placement) {
  const { slant } = fanGeometry(size);
  let h = slant * place.scale;
  let w = (h * logo.width) / logo.height;
  const maxW = Math.PI * size.bottom * 0.32; // stay on the visible front of the cup
  if (w > maxW) {
    w = maxW;
    h = (w * logo.height) / logo.width;
  }
  return { w, h };
}

/**
 * Paint the flat wrap used as the 3D cup's texture.
 * x runs around the cup (the middle is the front), y runs from rim (top) to bottom.
 */
export function paintWrap(
  canvas: HTMLCanvasElement,
  size: CupSize,
  cupHex: string,
  logo: Logo | null,
  place: Placement,
) {
  const { slant } = fanGeometry(size);
  const around = (Math.PI * (size.top + size.bottom)) / 2; // average circumference, mm
  const W = 2048;
  const H = Math.round((W * slant) / around);
  if (canvas.width !== W || canvas.height !== H) {
    canvas.width = W;
    canvas.height = H;
  }
  const pxPerMm = W / around;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = cupHex;
  ctx.fillRect(0, 0, W, H);
  if (!logo) return;

  const { w, h } = logoSizeMm(logo, size, place);
  // The texture wraps the whole way round at every height, but the cup is wider at the
  // top. Squeeze the logo by how much wider the cup is at its height, so it stays round.
  const diameterHere = size.bottom + (size.top - size.bottom) * place.lift;
  const lw = w * pxPerMm * ((size.top + size.bottom) / 2 / diameterHere);
  const lh = h * pxPerMm;
  const cy = H * (1 - place.lift);
  const draw = (cx: number) => ctx.drawImage(logo.source, cx - lw / 2, cy - lh / 2, lw, lh);
  draw(W / 2); // front
  if (place.sides === "both") {
    // The back of the cup is where the wrap's two edges meet, so draw it split across both.
    draw(0);
    draw(W);
  }
}
