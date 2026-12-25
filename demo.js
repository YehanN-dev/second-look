// Fictional fashion catalogue. Seeded for reproducible demos and tests.
function fashionRun() {
  let seed = 1998;
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const pairs = [
    ['Blazer', 'Jacket'], ['Loafers', 'Trainers'], ['Trousers', 'Jeans'],
    ['Shirt', 'Blouse'], ['Tote', 'Satchel'], ['Coat', 'Cardigan']
  ];
  return Array.from({ length: 1200 }, (_, i) => {
    const pair = pairs[Math.floor(random() * pairs.length)];
    const side = random() < 0.5 ? 0 : 1;
    const hard = random() < 0.24;
    const score = hard ? 0.14 + (random() + random()) * 0.29 : 0.40 + 0.599 * Math.pow(random(), 0.39);
    const confidence = Math.round(score * 1000) / 1000;
    const correct = random() < confidence;
    return {
      id: 'YN' + String(i + 1).padStart(4, '0'),
      predicted: pair[side], actual: pair[correct ? side : 1 - side], confidence
    };
  }).sort((a, b) => a.confidence - b.confidence);
}
if (typeof module !== 'undefined') module.exports = fashionRun;
