import { exampleDroneModel, parseModel, serializeModel, type Model } from '@sysml-studio/core';

const KEY = 'sysml-studio.model.v1';

/** Persistenza locale (local-first). In una fase successiva: IndexedDB + file system access. */
export function loadModel(): Model {
  try {
    const s = localStorage.getItem(KEY);
    if (s) return parseModel(s);
  } catch {
    /* modello salvato illeggibile: si riparte dall'esempio */
  }
  return exampleDroneModel();
}

export function saveModel(m: Model): void {
  try {
    localStorage.setItem(KEY, serializeModel(m, 0));
  } catch {
    /* quota piena o storage non disponibile */
  }
}
