/**
 * Scena di un diagramma: dalla coppia (modello, diagramma) calcola, senza effetti collaterali,
 * la geometria e la notazione SysML di nodi e linee. La tela aggiunge solo selezione e interazione.
 *
 * Porting di `views`, `nodeG`, `edgesSvg` e della cornice del prototipo.
 */
import type { ReactElement } from 'react';
import {
  DIAGRAMS,
  ELEMENTS,
  RELATIONS,
  allocatedTo,
  elements,
  hasDiagram,
  relations,
  type Diagram,
  type Element,
  type ElementKind,
  type Id,
  type Model,
  type PortDirection,
  type PortPlacement,
  type Relation,
} from '@sysml-studio/core';
import { clip, portPos, type ClipShape, type Rect } from './geometry';
import { charsIn, cut, r1, wrap } from './text';

export interface BaseView {
  /** Chiave nella scena: id dell'elemento, oppure `porta@parte` per le porte mostrate su una parte. */
  key: string;
  el: Element;
  /** Parte su cui è mostrata la porta. */
  via?: Id;
  pp?: PortPlacement;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface NodeView extends BaseView {
  /** Altezza effettiva, dopo aver fatto posto al contenuto (compartimenti, testo). */
  H: number;
  shape: ReactElement;
  resizable: boolean;
}

export interface EdgeView {
  id: Id;
  dashed: boolean;
  inner: ReactElement;
}

export interface Scene {
  diagram: Diagram;
  views: Record<string, NodeView>;
  /** Nodi nell'ordine di disegno (porte sopra, poi note). */
  order: NodeView[];
  edges: EdgeView[];
  /** Riquadro della cornice, in coordinate del modello. */
  box: Rect;
  frame: ReactElement;
}

type Anchor = 'start' | 'end';

function T(x: number, y: number, s: string, c = '', a?: Anchor, key?: string | number): ReactElement {
  const cls = [c, a === 'start' ? 'as' : a === 'end' ? 'ae' : ''].filter(Boolean).join(' ');
  return (
    <text key={key} x={r1(x)} y={r1(y)} className={cls || undefined}>
      {s}
    </text>
  );
}

const box = (x: number, y: number, w: number, h: number, rx = 0) => (
  <rect className="b" x={r1(x)} y={r1(y)} width={r1(w)} height={r1(h)} rx={rx || undefined} />
);
const sep = (x1: number, x2: number, y: number, dashed = false, key?: string) => (
  <line key={key} className={dashed ? 'sep dsh' : 'sep'} x1={r1(x1)} x2={r1(x2)} y1={r1(y)} y2={r1(y)} />
);
/** Simbolo "rastrello": l'elemento ha un livello di dettaglio. */
const rake = (x: number, y: number) => <path className="rk" d={`M${r1(x)} ${r1(y - 10)}v4M${r1(x - 5)} ${r1(y)}v-6h10v6M${r1(x)} ${r1(y - 6)}v6`} />;

export interface Compartment {
  title: string;
  lines: string[];
}

/** Compartimenti di un blocco o di un interface block nel bdd. */
export function blockCompartments(m: Model, el: Element): Compartment[] {
  const out: Compartment[] = [];
  const rs = relations(m);
  const nameOf = (id?: Id) => (id && m.els[id]?.n) || '?';
  const vals = (el.vals ?? '')
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);
  if (el.k !== 'block') {
    if (vals.length) out.push({ title: 'flow properties', lines: vals });
    return out;
  }
  const mult = (r: Relation) => (r.m ? ` [${r.m}]` : '');
  const push = (title: string, lines: string[]) => lines.length && out.push({ title, lines });
  push(
    'parts',
    rs.filter((r) => r.k === 'comp' && r.s === el.id).map((r) => `${nameOf(r.part)} : ${nameOf(r.t)}${mult(r)}`),
  );
  push(
    'references',
    rs.filter((r) => r.k === 'aggr' && r.s === el.id).map((r) => `${r.n || 'ref'} : ${nameOf(r.t)}${mult(r)}`),
  );
  push('values', vals);
  push(
    'ports',
    elements(m)
      .filter((p) => p.k === 'port' && p.owner === el.id)
      .map((p) => `${p.dir || 'inout'} ${p.n} : ${(p.type && m.els[p.type]?.n) || '—'}`),
  );
  push(
    'allocatedFrom',
    rs.filter((r) => r.k === 'alloc' && r.t === el.id).map((r) => m.els[r.s]?.n ?? '').filter(Boolean),
  );
  push(
    'satisfies',
    rs
      .filter((r) => r.k === 'satisfy' && r.s === el.id)
      .map((r) => m.els[r.t])
      .filter((q): q is Element => !!q)
      .map((q) => `«requirement» ${q.rid || q.n}`),
  );
  return out;
}

const PORT_GLYPHS: Record<string, Partial<Record<PortDirection, string>>> = {
  l: { in: '▸', out: '◂' },
  r: { in: '◂', out: '▸' },
  t: { in: '▾', out: '▴' },
  b: { in: '▴', out: '▾' },
  b0: { in: '▸', out: '◂' },
};

/** Disegno di un nodo e sua altezza effettiva. */
export function renderNode(m: Model, d: Diagram, v: BaseView): { H: number; shape: ReactElement } {
  const { el, x, y, w, h } = v;
  const cx = x + w / 2;
  const name = (width: number) => cut(el.n, charsIn(width));
  switch (el.k) {
    case 'block':
    case 'itf': {
      const comps = d.k === 'bdd' || d.k === 'pkg' ? blockCompartments(m, el) : [];
      const H = Math.max(h, comps.reduce((a, c) => a + 20 + c.lines.length * 15, 44));
      const body: ReactElement[] = [];
      let yy = y + 44;
      comps.forEach((c, ci) => {
        body.push(sep(x, x + w, yy, false, `s${ci}`), T(cx, yy + 13, c.title, 'ct', undefined, `t${ci}`));
        yy += 18;
        c.lines.forEach((l, li) => {
          body.push(T(x + 8, yy + 11, cut(l, charsIn(w - 14)), 'cmp', 'start', `l${ci}-${li}`));
          yy += 15;
        });
        yy += 2;
      });
      return {
        H,
        shape: (
          <>
            {box(x, y, w, H)}
            {T(cx, y + 16, el.k === 'block' ? '«block»' : '«interfaceBlock»', 'st')}
            {T(cx, y + 33, name(w - 12), 'nm')}
            {body}
            {el.k === 'block' && hasDiagram(m, el.id, 'ibd') ? rake(x + w - 12, y + H - 5) : null}
          </>
        ),
      };
    }
    case 'req': {
      const L: string[] = [];
      if (el.rid) L.push(`id = "${el.rid}"`);
      L.push(...wrap(`text = "${el.text ?? ''}"`, w - 16, 11, 7));
      if (el.vm) L.push('verifyMethod = ' + el.vm);
      const H = Math.max(h, 52 + L.length * 15);
      return {
        H,
        shape: (
          <>
            {box(x, y, w, H)}
            {T(cx, y + 16, '«requirement»', 'st')}
            {T(cx, y + 33, name(w - 12), 'nm')}
            {sep(x, x + w, y + 42)}
            {L.map((l, i) => T(x + 8, y + 58 + i * 15, l, 'cmp', 'start', i))}
          </>
        ),
      };
    }
    case 'test': {
      const H = Math.max(h, 50);
      return {
        H,
        shape: (
          <>
            {box(x, y, w, H)}
            {T(cx, y + 18, '«testCase»', 'st')}
            {T(cx, y + 36, name(w - 12), 'nm')}
          </>
        ),
      };
    }
    case 'part': {
      const H = Math.max(h, 50);
      const t = el.type ? m.els[el.type] : undefined;
      const r = el.cr ? m.rels[el.cr] : undefined;
      const label = `${el.n} : ${t ? t.n : '?'}${r?.m ? ` [${r.m}]` : ''}`;
      return {
        H,
        shape: (
          <>
            {box(x, y, w, H)}
            {T(cx, y + H / 2 + 4, cut(label, charsIn(w - 12)), 'nm')}
            {t && hasDiagram(m, t.id, 'ibd') ? rake(x + w - 12, y + H - 5) : null}
          </>
        ),
      };
    }
    case 'port': {
      const side = v.pp?.s ?? 'b0';
      const glyph = PORT_GLYPHS[side]?.[el.dir ?? 'inout'] ?? '◆';
      const t = el.type ? m.els[el.type] : undefined;
      const label = cut(el.n + (t ? ' : ' + t.n : ''), 26);
      const lab =
        side === 'l'
          ? T(x - 2, y - 4, label, 'lb', 'end')
          : side === 't'
            ? T(x + 20, y - 2, label, 'lb', 'start')
            : side === 'b'
              ? T(x + 20, y + 26, label, 'lb', 'start')
              : T(x + 18, y - 4, label, 'lb', 'start');
      return {
        H: 16,
        shape: (
          <>
            {box(x, y, 16, 16)}
            {T(x + 8, y + 12, glyph, 'pg')}
            {lab}
          </>
        ),
      };
    }
    case 'actor': {
      // Il nome può andare su due righe, più largo della figura.
      const L = wrap(el.n, 120, 12, 2);
      return {
        H: 92 + (L.length - 1) * 15,
        shape: (
          <>
            <rect className="b hitbox" x={x} y={y} width={w} height={70} />
            <g className="ln">
              <circle cx={cx} cy={y + 10} r={9} />
              <path d={`M${cx} ${y + 19}v24M${cx - 16} ${y + 28}h32M${cx} ${y + 43}l-13 20M${cx} ${y + 43}l13 20`} />
            </g>
            {L.map((l, i) => T(cx, y + 86 + i * 15, l, 'nm', undefined, i))}
          </>
        ),
      };
    }
    case 'uc': {
      const L = wrap(el.n, w - 30, 12, 3);
      return {
        H: h,
        shape: (
          <>
            <ellipse className="b" cx={cx} cy={y + h / 2} rx={w / 2} ry={h / 2} />
            {L.map((l, i) => T(cx, y + h / 2 + 4 + (i - (L.length - 1) / 2) * 15, l, 'nm', undefined, i))}
          </>
        ),
      };
    }
    case 'action':
    case 'objnode': {
      const L = wrap(el.n, w - 18, 12, 3);
      const al = el.k === 'action' ? allocatedTo(m, el.id).map((e) => e.n) : [];
      // Spazio in basso per l'allocazione (azione) o per il tipo (nodo oggetto).
      const extra = al.length ? 30 : el.k === 'objnode' && el.otype ? 14 : 0;
      const H = Math.max(h, L.length * 15 + 22 + extra);
      const mid = y + (H - extra) / 2;
      return {
        H,
        shape: (
          <>
            {box(x, y, w, H, el.k === 'action' ? 12 : 0)}
            {L.map((l, i) => T(cx, mid + 4 + (i - (L.length - 1) / 2) * 15, l, 'nm', undefined, i))}
            {el.k === 'objnode' && el.otype ? T(cx, y + H - 6, ': ' + el.otype, 'st') : null}
            {al.length ? (
              <>
                {sep(x + 6, x + w - 6, y + H - extra, true)}
                {T(cx, y + H - 18, '«allocatedTo»', 'st')}
                {T(cx, y + H - 5, cut(al.join(', '), charsIn(w - 12)), 'cmp')}
              </>
            ) : null}
            {el.k === 'action' && hasDiagram(m, el.id, 'act') ? rake(x + w - 12, y + H - 5) : null}
          </>
        ),
      };
    }
    case 'initial':
      return { H: w, shape: <circle className="b f" cx={cx} cy={y + w / 2} r={w / 2} /> };
    case 'final':
      return {
        H: w,
        shape: (
          <>
            <circle className="b" cx={cx} cy={y + w / 2} r={w / 2} />
            <circle className="f" cx={cx} cy={y + w / 2} r={Math.max(1, w / 2 - 5)} />
          </>
        ),
      };
    case 'flowfinal': {
      const c = y + w / 2;
      const o = (w / 2) * 0.7;
      return {
        H: w,
        shape: (
          <>
            <circle className="b" cx={cx} cy={c} r={w / 2} />
            <path className="ln" d={`M${r1(cx - o)} ${r1(c - o)}L${r1(cx + o)} ${r1(c + o)}M${r1(cx + o)} ${r1(c - o)}L${r1(cx - o)} ${r1(c + o)}`} />
          </>
        ),
      };
    }
    case 'decision':
      return { H: w, shape: <path className="b" d={`M${cx} ${y}L${x + w} ${y + w / 2}L${cx} ${y + w}L${x} ${y + w / 2}Z`} /> };
    case 'fork':
      return { H: h, shape: <rect className="b f" x={x} y={y} width={w} height={h} rx={1} /> };
    case 'state': {
      const L = (['entry', 'do', 'exit'] as const).filter((f) => el[f]).map((f) => `${f} / ${el[f]}`);
      const H = Math.max(h, 36 + L.length * 15 + (L.length ? 8 : 0));
      return {
        H,
        shape: (
          <>
            {box(x, y, w, H, 14)}
            {T(cx, y + 22, name(w - 12), 'nm')}
            {L.length ? sep(x, x + w, y + 32) : null}
            {L.map((l, i) => T(x + 10, y + 48 + i * 15, cut(l, charsIn(w - 16)), 'cmp', 'start', i))}
            {hasDiagram(m, el.id, 'stm') ? rake(x + w - 14, y + H - 6) : null}
          </>
        ),
      };
    }
    case 'pkg': {
      const H = Math.max(h, 40);
      return {
        H,
        shape: (
          <>
            <path className="b" d={`M${x} ${y}h${r1(Math.min(70, w * 0.45))}v16H${x}Z`} />
            <rect className="b" x={x} y={y + 16} width={w} height={H - 16} />
            {T(cx, y + 16 + (H - 16) / 2 + 4, name(w - 12), 'nm')}
          </>
        ),
      };
    }
    case 'note': {
      const L = wrap(el.n, w - 20, 11.5, 8);
      const H = Math.max(h, L.length * 15 + 18);
      return {
        H,
        shape: (
          <>
            <path className="b nt" d={`M${x} ${y}H${x + w - 12}L${x + w} ${y + 12}V${y + H}H${x}Z`} />
            <path className="ln" d={`M${x + w - 12} ${y}v12h12`} />
            {L.map((l, i) => T(x + 9, y + 19 + i * 15, l, 'cmp', 'start', i))}
          </>
        ),
      };
    }
  }
}

const CLIP: Partial<Record<ElementKind, ClipShape>> = {
  uc: 'ellipse',
  initial: 'ellipse',
  final: 'ellipse',
  flowfinal: 'ellipse',
  decision: 'diamond',
  port: 'point',
};

export const viewKey = (id: Id, via?: Id): string => (via ? `${id}@${via}` : id);
const rectOf = (v: NodeView): Rect => ({ x: v.x, y: v.y, w: v.w, h: v.H });

function buildEdges(m: Model, d: Diagram, views: Record<string, NodeView>): EdgeView[] {
  const allowed = DIAGRAMS[d.k].relations;
  const groups = new Map<string, Id[]>();
  const list: { r: Relation; a: NodeView; b: NodeView; g: string }[] = [];
  for (const r of relations(m)) {
    if (!allowed.includes(r.k)) continue;
    const a = views[viewKey(r.s, r.sv)];
    const b = views[viewKey(r.t, r.tv)];
    if (!a || !b) continue;
    const g = [a.key, b.key].sort().join('|');
    const same = groups.get(g);
    if (same) same.push(r.id);
    else groups.set(g, [r.id]);
    list.push({ r, a, b, g });
  }
  return list.map(({ r, a, b, g }) => {
    const spec = RELATIONS[r.k];
    const grp = groups.get(g)!;
    const off = (grp.indexOf(r.id) - (grp.length - 1) / 2) * 16;
    let path: string;
    let mx: number;
    let my: number;
    let end: [number, number] | null = null;
    if (a.key === b.key) {
      const X = a.x + a.w;
      const Y = a.y;
      path = `M${X - 24} ${Y}C${X - 24} ${Y - 46} ${X + 46} ${Y + 24} ${X} ${Y + 24}`;
      mx = X + 18;
      my = Y - 22;
    } else {
      const ac = [a.x + a.w / 2, a.y + a.H / 2] as const;
      const bc = [b.x + b.w / 2, b.y + b.H / 2] as const;
      let dx = bc[0] - ac[0];
      let dy = bc[1] - ac[1];
      const L = Math.hypot(dx, dy) || 1;
      dx /= L;
      dy /= L;
      const sg = a.key < b.key ? 1 : -1;
      const nx = -dy * off * sg;
      const ny = dx * off * sg;
      const p1 = clip(rectOf(a), CLIP[a.el.k] ?? 'rect', bc[0] + nx, bc[1] + ny);
      const p2 = clip(rectOf(b), CLIP[b.el.k] ?? 'rect', ac[0] + nx, ac[1] + ny);
      p1[0] += nx;
      p1[1] += ny;
      p2[0] += nx;
      p2[1] += ny;
      path = `M${r1(p1[0])} ${r1(p1[1])}L${r1(p2[0])} ${r1(p2[1])}`;
      // Linee parallele: etichette sfalsate anche lungo la linea, altrimenti su linee vicine si sovrappongono.
      const along = Math.min(Math.abs(off) * 1.75, Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 3) * Math.sign(off) * sg;
      mx = (p1[0] + p2[0]) / 2 + dx * along;
      my = (p1[1] + p2[1]) / 2 + dy * along;
      end =[p2[0] - dx * 24 - dy * 12, p2[1] - dy * 24 + dx * 12 + 4];
    }
    const nm = r.k === 'iflow' ? r.item || r.n || '' : r.k === 'comp' || r.k === 'aggr' ? '' : r.n || '';
    const labels: ReactElement[] = [];
    if (spec.stereotype && nm)
      labels.push(T(mx, my - 4, `«${spec.stereotype}»`, 'lb st', undefined, 's'), T(mx, my + 10, cut(nm, 30), 'lb', undefined, 'n'));
    else if (spec.stereotype) labels.push(T(mx, my + 4, `«${spec.stereotype}»`, 'lb st', undefined, 's'));
    else if (nm) labels.push(T(mx, my + 4, cut(nm, 34), 'lb', undefined, 'n'));
    if (end) {
      let endLabel = '';
      if (r.k === 'comp') endLabel = `${(r.part && m.els[r.part]?.n) || ''}${r.m ? ` [${r.m}]` : ''}`;
      else if ((r.k === 'aggr' || r.k === 'assoc') && r.m) endLabel = `[${r.m}]`;
      if (endLabel) labels.push(T(end[0], end[1], cut(endLabel, 22), 'lb', undefined, 'e'));
    }
    return {
      id: r.id,
      dashed: !!spec.dashed,
      inner: (
        <>
          <path className="hit" d={path} />
          <path
            className="l"
            d={path}
            markerStart={spec.markerStart ? `url(#m-${spec.markerStart})` : undefined}
            markerEnd={spec.markerEnd ? `url(#m-${spec.markerEnd})` : undefined}
          />
          {labels}
        </>
      ),
    };
  });
}

/** Tipo del contesto nella cornice: `bdd [block] Drone [Scomposizione]`. */
function contextType(m: Model, d: Diagram): string {
  if (d.k === 'act') return 'activity';
  if (d.k === 'stm') return 'stateMachine';
  const c = m.els[d.ctx];
  if (!c) return 'model';
  const names: Partial<Record<ElementKind, string>> = {
    block: 'block',
    pkg: 'package',
    req: 'requirement',
    action: 'activity',
    uc: 'activity',
    state: 'stateMachine',
  };
  return names[c.k] ?? c.k;
}

export const frameLabel = (m: Model, d: Diagram): string =>
  `${d.k} [${contextType(m, d)}] ${m.els[d.ctx]?.n ?? ''} [${d.n}]`;

const drawRank = (v: NodeView) => (v.el.k === 'port' ? 2 : v.el.k === 'note' ? 1 : 0);

export function buildScene(m: Model, d: Diagram): Scene {
  const base: BaseView[] = [];
  for (const [key, n] of Object.entries(d.nodes)) {
    const el = m.els[key];
    if (el) base.push({ key, el, x: n.x, y: n.y, w: n.w, h: n.h });
  }
  if (d.k === 'ibd') {
    // Porte del contesto sul bordo dell'ibd e parti non ancora disposte: si mostrano sempre.
    let i = 0;
    for (const p of elements(m))
      if (p.k === 'port' && p.owner === d.ctx && !d.nodes[p.id]) base.push({ key: p.id, el: p, x: -150, y: i++ * 48, w: 16, h: 16 });
    const missing = elements(m).filter((p) => p.k === 'part' && p.owner === d.ctx && !d.nodes[p.id]);
    if (missing.length) {
      let y0 = 0;
      for (const n of Object.values(d.nodes)) y0 = Math.max(y0, n.y + n.h + 60);
      missing.forEach((p, j) => base.push({ key: p.id, el: p, x: (j % 3) * 280, y: y0 + Math.floor(j / 3) * 170, w: 190, h: 80 }));
    }
  }
  const views: Record<string, NodeView> = {};
  const finish = (b: BaseView) => {
    const { H, shape } = renderNode(m, d, b);
    views[b.key] = { ...b, H, shape, resizable: !ELEMENTS[b.el.k].fixed && !b.via && b.el.k !== 'port' };
  };
  base.forEach(finish);
  if (d.k === 'ibd') {
    // Le porte appartengono al blocco: compaiono su ogni parte tipizzata da quel blocco.
    for (const pv of Object.values(views)) {
      if (pv.el.k !== 'part' || !pv.el.type) continue;
      const ports = elements(m).filter((p) => p.k === 'port' && p.owner === pv.el.type);
      ports.forEach((p, i) => {
        const key = viewKey(p.id, pv.el.id);
        const pp = d.pp[key] ?? { s: 'r', t: (i + 1) / (ports.length + 1) };
        const { x, y } = portPos(pv, pp);
        finish({ key, el: p, via: pv.el.id, pp, x, y, w: 16, h: 16 });
      });
    }
  }
  const order = Object.values(views).sort((a, b) => drawRank(a) - drawRank(b));
  const edges = buildEdges(m, d, views);

  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const v of order) {
    const lw = v.el.k === 'port' ? 70 : 0;
    x0 = Math.min(x0, v.x - lw);
    y0 = Math.min(y0, v.y);
    x1 = Math.max(x1, v.x + v.w + lw);
    y1 = Math.max(y1, v.y + v.H + (v.el.k === 'port' ? 14 : 0));
  }
  const empty = !order.length;
  if (empty) [x0, y0, x1, y1] = [0, 0, 560, 300];
  x0 -= 34;
  y0 -= 58;
  x1 += 34;
  y1 += 34;
  const frameBox = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  const label = frameLabel(m, d);
  const lw = label.length * 6.9 + 22;
  const frame = (
    <>
      <rect className="fr" x={r1(x0)} y={r1(y0)} width={r1(frameBox.w)} height={r1(frameBox.h)} />
      <path className="fh" d={`M${r1(x0)} ${r1(y0)}h${r1(lw)}v14l-10 10H${r1(x0)}Z`} />
      {T(x0 + 8, y0 + 16, label, 'ft')}
      {empty ? T(280, 160, 'Diagramma vuoto: scegli un elemento nella palette e tocca qui', 'hintt') : null}
    </>
  );
  return { diagram: d, views, order, edges, box: frameBox, frame };
}

const cache = new WeakMap<Model, Map<Id, Scene>>();

/** Scena memorizzata per (modello, diagramma): il modello è immutabile, quindi la cache è sicura. */
export function getScene(m: Model, dgId: Id): Scene {
  let byDiagram = cache.get(m);
  if (!byDiagram) cache.set(m, (byDiagram = new Map()));
  let scene = byDiagram.get(dgId);
  if (!scene) {
    const d = m.dgs[dgId] ?? m.dgs[m.root]!;
    scene = buildScene(m, d);
    byDiagram.set(dgId, scene);
  }
  return scene;
}

/** Definizioni delle punte delle linee (marker SVG), condivise da tutte le relazioni. */
export const MARKERS = (
  <defs>
    <marker id="m-open" viewBox="0 0 12 12" refX={11} refY={6} markerWidth={12} markerHeight={12} markerUnits="userSpaceOnUse" orient="auto-start-reverse">
      <path className="mo" d="M1 1L11 6L1 11" />
    </marker>
    <marker id="m-fill" viewBox="0 0 12 12" refX={11} refY={6} markerWidth={12} markerHeight={12} markerUnits="userSpaceOnUse" orient="auto-start-reverse">
      <path className="mk" d="M1 1L11 6L1 11Z" />
    </marker>
    <marker id="m-tri" viewBox="0 0 16 16" refX={15} refY={8} markerWidth={16} markerHeight={16} markerUnits="userSpaceOnUse" orient="auto-start-reverse">
      <path className="mh" d="M1 1L15 8L1 15Z" />
    </marker>
    <marker id="m-dfill" viewBox="0 0 20 12" refX={19} refY={6} markerWidth={20} markerHeight={12} markerUnits="userSpaceOnUse" orient="auto-start-reverse">
      <path className="mk" d="M1 6L10 1L19 6L10 11Z" />
    </marker>
    <marker id="m-dhol" viewBox="0 0 20 12" refX={19} refY={6} markerWidth={20} markerHeight={12} markerUnits="userSpaceOnUse" orient="auto-start-reverse">
      <path className="mh" d="M1 6L10 1L19 6L10 11Z" />
    </marker>
    <marker id="m-cont" viewBox="0 0 16 16" refX={15} refY={8} markerWidth={16} markerHeight={16} markerUnits="userSpaceOnUse" orient="auto-start-reverse">
      <circle className="mh" cx={8} cy={8} r={6.5} />
      <path className="mo" d="M8 2.5v11M2.5 8h11" />
    </marker>
  </defs>
);
