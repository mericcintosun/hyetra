"use client";

import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { DoubleSide, type Mesh } from "three";

export interface GaugePalette {
  ink: string;
  ground: string;
  surface: string;
  line: string;
  accent: string;
}

interface GaugeProps {
  /** Ensemble share above the threshold, 0..1: the water level. */
  probability: number;
  members: number;
  membersAbove: number;
  palette: GaugePalette;
  reducedMotion: boolean;
}

const TUBE_H = 3.2;
const TUBE_R = 0.62;

function Water({ probability, ink, reducedMotion }: { probability: number; ink: string; reducedMotion: boolean }) {
  const ref = useRef<Mesh>(null);
  const level = useRef(reducedMotion ? probability : 0.02);
  const { invalidate } = useThree();

  useEffect(() => {
    if (reducedMotion) level.current = probability;
    invalidate();
  }, [probability, reducedMotion, invalidate]);

  useFrame(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const target = Math.max(probability, 0.02);
    const diff = target - level.current;
    if (Math.abs(diff) > 0.002) {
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
      <meshStandardMaterial color={ink} roughness={0.35} />
    </mesh>
  );
}

function MemberRing({ members, membersAbove, palette }: { members: number; membersAbove: number; palette: GaugePalette }) {
  const items = useMemo(
    () =>
      Array.from({ length: members }, (_, i) => {
        const a = (i / members) * Math.PI * 2;
        return { i, x: Math.cos(a) * 2.25, z: Math.sin(a) * 2.25, rot: -a, above: i < membersAbove };
      }),
    [members, membersAbove]
  );
  return (
    <group position={[0, -TUBE_H / 2, 0]}>
      {items.map((m) => (
        <mesh key={m.i} position={[m.x, m.above ? 0.32 : 0.09, m.z]} rotation={[0, m.rot, 0]}>
          <boxGeometry args={[0.11, m.above ? 0.64 : 0.18, 0.11]} />
          <meshStandardMaterial color={m.above ? palette.ink : palette.ground} roughness={0.6} />
        </mesh>
      ))}
    </group>
  );
}

function Gauge({ probability, members, membersAbove, palette, reducedMotion }: GaugeProps) {
  // Threshold tick marks every 10% up the tube.
  const ticks = useMemo(() => Array.from({ length: 9 }, (_, i) => (i + 1) / 10), []);
  return (
    <group rotation={[0.18, -0.5, 0]}>
      <mesh position={[0, -TUBE_H / 2 - 0.12, 0]}>
        <boxGeometry args={[1.9, 0.24, 1.9]} />
        <meshStandardMaterial color={palette.surface} roughness={0.9} />
      </mesh>
      <mesh>
        <cylinderGeometry args={[TUBE_R, TUBE_R, TUBE_H, 48, 1, true]} />
        <meshStandardMaterial color={palette.ground} transparent opacity={0.38} roughness={0.1} />
      </mesh>
      <Water probability={probability} ink={palette.ink} reducedMotion={reducedMotion} />
      {ticks.map((t) => (
        <mesh key={t} position={[TUBE_R + 0.01, -TUBE_H / 2 + TUBE_H * t, 0]}>
          <boxGeometry args={[0.04, 0.025, t === 0.5 ? 0.5 : 0.28]} />
          <meshStandardMaterial color={palette.ink} />
        </mesh>
      ))}
      <mesh position={[0, TUBE_H / 2 + 0.45, 0]}>
        <cylinderGeometry args={[1.15, TUBE_R, 0.9, 48, 1, true]} />
        <meshStandardMaterial color={palette.ink} side={DoubleSide} roughness={0.5} />
      </mesh>
      <MemberRing members={members} membersAbove={membersAbove} palette={palette} />
    </group>
  );
}

export default function RainGaugeCanvas(props: GaugeProps) {
  return (
    <Canvas frameloop="demand" dpr={[1, 2]} camera={{ position: [0, 1.6, 7.6], fov: 38 }} gl={{ antialias: true, alpha: true }}>
      <ambientLight intensity={0.9} color={props.palette.ground} />
      <directionalLight position={[4, 6, 5]} intensity={1.6} color={props.palette.ground} />
      <directionalLight position={[-5, 2, -3]} intensity={0.5} color={props.palette.accent} />
      <Gauge {...props} />
      <OrbitControls enableZoom={false} enablePan={false} minPolarAngle={0.6} maxPolarAngle={1.9} />
    </Canvas>
  );
}
