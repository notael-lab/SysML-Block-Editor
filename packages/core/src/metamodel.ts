/**
 * Metamodello SysML (sottoinsieme): tipi di elemento, di relazione e di diagramma,
 * con le combinazioni ammesse. È la fonte di verità per palette, regole e verifiche.
 */
import type { DiagramKind, ElementKind, RelationKind, VerifyMethod } from './types.js';

export interface ElementSpec {
  /** Etichetta leggibile. */
  label: string;
  /** Badge breve per alberi e liste. */
  badge: string;
  /** Dimensione predefinita. */
  w: number;
  h: number;
  /** Dimensione fissa (non ridimensionabile). */
  fixed?: boolean;
}

export const ELEMENTS: Record<ElementKind, ElementSpec> = {
  block: { label: 'Blocco', badge: 'BLK', w: 190, h: 90 },
  itf: { label: 'Interface block', badge: 'IF', w: 190, h: 70 },
  pkg: { label: 'Package', badge: 'PKG', w: 170, h: 90 },
  actor: { label: 'Attore', badge: 'ACT', w: 64, h: 92, fixed: true },
  uc: { label: 'Caso d’uso', badge: 'UC', w: 190, h: 64 },
  req: { label: 'Requisito', badge: 'REQ', w: 230, h: 100 },
  test: { label: 'Test case', badge: 'TC', w: 180, h: 56 },
  part: { label: 'Parte', badge: 'PRT', w: 180, h: 80 },
  port: { label: 'Porta', badge: 'PORT', w: 16, h: 16, fixed: true },
  action: { label: 'Azione', badge: 'AZ', w: 160, h: 56 },
  objnode: { label: 'Nodo oggetto', badge: 'OBJ', w: 130, h: 44 },
  initial: { label: 'Iniziale', badge: '●', w: 22, h: 22, fixed: true },
  final: { label: 'Finale', badge: '◉', w: 26, h: 26, fixed: true },
  flowfinal: { label: 'Fine flusso', badge: '⊗', w: 24, h: 24, fixed: true },
  decision: { label: 'Decisione', badge: '◇', w: 34, h: 34, fixed: true },
  fork: { label: 'Fork/Join', badge: '▬', w: 100, h: 8 },
  state: { label: 'Stato', badge: 'ST', w: 160, h: 64 },
  note: { label: 'Nota', badge: 'NOTA', w: 190, h: 64 },
};

/** Elementi dei diagrammi di attività. */
export const ACTIVITY_NODES: readonly ElementKind[] = [
  'action',
  'objnode',
  'initial',
  'final',
  'flowfinal',
  'decision',
  'fork',
];

/** Elementi di pura notazione (senza nome proprio), rimossi con il diagramma. */
export const PSEUDO_NODES: readonly ElementKind[] = ['initial', 'final', 'flowfinal', 'decision', 'fork', 'note'];

export type Ends = readonly ElementKind[] | '*';

export interface RelationSpec {
  label: string;
  /** Tipi ammessi come origine e destinazione. */
  source: Ends;
  target: Ends;
  /** Origine e destinazione devono essere dello stesso tipo. */
  sameKind?: boolean;
  /** Stereotipo mostrato sulla linea. */
  stereotype?: string;
  /** Notazione grafica. */
  markerStart?: 'dfill' | 'dhol' | 'cont';
  markerEnd?: 'open' | 'fill' | 'tri';
  dashed?: boolean;
}

export const RELATIONS: Record<RelationKind, RelationSpec> = {
  comp: { label: 'Composizione', source: ['block'], target: ['block'], markerStart: 'dfill' },
  aggr: { label: 'Aggregazione', source: ['block'], target: ['block'], markerStart: 'dhol' },
  gen: {
    label: 'Generalizzazione',
    source: ['block', 'itf', 'actor', 'uc', 'req'],
    target: ['block', 'itf', 'actor', 'uc', 'req'],
    sameKind: true,
    markerEnd: 'tri',
  },
  assoc: { label: 'Associazione', source: ['block', 'actor', 'uc'], target: ['block', 'actor', 'uc'] },
  conn: { label: 'Connettore', source: ['part', 'port'], target: ['part', 'port'] },
  iflow: { label: 'Item flow', source: ['part', 'port'], target: ['part', 'port'], markerEnd: 'fill', stereotype: 'flow' },
  cflow: { label: 'Flusso di controllo', source: ACTIVITY_NODES, target: ACTIVITY_NODES, markerEnd: 'open', dashed: true },
  oflow: { label: 'Flusso di oggetti', source: ACTIVITY_NODES, target: ACTIVITY_NODES, markerEnd: 'open' },
  trans: { label: 'Transizione', source: ['state', 'initial'], target: ['state', 'final'], markerEnd: 'open' },
  include: { label: 'Include', source: ['uc'], target: ['uc'], markerEnd: 'open', dashed: true, stereotype: 'include' },
  extend: { label: 'Extend', source: ['uc'], target: ['uc'], markerEnd: 'open', dashed: true, stereotype: 'extend' },
  contain: { label: 'Contenimento', source: ['req', 'pkg'], target: ['req', 'pkg', 'block', 'itf'], markerStart: 'cont' },
  derive: { label: 'Derivazione', source: ['req'], target: ['req'], markerEnd: 'open', dashed: true, stereotype: 'deriveReqt' },
  satisfy: { label: 'Soddisfa', source: ['block'], target: ['req'], markerEnd: 'open', dashed: true, stereotype: 'satisfy' },
  verify: { label: 'Verifica', source: ['test'], target: ['req'], markerEnd: 'open', dashed: true, stereotype: 'verify' },
  trace: { label: 'Trace', source: '*', target: '*', markerEnd: 'open', dashed: true, stereotype: 'trace' },
  alloc: {
    label: 'Allocazione',
    source: ['action', 'objnode', 'uc'],
    target: ['block'],
    markerEnd: 'open',
    dashed: true,
    stereotype: 'allocate',
  },
  anchor: { label: 'Ancora nota', source: ['note'], target: '*', dashed: true },
};

export interface DiagramSpec {
  label: string;
  /** Tipi ammessi come contesto. */
  context: readonly ElementKind[];
  /** Elementi e relazioni disponibili in palette. */
  elements: readonly ElementKind[];
  relations: readonly RelationKind[];
  /** Nome predefinito di un nuovo diagramma di questo tipo. */
  defaultName: string;
}

export const DIAGRAMS: Record<DiagramKind, DiagramSpec> = {
  bdd: {
    label: 'Block Definition',
    context: ['block', 'pkg'],
    elements: ['block', 'itf', 'actor', 'pkg', 'note'],
    relations: ['comp', 'aggr', 'gen', 'assoc', 'contain', 'anchor'],
    defaultName: 'Scomposizione',
  },
  ibd: {
    label: 'Internal Block',
    context: ['block'],
    elements: ['part', 'port', 'note'],
    relations: ['conn', 'iflow', 'anchor'],
    defaultName: 'Struttura interna',
  },
  act: {
    label: 'Activity',
    context: ['action', 'uc', 'block'],
    elements: ['action', 'objnode', 'initial', 'decision', 'fork', 'final', 'flowfinal', 'note'],
    relations: ['cflow', 'oflow', 'anchor'],
    defaultName: 'Attività',
  },
  stm: {
    label: 'State Machine',
    context: ['block', 'state'],
    elements: ['initial', 'state', 'final', 'note'],
    relations: ['trans', 'anchor'],
    defaultName: 'Stati',
  },
  uc: {
    label: 'Use Case',
    context: ['block', 'pkg'],
    elements: ['actor', 'uc', 'note'],
    relations: ['assoc', 'include', 'extend', 'gen', 'anchor'],
    defaultName: 'Casi d’uso',
  },
  req: {
    label: 'Requirement',
    context: ['block', 'pkg', 'req'],
    elements: ['req', 'test', 'block', 'note'],
    relations: ['contain', 'derive', 'satisfy', 'verify', 'trace', 'anchor'],
    defaultName: 'Requisiti',
  },
  pkg: {
    label: 'Package',
    context: ['pkg', 'block'],
    elements: ['pkg', 'block', 'itf', 'req', 'note'],
    relations: ['contain', 'anchor'],
    defaultName: 'Contenuto',
  },
};

/** Diagramma di dettaglio aperto con il "doppio tocco" su un elemento. */
export const DRILL_DOWN: Partial<Record<ElementKind, DiagramKind>> = {
  block: 'ibd',
  part: 'ibd',
  action: 'act',
  uc: 'act',
  state: 'stm',
  pkg: 'pkg',
  req: 'req',
};

/** Livelli di dettaglio proposti nel pannello proprietà, per tipo di elemento. */
export const SUB_DIAGRAMS: Partial<Record<ElementKind, readonly (readonly [DiagramKind, string])[]>> = {
  block: [
    ['ibd', 'Struttura interna'],
    ['bdd', 'Scomposizione'],
    ['stm', 'Macchina a stati'],
    ['req', 'Requisiti'],
    ['uc', 'Casi d’uso'],
    ['act', 'Attività'],
  ],
  part: [['ibd', 'Struttura del tipo']],
  action: [['act', 'Attività dettagliata']],
  uc: [['act', 'Scenario (attività)']],
  state: [['stm', 'Sotto-stati']],
  pkg: [
    ['pkg', 'Package'],
    ['bdd', 'Blocchi'],
    ['req', 'Requisiti'],
  ],
  req: [['req', 'Scomposizione']],
};

export const VERIFY_METHODS: readonly VerifyMethod[] = ['', 'Ispezione', 'Analisi', 'Dimostrazione', 'Test'];

/** Termini vaghi e non verificabili (INCOSE Guide to Writing Requirements, R7/R26 e affini). */
export const VAGUE_TERMS: readonly string[] = [
  'facile',
  'semplice',
  'veloce',
  'rapid',
  'adeguat',
  'appropriat',
  'sufficient',
  'user-friendly',
  'flessibil',
  'robust',
  'efficient',
  'ottimal',
  'massimizz',
  'minimizz',
  'ecc.',
  'etc',
  'circa',
  'se possibile',
  'possibilmente',
  'ove necessario',
  'quando necessario',
  'tbd',
  'da definire',
  'migliore',
  'intuitiv',
  'moderno',
  'sicuro',
];

export const BINDING_TERMS: readonly string[] = ['deve', 'devono', 'shall', 'must'];
export const WEAK_TERMS: readonly string[] = ['dovrebbe', 'dovrebbero', 'potrebbe', 'può', 'should', 'may', 'could'];
