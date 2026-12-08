import { describe, expect, it } from 'vitest';
import { MODE_TRANSITIONS_B4, MODES_B4 } from '../src/etcsB4Modes.js';
import { exampleEtcsOnboardModel, parseModel, serializeModel, stateMachines, traceability, validateModel } from '../src/index.js';

describe('modello di riferimento ETCS di bordo (Baseline 4)', () => {
  const m = exampleEtcsOnboardModel();
  const issues = validateModel(m);
  const machine = (ctxName: string) => stateMachines(m).find((s) => s.ctx.n === ctxName)!;
  const transitionsOf = (ids: Set<string>) => Object.values(m.rels).filter((r) => r.k === 'trans' && ids.has(r.s) && ids.has(r.t));

  it('non ha errori né avvisi: restano solo informazioni', () => {
    expect(issues.filter((i) => i.sev !== 'info')).toEqual([]);
  });

  it('ha tracciabilità completa: requisiti foglia soddisfatti e verificabili, azioni allocate', () => {
    const t = traceability(m);
    expect(t.leafRequirements).toBe(50);
    expect(t.satisfied).toBe(t.leafRequirements);
    expect(t.withVerification).toBe(t.leafRequirements);
    expect(t.allocatedActions).toBe(t.actions);
  });

  it('riporta i 19 modi e tutte le transizioni del SUBSET-026 v4.0.0 §4.6.2', () => {
    expect(MODES_B4).toHaveLength(19);
    const evc = machine('EVC');
    expect(evc.views.length).toBeGreaterThan(1);
    const states = evc.nodes.filter((e) => e.k === 'state');
    expect(states).toHaveLength(19);
    const ids = new Set(evc.nodes.map((e) => e.id));
    expect(transitionsOf(ids)).toHaveLength(MODE_TRANSITIONS_B4.length + 1);
    expect(MODE_TRANSITIONS_B4).toHaveLength(159);
    for (const [code] of MODES_B4) expect(states.some((s) => s.n.endsWith(`(${code})`))).toBe(true);
  });

  it('ogni transizione tra modi ha guardia e descrizione delle condizioni', () => {
    const ids = new Set(machine('EVC').nodes.filter((e) => e.k === 'state').map((e) => e.id));
    for (const r of transitionsOf(ids)) {
      expect(r.n).toMatch(/^\[\d+(, \d+)*\]$/);
      expect(r.doc).toMatch(/^SUBSET-026 v4\.0\.0 §4\.6\.2, priorità p\d+\. Condizioni in OR: \[\d+\] \S/);
    }
  });

  it('copre gli 8 stati dello STM del SUBSET-035 v4.0.0', () => {
    const s = machine('STM');
    expect(s.nodes.filter((e) => e.k === 'state')).toHaveLength(8);
    expect(transitionsOf(new Set(s.nodes.map((e) => e.id)))).toHaveLength(24);
  });

  it('sopravvive a esportazione e importazione', () => {
    expect(parseModel(serializeModel(m))).toEqual(m);
  });
});
