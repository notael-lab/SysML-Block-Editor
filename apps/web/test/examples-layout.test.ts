import { describe, expect, it } from 'vitest';
import { exampleDroneModel, exampleEtcsOnboardModel, type Model } from '@sysml-studio/core';
import { getScene, type NodeView } from '../src/canvas/scene';

/** Nodi che si sovrappongono (porte escluse: stanno per costruzione sul bordo di un altro nodo). */
function overlaps(m: Model): string[] {
  const out: string[] = [];
  for (const d of Object.values(m.dgs)) {
    const ns = getScene(m, d.id).order.filter((v) => v.el.k !== 'port');
    const hit = (a: NodeView, b: NodeView) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.H && b.y < a.y + a.H;
    for (let i = 0; i < ns.length; i++)
      for (let j = i + 1; j < ns.length; j++)
        if (hit(ns[i]!, ns[j]!)) out.push(`${d.n}: «${ns[i]!.el.n}» / «${ns[j]!.el.n}»`);
  }
  return out;
}

describe('impaginazione degli esempi', () => {
  it.each([
    ['drone', exampleDroneModel],
    ['ETCS', exampleEtcsOnboardModel],
  ])('nel modello %s nessun nodo copre un altro', (_, make) => {
    expect(overlaps(make())).toEqual([]);
  });
});
