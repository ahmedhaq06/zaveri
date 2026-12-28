import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addToCart,
  addToTable,
  buildOrder,
  buildTableTradeoffs,
  cardDigits,
  cartLineKey,
  clarityStepDelta,
  clearCart,
  colourStepDelta,
  countCart,
  createOrderNumber,
  defaultOption,
  deliveryCost,
  escapeHtml,
  filterProducts,
  formatCardNumber,
  formatExpiry,
  formatOrderDate,
  formatPrice,
  formatSigned,
  getCategory,
  getProduct,
  getRelatedProducts,
  getStones,
  isCvcValid,
  isExpiryValid,
  isValidEmail,
  isValidUkPostcode,
  joinList,
  luhnCheck,
  MAX_CART_LINES,
  MAX_LINE_QTY,
  MAX_TABLE,
  normalisePostcode,
  normaliseSortKey,
  parseExpiry,
  parseStoredCart,
  parseStoredTable,
  priceCart,
  removeFromCart,
  removeFromTable,
  resolveOption,
  roundTo,
  sanitizeTable,
  scaleTable,
  sortProducts,
  stonePricePerCarat,
  tableStones,
  toggleTable,
  updateCartQty,
  validateCheckout,
} from '../../src/lib.js';
import { PRODUCTS, SAMPLE_CHECKOUT, STARTER_TABLE } from '../../src/data.js';

const NOW = new Date(2026, 11, 27, 12, 0, 0);
const STONES = getStones(PRODUCTS);
const STONE = STONES[0];
const OVAL = STONES[1];
const EMERALD = STONES[2];
const SMALL = STONES[3];
const RING = getProduct(PRODUCTS, 'tanner-court-solitaire');
const PENDANT = getProduct(PRODUCTS, 'tanner-pendant');

/** Deep-freezes a value so accidental mutation fails loudly in tests. */
function deepFreeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) {
      deepFreeze(child);
    }
  }
  return value;
}

/** Builds a plain loose-stone fixture for synthetic comparison cases. */
function stoneFixture(overrides = {}) {
  const base = {
    id: 'stone-x',
    name: 'Stone X',
    price: 1000,
    category: 'stones',
    stone: {
      carat: 1,
      shape: 'Round brilliant',
      shapeKey: 'round',
      colour: 'G',
      clarity: 'VS1',
      length: 6.4,
      width: 6.4,
    },
  };
  return {
    ...base,
    ...overrides,
    stone: { ...base.stone, ...(overrides.stone ?? {}) },
  };
}

test('roundTo, formatPrice, formatSigned and escapeHtml behave at boundaries', () => {
  assert.equal(roundTo(1.005, 2), 1.01);
  assert.equal(roundTo(0.1 + 0.2, 2), 0.3);
  assert.equal(formatPrice(485000), '₹4,85,000');
  assert.equal(formatPrice(0), '₹0');
  assert.equal(formatPrice(1234567), '₹12,34,567');
  assert.equal(formatPrice(-1200), '−₹1,200');
  assert.equal(formatPrice(499.6), '₹500');
  assert.throws(() => formatPrice(Number.NaN), TypeError);
  assert.throws(() => formatPrice('100'), TypeError);
  assert.equal(formatSigned(0.47), '+0.47');
  assert.equal(formatSigned(-0.05), '−0.05');
  assert.equal(formatSigned(0), '0');
  assert.equal(formatSigned(0.004), '0');
  assert.throws(() => roundTo(Number.POSITIVE_INFINITY), RangeError);
  assert.throws(() => roundTo(1, 11), RangeError);
  assert.equal(
    escapeHtml('<b>"Tom" & \'Jerry\'</b>'),
    '&lt;b&gt;&quot;Tom&quot; &amp; &#39;Jerry&#39;&lt;/b&gt;',
  );
});

test('catalogue lookups and filters are pure and defensive', () => {
  assert.equal(getProduct(PRODUCTS, 'the-121'), STONE);
  assert.equal(getProduct(PRODUCTS, 'nope'), null);
  assert.equal(getProduct(PRODUCTS, null), null);
  assert.throws(() => getProduct('not-an-array', 'the-121'), TypeError);
  assert.equal(getCategory('rings').label, 'Rings');
  assert.equal(getCategory('hats'), null);
  assert.equal(STONES.length, 4);
  assert.ok(STONES.every((product) => product.category === 'stones' && product.stone));
  assert.equal(getStones(PRODUCTS).length, 4);
  assert.equal(filterProducts(PRODUCTS, 'rings').length, 5);
  assert.equal(filterProducts(PRODUCTS, undefined).length, 13);
  assert.equal(filterProducts(PRODUCTS, 'all').length, 13);
  assert.equal(filterProducts(PRODUCTS, 'hats').length, 0);
  const filtered = filterProducts(PRODUCTS, 'earrings');
  filtered.pop();
  assert.equal(filterProducts(PRODUCTS, 'earrings').length, 2);
});

test('sorting covers every published key, falls back safely and never mutates', () => {
  const frozen = deepFreeze([...PRODUCTS]);
  assert.equal(normaliseSortKey('price-asc'), 'price-asc');
  assert.equal(normaliseSortKey('nonsense'), 'featured');
  assert.equal(normaliseSortKey(null), 'featured');
  assert.deepEqual(
    sortProducts(frozen, 'featured').map((product) => product.id),
    PRODUCTS.map((product) => product.id),
  );
  const ascending = sortProducts(frozen, 'price-asc');
  assert.equal(ascending[0].id, 'jyotirlinga-kada');
  assert.equal(ascending.at(-1).id, 'tanner-court-solitaire');
  const descending = sortProducts(frozen, 'price-desc');
  assert.equal(descending[0].id, 'tanner-court-solitaire');
  assert.equal(descending.at(-1).id, 'jyotirlinga-kada');
  assert.equal(sortProducts(frozen, 'carat-desc')[0].id, 'the-121');
  const byName = sortProducts(frozen, 'name-asc');
  assert.equal(byName[0].id, 'the-052');
  assert.ok(
    byName.findIndex((product) => product.id === 'the-052') <
      byName.findIndex((product) => product.id === 'the-arch'),
  );
  assert.ok(
    byName.findIndex((product) => product.id === 'the-arch') <
      byName.findIndex((product) => product.id === 'court-huggies'),
  );
  const stripped = byName.map((product) => product.name.replace(/^The\s+/i, ''));
  assert.deepEqual(
    stripped,
    [...stripped].sort((a, b) => a.localeCompare(b, 'en-GB')),
  );
  assert.deepEqual(
    sortProducts(frozen, 'bogus').map((product) => product.id),
    PRODUCTS.map((product) => product.id),
  );
});

test('related products prefer the same category and respect the limit', () => {
  const relatedStone = getRelatedProducts(PRODUCTS, 'the-121');
  assert.deepEqual(
    relatedStone.map((product) => product.id),
    ['the-102-oval', 'the-074-emerald', 'the-052'],
  );
  const relatedRing = getRelatedProducts(PRODUCTS, 'the-arch', 3);
  assert.ok(
    relatedRing.every((product) => product.category === 'rings' && product.id !== 'the-arch'),
  );
  assert.equal(relatedRing.length, 3);
  assert.equal(getRelatedProducts(PRODUCTS, 'the-arch', 99).length, 12);
  assert.deepEqual(getRelatedProducts(PRODUCTS, 'missing'), []);
  assert.deepEqual(getRelatedProducts(PRODUCTS, 'the-121', 0), []);
});

test('option resolution accepts raw values, formatted labels and blanks', () => {
  assert.equal(defaultOption(STONE), '');
  assert.equal(resolveOption(STONE, undefined), '');
  assert.equal(resolveOption(STONE, ''), '');
  assert.throws(() => resolveOption(STONE, 'N'), RangeError);
  assert.equal(defaultOption(RING), 'Size N');
  assert.equal(resolveOption(RING, 'Q'), 'Size Q');
  assert.equal(resolveOption(RING, 'Size Q'), 'Size Q');
  assert.equal(resolveOption(RING, undefined), 'Size N');
  assert.throws(() => resolveOption(RING, 'XXXL'), RangeError);
  assert.equal(resolveOption(PENDANT, '45 cm'), 'Chain 45 cm');
  assert.equal(resolveOption(PENDANT, 'Chain 40 cm'), 'Chain 40 cm');
  assert.throws(() => resolveOption(null, undefined), TypeError);
});

test('cart lines can be added with defaults, merged and capped', () => {
  const empty = deepFreeze(clearCart());
  const one = addToCart(empty, RING, { qty: 2 });
  assert.deepEqual(one.lines, [
    { key: 'tanner-court-solitaire::Size N', productId: RING.id, option: 'Size N', qty: 2 },
  ]);
  assert.equal(empty.lines.length, 0);
  const merged = addToCart(deepFreeze(one), RING, { option: 'Size N', qty: 2 });
  assert.equal(merged.lines.length, 1);
  assert.equal(merged.lines[0].qty, 4);
  const capped = addToCart(deepFreeze(merged), RING, { option: 'N', qty: 5 });
  assert.equal(capped.lines[0].qty, MAX_LINE_QTY);
  const separate = addToCart(deepFreeze(capped), RING, { option: 'Size Q' });
  assert.equal(separate.lines.length, 2);
  assert.equal(separate.lines[1].key, 'tanner-court-solitaire::Size Q');
  const stones = addToCart(deepFreeze(empty), STONE);
  assert.deepEqual(stones.lines[0], {
    key: 'the-121::',
    productId: 'the-121',
    option: '',
    qty: 1,
  });
});

test('cart additions reject invalid products, options and quantities', () => {
  const cart = clearCart();
  assert.throws(() => addToCart(cart, RING, { qty: 0 }), RangeError);
  assert.throws(() => addToCart(cart, RING, { qty: 6 }), RangeError);
  assert.throws(() => addToCart(cart, RING, { qty: 1.5 }), RangeError);
  assert.throws(() => addToCart(cart, RING, { option: 'Size Z' }), RangeError);
  assert.throws(() => addToCart(cart, null), RangeError);
  assert.throws(() => addToCart(null, RING), TypeError);
  const full = {
    lines: Array.from({ length: MAX_CART_LINES }, (_, index) => ({
      key: `x-${index}::`,
      productId: `x-${index}`,
      option: '',
      qty: 1,
    })),
  };
  assert.throws(() => addToCart(full, STONE), RangeError);
});

test('cart quantity updates, removal, clearing and counting are immutable', () => {
  let cart = clearCart();
  cart = addToCart(cart, RING);
  cart = addToCart(cart, STONE, { qty: 2 });
  const key = cartLineKey(RING.id, 'Size N');
  const frozen = deepFreeze(cart);
  const updated = updateCartQty(frozen, key, 3);
  assert.equal(updated.lines.find((line) => line.key === key).qty, 3);
  assert.equal(frozen.lines.find((line) => line.key === key).qty, 1);
  assert.equal(countCart(frozen), 3);
  assert.equal(countCart(updated), 5);
  assert.throws(() => updateCartQty(frozen, key, 0), RangeError);
  assert.throws(() => updateCartQty(frozen, key, 6), RangeError);
  assert.throws(() => updateCartQty(frozen, 'nope::', 1), RangeError);
  const removed = removeFromCart(frozen, key);
  assert.deepEqual(
    removed.lines.map((line) => line.productId),
    ['the-121'],
  );
  assert.equal(removeFromCart(frozen, 'nope::').lines.length, 2);
  assert.deepEqual(clearCart(), { lines: [] });
});

test('delivery is free at the threshold, by collection and on empty baskets', () => {
  assert.equal(deliveryCost(0, 'courier'), 0);
  assert.equal(deliveryCost(1, 'courier'), 1200);
  assert.equal(deliveryCost(49999, 'courier'), 1200);
  assert.equal(deliveryCost(50000, 'courier'), 0);
  assert.equal(deliveryCost(1025000, 'courier'), 0);
  assert.equal(deliveryCost(20000, 'collect'), 0);
  assert.equal(deliveryCost(1025000, 'collect'), 0);
  assert.throws(() => deliveryCost(-1, 'courier'), RangeError);
  assert.throws(() => deliveryCost(100, 'drone'), RangeError);
  assert.throws(() => deliveryCost(Number.NaN, 'courier'), RangeError);
});

test('priceCart totals real and synthetic baskets without mutating inputs', () => {
  let cart = clearCart();
  cart = addToCart(cart, RING, { option: 'Q' });
  cart = addToCart(cart, STONE, { qty: 2 });
  const frozenCart = deepFreeze(cart);
  const frozenProducts = deepFreeze([...PRODUCTS]);
  const priced = priceCart(frozenCart, frozenProducts, 'courier');
  assert.equal(priced.count, 3);
  assert.equal(priced.subtotal, 540000 + 485000 * 2);
  assert.equal(priced.delivery, 0);
  assert.equal(priced.total, 1510000);
  assert.equal(priced.lines[0].key, 'tanner-court-solitaire::Size Q');
  assert.equal(priced.lines[0].option, 'Size Q');
  assert.equal(priced.lines[1].lineTotal, 970000);
  assert.equal(priced.lines[1].product, STONE);
  const collect = priceCart(frozenCart, frozenProducts, 'collect');
  assert.equal(collect.delivery, 0);
  assert.equal(collect.deliveryMethod, 'collect');
  const cheap = stoneFixture({ id: 'cheap', price: 20000 });
  const small = addToCart(clearCart(), cheap);
  const smallPriced = priceCart(small, [cheap], 'courier');
  assert.equal(smallPriced.subtotal, 20000);
  assert.equal(smallPriced.delivery, 1200);
  assert.equal(smallPriced.total, 21200);
  const broken = { lines: [{ key: 'ghost::', productId: 'ghost', option: '', qty: 1 }] };
  assert.throws(() => priceCart(broken, frozenProducts), RangeError);
});

test('parseStoredCart repairs corrupt storage and refuses bad data', () => {
  assert.deepEqual(parseStoredCart('not json', PRODUCTS), { lines: [] });
  assert.deepEqual(parseStoredCart(42, PRODUCTS), { lines: [] });
  assert.deepEqual(parseStoredCart({ lines: 'nope' }, PRODUCTS), { lines: [] });
  const raw = JSON.stringify({
    lines: [
      { productId: 'the-121', option: '', qty: 2 },
      { productId: 'the-121', option: '', qty: 9 },
      { productId: 'tanner-court-solitaire', option: 'Q', qty: 1 },
      { productId: 'tanner-court-solitaire', option: 'Size XXL', qty: 1 },
      { productId: 'ghost', option: '', qty: 1 },
      { productId: 'the-121', option: 'Size N', qty: 1 },
      { productId: 'the-102-oval', option: '', qty: 0 },
      { productId: 'the-102-oval', option: '', qty: 1.5 },
      null,
    ],
  });
  const repaired = parseStoredCart(raw, PRODUCTS);
  assert.deepEqual(repaired, {
    lines: [
      { key: 'the-121::', productId: 'the-121', option: '', qty: MAX_LINE_QTY },
      {
        key: 'tanner-court-solitaire::Size Q',
        productId: 'tanner-court-solitaire',
        option: 'Size Q',
        qty: 1,
      },
    ],
  });
  const many = {
    lines: Array.from({ length: 30 }, (_, index) => ({
      productId: PRODUCTS[index % PRODUCTS.length].id,
      option: undefined,
      qty: 1,
    })),
  };
  assert.ok(parseStoredCart(many, PRODUCTS).lines.length <= MAX_CART_LINES);
  const frozenProducts = deepFreeze([...PRODUCTS]);
  assert.equal(parseStoredCart(raw, frozenProducts).lines.length, 2);
});

test('table sanitising enforces uniqueness, valid ids and the three-stone cap', () => {
  assert.deepEqual(sanitizeTable(['the-121', 'the-121', 'ghost', 'the-052'], PRODUCTS), [
    'the-121',
    'the-052',
  ]);
  assert.deepEqual(sanitizeTable('the-121', PRODUCTS), []);
  const four = ['the-121', 'the-102-oval', 'the-074-emerald', 'the-052'];
  assert.equal(sanitizeTable(four, PRODUCTS).length, MAX_TABLE);
  assert.deepEqual(sanitizeTable(four, STONES), four.slice(0, 3));
});

test('add, remove and toggle on the table return explicit statuses', () => {
  const empty = deepFreeze([]);
  const first = addToTable(empty, 'the-121', STONES);
  assert.deepEqual(first, { table: ['the-121'], status: 'added' });
  assert.deepEqual(addToTable(first.table, 'the-121', STONES), {
    table: ['the-121'],
    status: 'present',
  });
  assert.deepEqual(addToTable(first.table, 'nope', STONES), {
    table: ['the-121'],
    status: 'invalid',
  });
  const full = ['the-121', 'the-102-oval', 'the-074-emerald'];
  assert.deepEqual(addToTable(full, 'the-052', STONES), { table: full, status: 'full' });
  assert.deepEqual(removeFromTable(full, 'the-102-oval'), ['the-121', 'the-074-emerald']);
  assert.deepEqual(removeFromTable(full, 'ghost'), full);
  assert.deepEqual(removeFromTable('nope', 'x'), []);
  assert.deepEqual(toggleTable(full, 'the-102-oval', STONES), {
    table: ['the-121', 'the-074-emerald'],
    status: 'removed',
  });
  assert.deepEqual(toggleTable(['the-121'], 'the-052', STONES), {
    table: ['the-121', 'the-052'],
    status: 'added',
  });
  assert.equal(toggleTable(full, 'the-052', STONES).status, 'full');
  assert.equal(toggleTable(full, 'ghost', STONES).status, 'invalid');
});

test('stored tables and table stone lookups are defensive', () => {
  assert.deepEqual(parseStoredTable('broken', STONES), []);
  assert.deepEqual(parseStoredTable(JSON.stringify(['the-121', 'ghost']), STONES), ['the-121']);
  assert.deepEqual(parseStoredTable(['the-121', 'the-052', 'the-052'], STONES), [
    'the-121',
    'the-052',
  ]);
  assert.deepEqual(
    tableStones(['the-052', 'ghost', 'the-121'], STONES).map((product) => product.id),
    ['the-052', 'the-121'],
  );
  const frozen = deepFreeze([...STONES]);
  assert.deepEqual(parseStoredTable(['the-121'], frozen), ['the-121']);
});

test('scaleTable draws every stone at one true relative scale', () => {
  const model = scaleTable([STONE, OVAL, EMERALD, SMALL], 240);
  assert.equal(model.maxLength, 7.34);
  assert.equal(model.shapes.length, 4);
  const [round, oval, emerald, small] = model.shapes;
  assert.equal(oval.widthPx, 240);
  assert.ok(Math.abs(oval.heightPx - (5.27 * 240) / 7.34) < 0.05);
  assert.equal(round.widthMm, 6.84);
  assert.equal(round.widthPx, round.heightPx);
  assert.ok(Math.abs(round.widthPx - (6.84 * 240) / 7.34) < 0.05);
  assert.equal(emerald.shapeKey, 'emerald');
  assert.equal(emerald.widthMm, 6.44);
  assert.ok(Math.abs(emerald.heightPx - (4.71 * 240) / 7.34) < 0.05);
  assert.equal(small.widthMm, 5.2);
  assert.ok(small.widthPx < round.widthPx);
  assert.ok(round.widthPx < oval.widthPx);
  const solo = scaleTable([EMERALD], 100);
  assert.equal(solo.shapes[0].widthPx, 100);
  assert.equal(solo.shapes[0].heightPx, roundTo((4.71 / 6.44) * 100, 2));
  assert.deepEqual(scaleTable([], 240), { maxLength: 0, scale: 0, shapes: [] });
  assert.throws(() => scaleTable([STONE], 0), RangeError);
  assert.throws(() => scaleTable([STONE], Number.NaN), RangeError);
  assert.throws(() => scaleTable([RING], 240), RangeError);
  assert.throws(() => scaleTable('nope', 240), TypeError);
});

test('price per carat is derived from price and carat weight', () => {
  assert.equal(stonePricePerCarat(STONE), 400826);
  assert.equal(stonePricePerCarat(OVAL), 335294);
  assert.equal(stonePricePerCarat(EMERALD), 294595);
  assert.equal(stonePricePerCarat(SMALL), 248077);
  assert.equal(stonePricePerCarat(RING), null);
  assert.equal(stonePricePerCarat(null), null);
});

test('grade comparisons point in the right direction and reject unknown grades', () => {
  assert.equal(colourStepDelta('G', 'G'), 0);
  assert.equal(colourStepDelta('G', 'F'), 1);
  assert.equal(colourStepDelta('F', 'H'), -2);
  assert.equal(colourStepDelta('I', 'G'), 2);
  assert.equal(colourStepDelta('D', 'Z'), -22);
  assert.throws(() => colourStepDelta('G', 'A'), RangeError);
  assert.equal(clarityStepDelta('VS2', 'VS1'), 1);
  assert.equal(clarityStepDelta('VS2', 'SI1'), -1);
  assert.equal(clarityStepDelta('SI2', 'VS1'), 3);
  assert.equal(clarityStepDelta('FL', 'I3'), -10);
  assert.throws(() => clarityStepDelta('VS3', 'VS1'), RangeError);
  assert.equal(joinList([]), '');
  assert.equal(joinList(['one']), 'one');
  assert.equal(joinList(['one', 'two']), 'one and two');
  assert.equal(joinList(['one', 'two', 'three']), 'one, two and three');
});

test('trade-offs are empty or incomplete when fewer than two stones are compared', () => {
  assert.deepEqual(buildTableTradeoffs([]), { anchorId: null, complete: false, items: [] });
  const single = buildTableTradeoffs([OVAL]);
  assert.equal(single.anchorId, OVAL.id);
  assert.equal(single.complete, false);
  assert.equal(single.items.length, 1);
  assert.equal(single.items[0].isAnchor, true);
  assert.match(single.items[0].headline, /The 1.02 Oval is the price anchor at ₹3,42,000/);
  assert.deepEqual(single.items[0].deltas, []);
  assert.throws(() => buildTableTradeoffs([RING]), RangeError);
});

test('trade-offs anchor on the cheapest stone and explain gains and sacrifices', () => {
  const frozen = deepFreeze([OVAL, EMERALD, STONE]);
  const model = buildTableTradeoffs(frozen);
  assert.equal(model.anchorId, 'the-074-emerald');
  assert.equal(model.complete, true);
  assert.deepEqual(
    model.items.map((item) => item.stoneId),
    ['the-102-oval', 'the-074-emerald', 'the-121'],
  );
  const [oval, emerald, round] = model.items;
  assert.equal(oval.isAnchor, false);
  assert.equal(oval.priceDelta, 124000);
  assert.match(
    oval.headline,
    /^For ₹1,24,000 more than The 0\.74 Emerald, you get 0\.28 ct more weight/,
  );
  assert.match(oval.headline, /2 colour grades \(F → H, warmer\)/);
  assert.match(oval.headline, /1 clarity grade \(VS2 → SI1, softer\)/);
  assert.match(oval.headline, /It is an oval brilliant rather than an emerald cut\.$/);
  assert.equal(oval.deltas.find((row) => row.key === 'carat').value, '+0.28 ct');
  assert.equal(oval.deltas.find((row) => row.key === 'colour').direction, 'loss');
  assert.equal(
    oval.deltas.find((row) => row.key === 'shape').value,
    'Oval brilliant vs Emerald cut',
  );
  assert.equal(
    oval.deltas.find((row) => row.key === 'perCarat').value,
    '+₹40,699 (+14%) vs anchor',
  );
  assert.equal(round.priceDelta, 267000);
  assert.match(round.headline, /^For ₹2,67,000 more than The 0\.74 Emerald/);
  assert.match(round.headline, /0\.47 ct more weight/);
  assert.match(round.headline, /1 clarity grade \(VS2 → VS1, cleaner\)/);
  assert.match(round.headline, /1 colour grade \(F → G, warmer\)/);
  assert.match(round.headline, /It is a round brilliant rather than an emerald cut\.$/);
  assert.equal(
    round.deltas.find((row) => row.key === 'colour').value,
    'one colour grade warmer (F → G)',
  );
  assert.equal(
    round.deltas.find((row) => row.key === 'clarity').value,
    'one clarity grade cleaner (VS2 → VS1)',
  );
  assert.equal(round.deltas.find((row) => row.key === 'width').value, '+0.42 mm wider across');
  assert.equal(
    emerald.headline,
    'The 0.74 Emerald is the price anchor at ₹2,18,000. Everything else on the table is measured against it.',
  );
  const smallAnchor = buildTableTradeoffs([SMALL, EMERALD]);
  assert.equal(smallAnchor.anchorId, 'the-052');
  assert.match(
    smallAnchor.items[1].headline,
    /^For ₹89,000 more than The 0\.52, you get 0\.22 ct more weight/,
  );
  const betterButDearer = stoneFixture({
    id: 'worse',
    name: 'Stone W',
    price: 1500,
    stone: { colour: 'H', clarity: 'SI1' },
  });
  const lossesOnly = buildTableTradeoffs([stoneFixture(), betterButDearer]);
  assert.equal(
    lossesOnly.items[1].headline,
    'For ₹500 more than Stone X, you give up 1 colour grade (G → H, warmer) and 2 clarity grades (VS1 → SI1, softer).',
  );
});

test('trade-offs handle equal prices, identical specs and shape-only premiums', () => {
  const first = stoneFixture({ id: 'a', name: 'Stone A' });
  const second = stoneFixture({ id: 'b', name: 'Stone B' });
  const same = buildTableTradeoffs([first, second]);
  assert.equal(same.anchorId, 'a');
  assert.equal(
    same.items[1].headline,
    'For the same money as Stone A, the weight, colour and clarity are the same on paper. You are paying for the extra price per carat.',
  );
  assert.equal(same.items[1].deltas.find((row) => row.key === 'width').value, 'Same face-up width');
  assert.equal(
    same.items[1].deltas.find((row) => row.key === 'perCarat').value,
    'Same price per carat',
  );
  const ovalTwin = stoneFixture({
    id: 'c',
    name: 'Stone C',
    stone: { shape: 'Oval brilliant', shapeKey: 'oval' },
  });
  const shapeOnly = buildTableTradeoffs([first, ovalTwin]);
  assert.match(
    shapeOnly.items[1].headline,
    /You are paying for the oval brilliant and the price per carat\.$/,
  );
  const cheaperTwin = stoneFixture({ id: 'd', name: 'Stone D', price: 800 });
  const anchorTwin = buildTableTradeoffs([first, cheaperTwin]);
  assert.equal(anchorTwin.anchorId, 'd');
  assert.match(anchorTwin.items[0].headline, /^For ₹200 more than Stone D, the weight/);
});

test('checkout card helpers format and validate', () => {
  assert.equal(cardDigits('4242-4242 4242x4242'), '4242424242424242');
  assert.equal(cardDigits('12345678901234567890123'), '1234567890123456789');
  assert.equal(formatCardNumber('4242424242424242'), '4242 4242 4242 4242');
  assert.equal(formatCardNumber('424242'), '4242 42');
  assert.equal(formatCardNumber(''), '');
  assert.equal(luhnCheck('4242 4242 4242 4242'), true);
  assert.equal(luhnCheck('4242424242424242'), true);
  assert.equal(luhnCheck('4242-4242-4242-4242'), true);
  assert.equal(luhnCheck('378282246310005'), true);
  assert.equal(luhnCheck('4242424242424241'), false);
  assert.equal(luhnCheck('42424242424'), false);
  assert.equal(luhnCheck('42424242424242424242'), false);
  assert.equal(luhnCheck('4242abcd42424242'), false);
  assert.equal(luhnCheck(''), false);
  assert.equal(formatExpiry('1'), '1');
  assert.equal(formatExpiry('12'), '12');
  assert.equal(formatExpiry('122'), '12/2');
  assert.equal(formatExpiry('12/29'), '12/29');
  assert.equal(formatExpiry('12/2999'), '12/29');
  assert.deepEqual(parseExpiry('12/29'), { month: 12, year: 2029 });
  assert.deepEqual(parseExpiry('01/2030'), { month: 1, year: 2030 });
  assert.equal(parseExpiry('13/29'), null);
  assert.equal(parseExpiry('00/29'), null);
  assert.equal(parseExpiry('1229'), null);
  assert.equal(parseExpiry(''), null);
  assert.equal(isExpiryValid('12/29', NOW), true);
  assert.equal(isExpiryValid('12/26', NOW), true);
  assert.equal(isExpiryValid('11/26', NOW), false);
  assert.equal(isExpiryValid('01/27', NOW), true);
  assert.equal(isExpiryValid('12/25', NOW), false);
  assert.equal(isExpiryValid('12/29', new Date('invalid')), false);
  assert.equal(isCvcValid('123'), true);
  assert.equal(isCvcValid('1234'), true);
  assert.equal(isCvcValid('12'), false);
  assert.equal(isCvcValid('12a'), false);
});

test('contact and PIN code validators accept sensible Indian input', () => {
  assert.equal(isValidEmail('arjun.mehta@example.com'), true);
  assert.equal(isValidEmail('  salon@zaveri.in  '), true);
  assert.equal(isValidEmail('arjun@example'), false);
  assert.equal(isValidEmail('arjun example.com'), false);
  assert.equal(isValidEmail(''), false);
  assert.equal(isValidEmail(`${'a'.repeat(250)}@b.co`), false);
  assert.equal(normalisePostcode('400 001'), '400001');
  assert.equal(normalisePostcode('  110001 '), '110001');
  assert.equal(normalisePostcode('560-001'), '560001');
  assert.equal(normalisePostcode('400'), '400');
  assert.equal(isValidUkPostcode('400001'), true);
  assert.equal(isValidUkPostcode('400 001'), true);
  assert.equal(isValidUkPostcode('110001'), true);
  assert.equal(isValidUkPostcode('560001'), true);
  assert.equal(isValidUkPostcode('012345'), false);
  assert.equal(isValidUkPostcode('40001'), false);
  assert.equal(isValidUkPostcode(''), false);
});

test('validateCheckout passes the published sample and collection orders', () => {
  const courier = validateCheckout(SAMPLE_CHECKOUT, { now: NOW });
  assert.deepEqual(courier, { valid: true, errors: {} });
  const collect = validateCheckout(
    {
      ...SAMPLE_CHECKOUT,
      deliveryMethod: 'collect',
      firstName: '',
      lastName: '',
      address1: '',
      postcode: 'not a postcode',
    },
    { now: NOW },
  );
  assert.deepEqual(collect, { valid: true, errors: {} });
});

test('validateCheckout reports each field with a useful message', () => {
  const empty = validateCheckout({}, { now: NOW });
  assert.equal(empty.valid, false);
  assert.deepEqual(Object.keys(empty.errors).sort(), [
    'cardCvc',
    'cardExpiry',
    'cardName',
    'cardNumber',
    'deliveryMethod',
    'email',
  ]);
  for (const message of Object.values(empty.errors)) {
    assert.ok(message.length > 10);
  }
  const courierNoAddress = validateCheckout(
    { ...SAMPLE_CHECKOUT, firstName: '', lastName: '', address1: '', city: '', postcode: '' },
    { now: NOW },
  );
  assert.deepEqual(Object.keys(courierNoAddress.errors).sort(), [
    'address1',
    'city',
    'firstName',
    'lastName',
    'postcode',
  ]);
  const wrong = validateCheckout(
    {
      ...SAMPLE_CHECKOUT,
      email: 'nope',
      postcode: '12345',
      cardNumber: '4242 4242 4242 4241',
      cardExpiry: '11/26',
      cardCvc: '12',
    },
    { now: NOW },
  );
  assert.deepEqual(Object.keys(wrong.errors).sort(), [
    'cardCvc',
    'cardExpiry',
    'cardNumber',
    'email',
    'postcode',
  ]);
  const badMethod = validateCheckout(
    { ...SAMPLE_CHECKOUT, deliveryMethod: 'carrier pigeon' },
    { now: NOW },
  );
  assert.ok(badMethod.errors.deliveryMethod);
  assert.equal(badMethod.errors.address1, undefined);
  const missingNames = validateCheckout(
    { ...SAMPLE_CHECKOUT, firstName: ' ', lastName: '' },
    { now: NOW },
  );
  assert.ok(missingNames.errors.firstName && missingNames.errors.lastName);
  assert.equal(missingNames.errors.email, undefined);
  assert.equal(validateCheckout(null, { now: NOW }).valid, false);
});

test('createOrderNumber is date-stamped, unambiguous and injectable', () => {
  assert.equal(
    createOrderNumber(NOW, () => 0),
    'HP-261227-2222',
  );
  const sequence = [0, 0.25, 0.5, 0.75];
  let index = 0;
  const number = createOrderNumber(NOW, () => sequence[index++]);
  assert.equal(number, 'HP-261227-2AJS');
  const fixed = createOrderNumber(new Date(2027, 0, 5), () => 0.999999);
  assert.equal(fixed, 'HP-270105-ZZZZ');
  assert.match(number, /^HP-\d{6}-[2-9A-HJ-NP-Z]{4}$/);
  assert.throws(() => createOrderNumber('2026-12-27', () => 0), TypeError);
  assert.throws(() => createOrderNumber(new Date('nope'), () => 0), TypeError);
  assert.throws(() => createOrderNumber(NOW, null), TypeError);
  assert.throws(() => createOrderNumber(NOW, () => 1), RangeError);
  assert.throws(() => createOrderNumber(NOW, () => -0.1), RangeError);
  assert.throws(() => createOrderNumber(NOW, () => Number.NaN), RangeError);
});

test('buildOrder assembles a complete courier order from cart and fields', () => {
  let cart = addToCart(clearCart(), RING, { option: 'Q' });
  cart = addToCart(cart, STONE);
  const sequence = [0, 0.25, 0.5, 0.75];
  let index = 0;
  const order = buildOrder({
    cart: deepFreeze(cart),
    products: deepFreeze([...PRODUCTS]),
    fields: { ...SAMPLE_CHECKOUT },
    now: NOW,
    random: () => sequence[index++],
  });
  assert.equal(order.number, 'HP-261227-2AJS');
  assert.equal(order.placedAt, NOW.toISOString());
  assert.equal(order.isSample, true);
  assert.equal(order.email, 'arjun.mehta@example.com');
  assert.equal(order.name, 'Arjun Mehta');
  assert.equal(order.deliveryMethod, 'courier');
  assert.deepEqual(order.address, {
    line1: '14 Rope Walk Lane',
    line2: 'Kala Ghoda',
    city: 'Mumbai',
    postcode: '400001',
  });
  assert.equal(order.cardLast4, '4242');
  assert.equal(order.lines.length, 2);
  assert.deepEqual(order.lines[0], {
    productId: 'tanner-court-solitaire',
    code: 'R–01',
    name: 'Tanner Court Solitaire',
    option: 'Size Q',
    qty: 1,
    unitPrice: 540000,
    lineTotal: 540000,
    image: 'assets/img/ring-tanner.jpg',
    imageAlt: 'A platinum solitaire ring with a round brilliant, standing on dark textured stone.',
  });
  assert.equal(order.lines[1].option, '');
  assert.equal(order.subtotal, 1025000);
  assert.equal(order.delivery, 0);
  assert.equal(order.total, 1025000);
  assert.equal(formatOrderDate(order.placedAt), '27 December 2026');
});

test('buildOrder handles collection orders and rejects invalid input', () => {
  const cart = addToCart(clearCart(), STONE);
  const collectFields = {
    ...SAMPLE_CHECKOUT,
    deliveryMethod: 'collect',
    firstName: '',
    lastName: '',
    address1: '',
    postcode: '',
  };
  const order = buildOrder({
    cart,
    products: PRODUCTS,
    fields: collectFields,
    now: NOW,
    random: () => 0,
  });
  assert.equal(order.deliveryMethod, 'collect');
  assert.equal(order.address, null);
  assert.equal(order.name, 'Arjun Mehta');
  assert.equal(order.total, 485000);
  assert.throws(
    () => buildOrder({ cart: clearCart(), products: PRODUCTS, fields: SAMPLE_CHECKOUT, now: NOW }),
    /Cannot place an empty order/,
  );
  assert.throws(
    () =>
      buildOrder({
        cart,
        products: PRODUCTS,
        fields: { ...SAMPLE_CHECKOUT, email: 'nope' },
        now: NOW,
      }),
    /Cannot build order: Enter an email address/,
  );
  assert.throws(() => buildOrder({ cart, products: PRODUCTS, fields: {}, now: NOW }), RangeError);
});

test('formatOrderDate rejects unparseable values', () => {
  assert.equal(formatOrderDate('2026-12-27T23:59:59.000Z'), '27 December 2026');
  assert.equal(formatOrderDate('2027-01-01T00:00:00.000Z'), '1 January 2027');
  assert.equal(formatOrderDate('not a date'), '');
  assert.equal(formatOrderDate(null), '');
});

test('starter table ids form a valid initial comparison', () => {
  const starter = getStones(PRODUCTS).filter((product) => STARTER_TABLE.includes(product.id));
  const model = buildTableTradeoffs(starter);
  assert.equal(model.complete, true);
  assert.equal(model.anchorId, 'the-074-emerald');
  assert.equal(model.items.length, 3);
});
