# Analisi del prototipo SysML Studio

Punto di partenza: il prototipo *SysML Studio*, un artifact HTML a file singolo (~960 righe, JavaScript senza build).
Questo documento riassume cosa fa, dove sono i limiti e come lo si porta verso un'applicazione manutenibile.

## 1. Cosa fa il prototipo

| Area | Funzioni |
|---|---|
| **Diagrammi** | 7 tipi: bdd, ibd, act, stm, uc, req, pkg. Cornice SysML `bdd [block] Nome [diagramma]`. |
| **Elementi** | 18 tipi: blocco, interface block, package, attore, caso d'uso, requisito, test case, parte, porta, azione, nodo oggetto, iniziale, finale, fine flusso, decisione, fork/join, stato, nota. |
| **Relazioni** | 18 tipi: composizione, aggregazione, generalizzazione, associazione, connettore, item flow, flussi di controllo e di oggetti, transizione, include/extend, contenimento, derive, satisfy, verify, trace, allocate, ancora nota. |
| **Gerarchia** | Doppio tocco per scendere di livello (blocco → ibd, azione → attività, stato → sotto-stati…). Briciole di pane, albero dei diagrammi. |
| **Coerenza tra viste** | Modello unico, diagrammi = viste. Una composizione nel bdd *genera* la parte dell'ibd; le porte appartengono al blocco e compaiono su tutte le sue parti. |
| **Regole SysML** | Le relazioni non ammesse sono rifiutate con una spiegazione (tipi, cicli di composizione, flussi dal nodo finale, ecc.). |
| **Verifiche** | Pannello con errori/avvisi/info: buona formazione SysML, porte/interfacce, attività e macchine a stati (raggiungibilità), qualità dei requisiti secondo INCOSE (forma «deve», singolarità, termini vaghi, misurabilità), tracciabilità. |
| **Matrici** | Soddisfacimento, verifica, allocazione (modificabili a celle) e tabella delle interfacce. |
| **I/O** | Annulla/ripeti (snapshot JSON), salvataggio in `localStorage`, export JSON e SVG, import JSON, modelli di esempio (drone; ETCS di bordo). |
| **UI** | Tre pannelli, cassetti su mobile, pinch-zoom, tema chiaro/scuro. |

## 2. Limiti tecnici

1. **Monolite**: metamodello, stato, rendering SVG, eventi e validazione nello stesso blocco di script; stato globale mutabile.
2. **Rendering a stringhe** (`innerHTML` dell'intero SVG a ogni modifica): semplice ma costoso su modelli grandi e senza diff.
3. **Nessun test**: le regole SysML/INCOSE — il vero valore del prodotto — non sono coperte.
4. **Persistenza fragile**: un solo modello in `localStorage` (limite ~5 MB), nessuna versione del formato.
5. **Annulla/ripeti** con snapshot completi (fino a 120): memoria O(n × dimensione modello).
6. **Routing delle linee** solo rettilineo, con sovrapposizioni sui diagrammi densi.
7. **Interoperabilità**: formato proprietario; nessun import/export verso SysML v2 (testuale/API) o XMI.
8. **Accessibilità**: tela SVG non navigabile da tastiera, nessun annuncio per screen reader.

## 3. Architettura proposta

Monorepo `pnpm` in questo repository (`notael-lab/SysML-Block-Editor`):

```
packages/core     metamodello, operazioni, regole, verifiche, formato file — TypeScript puro, testato
apps/web          editor React + Vite (local-first)
legacy/           prototipo storico (v0) conservato come riferimento
docs/             analisi e roadmap
```

Principi:

- **Il core non conosce la UI.** Tutto ciò che decide *cosa è valido* sta in `@sysml-studio/core` e si testa con Vitest.
  Lo stesso pacchetto potrà girare in un web worker, in una CLI di verifica per la CI o in un server.
- **Modello ≠ viste.** Si mantiene la struttura del prototipo (`els`, `rels`, `dgs` con `nodes`/`pp`), che è già quella giusta;
  il formato file resta compatibile con l'export del prototipo (`{format:"sysml-studio",version:1,model}`).
- **Local-first.** Fase 1 senza backend; la persistenza passa a IndexedDB e a file su disco. Il server arriva quando servono
  condivisione e collaborazione.

### Stato

Fase 0 — porting del core:

- [x] Metamodello tipizzato (`metamodel.ts`, `types.ts`)
- [x] Operazioni sul modello con cancellazioni a cascata (`model.ts`) e operazioni dell'editor (`edit.ts`)
- [x] Regole di creazione delle relazioni (`rules.ts`)
- [x] Verifiche SysML + INCOSE e indicatori di tracciabilità (`validation.ts`)
- [x] Formato file con controllo di formato e versione (`serialization.ts`)
- [x] Modelli di esempio: drone (`example.ts`) e ETCS di bordo Baseline 4 con interfaccia STM (`exampleEtcs.ts`;
      modi e transizioni del SUBSET-026 v4.0.0 §4.6 in `etcsB4Modes.ts`)
- [x] Più diagrammi stm dello stesso contesto descrivono una sola macchina a stati (`stateMachines`): stato iniziale e
      raggiungibilità si verificano sull'unione delle viste

Fase 1 — parità con il prototipo:

- [x] Tela SVG: notazione di tutti i 18 tipi di elemento, linee con marker, cornice e intestazione del diagramma
- [x] Selezione, trascinamento, ridimensionamento, porte spostabili sul bordo delle parti
- [x] Pan e zoom (rotellina, trackpad, due dita), adatta alla vista
- [x] Palette per tipo di diagramma, creazione delle relazioni con le regole del core e messaggio quando non sono ammesse
- [x] Livelli di dettaglio con doppio tocco (ibd, attività, sotto-stati) e briciole
- [x] Pannelli Struttura / Modello / Diagrammi con ricerca; proprietà per elemento, relazione e diagramma
- [x] Verifiche con filtri e navigazione all'elemento; matrici di soddisfacimento, verifica, allocazione, interfacce e
      transizioni (stato di partenza × stato di arrivo, con le guardie)
- [x] Export JSON e SVG, import da file o testo, scelta tra i modelli di esempio e nuovo modello
- [x] Annulla/ripeti con Immer (condivisione strutturale, un gesto = una voce)
- [x] Salvataggio automatico nel browser (localStorage) con viste e diagramma aperto
- [x] Layout per telefono con cassetti laterali
- [x] Test: 37 del core, 15 dell'editor (scena, store, impaginazione degli esempi)
- [ ] Persistenza su IndexedDB con più modelli
- [ ] Test end-to-end con Playwright in CI (i flussi principali sono stati verificati a mano nel browser)

## 4. Roadmap

**Fase 1 — Parità con il prototipo** (client)
- Tela SVG in React: rendering dei nodi per tipo, linee e marker, cornice del diagramma.
- Interazioni: selezione, trascinamento, ridimensionamento, pan/zoom/pinch, palette, creazione relazioni con le regole del core.
- Pannello proprietà, albero (struttura/modello/diagrammi), matrici, import/export JSON e SVG.
- Annulla/ripeti con comandi o patch (es. Immer) invece degli snapshot completi.
- Persistenza su IndexedDB con più modelli; test end-to-end con Playwright sui flussi principali.

**Fase 2 — Qualità e scala**
- Routing ortogonale delle linee e layout automatico (es. ELK).
- Validazione incrementale in un web worker; regole configurabili (attiva/disattiva, gravità).
- Accessibilità della tela (navigazione da tastiera, ARIA), i18n (it/en).
- Value properties strutturate (unità, tipi), constraint block e diagramma parametrico.

**Fase 3 — Interoperabilità e collaborazione**
- Export/import SysML v2 (notazione testuale) e, dove sensato, XMI.
- Backend opzionale: progetti, utenti, versioni del modello; collaborazione in tempo reale (CRDT, es. Yjs).
- CLI `sysml-studio check modello.json` per verificare i modelli in CI.

## 5. Decisioni aperte

- Licenza del progetto (il repository è attualmente pubblico, senza licenza).
- Visibilità: il repository esistente è **pubblico**; se deve essere privato va cambiato dalle impostazioni GitHub.
- Hosting della web app: GitHub Pages, pubblicata da `.github/workflows/pages.yml` a ogni push su `master`.
