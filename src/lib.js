/**
 * Pure domain logic for HARD PRESS.
 *
 * Nothing in this module touches the DOM, storage, the clock or randomness
 * unless it is passed in explicitly. Every function validates its inputs at
 * the boundary and returns new values instead of mutating its arguments.
 * Browser code in src/app.js and the Node tests import the same functions, so
 * pricing, The Table arithmetic and checkout validation have one source of
 * truth.
 */
import { CATEGORIES, DELIVERY, SORT_OPTIONS, TABLE_META } from './data.js';

export const MAX_TABLE = TABLE_META.max;
export const MAX_LINE_QTY = 5;
export const MAX_CART_LINES = 20;
export const COLOUR_GRADES = 'DEFGHIJKLMNOPQRSTUVWXYZ';
export const CLARITY_GRADES = Object.freeze([
  'FL',
  'IF',
  'VVS1',
  'VVS2',
  'VS1',
  'VS2',
  'SI1',
  'SI2',
  'I1',
  'I2',
  'I3',
]);
export const ORDER_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const MONTH_NAMES = Object.freeze([
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]);

/**
 * Rounds a number to a fixed number of decimal places without binary drift.
 *
 * @param {number} value - Finite number to round.
 * @param {number} places - Decimal places, 0–10.
 * @returns {number} Rounded value.
 * @throws {RangeError} When value is not finite or places is out of range.
 */
export function roundTo(value, places = 2) {
  if (!Number.isFinite(value)) {
    throw new RangeError('roundTo needs a finite number.');
  }
  if (!Number.isInteger(places) || places < 0 || places > 10) {
    throw new RangeError('roundTo places must be an integer from 0 to 10.');
  }
  const factor = 10 ** places;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

/**
 * Formats a whole-rupee price in Indian Rupees (en-IN grouping), e.g. 485000 → "₹4,85,000".
 *
 * @param {number} rupees - Amount in rupees; rounded to the nearest rupee.
 * @returns {string} Formatted price with a true minus sign for negatives.
 * @throws {TypeError} When rupees is not a finite number.
 */
export function formatPrice(rupees) {
  if (typeof rupees !== 'number' || !Number.isFinite(rupees)) {
    throw new TypeError('formatPrice needs a finite number of rupees.');
  }
  const rounded = Math.round(rupees);
  const sign = rounded < 0 ? '−' : '';
  const digits = Math.abs(rounded).toLocaleString('en-IN');
  return `${sign}₹${digits}`;
}

/**
 * Formats a signed number with a real minus sign and trimmed trailing zeros.
 *
 * @param {number} value - Finite number to format.
 * @param {number} places - Maximum decimal places, 0–10.
 * @returns {string} For example "+0.47", "−0.05" or "0".
 */
export function formatSigned(value, places = 2) {
  const rounded = roundTo(value, places);
  if (rounded === 0) {
    return '0';
  }
  const sign = rounded > 0 ? '+' : '−';
  const magnitude = String(Math.abs(rounded));
  return `${sign}${magnitude}`;
}

/**
 * Escapes text for safe interpolation into HTML.
 *
 * @param {unknown} value - Value converted to a string and escaped.
 * @returns {string} HTML-safe text.
 */
export function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/**
 * Finds a product by id.
 *
 * @param {readonly import('./data.js').Product[]} products - Catalogue.
 * @param {string} id - Product id.
 * @returns {import('./data.js').Product | null} Matching product or null.
 * @throws {TypeError} When products is not an array.
 */
export function getProduct(products, id) {
  assertProductList(products);
  const key = typeof id === 'string' ? id : '';
  return products.find((product) => product.id === key) ?? null;
}

/**
 * Finds a category definition by id.
 *
 * @param {string} categoryId - Category id.
 * @returns {{ id: string, label: string, singular: string, code: string, blurb: string } | null} Category or null.
 */
export function getCategory(categoryId) {
  return CATEGORIES.find((category) => category.id === categoryId) ?? null;
}

/**
 * Returns every loose stone, in catalogue order.
 *
 * @param {readonly import('./data.js').Product[]} products - Catalogue.
 * @returns {import('./data.js').Product[]} New array of stone products.
 */
export function getStones(products) {
  assertProductList(products);
  return products.filter((product) => product.category === 'stones' && product.stone);
}

/**
 * Filters products by category id. "all", "", null or undefined return everything.
 * Unknown non-empty category ids return an empty array.
 *
 * @param {readonly import('./data.js').Product[]} products - Catalogue.
 * @param {string | null | undefined} categoryId - Requested category.
 * @returns {import('./data.js').Product[]} New filtered array.
 */
export function filterProducts(products, categoryId) {
  assertProductList(products);
  if (!categoryId || categoryId === 'all') {
    return [...products];
  }
  return products.filter((product) => product.category === categoryId);
}

/**
 * Normalises a sort key against the published sort options.
 *
 * @param {string | null | undefined} sortKey - Requested key, often from a URL.
 * @returns {string} A valid sort key, falling back to "featured".
 */
export function normaliseSortKey(sortKey) {
  return SORT_OPTIONS.some((option) => option.id === sortKey) ? sortKey : 'featured';
}

/**
 * Sorts products without mutating the input. Name sorting ignores a leading "The ".
 *
 * @param {readonly import('./data.js').Product[]} products - Products to sort.
 * @param {string} sortKey - One of SORT_OPTIONS; invalid keys fall back to "featured".
 * @returns {import('./data.js').Product[]} New sorted array.
 */
export function sortProducts(products, sortKey) {
  assertProductList(products);
  const key = normaliseSortKey(sortKey);
  const sorted = [...products];
  if (key === 'price-asc') {
    sorted.sort((a, b) => a.price - b.price);
  } else if (key === 'price-desc') {
    sorted.sort((a, b) => b.price - a.price);
  } else if (key === 'carat-desc') {
    sorted.sort((a, b) => b.caratTotal - a.caratTotal);
  } else if (key === 'name-asc') {
    sorted.sort((a, b) => sortName(a.name).localeCompare(sortName(b.name), 'en-GB'));
  }
  return sorted;
}

/**
 * Picks related products: same category first, then the rest of the catalogue.
 *
 * @param {readonly import('./data.js').Product[]} products - Catalogue.
 * @param {string} productId - Product being viewed.
 * @param {number} [limit=3] - Maximum number of related products.
 * @returns {import('./data.js').Product[]} Up to `limit` products, excluding productId.
 */
export function getRelatedProducts(products, productId, limit = 3) {
  assertProductList(products);
  const current = getProduct(products, productId);
  if (!current || !Number.isInteger(limit) || limit < 1) {
    return [];
  }
  const others = products.filter((product) => product.id !== productId);
  const sameCategory = others.filter((product) => product.category === current.category);
  const rest = others.filter((product) => product.category !== current.category);
  return [...sameCategory, ...rest].slice(0, limit);
}

/**
 * Resolves a selection to the display label stored on a bag line.
 * Accepts a raw option value ("N"), an already formatted label ("Size N"), or
 * nothing (the default). Products without options always resolve to "".
 *
 * @param {import('./data.js').Product} product - Product being purchased.
 * @param {string | null | undefined} selection - Raw value, formatted label, or empty.
 * @returns {string} Formatted option label such as "Size N", or "" when there are no options.
 * @throws {RangeError} When the selection is not allowed for the product.
 */
export function resolveOption(product, selection) {
  if (!product || typeof product !== 'object') {
    throw new TypeError('resolveOption needs a product.');
  }
  if (!product.options) {
    if (selection === undefined || selection === null || selection === '') {
      return '';
    }
    throw new RangeError(`Product "${product.id}" has no options.`);
  }
  const { label, values, defaultValue } = product.options;
  const isBlank = selection === undefined || selection === null || selection === '';
  const raw = isBlank ? defaultValue : String(selection);
  const bare = raw.startsWith(`${label} `) ? raw.slice(label.length + 1) : raw;
  if (!values.includes(bare)) {
    throw new RangeError(
      `"${raw}" is not an available ${label.toLowerCase()} for ${product.name}.`,
    );
  }
  return `${label} ${bare}`;
}

/**
 * Returns the default formatted option label for a product ("Size N" or "").
 *
 * @param {import('./data.js').Product} product - Product to inspect.
 * @returns {string} Default option label.
 */
export function defaultOption(product) {
  return resolveOption(product, undefined);
}

/**
 * Builds the unique key for a bag line.
 *
 * @param {string} productId - Product id.
 * @param {string} option - Formatted option label, or "".
 * @returns {string} Stable line key.
 */
export function cartLineKey(productId, option) {
  return `${productId}::${option}`;
}

/**
 * Validates the shape of a cart object.
 *
 * @param {unknown} cart - Candidate cart.
 * @returns {boolean} True when cart has a lines array.
 */
function isCartShape(cart) {
  return Boolean(cart) && typeof cart === 'object' && Array.isArray(cart.lines);
}

/**
 * Ensures a value looks like a cart.
 *
 * @param {unknown} cart - Candidate cart.
 * @throws {TypeError} When the cart is malformed.
 */
function assertCart(cart) {
  if (!isCartShape(cart)) {
    throw new TypeError('Cart must be an object with a lines array.');
  }
}

/**
 * Validates a quantity for a bag line.
 *
 * @param {unknown} qty - Candidate quantity.
 * @returns {number} The quantity as an integer.
 * @throws {RangeError} When qty is not an integer from 1 to MAX_LINE_QTY.
 */
function assertLineQty(qty) {
  if (!Number.isInteger(qty) || qty < 1 || qty > MAX_LINE_QTY) {
    throw new RangeError(`Quantity must be a whole number from 1 to ${MAX_LINE_QTY}.`);
  }
  return qty;
}

/**
 * Adds a product to the cart without mutating the original.
 * Quantities are capped at MAX_LINE_QTY for an existing line; adding a new
 * line beyond MAX_CART_LINES throws.
 *
 * @param {{ lines: { key: string, productId: string, option: string, qty: number }[] }} cart - Current cart.
 * @param {import('./data.js').Product} product - Product to add.
 * @param {{ option?: string, qty?: number }} [selection] - Raw/formatted option and quantity.
 * @returns {{ lines: { key: string, productId: string, option: string, qty: number }[] }} New cart.
 * @throws {RangeError | TypeError} When the product, option or quantity is invalid, or the bag is full.
 */
export function addToCart(cart, product, selection = {}) {
  assertCart(cart);
  if (!product || !product.id) {
    throw new RangeError('addToCart needs a product.');
  }
  const option = resolveOption(product, selection.option);
  const qty = assertLineQty(selection.qty ?? 1);
  const key = cartLineKey(product.id, option);
  const existing = cart.lines.find((line) => line.key === key);
  if (existing) {
    const nextQty = Math.min(MAX_LINE_QTY, existing.qty + qty);
    return {
      lines: cart.lines.map((line) => (line.key === key ? { ...line, qty: nextQty } : { ...line })),
    };
  }
  if (cart.lines.length >= MAX_CART_LINES) {
    throw new RangeError(`The bag holds at most ${MAX_CART_LINES} different lines.`);
  }
  return {
    lines: [
      ...cart.lines.map((line) => ({ ...line })),
      { key, productId: product.id, option, qty },
    ],
  };
}

/**
 * Changes the quantity of an existing bag line.
 *
 * @param {{ lines: { key: string, productId: string, option: string, qty: number }[] }} cart - Current cart.
 * @param {string} key - Line key from cartLineKey.
 * @param {number} qty - New quantity, 1–MAX_LINE_QTY.
 * @returns {{ lines: { key: string, productId: string, option: string, qty: number }[] }} New cart.
 * @throws {RangeError | TypeError} When the line is unknown, the cart is malformed or qty is out of range.
 */
export function updateCartQty(cart, key, qty) {
  assertCart(cart);
  assertLineQty(qty);
  if (!cart.lines.some((line) => line.key === key)) {
    throw new RangeError(`No bag line with key "${key}".`);
  }
  return {
    lines: cart.lines.map((line) => (line.key === key ? { ...line, qty } : { ...line })),
  };
}

/**
 * Removes a bag line. Unknown keys leave the cart unchanged.
 *
 * @param {{ lines: { key: string, productId: string, option: string, qty: number }[] }} cart - Current cart.
 * @param {string} key - Line key to remove.
 * @returns {{ lines: { key: string, productId: string, option: string, qty: number }[] }} New cart.
 */
export function removeFromCart(cart, key) {
  assertCart(cart);
  return { lines: cart.lines.filter((line) => line.key !== key).map((line) => ({ ...line })) };
}

/**
 * Returns an empty cart.
 *
 * @returns {{ lines: [] }} A fresh empty cart.
 */
export function clearCart() {
  return { lines: [] };
}

/**
 * Counts the total number of items in a cart.
 *
 * @param {{ lines: { qty: number }[] }} cart - Cart to count.
 * @returns {number} Sum of line quantities.
 */
export function countCart(cart) {
  assertCart(cart);
  return cart.lines.reduce((total, line) => total + line.qty, 0);
}

/**
 * Returns the delivery charge in rupees for a subtotal and method.
 * Collection and empty baskets are free; courier delivery is free at or above
 * the threshold and otherwise costs DELIVERY.courierFee.
 *
 * @param {number} subtotal - Goods subtotal in whole rupees.
 * @param {'courier' | 'collect'} [method='courier'] - Delivery method.
 * @returns {number} Delivery charge in rupees.
 * @throws {RangeError} When subtotal is invalid or method is unknown.
 */
export function deliveryCost(subtotal, method = 'courier') {
  if (typeof subtotal !== 'number' || !Number.isFinite(subtotal) || subtotal < 0) {
    throw new RangeError('Subtotal must be a non-negative number.');
  }
  if (method !== 'courier' && method !== 'collect') {
    throw new RangeError(`Unknown delivery method "${method}".`);
  }
  if (method === 'collect' || subtotal === 0 || subtotal >= DELIVERY.freeThreshold) {
    return 0;
  }
  return DELIVERY.courierFee;
}

/**
 * Prices a cart against the catalogue.
 *
 * @param {{ lines: { key: string, productId: string, option: string, qty: number }[] }} cart - Cart to price.
 * @param {readonly import('./data.js').Product[]} products - Catalogue.
 * @param {'courier' | 'collect'} [method='courier'] - Delivery method.
 * @returns {{ lines: { key: string, productId: string, product: import('./data.js').Product, option: string, qty: number, unitPrice: number, lineTotal: number }[], count: number, subtotal: number, delivery: number, total: number, deliveryMethod: string }} Priced cart.
 * @throws {RangeError | TypeError} When a cart line references an unknown product or invalid quantity.
 */
export function priceCart(cart, products, method = 'courier') {
  assertCart(cart);
  assertProductList(products);
  const lines = cart.lines.map((line) => {
    const product = getProduct(products, line.productId);
    if (!product) {
      throw new RangeError(`Cart references unknown product "${line.productId}".`);
    }
    const qty = assertLineQty(line.qty);
    return {
      key: line.key,
      productId: line.productId,
      product,
      option: line.option,
      qty,
      unitPrice: product.price,
      lineTotal: product.price * qty,
    };
  });
  const count = lines.reduce((total, line) => total + line.qty, 0);
  const subtotal = lines.reduce((total, line) => total + line.lineTotal, 0);
  const delivery = deliveryCost(subtotal, method);
  return { lines, count, subtotal, delivery, total: subtotal + delivery, deliveryMethod: method };
}

/**
 * Rebuilds a safe cart from untrusted JSON text (for example localStorage).
 * Invalid JSON or an invalid shape yields an empty cart. Unknown products and
 * impossible options are dropped; duplicate lines merge; quantities and line
 * count are capped.
 *
 * @param {unknown} raw - JSON string or already-parsed value.
 * @param {readonly import('./data.js').Product[]} products - Catalogue.
 * @returns {{ lines: { key: string, productId: string, option: string, qty: number }[] }} Sanitised cart.
 */
export function parseStoredCart(raw, products) {
  assertProductList(products);
  let parsed = raw;
  if (typeof raw === 'string') {
    try {
      parsed = JSON.parse(raw);
    } catch {
      return clearCart();
    }
  }
  if (!isCartShape(parsed)) {
    return clearCart();
  }
  const lines = [];
  for (const candidate of parsed.lines) {
    const clean = sanitiseCartLine(candidate, products);
    if (clean) {
      mergeCartLine(lines, clean);
    }
  }
  return { lines };
}

/**
 * Converts one untrusted cart line into a clean line, or null when invalid.
 *
 * @param {unknown} candidate - Candidate line from storage.
 * @param {readonly import('./data.js').Product[]} products - Catalogue.
 * @returns {{ key: string, productId: string, option: string, qty: number } | null} Clean line or null.
 */
function sanitiseCartLine(candidate, products) {
  if (!candidate || typeof candidate !== 'object') {
    return null;
  }
  const product = getProduct(products, candidate.productId);
  if (!product || !Number.isInteger(candidate.qty) || candidate.qty < 1) {
    return null;
  }
  let option;
  try {
    option = resolveOption(product, candidate.option);
  } catch {
    return null;
  }
  const qty = Math.min(MAX_LINE_QTY, candidate.qty);
  return { key: cartLineKey(product.id, option), productId: product.id, option, qty };
}

/**
 * Merges a clean line into a sanitised list, respecting quantity and line caps.
 *
 * @param {{ key: string, productId: string, option: string, qty: number }[]} lines - Accumulator.
 * @param {{ key: string, productId: string, option: string, qty: number }} clean - Line to merge.
 */
function mergeCartLine(lines, clean) {
  const existing = lines.find((line) => line.key === clean.key);
  if (existing) {
    existing.qty = Math.min(MAX_LINE_QTY, existing.qty + clean.qty);
  } else if (lines.length < MAX_CART_LINES) {
    lines.push(clean);
  }
}

/**
 * Ensures a catalogue is an array of products with ids.
 *
 * @param {unknown} products - Candidate catalogue.
 * @throws {TypeError} When products is not an array.
 */
function assertProductList(products) {
  if (!Array.isArray(products)) {
    throw new TypeError('Products must be an array.');
  }
}

/**
 * Returns the sortable, article-free form of a product name.
 *
 * @param {string} name - Product name.
 * @returns {string} Name without a leading "The ".
 */
function sortName(name) {
  return name.replace(/^The\s+/i, '');
}

/**
 * Lists the valid loose-stone ids in catalogue order.
 *
 * @param {readonly import('./data.js').Product[]} stones - Catalogue or stone list.
 * @returns {string[]} Valid loose-stone ids.
 */
function stoneIdsFrom(stones) {
  assertProductList(stones);
  return stones
    .filter((product) => product.category === 'stones' && product.stone)
    .map((product) => product.id);
}

/**
 * Keeps only valid loose-stone ids, preserving order, uniqueness and the table cap.
 *
 * @param {unknown} raw - Candidate array of stone ids.
 * @param {readonly import('./data.js').Product[]} stones - Catalogue or stone list.
 * @returns {string[]} Clean table.
 */
export function sanitizeTable(raw, stones) {
  const validIds = stoneIdsFrom(stones);
  const source = Array.isArray(raw) ? raw : [];
  const table = [];
  for (const id of source) {
    if (validIds.includes(id) && !table.includes(id)) {
      table.push(id);
    }
    if (table.length >= MAX_TABLE) {
      break;
    }
  }
  return table;
}

/**
 * Adds a stone to the table. The result always carries a status so callers can
 * explain why nothing changed.
 *
 * @param {readonly string[]} table - Current stone ids.
 * @param {string} stoneId - Stone to add.
 * @param {readonly import('./data.js').Product[]} stones - Catalogue or stone list.
 * @returns {{ table: string[], status: 'added' | 'present' | 'full' | 'invalid' }} New table and outcome.
 */
export function addToTable(table, stoneId, stones) {
  const current = sanitizeTable(table, stones);
  const validIds = stoneIdsFrom(stones);
  if (!validIds.includes(stoneId)) {
    return { table: current, status: 'invalid' };
  }
  if (current.includes(stoneId)) {
    return { table: current, status: 'present' };
  }
  if (current.length >= MAX_TABLE) {
    return { table: current, status: 'full' };
  }
  return { table: [...current, stoneId], status: 'added' };
}

/**
 * Removes a stone from the table.
 *
 * @param {readonly string[]} table - Current stone ids.
 * @param {string} stoneId - Stone to remove.
 * @returns {string[]} New table without the stone.
 */
export function removeFromTable(table, stoneId) {
  return Array.isArray(table) ? table.filter((id) => id !== stoneId) : [];
}

/**
 * Toggles a stone on the table: present means remove, absent means add.
 *
 * @param {readonly string[]} table - Current stone ids.
 * @param {string} stoneId - Stone to toggle.
 * @param {readonly import('./data.js').Product[]} stones - Catalogue or stone list.
 * @returns {{ table: string[], status: 'added' | 'removed' | 'present' | 'full' | 'invalid' }} New table and outcome.
 */
export function toggleTable(table, stoneId, stones) {
  const current = sanitizeTable(table, stones);
  if (current.includes(stoneId)) {
    return { table: removeFromTable(current, stoneId), status: 'removed' };
  }
  return addToTable(current, stoneId, stones);
}

/**
 * Rebuilds a safe table from untrusted storage.
 *
 * @param {unknown} raw - JSON string or parsed array.
 * @param {readonly import('./data.js').Product[]} stones - Catalogue or stone list.
 * @returns {string[]} Sanitised table ids.
 */
export function parseStoredTable(raw, stones) {
  let parsed = raw;
  if (typeof raw === 'string') {
    try {
      parsed = JSON.parse(raw);
    } catch {
      return [];
    }
  }
  return sanitizeTable(parsed, stones);
}

/**
 * Resolves table ids to stone products, skipping anything unknown.
 *
 * @param {readonly string[]} table - Table ids.
 * @param {readonly import('./data.js').Product[]} stones - Catalogue or stone list.
 * @returns {import('./data.js').Product[]} Stone products in table order.
 */
export function tableStones(table, stones) {
  return sanitizeTable(table, stones)
    .map((id) => getProduct(stones, id))
    .filter((product) => product !== null);
}

/**
 * Scales stones to a shared drawing scale. Circles stay circular (using the
 * mean of the two face-up diameters); ovals and emeralds use length × width.
 *
 * @param {readonly import('./data.js').Product[]} stoneProducts - Stone products with stone data.
 * @param {number} [targetPx=240] - Pixel length of the longest face-up dimension.
 * @returns {{ maxLength: number, scale: number, shapes: { id: string, name: string, shapeKey: string, widthMm: number, heightMm: number, widthPx: number, heightPx: number }[] }} Shared scale and per-stone sizes.
 * @throws {RangeError} When targetPx is not a positive finite number or a product is not a stone.
 */
export function scaleTable(stoneProducts, targetPx = 240) {
  assertProductList(stoneProducts);
  if (!Number.isFinite(targetPx) || targetPx <= 0) {
    throw new RangeError('targetPx must be a positive finite number.');
  }
  const sizes = stoneProducts.map((product) => {
    if (!product.stone) {
      throw new RangeError(`"${product.id}" is not a loose stone.`);
    }
    const { length, width, shapeKey } = product.stone;
    const widthMm = shapeKey === 'round' ? roundTo((length + width) / 2, 2) : length;
    const heightMm = shapeKey === 'round' ? widthMm : width;
    return { id: product.id, name: product.name, shapeKey, widthMm, heightMm };
  });
  const maxLength = sizes.reduce((max, size) => Math.max(max, size.widthMm), 0);
  const scale = maxLength > 0 ? targetPx / maxLength : 0;
  return {
    maxLength: roundTo(maxLength, 2),
    scale: roundTo(scale, 4),
    shapes: sizes.map((size) => ({
      ...size,
      widthPx: roundTo(size.widthMm * scale, 2),
      heightPx: roundTo(size.heightMm * scale, 2),
    })),
  };
}

/**
 * Whole-rupee price per carat for a loose stone.
 *
 * @param {import('./data.js').Product} product - Stone product.
 * @returns {number | null} Rounded price per carat, or null when the product is not a stone.
 */
export function stonePricePerCarat(product) {
  if (!product || !product.stone || !(product.stone.carat > 0)) {
    return null;
  }
  return Math.round(product.price / product.stone.carat);
}

/**
 * Compares two grades on an ordered scale where index 0 is best.
 * Positive means target is better than anchor; negative means worse.
 *
 * @param {readonly string[]} scale - Grades ordered best to worst.
 * @param {string} anchorGrade - Reference grade.
 * @param {string} targetGrade - Grade being compared.
 * @returns {number} Positive when target is better, negative when worse, 0 when equal.
 * @throws {RangeError} When either grade is not on the scale.
 */
function gradeStepDelta(scale, anchorGrade, targetGrade) {
  const anchor = scale.indexOf(anchorGrade);
  const target = scale.indexOf(targetGrade);
  if (anchor < 0 || target < 0) {
    throw new RangeError(`Unknown grade pair "${anchorGrade}" / "${targetGrade}".`);
  }
  return anchor - target;
}

/**
 * Compares colour grades: positive when target is whiter, negative when warmer.
 *
 * @param {string} anchorColour - Reference colour grade.
 * @param {string} targetColour - Colour grade being compared.
 * @returns {number} Step difference; positive is better.
 */
export function colourStepDelta(anchorColour, targetColour) {
  return gradeStepDelta(COLOUR_GRADES, anchorColour, targetColour);
}

/**
 * Compares clarity grades: positive when target is cleaner, negative when softer.
 *
 * @param {string} anchorClarity - Reference clarity grade.
 * @param {string} targetClarity - Clarity grade being compared.
 * @returns {number} Step difference; positive is better.
 */
export function clarityStepDelta(anchorClarity, targetClarity) {
  return gradeStepDelta(CLARITY_GRADES, anchorClarity, targetClarity);
}

/**
 * Joins phrases into a readable British list: "a", "a and b", "a, b and c".
 *
 * @param {readonly string[]} items - Phrases to join.
 * @returns {string} Joined list.
 */
export function joinList(items) {
  if (items.length === 0) {
    return '';
  }
  if (items.length === 1) {
    return items[0];
  }
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

/**
 * Describes a number of grade steps as words for small counts.
 *
 * @param {number} steps - Positive integer step count.
 * @returns {string} "one", "two", "three"… or the digits for larger counts.
 */
function stepWord(steps) {
  const words = ['zero', 'one', 'two', 'three', 'four', 'five', 'six'];
  return words[steps] ?? String(steps);
}

/**
 * Builds the carat comparison row.
 *
 * @param {number} delta - Target carat minus anchor carat.
 * @returns {{ value: string, direction: 'gain' | 'loss' | 'same', phrase: string }} Row and headline phrase.
 */
function describeCaratDelta(delta) {
  const rounded = roundTo(delta, 2);
  if (rounded === 0) {
    return { value: 'Same weight', direction: 'same', phrase: '' };
  }
  const amount = Math.abs(rounded);
  if (rounded > 0) {
    return { value: `+${amount} ct`, direction: 'gain', phrase: `${amount} ct more weight` };
  }
  return { value: `−${amount} ct`, direction: 'loss', phrase: `${amount} ct less weight` };
}

/**
 * Builds the colour comparison row and headline phrase.
 *
 * @param {string} anchor - Anchor colour grade.
 * @param {string} target - Target colour grade.
 * @returns {{ value: string, direction: 'gain' | 'loss' | 'same', phrase: string }} Row and headline phrase.
 */
function describeColourDelta(anchor, target) {
  const steps = colourStepDelta(anchor, target);
  if (steps === 0) {
    return { value: `Same colour (${anchor})`, direction: 'same', phrase: '' };
  }
  const count = stepWord(Math.abs(steps));
  const grades = Math.abs(steps) === 1 ? 'grade' : 'grades';
  const better = steps > 0;
  return {
    value: `${count} colour ${grades} ${better ? 'whiter' : 'warmer'} (${anchor} → ${target})`,
    direction: better ? 'gain' : 'loss',
    phrase: `${Math.abs(steps)} colour ${grades} (${anchor} → ${target}, ${better ? 'whiter' : 'warmer'})`,
  };
}

/**
 * Builds the clarity comparison row and headline phrase.
 *
 * @param {string} anchor - Anchor clarity grade.
 * @param {string} target - Target clarity grade.
 * @returns {{ value: string, direction: 'gain' | 'loss' | 'same', phrase: string }} Row and headline phrase.
 */
function describeClarityDelta(anchor, target) {
  const steps = clarityStepDelta(anchor, target);
  if (steps === 0) {
    return { value: `Same clarity (${anchor})`, direction: 'same', phrase: '' };
  }
  const count = stepWord(Math.abs(steps));
  const grades = Math.abs(steps) === 1 ? 'grade' : 'grades';
  const better = steps > 0;
  return {
    value: `${count} clarity ${grades} ${better ? 'cleaner' : 'softer'} (${anchor} → ${target})`,
    direction: better ? 'gain' : 'loss',
    phrase: `${Math.abs(steps)} clarity ${grades} (${anchor} → ${target}, ${better ? 'cleaner' : 'softer'})`,
  };
}

/**
 * Builds the face-up width comparison row.
 *
 * @param {number} delta - Target length minus anchor length in millimetres.
 * @returns {{ value: string, direction: 'gain' | 'loss' | 'same', phrase: string }} Row and headline phrase.
 */
function describeWidthDelta(delta) {
  const rounded = roundTo(delta, 2);
  if (rounded === 0) {
    return { value: 'Same face-up width', direction: 'same', phrase: '' };
  }
  const amount = Math.abs(rounded);
  if (rounded > 0) {
    return {
      value: `+${amount} mm wider across`,
      direction: 'gain',
      phrase: `a face ${amount} mm wider across`,
    };
  }
  return {
    value: `−${amount} mm narrower across`,
    direction: 'loss',
    phrase: `a face ${amount} mm narrower across`,
  };
}

/**
 * Builds the price-per-carat comparison row.
 *
 * @param {import('./data.js').Product} anchor - Anchor stone.
 * @param {import('./data.js').Product} target - Target stone.
 * @returns {{ value: string, direction: 'price' | 'same', delta: number }} Row data.
 */
function describePerCaratDelta(anchor, target) {
  const anchorPpc = stonePricePerCarat(anchor);
  const targetPpc = stonePricePerCarat(target);
  const delta = targetPpc - anchorPpc;
  if (delta === 0) {
    return { value: 'Same price per carat', direction: 'same', delta: 0 };
  }
  const percent = Math.round((delta / anchorPpc) * 100);
  const sign = delta > 0 ? '+' : '−';
  const pctSign = percent > 0 ? '+' : '−';
  return {
    value: `${sign}${formatPrice(Math.abs(delta))} (${pctSign}${Math.abs(percent)}%) vs anchor`,
    direction: 'price',
    delta,
  };
}

/**
 * Writes the headline sentence for a non-anchor stone compared with the anchor.
 *
 * @param {import('./data.js').Product} anchor - Cheapest stone on the table.
 * @param {import('./data.js').Product} target - Stone being described.
 * @param {number} priceDelta - target.price minus anchor.price.
 * @param {string[]} gains - Phrases for what the extra money buys.
 * @param {string[]} losses - Phrases for what the buyer gives up.
 * @returns {string} Plain-English headline.
 */
function buildTradeoffHeadline(anchor, target, priceDelta, gains, losses) {
  const opening =
    priceDelta === 0
      ? `For the same money as ${anchor.name}`
      : `For ${formatPrice(priceDelta)} more than ${anchor.name}`;
  const targetShape = target.stone.shape.toLowerCase();
  const anchorShape = anchor.stone.shape.toLowerCase();
  const shapeDiffers = targetShape !== anchorShape;
  const shapeNote = shapeDiffers
    ? ` It is ${withArticle(targetShape)} rather than ${withArticle(anchorShape)}.`
    : '';
  if (gains.length === 0 && losses.length === 0) {
    if (shapeDiffers) {
      return `${opening}, the weight, colour and clarity are the same on paper. You are paying for the ${targetShape} and the price per carat.`;
    }
    return `${opening}, the weight, colour and clarity are the same on paper. You are paying for the extra price per carat.`;
  }
  const gainText = gains.length > 0 ? ` you get ${joinList(gains)}` : '';
  const lossText =
    losses.length > 0 ? `${gains.length > 0 ? ';' : ''} you give up ${joinList(losses)}` : '';
  return `${opening},${gainText}${lossText}.${shapeNote}`;
}

/**
 * Prefixes a lower-case noun phrase with "a" or "an" based on its first letter.
 *
 * @param {string} phrase - Lower-case noun phrase, e.g. "oval brilliant".
 * @returns {string} Phrase with the right indefinite article.
 */
function withArticle(phrase) {
  return `${/^[aeiou]/.test(phrase) ? 'an' : 'a'} ${phrase}`;
}

/**
 * Builds a plain-English comparison of one non-anchor stone against the anchor.
 *
 * @param {import('./data.js').Product} anchor - Cheapest stone on the table.
 * @param {import('./data.js').Product} target - Stone being described.
 * @returns {{ stoneId: string, isAnchor: false, headline: string, priceDelta: number, deltas: { key: string, label: string, value: string, direction: string }[] }} Trade-off card.
 */
function buildNonAnchorTradeoff(anchor, target) {
  const priceDelta = target.price - anchor.price;
  const carat = describeCaratDelta(target.stone.carat - anchor.stone.carat);
  const colour = describeColourDelta(anchor.stone.colour, target.stone.colour);
  const clarity = describeClarityDelta(anchor.stone.clarity, target.stone.clarity);
  const width = describeWidthDelta(target.stone.length - anchor.stone.length);
  const perCarat = describePerCaratDelta(anchor, target);
  const parts = [carat, colour, clarity, width];
  const gains = parts.filter((part) => part.direction === 'gain').map((part) => part.phrase);
  const losses = parts.filter((part) => part.direction === 'loss').map((part) => part.phrase);
  return {
    stoneId: target.id,
    isAnchor: false,
    headline: buildTradeoffHeadline(anchor, target, priceDelta, gains, losses),
    priceDelta,
    deltas: [
      { key: 'carat', label: 'Carat', value: carat.value, direction: carat.direction },
      { key: 'colour', label: 'Colour', value: colour.value, direction: colour.direction },
      { key: 'clarity', label: 'Clarity', value: clarity.value, direction: clarity.direction },
      { key: 'width', label: 'Face-up width', value: width.value, direction: width.direction },
      {
        key: 'shape',
        label: 'Shape',
        value:
          target.stone.shape === anchor.stone.shape
            ? `Same shape (${target.stone.shape})`
            : `${target.stone.shape} vs ${anchor.stone.shape}`,
        direction: target.stone.shape === anchor.stone.shape ? 'same' : 'info',
      },
      {
        key: 'perCarat',
        label: 'Price per carat',
        value: perCarat.value,
        direction: perCarat.direction,
      },
    ],
  };
}

/**
 * Builds The Table's trade-off cards. The cheapest stone is the anchor and
 * every other stone is described as what its extra money buys and what it
 * gives up. With fewer than two stones only the anchor card (or nothing) is
 * returned via `complete: false`.
 *
 * @param {readonly import('./data.js').Product[]} stoneProducts - Stones on the table, in table order.
 * @returns {{ anchorId: string | null, complete: boolean, items: { stoneId: string, isAnchor: boolean, headline: string, priceDelta: number, deltas: { key: string, label: string, value: string, direction: string }[] }[] }} Trade-off model.
 * @throws {RangeError} When a product is not a loose stone.
 */
export function buildTableTradeoffs(stoneProducts) {
  assertProductList(stoneProducts);
  for (const product of stoneProducts) {
    if (!product.stone) {
      throw new RangeError(`"${product.id}" is not a loose stone.`);
    }
  }
  if (stoneProducts.length === 0) {
    return { anchorId: null, complete: false, items: [] };
  }
  const anchor = stoneProducts.reduce((best, product) =>
    product.price < best.price ? product : best,
  );
  const anchorItem = {
    stoneId: anchor.id,
    isAnchor: true,
    headline: `${anchor.name} is the price anchor at ${formatPrice(anchor.price)}. Everything else on the table is measured against it.`,
    priceDelta: 0,
    deltas: [],
  };
  const items = stoneProducts.map((product) =>
    product.id === anchor.id ? anchorItem : buildNonAnchorTradeoff(anchor, product),
  );
  return { anchorId: anchor.id, complete: stoneProducts.length >= 2, items };
}

/**
 * Removes spaces and hyphens from a card number and returns digits only.
 *
 * @param {unknown} value - Raw card number.
 * @param {number} [maxLength=19] - Maximum digits to keep.
 * @returns {string} Digits only, possibly empty.
 */
export function cardDigits(value, maxLength = 19) {
  return String(value ?? '')
    .replace(/\D/g, '')
    .slice(0, maxLength);
}

/**
 * Formats a card number into groups of four digits for display.
 *
 * @param {unknown} value - Raw or partly formatted card number.
 * @returns {string} Groups of up to four digits separated by spaces.
 */
export function formatCardNumber(value) {
  return cardDigits(value)
    .replace(/(\d{4})(?=\d)/g, '$1 ')
    .trim();
}

/**
 * Checks a card number with the Luhn algorithm. Accepts 12–19 digits with
 * optional spaces or hyphens.
 *
 * @param {unknown} cardNumber - Candidate card number.
 * @returns {boolean} True when the number is well-formed and passes Luhn.
 */
export function luhnCheck(cardNumber) {
  const text = String(cardNumber ?? '');
  if (!/^[\d\s-]+$/.test(text)) {
    return false;
  }
  const digits = cardDigits(text);
  if (digits.length < 12 || digits.length > 19) {
    return false;
  }
  let sum = 0;
  let double = false;
  for (let index = digits.length - 1; index >= 0; index -= 1) {
    let digit = Number(digits[index]);
    if (double) {
      digit *= 2;
      if (digit > 9) {
        digit -= 9;
      }
    }
    sum += digit;
    double = !double;
  }
  return sum % 10 === 0;
}

/**
 * Formats expiry input as MM/YY while the visitor types.
 *
 * @param {unknown} value - Raw expiry text.
 * @returns {string} Up to four digits with a slash after the second digit.
 */
export function formatExpiry(value) {
  const digits = String(value ?? '')
    .replace(/\D/g, '')
    .slice(0, 4);
  return digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
}

/**
 * Parses an MM/YY or MM/YYYY expiry string.
 *
 * @param {unknown} value - Expiry text.
 * @returns {{ month: number, year: number } | null} Parsed month (1–12) and four-digit year, or null.
 */
export function parseExpiry(value) {
  const match = /^(\d{2})\/(\d{2}|\d{4})$/.exec(String(value ?? '').trim());
  if (!match) {
    return null;
  }
  const month = Number(match[1]);
  const year = match[2].length === 2 ? 2000 + Number(match[2]) : Number(match[2]);
  if (month < 1 || month > 12) {
    return null;
  }
  return { month, year };
}

/**
 * Checks whether an expiry date is valid and has not passed. A card is valid
 * through the end of its expiry month.
 *
 * @param {unknown} value - Expiry text in MM/YY or MM/YYYY.
 * @param {Date} [now=new Date()] - Current moment.
 * @returns {boolean} True when the expiry is well-formed and not in the past.
 */
export function isExpiryValid(value, now = new Date()) {
  if (!(now instanceof Date) || Number.isNaN(now.getTime())) {
    return false;
  }
  const parsed = parseExpiry(value);
  if (!parsed) {
    return false;
  }
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  return parsed.year > currentYear || (parsed.year === currentYear && parsed.month >= currentMonth);
}

/**
 * Validates a CVC: three or four digits.
 *
 * @param {unknown} value - Candidate CVC.
 * @returns {boolean} True when valid.
 */
export function isCvcValid(value) {
  return /^\d{3,4}$/.test(String(value ?? '').trim());
}

/**
 * Validates an email address loosely but sensibly.
 *
 * @param {unknown} value - Candidate email.
 * @returns {boolean} True when it looks like an address.
 */
export function isValidEmail(value) {
  const email = String(value ?? '').trim();
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

/**
 * Normalises a 6-digit Indian PIN code by stripping whitespace and non-digits.
 *
 * @param {unknown} value - Raw PIN code.
 * @returns {string} Normalised 6-digit PIN code string.
 */
export function normalisePostcode(value) {
  return String(value ?? '')
    .replace(/\D/g, '')
    .slice(0, 6);
}

/**
 * Checks a 6-digit Indian PIN code shape (first digit 1–9, 6 digits total).
 *
 * @param {unknown} value - Candidate PIN code.
 * @returns {boolean} True when it matches a valid Indian PIN code pattern.
 */
export function isValidUkPostcode(value) {
  const compact = String(value ?? '').replace(/\s+/g, '');
  return /^[1-9]\d{5}$/.test(compact);
}

/**
 * Validates the sample checkout form. Address fields are only required for
 * courier delivery; collection orders need the card name instead.
 *
 * @param {Record<string, unknown>} fields - Raw form values keyed by field name.
 * @param {{ now?: Date }} [options] - Injectable clock for expiry checks.
 * @returns {{ valid: boolean, errors: Record<string, string> }} Validation result with field-keyed messages.
 */
export function validateCheckout(fields, options = {}) {
  const now = options.now ?? new Date();
  const source = fields && typeof fields === 'object' ? fields : {};
  const get = (key) => String(source[key] ?? '').trim();
  const errors = {};
  validateDeliveryMethod(get('deliveryMethod'), errors);
  validateContact(get('email'), errors);
  if (get('deliveryMethod') === 'courier') {
    validateAddress(get, errors);
  }
  validatePayment(get, now, errors);
  return { valid: Object.keys(errors).length === 0, errors };
}

/**
 * Validates the delivery method field.
 *
 * @param {string} method - Raw delivery method.
 * @param {Record<string, string>} errors - Error accumulator.
 */
function validateDeliveryMethod(method, errors) {
  if (method !== 'courier' && method !== 'collect') {
    errors.deliveryMethod = 'Choose delivery or collection.';
  }
}

/**
 * Validates the email field.
 *
 * @param {string} email - Raw email.
 * @param {Record<string, string>} errors - Error accumulator.
 */
function validateContact(email, errors) {
  if (!isValidEmail(email)) {
    errors.email = 'Enter an email address so we know where to send the pretend receipt.';
  }
}

/**
 * Validates courier address fields.
 *
 * @param {(key: string) => string} get - Trimmed field reader.
 * @param {Record<string, string>} errors - Error accumulator.
 */
function validateAddress(get, errors) {
  if (!get('firstName')) {
    errors.firstName = 'Enter a first name for the delivery label.';
  }
  if (!get('lastName')) {
    errors.lastName = 'Enter a last name for the delivery label.';
  }
  if (get('address1').length < 4) {
    errors.address1 = 'Enter a street address.';
  }
  if (!get('city')) {
    errors.city = 'Enter a town or city.';
  }
  if (!isValidUkPostcode(get('postcode'))) {
    errors.postcode = 'Enter a 6-digit Indian PIN code, for example 400001.';
  }
}

/**
 * Validates payment fields: name, Luhn-checked card number, expiry and CVC.
 *
 * @param {(key: string) => string} get - Trimmed field reader.
 * @param {Date} now - Clock used for the expiry check.
 * @param {Record<string, string>} errors - Error accumulator.
 */
function validatePayment(get, now, errors) {
  if (!get('cardName')) {
    errors.cardName = 'Enter the name printed on the card.';
  }
  if (!luhnCheck(get('cardNumber'))) {
    errors.cardNumber =
      'That card number is not valid. Use the sample details if you are just looking.';
  }
  if (!isExpiryValid(get('cardExpiry'), now)) {
    errors.cardExpiry = 'Use MM/YY and a date that has not passed.';
  }
  if (!isCvcValid(get('cardCvc'))) {
    errors.cardCvc = 'CVC should be 3 or 4 digits.';
  }
}

/**
 * Builds a readable, date-stamped sample order number.
 * Format: HP-YYMMDD-XXXX using unambiguous letters and digits.
 *
 * @param {Date} now - Order time.
 * @param {() => number} [random=Math.random] - Source of numbers in [0, 1).
 * @returns {string} For example "HP-261227-7K3M".
 * @throws {TypeError | RangeError} When now or random is invalid.
 */
export function createOrderNumber(now, random = Math.random) {
  if (!(now instanceof Date) || Number.isNaN(now.getTime())) {
    throw new TypeError('createOrderNumber needs a valid Date.');
  }
  if (typeof random !== 'function') {
    throw new TypeError('createOrderNumber needs a random function.');
  }
  const year = String(now.getFullYear()).slice(-2);
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  let suffix = '';
  for (let index = 0; index < 4; index += 1) {
    const value = random();
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value >= 1) {
      throw new RangeError('random() must return a number from 0 up to (but not including) 1.');
    }
    suffix += ORDER_ALPHABET[Math.floor(value * ORDER_ALPHABET.length)];
  }
  return `HP-${year}${month}${day}-${suffix}`;
}

/**
 * Builds a complete sample order from a cart and validated form fields.
 *
 * @param {{ cart: { lines: { productId: string, option: string, qty: number }[] }, products: readonly import('./data.js').Product[], fields: Record<string, unknown>, now?: Date, random?: () => number }} input - Order inputs.
 * @returns {object} Plain order object ready to store and display.
 * @throws {RangeError | TypeError} When the cart is empty or the fields fail validation.
 */
export function buildOrder({ cart, products, fields, now = new Date(), random = Math.random }) {
  const check = validateCheckout(fields, { now });
  if (!check.valid) {
    const first = Object.keys(check.errors)[0];
    throw new RangeError(`Cannot build order: ${check.errors[first]}`);
  }
  const priced = priceCart(cart, products, fields.deliveryMethod);
  if (priced.lines.length === 0) {
    throw new RangeError('Cannot place an empty order.');
  }
  const trim = (key) => String(fields[key] ?? '').trim();
  const cardName = trim('cardName');
  const isCourier = fields.deliveryMethod === 'courier';
  return {
    number: createOrderNumber(now, random),
    placedAt: now.toISOString(),
    isSample: true,
    email: trim('email'),
    name: isCourier ? `${trim('firstName')} ${trim('lastName')}` : cardName,
    deliveryMethod: fields.deliveryMethod,
    address: isCourier
      ? {
          line1: trim('address1'),
          line2: trim('address2'),
          city: trim('city'),
          postcode: normalisePostcode(trim('postcode')),
        }
      : null,
    lines: priced.lines.map((line) => ({
      productId: line.productId,
      code: line.product.code,
      name: line.product.name,
      option: line.option,
      qty: line.qty,
      unitPrice: line.unitPrice,
      lineTotal: line.lineTotal,
      image: line.product.image,
      imageAlt: line.product.imageAlt,
    })),
    subtotal: priced.subtotal,
    delivery: priced.delivery,
    total: priced.total,
    cardLast4: cardDigits(fields.cardNumber).slice(-4),
  };
}

/**
 * Formats an ISO timestamp as a British long date, e.g. "27 December 2026".
 *
 * @param {unknown} iso - ISO timestamp.
 * @returns {string} Formatted date, or "" when the input cannot be parsed.
 */
export function formatOrderDate(iso) {
  const date = new Date(String(iso ?? ''));
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  return `${date.getUTCDate()} ${MONTH_NAMES[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}
