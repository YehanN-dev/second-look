// Shared by the static page and the Node test suite. No browser APIs required.
const engine = (() => {
  const MAX_ROWS = 50000;
  const columns = ['id', 'predicted', 'actual', 'confidence'];

  // A small CSV reader that keeps quoted commas, escaped quotes and embedded newlines.
  function parseCSV(input) {
    const rows = [];
    const ids = new Set();
    let header, fields = [], value = '', quoted = false, closed = false;
    const text = input.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
    function fail(message) {
      throw new Error('Record ' + (header ? rows.length + 2 : 1) + ': ' + message);
    }
    function field() {
      fields.push(value.trim());
      if (fields.length > 4) fail('Expected exactly four columns.');
      value = '';
      closed = false;
    }
    function record() {
      if (!fields.length && !value.trim() && !closed) { value = ''; return; }
      field();
      if (!header) {
        header = fields.map(s => s.toLowerCase());
        if (!columns.every(key => header.includes(key))) fail('Use id, predicted, actual and confidence as headers.');
      } else {
        if (fields.length !== 4 || fields.some(s => !s)) fail('Every field needs a value.');
        const [id, predicted, actual, score] = columns.map(key => fields[header.indexOf(key)]);
        if (fields.some(s => s.length > 120)) fail('Keep fields within 120 characters.');
        if (ids.has(id)) fail('IDs must be unique.');
        ids.add(id);
        const confidence = Number(score);
        // String(number) uses scientific notation for very small exported scores.
        const decimal = /^(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;
        const underflow = confidence === 0 && /[1-9]/.test(score.split(/e/i, 1)[0]);
        if (!decimal.test(score) || !Number.isFinite(confidence) || confidence > 1 || underflow) {
          fail('Confidence must be a representable number between 0 and 1.');
        }
        rows.push({ id, predicted, actual, confidence });
        if (rows.length > MAX_ROWS) fail('Limit the file to 50,000 predictions.');
      }
      fields = [];
    }
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (quoted) {
        if (c !== '"') value += c;
        else if (text[i+1] === '"') { value += '"'; i++; }
        else { quoted = false; closed = true; }
      } else if (c === ',') field();
      else if (c === '\n') record();
      else if (closed || (c === '"' && value.length)) fail('Unexpected character near a quote.');
      else if (c === '"') quoted = true;
      else value += c;
    }
    if (quoted) fail('Unclosed quoted field.');
    record();
    if (!rows.length) throw new Error('Include at least one prediction below the header.');
    return rows;
  }

  function toCSV(rows) {
    function escape(value) {
      // Quoting alone does not prevent formulas when opened in a spreadsheet.
      let s = String(value);
      if (/^[\s\u0000-\u001f]*[=+\-@＝＋－＠]/u.test(s)) s = "'" + s;
      return '"' + s.replaceAll('"', '""') + '"';
    }
    return [columns.join(','), ...rows.map(row => columns.map(key => escape(row[key])).join(','))].join('\r\n');
  }

  // The UI works in whole percentage points. A tie at the cutoff stays accepted.
  function evaluate(rows, cutoff) {
    if (!Number.isInteger(cutoff) || cutoff < 0 || cutoff > 100) throw new RangeError('Invalid cutoff');
    const queue = [], classes = new Map();
    const bins = Array.from({length: 25}, () => ({correct: 0, errors: 0}));
    let errors = 0, caught = 0;
    for (const row of rows) {
      const { predicted, actual, confidence } = row;
      const error = predicted !== actual;
      const review = confidence < cutoff / 100;
      const bin = bins[Math.min(24, Math.floor(confidence * 25))];
      bin[error ? 'errors' : 'correct']++;
      if (!classes.has(predicted)) classes.set(predicted, { predicted, count: 0, reviewed: 0, errors: 0, caught: 0 });
      const group = classes.get(predicted);
      group.count++;
      if (error) { group.errors++; errors++; }
      if (review) {
        queue.push(row);
        group.reviewed++;
        if (error) { group.caught++; caught++; }
      }
    }
    const accepted = rows.length - queue.length;
    return {
      bins, queue, classes: Array.from(classes.values()), errors, caught, accepted,
      coverage: rows.length ? accepted / rows.length : null,
      accuracy: accepted ? 1 - (errors - caught) / accepted : null
    };
  }

  // Maximise the number sent for review without exceeding capacity or splitting tied scores.
  function fitBudget(rows, capacity) {
    if (!Number.isInteger(capacity) || capacity < 0 || capacity > rows.length) throw new RangeError('Invalid capacity');
    let low = 0, high = 100;
    while (low < high) {
      const mid = Math.ceil((low + high) / 2);
      let count = 0;
      for (const row of rows) if (row.confidence < mid / 100) count++;
      if (count <= capacity) low = mid;
      else high = mid - 1;
    }
    return low;
  }
  return { parseCSV, toCSV, evaluate, fitBudget };
})();
if (typeof module !== 'undefined') module.exports = engine;
