import type { ReactElement } from 'react';
import { RELATIONS, type ElementKind, type RelationKind } from '@sysml-studio/core';

/** Icone 24×16 della palette (stesso disegno del prototipo). */
const ELEMENT_ICONS: Record<ElementKind | 'sel', ReactElement> = {
  block: (
    <>
      <rect x="3" y="2" width="18" height="12" rx="1" />
      <path d="M3 6h18" />
    </>
  ),
  itf: <rect x="3" y="2" width="18" height="12" rx="1" strokeDasharray="2 2" />,
  pkg: <path d="M3 4h7v2h11v8H3z" />,
  actor: (
    <>
      <circle cx="12" cy="3.5" r="2" />
      <path d="M12 5.5v5M8 8h8M12 10.5l-3 4M12 10.5l3 4" />
    </>
  ),
  uc: <ellipse cx="12" cy="8" rx="9" ry="5" />,
  req: (
    <>
      <rect x="4" y="1.5" width="16" height="13" rx="1" />
      <path d="M7 6h10M7 9h10M7 12h6" />
    </>
  ),
  test: (
    <>
      <rect x="4" y="1.5" width="16" height="13" rx="1" />
      <path d="M8 8l3 3 5-6" />
    </>
  ),
  part: (
    <>
      <rect x="3" y="3" width="18" height="10" />
      <path d="M7 8h10" />
    </>
  ),
  port: (
    <>
      <rect x="3" y="3" width="13" height="10" />
      <rect x="13" y="5.5" width="6" height="5" className="f" />
    </>
  ),
  action: <rect x="3" y="3" width="18" height="10" rx="4" />,
  objnode: (
    <>
      <rect x="4" y="3" width="16" height="10" />
      <path d="M8 8h8" />
    </>
  ),
  initial: <circle cx="12" cy="8" r="5" className="f" />,
  final: (
    <>
      <circle cx="12" cy="8" r="6" />
      <circle cx="12" cy="8" r="3.3" className="f" />
    </>
  ),
  flowfinal: (
    <>
      <circle cx="12" cy="8" r="6" />
      <path d="M8 4l8 8M16 4l-8 8" />
    </>
  ),
  decision: <path d="M12 2l6 6-6 6-6-6z" />,
  fork: <rect x="3" y="6.5" width="18" height="3" className="f" />,
  state: <rect x="3" y="2" width="18" height="12" rx="5" />,
  note: <path d="M4 2h12l4 4v8H4z M16 2v4h4" />,
  sel: <path d="M8 1.5l9 7-4.5.8 2.6 4.4-1.8 1-2.6-4.4-2.7 3z" className="f" />,
};

function relationIcon(k: RelationKind): ReactElement {
  const r = RELATIONS[k];
  return (
    <>
      <path d="M3 8h17" strokeDasharray={r.dashed ? '3 2' : undefined} />
      {r.markerStart === 'dfill' ? <path d="M2 8l4-3 4 3-4 3z" className="f" /> : null}
      {r.markerStart === 'dhol' ? <path d="M2 8l4-3 4 3-4 3z" fill="var(--pane)" /> : null}
      {r.markerStart === 'cont' ? (
        <>
          <circle cx="6" cy="8" r="3.5" fill="var(--pane)" />
          <path d="M6 5v6M3 8h6" />
        </>
      ) : null}
      {r.markerEnd === 'open' ? <path d="M16 4l5 4-5 4" /> : null}
      {r.markerEnd === 'fill' ? <path d="M16 4l5 4-5 4z" className="f" /> : null}
      {r.markerEnd === 'tri' ? <path d="M15 3l6 5-6 5z" fill="var(--pane)" /> : null}
    </>
  );
}

const frame = (inner: ReactElement) => (
  <svg className="ic" viewBox="0 0 24 16" aria-hidden="true">
    {inner}
  </svg>
);

export const ElementIcon = ({ k }: { k: ElementKind | 'sel' }) => frame(ELEMENT_ICONS[k]);
export const RelationIcon = ({ k }: { k: RelationKind }) => frame(relationIcon(k));
export const LockIcon = ({ on }: { on: boolean }) =>
  frame(
    <>
      <rect x="7" y="7" width="10" height="7" rx="1" />
      <path d={on ? 'M9 7V5a3 3 0 016 0v2' : 'M9 7V5a3 3 0 016 0'} />
    </>,
  );

export const Logo = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="1.8" aria-hidden="true">
    <rect x="2" y="3" width="9" height="7" />
    <rect x="13" y="14" width="9" height="7" />
    <path d="M6.5 10v7.5H13" />
  </svg>
);

/** Etichette brevi della palette. */
export const SHORT: Record<ElementKind | RelationKind, string> = {
  block: 'Blocco',
  itf: 'Interfaccia',
  pkg: 'Package',
  actor: 'Attore',
  uc: 'Caso d’uso',
  req: 'Requisito',
  test: 'Test',
  part: 'Parte',
  port: 'Porta',
  action: 'Azione',
  objnode: 'Oggetto',
  initial: 'Iniziale',
  final: 'Finale',
  flowfinal: 'Fine flusso',
  decision: 'Decisione',
  fork: 'Fork/Join',
  state: 'Stato',
  note: 'Nota',
  comp: 'Composiz.',
  aggr: 'Aggreg.',
  gen: 'Generaliz.',
  assoc: 'Associaz.',
  conn: 'Connettore',
  iflow: 'Item flow',
  cflow: 'Controllo',
  oflow: 'Oggetti',
  trans: 'Transiz.',
  include: '«include»',
  extend: '«extend»',
  contain: 'Contiene',
  derive: '«derive»',
  satisfy: '«satisfy»',
  verify: '«verify»',
  trace: '«trace»',
  alloc: 'Allocaz.',
  anchor: 'Ancora',
};
