/**
 * Verifiche di coerenza del modello: regole SysML di buona formazione e linee guida INCOSE
 * per la scrittura dei requisiti e la tracciabilità.
 */
import { BINDING_TERMS, ELEMENTS, RELATIONS, VAGUE_TERMS, WEAK_TERMS } from './metamodel.js';
import { diagrams, elements, relations, stateMachines } from './model.js';
import { canRelate } from './rules.js';
import type { Element, Id, Issue, Model, RuleSet, Severity } from './types.js';

const LETTERS = 'a-zàèéìòù';
const hasWord = (text: string, w: string) => new RegExp(`(^|[^${LETTERS}])${w}([^${LETTERS}]|$)`).test(text);
const countWord = (text: string, w: string) =>
  (text.match(new RegExp(`(^|[^${LETTERS}])${w}(?=[^${LETTERS}]|$)`, 'g')) ?? []).length;

/** Termini vaghi da cercare come parola intera: «etc» non deve scattare dentro «ETCS». */
const WHOLE_WORD_TERMS = new Set(['etc', 'tbd']);

export type RequirementFinding = [Exclude<Severity, 'err'>, string];

/** Controlli di qualità sul testo di un requisito (INCOSE GtWR, sottoinsieme). */
export function checkRequirementText(el: Pick<Element, 'text'>): RequirementFinding[] {
  const t = (el.text ?? '').toLowerCase().trim();
  const out: RequirementFinding[] = [];
  if (!t) return [['warn', 'Testo del requisito mancante']];
  const binding = BINDING_TERMS.reduce((n, w) => n + countWord(t, w), 0);
  if (!binding) out.push(['warn', 'Usa la forma vincolante «deve» (shall): il requisito non esprime un obbligo']);
  if (WEAK_TERMS.some((w) => hasWord(t, w))) out.push(['warn', 'Contiene termini non vincolanti (dovrebbe, potrebbe, può)']);
  if (binding > 1 || t.includes('e/o') || t.includes('and/or'))
    out.push(['warn', 'Non singolare: più obblighi nello stesso requisito, dividilo']);
  const vague = VAGUE_TERMS.filter((v) => (WHOLE_WORD_TERMS.has(v) ? hasWord(t, v) : t.includes(v)));
  if (vague.length) out.push(['warn', 'Termini vaghi, non verificabili: ' + vague.join(', ')]);
  if (!/\d/.test(t)) out.push(['info', 'Nessun valore misurabile: aggiungi una soglia con unità di misura']);
  if (t.length > 260) out.push(['info', 'Testo lungo: punta alla concisione']);
  return out;
}

const SEVERITY_ORDER: Record<Severity, number> = { err: 0, warn: 1, info: 2 };

export function validateModel(m: Model): Issue[] {
  const issues: Issue[] = [];
  const add = (sev: Severity, rule: RuleSet, msg: string, el?: Id | null, dg?: Id) => {
    const i: Issue = { sev, rule, msg };
    if (el) i.el = el;
    if (dg) i.dg = dg;
    issues.push(i);
  };
  const rs = relations(m);
  const es = elements(m);
  const E = (id: Id | undefined) => (id ? m.els[id] : undefined);
  const nm = (id: Id | undefined) => E(id)?.n ?? '?';

  const shown = new Set<Id>();
  for (const g of diagrams(m)) for (const k of Object.keys(g.nodes)) shown.add(k);

  // Relazioni ben formate
  for (const r of rs) {
    const a = E(r.s);
    const b = E(r.t);
    if (!a || !b) {
      add('err', 'SysML', `${RELATIONS[r.k]?.label ?? r.k}: estremo mancante`);
      continue;
    }
    if (!canRelate(r.k, a, b)) add('err', 'SysML', `${RELATIONS[r.k].label} non ammessa tra ${ELEMENTS[a.k].label} e ${ELEMENTS[b.k].label}`, a.id);
  }

  // Cicli di composizione
  const children: Record<Id, Id[]> = {};
  for (const r of rs) if (r.k === 'comp') (children[r.s] ??= []).push(r.t);
  const state: Record<Id, 1 | 2> = {};
  let cycle: Id[] | null = null;
  const dfs = (n: Id, path: Id[]) => {
    state[n] = 1;
    for (const c of children[n] ?? []) {
      if (cycle) return;
      if (state[c] === 1) {
        cycle = [...path, n, c];
        return;
      }
      if (!state[c]) dfs(c, [...path, n]);
    }
    state[n] = 2;
  };
  for (const n of Object.keys(children)) if (!state[n] && !cycle) dfs(n, []);
  if (cycle) add('err', 'SysML', 'Ciclo di composizione: ' + (cycle as Id[]).map(nm).join(' → '), (cycle as Id[])[0]);

  // Elementi
  const names = new Set<string>();
  for (const e of es) {
    if (['block', 'req', 'itf', 'actor', 'uc'].includes(e.k)) {
      const key = e.k + '|' + String(e.n).trim().toLowerCase();
      if (names.has(key)) add('warn', 'SysML', `Nome duplicato per ${ELEMENTS[e.k].label}: «${e.n}»`, e.id);
      names.add(key);
    }
    if (e.k === 'part' && !E(e.type)) add('err', 'SysML', `Parte «${e.n}» senza tipo`, e.id);
    if (e.k === 'part' && !(e.cr && m.rels[e.cr])) add('err', 'SysML', `Parte «${e.n}» senza composizione nel bdd`, e.id);
    if (e.k === 'port' && !E(e.type)) add('warn', 'INCOSE', `Porta «${e.n}» di ${nm(e.owner)} senza interfaccia definita`, e.id);
    if (e.k === 'block') {
      const used = rs.some((r) => (r.k === 'comp' || r.k === 'aggr') && (r.t === e.id || r.s === e.id));
      if (!shown.has(e.id) && !used) add('info', 'SysML', `Blocco «${e.n}» non usato in alcun diagramma né composizione`, e.id);
    }
    if (e.k === 'uc') {
      const actor = rs.some((r) => r.k === 'assoc' && (r.s === e.id || r.t === e.id));
      const included = rs.some((r) => (r.k === 'include' || r.k === 'extend') && r.t === e.id);
      if (!actor && !included) add('warn', 'SysML', `Caso d’uso «${e.n}» senza attore associato`, e.id);
    }
    if (['action', 'req', 'test', 'actor', 'uc', 'state', 'itf'].includes(e.k) && !shown.has(e.id))
      add('info', 'SysML', `${ELEMENTS[e.k].label} «${e.rid || e.n}» non compare in alcun diagramma`, e.id);
  }

  // Requisiti (INCOSE)
  const rids = new Set<string>();
  for (const q of es.filter((e) => e.k === 'req')) {
    const label = q.rid || q.n;
    if (!q.rid) add('warn', 'INCOSE', `Requisito «${q.n}» senza ID univoco`, q.id);
    else {
      if (rids.has(q.rid)) add('err', 'INCOSE', `ID requisito duplicato: ${q.rid}`, q.id);
      rids.add(q.rid);
    }
    for (const [sev, msg] of checkRequirementText(q)) add(sev, 'INCOSE', `${label}: ${msg}`, q.id);
    const leaf = !rs.some((r) => r.k === 'contain' && r.s === q.id);
    if (leaf) {
      if (!rs.some((r) => (r.k === 'satisfy' || r.k === 'derive') && r.t === q.id))
        add('warn', 'INCOSE', `${label}: non soddisfatto da alcun blocco (tracciabilità)`, q.id);
      const verified = rs.some((r) => r.k === 'verify' && r.t === q.id);
      if (!verified && !q.vm) add('warn', 'INCOSE', `${label}: nessun metodo di verifica`, q.id);
      else if (q.vm === 'Test' && !verified) add('info', 'INCOSE', `${label}: verifica per Test ma nessun test case collegato`, q.id);
    }
  }

  // Connettori e item flow
  for (const r of rs.filter((x) => x.k === 'conn' || x.k === 'iflow')) {
    const a = E(r.s);
    const b = E(r.t);
    if (!a || !b) continue;
    if (a.k === 'port' && b.k === 'port') {
      const delegation = !r.sv || !r.tv;
      const da = a.dir ?? 'inout';
      const db = b.dir ?? 'inout';
      if (r.k === 'conn' && da !== 'inout' && db !== 'inout') {
        if (delegation && da !== db) add('warn', 'SysML', `Connettore di delega ${a.n} ↔ ${b.n}: le direzioni devono coincidere (${da}/${db})`, a.id);
        if (!delegation && da === db) add('warn', 'SysML', `Connettore ${a.n} ↔ ${b.n}: direzioni incompatibili (${da}/${db})`, a.id);
      }
      if (a.type && b.type && a.type !== b.type)
        add('warn', 'SysML', `Connettore ${a.n} ↔ ${b.n}: interfacce diverse (${nm(a.type)} / ${nm(b.type)})`, a.id);
    }
    for (const [port, via] of [
      [a, r.sv],
      [b, r.tv],
    ] as const) {
      const part = E(via);
      if (via && port.k === 'port' && part && part.type !== port.owner)
        add('err', 'SysML', `${RELATIONS[r.k].label}: la porta «${port.n}» non appartiene al tipo della parte «${part.n}»`, port.id);
    }
    if (r.k === 'iflow') {
      const realized = rs.some(
        (c) =>
          c.k === 'conn' &&
          ((c.s === r.s && c.t === r.t && c.sv === r.sv && c.tv === r.tv) || (c.s === r.t && c.t === r.s && c.sv === r.tv && c.tv === r.sv)),
      );
      if (!realized) add('warn', 'SysML', `Item flow «${r.item ?? ''}» senza connettore che lo realizzi`, a.id);
      if (a.k === 'port' && r.sv && a.dir === 'in') add('warn', 'SysML', `Item flow in uscita da una porta «in» (${a.n})`, a.id);
    }
  }

  // Comportamento: attività e macchine a stati
  for (const g of diagrams(m)) {
    const ids = Object.keys(g.nodes).filter((id) => m.els[id]);
    const inDg = new Set(ids);
    const nodes = ids.map((id) => m.els[id]!);
    if (g.k === 'act') {
      const flows = rs.filter((r) => (r.k === 'cflow' || r.k === 'oflow') && inDg.has(r.s) && inDg.has(r.t));
      const inc = (id: Id) => flows.filter((r) => r.t === id);
      const out = (id: Id) => flows.filter((r) => r.s === id);
      if (nodes.some((n) => n.k === 'action') && !nodes.some((n) => n.k === 'initial'))
        add('warn', 'SysML', `Attività «${g.n}» senza nodo iniziale`, null, g.id);
      for (const n of nodes) {
        const i = inc(n.id).length;
        const o = out(n.id).length;
        if (n.k === 'initial' && !o) add('warn', 'SysML', 'Nodo iniziale senza flusso uscente', n.id);
        if (n.k === 'decision') {
          if (i < 2 && o < 2) add('warn', 'SysML', 'Decisione/merge con un solo ramo', n.id);
          if (o >= 2 && out(n.id).some((r) => !r.n)) add('warn', 'SysML', 'Decisione con flussi uscenti senza guardia [ ]', n.id);
        }
        if (n.k === 'fork' && !((i === 1 && o >= 2) || (i >= 2 && o === 1)))
          add('warn', 'SysML', 'Fork/Join deve avere 1→molti o molti→1 flussi', n.id);
        if ((n.k === 'action' || n.k === 'objnode') && !i && !o) add('warn', 'SysML', `${ELEMENTS[n.k].label} «${n.n}» isolata: nessun flusso`, n.id);
        if (n.k === 'action' && !rs.some((r) => r.k === 'alloc' && r.s === n.id))
          add('info', 'INCOSE', `Azione «${n.n}» non allocata a un elemento fisico`, n.id);
      }
    }
  }

  // Macchine a stati: le viste dello stesso contesto formano una sola macchina (stato iniziale e raggiungibilità sull'unione).
  for (const sm of stateMachines(m)) {
    const inMachine = new Set(sm.nodes.map((n) => n.id));
    const inits = sm.nodes.filter((n) => n.k === 'initial');
    const name = sm.views.length === 1 ? sm.views[0]!.n : sm.ctx.n;
    if (sm.nodes.some((n) => n.k === 'state') && !inits.length)
      add('warn', 'SysML', `Macchina a stati «${name}» senza stato iniziale`, null, sm.views[0]!.id);
    const trans = rs.filter((r) => r.k === 'trans' && inMachine.has(r.s) && inMachine.has(r.t));
    const seen = new Set(inits.map((n) => n.id));
    const queue = [...seen];
    while (queue.length) {
      const c = queue.shift()!;
      for (const r of trans) if (r.s === c && !seen.has(r.t)) (seen.add(r.t), queue.push(r.t));
    }
    if (inits.length)
      for (const n of sm.nodes)
        if (n.k === 'state' && !seen.has(n.id)) add('warn', 'SysML', `Stato «${n.n}» non raggiungibile dallo stato iniziale`, n.id);
  }

  return issues.sort((a, b) => SEVERITY_ORDER[a.sev] - SEVERITY_ORDER[b.sev]);
}

export interface TraceabilitySummary {
  leafRequirements: number;
  satisfied: number;
  withVerification: number;
  actions: number;
  allocatedActions: number;
}

/** Indicatori delle matrici di tracciabilità e allocazione. */
export function traceability(m: Model): TraceabilitySummary {
  const rs = relations(m);
  const es = elements(m);
  const leaf = es.filter((q) => q.k === 'req' && !rs.some((r) => r.k === 'contain' && r.s === q.id));
  const acts = es.filter((e) => e.k === 'action');
  return {
    leafRequirements: leaf.length,
    satisfied: leaf.filter((q) => rs.some((r) => (r.k === 'satisfy' || r.k === 'derive') && r.t === q.id)).length,
    withVerification: leaf.filter((q) => q.vm || rs.some((r) => r.k === 'verify' && r.t === q.id)).length,
    actions: acts.length,
    allocatedActions: acts.filter((a) => rs.some((r) => r.k === 'alloc' && r.s === a.id)).length,
  };
}
