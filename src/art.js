/**
 * Pure SVG drawing builders for HARD PRESS.
 *
 * Every function here returns a string of SVG markup and has no access to the
 * DOM, storage or the clock, so the drawings can be unit-tested in Node and
 * dropped into the page with innerHTML.
 */
import { escapeHtml, roundTo, scaleTable } from './lib.js';

export const SLOT_LABELS = Object.freeze(['A', 'B', 'C']);

/** Palette values for the three table slots: brick oxide, bottle green, fluorescence. */
const SLOT_STYLES = Object.freeze([
  {
    fill: '#b23a2a',
    stroke: '#b23a2a',
    letterClass: 'ts-letter',
    facet: '#f2f4ef',
    facetOpacity: 0.5,
  },
  {
    fill: '#143d35',
    stroke: '#143d35',
    letterClass: 'ts-letter',
    facet: '#f2f4ef',
    facetOpacity: 0.45,
  },
  {
    fill: '#d9f24b',
    stroke: '#143d35',
    letterClass: 'ts-letter ts-letter--dark',
    facet: '#143d35',
    facetOpacity: 0.5,
  },
]);

const SLOT_CENTRES = Object.freeze([150, 450, 750]);
const BASELINE_Y = 282;
const DEFAULT_TARGET_PX = 236;
const VIEW_WIDTH = 900;
const VIEW_HEIGHT = 348;
const INK = '#143d35';
const LIGHT = '#f2f4ef';
const GALV = '#d8ddd3';
const RULE = 'rgba(20, 61, 53, 0.28)';

/**
 * Rounds a millimetre value to two decimals and prints it without a unit.
 *
 * @param {number} value - Millimetres.
 * @returns {string} For example "6.86".
 */
function mm(value) {
  return roundTo(value, 2).toFixed(2);
}

/**
 * Builds an SVG polygon points attribute from coordinate pairs.
 *
 * @param {readonly (readonly [number, number])[]} points - Coordinates.
 * @returns {string} Points string.
 */
function pointsAttr(points) {
  return points.map(([x, y]) => `${roundTo(x, 2)},${roundTo(y, 2)}`).join(' ');
}

/**
 * Returns the vertices of a regular polygon.
 *
 * @param {number} cx - Centre x.
 * @param {number} cy - Centre y.
 * @param {number} radius - Circumradius in pixels.
 * @param {number} sides - Number of sides.
 * @param {number} rotationDeg - Rotation offset in degrees.
 * @returns {[number, number][]} Vertices.
 */
function regularPolygon(cx, cy, radius, sides, rotationDeg) {
  const points = [];
  for (let index = 0; index < sides; index += 1) {
    const angle = ((rotationDeg + (index * 360) / sides) * Math.PI) / 180;
    points.push([cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius]);
  }
  return points;
}

/**
 * Returns the eight vertices of a cut-corner rectangle (emerald outline).
 *
 * @param {number} cx - Centre x.
 * @param {number} cy - Centre y.
 * @param {number} width - Full width in pixels.
 * @param {number} height - Full height in pixels.
 * @param {number} [cutRatio=0.16] - Corner cut as a fraction of the shorter side.
 * @returns {[number, number][]} Vertices clockwise from the top-left cut.
 */
function emeraldPolygon(cx, cy, width, height, cutRatio = 0.16) {
  const halfW = width / 2;
  const halfH = height / 2;
  const cut = Math.min(width, height) * cutRatio;
  return [
    [cx - halfW + cut, cy - halfH],
    [cx + halfW - cut, cy - halfH],
    [cx + halfW, cy - halfH + cut],
    [cx + halfW, cy + halfH - cut],
    [cx + halfW - cut, cy + halfH],
    [cx - halfW + cut, cy + halfH],
    [cx - halfW, cy + halfH - cut],
    [cx - halfW, cy - halfH + cut],
  ];
}

/**
 * Scales polygon points about a centre.
 *
 * @param {readonly [number, number][]} points - Polygon vertices.
 * @param {number} cx - Centre x.
 * @param {number} cy - Centre y.
 * @param {number} factor - Scale factor.
 * @returns {[number, number][]} Scaled vertices.
 */
function scalePolygon(points, cx, cy, factor) {
  return points.map(([x, y]) => [cx + (x - cx) * factor, cy + (y - cy) * factor]);
}

/**
 * Draws a line element.
 *
 * @param {number} x1 - Start x.
 * @param {number} y1 - Start y.
 * @param {number} x2 - End x.
 * @param {number} y2 - End y.
 * @returns {string} SVG line markup.
 */
function line(x1, y1, x2, y2) {
  return `<line x1="${roundTo(x1, 2)}" y1="${roundTo(y1, 2)}" x2="${roundTo(x2, 2)}" y2="${roundTo(y2, 2)}" />`;
}

/**
 * Builds the facet overlay lines for a round brilliant seen face-up.
 *
 * @param {number} cx - Centre x.
 * @param {number} cy - Centre y.
 * @param {number} radius - Stone radius in pixels.
 * @returns {string[]} SVG markup fragments.
 */
function roundFacets(cx, cy, radius) {
  const tableRadius = radius * 0.56;
  const girdleRadius = radius * 0.84;
  const parts = [
    `<polygon points="${pointsAttr(regularPolygon(cx, cy, tableRadius, 8, 22.5))}" />`,
    `<polygon points="${pointsAttr(regularPolygon(cx, cy, girdleRadius, 8, 0))}" />`,
    `<circle cx="${roundTo(cx, 2)}" cy="${roundTo(cy, 2)}" r="${roundTo(tableRadius * 0.5, 2)}" />`,
  ];
  for (let index = 0; index < 8; index += 1) {
    const outer = ((22.5 + index * 45) * Math.PI) / 180;
    const inner = (index * 45 * Math.PI) / 180;
    parts.push(
      line(
        cx + Math.cos(outer) * tableRadius,
        cy + Math.sin(outer) * tableRadius,
        cx + Math.cos(outer) * radius * 0.98,
        cy + Math.sin(outer) * radius * 0.98,
      ),
    );
    parts.push(
      line(
        cx + Math.cos(inner) * girdleRadius,
        cy + Math.sin(inner) * girdleRadius,
        cx + Math.cos(inner) * radius * 0.98,
        cy + Math.sin(inner) * radius * 0.98,
      ),
    );
  }
  return parts;
}

/**
 * Builds the facet overlay for an oval brilliant seen face-up.
 *
 * @param {number} cx - Centre x.
 * @param {number} cy - Centre y.
 * @param {number} rx - Half width in pixels.
 * @param {number} ry - Half height in pixels.
 * @returns {string[]} SVG markup fragments.
 */
function ovalFacets(cx, cy, rx, ry) {
  const parts = [
    `<ellipse cx="${roundTo(cx, 2)}" cy="${roundTo(cy, 2)}" rx="${roundTo(rx * 0.52, 2)}" ry="${roundTo(ry * 0.52, 2)}" />`,
    `<ellipse cx="${roundTo(cx, 2)}" cy="${roundTo(cy, 2)}" rx="${roundTo(rx * 0.8, 2)}" ry="${roundTo(ry * 0.8, 2)}" />`,
    line(cx - rx * 0.52, cy, cx + rx * 0.52, cy),
  ];
  for (let index = 0; index < 8; index += 1) {
    const angle = ((22.5 + index * 45) * Math.PI) / 180;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    parts.push(
      line(cx + cos * rx * 0.52, cy + sin * ry * 0.52, cx + cos * rx * 0.96, cy + sin * ry * 0.96),
    );
  }
  return parts;
}

/**
 * Builds the step facets for an emerald cut seen face-up.
 *
 * @param {number} cx - Centre x.
 * @param {number} cy - Centre y.
 * @param {number} width - Full width in pixels.
 * @param {number} height - Full height in pixels.
 * @returns {string[]} SVG markup fragments.
 */
function emeraldFacets(cx, cy, width, height) {
  const outer = emeraldPolygon(cx, cy, width, height);
  const parts = [
    `<polygon points="${pointsAttr(scalePolygon(outer, cx, cy, 0.76))}" />`,
    `<polygon points="${pointsAttr(scalePolygon(outer, cx, cy, 0.48))}" />`,
  ];
  for (const side of [-1, 1]) {
    parts.push(
      line(
        cx + side * width * 0.17,
        cy - height * 0.48,
        cx + side * width * 0.17,
        cy + height * 0.48,
      ),
    );
    parts.push(
      line(
        cx + side * width * 0.34,
        cy - height * 0.38,
        cx + side * width * 0.34,
        cy + height * 0.38,
      ),
    );
  }
  return parts;
}

/**
 * Draws one coloured stone shape at a given centre and size.
 *
 * @param {{ shapeKey: string, fill: string, stroke: string, facet: string, facetOpacity: number }} style - Slot style.
 * @param {string} shapeKey - "round", "oval" or "emerald".
 * @param {number} cx - Centre x.
 * @param {number} cy - Centre y.
 * @param {number} width - Full width in pixels.
 * @param {number} height - Full height in pixels.
 * @returns {string} SVG markup for the stone.
 */
function stoneShape(style, shapeKey, cx, cy, width, height) {
  const rx = width / 2;
  const ry = height / 2;
  let silhouette = '';
  let facets = [];
  if (shapeKey === 'round') {
    silhouette = `<circle cx="${roundTo(cx, 2)}" cy="${roundTo(cy, 2)}" r="${roundTo(rx, 2)}" />`;
    facets = roundFacets(cx, cy, rx);
  } else if (shapeKey === 'oval') {
    silhouette = `<ellipse cx="${roundTo(cx, 2)}" cy="${roundTo(cy, 2)}" rx="${roundTo(rx, 2)}" ry="${roundTo(ry, 2)}" />`;
    facets = ovalFacets(cx, cy, rx, ry);
  } else {
    silhouette = `<polygon points="${pointsAttr(emeraldPolygon(cx, cy, width, height))}" />`;
    facets = emeraldFacets(cx, cy, width, height);
  }
  return [
    `<g fill="${style.fill}" stroke="${style.stroke}" stroke-width="2.5" stroke-linejoin="round">${silhouette}</g>`,
    `<g fill="none" stroke="${style.facet}" stroke-opacity="${style.facetOpacity}" stroke-width="1.4" stroke-linejoin="round">${facets.join('')}</g>`,
  ].join('');
}

/**
 * Draws an empty slot placeholder: a dashed box with a diamond outline.
 *
 * @param {number} cx - Slot centre x.
 * @param {number} cy - Centre y for the placeholder.
 * @returns {string} SVG markup.
 */
function emptySlot(cx, cy) {
  return [
    `<rect x="${cx - 58}" y="${cy - 72}" width="116" height="144" fill="none" stroke="${RULE}" stroke-width="1.5" stroke-dasharray="6 6" />`,
    `<path d="M${cx - 20} ${cy - 30} L${cx + 20} ${cy - 30} L${cx + 34} ${cy - 12} L${cx} ${cy + 34} L${cx - 34} ${cy - 12} Z" fill="none" stroke="${RULE}" stroke-width="1.5" stroke-dasharray="4 5" />`,
  ].join('');
}

/**
 * Draws the slot letter chip.
 *
 * @param {number} cx - Slot centre x.
 * @param {number} index - Slot index, 0–2.
 * @returns {string} SVG markup.
 */
function slotChip(cx, index) {
  const style = SLOT_STYLES[index];
  const x = cx - 118;
  const y = 38;
  return [
    `<rect x="${x}" y="${y}" width="24" height="24" fill="${style.fill}" stroke="${style.stroke === style.fill ? INK : style.stroke}" stroke-width="2" />`,
    `<text x="${x + 12}" y="${y + 16.5}" text-anchor="middle" class="${style.letterClass}">${SLOT_LABELS[index]}</text>`,
  ].join('');
}

/**
 * Draws the background grid and baseline of the scale drawing.
 *
 * @param {string} patternId - Unique id for the grid pattern.
 * @returns {string} SVG markup.
 */
function drawingFrame(patternId) {
  const ticks = [];
  for (let x = 30; x <= VIEW_WIDTH - 30; x += 30) {
    ticks.push(line(x, BASELINE_Y, x, BASELINE_Y + (x % 150 === 0 ? 8 : 5)));
  }
  return [
    `<defs><pattern id="${patternId}" width="30" height="30" patternUnits="userSpaceOnUse">`,
    `<path d="M30 0H0V30" fill="none" stroke="${GALV}" stroke-width="1" /></pattern></defs>`,
    `<rect width="${VIEW_WIDTH}" height="${VIEW_HEIGHT}" fill="${LIGHT}" />`,
    `<rect width="${VIEW_WIDTH}" height="${VIEW_HEIGHT}" fill="url(#${patternId})" />`,
    `<line x1="20" y1="${BASELINE_Y}" x2="${VIEW_WIDTH - 20}" y2="${BASELINE_Y}" stroke="${INK}" stroke-width="2" />`,
    `<g stroke="${INK}" stroke-width="1.5">${ticks.join('')}</g>`,
  ].join('');
}

/**
 * Describes one slotted stone for the SVG's accessible title and data attributes.
 *
 * @param {import('./data.js').Product} product - Stone product.
 * @param {number} index - Slot index.
 * @returns {string} Human-readable sentence fragment.
 */
function describeStone(product, index) {
  const { length, width, shape, carat } = product.stone;
  return `${SLOT_LABELS[index]}: ${product.name}, ${shape.toLowerCase()}, ${mm(length)} by ${mm(width)} millimetres, ${carat} carats`;
}

/**
 * Draws one occupied slot: stone, dimension lines, name and measurements.
 *
 * @param {import('./data.js').Product} product - Stone product.
 * @param {{ widthMm: number, heightMm: number, widthPx: number, heightPx: number }} shape - Scaled shape from scaleTable.
 * @param {number} index - Slot index.
 * @returns {string} SVG markup.
 */
function occupiedSlot(product, shape, index) {
  const cx = SLOT_CENTRES[index];
  const style = SLOT_STYLES[index];
  const cy = BASELINE_Y - shape.heightPx / 2;
  const { length, width, carat } = product.stone;
  const dimY = BASELINE_Y - shape.heightPx - 12;
  return [
    `<line x1="${cx}" y1="34" x2="${cx}" y2="${BASELINE_Y}" stroke="${INK}" stroke-opacity="0.18" stroke-width="1" stroke-dasharray="3 5" />`,
    `<g data-stone-id="${escapeHtml(product.id)}" data-stone-shape="${escapeHtml(shape.shapeKey)}" data-width-mm="${mm(shape.widthMm)}" data-width-px="${shape.widthPx}">`,
    stoneShape(style, shape.shapeKey, cx, cy, shape.widthPx, shape.heightPx),
    `<g stroke="${INK}" stroke-width="1.2" stroke-opacity="0.7">`,
    `<line x1="${roundTo(cx - shape.widthPx / 2, 2)}" y1="${roundTo(dimY, 2)}" x2="${roundTo(cx + shape.widthPx / 2, 2)}" y2="${roundTo(dimY, 2)}" />`,
    `<line x1="${roundTo(cx - shape.widthPx / 2, 2)}" y1="${roundTo(dimY - 5, 2)}" x2="${roundTo(cx - shape.widthPx / 2, 2)}" y2="${roundTo(dimY + 5, 2)}" />`,
    `<line x1="${roundTo(cx + shape.widthPx / 2, 2)}" y1="${roundTo(dimY - 5, 2)}" x2="${roundTo(cx + shape.widthPx / 2, 2)}" y2="${roundTo(dimY + 5, 2)}" />`,
    `</g>`,
    `<text x="${cx}" y="${roundTo(dimY - 8, 2)}" text-anchor="middle" class="ts-dims">${mm(length)} × ${mm(width)} mm</text>`,
    `<text x="${cx}" y="${BASELINE_Y + 27}" text-anchor="middle" class="ts-name">${escapeHtml(product.name)}</text>`,
    `<text x="${cx}" y="${BASELINE_Y + 46}" text-anchor="middle" class="ts-dims">${carat.toFixed(2)} ct · ${escapeHtml(product.stone.shape)}</text>`,
    `</g>`,
  ].join('');
}

/**
 * Builds the complete scale drawing for The Table.
 *
 * Stones are drawn with one shared scale so the largest face-up length is
 * `targetPx` pixels wide in the 900 × 348 viewBox. Empty slots are shown as
 * dashed placeholders so it is clear the table has room for three.
 *
 * @param {readonly import('./data.js').Product[]} stoneProducts - Up to three stone products, in slot order.
 * @param {{ targetPx?: number, patternId?: string }} [options] - Drawing options.
 * @returns {{ svg: string, label: string }} SVG markup and its accessible description.
 * @throws {RangeError | TypeError} When a product is not a stone or the target size is invalid.
 */
export function tableScaleSvg(stoneProducts, options = {}) {
  const targetPx = options.targetPx ?? DEFAULT_TARGET_PX;
  const patternId = options.patternId ?? 'table-scale-grid';
  const model = scaleTable(stoneProducts, targetPx);
  const slotParts = [];
  for (let index = 0; index < SLOT_LABELS.length; index += 1) {
    const product = stoneProducts[index];
    const shape = model.shapes[index];
    if (product && shape) {
      slotParts.push(occupiedSlot(product, shape, index));
    } else {
      const cy = BASELINE_Y - 86;
      slotParts.push(
        `<g data-empty-slot="${SLOT_LABELS[index]}">${emptySlot(SLOT_CENTRES[index], cy)}<text x="${SLOT_CENTRES[index]}" y="${BASELINE_Y + 27}" text-anchor="middle" class="ts-dims">Empty slot</text></g>`,
      );
    }
    slotParts.push(slotChip(SLOT_CENTRES[index], index));
  }
  const pxPerMm = roundTo(model.scale, 1);
  const drawn = stoneProducts.map(describeStone);
  const label =
    drawn.length > 0
      ? `Loose stones drawn to one scale. ${drawn.join('; ')}.`
      : 'An empty table with three numbered slots, drawn to one scale.';
  const svg = [
    `<svg class="table-scale" viewBox="0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}" role="img" aria-labelledby="${escapeHtml(patternId)}-title" data-stone-count="${stoneProducts.length}" preserveAspectRatio="xMidYMid meet">`,
    `<title id="${escapeHtml(patternId)}-title">${escapeHtml(label)}</title>`,
    drawingFrame(escapeHtml(patternId)),
    `<text x="24" y="22" class="ts-note">DRAWN TO ONE SCALE</text>`,
    `<text x="${VIEW_WIDTH - 24}" y="22" text-anchor="end" class="ts-note">${pxPerMm > 0 ? `1 MM = ${pxPerMm} PX` : 'NO STONES'}</text>`,
    slotParts.join(''),
    `</svg>`,
  ].join('');
  return { svg, label };
}
