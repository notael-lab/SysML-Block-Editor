/** Pannello destro: proprietà e verifiche (SysML + INCOSE). */
import { useState } from 'react';
import type { Issue, Severity } from '@sysml-studio/core';
import { goToIssue, setDrawer, setRightTab, useEditor } from '../store/editor';
import { Properties } from './Properties';

type Filter = 'all' | Severity | 'INCOSE';
const FILTERS: [Filter, string][] = [
  ['all', 'Tutte'],
  ['err', 'Errori'],
  ['warn', 'Avvisi'],
  ['info', 'Info'],
  ['INCOSE', 'INCOSE'],
];
const passes = (i: Issue, f: Filter) => f === 'all' || i.sev === f || i.rule === f;

function Issues() {
  const issues = useEditor((s) => s.issues);
  const dgs = useEditor((s) => s.model.dgs);
  const [f, setF] = useState<Filter>('all');
  const list = issues.filter((i) => passes(i, f));
  return (
    <>
      <div className="sum" role="group" aria-label="Filtra le verifiche">
        {FILTERS.map(([k, l]) => (
          <button key={k} className={f === k ? 'on' : undefined} aria-pressed={f === k} onClick={() => setF(k)}>
            {l} {issues.filter((i) => passes(i, k)).length}
          </button>
        ))}
      </div>
      {list.length ? (
        list.map((i, n) => (
          <button key={n} className={`iss s-${i.sev}`} onClick={() => goToIssue(i)}>
            <span className={`tag${i.rule === 'INCOSE' ? ' inc' : ''}`}>{i.rule}</span>
            {i.msg}
            {i.dg ? <small>{dgs[i.dg]?.n ?? ''}</small> : null}
          </button>
        ))
      ) : (
        <div className="empty">Nessun problema: il modello è coerente con le regole verificate.</div>
      )}
    </>
  );
}

export function RightPanel() {
  const tab = useEditor((s) => s.rightTab);
  const errs = useEditor((s) => s.issues.filter((i) => i.sev === 'err').length);
  const warns = useEditor((s) => s.issues.filter((i) => i.sev === 'warn').length);
  return (
    <>
      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={tab === 'p'} className={tab === 'p' ? 'on' : undefined} onClick={() => setRightTab('p')}>
          Proprietà
        </button>
        <button role="tab" aria-selected={tab === 'v'} className={tab === 'v' ? 'on' : undefined} onClick={() => setRightTab('v')}>
          Verifiche{' '}
          {errs ? (
            <span className="n" aria-label={`${errs} errori`}>
              {errs}
            </span>
          ) : warns ? (
            <span className="n w" aria-label={`${warns} avvisi`}>
              {warns}
            </span>
          ) : null}
        </button>
        <button className="x" onClick={() => setDrawer(null)} aria-label="Chiudi">
          ✕
        </button>
      </div>
      <div className="pbody">{tab === 'p' ? <Properties /> : <Issues />}</div>
    </>
  );
}
