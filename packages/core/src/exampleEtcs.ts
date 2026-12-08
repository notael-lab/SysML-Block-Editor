/**
 * Modello di riferimento: sottosistema di bordo ERTMS/ETCS (Baseline 3 Release 2, SUBSET-026 v3.6.0)
 * con interfaccia STM verso i sistemi nazionali di classe B (SUBSET-035) e apparecchiature conformi
 * alla EN 50155.
 *
 * È un modello di primo livello: architettura, interfacce, funzioni e modi principali, non l'intero
 * SUBSET-026. I riferimenti a paragrafi, classi e valori vanno allineati alle versioni di progetto.
 */
import { addComposition, addDiagram, addElement as el, addRelation as rel, place } from './model.js';
import type { Id, Model, PortDirection, PortPlacement, Priority, VerifyMethod } from './types.js';

export function exampleEtcsOnboardModel(): Model {
  const M: Model = { v: 1, name: 'ETCS di bordo – modello di riferimento', els: {}, rels: {}, dgs: {}, root: '' };
  const B = (n: string, doc?: string, vals?: string) => el(M, 'block', n, { doc, vals });
  const IF = (n: string, vals: string, doc?: string) => el(M, 'itf', n, { vals, doc });
  const note = (n: string) => el(M, 'note', n);

  /* ---------- Architettura (bdd) ---------- */

  const ob = B(
    'Sottosistema ETCS di bordo',
    'Sottosistema di bordo ERTMS/ETCS secondo SUBSET-026 v3.6.0 (Baseline 3 Release 2), con interfaccia STM ' +
      'secondo SUBSET-035 per i sistemi nazionali di classe B. Apparecchiature elettroniche conformi alla EN 50155. ' +
      'Modello di primo livello: riferimenti da allineare alle versioni di progetto.',
    'tensioneNominale : V = 110',
  );
  const evc = B('EVC', 'European Vital Computer: calcolatore vitale che esegue le funzioni di supervisione (SIL 4).', 'livelloSIL : SIL = 4');
  const dmi = B('DMI', 'Driver Machine Interface, una per cabina (ERA_ERTMS_015560).');
  const tiu = B('TIU', 'Train Interface Unit: comandi di frenatura e trazione, stati del veicolo (SUBSET-034).');
  const jru = B('JRU', 'Juridical Recorder Unit: registrazione giuridica e scarico dati (SUBSET-027).');
  const odo = B('Odometria', 'Stima di velocità, distanza percorsa e intervallo di confidenza (SUBSET-041).', 'erroreDistanza : m = 5 + 5% s');
  const btm = B('BTM', 'Balise Transmission Module: lettura dei telegrammi Eurobalise (SUBSET-036).');
  const rtm = B('Euroradio', 'Radio Transmission Module: comunicazione sicura con l’RBC su GSM-R (SUBSET-037).');
  const stm = B('STM', 'Specific Transmission Module per un sistema nazionale di classe B (SUBSET-035).');
  const stmScmt = B('STM SCMT', 'STM per il sistema nazionale italiano SCMT. Aggiungere uno STM per ogni sistema di classe B richiesto.');
  const wheel = B('Sensore di ruota', 'Generatore di impulsi su asse per l’odometria.');
  const radar = B('Radar Doppler', 'Misura di velocità indipendente dallo slittamento delle ruote.');
  const antB = B('Antenna boe', 'Antenna sotto cassa per l’aria di trasmissione Eurobalise.');
  const gsmr = B('Terminale GSM-R', 'Terminale dati GSM-R (due per gestire il passaggio tra RBC).');

  const cp = (w: Id, t: Id, role: string, m?: string) => addComposition(M, w, t, role, m).part;
  const pEvc = cp(ob, evc, 'evc');
  const pDmi = cp(ob, dmi, 'dmi', '2');
  const pTiu = cp(ob, tiu, 'tiu');
  const pJru = cp(ob, jru, 'jru');
  const pOdo = cp(ob, odo, 'odo');
  const pBtm = cp(ob, btm, 'btm');
  const pRtm = cp(ob, rtm, 'rtm');
  const pStm = cp(ob, stm, 'stm', '1..*');
  cp(odo, wheel, 'ruota', '2');
  cp(odo, radar, 'radar');
  cp(btm, antB, 'antenna');
  cp(rtm, gsmr, 'terminale', '2');
  rel(M, 'gen', stmScmt, stm);

  /* ---------- Interfacce (interface block) ---------- */

  const iBal = IF('Eurobalise', 'in telegramma : Telegramma (1023 o 341 bit)', 'Aria di trasmissione boa-antenna (SUBSET-036).');
  const iRad = IF('Euroradio', 'inout messaggio : Messaggio ETCS', 'Messaggi del capitolo 8 del SUBSET-026 su GSM-R (SUBSET-037).');
  const iStm = IF(
    'Interfaccia STM',
    'out statoOrdinato : Stato STM\nin statoSTM : Stato STM\nout datiTreno : Dati treno\nout odometria : Dati odometrici\nin richiestaFreno : Comando\ninout datiDMI : Dati specifici STM',
    'SUBSET-035 su Profibus, con gli strati dei SUBSET-056, SUBSET-057 e SUBSET-058.',
  );
  const iTrn = IF(
    'Interfaccia treno',
    'out frenoServizio : Comando\nout frenoEmergenza : Comando\nout interruzioneTrazione : Comando\nin cabinaAttiva : Stato\nin direzioneMarcia : Stato\nin statoFreni : Stato',
    'SUBSET-034.',
  );
  const iDmi = IF('Dati DMI', 'out indicazioni : Dati DMI\nin comandiMacchinista : Dati DMI', 'ERA_ERTMS_015560.');
  const iJru = IF('Registrazione JRU', 'out evento : Messaggio JRU', 'SUBSET-027.');
  const iOdo = IF('Dati odometrici', 'out velocita : km/h\nout distanza : m\nout confidenza : m');
  const iClB = IF('Segnale classe B', 'in informazioniTerra : Segnale nazionale', 'Informazioni dagli impianti di terra del sistema nazionale (es. SCMT).');

  /* ---------- Porte ---------- */

  const P = (owner: Id, n: string, dir: PortDirection, type: Id) => el(M, 'port', n, { owner, dir, type });
  const obBal = P(ob, 'balise', 'in', iBal);
  const obRad = P(ob, 'radio', 'inout', iRad);
  const obClB = P(ob, 'classeB', 'in', iClB);
  const obTrn = P(ob, 'treno', 'inout', iTrn);
  const btmAir = P(btm, 'aria', 'in', iBal);
  const btmEvc = P(btm, 'evc', 'out', iBal);
  const rtmAir = P(rtm, 'gsmr', 'inout', iRad);
  const rtmEvc = P(rtm, 'evc', 'inout', iRad);
  const stmAir = P(stm, 'terra', 'in', iClB);
  const stmEvc = P(stm, 'evc', 'inout', iStm);
  const dmiEvc = P(dmi, 'evc', 'inout', iDmi);
  const tiuEvc = P(tiu, 'evc', 'inout', iTrn);
  const tiuVei = P(tiu, 'veicolo', 'inout', iTrn);
  const jruEvc = P(jru, 'evc', 'in', iJru);
  const odoEvc = P(odo, 'evc', 'out', iOdo);
  const evcBtm = P(evc, 'btm', 'in', iBal);
  const evcRtm = P(evc, 'rtm', 'inout', iRad);
  const evcStm = P(evc, 'stm', 'inout', iStm);
  const evcDmi = P(evc, 'dmi', 'inout', iDmi);
  const evcTiu = P(evc, 'tiu', 'inout', iTrn);
  const evcJru = P(evc, 'jru', 'out', iJru);
  const evcOdo = P(evc, 'odo', 'in', iOdo);

  const C = (k: 'conn' | 'iflow', a: Id, av: Id | undefined, b: Id, bv: Id | undefined, p: { n?: string; item?: string } = {}) =>
    rel(M, k, a, b, { sv: av, tv: bv, ...p });
  // Deleghe dal bordo dell'ibd alle parti
  C('conn', obBal, undefined, btmAir, pBtm);
  C('conn', obRad, undefined, rtmAir, pRtm);
  C('conn', obClB, undefined, stmAir, pStm);
  C('conn', tiuVei, pTiu, obTrn, undefined);
  // Collegamenti interni all'EVC
  C('conn', btmEvc, pBtm, evcBtm, pEvc);
  C('iflow', btmEvc, pBtm, evcBtm, pEvc, { item: 'telegramma' });
  C('conn', rtmEvc, pRtm, evcRtm, pEvc);
  C('conn', stmEvc, pStm, evcStm, pEvc, { n: 'Profibus' });
  C('conn', evcDmi, pEvc, dmiEvc, pDmi);
  C('conn', evcTiu, pEvc, tiuEvc, pTiu);
  C('iflow', evcTiu, pEvc, tiuEvc, pTiu, { item: 'comando freno' });
  C('conn', evcJru, pEvc, jruEvc, pJru);
  C('iflow', evcJru, pEvc, jruEvc, pJru, { item: 'eventi' });
  C('conn', odoEvc, pOdo, evcOdo, pEvc);
  C('iflow', odoEvc, pOdo, evcOdo, pEvc, { item: 'velocità e posizione' });

  /* ---------- Requisiti ---------- */

  const RQ = (n: string, rid: string, text: string, vm: VerifyMethod, pri: Priority, doc?: string) =>
    el(M, 'req', n, { rid, text, vm, pri, doc });
  const R0 = RQ('Requisiti del sottosistema di bordo', 'OB', 'Il sottosistema di bordo deve soddisfare le specifiche obbligatorie della TSI CCS applicabile.', '', 'Alta');
  const gFun = RQ('Funzionali', 'FUN', 'Il sottosistema di bordo deve realizzare le funzioni del SUBSET-026 applicabili al bordo.', '', 'Alta');
  const gPrf = RQ('Prestazioni', 'PRF', 'Il sottosistema di bordo deve rispettare i requisiti di prestazione del SUBSET-041.', '', 'Alta');
  const gIfc = RQ('Interfacce', 'IFC', 'Il sottosistema di bordo deve realizzare le interfacce definite nei SUBSET 027, 034, 035, 036 e 037.', '', 'Alta');
  const gSaf = RQ('Sicurezza', 'SAF', 'Il sottosistema di bordo deve rispettare gli obiettivi di sicurezza del SUBSET-091.', '', 'Alta');
  const gEnv = RQ('EN 50155 e ambientali', 'ENV', 'Le apparecchiature di bordo devono essere conformi alla EN 50155 e alle norme da essa richiamate.', '', 'Alta');

  const F1 = RQ('Supervisione della velocità', 'FUN-01', 'Il sottosistema di bordo deve comandare la frenatura quando la velocità del treno supera la velocità di intervento calcolata dal modello di frenatura.', 'Test', 'Alta', 'SUBSET-026 §3.13');
  const F2 = RQ('Fine dell’autorizzazione', 'FUN-02', 'Il sottosistema di bordo deve impedire che il treno superi la fine dell’autorizzazione al movimento (EOA) ricevuta dal terreno.', 'Test', 'Alta', 'SUBSET-026 §3.8');
  const F3 = RQ('Localizzazione', 'FUN-03', 'Il sottosistema di bordo deve riferire la posizione del treno all’ultimo gruppo di boe rilevato, con l’intervallo di confidenza dell’odometria.', 'Test', 'Alta', 'SUBSET-026 §3.6');
  const F4 = RQ('Modi operativi', 'FUN-04', 'Il sottosistema di bordo deve gestire i 17 modi operativi e le transizioni definiti nel capitolo 4 del SUBSET-026.', 'Test', 'Alta', 'SUBSET-026 cap. 4 (Baseline 3)');
  const F5 = RQ('Inizio missione', 'FUN-05', 'Il sottosistema di bordo deve eseguire la procedura di inizio missione prima di consentire il movimento in un modo supervisionato.', 'Test', 'Alta', 'SUBSET-026 §5.4');
  const F6 = RQ('Transizioni di livello', 'FUN-06', 'Il sottosistema di bordo deve eseguire le transizioni tra i livelli 0, NTC, 1, 2 e 3 annunciate dal terreno.', 'Test', 'Alta', 'SUBSET-026 §5.10');
  const F7 = RQ('Supervisione nazionale', 'FUN-07', 'Nel livello NTC il sottosistema di bordo deve affidare la supervisione del treno allo STM del sistema nazionale attivo.', 'Test', 'Alta', 'SUBSET-026 §5.10, SUBSET-035');
  const F8 = RQ('Informazioni al macchinista', 'FUN-08', 'Il sottosistema di bordo deve mostrare al macchinista la velocità consentita, la velocità obiettivo e la distanza obiettivo.', 'Dimostrazione', 'Alta', 'ERA_ERTMS_015560');
  const F9 = RQ('Registrazione giuridica', 'FUN-09', 'Il sottosistema di bordo deve inviare alla JRU gli eventi e i dati definiti nel SUBSET-027.', 'Test', 'Media', 'SUBSET-027');

  const P1 = RQ('Errore di distanza', 'PRF-01', 'L’odometria deve stimare la distanza percorsa con un errore non superiore a 5 m più il 5% della distanza dall’ultima boa.', 'Test', 'Alta', 'SUBSET-041 §5.3.1.1: valore da verificare sulla versione di progetto.');
  const P2 = RQ('Errore di velocità', 'PRF-02', 'L’odometria deve misurare la velocità con l’accuratezza definita nel SUBSET-041 §5.3.1.2.', 'Test', 'Alta', 'Riportare qui i valori della versione di progetto.');
  const P3 = RQ('Tempi di reazione', 'PRF-03', 'Il sottosistema di bordo deve comandare il freno entro i tempi di reazione definiti nel SUBSET-041.', 'Test', 'Alta', 'Riportare qui i valori della versione di progetto.');

  const I1 = RQ('Interfaccia treno', 'IFC-01', 'Il sottosistema di bordo deve scambiare comandi e stati con il veicolo secondo il SUBSET-034.', 'Test', 'Alta');
  const I2 = RQ('Interfaccia STM', 'IFC-02', 'Il sottosistema di bordo deve comunicare con ogni STM secondo il SUBSET-035.', 'Test', 'Alta');
  const I3 = RQ('Collegamento STM', 'IFC-03', 'Il collegamento con gli STM deve usare il bus Profibus con gli strati definiti nei SUBSET-056, SUBSET-057 e SUBSET-058.', 'Test', 'Alta');
  const I4 = RQ('Eurobalise', 'IFC-04', 'Il BTM deve leggere i telegrammi Eurobalise secondo il SUBSET-036.', 'Test', 'Alta');
  const I5 = RQ('Euroradio', 'IFC-05', 'Il sottosistema di bordo deve comunicare con l’RBC tramite Euroradio secondo il SUBSET-037.', 'Test', 'Alta');
  const I6 = RQ('DMI', 'IFC-06', 'La DMI deve presentare le informazioni al macchinista secondo la specifica ERA_ERTMS_015560.', 'Dimostrazione', 'Media');
  const I7 = RQ('Scarico dati JRU', 'IFC-07', 'La JRU deve permettere lo scarico dei dati registrati secondo il SUBSET-027.', 'Test', 'Media');

  const S1 = RQ('Livello di integrità', 'SAF-01', 'Le funzioni di supervisione del sottosistema di bordo devono essere realizzate con livello di integrità della sicurezza SIL 4.', 'Analisi', 'Alta', 'EN 50129');
  const S2 = RQ('Tassi di rischio', 'SAF-02', 'Il sottosistema di bordo deve rispettare i tassi di rischio tollerabili (THR) assegnati al bordo dal SUBSET-091.', 'Analisi', 'Alta');
  const S3 = RQ('Software di sicurezza', 'SAF-03', 'Il software di sicurezza del sottosistema di bordo deve essere sviluppato secondo la EN 50128 o la EN 50716 con SIL 4.', 'Ispezione', 'Alta', 'Scegliere la norma in base alla data del contratto.');
  const S4 = RQ('Ciclo di vita RAMS', 'SAF-04', 'Il sottosistema di bordo deve essere sviluppato secondo il ciclo di vita RAMS della EN 50126.', 'Ispezione', 'Alta');

  const E1 = RQ('Tensione di alimentazione', 'ENV-01', 'Le apparecchiature di bordo devono funzionare con tensione di alimentazione tra 0,7 e 1,25 volte la tensione nominale.', 'Test', 'Alta', 'EN 50155, campo continuo. Tensione nominale da allineare al veicolo.');
  const E2 = RQ('Interruzioni di alimentazione', 'ENV-02', 'Le apparecchiature di bordo devono continuare a funzionare durante interruzioni dell’alimentazione di 10 ms (classe S2 della EN 50155).', 'Test', 'Alta', 'Classe da confermare sull’edizione della norma applicata al progetto.');
  const E3 = RQ('Temperatura di esercizio', 'ENV-03', 'Le apparecchiature di bordo devono funzionare nella classe di temperatura OT4 della EN 50155.', 'Test', 'Alta', 'Classe di esempio: sceglierla con il costruttore del veicolo e verificarne i limiti sull’edizione applicata.');
  const E4 = RQ('Vibrazioni e urti', 'ENV-04', 'Le apparecchiature montate in cassa devono superare le prove di vibrazione e urto della EN 61373 per la categoria 1.', 'Test', 'Alta');
  const E5 = RQ('Compatibilità elettromagnetica', 'ENV-05', 'Le apparecchiature di bordo devono rispettare i requisiti di compatibilità elettromagnetica della EN 50121-3-2.', 'Test', 'Alta');
  const E6 = RQ('Comportamento al fuoco', 'ENV-06', 'I materiali delle apparecchiature di bordo devono rispettare i requisiti di comportamento al fuoco della EN 45545-2.', 'Ispezione', 'Alta');

  const groups: [Id, Id[]][] = [
    [gFun, [F1, F2, F3, F4, F5, F6, F7, F8, F9]],
    [gPrf, [P1, P2, P3]],
    [gIfc, [I1, I2, I3, I4, I5, I6, I7]],
    [gSaf, [S1, S2, S3, S4]],
    [gEnv, [E1, E2, E3, E4, E5, E6]],
  ];
  for (const [g, leaves] of groups) {
    rel(M, 'contain', R0, g);
    for (const q of leaves) rel(M, 'contain', g, q);
  }

  const satisfy = (b: Id, ...qs: Id[]) => qs.forEach((q) => rel(M, 'satisfy', b, q));
  satisfy(evc, F1, F2, F4, F5, F6, P3, S1, S3, I2, I3);
  satisfy(odo, F3, P1, P2);
  satisfy(btm, I4);
  satisfy(rtm, I5);
  satisfy(tiu, I1);
  satisfy(dmi, F8, I6);
  satisfy(jru, F9, I7);
  satisfy(stm, F7);
  satisfy(ob, S2, S4, E1, E2, E3, E4, E5, E6);

  const TC = (n: string, doc: string) => el(M, 'test', n, { vm: 'Test', doc });
  const tc1 = TC('Prove di conformità del bordo', 'Sequenze di prova del SUBSET-076 su banco di laboratorio.');
  const tc2 = TC('Prove dell’interfaccia STM', 'Metodologia di prova del SUBSET-074 con lo STM nazionale.');
  const tc3 = TC('Prove di tipo EN 50155', 'Prove climatiche, di alimentazione, vibrazione e EMC.');
  const tc4 = TC('Prove odometriche', 'Corse di prova con riferimento di posizione e velocità indipendente.');
  const tc5 = TC('Prove di integrazione sul veicolo', 'Prove statiche e dinamiche con il veicolo reale.');
  const verify = (t: Id, ...qs: Id[]) => qs.forEach((q) => rel(M, 'verify', t, q));
  verify(tc1, F1, F2, F3, F4, F5, F6, F9, I4, I5);
  verify(tc2, F7, I2, I3);
  verify(tc3, E1, E2, E3, E4, E5);
  verify(tc4, P1, P2, P3);
  verify(tc5, I1, I7);

  /* ---------- Casi d'uso ---------- */

  const aDrv = el(M, 'actor', 'Macchinista');
  const aVei = el(M, 'actor', 'Veicolo');
  const aRbc = el(M, 'actor', 'RBC');
  const aBal = el(M, 'actor', 'Eurobalise di terra');
  const aNat = el(M, 'actor', 'Impianti nazionali');
  const aMnt = el(M, 'actor', 'Manutentore');
  const uSom = el(M, 'uc', 'Avviare la missione');
  const uSup = el(M, 'uc', 'Supervisionare la marcia del treno');
  const uMod = el(M, 'uc', 'Gestire modi e livelli');
  const uNtc = el(M, 'uc', 'Passare al sistema nazionale');
  const uJru = el(M, 'uc', 'Registrare e scaricare i dati giuridici');
  for (const [a, u] of [
    [aDrv, uSom],
    [aDrv, uSup],
    [aDrv, uMod],
    [aVei, uSom],
    [aVei, uSup],
    [aRbc, uSup],
    [aBal, uSup],
    [aNat, uNtc],
    [aMnt, uJru],
  ] as const)
    rel(M, 'assoc', a, u);
  rel(M, 'extend', uNtc, uMod);

  /* ---------- Attività ---------- */

  const A = (n: string, to: Id) => {
    const a = el(M, 'action', n);
    rel(M, 'alloc', a, to);
    return a;
  };
  const cf = (a: Id, b: Id, n?: string) => rel(M, 'cflow', a, b, { n });

  // Supervisione: un ciclo di elaborazione
  const sIni = el(M, 'initial', '');
  const sFork = el(M, 'fork', '');
  const sBal = A('Leggere le boe', btm);
  const sRbc = A('Ricevere i messaggi dall’RBC', rtm);
  const sOdo = A('Stimare posizione e velocità', odo);
  const sJoin = el(M, 'fork', '');
  const sCurves = A('Calcolare le curve di frenatura', evc);
  const sObj = el(M, 'objnode', 'Curve di frenatura', { otype: 'EBI, SBI, W, P' });
  const sCmp = A('Confrontare la velocità con le curve', evc);
  const sDec = el(M, 'decision', '');
  const sBrake = A('Comandare il freno', tiu);
  const sWarn = A('Avvisare il macchinista', dmi);
  const sShow = A('Mostrare velocità e distanza obiettivo', dmi);
  const sMerge = el(M, 'decision', '');
  const sEnd = el(M, 'final', '');
  cf(sIni, sFork);
  for (const a of [sBal, sRbc, sOdo]) {
    cf(sFork, a);
    cf(a, sJoin);
  }
  cf(sJoin, sCurves);
  rel(M, 'oflow', sCurves, sObj);
  rel(M, 'oflow', sObj, sCmp);
  cf(sCmp, sDec);
  cf(sDec, sBrake, '[oltre l’intervento]');
  cf(sDec, sWarn, '[oltre l’avviso]');
  cf(sDec, sShow, '[entro i limiti]');
  for (const a of [sBrake, sWarn, sShow]) cf(a, sMerge);
  cf(sMerge, sEnd);
  const sNote = note('Il ciclo si ripete a ogni periodo di elaborazione dell’EVC.');
  rel(M, 'anchor', sNote, sEnd);

  // Inizio missione (semplificato)
  const mIni = el(M, 'initial', '');
  const mDesk = A('Rilevare l’apertura della cabina', tiu);
  const mDrv = A('Inserire l’identificativo del macchinista', dmi);
  const mLvl = A('Confermare livello e posizione', evc);
  const mDec = el(M, 'decision', '');
  const mRbc = A('Aprire la sessione con l’RBC', rtm);
  const mMerge = el(M, 'decision', '');
  const mData = A('Inserire e validare i dati treno', dmi);
  const mStart = A('Selezionare Start', dmi);
  const mMode = A('Entrare nel modo di partenza', evc);
  const mEnd = el(M, 'final', '');
  cf(mIni, mDesk);
  cf(mDesk, mDrv);
  cf(mDrv, mLvl);
  cf(mLvl, mDec);
  cf(mDec, mRbc, '[livello 2 o 3]');
  cf(mDec, mMerge, '[livello 0, 1 o NTC]');
  cf(mRbc, mMerge);
  cf(mMerge, mData);
  cf(mData, mStart);
  cf(mStart, mMode);
  cf(mMode, mEnd);

  // Passaggio al sistema nazionale (semplificato)
  const nIni = el(M, 'initial', '');
  const nAnn = A('Ricevere l’annuncio di transizione al livello NTC', evc);
  const nHs = A('Ordinare allo STM lo stato Hot Standby', evc);
  const nDec = el(M, 'decision', '');
  const nAck = A('Chiedere la conferma al macchinista', dmi);
  const nLvl = A('Commutare al livello NTC al confine', evc);
  const nDa = A('Ordinare allo STM lo stato Data Available', evc);
  const nSup = A('Supervisionare con il sistema nazionale', stm);
  const nEnd = el(M, 'final', '');
  const nKo = A('Segnalare che lo STM non è disponibile', dmi);
  const nEnd2 = el(M, 'final', '');
  cf(nIni, nAnn);
  cf(nAnn, nHs);
  cf(nHs, nDec);
  cf(nDec, nAck, '[STM in Hot Standby]');
  cf(nDec, nKo, '[STM non disponibile]');
  cf(nAck, nLvl);
  cf(nLvl, nDa);
  cf(nDa, nSup);
  cf(nSup, nEnd);
  cf(nKo, nEnd2);
  const nNote = note('Sequenza semplificata: verificarla su SUBSET-026 §5.10 e SUBSET-035.');
  rel(M, 'anchor', nNote, nHs);

  /* ---------- Modi operativi (SUBSET-026 cap. 4) ---------- */

  const S = (n: string, p: { entry?: string; do?: string } = {}) => el(M, 'state', n, p);
  const tr = (a: Id, b: Id, n?: string) => rel(M, 'trans', a, b, { n });
  const qIni = el(M, 'initial', '');
  const qNP = S('No Power (NP)');
  const qSB = S('Stand By (SB)');
  const qSH = S('Shunting (SH)', { do: 'supervisionare la velocità di manovra' });
  const qPS = S('Passive Shunting (PS)');
  const qSL = S('Sleeping (SL)');
  const qNL = S('Non Leading (NL)');
  const qUN = S('Unfitted (UN)');
  const qSN = S('National System (SN)', { do: 'supervisione dello STM' });
  const qSF = S('System Failure (SF)', { entry: 'frenatura d’emergenza' });
  const qIS = S('Isolation (IS)');
  const qSR = S('Staff Responsible (SR)');
  const qFS = S('Full Supervision (FS)', { do: 'supervisionare velocità e distanza' });
  const qOS = S('On Sight (OS)');
  const qLS = S('Limited Supervision (LS)');
  const qTR = S('Trip (TR)', { entry: 'frenatura d’emergenza' });
  const qPT = S('Post Trip (PT)');
  const qRV = S('Reversing (RV)');
  tr(qIni, qNP);
  tr(qNP, qSB, 'alimentazione inserita');
  tr(qSB, qSH, 'selezione Shunting');
  tr(qSH, qPS, 'banco chiuso');
  tr(qSB, qSL, 'comando a distanza');
  tr(qSB, qNL, 'Non Leading');
  tr(qSB, qUN, 'Start [livello 0]');
  tr(qSB, qSN, 'Start [livello NTC]');
  tr(qSB, qSR, 'Start [senza MA]');
  tr(qSB, qSF, 'guasto');
  tr(qSB, qIS, 'isolamento');
  tr(qSR, qFS, 'MA ricevuta');
  tr(qFS, qOS, 'tratta On Sight');
  tr(qFS, qLS, 'tratta LS');
  tr(qFS, qTR, 'superamento EOA');
  tr(qTR, qPT, 'treno fermo');
  tr(qPT, qSR, 'Start');
  tr(qFS, qRV, 'reversing');
  const qNote = note(
    'Transizioni principali (Baseline 3). SF e IS si raggiungono da ogni modo; la tabella completa è nel capitolo 4 del SUBSET-026.',
  );
  rel(M, 'anchor', qNote, qSF);

  /* ---------- Stati dello STM (SUBSET-035) ---------- */

  const tIni = el(M, 'initial', '');
  const tNP = S('No Power (NP)');
  const tPO = S('Power On (PO)', { entry: 'autotest' });
  const tCO = S('Configuration (CO)');
  const tCS = S('Cold Standby (CS)');
  const tHS = S('Hot Standby (HS)', { do: 'pronto a subentrare' });
  const tDA = S('Data Available (DA)', { do: 'supervisione nazionale' });
  const tFA = S('Failure (FA)');
  tr(tIni, tNP);
  tr(tNP, tPO, 'alimentazione');
  tr(tPO, tCO, 'autotest superato');
  tr(tCO, tCS, 'configurazione completata');
  tr(tCS, tHS, 'ordine HS dal bordo');
  tr(tHS, tDA, 'ordine DA al confine');
  tr(tDA, tCS, 'uscita dal livello NTC');
  tr(tPO, tFA, 'guasto');
  const tNote = note('Stati e transizioni da verificare sul SUBSET-035 della versione di progetto.');
  rel(M, 'anchor', tNote, tFA);

  /* ---------- Diagrammi ---------- */

  const dBdd = addDiagram(M, 'bdd', 'Architettura di bordo', ob, null);
  const dUc = addDiagram(M, 'uc', 'Casi d’uso', ob, dBdd);
  const dReq = addDiagram(M, 'req', 'Requisiti', ob, dBdd);
  const dFun = addDiagram(M, 'req', 'Requisiti funzionali', gFun, dReq);
  const dPrf = addDiagram(M, 'req', 'Prestazioni', gPrf, dReq);
  const dIfc = addDiagram(M, 'req', 'Interfacce', gIfc, dReq);
  const dSaf = addDiagram(M, 'req', 'Sicurezza', gSaf, dReq);
  const dEnv = addDiagram(M, 'req', 'EN 50155 e ambientali', gEnv, dReq);
  const dItf = addDiagram(M, 'bdd', 'Interface block', ob, dBdd);
  const dIbd = addDiagram(M, 'ibd', 'Struttura interna', ob, dBdd);
  const dSup = addDiagram(M, 'act', 'Supervisionare la marcia del treno', uSup, dUc);
  const dSom = addDiagram(M, 'act', 'Avviare la missione', uSom, dUc);
  const dNtc = addDiagram(M, 'act', 'Passare al sistema nazionale', uNtc, dUc);
  const dModes = addDiagram(M, 'stm', 'Modi operativi', evc, dBdd);
  const dStm = addDiagram(M, 'stm', 'Stati dello STM', stm, dBdd);

  // bdd: sistema, otto blocchi, componenti di secondo livello
  const bddNote = note(
    'Modello di riferimento di primo livello (Baseline 3 R2). Doppio tocco su un blocco per la struttura interna; riferimenti da allineare alle versioni di progetto.',
  );
  place(M, dBdd, bddNote, 160, 0, 300, 96);
  place(M, dBdd, ob, 780, 0, 260);
  [evc, dmi, tiu, jru, odo, btm, rtm, stm].forEach((b, i) => place(M, dBdd, b, i * 260, 520, 220));
  place(M, dBdd, wheel, 940, 940, 190);
  place(M, dBdd, radar, 1150, 940, 190);
  place(M, dBdd, antB, 1360, 940, 190);
  place(M, dBdd, gsmr, 1570, 940, 190);
  place(M, dBdd, stmScmt, 1840, 940, 200);

  // Interface block
  [iBal, iRad, iStm, iTrn].forEach((b, i) => place(M, dItf, b, i * 300, 0, 260));
  [iDmi, iJru, iOdo, iClB].forEach((b, i) => place(M, dItf, b, i * 300, 260, 260));

  // ibd: EVC al centro, moduli ai lati, porte esterne sul bordo
  const ibd = M.dgs[dIbd]!;
  place(M, dIbd, pBtm, 0, 0, 200, 80);
  place(M, dIbd, pRtm, 0, 200, 200, 80);
  place(M, dIbd, pStm, 0, 400, 200, 80);
  place(M, dIbd, pEvc, 560, 0, 240, 480);
  place(M, dIbd, pDmi, 1160, 0, 200, 80);
  place(M, dIbd, pTiu, 1160, 200, 200, 80);
  place(M, dIbd, pJru, 1160, 400, 200, 80);
  place(M, dIbd, pOdo, 580, 600, 200, 80);
  ibd.nodes[obBal] = { x: -300, y: 32, w: 16, h: 16 };
  ibd.nodes[obRad] = { x: -300, y: 232, w: 16, h: 16 };
  ibd.nodes[obClB] = { x: -300, y: 432, w: 16, h: 16 };
  ibd.nodes[obTrn] = { x: 1660, y: 232, w: 16, h: 16 };
  const pp = (port: Id, part: Id, s: PortPlacement['s'], t: number) => (ibd.pp[port + '@' + part] = { s, t });
  pp(btmAir, pBtm, 'l', 0.5);
  pp(btmEvc, pBtm, 'r', 0.5);
  pp(rtmAir, pRtm, 'l', 0.5);
  pp(rtmEvc, pRtm, 'r', 0.5);
  pp(stmAir, pStm, 'l', 0.5);
  pp(stmEvc, pStm, 'r', 0.5);
  pp(dmiEvc, pDmi, 'l', 0.5);
  pp(tiuEvc, pTiu, 'l', 0.5);
  pp(tiuVei, pTiu, 'r', 0.5);
  pp(jruEvc, pJru, 'l', 0.5);
  pp(odoEvc, pOdo, 't', 0.5);
  pp(evcBtm, pEvc, 'l', 40 / 480);
  pp(evcRtm, pEvc, 'l', 240 / 480);
  pp(evcStm, pEvc, 'l', 440 / 480);
  pp(evcDmi, pEvc, 'r', 40 / 480);
  pp(evcTiu, pEvc, 'r', 240 / 480);
  pp(evcJru, pEvc, 'r', 440 / 480);
  pp(evcOdo, pEvc, 'b', 0.5);

  // Casi d'uso
  place(M, dUc, aDrv, -300, 60);
  place(M, dUc, aVei, -300, 300);
  place(M, dUc, uSom, 0, 0, 260);
  place(M, dUc, uSup, 0, 120, 260);
  place(M, dUc, uMod, 0, 240, 260);
  place(M, dUc, uNtc, 0, 360, 260);
  place(M, dUc, uJru, 0, 480, 260);
  place(M, dUc, aRbc, 520, 0);
  place(M, dUc, aBal, 520, 150);
  place(M, dUc, aNat, 520, 330);
  place(M, dUc, aMnt, 520, 480);

  // Requisiti: livello superiore e un diagramma per tipo
  place(M, dReq, R0, 560, 0, 260);
  [gFun, gPrf, gIfc, gSaf, gEnv].forEach((g, i) => place(M, dReq, g, i * 280, 260, 250));
  for (const [dg, [g, leaves], tests] of [
    [dFun, groups[0]!, [tc1, tc2]],
    [dPrf, groups[1]!, [tc4]],
    [dIfc, groups[2]!, [tc1, tc2, tc5]],
    [dSaf, groups[3]!, []],
    [dEnv, groups[4]!, [tc3]],
  ] as const) {
    const w = leaves.length * 260 - 30;
    place(M, dg, g, Math.round(w / 2 - 130), 0, 260);
    leaves.forEach((q, i) => place(M, dg, q, i * 260, 260));
    tests.forEach((t, i) => place(M, dg, t, Math.round(w / 2 - tests.length * 130 + i * 260 + 20), 620, 220));
  }

  // Attività
  place(M, dSup, sIni, 289, 0);
  place(M, dSup, sFork, 200, 60, 200);
  place(M, dSup, sBal, 0, 110, 180);
  place(M, dSup, sRbc, 210, 110, 180);
  place(M, dSup, sOdo, 420, 110, 180);
  place(M, dSup, sJoin, 200, 220, 200);
  place(M, dSup, sCurves, 200, 270, 200);
  place(M, dSup, sObj, 210, 370, 180);
  place(M, dSup, sCmp, 200, 460, 200);
  place(M, dSup, sDec, 283, 560);
  place(M, dSup, sBrake, -40, 660, 180);
  place(M, dSup, sWarn, 210, 660, 180);
  place(M, dSup, sShow, 460, 660, 180);
  place(M, dSup, sMerge, 283, 780);
  place(M, dSup, sEnd, 287, 860);
  place(M, dSup, sNote, 400, 830, 220, 60);

  place(M, dSom, mIni, 289, 0);
  place(M, dSom, mDesk, 190, 50, 220);
  place(M, dSom, mDrv, 190, 170, 220);
  place(M, dSom, mLvl, 190, 290, 220);
  place(M, dSom, mDec, 283, 400);
  place(M, dSom, mRbc, 450, 470, 200);
  place(M, dSom, mMerge, 283, 590);
  place(M, dSom, mData, 190, 650, 220);
  place(M, dSom, mStart, 190, 770, 220);
  place(M, dSom, mMode, 190, 880, 220);
  place(M, dSom, mEnd, 287, 990);

  place(M, dNtc, nIni, 289, 0);
  place(M, dNtc, nAnn, 170, 50, 260);
  place(M, dNtc, nHs, 170, 170, 260);
  place(M, dNtc, nDec, 283, 300);
  place(M, dNtc, nAck, 170, 400, 260);
  place(M, dNtc, nLvl, 170, 510, 260);
  place(M, dNtc, nDa, 170, 620, 260);
  place(M, dNtc, nSup, 170, 740, 260);
  place(M, dNtc, nEnd, 287, 870);
  place(M, dNtc, nKo, 560, 420, 240);
  place(M, dNtc, nEnd2, 667, 550);
  place(M, dNtc, nNote, 540, 170, 240, 60);

  // Modi operativi: SB al centro
  place(M, dModes, qIni, 360, 121);
  place(M, dModes, qNP, 415, 100, 170);
  place(M, dModes, qSB, 415, 268, 170);
  place(M, dModes, qSH, 100, 100, 170);
  place(M, dModes, qPS, -200, 100, 170);
  place(M, dModes, qSL, 730, 100, 170);
  place(M, dModes, qNL, 730, 268, 170);
  place(M, dModes, qSF, 730, 436, 170);
  place(M, dModes, qIS, 1040, 436, 170);
  place(M, dModes, qUN, 100, 268, 170);
  place(M, dModes, qSN, 100, 436, 170);
  place(M, dModes, qSR, 415, 560, 170);
  place(M, dModes, qFS, 415, 700, 170);
  place(M, dModes, qOS, 100, 700, 170);
  place(M, dModes, qLS, 100, 880, 170);
  place(M, dModes, qTR, 730, 700, 170);
  place(M, dModes, qPT, 730, 560, 170);
  place(M, dModes, qRV, 415, 880, 170);
  place(M, dModes, qNote, 1040, 560, 240, 80);

  // Stati dello STM
  place(M, dStm, tIni, -60, 21);
  place(M, dStm, tNP, 0, 0, 170);
  place(M, dStm, tPO, 340, 0, 170);
  place(M, dStm, tCO, 680, 0, 170);
  place(M, dStm, tCS, 1020, 0, 170);
  place(M, dStm, tHS, 1020, 220, 170);
  place(M, dStm, tDA, 680, 220, 170);
  place(M, dStm, tFA, 340, 220, 170);
  place(M, dStm, tNote, 0, 220, 220, 70);

  M.root = dBdd;
  return M;
}
