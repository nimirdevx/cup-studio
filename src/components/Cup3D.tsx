"use client";

// The 3D cup. A paper cup is an open cone (frustum) with a rolled rim and a recessed base.
// Units in the scene are centimetres (mm / 10).

import { Canvas, useThree } from "@react-three/fiber";
import { ContactShadows, OrbitControls } from "@react-three/drei";
import { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { isDark, type CupSize, type Lid } from "@/lib/cups";
import { paintWrap, type Logo, type Placement } from "@/lib/logo";

type Props = {
  size: CupSize;
  cupHex: string;
  cupId: string;
  logo: Logo | null;
  place: Placement;
  lid: Lid;
  onCanvas?: (canvas: HTMLCanvasElement) => void;
};

/** Tell three.js the canvas behind a texture has been repainted. */
function markDirty(t: THREE.Texture) {
  t.needsUpdate = true;
}

function Cup({ size, cupHex, cupId, logo, place, lid }: Omit<Props, "onCanvas">) {
  const rt = size.top / 20; // radius in cm
  const rb = size.bottom / 20;
  const h = size.height / 10;

  // The wrap texture: a flat canvas painted with the cup colour and logo.
  // Each cup size has a different wrap shape, so a new canvas and texture are made per size
  // (WebGL can't resize a texture in place).
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    paintWrap(canvas, size, "#FFFFFF", null, place);
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
    // place only matters for the first paint; the effect below repaints on every change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size]);

  useEffect(() => {
    paintWrap(texture.image as HTMLCanvasElement, size, cupHex, logo, place);
    markDirty(texture);
  }, [texture, size, cupHex, logo, place]);

  useEffect(() => () => texture.dispose(), [texture]);

  // thetaStart = π puts the middle of the texture (the logo) facing the camera.
  const wall = useMemo(() => new THREE.CylinderGeometry(rt, rb, h, 128, 1, true, Math.PI, Math.PI * 2), [rt, rb, h]);
  useEffect(() => () => wall.dispose(), [wall]);

  // Kraft cups are kraft inside too; the rest have a white coated inside.
  const insideHex = cupId === "kraft" ? "#B88E62" : "#F1EFE9";
  const lidHex = lid === "black" ? "#1A1A1A" : "#F4F4F1";

  return (
    <group position={[0, 0, 0]}>
      <mesh geometry={wall} position={[0, h / 2, 0]} castShadow>
        <meshStandardMaterial map={texture} roughness={0.62} metalness={0} side={THREE.FrontSide} />
      </mesh>
      <mesh geometry={wall} position={[0, h / 2, 0]}>
        <meshStandardMaterial color={insideHex} roughness={0.8} side={THREE.BackSide} />
      </mesh>
      {/* Rolled rim */}
      <mesh position={[0, h, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[rt, 0.14, 14, 128]} />
        <meshStandardMaterial color={cupHex} roughness={0.55} />
      </mesh>
      {/* Recessed base, seen from inside, and the underside */}
      <mesh position={[0, 0.7, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[rb + (rt - rb) * (0.7 / h) - 0.02, 64]} />
        <meshStandardMaterial color={insideHex} roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.01, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <circleGeometry args={[rb, 64]} />
        <meshStandardMaterial color={cupHex} roughness={0.8} />
      </mesh>

      {lid !== "none" && (
        <group position={[0, h, 0]}>
          {/* Snap-on skirt */}
          <mesh position={[0, 0.25, 0]}>
            <cylinderGeometry args={[rt + 0.12, rt + 0.2, 0.75, 96]} />
            <meshStandardMaterial color={lidHex} roughness={0.35} />
          </mesh>
          {/* Raised top with sip opening */}
          <mesh position={[0, 0.85, 0]}>
            <cylinderGeometry args={[rt * 0.82, rt + 0.08, 0.5, 96]} />
            <meshStandardMaterial color={lidHex} roughness={0.35} />
          </mesh>
          <mesh position={[0, 1.105, -rt * 0.55]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[rt * 0.13, 32]} />
            <meshStandardMaterial color={isDark(lidHex) ? "#000000" : "#2A2A2A"} />
          </mesh>
        </group>
      )}
    </group>
  );
}

/** Frame the cup again whenever its height changes (switching sizes). */
function CameraRig({ h }: { h: number }) {
  const camera = useThree((s) => s.camera);
  useEffect(() => {
    const dist = 19 + h * 1.9;
    const dir = camera.position.clone().setY(0).normalize();
    if (dir.lengthSq() === 0) dir.set(0, 0, 1);
    camera.position.set(dir.x * dist, h * 0.5 + dist * 0.28, dir.z * dist);
  }, [camera, h]);
  return null;
}

export default function Cup3D({ onCanvas, ...cup }: Props) {
  const h = cup.size.height / 10;
  const reduceMotion =
    typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const [touched, setTouched] = useState(false);

  return (
    <Canvas
      flat
      shadows
      dpr={[1, 2]}
      camera={{ position: [0, h * 0.5 + (19 + h * 1.9) * 0.28, 19 + h * 1.9], fov: 28 }}
      gl={{ preserveDrawingBuffer: true, antialias: true, alpha: true }}
      onCreated={({ gl }) => onCanvas?.(gl.domElement)}
      aria-label={`3D preview of a ${cup.size.id} paper cup. Drag to rotate.`}
      role="img"
    >
      <ambientLight intensity={1.1} />
      <directionalLight position={[-8, 14, 12]} intensity={1.9} castShadow />
      <directionalLight position={[10, 6, -6]} intensity={0.6} />
      <CameraRig h={h} />
      <Cup {...cup} />
      <ContactShadows position={[0, 0, 0]} opacity={0.38} scale={22} blur={2.4} far={8} />
      <OrbitControls
        target={[0, h / 2, 0]}
        enablePan={false}
        enableZoom={false}
        minPolarAngle={Math.PI * 0.36}
        maxPolarAngle={Math.PI * 0.46}
        autoRotate={!touched && !reduceMotion}
        autoRotateSpeed={1.2}
        onStart={() => setTouched(true)}
      />
    </Canvas>
  );
}
