/**
 * Stato dell'editor e azioni.
 *
 * Il modello è immutabile (Immer): ogni modifica produce un nuovo oggetto che condivide le parti
 * invariate con il precedente. Annulla/ripeti conserva quindi semplici riferimenti ai modelli
 * precedenti, senza copie complete. Un gesto (trascinamento, digitazione in un campo) diventa
 * una sola voce della cronologia.
 *
 * Le regole di validità stanno nel core: qui si decide solo *quando* applicarle.
 */
import { produce } from 'immer';
import { create } from 'zustand';
import {
  DIAGRAMS,
  ELEMENTS,
  RELATIONS,
  addDiagram,
  addElement,
  addPort,
  canBeSource,
  connect,
  createModel,
  createPart,
  defaultName,
  deleteDiagram,
  deleteElement,
  deleteRelation,
  diagramsShowing,
  drillTarget,
  ensureSubDiagram,
  exampleDroneModel,
  exampleEtcsOnboardModel,
  flipRelation,
  nextRequirementId,
  placeMissingParts,
  populateDiagram,
  relationRejection,
  removeFromDiagram,
  setAllocation,
  setPartType,
  subDiagramContext,
  toggleRelation,
  validateModel,
  type DiagramKind,
  type Element,
  type ElementKind,
  type Id,
  type Issue,
  type Model,
  type Relation,
  type RelationKind,
  type Viewport,
} from '@sysml-studio/core';
import { sideOf, type Point } from '../canvas/geometry';
import { getScene, type NodeView } from '../canvas/scene';
import { DEFAULT_VIEW, centerOn, fitView, zoomAt, type Size } from '../canvas/viewport';
import { loadState, saveState, type SavedState } from './persistence';

export type Tool = { t: 'sel' } | { t: 'add'; k: ElementKind } | { t: 'rel'; k: RelationKind };
/** Selezione: un nodo della tela (`key`), una relazione, o un elemento che non compare nel diagramma aperto. */
export type Selection = { key: string } | { rel: Id } | { el: Id };
export interface RelSource {
  key: string;
  el: Id;
  via?: Id;
}
export interface Snapshot {
  model: Model;
  current: Id;
}
export type Modal =
  | { type: 'newDiagram' }
  | { type: 'matrix' }
  | { type: 'export'; kind: 'json' | 'svg' }
  | { type: 'import' }
  | { type: 'examples' }
  | { type: 'confirm'; title: string; message: string; onConfirm: () => void };
export interface Toast {
  msg: string;
  undoable: boolean;
  id: number;
}
export type Field =
  | 'dg.n'
  | 'm.name'
  | 'n'
  | 'doc'
  | 'vals'
  | 'rid'
  | 'text'
  | 'vm'
  | 'pri'
  | 'otype'
  | 'entry'
  | 'do'
  | 'exit'
  | 'dir'
  | 'type'
  | 'm'
  | 'role'
  | 'item'
  | 'alloc';

export interface EditorState {
  model: Model;
  current: Id;
  views: Record<Id, Viewport>;
  sel: Selection | null;
  tool: Tool;
  /** Lo strumento resta attivo dopo l'uso. */
  lock: boolean;
  relSrc: RelSource | null;
  issues: Issue[];
  past: Snapshot[];
  future: Snapshot[];
  /** Stato all'inizio del gesto in corso. */
  gesture: Snapshot | null;
  leftTab: 'str' | 'mod' | 'dg';
  rightTab: 'p' | 'v';
  drawer: 'left' | 'right' | null;
  modal: Modal | null;
  toast: Toast | null;
  /** Incrementato per chiedere al pannello proprietà di mettere il fuoco sul nome. */
  focusSeq: number;
}

export const SEL: Tool = { t: 'sel' };
const HISTORY = 120;

function initialState(saved: SavedState | null): EditorState {
  const model = saved?.model ?? exampleDroneModel();
  const current = saved && model.dgs[saved.current] ? saved.current : model.root;
  return {
    model,
    current,
    views: saved?.views ?? {},
    sel: null,
    tool: SEL,
    lock: false,
    relSrc: null,
    issues: validateModel(model),
    past: [],
    future: [],
    gesture: null,
    leftTab: 'str',
    rightTab: 'p',
    drawer: null,
    modal: null,
    toast: null,
    focusSeq: 0,
  };
}

export const useEditor = create<EditorState>()(() => initialState(loadState()));
const get = () => useEditor.getState();
const set = useEditor.setState;

/** Per i test: riparte da un modello noto. */
export function resetEditor(model: Model = exampleDroneModel()): void {
  set(initialState({ model, current: model.root, views: {} }), true);
}

/* ---------- Modello e cronologia ---------- */

const snap = (s: EditorState): Snapshot => ({ model: s.model, current: s.current });
const pushed = (past: Snapshot[], x: Snapshot) => [...past.slice(Math.max(0, past.length - HISTORY + 1)), x];
const apply = (model: Model, recipe: (m: Model) => void): Model =>
  produce(model, (draft) => {
    recipe(draft as Model);
  });

/** Applica una modifica registrandola in annulla/ripeti. Restituisce `false` se il modello non è cambiato. */
export function commit(recipe: (m: Model) => void, extra: Partial<EditorState> = {}): boolean {
  endGesture();
  const s = get();
  const model = apply(s.model, recipe);
  if (model === s.model) {
    if (Object.keys(extra).length) set(extra);
    return false;
  }
  set({ ...extra, model, past: pushed(s.past, snap(s)), future: [], issues: validateModel(model) });
  return true;
}

export function beginGesture(): void {
  const s = get();
  if (!s.gesture) set({ gesture: snap(s) });
}

/** Modifica durante un gesto: non crea voci di cronologia e non rilancia le verifiche. */
export function transient(recipe: (m: Model) => void): void {
  const s = get();
  const model = apply(s.model, recipe);
  if (model !== s.model) set({ model });
}

export function endGesture(): void {
  const s = get();
  const g = s.gesture;
  if (!g) return;
  if (s.model === g.model) set({ gesture: null });
  else set({ gesture: null, past: pushed(s.past, g), future: [], issues: validateModel(s.model) });
}

function restore(x: Snapshot): Partial<EditorState> {
  return {
    model: x.model,
    current: x.model.dgs[x.current] ? x.current : x.model.root,
    sel: null,
    relSrc: null,
    issues: validateModel(x.model),
  };
}

export function undo(): void {
  endGesture();
  const s = get();
  const prev = s.past[s.past.length - 1];
  if (!prev) return;
  set({ ...restore(prev), past: s.past.slice(0, -1), future: [...s.future, snap(s)] });
}

export function redo(): void {
  endGesture();
  const s = get();
  const next = s.future[s.future.length - 1];
  if (!next) return;
  set({ ...restore(next), future: s.future.slice(0, -1), past: pushed(s.past, snap(s)) });
}

/* ---------- Vista (pan/zoom) ---------- */

let canvasSize: () => Size = () => ({ w: 0, h: 0 });
export function registerCanvasSize(fn: () => Size): void {
  canvasSize = fn;
}

export const viewOf = (s: EditorState, id: Id = s.current): Viewport => s.views[id] ?? DEFAULT_VIEW;

export function setView(v: Viewport, id: Id = get().current): void {
  set((s) => ({ views: { ...s.views, [id]: v } }));
}

export function fit(id: Id = get().current): void {
  const size = canvasSize();
  if (!size.w || !size.h) return;
  setView(fitView(getScene(get().model, id).box, size), id);
}

export function zoomBy(f: number): void {
  const size = canvasSize();
  setView(zoomAt(viewOf(get()), size.w / 2, size.h / 2, f));
}

export function centerOnKey(key: string): void {
  const s = get();
  const v = getScene(s.model, s.current).views[key];
  if (v) setView(centerOn(viewOf(s), { x: v.x, y: v.y, w: v.w, h: v.H }, canvasSize()));
}

/* ---------- Selezione e strumenti ---------- */

export const elementIdOfKey = (key: string): Id => key.split('@')[0]!;

export function selectedElementId(s: EditorState): Id | null {
  const sel = s.sel;
  if (!sel || 'rel' in sel) return null;
  return 'key' in sel ? elementIdOfKey(sel.key) : sel.el;
}
export function selectedElement(s: EditorState): Element | undefined {
  const id = selectedElementId(s);
  return id ? s.model.els[id] : undefined;
}
export function selectedRelation(s: EditorState): Relation | undefined {
  return s.sel && 'rel' in s.sel ? s.model.rels[s.sel.rel] : undefined;
}

/** Chiave con cui un elemento compare nel diagramma (anche come porta su una parte), se compare. */
export function keyInDiagram(m: Model, dgId: Id, id: Id): string | null {
  const g = m.dgs[dgId];
  const el = m.els[id];
  if (!g || !el) return null;
  if (g.nodes[id]) return id;
  if (g.k === 'ibd') {
    if (el.k === 'port') {
      if (el.owner === g.ctx) return id;
      const part = Object.keys(g.nodes).find((n) => m.els[n]?.k === 'part' && m.els[n]!.type === el.owner);
      if (part) return `${id}@${part}`;
    }
    if (el.k === 'part' && el.owner === g.ctx) return id;
  }
  return null;
}

export const select = (sel: Selection | null): void => set({ sel });

export function setTool(tool: Tool): void {
  set({ tool, relSrc: null });
}
export const cancelTool = (): void => set({ tool: SEL, relSrc: null });
export const clearRelSource = (): void => set({ relSrc: null });
export const toggleLock = (): void => set((s) => ({ lock: !s.lock }));
const afterUse = (s: EditorState): Tool => (s.lock ? s.tool : SEL);

/* ---------- Diagrammi e livelli ---------- */

export function openDiagram(id: Id): void {
  endGesture();
  const s = get();
  const d = s.model.dgs[id];
  if (!d) return;
  const spec = DIAGRAMS[d.k];
  const keep = s.tool.t === 'sel' || (s.tool.t === 'add' ? spec.elements.includes(s.tool.k) : spec.relations.includes(s.tool.k));
  // Le parti create altrove (es. con una composizione nel bdd) trovano posto nell'ibd all'apertura.
  const model = d.k === 'ibd' ? apply(s.model, (m) => placeMissingParts(m, id)) : s.model;
  set({
    current: id,
    sel: null,
    relSrc: null,
    tool: keep ? s.tool : SEL,
    model,
    issues: model === s.model ? s.issues : validateModel(model),
  });
}

export function openSub(el: Element, k: DiagramKind): void {
  const s = get();
  const ctx = subDiagramContext(el);
  const c = ctx ? s.model.els[ctx] : undefined;
  if (!ctx || !c) return;
  const existing = Object.values(s.model.dgs).find((g) => g.k === k && g.ctx === ctx);
  if (existing) {
    openDiagram(existing.id);
    return;
  }
  let id = '';
  commit((m) => {
    id = ensureSubDiagram(m, ctx, k, s.current);
  });
  openDiagram(id);
  toast(`Creato nuovo livello: ${k} ${c.n}`);
}

/** Doppio tocco: scende nel livello di dettaglio dell'elemento, creandolo se manca. */
export function drill(el: Element): void {
  const k = drillTarget(el);
  if (!k) {
    toast('Questo elemento non ha un livello di dettaglio');
    return;
  }
  openSub(el, k);
}

export function createDiagram(k: DiagramKind, ctx: Id, name: string): void {
  let id = '';
  const parent = get().current;
  commit((m) => {
    id = addDiagram(m, k, name.trim() || DIAGRAMS[k].defaultName, ctx, parent);
    populateDiagram(m, id);
  });
  openDiagram(id);
}

export function deleteCurrentDiagram(): void {
  const s = get();
  const d = s.model.dgs[s.current];
  if (!d || d.id === s.model.root) return;
  const target = d.parent && s.model.dgs[d.parent] ? d.parent : s.model.root;
  commit((m) => deleteDiagram(m, d.id));
  openDiagram(target);
}

/* ---------- Creazione sulla tela ---------- */

const g10 = (v: number) => Math.round(v / 10) * 10 || 0;

/** Inserisce un elemento della palette nel punto `pt` (coordinate del modello). */
export function addAt(k: ElementKind, pt: Point, target?: NodeView, focusName = true): void {
  const s = get();
  const d = s.model.dgs[s.current];
  if (!d) return;
  let key = '';
  if (k === 'port') {
    const part = target && target.el.k === 'part' && !target.via ? target : undefined;
    const owner = part ? part.el.type : d.ctx;
    if (!owner || !s.model.els[owner]) {
      toast('Assegna un tipo alla parte prima di aggiungere porte');
      return;
    }
    commit((m) => {
      const id = addPort(m, owner);
      if (part) {
        key = `${id}@${part.el.id}`;
        m.dgs[d.id]!.pp[key] = sideOf(part, pt);
      } else {
        key = id;
        m.dgs[d.id]!.nodes[id] = { x: Math.round(pt.x - 8), y: Math.round(pt.y - 8), w: 16, h: 16 };
      }
    });
  } else if (k === 'part') {
    commit((m) => {
      const { part } = createPart(m, d.ctx);
      m.dgs[d.id]!.nodes[part] = { x: g10(pt.x - 90), y: g10(pt.y - 40), w: 180, h: 80 };
      key = part;
    });
  } else {
    commit((m) => {
      const id = addElement(m, k, defaultName(m, k));
      if (k === 'req') m.els[id]!.rid = nextRequirementId(m);
      const spec = ELEMENTS[k];
      m.dgs[d.id]!.nodes[id] = { x: g10(pt.x - spec.w / 2), y: g10(pt.y - spec.h / 2), w: spec.w, h: spec.h };
      key = id;
    });
  }
  set((st) => ({ sel: { key }, tool: afterUse(st), rightTab: 'p', focusSeq: focusName ? st.focusSeq + 1 : st.focusSeq }));
}

/** Tocco su un nodo con uno strumento relazione attivo: prima l'origine, poi la destinazione. */
export function relationTap(v: NodeView): void {
  const s = get();
  if (s.tool.t !== 'rel') return;
  const k = s.tool.k;
  const spec = RELATIONS[k];
  if (!s.relSrc) {
    if (!canBeSource(k, v.el)) {
      toast(`${spec.label}: l’origine non può essere ${ELEMENTS[v.el.k].label}`);
      return;
    }
    set({ relSrc: { key: v.key, el: v.el.id, via: v.via } });
    return;
  }
  const srcEl = s.model.els[s.relSrc.el];
  if (!srcEl) {
    set({ relSrc: null });
    return;
  }
  const src = { el: srcEl, via: s.relSrc.via };
  const dst = { el: v.el, via: v.via };
  const why = relationRejection(s.model, k, src, dst);
  if (why) {
    toast(why);
    return;
  }
  let id = '';
  commit((m) => {
    const r = connect(m, k, src, dst);
    if ('id' in r) id = r.id;
  });
  set((st) => ({ relSrc: null, sel: id ? { rel: id } : null, tool: afterUse(st) }));
}

export function addExisting(id: Id, center?: Point): void {
  const s = get();
  const el = s.model.els[id];
  const d = s.model.dgs[s.current];
  if (!el || !d || d.nodes[id]) return;
  const spec = ELEMENTS[el.k];
  const size = canvasSize();
  const v = viewOf(s);
  const c = center ?? { x: (size.w / 2 - v.x) / v.z, y: (size.h / 2 - v.y) / v.z };
  commit(
    (m) => {
      m.dgs[d.id]!.nodes[id] = { x: g10(c.x - spec.w / 2), y: g10(c.y - spec.h / 2), w: spec.w, h: spec.h };
    },
    { sel: { key: id } },
  );
}

/* ---------- Eliminazione ---------- */

const labelOf = (el: Element) => el.n || ELEMENTS[el.k].label;

/**
 * Tasto Canc: una relazione si elimina; un nodo si toglie dal diagramma (resta nel modello),
 * tranne parti e porte, che esistono solo come struttura del blocco e quindi si eliminano.
 */
export function removeSelection(): void {
  const s = get();
  const sel = s.sel;
  if (!sel) return;
  if ('rel' in sel) {
    if (commit((m) => deleteRelation(m, sel.rel), { sel: null })) toast('Relazione eliminata', true);
    return;
  }
  const id = selectedElementId(s)!;
  const el = s.model.els[id];
  if (!el) return;
  if ('key' in sel && el.k !== 'part' && el.k !== 'port') {
    if (commit((m) => removeFromDiagram(m, s.current, id), { sel: null }))
      toast(`«${labelOf(el)}» rimosso dal diagramma (resta nel modello)`, true);
    return;
  }
  deleteSelectedFromModel();
}

export function deleteSelectedFromModel(): void {
  const s = get();
  const id = selectedElementId(s);
  const el = id ? s.model.els[id] : undefined;
  if (!id || !el) return;
  if (commit((m) => deleteElement(m, id), { sel: null })) toast(`«${labelOf(el)}» eliminato dal modello`, true);
}

/* ---------- Proprietà ---------- */

/**
 * Modifica di un campo. `live`: durante la digitazione (una sola voce di cronologia fino a `endGesture`);
 * `commit`: subito, per le scelte da menu.
 */
export function setField(f: Field, val: string, mode: 'live' | 'commit'): void {
  const s = get();
  const sel = s.sel;
  const recipe = (m: Model) => {
    if (f === 'dg.n') {
      const d = m.dgs[s.current];
      if (d) d.n = val;
      return;
    }
    if (f === 'm.name') {
      m.name = val;
      return;
    }
    if (!sel) return;
    if ('rel' in sel) {
      const r = m.rels[sel.rel];
      if (!r) return;
      if (f === 'role') {
        const p = r.part ? m.els[r.part] : undefined;
        if (p) p.n = val;
      } else (r as unknown as Record<string, unknown>)[f] = val;
      return;
    }
    const id = 'key' in sel ? elementIdOfKey(sel.key) : sel.el;
    const el = m.els[id];
    if (!el) return;
    if (el.k === 'part' && f === 'type') setPartType(m, id, val);
    else if (el.k === 'part' && f === 'm') {
      const r = el.cr ? m.rels[el.cr] : undefined;
      if (r) r.m = val;
    } else if (f === 'alloc') setAllocation(m, id, val);
    else (el as unknown as Record<string, unknown>)[f] = val;
  };
  if (mode === 'live') {
    beginGesture();
    transient(recipe);
  } else commit(recipe);
}

export function flipSelectedRelation(): void {
  const sel = get().sel;
  if (sel && 'rel' in sel) commit((m) => void flipRelation(m, sel.rel));
}

export function toggleMatrixCell(k: RelationKind, s: Id, t: Id): void {
  commit((m) => void toggleRelation(m, k, s, t));
}

/* ---------- Modelli ---------- */

function replaceModel(model: Model, views: Record<Id, Viewport> = {}): void {
  endGesture();
  const s = get();
  set({
    model,
    current: model.root,
    views: { ...s.views, ...views },
    past: pushed(s.past, snap(s)),
    future: [],
    sel: null,
    relSrc: null,
    tool: SEL,
    issues: validateModel(model),
  });
}

export type ExampleKind = 'drone' | 'etcs';
export const loadExample = (kind: ExampleKind = 'drone'): void =>
  replaceModel(kind === 'etcs' ? exampleEtcsOnboardModel() : exampleDroneModel());
export const newModel = (): void => replaceModel(createModel());
export const importModel = (model: Model, views: Record<Id, Viewport> = {}): void => replaceModel(model, views);

/* ---------- Navigazione ---------- */

/** Selezione dall'albero: se l'elemento è nel diagramma aperto lo centra, altrimenti ne mostra le proprietà. */
export function selectElement(id: Id, mobile = false): void {
  const s = get();
  const key = keyInDiagram(s.model, s.current, id);
  if (key) {
    set({ sel: { key }, drawer: null });
    centerOnKey(key);
  } else set({ sel: { el: id }, rightTab: 'p', drawer: mobile ? 'right' : null });
}

/** Apre il diagramma `dgId` selezionando e centrando l'elemento `id`. */
export function openAndFocus(dgId: Id, id: Id): void {
  openDiagram(dgId);
  const key = keyInDiagram(get().model, dgId, id);
  if (key) {
    set({ sel: { key }, drawer: null });
    centerOnKey(key);
  } else set({ sel: { el: id }, drawer: null });
}

export function goToIssue(i: Issue): void {
  const s = get();
  if (i.dg) {
    openDiagram(i.dg);
    set({ drawer: null });
    return;
  }
  if (!i.el || !s.model.els[i.el]) return;
  const shows = diagramsShowing(s.model, i.el);
  const g = shows.find((x) => x.id === s.current) ?? shows[0];
  if (g) openAndFocus(g.id, i.el);
  else set({ sel: { el: i.el } });
  set({ rightTab: 'p', drawer: null });
}

/* ---------- Interfaccia ---------- */

let toastSeq = 0;
export function toast(msg: string, undoable = false): void {
  set({ toast: { msg, undoable, id: ++toastSeq } });
}
export const hideToast = (): void => set({ toast: null });
export const openModal = (modal: Modal): void => set({ modal });
export const closeModal = (): void => set({ modal: null });
export const confirmThen = (title: string, message: string, onConfirm: () => void): void =>
  set({ modal: { type: 'confirm', title, message, onConfirm } });
export const setDrawer = (drawer: EditorState['drawer']): void => set({ drawer });
export const setLeftTab = (leftTab: EditorState['leftTab']): void => set({ leftTab });
export const setRightTab = (rightTab: EditorState['rightTab']): void => set({ rightTab });
export const requestNameFocus = (): void => set((s) => ({ focusSeq: s.focusSeq + 1 }));

/* ---------- Salvataggio automatico ---------- */

let saveTimer: ReturnType<typeof setTimeout> | undefined;
let warned = false;
export function flushSave(): void {
  clearTimeout(saveTimer);
  saveTimer = undefined;
  const s = get();
  if (!saveState({ model: s.model, current: s.current, views: s.views }) && !warned) {
    warned = true;
    toast('Salvataggio locale non riuscito: esporta il modello per non perderlo');
  }
}
useEditor.subscribe((s, p) => {
  if (s.model !== p.model || s.current !== p.current || s.views !== p.views) {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(flushSave, 300);
  }
});
if (typeof window !== 'undefined') window.addEventListener('pagehide', flushSave);
