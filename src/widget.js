import { calculateQuote, checkConfig, clampToField, defaultAnswers, formatMoney } from './quote.js';

const CSS = `
:host { display:block; --accent:#dc300e; --on-accent:#fff; --ink:#15161a; --muted:#5d6068; --line:#d9dbe0; --field:#f3f4f6; --bg:#fff;
  color:var(--ink); font:16px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif; }
:host([theme=dark]) { --ink:#f5f6f7; --muted:#a6a9b2; --line:#33363d; --field:#202329; --bg:#14161a; }
* { box-sizing:border-box; }
form { background:var(--bg); border:1px solid var(--line); border-radius:20px; padding:clamp(18px,4vw,30px); display:grid; gap:22px; }
h2 { margin:0; font-size:1.4rem; line-height:1.2; letter-spacing:-.02em; }
fieldset { border:0; margin:0; padding:0; min-width:0; }
legend,.name { padding:0; margin:0 0 8px; font-weight:600; }
.number { display:flex; justify-content:space-between; align-items:center; gap:14px; }
.number .name { margin:0; }
.hint { display:block; color:var(--muted); font-size:.9rem; font-weight:400; }
.step { display:flex; align-items:center; gap:4px; background:var(--field); border-radius:12px; padding:4px; flex:none; }
.step button { width:44px; height:44px; border:0; border-radius:9px; background:transparent; color:inherit; font-size:1.4rem; line-height:1; cursor:pointer; }
.step button:hover:not(:disabled) { background:var(--line); }
.step button:disabled { opacity:.35; cursor:default; }
.step input { width:52px; height:44px; border:0; background:transparent; color:inherit; font-family:inherit; font-size:1.1rem; font-weight:600; text-align:center; appearance:textfield; -moz-appearance:textfield; }
.step input::-webkit-inner-spin-button { display:none; }
.options { display:grid; grid-template-columns:repeat(auto-fit,minmax(130px,1fr)); gap:8px; }
.opt { position:relative; display:block; }
.opt input { position:absolute; inset:0; width:100%; height:100%; margin:0; opacity:0; cursor:pointer; }
.opt span { display:flex; align-items:center; justify-content:center; min-height:48px; padding:8px 12px; text-align:center; border-radius:12px; background:var(--field); font-weight:500; }
.opt input:checked + span { background:var(--accent); color:var(--on-accent); }
.toggle { display:flex; align-items:center; gap:12px; min-height:44px; cursor:pointer; }
.toggle input { width:22px; height:22px; accent-color:var(--accent); flex:none; margin:0; }
:focus-visible, .opt input:focus-visible + span { outline:3px solid var(--accent); outline-offset:2px; }
.sum { border-top:1px solid var(--line); padding-top:18px; }
dl { margin:0 0 14px; display:grid; grid-template-columns:1fr auto; gap:6px 16px; color:var(--muted); font-size:.95rem; }
dd { margin:0; text-align:right; font-variant-numeric:tabular-nums; }
.total { display:flex; justify-content:space-between; align-items:baseline; gap:12px; font-weight:600; }
output { font-size:2.2rem; letter-spacing:-.03em; line-height:1.1; font-variant-numeric:tabular-nums; }
.send { width:100%; min-height:52px; border:0; border-radius:14px; background:var(--accent); color:var(--on-accent); font-family:inherit; font-size:1.05rem; font-weight:600; cursor:pointer; margin-top:18px; }
.send:hover { filter:brightness(1.08); }
.note { margin:10px 0 0; color:var(--muted); font-size:.88rem; }
.error { padding:16px; border:1px solid var(--accent); border-radius:12px; }
`;

const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};

export class PriceQuote extends HTMLElement {
  #config = null;
  #answers = {};

  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
  }

  async connectedCallback() {
    if (this.#config) return;
    try {
      const inline = this.querySelector('script[type="application/json"]');
      const src = this.getAttribute('src');
      if (inline) this.config = JSON.parse(inline.textContent);
      else if (src) {
        const res = await fetch(src);
        if (!res.ok) throw new Error(`Could not load ${src} (${res.status}).`);
        this.config = await res.json();
      }
    } catch (err) {
      this.#showError(err);
    }
  }

  set config(value) {
    this.#config = checkConfig(value);
    this.#answers = defaultAnswers(value);
    this.#render();
  }

  get config() { return this.#config; }

  /** The current quote: answers, price lines and total. */
  get quote() {
    return this.#config && { answers: { ...this.#answers }, ...calculateQuote(this.#config, this.#answers) };
  }

  #showError(err) {
    const box = el('div', { className: 'error', textContent: `Price calculator: ${err.message}` });
    this.shadowRoot.replaceChildren(el('style', { textContent: CSS }), box);
  }

  #render() {
    const c = this.#config;
    const form = el('form', { noValidate: true });
    if (c.title) form.append(el('h2', { textContent: c.title }));
    for (const f of c.fields) form.append(this[`_${f.type}`](f));

    this._lines = el('dl');
    this._total = el('output');
    const sum = el('div', { className: 'sum' }, this._lines,
      el('div', { className: 'total' }, el('span', { textContent: c.totalLabel ?? 'Estimated price' }), this._total),
      el('button', { className: 'send', type: 'submit', textContent: c.button ?? 'Request this quote' }));
    if (c.note) sum.append(el('p', { className: 'note', textContent: c.note }));
    form.append(sum);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      this.dispatchEvent(new CustomEvent('quote-request', { detail: this.quote, bubbles: true, composed: true }));
    });
    this.shadowRoot.replaceChildren(el('style', { textContent: CSS }), form);
    this.#update();
  }

  _number(f) {
    const id = `q-${f.id}`;
    const input = el('input', { id, type: 'number', inputMode: 'numeric', value: this.#answers[f.id], min: f.min ?? 0, step: f.step ?? 1 });
    if (f.max !== undefined) input.max = f.max;
    const less = el('button', { type: 'button', textContent: '\u2212', ariaLabel: `Less: ${f.label}` });
    const more = el('button', { type: 'button', textContent: '+', ariaLabel: `More: ${f.label}` });
    const set = (value, write = true) => {
      const n = clampToField(value, f);
      this.#answers[f.id] = n;
      if (write) input.value = n;
      less.disabled = n <= (f.min ?? 0);
      more.disabled = n >= (f.max ?? Infinity);
      this.#update();
    };
    less.onclick = () => set(this.#answers[f.id] - (f.step ?? 1));
    more.onclick = () => set(this.#answers[f.id] + (f.step ?? 1));
    input.oninput = () => set(input.value, false);
    input.onchange = () => set(input.value);
    less.disabled = this.#answers[f.id] <= (f.min ?? 0);
    more.disabled = this.#answers[f.id] >= (f.max ?? Infinity);
    const label = el('label', { className: 'name', htmlFor: id }, f.label);
    if (f.hint) label.append(el('span', { className: 'hint', textContent: f.hint }));
    return el('div', { className: 'number' }, label, el('div', { className: 'step' }, less, input, more));
  }

  _choice(f) {
    const options = el('div', { className: 'options' }, ...f.options.map((o) => {
      const input = el('input', { type: 'radio', name: f.id, value: o.id, checked: o.id === this.#answers[f.id] });
      input.onchange = () => { this.#answers[f.id] = o.id; this.#update(); };
      return el('label', { className: 'opt' }, input, el('span', { textContent: o.label }));
    }));
    return el('fieldset', {}, el('legend', { textContent: f.label }), options);
  }

  _toggle(f) {
    const input = el('input', { type: 'checkbox', checked: this.#answers[f.id] });
    input.onchange = () => { this.#answers[f.id] = input.checked; this.#update(); };
    const text = el('span', {}, f.label);
    if (f.hint) text.append(el('span', { className: 'hint', textContent: f.hint }));
    return el('label', { className: 'toggle' }, input, text);
  }

  #update() {
    if (!this._total) return;
    const q = calculateQuote(this.#config, this.#answers);
    const rows = [...q.lines];
    if (q.tax) rows.push({ label: this.#config.taxLabel ?? 'Tax', amount: q.tax });
    this._lines.replaceChildren(...rows.flatMap((l) => [
      el('dt', { textContent: l.label }), el('dd', { textContent: formatMoney(l.amount, this.#config) }),
    ]));
    this._total.textContent = formatMoney(q.total, this.#config);
    this.dispatchEvent(new CustomEvent('quote-change', { detail: this.quote, bubbles: true, composed: true }));
  }
}

if (!customElements.get('price-quote')) customElements.define('price-quote', PriceQuote);
