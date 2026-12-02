"use client";

import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { DoubleSide, type Group, type Mesh } from "three";
import { CameraRig, VIEWPOINTS, type GaugeView } from "@/components/gauge-camera";

export interface GaugePalette {
  ink: string;
  ground: string;
  surface: string;
  deep: string;
  line: string;
  accent: string;
}

/** "accent": the gauge stands on the chartreuse diagonal block. "ground": on white or SURFACE. */
export type GaugeTone = "accent" | "ground";

export interface GaugeCanvasProps {
  /** Ensemble members above the threshold (seed `membersAbove` or the live count). */
  above: number;
  /** Ensemble members in total (seed `members`, 51 for ECMWF IFS). */
  total: number;
  palette: GaugePalette;
  reducedMotion: boolean;
  tone: GaugeTone;
  view: GaugeView;
  fromView: GaugeView;
  /** Extra turn in radians from the Turn left and Turn right buttons. */
  spin: number;
  /** Bumped by Reset view: the camera returns to the viewpoint. */
  resetKey: number;
}

const TUBE_H = 3.2;
const TUBE_R = 0.62;

function Water({ probability, color, reducedMotion }: { probability: number; color: string; reducedMotion: boolean }) {
  const ref = useRef<Mesh>(null);
  const level = useRef(reducedMotion ? probability : 0.02);
  const invalidate = useThree((s) => s.invalidate);

  useEffect(() => {
    if (reducedMotion) level.current = probability;
    invalidate();
  }, [probability, reducedMotion, invalidate]);

  useFrame(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const target = Math.max(probability, 0.02);
    const diff = target - level.current;
    if (!reducedMotion && Math.abs(diff) > 0.002) {
      level.current += diff * 0.12;
      invalidate();
    } else {
      level.current = target;
    }
    const h = TUBE_H * level.current;
    mesh.scale.y = h;
    mesh.position.y = -TUBE_H / 2 + h / 2;
  });

  return (
    <mesh ref={ref}>
      <cylinderGeometry args={[TUBE_R - 0.06, TUBE_R - 0.06, 1, 48]} />
      <meshBasicMaterial color={color} />
    </mesh>
  );
}

/** One marker per ensemble run; the runs above the threshold stand tall and take the ink color. */
function MemberRing({ total, above, wet, dry }: { total: number; above: number; wet: string; dry: string }) {
  const items = useMemo(
    () =>
      Array.from({ length: total }, (_, i) => {
        const a = (i / total) * Math.PI * 2;
        return { i, x: Math.cos(a) * 2.25, z: Math.sin(a) * 2.25, rot: -a, isAbove: i < above };
      }),
    [total, above]
  );
  return (
    <group position={[0, -TUBE_H / 2, 0]}>
      {items.map((m) => (
        <mesh key={m.i} position={[m.x, m.isAbove ? 0.32 : 0.09, m.z]} rotation={[0, m.rot, 0]}>
          <boxGeometry args={[0.11, m.isAbove ? 0.64 : 0.18, 0.11]} />
          <meshBasicMaterial color={m.isAbove ? wet : dry} />
        </mesh>
      ))}
    </group>
  );
}

/** Turns the gauge by the button-driven `spin`, eased unless reduced motion is on. */
function Spinner({ spin, reducedMotion, children }: { spin: number; reducedMotion: boolean; children: ReactNode }) {
  const ref = useRef<Group>(null);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    invalidate();
  }, [spin, invalidate]);
  useFrame(() => {
    const g = ref.current;
    if (!g) return;
    const target = -0.5 + spin;
    const d = target - g.rotation.y;
    if (reducedMotion || Math.abs(d) < 0.002) {
      g.rotation.y = target;
      return;
    }
    g.rotation.y += d * 0.15;
    invalidate();
  });
  // The tilt sits on the outer group; the inner group's y turn is owned by useFrame, and
  // its initial value is a plain number so a re-render never resets the turn.
  return (
    <group rotation-x={0.18}>
      <group ref={ref} rotation-y={-0.5}>
        {children}
      </group>
    </group>
  );
}

function Gauge({ above, total, palette, reducedMotion, tone, spin }: Pick<GaugeCanvasProps, "above" | "total" | "palette" | "reducedMotion" | "tone" | "spin">) {
  const ticks = useMemo(() => Array.from({ length: 9 }, (_, i) => (i + 1) / 10), []);
  const probability = total > 0 ? Math.min(Math.max(above / total, 0), 1) : 0;
  // On the chartreuse block the water is ink; on white or SURFACE it is the accent.
  const water = tone === "accent" ? palette.ink : palette.accent;
  const dry = tone === "accent" ? palette.ground : palette.line;
  return (
    <Spinner spin={spin} reducedMotion={reducedMotion}>
      <mesh position={[0, -TUBE_H / 2 - 0.12, 0]}>
        <boxGeometry args={[1.9, 0.24, 1.9]} />
        <meshBasicMaterial color={palette.deep} />
      </mesh>
      <mesh>
        <cylinderGeometry args={[TUBE_R, TUBE_R, TUBE_H, 48, 1, true]} />
        <meshStandardMaterial color={palette.ground} transparent opacity={0.38} roughness={0.1} />
      </mesh>
      <Water probability={probability} color={water} reducedMotion={reducedMotion} />
      {ticks.map((t) => (
        <mesh key={t} position={[TUBE_R + 0.01, -TUBE_H / 2 + TUBE_H * t, 0]}>
          <boxGeometry args={[0.04, 0.025, t === 0.5 ? 0.5 : 0.28]} />
          <meshBasicMaterial color={palette.ink} />
        </mesh>
      ))}
      <mesh position={[0, TUBE_H / 2 + 0.45, 0]}>
        <cylinderGeometry args={[1.15, TUBE_R, 0.9, 48, 1, true]} />
        <meshStandardMaterial color={palette.ink} side={DoubleSide} roughness={0.5} />
      </mesh>
      <MemberRing total={total} above={above} wet={palette.ink} dry={dry} />
    </Spinner>
  );
}

/**
 * The rain gauge, built from primitives (no model files). Interaction 1: orbit by drag
 * (OrbitControls) or by the stage's buttons. Interaction 2: the water level and the inked
 * ring markers follow `above / total`. Interaction 3: CameraRig moves between two viewpoints.
 * frameloop="demand": a frame renders only when something changed.
 */
export default function RainGaugeCanvas(props: GaugeCanvasProps) {
  const { palette } = props;
  return (
    <Canvas frameloop="demand" dpr={[1, 2]} camera={{ position: VIEWPOINTS[props.fromView], fov: 38 }} gl={{ antialias: true, alpha: true }}>
      <ambientLight intensity={1.1} color={palette.ground} />
      <directionalLight position={[4, 6, 5]} intensity={1.2} color={palette.ground} />
      <directionalLight position={[-5, 2, -3]} intensity={0.4} color={palette.accent} />
      <Gauge above={props.above} total={props.total} palette={palette} reducedMotion={props.reducedMotion} tone={props.tone} spin={props.spin} />
      <OrbitControls makeDefault enableZoom={false} enablePan={false} minPolarAngle={0.6} maxPolarAngle={1.9} />
      <CameraRig view={props.view} from={props.fromView} reducedMotion={props.reducedMotion} resetKey={props.resetKey} />
    </Canvas>
  );
}
