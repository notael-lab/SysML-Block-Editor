# SysML Studio — note per lo sviluppo

- Monorepo pnpm: `packages/core` (TypeScript puro, nessuna dipendenza dalla UI) e `apps/web` (React + Vite).
- `apps/web/src`: `store/` (stato zustand dell'editor: modello immutabile aggiornato con Immer, annulla/ripeti, viste, salvataggio),
  `canvas/` (scena SVG pura in `scene.tsx`, interazioni in `Canvas.tsx`), `panels/`, `dialogs/`, `ui/`.
- Ogni modifica del modello passa da `commit(recipe)` nello store (una voce di cronologia). I gesti continui
  (trascinamento, digitazione) usano `beginGesture` / `transient` / `endGesture`: una sola voce, verifiche alla fine.
- La scena (`getScene`) è una funzione pura del modello, in cache per oggetto modello: non mutare mai il modello fuori da Immer.
- Ogni regola SysML/INCOSE va in `packages/core` con un test in `packages/core/test`; la UI non decide cosa è valido.
- Prima di un commit: `pnpm check` (typecheck + test + build).
- Testi dell'interfaccia e messaggi delle verifiche in italiano.
- Il formato file (`serialization.ts`) è compatibile con l'export del prototipo: se cambia, aumenta `FORMAT_VERSION` e aggiungi una migrazione.
- `legacy/` è solo riferimento: non modificarlo.
