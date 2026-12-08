/**
 * Modello di esempio: sistema di consegna con drone (lo stesso del prototipo).
 * Contiene volutamente alcuni difetti (es. SYS-4 vago) per mostrare le verifiche.
 */
import { addComposition, addDiagram, addElement as el, addRelation as rel, place } from './model.js';
import type { Id, Model, PortDirection } from './types.js';

export function exampleDroneModel(): Model {
  const M: Model = { v: 1, name: 'Consegna con drone', els: {}, rels: {}, dgs: {}, root: '' };
  const B = (n: string, vals?: string, doc?: string) => el(M, 'block', n, { vals, doc });
  const IF = (n: string, vals: string) => el(M, 'itf', n, { vals });

  const sys = B('Sistema di consegna', undefined, 'Sistema di interesse: consegna autonoma di pacchi entro 5 km.');
  const drone = B('Drone', 'massaDecollo : kg = 6.5\nautonomia : min = 32');
  const gcs = B('Stazione di terra');
  const bat = B('Batteria', 'energia : Wh = 444\ntensione : V = 22.2');
  const prop = B('Propulsione');
  const fc = B('Controllore di volo');
  const rad = B('Radio', 'portata : km = 6');
  const mot = B('Motore', 'kv : rpm/V = 380');
  const eli = B('Elica', 'diametro : in = 15');
  const escB = B('ESC');
  const iDC = IF('Alimentazione DC', 'out tensione : V\nout corrente : A');
  const iCmd = IF('Comando motori', 'out pwm : %');
  const iTlm = IF('Telemetria', 'inout pacchetto : MAVLink');

  const cp = (w: Id, t: Id, role: string, m?: string) => addComposition(M, w, t, role, m).part;
  const pDrone = cp(sys, drone, 'drone');
  const pGcs = cp(sys, gcs, 'gcs');
  const pBat = cp(drone, bat, 'batt');
  const pProp = cp(drone, prop, 'prop');
  const pFc = cp(drone, fc, 'fc');
  const pRad = cp(drone, rad, 'radio');
  const pMot = cp(prop, mot, 'motore', '4');
  const pEli = cp(prop, eli, 'elica', '4');
  const pEsc = cp(prop, escB, 'esc', '4');

  const P = (owner: Id, n: string, dir: PortDirection, type: Id) => el(M, 'port', n, { owner, dir, type });
  const dTlm = P(drone, 'tlm', 'inout', iTlm);
  const gTlm = P(gcs, 'tlm', 'inout', iTlm);
  const bPwr = P(bat, 'pwr', 'out', iDC);
  const prPwr = P(prop, 'pwr', 'in', iDC);
  const prCmd = P(prop, 'cmd', 'in', iCmd);
  const fCmd = P(fc, 'cmd', 'out', iCmd);
  const fDl = P(fc, 'dl', 'inout', iTlm);
  const rDl = P(rad, 'dl', 'inout', iTlm);
  const rAnt = P(rad, 'ant', 'inout', iTlm);

  const C = (k: 'conn' | 'iflow', a: Id, av: Id | undefined, b: Id, bv: Id | undefined, p: { n?: string; item?: string } = {}) =>
    rel(M, k, a, b, { sv: av, tv: bv, ...p });
  C('conn', dTlm, pDrone, gTlm, pGcs, { n: 'collegamento radio' });
  C('conn', bPwr, pBat, prPwr, pProp);
  C('iflow', bPwr, pBat, prPwr, pProp, { item: 'energia' });
  C('conn', fCmd, pFc, prCmd, pProp);
  C('iflow', fCmd, pFc, prCmd, pProp, { item: 'setpoint' });
  C('conn', fDl, pFc, rDl, pRad);
  C('conn', rAnt, pRad, dTlm, undefined, { n: 'delega' });
  C('conn', prPwr, undefined, pEsc, undefined);
  C('conn', prCmd, undefined, pEsc, undefined);
  C('conn', pEsc, undefined, pMot, undefined);
  C('conn', pMot, undefined, pEli, undefined);

  const d0 = addDiagram(M, 'bdd', 'Architettura del sistema', sys, null);
  const d1 = addDiagram(M, 'ibd', 'Struttura interna', sys, d0);
  const d2 = addDiagram(M, 'ibd', 'Struttura interna', drone, d1);
  const d3 = addDiagram(M, 'ibd', 'Struttura interna', prop, d2);
  const d4 = addDiagram(M, 'bdd', 'Scomposizione', prop, d0);
  const d5 = addDiagram(M, 'req', 'Requisiti di sistema', sys, d0);
  const d6 = addDiagram(M, 'uc', 'Casi d’uso', sys, d0);

  const note = el(M, 'note', 'Doppio tocco su un blocco o su una parte per scendere di livello: ogni livello è una vista coerente dello stesso modello.');
  place(M, d0, note, -200, 0, 250, 80);
  place(M, d0, sys, 330, 0, 210);
  place(M, d0, drone, 120, 250, 220);
  place(M, d0, gcs, 580, 250, 210);
  place(M, d0, bat, -170, 560, 200);
  place(M, d0, prop, 60, 560, 200);
  place(M, d0, fc, 290, 560, 210);
  place(M, d0, rad, 530, 560, 200);
  place(M, d0, iDC, 860, 250, 190);
  place(M, d0, iCmd, 860, 370, 190);
  place(M, d0, iTlm, 860, 470, 190);

  place(M, d1, pDrone, 0, 0, 220, 130);
  place(M, d1, pGcs, 430, 0, 220, 130);
  M.dgs[d1]!.pp[dTlm + '@' + pDrone] = { s: 'r', t: 0.5 };
  M.dgs[d1]!.pp[gTlm + '@' + pGcs] = { s: 'l', t: 0.5 };

  place(M, d2, pBat, 0, 0, 190, 90);
  place(M, d2, pProp, 400, 0, 210, 100);
  place(M, d2, pRad, 0, 230, 190, 90);
  place(M, d2, pFc, 400, 230, 210, 90);
  M.dgs[d2]!.nodes[dTlm] = { x: -230, y: 267, w: 16, h: 16 };
  Object.assign(M.dgs[d2]!.pp, {
    [bPwr + '@' + pBat]: { s: 'r', t: 0.5 },
    [prPwr + '@' + pProp]: { s: 'l', t: 0.45 },
    [prCmd + '@' + pProp]: { s: 'b', t: 0.5 },
    [fCmd + '@' + pFc]: { s: 't', t: 0.5 },
    [fDl + '@' + pFc]: { s: 'l', t: 0.5 },
    [rDl + '@' + pRad]: { s: 'r', t: 0.5 },
    [rAnt + '@' + pRad]: { s: 'l', t: 0.5 },
  });

  M.dgs[d3]!.nodes[prPwr] = { x: -140, y: 22, w: 16, h: 16 };
  M.dgs[d3]!.nodes[prCmd] = { x: -140, y: 92, w: 16, h: 16 };
  place(M, d3, pEsc, 0, 20, 170, 90);
  place(M, d3, pMot, 270, 20, 180, 90);
  place(M, d3, pEli, 550, 20, 170, 90);

  place(M, d4, prop, 230, 0, 210);
  place(M, d4, escB, 0, 300, 190);
  place(M, d4, mot, 230, 300, 200);
  place(M, d4, eli, 460, 300, 190);

  const RQ = (n: string, rid: string, text: string, vm: '' | 'Test' | 'Dimostrazione' | 'Analisi', pri: 'Alta' | 'Media' | 'Bassa') =>
    el(M, 'req', n, { rid, text, vm, pri });
  const R0 = RQ('Requisiti di sistema', 'SYS', 'Il sistema di consegna deve soddisfare i requisiti di missione concordati con gli stakeholder.', '', 'Alta');
  const R1 = RQ('Carico utile', 'SYS-1', 'Il drone deve trasportare un carico utile di almeno 2 kg.', 'Test', 'Alta');
  const R2 = RQ('Autonomia', 'SYS-2', 'Il drone deve garantire un’autonomia di volo di almeno 30 minuti con un carico utile di 2 kg.', 'Test', 'Alta');
  const R3 = RQ('Portata radio', 'SYS-3', 'Il sistema deve mantenere il collegamento di telemetria fino a 5 km in linea di vista.', 'Dimostrazione', 'Media');
  const R4 = RQ('Usabilità', 'SYS-4', 'Il sistema dovrebbe essere facile da usare e veloce da configurare.', '', 'Bassa');
  const R5 = RQ('Energia della batteria', 'BAT-1', 'La batteria deve fornire almeno 400 Wh di energia utilizzabile a 25 °C.', 'Analisi', 'Alta');
  const tc = el(M, 'test', 'Prova di autonomia in volo', { vm: 'Test', doc: 'Volo stazionario con carico di 2 kg fino al 20% di carica residua.' });
  for (const r of [R1, R2, R3, R4]) rel(M, 'contain', R0, r);
  rel(M, 'derive', R5, R2);
  rel(M, 'satisfy', prop, R1);
  rel(M, 'satisfy', bat, R5);
  rel(M, 'satisfy', rad, R3);
  rel(M, 'verify', tc, R2);
  rel(M, 'verify', tc, R5);
  place(M, d5, R0, 330, 0, 240);
  place(M, d5, R1, -130, 250);
  place(M, d5, R2, 130, 250);
  place(M, d5, R3, 390, 250);
  place(M, d5, R4, 650, 250);
  place(M, d5, prop, -130, 560, 200);
  place(M, d5, R5, 130, 560);
  place(M, d5, rad, 400, 560, 200);
  place(M, d5, bat, -20, 830, 200);
  place(M, d5, tc, 260, 830, 200);

  const op = el(M, 'actor', 'Operatore');
  const cli = el(M, 'actor', 'Cliente');
  const uPlan = el(M, 'uc', 'Pianificare la missione');
  const uDel = el(M, 'uc', 'Consegnare il pacco');
  const uMon = el(M, 'uc', 'Monitorare il volo');
  rel(M, 'assoc', op, uPlan);
  rel(M, 'assoc', op, uMon);
  rel(M, 'assoc', cli, uDel);
  rel(M, 'include', uDel, uMon);
  place(M, d6, op, -230, 130);
  place(M, d6, uPlan, 0, 0);
  place(M, d6, uDel, 0, 150);
  place(M, d6, uMon, 0, 300);
  place(M, d6, cli, 320, 135);

  const cf = (a: Id, b: Id, n?: string) => rel(M, 'cflow', a, b, { n });
  const A = (n: string) => el(M, 'action', n);

  const d7 = addDiagram(M, 'act', 'Consegnare il pacco', uDel, d6);
  const ini = el(M, 'initial', '');
  const a1 = A('Decollare');
  const a2 = A('Navigare verso la destinazione');
  const dc = el(M, 'decision', '');
  const a3 = A('Rilasciare il pacco');
  const a4 = A('Rientrare alla base');
  const fi = el(M, 'final', '');
  place(M, d7, ini, 89, 0);
  place(M, d7, a1, 20, 60);
  place(M, d7, a2, 20, 160);
  place(M, d7, dc, 83, 270);
  place(M, d7, a3, 250, 340);
  place(M, d7, a4, 20, 440);
  place(M, d7, fi, 87, 560);
  cf(ini, a1);
  cf(a1, a2);
  cf(a2, dc);
  cf(dc, a3, '[vento entro i limiti]');
  cf(dc, a4, '[altrimenti]');
  cf(a3, a4);
  cf(a4, fi);
  rel(M, 'alloc', a1, prop);
  rel(M, 'alloc', a2, fc);
  rel(M, 'alloc', a4, fc);

  const d8 = addDiagram(M, 'act', 'Navigare verso la destinazione', a2, d7);
  const i2 = el(M, 'initial', '');
  const b1 = A('Acquisire la posizione GNSS');
  const b2 = A('Calcolare la rotta');
  const ob = el(M, 'objnode', 'Rotta', { otype: 'Waypoint[*]' });
  const b3 = A('Comandare i motori');
  const f2 = el(M, 'final', '');
  place(M, d8, i2, 89, 0);
  place(M, d8, b1, 20, 60);
  place(M, d8, b2, 20, 170);
  place(M, d8, ob, 250, 240);
  place(M, d8, b3, 20, 330);
  place(M, d8, f2, 87, 440);
  cf(i2, b1);
  cf(b1, b2);
  rel(M, 'oflow', b2, ob);
  rel(M, 'oflow', ob, b3);
  cf(b3, f2);
  rel(M, 'alloc', b1, fc);
  rel(M, 'alloc', b2, fc);
  rel(M, 'alloc', b3, fc);

  const d9 = addDiagram(M, 'stm', 'Stati operativi', drone, d0);
  const S = (n: string, p: { entry?: string; do?: string } = {}) => el(M, 'state', n, p);
  const si = el(M, 'initial', '');
  const s1 = S('A terra', { entry: 'autodiagnosi' });
  const s2 = S('In volo', { do: 'mantenere la quota' });
  const s3 = S('Consegna');
  const s4 = S('Rientro');
  const sf = el(M, 'final', '');
  place(M, d9, si, 0, 92);
  place(M, d9, s1, 70, 70);
  place(M, d9, s2, 420, 70);
  place(M, d9, s3, 720, 70);
  place(M, d9, s4, 420, 270);
  place(M, d9, sf, 132, 290);
  const tr = (a: Id, b: Id, n?: string) => rel(M, 'trans', a, b, { n });
  tr(si, s1);
  tr(s1, s2, 'decollo [batteria > 80%]');
  tr(s2, s3, 'arrivo');
  tr(s3, s4, 'pacco rilasciato');
  tr(s2, s4, 'emergenza');
  tr(s4, s1, 'atterraggio');
  tr(s1, sf, 'spegnimento');

  M.root = d0;
  return M;
}
