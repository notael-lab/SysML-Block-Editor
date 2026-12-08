/** Finestre: nuovo diagramma, matrici, esporta, importa, conferma. */
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  DIAGRAMS,
  ELEMENTS,
  ModelFormatError,
  elements,
  readModel,
  relations,
  serializeModel,
  stateMachines,
  traceability,
  type DiagramKind,
  type Element,
  type Id,
  type RelationKind,
} from '@sysml-studio/core';
import { exportSvg } from '../canvas/exportSvg';
import { getScene } from '../canvas/scene';
import { cut } from '../canvas/text';
import { extractViews } from '../store/persistence';
import {
  closeModal,
  createDiagram,
  importModel,
  loadExample,
  openModal,
  selectedElementId,
  toast,
  toggleMatrixCell,
  useEditor,
  type ExampleKind,
} from '../store/editor';
import { download, fileName } from '../ui/download';

function Modal({ title, small, children }: { title: string; small?: boolean; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const first = box.current?.querySelector<HTMLElement>('select, input, textarea, .mb button');
    first?.focus();
  }, []);
  return (
    <div
      className="modal"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) closeModal();
      }}
    >
      <div className={`box${small ? ' sm' : ''}`} role="dialog" aria-modal="true" aria-label={title} ref={box}>
        <header>
          <h2>{title}</h2>
          <button onClick={closeModal} aria-label="Chiudi">
            ✕
          </button>
        </header>
        <div className="mb">{children}</div>
      </div>
    </div>
  );
}

const DIAGRAM_KINDS = Object.entries(DIAGRAMS) as [DiagramKind, (typeof DIAGRAMS)[DiagramKind]][];

function NewDiagramDialog() {
  const model = useEditor((s) => s.model);
  const currentCtx = useEditor((s) => s.model.dgs[s.current]?.ctx);
  const selId = useEditor(selectedElementId);
  const [k, setK] = useState<DiagramKind>('ibd');
  const contexts = elements(model).filter((e) => DIAGRAMS[k].context.includes(e.k));
  const pick = (kind: DiagramKind) => {
    const ok = elements(model).filter((e) => DIAGRAMS[kind].context.includes(e.k));
    return (ok.find((e) => e.id === selId) ?? ok.find((e) => e.id === currentCtx) ?? ok[0])?.id ?? '';
  };
  const [ctx, setCtx] = useState<Id>(() => pick('ibd'));
  const [name, setName] = useState(DIAGRAMS.ibd.defaultName);
  return (
    <Modal title="Nuovo diagramma" small>
      <label htmlFor="nk">Tipo</label>
      <select
        id="nk"
        value={k}
        onChange={(e) => {
          const nk = e.target.value as DiagramKind;
          setK(nk);
          setCtx(pick(nk));
          setName(DIAGRAMS[nk].defaultName);
        }}
      >
        {DIAGRAM_KINDS.map(([dk, d]) => (
          <option key={dk} value={dk}>
            {dk} · {d.label}
          </option>
        ))}
      </select>
      <label htmlFor="nc">Contesto (elemento descritto)</label>
      <select id="nc" value={ctx} onChange={(e) => setCtx(e.target.value)}>
        {contexts.map((e) => (
          <option key={e.id} value={e.id}>
            {ELEMENTS[e.k].label} · {e.n}
          </option>
        ))}
      </select>
      <label htmlFor="nn">Nome</label>
      <input id="nn" value={name} onChange={(e) => setName(e.target.value)} />
      <div className="help">Il nuovo diagramma diventa un livello figlio di quello aperto.</div>
      <div className="btns" style={{ marginTop: 14 }}>
        <button
          className="btn pri"
          onClick={() => {
            if (!ctx || !model.els[ctx]) {
              toast('Crea prima un elemento di contesto adatto');
              return;
            }
            closeModal();
            createDiagram(k, ctx, name);
          }}
        >
          Crea
        </button>
      </div>
    </Modal>
  );
}

type MatrixTab = 'sat' | 'ver' | 'alloc' | 'itf' | 'trans';
const MATRIX_TABS: [MatrixTab, string][] = [
  ['sat', 'Soddisfacimento'],
  ['ver', 'Verifica'],
  ['alloc', 'Allocazione'],
  ['itf', 'Interfacce'],
  ['trans', 'Transizioni'],
];

interface GridProps {
  rows: Element[];
  cols: Element[];
  k: RelationKind;
  rowLabel: (e: Element) => string;
  /** true: la relazione va dalla colonna alla riga (satisfy, verify); false: dalla riga alla colonna (allocate). */
  colToRow: boolean;
}

function Grid({ rows, cols, k, rowLabel, colToRow }: GridProps) {
  const model = useEditor((s) => s.model);
  if (!rows.length || !cols.length) return <div className="empty">Servono elementi su entrambi gli assi.</div>;
  const rs = relations(model).filter((r) => r.k === k);
  const has = (s: Id, t: Id) => rs.some((r) => r.s === s && r.t === t);
  return (
    <>
      <div className="scroll">
        <table className="mx">
          <thead>
            <tr>
              <th className="corner" />
              {cols.map((c) => (
                <th key={c.id} scope="col" title={c.n}>
                  {cut(c.n, 28)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const linked = cols.some((c) => (colToRow ? has(c.id, r.id) : has(r.id, c.id)));
              return (
                <tr key={r.id} className={linked ? undefined : 'gap'}>
                  <th scope="row" title={rowLabel(r)}>
                    {cut(rowLabel(r), 40)}
                  </th>
                  {cols.map((c) => {
                    const [s, t] = colToRow ? [c.id, r.id] : [r.id, c.id];
                    const on = has(s, t);
                    return (
                      <td key={c.id}>
                        <button aria-label={`${rowLabel(r)} / ${c.n}`} aria-pressed={on} onClick={() => toggleMatrixCell(k, s, t)}>
                          {on ? '●' : ''}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="help">Tocca una cella per creare o rimuovere la relazione. Le righe in arancione non hanno alcun legame.</div>
    </>
  );
}

function InterfaceTable() {
  const model = useEditor((s) => s.model);
  const rs = relations(model);
  const conns = rs.filter((r) => r.k === 'conn');
  if (!conns.length) return <div className="empty">Nessun connettore.</div>;
  const E = (id?: Id) => (id ? model.els[id] : undefined);
  const end = (id: Id, via?: Id) => `${via ? (E(via)?.n ?? '?') + '.' : ''}${E(id)?.n ?? '?'}`;
  return (
    <div className="scroll">
      <table className="lst">
        <thead>
          <tr>
            <th>Contesto</th>
            <th>Da</th>
            <th>A</th>
            <th>Interfaccia</th>
            <th>Item flow</th>
          </tr>
        </thead>
        <tbody>
          {conns.map((r) => {
            const a = E(r.s);
            const b = E(r.t);
            const owner = r.sv ? E(E(r.sv)?.owner)?.n : E(a?.owner)?.n;
            const flows = rs
              .filter((f) => f.k === 'iflow' && ((f.s === r.s && f.t === r.t) || (f.s === r.t && f.t === r.s)))
              .map((f) => f.item || f.n)
              .filter(Boolean)
              .join(', ');
            return (
              <tr key={r.id}>
                <td>{owner ?? ''}</td>
                <td>{end(r.s, r.sv)}</td>
                <td>{end(r.t, r.tv)}</td>
                <td>{E(a?.type)?.n || E(b?.type)?.n || '—'}</td>
                <td>{flows || '—'}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Sigla tra parentesi alla fine del nome («Full Supervision (FS)» → «FS»), altrimenti il nome accorciato. */
const stateCode = (n: string): string => /\(([^()]{1,6})\)\s*$/.exec(n)?.[1] ?? cut(n, 16);

/** Tabella delle transizioni di una macchina a stati (tutte le sue viste): righe = da, colonne = a. */
function TransitionMatrix() {
  const model = useEditor((s) => s.model);
  const machines = stateMachines(model);
  const [ctx, setCtx] = useState<Id | undefined>(undefined);
  const sm = machines.find((x) => x.ctx.id === ctx) ?? machines[0];
  if (!sm) return <div className="empty">Nessuna macchina a stati nel modello.</div>;
  const states = sm.nodes.filter((n) => n.k === 'state');
  const trans = relations(model).filter((r) => r.k === 'trans');
  const find = (s: Id, t: Id) => trans.filter((r) => r.s === s && r.t === t);
  return (
    <>
      {machines.length > 1 ? (
        <label className="pick">
          Macchina a stati{' '}
          <select value={sm.ctx.id} onChange={(e) => setCtx(e.target.value)}>
            {machines.map((x) => (
              <option key={x.ctx.id} value={x.ctx.id}>
                {x.ctx.n} ({x.views.length} {x.views.length === 1 ? 'vista' : 'viste'})
              </option>
            ))}
          </select>
        </label>
      ) : null}
      <div className="scroll">
        <table className="mx trm">
          <thead>
            <tr>
              <th className="corner">da \ a</th>
              {states.map((c) => (
                <th key={c.id} scope="col" title={c.n}>
                  {stateCode(c.n)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {states.map((r) => (
              <tr key={r.id}>
                <th scope="row" title={r.n}>
                  {cut(r.n, 32)}
                </th>
                {states.map((c) => {
                  const ts = find(r.id, c.id);
                  return (
                    <td key={c.id} className={r.id === c.id ? 'diag' : undefined} title={ts.map((t) => t.doc || t.n).join('\n') || undefined}>
                      {ts.map((t) => t.n || '●').join(' ')}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="help">
        Righe: stato di partenza; colonne: stato di arrivo. In ogni cella la guardia della transizione; tieni il puntatore sulla cella per la
        descrizione. La tabella unisce tutte le viste della macchina a stati.
      </div>
    </>
  );
}

function MatrixDialog() {
  const model = useEditor((s) => s.model);
  const [tab, setTab] = useState<MatrixTab>('sat');
  const rs = relations(model);
  const reqs = elements(model)
    .filter((e) => e.k === 'req')
    .sort((a, b) => String(a.rid).localeCompare(String(b.rid), 'it', { numeric: true }));
  const leaf = reqs.filter((q) => !rs.some((r) => r.k === 'contain' && r.s === q.id));
  const blocks = elements(model).filter((e) => e.k === 'block');
  const tests = elements(model).filter((e) => e.k === 'test');
  const acts = elements(model).filter((e) => e.k === 'action');
  const kpi = traceability(model);
  const reqLabel = (q: Element) => `${q.rid ?? ''} ${q.n}`.trim();
  return (
    <Modal title="Matrici di tracciabilità e allocazione">
      <div className="mtabs" role="tablist">
        {MATRIX_TABS.map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : undefined} onClick={() => setTab(k)}>
            {l}
          </button>
        ))}
      </div>
      <div className="kpi">
        <div>
          <b>
            {kpi.satisfied}/{kpi.leafRequirements}
          </b>
          requisiti foglia soddisfatti
        </div>
        <div>
          <b>
            {kpi.withVerification}/{kpi.leafRequirements}
          </b>
          con metodo di verifica
        </div>
        <div>
          <b>
            {kpi.allocatedActions}/{kpi.actions}
          </b>
          azioni allocate
        </div>
      </div>
      {tab === 'sat' ? <Grid rows={leaf} cols={blocks} k="satisfy" rowLabel={reqLabel} colToRow /> : null}
      {tab === 'ver' ? <Grid rows={leaf} cols={tests} k="verify" rowLabel={reqLabel} colToRow /> : null}
      {tab === 'alloc' ? <Grid rows={acts} cols={blocks} k="alloc" rowLabel={(a) => a.n} colToRow={false} /> : null}
      {tab === 'itf' ? <InterfaceTable /> : null}
      {tab === 'trans' ? <TransitionMatrix /> : null}
    </Modal>
  );
}

function ExportDialog({ kind }: { kind: 'json' | 'svg' }) {
  const model = useEditor((s) => s.model);
  const current = useEditor((s) => s.current);
  const data = useMemo(() => (kind === 'svg' ? exportSvg(getScene(model, current).box) : serializeModel(model)), [kind, model, current]);
  const d = model.dgs[current]!;
  const name = fileName(kind === 'svg' ? `${d.k}-${model.els[d.ctx]?.n ?? ''}-${d.n}` : model.name) + '.' + kind;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(data);
      toast('Copiato negli appunti');
    } catch {
      document.querySelector<HTMLTextAreaElement>('#exTa')?.select();
      toast('Seleziona e copia il testo');
    }
  };
  return (
    <Modal title="Esporta">
      <div className="mtabs" role="tablist">
        <button role="tab" aria-selected={kind === 'json'} className={kind === 'json' ? 'on' : undefined} onClick={() => openModal({ type: 'export', kind: 'json' })}>
          Modello (JSON)
        </button>
        <button role="tab" aria-selected={kind === 'svg'} className={kind === 'svg' ? 'on' : undefined} onClick={() => openModal({ type: 'export', kind: 'svg' })}>
          Diagramma corrente (SVG)
        </button>
      </div>
      <textarea id="exTa" readOnly value={data} aria-label="Contenuto esportato" />
      <div className="btns" style={{ marginTop: 10 }}>
        <button className="btn pri" onClick={() => download(name, data, kind === 'svg' ? 'image/svg+xml' : 'application/json')}>
          Scarica {name}
        </button>
        <button className="btn" onClick={copy}>
          Copia
        </button>
      </div>
    </Modal>
  );
}

function ImportDialog() {
  const [text, setText] = useState('');
  const run = () => {
    try {
      const model = readModel(JSON.parse(text));
      const views = extractViews(model);
      closeModal();
      importModel(model, views);
      toast('Modello importato (puoi annullare)', true);
    } catch (err) {
      toast(err instanceof ModelFormatError ? err.message : 'JSON non valido per SysML Studio');
    }
  };
  return (
    <Modal title="Importa modello">
      <label htmlFor="imF">File JSON esportato da SysML Studio</label>
      <input
        type="file"
        id="imF"
        accept=".json,application/json"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (f) setText(await f.text());
        }}
      />
      <label htmlFor="imT">…oppure incolla il JSON</label>
      <textarea id="imT" placeholder='{"format":"sysml-studio", …}' value={text} onChange={(e) => setText(e.target.value)} />
      <div className="btns" style={{ marginTop: 10 }}>
        <button className="btn pri" onClick={run} disabled={!text.trim()}>
          Importa
        </button>
      </div>
    </Modal>
  );
}

function ConfirmDialog({ title, message, onConfirm }: { title: string; message: string; onConfirm: () => void }) {
  return (
    <Modal title={title} small>
      <p>{message}</p>
      <div className="btns">
        <button
          className="btn pri"
          onClick={() => {
            closeModal();
            onConfirm();
          }}
        >
          Conferma
        </button>
        <button className="btn" onClick={closeModal}>
          Annulla
        </button>
      </div>
    </Modal>
  );
}

const EXAMPLES: { kind: ExampleKind; title: string; text: string }[] = [
  {
    kind: 'drone',
    title: 'Consegna con drone',
    text: 'Esempio didattico usato nella guida: tutti i tipi di diagramma, con alcuni difetti voluti da correggere.',
  },
  {
    kind: 'etcs',
    title: 'ETCS di bordo (Baseline 4)',
    text: 'Sottosistema di bordo secondo la TSI CCS 2023: SUBSET-026 v4.0.0 con i 19 modi e tutte le transizioni, FRMCS, ATO, interfaccia STM verso i sistemi nazionali (SUBSET-035), requisiti EN 50155.',
  },
];

function ExamplesDialog() {
  return (
    <Modal title="Modelli di esempio" small>
      <ul className="examples">
        {EXAMPLES.map((x) => (
          <li key={x.kind}>
            <div>
              <b>{x.title}</b>
              <div className="help">{x.text}</div>
            </div>
            <button
              className="btn pri"
              onClick={() => {
                closeModal();
                loadExample(x.kind);
              }}
            >
              Apri
            </button>
          </li>
        ))}
      </ul>
      <div className="help">Il modello corrente viene sostituito: puoi tornare indietro con Annulla.</div>
    </Modal>
  );
}

export function ModalHost() {
  const modal = useEditor((s) => s.modal);
  useEffect(() => {
    if (!modal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeModal();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [modal]);
  if (!modal) return null;
  switch (modal.type) {
    case 'newDiagram':
      return <NewDiagramDialog />;
    case 'matrix':
      return <MatrixDialog />;
    case 'export':
      return <ExportDialog key={modal.kind} kind={modal.kind} />;
    case 'import':
      return <ImportDialog />;
    case 'examples':
      return <ExamplesDialog />;
    case 'confirm':
      return <ConfirmDialog title={modal.title} message={modal.message} onConfirm={modal.onConfirm} />;
  }
}
