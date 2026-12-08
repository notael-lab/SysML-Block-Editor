/** Contorno della tela: palette, briciole dei livelli, suggerimenti e controlli dello zoom. */
import { Fragment } from 'react';
import { DIAGRAMS, ELEMENTS, RELATIONS, diagramPath, drillTarget } from '@sysml-studio/core';
import {
  cancelTool,
  drill,
  fit,
  openDiagram,
  requestNameFocus,
  selectedElement,
  selectedRelation,
  setDrawer,
  setRightTab,
  setTool,
  toggleLock,
  useEditor,
  viewOf,
  zoomBy,
  type Tool,
} from '../store/editor';
import { ElementIcon, LockIcon, RelationIcon, SHORT } from '../ui/icons';
import { isMobile } from '../ui/media';
import { Canvas } from './Canvas';
import { cut } from './text';

const sameTool = (a: Tool, b: Tool) => a.t === b.t && (a.t === 'sel' || (b.t !== 'sel' && a.k === b.k));

function Palette() {
  const kind = useEditor((s) => s.model.dgs[s.current]?.k ?? 'bdd');
  const tool = useEditor((s) => s.tool);
  const lock = useEditor((s) => s.lock);
  const spec = DIAGRAMS[kind];
  const btn = (t: Tool, label: string, title: string, icon: React.ReactNode) => (
    <button
      key={t.t === 'sel' ? 'sel' : `${t.t}:${t.k}`}
      className={sameTool(tool, t) ? 'on' : undefined}
      aria-pressed={sameTool(tool, t)}
      title={title}
      onClick={() => setTool(t)}
    >
      {icon}
      {label}
    </button>
  );
  return (
    <div className="pal" role="toolbar" aria-label="Palette">
      {btn({ t: 'sel' }, 'Seleziona', 'Seleziona e sposta', <ElementIcon k="sel" />)}
      <span className="sepv" />
      <span className="lbl">elementi</span>
      {spec.elements.map((k) => btn({ t: 'add', k }, SHORT[k], ELEMENTS[k].label, <ElementIcon k={k} />))}
      <span className="sepv" />
      <span className="lbl">relazioni</span>
      {spec.relations.map((k) => btn({ t: 'rel', k }, SHORT[k], RELATIONS[k].label, <RelationIcon k={k} />))}
      <span className="sepv" />
      <button className={lock ? 'on' : undefined} aria-pressed={lock} title="Mantieni lo strumento attivo" onClick={toggleLock}>
        <LockIcon on={lock} />
        Blocca
      </button>
    </div>
  );
}

function Breadcrumb() {
  const model = useEditor((s) => s.model);
  const current = useEditor((s) => s.current);
  const chain = diagramPath(model, current);
  return (
    <nav className="crumb" aria-label="Livelli">
      {chain.map((g, i) => {
        const ctx = model.els[g.ctx]?.n ?? '';
        return i === chain.length - 1 ? (
          <Fragment key={g.id}>
            <span className="kb">{g.k}</span>
            <span className="cur">
              {ctx} · {g.n}
            </span>
          </Fragment>
        ) : (
          <Fragment key={g.id}>
            <button onClick={() => openDiagram(g.id)}>{ctx || g.n}</button>
            <span aria-hidden="true">›</span>
          </Fragment>
        );
      })}
    </nav>
  );
}

function Hint() {
  const tool = useEditor((s) => s.tool);
  const relSrc = useEditor((s) => !!s.relSrc);
  const isNode = useEditor((s) => !!s.sel && 'key' in s.sel);
  const el = useEditor(selectedElement);
  const rel = useEditor(selectedRelation);
  let content: React.ReactNode = null;
  if (tool.t === 'add')
    content = (
      <>
        <span>
          Tocca la tela per inserire: <b>{ELEMENTS[tool.k].label}</b>
          {tool.k === 'port' ? ' — tocca il bordo di una parte per aggiungerla al suo blocco' : ''}
        </span>
        <button onClick={cancelTool}>Annulla</button>
      </>
    );
  else if (tool.t === 'rel')
    content = (
      <>
        <span>
          {RELATIONS[tool.k].label}:{' '}
          {relSrc ? (
            <>
              ora tocca la <b>destinazione</b>
            </>
          ) : (
            <>
              tocca l’elemento <b>origine</b>
            </>
          )}
        </span>
        <button onClick={cancelTool}>Annulla</button>
      </>
    );
  else if (el || rel) {
    const name = el ? el.n || ELEMENTS[el.k].label : rel!.n || RELATIONS[rel!.k].label;
    content = (
      <>
        <span>{cut(name, 40)}</span>
        {isNode && el && drillTarget(el) ? <button onClick={() => drill(el)}>Apri livello ⤵</button> : null}
        <button
          onClick={() => {
            setRightTab('p');
            if (isMobile()) setDrawer('right');
            requestNameFocus();
          }}
        >
          Modifica
        </button>
      </>
    );
  }
  return content ? (
    <div className="hint" role="status">
      {content}
    </div>
  ) : null;
}

function ZoomControls() {
  const z = useEditor((s) => viewOf(s).z);
  return (
    <div className="zoom">
      <button onClick={() => zoomBy(0.8)} aria-label="Riduci">
        −
      </button>
      <span>{Math.round(z * 100)}%</span>
      <button onClick={() => zoomBy(1.25)} aria-label="Ingrandisci">
        +
      </button>
      <button onClick={() => fit()} title="Adatta alla vista" aria-label="Adatta alla vista">
        ⤢
      </button>
    </div>
  );
}

export function Stage() {
  return (
    <section id="stage">
      <Palette />
      <Breadcrumb />
      <div id="cvw">
        <Canvas />
        <Hint />
        <ZoomControls />
      </div>
    </section>
  );
}
