# SysML Studio — note per lo sviluppo

- Monorepo pnpm: `packages/core` (TypeScript puro, nessuna dipendenza dalla UI) e `apps/web` (React + Vite).
- Ogni regola SysML/INCOSE va in `packages/core` con un test in `packages/core/test`; la UI non decide cosa è valido.
- Prima di un commit: `pnpm check` (typecheck + test + build).
- Testi dell'interfaccia e messaggi delle verifiche in italiano.
- Il formato file (`serialization.ts`) è compatibile con l'export del prototipo: se cambia, aumenta `FORMAT_VERSION` e aggiungi una migrazione.
- `legacy/` è solo riferimento: non modificarlo.
