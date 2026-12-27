/**
 * Browser entry point for the ZAVERI & CO. sample storefront.
 *
 * All mutable state lives inside `main()` in a tiny store. Pure domain logic
 * comes from src/lib.js and the SVG drawing from src/art.js; this file only
 * wires the DOM, storage, history and events.
 */
import {
  BRAND,
  CATEGORIES,
  DELIVERY,
  FAKE_STATUS,
  FEATURED_FINISHED,
  LOUPE_WHOLE_NOTE,
  PRODUCTS,
  SAMPLE_CARD_LAST4,
  SAMPLE_CHECKOUT,
  SAMPLE_NOTICE,
  SMALL_PRINT,
  SORT_OPTIONS,
  STARTER_TABLE,
} from './data.js';
import {
  addToCart,
  addToTable,
  buildOrder,
  buildTableTradeoffs,
  clearCart,
  countCart,
  escapeHtml,
  filterProducts,
  formatCardNumber,
  formatExpiry,
  formatOrderDate,
  formatPrice,
  getCategory,
  getProduct,
  getRelatedProducts,
  getStones,
  MAX_LINE_QTY,
  MAX_TABLE,
  normaliseSortKey,
  parseStoredCart,
  parseStoredTable,
  priceCart,
  removeFromCart,
  removeFromTable,
  resolveOption,
  sortProducts,
  stonePricePerCarat,
  tableStones,
  toggleTable,
  updateCartQty,
  validateCheckout,
} from './lib.js';
import { SLOT_LABELS, tableScaleSvg } from './art.js';

const STORAGE_KEYS = Object.freeze({
  cart: 'hardpress.cart.v1',
  table: 'hardpress.table.v1',
  order: 'hardpress.order.v1',
});

const SLOT_KEYS = Object.freeze(['a', 'b', 'c']);

const NAV_ITEMS = Object.freeze([
  { id: 'shop', label: 'High Jewellery', href: 'shop.html' },
  { id: 'stones', label: 'Solitaires', href: 'shop.html?category=stones' },
  { id: 'table', label: 'The Table', href: 'table.html' },
  { id: 'short', label: 'Diamond Guide', href: 'short-version.html' },
  { id: 'arch', label: 'Mumbai Salon', href: 'index.html#arch' },
]);

const CURRENT_NAV_BY_PAGE = Object.freeze({
  shop: 'shop',
  table: 'table',
  'short-version': 'short',
});

/* ==========================================================================
   Small DOM and storage helpers
   ========================================================================== */

/**
 * Finds the first element matching a selector.
 *
 * @param {string} selector - CSS selector.
 * @param {ParentNode} [root=document] - Scope to search.
 * @returns {HTMLElement | null} First match or null.
 */
function $(selector, root = document) {
  return root.querySelector(selector);
}

/**
 * Finds every element matching a selector as a real array.
 *
 * @param {string} selector - CSS selector.
 * @param {ParentNode} [root=document] - Scope to search.
 * @returns {HTMLElement[]} All matches.
 */
function $$(selector, root = document) {
  return Array.from(root.querySelectorAll(selector));
}

/**
 * Reads a string from localStorage without throwing when storage is blocked.
 *
 * @param {string} key - Storage key.
 * @returns {string | null} Stored text or null.
 */
function readStorage(key) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

/**
 * Writes a string to localStorage and reports whether it worked.
 *
 * @param {string} key - Storage key.
 * @param {string} value - Text to store.
 * @returns {boolean} True when the write succeeded.
 */
function writeStorage(key, value) {
  try {
    window.localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

/**
 * Creates the in-memory store, hydrated from and persisted to localStorage.
 * Listeners are notified synchronously after every change.
 *
 * @returns {{ getState: () => { cart: object, table: string[] }, subscribe: (listener: (state: object) => void) => () => void, setCart: (cart: object) => void, setTable: (table: string[]) => void }} Store API.
 */
function createStore() {
  let state = {
    cart: parseStoredCart(readStorage(STORAGE_KEYS.cart), PRODUCTS),
    table: parseStoredTable(readStorage(STORAGE_KEYS.table), PRODUCTS),
  };
  const listeners = new Set();
  const notify = () => {
    for (const listener of listeners) {
      listener(state);
    }
  };
  return {
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    setCart(cart) {
      state = { ...state, cart };
      writeStorage(STORAGE_KEYS.cart, JSON.stringify(cart));
      notify();
    },
    setTable(table) {
      state = { ...state, table };
      writeStorage(STORAGE_KEYS.table, JSON.stringify(table));
      notify();
    },
  };
}

/**
 * Puts keyboard focus on an element when it has a focus method.
 *
 * @param {HTMLElement | null | undefined} element - Element to focus.
 */
function focusElement(element) {
  if (element && typeof element.focus === 'function') {
    element.focus();
  }
}

/**
 * Keeps Tab and Shift+Tab focus inside an open dialog.
 *
 * @param {KeyboardEvent} event - Keydown event.
 * @param {HTMLElement} container - Dialog element.
 */
function trapFocus(event, container) {
  if (event.key !== 'Tab') {
    return;
  }
  const focusable = $$(
    'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
    container,
  ).filter((element) => element.offsetParent !== null);
  if (focusable.length === 0) {
    return;
  }
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    focusElement(last);
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    focusElement(first);
  }
}

/* ==========================================================================
   Site chrome: dispatch strip, header, footer, bag drawer, tray, toast
   ========================================================================== */

/**
 * Builds the navigation list markup.
 *
 * @param {string} currentId - Id of the item to mark as the current page, or "".
 * @returns {string} HTML for the nav list.
 */
function navListHtml(currentId) {
  return NAV_ITEMS.map((item) => {
    const current = item.id === currentId ? ' aria-current="page"' : '';
    const badge =
      item.id === 'table' ? ' <span class="nav__count" data-nav-table-count hidden>0</span>' : '';
    return `<li><a class="site-nav__link" href="${item.href}" data-nav="${item.id}"${current}>${item.label}${badge}</a></li>`;
  }).join('');
}

/**
 * Builds the dispatch strip and sticky header injected at the top of every page.
 *
 * @param {string} page - Value of body[data-page].
 * @returns {string} HTML for the top chrome.
 */
function chromeTopHtml(page) {
  const currentId = CURRENT_NAV_BY_PAGE[page] ?? '';
  return `
    <header class="site-header">
      <div class="shell site-header__inner">
        <a class="wordmark" href="index.html" aria-label="Zaveri &amp; Co., home">
          <span class="wordmark__mark" aria-hidden="true"></span>
          <span>Zaveri</span> <span class="wordmark__press">&amp; Co.</span>
        </a>
        <nav class="site-nav" id="site-nav" aria-label="Main">
          <ul class="site-nav__list">${navListHtml(currentId)}</ul>
        </nav>
        <div class="site-header__actions">
          <button class="bag-btn" type="button" data-bag-open aria-haspopup="dialog" aria-controls="bag-drawer">
            Bag <span class="bag-btn__count" data-bag-count>0</span>
          </button>
          <button class="menu-btn" type="button" data-menu-btn aria-expanded="false" aria-controls="site-nav">
            <span class="menu-btn__bars" aria-hidden="true"><span></span><span></span></span>
            Menu
          </button>
        </div>
      </div>
    </header>`;
}

/**
 * Builds the footer, tray bar, bag drawer and toast injected at the end of every page.
 *
 * @returns {string} HTML for the bottom chrome.
 */
function chromeBottomHtml() {
  const address = BRAND.addressLines.join('<br />');
  return `
    <footer class="site-footer">
      <div class="shell">
        <p class="site-footer__word" aria-hidden="true">Zaveri <span>&amp; Co.</span></p>
        <div class="site-footer__cols">
          <div class="site-footer__col">
            <h2 class="site-footer__title">The Collection</h2>
            <ul class="site-footer__list">
              <li><a href="shop.html">All Pieces</a></li>
              <li><a href="shop.html?category=stones">Certified Solitaires</a></li>
              <li><a href="shop.html?category=rings">Rings</a></li>
              <li><a href="shop.html?category=necklaces">Necklaces</a></li>
              <li><a href="shop.html?category=earrings">Earrings</a></li>
            </ul>
          </div>
          <div class="site-footer__col">
            <h2 class="site-footer__title">Atelier Services</h2>
            <ul class="site-footer__list">
              <li><a href="short-version.html">The Diamond Guide</a></li>
              <li><a href="table.html">The Table</a></li>
              <li><a href="index.html#stones">Loose Diamonds</a></li>
              <li><a href="index.html#arch">Kala Ghoda Salon</a></li>
            </ul>
          </div>
          <div class="site-footer__col">
            <h2 class="site-footer__title">Mumbai Salon</h2>
            <p class="site-footer__text">
              ${address}<br />
              ${BRAND.hoursShort}<br />
              <a href="${BRAND.phoneHref}">${BRAND.phone}</a><br />
              <a href="mailto:${BRAND.email}">${BRAND.email}</a>
            </p>
          </div>
          <div class="site-footer__col">
            <h2 class="site-footer__title">Maison Notice</h2>
            <p class="site-footer__text"><strong>${escapeHtml(SAMPLE_NOTICE)}</strong></p>
            <p class="site-footer__text">
              Sample luxury jewellery storefront. No tracking, no cookies, and no payment is ever processed.
            </p>
          </div>
        </div>
        <div class="site-footer__bottom">
          <span>© 2026 Zaveri &amp; Co. · Kala Ghoda, Mumbai.</span>
          <span>Fine Diamonds &amp; High Jewellery.</span>
        </div>
      </div>
    </footer>

    <div class="tray" data-tray aria-label="The Table">
      <div class="shell tray__inner">
        <p class="tray__label">The table <span class="tray__count" data-tray-count>0 / 3</span></p>
        <div class="tray__slots" data-tray-slots></div>
        <div class="tray__actions">
          <a class="btn btn--fluor" href="table.html">Compare them <span class="arr" aria-hidden="true"></span></a>
          <button class="tray__clear" type="button" data-tray-clear>Clear</button>
        </div>
      </div>
    </div>

    <div class="bag-backdrop" data-bag-backdrop></div>
    <aside class="bag" id="bag-drawer" role="dialog" aria-modal="true" aria-labelledby="bag-title" aria-hidden="true" data-bag-drawer>
      <header class="bag__head">
        <h2 class="bag__title" id="bag-title">Your bag <span data-bag-drawer-count></span></h2>
        <button class="bag__close" type="button" data-bag-close aria-label="Close the bag">×</button>
      </header>
      <div class="bag__body" data-bag-body></div>
      <footer class="bag__foot" data-bag-foot></footer>
    </aside>

    <div class="toast" data-toast role="status" aria-live="polite" aria-atomic="true"></div>`;
}

/**
 * Builds the HTML for one line in the bag drawer.
 *
 * @param {{ key: string, product: import('./data.js').Product, option: string, qty: number, lineTotal: number }} line - Priced cart line.
 * @returns {string} HTML list item.
 */
function bagLineHtml(line) {
  const { product, key } = line;
  const escapedKey = escapeHtml(key);
  const option = line.option ? `<p class="bag-line__option">${escapeHtml(line.option)}</p>` : '';
  let controls;
  if (product.stone) {
    controls = '<span class="bag-line__option">One of one · quantity 1</span>';
  } else {
    const [minDisabled, maxDisabled] = [line.qty <= 1, line.qty >= MAX_LINE_QTY];
    controls = `
      <div class="qty" role="group" aria-label="Quantity for ${escapeHtml(product.name)}">
        <button class="qty__btn" type="button" data-bag-dec data-key="${escapedKey}" aria-label="Decrease quantity"${minDisabled ? ' disabled' : ''}>−</button>
        <span class="qty__val">${line.qty}</span>
        <button class="qty__btn" type="button" data-bag-inc data-key="${escapedKey}" aria-label="Increase quantity"${maxDisabled ? ' disabled' : ''}>+</button>
      </div>`;
  }
  return `
    <li class="bag-line" data-bag-line="${escapedKey}">
      <img class="bag-line__img" src="${escapeHtml(product.image)}" alt="" width="1200" height="1500" />
      <div class="bag-line__info">
        <p class="bag-line__name"><a href="product.html?id=${escapeHtml(product.id)}">${escapeHtml(product.name)}</a></p>
        ${option}
        <div class="bag-line__controls">
          ${controls}
          <button class="bag-line__remove" type="button" data-bag-remove data-key="${escapedKey}">Remove</button>
        </div>
      </div>
      <span class="bag-line__price">${formatPrice(line.lineTotal)}</span>
    </li>`;
}

/**
 * Builds the body and footer of the bag drawer for a cart.
 *
 * @param {{ lines: object[] }} cart - Current cart.
 * @returns {{ body: string, foot: string }} Markup for the drawer.
 */
function bagMarkup(cart) {
  const priced = priceCart(cart, PRODUCTS, 'courier');
  if (priced.lines.length === 0) {
    return {
      body: `
        <div class="bag__empty">
          <h3>Nothing in the bag.</h3>
          <p>Have a look at the cabinet, or put two stones on The Table first and let the arithmetic help you decide.</p>
          <div class="bag__empty-actions">
            <a class="btn" href="shop.html">Browse the cabinet</a>
            <a class="btn btn--ghost" href="table.html">Open The Table</a>
          </div>
        </div>`,
      foot: '',
    };
  }
  const deliveryText = priced.delivery === 0 ? 'Free' : formatPrice(priced.delivery);
  const remaining = Math.max(0, DELIVERY.freeThreshold - priced.subtotal);
  const note =
    priced.delivery === 0
      ? 'Insured delivery is free on this bag. Collection from the arch is free too.'
      : `Add ${formatPrice(remaining)} more for free insured delivery, or collect from the arch for free.`;
  const body = `<ul class="bag__lines">${priced.lines.map(bagLineHtml).join('')}</ul>`;
  const foot = `
    <dl>
      <div class="bag__row"><dt>Subtotal</dt><dd>${formatPrice(priced.subtotal)}</dd></div>
      <div class="bag__row"><dt>Insured courier</dt><dd>${deliveryText}</dd></div>
      <div class="bag__row bag__row--total"><dt>Total</dt><dd>${formatPrice(priced.total)}</dd></div>
    </dl>
    <p class="bag__note">${note}</p>
    <a class="btn btn--big btn--block" href="checkout.html">Go to checkout <span class="arr" aria-hidden="true"></span></a>
    <p class="bag__sample">Sample shop — no card is charged.</p>`;
  return { body, foot };
}

/**
 * Returns the HTML for the tray's three slot pills.
 *
 * @param {readonly import('./data.js').Product[]} stones - Stones on the table, in order.
 * @returns {string} Slot markup.
 */
function traySlotsHtml(stones) {
  return SLOT_LABELS.map((letter, index) => {
    const stone = stones[index];
    const chip = `<span class="slot-chip slot-chip--${SLOT_KEYS[index]}" aria-hidden="true">${letter}</span>`;
    if (!stone) {
      return `<span class="tray__slot tray__slot--empty">${chip}empty</span>`;
    }
    return `<span class="tray__slot">${chip}${escapeHtml(stone.name)}</span>`;
  }).join('');
}

/**
 * Wires the toast, the bag drawer, the tray bar, the mobile menu and the
 * header counters to the store. Returns handles used by page controllers.
 *
 * @param {{ getState: () => object, subscribe: Function, setTable: Function }} store - App store.
 * @param {string} page - Value of body[data-page].
 * @returns {{ toast: (message: string, tone?: 'ok' | 'warn') => void, openBag: () => void, closeBag: () => void }} Chrome API.
 */
function initChrome(store, page) {
  const top = $('#site-chrome-top');
  const bottom = $('#site-chrome-bottom');
  top.innerHTML = chromeTopHtml(page);
  bottom.innerHTML = chromeBottomHtml();

  const nav = $('.site-nav', top);
  const menuBtn = $('[data-menu-btn]', top);
  const bagCount = $('[data-bag-count]', top);
  const navTableCount = $('[data-nav-table-count]', top);
  const tray = $('[data-tray]', bottom);
  const traySlots = $('[data-tray-slots]', bottom);
  const trayCount = $('[data-tray-count]', bottom);
  const backdrop = $('[data-bag-backdrop]', bottom);
  const drawer = $('[data-bag-drawer]', bottom);
  const bagBody = $('[data-bag-body]', bottom);
  const bagFoot = $('[data-bag-foot]', bottom);
  const drawerCount = $('[data-bag-drawer-count]', bottom);
  const closeBtn = $('[data-bag-close]', bottom);
  const toastEl = $('[data-toast]', bottom);
  let toastTimer = 0;
  let lastFocused = null;

  const toast = (message, tone = 'ok') => {
    window.clearTimeout(toastTimer);
    toastEl.textContent = message;
    toastEl.classList.toggle('toast--warn', tone === 'warn');
    toastEl.classList.add('is-visible');
    toastTimer = window.setTimeout(() => toastEl.classList.remove('is-visible'), 4200);
  };
  const openBag = () => {
    lastFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    drawer.classList.add('is-open');
    backdrop.classList.add('is-open');
    drawer.setAttribute('aria-hidden', 'false');
    document.body.classList.add('no-scroll');
    focusElement(closeBtn);
  };
  const closeBag = () => {
    drawer.classList.remove('is-open');
    backdrop.classList.remove('is-open');
    drawer.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('no-scroll');
    focusElement(lastFocused);
  };
  const setMenu = (open) => {
    nav.classList.toggle('is-open', open);
    menuBtn.setAttribute('aria-expanded', String(open));
  };

  menuBtn.addEventListener('click', () => setMenu(!nav.classList.contains('is-open')));
  nav.addEventListener('click', (event) => {
    if (event.target instanceof Element && event.target.closest('a')) {
      setMenu(false);
    }
  });
  top.addEventListener('click', (event) => {
    if (event.target instanceof Element && event.target.closest('[data-bag-open]')) {
      openBag();
    }
  });
  backdrop.addEventListener('click', closeBag);
  closeBtn.addEventListener('click', closeBag);
  drawer.addEventListener('click', (event) => handleBagClick(event, store, toast, drawer));
  drawer.addEventListener('keydown', (event) => trapFocus(event, drawer));
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') {
      return;
    }
    if (drawer.classList.contains('is-open')) {
      closeBag();
    } else if (nav.classList.contains('is-open')) {
      setMenu(false);
      focusElement(menuBtn);
    }
  });
  bottom.addEventListener('click', (event) => {
    if (event.target instanceof Element && event.target.closest('[data-tray-clear]')) {
      store.setTable([]);
      toast('Table cleared.');
    }
  });

  const render = (state) => {
    const bagItems = countCart(state.cart);
    bagCount.textContent = String(bagItems);
    drawerCount.textContent = `(${bagItems})`;
    navTableCount.textContent = String(state.table.length);
    navTableCount.hidden = state.table.length === 0;
    const bag = bagMarkup(state.cart);
    bagBody.innerHTML = bag.body;
    bagFoot.innerHTML = bag.foot;
    const stones = tableStones(state.table, PRODUCTS);
    const trayVisible = page !== 'table' && stones.length > 0;
    tray.classList.toggle('is-visible', trayVisible);
    document.body.classList.toggle('has-tray', trayVisible);
    trayCount.textContent = `${stones.length} / ${MAX_TABLE}`;
    traySlots.innerHTML = traySlotsHtml(stones);
  };
  store.subscribe(render);
  render(store.getState());
  return { toast, openBag, closeBag };
}

/**
 * Finds a bag control inside the drawer by attribute and key.
 *
 * @param {HTMLElement} drawer - Bag drawer element.
 * @param {string} attribute - Data attribute name, e.g. "data-bag-inc".
 * @param {string} key - Line key.
 * @returns {HTMLElement | null} Matching button or null.
 */
function bagControl(drawer, attribute, key) {
  return $$(`[${attribute}]`, drawer).find((element) => element.dataset.key === key) ?? null;
}

/**
 * Handles quantity and remove clicks inside the bag drawer, keeping keyboard
 * focus on a sensible control after the drawer re-renders.
 *
 * @param {MouseEvent} event - Click event.
 * @param {{ getState: () => { cart: object }, setCart: Function }} store - App store.
 * @param {Function} toast - Toast function.
 * @param {HTMLElement} drawer - Bag drawer element.
 */
function handleBagClick(event, store, toast, drawer) {
  if (!(event.target instanceof Element)) {
    return;
  }
  const button = event.target.closest('[data-bag-inc], [data-bag-dec], [data-bag-remove]');
  if (!button) {
    return;
  }
  const key = button.dataset.key ?? '';
  const cart = store.getState().cart;
  const line = cart.lines.find((item) => item.key === key);
  if (!line) {
    return;
  }
  if (button.hasAttribute('data-bag-remove')) {
    store.setCart(removeFromCart(cart, key));
    toast('Removed from the bag.');
    focusElement($('[data-bag-close]', drawer));
    return;
  }
  const delta = button.hasAttribute('data-bag-inc') ? 1 : -1;
  const nextQty = Math.min(MAX_LINE_QTY, Math.max(1, line.qty + delta));
  store.setCart(updateCartQty(cart, key, nextQty));
  const target = nextQty >= MAX_LINE_QTY ? '[data-bag-dec]' : '[data-bag-inc]';
  focusElement(bagControl(drawer, target.slice(1, -1), key) ?? $('[data-bag-close]', drawer));
}

/* ==========================================================================
   Shared actions and product cards
   ========================================================================== */

/**
 * Creates the actions shared by delegated clicks and page controllers.
 *
 * @param {{ getState: () => { cart: object, table: string[] }, setCart: Function, setTable: Function }} store - App store.
 * @param {{ toast: Function, openBag: Function }} chrome - Chrome API.
 * @returns {{ toggleStone: (stoneId: string) => string, addProduct: (productId: string, options?: { option?: string, qty?: number, openBag?: boolean }) => boolean, removeStone: (stoneId: string) => void, clearTable: () => void, setTableTo: (ids: string[]) => void }} Action API.
 */
function createActions(store, chrome) {
  const toggleStone = (stoneId) => {
    const product = getProduct(PRODUCTS, stoneId);
    const result = toggleTable(store.getState().table, stoneId, PRODUCTS);
    if (!product || result.status === 'invalid') {
      chrome.toast('That stone is not on the bench.', 'warn');
      return result.status;
    }
    if (result.status === 'full') {
      chrome.toast(
        `The table holds ${MAX_TABLE} stones. Take one off before adding ${product.name}.`,
        'warn',
      );
      return result.status;
    }
    store.setTable(result.table);
    if (result.status === 'added') {
      chrome.toast(`${product.name} is on the table (${result.table.length} of ${MAX_TABLE}).`);
    } else {
      chrome.toast(`${product.name} taken off the table.`);
    }
    return result.status;
  };
  const addProduct = (productId, options = {}) => {
    const product = getProduct(PRODUCTS, productId);
    if (!product) {
      chrome.toast('That piece is not in the cabinet.', 'warn');
      return false;
    }
    try {
      const option = resolveOption(product, options.option);
      const qty = options.qty ?? 1;
      const next = addToCart(store.getState().cart, product, { option, qty });
      store.setCart(next);
      const suffix = option ? ` (${option})` : '';
      chrome.toast(`Added ${product.name}${suffix} to the bag.`);
      if (options.openBag) {
        chrome.openBag();
      }
      return true;
    } catch (error) {
      chrome.toast(
        error instanceof Error ? error.message : 'Could not add that to the bag.',
        'warn',
      );
      return false;
    }
  };
  const removeStone = (stoneId) => {
    const product = getProduct(PRODUCTS, stoneId);
    store.setTable(removeFromTable(store.getState().table, stoneId));
    chrome.toast(`${product ? product.name : 'Stone'} taken off the table.`);
  };
  const clearTable = () => {
    store.setTable([]);
    chrome.toast('Table cleared.');
  };
  const setTableTo = (ids) => {
    const result = addToTable([], ids[0] ?? '', PRODUCTS);
    let table = result.table;
    for (const id of ids.slice(1)) {
      table = addToTable(table, id, PRODUCTS).table;
    }
    store.setTable(table);
  };
  return { toggleStone, addProduct, removeStone, clearTable, setTableTo };
}

/**
 * Builds the buttons for one product card. Loose stones join The Table;
 * finished pieces add their default option straight to the bag.
 *
 * @param {import('./data.js').Product} product - Product for the card.
 * @param {boolean} inTable - Whether a loose stone is already on the table.
 * @returns {string} Button markup.
 */
function cardActionsHtml(product, inTable) {
  const link = `<a class="card__btn card__btn--ghost" href="product.html?id=${escapeHtml(product.id)}">Look closer</a>`;
  if (product.stone) {
    return `
      <button class="card__btn${inTable ? ' card__btn--on' : ''}" type="button" data-table-toggle="${escapeHtml(product.id)}">${inTable ? 'Take off the table' : 'Put on the table'}</button>
      ${link}`;
  }
  return `
    <button class="card__btn" type="button" data-add-default="${escapeHtml(product.id)}">Add to bag</button>
    ${link}`;
}

/**
 * Builds one product card.
 *
 * @param {import('./data.js').Product} product - Product to show.
 * @param {{ inTable?: boolean }} [state] - Dynamic display state.
 * @returns {string} Article markup.
 */
function productCardHtml(product, state = {}) {
  const inTable = Boolean(state.inTable);
  const ppc = stonePricePerCarat(product);
  const flag = inTable ? '<span class="card__flag card__flag--table">On the table</span>' : '';
  const ppcHtml = ppc === null ? '' : `<span class="card__ppc">${formatPrice(ppc)} / ct</span>`;
  const href = `product.html?id=${escapeHtml(product.id)}`;
  return `
    <article class="card" data-product-card="${escapeHtml(product.id)}">
      <a class="card__media" href="${href}" tabindex="-1" aria-hidden="true">
        <img class="card__img" src="${escapeHtml(product.image)}" alt="" width="1200" height="1500" loading="lazy" decoding="async" />
        <span class="card__code">${escapeHtml(product.code)}</span>
        ${flag}
      </a>
      <div class="card__body">
        <h3 class="card__name"><a href="${href}">${escapeHtml(product.name)}</a></h3>
        <p class="card__meta">${escapeHtml(product.meta)}</p>
        <p class="card__short">${escapeHtml(product.short)}</p>
        <p class="card__price-row"><span class="card__price">${formatPrice(product.price)}</span>${ppcHtml}</p>
        <div class="card__actions">${cardActionsHtml(product, inTable)}</div>
      </div>
    </article>`;
}

/**
 * Renders a list of products into a container as cards.
 *
 * @param {HTMLElement | null} container - Target element.
 * @param {readonly import('./data.js').Product[]} products - Products to show.
 * @param {readonly string[]} table - Current table ids.
 */
function renderCards(container, products, table) {
  if (!container) {
    return;
  }
  const cards = products.map((product) =>
    productCardHtml(product, { inTable: table.includes(product.id) }),
  );
  container.innerHTML = cards.join('');
}

/**
 * Wires every 1× / loupe toggle inside a root element.
 *
 * @param {ParentNode} [root=document] - Scope containing `[data-loupe]` blocks.
 */
function initLoupes(root = document) {
  for (const block of $$('[data-loupe]', root)) {
    const note = $('[data-loupe-note]', block);
    const buttons = $$('[data-loupe-btn]', block);
    const apply = (value) => {
      block.dataset.loupe = value;
      block.classList.toggle('is-zoomed', value !== '1');
      for (const button of buttons) {
        button.setAttribute('aria-pressed', String(button.dataset.loupeBtn === value));
      }
      if (note) {
        // Attribute names such as data-note-8x are read with getAttribute: dashes
        // before digits are not camel-cased in the dataset API.
        const text = block.getAttribute(value === '1' ? 'data-note-1x' : 'data-note-8x');
        note.textContent = text ?? '';
      }
    };
    for (const button of buttons) {
      button.addEventListener('click', () => apply(button.dataset.loupeBtn ?? '1'));
    }
  }
}

/* ==========================================================================
   Home page
   ========================================================================== */

/**
 * Renders the home page's product rows and bench status, then keeps the
 * stone row's table buttons in sync with the store.
 *
 * @param {{ getState: () => object, subscribe: Function }} store - App store.
 */
function initHome(store) {
  const stoneRow = $('[data-product-row="stones"]');
  const finishedRow = $('[data-product-row="featured-finished"]');
  const stones = getStones(PRODUCTS);
  const finished = FEATURED_FINISHED.map((id) => getProduct(PRODUCTS, id)).filter(Boolean);
  for (const category of CATEGORIES) {
    const target = $(`[data-category-count="${category.id}"]`);
    if (target) {
      target.textContent = String(filterProducts(PRODUCTS, category.id).length);
    }
  }
  const bench = $('[data-bench-status]');
  if (bench) {
    bench.innerHTML = FAKE_STATUS.map(
      (item) =>
        `<li><strong>${escapeHtml(item.state)}</strong><span>${escapeHtml(item.text)}</span></li>`,
    ).join('');
  }
  const render = (state) => {
    renderCards(stoneRow, stones, state.table);
    renderCards(finishedRow, finished, state.table);
  };
  store.subscribe(render);
  render(store.getState());
  initLoupes(document);
}

/* ==========================================================================
   Shop page
   ========================================================================== */

/**
 * Reads category and sort from the current URL, normalising the sort key.
 *
 * @returns {{ category: string, sort: string }} Shop view state.
 */
function readShopQuery() {
  const params = new URLSearchParams(window.location.search);
  return {
    category: params.get('category') ?? 'all',
    sort: normaliseSortKey(params.get('sort')),
  };
}

/**
 * Writes the shop view state into the URL without reloading.
 *
 * @param {{ category: string, sort: string }} view - Shop view state.
 */
function pushShopQuery(view) {
  const params = new URLSearchParams();
  if (view.category !== 'all') {
    params.set('category', view.category);
  }
  if (view.sort !== 'featured') {
    params.set('sort', view.sort);
  }
  const query = params.toString();
  window.history.pushState({}, '', query ? `shop.html?${query}` : 'shop.html');
}

/**
 * Marks the matching header nav link as the current page.
 *
 * @param {string} navId - Nav item id, e.g. "stones" or "shop".
 */
function setCurrentNav(navId) {
  for (const link of $$('[data-nav]')) {
    if (link.dataset.nav === navId) {
      link.setAttribute('aria-current', 'page');
    } else if (link.dataset.nav === 'shop' || link.dataset.nav === 'stones') {
      link.removeAttribute('aria-current');
    }
  }
}

/**
 * Counts products in a category, returning zero for unknown labels.
 *
 * @param {string} categoryId - Category id or "all".
 * @returns {number} Number of matching products.
 */
function categoryCount(categoryId) {
  return filterProducts(PRODUCTS, categoryId).length;
}

/**
 * Initialises the shop page: filter tabs, sort select, URL syncing and the
 * live grid that also reflects The Table state.
 *
 * @param {{ getState: () => object, subscribe: Function }} store - App store.
 */
function initShop(store) {
  const tabs = $('[data-shop-tabs]');
  const sortSelect = $('[data-shop-sort]');
  const grid = $('[data-shop-grid]');
  const countEl = $('[data-shop-count]');
  const emptyEl = $('[data-shop-empty]');
  let view = readShopQuery();

  const tabDefs = [{ id: 'all', label: 'Everything' }].concat(
    CATEGORIES.map((category) => ({ id: category.id, label: category.label })),
  );
  tabs.innerHTML = tabDefs
    .map(
      (tab) =>
        `<button class="tab" type="button" data-shop-tab="${tab.id}" aria-pressed="false">${escapeHtml(tab.label)} <span class="tab__count">${categoryCount(tab.id)}</span></button>`,
    )
    .join('');
  sortSelect.innerHTML = SORT_OPTIONS.map(
    (option) => `<option value="${option.id}">${escapeHtml(option.label)}</option>`,
  ).join('');

  const apply = () => {
    const filtered = sortProducts(filterProducts(PRODUCTS, view.category), view.sort);
    const known = getCategory(view.category);
    const sortLabel = SORT_OPTIONS.find((option) => option.id === view.sort)?.label ?? '';
    for (const button of $$('[data-shop-tab]', tabs)) {
      const active = button.dataset.shopTab === view.category;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    }
    sortSelect.value = view.sort;
    renderCards(grid, filtered, store.getState().table);
    grid.hidden = filtered.length === 0;
    emptyEl.hidden = filtered.length !== 0;
    if (filtered.length === 0) {
      countEl.textContent = 'No pieces under that label.';
    } else {
      const label = view.category === 'all' ? 'everything' : (known?.label ?? view.category);
      countEl.innerHTML = `Showing <strong>${filtered.length}</strong> ${filtered.length === 1 ? 'piece' : 'pieces'} · ${escapeHtml(label)} · ${escapeHtml(sortLabel)}`;
    }
    const navId = view.category === 'stones' ? 'stones' : 'shop';
    setCurrentNav(navId);
  };

  tabs.addEventListener('click', (event) => {
    if (!(event.target instanceof Element)) {
      return;
    }
    const button = event.target.closest('[data-shop-tab]');
    if (!button) {
      return;
    }
    view = { ...view, category: button.dataset.shopTab ?? 'all' };
    pushShopQuery(view);
    apply();
  });
  sortSelect.addEventListener('change', () => {
    view = { ...view, sort: normaliseSortKey(sortSelect.value) };
    pushShopQuery(view);
    apply();
  });
  window.addEventListener('popstate', () => {
    view = readShopQuery();
    apply();
  });
  store.subscribe(() => {
    const filtered = sortProducts(filterProducts(PRODUCTS, view.category), view.sort);
    renderCards(grid, filtered, store.getState().table);
  });
  apply();
}

/* ==========================================================================
   Product page
   ========================================================================== */

/**
 * Splits a CSS transform origin such as "50% 57%" into its two parts.
 *
 * @param {string} origin - CSS transform-origin.
 * @returns {{ x: string, y: string }} Origin parts.
 */
function splitOrigin(origin) {
  const parts = String(origin).trim().split(/\s+/);
  return { x: parts[0] ?? '50%', y: parts[1] ?? '50%' };
}

/**
 * Builds the specimen card for a product page. Loose stones get the 1× / 8× loupe.
 *
 * @param {import('./data.js').Product} product - Product being shown.
 * @returns {string} Specimen markup.
 */
function pdpSpecimenHtml(product) {
  const category = getCategory(product.category);
  const barRight = product.stone
    ? `${product.stone.report} ${product.stone.reportNo} (sample)`
    : `${escapeHtml(category?.label ?? '')} · ${escapeHtml(product.code)}`;
  const img = `
    <img
      class="specimen__img"
      src="${escapeHtml(product.image)}"
      alt="${escapeHtml(product.imageAlt)}"
      width="1200"
      height="1500"
      fetchpriority="high"
    />`;
  if (!product.stone) {
    return `
      <article class="specimen specimen--pdp">
        <div class="specimen__bar">
          <span>Specimen · ${escapeHtml(product.code)}</span>
          <span>${barRight}</span>
        </div>
        <div class="specimen__stage">${img}</div>
        <p class="specimen__note">${escapeHtml(product.imageAlt)}</p>
      </article>`;
  }
  const { loupe } = product.stone;
  const origin = splitOrigin(loupe.origin);
  return `
    <article
      class="specimen specimen--pdp"
      data-loupe="1"
      data-note-1x="${escapeHtml(LOUPE_WHOLE_NOTE)}"
      data-note-8x="${escapeHtml(loupe.note)}"
      style="--loupe-scale: ${loupe.scale}; --loupe-x: ${origin.x}; --loupe-y: ${origin.y}"
    >
      <div class="specimen__bar">
        <span>Specimen · ${escapeHtml(product.code)}</span>
        <span>${barRight}</span>
      </div>
      <div class="specimen__stage">
        ${img}
        <span class="loupe-reticle" aria-hidden="true"></span>
        <div class="specimen__zoom" role="group" aria-label="Magnification">
          <button class="specimen__zoom-btn" type="button" data-loupe-btn="1" aria-pressed="true">1× whole</button>
          <button class="specimen__zoom-btn" type="button" data-loupe-btn="8" aria-pressed="false">${loupe.scale}× loupe</button>
        </div>
      </div>
      <p class="specimen__note" data-loupe-note aria-live="polite">${escapeHtml(LOUPE_WHOLE_NOTE)}</p>
    </article>`;
}

/**
 * Builds the option selector for a product, or an empty string for loose stones.
 *
 * @param {import('./data.js').Product} product - Product being shown.
 * @returns {string} Markup for the option field plus its hint.
 */
function pdpOptionHtml(product) {
  if (!product.options) {
    return '';
  }
  const { label, values, defaultValue, hint } = product.options;
  const options = values
    .map(
      (value) =>
        `<option value="${escapeHtml(value)}"${value === defaultValue ? ' selected' : ''}>${escapeHtml(label)} ${escapeHtml(value)}</option>`,
    )
    .join('');
  return `
    <div class="pdp__field">
      <label class="pdp__label" for="pdp-option">${escapeHtml(label)}</label>
      <select class="pdp__select" id="pdp-option" data-pdp-option>${options}</select>
      <p class="pdp__hint" id="pdp-option-hint">${escapeHtml(hint)}</p>
    </div>`;
}

/**
 * Builds the quantity selector markup (1–5) for finished pieces.
 *
 * @returns {string} Markup for the quantity field.
 */
function pdpQtyHtml() {
  let options = '';
  for (let qty = 1; qty <= MAX_LINE_QTY; qty += 1) {
    options += `<option value="${qty}">${qty}</option>`;
  }
  return `
    <div class="pdp__field pdp__field--qty">
      <label class="pdp__label" for="pdp-qty">Quantity</label>
      <select class="pdp__select" id="pdp-qty" data-pdp-qty>${options}</select>
    </div>`;
}

/**
 * Builds the buy box for a product page: option, quantity, add to bag and
 * (for loose stones) the toggle that puts the stone on The Table.
 *
 * @param {import('./data.js').Product} product - Product being shown.
 * @returns {string} Buy box markup.
 */
function pdpBuyHtml(product) {
  const isStone = Boolean(product.stone);
  const hint = isStone
    ? 'One of one. Loose stones are sold singly, with the report and a plain-English flaw note.'
    : 'One option is enough. If you need something we do not list, ring the bench and ask.';
  const tableBtn = isStone
    ? `<button class="btn btn--ghost btn--big" type="button" data-pdp-table="${escapeHtml(product.id)}">Put on the table</button>`
    : '';
  return `
    <div class="pdp__buy">
      <div class="pdp__fields">
        ${pdpOptionHtml(product)}
        ${isStone ? '' : pdpQtyHtml()}
      </div>
      <p class="pdp__hint">${hint}</p>
      <div class="pdp__buttons">
        <button class="btn btn--big" type="button" data-pdp-add>Add to bag</button>
        ${tableBtn}
      </div>
      <p class="pdp__ship">
        <strong>Insured courier</strong>, 2–3 working days, complimentary on everything here (otherwise ₹1,200).
        Or collect from our Kala Ghoda salon, Tue–Sun 11–7:30. <strong>Sixty-day returns</strong>, worn or unworn.
      </p>
    </div>`;
}

/**
 * Builds the main product information column.
 *
 * @param {import('./data.js').Product} product - Product being shown.
 * @returns {string} Product info markup.
 */
function pdpInfoHtml(product) {
  const category = getCategory(product.category);
  const ppc = stonePricePerCarat(product);
  const ppcHtml =
    ppc === null
      ? ''
      : `<span class="pdp__ppc"><strong>${formatPrice(ppc)}</strong> per carat, computed</span>`;
  return `
    <div class="pdp__info">
      <p class="kicker">${escapeHtml(category?.label ?? 'The cabinet')} · ${escapeHtml(product.code)}</p>
      <h1 class="pdp__title">${escapeHtml(product.name)}</h1>
      <p class="pdp__meta">${escapeHtml(product.meta)}</p>
      <p class="pdp__price-row">
        <span class="pdp__price">${formatPrice(product.price)}</span>
        ${ppcHtml}
      </p>
      <p class="pdp__desc">${escapeHtml(product.description)}</p>
      ${pdpBuyHtml(product)}
    </div>`;
}

/**
 * Builds the three honest notes for a product.
 *
 * @param {import('./data.js').Product} product - Product being shown.
 * @returns {string} Notes markup.
 */
function pdpNotesHtml(product) {
  const notes = product.notes
    .map(
      (note, index) => `
        <article class="pdp__note">
          <span class="pdp__note-num" aria-hidden="true">0${index + 1}</span>
          <h3>${escapeHtml(note.title)}</h3>
          <p>${escapeHtml(note.body)}</p>
        </article>`,
    )
    .join('');
  return `<div class="pdp__notes">${notes}</div>`;
}

/**
 * Builds the specification ledger table, including the computed price per
 * carat row for loose stones.
 *
 * @param {import('./data.js').Product} product - Product being shown.
 * @returns {string} Table markup.
 */
function pdpLedgerHtml(product) {
  const rows = product.specs
    .map(
      (spec) =>
        `<tr><th scope="row">${escapeHtml(spec.label)}</th><td>${escapeHtml(spec.value)}</td></tr>`,
    )
    .join('');
  const ppc = stonePricePerCarat(product);
  const computed =
    ppc === null
      ? ''
      : `<tr class="is-computed"><th scope="row">Price per carat</th><td>${formatPrice(ppc)} (${formatPrice(product.price)} ÷ ${product.stone.carat.toFixed(2)} ct)</td></tr>`;
  return `
    <table class="ledger">
      <caption class="visually-hidden">Specifications for ${escapeHtml(product.name)}</caption>
      <tbody>${rows}${computed}</tbody>
    </table>`;
}

/**
 * Builds the closed-by-default small print disclosures.
 *
 * @returns {string} Details list markup.
 */
function pdpSmallPrintHtml() {
  const items = SMALL_PRINT.map(
    (item) => `
      <details>
        <summary>${escapeHtml(item.title)}</summary>
        <p>${escapeHtml(item.body)}</p>
      </details>`,
  ).join('');
  return `<div class="smallprint-list">${items}</div>`;
}

/**
 * Builds the "not in the cabinet" panel for an unknown product id.
 *
 * @returns {string} Empty state markup.
 */
function pdpNotFoundHtml() {
  return `
    <div class="shell">
      <div class="empty-panel">
        <p class="kicker">Not in the cabinet</p>
        <h1>That piece isn’t here.</h1>
        <p>
          Either the link is wrong or we have sold it, which is what happens to most things
          eventually. The cabinet shows what is actually on the bench this week.
        </p>
        <div class="empty-panel__actions">
          <a class="btn" href="shop.html">Browse the cabinet <span class="arr" aria-hidden="true"></span></a>
          <a class="btn btn--ghost" href="table.html">Compare loose stones</a>
        </div>
      </div>
    </div>`;
}

/**
 * Initialises the product page from `?id=`. Unknown ids show an honest
 * not-found panel rather than an error.
 *
 * @param {{ getState: () => { table: string[] }, subscribe: Function }} store - App store.
 * @param {Function} toast - Toast function.
 * @param {{ toggleStone: Function }} actions - Shared actions.
 */
function initProduct(store, actions) {
  const root = $('#pdp-root');
  const id = new URLSearchParams(window.location.search).get('id') ?? '';
  const product = getProduct(PRODUCTS, id);
  if (!product) {
    document.title = 'Not in the collection — ZAVERI & CO.';
    root.innerHTML = pdpNotFoundHtml();
    return;
  }
  const related = getRelatedProducts(PRODUCTS, product.id, 3);
  const relatedHtml = related.length
    ? `
      <section class="pdp__section" aria-labelledby="related-title">
        <p class="kicker">Nearby in the cabinet</p>
        <h2 class="pdp__h2" id="related-title">Three more to look at.</h2>
        <div class="product-grid product-grid--three" data-related-grid></div>
      </section>`
    : '';
  root.innerHTML = `
    <div class="shell">
      <nav aria-label="Breadcrumb">
        <ol class="pdp__crumb">
          <li><a href="shop.html">Shop</a></li>
          <li><a href="shop.html?category=${escapeHtml(product.category)}">${escapeHtml(getCategory(product.category)?.label ?? '')}</a></li>
          <li aria-current="page">${escapeHtml(product.name)}</li>
        </ol>
      </nav>
      <div class="pdp__grid">
        <div class="pdp__media">
          ${pdpSpecimenHtml(product)}
          <p class="pdp__caption">
            Sample photograph${product.stone ? ' · toggle the loupe to see what we would point out at the bench' : ' · finished and photographed in the arch'}. Report numbers, prices and flaws on this site are invented.
          </p>
        </div>
        ${pdpInfoHtml(product)}
      </div>
      <section class="pdp__section" aria-labelledby="honest-title">
        <p class="kicker">The honest bit</p>
        <h2 class="pdp__h2" id="honest-title">What we’d tell you at the bench.</h2>
        <div class="pdp__cols">
          ${pdpNotesHtml(product)}
          <div>
            ${pdpLedgerHtml(product)}
          </div>
        </div>
      </section>
      <section class="pdp__section" aria-labelledby="pdp-print-title">
        <p class="kicker">Small print, in the same size type as everything else</p>
        <h2 class="pdp__h2" id="pdp-print-title">Before you decide.</h2>
        ${pdpSmallPrintHtml()}
      </section>
      ${relatedHtml}
    </div>`;

  document.title = `${product.name} — ZAVERI & CO.`;
  const optionSelect = $('[data-pdp-option]', root);
  const qtySelect = $('[data-pdp-qty]', root);
  const addBtn = $('[data-pdp-add]', root);
  const tableBtn = $('[data-pdp-table]', root);

  addBtn.addEventListener('click', () => {
    actions.addProduct(product.id, {
      option: optionSelect ? optionSelect.value : undefined,
      qty: qtySelect ? Number(qtySelect.value) : 1,
      openBag: true,
    });
  });
  if (tableBtn) {
    tableBtn.addEventListener('click', () => actions.toggleStone(product.id));
  }
  const renderTableState = (state) => {
    if (!tableBtn) {
      return;
    }
    const onTable = state.table.includes(product.id);
    tableBtn.textContent = onTable ? 'Take off the table' : 'Put on the table';
    tableBtn.classList.toggle('btn--ghost', !onTable);
    tableBtn.classList.toggle('btn--fluor', onTable);
    tableBtn.setAttribute('aria-pressed', String(onTable));
  };
  store.subscribe(renderTableState);
  renderTableState(store.getState());
  renderCards($('[data-related-grid]', root), related, store.getState().table);
  store.subscribe((state) => renderCards($('[data-related-grid]', root), related, state.table));
  initLoupes(root);
}

/* ==========================================================================
   The Table page
   ========================================================================== */

/**
 * Builds the slot chip plus letter for a table slot.
 *
 * @param {number} index - Slot index, 0–2.
 * @returns {string} Chip markup.
 */
function slotChipHtml(index) {
  return `<span class="slot-chip slot-chip--${SLOT_KEYS[index]}" aria-hidden="true">${SLOT_LABELS[index]}</span>`;
}

/**
 * Builds the empty-table panel with the starter three ready to load.
 *
 * @returns {string} Empty state markup.
 */
function tableEmptyHtml() {
  const starters = tableStones(STARTER_TABLE, PRODUCTS);
  const list = starters
    .map((stone) => {
      const ppc = stonePricePerCarat(stone);
      return `
        <li class="starter">
          <img class="starter__img" src="${escapeHtml(stone.image)}" alt="" width="1200" height="1500" />
          <div>
            <p class="starter__name">${escapeHtml(stone.name)}</p>
            <p class="starter__meta">${escapeHtml(stone.meta)} · ${formatPrice(stone.price)}${ppc === null ? '' : ` · ${formatPrice(ppc)} / ct`}</p>
          </div>
          <button class="btn btn--ghost" type="button" data-table-add="${escapeHtml(stone.id)}">Put up</button>
        </li>`;
    })
    .join('');
  return `
    <div class="table-empty">
      <div>
        <p class="kicker">Empty table</p>
        <h2>Nothing on the table yet.</h2>
        <p>
          Put up to three loose stones side by side and we will draw them to one scale, line up the
          ledger and write down what the difference in price actually buys. You can also load the
          three most-asked-about stones and work backwards.
        </p>
        <div class="table-empty__actions">
          <button class="btn btn--big" type="button" data-table-starter>
            Put all three up <span class="arr" aria-hidden="true"></span>
          </button>
          <a class="btn btn--ghost btn--big" href="shop.html?category=stones">Pick your own</a>
        </div>
        <p class="mono-note" style="margin-top: 1rem">
          The table keeps up to three stones in this browser only. No account, no email.
        </p>
      </div>
      <div>
        <p class="mono-label" style="margin-bottom: 0.6rem">This week’s three to start with</p>
        <ul class="starter-list">${list}</ul>
      </div>
    </div>`;
}

/**
 * Builds the scale stage: the SVG drawing plus its caption strip.
 *
 * @param {readonly import('./data.js').Product[]} stones - Stones on the table.
 * @returns {string} Stage markup.
 */
function tableStageHtml(stones) {
  const drawing = tableScaleSvg(stones, { targetPx: 236, patternId: 'table-scale' });
  return `
    <div class="table-stage">
      <div class="table-stage__head">
        <h2 class="table-stage__title">Drawn to one scale <span>${stones.length} of ${MAX_TABLE} · face up</span></h2>
        <button class="table-clear" type="button" data-table-clear>Clear the table</button>
      </div>
      <div class="table-stage__scroll" role="group" aria-label="Stones drawn to relative scale" tabindex="0">
        ${drawing.svg}
      </div>
      <p class="table-stage__foot">
        <span><strong>How to read it:</strong> every stone shares one millimetre-to-pixel scale, so the widest shape is the largest face-up stone.</span>
        <span><strong>Shape matters:</strong> an oval or emerald cut spreads its weight differently from a round of the same carat.</span>
      </p>
    </div>`;
}

/**
 * Builds the per-stone cards beneath the drawing.
 *
 * @param {readonly import('./data.js').Product[]} stones - Stones on the table.
 * @param {string | null} anchorId - Id of the price anchor, if any.
 * @returns {string} Cards markup.
 */
function tableCardsHtml(stones, anchorId) {
  const cards = stones
    .map((stone, index) => {
      const ppc = stonePricePerCarat(stone);
      const anchor =
        stone.id === anchorId ? '<span class="table-card__anchor">Price anchor</span>' : '';
      return `
        <article class="table-card">
          <p class="table-card__top">${slotChipHtml(index)} Slot ${SLOT_LABELS[index]} · ${escapeHtml(stone.code)} ${anchor}</p>
          <h3 class="table-card__name">${escapeHtml(stone.name)}</h3>
          <p class="table-card__meta">${escapeHtml(stone.meta)}<br />${escapeHtml(stone.stone.shape)} · ${stone.stone.length.toFixed(2)} × ${stone.stone.width.toFixed(2)} mm</p>
          <p class="table-card__price">${formatPrice(stone.price)}${ppc === null ? '' : `<small>${formatPrice(ppc)} / ct</small>`}</p>
          <div class="table-card__actions">
            <button class="btn" type="button" data-table-bag="${escapeHtml(stone.id)}">Add to bag</button>
            <a class="btn btn--ghost" href="product.html?id=${escapeHtml(stone.id)}">Details</a>
            <button class="btn btn--ghost" type="button" data-table-remove="${escapeHtml(stone.id)}">Take off</button>
          </div>
        </article>`;
    })
    .join('');
  return `<div class="table-cards">${cards}</div>`;
}

/**
 * Builds one trade-off card from the model produced by buildTableTradeoffs.
 *
 * @param {{ stoneId: string, isAnchor: boolean, headline: string, deltas: object[] }} item - Trade-off item.
 * @param {number} index - Slot index of the stone.
 * @param {string} anchorName - Name of the anchor stone.
 * @returns {string} Trade-off markup.
 */
function tradeoffHtml(item, index, anchorName) {
  const tag = item.isAnchor ? 'Price anchor' : `For ${formatPrice(item.priceDelta)} more`;
  const deltas = item.deltas.length
    ? `<div class="tradeoff__deltas">${item.deltas
        .map(
          (delta) => `
            <div class="tradeoff__delta dir-${escapeHtml(delta.direction)}">
              <p class="tradeoff__delta-label">${escapeHtml(delta.label)}</p>
              <p class="tradeoff__delta-value">${escapeHtml(delta.value)}</p>
            </div>`,
        )
        .join('')}</div>`
    : '';
  return `
    <article class="tradeoff${item.isAnchor ? ' tradeoff--anchor' : ''}">
      <div class="tradeoff__top">
        ${slotChipHtml(index)}
        <span class="tradeoff__tag">${escapeHtml(tag)}</span>
        <span class="tradeoff__for">${item.isAnchor ? 'The cheapest stone sets the baseline' : `Slot ${SLOT_LABELS[index]} · measured against ${escapeHtml(anchorName)}`}</span>
      </div>
      <p class="tradeoff__headline">${escapeHtml(item.headline)}</p>
      ${deltas}
    </article>`;
}

/**
 * Builds the trade-off section, including the solo-stone prompt when only one
 * stone is on the table.
 *
 * @param {readonly import('./data.js').Product[]} stones - Stones on the table.
 * @returns {string} Trade-off section markup.
 */
function tableTradeoffsHtml(stones) {
  const model = buildTableTradeoffs(stones);
  const anchor = stones.find((stone) => stone.id === model.anchorId) ?? null;
  const anchorName = anchor ? anchor.name : '';
  const cards = model.items
    .map((item) => {
      const index = stones.findIndex((stone) => stone.id === item.stoneId);
      return tradeoffHtml(item, index, anchorName);
    })
    .join('');
  const onTable = new Set(stones.map((stone) => stone.id));
  const remaining = getStones(PRODUCTS).filter((stone) => !onTable.has(stone.id));
  let solo = '';
  if (stones.length === 1 && remaining.length > 0) {
    const buttons = remaining
      .map(
        (stone) =>
          `<button class="btn" type="button" data-table-add="${escapeHtml(stone.id)}">Add ${escapeHtml(stone.name)}</button>`,
      )
      .join('');
    solo = `
      <div class="table-solo">
        <h3>One stone isn’t a comparison.</h3>
        <p>
          ${escapeHtml(stones[0].name)} is on the table at ${formatPrice(stones[0].price)}. Put a
          second stone beside it and we will write down, in plain English, what the difference in
          price buys and what it gives up.
        </p>
        <div class="table-more__row">${buttons}</div>
      </div>`;
  }
  const subhead = `
    <div class="table-subhead">
      <h2>What the extra money buys.</h2>
      <p>The cheapest stone is the anchor. Every other stone is described as gains, losses and price against it.</p>
    </div>`;
  if (stones.length === 1) {
    return `${subhead}<div class="tradeoffs">${cards}</div>${solo}`;
  }
  const more =
    remaining.length > 0
      ? `
        <div class="table-more">
          <h3>Bring another up.</h3>
          <p>${stones.length} of ${MAX_TABLE} places used. Adding a stone re-draws the scale so the largest stays the same size and the others stay in proportion.</p>
          <div class="table-more__row">
            ${remaining
              .map(
                (stone) =>
                  `<button class="btn" type="button" data-table-add="${escapeHtml(stone.id)}">Add ${escapeHtml(stone.name)} · ${formatPrice(stone.price)}</button>`,
              )
              .join('')}
          </div>
        </div>`
      : '';
  return `${subhead}<div class="tradeoffs">${cards}</div>${solo}${more}`;
}

/**
 * Builds the comparison ledger table. The first column is sticky when the
 * table scrolls sideways on narrow screens.
 *
 * @param {readonly import('./data.js').Product[]} stones - Stones on the table.
 * @returns {string} Ledger markup.
 */
function tableLedgerHtml(stones) {
  const head = stones
    .map((stone, index) => `<th scope="col">${slotChipHtml(index)}${escapeHtml(stone.name)}</th>`)
    .join('');
  const rows = [
    ['Price', (stone) => formatPrice(stone.price), true],
    [
      'Price per carat',
      (stone) => {
        const ppc = stonePricePerCarat(stone);
        return ppc === null ? '—' : formatPrice(ppc);
      },
      false,
    ],
    ['Carat weight', (stone) => `${stone.stone.carat.toFixed(2)} ct`, false],
    ['Shape', (stone) => stone.stone.shape, false],
    ['Colour', (stone) => stone.stone.colour, false],
    ['Clarity', (stone) => stone.stone.clarity, false],
    ['Cut', (stone) => stone.stone.cut ?? 'No lab grade', false],
    [
      'Face-up size',
      (stone) => `${stone.stone.length.toFixed(2)} × ${stone.stone.width.toFixed(2)} mm`,
      false,
    ],
    ['Depth', (stone) => `${stone.stone.depthPct.toFixed(1)}%`, false],
    ['Table', (stone) => `${stone.stone.tablePct}%`, false],
    ['Fluorescence', (stone) => stone.stone.fluorescence, false],
    ['Polish / symmetry', (stone) => `${stone.stone.polish} / ${stone.stone.symmetry}`, false],
    ['Report', (stone) => `${stone.stone.report} ${stone.stone.reportNo} (sample)`, false],
  ];
  const body = rows
    .map(([label, read, key]) => {
      const cells = stones.map((stone) => `<td>${escapeHtml(String(read(stone)))}</td>`).join('');
      return `<tr${key ? ' class="is-key"' : ''}><th scope="row">${escapeHtml(String(label))}</th>${cells}</tr>`;
    })
    .join('');
  return `
    <div class="table-subhead">
      <h2>The ledger.</h2>
      <p>Same rows, same order, for every stone. Orange rows are computed; the rest come from the (invented) reports.</p>
    </div>
    <div class="table-ledger-wrap" tabindex="0" role="region" aria-label="Comparison ledger">
      <table class="table-ledger">
        <caption class="visually-hidden">Comparison of the stones on the table</caption>
        <thead><tr><th scope="col">Specification</th>${head}</tr></thead>
        <tbody>${body}</tbody>
      </table>
    </div>`;
}

/**
 * Builds the whole working area of The Table for the current stones.
 *
 * @param {readonly import('./data.js').Product[]} stones - Stones on the table.
 * @returns {string} Workspace markup.
 */
function tableWorkspaceHtml(stones) {
  if (stones.length === 0) {
    return tableEmptyHtml();
  }
  const model = buildTableTradeoffs(stones);
  return [
    tableStageHtml(stones),
    tableCardsHtml(stones, model.anchorId),
    tableTradeoffsHtml(stones),
    tableLedgerHtml(stones),
  ].join('');
}

/**
 * Initialises The Table page. Re-renders on every store change and restores
 * focus to a sensible control after a stone is added or removed.
 *
 * @param {{ getState: () => { table: string[] }, subscribe: Function }} store - App store.
 * @param {{ toast: Function }} chrome - Chrome API.
 * @param {{ toggleStone: Function, removeStone: Function, clearTable: Function, setTableTo: Function, addProduct: Function }} actions - Shared actions.
 */
function initTable(store, chrome, actions) {
  const root = $('#table-root');
  let focusAfter = null;

  const render = (state) => {
    const stones = tableStones(state.table, PRODUCTS);
    root.innerHTML = tableWorkspaceHtml(stones);
    if (focusAfter) {
      const target = $(focusAfter.selector, root);
      focusAfter = null;
      if (target) {
        focusElement(target);
      } else {
        focusElement($('[data-table-starter]', root) ?? $('[data-table-clear]', root));
      }
    }
  };

  root.addEventListener('click', (event) => {
    if (!(event.target instanceof Element)) {
      return;
    }
    const addBtn = event.target.closest('[data-table-add]');
    const removeBtn = event.target.closest('[data-table-remove]');
    const bagBtn = event.target.closest('[data-table-bag]');
    const starterBtn = event.target.closest('[data-table-starter]');
    const clearBtn = event.target.closest('[data-table-clear]');
    if (addBtn) {
      const id = addBtn.dataset.tableAdd ?? '';
      actions.toggleStone(id);
      focusAfter = { selector: `[data-table-remove="${id}"]` };
      return;
    }
    if (removeBtn) {
      const id = removeBtn.dataset.tableRemove ?? '';
      actions.removeStone(id);
      focusAfter = { selector: '[data-table-starter], [data-table-clear]' };
      return;
    }
    if (bagBtn) {
      actions.addProduct(bagBtn.dataset.tableBag ?? '', { qty: 1, openBag: true });
      return;
    }
    if (starterBtn) {
      actions.setTableTo([...STARTER_TABLE]);
      chrome.toast('Three stones on the table. The 0.74 Emerald is the price anchor.');
      return;
    }
    if (clearBtn) {
      actions.clearTable();
      focusAfter = { selector: '[data-table-starter]' };
    }
  });

  store.subscribe(render);
  render(store.getState());
}

/* ==========================================================================
   Checkout page
   ========================================================================== */

/**
 * Reads every named control in the checkout form into a plain object.
 *
 * @param {HTMLFormElement} form - Checkout form.
 * @returns {Record<string, string>} Field values keyed by name.
 */
function readCheckoutFields(form) {
  const fields = {};
  for (const element of $$('input[name], select[name], textarea[name]', form)) {
    if (!(element instanceof HTMLInputElement) || element.type === 'radio') {
      if (element instanceof HTMLInputElement && element.checked) {
        fields[element.name] = element.value;
      }
      continue;
    }
    fields[element.name] = element.value;
  }
  return fields;
}

/**
 * Maps a validation error key to the id of the control that should receive focus.
 *
 * @param {string} field - Error key from validateCheckout.
 * @returns {string} Element id.
 */
function checkoutFieldId(field) {
  if (field === 'deliveryMethod') {
    return 'delivery-courier';
  }
  return field;
}

/**
 * Returns a short label for a checkout field, used in the error summary.
 *
 * @param {string} field - Error key.
 * @returns {string} Human label.
 */
function checkoutFieldLabel(field) {
  const labels = {
    deliveryMethod: 'Delivery method',
    email: 'Email',
    firstName: 'First name',
    lastName: 'Last name',
    address1: 'Street address',
    city: 'Town or city',
    postcode: 'PIN code',
    cardName: 'Name on card',
    cardNumber: 'Card number',
    cardExpiry: 'Expiry',
    cardCvc: 'CVC',
  };
  return labels[field] ?? field;
}

/**
 * Shows validation errors in the summary and beside each field, or clears
 * them when the errors object is empty.
 *
 * @param {HTMLFormElement} form - Checkout form.
 * @param {Record<string, string>} errors - Errors keyed by field.
 */
function showCheckoutErrors(form, errors) {
  const summary = $('[data-error-summary]', form);
  const list = $('[data-error-list]', form);
  const title = $('[data-error-title]', form);
  const keys = Object.keys(errors);
  for (const errorEl of $$('[data-error-for]', form)) {
    const field = errorEl.dataset.errorFor ?? '';
    const message = errors[field];
    errorEl.textContent = message ?? '';
    errorEl.hidden = !message;
    const control = $(`#${checkoutFieldId(field)}`, form);
    if (control) {
      if (message) {
        control.setAttribute('aria-invalid', 'true');
      } else {
        control.removeAttribute('aria-invalid');
      }
    }
  }
  if (keys.length === 0) {
    summary.hidden = true;
    list.innerHTML = '';
    return;
  }
  title.textContent =
    keys.length === 1
      ? 'One thing to fix before the pretend order.'
      : `${keys.length} things to fix before the pretend order.`;
  list.innerHTML = keys
    .map(
      (key) =>
        `<li><a href="#${escapeHtml(checkoutFieldId(key))}" data-error-link="${escapeHtml(key)}">${escapeHtml(checkoutFieldLabel(key))}: ${escapeHtml(errors[key])}</a></li>`,
    )
    .join('');
  summary.hidden = false;
}

/**
 * Builds the order summary lines shown beside the checkout form.
 *
 * @param {{ lines: object[] }} priced - Priced cart from priceCart.
 * @returns {string} Summary line markup.
 */
function summaryLinesHtml(priced) {
  return priced.lines
    .map((line) => {
      const meta = [line.option, `Qty ${line.qty}`].filter(Boolean).join(' · ');
      return `
        <li class="summary-line">
          <img class="summary-line__img" src="${escapeHtml(line.product.image)}" alt="" width="1200" height="1500" />
          <div>
            <p class="summary-line__name">${escapeHtml(line.product.name)}</p>
            <p class="summary-line__meta">${escapeHtml(meta)}</p>
          </div>
          <span class="summary-line__price">${formatPrice(line.lineTotal)}</span>
        </li>`;
    })
    .join('');
}

/**
 * Updates the checkout order summary for the current cart and delivery method.
 *
 * @param {ParentNode} scope - Page root or document.
 * @param {{ lines: object[] }} cart - Current cart.
 * @param {'courier' | 'collect'} method - Chosen delivery method.
 */
function renderCheckoutSummary(scope, cart, method) {
  const priced = priceCart(cart, PRODUCTS, method);
  const lines = $('[data-summary-lines]', scope);
  if (!lines) {
    return;
  }
  lines.innerHTML = summaryLinesHtml(priced);
  $('[data-summary-subtotal]', scope).textContent = formatPrice(priced.subtotal);
  $('[data-summary-delivery-label]', scope).textContent =
    method === 'collect' ? 'Collect from the Kala Ghoda salon' : 'Insured courier';
  $('[data-summary-delivery]', scope).textContent =
    priced.delivery === 0 ? 'Free' : formatPrice(priced.delivery);
  $('[data-summary-total]', scope).textContent = formatPrice(priced.total);
  let note;
  if (method === 'collect') {
    note = 'Collect from 14 Rope Walk Lane, Kala Ghoda, Tue–Sun 11–7:30. No delivery charge.';
  } else if (priced.delivery === 0) {
    note = 'Complimentary insured courier on this bag. Needs a signature; dispatched Tue–Sun.';
  } else {
    note =
      'Insured courier is ₹1,200 on bags under ₹50,000. Salon collection is always complimentary.';
  }
  $('[data-summary-delivery-note]', scope).textContent = note;
}

/**
 * Toggles the address fieldset and collection note for the chosen method.
 *
 * @param {ParentNode} scope - Page root.
 * @param {'courier' | 'collect'} method - Chosen delivery method.
 */
function syncDeliveryFields(scope, method) {
  const collecting = method === 'collect';
  const address = $('[data-address-fields]', scope);
  const note = $('[data-collect-note]', scope);
  if (address) {
    address.hidden = collecting;
  }
  if (note) {
    note.hidden = !collecting;
  }
}

/**
 * Formats the card, expiry and CVC inputs as the visitor types, and uppercases
 * postcodes.
 *
 * @param {Event} event - Input event.
 */
function handleCheckoutInput(event) {
  const target = event.target;
  if (!(target instanceof HTMLInputElement)) {
    return;
  }
  const kind = target.dataset.format;
  if (kind === 'card') {
    const next = formatCardNumber(target.value);
    if (target.value !== next) {
      target.value = next;
    }
  } else if (kind === 'expiry') {
    const next = formatExpiry(target.value);
    if (target.value !== next) {
      target.value = next;
    }
  } else if (kind === 'cvc') {
    const next = target.value.replace(/\D/g, '').slice(0, 4);
    if (target.value !== next) {
      target.value = next;
    }
  } else if (target.name === 'postcode') {
    target.value = target.value.toUpperCase();
  }
}

/**
 * Fills the checkout form with the fictional sample details.
 *
 * @param {HTMLFormElement} form - Checkout form.
 */
function fillCheckoutSample(form) {
  const fields = SAMPLE_CHECKOUT;
  for (const element of $$('input[name]', form)) {
    if (!(element instanceof HTMLInputElement)) {
      continue;
    }
    if (element.type === 'radio') {
      element.checked = element.value === fields.deliveryMethod;
      continue;
    }
    if (Object.prototype.hasOwnProperty.call(fields, element.name)) {
      element.value = String(fields[element.name] ?? '');
    }
  }
}

/**
 * Returns the currently selected delivery method, defaulting to courier.
 *
 * @param {HTMLFormElement} form - Checkout form.
 * @returns {'courier' | 'collect'} Delivery method.
 */
function selectedDeliveryMethod(form) {
  const checked = $('input[name="deliveryMethod"]:checked', form);
  return checked instanceof HTMLInputElement && checked.value === 'collect' ? 'collect' : 'courier';
}

/**
 * Initialises the sample checkout: live summary, input formatting, two-stage
 * validation, sample fill and placing the pretend order.
 *
 * @param {{ getState: () => { cart: object }, setCart: Function, subscribe: Function }} store - App store.
 * @param {{ toast: Function }} chrome - Chrome API.
 */
function initCheckout(store, chrome) {
  const page = $('[data-checkout]');
  const form = $('[data-checkout-form]');
  const emptyPanel = $('[data-checkout-empty]');
  if (!page || !form) {
    return;
  }
  const summary = $('[data-summary]');
  let attempted = false;

  const cart = () => store.getState().cart;
  const revalidate = () => {
    if (!attempted) {
      return;
    }
    showCheckoutErrors(form, validateCheckout(readCheckoutFields(form)).errors);
  };
  const refresh = () => {
    const hasItems = priceCart(cart(), PRODUCTS).lines.length > 0;
    page.hidden = !hasItems;
    emptyPanel.hidden = hasItems;
    if (!hasItems && summary) {
      summary.hidden = true;
      return;
    }
    if (summary) {
      summary.hidden = false;
    }
    const method = selectedDeliveryMethod(form);
    syncDeliveryFields(document, method);
    renderCheckoutSummary(document, cart(), method);
    revalidate();
  };

  form.addEventListener('input', (event) => {
    handleCheckoutInput(event);
    revalidate();
  });
  form.addEventListener('change', refresh);
  form.addEventListener('click', (event) => {
    if (event.target instanceof Element && event.target.closest('[data-error-link]')) {
      const key = event.target.closest('[data-error-link]').dataset.errorLink ?? '';
      const control = $(`#${checkoutFieldId(key)}`, form);
      if (control) {
        event.preventDefault();
        focusElement(control);
      }
    }
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    attempted = true;
    const fields = readCheckoutFields(form);
    const check = validateCheckout(fields);
    showCheckoutErrors(form, check.errors);
    if (!check.valid) {
      focusElement($('[data-error-summary]', form));
      return;
    }
    try {
      const order = buildOrder({ cart: cart(), products: PRODUCTS, fields });
      writeStorage(STORAGE_KEYS.order, JSON.stringify(order));
      store.setCart(clearCart());
      window.location.assign(`confirmation.html?order=${encodeURIComponent(order.number)}`);
    } catch (error) {
      chrome.toast(error instanceof Error ? error.message : 'The pretend till jammed.', 'warn');
    }
  });
  const fillBtn = $('[data-fill-sample]', form);
  if (fillBtn) {
    fillBtn.addEventListener('click', () => {
      fillCheckoutSample(form);
      attempted = true;
      syncDeliveryFields(document, selectedDeliveryMethod(form));
      renderCheckoutSummary(document, cart(), selectedDeliveryMethod(form));
      showCheckoutErrors(form, validateCheckout(readCheckoutFields(form)).errors);
      chrome.toast('Sample details filled in. Sam Rivera is fictional, like the rest of it.');
    });
  }
  store.subscribe(refresh);
  refresh();
}

/* ==========================================================================
   Confirmation page
   ========================================================================== */

/**
 * Parses and checks the stored order against the order number in the URL.
 *
 * @param {string} wanted - Order number from `?order=`.
 * @returns {object | null} Stored order when it matches and looks complete.
 */
function readStoredOrder(wanted) {
  if (!wanted) {
    return null;
  }
  try {
    const order = JSON.parse(readStorage(STORAGE_KEYS.order) ?? 'null');
    if (
      order &&
      typeof order === 'object' &&
      order.number === wanted &&
      Array.isArray(order.lines) &&
      order.lines.length > 0 &&
      typeof order.total === 'number'
    ) {
      return order;
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Builds the missing-order panel for confirmation.html without a valid order.
 *
 * @param {string} wanted - Order number requested in the URL.
 * @returns {string} Markup.
 */
function confirmationMissingHtml(wanted) {
  const detail = wanted
    ? `There is no pretend order <strong>${escapeHtml(wanted)}</strong> in this browser.`
    : '';
  return `
    <div class="shell">
      <div class="empty-panel">
        <p class="kicker">No order to show</p>
        <h1>That receipt isn’t in this browser.</h1>
        <p>
          ${detail} Sample orders are stored in this browser tab only, so they disappear if you
          clear site data, switch browser or open a link someone sent you.
        </p>
        <div class="empty-panel__actions">
          <a class="btn" href="shop.html">Back to the cabinet <span class="arr" aria-hidden="true"></span></a>
          <a class="btn btn--ghost" href="table.html">Open The Table</a>
        </div>
      </div>
    </div>`;
}

/**
 * Builds the confirmation banner, heading and lede.
 *
 * @param {object} order - Stored sample order.
 * @returns {string} Header markup.
 */
function confirmationHeadHtml(order) {
  return `
    <div class="confirmation__banner">
      <strong>Sample order</strong>
      <span>Nothing was charged, nothing will arrive; Zaveri &amp; Co. is a sample salon.</span>
    </div>
    <h1 class="confirmation__title">
      That’s it.<br />
      <span>Nothing was charged.</span>
    </h1>
    <p class="confirmation__lede">
      Thank you, ${escapeHtml(order.name)}. Pretend order <strong>${escapeHtml(order.number)}</strong>
      is “placed”. Here is what you would have bought and what would happen next, if any of this
      were real.
    </p>`;
}

/**
 * Builds the order lines and totals panel for the confirmation page.
 *
 * @param {object} order - Stored sample order.
 * @returns {string} Order panel markup.
 */
function confirmationOrderPanelHtml(order) {
  const lines = order.lines
    .map((line) => {
      const meta = [line.option, `Qty ${line.qty}`].filter(Boolean).join(' · ');
      return `
        <li class="summary-line">
          <img class="summary-line__img" src="${escapeHtml(line.image ?? '')}" alt="" width="1200" height="1500" />
          <div>
            <p class="summary-line__name">${escapeHtml(line.name)}</p>
            <p class="summary-line__meta">${escapeHtml(meta)} · ${formatPrice(line.unitPrice)} each</p>
          </div>
          <span class="summary-line__price">${formatPrice(line.lineTotal)}</span>
        </li>`;
    })
    .join('');
  const collect = order.deliveryMethod === 'collect';
  const deliveryLabel = collect ? 'Collect from the arch' : 'Insured courier';
  const deliveryText = order.delivery === 0 ? 'Free' : formatPrice(order.delivery);
  return `
    <section class="confirmation__panel" aria-labelledby="order-title">
      <h2 id="order-title">What you “bought”</h2>
      <ul class="summary__lines">${lines}</ul>
      <dl class="summary__totals">
        <div class="summary__row"><dt>Subtotal</dt><dd>${formatPrice(order.subtotal)}</dd></div>
        <div class="summary__row"><dt>${deliveryLabel}</dt><dd>${deliveryText}</dd></div>
        <div class="summary__row summary__row--total"><dt>Total</dt><dd>${formatPrice(order.total)}</dd></div>
      </dl>
    </section>`;
}

/**
 * Builds the "what would happen next" panel for the confirmation page.
 *
 * @param {object} order - Stored sample order.
 * @returns {string} Next-steps panel markup.
 */
function confirmationNextPanelHtml(order) {
  const collecting = order.deliveryMethod === 'collect';
  const second = collecting
    ? `<li><div><strong>Waiting at the Kala Ghoda salon.</strong> 14 Rope Walk Lane, Tue–Sun 11–7:30. Ananya would present it in a velvet box with its GIA/IGI certificate.</div></li>`
    : `<li><div><strong>Nadia would pack it.</strong> It would leave the arch Tue–Sat by insured courier, 2–3 working days, and needs a signature. The tracking number would go to ${escapeHtml(order.email)}.</div></li>`;
  return `
    <section class="confirmation__panel" aria-labelledby="next-title">
      <h2 id="next-title">What would happen next</h2>
      <ol class="confirmation__steps">
        <li>
          <div>
            <strong>A pretend receipt would be sent.</strong>
            It would go to ${escapeHtml(order.email)}. In this sample nothing is sent, stored or
            shared; the receipt lives only in this browser.
          </div>
        </li>
        ${second}
        <li>
          <div>
            <strong>You would have sixty days.</strong>
            Worn or unworn. If it is not right, send it back and the same card is refunded; return
            postage is paid. Please do not send it back in a shoe box.
          </div>
        </li>
      </ol>
    </section>`;
}

/**
 * Builds the details panel (order number, date, delivery, card, address).
 *
 * @param {object} order - Stored sample order.
 * @returns {string} Details panel markup.
 */
function confirmationDetailsHtml(order) {
  const collecting = order.deliveryMethod === 'collect';
  const methodText = collecting ? `${DELIVERY.collectLabel}` : `${DELIVERY.courierLabel}`;
  const rows = [
    ['Order number', order.number],
    ['Placed', `${formatOrderDate(order.placedAt)} (sample clock)`],
    ['Delivery', methodText],
    ['Email', order.email],
    ['Card', `•••• ${escapeHtml(order.cardLast4 ?? SAMPLE_CARD_LAST4)} · pretend, not charged`],
  ]
    .map(
      ([label, value]) => `<div><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`,
    )
    .join('');
  let address = '';
  if (order.address) {
    const { line1, line2, city, postcode } = order.address;
    const lines = [line1, line2, city, postcode].filter(Boolean).map(escapeHtml).join('<br />');
    address = `<p class="order-address"><span class="mono-label">Deliver to</span><br />${escapeHtml(order.name)}<br />${lines}</p>`;
  } else {
    address = `<p class="order-address"><span class="mono-label">Collect</span><br />${escapeHtml(order.name)}<br />${BRAND.addressLines.map(escapeHtml).join('<br />')}</p>`;
  }
  return `
    <section class="confirmation__panel" aria-labelledby="details-title">
      <h2 id="details-title">The details</h2>
      <dl class="order-meta">${rows}</dl>
      ${address}
    </section>`;
}

/**
 * Builds the full confirmation page for a valid stored order.
 *
 * @param {object} order - Stored sample order.
 * @returns {string} Page markup.
 */
function confirmationHtml(order) {
  return `
    <div class="shell">
      ${confirmationHeadHtml(order)}
      <div class="confirmation__grid">
        <div>
          ${confirmationOrderPanelHtml(order)}
          ${confirmationNextPanelHtml(order)}
        </div>
        <div>
          ${confirmationDetailsHtml(order)}
          <section class="confirmation__panel" aria-labelledby="receipt-sample-title">
            <h2 id="receipt-sample-title">It’s all invented</h2>
            <p style="padding-top: 0.8rem; font-size: 0.93rem; line-height: 1.55">
              ${escapeHtml(SAMPLE_NOTICE)} This receipt is saved in this browser only, under
              <code>hardpress.order.v1</code>, so reloading this page still works. Clear your site
              data and it is gone.
            </p>
            <div class="confirmation__actions">
              <a class="btn" href="shop.html">Back to the cabinet <span class="arr" aria-hidden="true"></span></a>
              <a class="btn btn--ghost" href="table.html">Open The Table</a>
            </div>
          </section>
        </div>
      </div>
      <p class="confirmation__fineprint">
        Sample storefront · Zaveri &amp; Co. is fictional · 14 Rope Walk Lane, Kala Ghoda, Mumbai 400001
        (also fictional). No payment was taken and no card details were stored beyond the last four
        pretend digits above.
      </p>
    </div>`;
}

/**
 * Initialises the confirmation page from `?order=` and the stored order.
 *
 * @param {{ getState: () => object }} store - App store (unused, kept for symmetry).
 */
function initConfirmation(store) {
  const container = $('[data-confirmation]');
  const wanted = new URLSearchParams(window.location.search).get('order') ?? '';
  const order = readStoredOrder(wanted);
  if (!order) {
    document.title = 'No order to show — ZAVERI & CO.';
    container.innerHTML = confirmationMissingHtml(wanted);
  } else {
    document.title = `Order ${order.number} — ZAVERI & CO.`;
    container.innerHTML = confirmationHtml(order);
  }
  void store;
}

/* ==========================================================================
   Boot
   ========================================================================== */

/**
 * Wires global delegated actions (table toggles and quick add buttons) to the
 * shared action helpers. Works across every page that renders product cards.
 *
 * @param {{ toggleStone: Function, addProduct: Function }} actions - Shared actions.
 */
function initGlobalActions(actions) {
  document.addEventListener('click', (event) => {
    if (!(event.target instanceof Element)) {
      return;
    }
    const tableBtn = event.target.closest('[data-table-toggle]');
    if (tableBtn) {
      actions.toggleStone(tableBtn.dataset.tableToggle ?? '');
      return;
    }
    const addBtn = event.target.closest('[data-add-default]');
    if (addBtn) {
      actions.addProduct(addBtn.dataset.addDefault ?? '', { qty: 1 });
    }
  });
}

/**
 * Sets up distinct per-page entrance animations and per-section scroll reveals.
 * Respects `prefers-reduced-motion` and keeps everything visible if JS fails.
 */
function initAnimations() {
  document.documentElement.classList.add('anim-ready');

  const markPageEntered = () => {
    document.body.classList.add('is-page-entered');
  };
  if (typeof window.requestAnimationFrame === 'function') {
    window.requestAnimationFrame(() => window.requestAnimationFrame(markPageEntered));
  } else {
    markPageEntered();
  }

  for (const section of document.querySelectorAll('.guide__section')) {
    if (!section.hasAttribute('data-anim')) {
      section.setAttribute('data-anim', 'rise');
    }
  }

  const targets = [...document.querySelectorAll('[data-anim]')];
  if (targets.length === 0) {
    return;
  }

  if (!('IntersectionObserver' in window)) {
    for (const el of targets) {
      el.classList.add('is-inview');
    }
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-inview');
          observer.unobserve(entry.target);
        }
      }
    },
    { threshold: 0.1, rootMargin: '0px 0px -5% 0px' },
  );

  for (const el of targets) {
    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight * 0.94) {
      el.classList.add('is-inview');
    } else {
      observer.observe(el);
    }
  }
}

/**
 * Starts the application: builds the store and chrome, then boots the
 * controller for the current `body[data-page]`.
 */
function main() {
  const page = document.body.dataset.page ?? '';
  const store = createStore();
  const chrome = initChrome(store, page);
  const actions = createActions(store, chrome);
  initGlobalActions(actions);

  if (page === 'home') {
    initHome(store);
  } else if (page === 'shop') {
    initShop(store);
  } else if (page === 'product') {
    initProduct(store, actions);
  } else if (page === 'table') {
    initTable(store, chrome, actions);
  } else if (page === 'checkout') {
    initCheckout(store, chrome);
  } else if (page === 'confirmation') {
    initConfirmation(store);
  }
  initAnimations();
  document.documentElement.dataset.ready = 'true';
}

main();
