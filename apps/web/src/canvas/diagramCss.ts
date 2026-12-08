/**
 * Stili della notazione: usati dalla tela e incorporati nell'SVG esportato.
 * Le variabili (--ink, --nf, …) arrivano dal tema dell'app o, nell'export, dalla radice dell'SVG.
 */
export const NOTATION_CSS = `.dia text{font:12px Inter,system-ui,sans-serif;fill:var(--ink);text-anchor:middle}
.dia .b{fill:var(--nf);stroke:var(--ns);stroke-width:1.3}.dia .b.f,.dia .f{fill:var(--ns)}.dia .nt{fill:var(--nt)}
.dia .ln{stroke:var(--ns);stroke-width:1.4;fill:none}.dia .sep{stroke:var(--ns);stroke-width:1}.dia .dsh{stroke-dasharray:3 3}
.dia .st{font-size:10.5px;fill:var(--mute)}.dia .nm{font-weight:600}.dia .cmp{font-size:11px}.dia .ct{font-size:10px;font-style:italic;fill:var(--mute)}
.dia .pg{font-size:9px;fill:var(--ns)}.dia .rk{stroke:var(--ns);stroke-width:1.3;fill:none}
.dia .fr{fill:none;stroke:var(--ns);stroke-width:1.2}.dia .fh{fill:var(--nf);stroke:var(--ns);stroke-width:1.2}.dia .ft{font:600 12px 'Space Grotesk',Inter,sans-serif;text-anchor:start}.dia .as{text-anchor:start}.dia .ae{text-anchor:end}
.dia .e .l{stroke:var(--ns);stroke-width:1.3;fill:none}.dia .e.d .l{stroke-dasharray:6 4}.dia .hit{stroke:transparent;stroke-width:16;fill:none}
.dia .lb{font-size:11px;paint-order:stroke;stroke:var(--bg);stroke-width:4px;stroke-linejoin:round}
.dia .mk{fill:var(--ns);stroke:var(--ns)}.dia .mh{fill:var(--nf);stroke:var(--ns);stroke-width:1.2}.dia .mo{fill:none;stroke:var(--ns);stroke-width:1.3}
.dia .hitbox{fill-opacity:0;stroke-opacity:0}`;

/** Stili dell'interazione (selezione, maniglie, segnali delle verifiche): solo nell'editor. */
export const UI_CSS = `.dia .sel .b,.dia .e.sel .l{stroke:var(--acct);stroke-width:2.4}.dia .sel .ln{stroke:var(--acct)}.dia .src .b{stroke:var(--acct);stroke-width:2.4;stroke-dasharray:5 3}
.dia .hd{fill:var(--acct);cursor:nwse-resize}.dia .iss{stroke:var(--nf);stroke-width:1.5}.dia .iss.err{fill:#d92d20}.dia .iss.warn{fill:#e09400}
.dia .rb{stroke:var(--acct);stroke-width:1.6;stroke-dasharray:5 4;pointer-events:none}.dia .hintt{fill:var(--mute);font-size:13px}.dia .n{cursor:grab}
.dia .e{cursor:pointer}`;
