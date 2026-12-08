# SysML Studio

Editor web **local-first** per modellare architetture di sistema in **SysML**: diagrammi gerarchici
(bdd, ibd, attività, macchine a stati, casi d'uso, requisiti, package), coerenza tra le viste e
verifiche automatiche secondo le regole SysML e le linee guida **INCOSE** per i requisiti.

> Stato: fase 0 — il core (metamodello, regole e verifiche) è stato portato in TypeScript e testato;
> l'editor web è uno scheletro. Vedi [docs/ANALISI.md](docs/ANALISI.md) per analisi e roadmap.

## Struttura

```
packages/core   @sysml-studio/core — metamodello, operazioni, regole, verifiche, formato file
apps/web        @sysml-studio/web  — editor React + Vite
legacy/         prototipo storico (block-editor-v0.html)
docs/           analisi e roadmap
```

## Sviluppo

Requisiti: Node ≥ 20, pnpm 10 (`corepack enable`).

```bash
pnpm install
pnpm dev          # avvia l'editor su http://localhost:5173
pnpm test         # test del core (Vitest)
pnpm check        # typecheck + test + build, come in CI
```

## Uso del core

```ts
import { createModel, addElement, addComposition, validateModel } from '@sysml-studio/core';

const m = createModel('Drone');
const sys = m.dgs[m.root]!.ctx;
const bat = addElement(m, 'block', 'Batteria');
addComposition(m, sys, bat, 'batt');          // genera anche la parte dell'ibd
validateModel(m);                              // → Issue[] (SysML + INCOSE)
```
