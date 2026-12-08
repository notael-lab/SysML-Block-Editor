/**
 * Operazioni di modifica di alto livello usate dall'editor. Ognuna lascia il modello coerente
 * (parti ↔ composizioni, porte ↔ tipi delle parti, una sola allocazione per elemento)
 * e applica le regole di `rules.ts`: l'interfaccia non decide da sola cosa è valido.
 */
import { DRILL_DOWN } from './metamodel.js';
import { addComposition, addElement, addRelation, defaultName, deleteRelation, diagrams, elements, relations } from './model.js';
import { canRelate, reachesByComposition, relationRejection, type RelationEnd } from './rules.js';
import type { DiagramKind, Element, Id, Model, PortDirection, RelationKind } from './types.js';

/** Nuova parte nel blocco `owner`, tipizzata da un nuovo blocco (come il pulsante «Parte» nell'ibd). */
export function createPart(m: Model, owner: Id, role?: string): { part: Id; block: Id; rel: Id } {
  const block = addElement(m, 'block', defaultName(m, 'block'));
  const { rel, part } = addComposition(m, owner, block, role ?? defaultName(m, 'part'));
  return { part, block, rel };
}

/** Nuova porta del blocco `owner`: comparirà su tutte le parti tipizzate da quel blocco. */
export function addPort(m: Model, owner: Id, dir: PortDirection = 'inout'): Id {
  return addElement(m, 'port', defaultName(m, 'port'), { owner, dir, type: '' });
}

export type ConnectResult = { id: Id } | { error: string };

/** Crea una relazione se le regole la ammettono; la composizione genera anche la parte. */
export function connect(m: Model, k: RelationKind, src: RelationEnd, dst: RelationEnd): ConnectResult {
  const error = relationRejection(m, k, src, dst);
  if (error) return { error };
  if (k === 'comp') return { id: addComposition(m, src.el.id, dst.el.id).rel };
  return { id: addRelation(m, k, src.el.id, dst.el.id, { sv: src.via, tv: dst.via }) };
}

/** Alloca un elemento funzionale a un blocco (o rimuove l'allocazione con `to` vuoto): al più una per elemento. */
export function setAllocation(m: Model, from: Id, to: Id | ''): void {
  for (const r of relations(m)) if (r.k === 'alloc' && r.s === from) delete m.rels[r.id];
  if (to) addRelation(m, 'alloc', from, to);
}

export function allocatedTo(m: Model, id: Id): Element[] {
  return relations(m)
    .filter((r) => r.k === 'alloc' && r.s === id)
    .map((r) => m.els[r.t])
    .filter((e): e is Element => !!e);
}

/** Blocchi che possono tipizzare la parte senza creare un ciclo di composizione. */
export function partTypeCandidates(m: Model, part: Id): Element[] {
  const p = m.els[part];
  if (!p || p.k !== 'part' || !p.owner) return [];
  const owner = p.owner;
  return elements(m).filter((e) => e.k === 'block' && (e.id === p.type || !reachesByComposition(m, e.id, owner)));
}

/**
 * Cambia il tipo di una parte (e la destinazione della sua composizione).
 * I connettori che passavano per porte del vecchio tipo non hanno più senso e vengono rimossi.
 */
export function setPartType(m: Model, part: Id, type: Id): boolean {
  const p = m.els[part];
  const t = m.els[type];
  if (!p || p.k !== 'part' || !p.owner || !t || t.k !== 'block') return false;
  if (type === p.type) return true;
  if (reachesByComposition(m, type, p.owner)) return false;
  p.type = type;
  const comp = p.cr ? m.rels[p.cr] : undefined;
  if (comp) comp.t = type;
  for (const r of relations(m)) {
    const stale = (port: Id, via?: Id) => via === part && m.els[port]?.k === 'port' && m.els[port]!.owner !== type;
    if (stale(r.s, r.sv) || stale(r.t, r.tv)) deleteRelation(m, r.id);
  }
  for (const g of diagrams(m)) for (const k of Object.keys(g.pp)) if (k.endsWith('@' + part)) delete g.pp[k];
  return true;
}

/** Cella di una matrice: crea la relazione se manca, altrimenti la rimuove. */
export function toggleRelation(m: Model, k: RelationKind, s: Id, t: Id): 'added' | 'removed' | 'rejected' {
  const existing = relations(m).find((r) => r.k === k && r.s === s && r.t === t);
  if (existing) {
    deleteRelation(m, existing.id);
    return 'removed';
  }
  if (!canRelate(k, m.els[s], m.els[t])) return 'rejected';
  if (k === 'alloc') setAllocation(m, s, t);
  else addRelation(m, k, s, t);
  return 'added';
}

/** Inverte origine e destinazione, se la relazione invertita è ammessa (mai per le composizioni). */
export function flipRelation(m: Model, id: Id): boolean {
  const r = m.rels[id];
  if (!r || r.k === 'comp' || !canRelate(r.k, m.els[r.t], m.els[r.s])) return false;
  const { s, t, sv, tv } = r;
  r.s = t;
  r.t = s;
  if (tv) r.sv = tv;
  else delete r.sv;
  if (sv) r.tv = sv;
  else delete r.tv;
  return true;
}

export const canFlip = (m: Model, id: Id): boolean => {
  const r = m.rels[id];
  return !!r && r.k !== 'comp' && canRelate(r.k, m.els[r.t], m.els[r.s]);
};

/** Diagramma di dettaglio aperto con il doppio tocco, se l'elemento ne ha uno. */
export function drillTarget(el: Element): DiagramKind | undefined {
  if (el.k === 'part' && !el.type) return undefined;
  return DRILL_DOWN[el.k];
}

/** Contesto del livello di dettaglio: per una parte è il suo tipo. */
export const subDiagramContext = (el: Element): Id | undefined => (el.k === 'part' ? el.type || undefined : el.id);
