import { useEffect } from 'react';
import { hideToast, undo, useEditor } from '../store/editor';

export function Toast() {
  const t = useEditor((s) => s.toast);
  useEffect(() => {
    if (!t) return;
    const h = setTimeout(hideToast, 4200);
    return () => clearTimeout(h);
  }, [t]);
  return (
    <div className="toast" role="status" aria-live="polite" hidden={!t}>
      {t?.msg}
      {t?.undoable ? (
        <button
          onClick={() => {
            undo();
            hideToast();
          }}
        >
          Annulla
        </button>
      ) : null}
    </div>
  );
}
