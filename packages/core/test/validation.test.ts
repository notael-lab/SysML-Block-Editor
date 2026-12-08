import { describe, expect, it } from 'vitest';
import { addComposition, addDiagram, addElement, addRelation, checkRequirementText, createModel, exampleDroneModel, place, stateMachines, validateModel } from '../src/index.js';

describe('checkRequirementText (INCOSE)', () => {
  it('accetta un requisito vincolante, singolare e misurabile', () => {
    expect(checkRequirementText({ text: 'Il drone deve trasportare un carico utile di almeno 2 kg.' })).toEqual([]);
  });
  it('segnala testo mancante', () => {
    expect(checkRequirementText({ text: '' })).toEqual([['warn', 'Testo del requisito mancante']]);
  });
  it('segnala forma non vincolante, termini vaghi e assenza di valori', () => {
    const msgs = checkRequirementText({ text: 'Il sistema dovrebbe essere facile da usare.' }).map(([, m]) => m);
    expect(msgs.some((m) => m.includes('«deve»'))).toBe(true);
    expect(msgs.some((m) => m.includes('non vincolanti'))).toBe(true);
    expect(msgs.some((m) => m.includes('facile'))).toBe(true);
    expect(msgs.some((m) => m.includes('misurabile'))).toBe(true);
  });
  it('segnala requisiti non singolari', () => {
    const msgs = checkRequirementText({ text: 'Il drone deve volare 30 min e deve portare 2 kg.' }).map(([, m]) => m);
    expect(msgs.some((m) => m.startsWith('Non singolare'))).toBe(true);
  });
  it('non scambia ETCS per il termine vago «etc», che resta segnalato da solo', () => {
    expect(checkRequirementText({ text: 'Il bordo ETCS deve frenare entro 1 s.' })).toEqual([]);
    const msgs = checkRequirementText({ text: 'Il bordo deve gestire freni, porte etc. entro 1 s.' }).map(([, m]) => m);
    expect(msgs.some((m) => m.includes('vaghi') && m.includes('etc'))).toBe(true);
  });
  it('non confonde "deve" dentro altre parole', () => {
    const msgs = checkRequirementText({ text: 'Il drone devebbe 2 kg' }).map(([, m]) => m);
    expect(msgs.some((m) => m.includes('«deve»'))).toBe(true);
  });
});

describe('validateModel', () => {
  it('il modello di esempio non ha errori ma segnala SYS-4', () => {
    const issues = validateModel(exampleDroneModel());
    expect(issues.filter((i) => i.sev === 'err')).toEqual([]);
    expect(issues.some((i) => i.rule === 'INCOSE' && i.msg.startsWith('SYS-4'))).toBe(true);
  });
  it('ordina per gravità', () => {
    const issues = validateModel(exampleDroneModel());
    const order = { err: 0, warn: 1, info: 2 } as const;
    for (let i = 1; i < issues.length; i++) expect(order[issues[i - 1]!.sev]).toBeLessThanOrEqual(order[issues[i]!.sev]);
  });
  it('rileva i cicli di composizione', () => {
    const m = createModel();
    const a = addElement(m, 'block', 'A');
    const b = addElement(m, 'block', 'B');
    addComposition(m, a, b);
    addComposition(m, b, a);
    expect(validateModel(m).some((i) => i.sev === 'err' && i.msg.startsWith('Ciclo di composizione'))).toBe(true);
  });
  it('rileva relazioni non ammesse e ID duplicati', () => {
    const m = createModel();
    const q1 = addElement(m, 'req', 'R1', { rid: 'R-1', text: 'Il sistema deve pesare 2 kg.' });
    const q2 = addElement(m, 'req', 'R2', { rid: 'R-1', text: 'Il sistema deve durare 3 h.' });
    addRelation(m, 'satisfy', q1, q2);
    const errs = validateModel(m).filter((i) => i.sev === 'err').map((i) => i.msg);
    expect(errs).toContain('Soddisfa non ammessa tra Requisito e Requisito');
    expect(errs).toContain('ID requisito duplicato: R-1');
  });
  it('rileva stati non raggiungibili', () => {
    const m = exampleDroneModel();
    const stm = Object.values(m.dgs).find((d) => d.k === 'stm')!;
    const orphan = addElement(m, 'state', 'Manutenzione');
    stm.nodes[orphan] = { x: 0, y: 0, w: 160, h: 64 };
    expect(validateModel(m).some((i) => i.el === orphan && i.msg.includes('non raggiungibile'))).toBe(true);
  });
  it('tratta le viste stm dello stesso contesto come una sola macchina a stati', () => {
    const m = createModel();
    const blk = addElement(m, 'block', 'Controllore');
    const v1 = addDiagram(m, 'stm', 'Avvio', blk, null);
    const v2 = addDiagram(m, 'stm', 'Esercizio', blk, null);
    const ini = addElement(m, 'initial', '');
    const [a, b, c] = ['Spento', 'Pronto', 'In marcia'].map((n) => addElement(m, 'state', n));
    addRelation(m, 'trans', ini, a!);
    addRelation(m, 'trans', a!, b!);
    addRelation(m, 'trans', b!, c!);
    place(m, v1, ini, 0, 0);
    place(m, v1, a!, 100, 0);
    place(m, v1, b!, 300, 0);
    // La seconda vista non ha lo stato iniziale: «In marcia» è raggiungibile attraverso la prima.
    place(m, v2, b!, 0, 0);
    place(m, v2, c!, 300, 0);
    expect(stateMachines(m)).toHaveLength(1);
    expect(stateMachines(m)[0]!.nodes).toHaveLength(4);
    expect(validateModel(m).filter((i) => i.rule === 'SysML' && i.sev === 'warn')).toEqual([]);
    // Uno stato senza transizioni entranti resta segnalato una volta sola.
    const d = addElement(m, 'state', 'Isolato');
    place(m, v2, d, 600, 0);
    expect(validateModel(m).filter((i) => i.el === d && i.msg.includes('non raggiungibile'))).toHaveLength(1);
  });
});
