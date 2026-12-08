/**
 * Salvataggio locale (local-first) del modello e dello stato dell'editor.
 * Le viste (pan/zoom per diagramma) sono separate dal modello: non entrano in annulla/ripeti né negli export.
 */
import { FORMAT, FORMAT_VERSION, readModel, type Id, type Model, type Viewport } from '@sysml-studio/core';
import { MAX_ZOOM, MIN_ZOOM } from '../canvas/viewport';

const KEY = 'sysml-studio.editor.v1';
/** Chiavi di versioni precedenti dell'app, da ripulire. */
const OLD_KEYS = ['sysml-studio.model.v1'];

export interface SavedState {
  model: Model;
  current: Id;
  views: Record<Id, Viewport>;
}

function storage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

const isView = (v: unknown): v is Viewport => {
  const o = v as Viewport | null;
  return !!o && Number.isFinite(o.x) && Number.isFinite(o.y) && Number.isFinite(o.z) && o.z >= MIN_ZOOM && o.z <= MAX_ZOOM;
};

/**
 * Sposta nella mappa dell'editor le viste salvate dentro i diagrammi (come negli export del prototipo).
 * Modifica il modello ricevuto: va usata su oggetti appena letti da JSON.
 */
export function extractViews(model: Model): Record<Id, Viewport> {
  const views: Record<Id, Viewport> = {};
  for (const d of Object.values(model.dgs)) {
    if (isView(d.view)) views[d.id] = d.view;
    delete d.view;
  }
  return views;
}

export function loadState(): SavedState | null {
  const ls = storage();
  if (!ls) return null;
  try {
    for (const k of OLD_KEYS) ls.removeItem(k);
    const raw = ls.getItem(KEY);
    if (!raw) return null;
    const o = JSON.parse(raw) as { file?: unknown; current?: unknown; views?: Record<Id, unknown> };
    const model = readModel(o.file);
    const views = extractViews(model);
    for (const [id, v] of Object.entries(o.views ?? {})) if (model.dgs[id] && isView(v)) views[id] = v;
    const current = typeof o.current === 'string' && model.dgs[o.current] ? o.current : model.root;
    return { model, current, views };
  } catch {
    return null;
  }
}

/** Salva lo stato; restituisce `false` solo se il salvataggio è fallito (es. spazio esaurito). */
export function saveState(s: SavedState): boolean {
  const ls = storage();
  if (!ls) return true;
  const views: Record<Id, Viewport> = {};
  for (const id of Object.keys(s.model.dgs)) {
    const v = s.views[id];
    if (v) views[id] = v;
  }
  try {
    ls.setItem(KEY, JSON.stringify({ file: { format: FORMAT, version: FORMAT_VERSION, model: s.model }, current: s.current, views }));
    return true;
  } catch {
    return false;
  }
}
