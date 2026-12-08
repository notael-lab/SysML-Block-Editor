/**
 * Tela del diagramma: disegna la scena e gestisce i gesti (tocco, mouse, penna).
 * Selezione, trascinamento, ridimensionamento, porte lungo il bordo delle parti,
 * pan, zoom con rotella e pinch, doppio tocco per scendere di livello.
 */
import { useLayoutEffect, useMemo, useRef } from 'react';
import type { Id } from '@sysml-studio/core';
import {
  addAt,
  beginGesture,
  clearRelSource,
  drill,
  endGesture,
  fit,
  registerCanvasSize,
  relationTap,
  select,
  setView,
  transient,
  useEditor,
  viewOf,
} from '../store/editor';
import { sideOf, type Point } from './geometry';
import { MARKERS, getScene } from './scene';
import { clamp, r1 } from './text';
import { DEFAULT_VIEW, MAX_ZOOM, MIN_ZOOM, toModel, zoomAt } from './viewport';

type Drag =
  | { t: 'pinch'; d0: number; z0: number; vx: number; vy: number; mx: number; my: number }
  | { t: 'pan'; sx: number; sy: number; vx: number; vy: number; moved: boolean }
  | { t: 'move'; key: string; ox: number; oy: number; x0: number; y0: number; moved: boolean }
  | { t: 'size'; key: string; ox: number; oy: number; w: number; h: number; moved: boolean };

const DOUBLE_TAP_MS = 380;

export function Canvas() {
  const model = useEditor((s) => s.model);
  const current = useEditor((s) => s.current);
  const view = useEditor((s) => s.views[s.current]);
  const sel = useEditor((s) => s.sel);
  const relSrc = useEditor((s) => s.relSrc);
  const issues = useEditor((s) => s.issues);
  const adding = useEditor((s) => s.tool.t !== 'sel');

  const svgRef = useRef<SVGSVGElement>(null);
  const rbRef = useRef<SVGLineElement>(null);
  const drag = useRef<Drag | null>(null);
  const pointers = useRef(new Map<number, Point>());
  const lastTap = useRef({ key: '', t: 0 });

  const scene = getScene(model, current);
  const sceneRef = useRef(scene);
  sceneRef.current = scene;
  const v = view ?? DEFAULT_VIEW;

  // Layout effect: la dimensione della tela deve essere registrata prima della prima inquadratura.
  useLayoutEffect(() => {
    registerCanvasSize(() => {
      const r = svgRef.current?.getBoundingClientRect();
      return { w: r?.width ?? 0, h: r?.height ?? 0 };
    });
    const svg = svgRef.current!;
    // Inquadratura automatica dei diagrammi mai aperti, anche quando la tela cambia dimensione.
    const ro = new ResizeObserver(() => {
      const s = useEditor.getState();
      if (!s.views[s.current]) fit(s.current);
    });
    ro.observe(svg);
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = svg.getBoundingClientRect();
      const vv = viewOf(useEditor.getState());
      if (e.ctrlKey || Math.abs(e.deltaY) >= 40 || e.deltaMode)
        setView(zoomAt(vv, e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015))));
      else setView({ z: vv.z, x: vv.x - e.deltaX, y: vv.y - e.deltaY });
    };
    svg.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      ro.disconnect();
      svg.removeEventListener('wheel', onWheel);
    };
  }, []);

  const hasView = !!view;
  useLayoutEffect(() => {
    if (!hasView) fit(current);
  }, [current, hasView]);

  const marks = useMemo(() => {
    const m: Record<Id, 'err' | 'warn'> = {};
    for (const i of issues) if (i.el && (i.sev === 'err' || (i.sev === 'warn' && m[i.el] !== 'err'))) m[i.el] = i.sev;
    return m;
  }, [issues]);

  const selKey = sel && 'key' in sel ? sel.key : null;
  const selRel = sel && 'rel' in sel ? sel.rel : null;
  const srcKey = relSrc?.key ?? null;

  const nodes = useMemo(
    () =>
      scene.order.map((nv) => {
        const isSel = nv.key === selKey;
        const mark = marks[nv.el.id];
        return (
          <g key={nv.key} className={`n${isSel ? ' sel' : ''}${nv.key === srcKey ? ' src' : ''}`} data-k={nv.key}>
            {nv.shape}
            {mark ? <circle className={`iss ${mark}`} cx={r1(nv.x + nv.w - 1)} cy={r1(nv.y + 1)} r={5} /> : null}
            {isSel && nv.resizable ? (
              <rect className="hd" data-h="1" x={r1(nv.x + nv.w - 7)} y={r1(nv.y + nv.H - 7)} width={13} height={13} rx={2} />
            ) : null}
          </g>
        );
      }),
    [scene, selKey, srcKey, marks],
  );

  const edges = useMemo(
    () =>
      scene.edges.map((e) => (
        <g key={e.id} className={`e${e.dashed ? ' d' : ''}${e.id === selRel ? ' sel' : ''}`} data-r={e.id}>
          {e.inner}
        </g>
      )),
    [scene, selRel],
  );

  const src = relSrc ? scene.views[relSrc.key] : undefined;
  const rubber = src ? (
    <line
      ref={rbRef}
      className="rb"
      x1={r1(src.x + src.w / 2)}
      y1={r1(src.y + src.H / 2)}
      x2={r1(src.x + src.w / 2)}
      y2={r1(src.y + src.H / 2)}
    />
  ) : null;

  const toModelPt = (e: { clientX: number; clientY: number }): Point => {
    const r = svgRef.current!.getBoundingClientRect();
    return toModel(viewOf(useEditor.getState()), e.clientX - r.left, e.clientY - r.top);
  };

  const onPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.button > 0) return;
    try {
      svgRef.current!.setPointerCapture(e.pointerId);
    } catch {
      /* puntatore già rilasciato */
    }
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const st = useEditor.getState();
    if (pointers.current.size === 2) {
      const prev = drag.current;
      if (prev && (prev.t === 'move' || prev.t === 'size') && prev.moved) endGesture();
      const [a, b] = [...pointers.current.values()] as [Point, Point];
      const vv = viewOf(st);
      drag.current = { t: 'pinch', d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, z0: vv.z, vx: vv.x, vy: vv.y, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
      return;
    }
    const target = e.target as SVGElement;
    const key = target.closest<SVGGElement>('[data-k]')?.dataset.k;
    const sc = sceneRef.current;
    const nv = key ? sc.views[key] : undefined;
    const pt = toModelPt(e);
    if (st.tool.t === 'add') {
      // Con il tocco non si apre la tastiera virtuale sul nome: si rinomina dal pannello.
      addAt(st.tool.k, pt, nv, e.pointerType !== 'touch');
      return;
    }
    if (st.tool.t === 'rel') {
      if (nv) relationTap(nv);
      else clearRelSource();
      return;
    }
    if (nv && target.closest('[data-h]')) {
      const n = sc.diagram.nodes[nv.key];
      drag.current = { t: 'size', key: nv.key, ox: pt.x, oy: pt.y, w: n?.w ?? nv.w, h: Math.max(n?.h ?? nv.h, nv.H), moved: false };
      return;
    }
    if (nv) {
      const now = Date.now();
      if (lastTap.current.key === nv.key && now - lastTap.current.t < DOUBLE_TAP_MS) {
        lastTap.current = { key: '', t: 0 };
        drag.current = null;
        drill(nv.el);
        return;
      }
      lastTap.current = { key: nv.key, t: now };
      select({ key: nv.key });
      drag.current = { t: 'move', key: nv.key, ox: pt.x, oy: pt.y, x0: nv.x, y0: nv.y, moved: false };
      return;
    }
    const rel = target.closest<SVGGElement>('[data-r]')?.dataset.r;
    if (rel) {
      select({ rel });
      drag.current = null;
      return;
    }
    const vv = viewOf(st);
    drag.current = { t: 'pan', sx: e.clientX, sy: e.clientY, vx: vv.x, vy: vv.y, moved: false };
  };

  const onPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (pointers.current.has(e.pointerId)) pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const st = useEditor.getState();
    const dr = drag.current;
    if (!dr) {
      if (st.relSrc && rbRef.current) {
        const p = toModelPt(e);
        rbRef.current.setAttribute('x2', String(r1(p.x)));
        rbRef.current.setAttribute('y2', String(r1(p.y)));
      }
      return;
    }
    if (dr.t === 'pinch') {
      if (pointers.current.size < 2) return;
      const [a, b] = [...pointers.current.values()] as [Point, Point];
      const r = svgRef.current!.getBoundingClientRect();
      const z = clamp((dr.z0 * Math.hypot(a.x - b.x, a.y - b.y)) / dr.d0, MIN_ZOOM, MAX_ZOOM);
      const m0x = (dr.mx - r.left - dr.vx) / dr.z0;
      const m0y = (dr.my - r.top - dr.vy) / dr.z0;
      setView({ z, x: (a.x + b.x) / 2 - r.left - m0x * z, y: (a.y + b.y) / 2 - r.top - m0y * z });
      return;
    }
    if (dr.t === 'pan') {
      const dx = e.clientX - dr.sx;
      const dy = e.clientY - dr.sy;
      if (!dr.moved && Math.abs(dx) + Math.abs(dy) <= 4) return;
      dr.moved = true;
      setView({ z: viewOf(st).z, x: dr.vx + dx, y: dr.vy + dy });
      return;
    }
    const p = toModelPt(e);
    const dx = p.x - dr.ox;
    const dy = p.y - dr.oy;
    if (!dr.moved) {
      if (Math.hypot(dx, dy) * viewOf(st).z < 4) return;
      beginGesture();
      dr.moved = true;
    }
    const dgId = st.current;
    const nv = sceneRef.current.views[dr.key];
    if (!nv) return;
    if (dr.t === 'size') {
      const w = Math.max(30, Math.round((dr.w + dx) / 10) * 10);
      const h = Math.max(6, Math.round((dr.h + dy) / 10) * 10);
      transient((m) => {
        const d = m.dgs[dgId]!;
        d.nodes[dr.key] = { x: nv.x, y: nv.y, ...d.nodes[dr.key], w, h };
      });
      return;
    }
    if (nv.via) {
      const part = sceneRef.current.views[nv.via];
      if (part) {
        const pp = sideOf(part, p);
        transient((m) => {
          m.dgs[dgId]!.pp[dr.key] = pp;
        });
      }
      return;
    }
    const grid = nv.el.k === 'port' ? 1 : 10;
    const x = Math.round((dr.x0 + dx) / grid) * grid;
    const y = Math.round((dr.y0 + dy) / grid) * grid;
    transient((m) => {
      const d = m.dgs[dgId]!;
      const n = d.nodes[dr.key];
      if (n) {
        n.x = x;
        n.y = y;
      } else d.nodes[dr.key] = { x, y, w: nv.w, h: nv.h };
    });
  };

  const onPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    pointers.current.delete(e.pointerId);
    const dr = drag.current;
    if (!dr) return;
    if (dr.t === 'pinch') {
      if (pointers.current.size < 2) drag.current = null;
      return;
    }
    if (dr.t === 'pan' && !dr.moved && useEditor.getState().sel) select(null);
    if ((dr.t === 'move' || dr.t === 'size') && dr.moved) endGesture();
    drag.current = null;
  };

  return (
    <svg
      id="cv"
      ref={svgRef}
      className={adding ? 'adding' : undefined}
      aria-label="Diagramma"
      style={{ backgroundSize: `${20 * v.z}px ${20 * v.z}px`, backgroundPosition: `${r1(v.x)}px ${r1(v.y)}px` }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      <g className="dia" id="vp" transform={`translate(${r1(v.x)} ${r1(v.y)}) scale(${v.z})`}>
        {MARKERS}
        {scene.frame}
        {edges}
        {nodes}
        {rubber}
      </g>
    </svg>
  );
}
