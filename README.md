# Cup Studio

Design a custom printed paper cup in the browser: put your logo on a 3D cup, choose the size, colour, wall and lid, and send a ready-made quote request on WhatsApp. Cup Studio also generates the **print template**, the curved fan shape a cup wall is printed on before it is rolled, worked out from the cup's real dimensions.

Concept demo by Nimir Khan.

## Features

- **3D preview** built with three.js and React Three Fiber: drag to rotate the cup
- **Logo**: upload a PNG, JPG, SVG or WebP file, or type a name and choose plain text or a round badge
- **Options**: 4, 8, 12 and 16oz sizes, preset or custom colours, single or double wall, white or black lid, front only or front and back print, logo size and height
- **Live order ticket** that updates with every choice
- **WhatsApp quote**: one tap opens WhatsApp with the full order written out
- **Downloads**: a mockup PNG and a to-scale SVG print template (cut line, 2 mm bleed, glue flap)
- Built for phones first

## The print template maths

A paper cup's wall is a cone with its tip cut off. Laid flat, it becomes part of a ring. With top diameter `D`, bottom diameter `d` and height `h`:

```
slant         s = √(h² + ((D − d) / 2)²)
outer radius  R = s · D / (D − d)
inner radius  r = R − s
fan angle     θ = π · D / R
```

For an 8oz cup (D 80 mm, d 56 mm, h 92 mm): R ≈ 309.3 mm, r ≈ 216.5 mm, θ ≈ 46.6°.

## Tech

Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · three.js · @react-three/fiber · @react-three/drei

## Run locally

```bash
npm install
npm run dev
```

Then open http://localhost:3000.

To send quote requests to a specific WhatsApp number, copy `.env.example` to `.env.local` and set `NEXT_PUBLIC_WHATSAPP_NUMBER` (international format, digits only). If it's empty, WhatsApp asks which chat to use.

## Notes

Cup dimensions are typical industry values, not a specific manufacturer's specification. Prices are not included.
