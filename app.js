// Register Service Worker for Chrome PWA Installation
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./service-worker.js').catch(err => console.warn('SW failed:', err));
  });
}

const CATEGORY_IMAGES = {
  Agarbatti: './img-agarbatti.jpg',
  Dhoop: './img-dhoop.jpg',
  Attar: './img-attar.jpg',
  Camphor: './img-camphor.jpg',
  Pooja: './img-pooja.jpg',
  Kits: './img-pooja.jpg'
};

function getProductImage(product) {
  if (product && product.image && product.image.trim() !== '') return product.image;
  const cat = (product && product.category) ? product.category : 'Pooja';
  return CATEGORY_IMAGES[cat] || './img-pooja.jpg';
}

function showToast(msg, type = 'info') {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = msg;
  container.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(-8px)';
    el.style.transition = 'all 0.25s ease';
    setTimeout(() => el.remove(), 260);
  }, 2600);
}

function playScanBeep() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    if (ctx.state === 'suspended') ctx.resume();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1046.5, ctx.currentTime);
    gain.gain.setValueAtTime(0.18, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.14);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.15);
    if (navigator.vibrate) navigator.vibrate(60);
  } catch (e) {}
}

function playDivineChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    if (ctx.state === 'suspended') ctx.resume();

    const now = ctx.currentTime;
    const freqs = [523.25, 783.99, 1046.50, 1567.98];
    freqs.forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = i % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(f, now + i * 0.08);

      gain.gain.setValueAtTime(0.001, now + i * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.18 / (i + 1), now + i * 0.08 + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.08 + 2.8);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.08);
      osc.stop(now + i * 0.08 + 2.9);
    });
  } catch (e) {}
}

function initSplashParticles() {
  const container = document.getElementById('splash-particles');
  if (!container) return;
  for (let i = 0; i < 18; i++) {
    const s = document.createElement('div');
    s.className = 'spark';
    s.style.left = (20 + Math.random() * 60) + '%';
    s.style.animationDelay = (Math.random() * 2) + 's';
    s.style.animationDuration = (2.2 + Math.random() * 1.5) + 's';
    container.appendChild(s);
  }
}

function dismissSplash() {
  const splash = document.getElementById('splash-screen');
  if (!splash || splash.classList.contains('fade-out')) return;
  playDivineChime();
  splash.classList.add('fade-out');
}

// =========================================================================
// INDEXEDDB + SYNCHRONOUS IN-MEMORY CACHE FOR INSTANT OFFLINE POS
// =========================================================================
const IDB_NAME = 'BalajiSugandhalayDB';
const IDB_VERSION = 1;
const IDB_STORE = 'kv_store';
let idbInstance = null;

const AppState = {
  products: [],
  kits: [],
  sales: [],
  customers: [],
  settings: {
    shopName: 'BALAJI SUGANDHALAY',
    tagline: 'Pooja Samagri • Attar • Agarbatti',
    phone: '',
    address: '',
    gstin: '',
    upiId: 'balajisugandhalay@upi',
    footerNote: '॥ श्री बालाजी प्रसन्न ॥ Thank You! Visit Again'
  }
};

function openIDB() {
  return new Promise((resolve) => {
    if (!window.indexedDB) return resolve(null);
    const req = indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = (e) => {
      idbInstance = e.target.result;
      resolve(idbInstance);
    };
    req.onerror = () => resolve(null);
  });
}

function idbGet(key) {
  return new Promise((resolve) => {
    if (!idbInstance) {
      const raw = localStorage.getItem('bs_idb_' + key);
      return resolve(raw ? JSON.parse(raw) : null);
    }
    const tx = idbInstance.transaction(IDB_STORE, 'readonly');
    const store = tx.objectStore(IDB_STORE);
    const req = store.get(key);
    req.onsuccess = () => resolve(req.result !== undefined ? req.result : null);
    req.onerror = () => resolve(null);
  });
}

function idbSet(key, val) {
  try { localStorage.setItem('bs_idb_' + key, JSON.stringify(val)); } catch (e) {}
  if (!idbInstance) return;
  try {
    const tx = idbInstance.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).put(val, key);
  } catch (e) {}
}

const DEFAULT_PRODUCTS = [
  { id: 1, barcode: '101', name: 'Balaji Chandan Agarbatti 250g', category: 'Agarbatti', aroma: 'Pure Sandalwood (Calm)', price: 130, stock: 45, image: './img-agarbatti.jpg' },
  { id: 2, barcode: '102', name: 'Zed Black Rose Agarbatti 120g', category: 'Agarbatti', aroma: 'Damask Rose (Devotion)', price: 70, stock: 60, image: './img-agarbatti.jpg' },
  { id: 3, barcode: '103', name: 'Pure Sandalwood Attar 10ml', category: 'Attar', aroma: 'Mysore Chandan (Cooling)', price: 320, stock: 15, image: './img-attar.jpg' },
  { id: 4, barcode: '104', name: 'Shahi Gulab Dhoop Cones (30 pcs)', category: 'Dhoop', aroma: 'Royal Gulab & Guggul', price: 90, stock: 35, image: './img-dhoop.jpg' },
  { id: 5, barcode: '105', name: 'Mangaldeep Camphor Tablets 100g', category: 'Camphor', aroma: 'Bhimseni Kapoor (Purifying)', price: 85, stock: 50, image: './img-camphor.jpg' },
  { id: 6, barcode: '106', name: 'Pure Cow Ghee Diya Wicks (50 pcs)', category: 'Pooja', aroma: 'Desi Cow Ghee', price: 160, stock: 30, image: './img-pooja.jpg' },
  { id: 7, barcode: '107', name: 'Sambrani Loban Dhoop Cups (12 pcs)', category: 'Dhoop', aroma: 'Benzoin Loban (Cleansing)', price: 110, stock: 40, image: './img-dhoop.jpg' },
  { id: 8, barcode: '108', name: 'Ashtagandha Chandan & Kumkum Pack', category: 'Pooja', aroma: 'Herbal Tilak & Kesar', price: 65, stock: 55, image: './img-pooja.jpg' }
];

const DEFAULT_KITS = [
  {
    id: 501,
    barcode: 'KIT-101',
    name: 'Satyanarayan Pooja Complete Kit',
    price: 399,
    image: './img-pooja.jpg',
    items: [
      { productId: 1, qty: 1 },
      { productId: 5, qty: 1 },
      { productId: 6, qty: 1 },
      { productId: 8, qty: 1 }
    ]
  },
  {
    id: 502,
    barcode: 'KIT-102',
    name: 'Daily Morning Abhishek & Aarti Combo',
    price: 250,
    image: './img-agarbatti.jpg',
    items: [
      { productId: 1, qty: 1 },
      { productId: 4, qty: 1 },
      { productId: 5, qty: 1 }
    ]
  },
  {
    id: 503,
    barcode: 'KIT-103',
    name: 'Griha Pravesh & Vastu Shuddhi Box',
    price: 499,
    image: './img-dhoop.jpg',
    items: [
      { productId: 7, qty: 2 },
      { productId: 5, qty: 1 },
      { productId: 6, qty: 1 },
      { productId: 8, qty: 1 }
    ]
  }
];

async function initDatabase() {
  await openIDB();
  const savedProducts = await idbGet('products');
  const savedKits = await idbGet('kits');
  const savedSales = await idbGet('sales');
  const savedCustomers = await idbGet('customers');
  const savedSettings = await idbGet('settings');

  // Migrate from v11 localStorage if present and IDB is empty
  const legacyProducts = localStorage.getItem('bs_products');
  if (savedProducts && savedProducts.length > 0) {
    AppState.products = savedProducts.map(p => ({ ...p, image: p.image || getProductImage(p) }));
  } else if (legacyProducts) {
    AppState.products = JSON.parse(legacyProducts).map(p => ({ ...p, image: p.image || getProductImage(p) }));
    idbSet('products', AppState.products);
  } else {
    AppState.products = DEFAULT_PRODUCTS;
    idbSet('products', AppState.products);
  }

  if (savedKits && savedKits.length > 0) {
    AppState.kits = savedKits;
  } else {
    AppState.kits = DEFAULT_KITS;
    idbSet('kits', AppState.kits);
  }

  AppState.sales = savedSales || JSON.parse(localStorage.getItem('bs_sales') || '[]');
  AppState.customers = savedCustomers || JSON.parse(localStorage.getItem('bs_customers') || '[]');
  if (savedSettings) AppState.settings = { ...AppState.settings, ...savedSettings };
}

const StorageDB = {
  getProducts() { return AppState.products; },
  saveProducts(products) { AppState.products = products; idbSet('products', products); },
  getKits() { return AppState.kits; },
  saveKits(kits) { AppState.kits = kits; idbSet('kits', kits); },
  getSales() { return AppState.sales; },
  saveSales(sales) { AppState.sales = sales; idbSet('sales', sales); },
  getCustomers() { return AppState.customers; },
  saveCustomers(customers) { AppState.customers = customers; idbSet('customers', customers); },
  getSettings() { return AppState.settings; },
  saveSettings(settings) { AppState.settings = settings; idbSet('settings', settings); }
};

let cart = [];
let discountPercent = 0;
let includeGst = false;
let currentView = 'billing';
let selectedCategory = 'ALL';
let searchQuery = '';
let selectedPayMode = 'CASH';
let html5QrScanner = null;
let isScanning = false;
let continuousScanMode = false;
let lastScanTimestamp = 0;
let lastScannedCode = '';
let torchOn = false;
let deferredPrompt = null;
let activeScanTarget = null;
let showLowStockOnly = false;
let lastCompletedSale = null;
let receiptPaperSize = '80mm';
let pendingProductPhotoDataUrl = '';

function toggleSidebar() {
  const sidebar = document.getElementById('sidebar');
  const overlay = document.getElementById('sidebar-overlay');
  if (sidebar && overlay) {
    sidebar.classList.toggle('open');
    overlay.classList.toggle('open');
  }
}

function navigateView(viewName) {
  currentView = viewName;
  renderCurrentView();
  if (window.innerWidth <= 860) toggleSidebar();
}

function toggleTheme() {
  document.body.classList.toggle('dark-mode');
  const isDark = document.body.classList.contains('dark-mode');
  localStorage.setItem('bs_theme', isDark ? 'dark' : 'light');
  const mBtn = document.getElementById('mobile-theme-btn');
  const dBtn = document.getElementById('desktop-theme-btn');
  if (mBtn) mBtn.textContent = isDark ? '☀️' : '🌙';
  if (dBtn) dBtn.textContent = isDark ? '☀️ Light' : '🌙 Dark';
}

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt = e;
  const btn = document.getElementById('btn-install');
  if (btn) btn.style.display = 'flex';
});

document.addEventListener('DOMContentLoaded', async () => {
  if (localStorage.getItem('bs_theme') === 'dark') {
    document.body.classList.add('dark-mode');
    const mBtn = document.getElementById('mobile-theme-btn');
    const dBtn = document.getElementById('desktop-theme-btn');
    if (mBtn) mBtn.textContent = '☀️';
    if (dBtn) dBtn.textContent = '☀️ Light';
  }
  initSplashParticles();
  playDivineChime();
  setTimeout(dismissSplash, 2600);

  await initDatabase();

  const btn = document.getElementById('btn-install');
  if (btn) {
    btn.addEventListener('click', async () => {
      if (!deferredPrompt) return;
      deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') btn.style.display = 'none';
      deferredPrompt = null;
    });
  }

  renderBilling();
});

function renderCurrentView() {
  document.querySelectorAll('.nav-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.view === currentView);
  });
  if (currentView === 'billing') renderBilling();
  else if (currentView === 'inventory') renderInventory();
  else if (currentView === 'fragrance') renderFragranceGuide();
  else if (currentView === 'analytics') renderAnalytics();
  else if (currentView === 'customers') renderCustomers();
  else if (currentView === 'backup') renderBackup();
}

// =========================================================================
// BILLING / POS VIEW (With One-Tap Pooja Kits + Visual Product Cards)
// =========================================================================
function renderBilling() {
  const container = document.getElementById('view-container');
  container.innerHTML = `
    <div class="pos-screen">
      <div class="pos-left">
        <div class="search-bar-row">
          <input type="text" id="barcode-input" class="search-input" placeholder="Search item, fragrance, kit or scan barcode..." value="${searchQuery}" autofocus>
          <button class="btn-scan" onclick="openScanner('pos')">📷 Scan</button>
        </div>
        <div class="category-pills">
          <button class="pill-btn ${selectedCategory==='ALL'?'active':''}" onclick="filterItems('ALL', this)">All</button>
          <button class="pill-btn ${selectedCategory==='Kits'?'active':''}" onclick="filterItems('Kits', this)">🪔 Pooja Kits</button>
          <button class="pill-btn ${selectedCategory==='Agarbatti'?'active':''}" onclick="filterItems('Agarbatti', this)">Agarbatti</button>
          <button class="pill-btn ${selectedCategory==='Dhoop'?'active':''}" onclick="filterItems('Dhoop', this)">Dhoop</button>
          <button class="pill-btn ${selectedCategory==='Attar'?'active':''}" onclick="filterItems('Attar', this)">Attar</button>
          <button class="pill-btn ${selectedCategory==='Camphor'?'active':''}" onclick="filterItems('Camphor', this)">Camphor</button>
          <button class="pill-btn ${selectedCategory==='Pooja'?'active':''}" onclick="filterItems('Pooja', this)">Pooja Items</button>
        </div>
        <div class="quick-grid" id="quick-product-grid"></div>
        <div class="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Item</th>
                <th width="96">Qty</th>
                <th width="80">Rate</th>
                <th width="88">Total</th>
                <th width="44"></th>
              </tr>
            </thead>
            <tbody id="cart-rows"></tbody>
          </table>
        </div>
      </div>

      <div class="pos-right">
        <div class="summary-card">
          <h3>
            <span>Invoice Summary</span>
            <div style="display:flex; gap:6px;">
              ${lastCompletedSale ? `<button class="pill-btn" style="font-size:0.74rem;" onclick="openReceiptPreview(lastCompletedSale)">🧾 Last Bill</button>` : ''}
              ${cart.length > 0 ? `<button class="pill-btn" style="font-size:0.74rem; color:var(--danger);" onclick="clearCart()">Clear</button>` : ''}
            </div>
          </h3>
          <div class="summary-line"><span>Total Items:</span><strong id="sum-items">0</strong></div>
          <div class="summary-line"><span>Subtotal:</span><strong id="sum-subtotal">₹0.00</strong></div>
          <div class="summary-line">
            <span>Discount (%):</span>
            <div class="discount-row">
              <input type="number" min="0" max="100" id="discount-input" value="${discountPercent}" oninput="updateDiscount(this.value)">
              <span>%</span>
            </div>
          </div>
          <div class="summary-line">
            <label style="display:flex; align-items:center; gap:6px; cursor:pointer;">
              <input type="checkbox" ${includeGst ? 'checked' : ''} onchange="toggleGst(this.checked)">
              <span>Add GST (5%)</span>
            </label>
            <strong id="sum-gst">₹0.00</strong>
          </div>
          <div class="pay-modes-grid">
            <button class="pay-mode-btn ${selectedPayMode==='CASH'?'active':''}" onclick="setPayMode('CASH', this)">Cash</button>
            <button class="pay-mode-btn ${selectedPayMode==='UPI'?'active':''}" onclick="setPayMode('UPI', this)">UPI / QR</button>
            <button class="pay-mode-btn ${selectedPayMode==='UDHAAR'?'active':''}" onclick="setPayMode('UDHAAR', this)">Udhaar</button>
          </div>
          <div id="udhaar-box" style="display:${selectedPayMode==='UDHAAR'?'block':'none'};">
            <input type="text" id="cust-name-input" class="search-input" style="padding:9px; font-size:0.88rem; width:100%;" placeholder="Customer Name & Phone...">
          </div>
          <div class="summary-line total-line"><span>Net Payable:</span><strong id="sum-total">₹0.00</strong></div>
          <button id="btn-checkout" class="btn-primary" onclick="proceedCheckout()" disabled>Complete Sale & Print</button>
          <button id="btn-upi-show" class="btn-upi" onclick="showUpiQr()" style="display:none;">📱 Show Customer UPI QR</button>
        </div>
      </div>
    </div>
  `;

  const input = document.getElementById('barcode-input');
  input.addEventListener('input', (e) => {
    searchQuery = e.target.value;
    renderQuickGrid();
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && input.value.trim() !== '') {
      e.preventDefault();
      handleScannedOrTypedCode(input.value.trim());
      input.value = '';
      searchQuery = '';
      renderQuickGrid();
    }
  });

  renderQuickGrid();
  updateCartUI();
}

function updateDiscount(val) { discountPercent = Math.min(100, Math.max(0, parseFloat(val) || 0)); updateCartUI(); }
function toggleGst(checked) { includeGst = checked; updateCartUI(); }
function clearCart() { cart = []; discountPercent = 0; includeGst = false; renderBilling(); }

function renderQuickGrid() {
  const grid = document.getElementById('quick-product-grid');
  if (!grid) return;
  const products = StorageDB.getProducts();
  const kits = StorageDB.getKits();
  const q = searchQuery.trim().toLowerCase();

  let htmlCards = [];

  if (selectedCategory === 'ALL' || selectedCategory === 'Kits') {
    const matchedKits = kits.filter(k => !q || k.name.toLowerCase().includes(q) || String(k.barcode).toLowerCase().includes(q));
    matchedKits.forEach(k => {
      htmlCards.push(`
        <div class="quick-card kit-card" onclick="addKitById(${k.id})">
          <div class="quick-card-img-wrap">
            <img src="${k.image || './img-pooja.jpg'}" alt="${k.name}" class="quick-card-img">
            <span class="quick-card-cat-tag">🪔 Kit (${k.items.length})</span>
          </div>
          <div class="quick-card-title">${k.name}</div>
          <div class="quick-card-code">#${k.barcode}</div>
          <div class="quick-card-meta">
            <span>₹${k.price}</span>
            <span class="badge badge-success">Bundle</span>
          </div>
        </div>
      `);
    });
  }

  if (selectedCategory !== 'Kits') {
    const items = products.filter(p => {
      const matchCat = selectedCategory === 'ALL' || p.category === selectedCategory;
      const matchQuery = !q || p.name.toLowerCase().includes(q) || String(p.barcode).toLowerCase().includes(q) || (p.aroma && p.aroma.toLowerCase().includes(q));
      return matchCat && matchQuery;
    });
    items.forEach(p => {
      htmlCards.push(`
        <div class="quick-card" onclick="addItemById(${p.id})">
          <div class="quick-card-img-wrap">
            <img src="${getProductImage(p)}" alt="${p.name}" class="quick-card-img" onerror="this.src='./img-pooja.jpg'">
            <span class="quick-card-cat-tag">${p.category || 'Pooja'}</span>
          </div>
          <div class="quick-card-title">${p.name}</div>
          <div class="quick-card-code">#${p.barcode}</div>
          <div class="quick-card-meta">
            <span>₹${p.price}</span>
            <span class="badge ${p.stock <= 10 ? 'badge-danger' : 'badge-success'}">${p.stock}</span>
          </div>
        </div>
      `);
    });
  }

  if (htmlCards.length === 0) {
    grid.innerHTML = `<div style="grid-column:1/-1; text-align:center; color:var(--muted); font-size:0.85rem; padding:14px;">No matching items found. Press Enter or Scan to add new barcode.</div>`;
    return;
  }

  grid.innerHTML = htmlCards.join('');
}

function setPayMode(mode, el) {
  selectedPayMode = mode;
  document.querySelectorAll('.pay-mode-btn').forEach(b => b.classList.remove('active'));
  el.classList.add('active');
  const upiBtn = document.getElementById('btn-upi-show');
  const udhaarBox = document.getElementById('udhaar-box');
  if (upiBtn) upiBtn.style.display = mode === 'UPI' && cart.length > 0 ? 'flex' : 'none';
  if (udhaarBox) udhaarBox.style.display = mode === 'UDHAAR' ? 'block' : 'none';
}

function filterItems(cat, el) {
  selectedCategory = cat;
  document.querySelectorAll('.pill-btn').forEach(b => b.classList.remove('active'));
  el.classList.add('active');
  renderQuickGrid();
}

function addItemById(id) {
  const p = StorageDB.getProducts().find(item => item.id === id);
  if (p) {
    addToCart({ id: p.id, name: p.name, price: p.price, image: getProductImage(p), isKit: false });
    showToast(`Added: ${p.name}`, 'success');
  }
}

function addKitById(kitId) {
  const k = StorageDB.getKits().find(item => item.id === kitId);
  if (k) {
    addToCart({ id: 'kit-' + k.id, kitId: k.id, name: `🪔 ${k.name}`, price: k.price, image: k.image || './img-pooja.jpg', isKit: true, kitItems: k.items });
    showToast(`Added Pooja Kit: ${k.name}`, 'success');
  }
}

function handleScannedOrTypedCode(rawCode) {
  const code = String(rawCode).trim();
  if (!code) return;
  const q = code.toLowerCase();

  // Check kits first
  const k = StorageDB.getKits().find(item => String(item.barcode).trim().toLowerCase() === q);
  if (k) {
    addKitById(k.id);
    return;
  }

  const products = StorageDB.getProducts();
  let p = products.find(item => String(item.barcode).trim().toLowerCase() === q);
  if (!p) {
    p = products.find(item => item.name.toLowerCase().includes(q) || String(item.barcode).toLowerCase().includes(q));
  }

  if (p) {
    addItemById(p.id);
  } else {
    if (continuousScanMode) closeScanner();
    openQuickAddModal(code);
  }
}

function openQuickAddModal(barcode) {
  document.getElementById('qa-barcode').value = barcode;
  document.getElementById('qa-barcode-text').textContent = barcode;
  document.getElementById('qa-name').value = '';
  document.getElementById('qa-price').value = '';
  document.getElementById('qa-stock').value = '25';
  document.getElementById('qa-aroma').value = '';
  document.getElementById('quick-add-modal').classList.add('active');
  setTimeout(() => document.getElementById('qa-name').focus(), 100);
}

window.closeQuickAddModal = () => document.getElementById('quick-add-modal').classList.remove('active');

window.saveQuickAddProduct = () => {
  const barcode = document.getElementById('qa-barcode').value.trim();
  const name = document.getElementById('qa-name').value.trim();
  const category = document.getElementById('qa-category').value;
  const price = parseFloat(document.getElementById('qa-price').value) || 0;
  const stock = parseInt(document.getElementById('qa-stock').value, 10) || 0;
  const aroma = document.getElementById('qa-aroma').value.trim();

  if (!name || price <= 0) {
    showToast('Please enter product name and valid price', 'error');
    return;
  }

  const products = StorageDB.getProducts();
  const newProd = {
    id: Date.now(),
    barcode,
    name,
    category,
    aroma,
    price,
    stock,
    image: CATEGORY_IMAGES[category] || './img-pooja.jpg'
  };
  products.push(newProd);
  StorageDB.saveProducts(products);
  closeQuickAddModal();
  addItemById(newProd.id);
  renderQuickGrid();
};

function addToCart(entry) {
  const existing = cart.find(i => String(i.id) === String(entry.id));
  if (existing) existing.qty += 1;
  else cart.push({ ...entry, qty: 1 });
  updateCartUI();
}

function getNetTotal() {
  const subtotal = cart.reduce((s, i) => s + (i.price * i.qty), 0);
  const discountAmt = subtotal * (discountPercent / 100);
  const taxable = Math.max(0, subtotal - discountAmt);
  const gstAmt = includeGst ? taxable * 0.05 : 0;
  const total = taxable + gstAmt;
  return { subtotal, discountAmt, gstAmt, total };
}

function updateCartUI() {
  const tbody = document.getElementById('cart-rows');
  if (!tbody) return;
  if (cart.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; color:var(--muted); padding:28px;">Tap any product or Pooja Kit above, or scan barcode to start billing.</td></tr>`;
  } else {
    tbody.innerHTML = cart.map((i, idx) => `
      <tr>
        <td>
          <div style="display:flex; align-items:center; gap:8px;">
            <img src="${i.image || './img-pooja.jpg'}" alt="" style="width:30px; height:30px; border-radius:6px; object-fit:cover; flex-shrink:0;">
            <div>
              <strong>${i.name}</strong>
              ${i.isKit ? `<div style="font-size:0.7rem; color:var(--muted);">Auto-deducts ${i.kitItems.length} kit items</div>` : ''}
            </div>
          </div>
        </td>
        <td>
          <div class="qty-stepper">
            <button type="button" onclick="stepCartQty(${idx}, -1)">−</button>
            <span>${i.qty}</span>
            <button type="button" onclick="stepCartQty(${idx}, 1)">+</button>
          </div>
        </td>
        <td>₹${i.price.toFixed(0)}</td>
        <td><strong>₹${(i.price * i.qty).toFixed(2)}</strong></td>
        <td><button class="pill-btn" style="background:#fee2e2; color:#dc2626; border:none; padding:4px 9px;" onclick="removeCartItem(${idx})">×</button></td>
      </tr>
    `).join('');
  }
  const { subtotal, gstAmt, total } = getNetTotal();
  const items = cart.reduce((s, i) => s + i.qty, 0);
  document.getElementById('sum-items').textContent = items;
  document.getElementById('sum-subtotal').textContent = '₹' + subtotal.toFixed(2);
  document.getElementById('sum-gst').textContent = '₹' + gstAmt.toFixed(2);
  document.getElementById('sum-total').textContent = '₹' + total.toFixed(2);
  document.getElementById('btn-checkout').disabled = cart.length === 0;
  const upiBtn = document.getElementById('btn-upi-show');
  if (upiBtn) upiBtn.style.display = selectedPayMode === 'UPI' && cart.length > 0 ? 'flex' : 'none';
}

window.stepCartQty = (idx, delta) => {
  const next = cart[idx].qty + delta;
  if (next <= 0) cart.splice(idx, 1);
  else cart[idx].qty = next;
  updateCartUI();
};
window.removeCartItem = (idx) => { cart.splice(idx, 1); updateCartUI(); };

// =========================================================================
// 1D BARCODE + 2D QR SCANNER WITH CONTINUOUS RAPID SCAN MODE
// =========================================================================
function getSupportedBarcodeFormats() {
  if (typeof Html5QrcodeSupportedFormats === 'undefined') return undefined;
  return [
    Html5QrcodeSupportedFormats.QR_CODE,
    Html5QrcodeSupportedFormats.EAN_13,
    Html5QrcodeSupportedFormats.EAN_8,
    Html5QrcodeSupportedFormats.UPC_A,
    Html5QrcodeSupportedFormats.UPC_E,
    Html5QrcodeSupportedFormats.UPC_EAN_EXTENSION,
    Html5QrcodeSupportedFormats.CODE_128,
    Html5QrcodeSupportedFormats.CODE_39,
    Html5QrcodeSupportedFormats.CODE_93,
    Html5QrcodeSupportedFormats.ITF,
    Html5QrcodeSupportedFormats.CODABAR
  ];
}

function getScannerConfig() {
  return {
    fps: 15,
    qrbox: (viewfinderWidth, viewfinderHeight) => {
      const w = Math.min(Math.floor(viewfinderWidth * 0.85), 320);
      const h = Math.min(Math.floor(viewfinderHeight * 0.55), 170);
      return { width: Math.max(200, w), height: Math.max(120, h) };
    },
    aspectRatio: 1.333,
    disableFlip: false,
    experimentalFeatures: { useBarCodeDetectorIfSupported: true }
  };
}

window.toggleContinuousScan = (checked) => {
  continuousScanMode = checked;
  showToast(checked ? 'Continuous Rapid Scan ON' : 'Single-Item Scan Mode', 'info');
};

function handleDecodedSuccess(decodedText) {
  const cleanCode = String(decodedText || '').trim();
  if (!cleanCode) return;

  const now = Date.now();
  // 1.3s cooldown prevents accidental duplicate double-scans of the same barcode in continuous mode
  if (cleanCode === lastScannedCode && (now - lastScanTimestamp) < 1300) return;
  lastScannedCode = cleanCode;
  lastScanTimestamp = now;

  playScanBeep();
  const target = activeScanTarget;

  if (target === 'inventory') {
    closeScanner();
    const barcodeField = document.getElementById('new-prod-barcode');
    if (barcodeField) barcodeField.value = cleanCode;
    showToast(`Barcode captured: ${cleanCode}`, 'success');
    return;
  }

  if (!continuousScanMode) {
    closeScanner();
  } else {
    const statusEl = document.getElementById('scanner-status');
    if (statusEl) statusEl.textContent = `Scanned #${cleanCode} — ready for next item...`;
  }
  handleScannedOrTypedCode(cleanCode);
}

window.openScanner = async (target = 'pos') => {
  activeScanTarget = target;
  torchOn = false;
  lastScannedCode = '';
  document.getElementById('scanner-modal').classList.add('active');
  document.getElementById('manual-barcode-entry').value = '';
  const contWrap = document.getElementById('continuous-scan-wrap');
  if (contWrap) contWrap.style.display = target === 'pos' ? 'flex' : 'none';
  const statusEl = document.getElementById('scanner-status');
  statusEl.textContent = 'Requesting camera permission...';

  if (typeof Html5Qrcode === 'undefined') {
    statusEl.textContent = 'Offline scanner library unavailable. Use manual input below.';
    return;
  }

  if (html5QrScanner && isScanning) {
    try { await html5QrScanner.stop(); } catch (e) {}
    isScanning = false;
  }

  const formats = getSupportedBarcodeFormats();
  html5QrScanner = new Html5Qrcode('reader', formats ? { formatsToSupport: formats, verbose: false } : false);

  try {
    const devices = await Html5Qrcode.getCameras();
    const camSelect = document.getElementById('camera-select');
    if (devices && devices.length > 0) {
      camSelect.innerHTML = devices.map((d, i) => `<option value="${d.id}">${d.label || 'Camera ' + (i + 1)}</option>`).join('');
      const backCam = devices.find(d => /back|rear|environment/i.test(d.label));
      const chosenId = backCam ? backCam.id : devices[devices.length - 1].id;
      camSelect.value = chosenId;
      await startCameraStream(chosenId);
    } else {
      await startCameraStream({ facingMode: 'environment' });
    }
  } catch (err) {
    statusEl.textContent = 'Camera unavailable. Use "Scan from Photo" or type code below.';
  }
};

async function startCameraStream(cameraIdOrConstraints) {
  const statusEl = document.getElementById('scanner-status');
  const torchBtn = document.getElementById('btn-torch');
  torchBtn.style.display = 'none';
  torchBtn.classList.remove('active');

  try {
    await html5QrScanner.start(
      cameraIdOrConstraints,
      getScannerConfig(),
      (decodedText) => handleDecodedSuccess(decodedText),
      () => {}
    );
    isScanning = true;
    statusEl.textContent = 'Align 1D barcode or QR code inside the red scan line';
    try {
      const caps = html5QrScanner.getRunningTrackCameraCapabilities();
      if (caps && caps.torchFeature && caps.torchFeature().isSupported()) {
        torchBtn.style.display = 'inline-block';
      }
    } catch (e) {}
  } catch (err) {
    isScanning = false;
    statusEl.textContent = 'Could not start camera. Try switching camera or photo scan.';
  }
}

window.switchCamera = async (deviceId) => {
  if (!deviceId || !html5QrScanner) return;
  if (isScanning) {
    try { await html5QrScanner.stop(); } catch (e) {}
    isScanning = false;
  }
  await startCameraStream(deviceId);
};

window.toggleTorch = async () => {
  if (!html5QrScanner || !isScanning) return;
  try {
    torchOn = !torchOn;
    await html5QrScanner.applyVideoConstraints({ advanced: [{ torch: torchOn }] });
    document.getElementById('btn-torch').classList.toggle('active', torchOn);
  } catch (e) {
    showToast('Flashlight not supported on this lens', 'error');
  }
};

window.scanImageFile = async (inputEl) => {
  if (!inputEl.files || inputEl.files.length === 0) return;
  const file = inputEl.files[0];
  const statusEl = document.getElementById('scanner-status');
  statusEl.textContent = 'Reading barcode from image...';

  try {
    if (html5QrScanner && isScanning) {
      await html5QrScanner.stop();
      isScanning = false;
    }
    const formats = getSupportedBarcodeFormats();
    const fileScanner = new Html5Qrcode('reader', formats ? { formatsToSupport: formats, verbose: false } : false);
    const decodedText = await fileScanner.scanFile(file, true);
    inputEl.value = '';
    handleDecodedSuccess(decodedText);
  } catch (err) {
    inputEl.value = '';
    statusEl.textContent = 'No barcode detected in image. Try a clearer photo.';
    showToast('Could not read code from image', 'error');
  }
};

window.submitManualScan = () => {
  const val = document.getElementById('manual-barcode-entry').value.trim();
  if (!val) return showToast('Enter a barcode first', 'error');
  handleDecodedSuccess(val);
};

window.closeScanner = async () => {
  if (html5QrScanner) {
    if (isScanning) {
      try { await html5QrScanner.stop(); } catch (e) {}
      isScanning = false;
    }
    try { html5QrScanner.clear(); } catch (e) {}
    html5QrScanner = null;
  }
  document.getElementById('scanner-modal').classList.remove('active');
};

// UPI QR GENERATOR
window.showUpiQr = () => {
  const { total } = getNetTotal();
  if (total <= 0) return;
  const settings = StorageDB.getSettings();
  const upiId = settings.upiId || 'balajisugandhalay@upi';
  document.getElementById('upi-modal-amount').textContent = '₹' + total.toFixed(2);
  document.getElementById('upi-vpa-display').textContent = 'UPI ID: ' + upiId;
  const container = document.getElementById('upi-qrcode-container');
  container.innerHTML = '';
  const upiUrl = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(settings.shopName || 'Balaji Sugandhalay')}&am=${total.toFixed(2)}&cu=INR&tn=StorePurchase`;
  new QRCode(container, { text: upiUrl, width: 200, height: 200, colorDark: "#1f171a", colorLight: "#ffffff", correctLevel: QRCode.CorrectLevel.M });
  document.getElementById('upi-modal').classList.add('active');
};

window.closeUpiModal = () => document.getElementById('upi-modal').classList.remove('active');
window.confirmUpiPayment = () => { closeUpiModal(); proceedCheckout(); };

// THERMAL RECEIPT & CHECKOUT
function buildThermalReceiptHtml(sale) {
  const settings = StorageDB.getSettings();
  const totalQty = sale.items.reduce((sum, i) => sum + i.qty, 0);
  const upiId = settings.upiId || 'balajisugandhalay@upi';

  return `
    <div style="text-align:center; border-bottom:1.5px solid #000; padding-bottom:6px; margin-bottom:6px;">
      <div style="font-size:10px; letter-spacing:1px;">॥ श्री बालाजी प्रसन्न ॥</div>
      <div style="font-size:16px; font-weight:900; letter-spacing:0.5px; margin-top:2px;">${settings.shopName || 'BALAJI SUGANDHALAY'}</div>
      <div style="font-size:10.5px; margin-top:2px;">${settings.tagline || 'Pooja Samagri • Attar • Agarbatti'}</div>
      ${settings.address ? `<div style="font-size:10px; margin-top:1px;">${settings.address}</div>` : ''}
      ${settings.phone ? `<div style="font-size:10px;">Ph: ${settings.phone}</div>` : ''}
      ${settings.gstin ? `<div style="font-size:10px;">GSTIN: ${settings.gstin}</div>` : ''}
    </div>

    <div style="font-size:10.5px; line-height:1.45; margin-bottom:6px;">
      <div style="display:flex; justify-content:space-between;">
        <span><strong>Bill No:</strong> ${sale.invoiceNumber}</span>
        <span><strong>Mode:</strong> ${sale.payMode}</span>
      </div>
      <div><strong>Date:</strong> ${new Date(sale.date).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</div>
      <div><strong>Customer:</strong> ${sale.customerName || 'Walk-in Retail'}</div>
    </div>

    <div style="border-top:1px dashed #000; border-bottom:1px dashed #000; padding:4px 0; margin-bottom:4px;">
      <table style="width:100%; border-collapse:collapse; font-size:10.5px;">
        <thead>
          <tr style="border-bottom:1px solid #000;">
            <th style="text-align:left; padding:2px 0; background:none; color:#000; position:static;">ITEM</th>
            <th style="text-align:center; padding:2px 4px; background:none; color:#000; position:static;">QTY</th>
            <th style="text-align:right; padding:2px 4px; background:none; color:#000; position:static;">RATE</th>
            <th style="text-align:right; padding:2px 0; background:none; color:#000; position:static;">AMT</th>
          </tr>
        </thead>
        <tbody>
          ${sale.items.map(i => `
            <tr style="border-bottom:1px dotted #ccc;">
              <td style="padding:4px 2px 4px 0; color:#000; font-weight:600; vertical-align:top;">${i.name}</td>
              <td style="padding:4px 4px; text-align:center; color:#000; vertical-align:top;">${i.qty}</td>
              <td style="padding:4px 4px; text-align:right; color:#000; vertical-align:top;">${Number(i.price).toFixed(0)}</td>
              <td style="padding:4px 0; text-align:right; color:#000; font-weight:700; vertical-align:top;">${(i.qty * i.price).toFixed(2)}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>

    <div style="font-size:11px; line-height:1.5; margin-top:4px;">
      <div style="display:flex; justify-content:space-between;">
        <span>Items: ${sale.items.length} (Qty: ${totalQty})</span>
        <span>Subtotal: ₹${Number(sale.subtotal || sale.total).toFixed(2)}</span>
      </div>
      ${sale.discount > 0 ? `<div style="display:flex; justify-content:space-between;"><span>Discount Savings:</span><span>-₹${Number(sale.discount).toFixed(2)}</span></div>` : ''}
      ${sale.gst > 0 ? `<div style="display:flex; justify-content:space-between;"><span>GST (5%):</span><span>+₹${Number(sale.gst).toFixed(2)}</span></div>` : ''}
      <div style="display:flex; justify-content:space-between; font-size:14px; font-weight:900; border-top:1.5px solid #000; border-bottom:1.5px solid #000; padding:5px 0; margin:5px 0;">
        <span>GRAND TOTAL</span>
        <span>₹${Number(sale.total).toFixed(2)}</span>
      </div>
    </div>

    <div style="text-align:center; margin-top:6px; font-size:10px; line-height:1.4;">
      <div>UPI Pay ID: <strong>${upiId}</strong></div>
      <div style="margin-top:3px; font-weight:700;">${settings.footerNote || '॥ श्री बालाजी प्रसन्न ॥ Thank You! Visit Again'}</div>
      <div style="font-size:9px; color:#444; margin-top:2px;">Goods once sold will not be taken back.</div>
    </div>
  `;
}

function proceedCheckout() {
  if (cart.length === 0) return;
  const { subtotal, discountAmt, gstAmt, total } = getNetTotal();
  const invNum = 'BS-' + Date.now().toString().slice(-6);
  const custName = document.getElementById('cust-name-input')?.value.trim() || 'Walk-in Retail';
  const products = StorageDB.getProducts();
  const sales = StorageDB.getSales();
  const customers = StorageDB.getCustomers();

  const saleRecord = {
    id: Date.now(),
    invoiceNumber: invNum,
    date: new Date().toISOString(),
    subtotal,
    discount: discountAmt,
    gst: gstAmt,
    total,
    payMode: selectedPayMode,
    customerName: custName,
    items: [...cart]
  };

  sales.push(saleRecord);
  StorageDB.saveSales(sales);
  lastCompletedSale = saleRecord;

  // Deduct stock for individual products AND component products inside Pooja Kits
  cart.forEach(item => {
    if (item.isKit && Array.isArray(item.kitItems)) {
      item.kitItems.forEach(comp => {
        const p = products.find(prod => prod.id === comp.productId);
        if (p) p.stock = Math.max(0, p.stock - (comp.qty * item.qty));
      });
    } else {
      const p = products.find(prod => prod.id === item.id);
      if (p) p.stock = Math.max(0, p.stock - item.qty);
    }
  });
  StorageDB.saveProducts(products);

  if (selectedPayMode === 'UDHAAR') {
    const existingCust = customers.find(c => c.name.toLowerCase() === custName.toLowerCase());
    if (existingCust) {
      existingCust.balance += total;
      existingCust.lastPurchase = new Date().toISOString();
    } else {
      customers.push({ id: Date.now(), name: custName, balance: total, lastPurchase: new Date().toISOString() });
    }
    StorageDB.saveCustomers(customers);
  }

  playDivineChime();
  cart = [];
  discountPercent = 0;
  includeGst = false;
  renderBilling();
  openReceiptPreview(saleRecord, true);
  showToast(`Invoice ${invNum} completed!`, 'success');
}

window.openReceiptPreview = (sale, autoPrint = false) => {
  if (!sale) return;
  lastCompletedSale = sale;
  const html = buildThermalReceiptHtml(sale);
  const previewBody = document.getElementById('receipt-preview-body');
  const printArea = document.getElementById('print-area');
  previewBody.innerHTML = html;
  printArea.innerHTML = html;
  setReceiptPaper(receiptPaperSize);
  document.getElementById('receipt-modal').classList.add('active');
  if (autoPrint) setTimeout(() => window.print(), 250);
};

window.closeReceiptModal = () => document.getElementById('receipt-modal').classList.remove('active');

window.setReceiptPaper = (size) => {
  receiptPaperSize = size;
  const previewBody = document.getElementById('receipt-preview-body');
  const printArea = document.getElementById('print-area');
  const label = document.getElementById('receipt-paper-label');
  const b80 = document.getElementById('paper-80-btn');
  const b58 = document.getElementById('paper-58-btn');

  if (size === '58mm') {
    previewBody.className = 'thermal-sheet paper-58';
    printArea.className = 'print-58';
    if (label) label.textContent = '58mm Mini Thermal Format';
    if (b58) b58.classList.add('active');
    if (b80) b80.classList.remove('active');
  } else {
    previewBody.className = 'thermal-sheet paper-80';
    printArea.className = '';
    if (label) label.textContent = '80mm Standard Thermal Format';
    if (b80) b80.classList.add('active');
    if (b58) b58.classList.remove('active');
  }
};

window.triggerSystemPrint = () => window.print();

window.shareReceiptWhatsApp = () => {
  if (!lastCompletedSale) return;
  const s = lastCompletedSale;
  const settings = StorageDB.getSettings();
  const lines = [
    `*${settings.shopName || 'BALAJI SUGANDHALAY'}*`,
    `Bill No: *${s.invoiceNumber}*`,
    `Date: ${new Date(s.date).toLocaleDateString('en-IN')}`,
    `Customer: ${s.customerName}`,
    `------------------------`,
    ...s.items.map(i => `• ${i.name} x${i.qty} = ₹${(i.qty * i.price).toFixed(2)}`),
    `------------------------`,
    `*Grand Total: ₹${Number(s.total).toFixed(2)}* (${s.payMode})`,
    `॥ श्री बालाजी प्रसन्न ॥ Thank you for shopping with us!`
  ];
  window.open(`https://wa.me/?text=${encodeURIComponent(lines.join('\n'))}`, '_blank');
};

// =========================================================================
// INVENTORY & POOJA KIT BUILDER VIEW (With Custom SKU Photo Compression)
// =========================================================================
function renderInventory() {
  const allProducts = StorageDB.getProducts();
  const kits = StorageDB.getKits();
  const products = showLowStockOnly ? allProducts.filter(p => p.stock <= 10) : allProducts;

  document.getElementById('view-container').innerHTML = `
    <div class="card">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:15px; flex-wrap:wrap; gap:10px;">
        <div>
          <h2>Product Catalog & Stock</h2>
          <small class="text-muted">${allProducts.length} products • ${allProducts.filter(p => p.stock <= 10).length} low stock • IndexedDB</small>
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <button class="pill-btn ${showLowStockOnly ? 'active' : ''}" onclick="toggleLowStockFilter()">⚠️ Low Stock Only</button>
          <button class="btn-primary" style="width:auto; padding:10px 16px;" onclick="showProductModal()">+ Scan & Add Product</button>
        </div>
      </div>
      <div class="table-wrapper">
        <table>
          <thead>
            <tr><th>Product</th><th>Barcode</th><th>Category</th><th>Price</th><th>Stock</th><th>Actions</th></tr>
          </thead>
          <tbody>
            ${products.map(p => `
              <tr>
                <td>
                  <div class="inv-prod-cell">
                    <img src="${getProductImage(p)}" alt="${p.name}" class="inv-prod-thumb" onerror="this.src='./img-pooja.jpg'">
                    <div>
                      <strong>${p.name}</strong>
                      ${p.aroma ? `<div style="font-size:0.74rem; color:var(--muted);">🌸 ${p.aroma}</div>` : ''}
                    </div>
                  </div>
                </td>
                <td><code>${p.barcode}</code></td>
                <td>${p.category || 'General'}</td>
                <td>₹${p.price.toFixed(2)}</td>
                <td><span class="badge ${p.stock <= 10 ? 'badge-danger':'badge-success'}">${p.stock} units</span></td>
                <td style="white-space:nowrap;">
                  <button class="pill-btn" onclick="showProductModal(${p.id})">✏️ Edit</button>
                  <button class="pill-btn" style="color:var(--danger);" onclick="deleteProduct(${p.id})">🗑️</button>
                </td>
              </tr>
            `).join('') || '<tr><td colspan="6" style="text-align:center; color:var(--muted); padding:20px;">No items match this filter.</td></tr>'}
          </tbody>
        </table>
      </div>
    </div>

    <!-- Pooja Kit Bundles Management -->
    <div class="card">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px; flex-wrap:wrap; gap:10px;">
        <div>
          <h3>🪔 Festival & Pooja Kit Bundles</h3>
          <small class="text-muted">One-tap combo packs that automatically deduct component stock on sale</small>
        </div>
        <button class="btn-secondary" onclick="createQuickPoojaKit()">+ Create Custom Pooja Kit</button>
      </div>
      <div class="table-wrapper">
        <table>
          <thead><tr><th>Kit Name</th><th>Code</th><th>Included Items</th><th>Bundle Price</th><th>Action</th></tr></thead>
          <tbody>
            ${kits.map(k => {
              const compNames = k.items.map(ci => {
                const prod = allProducts.find(p => p.id === ci.productId);
                return prod ? `${prod.name} (x${ci.qty})` : `Item #${ci.productId}`;
              }).join(', ');
              return `
                <tr>
                  <td><strong>🪔 ${k.name}</strong></td>
                  <td><code>${k.barcode}</code></td>
                  <td style="font-size:0.82rem; color:var(--muted);">${compNames}</td>
                  <td><strong>₹${k.price.toFixed(2)}</strong></td>
                  <td><button class="pill-btn" style="color:var(--danger);" onclick="deletePoojaKit(${k.id})">🗑️ Remove</button></td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    </div>

    <div id="add-product-modal" class="modal">
      <div class="modal-card">
        <div class="modal-header">
          <h3 id="prod-modal-title">📦 Scan & Add Product</h3>
          <button class="modal-close" onclick="closeProductModal()">×</button>
        </div>
        <div style="display:flex; flex-direction:column; gap:11px;">
          <input type="hidden" id="edit-prod-id">
          <div>
            <label class="field-label">Barcode / QR Code</label>
            <div style="display:flex; gap:8px;">
              <input type="text" id="new-prod-barcode" class="search-input" style="padding:10px;" placeholder="Scan or type barcode...">
              <button type="button" class="btn-scan" onclick="openScanner('inventory')" style="padding:0 12px; font-size:0.85rem;">📷 Scan</button>
            </div>
          </div>
          <div>
            <label class="field-label">Product Name *</label>
            <input type="text" id="new-prod-name" class="search-input" style="padding:10px; width:100%;" placeholder="e.g. Special Loban Dhoop">
          </div>
          <div style="display:grid; grid-template-columns: 1fr 1fr; gap:10px;">
            <div>
              <label class="field-label">Category</label>
              <select id="new-prod-category" class="search-input" style="padding:10px; width:100%;">
                <option value="Agarbatti">Agarbatti</option>
                <option value="Dhoop">Dhoop</option>
                <option value="Attar">Attar</option>
                <option value="Camphor">Camphor</option>
                <option value="Pooja">Pooja Items</option>
              </select>
            </div>
            <div>
              <label class="field-label">Fragrance / Note</label>
              <input type="text" id="new-prod-aroma" class="search-input" style="padding:10px; width:100%;" placeholder="e.g. Chandan, Loban">
            </div>
          </div>
          <div style="display:grid; grid-template-columns: 1fr 1fr; gap:10px;">
            <div>
              <label class="field-label">Price (₹) *</label>
              <input type="number" id="new-prod-price" class="search-input" style="padding:10px; width:100%;" placeholder="100">
            </div>
            <div>
              <label class="field-label">Stock Quantity</label>
              <input type="number" id="new-prod-stock" class="search-input" style="padding:10px; width:100%;" placeholder="50">
            </div>
          </div>
          <div>
            <label class="field-label">Custom Product Photo (Optional — auto-compressed in IndexedDB)</label>
            <div style="display:flex; align-items:center; gap:10px;">
              <img id="prod-photo-preview" src="./img-pooja.jpg" alt="Preview" style="width:46px; height:46px; border-radius:8px; object-fit:cover; border:1px solid var(--border);">
              <input type="file" accept="image/*" class="search-input" style="padding:7px; font-size:0.82rem;" onchange="handleProductPhotoUpload(this)">
            </div>
          </div>
          <button class="btn-primary" style="margin-top:6px;" onclick="saveProductForm()">Save Product</button>
        </div>
      </div>
    </div>
  `;
}

window.handleProductPhotoUpload = (inputEl) => {
  if (!inputEl.files || !inputEl.files[0]) return;
  const reader = new FileReader();
  reader.onload = (ev) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const MAX = 240;
      const scale = Math.min(MAX / img.width, MAX / img.height, 1);
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      pendingProductPhotoDataUrl = canvas.toDataURL('image/jpeg', 0.8);
      const prev = document.getElementById('prod-photo-preview');
      if (prev) prev.src = pendingProductPhotoDataUrl;
    };
    img.src = ev.target.result;
  };
  reader.readAsDataURL(inputEl.files[0]);
};

window.toggleLowStockFilter = () => { showLowStockOnly = !showLowStockOnly; renderInventory(); };

window.showProductModal = (editId = null) => {
  const modal = document.getElementById('add-product-modal');
  const titleEl = document.getElementById('prod-modal-title');
  pendingProductPhotoDataUrl = '';
  if (editId) {
    const p = StorageDB.getProducts().find(item => item.id === editId);
    if (!p) return;
    titleEl.textContent = '✏️ Edit Product';
    document.getElementById('edit-prod-id').value = p.id;
    document.getElementById('new-prod-barcode').value = p.barcode;
    document.getElementById('new-prod-name').value = p.name;
    document.getElementById('new-prod-category').value = p.category || 'Agarbatti';
    document.getElementById('new-prod-aroma').value = p.aroma || '';
    document.getElementById('new-prod-price').value = p.price;
    document.getElementById('new-prod-stock').value = p.stock;
    document.getElementById('prod-photo-preview').src = getProductImage(p);
  } else {
    titleEl.textContent = '📦 Scan & Add Product';
    document.getElementById('edit-prod-id').value = '';
    document.getElementById('new-prod-barcode').value = 'BS-' + Date.now().toString().slice(-5);
    document.getElementById('new-prod-name').value = '';
    document.getElementById('new-prod-aroma').value = '';
    document.getElementById('new-prod-price').value = '';
    document.getElementById('new-prod-stock').value = '30';
    document.getElementById('prod-photo-preview').src = './img-agarbatti.jpg';
  }
  modal.classList.add('active');
};

window.closeProductModal = () => document.getElementById('add-product-modal').classList.remove('active');

window.saveProductForm = () => {
  const editId = document.getElementById('edit-prod-id').value;
  const barcode = document.getElementById('new-prod-barcode').value.trim();
  const name = document.getElementById('new-prod-name').value.trim();
  const category = document.getElementById('new-prod-category').value;
  const aroma = document.getElementById('new-prod-aroma').value.trim();
  const price = parseFloat(document.getElementById('new-prod-price').value) || 0;
  const stock = parseInt(document.getElementById('new-prod-stock').value, 10) || 0;

  if (!name) return showToast('Please enter a product name', 'error');
  const products = StorageDB.getProducts();

  if (editId) {
    const idx = products.findIndex(p => String(p.id) === String(editId));
    if (idx !== -1) {
      const img = pendingProductPhotoDataUrl || products[idx].image || CATEGORY_IMAGES[category] || './img-pooja.jpg';
      products[idx] = { ...products[idx], barcode, name, category, aroma, price, stock, image: img };
    }
    showToast('Product updated', 'success');
  } else {
    const img = pendingProductPhotoDataUrl || CATEGORY_IMAGES[category] || './img-pooja.jpg';
    products.push({ id: Date.now(), barcode, name, category, aroma, price, stock, image: img });
    showToast('Product added to IndexedDB', 'success');
  }

  StorageDB.saveProducts(products);
  closeProductModal();
  renderInventory();
};

window.deleteProduct = (id) => {
  if (!confirm('Delete this product from inventory?')) return;
  StorageDB.saveProducts(StorageDB.getProducts().filter(p => p.id !== id));
  renderInventory();
  showToast('Product removed');
};

window.createQuickPoojaKit = () => {
  const name = prompt('Pooja Kit Name (e.g. Navratri Durga Pooja Kit):');
  if (!name || !name.trim()) return;
  const price = parseFloat(prompt('Bundle Selling Price (₹):') || '0');
  if (price <= 0) return;
  const allProducts = StorageDB.getProducts();
  const defaultIds = allProducts.slice(0, 3).map(p => ({ productId: p.id, qty: 1 }));
  const kits = StorageDB.getKits();
  kits.push({
    id: Date.now(),
    barcode: 'KIT-' + Date.now().toString().slice(-4),
    name: name.trim(),
    price,
    image: './img-pooja.jpg',
    items: defaultIds
  });
  StorageDB.saveKits(kits);
  renderInventory();
  showToast('Pooja Kit created!', 'success');
};

window.deletePoojaKit = (id) => {
  if (!confirm('Remove this Pooja Kit bundle?')) return;
  StorageDB.saveKits(StorageDB.getKits().filter(k => k.id !== id));
  renderInventory();
  showToast('Pooja Kit removed');
};

// =========================================================================
// FRAGRANCE & DEVOTIONAL NOTES GUIDE VIEW
// =========================================================================
function renderFragranceGuide() {
  const notes = [
    {
      title: 'Chandan (Mysore Sandalwood)',
      mood: 'Calm • Meditation • Cooling',
      desc: 'Sacred woody aroma ideal for daily morning pooja, tilak, and tranquil focus.',
      img: './img-attar.jpg',
      filterCat: 'Attar'
    },
    {
      title: 'Sambrani & Benzoin Loban',
      mood: 'Purifying • Vastu Cleansing',
      desc: 'Traditional resin smoke used during evening Sandhya aarti and Griha Pravesh.',
      img: './img-dhoop.jpg',
      filterCat: 'Dhoop'
    },
    {
      title: 'Shahi Gulab (Damask Rose)',
      mood: 'Devotion • Festive Warmth',
      desc: 'Sweet floral fragrance favored for Devi pooja, weddings, and welcoming guests.',
      img: './img-agarbatti.jpg',
      filterCat: 'Agarbatti'
    },
    {
      title: 'Bhimseni Kapoor (Pure Camphor)',
      mood: 'Clarity • Positive Energy',
      desc: 'Clean-burning natural camphor for aarti flames and air purification.',
      img: './img-camphor.jpg',
      filterCat: 'Camphor'
    }
  ];

  document.getElementById('view-container').innerHTML = `
    <div class="card">
      <h2>🌸 Fragrance & Devotional Aroma Guide</h2>
      <p class="text-muted" style="margin-top:4px;">Help customers choose the right attar, agarbatti, dhoop, or pooja samagri by mood and ritual.</p>
    </div>
    <div class="fragrance-grid">
      ${notes.map(n => `
        <div class="fragrance-card">
          <div class="fragrance-header">
            <img src="${n.img}" alt="${n.title}" class="fragrance-thumb">
            <div>
              <h3 style="font-size:1rem;">${n.title}</h3>
              <span class="fragrance-tag">${n.mood}</span>
            </div>
          </div>
          <p style="font-size:0.86rem; color:var(--muted); line-height:1.45;">${n.desc}</p>
          <button class="btn-primary" style="margin-top:auto; padding:9px 12px; font-size:0.85rem;" onclick="openPosWithCategory('${n.filterCat}')">Browse ${n.filterCat} in POS →</button>
        </div>
      `).join('')}
    </div>
  `;
}

window.openPosWithCategory = (cat) => {
  selectedCategory = cat;
  currentView = 'billing';
  renderCurrentView();
};

// SALES & REPORTS VIEW
function renderAnalytics() {
  const sales = StorageDB.getSales().slice().reverse();
  const todayStr = new Date().toISOString().slice(0, 10);
  const todayRev = sales.filter(s => s.date.startsWith(todayStr)).reduce((sum, i) => sum + (i.total || 0), 0);
  const totalRev = sales.reduce((s, i) => s + (i.total || 0), 0);
  const lowStock = StorageDB.getProducts().filter(p => p.stock <= 10);

  document.getElementById('view-container').innerHTML = `
    <div class="stats-grid">
      <div class="stat-box"><div class="title">Today's Revenue</div><div class="val">₹${todayRev.toFixed(2)}</div></div>
      <div class="stat-box"><div class="title">Total Revenue</div><div class="val">₹${totalRev.toFixed(2)}</div></div>
      <div class="stat-box"><div class="title">Total Invoices</div><div class="val">${sales.length}</div></div>
      <div class="stat-box"><div class="title">Low Stock Alerts</div><div class="val" style="color:var(--danger);">${lowStock.length}</div></div>
    </div>
    <div class="card">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px; flex-wrap:wrap; gap:8px;">
        <h3>Recent Completed Invoices</h3>
        <button class="btn-secondary" onclick="exportSalesCsv()">📄 Export CSV</button>
      </div>
      <div class="table-wrapper">
        <table>
          <thead><tr><th>Invoice</th><th>Date & Time</th><th>Customer</th><th>Payment</th><th>Amount</th><th>Receipt</th></tr></thead>
          <tbody>
            ${sales.map(s => `
              <tr>
                <td><strong>${s.invoiceNumber}</strong></td>
                <td>${new Date(s.date).toLocaleString()}</td>
                <td>${s.customerName || 'Walk-in'}</td>
                <td><span class="badge ${s.payMode==='UPI'?'badge-success':'badge-danger'}">${s.payMode}</span></td>
                <td><strong>₹${s.total.toFixed(2)}</strong></td>
                <td><button class="pill-btn" onclick="reprintInvoiceById(${s.id})">🧾 View / Print</button></td>
              </tr>
            `).join('') || '<tr><td colspan="6" style="text-align:center; color:var(--muted); padding:20px;">No completed sales yet.</td></tr>'}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

window.reprintInvoiceById = (id) => {
  const sale = StorageDB.getSales().find(s => s.id === id);
  if (sale) openReceiptPreview(sale, false);
};

window.exportSalesCsv = () => {
  const sales = StorageDB.getSales();
  if (sales.length === 0) return showToast('No sales records to export', 'error');
  const rows = [['Invoice', 'Date', 'Customer', 'PaymentMode', 'Total']];
  sales.forEach(s => rows.push([s.invoiceNumber, s.date, `"${(s.customerName||'').replace(/"/g,'""')}"`, s.payMode, s.total.toFixed(2)]));
  const csv = rows.map(r => r.join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `BalajiSugandhalay_Sales_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  showToast('Sales CSV downloaded', 'success');
};

// UDHAAR PASSBOOK & MONTHLY REFILL REMINDERS VIEW
function renderCustomers() {
  const custs = StorageDB.getCustomers();
  const totalDue = custs.reduce((s, c) => s + (c.balance || 0), 0);

  document.getElementById('view-container').innerHTML = `
    <div class="card">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px; flex-wrap:wrap; gap:10px;">
        <div>
          <h2>Udhaar Passbook & Monthly Pooja Refills</h2>
          <p class="text-muted">Total Pending Udhaar: <strong style="color:var(--danger);">₹${totalDue.toFixed(2)}</strong></p>
        </div>
        <button class="btn-primary" style="width:auto; padding:9px 16px;" onclick="addManualUdhaar()">+ Add Customer Entry</button>
      </div>
      <div class="table-wrapper">
        <table>
          <thead><tr><th>Customer Name</th><th>Outstanding Balance</th><th>Actions</th></tr></thead>
          <tbody>
            ${custs.map(c => `
              <tr>
                <td><strong>${c.name}</strong></td>
                <td style="color:var(--danger); font-weight:700;">₹${c.balance.toFixed(2)}</td>
                <td style="white-space:nowrap;">
                  <button class="pill-btn" onclick="recordPartialPayment(${c.id})">💵 Settle</button>
                  <button class="pill-btn" onclick="shareWhatsAppReminder('${c.name.replace(/'/g, '')}', ${c.balance})">📲 Due Alert</button>
                  <button class="pill-btn" onclick="shareRefillReminder('${c.name.replace(/'/g, '')}')">🪔 Refill Msg</button>
                </td>
              </tr>
            `).join('') || '<tr><td colspan="3" style="text-align:center; color:var(--muted); padding:20px;">No customer accounts yet. Add regular customers for Udhaar or monthly refill alerts.</td></tr>'}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

window.addManualUdhaar = () => {
  const name = prompt('Customer Name & Phone:');
  if (!name || !name.trim()) return;
  const amt = parseFloat(prompt('Pending Udhaar Amount (₹, enter 0 if adding for monthly refills only):') || '0');
  const custs = StorageDB.getCustomers();
  custs.push({ id: Date.now(), name: name.trim(), balance: Math.max(0, amt), lastPurchase: new Date().toISOString() });
  StorageDB.saveCustomers(custs);
  renderCustomers();
  showToast('Customer added to passbook', 'success');
};

window.recordPartialPayment = (id) => {
  const custs = StorageDB.getCustomers();
  const c = custs.find(item => item.id === id);
  if (!c) return;
  const paid = parseFloat(prompt(`Enter amount received from ${c.name} (Pending: ₹${c.balance.toFixed(2)}):`, c.balance));
  if (isNaN(paid) || paid <= 0) return;
  if (paid >= c.balance) {
    c.balance = 0;
    StorageDB.saveCustomers(custs);
    showToast(`Balance cleared for ${c.name}`, 'success');
  } else {
    c.balance -= paid;
    StorageDB.saveCustomers(custs);
    showToast(`₹${paid.toFixed(2)} recorded. Remaining: ₹${c.balance.toFixed(2)}`, 'success');
  }
  renderCustomers();
};

window.shareWhatsAppReminder = (name, balance) => {
  const msg = encodeURIComponent(`Namaste ${name}, gentle reminder from Balaji Sugandhalay regarding your pending store balance of ₹${balance.toFixed(2)}. ॥ श्री बालाजी प्रसन्न ॥ Dhanyawad!`);
  window.open(`https://wa.me/?text=${msg}`, '_blank');
};

window.shareRefillReminder = (name) => {
  const msg = encodeURIComponent(`Namaste ${name}! ॥ श्री बालाजी प्रसन्न ॥ It's time for your monthly pooja samagri refill (Agarbatti, Dhoop, Camphor & Ghee Wicks) at Balaji Sugandhalay. Reply with your list for ready packing!`);
  window.open(`https://wa.me/?text=${msg}`, '_blank');
};

// SETTINGS & BACKUP VIEW
function renderBackup() {
  const settings = StorageDB.getSettings();
  document.getElementById('view-container').innerHTML = `
    <div class="card">
      <h2 style="margin-bottom:12px;">🏪 Store & Thermal Receipt Settings</h2>
      <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap:12px; margin-bottom:14px;">
        <div>
          <label class="field-label">Shop Name (Receipt Header)</label>
          <input type="text" id="set-shop-name" class="search-input" style="width:100%;" value="${settings.shopName || 'BALAJI SUGANDHALAY'}">
        </div>
        <div>
          <label class="field-label">Merchant UPI ID (QR & Receipt)</label>
          <input type="text" id="set-upi-id" class="search-input" style="width:100%;" value="${settings.upiId || 'balajisugandhalay@upi'}">
        </div>
        <div>
          <label class="field-label">Phone Number</label>
          <input type="text" id="set-phone" class="search-input" style="width:100%;" value="${settings.phone || ''}" placeholder="+91...">
        </div>
        <div>
          <label class="field-label">GSTIN (Optional)</label>
          <input type="text" id="set-gstin" class="search-input" style="width:100%;" value="${settings.gstin || ''}" placeholder="27AAAAA0000A1Z5">
        </div>
        <div>
          <label class="field-label">Shop Address</label>
          <input type="text" id="set-address" class="search-input" style="width:100%;" value="${settings.address || ''}" placeholder="Main Market...">
        </div>
        <div>
          <label class="field-label">Receipt Footer Message</label>
          <input type="text" id="set-footer" class="search-input" style="width:100%;" value="${settings.footerNote || '॥ श्री बालाजी प्रसन्न ॥ Thank You! Visit Again'}">
        </div>
      </div>
      <button class="btn-primary" onclick="saveStoreSettings()">Save Store & Receipt Settings</button>
    </div>

    <div class="card">
      <h2>💾 Backup & Restore IndexedDB Database</h2>
      <p style="margin:8px 0 16px; color:var(--muted);">Export your products, custom photos, Pooja Kits, invoices, and Udhaar ledger as a JSON file, or restore from a previous backup.</p>
      <div style="display:flex; gap:10px; flex-wrap:wrap;">
        <button class="btn-primary" onclick="downloadBackup()">⬇️ Download JSON Backup</button>
        <label class="btn-secondary" style="display:inline-flex; align-items:center;">
          ⬆️ Restore JSON Backup
          <input type="file" accept=".json" style="display:none;" onchange="restoreBackup(this)">
        </label>
      </div>
    </div>
  `;
}

window.saveStoreSettings = () => {
  StorageDB.saveSettings({
    shopName: document.getElementById('set-shop-name').value.trim() || 'BALAJI SUGANDHALAY',
    tagline: 'Pooja Samagri • Attar • Agarbatti',
    upiId: document.getElementById('set-upi-id').value.trim() || 'balajisugandhalay@upi',
    phone: document.getElementById('set-phone').value.trim(),
    gstin: document.getElementById('set-gstin').value.trim(),
    address: document.getElementById('set-address').value.trim(),
    footerNote: document.getElementById('set-footer').value.trim() || '॥ श्री बालाजी प्रसन्न ॥ Thank You! Visit Again'
  });
  showToast('Store & Receipt settings saved!', 'success');
};

window.downloadBackup = () => {
  const data = {
    products: StorageDB.getProducts(),
    kits: StorageDB.getKits(),
    sales: StorageDB.getSales(),
    customers: StorageDB.getCustomers(),
    settings: StorageDB.getSettings()
  };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `BalajiSugandhalay_Backup_${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  showToast('Backup file downloaded', 'success');
};

window.restoreBackup = (inputEl) => {
  if (!inputEl.files || !inputEl.files[0]) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const parsed = JSON.parse(e.target.result);
      if (parsed.products) StorageDB.saveProducts(parsed.products);
      if (parsed.kits) StorageDB.saveKits(parsed.kits);
      if (parsed.sales) StorageDB.saveSales(parsed.sales);
      if (parsed.customers) StorageDB.saveCustomers(parsed.customers);
      if (parsed.settings) StorageDB.saveSettings(parsed.settings);
      showToast('IndexedDB database restored successfully!', 'success');
      renderBackup();
    } catch (err) {
      showToast('Invalid backup JSON file', 'error');
    }
  };
  reader.readAsText(inputEl.files[0]);
};