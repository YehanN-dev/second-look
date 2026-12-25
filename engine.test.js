const { test } = require('node:test');
const assert = require('node:assert/strict');
const { parseCSV, toCSV, evaluate, fitBudget } = require('./engine');
const fashionRun = require('./demo');

const header = 'id,predicted,actual,confidence\n';
const data = parseCSV(header + 'A,Coat,Coat,0.20\nB,Tote,Coat,0.69\nC,Tote,Tote,0.70\nD,Tote,Coat,1');

test('cutoff is strict and accepted accuracy excludes reviewed predictions', () => {
  const m = evaluate(data, 70);
  assert.deepEqual(m.queue.map(r => r.id), ['A', 'B']);
  assert.equal(m.accepted, 2);
  assert.equal(m.accuracy, 0.5);
  assert.equal(m.coverage, 0.5);
  assert.equal(m.errors, 2);
  assert.equal(m.caught, 1);
  assert.deepEqual(m.classes[1], { predicted: 'Tote', count: 3, reviewed: 1, errors: 2, caught: 1 });
});

test('empty queues, perfect scores and no accepted predictions', () => {
  assert.equal(evaluate(data, 0).queue.length, 0);
  assert.equal(evaluate(data, 100).accepted, 1);
  assert.equal(evaluate(data.slice(0, 3), 100).accuracy, null);
  assert.equal(evaluate(data.slice(0, 1), 0).errors, 0);
  assert.throws(() => evaluate(data, 100.5), RangeError);
});

test('tied scores cannot be split to fill capacity', () => {
  const tied = parseCSV(header + '1,A,B,0.4\n2,A,A,0.4\n3,B,B,0.5');
  assert.equal(fitBudget(tied, 1), 40);
  assert.equal(fitBudget(tied, 2), 50);
  assert.equal(fitBudget(tied, 3), 100);
  assert.throws(() => fitBudget(tied, -1), RangeError);
});

test('budget search matches exhaustive evaluation for all demo capacities', () => {
  const demo = fashionRun();
  const counts = Array.from({ length: 101 }, (_, t) => evaluate(demo, t).queue.length);
  for (let i = 0; i <= demo.length; i++) {
    assert.equal(fitBudget(demo, i), counts.findLastIndex(n => n <= i));
  }
});

test('the published demo remains reproducible', () => {
  const demo = fashionRun();
  assert.deepEqual(parseCSV(toCSV(demo)), demo);
  const m = evaluate(demo, 70);
  assert.deepEqual([m.accepted, m.caught, m.errors], [776, 211, 298]);
  assert.equal(fitBudget(demo, 100), 40);
  assert.equal(evaluate(demo, 40).queue.length, 99);
});

test('histogram includes both endpoints and preserves totals', () => {
  const rows = parseCSV(header + 'a,x,y,0\nb,x,x,0.04\nc,x,y,1');
  const { bins } = evaluate(rows, 70);
  assert.equal(bins[0].errors, 1);
  assert.equal(bins[1].correct, 1);
  assert.equal(bins[24].errors, 1);
  assert.equal(bins.reduce((sum,b) => sum + b.correct + b.errors, 0), 3);
});

test('CSV supports BOM, reordered columns, commas, quotes and line breaks', () => {
  const csv = '\uFEFFConfidence,Actual,Predicted,ID\r\n.2,"A, B","He said ""yes""","two\nlines"\r\n';
  const rows = parseCSV(csv);
  assert.deepEqual(rows[0], { id:'two\nlines', predicted:'He said "yes"', actual:'A, B', confidence:0.2 });
  assert.deepEqual(parseCSV(toCSV(rows)), rows);
});

test('tiny confidence scores survive queue export and reimport', () => {
  const rows = parseCSV(header + 'a,x,y,0.0000001\nb,x,x,5E-324\nc,x,y,0e+0\nd,x,y,1e0');
  assert.deepEqual(rows.map(r => r.confidence), [1e-7, Number.MIN_VALUE, 0, 1]);
  const { queue } = evaluate(rows, 40);
  assert.equal(queue.length, 3);
  assert.deepEqual(parseCSV(toCSV(queue)), queue);
});

test('rejects malformed exponents, out of range scores and underflow', () => {
  for (const score of ['1e', '1e+', '-1e-7', '1e-7x', '1.1e0', '1e999', '1e-999', '0x1']) {
    assert.throws(() => parseCSV(header + 'a,x,y,' + score), /Confidence/);
  }
});

test('rejects missing fields, blank scores, invalid values and duplicate IDs', () => {
  for (const bad of ['','1,a,a','1,a,,0.1','1,a,a,','1,a,b,1.2','1,a,a,-.4','1,a,a,NaN',
    '1,a,a,0.2\n1,b,b,0.1','1,a,"bad,0.2','1,"a"x,a,.2','1,a,b,.3,4']) {
    assert.throws(() => parseCSV(header + bad));
  }
  assert.throws(() => parseCSV('id,actual,actual,confidence\n1,a,b,0.2'));
});

test('spreadsheet formulas in imported text are escaped during export', () => {
  const rows = parseCSV(header + '=1+1,@lookup,+1,0.8');
  assert.equal(toCSV(rows).split('\n')[1], '"\'=1+1","\'@lookup","\'+1","0.8"');
});
