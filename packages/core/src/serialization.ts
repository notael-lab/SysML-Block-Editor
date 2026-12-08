/**
 * Formato di scambio JSON (compatibile con l'export del prototipo: `{format, version, model}`).
 */
import type { Model } from './types.js';

export const FORMAT = 'sysml-studio';
export const FORMAT_VERSION = 1;

export interface ModelFile {
  format: typeof FORMAT;
  version: number;
  model: Model;
}

export function serializeModel(m: Model, space = 1): string {
  const file: ModelFile = { format: FORMAT, version: FORMAT_VERSION, model: m };
  return JSON.stringify(file, null, space);
}

export class ModelFormatError extends Error {
  override name = 'ModelFormatError';
}

/** Legge un file esportato (o un modello "nudo") e ne controlla la struttura minima. */
export function parseModel(json: string): Model {
  let o: unknown;
  try {
    o = JSON.parse(json);
  } catch {
    throw new ModelFormatError('JSON non valido');
  }
  return readModel(o);
}

/** Come `parseModel`, per un oggetto già decodificato. Il risultato condivide gli oggetti dell'input. */
export function readModel(o: unknown): Model {
  const wrapped = o as Partial<ModelFile> | null;
  if (wrapped && typeof wrapped === 'object' && 'format' in wrapped && wrapped.format !== FORMAT)
    throw new ModelFormatError(`Formato sconosciuto: ${String(wrapped.format)}`);
  if (wrapped && typeof wrapped === 'object' && typeof wrapped.version === 'number' && wrapped.version > FORMAT_VERSION)
    throw new ModelFormatError(`Versione ${wrapped.version} non supportata (massima ${FORMAT_VERSION})`);
  const m = (wrapped && typeof wrapped === 'object' && 'model' in wrapped ? wrapped.model : o) as Partial<Model> | undefined;
  if (!m || typeof m !== 'object' || !m.els || !m.rels || !m.dgs || !m.root || !m.dgs[m.root])
    throw new ModelFormatError('Il file non contiene un modello SysML Studio');
  for (const d of Object.values(m.dgs)) {
    d.nodes ??= {};
    d.pp ??= {};
  }
  return { v: 1, name: m.name ?? 'Modello', els: m.els, rels: m.rels, dgs: m.dgs, root: m.root };
}
