import { useEffect } from 'react';
import { Stage } from './canvas/Stage';
import { ModalHost } from './dialogs/Dialogs';
import { LeftPanel } from './panels/LeftPanel';
import { RightPanel } from './panels/RightPanel';
import { cancelTool, drill, redo, removeSelection, selectedElement, setDrawer, undo, useEditor } from './store/editor';
import { Toast } from './ui/Toast';
import { TopBar } from './ui/TopBar';

/** Scorciatoie: Ctrl+Z / Ctrl+Y, Canc, Esc, Invio (scende di livello). Inattive mentre si scrive. */
function useShortcuts() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t?.closest('input, textarea, select, [contenteditable="true"]')) return;
      const s = useEditor.getState();
      if (s.modal) return;
      const ctrl = e.ctrlKey || e.metaKey;
      const k = e.key.toLowerCase();
      if (ctrl && k === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if (ctrl && k === 'y') {
        e.preventDefault();
        redo();
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && s.sel) {
        e.preventDefault();
        removeSelection();
      } else if (e.key === 'Escape') {
        cancelTool();
        if (s.drawer) setDrawer(null);
      } else if (e.key === 'Enter' && s.sel && 'key' in s.sel && !t?.closest('button, [role="button"]')) {
        const el = selectedElement(s);
        if (el) drill(el);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);
}

export function App() {
  useShortcuts();
  const drawer = useEditor((s) => s.drawer);
  return (
    <>
      <TopBar />
      <main>
        <aside id="left" className={drawer === 'left' ? 'open' : undefined} aria-label="Modello">
          <LeftPanel />
        </aside>
        <Stage />
        <aside id="right" className={drawer === 'right' ? 'open' : undefined} aria-label="Proprietà e verifiche">
          <RightPanel />
        </aside>
      </main>
      <div className={`scrim${drawer ? ' on' : ''}`} onClick={() => setDrawer(null)} />
      <ModalHost />
      <Toast />
    </>
  );
}
