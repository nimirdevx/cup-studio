"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Download, FileImage, MessageCircle, Upload, X } from "lucide-react";
import { CUP_COLOURS, CUP_SIZES, fanGeometry, getSize, isDark, type Lid, type SizeId, type Sides, type Wall } from "@/lib/cups";
import { ACCEPTED_TYPES, logoFromFile, logoFromText, type Logo, type TextStyle } from "@/lib/logo";
import { ticketLines, ticketNumber, whatsappLink, type Order } from "@/lib/order";
import { buildTemplateSvg } from "@/lib/template";

// three.js needs the browser, so the 3D view is only rendered on the client.
const Cup3D = dynamic(() => import("./Cup3D"), {
  ssr: false,
  loading: () => <p className="grid h-full place-items-center text-sm text-ink-soft">Setting up the cup…</p>,
});

const INKS = [
  { id: "auto", name: "Auto", hex: "" },
  { id: "black", name: "Black", hex: "#151515" },
  { id: "white", name: "White", hex: "#FFFFFF" },
  { id: "red", name: "Red", hex: "#D3242C" },
  { id: "green", name: "Green", hex: "#1F4D3A" },
];
const QUANTITIES = [1000, 2500, 5000, 10000];

const subscribeNothing = () => () => {};
const useIsClient = () => useSyncExternalStore(subscribeNothing, () => true, () => false);

function download(name: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function Designer() {
  const isClient = useIsClient();
  const [fontsReady, setFontsReady] = useState(false);
  useEffect(() => {
    document.fonts?.ready.then(() => setFontsReady(true));
  }, []);

  // Cup choices
  const [sizeId, setSizeId] = useState<SizeId>("8oz");
  const [colour, setColour] = useState({ id: "white", name: "White", hex: "#FFFFFF" });
  const [wall, setWall] = useState<Wall>("double");
  const [lid, setLid] = useState<Lid>("black");
  const [sides, setSides] = useState<Sides>("front");
  const [quantity, setQuantity] = useState(5000);

  // Logo choices
  const [source, setSource] = useState<"text" | "upload">("text");
  const [text, setText] = useState("Karak House");
  const [textStyle, setTextStyle] = useState<TextStyle>("badge");
  const [inkId, setInkId] = useState("auto");
  const [upload, setUpload] = useState<{ logo: Logo; name: string } | null>(null);
  const [uploadError, setUploadError] = useState("");
  const [dragging, setDragging] = useState(false);
  const [scale, setScale] = useState(0.42);
  const [lift, setLift] = useState(0.55);

  const glCanvas = useRef<HTMLCanvasElement | null>(null);
  const ticketRef = useRef<HTMLElement>(null);
  const [ticketVisible, setTicketVisible] = useState(false);
  useEffect(() => {
    const el = ticketRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setTicketVisible(e.isIntersecting), { threshold: 0.15 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const fileInput = useRef<HTMLInputElement>(null);

  const size = getSize(sizeId);
  const ink = inkId === "auto" ? (isDark(colour.hex) ? "#FFFFFF" : "#151515") : INKS.find((i) => i.id === inkId)!.hex;

  const textLogo = useMemo(() => {
    if (!isClient) return null;
    const family = getComputedStyle(document.documentElement).getPropertyValue("--font-geist-sans") || "sans-serif";
    return logoFromText(text, ink, textStyle, family);
    // fontsReady re-renders the text once the web font has loaded
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isClient, text, ink, textStyle, fontsReady]);

  const logo = source === "upload" ? (upload?.logo ?? null) : textLogo;
  const place = useMemo(() => ({ scale, lift, sides }), [scale, lift, sides]);

  const order: Order = {
    size,
    colourName: colour.name,
    wall,
    lid,
    sides,
    quantity,
    logoLabel: source === "upload" ? (upload ? "Own logo file" : "Will send file") : `"${text.trim() || "Your logo"}"`,
  };
  const lines = ticketLines(order);
  const ticketNo = ticketNumber(order);
  const fan = fanGeometry(size);

  const templateSvg = isClient ? buildTemplateSvg(size, colour.hex, colour.name, logo, place) : "";

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setUploadError("");
    try {
      const l = await logoFromFile(file);
      setUpload({ logo: l, name: file.name });
      setSource("upload");
    } catch (e) {
      setUploadError(e instanceof Error ? e.message : "Couldn't use that file. Try another one.");
    }
  }

  function saveMockup() {
    const gl = glCanvas.current;
    if (!gl) return;
    const out = document.createElement("canvas");
    const bar = Math.round(gl.height * 0.09);
    out.width = gl.width;
    out.height = gl.height + bar;
    const ctx = out.getContext("2d")!;
    ctx.fillStyle = "#E6E7E3";
    ctx.fillRect(0, 0, out.width, gl.height * 0.66);
    ctx.fillStyle = "#D3D5CF";
    ctx.fillRect(0, gl.height * 0.66, out.width, gl.height * 0.34);
    ctx.drawImage(gl, 0, 0);
    ctx.fillStyle = "#151515";
    ctx.fillRect(0, gl.height, out.width, bar);
    ctx.fillStyle = "#F7F7F3";
    ctx.font = `500 ${Math.round(bar * 0.36)}px ${getComputedStyle(document.documentElement).getPropertyValue("--font-geist-mono") || "monospace"}`;
    ctx.textBaseline = "middle";
    ctx.fillText(`${ticketNo} · ${size.id} ${colour.name} · ${wall} wall · ${quantity.toLocaleString("en-US")} cups`, bar * 0.5, gl.height + bar / 2);
    out.toBlob((b) => b && download(`cup-studio-${size.id}-mockup.png`, b), "image/png");
  }

  function saveTemplate() {
    download(`cup-studio-${size.id}-print-template.svg`, new Blob([templateSvg], { type: "image/svg+xml" }));
  }

  return (
    <div className="flex min-h-svh flex-col">
      <header className="sticky top-0 z-20 flex h-12 items-center justify-between bg-ink px-4 text-paper lg:px-6">
        <span className="text-[17px] font-semibold tracking-tight">Cup Studio</span>
        <span className="font-mono text-xs text-[#a3a49f]">Ticket {ticketNo}</span>
      </header>

      <main className="grid flex-1 lg:grid-cols-[minmax(0,1fr)_440px]">
        {/* The counter: the cup is the hero */}
        <section
          aria-label="Cup preview"
          className="relative h-[52svh] min-h-[320px] max-h-[560px] lg:sticky lg:top-12 lg:h-[calc(100svh-3rem)] lg:max-h-none"
        >
          <div className="absolute inset-0 bg-wall" />
          <div className="absolute inset-x-0 bottom-0 h-[34%] border-t border-counter-edge bg-counter" />
          <div className="cup-stage absolute inset-0">
            {isClient && (
              <Cup3D
                size={size}
                cupHex={colour.hex}
                cupId={colour.id}
                logo={logo}
                place={place}
                lid={lid}
                onCanvas={(c) => (glCanvas.current = c)}
              />
            )}
          </div>
          <p className="pointer-events-none absolute bottom-3 left-0 right-0 text-center text-xs text-ink-soft">
            Drag sideways to turn the cup
          </p>
        </section>

        {/* Controls and the ticket */}
        <div className="flex flex-col gap-6 px-3 pb-10 pt-5 lg:border-l lg:border-counter-edge lg:px-5">
          <div className="paper px-4 py-5">
            <h1 className="text-[22px] font-semibold leading-tight tracking-tight">Design your cup</h1>
            <p className="mt-1 text-sm text-ink-soft">Every change prints on your order ticket below.</p>

            <Field label="Logo">
              <Segmented
                name="Logo source"
                value={source}
                onChange={(v) => setSource(v as "text" | "upload")}
                options={[
                  { value: "text", label: "Type a name" },
                  { value: "upload", label: "Upload logo" },
                ]}
              />
              {source === "text" ? (
                <div className="mt-3 flex flex-col gap-3">
                  <input
                    value={text}
                    maxLength={24}
                    onChange={(e) => setText(e.target.value)}
                    placeholder="Karak House"
                    aria-label="Café or brand name"
                    className="h-11 border border-ink bg-white px-3 text-[15px] outline-offset-0 placeholder:text-ink-soft"
                  />
                  <Segmented
                    name="Text style"
                    value={textStyle}
                    onChange={(v) => setTextStyle(v as TextStyle)}
                    options={[
                      { value: "badge", label: "Round badge" },
                      { value: "plain", label: "Plain text" },
                    ]}
                  />
                  <Swatches
                    label="Logo colour"
                    value={inkId}
                    onChange={setInkId}
                    items={INKS.map((i) => ({ id: i.id, name: i.name, hex: i.hex }))}
                  />
                </div>
              ) : (
                <div className="mt-3">
                  {upload ? (
                    <div className="flex items-center gap-3 border border-ink bg-white p-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={upload.logo.dataUrl} alt="" className="h-12 w-12 object-contain" />
                      <span className="min-w-0 flex-1 truncate text-sm">{upload.name}</span>
                      <button
                        type="button"
                        onClick={() => {
                          setUpload(null);
                          if (fileInput.current) fileInput.current.value = "";
                        }}
                        className="grid h-9 w-9 place-items-center hover:bg-paper"
                        aria-label="Remove logo"
                      >
                        <X size={18} />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => fileInput.current?.click()}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDragging(true);
                      }}
                      onDragLeave={() => setDragging(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setDragging(false);
                        handleFile(e.dataTransfer.files[0]);
                      }}
                      className={`flex w-full flex-col items-center gap-1 border border-dashed px-4 py-6 text-center transition-colors ${
                        dragging ? "border-thermal bg-white" : "border-ink hover:bg-white"
                      }`}
                    >
                      <Upload size={20} aria-hidden />
                      <span className="text-[15px] font-medium">Choose your logo file</span>
                      <span className="text-xs text-ink-soft">PNG, JPG, SVG or WebP, up to 5 MB. A transparent PNG looks best.</span>
                    </button>
                  )}
                  <input
                    ref={fileInput}
                    type="file"
                    accept={ACCEPTED_TYPES.join(",")}
                    className="sr-only"
                    onChange={(e) => handleFile(e.target.files?.[0])}
                    aria-label="Logo file"
                  />
                  {uploadError && (
                    <p role="alert" className="mt-2 text-sm text-thermal">
                      {uploadError}
                    </p>
                  )}
                </div>
              )}
            </Field>

            <Field label="Logo size" value={`${Math.round(scale * 100)}%`}>
              <input type="range" min={0.15} max={0.7} step={0.01} value={scale} onChange={(e) => setScale(+e.target.value)} aria-label="Logo size" />
            </Field>
            <Field label="Logo height on the cup" value={lift < 0.4 ? "Low" : lift > 0.65 ? "High" : "Middle"}>
              <input type="range" min={0.25} max={0.8} step={0.01} value={lift} onChange={(e) => setLift(+e.target.value)} aria-label="Logo height on the cup" />
            </Field>
            <Field label="Print">
              <Segmented
                name="Print sides"
                value={sides}
                onChange={(v) => setSides(v as Sides)}
                options={[
                  { value: "front", label: "Front only" },
                  { value: "both", label: "Front and back" },
                ]}
              />
            </Field>

            <Field label="Cup size" value={`${size.ml} ml`}>
              <Segmented
                name="Cup size"
                value={sizeId}
                onChange={(v) => setSizeId(v as SizeId)}
                options={CUP_SIZES.map((s) => ({ value: s.id, label: s.id }))}
              />
            </Field>

            <Field label="Cup colour" value={colour.name}>
              <div className="flex flex-wrap items-center gap-3">
                <Swatches
                  label="Cup colour"
                  value={colour.id}
                  onChange={(id) => setColour(CUP_COLOURS.find((c) => c.id === id)!)}
                  items={CUP_COLOURS}
                />
                <label
                  className={`relative grid h-9 cursor-pointer place-items-center border px-3 text-sm ${
                    colour.id === "custom" ? "border-thermal text-thermal" : "border-ink"
                  }`}
                >
                  Custom
                  <input
                    type="color"
                    value={colour.hex}
                    onChange={(e) => setColour({ id: "custom", name: `Custom ${e.target.value.toUpperCase()}`, hex: e.target.value })}
                    className="absolute inset-0 cursor-pointer opacity-0"
                    aria-label="Custom cup colour"
                  />
                </label>
              </div>
            </Field>

            <Field label="Wall">
              <Segmented
                name="Wall"
                value={wall}
                onChange={(v) => setWall(v as Wall)}
                options={[
                  { value: "single", label: "Single" },
                  { value: "double", label: "Double" },
                ]}
              />
            </Field>

            <Field label="Lid">
              <Segmented
                name="Lid"
                value={lid}
                onChange={(v) => setLid(v as Lid)}
                options={[
                  { value: "none", label: "No lid" },
                  { value: "white", label: "White" },
                  { value: "black", label: "Black" },
                ]}
              />
            </Field>

            <Field label="Quantity" value="cups">
              <div className="flex flex-wrap gap-2">
                {QUANTITIES.map((q) => (
                  <button
                    key={q}
                    type="button"
                    aria-pressed={quantity === q}
                    onClick={() => setQuantity(q)}
                    className={`h-10 border px-3 font-mono text-sm ${
                      quantity === q ? "border-ink bg-ink text-paper" : "border-ink hover:bg-white"
                    }`}
                  >
                    {q.toLocaleString("en-US")}
                  </button>
                ))}
                <input
                  type="number"
                  min={500}
                  step={500}
                  value={quantity}
                  onChange={(e) => setQuantity(Math.max(500, Math.round(+e.target.value || 500)))}
                  aria-label="Custom quantity"
                  className="h-10 w-28 border border-ink bg-white px-2 font-mono text-sm"
                />
              </div>
            </Field>
          </div>

          {/* The live order ticket */}
          <section ref={ticketRef} id="ticket" aria-label="Order ticket" className="paper scroll-mt-16 px-4 pb-5 pt-5 font-mono text-[13px]">
            <div className="text-center">
              <p className="font-medium tracking-wide">CUP STUDIO</p>
              <p className="text-ink-soft">ORDER TICKET {ticketNo}</p>
            </div>
            <ul className="mt-3 border-t border-dashed border-ink" aria-live="polite">
              {lines.map((l) => (
                <li
                  key={`${l.key}:${l.label}:${l.value}`}
                  className={`feed flex justify-between gap-4 border-b border-dashed border-rule py-1.5 ${l.extra ? "text-thermal" : ""}`}
                >
                  <span className="min-w-0 truncate">{l.label}</span>
                  <span className="shrink-0 text-right tabular-nums">{l.value}</span>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-ink-soft">Price confirmed by the supplier on WhatsApp.</p>

            <a
              href={whatsappLink(order)}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 flex h-12 items-center justify-center gap-2 bg-ink font-sans text-[15px] font-semibold text-paper transition-colors hover:bg-[#33332f]"
            >
              <MessageCircle size={18} aria-hidden />
              Send ticket on WhatsApp
            </a>
            <div className="mt-2 grid grid-cols-2 gap-2 font-sans">
              <button
                type="button"
                onClick={saveMockup}
                className="flex h-11 items-center justify-center gap-2 border border-ink text-sm font-medium hover:bg-white"
              >
                <FileImage size={16} aria-hidden />
                Save mockup
              </button>
              <button
                type="button"
                onClick={saveTemplate}
                className="flex h-11 items-center justify-center gap-2 border border-ink text-sm font-medium hover:bg-white"
              >
                <Download size={16} aria-hidden />
                Print template
              </button>
            </div>
            <p className="mt-3 font-sans text-xs leading-relaxed text-ink-soft">
              WhatsApp can&apos;t attach images from a link. Save the mockup, then add it to the chat.
            </p>
          </section>

          {/* Print template preview */}
          <section aria-labelledby="tpl" className="paper px-4 py-5">
            <h2 id="tpl" className="text-[17px] font-semibold tracking-tight">
              Print template
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-ink-soft">
              A cup isn&apos;t printed on a rectangle. Its wall is printed flat on this curved fan, then rolled and glued.
              Cup Studio works out the shape for each size.
            </p>
            <div className="mt-3 border border-rule bg-white p-2">
              {templateSvg && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(templateSvg)}`}
                  alt={`Fan-shaped print template for a ${size.id} cup`}
                  className="h-auto w-full"
                />
              )}
            </div>
            <dl className="mt-3 grid grid-cols-3 gap-2 font-mono text-[13px]">
              <div>
                <dt className="font-sans text-xs text-ink-soft">Outer radius</dt>
                <dd>{fan.outer.toFixed(1)} mm</dd>
              </div>
              <div>
                <dt className="font-sans text-xs text-ink-soft">Inner radius</dt>
                <dd>{fan.inner.toFixed(1)} mm</dd>
              </div>
              <div>
                <dt className="font-sans text-xs text-ink-soft">Fan angle</dt>
                <dd>{((fan.angle * 180) / Math.PI).toFixed(1)}°</dd>
              </div>
            </dl>
          </section>

          <footer className="px-1 pb-16 text-xs leading-relaxed text-ink-soft lg:pb-0">
            Concept demo by Nimir Khan. Cup sizes use typical industry dimensions; confirm them with your manufacturer.
          </footer>
        </div>
      </main>

      {/* Phones: the ticket is far below the controls, so keep a way to it in reach. */}
      <div
        className={`fixed inset-x-0 bottom-0 z-20 flex items-center gap-3 bg-ink px-4 py-2.5 text-paper transition-transform duration-200 lg:hidden ${
          ticketVisible ? "translate-y-full" : ""
        }`}
        aria-hidden={ticketVisible}
      >
        <span className="min-w-0 flex-1 truncate font-mono text-xs text-[#c9cac4]">
          {size.id} · {colour.name} · {quantity.toLocaleString("en-US")} cups
        </span>
        <a
          href="#ticket"
          tabIndex={ticketVisible ? -1 : 0}
          className="shrink-0 bg-paper px-4 py-2 text-sm font-semibold text-ink"
        >
          Review ticket
        </a>
      </div>
    </div>
  );
}

function Field({ label, value, children }: { label: string; value?: string; children: React.ReactNode }) {
  return (
    <div className="mt-6 border-t border-rule pt-4">
      <div className="mb-2 flex items-baseline justify-between">
        <span className="text-[13px] font-medium">{label}</span>
        {value && <span className="font-mono text-xs text-ink-soft">{value}</span>}
      </div>
      {children}
    </div>
  );
}

function Segmented({
  name,
  value,
  onChange,
  options,
}: {
  name: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <div role="radiogroup" aria-label={name} className="flex border border-ink">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.value)}
            className={`min-h-10 flex-1 border-r border-ink px-2 py-2 text-sm leading-tight last:border-r-0 ${
              on ? "bg-ink text-paper" : "hover:bg-white"
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

function Swatches({
  label,
  value,
  onChange,
  items,
}: {
  label: string;
  value: string;
  onChange: (id: string) => void;
  items: { id: string; name: string; hex: string }[];
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-3">
      {items.map((c) => {
        const on = c.id === value;
        return (
          <button
            key={c.id}
            type="button"
            role="radio"
            aria-checked={on}
            title={c.name}
            aria-label={c.name}
            onClick={() => onChange(c.id)}
            className={`grid h-9 w-9 place-items-center rounded-full border border-black/25 text-[10px] font-medium ${
              on ? "outline-2 outline-offset-2 outline-thermal" : ""
            }`}
            style={c.hex ? { background: c.hex } : { background: "conic-gradient(#151515 0 50%, #fff 0)" }}
          >
            {!c.hex && <span className="sr-only">{c.name}</span>}
          </button>
        );
      })}
    </div>
  );
}
