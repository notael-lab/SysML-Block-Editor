import { describe, expect, it } from 'vitest';
import {
  addComposition,
  addElement,
  addPort,
  addRelation,
  allocatedTo,
  canFlip,
  connect,
  createModel,
  createPart,
  defaultName,
  drillTarget,
  exampleDroneModel,
  flipRelation,
  partTypeCandidates,
  readModel,
  setAllocation,
  setPartType,
  subDiagramContext,
  toggleRelation,
  validateModel,
} from '../src/index.js';

const byName = (m: ReturnType<typeof createModel>, n: string) => Object.values(m.els).find((e) => e.n === n)!;

describe('operazioni di modifica', () => {
  it('createPart crea blocco, composizione e parte con nomi univoci', () => {
    const m = createModel();
    const sys = m.dgs[m.root]!.ctx;
    const a = createPart(m, sys);
    const b = createPart(m, sys);
    expect(m.els[a.part]).toMatchObject({ k: 'part', owner: sys, type: a.block, cr: a.rel });
    expect(m.els[a.part]!.n).not.toBe(m.els[b.part]!.n);
    expect(m.els[a.block]!.n).not.toBe(m.els[b.block]!.n);
  });

  it('defaultName non ripete un nome già usato', () => {
    const m = createModel();
    addElement(m, 'block', 'Blocco 2');
    expect(defaultName(m, 'block')).toBe('Blocco 3');
    expect(defaultName(m, 'note')).toBe('Nota');
  });

  it('addPort crea una porta inout senza tipo', () => {
    const m = createModel();
    const sys = m.dgs[m.root]!.ctx;
    const p = addPort(m, sys);
    expect(m.els[p]).toMatchObject({ k: 'port', owner: sys, dir: 'inout', type: '' });
  });

  it('connect applica le regole e genera la parte per le composizioni', () => {
    const m = createModel();
    const a = addElement(m, 'block', 'A');
    const b = addElement(m, 'block', 'B');
    const ok = connect(m, 'comp', { el: m.els[a]! }, { el: m.els[b]! });
    expect('id' in ok && m.rels[ok.id]!.part).toBeTruthy();
    const ko = connect(m, 'comp', { el: m.els[b]! }, { el: m.els[a]! });
    expect('error' in ko && ko.error).toMatch(/ciclo/);
  });

  it('setAllocation mantiene una sola allocazione per elemento', () => {
    const m = createModel();
    const act = addElement(m, 'action', 'Volare');
    const b1 = addElement(m, 'block', 'B1');
    const b2 = addElement(m, 'block', 'B2');
    setAllocation(m, act, b1);
    setAllocation(m, act, b2);
    expect(allocatedTo(m, act).map((e) => e.n)).toEqual(['B2']);
    setAllocation(m, act, '');
    expect(allocatedTo(m, act)).toEqual([]);
  });

  it('partTypeCandidates esclude i blocchi che creerebbero un ciclo', () => {
    const m = exampleDroneModel();
    const pProp = Object.values(m.els).find((e) => e.k === 'part' && e.n === 'prop')!;
    const names = partTypeCandidates(m, pProp.id).map((e) => e.n);
    expect(names).toContain('Motore');
    expect(names).not.toContain('Drone');
    expect(names).not.toContain('Sistema di consegna');
  });

  it('setPartType aggiorna la composizione e rimuove i connettori sulle vecchie porte', () => {
    const m = exampleDroneModel();
    const pProp = Object.values(m.els).find((e) => e.k === 'part' && e.n === 'prop')!;
    const before = Object.values(m.rels).filter((r) => r.sv === pProp.id || r.tv === pProp.id).length;
    expect(before).toBeGreaterThan(0);
    expect(setPartType(m, pProp.id, byName(m, 'Motore').id)).toBe(true);
    expect(m.rels[pProp.cr!]!.t).toBe(byName(m, 'Motore').id);
    expect(Object.values(m.rels).filter((r) => r.sv === pProp.id || r.tv === pProp.id)).toEqual([]);
    expect(validateModel(m).filter((i) => i.sev === 'err')).toEqual([]);
    expect(setPartType(m, pProp.id, byName(m, 'Drone').id)).toBe(false);
  });

  it('toggleRelation crea e rimuove, rifiutando le combinazioni non ammesse', () => {
    const m = createModel();
    const q = addElement(m, 'req', 'R');
    const b = addElement(m, 'block', 'B');
    expect(toggleRelation(m, 'satisfy', b, q)).toBe('added');
    expect(toggleRelation(m, 'satisfy', b, q)).toBe('removed');
    expect(toggleRelation(m, 'satisfy', q, b)).toBe('rejected');
    expect(Object.keys(m.rels)).toEqual([]);
  });

  it('flipRelation inverte solo se ammesso', () => {
    const m = createModel();
    const a = addElement(m, 'block', 'A');
    const b = addElement(m, 'block', 'B');
    const q = addElement(m, 'req', 'R');
    const assoc = addRelation(m, 'assoc', a, b);
    const sat = addRelation(m, 'satisfy', a, q);
    expect(canFlip(m, assoc)).toBe(true);
    expect(flipRelation(m, assoc)).toBe(true);
    expect(m.rels[assoc]).toMatchObject({ s: b, t: a });
    expect(canFlip(m, sat)).toBe(false);
    expect(flipRelation(m, sat)).toBe(false);
    const { rel } = addComposition(m, a, addElement(m, 'block', 'C'));
    expect(flipRelation(m, rel)).toBe(false);
  });

  it('drillTarget e subDiagramContext', () => {
    const m = exampleDroneModel();
    const part = Object.values(m.els).find((e) => e.k === 'part')!;
    expect(drillTarget(part)).toBe('ibd');
    expect(subDiagramContext(part)).toBe(part.type);
    expect(drillTarget({ ...part, type: '' })).toBeUndefined();
    expect(drillTarget(byName(m, 'Decollare'))).toBe('act');
    expect(drillTarget(Object.values(m.els).find((e) => e.k === 'port')!)).toBeUndefined();
  });
});

describe('verifiche aggiuntive', () => {
  it('segnala connettori su porte che non appartengono al tipo della parte', () => {
    const m = exampleDroneModel();
    const pBat = Object.values(m.els).find((e) => e.k === 'part' && e.n === 'batt')!;
    // ritipizzazione "a mano", senza passare da setPartType
    pBat.type = byName(m, 'Motore').id;
    expect(validateModel(m).some((i) => i.sev === 'err' && i.msg.includes('non appartiene al tipo della parte'))).toBe(true);
  });

  it('readModel accetta l’oggetto già decodificato', () => {
    const m = exampleDroneModel();
    expect(readModel({ format: 'sysml-studio', version: 1, model: m })).toEqual(m);
    expect(() => readModel(null)).toThrow(/non contiene/);
  });
});
