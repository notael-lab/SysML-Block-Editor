/**
 * Regole di buona formazione applicate PRIMA di creare una relazione:
 * l'editor rifiuta le combinazioni non ammesse da SysML spiegando perché.
 */
import { ELEMENTS, RELATIONS } from './metamodel.js';
import { relations } from './model.js';
import type { Element, Id, Model, RelationKind } from './types.js';

/** Il metamodello ammette questa relazione tra i due tipi di elemento? */
export function canRelate(k: RelationKind, a: Element | undefined, b: Element | undefined): boolean {
  const r = RELATIONS[k];
  if (!r || !a || !b) return false;
  if (r.source !== '*' && !r.source.includes(a.k)) return false;
  if (r.target !== '*' && !r.target.includes(b.k)) return false;
  if (r.sameKind && a.k !== b.k) return false;
  if (k === 'anchor' && b.k === 'note') return false;
  return true;
}

export function canBeSource(k: RelationKind, a: Element): boolean {
  const r = RELATIONS[k];
  return r.source === '*' || r.source.includes(a.k);
}

/** `from` contiene `to` (direttamente o indirettamente) per composizione o aggregazione? */
export function reachesByComposition(m: Model, from: Id, to: Id, seen = new Set<Id>()): boolean {
  if (from === to) return true;
  if (seen.has(from)) return false;
  seen.add(from);
  return relations(m).some((r) => (r.k === 'comp' || r.k === 'aggr') && r.s === from && reachesByComposition(m, r.t, to, seen));
}

export interface RelationEnd {
  el: Element;
  /** Parte attraverso cui è mostrata una porta (ibd). */
  via?: Id;
}

/**
 * Motivo per cui la relazione non può essere creata, oppure stringa vuota se è ammessa.
 */
export function relationRejection(m: Model, k: RelationKind, src: RelationEnd, dst: RelationEnd): string {
  const r = RELATIONS[k];
  const a = src.el;
  const b = dst.el;
  if (r.source !== '*' && !r.source.includes(a.k)) return `${r.label}: l’origine non può essere ${ELEMENTS[a.k].label}`;
  if (r.target !== '*' && !r.target.includes(b.k)) return `${r.label}: la destinazione non può essere ${ELEMENTS[b.k].label}`;
  if (r.sameKind && a.k !== b.k) return 'La generalizzazione richiede elementi dello stesso tipo';
  if (k === 'anchor' && b.k === 'note') return 'Una nota si ancora a un elemento, non a un’altra nota';
  if (a.id === b.id && src.via === dst.via && k !== 'trans') return 'Relazione su sé stesso non ammessa';
  if ((k === 'comp' || k === 'aggr') && reachesByComposition(m, b.id, a.id))
    return 'Creerebbe un ciclo di composizione: un blocco non può contenere sé stesso';
  const rs = relations(m);
  if (k === 'gen' && rs.some((x) => x.k === 'gen' && x.s === b.id && x.t === a.id)) return 'Generalizzazione circolare';
  if ((k === 'cflow' || k === 'oflow' || k === 'trans') && b.k === 'initial') return 'Il nodo iniziale non può avere flussi entranti';
  if ((k === 'cflow' || k === 'oflow') && (a.k === 'final' || a.k === 'flowfinal'))
    return 'Un nodo finale non può avere flussi uscenti';
  if (k === 'oflow' && a.k !== 'objnode' && b.k !== 'objnode') return 'Il flusso di oggetti deve passare da un nodo oggetto';
  if (k === 'cflow' && (a.k === 'objnode' || b.k === 'objnode')) return 'Da e verso un nodo oggetto usa il flusso di oggetti';
  if (k === 'contain' && rs.some((x) => x.k === 'contain' && x.t === b.id)) return `«${b.n}» ha già un contenitore`;
  const multi = k === 'trans' || k === 'cflow' || k === 'oflow';
  if (!multi && rs.some((x) => x.k === k && x.s === a.id && x.t === b.id && x.sv === src.via && x.tv === dst.via))
    return 'Questa relazione esiste già';
  return '';
}
