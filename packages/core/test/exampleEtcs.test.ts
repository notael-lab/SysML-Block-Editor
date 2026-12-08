import { describe, expect, it } from 'vitest';
import { exampleEtcsOnboardModel, parseModel, serializeModel, traceability, validateModel } from '../src/index.js';

describe('modello di riferimento ETCS di bordo', () => {
  const m = exampleEtcsOnboardModel();
  const issues = validateModel(m);

  it('non ha errori né avvisi: restano solo informazioni', () => {
    expect(issues.filter((i) => i.sev !== 'info')).toEqual([]);
  });

  it('ha tracciabilità completa: requisiti foglia soddisfatti e verificabili, azioni allocate', () => {
    const t = traceability(m);
    expect(t.leafRequirements).toBe(29);
    expect(t.satisfied).toBe(t.leafRequirements);
    expect(t.withVerification).toBe(t.leafRequirements);
    expect(t.allocatedActions).toBe(t.actions);
  });

  it('copre i 17 modi della Baseline 3 e i 7 stati dello STM', () => {
    const states = (dgName: string) => {
      const d = Object.values(m.dgs).find((g) => g.n === dgName)!;
      return Object.keys(d.nodes).filter((id) => m.els[id]?.k === 'state');
    };
    expect(states('Modi operativi')).toHaveLength(17);
    expect(states('Stati dello STM')).toHaveLength(7);
  });

  it('sopravvive a esportazione e importazione', () => {
    expect(parseModel(serializeModel(m))).toEqual(m);
  });
});
