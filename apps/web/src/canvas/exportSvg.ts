import { NOTATION_CSS } from './diagramCss';
import type { Rect } from './geometry';
import { r1 } from './text';

/**
 * SVG autonomo del diagramma visibile, con la sola notazione (senza selezione, maniglie e segnali).
 * Usa XMLSerializer, quindi il risultato è XML valido anche con caratteri speciali nei nomi.
 */
export function exportSvg(box: Rect): string {
  const vp = document.getElementById('vp');
  if (!vp) return '';
  const g = vp.cloneNode(true) as SVGGElement;
  g.removeAttribute('transform');
  g.removeAttribute('id');
  g.querySelectorAll('.iss,.hd,.rb,.hintt').forEach((n) => n.remove());
  g.querySelectorAll('.sel,.src').forEach((n) => n.classList.remove('sel', 'src'));
  g.querySelectorAll('[data-k],[data-r],[data-h]').forEach((n) => {
    n.removeAttribute('data-k');
    n.removeAttribute('data-r');
    n.removeAttribute('data-h');
  });
  const inner = new XMLSerializer().serializeToString(g);
  const vars = 'svg{--bg:#ffffff;--ink:#0b1020;--mute:#5a6480;--nf:#ffffff;--ns:#1a2140;--nt:#fff8dc}';
  const [x, y, w, h] = [box.x - 10, box.y - 10, box.w + 20, box.h + 20].map(r1) as [number, number, number, number];
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${w} ${h}" width="${Math.round(w)}" height="${Math.round(h)}">` +
    `<style>${vars}${NOTATION_CSS}</style><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#fff"/>${inner}</svg>`
  );
}
