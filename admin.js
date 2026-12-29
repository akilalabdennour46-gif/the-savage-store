/* THE SAVAGE — Admin Dashboard Logic (Products, Storage Upload, Orders) */
(function () {
  'use strict';

  const cfg = window.SAVAGE_CONFIG || {};
  const BUCKET = cfg.storageBucket || 'product-images';
  const CURRENCY = cfg.currency || 'DZD';
  const MAX_IMAGE_BYTES = 15 * 1024 * 1024;

  const sb = (window.supabase && cfg.supabaseUrl && cfg.supabaseKey)
    ? window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey)
    : null;

  const STATUS_META = {
    pending: { label: 'En attente', cls: 'badge-warn' },
    confirmed: { label: 'Confirmée', cls: 'badge-ok' },
    shipped: { label: 'Expédiée', cls: 'badge-ok' },
    delivered: { label: 'Livrée', cls: 'badge-ok' },
    cancelled: { label: 'Annulée', cls: 'badge-danger' }
  };

  const PLACEHOLDER_IMG =
    'data:image/svg+xml;charset=UTF-8,' +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 140">' +
      '<rect width="120" height="140" rx="10" fill="#161616" stroke="#333" stroke-width="2"/>' +
      '<text x="60" y="75" text-anchor="middle" fill="#888" font-family="sans-serif" font-size="11" font-weight="700" letter-spacing="2">SAVAGE</text>' +
      '</svg>'
    );

  const state = {
    user: null,
    products: [],
    orders: [],
    orderFilter: 'ALL',
    editingId: null,
    formImages: [],
    schema: defaultSchema(),
    uploading: false,
    saving: false,
    toastTimer: null
  };

  const el = {
    loadingView: document.getElementById('admin-loading'),
    loginView: document.getElementById('admin-login-view'),
    loginForm: document.getElementById('admin-login-form'),
    admEmail: document.getElementById('adm-email'),
    admPassword: document.getElementById('adm-password'),
    loginMsg: document.getElementById('admin-login-msg'),
    btnLogin: document.getElementById('btn-admin-login'),

    deniedView: document.getElementById('admin-denied-view'),
    deniedEmail: document.getElementById('denied-email'),
    btnDeniedLogout: document.getElementById('btn-denied-logout'),

    dashboard: document.getElementById('admin-dashboard'),
    adminUserEmail: document.getElementById('admin-user-email'),
    btnRefresh: document.getElementById('btn-admin-refresh'),
    btnLogout: document.getElementById('btn-admin-logout'),

    statPublished: document.getElementById('stat-published'),
    statTotal: document.getElementById('stat-total'),
    statPending: document.getElementById('stat-pending'),
    statRevenue: document.getElementById('stat-revenue'),

    tabProducts: document.getElementById('tab-admin-products'),
    tabOrders: document.getElementById('tab-admin-orders'),
    panelProducts: document.getElementById('panel-products'),
    panelOrders: document.getElementById('panel-orders'),

    formCard: document.getElementById('product-form-card'),
    formTitle: document.getElementById('prod-form-title'),
    btnCancelEdit: document.getElementById('btn-cancel-edit'),
    productForm: document.getElementById('product-form'),
    prodId: document.getElementById('prod-id'),
    prodName: document.getElementById('prod-name'),
    prodCategory: document.getElementById('prod-category'),
    prodPrice: document.getElementById('prod-price'),
    prodOldPrice: document.getElementById('prod-old-price'),
    prodStock: document.getElementById('prod-stock'),
    prodColors: document.getElementById('prod-colors'),
    sizeQuickRow: document.getElementById('size-quick-row'),
    prodSizes: document.getElementById('prod-sizes'),
    prodDescription: document.getElementById('prod-description'),
    prodImagesInput: document.getElementById('prod-images-input'),
    uploadStatus: document.getElementById('upload-status'),
    prodImageUrl: document.getElementById('prod-image-url'),
    btnAddImgUrl: document.getElementById('btn-add-img-url'),
    prodImagesPreview: document.getElementById('prod-images-preview'),
    prodPublished: document.getElementById('prod-published'),
    prodFormMsg: document.getElementById('prod-form-msg'),
    btnSaveProduct: document.getElementById('btn-save-product'),

    productsCount: document.getElementById('admin-products-count'),
    productsTbody: document.getElementById('admin-products-tbody'),
    productsEmpty: document.getElementById('admin-products-empty'),

    orderFilters: document.getElementById('order-filters'),
    ordersList: document.getElementById('admin-orders-list'),

    toast: document.getElementById('toast')
  };

  function defaultSchema() {
    return {
      name: 'name',
      price: 'price_dzd',
      oldPrice: 'old_price_dzd',
      stock: 'stock',
      published: 'is_published',
      hasCategory: true,
      hasDescription: true,
      hasSizes: true,
      hasColors: true,
      hasImages: true
    };
  }

  function detectSchema(rows) {
    if (!rows || !rows.length) return defaultSchema();
    const sample = rows[0];
    const has = function (k) { return Object.prototype.hasOwnProperty.call(sample, k); };
    return {
      name: has('name') ? 'name' : (has('title') ? 'title' : 'name'),
      price: has('price_dzd') ? 'price_dzd' : (has('price') ? 'price' : 'price_dzd'),
      oldPrice: has('old_price_dzd')
        ? 'old_price_dzd'
        : (has('compare_at_price_dzd')
          ? 'compare_at_price_dzd'
          : (has('previous_price_dzd') ? 'previous_price_dzd' : 'old_price_dzd')),
      stock: has('stock')
        ? 'stock'
        : (has('stock_qty') ? 'stock_qty' : (has('quantity') ? 'quantity' : 'stock')),
      published: has('is_published')
        ? 'is_published'
        : (has('published')
          ? 'published'
          : (has('is_active') ? 'is_active' : (has('active') ? 'active' : 'is_published'))),
      hasCategory: has('category'),
      hasDescription: has('description'),
      hasSizes: has('sizes'),
      hasColors: has('colors'),
      hasImages: has('images')
    };
  }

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

  function showToast(text) {
    if (!el.toast) return;
    el.toast.textContent = text;
    el.toast.classList.remove('hidden');
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(function () {
      el.toast.classList.add('hidden');
    }, 2800);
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

  function showView(name) {
    el.loadingView.classList.toggle('hidden', name !== 'loading');
    el.loginView.classList.toggle('hidden', name !== 'login');
    el.deniedView.classList.toggle('hidden', name !== 'denied');
    el.dashboard.classList.toggle('hidden', name !== 'dashboard');
  }

  function parseList(raw) {
    if (!raw) return [];
    const items = Array.isArray(raw) ? raw : String(raw).split(',');
    const seen = new Set();
    const out = [];
    items.forEach(function (val) {
      const clean = String(val == null ? '' : val).trim();
      if (!clean) return;
      const key = clean.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      out.push(clean);
    });
    return out;
  }

  function normalizeImageList(val) {
    if (!val) return [];
    if (Array.isArray(val)) {
      return val.map(function (item) {
        if (item && typeof item === 'object') {
          return String(item.url || item.publicUrl || item.path || '').trim();
        }
        return String(item == null ? '' : item).trim();
      }).filter(Boolean);
    }
    if (typeof val === 'string') {
      const trimmed = val.trim();
      if (!trimmed) return [];
      if (trimmed.startsWith('[')) {
        try {
          return normalizeImageList(JSON.parse(trimmed));
        } catch (_) {
          // fallback comma split
        }
      }
      return parseList(trimmed);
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
    const imgs = [].concat(
      normalizeImageList(row.images),
      normalizeImageList(row.image_url),
      normalizeImageList(row.main_image),
      normalizeImageList(row.thumbnail)
    );
    const seen = new Set();
    const images = imgs.map(resolveImageUrl).filter(function (u) {
      if (!u || seen.has(u)) return false;
      seen.add(u);
      return true;
    });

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
      name: String(row.name || row.title || '').trim(),
      category: String(row.category || row.type || '').trim(),
      description: String(row.description || '').trim(),
      price: Math.max(0, Math.round(price)),
      oldPrice: oldPrice > 0 ? Math.round(oldPrice) : 0,
      stock: (stock != null && Number.isFinite(stock)) ? Math.max(0, Math.round(stock)) : null,
      colors: parseList(row.colors),
      sizes: parseList(row.sizes),
      images: images,
      published: published,
      createdAt: row.created_at || ''
    };
  }

  function sanitizeFilename(name) {
    const base = String(name || 'photo.png').toLowerCase();
    const dot = base.lastIndexOf('.');
    const ext = dot >= 0 ? base.slice(dot + 1).replace(/[^a-z0-9]/g, '') : 'png';
    const safeExt = ['png', 'jpg', 'jpeg', 'webp', 'gif'].includes(ext) ? ext : 'png';
    const stem = (dot >= 0 ? base.slice(0, dot) : base)
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 32) || 'item';
    const rand = Math.random().toString(36).slice(2, 8);
    return 'products/' + Date.now() + '-' + rand + '-' + stem + '.' + safeExt;
  }

  /* Quick Size Chips Sync */
  function syncQuickSizes() {
    const current = parseList(el.prodSizes.value).map(function (s) { return s.toLowerCase(); });
    el.sizeQuickRow.querySelectorAll('button[data-quick-size]').forEach(function (btn) {
      btn.classList.toggle('active', current.includes(btn.dataset.quickSize.toLowerCase()));
    });
  }

  function toggleQuickSize(size) {
    const list = parseList(el.prodSizes.value);
    const idx = list.findIndex(function (s) { return s.toLowerCase() === size.toLowerCase(); });
    if (idx >= 0) list.splice(idx, 1);
    else list.push(size);
    el.prodSizes.value = list.join(', ');
    syncQuickSizes();
  }

  /* Image Preview & Upload */
  function renderImagePreviews() {
    if (!state.formImages.length) {
      el.prodImagesPreview.innerHTML = '';
      return;
    }
    el.prodImagesPreview.innerHTML = state.formImages.map(function (src, i) {
      const isMain = i === 0;
      return (
        '<div class="img-preview" style="' + (isMain ? 'border-color:#f0f0f0;' : '') + '">' +
          '<img src="' + esc(safeUrl(src)) + '" alt="Photo ' + (i + 1) + '">' +
          '<button type="button" data-img-del="' + i + '" aria-label="Supprimer cette photo">&times;</button>' +
          (isMain
            ? '<span style="position:absolute;bottom:2px;left:2px;right:2px;text-align:center;font-size:0.56rem;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;background:rgba(8,8,8,0.82);color:#f0f0f0;border-radius:3px;padding:1px 0;">Portant</span>'
            : '<button type="button" data-img-main="' + i + '" style="top:auto;right:auto;bottom:2px;left:2px;width:auto;height:auto;border-radius:3px;padding:1px 5px;font-size:0.56rem;background:rgba(20,20,20,0.9);" title="Mettre en photo principale">1re</button>') +
        '</div>'
      );
    }).join('');
  }

  async function handleFileUpload(fileList) {
    if (!sb) return;
    const files = Array.from(fileList || []);
    if (!files.length) return;

    state.uploading = true;
    el.btnSaveProduct.disabled = true;
    setMsg(el.prodFormMsg, '', '');

    let uploaded = 0;
    let errors = 0;

    for (let i = 0; i < files.length; i += 1) {
      const file = files[i];
      if (file.size > MAX_IMAGE_BYTES) {
        errors += 1;
        setMsg(el.prodFormMsg, 'Le fichier « ' + file.name + ' » dépasse 15 Mo.', 'err');
        continue;
      }
      el.uploadStatus.textContent = 'Envoi ' + (i + 1) + '/' + files.length + '...';
      const path = sanitizeFilename(file.name);

      try {
        const { error: upErr } = await sb.storage
          .from(BUCKET)
          .upload(path, file, {
            cacheControl: '3600',
            upsert: false,
            contentType: file.type || 'image/png'
          });
        if (upErr) throw upErr;

        const { data: urlData } = sb.storage.from(BUCKET).getPublicUrl(path);
        if (urlData && urlData.publicUrl) {
          state.formImages.push(urlData.publicUrl);
          uploaded += 1;
        }
      } catch (err) {
        console.error('Erreur upload image:', err);
        errors += 1;
        setMsg(
          el.prodFormMsg,
          'Échec d’envoi de « ' + file.name + ' » : ' + (err.message || 'vérifie les règles Storage de product-images.'),
          'err'
        );
      }
    }

    el.prodImagesInput.value = '';
    state.uploading = false;
    el.btnSaveProduct.disabled = false;
    renderImagePreviews();

    if (uploaded > 0 && errors === 0) {
      el.uploadStatus.textContent = uploaded + ' photo(s) ajoutée(s). La 1re s’affiche sur le portant.';
      showToast(uploaded + ' photo(s) importée(s)');
    } else if (uploaded > 0) {
      el.uploadStatus.textContent = uploaded + ' ajoutée(s), ' + errors + ' erreur(s).';
    } else {
      el.uploadStatus.textContent = 'Aucune photo importée.';
    }
  }

  function addManualImageUrl() {
    const url = el.prodImageUrl.value.trim();
    if (!url) return;
    if (!/^https?:\/\//i.test(url)) {
      setMsg(el.prodFormMsg, 'Le lien d’image doit commencer par https:// ou http://', 'err');
      return;
    }
    setMsg(el.prodFormMsg, '', '');
    state.formImages.push(url);
    el.prodImageUrl.value = '';
    renderImagePreviews();
    showToast('Lien image ajouté');
  }

  /* Dashboard Stats */
  function renderStats() {
    const total = state.products.length;
    const published = state.products.filter(function (p) { return p.published; }).length;
    const pending = state.orders.filter(function (o) { return o.status === 'pending'; }).length;
    const revenue = state.orders
      .filter(function (o) {
        return o.status === 'confirmed' || o.status === 'shipped' || o.status === 'delivered';
      })
      .reduce(function (sum, o) { return sum + (Number(o.total_dzd) || 0); }, 0);

    el.statPublished.textContent = String(published);
    el.statTotal.textContent = String(total);
    el.statPending.textContent = String(pending);
    el.statRevenue.textContent = formatDzd(revenue);
  }

  /* Products CRUD */
  async function loadProducts() {
    if (!sb) return;
    try {
      const { data, error } = await sb
        .from('products')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;

      state.schema = detectSchema(data || []);
      state.products = (data || []).map(normalizeProduct);
      renderProductsTable();
      renderStats();
    } catch (err) {
      console.error('Erreur chargement produits admin:', err);
      setMsg(el.prodFormMsg, 'Erreur chargement produits : ' + (err.message || 'inconnue'), 'err');
    }
  }

  function renderProductsTable() {
    const list = state.products;
    el.productsCount.textContent = list.length + (list.length > 1 ? ' produits' : ' produit');

    if (!list.length) {
      el.productsTbody.innerHTML = '';
      el.productsEmpty.classList.remove('hidden');
      return;
    }

    el.productsEmpty.classList.add('hidden');
    el.productsTbody.innerHTML = list.map(function (p) {
      const thumb = p.images[0] || PLACEHOLDER_IMG;
      const metaParts = [];
      if (p.category) metaParts.push(p.category);
      if (p.sizes.length) metaParts.push(p.sizes.join('/'));
      if (p.colors.length) metaParts.push(p.colors.join(', '));
      const meta = metaParts.join(' • ');

      const priceHtml =
        '<strong class="mono">' + formatDzd(p.price) + '</strong>' +
        (p.oldPrice > p.price ? '<div class="small muted price-old mono">' + formatDzd(p.oldPrice) + '</div>' : '');

      const stockHtml = p.stock == null
        ? '<span class="muted small">Illimité</span>'
        : (p.stock === 0
          ? '<span class="badge badge-danger">0</span>'
          : '<span class="mono">' + p.stock + '</span>');

      const statusBadge = p.published
        ? '<span class="badge badge-ok">Publié</span>'
        : '<span class="badge badge-warn">Brouillon</span>';

      return (
        '<tr>' +
          '<td><img class="thumb-sm" src="' + esc(safeUrl(thumb)) + '" alt="' + esc(p.name) + '"></td>' +
          '<td>' +
            '<div style="font-weight:600;">' + esc(p.name || 'Sans nom') + '</div>' +
            (meta ? '<div class="small muted">' + esc(meta) + '</div>' : '') +
          '</td>' +
          '<td>' + priceHtml + '</td>' +
          '<td>' + stockHtml + '</td>' +
          '<td>' + statusBadge + '</td>' +
          '<td>' +
            '<div style="display:flex;flex-wrap:wrap;gap:6px;">' +
              '<button type="button" class="btn btn-outline btn-sm" data-edit="' + esc(p.id) + '">Modifier</button>' +
              '<button type="button" class="btn btn-outline btn-sm" data-toggle="' + esc(p.id) + '">' + (p.published ? 'Masquer' : 'Publier') + '</button>' +
              '<button type="button" class="btn btn-danger btn-sm" data-del="' + esc(p.id) + '">Suppr.</button>' +
            '</div>' +
          '</td>' +
        '</tr>'
      );
    }).join('');
  }

  function resetProductForm() {
    state.editingId = null;
    state.formImages = [];
    el.productForm.reset();
    el.prodId.value = '';
    el.prodPublished.checked = true;
    el.formTitle.textContent = 'Ajouter un produit';
    el.btnSaveProduct.textContent = 'Enregistrer le produit';
    el.btnCancelEdit.classList.add('hidden');
    el.uploadStatus.textContent = 'La 1re photo s’affiche sur le portant.';
    setMsg(el.prodFormMsg, '', '');
    syncQuickSizes();
    renderImagePreviews();
  }

  function startEditProduct(id) {
    const p = state.products.find(function (item) { return item.id === id; });
    if (!p) return;

    state.editingId = p.id;
    state.formImages = p.images.slice();
    el.prodId.value = p.id;
    el.prodName.value = p.name;
    el.prodCategory.value = p.category;
    el.prodPrice.value = String(p.price);
    el.prodOldPrice.value = p.oldPrice > 0 ? String(p.oldPrice) : '';
    el.prodStock.value = p.stock != null ? String(p.stock) : '';
    el.prodColors.value = p.colors.join(', ');
    el.prodSizes.value = p.sizes.join(', ');
    el.prodDescription.value = p.description;
    el.prodPublished.checked = p.published;

    el.formTitle.textContent = 'Modifier : ' + p.name;
    el.btnSaveProduct.textContent = 'Mettre à jour le produit';
    el.btnCancelEdit.classList.remove('hidden');
    setMsg(el.prodFormMsg, '', '');
    syncQuickSizes();
    renderImagePreviews();
    el.formCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async function saveProduct(ev) {
    ev.preventDefault();
    if (!sb || state.saving || state.uploading) return;

    const name = el.prodName.value.trim();
    const priceVal = Number(el.prodPrice.value);
    if (!name) {
      setMsg(el.prodFormMsg, 'Le nom du produit est obligatoire.', 'err');
      return;
    }
    if (!Number.isFinite(priceVal) || priceVal < 0) {
      setMsg(el.prodFormMsg, 'Entre un prix valide en DZD.', 'err');
      return;
    }

    const oldRaw = el.prodOldPrice.value.trim();
    const oldVal = oldRaw !== '' ? Math.max(0, Math.round(Number(oldRaw) || 0)) : null;

    const stockRaw = el.prodStock.value.trim();
    const stockVal = stockRaw !== '' ? Math.max(0, Math.round(Number(stockRaw) || 0)) : null;

    const sch = state.schema;
    const payload = {};
    payload[sch.name] = name;
    payload[sch.price] = Math.round(priceVal);
    payload[sch.oldPrice] = (oldVal && oldVal > 0) ? oldVal : null;
    payload[sch.stock] = stockVal;
    payload[sch.published] = Boolean(el.prodPublished.checked);
    if (sch.hasCategory) payload.category = el.prodCategory.value.trim() || null;
    if (sch.hasDescription) payload.description = el.prodDescription.value.trim() || null;
    if (sch.hasColors) payload.colors = parseList(el.prodColors.value);
    if (sch.hasSizes) payload.sizes = parseList(el.prodSizes.value);
    if (sch.hasImages) payload.images = state.formImages.slice();

    state.saving = true;
    el.btnSaveProduct.disabled = true;
    setMsg(el.prodFormMsg, '', '');

    try {
      if (state.editingId) {
        const { error } = await sb
          .from('products')
          .update(payload)
          .eq('id', state.editingId);
        if (error) throw error;
        showToast('Produit mis à jour');
      } else {
        const { error } = await sb
          .from('products')
          .insert(payload);
        if (error) throw error;
        showToast('Produit ajouté à la boutique');
      }

      const wasEdit = Boolean(state.editingId);
      resetProductForm();
      setMsg(el.prodFormMsg, wasEdit ? 'Produit mis à jour avec succès.' : 'Nouveau produit enregistré avec succès.', 'ok');
      await loadProducts();
    } catch (err) {
      console.error('Erreur sauvegarde produit:', err);
      setMsg(el.prodFormMsg, 'Impossible d’enregistrer : ' + (err.message || 'erreur inconnue'), 'err');
    } finally {
      state.saving = false;
      el.btnSaveProduct.disabled = false;
    }
  }

  async function togglePublish(id) {
    const p = state.products.find(function (item) { return item.id === id; });
    if (!p || !sb) return;
    const patch = {};
    patch[state.schema.published] = !p.published;
    try {
      const { error } = await sb.from('products').update(patch).eq('id', id);
      if (error) throw error;
      showToast(p.published ? 'Produit masqué' : 'Produit publié');
      await loadProducts();
    } catch (err) {
      console.error('Erreur changement statut:', err);
      showToast('Erreur : ' + (err.message || 'modification refusée'));
    }
  }

  async function deleteProduct(id) {
    const p = state.products.find(function (item) { return item.id === id; });
    if (!p || !sb) return;
    if (!window.confirm('Supprimer définitivement « ' + p.name + ' » ?')) return;

    try {
      const { error } = await sb.from('products').delete().eq('id', id);
      if (error) throw error;
      if (state.editingId === id) resetProductForm();
      showToast('Produit supprimé');
      await loadProducts();
    } catch (err) {
      console.error('Erreur suppression produit:', err);
      showToast('Impossible de supprimer : ' + (err.message || 'erreur'));
    }
  }

  /* Orders Management */
  async function loadOrders() {
    if (!sb) return;
    el.ordersList.innerHTML = '<p class="muted small">Chargement des commandes...</p>';
    try {
      const { data, error } = await sb
        .from('orders')
        .select('id, order_number, customer_name, customer_email, customer_phone, wilaya, commune, delivery_type, address, notes, subtotal_dzd, shipping_dzd, total_dzd, payment_method, status, created_at, order_items(product_name, size, color, unit_price_dzd, quantity, line_total_dzd)')
        .order('created_at', { ascending: false });
      if (error) throw error;

      state.orders = data || [];
      renderOrders();
      renderStats();
    } catch (err) {
      console.error('Erreur chargement commandes admin:', err);
      el.ordersList.innerHTML = '<p class="msg msg-err">Impossible de charger les commandes : ' + esc(err.message || 'erreur') + '</p>';
    }
  }

  function renderOrders() {
    const filtered = state.orderFilter === 'ALL'
      ? state.orders
      : state.orders.filter(function (o) { return o.status === state.orderFilter; });

    if (!filtered.length) {
      el.ordersList.innerHTML = '<p class="muted small" style="text-align:center;padding:28px 8px;">Aucune commande dans cette catégorie.</p>';
      return;
    }

    el.ordersList.innerHTML = filtered.map(function (ord) {
      const st = STATUS_META[ord.status] || { label: ord.status, cls: '' };
      const dateStr = ord.created_at
        ? new Date(ord.created_at).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
        : '';
      const phoneHref = String(ord.customer_phone || '').replace(/[^+\d]/g, '');
      const deliveryLabel = ord.delivery_type === 'office' ? 'Stop Desk (bureau)' : 'À domicile';

      const itemsHtml = (ord.order_items || []).map(function (it) {
        const opts = [it.color, it.size].filter(Boolean).join(' • ');
        return '<li>' + esc(it.quantity + '× ' + it.product_name + (opts ? ' (' + opts + ')' : '') + ' — ' + formatDzd(it.line_total_dzd)) + '</li>';
      }).join('');

      const optionsHtml = Object.keys(STATUS_META).map(function (key) {
        return '<option value="' + key + '"' + (ord.status === key ? ' selected' : '') + '>' + esc(STATUS_META[key].label) + '</option>';
      }).join('');

      return (
        '<div class="order-card">' +
          '<div class="order-head">' +
            '<div>' +
              '<strong class="mono" style="margin-right:8px;">' + esc(ord.order_number || ord.id.slice(0, 8)) + '</strong>' +
              '<span class="badge ' + esc(st.cls) + '">' + esc(st.label) + '</span>' +
            '</div>' +
            '<span class="small muted mono">' + esc(dateStr) + '</span>' +
          '</div>' +

          '<div style="font-size:0.9rem;margin-bottom:4px;">' +
            '<strong>' + esc(ord.customer_name || '—') + '</strong>' +
            (ord.customer_phone ? ' • <a href="tel:' + esc(phoneHref) + '" class="silver" style="text-decoration:underline;">' + esc(ord.customer_phone) + '</a>' : '') +
            (ord.customer_email ? ' • <a href="mailto:' + esc(ord.customer_email) + '" class="muted small">' + esc(ord.customer_email) + '</a>' : '') +
          '</div>' +

          '<div class="small muted">' +
            esc([ord.wilaya, ord.commune, deliveryLabel].filter(Boolean).join(' • ')) +
            (ord.address ? ' — ' + esc(ord.address) : '') +
          '</div>' +

          (ord.notes ? '<div class="small" style="margin-top:6px;color:#cfcfcf;">Note : ' + esc(ord.notes) + '</div>' : '') +

          '<ul class="order-items-mini">' + itemsHtml + '</ul>' +

          '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;margin-top:12px;padding-top:10px;border-top:1px solid #2a2a2a;">' +
            '<strong class="mono" style="font-size:0.96rem;">Total : ' + formatDzd(ord.total_dzd) + '</strong>' +
            '<select class="btn btn-sm" style="text-transform:none;letter-spacing:0.02em;padding:7px 12px;" data-order-id="' + esc(ord.id) + '" data-prev-status="' + esc(ord.status) + '" aria-label="Changer le statut de la commande">' +
              optionsHtml +
            '</select>' +
          '</div>' +
        '</div>'
      );
    }).join('');
  }

  async function updateOrderStatus(selectEl) {
    if (!sb) return;
    const orderId = selectEl.dataset.orderId;
    const prevStatus = selectEl.dataset.prevStatus;
    const nextStatus = selectEl.value;
    if (!orderId || nextStatus === prevStatus) return;

    selectEl.disabled = true;
    try {
      const { error } = await sb
        .from('orders')
        .update({ status: nextStatus })
        .eq('id', orderId);
      if (error) throw error;

      const ord = state.orders.find(function (o) { return o.id === orderId; });
      if (ord) ord.status = nextStatus;
      renderOrders();
      renderStats();
      showToast('Statut mis à jour : ' + ((STATUS_META[nextStatus] && STATUS_META[nextStatus].label) || nextStatus));
    } catch (err) {
      console.error('Erreur mise à jour commande:', err);
      selectEl.value = prevStatus;
      selectEl.disabled = false;
      showToast('Impossible de modifier le statut : ' + (err.message || 'erreur'));
    }
  }

  /* Auth & Access Check */
  async function verifySessionAndLoad() {
    if (!sb) {
      showView('login');
      setMsg(el.loginMsg, 'Configuration Supabase introuvable dans config.js.', 'err');
      el.btnLogin.disabled = true;
      return;
    }

    showView('loading');
    const { data: sessionData } = await sb.auth.getSession();
    const session = sessionData && sessionData.session;

    if (!session || !session.user) {
      state.user = null;
      showView('login');
      return;
    }

    state.user = session.user;
    try {
      const { data: isAdmin, error } = await sb.rpc('is_savage_admin');
      if (error) throw error;

      if (isAdmin !== true) {
        el.deniedEmail.textContent = state.user.email || 'ce compte';
        showView('denied');
        return;
      }

      el.adminUserEmail.textContent = state.user.email || '';
      showView('dashboard');
      await Promise.all([loadProducts(), loadOrders()]);
    } catch (err) {
      console.error('Erreur vérification admin:', err);
      el.deniedEmail.textContent = state.user.email || 'ce compte';
      showView('denied');
      showToast('Erreur vérification droits admin');
    }
  }

  async function handleLogin(ev) {
    ev.preventDefault();
    if (!sb) return;
    setMsg(el.loginMsg, '', '');
    el.btnLogin.disabled = true;

    try {
      const { error } = await sb.auth.signInWithPassword({
        email: el.admEmail.value.trim(),
        password: el.admPassword.value
      });
      if (error) {
        setMsg(el.loginMsg, 'Email ou mot de passe incorrect.', 'err');
        return;
      }
      el.admPassword.value = '';
      await verifySessionAndLoad();
    } catch (err) {
      setMsg(el.loginMsg, 'Connexion impossible pour le moment.', 'err');
    } finally {
      el.btnLogin.disabled = false;
    }
  }

  async function handleLogout() {
    if (!sb) return;
    await sb.auth.signOut();
    state.user = null;
    state.products = [];
    state.orders = [];
    resetProductForm();
    setMsg(el.loginMsg, '', '');
    showView('login');
    showToast('Déconnecté');
  }

  function switchTab(tab) {
    const showProducts = tab === 'products';
    el.tabProducts.classList.toggle('active', showProducts);
    el.tabProducts.setAttribute('aria-selected', String(showProducts));
    el.tabOrders.classList.toggle('active', !showProducts);
    el.tabOrders.setAttribute('aria-selected', String(!showProducts));
    el.panelProducts.classList.toggle('hidden', !showProducts);
    el.panelOrders.classList.toggle('hidden', showProducts);
  }

  /* Event Bindings */
  function bindEvents() {
    el.loginForm.addEventListener('submit', handleLogin);
    el.btnLogout.addEventListener('click', handleLogout);
    el.btnDeniedLogout.addEventListener('click', handleLogout);

    el.btnRefresh.addEventListener('click', async function () {
      el.btnRefresh.disabled = true;
      await Promise.all([loadProducts(), loadOrders()]);
      el.btnRefresh.disabled = false;
      showToast('Données actualisées');
    });

    el.tabProducts.addEventListener('click', function () { switchTab('products'); });
    el.tabOrders.addEventListener('click', function () { switchTab('orders'); });

    el.productForm.addEventListener('submit', saveProduct);
    el.btnCancelEdit.addEventListener('click', resetProductForm);

    el.sizeQuickRow.addEventListener('click', function (ev) {
      const btn = ev.target.closest('button[data-quick-size]');
      if (!btn) return;
      toggleQuickSize(btn.dataset.quickSize);
    });
    el.prodSizes.addEventListener('input', syncQuickSizes);

    el.prodImagesInput.addEventListener('change', function () {
      handleFileUpload(el.prodImagesInput.files);
    });
    el.btnAddImgUrl.addEventListener('click', addManualImageUrl);

    el.prodImagesPreview.addEventListener('click', function (ev) {
      const delBtn = ev.target.closest('button[data-img-del]');
      if (delBtn) {
        state.formImages.splice(Number(delBtn.dataset.imgDel), 1);
        renderImagePreviews();
        return;
      }
      const mainBtn = ev.target.closest('button[data-img-main]');
      if (mainBtn) {
        const idx = Number(mainBtn.dataset.imgMain);
        const picked = state.formImages.splice(idx, 1)[0];
        if (picked) state.formImages.unshift(picked);
        renderImagePreviews();
      }
    });

    el.productsTbody.addEventListener('click', function (ev) {
      const editBtn = ev.target.closest('button[data-edit]');
      if (editBtn) {
        startEditProduct(editBtn.dataset.edit);
        return;
      }
      const toggleBtn = ev.target.closest('button[data-toggle]');
      if (toggleBtn) {
        togglePublish(toggleBtn.dataset.toggle);
        return;
      }
      const delBtn = ev.target.closest('button[data-del]');
      if (delBtn) {
        deleteProduct(delBtn.dataset.del);
      }
    });

    el.orderFilters.addEventListener('click', function (ev) {
      const btn = ev.target.closest('button[data-ord-status]');
      if (!btn) return;
      state.orderFilter = btn.dataset.ordStatus || 'ALL';
      el.orderFilters.querySelectorAll('.chip').forEach(function (c) {
        c.classList.toggle('active', c === btn);
      });
      renderOrders();
    });

    el.ordersList.addEventListener('change', function (ev) {
      const sel = ev.target.closest('select[data-order-id]');
      if (!sel) return;
      updateOrderStatus(sel);
    });
  }

  bindEvents();
  verifySessionAndLoad();
})();
