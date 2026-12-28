/**
 * Static catalogue and editorial content for HARD PRESS.
 *
 * Everything in this file is fictional: the shop, people, prices, report
 * numbers and stock are invented for a sample storefront. The module is pure
 * data with no side effects so it can be imported by the browser app, the
 * static server-side tests and any future build step.
 */

export const BRAND = Object.freeze({
  name: 'ZAVERI & CO.',
  tagline: 'Fine Diamonds & High Jewellery · Mumbai',
  address: '14 Rope Walk Lane, Kala Ghoda, Mumbai 400001',
  addressLines: ['14 Rope Walk Lane', 'Kala Ghoda', 'Fort, Mumbai', '400001'],
  phone: '+91 22 4890 1321',
  phoneHref: 'tel:+912248901321',
  email: 'salon@zaveri.example',
  hours: 'Tuesday–Sunday, 11:00–19:30',
  hoursShort: 'Tue–Sun, 11–7:30',
  founded: '1986',
  people: [
    {
      name: 'Meera Deshmukh',
      role: 'Chief Gemmologist. Grades every stone before it enters the vault.',
    },
    {
      name: 'Raghavendra Rao',
      role: 'Master Karigar. Hand-forges platinum and 18k settings in our Mumbai atelier.',
    },
    {
      name: 'Ananya Kapoor',
      role: 'Salon Director. Oversees private viewings, bespoke commissions and insured dispatch.',
    },
  ],
});

export const SAMPLE_NOTICE =
  'Sample storefront. Every stone, report number, person, price and order here is invented; nothing can be bought and no card is charged.';

export const TABLE_META = Object.freeze({
  name: 'The Table',
  max: 3,
  storageLimitNote: 'Kept in this browser only.',
});

export const DELIVERY = Object.freeze({
  freeThreshold: 50000,
  courierFee: 1200,
  courierLabel: 'Insured courier (2–3 working days)',
  collectLabel: 'Collect from the Kala Ghoda salon (Tue–Sun, 11–7:30)',
  note: 'Complimentary insured delivery over ₹50,000; otherwise ₹1,200. Salon collection is always complimentary.',
});

export const CATEGORIES = Object.freeze([
  {
    id: 'stones',
    label: 'Loose stones',
    singular: 'Loose stone',
    code: 'L',
    blurb: 'Certified, priced by the carat, ready to set — or to keep in a drawer and look at.',
  },
  {
    id: 'rings',
    label: 'Rings',
    singular: 'Ring',
    code: 'R',
    blurb:
      'Mostly platinum, plus one hand-carved 92.5 silver kada. Finished properly, sized once for free in the first year.',
  },
  {
    id: 'necklaces',
    label: 'Necklaces',
    singular: 'Necklace',
    code: 'N',
    blurb: 'Pendants and collars. Two of each, because we would rather make a few carefully.',
  },
  {
    id: 'earrings',
    label: 'Earrings',
    singular: 'Earrings',
    code: 'E',
    blurb: 'Studs and huggies with real platinum backs, not mystery metal.',
  },
]);

export const SORT_OPTIONS = Object.freeze([
  { id: 'featured', label: 'Bench order' },
  { id: 'price-asc', label: 'Price: low to high' },
  { id: 'price-desc', label: 'Price: high to low' },
  { id: 'carat-desc', label: 'Carat: high to low' },
  { id: 'name-asc', label: 'Name: A–Z' },
]);

const HONEST_STONE_NOTE_TITLES = [
  "What you're paying for",
  'The flaw we would mention',
  'At arm’s length',
];

/**
 * @typedef {object} OptionChoice
 * @property {string} label - What the choice is called, e.g. "Size".
 * @property {string[]} values - Allowed values.
 * @property {string} defaultValue - Value selected when the product first loads.
 * @property {string} hint - Plain-English note under the selector.
 */

/**
 * @typedef {object} LoupeInfo
 * @property {number} scale - Magnification applied by the loupe toggle.
 * @property {string} origin - CSS transform-origin that centres the stone.
 * @property {string} note - What the visitor is looking at while zoomed.
 */

/**
 * @typedef {object} StoneData
 * @property {number} carat - Weight in carats.
 * @property {string} shape - Display name of the cut.
 * @property {'round' | 'oval' | 'emerald'} shapeKey - Geometry used by The Table drawing.
 * @property {string} colour - GIA colour grade letter.
 * @property {string} clarity - GIA clarity grade.
 * @property {string | null} cut - Cut grade, or null where the lab does not issue one.
 * @property {string} polish - Polish grade.
 * @property {string} symmetry - Symmetry grade.
 * @property {string} fluorescence - Fluorescence description.
 * @property {string} culet - Culet description.
 * @property {string} report - Lab name, GIA or IGI.
 * @property {string} reportNo - Fictional report number.
 * @property {number} length - Longest face-up dimension in millimetres.
 * @property {number} width - Shorter face-up dimension in millimetres.
 * @property {number} depth - Depth in millimetres.
 * @property {number} tablePct - Table percentage.
 * @property {number} depthPct - Depth percentage.
 * @property {LoupeInfo} loupe - Loupe toggle behaviour for the product image.
 */

/**
 * @typedef {object} Product
 * @property {string} id - URL-safe identifier used by product.html?id=...
 * @property {string} code - Human catalogue code, e.g. "L–01".
 * @property {string} category - One of the CATEGORIES ids.
 * @property {string} name - Product name.
 * @property {number} price - Whole Indian rupees, inclusive of taxes.
 * @property {number} caratTotal - Total carat weight, used for sorting; 0 for pieces with no diamonds.
 * @property {string} image - Path to the product image.
 * @property {string} imageAlt - Alternative text for the image.
 * @property {string} meta - Short specification line for cards and summaries.
 * @property {string} short - One-sentence card blurb.
 * @property {string} description - Product page introduction.
 * @property {OptionChoice | null} options - The single purchasable option, if any.
 * @property {{ label: string, value: string }[]} specs - Ledger rows for the product page.
 * @property {{ title: string, body: string }[]} notes - The honest bit.
 * @property {StoneData} [stone] - Present on loose stones only.
 */

/** @type {Product[]} */
export const PRODUCTS = [
  {
    id: 'the-121',
    code: 'L–01',
    category: 'stones',
    name: 'The 1.21',
    price: 485000,
    caratTotal: 1.21,
    image: 'assets/img/stone-121.jpg',
    imageAlt: 'A round brilliant-cut diamond held in steel tweezers against dark green cloth.',
    meta: '1.21 ct · Round brilliant · G · VS1',
    short: 'A well-behaved round brilliant with one small secret near the girdle.',
    description:
      'A 1.21 ct round brilliant, G colour, VS1 clarity, with excellent cut, polish and symmetry. It faces up white, returns plenty of light, and has a feather under the left star facet that you will only find if you go looking for it. We did. That is rather the job.',
    options: null,
    specs: [
      { label: 'Carat', value: '1.21 ct' },
      { label: 'Shape', value: 'Round brilliant' },
      { label: 'Colour', value: 'G' },
      { label: 'Clarity', value: 'VS1' },
      { label: 'Cut', value: 'Excellent' },
      { label: 'Measurements', value: '6.86 × 6.82 × 4.24 mm' },
      { label: 'Table / depth', value: '58% / 62.1%' },
      { label: 'Polish / symmetry', value: 'Excellent / Excellent' },
      { label: 'Fluorescence', value: 'None' },
      { label: 'Report', value: 'GIA 6482190374 (sample)' },
    ],
    notes: [
      {
        title: HONEST_STONE_NOTE_TITLES[0],
        body: 'A proper triple-excellent round brilliant at a weight people actually ask for. The cut does the work here: clean bright return, no dark ring under the table, no mush in the middle.',
      },
      {
        title: HONEST_STONE_NOTE_TITLES[1],
        body: 'A feather, under a millimetre long, tucked under the left star facet at about eight o’clock. At 8× you can find it. At 40 cm you cannot. It does not reach the surface and it is not going anywhere.',
      },
      {
        title: HONEST_STONE_NOTE_TITLES[2],
        body: 'It reads white in daylight and in a warmly lit room. Set it in platinum and nobody will ask whether it is a G. Cheaper stones exist at this weight; they are usually hiding something or cut thin.',
      },
    ],
    stone: {
      carat: 1.21,
      shape: 'Round brilliant',
      shapeKey: 'round',
      colour: 'G',
      clarity: 'VS1',
      cut: 'Excellent',
      polish: 'Excellent',
      symmetry: 'Excellent',
      fluorescence: 'None',
      culet: 'None',
      report: 'GIA',
      reportNo: '6482190374',
      length: 6.86,
      width: 6.82,
      depth: 4.24,
      tablePct: 58,
      depthPct: 62.1,
      loupe: {
        scale: 8,
        origin: '50% 57%',
        note: 'At 8× the feather under the left star facet shows up at about eight o’clock. Tiny, internal, and nowhere near the surface. You asked; we showed you.',
      },
    },
  },
  {
    id: 'the-102-oval',
    code: 'L–02',
    category: 'stones',
    name: 'The 1.02 Oval',
    price: 342000,
    caratTotal: 1.02,
    image: 'assets/img/stone-oval.jpg',
    imageAlt: 'An oval-cut diamond resting on dark volcanic rock.',
    meta: '1.02 ct · Oval brilliant · H · SI1',
    short: 'Longer than it is wide, which is the whole point of an oval.',
    description:
      'A 1.02 ct oval brilliant, H colour, SI1 clarity, with excellent polish and very good symmetry. Ovals buy you spread: this one is 7.34 mm long, so it covers more finger than a round of the same weight. GIA does not issue a cut grade for ovals, so we grade them ourselves and tell you what we see.',
    options: null,
    specs: [
      { label: 'Carat', value: '1.02 ct' },
      { label: 'Shape', value: 'Oval brilliant' },
      { label: 'Colour', value: 'H' },
      { label: 'Clarity', value: 'SI1' },
      { label: 'Cut', value: 'No lab grade; our read: good' },
      { label: 'Measurements', value: '7.34 × 5.27 × 3.34 mm' },
      { label: 'Table / depth', value: '59% / 63.4%' },
      { label: 'Polish / symmetry', value: 'Excellent / Very good' },
      { label: 'Fluorescence', value: 'Faint' },
      { label: 'Report', value: 'GIA 2478910356 (sample)' },
    ],
    notes: [
      {
        title: HONEST_STONE_NOTE_TITLES[0],
        body: 'Spread, mostly. An oval at 1.02 ct faces up about half a millimetre wider than a round at the same weight, and it looks a good deal larger than its carat number suggests.',
      },
      {
        title: HONEST_STONE_NOTE_TITLES[1],
        body: 'A small crystal under the table, visible in the loupe and quiet at arm’s length. SI1 is where the value lives: one grade cleaner and this stone is tens of thousands of rupees more.',
      },
      {
        title: HONEST_STONE_NOTE_TITLES[2],
        body: 'The H is a soft white rather than a cold white. In platinum it faces up clean; beside a D colour it would look slightly warmer. Almost nobody owns a D colour to compare it with.',
      },
    ],
    stone: {
      carat: 1.02,
      shape: 'Oval brilliant',
      shapeKey: 'oval',
      colour: 'H',
      clarity: 'SI1',
      cut: null,
      polish: 'Excellent',
      symmetry: 'Very good',
      fluorescence: 'Faint',
      culet: 'None',
      report: 'GIA',
      reportNo: '2478910356',
      length: 7.34,
      width: 5.27,
      depth: 3.34,
      tablePct: 59,
      depthPct: 63.4,
      loupe: {
        scale: 8,
        origin: '48% 66%',
        note: 'At 8× there is a small crystal just left of centre under the table. In normal light it disappears into the facet pattern; it is not a reason to say no, just a reason the price is what it is.',
      },
    },
  },
  {
    id: 'the-074-emerald',
    code: 'L–03',
    category: 'stones',
    name: 'The 0.74 Emerald',
    price: 218000,
    caratTotal: 0.74,
    image: 'assets/img/stone-emerald.jpg',
    imageAlt: 'An emerald-cut diamond on dark, ridged fabric.',
    meta: '0.74 ct · Emerald cut · F · VS2',
    short:
      'Step-cut, bright white, and honest about every inclusion. There is almost nothing to hide.',
    description:
      'A 0.74 ct emerald-cut diamond, F colour, VS2 clarity. Step cuts are like a window with the curtains open: there is nowhere for a flaw or a dull facet to hide. This one is unusually clean and white for the money. It is also the smallest face-up stone on the table, because that is what an emerald cut at 0.74 ct is.',
    options: null,
    specs: [
      { label: 'Carat', value: '0.74 ct' },
      { label: 'Shape', value: 'Emerald cut' },
      { label: 'Colour', value: 'F' },
      { label: 'Clarity', value: 'VS2' },
      { label: 'Cut', value: 'No lab grade; our read: good' },
      { label: 'Measurements', value: '6.44 × 4.71 × 3.11 mm' },
      { label: 'Table / depth', value: '64% / 66.0%' },
      { label: 'Polish / symmetry', value: 'Excellent / Very good' },
      { label: 'Fluorescence', value: 'None' },
      { label: 'Report', value: 'IGI 604118729 (sample)' },
    ],
    notes: [
      {
        title: HONEST_STONE_NOTE_TITLES[0],
        body: 'Colour and clarity. An F-colour, VS2 emerald cut with clean steps is not easy to find under a carat. You are paying for quality per carat, not for size.',
      },
      {
        title: HONEST_STONE_NOTE_TITLES[1],
        body: 'A pin-dot inclusion just off-centre and a faint grain line along one step. In a brilliant cut they would vanish; in a step cut you can see them if you look. They read as part of the pattern rather than damage.',
      },
      {
        title: HONEST_STONE_NOTE_TITLES[2],
        body: 'It faces up noticeably smaller than the 1.02 oval and a little smaller than a 0.74 round would. If spread matters most, keep walking; if you want a crisp, glassy rectangle that throws white light, this is the pick of the table.',
      },
    ],
    stone: {
      carat: 0.74,
      shape: 'Emerald cut',
      shapeKey: 'emerald',
      colour: 'F',
      clarity: 'VS2',
      cut: null,
      polish: 'Excellent',
      symmetry: 'Very good',
      fluorescence: 'None',
      culet: 'None',
      report: 'IGI',
      reportNo: '604118729',
      length: 6.44,
      width: 4.71,
      depth: 3.11,
      tablePct: 64,
      depthPct: 66,
      loupe: {
        scale: 8,
        origin: '50% 50%',
        note: 'At 8× you can see the pin-dot inclusion just off-centre and a faint grain line along one step. Step cuts keep nothing secret. That is the trade: fewer sparks, cleaner light.',
      },
    },
  },
  {
    id: 'the-052',
    code: 'L–04',
    category: 'stones',
    name: 'The 0.52',
    price: 129000,
    caratTotal: 0.52,
    image: 'assets/img/stone-052.jpg',
    imageAlt: 'A round brilliant-cut diamond seen close through a loupe on a dark bench.',
    meta: '0.52 ct · Round brilliant · I · SI2',
    short: 'The sensible one. Small, sparky and priced so you can stop overthinking.',
    description:
      'A 0.52 ct round brilliant, I colour, SI2 clarity, very good cut. It is the least expensive stone on the table and we are not going to pretend otherwise. It is still a properly proportioned round brilliant that returns light; it simply has more personality on paper. For a pendant, a second stud or a ring for someone who does not want a carriage clock on their hand, it makes a lot of sense.',
    options: null,
    specs: [
      { label: 'Carat', value: '0.52 ct' },
      { label: 'Shape', value: 'Round brilliant' },
      { label: 'Colour', value: 'I' },
      { label: 'Clarity', value: 'SI2' },
      { label: 'Cut', value: 'Very good' },
      { label: 'Measurements', value: '5.22 × 5.18 × 3.20 mm' },
      { label: 'Table / depth', value: '60% / 61.8%' },
      { label: 'Polish / symmetry', value: 'Very good / Very good' },
      { label: 'Fluorescence', value: 'Medium' },
      { label: 'Report', value: 'GIA 1497622083 (sample)' },
    ],
    notes: [
      {
        title: HONEST_STONE_NOTE_TITLES[0],
        body: 'A well-made small round brilliant and not much else. At this price most of what you are paying for is the cut and the paperwork, which is exactly how it should be.',
      },
      {
        title: HONEST_STONE_NOTE_TITLES[1],
        body: 'Three things. The I colour shows a faint warmth from the side. There is a white feather at the girdle at about seven o’clock. And the stone has medium fluorescence, so it lifts slightly in strong daylight and does nothing at all indoors.',
      },
      {
        title: HONEST_STONE_NOTE_TITLES[2],
        body: 'In a bezel pendant or a low ring setting, nobody will see the warmth. They will see a bright half-carat round. If you are choosing between this and a bigger, worse-cut stone, choose this.',
      },
    ],
    stone: {
      carat: 0.52,
      shape: 'Round brilliant',
      shapeKey: 'round',
      colour: 'I',
      clarity: 'SI2',
      cut: 'Very good',
      polish: 'Very good',
      symmetry: 'Very good',
      fluorescence: 'Medium',
      culet: 'None',
      report: 'GIA',
      reportNo: '1497622083',
      length: 5.22,
      width: 5.18,
      depth: 3.2,
      tablePct: 60,
      depthPct: 61.8,
      loupe: {
        scale: 8,
        origin: '51% 51%',
        note: 'At 8× the feather at the girdle, seven o’clock, is plain to see, and so is the slight warmth of the I colour against the dark ground. Still a lively little stone, just not a flawless one.',
      },
    },
  },
  {
    id: 'tanner-court-solitaire',
    code: 'R–01',
    category: 'rings',
    name: 'Tanner Court Solitaire',
    price: 540000,
    caratTotal: 1.0,
    image: 'assets/img/ring-tanner.jpg',
    imageAlt: 'A platinum solitaire ring with a round brilliant, standing on dark textured stone.',
    meta: 'Platinum · 1.00 ct round brilliant',
    short: 'One stone, four claws, nothing else asking for attention.',
    description:
      'A 1.00 ct round brilliant, G, VS1, held low in a four-claw platinum basket on a 1.8 mm court band. The band is rounded on the inside, so it feels thinner than it looks and disappears on the finger. The setting is deliberately low: it clears coat pockets and tube doors without catching.',
    options: {
      label: 'Size',
      values: ['M', 'N', 'O', 'P', 'Q', 'R'],
      defaultValue: 'N',
      hint: 'UK sizes. First resize free within 12 months; others made to order in 10–14 days.',
    },
    specs: [
      { label: 'Centre stone', value: '1.00 ct round brilliant, G, VS1' },
      { label: 'Report', value: 'GIA 2417609315 (sample)' },
      { label: 'Metal', value: 'Platinum 950, London assay hallmark' },
      { label: 'Band', value: '1.8 mm court profile' },
      { label: 'Setting', value: 'Four-claw low basket' },
      { label: 'Size shown', value: 'N (UK)' },
      { label: 'Weight', value: '4.6 g' },
      { label: 'Made', value: 'Handcrafted in our Kala Ghoda atelier, Mumbai' },
    ],
    notes: [
      {
        title: "What you're paying for",
        body: 'The stone, mostly. A G/VS1 triple-excellent round at a full carat, plus a plain, well-made platinum mount that will not need re-tipping every other year.',
      },
      {
        title: 'Why it sits low',
        body: 'The girdle sits about 4.5 mm off the finger. High enough to let light in, low enough that you stop noticing you are wearing it. If you want a cathedral setting that stands to attention, we can make one, but we will ask why.',
      },
      {
        title: 'The honest bit',
        body: 'A 0.95 ct of the same grade would save you around ₹60,000 and look identical across a table. A full carat is a round number and round numbers cost money. That is allowed; just know you are buying the round number as well as the stone.',
      },
    ],
  },
  {
    id: 'the-arch',
    code: 'R–02',
    category: 'rings',
    name: 'The Arch',
    price: 395000,
    caratTotal: 1.08,
    image: 'assets/img/ring-arch.jpg',
    imageAlt:
      'A platinum ring with an emerald-cut centre stone and two baguette shoulders against a dark background.',
    meta: 'Platinum · 0.92 ct emerald cut + baguettes',
    short: 'An emerald-cut centre with two baguette shoulders. Step cuts, no hiding.',
    description:
      'A 0.92 ct emerald-cut centre, H colour, VS1 clarity, held in four claws between two tapered baguette shoulders. The baguettes are set flush into the band so there is nothing to snag and nothing to catch the light that is not meant to be there. It is named after the workshop roof, which is also a straight line with a bit missing at each end.',
    options: {
      label: 'Size',
      values: ['M', 'N', 'O', 'P', 'Q', 'R'],
      defaultValue: 'N',
      hint: 'UK sizes. First resize free within 12 months; others made to order in 10–14 days.',
    },
    specs: [
      { label: 'Centre stone', value: '0.92 ct emerald cut, H, VS1' },
      { label: 'Report', value: 'IGI 598127304 (sample)' },
      { label: 'Shoulders', value: 'Two tapered baguettes, 0.16 ct total, H–VS' },
      { label: 'Metal', value: 'Platinum 950, London assay hallmark' },
      { label: 'Band', value: '2.1 mm at the shoulders, 1.7 mm underneath' },
      { label: 'Setting', value: 'Four-claw centre, flush baguette shoulders' },
      { label: 'Size shown', value: 'N (UK)' },
      { label: 'Made', value: 'Handcrafted in our Kala Ghoda atelier, Mumbai' },
    ],
    notes: [
      {
        title: 'Step cuts show everything',
        body: 'There are no sparkle tricks to hide behind. What you see is the stone: a clean, bright rectangle with a narrow table and no visible inclusions without a loupe. The H colour is a calm white, not a cold one.',
      },
      {
        title: 'The setting',
        body: 'The baguettes sit in the band rather than on top of it, so the ring stays low across the finger. It stacks neatly against a plain band and does not fight a watch.',
      },
      {
        title: 'The honest bit',
        body: 'Emerald cuts face up smaller than rounds for the same carat. The centre here is 0.92 ct, but it covers roughly the same width as a 0.75 ct round. You are buying the shape and the clean line, not the spread.',
      },
    ],
  },
  {
    id: 'oxide-signet',
    code: 'R–03',
    category: 'rings',
    name: 'Oxide Signet',
    price: 185000,
    caratTotal: 0.3,
    image: 'assets/img/ring-signet.jpg',
    imageAlt:
      'A square platinum signet ring with a round brilliant at its centre, photographed on a pale mint block.',
    meta: 'Platinum · 0.25 ct flush-set brilliant',
    short: 'A square platinum signet with a 0.25 ct brilliant sunk flush into the face.',
    description:
      'A proper signet, not a costume one. The face is 11.5 mm square, brushed on top and polished at the edges, with a 0.25 ct round brilliant set flush in the middle and four tiny brilliants parked in the corners. It is low, heavy, and almost impossible to catch on anything. Wear it on the little finger or the ring finger; it does not care.',
    options: {
      label: 'Size',
      values: ['N', 'O', 'P', 'Q', 'R', 'S', 'T'],
      defaultValue: 'Q',
      hint: 'UK sizes. First resize free within 12 months; others made to order in 10–14 days.',
    },
    specs: [
      { label: 'Centre stone', value: '0.25 ct round brilliant, G, SI1' },
      { label: 'Corner stones', value: 'Four brilliants, 0.05 ct total, G, VS' },
      { label: 'Report', value: 'IGI 611204598 (sample, centre stone)' },
      { label: 'Metal', value: 'Platinum 950, London assay hallmark' },
      { label: 'Face', value: '11.5 × 11.5 mm square, 1.6 mm thick' },
      { label: 'Band', value: '3.2 mm at the shoulders, 2.6 mm underneath' },
      { label: 'Finish', value: 'Brushed face, polished edges' },
      { label: 'Made', value: 'Handcrafted in our Kala Ghoda atelier, Mumbai' },
    ],
    notes: [
      {
        title: "Who it's for",
        body: 'People who like jewellery but not fuss. The stone is flush with the face, so it survives desk work, gyms, gardening and small children. It reads as a signet from across a room and as a diamond only when you are close.',
      },
      {
        title: 'The finish',
        body: 'The top is brushed so it does not flash like a mirror; the edges are polished so it looks deliberate. After a year or two the brushing will polish itself where you touch it. That is normal and, we think, rather good.',
      },
      {
        title: 'The honest bit',
        body: 'It is a lot of platinum for the money. The stones are decent, not extraordinary, and the report covers the centre stone only. You are buying a shape and a feeling, and we are not going to pretend otherwise.',
      },
    ],
  },
  {
    id: 'half-court-eternity',
    code: 'R–04',
    category: 'rings',
    name: 'Half-Court Eternity',
    price: 148000,
    caratTotal: 0.28,
    image: 'assets/img/ring-eternity.jpg',
    imageAlt: 'A platinum half-eternity band set with a row of small brilliants on a pale surface.',
    meta: 'Platinum · 0.28 ct total half eternity',
    short: 'Seven small brilliants across the top. Half a circle, because fingers change.',
    description:
      'Seven 0.04 ct round brilliants, 0.28 ct in total, claw-set across the top of a 2.4 mm platinum band. Half-court, not full: the stones run from ten o’clock to two o’clock, which is where they show, and the bottom stays plain so it can be resized when your finger changes size. It is the sensible answer to the eternity ring question.',
    options: {
      label: 'Size',
      values: ['J', 'K', 'L', 'M', 'N', 'O', 'P', 'Q', 'R', 'S'],
      defaultValue: 'N',
      hint: 'UK sizes. First resize free within 12 months; others made to order in 10–14 days.',
    },
    specs: [
      { label: 'Stones', value: 'Seven round brilliants, 0.28 ct total, G, VS2' },
      { label: 'Report', value: 'IGI 603981744 (sample, parcel)' },
      { label: 'Metal', value: 'Platinum 950, London assay hallmark' },
      { label: 'Band', value: '2.4 mm wide, 1.8 mm deep' },
      { label: 'Setting', value: 'Shared-claw, low profile' },
      { label: 'Size shown', value: 'N (UK)' },
      { label: 'Made', value: 'Handcrafted in our Kala Ghoda atelier, Mumbai' },
    ],
    notes: [
      {
        title: 'Why half?',
        body: 'Because a full eternity ring cannot be resized without unsetting it. A half-court gives you the same top-of-finger sparkle, keeps the band comfortable underneath and can be sized like any other ring. Romance is nice; a ring that still fits in ten years is nicer.',
      },
      {
        title: 'The profile',
        body: 'The stones sit almost flush with the band, so it works beside a solitaire or on its own. There is no gallery to trap soap and no high claw to catch on a sleeve.',
      },
      {
        title: 'The honest bit',
        body: 'The stones are small. Seven of them add up to a little over a quarter of a carat, so the effect is a line of light rather than a firework. If you want one big flash, this is not that ring.',
      },
    ],
  },
  {
    id: 'tanner-pendant',
    code: 'N–01',
    category: 'necklaces',
    name: 'Tanner Pendant',
    price: 165000,
    caratTotal: 0.42,
    image: 'assets/img/necklace-tanner.jpg',
    imageAlt:
      'A round diamond pendant with a halo of small stones on a platinum chain, resting on a pale green block.',
    meta: 'Platinum · 0.31 ct brilliant with halo',
    short: 'A 0.31 ct brilliant with a small halo, rub-over set so it never catches on a jumper.',
    description:
      'A 0.31 ct round brilliant, G, VS1, rub-over set in platinum with a halo of fourteen small brilliants, hanging from a 40 cm platinum bead chain. The rub-over edge is smooth, so it survives knitwear, scarves and over-enthusiastic hugs. The halo makes it read closer to a half-carat across a table, without the price of one.',
    options: {
      label: 'Chain',
      values: ['40 cm', '45 cm'],
      defaultValue: '40 cm',
      hint: 'Bead chain in platinum. We can add a 3 cm extender at no extra cost.',
    },
    specs: [
      { label: 'Centre stone', value: '0.31 ct round brilliant, G, VS1' },
      { label: 'Halo', value: 'Fourteen brilliants, 0.11 ct total, G, VS' },
      { label: 'Report', value: 'IGI 601507288 (sample, centre stone)' },
      { label: 'Metal', value: 'Platinum 950' },
      { label: 'Chain', value: 'Bead chain, 1.3 mm beads' },
      { label: 'Setting', value: 'Rub-over with halo and articulated bail' },
      { label: 'Pendant diameter', value: '6.8 mm' },
      { label: 'Made', value: 'Handcrafted in our Kala Ghoda atelier, Mumbai' },
    ],
    notes: [
      {
        title: 'The rub-over',
        body: 'A smooth rim of platinum is pushed over the edge of the centre stone. It looks like a bezel, it protects the girdle, and it never has a claw for a scarf to find.',
      },
      {
        title: 'The halo, honestly',
        body: 'Fourteen small stones add most of the sparkle and a small part of the price. They also collect hand cream. A soft toothbrush, warm water and once a month is all it asks.',
      },
      {
        title: 'The chain',
        body: '40 cm sits on the collarbone on most people; 45 cm sits a little lower. The beads are 1.3 mm, so the chain is visible in its own right. The bail is big enough to slide onto another chain if you change your mind.',
      },
    ],
  },
  {
    id: 'the-sweep',
    code: 'N–02',
    category: 'necklaces',
    name: 'The Sweep',
    price: 238000,
    caratTotal: 0.62,
    image: 'assets/img/necklace-sweep.jpg',
    imageAlt:
      'A curved white-metal collar necklace set with small diamonds and a pear-shaped drop, on bottle-green fabric.',
    meta: 'Platinum · 0.62 ct total collar and drop',
    short:
      'A curved collar of small brilliants with a pear-cut drop. We made six; there will not be more.',
    description:
      'A crescent-shaped platinum collar set with small brilliants, finishing in a 0.14 ct pear-cut drop. It is more look than we usually go in for, and we admit it is not for every neck. Elias made six in 2025 and has no plans for a seventh series. It sits high on the collarbone, does not slide about, and works best with a round neckline or an open shirt collar.',
    options: {
      label: 'Length',
      values: ['41 cm', '43 cm'],
      defaultValue: '41 cm',
      hint: 'End to end, measured along the inner curve. Adjustable to your neck in the arch.',
    },
    specs: [
      { label: 'Stones', value: 'Small brilliants, 0.48 ct total, plus a 0.14 ct pear-cut drop' },
      { label: 'Colour / clarity', value: 'G–H / VS2–SI1' },
      { label: 'Report', value: 'IGI 618032455 (sample, whole piece)' },
      { label: 'Metal', value: 'Platinum 950' },
      { label: 'Length', value: '41 cm as standard; 43 cm to order' },
      { label: 'Setting', value: 'Pavé-set collar, articulated pear drop' },
      { label: 'Edition', value: 'Six made in 2025; this is not a numbered piece' },
      { label: 'Made', value: 'Handcrafted in our Kala Ghoda atelier, Mumbai' },
    ],
    notes: [
      {
        title: 'Why it exists',
        body: 'Elias wanted to make one thing that was not sensible. The collar is built on a hidden platinum frame and pavé-set by hand, which is slow, expensive and the only way to get the curve to sit flat.',
      },
      {
        title: 'The fit',
        body: 'It sits high and stays put. If you have never worn a collar, come in and try it on with the neckline you have in mind; it is the sort of piece that changes completely depending on what is above it.',
      },
      {
        title: 'The honest bit',
        body: 'Pavé this dense needs checking once a year. Bring it in and we will tighten anything loose free for the first two years; after that it is at cost. This is also not an everyday piece. It is for the evenings you remember afterwards.',
      },
    ],
  },
  {
    id: 'two-aperture-studs',
    code: 'E–01',
    category: 'earrings',
    name: 'Two-Aperture Studs',
    price: 128000,
    caratTotal: 0.4,
    image: 'assets/img/earrings-studs.jpg',
    imageAlt: 'A pair of round diamond stud earrings on a pale grey surface.',
    meta: 'Platinum · 0.40 ct total pair',
    short: 'Two 0.20 ct brilliants, four claws each, low enough to forget.',
    description:
      'Two 0.20 ct round brilliants, 0.40 ct the pair, G colour, VS2 clarity. Each stone sits in a neat four-claw platinum basket on a 0.8 mm post, low on the lobe, so they read as a bright point rather than a doorknob. Butterfly backs are platinum too, not mystery metal that turns your ear green.',
    options: null,
    specs: [
      { label: 'Stones', value: 'Two round brilliants, 0.40 ct total (0.20 ct each), G, VS2' },
      { label: 'Report', value: 'IGI 610438275 (sample, pair)' },
      { label: 'Metal', value: 'Platinum 950 posts and butterfly backs' },
      { label: 'Face', value: '3.8 mm diameter' },
      { label: 'Setting', value: 'Four-claw open basket, 0.8 mm post' },
      { label: 'Made', value: 'Handcrafted in our Kala Ghoda atelier, Mumbai' },
    ],
    notes: [
      {
        title: 'On the ear',
        body: 'At 3.8 mm across they are present without being loud. Each stone weighs 0.20 ct, which is the sweet spot for something you can wear to work, to dinner and on a train without thinking about it.',
      },
      {
        title: 'The backs',
        body: 'Platinum butterfly backs with decent wings. They hold. You will still lose one eventually; replacements are ₹1,500 a pair, posted free.',
      },
      {
        title: 'The honest bit',
        body: 'Two 0.20 ct stones do not add up to the sparkle of one 0.40 ct stone. That is not how diamonds work. You are buying a pair, and a pair costs more than half of a solitaire. Nobody said this would be simple.',
      },
    ],
  },
  {
    id: 'court-huggies',
    code: 'E–02',
    category: 'earrings',
    name: 'Court Huggies',
    price: 112000,
    caratTotal: 0.24,
    image: 'assets/img/earrings-huggies.jpg',
    imageAlt:
      'A pair of diamond-set platinum hoop earrings, one seen from the front and one from the side.',
    meta: 'Platinum · 0.24 ct total pair',
    short: 'Twelve small brilliants on a hinged platinum hoop, 12 mm across.',
    description:
      'A 12 mm hinged hoop in platinum, set with twelve small brilliants per hoop, 0.24 ct the pair. They sit close to the lobe, click shut on a proper hinge and do not need a butterfly back. The hinge is the expensive part; it is also the part that stops you losing one in a taxi.',
    options: null,
    specs: [
      { label: 'Stones', value: 'Twenty-four brilliants across the pair, 0.24 ct total, H, SI1' },
      { label: 'Report', value: 'IGI 615093820 (sample, pair)' },
      { label: 'Metal', value: 'Platinum 950' },
      { label: 'Size', value: '12 mm outer diameter, 2.1 mm wide' },
      { label: 'Closure', value: 'Hinged click post' },
      { label: 'Made', value: 'Handcrafted in our Kala Ghoda atelier, Mumbai' },
    ],
    notes: [
      {
        title: 'The hinge',
        body: 'A tiny platinum hinge and a click post, hand-fitted so it shuts with a quiet snap. It takes longer to make than a stud and it is the reason these are not cheaper.',
      },
      {
        title: 'Everyday wear',
        body: 'Close to the lobe, light enough to sleep in, smart enough for a registry office. Take them out for swimming and the gym; hinges dislike chlorine and dropping on tiled floors.',
      },
      {
        title: 'The honest bit',
        body: 'Small stones mean small sparkle. These are for a line of light around the lobe, not a firework. If you want one big flash per ear, the Two-Aperture Studs are the better buy.',
      },
    ],
  },
  {
    id: 'jyotirlinga-kada',
    code: 'R–05',
    category: 'rings',
    name: '12 Jyotirlinga Kada',
    price: 28500,
    caratTotal: 0,
    image: 'assets/img/jyotirlinga-kada.jpg',
    imageAlt:
      'A 92.5 sterling silver kada carved with twelve Jyotirlinga panels and Om motifs, with a pierced honeycomb interior, resting on dark marble beside a lit diya.',
    meta: '92.5 sterling silver · 12 Jyotirlinga relief',
    short:
      'Twelve Jyotirlinga panels and a honeycomb interior, hand-finished in 92.5 sterling silver.',
    description:
      'A wide 92.5 sterling silver kada worked around twelve Jyotirlinga panels, with Om motifs and Devanagari script chasing the rims. The inside is pierced in a honeycomb lattice, which takes weight out of the band and lets air reach the wrist. It is the one piece in the cabinet with no diamond — kept for the carving, not the carat.',
    options: {
      label: 'Size',
      values: ['2.4 in', '2.6 in', '2.8 in'],
      defaultValue: '2.6 in',
      hint: 'Inner diameter in inches. Fixed size; first adjustment free within 12 months at the salon.',
    },
    specs: [
      { label: 'Metal', value: '92.5 sterling silver, BIS hallmark' },
      { label: 'Motif', value: 'Twelve Jyotirlinga panels with Om and Devanagari script' },
      { label: 'Interior', value: 'Pierced honeycomb lattice' },
      { label: 'Width', value: '22 mm at the face' },
      { label: 'Finish', value: 'Oxidised recesses, brushed silver faces' },
      { label: 'Size shown', value: '2.6 in inner diameter' },
      { label: 'Weight', value: 'Approx. 48 g (size 2.6 in)' },
      { label: 'Made', value: 'Hand-finished in our Kala Ghoda atelier, Mumbai' },
    ],
    notes: [
      {
        title: "What you're paying for",
        body: 'Sterling silver and bench hours, mostly. The band is 92.5 silver, and each of the twelve panels is raised, chased and oxidised by hand so the lingam and Om reliefs sit proud of the dark ground. The pierced interior is slower to finish than a plain band, and that labour is in the price.',
      },
      {
        title: 'The honeycomb inside',
        body: 'The inner gallery is pierced in a honeycomb pattern, which takes real weight out of a wide silver band and lets air reach the wrist. It is also where dust and soap will collect first. A soft brush, warm water and a minute once a month keeps it clean.',
      },
      {
        title: 'The honest bit',
        body: 'It is sterling silver, not platinum, and it is the one piece here with no diamond. Silver patinas and the recesses will darken with wear; we think that suits the carving rather than spoils it. You are paying for silver weight and handwork, not a certificate.',
      },
    ],
  },
];

export const STARTER_TABLE = Object.freeze(['the-121', 'the-102-oval', 'the-074-emerald']);

export const FEATURED_FINISHED = Object.freeze([
  'tanner-court-solitaire',
  'the-arch',
  'tanner-pendant',
  'two-aperture-studs',
]);

export const SAMPLE_CHECKOUT = Object.freeze({
  email: 'arjun.mehta@example.com',
  firstName: 'Arjun',
  lastName: 'Mehta',
  address1: '14 Rope Walk Lane',
  address2: 'Kala Ghoda',
  city: 'Mumbai',
  postcode: '400001',
  cardName: 'Arjun Mehta',
  cardNumber: '4242 4242 4242 4242',
  cardExpiry: '12/29',
  cardCvc: '123',
  deliveryMethod: 'courier',
});

export const SAMPLE_CARD_LAST4 = '4242';

export const SMALL_PRINT = Object.freeze([
  {
    id: 'delivery',
    title: 'Insured delivery & salon collection',
    body: 'Complimentary insured courier across India over ₹50,000; otherwise ₹1,200, with signature on receipt. Or collect privately from our Kala Ghoda salon, Tue–Sun 11–7:30.',
  },
  {
    id: 'returns',
    title: 'Returns, worn or unworn',
    body: 'Sixty days. Worn or unworn. If a piece is not right, return it to our Mumbai salon and we will refund the original card in full, with insured return transit covered.',
  },
  {
    id: 'resizing',
    title: 'Resizing & atelier care',
    body: 'First resize on any Zaveri & Co. ring is complimentary within 12 months. Subsequent resizing and stone checks are quoted transparently at cost.',
  },
  {
    id: 'sample',
    title: 'About this sample salon',
    body: 'Products, report numbers, people, prices and orders are invented for demonstration. No payment is taken and nothing is dispatched. Always verify real certificates directly with GIA or IGI.',
  },
]);

export const FAKE_STATUS = Object.freeze([
  {
    state: 'On the bench',
    text: 'Three emerald cuts being set in platinum; two more waiting for claws.',
  },
  {
    state: 'In grading',
    text: 'Mara is working through a parcel of 0.30–0.50 ct rounds for the autumn.',
  },
  {
    state: 'This week',
    text: 'The shutter is up Tue–Sat, 10–6. Ring first if you want a particular stone out.',
  },
]);

export const LOUPE_WHOLE_NOTE =
  'Whole stone, photographed at the bench under north light. No retouching, no trick lighting.';
