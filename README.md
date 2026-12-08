# SysML Studio

Editor web **local-first** per modellare architetture di sistema in **SysML**: diagrammi gerarchici
(bdd, ibd, attività, macchine a stati, casi d'uso, requisiti, package), coerenza tra le viste e
verifiche automatiche secondo le regole SysML e le linee guida **INCOSE** per i requisiti.

> Stato: fase 1 — l'editor web ha la tela interattiva e le funzioni del prototipo (diagrammi, relazioni con le
> regole SysML, livelli di dettaglio, verifiche, matrici, import/export, annulla/ripeti, salvataggio nel browser).
> Vedi [docs/ANALISI.md](docs/ANALISI.md) per analisi e roadmap.
>
> Il pulsante **Esempi** apre due modelli completi: un drone per le consegne (didattico) e il sottosistema
> ETCS di bordo in Baseline 4 (SUBSET-026 v4.0.0 con i 19 modi e la tabella completa delle transizioni, FRMCS, ATO,
> interfaccia STM verso i sistemi nazionali del SUBSET-035 v4.0.0, requisiti EN 50155).
>
> Versione pubblicata: https://notael-lab.github.io/SysML-Block-Editor/ (si aggiorna a ogni merge su `master`).

## Struttura

```
packages/core   @sysml-studio/core — metamodello, operazioni, regole, verifiche, formato file
apps/web        @sysml-studio/web  — editor React + Vite (store, tela SVG, pannelli, finestre)
legacy/         prototipo storico (block-editor-v0.html)
docs/           analisi e roadmap
```

## Sviluppo

Requisiti: Node ≥ 20, pnpm 10 (`corepack enable`).

```bash
pnpm install
pnpm dev          # avvia l'editor su http://localhost:5173
pnpm test         # test del core e dell'editor (Vitest)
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
