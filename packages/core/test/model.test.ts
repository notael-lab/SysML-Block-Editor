import { beforeEach, describe, expect, it } from 'vitest';
import {
  addComposition,
  addElement,
  createModel,
  deleteDiagram,
  deleteElement,
  diagramPath,
  diagramsShowing,
  ensureSubDiagram,
  exampleDroneModel,
  nextRequirementId,
  parseModel,
  relationRejection,
  serializeModel,
  setIdSource,
  ModelFormatError,
} from '../src/index.js';

let n = 0;
beforeEach(() => {
  n = 0;
  setIdSource(() => String(++n));
});

describe('modello', () => {
  it('la composizione genera la parte e la cancellazione è a cascata', () => {
    const m = createModel();
    const a = addElement(m, 'block', 'A');
    const b = addElement(m, 'block', 'Batteria principale');
    const { rel, part } = addComposition(m, a, b, undefined, '2');
    expect(m.els[part]).toMatchObject({ k: 'part', n: 'batteria', owner: a, type: b, cr: rel });
    expect(m.rels[rel]).toMatchObject({ m: '2', part });
    deleteElement(m, b);
    expect(m.rels[rel]).toBeUndefined();
    expect(m.els[part]).toBeUndefined();
  });

  it('eliminare un blocco elimina porte, diagrammi di contesto e figli risalgono', () => {
    const m = exampleDroneModel();
    const drone = Object.values(m.els).find((e) => e.n === 'Drone')!;
    const ports = Object.values(m.els).filter((e) => e.k === 'port' && e.owner === drone.id);
    expect(ports.length).toBeGreaterThan(0);
    deleteElement(m, drone.id);
    for (const p of ports) expect(m.els[p.id]).toBeUndefined();
    expect(Object.values(m.dgs).some((d) => d.ctx === drone.id)).toBe(false);
    for (const d of Object.values(m.dgs)) if (d.parent) expect(m.dgs[d.parent]).toBeDefined();
  });

  it('non elimina mai il diagramma radice', () => {
    const m = createModel();
    deleteDiagram(m, m.root);
    expect(m.dgs[m.root]).toBeDefined();
  });

  it('ensureSubDiagram crea l’ibd con le parti e lo riusa', () => {
    const m = createModel();
    const sys = m.dgs[m.root]!.ctx;
    const b = addElement(m, 'block', 'Motore');
    const { part } = addComposition(m, sys, b, 'mot');
    const ibd = ensureSubDiagram(m, sys, 'ibd', m.root);
    expect(m.dgs[ibd]!.nodes[part]).toBeDefined();
    expect(ensureSubDiagram(m, sys, 'ibd', m.root)).toBe(ibd);
    expect(diagramPath(m, ibd).map((d) => d.id)).toEqual([m.root, ibd]);
  });

  it('le porte compaiono negli ibd delle parti tipizzate dal proprietario', () => {
    const m = exampleDroneModel();
    const prop = Object.values(m.els).find((e) => e.n === 'Propulsione')!;
    const pwr = Object.values(m.els).find((e) => e.k === 'port' && e.owner === prop.id && e.n === 'pwr')!;
    expect(diagramsShowing(m, pwr.id).length).toBeGreaterThanOrEqual(2);
  });

  it('nextRequirementId salta gli id usati', () => {
    const m = createModel();
    addElement(m, 'req', 'a', { rid: 'REQ-01' });
    addElement(m, 'req', 'b', { rid: 'REQ-03' });
    expect(nextRequirementId(m)).toBe('REQ-02');
  });
});

describe('regole sulle relazioni', () => {
  it('rifiuta cicli di composizione e combinazioni non ammesse', () => {
    const m = createModel();
    const a = addElement(m, 'block', 'A');
    const b = addElement(m, 'block', 'B');
    addComposition(m, a, b);
    expect(relationRejection(m, 'comp', { el: m.els[b]! }, { el: m.els[a]! })).toMatch(/ciclo/);
    const q = addElement(m, 'req', 'R');
    expect(relationRejection(m, 'satisfy', { el: m.els[q]! }, { el: m.els[a]! })).toMatch(/origine/);
    expect(relationRejection(m, 'satisfy', { el: m.els[a]! }, { el: m.els[q]! })).toBe('');
  });
  it('rifiuta flussi entranti nel nodo iniziale', () => {
    const m = createModel();
    const i = addElement(m, 'initial', '');
    const x = addElement(m, 'action', 'X');
    expect(relationRejection(m, 'cflow', { el: m.els[x]! }, { el: m.els[i]! })).toMatch(/iniziale/);
  });
});

describe('serializzazione', () => {
  it('round-trip del modello di esempio', () => {
    const m = exampleDroneModel();
    expect(parseModel(serializeModel(m))).toEqual(m);
  });
  it('rifiuta file estranei o versioni future', () => {
    expect(() => parseModel('{')).toThrow(ModelFormatError);
    expect(() => parseModel('{"format":"altro","model":{}}')).toThrow(/Formato/);
    expect(() => parseModel(JSON.stringify({ format: 'sysml-studio', version: 99, model: {} }))).toThrow(/Versione/);
    expect(() => parseModel('{"els":{}}')).toThrow(/non contiene/);
  });
});
