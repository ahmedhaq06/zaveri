import test from 'node:test';
import assert from 'node:assert/strict';
import { PRODUCTS, STARTER_TABLE } from '../../src/data.js';
import { SLOT_LABELS, tableScaleSvg } from '../../src/art.js';
import { getProduct, getStones, scaleTable } from '../../src/lib.js';

const STONES = getStones(PRODUCTS);
const byId = (id) => {
  const product = getProduct(PRODUCTS, id);
  assert.ok(product, `fixture ${id} should exist`);
  return product;
};
const starterStones = STARTER_TABLE.map(byId);

/**
 * Reads the numeric value of an attribute from a markup fragment.
 *
 * @param {string} markup - SVG markup.
 * @param {string} pattern - Regular expression whose first group is the value.
 * @returns {number} Parsed value.
 */
function numberOf(markup, pattern) {
  const match = markup.match(pattern);
  assert.ok(match, `expected to find ${pattern}`);
  return Number(match[1]);
}

test('slot labels are the three table letters in order', () => {
  assert.deepEqual([...SLOT_LABELS], ['A', 'B', 'C']);
});

test('tableScaleSvg returns a labelled svg at the fixed viewBox', () => {
  const { svg, label } = tableScaleSvg(starterStones, { targetPx: 236, patternId: 'unit-scale' });
  assert.match(svg, /^<svg class="table-scale" viewBox="0 0 900 348"/);
  assert.match(svg, /role="img"/);
  assert.match(svg, /aria-labelledby="unit-scale-title"/);
  assert.match(svg, /<title id="unit-scale-title">Loose stones drawn to one scale\. A: The 1\.21/);
  assert.match(svg, /<\/svg>$/);
  assert.match(
    label,
    /^Loose stones drawn to one scale\. A: The 1\.21, round brilliant, 6\.86 by 6\.82 millimetres, 1\.21 carats; B: The 1\.02 Oval/,
  );
  assert.match(label, /B: The 1\.02 Oval/);
  assert.match(label, /C: The 0\.74 Emerald/);
  assert.doesNotMatch(svg, /<script/i);
  assert.doesNotMatch(svg, /on[a-z]+="/i);
});

test('stones are drawn at true relative scale inside the drawing', () => {
  const { svg } = tableScaleSvg(starterStones, { targetPx: 236, patternId: 'unit-scale' });
  const model = scaleTable(starterStones, 236);
  const segments = svg.split('<g data-stone-id=').slice(1);
  assert.equal(segments.length, 3);
  const shapes = ['round', 'oval', 'emerald'];
  segments.forEach((segment, index) => {
    const shape = model.shapes[index];
    assert.equal(shape.shapeKey, shapes[index]);
    assert.match(segment, new RegExp(`data-stone-shape="${shapes[index]}"`));
    assert.equal(numberOf(segment, /data-width-mm="([\d.]+)"/), Number(shape.widthMm.toFixed(2)));
    assert.ok(
      Math.abs(numberOf(segment, /data-width-px="([\d.]+)"/) - shape.widthPx) < 0.01,
      'width attribute should match the shared scale',
    );
  });
  // The 1.21 round and 1.02 oval both set the maximum length; the 0.74 emerald is shorter.
  assert.ok(model.shapes[0].widthPx > model.shapes[2].widthPx);
  assert.ok(model.shapes[1].heightPx < model.shapes[1].widthPx, 'oval should be taller than wide');
  assert.match(segments[0], /<circle cx="150"/);
  assert.match(segments[1], /<ellipse cx="450"/);
  assert.match(segments[2], /<polygon points="[^"]+" \/>/);
});

test('SVG text carries the measurements, carat weight and shape for each stone', () => {
  const { svg } = tableScaleSvg(starterStones, { targetPx: 236 });
  assert.match(svg, /6\.86 × 6\.82 mm/);
  assert.match(svg, /7\.34 × 5\.27 mm/);
  assert.match(svg, /6\.44 × 4\.71 mm/);
  assert.match(svg, /1\.21 ct · Round brilliant/);
  assert.match(svg, /1\.02 ct · Oval brilliant/);
  assert.match(svg, /0\.74 ct · Emerald cut/);
});

test('slot centres and the shared baseline are where the stylesheet expects them', () => {
  const { svg } = tableScaleSvg(starterStones, { targetPx: 236 });
  assert.match(svg, /<text x="150" y="309" text-anchor="middle" class="ts-name">The 1\.21<\/text>/);
  assert.match(
    svg,
    /<text x="450" y="309" text-anchor="middle" class="ts-name">The 1\.02 Oval<\/text>/,
  );
  assert.match(
    svg,
    /<text x="750" y="309" text-anchor="middle" class="ts-name">The 0\.74 Emerald<\/text>/,
  );
  assert.match(
    svg,
    /<line x1="20" y1="282" x2="880" y2="282" stroke="#143d35" stroke-width="2" \/>/,
  );
  assert.match(svg, /DRAWN TO ONE SCALE/);
  assert.match(svg, /1 MM = [\d.]+ PX/);
});

test('empty slots are shown as dashes with dashed placeholders and letters', () => {
  const two = tableScaleSvg([byId('the-121'), byId('the-052')], { patternId: 'two' });
  assert.match(two.svg, /data-stone-count="2"/);
  assert.match(two.svg, /data-empty-slot="C"/);
  assert.doesNotMatch(two.svg, /data-empty-slot="A"/);
  assert.match(two.svg, /stroke-dasharray="6 6"/);
  assert.match(two.svg, />C<\/text>/);
  const none = tableScaleSvg([], { patternId: 'none' });
  assert.match(none.svg, /data-stone-count="0"/);
  assert.equal((none.svg.match(/data-empty-slot=/g) ?? []).length, 3);
  assert.match(none.label, /empty table/i);
  assert.match(none.svg, /NO STONES/);
});

test('a single stone fills the full target length and the drawing stays deterministic', () => {
  const { svg } = tableScaleSvg([byId('the-074-emerald')], { targetPx: 236 });
  const widthPx = numberOf(svg, /data-width-px="([\d.]+)"/);
  assert.ok(Math.abs(widthPx - 236) < 0.01);
  assert.equal(tableScaleSvg(STONES.slice(0, 2)).svg, tableScaleSvg(STONES.slice(0, 2)).svg);
});

test('escapes pattern ids and rejects invalid inputs', () => {
  const { svg } = tableScaleSvg([byId('the-121')], { patternId: 'x" onload="alert(1)' });
  assert.doesNotMatch(svg, /x" onload/);
  assert.throws(() => tableScaleSvg([byId('tanner-court-solitaire')]), /not a loose stone/);
  assert.throws(() => tableScaleSvg(starterStones, { targetPx: 0 }), RangeError);
  assert.throws(() => tableScaleSvg('nope'), TypeError);
});
