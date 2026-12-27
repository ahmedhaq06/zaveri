import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  BRAND,
  CATEGORIES,
  DELIVERY,
  FAKE_STATUS,
  FEATURED_FINISHED,
  LOUPE_WHOLE_NOTE,
  PRODUCTS,
  SAMPLE_CHECKOUT,
  SAMPLE_NOTICE,
  SMALL_PRINT,
  SORT_OPTIONS,
  STARTER_TABLE,
  TABLE_META,
} from '../../src/data.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const FORBIDDEN_CLICHES = /timeless|elegance|crafted with passion|forever yours/i;

test('brand facts are concrete, fictional and complete', () => {
  assert.equal(BRAND.name, 'ZAVERI & CO.');
  assert.equal(BRAND.tagline, 'Fine Diamonds & High Jewellery · Mumbai');
  assert.match(BRAND.address, /Kala Ghoda, Mumbai 400001$/);
  assert.equal(BRAND.phone, '+91 22 4890 1321');
  assert.match(BRAND.hours, /Tuesday–Sunday, 11:00–19:30/);
  assert.match(BRAND.email, /@zaveri\.example$/);
  assert.equal(BRAND.people.length, 3);
  for (const person of BRAND.people) {
    assert.ok(person.name.length > 3);
    assert.ok(person.role.length > 10);
  }
  assert.match(SAMPLE_NOTICE, /invented/i);
  assert.match(SAMPLE_NOTICE, /no card is charged/i);
});

test('categories and sort options are unique and complete', () => {
  assert.deepEqual(
    CATEGORIES.map((category) => category.id),
    ['stones', 'rings', 'necklaces', 'earrings'],
  );
  assert.equal(new Set(CATEGORIES.map((category) => category.label)).size, CATEGORIES.length);
  assert.deepEqual(
    SORT_OPTIONS.map((option) => option.id),
    ['featured', 'price-asc', 'price-desc', 'carat-desc', 'name-asc'],
  );
  assert.equal(TABLE_META.max, 3);
  assert.equal(DELIVERY.freeThreshold, 50000);
  assert.equal(DELIVERY.courierFee, 1200);
});

test('catalogue has 12 products with 4 stones, 4 rings, 2 necklaces and 2 earrings', () => {
  assert.equal(PRODUCTS.length, 12);
  const counts = Object.fromEntries(CATEGORIES.map((category) => [category.id, 0]));
  for (const product of PRODUCTS) {
    counts[product.category] += 1;
  }
  assert.deepEqual(counts, { stones: 4, rings: 4, necklaces: 2, earrings: 2 });
  assert.equal(new Set(PRODUCTS.map((product) => product.id)).size, PRODUCTS.length);
  assert.equal(new Set(PRODUCTS.map((product) => product.name)).size, PRODUCTS.length);
  assert.equal(new Set(PRODUCTS.map((product) => product.code)).size, PRODUCTS.length);
});

test('every product is complete, on-brand and points at an existing image', () => {
  for (const product of PRODUCTS) {
    assert.match(product.id, /^[a-z0-9-]+$/);
    assert.ok(Number.isInteger(product.price) && product.price > 0, `${product.id} price`);
    assert.ok(product.caratTotal > 0, `${product.id} caratTotal`);
    assert.ok(product.caratTotal < 3, `${product.id} caratTotal plausible`);
    assert.ok(product.imageAlt.length > 20, `${product.id} alt text`);
    assert.ok(product.short.length > 20, `${product.id} short`);
    assert.ok(product.description.length > 100, `${product.id} description`);
    assert.ok(product.meta.length > 8, `${product.id} meta`);
    assert.ok(product.specs.length >= 6, `${product.id} specs`);
    for (const spec of product.specs) {
      assert.ok(spec.label.length > 1 && spec.value.length >= 1, `${product.id} spec row`);
    }
    assert.equal(product.notes.length, 3, `${product.id} honest notes`);
    for (const note of product.notes) {
      assert.ok(note.title.length > 3 && note.body.length > 60, `${product.id} note`);
    }
    const imagePath = path.join(ROOT, product.image);
    assert.ok(existsSync(imagePath), `${product.image} exists`);
    assert.match(product.image, /^assets\/img\/[a-z0-9-]+\.jpg$/);
    const copy = [product.name, product.meta, product.short, product.description].join(' ');
    assert.doesNotMatch(copy, FORBIDDEN_CLICHES, `${product.id} avoids clichés`);
    if (product.options) {
      assert.ok(product.options.values.length >= 2, `${product.id} options`);
      assert.ok(product.options.values.includes(product.options.defaultValue));
      assert.ok(product.options.hint.length > 10);
    }
  }
});

test('product codes follow their category prefix in catalogue order', () => {
  for (const category of CATEGORIES) {
    const members = PRODUCTS.filter((product) => product.category === category.id);
    members.forEach((product, index) => {
      assert.equal(product.code, `${category.code}–0${index + 1}`);
    });
  }
});

test('loose stones carry complete, plausible specimen data', () => {
  const stones = PRODUCTS.filter((product) => product.category === 'stones');
  assert.equal(stones.length, 4);
  for (const product of PRODUCTS) {
    if (product.category === 'stones') {
      assert.ok(product.stone, `${product.id} has stone data`);
    } else {
      assert.equal(product.stone, undefined, `${product.id} is not a loose stone`);
    }
  }
  for (const { id, stone, price } of stones) {
    assert.ok(stone.carat > 0 && stone.carat < 2, `${id} carat`);
    assert.ok(['round', 'oval', 'emerald'].includes(stone.shapeKey), `${id} shapeKey`);
    assert.match(stone.colour, /^[D-Z]$/);
    assert.match(stone.clarity, /^(FL|IF|VVS1|VVS2|VS1|VS2|SI1|SI2|I[1-3])$/);
    assert.ok(['GIA', 'IGI'].includes(stone.report));
    assert.match(stone.reportNo, /^\d{9,10}$/);
    assert.ok(stone.length > stone.width, `${id} length exceeds width`);
    assert.ok(stone.length >= 5 && stone.length <= 8, `${id} length in mm`);
    assert.ok(stone.depth < stone.width, `${id} depth is shallowest`);
    assert.ok(stone.tablePct >= 50 && stone.tablePct <= 70, `${id} table`);
    assert.ok(stone.depthPct >= 55 && stone.depthPct <= 70, `${id} depth pct`);
    assert.ok(stone.loupe.scale >= 2);
    assert.match(stone.loupe.origin, /^\d+% \d+%$/);
    assert.ok(stone.loupe.note.length > 60);
    const perCarat = price / stone.carat;
    assert.ok(perCarat > 150000 && perCarat < 700000, `${id} price per carat plausible`);
  }
  assert.equal(new Set(stones.map((product) => product.stone.reportNo)).size, stones.length);
});

test('starter table, featured pieces and sample copy reference real products', () => {
  const ids = new Set(PRODUCTS.map((product) => product.id));
  assert.equal(STARTER_TABLE.length, 3);
  for (const id of STARTER_TABLE) {
    assert.ok(ids.has(id), `${id} exists`);
    assert.equal(PRODUCTS.find((product) => product.id === id).category, 'stones');
  }
  assert.equal(FEATURED_FINISHED.length, 4);
  for (const id of FEATURED_FINISHED) {
    assert.ok(ids.has(id), `${id} exists`);
    assert.notEqual(PRODUCTS.find((product) => product.id === id).category, 'stones');
  }
  for (const category of CATEGORIES) {
    assert.ok(category.blurb.length > 30);
  }
});

test('small print, bench status and sample checkout data are filled in', () => {
  assert.equal(SMALL_PRINT.length, 4);
  assert.deepEqual(
    SMALL_PRINT.map((item) => item.id),
    ['delivery', 'returns', 'resizing', 'sample'],
  );
  for (const item of SMALL_PRINT) {
    assert.ok(item.title.length > 5 && item.body.length > 60);
  }
  assert.match(SMALL_PRINT.find((item) => item.id === 'returns').body, /Sixty days/);
  assert.match(
    SMALL_PRINT.find((item) => item.id === 'resizing').body,
    /complimentary within 12 months/i,
  );
  assert.equal(FAKE_STATUS.length, 3);
  assert.equal(SAMPLE_CHECKOUT.cardNumber.replaceAll(' ', ''), '4242424242424242');
  assert.equal(SAMPLE_CHECKOUT.cardExpiry, '12/29');
  assert.ok(LOUPE_WHOLE_NOTE.length > 30);
});
