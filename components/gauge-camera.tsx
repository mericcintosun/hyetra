"use client";

import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Vector3 } from "three";

export type GaugeView = "overview" | "close";

/** The two viewpoints of signature interaction 3: the whole gauge with its ring, and the water line. */
export const VIEWPOINTS: Record<GaugeView, [number, number, number]> = {
  overview: [0, 1.6, 7.6],
  close: [1.6, 0.5, 4.3],
};

/**
 * Signature interaction 3 (K6): a camera move between two viewpoints, linked to the step.
 * The camera starts at the viewpoint of the previous route (`from`, kept in sessionStorage by
 * the stage) and eases to `view`; a view change or a reset moves it again. Under reduced
 * motion it jumps straight to the viewpoint and renders one static frame.
 */
export function CameraRig({ view, from, reducedMotion, resetKey }: { view: GaugeView; from: GaugeView; reducedMotion: boolean; resetKey: number }) {
  const camera = useThree((s) => s.camera);
  const invalidate = useThree((s) => s.invalidate);
  const controls = useThree((s) => s.controls) as unknown as { update?: () => void } | null;
  const goal = useRef(new Vector3(...VIEWPOINTS[view]));
  const moving = useRef(false);
  const placed = useRef(false);

  useEffect(() => {
    if (!placed.current) {
      placed.current = true;
      const start = reducedMotion ? VIEWPOINTS[view] : VIEWPOINTS[from];
      camera.position.set(start[0], start[1], start[2]);
      camera.lookAt(0, 0, 0);
    }
    goal.current.set(...VIEWPOINTS[view]);
    if (reducedMotion) {
      camera.position.copy(goal.current);
      camera.lookAt(0, 0, 0);
      controls?.update?.();
      moving.current = false;
    } else {
      moving.current = true;
    }
    invalidate();
  }, [view, from, resetKey, reducedMotion, camera, controls, invalidate]);

  useFrame(() => {
    if (!moving.current) return;
    camera.position.lerp(goal.current, 0.08);
    camera.lookAt(0, 0, 0);
    controls?.update?.();
    if (camera.position.distanceTo(goal.current) < 0.01) {
      camera.position.copy(goal.current);
      moving.current = false;
    }
    invalidate();
  });

  return null;
}
