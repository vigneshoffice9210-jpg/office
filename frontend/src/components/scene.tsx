"use client";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { SceneProps } from "./heart-scene";

const LEAN = Math.atan(22 / 30), R = 0.72, LEN = 1.28;
const PASSES = [
  { img: 3, at: [-3.05, 1.35, -1.4], turn: [0.08, 0.5, 0.1] }, { img: 6, at: [2.95, 1.55, -1.1], turn: [0.05, -0.5, -0.1] },
  { img: 11, at: [-2.75, -1.75, 0.2], turn: [-0.08, 0.42, 0.14] }, { img: 7, at: [2.85, -1.7, 0.4], turn: [-0.06, -0.42, -0.12] },
] as const;

/** Reflections come from a small generated room, so nothing is downloaded. */
function Studio() {
  const { gl, scene, invalidate } = useThree();
  useEffect(() => {
    const gen = new THREE.PMREMGenerator(gl), room = new RoomEnvironment(), rt = gen.fromScene(room, 0.03);
    scene.environment = rt.texture; invalidate();
    return () => { scene.environment = null; rt.dispose(); gen.dispose(); room.dispose(); };
  }, [gl, scene, invalidate]);
  return <><directionalLight position={[-3, 5, 6]} intensity={1.7} /><directionalLight position={[5, 1, -3]} intensity={3} color="#ff5fa4" /></>;
}
const spring = (t: number) => (t <= 0 ? 0 : 1 - Math.exp(-4.2 * t) * Math.cos(5.4 * t));

/** Two capsules fly in from either side, meet, and sway as one heart that leans towards the pointer. */
function Heart({ mode, still }: { mode: SceneProps["mode"]; still: boolean }) {
  const group = useRef<THREE.Group>(null), a = useRef<THREE.Mesh>(null), b = useRef<THREE.Mesh>(null), born = useRef<number | null>(null);
  const geo = useMemo(() => new THREE.CapsuleGeometry(R, LEN, 32, 64), []);
  const edge = useMemo(() => new THREE.CapsuleGeometry(R + 0.07, LEN, 24, 48), []);
  useEffect(() => () => { geo.dispose(); edge.dispose(); }, [geo, edge]);
  useFrame(({ clock, pointer }) => {
    const now = clock.elapsedTime; born.current ??= now;
    const t = still ? 99 : now - born.current, k = spring(t - 0.15), away = 1 - k;
    const half = LEN / 2, bx = Math.sin(LEAN) * half + 0.1, by = Math.cos(LEAN) * half - 0.55;
    a.current!.position.set(-bx - away * 5, by + away * 1.5, away * 2); a.current!.rotation.set(away * 3, away * 2, LEAN + away * 2.4);
    b.current!.position.set(bx + away * 5, by - away * 1.5, away * -2); b.current!.rotation.set(away * -3, away * -2, -LEAN - away * 2.4);
    const g = group.current!, beat = still ? 0 : Math.pow(Math.max(0, Math.sin(now * 2.2)), 12) * 0.035;
    g.rotation.y += ((still ? -0.35 : Math.sin(now * 0.6) * 0.42 + pointer.x * 0.5) - g.rotation.y) * 0.07;
    g.rotation.x += ((still ? 0.08 : -pointer.y * 0.28 + Math.sin(now * 0.45) * 0.08) - g.rotation.x) * 0.07;
    g.position.y = still ? 0 : Math.sin(now * 0.9) * 0.08; g.scale.setScalar((mode === "hero" ? 1.32 : 1.2) * (1 + beat));
  });
  const m = (color: string) => <meshPhysicalMaterial color={color} roughness={0.16} clearcoat={1} clearcoatRoughness={0.06} envMapIntensity={color === "#0b0709" ? 1.5 : 1.0} />;
  // The logo's white edge: a slightly larger shell drawn inside out, so only its rim shows.
  const rim = <mesh geometry={edge}><meshBasicMaterial color="#fff" side={THREE.BackSide} toneMapped={false} /></mesh>;
  return <group ref={group}><mesh ref={a} geometry={geo}>{m("#ff1573")}{rim}</mesh><mesh ref={b} geometry={geo}>{m("#0b0709")}{rim}</mesh></group>;
}

/** Office passes that hang around the heart at different depths. */
function Passes({ still }: { still: boolean }) {
  const refs = useRef<(THREE.Group | null)[]>([]), { gl, invalidate } = useThree();
  const { card, face, textures } = useMemo(() => {
    const w = 1.34, h = 1.68, r = 0.14, s = new THREE.Shape();
    s.moveTo(-w / 2 + r, -h / 2); s.lineTo(w / 2 - r, -h / 2); s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r); s.lineTo(w / 2, h / 2 - r); s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2); s.lineTo(-w / 2 + r, h / 2); s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r); s.lineTo(-w / 2, -h / 2 + r); s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
    const f = new THREE.ShapeGeometry(s, 12), uv = f.attributes.uv, p = f.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5);
    const load = new THREE.TextureLoader();
    return { card: new RoundedBoxGeometry(1.5, 2.12, 0.09, 6, 0.045), face: f, textures: PASSES.map((x) => { const t = load.load(`/portraits/${x.img}.webp`, () => invalidate()); t.colorSpace = THREE.SRGBColorSpace; return t; }) };
  }, [invalidate]);
  useEffect(() => { textures.forEach((t) => { t.anisotropy = gl.capabilities.getMaxAnisotropy(); }); }, [gl, textures]);
  useFrame(({ clock, pointer }) => PASSES.forEach((p, i) => {
    const g = refs.current[i]; if (!g) return;
    const t = clock.elapsedTime, k = still ? 1 : spring(t - 0.55 - i * 0.12), d = 0.12 * (p.at[2] + 2);
    g.position.set(p.at[0] * (1.5 - 0.5 * k) + (still ? 0 : pointer.x * d), p.at[1] + (still ? 0 : Math.sin(t * 0.8 + i * 1.7) * 0.1 + pointer.y * d), p.at[2] - (1 - k) * 9);
    g.rotation.set(p.turn[0] + (still ? 0 : Math.sin(t * 0.7 + i) * 0.05), p.turn[1] + (still ? 0 : Math.sin(t * 0.5 + i * 2) * 0.12) + (1 - k) * 3, p.turn[2]); g.scale.setScalar(Math.max(0.001, Math.min(1, k)));
  }));
  return <>{PASSES.map((p, i) => <group key={p.img} ref={(g) => { refs.current[i] = g; }} scale={0.001}>
    <mesh geometry={card}><meshStandardMaterial color="#fff" roughness={0.6} /></mesh><mesh geometry={face} position={[0, -0.12, 0.051]}><meshBasicMaterial map={textures[i]} toneMapped={false} /></mesh>
    <mesh position={[0, 0.9, 0.047]} rotation={[0, 0, Math.PI / 2]}><capsuleGeometry args={[0.04, 0.3, 6, 16]} /><meshStandardMaterial color="#ff2e88" /></mesh></group>)}</>;
}

/** Small capsules and beads drifting in the background, drawn in one call. */
function Drift({ still, count, on }: { still: boolean; count: number; on: SceneProps["on"] }) {
  const ref = useRef<THREE.InstancedMesh>(null), o = useMemo(() => new THREE.Object3D(), []);
  const seeds = useMemo(() => Array.from({ length: count }, (_, i) => { const f = (n: number) => { const x = Math.sin((i + 1) * n) * 43758.5453; return x - Math.floor(x); }; return { x: (f(12.98) - 0.5) * 11, y: (f(78.23) - 0.5) * 8, z: -1.5 - f(37.71) * 4, s: 0.06 + f(9.17) * 0.13, w: f(4.33) * 6 }; }), [count]);
  useEffect(() => { const c = new THREE.Color(), colors = on === "light" ? ["#ff2e88", "#ffb0d0", "#0b0709"] : on === "dark" ? ["#ff2e88", "#ffffff", "#ff8fbf"] : ["#0b0709", "#ffffff", "#ffc2dc"]; seeds.forEach((_, i) => ref.current!.setColorAt(i, c.set(colors[i % 3]))); ref.current!.instanceColor!.needsUpdate = true; }, [seeds, on]);
  useFrame(({ clock }) => { const t = still ? 0 : clock.elapsedTime; seeds.forEach((s, i) => { o.position.set(s.x + Math.sin(t * 0.2 + s.w) * 0.3, s.y + Math.sin(t * 0.35 + s.w) * 0.45, s.z); o.rotation.set(t * 0.3 + s.w, t * 0.22, s.w); o.scale.setScalar(s.s); o.updateMatrix(); ref.current!.setMatrixAt(i, o.matrix); }); ref.current!.instanceMatrix.needsUpdate = true; });
  return <instancedMesh ref={ref} args={[undefined, undefined, count]} frustumCulled={false}><capsuleGeometry args={[0.6, 1, 10, 20]} /><meshPhysicalMaterial roughness={0.2} clearcoat={1} /></instancedMesh>;
}
/** Pulls the camera back on narrow canvases so nothing is cropped. */
function Fit({ width }: { width: number }) {
  const { camera, size, invalidate } = useThree();
  useEffect(() => { const c = camera as THREE.PerspectiveCamera, half = Math.tan((c.fov * Math.PI) / 360); c.position.z = Math.max(8.6, width / 2 / (half * (size.width / size.height))); c.updateProjectionMatrix(); invalidate(); }, [camera, size, width, invalidate]);
  return null;
}
export default function Scene({ mode, on, active, still }: SceneProps & { active: boolean; still: boolean }) {
  return (
    <Canvas aria-hidden dpr={[1.5, 2]} frameloop={still ? "demand" : active ? "always" : "never"} camera={{ position: [0, 0, 8.6], fov: 36 }} gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }} eventSource={typeof document === "undefined" ? undefined : document.body} eventPrefix="client" style={{ pointerEvents: "none" }}>
      <Studio /><Fit width={mode === "hero" ? 8.2 : 4.6} /><Heart mode={mode} still={still} />{mode === "hero" && <Passes still={still} />}<Drift still={still} on={on} count={mode === "hero" ? 26 : 34} />
    </Canvas>
  );
}
