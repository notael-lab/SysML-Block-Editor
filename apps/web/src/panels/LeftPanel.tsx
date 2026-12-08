/** Pannello sinistro: struttura (composizioni), elenco del modello per tipo, gerarchia dei diagrammi. */
import { useState, type ReactElement } from 'react';
import {
  DIAGRAMS,
  ELEMENTS,
  diagrams,
  drillTarget,
  elements,
  relations,
  type Diagram,
  type Element,
  type ElementKind,
  type Id,
  type Model,
} from '@sysml-studio/core';
import { addExisting, drill, openDiagram, selectElement, selectedElementId, setDrawer, setLeftTab, useEditor } from '../store/editor';
import { isMobile } from '../ui/media';

interface RowProps {
  id: Id;
  label: string;
  depth: number;
  badge: string;
  on: boolean;
  canAdd: boolean;
  canDrill: boolean;
  toggle?: { open: boolean; onToggle: () => void };
}

function Row({ id, label, depth, badge, on, canAdd, canDrill, toggle }: RowProps) {
  const choose = () => selectElement(id, isMobile());
  return (
    <div
      className={`row${on ? ' on' : ''}`}
      style={{ '--d': depth } as React.CSSProperties}
      role="button"
      tabIndex={0}
      onClick={choose}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && e.target === e.currentTarget) choose();
      }}
    >
      {toggle ? (
        <button
          className="tw"
          aria-label={toggle.open ? 'Comprimi' : 'Espandi'}
          aria-expanded={toggle.open}
          onClick={(e) => {
            e.stopPropagation();
            toggle.onToggle();
          }}
        >
          {toggle.open ? '▾' : '▸'}
        </button>
      ) : (
        <span className="tw" />
      )}
      <span className="bd">{badge}</span>
      <span className="nm">{label}</span>
      {canAdd ? (
        <button
          className="ra"
          title="Aggiungi al diagramma corrente"
          aria-label={`Aggiungi ${label} al diagramma corrente`}
          onClick={(e) => {
            e.stopPropagation();
            addExisting(id);
            setDrawer(null);
          }}
        >
          ＋
        </button>
      ) : null}
      {canDrill ? (
        <button
          className="ra"
          title="Apri il livello di dettaglio"
          aria-label={`Apri il livello di dettaglio di ${label}`}
          onClick={(e) => {
            e.stopPropagation();
            const el = useEditor.getState().model.els[id];
            if (el) drill(el);
            setDrawer(null);
          }}
        >
          ⤵
        </button>
      ) : null}
    </div>
  );
}

function useRowProps() {
  const model = useEditor((s) => s.model);
  const dg = useEditor((s) => s.model.dgs[s.current]!);
  const selId = useEditor(selectedElementId);
  return (el: Element) => ({
    on: selId === el.id,
    canAdd: DIAGRAMS[dg.k].elements.includes(el.k) && el.k !== 'part' && el.k !== 'port' && !dg.nodes[el.id],
    canDrill: !!drillTarget(el),
    model,
  });
}

function StructureTree({ q }: { q: string }) {
  const rowProps = useRowProps();
  const model = useEditor((s) => s.model);
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());
  const match = (s: string) => !q || s.toLowerCase().includes(q);
  const rs = relations(model);
  const typed = new Set(rs.filter((r) => r.k === 'comp').map((r) => r.t));
  const roots = elements(model).filter((e) => e.k === 'block' && !typed.has(e.id));
  const rows: ReactElement[] = [];
  const toggle = (key: string) =>
    setCollapsed((c) => {
      const n = new Set(c);
      if (n.has(key)) n.delete(key);
      else n.add(key);
      return n;
    });
  const rec = (b: Element, part: Element | undefined, depth: number, seen: Set<Id>, path: string) => {
    const kids = rs.filter((r) => r.k === 'comp' && r.s === b.id);
    const key = part ? part.id : b.id;
    const open = !collapsed.has(key);
    const comp = part?.cr ? model.rels[part.cr] : undefined;
    const label = part ? `${part.n} : ${b.n}${comp?.m ? ` [${comp.m}]` : ''}` : b.n;
    const shown = part ?? b;
    if (match(label) || kids.length) {
      const { on, canAdd, canDrill } = rowProps(shown);
      rows.push(
        <Row
          key={`${path}/${key}`}
          id={shown.id}
          label={label}
          depth={depth}
          badge={part ? 'PRT' : 'BLK'}
          on={on}
          canAdd={canAdd}
          canDrill={canDrill}
          toggle={kids.length ? { open, onToggle: () => toggle(key) } : undefined}
        />,
      );
    }
    if (open && !seen.has(b.id)) {
      const next = new Set(seen).add(b.id);
      for (const r of kids) {
        const t = model.els[r.t];
        if (t) rec(t, r.part ? model.els[r.part] : undefined, depth + 1, next, `${path}/${key}`);
      }
    }
    if (open && depth < 1)
      for (const p of elements(model).filter((e) => e.k === 'port' && e.owner === b.id)) {
        const pl = `${p.dir ?? 'inout'} ${p.n} : ${(p.type && model.els[p.type]?.n) || '—'}`;
        if (match(pl)) {
          const { on } = rowProps(p);
          rows.push(<Row key={`${path}/${key}/${p.id}`} id={p.id} label={pl} depth={depth + 1} badge="PORT" on={on} canAdd={false} canDrill={false} />);
        }
      }
  };
  for (const b of roots) rec(b, undefined, 0, new Set(), '');
  return (
    <>
      <div className="grp">Scomposizione del sistema (composizioni)</div>
      {rows.length ? rows : <div className="empty">Nessun blocco.</div>}
    </>
  );
}

const LIST_KINDS: ElementKind[] = ['pkg', 'block', 'itf', 'req', 'test', 'actor', 'uc', 'action', 'objnode', 'state', 'note'];
const sortKey = (e: Element) => String(e.rid || e.n);

function ModelList({ q }: { q: string }) {
  const rowProps = useRowProps();
  const model = useEditor((s) => s.model);
  const groups = LIST_KINDS.map((k) => ({
    k,
    items: elements(model)
      .filter((e) => e.k === k && (!q || `${e.rid ?? ''} ${e.n}`.toLowerCase().includes(q)))
      .sort((a, b) => sortKey(a).localeCompare(sortKey(b), 'it', { numeric: true })),
  })).filter((g) => g.items.length);
  if (!groups.length) return <div className="empty">Nessun elemento trovato.</div>;
  return (
    <>
      {groups.map((g) => (
        <div key={g.k}>
          <div className="grp">
            {ELEMENTS[g.k].label} · {g.items.length}
          </div>
          {g.items.map((e) => {
            const { on, canAdd, canDrill } = rowProps(e);
            return (
              <Row
                key={e.id}
                id={e.id}
                label={(e.rid ? e.rid + '  ' : '') + (e.n || ELEMENTS[e.k].label)}
                depth={0}
                badge={ELEMENTS[e.k].badge}
                on={on}
                canAdd={canAdd}
                canDrill={canDrill}
              />
            );
          })}
        </div>
      ))}
    </>
  );
}

function DiagramTree({ q }: { q: string }) {
  const model = useEditor((s) => s.model);
  const current = useEditor((s) => s.current);
  const all = diagrams(model);
  const rows: ReactElement[] = [];
  const label = (m: Model, g: Diagram) => `${m.els[g.ctx]?.n ?? ''} · ${g.n}`;
  const rec = (g: Diagram, depth: number, seen: Set<Id>) => {
    if (seen.has(g.id)) return;
    seen.add(g.id);
    const l = label(model, g);
    if (!q || l.toLowerCase().includes(q))
      rows.push(
        <div
          key={g.id}
          className={`row${g.id === current ? ' on' : ''}`}
          style={{ '--d': depth } as React.CSSProperties}
          role="button"
          tabIndex={0}
          aria-current={g.id === current ? 'page' : undefined}
          onClick={() => {
            openDiagram(g.id);
            setDrawer(null);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              openDiagram(g.id);
              setDrawer(null);
            }
          }}
        >
          <span className="tw" />
          <span className="bd">{g.k}</span>
          <span className="nm">{l}</span>
        </div>,
      );
    for (const c of all) if (c.parent === g.id) rec(c, depth + 1, seen);
  };
  const seen = new Set<Id>();
  for (const g of all) if (!g.parent || !model.dgs[g.parent]) rec(g, 0, seen);
  return (
    <>
      <div className="grp">Gerarchia dei diagrammi</div>
      {rows}
    </>
  );
}

const TABS = [
  ['str', 'Struttura'],
  ['mod', 'Modello'],
  ['dg', 'Diagrammi'],
] as const;

export function LeftPanel() {
  const tab = useEditor((s) => s.leftTab);
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  return (
    <>
      <div className="tabs" role="tablist">
        {TABS.map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : undefined} onClick={() => setLeftTab(k)}>
            {l}
          </button>
        ))}
        <button className="x" onClick={() => setDrawer(null)} aria-label="Chiudi">
          ✕
        </button>
      </div>
      <div className="search">
        <input type="search" placeholder="Cerca elementi…" aria-label="Cerca elementi" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      <div className="pbody">{tab === 'str' ? <StructureTree q={q} /> : tab === 'mod' ? <ModelList q={q} /> : <DiagramTree q={q} />}</div>
    </>
  );
}
