/** Pannello proprietà: diagramma aperto, relazione o elemento selezionato. */
import { useEffect, type ChangeEvent, type ReactNode } from 'react';
import {
  DIAGRAMS,
  ELEMENTS,
  PSEUDO_NODES,
  RELATIONS,
  SUB_DIAGRAMS,
  VERIFY_METHODS,
  canFlip,
  checkRequirementText,
  diagrams,
  diagramsShowing,
  elements,
  partTypeCandidates,
  relations,
  subDiagramContext,
  type Element,
  type Relation,
} from '@sysml-studio/core';
import {
  addExisting,
  confirmThen,
  deleteCurrentDiagram,
  deleteSelectedFromModel,
  endGesture,
  fit,
  flipSelectedRelation,
  openAndFocus,
  openModal,
  openSub,
  removeSelection,
  select,
  selectElement,
  selectedElement,
  selectedRelation,
  setDrawer,
  setField,
  useEditor,
  type Field,
} from '../store/editor';
import { isMobile } from '../ui/media';

interface TextFieldProps {
  label: string;
  field: Field;
  value: string;
  area?: boolean;
  placeholder?: string;
  help?: ReactNode;
}

function TextField({ label, field, value, area, placeholder, help }: TextFieldProps) {
  const id = `f-${field}`;
  const onChange = (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setField(field, e.target.value, 'live');
  return (
    <>
      <label htmlFor={id}>{label}</label>
      {area ? (
        <textarea id={id} value={value} placeholder={placeholder} onChange={onChange} onBlur={endGesture} />
      ) : (
        <input
          id={id}
          value={value}
          placeholder={placeholder}
          onChange={onChange}
          onBlur={endGesture}
          onKeyDown={(e) => {
            if (e.key === 'Enter') endGesture();
          }}
        />
      )}
      {help ? <div className="help">{help}</div> : null}
    </>
  );
}

function SelectField({ label, field, value, options }: { label: string; field: Field; value: string; options: (readonly [string, string])[] }) {
  const id = `f-${field}`;
  return (
    <>
      <label htmlFor={id}>{label}</label>
      <select id={id} value={value} onChange={(e) => setField(field, e.target.value, 'commit')}>
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </>
  );
}

const Checks = ({ list }: { list: [string, string][] }) =>
  list.length ? (
    <>
      {list.map(([s, m], i) => (
        <div key={i} className={`chk ${s}`}>
          {m}
        </div>
      ))}
    </>
  ) : (
    <div className="chk ok">Nessun problema rilevato.</div>
  );

function DiagramProps() {
  const model = useEditor((s) => s.model);
  const d = useEditor((s) => s.model.dgs[s.current]!);
  const c = model.els[d.ctx];
  return (
    <>
      <h3>
        <span className="bd">{d.k}</span>Diagramma
      </h3>
      <TextField label="Nome del diagramma" field="dg.n" value={d.n} />
      <label>Tipo</label>
      <div>{DIAGRAMS[d.k].label} Diagram</div>
      <label>Contesto</label>
      <button className="lnk" onClick={() => c && selectElement(c.id, isMobile())} disabled={!c}>
        {c ? `${ELEMENTS[c.k].label} · ${c.n}` : '—'}
      </button>
      <div className="btns">
        <button className="btn" onClick={() => fit()}>
          Adatta alla vista
        </button>
        <button className="btn" onClick={() => openModal({ type: 'export', kind: 'svg' })}>
          Esporta SVG
        </button>
        {d.id !== model.root ? (
          <button
            className="btn dan"
            onClick={() =>
              confirmThen('Eliminare il diagramma?', 'Gli elementi restano nel modello; i diagrammi figli passano al livello superiore.', deleteCurrentDiagram)
            }
          >
            Elimina diagramma
          </button>
        ) : null}
      </div>
      <h4>Modello</h4>
      <TextField
        label="Nome del modello"
        field="m.name"
        value={model.name}
        help={`${elements(model).length} elementi · ${relations(model).length} relazioni · ${diagrams(model).length} diagrammi`}
      />
      <h4>Come si lavora</h4>
      <ul className="howto">
        <li>Scegli un elemento nella palette e tocca la tela.</li>
        <li>Per le relazioni: scegli il tipo, tocca origine e destinazione. Le combinazioni non ammesse da SysML vengono rifiutate.</li>
        <li>
          <b>Doppio tocco</b> su blocco, parte, azione o stato per scendere di livello (ibd, attività, sotto-stati).
        </li>
        <li>Le composizioni nel bdd generano le parti dell’ibd: i livelli restano coerenti.</li>
        <li>Le porte appartengono al blocco: compaiono su ogni parte di quel tipo e sul bordo del suo ibd.</li>
        <li>Elementi e relazioni vivono nel modello: lo stesso blocco può comparire in più diagrammi.</li>
        <li>Canc rimuove dal diagramma, Ctrl+Z annulla, Invio apre il livello dell’elemento selezionato.</li>
      </ul>
    </>
  );
}

function RelationProps({ r }: { r: Relation }) {
  const model = useEditor((s) => s.model);
  const spec = RELATIONS[r.k];
  const name = (id: string) => {
    const e = model.els[id];
    return e ? e.n || ELEMENTS[e.k].label : '?';
  };
  let fields: ReactNode;
  if (r.k === 'comp')
    fields = (
      <>
        <TextField label="Ruolo (nome della parte)" field="role" value={(r.part && model.els[r.part]?.n) || ''} />
        <TextField label="Molteplicità" field="m" value={r.m ?? ''} placeholder="es. 1, 0..1, 4, 1..*" />
      </>
    );
  else if (r.k === 'aggr' || r.k === 'assoc')
    fields = (
      <>
        <TextField label="Nome / ruolo" field="n" value={r.n ?? ''} />
        <TextField label="Molteplicità" field="m" value={r.m ?? ''} />
      </>
    );
  else if (r.k === 'iflow') fields = <TextField label="Elemento trasportato (item)" field="item" value={r.item ?? ''} />;
  else if (r.k === 'cflow' || r.k === 'oflow') fields = <TextField label="Guardia" field="n" value={r.n ?? ''} placeholder="[condizione]" />;
  else if (r.k === 'trans') fields = <TextField label="Trigger [guardia] / effetto" field="n" value={r.n ?? ''} />;
  else fields = <TextField label="Nome" field="n" value={r.n ?? ''} />;
  return (
    <>
      <h3>
        <span className="bd">REL</span>
        {spec.label}
      </h3>
      <div className="help">
        {name(r.s)} → {name(r.t)}
      </div>
      {fields}
      <TextField label="Documentazione" field="doc" value={r.doc ?? ''} area />
      <div className="btns">
        {canFlip(model, r.id) ? (
          <button className="btn" onClick={flipSelectedRelation}>
            Inverti direzione
          </button>
        ) : null}
        <button className="btn dan" onClick={removeSelection}>
          Elimina relazione
        </button>
      </div>
    </>
  );
}

function ElementProps({ el }: { el: Element }) {
  const model = useEditor((s) => s.model);
  const dg = useEditor((s) => s.model.dgs[s.current]!);
  const onCanvas = useEditor((s) => !!s.sel && 'key' in s.sel);
  const k = el.k;
  const spec = ELEMENTS[k];
  const blocks = elements(model).filter((e) => e.k === 'block');
  const nameOf = (id?: string) => (id && model.els[id]?.n) || '';
  const fields: ReactNode[] = [];

  if (k === 'note') fields.push(<TextField key="n" label="Testo" field="n" value={el.n} area />);
  else if (!PSEUDO_NODES.includes(k)) fields.push(<TextField key="n" label="Nome" field="n" value={el.n} />);

  if (k === 'block')
    fields.push(
      <TextField key="vals" label="Valori (value properties)" field="vals" value={el.vals ?? ''} area placeholder="massa : kg = 2.5" help="Uno per riga, nella forma nome : Unità = valore." />,
    );
  if (k === 'itf')
    fields.push(
      <TextField key="vals" label="Flow properties" field="vals" value={el.vals ?? ''} area placeholder="out tensione : V" help="Una per riga: in / out / inout nome : Tipo." />,
    );
  if (k === 'part') {
    const cands = partTypeCandidates(model, el.id).map((e) => [e.id, e.n] as const);
    const comp = el.cr ? model.rels[el.cr] : undefined;
    fields.push(
      <SelectField key="type" label="Tipo (blocco)" field="type" value={el.type ?? ''} options={cands} />,
      <TextField
        key="m"
        label="Molteplicità"
        field="m"
        value={comp?.m ?? ''}
        placeholder="1"
        help={`La parte corrisponde alla composizione ${nameOf(el.owner)} ◆→ ${nameOf(el.type)} nel bdd.`}
      />,
    );
  }
  if (k === 'port') {
    const itfs = [['', '— nessun tipo —'] as const, ...elements(model).filter((e) => e.k === 'itf').map((e) => [e.id, e.n] as const)];
    fields.push(
      <SelectField key="type" label="Tipo (interface block)" field="type" value={el.type ?? ''} options={itfs} />,
      <SelectField
        key="dir"
        label="Direzione"
        field="dir"
        value={el.dir ?? 'inout'}
        options={[
          ['in', 'in'],
          ['out', 'out'],
          ['inout', 'inout'],
        ]}
      />,
      <div key="help" className="help">
        Porta del blocco {nameOf(el.owner)}: compare su tutte le sue parti.
      </div>,
    );
  }
  if (k === 'req') {
    fields.push(
      <TextField key="rid" label="ID" field="rid" value={el.rid ?? ''} />,
      <TextField key="text" label="Testo («deve»…)" field="text" value={el.text ?? ''} area />,
      <SelectField key="vm" label="Metodo di verifica" field="vm" value={el.vm ?? ''} options={VERIFY_METHODS.map((v) => [v, v || '— non definito —'] as const)} />,
      <SelectField
        key="pri"
        label="Priorità"
        field="pri"
        value={el.pri ?? ''}
        options={[
          ['', '—'],
          ['Alta', 'Alta'],
          ['Media', 'Media'],
          ['Bassa', 'Bassa'],
        ]}
      />,
      <h4 key="h">Qualità del requisito (INCOSE)</h4>,
      <Checks key="ck" list={checkRequirementText(el)} />,
    );
  }
  if (k === 'test')
    fields.push(<SelectField key="vm" label="Metodo" field="vm" value={el.vm ?? ''} options={VERIFY_METHODS.map((v) => [v, v || '—'] as const)} />);
  if (k === 'action' || k === 'objnode') {
    const alloc = relations(model).find((r) => r.k === 'alloc' && r.s === el.id);
    fields.push(
      <SelectField
        key="alloc"
        label="Allocata a (blocco)"
        field="alloc"
        value={alloc?.t ?? ''}
        options={[['', '— non allocata —'] as const, ...blocks.map((b) => [b.id, b.n] as const)]}
      />,
      <div key="ah" className="help">
        Allocazione funzionale → fisica (diagramma allocate).
      </div>,
    );
    if (k === 'objnode') fields.push(<TextField key="otype" label="Tipo dell’oggetto" field="otype" value={el.otype ?? ''} />);
  }
  if (k === 'state')
    fields.push(
      <TextField key="entry" label="entry /" field="entry" value={el.entry ?? ''} />,
      <TextField key="do" label="do /" field="do" value={el.do ?? ''} />,
      <TextField key="exit" label="exit /" field="exit" value={el.exit ?? ''} />,
    );
  if (k !== 'note') fields.push(<TextField key="doc" label="Documentazione" field="doc" value={el.doc ?? ''} area />);

  const subs = SUB_DIAGRAMS[k];
  const ctx = subDiagramContext(el);
  const shows = diagramsShowing(model, el.id);
  const rels = relations(model).filter((r) => r.s === el.id || r.t === el.id);
  const inPalette = DIAGRAMS[dg.k].elements.includes(k) && k !== 'part' && k !== 'port';

  return (
    <>
      <h3>
        <span className="bd">{spec.badge}</span>
        {spec.label}
      </h3>
      {fields}
      {subs && ctx ? (
        <>
          <h4>Livelli di dettaglio</h4>
          <div className="btns">
            {subs.map(([dk, l]) => {
              const exists = diagrams(model).some((g) => g.k === dk && g.ctx === ctx);
              return (
                <button
                  key={dk}
                  className={`btn${exists ? ' pri' : ''}`}
                  onClick={() => {
                    openSub(el, dk);
                    setDrawer(null);
                  }}
                >
                  {exists ? 'Apri' : 'Crea'} {l} ({dk})
                </button>
              );
            })}
          </div>
        </>
      ) : null}
      <h4>
        Compare in {shows.length} diagramm{shows.length === 1 ? 'a' : 'i'}
      </h4>
      {shows.length ? (
        shows.map((g) => (
          <button key={g.id} className="lnk" onClick={() => openAndFocus(g.id, el.id)}>
            <span className="bd">{g.k}</span>
            {model.els[g.ctx]?.n ?? ''} · {g.n}
          </button>
        ))
      ) : (
        <div className="help">Solo nel modello.</div>
      )}
      {rels.length ? (
        <>
          <h4>Relazioni · {rels.length}</h4>
          {rels.map((r) => {
            const other = model.els[r.s === el.id ? r.t : r.s];
            return (
              <button key={r.id} className="lnk" onClick={() => select({ rel: r.id })}>
                <span className="bd">{r.s === el.id ? '→' : '←'}</span>
                {RELATIONS[r.k].label} · {other?.rid || other?.n || (other ? ELEMENTS[other.k].label : '?')}
              </button>
            );
          })}
        </>
      ) : null}
      <div className="btns" style={{ marginTop: 16 }}>
        {onCanvas && k !== 'part' && k !== 'port' ? (
          <button className="btn" onClick={removeSelection}>
            Rimuovi dal diagramma
          </button>
        ) : null}
        {!onCanvas && inPalette && !dg.nodes[el.id] ? (
          <button className="btn" onClick={() => addExisting(el.id)}>
            Aggiungi al diagramma
          </button>
        ) : null}
        <button className="btn dan" onClick={deleteSelectedFromModel}>
          Elimina dal modello
        </button>
      </div>
    </>
  );
}

/** Ultima richiesta di fuoco sul nome già servita (sopravvive allo smontaggio del pannello). */
let servedFocus = 0;

export function Properties() {
  const el = useEditor(selectedElement);
  const rel = useEditor(selectedRelation);
  const focusSeq = useEditor((s) => s.focusSeq);
  useEffect(() => {
    if (focusSeq <= servedFocus) return;
    servedFocus = focusSeq;
    if (isMobile()) return;
    // Dopo il tocco sulla tela il browser sposta il fuoco sul documento (mousedown): si attende che abbia finito.
    const t = setTimeout(() => {
      const f = document.getElementById('f-n') as HTMLInputElement | HTMLTextAreaElement | null;
      if (f) {
        f.focus();
        f.select();
      }
    }, 30);
    return () => clearTimeout(t);
  }, [focusSeq]);
  return <div className="props">{rel ? <RelationProps r={rel} /> : el ? <ElementProps el={el} /> : <DiagramProps />}</div>;
}
