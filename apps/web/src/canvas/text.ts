/**
 * Misura del testo stimata (larghezza media del carattere): veloce, deterministica,
 * identica in browser e nei test. Stessa euristica del prototipo.
 */

/** Tronca a `n` caratteri con i puntini. */
export const cut = (s: unknown, n: number): string => {
  const t = String(s ?? '');
  return t.length > n ? t.slice(0, Math.max(1, n - 1)) + '…' : t;
};

/** Caratteri che stanno in una larghezza `w` a 12px. */
export const charsIn = (w: number): number => Math.max(4, Math.floor(w / 6.5));

/** Va a capo per parole entro la larghezza `w`, al massimo `max` righe. */
export function wrap(s: unknown, w: number, fs = 12, max = 6): string[] {
  const per = Math.max(4, Math.floor(w / (fs * 0.56)));
  const out: string[] = [];
  let line = '';
  for (const word of String(s ?? '').split(/\s+/).filter(Boolean)) {
    if ((line ? line + ' ' : '').length + word.length > per) {
      if (line) out.push(line);
      line = word;
      while (line.length > per) {
        out.push(line.slice(0, per));
        line = line.slice(per);
      }
    } else line = line ? line + ' ' + word : word;
  }
  if (line) out.push(line);
  if (out.length > max) {
    out.length = max;
    out[max - 1] = cut(out[max - 1] + '…', per);
  }
  return out;
}

export const r1 = (v: number): number => Math.round(v * 10) / 10;
export const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
