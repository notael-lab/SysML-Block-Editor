/** Layout a cassetti (pannelli laterali a scomparsa) sotto i 900px. */
export const isMobile = (): boolean => typeof matchMedia !== 'undefined' && matchMedia('(max-width:900px)').matches;
