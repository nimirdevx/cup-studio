// The order ticket: one list of lines used both on screen and in the WhatsApp message.

import type { CupSize, Lid, Sides, Wall } from "./cups";

// Number that receives quote requests. Set NEXT_PUBLIC_WHATSAPP_NUMBER in .env.local
// (international format, digits only, e.g. 971501234567).
export const WHATSAPP_NUMBER = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? "";

export type Order = {
  size: CupSize;
  colourName: string;
  wall: Wall;
  lid: Lid;
  sides: Sides;
  quantity: number;
  logoLabel: string; // "Uploaded logo (file.png)" or 'Text logo "Karak House"'
};

export type TicketLine = {
  key: string;
  label: string;
  value: string;
  /** Extras print in the second (red) ink, like modifiers on a kitchen ticket. */
  extra?: boolean;
};

const qty = (n: number) => n.toLocaleString("en-US");

export function ticketLines(o: Order): TicketLine[] {
  const lines: TicketLine[] = [
    { key: "cup", label: `${o.size.id} paper cup`, value: `× ${qty(o.quantity)}` },
    { key: "colour", label: "Cup colour", value: o.colourName },
    { key: "wall", label: "Wall", value: o.wall === "double" ? "Double" : "Single" },
    { key: "logo", label: "Logo", value: o.logoLabel },
  ];
  lines.push({
    key: "sides",
    label: o.sides === "both" ? "+ Print front and back" : "Print front only",
    value: o.sides === "both" ? "2 sides" : "1 side",
    extra: o.sides === "both",
  });
  if (o.lid !== "none") {
    lines.push({
      key: "lid",
      label: `+ ${o.lid === "white" ? "White" : "Black"} lid`,
      value: `× ${qty(o.quantity)}`,
      extra: true,
    });
  }
  return lines;
}

/** Short ticket number that changes whenever the order changes. */
export function ticketNumber(o: Order): string {
  const s = JSON.stringify([o.size.id, o.colourName, o.wall, o.lid, o.sides, o.quantity, o.logoLabel]);
  let h = 7;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 9973;
  return `CS-${String(h).padStart(4, "0")}`;
}

export function whatsappMessage(o: Order): string {
  const rows = ticketLines(o).map((l) => `• ${l.label.replace(/^\+ /, "")}: ${l.value.replace(/^× /, "")}`);
  return [
    `Hello, I'd like a quote for custom printed paper cups.`,
    ``,
    `*Order ticket ${ticketNumber(o)}*`,
    `• Size: ${o.size.id} (${o.size.ml} ml)`,
    `• Quantity: ${qty(o.quantity)}`,
    ...rows.slice(1),
    ``,
    `I'll attach my cup mockup here. Made with Cup Studio.`,
  ].join("\n");
}

export function whatsappLink(o: Order): string {
  const text = encodeURIComponent(whatsappMessage(o));
  return WHATSAPP_NUMBER ? `https://wa.me/${WHATSAPP_NUMBER}?text=${text}` : `https://wa.me/?text=${text}`;
}
