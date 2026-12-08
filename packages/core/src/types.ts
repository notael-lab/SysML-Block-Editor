/**
 * Tipi del modello SysML Studio.
 *
 * Il modello è separato dalle viste: elementi e relazioni vivono una sola volta in `Model`,
 * i diagrammi contengono solo la disposizione (`nodes`) degli elementi che mostrano.
 */

export type ElementKind =
  | 'block'
  | 'itf'
  | 'pkg'
  | 'actor'
  | 'uc'
  | 'req'
  | 'test'
  | 'part'
  | 'port'
  | 'action'
  | 'objnode'
  | 'initial'
  | 'final'
  | 'flowfinal'
  | 'decision'
  | 'fork'
  | 'state'
  | 'note';

export type RelationKind =
  | 'comp'
  | 'aggr'
  | 'gen'
  | 'assoc'
  | 'conn'
  | 'iflow'
  | 'cflow'
  | 'oflow'
  | 'trans'
  | 'include'
  | 'extend'
  | 'contain'
  | 'derive'
  | 'satisfy'
  | 'verify'
  | 'trace'
  | 'alloc'
  | 'anchor';

export type DiagramKind = 'bdd' | 'ibd' | 'act' | 'stm' | 'uc' | 'req' | 'pkg';

export type PortDirection = 'in' | 'out' | 'inout';
export type VerifyMethod = '' | 'Ispezione' | 'Analisi' | 'Dimostrazione' | 'Test';
export type Priority = '' | 'Alta' | 'Media' | 'Bassa';

export type Id = string;

export interface Element {
  id: Id;
  k: ElementKind;
  /** Nome (per le note: il testo). */
  n: string;
  doc?: string;
  /** block: value properties; itf: flow properties. Una per riga. */
  vals?: string;
  /** part/port: blocco proprietario. */
  owner?: Id;
  /** part: blocco tipo; port: interface block. */
  type?: Id;
  /** part: relazione di composizione che la genera. */
  cr?: Id;
  /** port */
  dir?: PortDirection;
  /** req */
  rid?: string;
  text?: string;
  vm?: VerifyMethod;
  pri?: Priority;
  /** objnode */
  otype?: string;
  /** state */
  entry?: string;
  do?: string;
  exit?: string;
}

export interface Relation {
  id: Id;
  k: RelationKind;
  /** Origine e destinazione. */
  s: Id;
  t: Id;
  /** Parte attraverso cui si raggiunge una porta (ibd). */
  sv?: Id;
  tv?: Id;
  /** Nome, ruolo, guardia o trigger a seconda del tipo. */
  n?: string;
  /** Molteplicità. */
  m?: string;
  /** iflow: elemento trasportato. */
  item?: string;
  /** comp: parte generata. */
  part?: Id;
  doc?: string;
}

export interface NodeLayout {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type PortSide = 'l' | 'r' | 't' | 'b';
export interface PortPlacement {
  s: PortSide;
  /** Posizione relativa (0..1) lungo il lato. */
  t: number;
}

export interface Viewport {
  x: number;
  y: number;
  z: number;
}

export interface Diagram {
  id: Id;
  k: DiagramKind;
  n: string;
  /** Elemento di contesto descritto dal diagramma. */
  ctx: Id;
  /** Diagramma padre nella gerarchia dei livelli. */
  parent: Id | null;
  /** Disposizione degli elementi mostrati; chiave = id elemento. */
  nodes: Record<string, NodeLayout>;
  /** Posizione delle porte sulle parti; chiave = `${portId}@${partId}`. */
  pp: Record<string, PortPlacement>;
  view?: Viewport;
}

export interface Model {
  v: 1;
  name: string;
  els: Record<Id, Element>;
  rels: Record<Id, Relation>;
  dgs: Record<Id, Diagram>;
  root: Id;
}

export type Severity = 'err' | 'warn' | 'info';
export type RuleSet = 'SysML' | 'INCOSE';

export interface Issue {
  sev: Severity;
  rule: RuleSet;
  msg: string;
  el?: Id;
  dg?: Id;
}
