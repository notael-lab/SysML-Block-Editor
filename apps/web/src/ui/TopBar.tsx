import { confirmThen, loadExample, newModel, openModal, redo, setDrawer, undo, useEditor } from '../store/editor';
import { Logo } from './icons';

export function TopBar() {
  const canUndo = useEditor((s) => s.past.length > 0 || (!!s.gesture && s.gesture.model !== s.model));
  const canRedo = useEditor((s) => s.future.length > 0);
  const count = useEditor((s) => s.issues.filter((i) => i.sev !== 'info').length);
  return (
    <header className="top">
      <div className="brand">
        <Logo />
        <span>SysML Studio</span>
      </div>
      <button className="mob" onClick={() => setDrawer('left')} aria-label="Apri il modello">
        ☰ Modello
      </button>
      <button className="mob" onClick={() => setDrawer('right')} aria-label={`Proprietà e verifiche: ${count} segnalazioni`}>
        Proprietà <span className="cnt">{count}</span>
      </button>
      <button onClick={() => openModal({ type: 'newDiagram' })}>+ Diagramma</button>
      <button onClick={undo} disabled={!canUndo} title="Annulla (Ctrl+Z)">
        ↶ Annulla
      </button>
      <button onClick={redo} disabled={!canRedo} title="Ripeti (Ctrl+Y)">
        ↷ Ripeti
      </button>
      <button onClick={() => openModal({ type: 'matrix' })}>Matrici</button>
      <button onClick={() => openModal({ type: 'export', kind: 'json' })}>Esporta</button>
      <button onClick={() => openModal({ type: 'import' })}>Importa</button>
      <button onClick={() => confirmThen('Caricare il modello di esempio?', 'Il modello corrente verrà sostituito (puoi annullare).', loadExample)}>
        Esempio
      </button>
      <button
        onClick={() => confirmThen('Nuovo modello?', 'Il modello corrente verrà sostituito da un modello vuoto (puoi annullare).', newModel)}
      >
        Nuovo modello
      </button>
    </header>
  );
}
