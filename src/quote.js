/**
 * Price logic, separate from the page so it can be tested and reused on a server.
 * Money is worked out in the smallest unit (cents) to avoid rounding errors.
 */

const toCents = (n) => Math.round(Number(n) * 100);

/** Keep a number inside a field's limits and on its step. */
export function clampToField(value, field) {
  const min = field.min ?? 0;
  const max = field.max ?? Infinity;
  const step = field.step ?? 1;
  const n = Number(value);
  if (!Number.isFinite(n)) return min;
  const inside = Math.min(max, Math.max(min, n));
  const stepped = min + Math.round((inside - min) / step) * step;
  return Number(Math.min(max, stepped).toFixed(6));
}

/** Starting answers for a config. */
export function defaultAnswers(config) {
  const answers = {};
  for (const f of config.fields) {
    if (f.type === 'number') answers[f.id] = clampToField(f.value ?? f.min ?? 0, f);
    else if (f.type === 'choice') answers[f.id] = f.value ?? f.options[0].id;
    else if (f.type === 'toggle') answers[f.id] = Boolean(f.value);
  }
  return answers;
}

/** Throws a readable error when a config cannot work. */
export function checkConfig(config) {
  if (!config || !Array.isArray(config.fields)) throw new Error('Quote config needs a "fields" list.');
  const ids = new Set();
  for (const f of config.fields) {
    if (!f.id) throw new Error('Every field needs an "id".');
    if (ids.has(f.id)) throw new Error(`Two fields use the id "${f.id}".`);
    ids.add(f.id);
    if (!['number', 'choice', 'toggle'].includes(f.type)) {
      throw new Error(`Field "${f.id}" has an unknown type "${f.type}".`);
    }
    if (f.type === 'choice' && !(Array.isArray(f.options) && f.options.length)) {
      throw new Error(`Field "${f.id}" needs at least one option.`);
    }
  }
  return config;
}

/**
 * Work out a quote.
 * Order: base + fields, then multipliers, then the minimum price, then tax.
 * @returns {{lines: {label: string, amount: number}[], subtotal: number, tax: number, total: number}}
 */
export function calculateQuote(config, answers = {}) {
  checkConfig(config);
  const all = { ...defaultAnswers(config), ...answers };
  const lines = [];
  let sum = 0;
  const add = (label, cents) => {
    if (!cents) return;
    sum += cents;
    lines.push({ label, amount: cents / 100 });
  };

  add(config.baseLabel ?? 'Base price', toCents(config.base ?? 0));

  const multipliers = [];
  for (const f of config.fields) {
    let chosen = null;
    if (f.type === 'number') {
      const n = clampToField(all[f.id], f);
      const paid = Math.max(0, n - (f.included ?? 0));
      add(`${f.label} (${n})`, Math.round(paid * toCents(f.price ?? 0)));
    } else if (f.type === 'choice') {
      chosen = f.options.find((o) => o.id === all[f.id]) ?? f.options[0];
      add(chosen.label, toCents(chosen.price ?? 0));
    } else if (all[f.id]) {
      chosen = f;
      add(f.label, toCents(f.price ?? 0));
    }
    if (chosen && chosen.multiply !== undefined && chosen.multiply !== 1) multipliers.push(chosen);
  }

  for (const m of multipliers) add(m.label, Math.round(sum * (m.multiply - 1)));

  const minimum = toCents(config.minimum ?? 0);
  if (sum < minimum) add('Minimum price', minimum - sum);

  const tax = Math.round(sum * (config.taxRate ?? 0));
  return { lines, subtotal: sum / 100, tax: tax / 100, total: (sum + tax) / 100 };
}

export function formatMoney(amount, config = {}) {
  const whole = Number.isInteger(amount);
  return new Intl.NumberFormat(config.locale ?? 'en-US', {
    style: 'currency',
    currency: config.currency ?? 'USD',
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);
}
