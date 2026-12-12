// Builds the print template: the flat, fan-shaped sheet a paper cup is printed on
// before it is rolled and glued. Output is an SVG drawn at real size in millimetres.

import { fanGeometry, type CupSize } from "./cups";
import { logoSizeMm, type Logo, type Placement } from "./logo";

const BLEED = 2; // mm of extra colour past the cut line
const GLUE = 6; // mm overlap where the sheet is glued into a cone
const MARGIN = 14; // mm of white paper around the drawing

const f = (n: number) => n.toFixed(2);

/** Point on a circle around the apex. Angle 0 points straight up. */
function polar(radius: number, angle: number) {
  return { x: radius * Math.sin(angle), y: -radius * Math.cos(angle) };
}

/** Closed path of a ring sector between two radii and two angles. */
function sectorPath(outer: number, inner: number, from: number, to: number) {
  const a = polar(outer, from);
  const b = polar(outer, to);
  const c = polar(inner, to);
  const d = polar(inner, from);
  const large = to - from > Math.PI ? 1 : 0;
  return [
    `M${f(a.x)} ${f(a.y)}`,
    `A${f(outer)} ${f(outer)} 0 ${large} 1 ${f(b.x)} ${f(b.y)}`,
    `L${f(c.x)} ${f(c.y)}`,
    `A${f(inner)} ${f(inner)} 0 ${large} 0 ${f(d.x)} ${f(d.y)}`,
    "Z",
  ].join(" ");
}

export function buildTemplateSvg(
  size: CupSize,
  cupHex: string,
  cupName: string,
  logo: Logo | null,
  place: Placement,
): string {
  const { slant, outer, inner, angle } = fanGeometry(size);
  const half = angle / 2;
  const glueAngle = GLUE / ((outer + inner) / 2);
  const bleedAngle = BLEED / inner;

  // Cut line: the printed wall plus a glue flap on the left edge.
  const cut = sectorPath(outer, inner, -half - glueAngle, half);
  const glue = sectorPath(outer, inner, -half - glueAngle, -half);
  const art = sectorPath(outer + BLEED, inner - BLEED, -half - glueAngle - bleedAngle, half + bleedAngle);

  // Bounding box of the drawing (apex is at 0,0; the fan opens upward).
  const spread = half + glueAngle + bleedAngle;
  const xMax = (outer + BLEED) * Math.sin(Math.min(spread, Math.PI / 2));
  const yTop = -(outer + BLEED);
  const yBottom = -(inner - BLEED) * Math.cos(spread);
  const titleH = 26;
  const minX = -xMax - MARGIN;
  const minY = yTop - MARGIN;
  const width = xMax * 2 + MARGIN * 2;
  const height = yBottom - yTop + MARGIN * 2 + titleH;

  let logos = "";
  if (logo) {
    const { w, h } = logoSizeMm(logo, size, place);
    const r = inner + slant * place.lift;
    const img = (deg: number) =>
      `<image href="${logo.dataUrl}" x="${f(-w / 2)}" y="${f(-r - h / 2)}" width="${f(w)}" height="${f(h)}" preserveAspectRatio="xMidYMid meet" transform="rotate(${f(deg)})"/>`;
    logos += img(0);
    if (place.sides === "both") {
      const deg = (half * 180) / Math.PI;
      logos += img(deg) + img(-deg);
    }
  }

  const ink = "#151515";
  const red = "#D3242C";
  const textY = yBottom + MARGIN + 4;
  const line = (y: number, s: string, size = 3.4, weight = 400) =>
    `<text x="${f(minX + MARGIN)}" y="${f(y)}" font-size="${size}" font-weight="${weight}" fill="${ink}">${s}</text>`;
  const angleDeg = ((angle * 180) / Math.PI).toFixed(1);

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${f(width)}mm" height="${f(height)}mm" viewBox="${f(minX)} ${f(minY)} ${f(width)} ${f(height)}" font-family="Helvetica, Arial, sans-serif">
  <rect x="${f(minX)}" y="${f(minY)}" width="${f(width)}" height="${f(height)}" fill="#FFFFFF"/>
  <defs><clipPath id="art"><path d="${art}"/></clipPath></defs>
  <g clip-path="url(#art)">
    <path d="${art}" fill="${cupHex}"/>
    ${logos}
  </g>
  <path d="${glue}" fill="#FFFFFF" fill-opacity="0.85" stroke="${ink}" stroke-width="0.2"/>
  <path d="${art}" fill="none" stroke="${ink}" stroke-width="0.2" stroke-dasharray="1 1"/>
  <path d="${cut}" fill="none" stroke="${red}" stroke-width="0.35" stroke-dasharray="3 1.5"/>
  ${line(textY, `CUP STUDIO PRINT TEMPLATE · ${size.id} (${size.ml} ml) · ${cupName}`, 4, 700)}
  ${line(textY + 6, `Rim Ø ${size.top} mm · base Ø ${size.bottom} mm · height ${size.height} mm · slant ${slant.toFixed(1)} mm`)}
  ${line(textY + 11, `Fan: outer radius ${outer.toFixed(1)} mm · inner radius ${inner.toFixed(1)} mm · angle ${angleDeg}° · glue flap ${GLUE} mm (white, left edge) · bleed ${BLEED} mm`)}
  ${line(textY + 16, `Red dashed line = cut line. Print at 100% scale. Concept template: confirm dimensions with your manufacturer.`, 3, 400)}
</svg>`;
}
