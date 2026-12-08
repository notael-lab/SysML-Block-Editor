/** Scarica un testo come file (download del browser). */
export function download(filename: string, data: string, type: string): void {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Nome di file sicuro a partire da un titolo. */
export const fileName = (s: string): string =>
  s
    .replace(/[^\w\- àèéìòù]/gi, '')
    .trim()
    .replace(/\s+/g, '-') || 'modello';
