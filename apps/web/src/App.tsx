import { useEffect, useMemo, useState } from 'react';
import { DIAGRAMS, ELEMENTS, diagramPath, diagrams, traceability, validateModel, type Diagram, type Model } from '@sysml-studio/core';
import { loadModel, saveModel } from './storage';

/**
 * Scheletro dell'editor: struttura a tre pannelli del prototipo (modello · tela · verifiche).
 * La tela SVG interattiva verrà portata dal prototipo nella prossima fase (vedi docs/ROADMAP.md).
 */
export function App() {
  const [model] = useState<Model>(loadModel);
  const [current, setCurrent] = useState(model.root);
  useEffect(() => saveModel(model), [model]);

  const issues = useMemo(() => validateModel(model), [model]);
  const kpi = useMemo(() => traceability(model), [model]);
  const dg = model.dgs[current] ?? model.dgs[model.root]!;
  const children = (parent: string | null) => diagrams(model).filter((d) => d.parent === parent);

  const renderTree = (d: Diagram, depth: number): React.ReactNode => (
    <li key={d.id}>
      <button className={d.id === dg.id ? 'row on' : 'row'} style={{ paddingLeft: 8 + depth * 14 }} onClick={() => setCurrent(d.id)}>
        <span className="bd">{d.k}</span>
        {model.els[d.ctx]?.n} · {d.n}
      </button>
      <ul>{children(d.id).map((c) => renderTree(c, depth + 1))}</ul>
    </li>
  );

  return (
    <div className="app">
      <header className="top">
        <strong>SysML Studio</strong>
        <span className="muted">{model.name}</span>
      </header>
      <main>
        <aside>
          <h2>Diagrammi</h2>
          <ul className="tree">{diagrams(model).filter((d) => !d.parent || !model.dgs[d.parent]).map((d) => renderTree(d, 0))}</ul>
        </aside>
        <section className="stage">
          <nav className="crumb">
            {diagramPath(model, dg.id).map((d) => (
              <button key={d.id} onClick={() => setCurrent(d.id)}>
                {model.els[d.ctx]?.n} · {d.n}
              </button>
            ))}
          </nav>
          <div className="canvas-placeholder">
            <p>
              <span className="bd">{dg.k}</span> {DIAGRAMS[dg.k].label} Diagram — {Object.keys(dg.nodes).length} elementi
            </p>
            <ul>
              {Object.keys(dg.nodes)
                .map((id) => model.els[id])
                .filter((e) => e && e.n)
                .map((e) => (
                  <li key={e!.id}>
                    <span className="bd">{ELEMENTS[e!.k].badge}</span> {e!.rid ? `${e!.rid} ` : ''}
                    {e!.n}
                  </li>
                ))}
            </ul>
            <p className="muted">La tela SVG interattiva arriva nella fase 1 della roadmap.</p>
          </div>
        </section>
        <aside>
          <h2>Verifiche · {issues.length}</h2>
          <p className="muted">
            {kpi.satisfied}/{kpi.leafRequirements} requisiti soddisfatti · {kpi.allocatedActions}/{kpi.actions} azioni allocate
          </p>
          <ul className="issues">
            {issues.map((i, n) => (
              <li key={n} className={`s-${i.sev}`}>
                <span className="tag">{i.rule}</span>
                {i.msg}
              </li>
            ))}
          </ul>
        </aside>
      </main>
    </div>
  );
}
