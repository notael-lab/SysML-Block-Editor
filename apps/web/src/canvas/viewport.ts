import type { Viewport } from '@sysml-studio/core';
import type { Rect } from './geometry';
import { clamp } from './text';

export const DEFAULT_VIEW: Viewport = { x: 60, y: 80, z: 1 };
export const MIN_ZOOM = 0.2;
export const MAX_ZOOM = 3;

export interface Size {
  w: number;
  h: number;
}

/** Inquadra tutto il riquadro `box` nella tela di dimensione `size`. */
export function fitView(box: Rect, size: Size): Viewport {
  const z = clamp(Math.min(size.w / box.w, size.h / box.h) * 0.92, MIN_ZOOM, 1.4);
  return { z, x: size.w / 2 - (box.x + box.w / 2) * z, y: size.h / 2 - (box.y + box.h / 2) * z };
}

/** Zoom di un fattore `f` mantenendo fermo il punto dello schermo (sx, sy). */
export function zoomAt(v: Viewport, sx: number, sy: number, f: number): Viewport {
  const z = clamp(v.z * f, MIN_ZOOM, MAX_ZOOM);
  return { z, x: sx - ((sx - v.x) * z) / v.z, y: sy - ((sy - v.y) * z) / v.z };
}

/** Porta al centro della tela il rettangolo `r` (coordinate del modello). */
export function centerOn(v: Viewport, r: Rect, size: Size): Viewport {
  return { z: v.z, x: size.w / 2 - (r.x + r.w / 2) * v.z, y: size.h / 2 - (r.y + r.h / 2) * v.z };
}

/** Da coordinate dello schermo (relative alla tela) a coordinate del modello. */
export const toModel = (v: Viewport, sx: number, sy: number) => ({ x: (sx - v.x) / v.z, y: (sy - v.y) / v.z });
