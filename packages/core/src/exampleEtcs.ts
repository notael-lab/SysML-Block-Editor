/**
 * Modello di riferimento: sottosistema di bordo ERTMS, Baseline 4 (CCS TSI 2023, Appendice A, Set of
 * specifications #4: ETCS B4 R1, radio GSM-R B1 MR1 e FRMCS B0, ATO B1), con interfaccia STM verso i
 * sistemi nazionali di classe B (SUBSET-035 v4.0.0) e apparecchiature conformi alla EN 50155.
 *
 * Fonti ERA (versioni dei documenti obbligatori): SUBSET-026 v4.0.0 (architettura §2.5.3, modi e
 * transizioni cap. 4, procedure cap. 5), SUBSET-035 v4.0.0, SUBSET-034 e SUBSET-119 v4.0.0,
 * SUBSET-041 v4.0.0, SUBSET-091 v4.0.0, SUBSET-130 v1.0.0, SUBSET-147 v1.0.0. La tabella completa dei
 * modi è in `etcsB4Modes.ts`. La EN 50155 e le norme CENELEC richiamate non sono documenti ERA: classi
 * e valori ambientali vanno confermati sulla specifica del veicolo.
 */
import { MODE_CONDITIONS_B4, MODE_NOTES_B4, MODE_TRANSITIONS_B4, MODES_B4, type ModeB4 } from './etcsB4Modes.js';
import { addComposition, addDiagram, addElement as el, addRelation as rel, place } from './model.js';
import type { Id, Model, PortDirection, PortPlacement, Priority, VerifyMethod } from './types.js';

export function exampleEtcsOnboardModel(): Model {
  const M: Model = { v: 1, name: 'ETCS di bordo B4 – modello di riferimento', els: {}, rels: {}, dgs: {}, root: '' };
  const B = (n: string, doc?: string, vals?: string) => el(M, 'block', n, { doc, vals });
  const IF = (n: string, vals: string, doc?: string) => el(M, 'itf', n, { vals, doc });
  const note = (n: string) => el(M, 'note', n);

  /* ---------- Architettura (SUBSET-026 §2.5.2 e §2.5.3) ---------- */

  const ob = B(
    'Sottosistema di bordo ERTMS',
    'Sottosistema di bordo CCS secondo la TSI CCS 2023 (Reg. UE 2023/1695), Appendice A, Set of specifications #4: ' +
      'ETCS Baseline 4 Release 1 (SUBSET-026 v4.0.0), radio GSM-R B1 MR1 e FRMCS B0, ATO B1. Composizione: SUBSET-026 §2.5.2.1 ' +
      '(ETCS di bordo, radio di bordo FRMCS e/o GSM-R, ATO di bordo); architettura di riferimento §2.5.3. ' +
      'Sistemi nazionali tramite STM (SUBSET-035 v4.0.0). Apparecchiature elettroniche conformi alla EN 50155.',
    'tensioneNominale : V = 110\nthrCoreHazard : 1/h = 1,0·10⁻⁹',
  );
  const evc = B(
    'EVC',
    'European Vital Computer, kernel dell’ETCS di bordo: supervisione di velocità e distanza, modi e livelli (SUBSET-026 cap. 3–5), ' +
      'STM Control Function (SUBSET-035 §10), funzione di controllo ATO (SUBSET-130), funzione DMI (ERA_ERTMS_015560). ' +
      'Versioni di sistema fino alla 3.0 (SUBSET-026 §7.5.1.79, SUBSET-104).',
    'livelloSIL : SIL = 4\nversioneSistemaMax : X.Y = 3.0',
  );
  const dmi = B('DMI', 'Driver Machine Interface ETCS, una per cabina (ERA_ERTMS_015560 v4.0.0).');
  const jru = B(
    'JRU',
    'Registratore dei dati giuridici (On-board Recording Device): eventi e dati del SUBSET-027 v4.0.0; collegamento tramite rete di consist secondo SUBSET-147.',
  );
  const tiu = B(
    'TIU',
    'Train Interface Unit (SUBSET-034 v4.0.0 per le funzioni, SUBSET-119 v4.0.0 per l’interfaccia fisica: I/O, MVB, CAN, ECN). ' +
      'Controllo dei modi (SL, PS, NL, IS, AD), funzioni del treno, stato del treno, dati treno e numero di treno.',
  );
  const biu = B('BIU', 'Brake Interface Unit: comandi di freno di servizio e d’emergenza, pressione del freno e freni speciali (SUBSET-034 §2.3).');
  const odo = B(
    'Odometria',
    'Stima di posizione, velocità e intervallo di confidenza (SUBSET-026 §3.6); prestazioni nel SUBSET-041 §5.3.',
    'erroreDistanza : m = ±(5 + 5% s)\nerroreVelocita : km/h = ±2 … ±12',
  );
  const btm = B(
    'BTM',
    'Balise Transmission Module: lettura dei telegrammi Eurobalise (SUBSET-036 v4.0.0). Interfaccia K verso gli STM per le boe KER (SUBSET-101 v2.0.0).',
  );
  const ltm = B('LTM', 'Loop Transmission Module: lettura dei messaggi Euroloop nel livello 1 (SUBSET-044 v2.4.0).');
  const rtm = B(
    'Euroradio',
    'Strati di comunicazione e di sicurezza Euroradio (SUBSET-037-1 e -2 v4.0.0), adattamento a FRMCS (SUBSET-037-3), ' +
      'sicurezza end-to-end (SUBSET-146 v4.0.0) e gestione online delle chiavi (SUBSET-137 v4.0.0).',
  );
  const gsmr = B('Terminale GSM-R', 'Mobile GSM-R per i dati ETCS (A11T6001 v14.0.0, EIRENE FRS 8.1.0 e SRS 16.1.0).');
  const frmcs = B('Terminale FRMCS', 'FRMCS di bordo (TOBA FRS-7510), interfacce FRMCS FIS-7970 e FFFIS-7950 v1.0.0.');
  const stm = B(
    'STM',
    'Specific Transmission Module di un sistema nazionale di classe B (SUBSET-035 v4.0.0): Profibus con strati SUBSET-056 v3.0.0 (safe time), ' +
      'SUBSET-057 v3.1.0 (safe link) e SUBSET-058 v4.0.0 (applicazione); prestazioni nel SUBSET-059 v4.0.0. Stati: NP, PO, CO, DE, CS, HS, DA, FA.',
  );
  const stmScmt = B('STM SCMT', 'STM per il sistema nazionale italiano SCMT. Aggiungere uno STM per ogni sistema di classe B richiesto.');
  const ato = B(
    'ATO di bordo',
    'ERTMS/ATO di bordo (SUBSET-125 v1.1.0). Interfaccia con l’ETCS di bordo nel SUBSET-130 v1.0.0 (pacchetti 0–8) sugli strati del SUBSET-143; ' +
      'verso il materiale rotabile SUBSET-139; verso l’ATO di terra SUBSET-126 e SUBSET-148 via radio.',
  );
  const wheel = B('Sensore di ruota', 'Generatore di impulsi su asse per l’odometria.');
  const radar = B('Radar Doppler', 'Misura di velocità indipendente dallo slittamento delle ruote.');
  const antB = B('Antenna Eurobalise', 'Antenna sotto cassa per l’aria di trasmissione Eurobalise (SUBSET-036).');

  const cp = (w: Id, t: Id, role: string, m?: string) => addComposition(M, w, t, role, m).part;
  const pEvc = cp(ob, evc, 'evc');
  const pDmi = cp(ob, dmi, 'dmi', '2');
  const pJru = cp(ob, jru, 'jru');
  const pAto = cp(ob, ato, 'ato', '0..1');
  const pTiu = cp(ob, tiu, 'tiu');
  const pBiu = cp(ob, biu, 'biu');
  const pOdo = cp(ob, odo, 'odo');
  const pBtm = cp(ob, btm, 'btm');
  const pLtm = cp(ob, ltm, 'ltm', '0..1');
  const pRtm = cp(ob, rtm, 'rtm');
  const pGsm = cp(ob, gsmr, 'gsmr', '0..2');
  const pFrm = cp(ob, frmcs, 'frmcs', '0..1');
  const pStm = cp(ob, stm, 'stm', '1..*');
  cp(odo, wheel, 'ruota', '2');
  cp(odo, radar, 'radar');
  cp(btm, antB, 'antenna');
  rel(M, 'gen', stmScmt, stm);

  /* ---------- Interfacce (interface block) ---------- */

  const iBal = IF('Eurobalise', 'in telegramma : Telegramma (1023 o 341 bit)', 'Aria di trasmissione boa–antenna (SUBSET-036 v4.0.0).');
  const iK = IF('Interfaccia K', 'out telegrammaKER : Telegramma KER\nout idAntenna : NID_BTM', 'Lettura delle boe KER attraverso il BTM per gli STM (SUBSET-101, SUBSET-035 §10.15).');
  const iLoop = IF('Euroloop', 'in messaggioLoop : Telegramma loop', 'SUBSET-044 v2.4.0.');
  const iClB = IF('Segnale classe B', 'in informazioniTerra : Segnale nazionale', 'Informazioni dagli impianti di terra del sistema nazionale (es. SCMT).');
  const iRad = IF('Messaggi Euroradio', 'inout messaggio : Messaggio ETCS', 'Messaggi del capitolo 8 del SUBSET-026 tra EVC e strati Euroradio.');
  const iBear = IF('Trasporto radio', 'inout pacchetto : Dati radio', 'Servizio dati del terminale: A11T6001 (GSM-R), FRMCS FIS-7970 (FRMCS).');
  const iAirG = IF('Radio GSM-R', 'inout canale : GSM-R', 'Rete GSM-R (EIRENE SRS 16.1.0).');
  const iAirF = IF('Radio FRMCS', 'inout canale : FRMCS', 'Rete FRMCS (FRMCS FFFIS-7950).');
  const iStm = IF(
    'Interfaccia STM',
    'out ordineStato : Ordine di stato STM\nin statoSTM : Stato STM\nout datiTreno : Dati treno\nout odometria : Dati odometrici\n' +
      'out statoETCS : Modo e livello\nin richiestaFreno : Comando\nin tripNazionale : National Trip Procedure\n' +
      'inout datiNTC : Specific NTC Data\ninout canaliDMI : Dati DMI STM',
    'SUBSET-035 v4.0.0 (STM Control Function §10, ordini di stato §10.3.2) su Profibus con SUBSET-056, SUBSET-057 e SUBSET-058.',
  );
  const iTrn = IF(
    'Interfaccia treno',
    'in statoCabina : Stato\nin direzioneMarcia : Stato\nin integritaTreno : Stato\nin statoTrazione : Stato\n' +
      'in richiestaSleeping : Stato\nin permessoPassiveShunting : Stato\nin permessoNonLeading : Stato\nin isolamentoETCS : Stato\n' +
      'in datiTreno : Dati treno\nout taglioTrazione : Comando\nout abbassarePantografo : Comando\nout aprireInterruttore : Comando\n' +
      'out tenutaAria : Comando\nout cambioSistemaTrazione : Comando\nout limiteCorrente : A\nout latoBanchina : Informazione',
    'Funzioni del SUBSET-034 v4.0.0 §2.2–2.8; segnali e codifica nel SUBSET-119 v4.0.0.',
  );
  const iBrk = IF(
    'Comandi freno',
    'out frenoServizio : Comando\nout frenoEmergenza : Comando\nin pressioneFreno : bar\nout inibizioneFreniSpeciali : Comando\nin statoFreniSpeciali : Stato',
    'SUBSET-034 v4.0.0 §2.3.',
  );
  const iDmi = IF('Dati DMI', 'out indicazioni : Dati DMI\nin comandiMacchinista : Dati DMI', 'ERA_ERTMS_015560 v4.0.0.');
  const iJru = IF('Registrazione giuridica', 'out evento : Messaggio JRU', 'SUBSET-027 v4.0.0.');
  const iAto = IF(
    'Interfaccia ATO–ETCS',
    'in ATO_ETCS_Status : pacchetto 0\nin ATO_ETCS_DMI : pacchetto 1\nin ATO_ETCS_Data_Entry_Need : pacchetto 2\n' +
      'in ATO_ETCS_Data_Entry_Request : pacchetto 3\nin ATO_ETCS_Data_View_Values : pacchetto 4\nout ETCS_ATO_Static : pacchetto 5\n' +
      'out ETCS_ATO_Dynamic : pacchetto 6\nout ETCS_ATO_Driver_Inputs : pacchetto 7\nout ETCS_ATO_Data_Entry_Values : pacchetto 8',
    'ATO-OB / ETCS-OB FFFIS, strato applicativo (SUBSET-130 v1.0.0 §6.2). Direzioni viste dall’EVC.',
  );
  const iOdo = IF('Dati odometrici', 'out velocita : km/h\nout distanza : m\nout confidenza : m');

  /* ---------- Porte ---------- */

  const P = (owner: Id, n: string, dir: PortDirection, type: Id) => el(M, 'port', n, { owner, dir, type });
  const obBal = P(ob, 'balise', 'in', iBal);
  const obLoop = P(ob, 'loop', 'in', iLoop);
  const obGsm = P(ob, 'radioGsmr', 'inout', iAirG);
  const obFrm = P(ob, 'radioFrmcs', 'inout', iAirF);
  const obClB = P(ob, 'classeB', 'in', iClB);
  const obTrn = P(ob, 'treno', 'inout', iTrn);
  const obBrk = P(ob, 'freno', 'inout', iBrk);
  const btmAir = P(btm, 'aria', 'in', iBal);
  const btmEvc = P(btm, 'evc', 'out', iBal);
  const btmK = P(btm, 'k', 'out', iK);
  const ltmAir = P(ltm, 'aria', 'in', iLoop);
  const ltmEvc = P(ltm, 'evc', 'out', iLoop);
  const rtmEvc = P(rtm, 'evc', 'inout', iRad);
  const rtmGsm = P(rtm, 'gsmr', 'inout', iBear);
  const rtmFrm = P(rtm, 'frmcs', 'inout', iBear);
  const gsmEvr = P(gsmr, 'euroradio', 'inout', iBear);
  const gsmAir = P(gsmr, 'aria', 'inout', iAirG);
  const frmEvr = P(frmcs, 'euroradio', 'inout', iBear);
  const frmAir = P(frmcs, 'aria', 'inout', iAirF);
  const stmAir = P(stm, 'terra', 'in', iClB);
  const stmK = P(stm, 'k', 'in', iK);
  const stmEvc = P(stm, 'evc', 'inout', iStm);
  const dmiEvc = P(dmi, 'evc', 'inout', iDmi);
  const jruEvc = P(jru, 'evc', 'in', iJru);
  const atoEvc = P(ato, 'evc', 'inout', iAto);
  const tiuEvc = P(tiu, 'evc', 'inout', iTrn);
  const tiuVei = P(tiu, 'veicolo', 'inout', iTrn);
  const biuEvc = P(biu, 'evc', 'inout', iBrk);
  const biuVei = P(biu, 'veicolo', 'inout', iBrk);
  const odoEvc = P(odo, 'evc', 'out', iOdo);
  const evcRtm = P(evc, 'rtm', 'inout', iRad);
  const evcLtm = P(evc, 'ltm', 'in', iLoop);
  const evcBtm = P(evc, 'btm', 'in', iBal);
  const evcStm = P(evc, 'stm', 'inout', iStm);
  const evcDmi = P(evc, 'dmi', 'inout', iDmi);
  const evcJru = P(evc, 'jru', 'out', iJru);
  const evcAto = P(evc, 'ato', 'inout', iAto);
  const evcTiu = P(evc, 'tiu', 'inout', iTrn);
  const evcBiu = P(evc, 'biu', 'inout', iBrk);
  const evcOdo = P(evc, 'odo', 'in', iOdo);

  const C = (k: 'conn' | 'iflow', a: Id, av: Id | undefined, b: Id, bv: Id | undefined, p: { n?: string; item?: string } = {}) =>
    rel(M, k, a, b, { sv: av, tv: bv, ...p });
  // Deleghe dal bordo dell'ibd alle parti
  C('conn', obGsm, undefined, gsmAir, pGsm);
  C('conn', obFrm, undefined, frmAir, pFrm);
  C('conn', obLoop, undefined, ltmAir, pLtm);
  C('conn', obBal, undefined, btmAir, pBtm);
  C('conn', obClB, undefined, stmAir, pStm);
  C('conn', tiuVei, pTiu, obTrn, undefined);
  C('conn', biuVei, pBiu, obBrk, undefined);
  // Collegamenti interni
  C('conn', gsmEvr, pGsm, rtmGsm, pRtm);
  C('conn', frmEvr, pFrm, rtmFrm, pRtm);
  C('conn', rtmEvc, pRtm, evcRtm, pEvc);
  C('conn', ltmEvc, pLtm, evcLtm, pEvc);
  C('iflow', ltmEvc, pLtm, evcLtm, pEvc, { item: 'messaggio loop' });
  C('conn', btmEvc, pBtm, evcBtm, pEvc);
  C('iflow', btmEvc, pBtm, evcBtm, pEvc, { item: 'telegramma' });
  C('conn', btmK, pBtm, stmK, pStm, { n: 'interfaccia K' });
  C('conn', stmEvc, pStm, evcStm, pEvc, { n: 'Profibus' });
  C('conn', evcDmi, pEvc, dmiEvc, pDmi);
  C('conn', evcJru, pEvc, jruEvc, pJru);
  C('iflow', evcJru, pEvc, jruEvc, pJru, { item: 'eventi giuridici' });
  C('conn', evcAto, pEvc, atoEvc, pAto);
  C('conn', evcTiu, pEvc, tiuEvc, pTiu);
  C('conn', evcBiu, pEvc, biuEvc, pBiu);
  C('iflow', evcBiu, pEvc, biuEvc, pBiu, { item: 'comando freno d’emergenza' });
  C('conn', odoEvc, pOdo, evcOdo, pEvc);
  C('iflow', odoEvc, pOdo, evcOdo, pEvc, { item: 'velocità e posizione' });

  /* ---------- Requisiti ---------- */

  const RQ = (n: string, rid: string, text: string, vm: VerifyMethod, pri: Priority, doc?: string) =>
    el(M, 'req', n, { rid, text, vm, pri, doc });
  const R0 = RQ(
    'Requisiti del sottosistema di bordo',
    'OB',
    'Il sottosistema di bordo deve soddisfare le specifiche obbligatorie del Set of specifications #4 della TSI CCS 2023.',
    '',
    'Alta',
    'Reg. UE 2023/1695, Appendice A.',
  );
  const gFun = RQ('Funzionali', 'FUN', 'Il sottosistema di bordo deve realizzare le funzioni del SUBSET-026 v4.0.0 applicabili al bordo.', '', 'Alta');
  const gPrf = RQ('Prestazioni', 'PRF', 'Il sottosistema di bordo deve rispettare i requisiti di prestazione del SUBSET-041 v4.0.0.', '', 'Alta');
  const gIfc = RQ('Interfacce', 'IFC', 'Il sottosistema di bordo deve realizzare le interfacce dell’architettura di riferimento del SUBSET-026 §2.5.3.', '', 'Alta');
  const gSaf = RQ('Sicurezza', 'SAF', 'Il sottosistema di bordo deve rispettare gli obiettivi di sicurezza del SUBSET-091 v4.0.0.', '', 'Alta');
  const gEnv = RQ('EN 50155 e ambientali', 'ENV', 'Le apparecchiature di bordo devono essere conformi alla EN 50155 e alle norme da essa richiamate.', '', 'Alta');

  const F01 = RQ('Supervisione di velocità e distanza', 'FUN-01', 'Il sottosistema di bordo deve supervisionare velocità e distanza del treno rispetto alle curve di frenatura del SUBSET-026 §3.13.', 'Test', 'Alta');
  const F02 = RQ('Modi operativi', 'FUN-02', 'Il sottosistema di bordo deve gestire i 19 modi operativi con le transizioni e le priorità del SUBSET-026 §4.6.', 'Test', 'Alta', 'Tabella completa: Matrici → Transizioni.');
  const F03 = RQ('Livelli', 'FUN-03', 'Il sottosistema di bordo deve operare nei livelli 0, NTC, 1 e 2 con le transizioni del SUBSET-026 §5.10.', 'Test', 'Alta', 'In Baseline 4 il livello 3 è eliminato (SUBSET-026 §2.6.7).');
  const F04 = RQ('Localizzazione', 'FUN-04', 'Il sottosistema di bordo deve riferire posizione e orientamento del treno al gruppo di boe LRBG secondo il SUBSET-026 §3.6.', 'Test', 'Alta');
  const F05 = RQ('Coerenza dei dati', 'FUN-05', 'Il sottosistema di bordo deve verificare la coerenza dei dati da boe, loop e radio secondo il SUBSET-026 §3.16.', 'Test', 'Alta');
  const F06 = RQ('Avvio missione', 'FUN-06', 'Il sottosistema di bordo deve eseguire la procedura di avvio missione del SUBSET-026 §5.4.', 'Test', 'Alta');
  const F07 = RQ('Comunicazione radio', 'FUN-07', 'Il sottosistema di bordo deve gestire la sessione con l’RBC su rete GSM-R, FRMCS o entrambe secondo il SUBSET-026 §3.5.', 'Test', 'Alta');
  const F08 = RQ('Controllo degli STM', 'FUN-08', 'Il sottosistema di bordo deve comandare gli stati degli STM installati con la tabella degli ordini del SUBSET-035 §10.3.2.', 'Test', 'Alta');
  const F09 = RQ('Supervised Manoeuvre', 'FUN-09', 'Il sottosistema di bordo deve realizzare il modo Supervised Manoeuvre del SUBSET-026 §4.4.21 e §5.21.', 'Test', 'Alta', 'Modo introdotto in Baseline 4.');
  const F10 = RQ('Guida automatica', 'FUN-10', 'Il sottosistema di bordo deve consentire il modo Automatic Driving con l’ATO di bordo secondo il SUBSET-026 §4.4.16.', 'Test', 'Media', 'Modo introdotto in Baseline 4; requisiti ATO nel SUBSET-125.');
  const F11 = RQ('Versioni di sistema', 'FUN-11', 'Il sottosistema di bordo deve operare con le versioni di sistema ETCS fino alla 3.0 secondo il SUBSET-104 v4.0.0.', 'Test', 'Alta', 'Versioni 2.2, 2.3 e 3.0 introdotte con l’SRS 4.0.0 (SUBSET-026 §7.5.1.79); eccezioni nel SUBSET-153.');
  const F12 = RQ('Informazioni al macchinista', 'FUN-12', 'La DMI deve presentare le informazioni ETCS al macchinista secondo l’ERA_ERTMS_015560 v4.0.0.', 'Dimostrazione', 'Alta');
  const F13 = RQ('Registrazione giuridica', 'FUN-13', 'Il sottosistema di bordo deve registrare i dati giuridici definiti nel SUBSET-027 v4.0.0.', 'Test', 'Media');
  const F14 = RQ('Comando dei freni', 'FUN-14', 'Il sottosistema di bordo deve comandare i freni secondo il SUBSET-026 §3.14.', 'Test', 'Alta', 'Comprende la protezione dai movimenti indesiderati.');

  const P01 = RQ('Accuratezza della distanza', 'PRF-01', 'L’odometria deve misurare ogni distanza s con accuratezza non peggiore di ±(5 m + 5% di s).', 'Test', 'Alta', 'SUBSET-041 v4.0.0 §5.3.1.1.');
  const P02 = RQ('Accuratezza della velocità', 'PRF-02', 'L’odometria deve misurare la velocità con accuratezza di ±2 km/h sotto 30 km/h, crescente in modo lineare fino a ±12 km/h a 500 km/h.', 'Test', 'Alta', 'SUBSET-041 v4.0.0 §5.3.1.2.');
  const P03 = RQ('Boa e freno d’emergenza', 'PRF-03', 'Il sottosistema di bordo deve iniziare il comando di freno d’emergenza meno di 1 s dopo la ricezione di un messaggio di boa che lo richiede.', 'Test', 'Alta', 'SUBSET-041 v4.0.0 §5.2.1.1: dall’uscita dalla zona dei lobi laterali dell’ultima boa del gruppo.');
  const P04 = RQ('Aggiornamento dell’autorizzazione', 'PRF-04', 'Il sottosistema di bordo deve indicare al macchinista la nuova EOA/LOA meno di 1,5 s dopo la ricezione di una MA via radio.', 'Test', 'Alta', 'SUBSET-041 v4.0.0 §5.2.1.4.');
  const P05 = RQ('Messaggio di emergenza', 'PRF-05', 'Il sottosistema di bordo deve iniziare il comando di freno meno di 1 s dopo la ricezione di un messaggio di emergenza.', 'Test', 'Alta', 'SUBSET-041 v4.0.0 §5.2.1.6 (indicazione al macchinista: meno di 1,5 s).');
  const P06 = RQ('Età del report di posizione', 'PRF-06', 'Il sottosistema di bordo deve stimare velocità e posizione meno di 1 s prima dell’invio del report di posizione.', 'Test', 'Alta', 'SUBSET-041 v4.0.0 §5.3.1.3.');
  const P07 = RQ('Deriva dell’orologio', 'PRF-07', 'L’orologio di bordo deve avere una deriva sicura non superiore allo 0,1%.', 'Analisi', 'Alta', 'SUBSET-041 v4.0.0 §5.3.2.1.');
  const P08 = RQ('Risposta della DMI', 'PRF-08', 'La DMI deve mostrare la nuova finestra entro 2 s dall’azione del macchinista.', 'Test', 'Media', 'SUBSET-041 v4.0.0 §5.2.1.10.');

  const I01 = RQ('Eurobalise', 'IFC-01', 'Il BTM deve leggere i telegrammi Eurobalise secondo il SUBSET-036 v4.0.0.', 'Test', 'Alta');
  const I02 = RQ('Euroloop', 'IFC-02', 'L’LTM deve leggere i messaggi Euroloop secondo il SUBSET-044 v2.4.0.', 'Test', 'Media');
  const I03 = RQ('Euroradio', 'IFC-03', 'L’Euroradio deve realizzare gli strati di comunicazione e di sicurezza dei SUBSET-037-1 e SUBSET-037-2 v4.0.0.', 'Test', 'Alta');
  const I04 = RQ('Sicurezza end-to-end', 'IFC-04', 'L’Euroradio deve proteggere le comunicazioni con la sicurezza end-to-end del SUBSET-146 v4.0.0.', 'Test', 'Alta');
  const I05 = RQ('FRMCS', 'IFC-05', 'Il terminale FRMCS deve offrire il servizio dati all’Euroradio secondo il SUBSET-037-3 e la FRMCS FIS-7970 v1.0.0.', 'Test', 'Alta');
  const I06 = RQ('GSM-R', 'IFC-06', 'Il terminale GSM-R deve trasmettere i dati ETCS secondo l’A11T6001 v14.0.0.', 'Test', 'Alta');
  const I07 = RQ('Interfaccia STM', 'IFC-07', 'Il sottosistema di bordo deve comunicare con ogni STM secondo il SUBSET-035 v4.0.0 sugli strati dei SUBSET-056, 057 e 058.', 'Test', 'Alta');
  const I08 = RQ('Tempo dell’ordine DA', 'IFC-08', 'La STM Control Function deve ordinare il Failure allo STM che non riporta Data Available entro 5 s dall’ordine.', 'Test', 'Alta', 'SUBSET-035 v4.0.0 §10.3.2.4, condizione D16 (10 s per gli altri ordini, C16).');
  const I09 = RQ('Interfaccia K', 'IFC-09', 'Il BTM deve fornire agli STM i telegrammi delle boe KER secondo il SUBSET-101 v2.0.0.', 'Test', 'Media');
  const I10 = RQ('Interfaccia treno', 'IFC-10', 'Il sottosistema di bordo deve scambiare comandi e stati con il veicolo secondo i SUBSET-034 e SUBSET-119 v4.0.0.', 'Test', 'Alta');
  const I11 = RQ('Interfaccia freni', 'IFC-11', 'La BIU deve trasmettere i comandi di freno e lo stato dei freni secondo il SUBSET-034 v4.0.0 §2.3.', 'Test', 'Alta');
  const I12 = RQ('DMI', 'IFC-12', 'La DMI deve scambiare i dati con l’EVC secondo l’ERA_ERTMS_015560 v4.0.0.', 'Test', 'Media');
  const I13 = RQ('JRU', 'IFC-13', 'Il sottosistema di bordo deve inviare i dati giuridici al registratore secondo il SUBSET-027 v4.0.0.', 'Test', 'Media');
  const I14 = RQ('ATO–ETCS', 'IFC-14', 'L’EVC deve scambiare con l’ATO di bordo i pacchetti 0–8 del SUBSET-130 v1.0.0.', 'Test', 'Media');
  const I15 = RQ('Rete di consist CCS', 'IFC-15', 'Le interfacce interne del sottosistema di bordo su rete Ethernet devono rispettare il SUBSET-147 v1.0.0.', 'Ispezione', 'Media');

  const S01 = RQ('Core hazard di bordo', 'SAF-01', 'Il tasso del core hazard ETCS imputabile al bordo deve essere non superiore a 1,0·10⁻⁹ per ora.', 'Analisi', 'Alta', 'SUBSET-091 v4.0.0 §4.2.1.9, per la missione di riferimento del §10.');
  const S02 = RQ('Funzioni di bordo', 'SAF-02', 'Le funzioni di bordo (kernel, ODO, TI, DMI, BTM, Euroradio, LTM) devono rispettare un THR di 0,67·10⁻⁹ per ora.', 'Analisi', 'Alta', 'SUBSET-091 v4.0.0 §6.1, figura 3.');
  const S03 = RQ('Trasmissione', 'SAF-03', 'La quota di bordo delle funzioni di trasmissione deve rispettare un THR di 0,33·10⁻⁹ per ora.', 'Analisi', 'Alta', 'SUBSET-091 v4.0.0 §6.1, figura 3.');
  const S04 = RQ('Sicurezza dell’interfaccia treno', 'SAF-04', 'L’interfaccia treno deve rispettare i requisiti di sicurezza del SUBSET-120 v4.0.0.', 'Analisi', 'Alta');
  const S05 = RQ('Guasto rilevato', 'SAF-05', 'Il sottosistema di bordo deve passare in System Failure quando rileva un guasto che riguarda la sicurezza.', 'Test', 'Alta', 'SUBSET-026 §4.4.5 e condizione [13] del §4.6.3; condizione [84] per l’errore odometrico accumulato.');
  const S06 = RQ('Software di sicurezza', 'SAF-06', 'Il software di sicurezza del sottosistema di bordo deve essere sviluppato secondo la EN 50716 con SIL 4.', 'Ispezione', 'Alta', 'La EN 50716:2023 sostituisce la EN 50128: confermare la norma contrattuale.');
  const S07 = RQ('Ciclo di vita RAMS', 'SAF-07', 'Il sottosistema di bordo deve essere sviluppato secondo il ciclo di vita RAMS della EN 50126.', 'Ispezione', 'Alta');

  const E01 = RQ('Tensione di alimentazione', 'ENV-01', 'Le apparecchiature di bordo devono funzionare con tensione di alimentazione tra 0,7 e 1,25 volte la tensione nominale.', 'Test', 'Alta', 'EN 50155, campo continuo. Tensione nominale da allineare al veicolo.');
  const E02 = RQ('Interruzioni di alimentazione', 'ENV-02', 'Le apparecchiature di bordo devono funzionare durante interruzioni dell’alimentazione di 10 ms (classe S2 della EN 50155).', 'Test', 'Alta', 'Classe da confermare sulla specifica del veicolo.');
  const E03 = RQ('Temperatura di esercizio', 'ENV-03', 'Le apparecchiature di bordo devono funzionare nella classe di temperatura OT4 della EN 50155 (da −40 °C a +70 °C).', 'Test', 'Alta', 'Classe da concordare con il costruttore del veicolo.');
  const E04 = RQ('Vibrazioni e urti', 'ENV-04', 'Le apparecchiature montate in cassa devono superare le prove di vibrazione e urto della EN 61373 per la categoria 1.', 'Test', 'Alta', 'Classe A o B secondo la posizione di montaggio.');
  const E05 = RQ('Compatibilità elettromagnetica', 'ENV-05', 'Le apparecchiature di bordo devono rispettare i limiti di compatibilità elettromagnetica della EN 50121-3-2.', 'Test', 'Alta');
  const E06 = RQ('Comportamento al fuoco', 'ENV-06', 'I materiali delle apparecchiature di bordo devono rispettare i requisiti della EN 45545-2 per la categoria di rischio HL3.', 'Ispezione', 'Alta', 'Livello di rischio da confermare sul veicolo.');

  const groups: [Id, Id[]][] = [
    [gFun, [F01, F02, F03, F04, F05, F06, F07, F08, F09, F10, F11, F12, F13, F14]],
    [gPrf, [P01, P02, P03, P04, P05, P06, P07, P08]],
    [gIfc, [I01, I02, I03, I04, I05, I06, I07, I08, I09, I10, I11, I12, I13, I14, I15]],
    [gSaf, [S01, S02, S03, S04, S05, S06, S07]],
    [gEnv, [E01, E02, E03, E04, E05, E06]],
  ];
  for (const [g, leaves] of groups) {
    rel(M, 'contain', R0, g);
    for (const q of leaves) rel(M, 'contain', g, q);
  }

  const satisfy = (b: Id, ...qs: Id[]) => qs.forEach((q) => rel(M, 'satisfy', b, q));
  satisfy(evc, F01, F02, F03, F05, F06, F08, F09, F11, F14, P03, P04, P05, P07, I08, S05);
  satisfy(odo, F04, P01, P02, P06);
  satisfy(dmi, F12, P08, I12);
  satisfy(jru, F13, I13);
  satisfy(ato, F10, I14);
  satisfy(rtm, F07, I03, I04);
  satisfy(frmcs, I05);
  satisfy(gsmr, I06);
  satisfy(btm, I01, I09);
  satisfy(ltm, I02);
  satisfy(stm, I07);
  satisfy(tiu, I10, S04);
  satisfy(biu, I11);
  satisfy(ob, I15, S01, S02, S03, S06, S07, E01, E02, E03, E04, E05, E06);

  const TC = (n: string, doc: string, vm: VerifyMethod = 'Test') => el(M, 'test', n, { vm, doc });
  const tc076 = TC('Prove di conformità SUBSET-076', 'Specifica di prova del bordo: SUBSET-076-5-2, -6-3 e -7 v4.0.0, su banco di riferimento SUBSET-094.');
  const tc074 = TC('Prove dell’interfaccia STM', 'Casi di prova del SUBSET-074-2 v4.0.0.');
  const tc085 = TC('Prove Eurobalise e interfaccia K', 'SUBSET-085 v4.0.0 (Eurobalise) e SUBSET-102 v2.0.0 (interfaccia K).');
  const tc092 = TC('Prove Euroradio', 'SUBSET-092-1 e -2 v4.0.0: conformità e casi di prova dello strato di sicurezza.');
  const tc103 = TC('Prove Euroloop', 'SUBSET-103 v1.1.0.');
  const tcOdo = TC('Prove odometriche', 'Corse di prova con riferimento indipendente di posizione e velocità (SUBSET-041 §5.3).');
  const tcVei = TC('Prove di integrazione sul veicolo', 'Prove statiche e dinamiche dell’interfaccia treno e dei freni (SUBSET-034, SUBSET-119, SUBSET-120).');
  const tcAto = TC('Prove ATO–ETCS', 'Prove dell’interfaccia SUBSET-130 e del modo AD; specifiche di prova ATO nel SUBSET-151.');
  const tcEnv = TC('Prove di tipo EN 50155', 'Prove climatiche, di alimentazione, vibrazione (EN 61373) e compatibilità elettromagnetica (EN 50121-3-2).');
  const tcRad = TC('Prove dei terminali radio', 'Servizio dati su GSM-R (A11T6001, qualità del servizio SUBSET-093) e su FRMCS (FIS-7970, SUBSET-037-3).');
  const tcDmi = TC('Prove di DMI e JRU', 'Prove funzionali della DMI (ERA_ERTMS_015560) e dei dati registrati (SUBSET-027) sul banco di integrazione.');
  const tcSaf = TC('Dossier di sicurezza', 'Analisi dei pericoli, ripartizione dei THR e safety case secondo EN 50126 ed EN 50129.', 'Analisi');
  const verify = (t: Id, ...qs: Id[]) => qs.forEach((q) => rel(M, 'verify', t, q));
  verify(tc076, F01, F02, F03, F04, F05, F06, F07, F09, F11, F12, F13, F14, P03, P04, P05, S05);
  verify(tc074, F08, I07, I08);
  verify(tc085, I01, I09);
  verify(tc092, I03, I04);
  verify(tc103, I02);
  verify(tcOdo, P01, P02, P06, P07);
  verify(tcVei, I10, I11, S04);
  verify(tcAto, F10, I14);
  verify(tcRad, I05, I06);
  verify(tcDmi, P08, I12, I13);
  verify(tcEnv, E01, E02, E03, E04, E05);
  verify(tcSaf, S01, S02, S03);

  /* ---------- Casi d'uso ---------- */

  const aDrv = el(M, 'actor', 'Macchinista');
  const aVei = el(M, 'actor', 'Veicolo');
  const aRbc = el(M, 'actor', 'RBC');
  const aTrk = el(M, 'actor', 'Boe, loop e RIU');
  const aNat = el(M, 'actor', 'Impianti nazionali');
  const aAts = el(M, 'actor', 'ATO di terra');
  const aMnt = el(M, 'actor', 'Manutentore');
  const uSom = el(M, 'uc', 'Avviare la missione');
  const uSup = el(M, 'uc', 'Supervisionare la marcia del treno');
  const uMod = el(M, 'uc', 'Gestire modi e livelli');
  const uNtc = el(M, 'uc', 'Passare al sistema nazionale');
  const uSm = el(M, 'uc', 'Eseguire una manovra supervisionata');
  const uAto = el(M, 'uc', 'Guidare in automatico con l’ATO');
  const uJru = el(M, 'uc', 'Registrare e scaricare i dati giuridici');
  for (const [a, u] of [
    [aDrv, uSom],
    [aDrv, uSup],
    [aDrv, uMod],
    [aDrv, uSm],
    [aDrv, uAto],
    [aVei, uSom],
    [aVei, uSup],
    [aVei, uAto],
    [aRbc, uSom],
    [aRbc, uSup],
    [aRbc, uSm],
    [aTrk, uSup],
    [aNat, uNtc],
    [aAts, uAto],
    [aMnt, uJru],
  ] as const)
    rel(M, 'assoc', a, u);
  rel(M, 'extend', uNtc, uMod);
  rel(M, 'extend', uSm, uMod);

  /* ---------- Attività ---------- */

  const A = (n: string, to: Id) => {
    const a = el(M, 'action', n);
    rel(M, 'alloc', a, to);
    return a;
  };
  const cf = (a: Id, b: Id, n?: string) => rel(M, 'cflow', a, b, { n });
  const D = () => el(M, 'decision', '');

  // Supervisione: un ciclo di elaborazione (SUBSET-026 §3.13)
  const sIni = el(M, 'initial', '');
  const sFork = el(M, 'fork', '');
  const sBal = A('Leggere boe e loop', btm);
  const sRbc = A('Ricevere i messaggi dall’RBC', rtm);
  const sOdo = A('Stimare posizione e velocità', odo);
  const sJoin = el(M, 'fork', '');
  const sCurves = A('Calcolare le curve di frenatura', evc);
  const sObj = el(M, 'objnode', 'Curve di frenatura', { otype: 'EBI, SBI, W, P, I' });
  const sCmp = A('Confrontare la velocità con le curve', evc);
  const sDec = D();
  const sBrake = A('Comandare il freno', biu);
  const sWarn = A('Avvisare il macchinista', dmi);
  const sShow = A('Mostrare velocità e distanza obiettivo', dmi);
  const sMerge = D();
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
  const sNote = note('Il ciclo si ripete a ogni periodo di elaborazione dell’EVC. Curve: SUBSET-026 §3.13.9.');
  rel(M, 'anchor', sNote, sEnd);

  // Avvio missione (SUBSET-026 §5.4.3: passi S, decisioni D, azioni A)
  const mIni = el(M, 'initial', '');
  const mS1 = A('S1 Inserire o confermare il Driver-ID', dmi);
  const mD2 = D();
  const mS2 = A('S2 Inserire o confermare il livello', dmi);
  const mD3 = D();
  const mS4 = A('S3–S4 Scegliere la rete radio e attendere la registrazione', rtm);
  const mA31 = A('A31 Aprire la sessione con l’RBC', rtm);
  const mA33 = A('A33 Inviare il report di posizione di avvio', evc);
  const mM1 = D();
  const mS10 = A('S10 Scegliere dati treno, SM, SH o NL', dmi);
  const mS12 = A('S12 Inserire o confermare i dati treno', dmi);
  const mD10 = D();
  const mS11 = A('S11 Attendere la conferma dei dati treno dall’RBC', evc);
  const mM2 = D();
  const mS20 = A('S20 Selezionare Start', dmi);
  const mDl = D();
  const mS22 = A('S22 Confermare la marcia in SN', dmi);
  const mS23 = A('S23 Confermare la marcia in UN', dmi);
  const mS21 = A('S21 Chiedere l’autorizzazione al movimento', evc);
  const mDm = D();
  const mS25 = A('S25 Confermare la marcia in OS, LS o SH', dmi);
  const mS24 = A('S24 Confermare la marcia in SR', dmi);
  const mFs = A('Entrare in Full Supervision', evc);
  const mM3 = D();
  const mEnd = el(M, 'final', '');
  cf(mIni, mS1);
  cf(mS1, mD2);
  cf(mD2, mD3, '[posizione e livello validi]');
  cf(mD2, mS2, '[non validi o sconosciuti]');
  cf(mS2, mD3);
  cf(mD3, mS4, '[livello 2]');
  cf(mD3, mM1, '[livello 0, 1 o NTC]');
  cf(mS4, mA31);
  cf(mA31, mA33);
  cf(mA33, mM1);
  cf(mM1, mS10);
  cf(mS10, mS12);
  cf(mS12, mD10);
  cf(mD10, mS11, '[livello 2]');
  cf(mD10, mM2, '[livello 0, 1 o NTC]');
  cf(mS11, mM2);
  cf(mM2, mS20);
  cf(mS20, mDl);
  cf(mDl, mS22, '[livello NTC]');
  cf(mDl, mS23, '[livello 0]');
  cf(mDl, mS21, '[livello 1 o 2]');
  cf(mS21, mDm);
  cf(mDm, mS25, '[MA per OS, LS o SH]');
  cf(mDm, mS24, '[autorizzazione SR]');
  cf(mDm, mFs, '[MA per FS]');
  for (const a of [mS22, mS23, mS25, mS24, mFs]) cf(a, mM3);
  cf(mM3, mEnd);
  const mNote = note(
    'Percorso principale del §5.4.3. Omessi: rete FRMCS+GSM-R con un solo sistema (S5, D8, D9), numero di treno (S13, D12), errori di sessione (A32) e posizione non valida (A34–A40).',
  );
  rel(M, 'anchor', mNote, mA31);

  // Passaggio al livello NTC (SUBSET-026 §5.10, SUBSET-035 §10.3.2)
  const nIni = el(M, 'initial', '');
  const nAnn = A('Memorizzare l’annuncio di transizione al livello NTC X', evc);
  const nDec1 = D();
  const nHs = A('Ordinare Hot Standby allo STM X (A6)', evc);
  const nRep = A('Portarsi in Hot Standby e riportare lo stato', stm);
  const nLvl = A('Commutare al livello NTC X al confine e passare in SN', evc);
  const nDa = A('Ordinare Data Available allo STM X (A9)', evc);
  const nDec2 = D();
  const nSup = A('Supervisionare con il sistema nazionale', stm);
  const nEnd = el(M, 'final', '');
  const nMf = D();
  const nFa = A('Ordinare Failure allo STM X', evc);
  const nKo = A('Segnalare il guasto dello STM al macchinista', dmi);
  const nEnd2 = el(M, 'final', '');
  cf(nIni, nAnn);
  cf(nAnn, nDec1);
  cf(nDec1, nHs, '[STM X disponibile]');
  cf(nDec1, nMf, '[STM X non disponibile (I16)]');
  cf(nHs, nRep);
  cf(nRep, nLvl);
  cf(nLvl, nDa);
  cf(nDa, nDec2);
  cf(nDec2, nSup, '[DA entro 5 s]');
  cf(nDec2, nMf, '[nessun DA entro 5 s (D16)]');
  cf(nSup, nEnd);
  cf(nMf, nFa);
  cf(nFa, nKo);
  cf(nKo, nEnd2);
  const nNote = note('Ordini e condizioni della tabella SUBSET-035 §10.3.2.4. Passaggio in SN con la condizione [56] del SUBSET-026 §4.6.3.');
  rel(M, 'anchor', nNote, nDa);

  /* ---------- Modi operativi (SUBSET-026 v4.0.0 cap. 4) ---------- */

  const modeEntry: Partial<Record<ModeB4, { entry?: string; do?: string }>> = {
    TR: { entry: 'freno d’emergenza' },
    SF: { entry: 'freno d’emergenza' },
    FS: { do: 'supervisione completa' },
    AD: { do: 'guida dell’ATO sotto supervisione' },
    SN: { do: 'supervisione dello STM' },
    SH: { do: 'supervisione della velocità di manovra' },
    SM: { do: 'supervisione della manovra' },
  };
  const mode = {} as Record<ModeB4, Id>;
  for (const [code, name, sec] of MODES_B4)
    mode[code] = el(M, 'state', `${name} (${code})`, { ...modeEntry[code], doc: `SUBSET-026 v4.0.0 §${sec}.` });
  const cond = (c: number) => `[${c}] ${MODE_CONDITIONS_B4[c] ?? ''}`;
  for (const [a, b, cs, p] of MODE_TRANSITIONS_B4) {
    const notes = [...new Set(cs.flatMap((c) => [...(MODE_CONDITIONS_B4[c] ?? '').matchAll(/\{(\d+)\}/g)].map((x) => Number(x[1]))))];
    rel(M, 'trans', mode[a], mode[b], {
      n: `[${cs.join(', ')}]`,
      doc:
        `SUBSET-026 v4.0.0 §4.6.2, priorità p${p}. Condizioni in OR: ` +
        cs.map(cond).join(' | ') +
        (notes.length ? ' — Note: ' + notes.map((k) => `{${k}} ${MODE_NOTES_B4[k] ?? ''}`).join(' ') : ''),
    });
  }
  const qIni = el(M, 'initial', '');
  rel(M, 'trans', qIni, mode.NP);

  /* ---------- Stati dello STM (SUBSET-035 v4.0.0 §8–9) ---------- */

  const stmStates: [string, string, { entry?: string; do?: string }?][] = [
    ['NP', 'No Power'],
    ['PO', 'Power On', { entry: 'autotest' }],
    ['CO', 'Configuration'],
    ['DE', 'Data Entry', { do: 'Specific NTC Data Entry' }],
    ['CS', 'Cold Standby'],
    ['HS', 'Hot Standby', { do: 'lettura dei dati di terra' }],
    ['DA', 'Data Available', { do: 'supervisione nazionale' }],
    ['FA', 'Failure'],
  ];
  const st: Record<string, Id> = {};
  stmStates.forEach(([c, n, p], i) => (st[c] = el(M, 'state', `${n} (${c})`, { ...p, doc: `SUBSET-035 v4.0.0 §8.${i + 1}.` })));
  const STM_CONDS: Record<string, string> = {
    '1': 'STM is powered on',
    '2': 'ETCS order “Configuration”',
    '3': 'ETCS order “Data Entry”',
    '4a': 'ETCS unconditional order “Cold Standby”',
    '4b': '(ETCS conditional order “Cold Standby” has been received) AND (STM does not or no more report National Trip Procedure)',
    '6': 'ETCS order “Hot Standby”',
    '9': 'ETCS order “Data Available”',
    '15': 'STM is powered off',
    '16': 'ETCS order “Failure”',
    '17': 'The STM decides itself to go in FA state',
  };
  const stmTr = (a: string, b: string, cs: string[]) =>
    rel(M, 'trans', st[a]!, st[b]!, {
      n: `[${cs.join(', ')}]`,
      doc: 'SUBSET-035 v4.0.0 §9.2.1. Condizioni in OR: ' + cs.map((c) => `[${c}] ${STM_CONDS[c]}`).join(' | '),
    });
  stmTr('NP', 'PO', ['1']);
  stmTr('PO', 'CO', ['2']);
  stmTr('CO', 'DE', ['3']);
  for (const s of ['CO', 'DE', 'HS']) stmTr(s, 'CS', ['4a']);
  stmTr('DA', 'CS', ['4a', '4b']);
  stmTr('CS', 'HS', ['6']);
  stmTr('CS', 'DA', ['9']);
  stmTr('HS', 'DA', ['9']);
  for (const s of ['PO', 'CO', 'DE', 'CS', 'HS', 'DA']) stmTr(s, 'FA', ['16', '17']);
  for (const s of ['PO', 'CO', 'DE', 'CS', 'HS', 'DA', 'FA']) stmTr(s, 'NP', ['15']);
  const tIni = el(M, 'initial', '');
  rel(M, 'trans', tIni, st.NP!);

  /* ---------- Diagrammi ---------- */

  const dBdd = addDiagram(M, 'bdd', 'Architettura di bordo', ob, null);
  M.root = dBdd;
  const dUc = addDiagram(M, 'uc', 'Casi d’uso', ob, dBdd);
  const dReq = addDiagram(M, 'req', 'Requisiti', ob, dBdd);
  const dReqG = groups.map(([g], i) => addDiagram(M, 'req', ['Requisiti funzionali', 'Prestazioni', 'Interfacce', 'Sicurezza', 'EN 50155 e ambientali'][i]!, g, dReq));
  const dItf = addDiagram(M, 'bdd', 'Interface block', ob, dBdd);
  const dIbd = addDiagram(M, 'ibd', 'Struttura interna', ob, dBdd);
  const dSup = addDiagram(M, 'act', 'Supervisionare la marcia del treno', uSup, dUc);
  const dSom = addDiagram(M, 'act', 'Avvio missione (SUBSET-026 §5.4)', uSom, dUc);
  const dNtc = addDiagram(M, 'act', 'Passaggio al livello NTC', uNtc, dUc);
  const modeViews: [string, [ModeB4, number, number][]][] = [
    [
      'Modi: accensione, isolamento e guasto',
      [
        ['NP', 0, 0],
        ['IS', 560, -80],
        ['SB', 0, 260],
        ['SF', 560, 340],
      ],
    ],
    [
      'Modi: manovra, sleeping e non leading',
      [
        ['SL', 0, 0],
        ['SB', 440, 0],
        ['NL', 1320, 0],
        ['PS', 0, 320],
        ['SH', 440, 320],
        ['SM', 880, 320],
      ],
    ],
    [
      'Modi: supervisione completa e ATO',
      [
        ['SM', -460, 160],
        ['SB', 0, 0],
        ['FS', 460, 0],
        ['AD', 460, 320],
        ['RV', 920, 160],
      ],
    ],
    [
      'Modi: supervisione ridotta',
      [
        ['FS', 0, 160],
        ['LS', 540, 0],
        ['OS', 540, 320],
        ['SR', 1080, 320],
      ],
    ],
    [
      'Modi: Trip e Post Trip',
      [
        ['SB', 460, 0],
        ['FS', 920, 220],
        ['TR', 720, 560],
        ['PT', 200, 560],
        ['SR', 0, 220],
      ],
    ],
    [
      'Modi: livelli 0 e NTC',
      [
        ['SB', 460, 0],
        ['SN', 920, 220],
        ['TR', 720, 560],
        ['PT', 200, 560],
        ['UN', 0, 220],
      ],
    ],
  ];
  const dModes = modeViews.map(([n]) => addDiagram(M, 'stm', n, evc, dBdd));
  const dStm = addDiagram(M, 'stm', 'Stati dello STM', stm, dBdd);

  // bdd: sistema, tredici blocchi di primo livello, componenti di secondo livello
  const bddNote = note(
    'Architettura di riferimento del SUBSET-026 v4.0.0 §2.5.3 (Baseline 4). Doppio tocco su un blocco per la struttura interna; Matrici → Transizioni per la tabella dei modi.',
  );
  place(M, dBdd, bddNote, 500, 0, 340, 110);
  place(M, dBdd, ob, 1450, 0, 320);
  [evc, dmi, jru, ato, tiu, biu, odo, btm, ltm, rtm, gsmr, frmcs, stm].forEach((b, i) => place(M, dBdd, b, i * 250, 760, 220));
  place(M, dBdd, wheel, 1400, 1300, 180);
  place(M, dBdd, radar, 1600, 1300, 180);
  place(M, dBdd, antB, 1800, 1300, 180);
  place(M, dBdd, stmScmt, 3010, 1300, 200);

  // Interface block: quattro righe
  [iBal, iK, iLoop, iClB].forEach((b, i) => place(M, dItf, b, i * 330, 0, 290));
  [iRad, iBear, iAirG, iAirF].forEach((b, i) => place(M, dItf, b, i * 330, 160, 290));
  [iStm, iBrk, iDmi, iJru].forEach((b, i) => place(M, dItf, b, i * 330, 320, 290));
  [iTrn, iAto, iOdo].forEach((b, i) => place(M, dItf, b, i * 330, 520, 290));

  // ibd: terminali e moduli di trasmissione a sinistra, EVC al centro, interfacce di bordo a destra
  const ibd = M.dgs[dIbd]!;
  place(M, dIbd, pGsm, 0, 0, 200, 80);
  place(M, dIbd, pFrm, 0, 160, 200, 80);
  place(M, dIbd, pRtm, 380, 80, 200, 80);
  place(M, dIbd, pLtm, 380, 300, 200, 80);
  place(M, dIbd, pBtm, 380, 480, 200, 80);
  place(M, dIbd, pStm, 380, 680, 200, 80);
  place(M, dIbd, pEvc, 900, 0, 260, 900);
  place(M, dIbd, pDmi, 1500, 0, 200, 80);
  place(M, dIbd, pJru, 1500, 180, 200, 80);
  place(M, dIbd, pAto, 1500, 360, 200, 80);
  place(M, dIbd, pTiu, 1500, 560, 200, 80);
  place(M, dIbd, pBiu, 1500, 760, 200, 80);
  place(M, dIbd, pOdo, 930, 1020, 200, 80);
  const edge = (port: Id, x: number, y: number) => (ibd.nodes[port] = { x, y, w: 16, h: 16 });
  edge(obGsm, -320, 32);
  edge(obFrm, -320, 192);
  edge(obLoop, -320, 332);
  edge(obBal, -320, 512);
  edge(obClB, -320, 712);
  edge(obTrn, 2020, 592);
  edge(obBrk, 2020, 792);
  const pp = (port: Id, part: Id, s: PortPlacement['s'], t: number) => (ibd.pp[port + '@' + part] = { s, t });
  pp(gsmAir, pGsm, 'l', 0.5);
  pp(gsmEvr, pGsm, 'r', 0.5);
  pp(frmAir, pFrm, 'l', 0.5);
  pp(frmEvr, pFrm, 'r', 0.5);
  pp(rtmGsm, pRtm, 'l', 0.25);
  pp(rtmFrm, pRtm, 'l', 0.75);
  pp(rtmEvc, pRtm, 'r', 0.5);
  pp(ltmAir, pLtm, 'l', 0.5);
  pp(ltmEvc, pLtm, 'r', 0.5);
  pp(btmAir, pBtm, 'l', 0.5);
  pp(btmEvc, pBtm, 'r', 0.5);
  pp(btmK, pBtm, 'b', 0.5);
  pp(stmK, pStm, 't', 0.5);
  pp(stmAir, pStm, 'l', 0.5);
  pp(stmEvc, pStm, 'r', 0.5);
  pp(dmiEvc, pDmi, 'l', 0.5);
  pp(jruEvc, pJru, 'l', 0.5);
  pp(atoEvc, pAto, 'l', 0.5);
  pp(tiuEvc, pTiu, 'l', 0.5);
  pp(tiuVei, pTiu, 'r', 0.5);
  pp(biuEvc, pBiu, 'l', 0.5);
  pp(biuVei, pBiu, 'r', 0.5);
  pp(odoEvc, pOdo, 't', 0.5);
  pp(evcRtm, pEvc, 'l', 120 / 900);
  pp(evcLtm, pEvc, 'l', 340 / 900);
  pp(evcBtm, pEvc, 'l', 520 / 900);
  pp(evcStm, pEvc, 'l', 720 / 900);
  pp(evcDmi, pEvc, 'r', 40 / 900);
  pp(evcJru, pEvc, 'r', 220 / 900);
  pp(evcAto, pEvc, 'r', 400 / 900);
  pp(evcTiu, pEvc, 'r', 600 / 900);
  pp(evcBiu, pEvc, 'r', 800 / 900);
  pp(evcOdo, pEvc, 'b', 0.5);

  // Casi d'uso
  place(M, dUc, aDrv, -320, 80);
  place(M, dUc, aVei, -320, 380);
  // Le due estensioni sopra e sotto il caso esteso, così le frecce «extend» non attraversano altri casi d’uso
  [uSom, uSup, uSm, uMod, uNtc, uAto, uJru].forEach((u, i) => place(M, dUc, u, 0, i * 110, 300));
  [aRbc, aTrk, aNat, aAts, aMnt].forEach((a, i) => place(M, dUc, a, 600, i * 160));

  // Requisiti: albero e un diagramma per gruppo (foglie su una riga, test case sotto: le linee non attraversano blocchi)
  place(M, dReq, R0, 520, 0, 280);
  groups.forEach(([g], i) => place(M, dReq, g, i * 280, 300, 250));
  const tests = [tc076, tc074, tc085, tc092, tcRad, tc103, tcOdo, tcDmi, tcVei, tcAto, tcEnv, tcSaf];
  groups.forEach(([g, leaves], gi) => {
    const dg = dReqG[gi]!;
    const width = leaves.length * 260 - 30;
    place(M, dg, g, width / 2 - 140, 0, 280);
    leaves.forEach((q, i) => place(M, dg, q, i * 260, 300, 230));
    const used = tests.filter((t) => leaves.some((q) => Object.values(M.rels).some((r) => r.k === 'verify' && r.s === t && r.t === q)));
    used.forEach((t, i) => place(M, dg, t, (width - used.length * 260 + 30) / 2 + i * 260, 640, 230));
  });

  // Supervisione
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
  place(M, dSup, sNote, 400, 830, 240, 60);

  // Avvio missione: colonna principale al centro, ramo del livello 2 a destra
  place(M, dSom, mIni, 309, 0);
  place(M, dSom, mS1, 200, 50, 240);
  place(M, dSom, mD2, 303, 170);
  place(M, dSom, mS2, 560, 220, 240);
  place(M, dSom, mD3, 303, 340);
  place(M, dSom, mS4, 560, 400, 240);
  place(M, dSom, mA31, 560, 520, 240);
  place(M, dSom, mA33, 560, 640, 240);
  place(M, dSom, mM1, 303, 770);
  place(M, dSom, mS10, 200, 830, 240);
  place(M, dSom, mS12, 200, 950, 240);
  place(M, dSom, mD10, 303, 1070);
  place(M, dSom, mS11, 560, 1130, 240);
  place(M, dSom, mM2, 303, 1250);
  place(M, dSom, mS20, 200, 1310, 240);
  place(M, dSom, mDl, 303, 1430);
  place(M, dSom, mS22, -160, 1520, 240);
  place(M, dSom, mS23, 200, 1520, 240);
  place(M, dSom, mS21, 560, 1520, 240);
  place(M, dSom, mDm, 663, 1640);
  place(M, dSom, mS25, 380, 1740, 240);
  place(M, dSom, mS24, 680, 1740, 240);
  place(M, dSom, mFs, 980, 1740, 240);
  place(M, dSom, mM3, 303, 1900);
  place(M, dSom, mEnd, 307, 1980);
  place(M, dSom, mNote, 860, 400, 260, 110);

  // Passaggio al livello NTC
  place(M, dNtc, nIni, 309, 0);
  place(M, dNtc, nAnn, 180, 50, 280);
  place(M, dNtc, nDec1, 683, 170);
  place(M, dNtc, nHs, 180, 240, 280);
  place(M, dNtc, nRep, 180, 350, 280);
  place(M, dNtc, nLvl, 180, 460, 280);
  place(M, dNtc, nDa, 180, 570, 280);
  place(M, dNtc, nDec2, 303, 690);
  place(M, dNtc, nSup, 180, 770, 280);
  place(M, dNtc, nEnd, 307, 880);
  place(M, dNtc, nMf, 683, 690);
  place(M, dNtc, nFa, 560, 770, 280);
  place(M, dNtc, nKo, 560, 880, 280);
  place(M, dNtc, nEnd2, 687, 990);
  place(M, dNtc, nNote, -160, 560, 280, 80);

  // Modi operativi: viste parziali della stessa macchina a stati (le transizioni tra stati presenti compaiono da sole)
  modeViews.forEach(([, states], i) => {
    const dg = dModes[i]!;
    for (const [code, x, y] of states) place(M, dg, mode[code], x, y, 200);
  });
  place(M, dModes[0]!, qIni, -80, 21);
  const viewNote = note(
    'Vista parziale della macchina a stati dei modi: guardie = condizioni del SUBSET-026 v4.0.0 §4.6.3 (descrizione nelle proprietà della transizione). Tabella completa: Matrici → Transizioni.',
  );
  place(M, dModes[0]!, viewNote, 560, 560, 300, 100);

  // Stati dello STM
  place(M, dStm, tIni, -80, 414);
  place(M, dStm, st.NP!, 0, 400, 180);
  place(M, dStm, st.PO!, 300, 0, 180);
  place(M, dStm, st.CO!, 650, 0, 180);
  place(M, dStm, st.DE!, 1000, 0, 180);
  place(M, dStm, st.HS!, 650, 340, 180);
  place(M, dStm, st.DA!, 300, 520, 180);
  place(M, dStm, st.CS!, 1000, 520, 180);
  place(M, dStm, st.FA!, 1500, 400, 180);

  return M;
}
