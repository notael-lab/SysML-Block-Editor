import { beforeEach, describe, expect, it } from 'vitest';
import type { Model } from '@sysml-studio/core';
import { getScene } from '../src/canvas/scene';
import {
  addAt,
  beginGesture,
  drill,
  endGesture,
  goToIssue,
  openDiagram,
  redo,
  relationTap,
  removeSelection,
  resetEditor,
  select,
  setField,
  setTool,
  transient,
  undo,
  useEditor,
} from '../src/store/editor';

const st = () => useEditor.getState();
const byName = (m: Model, k: string, n: string) => Object.values(m.els).find((e) => e.k === k && e.n === n)!;
/** Vista di un elemento nel diagramma aperto, come la passerebbe la tela. */
const viewOf = (id: string) => getScene(st().model, st().current).views[id]!;
const selectedId = () => {
  const s = st().sel;
  return s && 'key' in s ? s.key : null;
};

beforeEach(() => resetEditor());

describe('store dell’editor', () => {
  it('aggiunge un blocco sulla tela con una sola voce annullabile', () => {
    const n0 = Object.keys(st().model.els).length;
    addAt('block', { x: 900, y: 40 });
    const id = selectedId()!;
    expect(st().model.els[id]).toMatchObject({ k: 'block', n: expect.stringMatching(/^Blocco/) });
    expect(st().model.dgs[st().current]!.nodes[id]).toMatchObject({ x: 810, y: 0 });
    expect(st().past).toHaveLength(1);
    expect(st().tool).toEqual({ t: 'sel' });
    undo();
    expect(Object.keys(st().model.els)).toHaveLength(n0);
    redo();
    expect(st().model.els[id]).toBeDefined();
  });

  it('un gesto (trascinamento) produce una sola voce di cronologia', () => {
    const drone = byName(st().model, 'block', 'Drone').id;
    const dg = st().current;
    const x0 = st().model.dgs[dg]!.nodes[drone]!.x;
    beginGesture();
    for (const dx of [10, 20, 30])
      transient((m) => {
        m.dgs[dg]!.nodes[drone]!.x = x0 + dx;
      });
    endGesture();
    expect(st().past).toHaveLength(1);
    expect(st().model.dgs[dg]!.nodes[drone]!.x).toBe(x0 + 30);
    undo();
    expect(st().model.dgs[dg]!.nodes[drone]!.x).toBe(x0);
  });

  it('la digitazione di un nome è una sola modifica e rilancia le verifiche alla fine', () => {
    const req = byName(st().model, 'req', 'Usabilità').id;
    openDiagram(Object.values(st().model.dgs).find((d) => d.k === 'req')!.id);
    select({ el: req });
    const issues0 = st().issues;
    for (const t of ['Il', 'Il sistema deve', 'Il sistema deve configurarsi in 5 min']) setField('text', t, 'live');
    expect(st().issues).toBe(issues0);
    endGesture();
    expect(st().past).toHaveLength(1);
    expect(st().model.els[req]!.text).toBe('Il sistema deve configurarsi in 5 min');
    expect(st().issues.filter((i) => i.el === req).length).toBeLessThan(issues0.filter((i) => i.el === req).length);
  });

  it('le relazioni seguono le regole: la composizione crea la parte, il ciclo viene rifiutato', () => {
    addAt('block', { x: 900, y: 40 }, undefined, false);
    const cam = selectedId()!;
    const drone = byName(st().model, 'block', 'Drone').id;
    setTool({ t: 'rel', k: 'comp' });
    relationTap(viewOf(drone));
    relationTap(viewOf(cam));
    const sel = st().sel;
    const rel = sel && 'rel' in sel ? st().model.rels[sel.rel] : undefined;
    expect(rel).toMatchObject({ k: 'comp', s: drone, t: cam });
    expect(st().model.els[rel!.part!]).toMatchObject({ k: 'part', owner: drone, type: cam });

    const nRels = Object.keys(st().model.rels).length;
    setTool({ t: 'rel', k: 'comp' });
    relationTap(viewOf(cam));
    relationTap(viewOf(drone));
    expect(Object.keys(st().model.rels)).toHaveLength(nRels);
    expect(st().toast?.msg).toMatch(/ciclo/);
  });

  it("all'apertura dell'ibd compaiono le parti create nel bdd", () => {
    addAt('block', { x: 900, y: 40 }, undefined, false);
    const cam = selectedId()!;
    const drone = byName(st().model, 'block', 'Drone');
    setTool({ t: 'rel', k: 'comp' });
    relationTap(viewOf(drone.id));
    relationTap(viewOf(cam));
    drill(st().model.els[drone.id]!);
    const d = st().model.dgs[st().current]!;
    expect(d).toMatchObject({ k: 'ibd', ctx: drone.id });
    const part = Object.values(st().model.els).find((e) => e.k === 'part' && e.type === cam)!;
    expect(d.nodes[part.id]).toBeDefined();
  });

  it('il doppio tocco su un blocco senza livello crea il suo ibd', () => {
    addAt('block', { x: 900, y: 40 }, undefined, false);
    const id = selectedId()!;
    const nDg = Object.keys(st().model.dgs).length;
    drill(st().model.els[id]!);
    expect(Object.keys(st().model.dgs)).toHaveLength(nDg + 1);
    expect(st().model.dgs[st().current]).toMatchObject({ k: 'ibd', ctx: id });
    expect(st().toast?.msg).toMatch(/Creato nuovo livello/);
  });

  it('Canc toglie un blocco dal diagramma ma elimina una parte dal modello', () => {
    const drone = byName(st().model, 'block', 'Drone');
    select({ key: drone.id });
    removeSelection();
    expect(st().model.els[drone.id]).toBeDefined();
    expect(st().model.dgs[st().current]!.nodes[drone.id]).toBeUndefined();

    drill(drone);
    const batt = byName(st().model, 'part', 'batt');
    select({ key: batt.id });
    removeSelection();
    expect(st().model.els[batt.id]).toBeUndefined();
    expect(Object.values(st().model.rels).some((r) => r.part === batt.id)).toBe(false);
  });

  it('una segnalazione porta al diagramma che mostra l’elemento', () => {
    const issue = st().issues.find((i) => i.el && st().model.els[i.el]?.rid === 'SYS-4')!;
    expect(issue).toBeDefined();
    goToIssue(issue);
    expect(st().model.dgs[st().current]!.k).toBe('req');
    expect(selectedId()).toBe(issue.el);
  });
});
