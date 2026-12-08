import type { PortPlacement } from '@sysml-studio/core';
import { clamp } from './text';

export interface Point {
  x: number;
  y: number;
}
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Posizione (angolo in alto a sinistra) di una porta 16×16 sul bordo di una parte. */
export function portPos(part: Rect, pp: PortPlacement): Point {
  const H = Math.max(part.h, 50);
  const t = pp.t;
  switch (pp.s) {
    case 'l':
      return { x: part.x - 8, y: part.y + t * H - 8 };
    case 'r':
      return { x: part.x + part.w - 8, y: part.y + t * H - 8 };
    case 't':
      return { x: part.x + t * part.w - 8, y: part.y - 8 };
    default:
      return { x: part.x + t * part.w - 8, y: part.y + H - 8 };
  }
}

/** Lato e posizione relativa del bordo di `part` più vicini al punto `p`. */
export function sideOf(part: Rect, p: Point): PortPlacement {
  const H = Math.max(part.h, 50);
  const dl = Math.abs(p.x - part.x);
  const dr = Math.abs(p.x - part.x - part.w);
  const dt = Math.abs(p.y - part.y);
  const db = Math.abs(p.y - part.y - H);
  const m = Math.min(dl, dr, dt, db);
  const q = (v: number) => clamp(Math.round(v * 40) / 40, 0.06, 0.94);
  if (m === dl) return { s: 'l', t: q((p.y - part.y) / H) };
  if (m === dr) return { s: 'r', t: q((p.y - part.y) / H) };
  if (m === dt) return { s: 't', t: q((p.x - part.x) / part.w) };
  return { s: 'b', t: q((p.x - part.x) / part.w) };
}

export type ClipShape = 'rect' | 'ellipse' | 'diamond' | 'point';

/** Punto in cui il segmento dal centro di `r` verso (tx, ty) esce dalla sagoma. */
export function clip(r: Rect, shape: ClipShape, tx: number, ty: number): [number, number] {
  const cx = r.x + r.w / 2;
  const cy = r.y + r.h / 2;
  const dx = tx - cx;
  const dy = ty - cy;
  if (shape === 'point' || (Math.abs(dx) < 1e-6 && Math.abs(dy) < 1e-6)) return [cx, cy];
  if (shape === 'ellipse') {
    const a = r.w / 2;
    const b = r.h / 2;
    const t = 1 / Math.sqrt((dx * dx) / (a * a) + (dy * dy) / (b * b));
    return [cx + dx * t, cy + dy * t];
  }
  if (shape === 'diamond') {
    const t = 1 / (Math.abs(dx) / (r.w / 2) + Math.abs(dy) / (r.h / 2));
    return [cx + dx * t, cy + dy * t];
  }
  const t = Math.min(r.w / 2 / Math.abs(dx || 1e-9), r.h / 2 / Math.abs(dy || 1e-9));
  return [cx + dx * t, cy + dy * t];
}
