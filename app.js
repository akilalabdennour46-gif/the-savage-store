/* THE SAVAGE — Interactive 3D Rack Storefront + Supabase Sync */
(function () {
  'use strict';

  const cfg = window.SAVAGE_CONFIG || {};
  const BUCKET = cfg.storageBucket || 'product-images';
  const CURRENCY = cfg.currency || 'DZD';
  const CART_KEY = 'the_savage_cart_v1';

  const sb = (window.supabase && cfg.supabaseUrl && cfg.supabaseKey)
    ? window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey)
    : null;

  const WILAYAS = [
    '01 - Adrar', '02 - Chlef', '03 - Laghouat', '04 - Oum El Bouaghi',
    '05 - Batna', '06 - Béjaïa', '07 - Biskra', '08 - Béchar',
    '09 - Blida', '10 - Bouira', '11 - Tamanrasset', '12 - Tébessa',
    '13 - Tlemcen', '14 - Tiaret', '15 - Tizi Ouzou', '16 - Alger',
    '17 - Djelfa', '18 - Jijel', '19 - Sétif', '20 - Saïda',
    '21 - Skikda', '22 - Sidi Bel Abbès', '23 - Annaba', '24 - Guelma',
    '25 - Constantine', '26 - Médéa', '27 - Mostaganem', "28 - M'Sila",
    '29 - Mascara', '30 - Ouargla', '31 - Oran', '32 - El Bayadh',
    '33 - Illizi', '34 - Bordj Bou Arréridj', '35 - Boumerdès', '36 - El Tarf',
    '37 - Tindouf', '38 - Tissemsilt', '39 - El Oued', '40 - Khenchela',
    '41 - Souk Ahras', '42 - Tipaza', '43 - Mila', '44 - Aïn Defla',
    '45 - Naâma', '46 - Aïn Témouchent', '47 - Ghardaïa', '48 - Relizane',
    '49 - Timimoun', '50 - Bordj Badji Mokhtar', '51 - Ouled Djellal',
    '52 - Béni Abbès', '53 - In Salah', '54 - In Guezzam', '55 - Touggourt',
    "56 - Djanet", "57 - El M'Ghair", '58 - El Meniaa'
  ];

  const STATUS_LABELS = {
    pending: { label: 'En attente', cls: 'badge-warn' },
    confirmed: { label: 'Confirmée', cls: 'badge-ok' },
    shipped: { label: 'Expédiée', cls: 'badge-ok' },
    delivered: { label: 'Livrée', cls: 'badge-ok' },
    cancelled: { label: 'Annulée', cls: 'badge-danger' }
  };

  const PLACEHOLDER_IMG =
    'data:image/svg+xml;charset=UTF-8,' +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 380">' +
      '<rect width="320" height="380" rx="18" fill="#151515" stroke="#2f2f2f" stroke-width="2"/>' +
      '<path d="M160 88c0-18 18-24 26-14s4 26-14 34c-8 4-12 9-12 18v12" fill="none" stroke="#8a8a8a" stroke-width="5" stroke-linecap="round"/>' +
      '<path d="M84 188l76-48 76 48-20 18-16-10v96H120v-96l-16 10-20-18Z" fill="#232323" stroke="#5a5a5a" stroke-width="3" stroke-linejoin="round"/>' +
      '<text x="160" y="252" text-anchor="middle" fill="#a8a8a8" font-family="sans-serif" font-size="18" font-weight="700" letter-spacing="4">SAVAGE</text>' +
      '</svg>'
    );

  const HOOK_SVG =
    '<svg viewBox="0 0 48 40" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
    '<defs><linearGradient id="hk" x1="0" y1="0" x2="1" y2="1">' +
    '<stop offset="0%" stop-color="#f5f5f5"/>' +
    '<stop offset="50%" stop-color="#9e9e9e"/>' +
    '<stop offset="100%" stop-color="#4e4e4e"/>' +
    '</linearGradient></defs>' +
    '<path d="M19 14C19 7.8 24 4.5 28.2 6.8C32.4 9.1 32 15.2 27 18.2C24.8 19.6 24 21.6 24 24.5V35" ' +
    'stroke="url(#hk)" stroke-width="3.2" stroke-linecap="round"/>' +
    '<ellipse cx="24" cy="35" rx="4.2" ry="2.2" fill="#888"/>' +
    '</svg>';

  const state = {
    allProducts: [],
    products: [],
    activeCategory: 'ALL',
    rackIndex: 0,
    lbOpen: false,
    lbImgIndex: 0,
    selectedColor: '',
    selectedSize: '',
    cart: loadCart(),
    user: null,
    profile: null,
    isAdmin: false,
    toastTimer: null,
    lbSwapTimer: null,
    rafId: null
  };

  const el = {
    categoryFilters: document.getElementById('category-filters'),
    rackStage: document.getElementById('rack-stage'),
    rackTrack: document.getElementById('rack-track'),
    rackEmpty: document.getElementById('rack-empty'),
    rackEmptyText: document.getElementById('rack-empty-text'),
    rackControls: document.getElementById('rack-controls'),
    rackPrev: document.getElementById('rack-prev'),
    rackNext: document.getElementById('rack-next'),
    rackCounter: document.getElementById('rack-counter'),
    rackHint: document.getElementById('rack-hint'),
    mobileCaption: document.getElementById('mobile-caption'),
    mobileName: document.getElementById('mobile-name'),
    mobilePrice: document.getElementById('mobile-price'),
    btnAvailability: document.getElementById('btn-availability'),

    lightbox: document.getElementById('product-lightbox'),
    btnCloseLb: document.getElementById('btn-close-lightbox'),
    lbPrev: document.getElementById('lb-prev'),
    lbNext: document.getElementById('lb-next'),
    lbImgBox: document.getElementById('lb-img-box'),
    lbImg: document.getElementById('lb-img'),
    lbThumbs: document.getElementById('lb-thumbs'),
    lbCounter: document.getElementById('lb-counter'),
    lbTitle: document.getElementById('lb-title'),
    lbPrice: document.getElementById('lb-price'),
    lbPriceOld: document.getElementById('lb-price-old'),
    lbDesc: document.getElementById('lb-desc'),
    lbColorsWrap: document.getElementById('lb-colors-wrap'),
    lbColors: document.getElementById('lb-colors'),
    lbSizesWrap: document.getElementById('lb-sizes-wrap'),
    lbSizes: document.getElementById('lb-sizes'),
    lbStockNote: document.getElementById('lb-stock-note'),
    btnLbAdd: document.getElementById('btn-lb-add'),
    btnLbBuy: document.getElementById('btn-lb-buy'),

    btnOpenCart: document.getElementById('btn-open-cart'),
    btnCloseCart: document.getElementById('btn-close-cart'),
    cartBadge: document.getElementById('cart-badge'),
    cartDrawer: document.getElementById('cart-drawer'),
    cartItems: document.getElementById('cart-items'),
    cartSubtotal: document.getElementById('cart-subtotal'),
    cartShipping: document.getElementById('cart-shipping'),
    cartTotal: document.getElementById('cart-total'),
    btnOpenCheckout: document.getElementById('btn-open-checkout'),

    checkoutModal: document.getElementById('checkout-modal'),
    btnCloseCheckout: document.getElementById('btn-close-checkout'),
    checkoutForm: document.getElementById('checkout-form'),
    checkoutItemsSummary: document.getElementById('checkout-items-summary'),
    coName: document.getElementById('co-name'),
    coPhone: document.getElementById('co-phone'),
    coEmail: document.getElementById('co-email'),
    coWilaya: document.getElementById('co-wilaya'),
    coCommune: document.getElementById('co-commune'),
    coDelivery: document.getElementById('co-delivery'),
    coAddress: document.getElementById('co-address'),
    coNotes: document.getElementById('co-notes'),
    coTotal: document.getElementById('co-total'),
    checkoutMsg: document.getElementById('checkout-msg'),
    btnSubmitOrder: document.getElementById('btn-submit-order'),

    btnOpenAccount: document.getElementById('btn-open-account'),
    accountLabel: document.getElementById('account-label'),
    accountModal: document.getElementById('account-modal'),
    btnCloseAccount: document.getElementById('btn-close-account'),
    authSection: document.getElementById('auth-section'),
    tabLogin: document.getElementById('tab-login'),
    tabSignup: document.getElementById('tab-signup'),
    loginForm: document.getElementById('login-form'),
    loginEmail: document.getElementById('login-email'),
    loginPassword: document.getElementById('login-password'),
    signupForm: document.getElementById('signup-form'),
    signupName: document.getElementById('signup-name'),
    signupEmail: document.getElementById('signup-email'),
    signupPassword: document.getElementById('signup-password'),
    authMsg: document.getElementById('auth-msg'),

    profileSection: document.getElementById('profile-section'),
    tabProfile: document.getElementById('tab-profile'),
    tabOrders: document.getElementById('tab-orders'),
    profilePanel: document.getElementById('profile-panel'),
    profileForm: document.getElementById('profile-form'),
    profName: document.getElementById('prof-name'),
    profPhone: document.getElementById('prof-phone'),
    profWilaya: document.getElementById('prof-wilaya'),
    profCommune: document.getElementById('prof-commune'),
    profAddress: document.getElementById('prof-address'),
    profileMsg: document.getElementById('profile-msg'),
    ordersPanel: document.getElementById('orders-panel'),
    ordersList: document.getElementById('orders-list'),
    adminLinkWrap: document.getElementById('admin-link-wrap'),
    btnLogout: document.getElementById('btn-logout'),

    toast: document.getElementById('toast')
  };

  /* Helpers */
  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeUrl(url) {
    const raw = String(url || '').trim();
    if (!raw) return PLACEHOLDER_IMG;
    if (/^(https?:\/\/|data:image\/)/i.test(raw)) return raw;
    if (raw.startsWith('/')) return raw;
    return PLACEHOLDER_IMG;
  }

  function formatDzd(amount) {
    const num = Math.max(0, Math.round(Number(amount) || 0));
    return num.toLocaleString('fr-FR').replace(/\u202f/g, ' ') + ' ' + CURRENCY;
  }

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function isUuid(val) {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(val || ''));
  }

  function genUuid() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
      return window.crypto.randomUUID();
    }
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
      const r = (Math.random() * 16) | 0;
      const v = c === 'x' ? r : ((r & 0x3) | 0x8);
      return v.toString(16);
    });
  }

  function normalizeList(val) {
    if (!val) return [];
    if (Array.isArray(val)) {
      return val
        .map(function (item) {
          if (item && typeof item === 'object') {
            return String(item.url || item.publicUrl || item.path || item.name || item.label || '').trim();
          }
          return String(item == null ? '' : item).trim();
        })
        .filter(Boolean);
    }
    if (typeof val === 'string') {
      const trimmed = val.trim();
      if (!trimmed) return [];
      if (trimmed.startsWith('[')) {
        try {
          return normalizeList(JSON.parse(trimmed));
        } catch (_) {
          // fallback comma split
        }
      }
      return trimmed.split(',').map(function (s) { return s.trim(); }).filter(Boolean);
    }
    return [];
  }

  function resolveImageUrl(input) {
    const raw = String(input || '').trim();
    if (!raw) return '';
    if (/^(https?:\/\/|data:image\/)/i.test(raw)) return raw;
    if (sb) {
      const cleanPath = raw.replace(/^\/+/, '');
      const { data } = sb.storage.from(BUCKET).getPublicUrl(cleanPath);
      if (data && data.publicUrl) return data.publicUrl;
    }
    return raw;
  }

  function normalizeProduct(row) {
    const rawImages = [].concat(
      normalizeList(row.images),
      normalizeList(row.image_url),
      normalizeList(row.main_image),
      normalizeList(row.thumbnail)
    );
    const seen = new Set();
    const images = rawImages
      .map(resolveImageUrl)
      .filter(function (u) {
        if (!u || seen.has(u)) return false;
        seen.add(u);
        return true;
      });
    if (!images.length) images.push(PLACEHOLDER_IMG);

    const price = Number(row.price_dzd != null ? row.price_dzd : (row.price != null ? row.price : 0)) || 0;
    const oldPrice = Number(
      row.old_price_dzd != null ? row.old_price_dzd :
        (row.compare_at_price_dzd != null ? row.compare_at_price_dzd :
          (row.previous_price_dzd != null ? row.previous_price_dzd : 0))
    ) || 0;

    let stock = null;
    if (row.stock != null) stock = Number(row.stock);
    else if (row.stock_qty != null) stock = Number(row.stock_qty);
    else if (row.quantity != null) stock = Number(row.quantity);
    else if (row.in_stock === false) stock = 0;

    const statusLower = String(row.status || '').toLowerCase();
    const published =
      row.is_published !== false &&
      row.published !== false &&
      row.is_active !== false &&
      row.active !== false &&
      statusLower !== 'draft' &&
      statusLower !== 'archived' &&
      statusLower !== 'hidden';

    return {
      id: String(row.id || ''),
      name: String(row.name || row.title || 'Pièce THE SAVAGE').trim(),
      category: String(row.category || row.type || '').trim(),
      description: String(row.description || '').trim(),
      price: Math.max(0, Math.round(price)),
      oldPrice: Math.max(0, Math.round(oldPrice)),
      images: images,
      sizes: normalizeList(row.sizes),
      colors: normalizeList(row.colors),
      stock: Number.isFinite(stock) ? Math.max(0, Math.round(stock)) : null,
      published: published
    };
  }

  function showToast(text) {
    if (!el.toast) return;
    el.toast.textContent = text;
    el.toast.classList.remove('hidden');
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(function () {
      el.toast.classList.add('hidden');
    }, 2600);
  }

  function setMsg(node, text, type) {
    if (!node) return;
    if (!text) {
      node.textContent = '';
      node.className = 'msg hidden';
      return;
    }
    node.textContent = text;
    node.className = 'msg ' + (type === 'ok' ? 'msg-ok' : 'msg-err');
  }

  function syncBodyScroll() {
    const locked =
      !el.lightbox.classList.contains('hidden') ||
      !el.cartDrawer.classList.contains('hidden') ||
      !el.checkoutModal.classList.contains('hidden') ||
      !el.accountModal.classList.contains('hidden');
    document.body.classList.toggle('no-scroll', locked);
  }

  function isMobileView() {
    return window.innerWidth <= 820;
  }

  /* Cart Persistence */
  function loadCart() {
    try {
      const parsed = JSON.parse(localStorage.getItem(CART_KEY) || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function saveCart() {
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(state.cart));
    } catch (_) {
      // ignore storage quota errors
    }
  }

  function cartCount() {
    return state.cart.reduce(function (sum, item) { return sum + (Number(item.qty) || 0); }, 0);
  }

  function cartSubtotal() {
    return state.cart.reduce(function (sum, item) {
      return sum + (Number(item.price) || 0) * (Number(item.qty) || 0);
    }, 0);
  }

  function updateCartBadge() {
    el.cartBadge.textContent = String(cartCount());
  }

  function renderCart() {
    updateCartBadge();
    const total = cartSubtotal();
    el.cartSubtotal.textContent = formatDzd(total);
    el.cartShipping.textContent = 'Confirmée à l’appel';
    el.cartTotal.textContent = formatDzd(total);

    if (!state.cart.length) {
      el.cartItems.innerHTML = '<p class="muted small" style="text-align:center;padding:36px 8px;">Ton panier est vide.</p>';
      el.btnOpenCheckout.disabled = true;
      return;
    }

    el.btnOpenCheckout.disabled = false;
    el.cartItems.innerHTML = state.cart.map(function (item, idx) {
      const meta = [item.color, item.size].filter(Boolean).join(' • ');
      return (
        '<div class="cart-item">' +
          '<img class="cart-thumb" src="' + esc(safeUrl(item.image)) + '" alt="' + esc(item.name) + '">' +
          '<div>' +
            '<div style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start;">' +
              '<strong style="font-size:0.86rem;">' + esc(item.name) + '</strong>' +
              '<button type="button" class="close-btn" style="width:24px;height:24px;font-size:0.9rem;flex-shrink:0;" data-remove="' + idx + '" aria-label="Retirer">&times;</button>' +
            '</div>' +
            (meta ? '<div class="small muted" style="margin-top:2px;">' + esc(meta) + '</div>' : '') +
            '<div style="display:flex;justify-content:space-between;align-items:center;margin-top:10px;">' +
              '<div class="qty-control">' +
                '<button type="button" data-qty="-1" data-idx="' + idx + '" aria-label="Diminuer">-</button>' +
                '<span class="mono">' + item.qty + '</span>' +
                '<button type="button" data-qty="1" data-idx="' + idx + '" aria-label="Augmenter">+</button>' +
              '</div>' +
              '<span class="mono small" style="font-weight:700;">' + formatDzd(item.price * item.qty) + '</span>' +
            '</div>' +
          '</div>' +
        '</div>'
      );
    }).join('');
  }

  function addToCart(product, color, size, openDrawer) {
    if (!product) return;
    if (product.stock === 0) {
      showToast('Article en rupture de stock');
      return;
    }
    const key = [product.id, color || '', size || ''].join('|');
    const existing = state.cart.find(function (c) { return c.key === key; });
    if (existing) {
      if (product.stock != null && existing.qty >= product.stock) {
        showToast('Stock maximum atteint');
        return;
      }
      existing.qty += 1;
    } else {
      state.cart.push({
        key: key,
        productId: product.id,
        name: product.name,
        price: product.price,
        color: color || '',
        size: size || '',
        image: product.images[0] || PLACEHOLDER_IMG,
        qty: 1
      });
    }
    saveCart();
    renderCart();
    showToast('Ajouté au panier');
    if (openDrawer) {
      closeLightbox();
      openCart();
    }
  }

  /* Products & Categories */
  async function loadProducts() {
    el.rackEmpty.classList.remove('hidden');
    el.rackEmptyText.textContent = 'Chargement de la collection...';
    el.rackControls.classList.add('hidden');
    el.btnAvailability.disabled = true;

    if (!sb) {
      el.rackEmptyText.textContent = 'Configuration Supabase manquante dans config.js.';
      return;
    }

    try {
      const { data, error } = await sb
        .from('products')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;

      state.allProducts = (data || [])
        .map(normalizeProduct)
        .filter(function (p) { return p.published; });

      renderCategoryFilters();
      applyCategoryFilter('ALL');
    } catch (err) {
      console.error('Erreur chargement produits:', err);
      el.rackEmptyText.textContent = 'Impossible de charger les articles pour le moment.';
    }
  }

  function renderCategoryFilters() {
    const cats = Array.from(new Set(
      state.allProducts.map(function (p) { return p.category; }).filter(Boolean)
    ));
    if (cats.length < 2) {
      el.categoryFilters.classList.add('hidden');
      el.categoryFilters.innerHTML = '';
      return;
    }
    const items = ['ALL'].concat(cats);
    el.categoryFilters.innerHTML = items.map(function (cat) {
      const label = cat === 'ALL' ? 'Tout' : cat;
      return '<button type="button" class="chip' + (cat === state.activeCategory ? ' active' : '') + '" data-cat="' + esc(cat) + '">' + esc(label) + '</button>';
    }).join('');
    el.categoryFilters.classList.remove('hidden');
  }

  function applyCategoryFilter(cat) {
    state.activeCategory = cat;
    state.products = cat === 'ALL'
      ? state.allProducts.slice()
      : state.allProducts.filter(function (p) { return p.category === cat; });
    state.rackIndex = state.products.length ? Math.min(Math.floor(state.products.length / 2), state.products.length - 1) : 0;

    Array.from(el.categoryFilters.querySelectorAll('.chip')).forEach(function (btn) {
      btn.classList.toggle('active', btn.dataset.cat === cat);
    });

    buildRack();
  }

  /* 3D Interactive Rack */
  function buildRack() {
    const list = state.products;
    el.rackTrack.innerHTML = '';

    if (!list.length) {
      el.rackEmpty.classList.remove('hidden');
      el.rackEmptyText.textContent = 'Aucun article publié pour le moment. Ajoute tes pièces depuis l’espace Admin.';
      el.rackControls.classList.add('hidden');
      el.mobileName.textContent = '—';
      el.mobilePrice.textContent = '—';
      el.rackCounter.textContent = '00 / 00';
      el.btnAvailability.disabled = true;
      return;
    }

    el.rackEmpty.classList.add('hidden');
    el.rackControls.classList.remove('hidden');
    el.btnAvailability.disabled = false;

    const frag = document.createDocumentFragment();
    list.forEach(function (product, idx) {
      const slot = document.createElement('button');
      slot.type = 'button';
      slot.className = 'hanger-slot';
      slot.dataset.index = String(idx);
      slot.setAttribute('aria-label', product.name + ' - ' + formatDzd(product.price));

      slot.innerHTML =
        '<span class="hanger-hook">' + HOOK_SVG + '</span>' +
        '<span class="hanger-body">' +
          '<img class="hanger-img" src="' + esc(safeUrl(product.images[0])) + '" alt="' + esc(product.name) + '" loading="eager" draggable="false">' +
        '</span>' +
        '<span class="hanger-caption">' +
          '<span class="hanger-name">' + esc(product.name) + '</span>' +
          '<span class="hanger-price mono">' + (product.stock === 0 ? 'Épuisé' : formatDzd(product.price)) + '</span>' +
        '</span>';

      slot.addEventListener('pointerenter', function (ev) {
        if (ev.pointerType === 'mouse' && !state.lbOpen) {
          setRackIndex(idx);
        }
      });

      slot.addEventListener('click', function () {
        if (isMobileView() && idx !== state.rackIndex) {
          setRackIndex(idx);
          return;
        }
        setRackIndex(idx);
        openLightbox(idx);
      });

      frag.appendChild(slot);
    });

    el.rackTrack.appendChild(frag);
    layoutRack();
  }

  function setRackIndex(idx) {
    const n = state.products.length;
    if (!n) return;
    state.rackIndex = ((idx % n) + n) % n;
    layoutRack();
  }

  function stepRack(delta) {
    setRackIndex(state.rackIndex + delta);
  }

  function layoutRack() {
    const slots = el.rackTrack.querySelectorAll('.hanger-slot');
    const n = slots.length;
    if (!n) return;

    const mobile = isMobileView();
    const active = state.rackIndex;
    const stageWidth = el.rackStage.clientWidth || window.innerWidth;
    const desktopFirst = Math.max(175, Math.min(235, Math.round(stageWidth * 0.185)));
    const desktopStep = Math.max(82, Math.min(118, Math.round(stageWidth * 0.092)));

    slots.forEach(function (slot, i) {
      const diff = i - active;
      const abs = Math.abs(diff);
      const dir = diff > 0 ? 1 : -1;

      let tx = 0;
      let ty = -4;
      let rot = 0;
      let sc = 1;
      let op = 1;
      let z = 10;

      if (diff === 0) {
        tx = 0;
        ty = mobile ? 2 : 10;
        rot = 0;
        sc = mobile ? 1.04 : 1.08;
        op = 1;
        z = 40;
      } else if (mobile) {
        tx = dir * (152 + (abs - 1) * 86);
        ty = -4;
        rot = dir * -60;
        sc = Math.max(0.74, 0.88 - (abs - 1) * 0.08);
        op = abs === 1 ? 0.72 : (abs === 2 ? 0.28 : 0);
        z = 30 - abs;
      } else {
        tx = dir * (desktopFirst + (abs - 1) * desktopStep);
        ty = -4;
        rot = dir * -62;
        sc = Math.max(0.78, 0.94 - (abs - 1) * 0.035);
        op = abs <= 4 ? Math.max(0.45, 1 - (abs - 1) * 0.15) : (abs === 5 ? 0.22 : 0);
        z = 30 - abs;
      }

      slot.style.setProperty('--tx', tx + 'px');
      slot.style.setProperty('--ty', ty + 'px');
      slot.style.setProperty('--rot', rot + 'deg');
      slot.style.setProperty('--sc', String(sc));
      slot.style.setProperty('--op', String(op));
      slot.style.setProperty('--z', String(z));
      slot.style.pointerEvents = op === 0 ? 'none' : 'auto';
      slot.classList.toggle('is-active', diff === 0);
      slot.classList.toggle('is-edge', abs >= 2);
    });

    const cur = state.products[active];
    el.rackCounter.textContent = pad2(active + 1) + ' / ' + pad2(n);
    el.rackHint.textContent = mobile ? 'Glisser ou toucher' : 'Survoler ou cliquer';
    el.mobileName.textContent = cur ? cur.name : '—';
    el.mobilePrice.textContent = cur ? (cur.stock === 0 ? 'Épuisé' : formatDzd(cur.price)) : '—';
  }

  /* Lightbox */
  function openLightbox(idx) {
    if (!state.products.length) return;
    setRackIndex(idx);
    state.lbOpen = true;
    state.lbImgIndex = 0;
    const p = state.products[state.rackIndex];
    state.selectedColor = p.colors[0] || '';
    state.selectedSize = p.sizes[0] || '';
    renderLightboxContent();
    el.lightbox.classList.remove('hidden');
    syncBodyScroll();
  }

  function closeLightbox() {
    state.lbOpen = false;
    el.lightbox.classList.add('hidden');
    syncBodyScroll();
  }

  function stepLightbox(delta) {
    const n = state.products.length;
    if (n <= 1) return;
    const swapClass = delta > 0 ? 'swap-next' : 'swap-prev';
    el.lbImgBox.classList.add(swapClass);
    clearTimeout(state.lbSwapTimer);
    state.lbSwapTimer = setTimeout(function () {
      state.rackIndex = (state.rackIndex + delta + n) % n;
      state.lbImgIndex = 0;
      const p = state.products[state.rackIndex];
      state.selectedColor = p.colors[0] || '';
      state.selectedSize = p.sizes[0] || '';
      layoutRack();
      renderLightboxContent();
      el.lbImgBox.classList.remove(swapClass);
    }, 150);
  }

  function renderLightboxContent() {
    const p = state.products[state.rackIndex];
    if (!p) return;

    el.lbCounter.textContent = pad2(state.rackIndex + 1) + ' / ' + pad2(state.products.length);
    el.lbTitle.textContent = p.name;
    el.lbPrice.textContent = formatDzd(p.price);

    if (p.oldPrice > p.price) {
      el.lbPriceOld.textContent = formatDzd(p.oldPrice);
      el.lbPriceOld.classList.remove('hidden');
    } else {
      el.lbPriceOld.classList.add('hidden');
    }

    if (p.description) {
      el.lbDesc.textContent = p.description;
      el.lbDesc.classList.remove('hidden');
    } else {
      el.lbDesc.classList.add('hidden');
    }

    const activeImg = p.images[state.lbImgIndex] || p.images[0] || PLACEHOLDER_IMG;
    el.lbImg.src = safeUrl(activeImg);
    el.lbImg.alt = p.name;

    if (p.images.length > 1) {
      el.lbThumbs.innerHTML = p.images.map(function (src, i) {
        return '<img src="' + esc(safeUrl(src)) + '" alt="' + esc(p.name) + ' ' + (i + 1) + '" class="' + (i === state.lbImgIndex ? 'active' : '') + '" data-lb-img="' + i + '">';
      }).join('');
      el.lbThumbs.classList.remove('hidden');
    } else {
      el.lbThumbs.innerHTML = '';
      el.lbThumbs.classList.add('hidden');
    }

    if (p.colors.length) {
      el.lbColors.innerHTML = p.colors.map(function (c) {
        return '<button type="button" class="option-btn' + (c === state.selectedColor ? ' active' : '') + '" data-color="' + esc(c) + '">' + esc(c) + '</button>';
      }).join('');
      el.lbColorsWrap.classList.remove('hidden');
    } else {
      el.lbColors.innerHTML = '';
      el.lbColorsWrap.classList.add('hidden');
    }

    if (p.sizes.length) {
      el.lbSizes.innerHTML = p.sizes.map(function (s) {
        return '<button type="button" class="option-btn' + (s === state.selectedSize ? ' active' : '') + '" data-size="' + esc(s) + '">' + esc(s) + '</button>';
      }).join('');
      el.lbSizesWrap.classList.remove('hidden');
    } else {
      el.lbSizes.innerHTML = '';
      el.lbSizesWrap.classList.add('hidden');
    }

    if (p.stock === 0) {
      el.lbStockNote.textContent = 'Rupture de stock';
      el.btnLbAdd.disabled = true;
      el.btnLbBuy.disabled = true;
    } else {
      el.lbStockNote.textContent = p.stock != null ? ('Stock disponible : ' + p.stock) : 'Disponible — Paiement à la livraison';
      el.btnLbAdd.disabled = false;
      el.btnLbBuy.disabled = false;
    }
  }

  /* Cart Drawer & Checkout */
  function openCart() {
    renderCart();
    el.cartDrawer.classList.remove('hidden');
    syncBodyScroll();
  }

  function closeCart() {
    el.cartDrawer.classList.add('hidden');
    syncBodyScroll();
  }

  function populateWilayas() {
    el.coWilaya.innerHTML =
      '<option value="">Choisir une wilaya</option>' +
      WILAYAS.map(function (w) {
        return '<option value="' + esc(w) + '">' + esc(w) + '</option>';
      }).join('');
  }

  function openCheckout() {
    if (!state.cart.length) {
      showToast('Ton panier est vide');
      return;
    }
    closeCart();
    setMsg(el.checkoutMsg, '', '');
    el.btnSubmitOrder.disabled = false;

    const lines = state.cart.map(function (it) {
      const opt = [it.color, it.size].filter(Boolean).join('/');
      return esc(it.qty + '× ' + it.name + (opt ? ' (' + opt + ')' : '') + ' — ' + formatDzd(it.price * it.qty));
    }).join('<br>');
    el.checkoutItemsSummary.innerHTML = lines;
    el.coTotal.textContent = formatDzd(cartSubtotal());

    if (state.profile) {
      if (!el.coName.value && state.profile.full_name) el.coName.value = state.profile.full_name;
      if (!el.coPhone.value && state.profile.phone) el.coPhone.value = state.profile.phone;
      if (!el.coCommune.value && state.profile.commune) el.coCommune.value = state.profile.commune;
      if (!el.coAddress.value && state.profile.address) el.coAddress.value = state.profile.address;
      if (!el.coWilaya.value && state.profile.wilaya) {
        const match = WILAYAS.find(function (w) {
          return w.toLowerCase().includes(String(state.profile.wilaya).toLowerCase());
        });
        if (match) el.coWilaya.value = match;
      }
    }
    if (state.user && state.user.email && !el.coEmail.value) {
      el.coEmail.value = state.user.email;
    }

    el.checkoutModal.classList.remove('hidden');
    syncBodyScroll();
  }

  function closeCheckout() {
    el.checkoutModal.classList.add('hidden');
    syncBodyScroll();
  }

  async function submitOrder(ev) {
    ev.preventDefault();
    if (!sb) {
      setMsg(el.checkoutMsg, 'Connexion Supabase indisponible.', 'err');
      return;
    }
    if (!state.cart.length) {
      setMsg(el.checkoutMsg, 'Ton panier est vide.', 'err');
      return;
    }

    const name = el.coName.value.trim();
    const phone = el.coPhone.value.trim();
    const email = el.coEmail.value.trim();
    const wilaya = el.coWilaya.value.trim();
    if (!name || !phone || !email || !wilaya) {
      setMsg(el.checkoutMsg, 'Merci de remplir tous les champs obligatoires.', 'err');
      return;
    }

    el.btnSubmitOrder.disabled = true;
    setMsg(el.checkoutMsg, '', '');

    try {
      const orderId = genUuid();
      const orderNumber = 'SAV-' + orderId.slice(0, 8).toUpperCase();
      const subtotal = Math.round(cartSubtotal());

      const orderPayload = {
        id: orderId,
        order_number: orderNumber,
        user_id: state.user ? state.user.id : null,
        customer_name: name,
        customer_email: email,
        customer_phone: phone,
        wilaya: wilaya,
        commune: el.coCommune.value.trim() || null,
        delivery_type: el.coDelivery.value === 'office' ? 'office' : 'home',
        address: el.coAddress.value.trim() || null,
        notes: el.coNotes.value.trim() || null,
        subtotal_dzd: subtotal,
        shipping_dzd: 0,
        total_dzd: subtotal,
        payment_method: 'cod',
        status: 'pending'
      };

      const { error: orderErr } = await sb.from('orders').insert(orderPayload);
      if (orderErr) throw orderErr;

      const itemsPayload = state.cart.map(function (it) {
        const unit = Math.max(0, Math.round(Number(it.price) || 0));
        const qty = Math.max(1, Math.round(Number(it.qty) || 1));
        return {
          order_id: orderId,
          product_id: isUuid(it.productId) ? it.productId : null,
          product_name: String(it.name || 'Article THE SAVAGE'),
          size: it.size || null,
          color: it.color || null,
          unit_price_dzd: unit,
          quantity: qty,
          line_total_dzd: unit * qty
        };
      });

      const { error: itemsErr } = await sb.from('order_items').insert(itemsPayload);
      if (itemsErr) throw itemsErr;

      state.cart = [];
      saveCart();
      renderCart();
      el.checkoutForm.reset();
      el.checkoutItemsSummary.innerHTML = '';
      el.coTotal.textContent = formatDzd(0);
      setMsg(
        el.checkoutMsg,
        'Commande enregistrée ! Référence : ' + orderNumber + '. Nous te contacterons rapidement pour confirmer la livraison et les frais.',
        'ok'
      );
      showToast('Commande ' + orderNumber + ' confirmée');
    } catch (err) {
      console.error('Erreur commande:', err);
      setMsg(el.checkoutMsg, 'Impossible d’enregistrer la commande. Vérifie tes informations et réessaie.', 'err');
      el.btnSubmitOrder.disabled = false;
    }
  }

  /* Account & Auth */
  function openAccount() {
    setMsg(el.authMsg, '', '');
    setMsg(el.profileMsg, '', '');
    el.accountModal.classList.remove('hidden');
    syncBodyScroll();
    if (state.user) {
      loadProfileAndAdmin();
    }
  }

  function closeAccount() {
    el.accountModal.classList.add('hidden');
    syncBodyScroll();
  }

  function switchAuthTab(mode) {
    const isLogin = mode === 'login';
    el.tabLogin.classList.toggle('active', isLogin);
    el.tabSignup.classList.toggle('active', !isLogin);
    el.loginForm.classList.toggle('hidden', !isLogin);
    el.signupForm.classList.toggle('hidden', isLogin);
    setMsg(el.authMsg, '', '');
  }

  function switchAccountPanel(panel) {
    const isProfile = panel === 'profile';
    el.tabProfile.classList.toggle('active', isProfile);
    el.tabOrders.classList.toggle('active', !isProfile);
    el.profilePanel.classList.toggle('hidden', !isProfile);
    el.ordersPanel.classList.toggle('hidden', isProfile);
    if (!isProfile) loadUserOrders();
  }

  function renderAuthState() {
    if (state.user) {
      el.authSection.classList.add('hidden');
      el.profileSection.classList.remove('hidden');
      const shortName = (state.profile && state.profile.full_name)
        ? state.profile.full_name.split(' ')[0]
        : (state.user.email || 'Compte').split('@')[0];
      el.accountLabel.textContent = shortName.slice(0, 12);
      el.adminLinkWrap.classList.toggle('hidden', !state.isAdmin);
    } else {
      el.authSection.classList.remove('hidden');
      el.profileSection.classList.add('hidden');
      el.accountLabel.textContent = 'Compte';
      el.adminLinkWrap.classList.add('hidden');
    }
  }

  async function loadProfileAndAdmin() {
    if (!sb || !state.user) return;
    try {
      const [profRes, adminRes] = await Promise.all([
        sb.from('profiles').select('*').eq('id', state.user.id).maybeSingle(),
        sb.rpc('is_savage_admin')
      ]);

      state.profile = profRes.data || null;
      state.isAdmin = adminRes && adminRes.data === true;

      el.profName.value = (state.profile && state.profile.full_name) || (state.user.user_metadata && state.user.user_metadata.full_name) || '';
      el.profPhone.value = (state.profile && state.profile.phone) || '';
      el.profWilaya.value = (state.profile && state.profile.wilaya) || '';
      el.profCommune.value = (state.profile && state.profile.commune) || '';
      el.profAddress.value = (state.profile && state.profile.address) || '';
    } catch (err) {
      console.error('Erreur profil:', err);
    }
    renderAuthState();
  }

  async function loadUserOrders() {
    if (!sb || !state.user) return;
    el.ordersList.innerHTML = '<p class="muted small">Chargement...</p>';
    try {
      const { data, error } = await sb
        .from('orders')
        .select('id, order_number, status, total_dzd, wilaya, delivery_type, created_at, order_items(product_name, size, color, quantity, line_total_dzd)')
        .eq('user_id', state.user.id)
        .order('created_at', { ascending: false });

      if (error) throw error;

      if (!data || !data.length) {
        el.ordersList.innerHTML = '<p class="muted small">Aucune commande pour le moment.</p>';
        return;
      }

      el.ordersList.innerHTML = data.map(function (ord) {
        const st = STATUS_LABELS[ord.status] || { label: ord.status, cls: '' };
        const dateStr = ord.created_at ? new Date(ord.created_at).toLocaleDateString('fr-FR') : '';
        const itemsHtml = (ord.order_items || []).map(function (it) {
          const opt = [it.color, it.size].filter(Boolean).join(' • ');
          return '<li>' + esc(it.quantity + '× ' + it.product_name + (opt ? ' (' + opt + ')' : '') + ' — ' + formatDzd(it.line_total_dzd)) + '</li>';
        }).join('');
        return (
          '<div class="order-card">' +
            '<div class="order-head">' +
              '<strong class="mono">' + esc(ord.order_number) + '</strong>' +
              '<span class="badge ' + esc(st.cls) + '">' + esc(st.label) + '</span>' +
            '</div>' +
            '<div class="small muted">' + esc(dateStr + ' • ' + ord.wilaya + ' • ' + (ord.delivery_type === 'office' ? 'Stop Desk' : 'Domicile')) + '</div>' +
            '<ul class="order-items-mini">' + itemsHtml + '</ul>' +
            '<div style="margin-top:8px;font-weight:700;font-size:0.88rem;" class="mono">Total : ' + formatDzd(ord.total_dzd) + '</div>' +
          '</div>'
        );
      }).join('');
    } catch (err) {
      console.error('Erreur chargement commandes:', err);
      el.ordersList.innerHTML = '<p class="msg msg-err">Impossible de charger tes commandes.</p>';
    }
  }

  /* Touch Swipe Helper */
  function attachSwipe(node, onSwipeLeft, onSwipeRight) {
    if (!node) return;
    let startX = 0;
    let startY = 0;
    let active = false;

    node.addEventListener('touchstart', function (ev) {
      if (ev.touches.length !== 1) return;
      startX = ev.touches[0].clientX;
      startY = ev.touches[0].clientY;
      active = true;
    }, { passive: true });

    node.addEventListener('touchend', function (ev) {
      if (!active || !ev.changedTouches.length) return;
      active = false;
      const dx = ev.changedTouches[0].clientX - startX;
      const dy = ev.changedTouches[0].clientY - startY;
      if (Math.abs(dx) > 38 && Math.abs(dx) > Math.abs(dy) * 1.2) {
        if (dx < 0) onSwipeLeft();
        else onSwipeRight();
      }
    }, { passive: true });
  }

  /* Event Bindings */
  function bindEvents() {
    el.categoryFilters.addEventListener('click', function (ev) {
      const btn = ev.target.closest('.chip');
      if (!btn) return;
      applyCategoryFilter(btn.dataset.cat || 'ALL');
    });

    el.rackPrev.addEventListener('click', function () { stepRack(-1); });
    el.rackNext.addEventListener('click', function () { stepRack(1); });
    el.btnAvailability.addEventListener('click', function () { openLightbox(state.rackIndex); });

    attachSwipe(el.rackStage, function () { stepRack(1); }, function () { stepRack(-1); });
    attachSwipe(el.lbImgBox, function () { stepLightbox(1); }, function () { stepLightbox(-1); });

    el.btnCloseLb.addEventListener('click', closeLightbox);
    el.lightbox.addEventListener('click', function (ev) {
      if (ev.target === el.lightbox) closeLightbox();
    });
    el.lbPrev.addEventListener('click', function () { stepLightbox(-1); });
    el.lbNext.addEventListener('click', function () { stepLightbox(1); });

    el.lbThumbs.addEventListener('click', function (ev) {
      const img = ev.target.closest('img[data-lb-img]');
      if (!img) return;
      state.lbImgIndex = Number(img.dataset.lbImg) || 0;
      renderLightboxContent();
    });

    el.lbColors.addEventListener('click', function (ev) {
      const btn = ev.target.closest('button[data-color]');
      if (!btn) return;
      state.selectedColor = btn.dataset.color;
      renderLightboxContent();
    });

    el.lbSizes.addEventListener('click', function (ev) {
      const btn = ev.target.closest('button[data-size]');
      if (!btn) return;
      state.selectedSize = btn.dataset.size;
      renderLightboxContent();
    });

    el.btnLbAdd.addEventListener('click', function () {
      addToCart(state.products[state.rackIndex], state.selectedColor, state.selectedSize, false);
    });
    el.btnLbBuy.addEventListener('click', function () {
      addToCart(state.products[state.rackIndex], state.selectedColor, state.selectedSize, true);
    });

    el.btnOpenCart.addEventListener('click', openCart);
    el.btnCloseCart.addEventListener('click', closeCart);
    el.cartDrawer.addEventListener('click', function (ev) {
      if (ev.target === el.cartDrawer) closeCart();
    });
    el.cartItems.addEventListener('click', function (ev) {
      const rem = ev.target.closest('button[data-remove]');
      if (rem) {
        state.cart.splice(Number(rem.dataset.remove), 1);
        saveCart();
        renderCart();
        return;
      }
      const qtyBtn = ev.target.closest('button[data-qty]');
      if (qtyBtn) {
        const idx = Number(qtyBtn.dataset.idx);
        const delta = Number(qtyBtn.dataset.qty);
        const item = state.cart[idx];
        if (!item) return;
        item.qty += delta;
        if (item.qty <= 0) state.cart.splice(idx, 1);
        saveCart();
        renderCart();
      }
    });

    el.btnOpenCheckout.addEventListener('click', openCheckout);
    el.btnCloseCheckout.addEventListener('click', closeCheckout);
    el.checkoutModal.addEventListener('click', function (ev) {
      if (ev.target === el.checkoutModal) closeCheckout();
    });
    el.checkoutForm.addEventListener('submit', submitOrder);

    el.btnOpenAccount.addEventListener('click', openAccount);
    el.btnCloseAccount.addEventListener('click', closeAccount);
    el.accountModal.addEventListener('click', function (ev) {
      if (ev.target === el.accountModal) closeAccount();
    });
    el.tabLogin.addEventListener('click', function () { switchAuthTab('login'); });
    el.tabSignup.addEventListener('click', function () { switchAuthTab('signup'); });
    el.tabProfile.addEventListener('click', function () { switchAccountPanel('profile'); });
    el.tabOrders.addEventListener('click', function () { switchAccountPanel('orders'); });

    el.loginForm.addEventListener('submit', async function (ev) {
      ev.preventDefault();
      if (!sb) return;
      setMsg(el.authMsg, '', '');
      const { data, error } = await sb.auth.signInWithPassword({
        email: el.loginEmail.value.trim(),
        password: el.loginPassword.value
      });
      if (error) {
        setMsg(el.authMsg, 'Email ou mot de passe incorrect.', 'err');
        return;
      }
      state.user = data.user;
      await loadProfileAndAdmin();
      showToast('Connecté');
    });

    el.signupForm.addEventListener('submit', async function (ev) {
      ev.preventDefault();
      if (!sb) return;
      setMsg(el.authMsg, '', '');
      const fullName = el.signupName.value.trim();
      const { data, error } = await sb.auth.signUp({
        email: el.signupEmail.value.trim(),
        password: el.signupPassword.value,
        options: { data: { full_name: fullName } }
      });
      if (error) {
        setMsg(el.authMsg, error.message || 'Création du compte impossible.', 'err');
        return;
      }
      if (data.session && data.user) {
        state.user = data.user;
        await sb.from('profiles').upsert({ id: data.user.id, full_name: fullName }, { onConflict: 'id' });
        await loadProfileAndAdmin();
        showToast('Compte créé');
      } else {
        setMsg(el.authMsg, 'Compte créé ! Vérifie ta boîte mail pour confirmer ton adresse.', 'ok');
      }
    });

    el.profileForm.addEventListener('submit', async function (ev) {
      ev.preventDefault();
      if (!sb || !state.user) return;
      setMsg(el.profileMsg, '', '');
      const payload = {
        id: state.user.id,
        full_name: el.profName.value.trim() || null,
        phone: el.profPhone.value.trim() || null,
        wilaya: el.profWilaya.value.trim() || null,
        commune: el.profCommune.value.trim() || null,
        address: el.profAddress.value.trim() || null,
        updated_at: new Date().toISOString()
      };
      const { error } = await sb.from('profiles').upsert(payload, { onConflict: 'id' });
      if (error) {
        setMsg(el.profileMsg, 'Erreur lors de la sauvegarde du profil.', 'err');
        return;
      }
      state.profile = payload;
      renderAuthState();
      setMsg(el.profileMsg, 'Profil mis à jour.', 'ok');
    });

    el.btnLogout.addEventListener('click', async function () {
      if (!sb) return;
      await sb.auth.signOut();
      state.user = null;
      state.profile = null;
      state.isAdmin = false;
      renderAuthState();
      closeAccount();
      showToast('Déconnecté');
    });

    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') {
        if (state.lbOpen) closeLightbox();
        else if (!el.checkoutModal.classList.contains('hidden')) closeCheckout();
        else if (!el.cartDrawer.classList.contains('hidden')) closeCart();
        else if (!el.accountModal.classList.contains('hidden')) closeAccount();
      } else if (ev.key === 'ArrowLeft') {
        if (state.lbOpen) stepLightbox(-1);
        else if (!document.body.classList.contains('no-scroll')) stepRack(-1);
      } else if (ev.key === 'ArrowRight') {
        if (state.lbOpen) stepLightbox(1);
        else if (!document.body.classList.contains('no-scroll')) stepRack(1);
      }
    });

    window.addEventListener('resize', function () {
      if (state.rafId) cancelAnimationFrame(state.rafId);
      state.rafId = requestAnimationFrame(layoutRack);
    });
  }

  /* Bootstrap */
  async function init() {
    populateWilayas();
    renderCart();
    bindEvents();

    if (sb) {
      sb.auth.onAuthStateChange(function (_event, session) {
        state.user = session ? session.user : null;
        if (state.user) {
          loadProfileAndAdmin();
        } else {
          state.profile = null;
          state.isAdmin = false;
          renderAuthState();
        }
      });

      const { data } = await sb.auth.getSession();
      state.user = data && data.session ? data.session.user : null;
      if (state.user) {
        await loadProfileAndAdmin();
      } else {
        renderAuthState();
      }
    }

    await loadProducts();
  }

  init();
})();
