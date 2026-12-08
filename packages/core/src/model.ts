/**
 * Operazioni sul modello. Le funzioni modificano il modello passato (come il prototipo):
 * annulla/ripeti è a carico del chiamante, tramite snapshot (vedi `cloneModel`).
 */
import { DIAGRAMS, ELEMENTS, PSEUDO_NODES } from './metamodel.js';
import type { Diagram, DiagramKind, Element, ElementKind, Id, Model, NodeLayout, Relation, RelationKind } from './types.js';

let idSource: () => string = () => Math.random().toString(36).slice(2, 9);

/** Sostituisce il generatore di id (utile nei test per id deterministici). */
export function setIdSource(fn: () => string): void {
  idSource = fn;
}

export function createModel(name = 'Nuovo modello'): Model {
  const m: Model = { v: 1, name, els: {}, rels: {}, dgs: {}, root: '' };
  const sys = addElement(m, 'block', 'Sistema');
  const d = addDiagram(m, 'bdd', 'Architettura del sistema', sys, null);
  place(m, d, sys, 0, 0, 200);
  m.root = d;
  return m;
}

export const cloneModel = (m: Model): Model => JSON.parse(JSON.stringify(m)) as Model;

export const elements = (m: Model): Element[] => Object.values(m.els);
export const relations = (m: Model): Relation[] => Object.values(m.rels);
export const diagrams = (m: Model): Diagram[] => Object.values(m.dgs);

export function addElement(m: Model, k: ElementKind, n: string, props: Partial<Omit<Element, 'id' | 'k' | 'n'>> = {}): Id {
  const id = 'e' + idSource();
  m.els[id] = { id, k, n, ...props };
  return id;
}

export function addRelation(
  m: Model,
  k: RelationKind,
  s: Id,
  t: Id,
  props: Partial<Omit<Relation, 'id' | 'k' | 's' | 't'>> = {},
): Id {
  const id = 'r' + idSource();
  const r: Relation = { id, k, s, t };
  for (const [key, val] of Object.entries(props)) {
    if (val !== undefined && val !== '') (r as unknown as Record<string, unknown>)[key] = val;
  }
  m.rels[id] = r;
  return id;
}

/**
 * Crea una composizione `whole ◆→ type` e la parte corrispondente.
 * Nel modello SysML la parte è la proprietà generata dalla composizione: bdd e ibd restano coerenti.
 */
export function addComposition(m: Model, whole: Id, type: Id, role?: string, multiplicity?: string): { rel: Id; part: Id } {
  const rel = addRelation(m, 'comp', whole, type, { m: multiplicity });
  const typeName = m.els[type]?.n ?? 'parte';
  const part = addElement(m, 'part', role || String(typeName).split(/\s+/)[0]!.toLowerCase(), { owner: whole, type, cr: rel });
  m.rels[rel]!.part = part;
  return { rel, part };
}

export function addDiagram(m: Model, k: DiagramKind, n: string, ctx: Id, parent: Id | null): Id {
  const id = 'd' + idSource();
  m.dgs[id] = { id, k, n, ctx, parent, nodes: {}, pp: {} };
  return id;
}

/** Posiziona un elemento in un diagramma, con la dimensione predefinita del suo tipo se non indicata. */
export function place(m: Model, dg: Id, el: Id, x: number, y: number, w?: number, h?: number): NodeLayout {
  const spec = ELEMENTS[m.els[el]!.k];
  const n = { x, y, w: w ?? spec.w, h: h ?? spec.h };
  m.dgs[dg]!.nodes[el] = n;
  return n;
}

export function deleteRelation(m: Model, id: Id): void {
  const r = m.rels[id];
  if (!r) return;
  delete m.rels[id];
  if (r.k === 'comp' && r.part) deleteElement(m, r.part);
}

/** Elimina un elemento dal modello con tutte le sue dipendenze (porte, parti, relazioni, diagrammi di contesto). */
export function deleteElement(m: Model, id: Id): void {
  const el = m.els[id];
  if (!el) return;
  delete m.els[id];
  const cr = el.k === 'part' && el.cr ? m.rels[el.cr] : undefined;
  if (cr) {
    delete cr.part;
    delete m.rels[cr.id];
  }
  if (el.k === 'block' || el.k === 'itf') {
    for (const p of elements(m)) {
      if ((p.k === 'port' || p.k === 'part') && p.owner === id) deleteElement(m, p.id);
      else if (p.k === 'port' && p.type === id) p.type = '';
    }
  }
  for (const r of relations(m)) {
    if (r.s === id || r.t === id || r.sv === id || r.tv === id) deleteRelation(m, r.id);
  }
  for (const g of diagrams(m)) {
    delete g.nodes[id];
    for (const k of Object.keys(g.pp)) if (k.split('@').includes(id)) delete g.pp[k];
  }
  for (const g of diagrams(m)) if (g.ctx === id && g.id !== m.root) deleteDiagram(m, g.id);
}

/** Elimina un diagramma (mai la radice): gli elementi restano nel modello, i figli risalgono di livello. */
export function deleteDiagram(m: Model, id: Id): void {
  const g = m.dgs[id];
  if (!g || id === m.root) return;
  for (const c of diagrams(m)) if (c.parent === id) c.parent = g.parent ?? m.root;
  delete m.dgs[id];
}

/** Rimuove un elemento da un diagramma; gli pseudo-nodi non più mostrati altrove vengono eliminati. */
export function removeFromDiagram(m: Model, dg: Id, el: Id): void {
  const g = m.dgs[dg];
  if (!g) return;
  delete g.nodes[el];
  const e = m.els[el];
  if (e && PSEUDO_NODES.includes(e.k) && !diagramsShowing(m, el).length) deleteElement(m, el);
}

/** Diagrammi in cui un elemento compare (per le porte: anche sulle parti tipizzate dal proprietario). */
/** Macchina a stati: il contesto dei diagrammi stm e l'unione degli stati mostrati nelle sue viste. */
export interface StateMachine {
  ctx: Element;
  views: Diagram[];
  /** Stati e pseudostati, nell'ordine in cui compaiono nelle viste. */
  nodes: Element[];
}

/** Raggruppa i diagrammi stm per contesto: più viste dello stesso contesto descrivono una sola macchina a stati. */
export function stateMachines(m: Model): StateMachine[] {
  const byCtx = new Map<Id, StateMachine>();
  for (const g of diagrams(m)) {
    const ctx = m.els[g.ctx];
    if (g.k !== 'stm' || !ctx) continue;
    const sm = byCtx.get(ctx.id) ?? { ctx, views: [], nodes: [] };
    byCtx.set(ctx.id, sm);
    sm.views.push(g);
    for (const id of Object.keys(g.nodes)) {
      const e = m.els[id];
      if (e && (e.k === 'state' || e.k === 'initial' || e.k === 'final') && !sm.nodes.includes(e)) sm.nodes.push(e);
    }
  }
  return [...byCtx.values()];
}

export function diagramsShowing(m: Model, id: Id): Diagram[] {
  const el = m.els[id];
  if (!el) return [];
  return diagrams(m).filter((g) => {
    if (g.nodes[id]) return true;
    if (el.k === 'port' && g.k === 'ibd') {
      if (g.ctx === el.owner) return true;
      return Object.keys(g.nodes).some((n) => m.els[n]?.k === 'part' && m.els[n]!.type === el.owner);
    }
    return false;
  });
}

export const hasDiagram = (m: Model, ctx: Id, k?: DiagramKind): boolean =>
  diagrams(m).some((g) => g.ctx === ctx && (!k || g.k === k));

/** Catena dei diagrammi dalla radice a `dg` (per le briciole di pane). */
export function diagramPath(m: Model, dg: Id): Diagram[] {
  const chain: Diagram[] = [];
  let d = m.dgs[dg];
  const seen = new Set<Id>();
  while (d && !seen.has(d.id)) {
    seen.add(d.id);
    chain.unshift(d);
    d = d.parent ? m.dgs[d.parent] : undefined;
  }
  return chain;
}

/** Prefisso del nome predefinito, seguito da un numero progressivo. */
const DEFAULT_NAMES: Partial<Record<ElementKind, string>> = {
  block: 'Blocco ',
  itf: 'Interfaccia ',
  pkg: 'Package ',
  actor: 'Attore ',
  uc: 'Caso d’uso ',
  req: 'Requisito ',
  test: 'Test ',
  action: 'Azione ',
  objnode: 'Oggetto ',
  state: 'Stato ',
  part: 'parte',
  port: 'p',
};

/** Nome predefinito per un nuovo elemento, mai uguale a quello di un elemento esistente dello stesso tipo. */
export function defaultName(m: Model, k: ElementKind): string {
  if (k === 'note') return 'Nota';
  const base = DEFAULT_NAMES[k];
  if (!base) return '';
  const same = elements(m).filter((e) => e.k === k);
  const used = new Set(same.map((e) => e.n));
  for (let i = same.length + 1; ; i++) if (!used.has(base + i)) return base + i;
}

/** Prossimo ID requisito libero, nella forma REQ-01. */
export function nextRequirementId(m: Model, prefix = 'REQ'): string {
  const used = new Set(elements(m).map((e) => e.rid));
  for (let i = 1; ; i++) {
    const rid = `${prefix}-${String(i).padStart(2, '0')}`;
    if (!used.has(rid)) return rid;
  }
}

/**
 * Crea (se manca) il diagramma di dettaglio di un contesto, con il contenuto iniziale coerente
 * con il modello: parti per l'ibd, blocchi figli per il bdd, nodi iniziale/finale per act/stm.
 */
export function ensureSubDiagram(m: Model, ctx: Id, k: DiagramKind, parent: Id | null): Id {
  const existing = diagrams(m).find((g) => g.k === k && g.ctx === ctx);
  if (existing) return existing.id;
  const c = m.els[ctx]!;
  const name = k === 'act' && c.k !== 'block' ? c.n : DIAGRAMS[k].defaultName;
  const id = addDiagram(m, k, name, ctx, parent);
  populateDiagram(m, id);
  return id;
}

export function populateDiagram(m: Model, dg: Id): void {
  const d = m.dgs[dg]!;
  const c = m.els[d.ctx];
  if (!c) return;
  if (d.k === 'ibd') placeMissingParts(m, dg);
  if (d.k === 'bdd' && c.k === 'block') {
    const kids = relations(m).filter((r) => r.k === 'comp' && r.s === c.id);
    d.nodes[c.id] = { x: Math.max(0, (kids.length - 1) * 115), y: 0, w: 200, h: 90 };
    kids.forEach((r, i) => {
      if (!d.nodes[r.t]) d.nodes[r.t] = { x: i * 230, y: 280, w: 200, h: 90 };
    });
  }
  if (d.k === 'req' && c.k === 'req') {
    d.nodes[c.id] = { x: 200, y: 0, w: 230, h: 100 };
    relations(m)
      .filter((r) => r.k === 'contain' && r.s === c.id)
      .forEach((r, i) => (d.nodes[r.t] = { x: i * 260, y: 260, w: 230, h: 100 }));
  }
  if (d.k === 'act') {
    place(m, dg, addElement(m, 'initial', ''), 69, 0);
    place(m, dg, addElement(m, 'final', ''), 67, 300);
  }
  if (d.k === 'stm') place(m, dg, addElement(m, 'initial', ''), 0, 30);
}

/** Aggiunge all'ibd le parti del contesto che non vi compaiono ancora. */
export function placeMissingParts(m: Model, dg: Id): void {
  const d = m.dgs[dg]!;
  const parts = elements(m).filter((p) => p.k === 'part' && p.owner === d.ctx && !d.nodes[p.id]);
  if (!parts.length) return;
  let base = 0;
  for (const n of Object.values(d.nodes)) base = Math.max(base, n.y + n.h + 60);
  parts.forEach((p, i) => (d.nodes[p.id] = { x: (i % 3) * 280, y: base + Math.floor(i / 3) * 170, w: 190, h: 80 }));
}
