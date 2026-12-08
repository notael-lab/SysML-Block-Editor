import { describe, expect, it } from 'vitest';
import { DIAGRAMS, addDiagram, createModel, exampleDroneModel, type Model } from '@sysml-studio/core';
import { getScene, viewKey } from '../src/canvas/scene';

const byName = (m: Model, k: string, n: string) => Object.values(m.els).find((e) => e.k === k && e.n === n)!;
const diagram = (m: Model, k: string, ctxName: string) =>
  Object.values(m.dgs).find((d) => d.k === k && m.els[d.ctx]?.n === ctxName)!;

describe('scena del diagramma', () => {
  it('il bdd mostra un nodo per ogni elemento posizionato, con altezza adattata ai compartimenti', () => {
    const m = exampleDroneModel();
    const sc = getScene(m, m.root);
    const d = m.dgs[m.root]!;
    for (const id of Object.keys(d.nodes)) expect(sc.views[id]).toBeDefined();
    const drone = sc.views[byName(m, 'block', 'Drone').id]!;
    expect(drone.H).toBeGreaterThan(d.nodes[drone.key]!.h);
    expect(sc.order).toHaveLength(Object.keys(d.nodes).length);
  });

  it('nel bdd compaiono solo le relazioni ammesse dal tipo di diagramma', () => {
    const m = exampleDroneModel();
    const sc = getScene(m, m.root);
    expect(sc.edges.length).toBeGreaterThan(0);
    for (const e of sc.edges) expect(DIAGRAMS.bdd.relations).toContain(m.rels[e.id]!.k);
  });

  it("nell'ibd le porte compaiono sulle parti tipizzate dal loro blocco", () => {
    const m = exampleDroneModel();
    const ibd = diagram(m, 'ibd', 'Drone');
    const sc = getScene(m, ibd.id);
    const batt = byName(m, 'part', 'batt');
    const pwr = Object.values(m.els).find((e) => e.k === 'port' && e.owner === batt.type && e.n === 'pwr')!;
    const v = sc.views[viewKey(pwr.id, batt.id)];
    expect(v).toMatchObject({ via: batt.id, pp: { s: 'r' } });
    // La porta di contesto (sul bordo dell'ibd) è un nodo proprio.
    const tlm = Object.values(m.els).find((e) => e.k === 'port' && e.owner === ibd.ctx && e.n === 'tlm')!;
    expect(sc.views[tlm.id]).toBeDefined();
    // Connettori e item flow tra porte di parti diverse sono disegnati.
    expect(sc.edges.some((e) => m.rels[e.id]!.k === 'iflow')).toBe(true);
  });

  it('un diagramma vuoto ha comunque una cornice valida', () => {
    const m = createModel();
    const id = addDiagram(m, 'req', 'Vuoto', m.dgs[m.root]!.ctx, m.root);
    const sc = getScene(m, id);
    expect(sc.order).toHaveLength(0);
    expect(sc.box.w).toBeGreaterThan(0);
    expect(sc.box.h).toBeGreaterThan(0);
  });

  it('la scena è in cache per modello e non modifica il modello', () => {
    const m = exampleDroneModel();
    const before = JSON.stringify(m);
    const a = getScene(m, m.root);
    expect(getScene(m, m.root)).toBe(a);
    expect(JSON.stringify(m)).toBe(before);
  });
});
