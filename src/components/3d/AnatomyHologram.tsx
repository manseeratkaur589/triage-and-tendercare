import { Html } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { animate } from "framer-motion";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { HOTSPOTS, type HotspotId } from "./hotspots";
import { hologramFragment, hologramVertex } from "./shaders";

export interface HologramProps {
  labels: Record<HotspotId, string>;
  /** CSS colours resolved from the design tokens by the parent. */
  colors: { cyan: string; teal: string; coral: string; role: string };
  onOpen: (id: HotspotId) => void;
  onReady?: () => void;
}

const HOME = { x: 0, y: 0.15, z: 5.2, tx: 0, ty: 0.05, tz: 0 };

function useHologramMaterial(color: string, power = 2.6, boost = 1) {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: hologramVertex,
        fragmentShader: hologramFragment,
        uniforms: { uColor: { value: new THREE.Color(color) }, uTime: { value: 0 }, uPower: { value: power }, uBoost: { value: boost } },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.FrontSide,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  useEffect(() => {
    (mat.uniforms["uColor"]?.value as THREE.Color).set(color);
  }, [mat, color]);
  useEffect(() => () => mat.dispose(), [mat]);
  useFrame((s) => {
    const u = mat.uniforms["uTime"];
    if (u) u.value = s.clock.elapsedTime;
  });
  return mat;
}

type Part = { p: [number, number, number]; r?: [number, number, number]; s?: [number, number, number]; g: "capsule" | "sphere"; a: [number, number] };
// Stylised standing figure built from capsules: [radius, length]
const BODY: Part[] = [
  { g: "sphere", a: [0.21, 0], p: [0, 1.52, 0], s: [0.92, 1.08, 1] }, // head
  { g: "capsule", a: [0.085, 0.1], p: [0, 1.27, 0] }, // neck
  { g: "capsule", a: [0.33, 0.42], p: [0, 0.78, 0], s: [1.08, 1, 0.62] }, // chest
  { g: "capsule", a: [0.27, 0.22], p: [0, 0.3, 0], s: [1.05, 1, 0.62] }, // abdomen
  { g: "capsule", a: [0.3, 0.1], p: [0, 0.02, 0], s: [1.1, 1, 0.66] }, // pelvis
  ...([-1, 1] as const).flatMap<Part>((s) => [
    { g: "sphere", a: [0.13, 0], p: [s * 0.44, 1.06, 0] }, // shoulder
    { g: "capsule", a: [0.085, 0.42], p: [s * 0.54, 0.74, 0], r: [0, 0, s * 0.2] }, // upper arm
    { g: "capsule", a: [0.068, 0.42], p: [s * 0.68, 0.2, 0.04], r: [0.1, 0, s * 0.16] }, // forearm
    { g: "sphere", a: [0.075, 0], p: [s * 0.76, -0.14, 0.08], s: [0.8, 1.3, 0.6] }, // hand
    { g: "capsule", a: [0.135, 0.52], p: [s * 0.19, -0.5, 0], r: [0, 0, s * 0.04] }, // thigh
    { g: "capsule", a: [0.095, 0.55], p: [s * 0.22, -1.28, 0] }, // shin
    { g: "sphere", a: [0.1, 0], p: [s * 0.23, -1.72, 0.08], s: [0.85, 0.5, 1.7] }, // foot
  ]),
];

function Body({ color, wire }: { color: string; wire: string }) {
  const mat = useHologramMaterial(color);
  return (
    <group>
      {BODY.map((part, i) => (
        <mesh key={i} position={part.p} rotation={part.r ?? [0, 0, 0]} scale={part.s ?? [1, 1, 1]} material={mat}>
          {part.g === "sphere" ? <sphereGeometry args={[part.a[0], 24, 16]} /> : <capsuleGeometry args={[part.a[0], part.a[1], 6, 18]} />}
        </mesh>
      ))}
      {/* Wireframe shell on the torso for the "scanned" look */}
      <mesh position={[0, 0.78, 0]} scale={[1.1, 1.02, 0.64]}>
        <capsuleGeometry args={[0.33, 0.42, 3, 10]} />
        <meshBasicMaterial color={wire} wireframe transparent opacity={0.12} depthWrite={false} />
      </mesh>
    </group>
  );
}

function Organs({ colors }: { colors: HologramProps["colors"] }) {
  const heart = useRef<THREE.Mesh>(null);
  const lungMat = useHologramMaterial(colors.cyan, 2, 1.25);
  const vessels = useMemo(() => {
    const path = (pts: [number, number, number][]) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 40, 0.012, 5);
    const list = [
      path([[0.03, 1.3, 0.05], [0.03, 0.9, 0.08], [0, 0.3, 0.08], [0, 0.02, 0.06]]),
      ...[-1, 1].flatMap((s) => [
        path([[0, 0.02, 0.06], [s * 0.17, -0.2, 0.06], [s * 0.2, -0.9, 0.04], [s * 0.22, -1.6, 0.03]]),
        path([[0.03, 1.02, 0.06], [s * 0.36, 1.04, 0.03], [s * 0.54, 0.7, 0.02], [s * 0.68, 0.2, 0.05], [s * 0.75, -0.1, 0.08]]),
      ]),
    ];
    return list;
  }, []);
  useEffect(() => () => vessels.forEach((g) => g.dispose()), [vessels]);
  useFrame((s) => {
    const k = 1 + Math.max(0, Math.sin(s.clock.elapsedTime * 7.4)) * 0.18;
    heart.current?.scale.set(k, k, k);
  });
  return (
    <group>
      {[-1, 1].map((s) => (
        <group key={s} position={[s * 0.16, 0.84, 0.03]}>
          <mesh material={lungMat} scale={[0.62, 1.25, 0.6]}>
            <sphereGeometry args={[0.19, 20, 14]} />
          </mesh>
          <mesh scale={[0.62, 1.25, 0.6]}>
            <sphereGeometry args={[0.192, 10, 8]} />
            <meshBasicMaterial color={colors.cyan} wireframe transparent opacity={0.28} depthWrite={false} />
          </mesh>
        </group>
      ))}
      <mesh ref={heart} position={[0.05, 0.74, 0.1]}>
        <sphereGeometry args={[0.075, 16, 12]} />
        <meshBasicMaterial color={colors.coral} transparent opacity={0.85} depthWrite={false} blending={THREE.AdditiveBlending} />
      </mesh>
      {vessels.map((g, i) => (
        <mesh key={i} geometry={g}>
          <meshBasicMaterial color={i % 2 ? colors.coral : colors.teal} transparent opacity={0.55} depthWrite={false} blending={THREE.AdditiveBlending} />
        </mesh>
      ))}
    </group>
  );
}

function Hotspot({ id, position, color, label, onPick, dimmed }: { id: HotspotId; position: [number, number, number]; color: string; label: string; onPick: (id: HotspotId, obj: THREE.Object3D) => void; dimmed: boolean }) {
  const ring = useRef<THREE.Mesh>(null);
  const group = useRef<THREE.Group>(null);
  const [hover, setHover] = useState(false);
  useFrame((s) => {
    const k = 1 + ((s.clock.elapsedTime * 0.9) % 1) * 1.6;
    ring.current?.scale.set(k, k, k);
    const m = ring.current?.material as THREE.MeshBasicMaterial | undefined;
    if (m) m.opacity = 0.7 * (1 - ((s.clock.elapsedTime * 0.9) % 1));
    ring.current?.lookAt(s.camera.position);
  });
  useEffect(() => {
    document.body.style.cursor = hover ? "pointer" : "";
    return () => {
      document.body.style.cursor = "";
    };
  }, [hover]);
  return (
    <group ref={group} position={position}>
      <mesh
        onClick={(e) => {
          e.stopPropagation();
          if (group.current) onPick(id, group.current);
        }}
        onPointerOver={() => setHover(true)}
        onPointerOut={() => setHover(false)}
      >
        <sphereGeometry args={[0.2, 10, 8]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      <mesh scale={hover ? 1.35 : 1}>
        <sphereGeometry args={[0.05, 16, 12]} />
        <meshBasicMaterial color={color} />
      </mesh>
      <mesh ref={ring}>
        <ringGeometry args={[0.07, 0.085, 32]} />
        <meshBasicMaterial color={color} transparent depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      <Html center distanceFactor={7} zIndexRange={[20, 0]} style={{ pointerEvents: "none", opacity: dimmed ? 0 : 1, transition: "opacity .3s" }}>
        <div
          style={{
            transform: "translate(0, -34px)",
            whiteSpace: "nowrap",
            padding: "4px 10px",
            borderRadius: 999,
            font: "600 13px var(--font-sans)",
            color: "var(--foreground)",
            background: "var(--glass-bg)",
            border: `1px solid ${color}`,
            backdropFilter: "blur(8px)",
          }}
        >
          {label}
        </div>
      </Html>
    </group>
  );
}

function Scene({ labels, colors, onOpen, onReady }: HologramProps) {
  const spin = useRef<THREE.Group>(null);
  const { camera, size } = useThree();
  const target = useRef(new THREE.Vector3(HOME.tx, HOME.ty, HOME.tz));
  const [focus, setFocus] = useState<HotspotId | null>(null);
  const ready = useRef(false);

  // Portrait phones need the camera further back to fit the whole figure.
  const homeZ = size.width / size.height < 0.8 ? 6.6 : HOME.z;
  useEffect(() => {
    if (!focus) camera.position.set(HOME.x, HOME.y, homeZ);
  }, [camera, homeZ, focus]);

  useFrame((_, delta) => {
    if (spin.current && !focus) spin.current.rotation.y += Math.min(delta, 0.05) * 0.35;
    camera.lookAt(target.current);
    if (!ready.current) {
      ready.current = true;
      onReady?.();
    }
  });

  const pick = (id: HotspotId, obj: THREE.Object3D) => {
    if (focus) return;
    setFocus(id);
    const world = obj.getWorldPosition(new THREE.Vector3());
    const out = new THREE.Vector3(world.x, 0, world.z);
    if (out.lengthSq() < 0.01) out.set(0, 0, 1);
    out.normalize();
    const to = world.clone().add(out.multiplyScalar(1.5)).setY(world.y + 0.1);
    const from = camera.position.clone();
    const lookFrom = target.current.clone();
    let opened = false;
    const open = () => {
      if (opened) return;
      opened = true;
      onOpen(id);
    };
    // Framer Motion drives the camera with spring physics, then the module opens.
    animate(0, 1, {
      type: "spring",
      stiffness: 60,
      damping: 16,
      restDelta: 0.01,
      onUpdate: (v) => {
        camera.position.lerpVectors(from, to, v);
        target.current.lerpVectors(lookFrom, world, Math.min(1, v));
      },
      onComplete: open,
    });
    // Never leave the user waiting on a slow device.
    window.setTimeout(open, 1600);
  };

  return (
    <>
      <group ref={spin} position={[0, 0.05, 0]}>
        <Body color={colors.role} wire={colors.cyan} />
        <Organs colors={colors} />
        {HOTSPOTS.map((h) => (
          <Hotspot key={h.id} id={h.id} position={h.position} color={colors[h.tone]} label={labels[h.id]} onPick={pick} dimmed={focus !== null && focus !== h.id} />
        ))}
      </group>
      {/* Projection base */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.82, 0]}>
        <ringGeometry args={[0.75, 0.8, 64]} />
        <meshBasicMaterial color={colors.cyan} transparent opacity={0.6} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.83, 0]}>
        <circleGeometry args={[1.25, 48]} />
        <meshBasicMaterial color={colors.cyan} transparent opacity={0.07} />
      </mesh>
    </>
  );
}

export default function AnatomyHologram(props: HologramProps) {
  const [ready, setReady] = useState(false);
  return (
    <div className="absolute inset-0" {...(ready ? { "data-scene-ready": "" } : {})}>
      <Canvas
        dpr={[1, 1.5]}
        camera={{ position: [HOME.x, HOME.y, HOME.z], fov: 42, near: 0.1, far: 50 }}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
        style={{ touchAction: "pan-y" }}
      >
        <Scene
          {...props}
          onReady={() => {
            setReady(true);
            props.onReady?.();
          }}
        />
      </Canvas>
    </div>
  );
}
