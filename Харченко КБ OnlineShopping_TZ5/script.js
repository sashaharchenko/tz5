import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth,
  GoogleAuthProvider,
  GithubAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

const firebaseConfig = {
  apiKey: "AIzaSyDsWvxP1MXnoe1BRCepJmeEHV-PhtT1Am8",
  authDomain: "ooptz-adc62.firebaseapp.com",
  projectId: "ooptz-adc62",
  storageBucket: "ooptz-adc62.firebasestorage.app",
  messagingSenderId: "421022945135",
  appId: "1:421022945135:web:42c4b05c677541f0c5229a",
  measurementId: "G-7CZCJZB56X"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();
const githubProvider = new GithubAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });


let products = [];
let categories = [];
let nextProductId = 10;
let catalogLoadError = "";

function isPositiveInt(value) {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

function normalizeCatalog(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  if (!Array.isArray(raw.products) || !Array.isArray(raw.categories)) return null;
  const seenIds = {};
  const products = [];
  for (let i = 0; i < raw.products.length; i++) {
    const item = raw.products[i];
    if (!item || typeof item !== "object") return null;
    const id = Number(item.id);
    const name = typeof item.name === "string" ? item.name.trim() : "";
    const category = typeof item.category === "string" ? item.category.trim() : "";
    const price = Number(item.price);
    if (!isPositiveInt(id) || seenIds[id] || name.length < 2 || category.length < 2) return null;
    if (!isPositiveInt(price)) return null;
    seenIds[id] = true;
    products.push({ id: id, name: name, category: category, price: price, isArchived: item.isArchived === true });
  }
  const cats = [];
  for (let i = 0; i < raw.categories.length; i++) {
    const name = typeof raw.categories[i] === "string" ? raw.categories[i].trim() : "";
    if (name.length < 2) return null;
    if (cats.some(function (x) { return x.toLowerCase() === name.toLowerCase(); })) return null;
    cats.push(name);
  }
  for (let i = 0; i < products.length; i++) {
    if (!cats.some(function (x) { return x === products[i].category; })) return null;
  }
  const nextId = Number(raw.nextProductId);
  if (!isPositiveInt(nextId)) return null;
  let maxId = 0;
  for (let i = 0; i < products.length; i++) if (products[i].id > maxId) maxId = products[i].id;
  if (nextId <= maxId) return null;
  return { products: products, categories: cats, nextProductId: nextId };
}

function loadCatalogFromStorage() {
  const raw = loadFromStorage(STORAGE_KEYS.catalog, null);
  if (!raw.ok) return { status: "error", message: "Каталог в localStorage повреждён. Сохранённые данные не перезаписаны." };
  if (raw.missing) return { status: "missing" };
  const normalized = normalizeCatalog(raw.value);
  if (!normalized) return { status: "error", message: "Каталог в localStorage повреждён. Сохранённые данные не перезаписаны." };
  return { status: "ok", value: normalized };
}

async function loadProducts() {
  const stored = loadCatalogFromStorage();
  if (stored.status === "ok") {
    products = stored.value.products;
    categories = stored.value.categories;
    nextProductId = stored.value.nextProductId;
    catalogLoadError = "";
    return "storage";
  }
  if (stored.status === "error") {
    products = [];
    categories = [];
    catalogLoadError = stored.message;
    return "error";
  }
  try {
    const response = await fetch("products.json", { cache: "no-store" });
    if (!response.ok) throw new Error("no json");
    const parsed = normalizeCatalog(await response.json());
    if (!parsed) throw new Error("bad json");
    if (!saveToStorage(STORAGE_KEYS.catalog, parsed)) {
      products = [];
      categories = [];
      catalogLoadError = "Не удалось сохранить начальный каталог в localStorage.";
      return "error";
    }
    products = parsed.products;
    categories = parsed.categories;
    nextProductId = parsed.nextProductId;
    catalogLoadError = "";
    return "json";
  } catch (error) {
    products = [];
    categories = [];
    catalogLoadError = "Не удалось загрузить каталог из products.json. Проверьте запуск через локальный HTTP-сервер.";
    return "error";
  }
}


const STORAGE_KEYS = {
  profile: "os_profile",
  cart: "os_cart",
  orders: "os_orders",
  bank: "os_bank",
  catalog: "os_catalog",
  orderAdmin: "os_order_admin"
};

const BANK_INITIAL_DEBIT = 10000;
const BANK_CREDIT_LIMIT = 30000;
const BANK_INTEREST_RATE = 0.10;

const productList = document.querySelector("#product-list");
const counter = document.querySelector("#counter");
const categoryButtons = document.querySelectorAll(".category-button");
const sortAscButton = document.querySelector("#sort-asc");
const sortDescButton = document.querySelector("#sort-desc");

const searchInput = document.querySelector("#search-input");
const searchButton = document.querySelector("#search-button");
const minPriceInput = document.querySelector("#min-price");
const maxPriceInput = document.querySelector("#max-price");
const applyPriceButton = document.querySelector("#apply-price");
const resetButton = document.querySelector("#reset-filters");
const messageBox = document.querySelector("#message");

const idInput = document.querySelector("#product-id-input");
const showProductButton = document.querySelector("#show-product");
const productDetails = document.querySelector("#product-details");
const addToCartButton = document.querySelector("#add-to-cart");

const cartList = document.querySelector("#cart-list");
const cartPositions = document.querySelector("#cart-positions");
const cartUnits = document.querySelector("#cart-units");
const cartTotal = document.querySelector("#cart-total");
const clearCartButton = document.querySelector("#clear-cart");

const loginGoogleButton = document.querySelector("#login-google");
const loginGithubButton = document.querySelector("#login-github");
const logoutButton = document.querySelector("#logout-button");
const authMessage = document.querySelector("#auth-message");
const authBadge = document.querySelector("#auth-badge");
const profileName = document.querySelector("#profile-name");
const profileEmail = document.querySelector("#profile-email");
const profileStatus = document.querySelector("#profile-status");

const checkoutForm = document.querySelector("#checkout-form");
const orderNameInput = document.querySelector("#order-name");
const orderAddressInput = document.querySelector("#order-address");
const orderCommentInput = document.querySelector("#order-comment");
const checkoutMessage = document.querySelector("#checkout-message");
const previewUser = document.querySelector("#preview-user");
const previewCount = document.querySelector("#preview-count");
const previewTotal = document.querySelector("#preview-total");

const ordersList = document.querySelector("#orders-list");
const ordersCount = document.querySelector("#orders-count");

const bankGuestNote = document.querySelector("#bank-guest-note");
const debitBalanceEl = document.querySelector("#debit-balance");
const creditLimitEl = document.querySelector("#credit-limit");
const creditDebtEl = document.querySelector("#credit-debt");
const creditAvailableEl = document.querySelector("#credit-available");
const topupForm = document.querySelector("#debit-topup-form");
const topupAmountInput = document.querySelector("#topup-amount");
const topupMessage = document.querySelector("#topup-message");
const creditToDebitForm = document.querySelector("#credit-to-debit-form");
const creditToDebitAmountInput = document.querySelector("#credit-to-debit-amount");
const creditToDebitMessage = document.querySelector("#credit-to-debit-message");
const debitToCreditForm = document.querySelector("#debit-to-credit-form");
const debitToCreditAmountInput = document.querySelector("#debit-to-credit-amount");
const debitToCreditMessage = document.querySelector("#debit-to-credit-message");
const transactionsList = document.querySelector("#transactions-list");
const transactionsCount = document.querySelector("#transactions-count");

const categoryButtonsBox = document.querySelector("#category-buttons");
const adminToggleButton = document.querySelector("#admin-toggle");
const adminPanel = document.querySelector("#admin-panel");
const adminProductForm = document.querySelector("#admin-product-form");
const adminProductEditId = document.querySelector("#admin-product-edit-id");
const adminProductName = document.querySelector("#admin-product-name");
const adminProductCategory = document.querySelector("#admin-product-category");
const adminProductPrice = document.querySelector("#admin-product-price");
const adminProductMessage = document.querySelector("#admin-product-message");
const adminProductTable = document.querySelector("#admin-product-table");
const adminProductCount = document.querySelector("#admin-product-count");
const adminCategoryForm = document.querySelector("#admin-category-form");
const adminCategoryName = document.querySelector("#admin-category-name");
const adminCategoryMessage = document.querySelector("#admin-category-message");
const adminCategoryList = document.querySelector("#admin-category-list");
const adminOrderTable = document.querySelector("#admin-order-table");
const adminPaymentFilter = document.querySelector("#admin-payment-filter");
const adminFulfillmentFilter = document.querySelector("#admin-status-filter");
const analyticsActive = document.querySelector("#analytics-active");
const analyticsArchived = document.querySelector("#analytics-archived");
const analyticsOrders = document.querySelector("#analytics-orders");
const analyticsPaid = document.querySelector("#analytics-paid");
const analyticsUnpaid = document.querySelector("#analytics-unpaid");
const analyticsRevenue = document.querySelector("#analytics-revenue");
const analyticsAverage = document.querySelector("#analytics-average");
const analyticsUnits = document.querySelector("#analytics-units");
const analyticsRating = document.querySelector("#analytics-rating");
const analyticsMessage = document.querySelector("#analytics-message");

let selectedCategory = "Все товары";
let sortDirection = "";
let searchText = "";
let minPrice = null;
let maxPrice = null;
let selectedProductId = 0;

let cart = [];
let orders = [];
let profile = {
  uid: "",
  name: "",
  email: "",
  photoURL: "",
  provider: "",
  isLoggedIn: false
};

let bankState = null;
let bankLoadError = "";
let isAdmin = false;
let orderFulfillment = [];
let ordersLoadError = "";


function money(value) {
  return Number(value).toLocaleString("ru-RU") + " ₽";
}

function showMessage(text, type) {
  messageBox.textContent = text;
  messageBox.className = "message message-" + type;
}

function clearMessage() {
  messageBox.textContent = "";
  messageBox.className = "message";
}

function showFormMessage(element, text, type) {
  if (!element) return;
  element.textContent = text;
  element.className = "form-message form-message-" + type;
}

function clearFormMessage(element) {
  if (!element) return;
  element.textContent = "";
  element.className = "form-message";
}

function normalizeEmail(value) {
  return String(value || "").trim().toLowerCase();
}

function isValidEmail(value) {
  const email = String(value || "").trim();
  if (email === "") return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function safeInteger(value) {
  return typeof value === "number" && Number.isSafeInteger(value);
}

function getCurrentOwnerKey() {
  if (!profile.isLoggedIn) return "";
  return profile.uid || normalizeEmail(profile.email);
}

function formatDateTime(isoString) {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return String(isoString || "");
  return date.toLocaleString("ru-RU");
}

function saveToStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (error) {
    console.error("localStorage save error:", key, error);
    const isQuota = error && (error.name === "QuotaExceededError" || error.code === 22);
    const reason = isQuota
      ? "хранилище переполнено"
      : "хранилище недоступно (проверьте настройки браузера/режим инкогнито)";
    showMessage("Не удалось сохранить данные (" + key + "): " + reason + ".", "error");
    return false;
  }
}

function loadFromStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return { ok: true, value: fallback, missing: true };
    const parsed = JSON.parse(raw);
    return { ok: true, value: parsed, missing: false };
  } catch (error) {
    return { ok: false, value: fallback, missing: false, error: error };
  }
}


function findProduct(id) {
  for (let i = 0; i < products.length; i++) {
    if (products[i].id === id) return products[i];
  }
  return null;
}

function getCartTotals() {
  let units = 0;
  let sum = 0;
  for (let i = 0; i < cart.length; i++) {
    const item = cart[i];
    const product = findProduct(item.productId);
    if (product === null) continue;
    units += item.quantity;
    sum += product.price * item.quantity;
  }
  return { positions: cart.length, units: units, sum: sum };
}

function sanitizeProfile(data) {
  if (!isPlainObject(data)) {
    return { uid: "", name: "", email: "", photoURL: "", provider: "", isLoggedIn: false };
  }
  const uid = typeof data.uid === "string" ? data.uid : "";
  const name = typeof data.name === "string" ? data.name.trim() : "";
  const email = typeof data.email === "string" ? normalizeEmail(data.email) : "";
  const photoURL = typeof data.photoURL === "string" ? data.photoURL : "";
  const provider = typeof data.provider === "string" ? data.provider : "";
  const isLoggedIn = data.isLoggedIn === true && uid !== "";
  return {
    uid: isLoggedIn ? uid : "",
    name: isLoggedIn ? (name || "Пользователь") : "",
    email: isLoggedIn ? email : "",
    photoURL: isLoggedIn ? photoURL : "",
    provider: isLoggedIn ? provider : "",
    isLoggedIn: isLoggedIn
  };
}

function sanitizeCart(data) {
  if (!Array.isArray(data)) return [];
  const result = [];
  for (let i = 0; i < data.length; i++) {
    const item = data[i];
    if (!isPlainObject(item)) continue;
    const productId = Number(item.productId);
    const quantity = Number(item.quantity);
    const product = findProduct(productId);
    if (product === null || !Number.isInteger(quantity) || quantity <= 0) continue;
    const existingIndex = result.findIndex(function (x) { return x.productId === productId; });
    if (existingIndex === -1) {
      result.push({ productId: productId, quantity: quantity });
    } else {
      result[existingIndex].quantity += quantity;
    }
  }
  return result;
}

function sanitizeOrderItems(data) {
  const result = [];
  if (!Array.isArray(data)) return result;
  for (let i = 0; i < data.length; i++) {
    const item = data[i];
    if (!isPlainObject(item)) continue;
    const productId = Number(item.productId);
    const name = typeof item.name === "string" ? item.name : "";
    const price = Number(item.price);
    const quantity = Number(item.quantity);
    if (!Number.isInteger(productId) || name === "" || !Number.isFinite(price) || price < 0 || !Number.isInteger(quantity) || quantity <= 0) {
      continue;
    }
    result.push({ productId: productId, name: name, price: price, quantity: quantity });
  }
  return result;
}

function sanitizeOrders(data) {
  if (!Array.isArray(data)) return [];
  const result = [];
  for (let i = 0; i < data.length; i++) {
    const order = data[i];
    if (!isPlainObject(order)) continue;

    const id = Number(order.id);
    const createdAt = typeof order.createdAt === "string" ? order.createdAt : "";
    const userEmail = typeof order.userEmail === "string" ? normalizeEmail(order.userEmail) : "";
    const userId = typeof order.userId === "string" ? order.userId : "";
    const userName = typeof order.userName === "string" ? order.userName : "";
    const userAddress = typeof order.userAddress === "string" ? order.userAddress : "";
    const comment = typeof order.comment === "string" ? order.comment : "";
    const paymentMethod = order.paymentMethod === "Debit" || order.paymentMethod === "Credit" ? order.paymentMethod : "";
    const status = typeof order.status === "string" && order.status !== "" ? order.status : "DEMO_CREATED";
    const items = sanitizeOrderItems(order.items);
    const total = Number(order.total);

    const hasIdentity = userId !== "" || isValidEmail(userEmail);
    if (!Number.isInteger(id) || id <= 0 || createdAt === "" || !hasIdentity || paymentMethod === "" || items.length === 0 || !Number.isFinite(total) || total <= 0) {
      continue;
    }

    result.push({
      id: id,
      createdAt: createdAt,
      userId: userId,
      userName: userName,
      userEmail: userEmail,
      userAddress: userAddress,
      comment: comment,
      items: items,
      total: total,
      paymentMethod: paymentMethod,
      status: status
    });
  }
  return result;
}

function loadState() {
  const profileRaw = loadFromStorage(STORAGE_KEYS.profile, { uid: "", name: "", email: "", photoURL: "", provider: "", isLoggedIn: false });
  profile = sanitizeProfile(profileRaw.ok ? profileRaw.value : {});

  const cartRaw = loadFromStorage(STORAGE_KEYS.cart, []);
  cart = sanitizeCart(cartRaw.ok ? cartRaw.value : []);

  const ordersRaw = loadFromStorage(STORAGE_KEYS.orders, []);
  ordersLoadError = ordersRaw.ok && Array.isArray(ordersRaw.value) ? "" : "История заказов повреждена. Сохранённые данные не перезаписаны.";
  orders = sanitizeOrders(ordersRaw.ok && Array.isArray(ordersRaw.value) ? ordersRaw.value : []);
}

function saveProfile() { return saveToStorage(STORAGE_KEYS.profile, profile); }
function saveCart() { return saveToStorage(STORAGE_KEYS.cart, cart); }
function saveOrders() { return saveToStorage(STORAGE_KEYS.orders, orders); }

function cloneCatalog() {
  return {
    products: products.map(function (p) { return Object.assign({}, p); }),
    categories: categories.slice(),
    nextProductId: nextProductId
  };
}

function commitCatalog(next) {
  if (!saveToStorage(STORAGE_KEYS.catalog, next)) return false;
  products = next.products;
  categories = next.categories;
  nextProductId = next.nextProductId;
  catalogLoadError = "";
  renderCatalogFilterButtons();
  renderProducts();
  renderCart();
  renderDetails();
  renderAdminAll();
  return true;
}

function normalizeFulfillment(raw) {
  if (!Array.isArray(raw)) return [];
  const result = [];
  const seen = {};
  const allowed = ["NEW", "PROCESSING", "SHIPPED", "COMPLETED"];
  for (let i = 0; i < raw.length; i++) {
    const item = raw[i];
    if (!item || typeof item !== "object") continue;
    const orderId = Number(item.orderId);
    const status = item.fulfillmentStatus;
    if (!isPositiveInt(orderId) || allowed.indexOf(status) === -1 || seen[orderId]) continue;
    seen[orderId] = true;
    result.push({ orderId: orderId, fulfillmentStatus: status });
  }
  return result;
}

function loadAdminState() {
  const raw = loadFromStorage(STORAGE_KEYS.orderAdmin, []);
  orderFulfillment = raw.ok ? normalizeFulfillment(raw.value) : [];
}

function getFulfillmentStatus(orderId) {
  for (let i = 0; i < orderFulfillment.length; i++) {
    if (orderFulfillment[i].orderId === orderId) return orderFulfillment[i].fulfillmentStatus;
  }
  return "NEW";
}

function getNextFulfillmentStatus(status, paid) {
  if (status === "NEW") return paid ? "PROCESSING" : null;
  if (status === "PROCESSING") return "SHIPPED";
  if (status === "SHIPPED") return "COMPLETED";
  return null;
}

function commitFulfillment(orderId, status) {
  const next = orderFulfillment.filter(function (item) { return item.orderId !== orderId; });
  next.push({ orderId: orderId, fulfillmentStatus: status });
  if (!saveToStorage(STORAGE_KEYS.orderAdmin, next)) return false;
  orderFulfillment = next;
  return true;
}


function getBankStorageKey(ownerKey) {
  return STORAGE_KEYS.bank + "_" + ownerKey;
}

function createInitialBankState(ownerKey) {
  return {
    version: 1,
    ownerKey: ownerKey,
    userEmail: normalizeEmail(profile.email),
    userId: profile.uid || "",
    debitBalance: BANK_INITIAL_DEBIT,
    creditLimit: BANK_CREDIT_LIMIT,
    creditDebt: 0,
    transactions: []
  };
}

function sanitizeTransaction(tx) {
  if (!isPlainObject(tx)) return null;
  const id = Number(tx.id);
  const createdAt = typeof tx.createdAt === "string" ? tx.createdAt : "";
  const type = typeof tx.type === "string" ? tx.type : "";
  const amount = Number(tx.amount);
  const interest = Number(tx.interest);
  const orderId = tx.orderId === null || tx.orderId === undefined ? null : Number(tx.orderId);
  const debitAfter = Number(tx.debitAfter);
  const debtAfter = Number(tx.debtAfter);

  const allowed = ["TOP_UP", "CREDIT_TO_DEBIT", "DEBIT_TO_CREDIT", "PAYMENT_DEBIT", "PAYMENT_CREDIT"];
  if (!Number.isInteger(id) || id <= 0) return null;
  if (!createdAt) return null;
  if (allowed.indexOf(type) === -1) return null;
  if (!safeInteger(amount) || amount <= 0) return null;
  if (!safeInteger(interest) || interest < 0) return null;
  if (!(orderId === null || (Number.isInteger(orderId) && orderId > 0))) return null;
  if (!safeInteger(debitAfter) || debitAfter < 0) return null;
  if (!safeInteger(debtAfter) || debtAfter < 0 || debtAfter > BANK_CREDIT_LIMIT) return null;

  return {
    id: id,
    createdAt: createdAt,
    type: type,
    amount: amount,
    interest: interest,
    orderId: orderId,
    debitAfter: debitAfter,
    debtAfter: debtAfter
  };
}

function sanitizeBankState(data, ownerKey) {
  if (!isPlainObject(data)) return null;
  const userEmail = typeof data.userEmail === "string" ? normalizeEmail(data.userEmail) : "";
  const userId = typeof data.userId === "string" ? data.userId : "";
  const debitBalance = Number(data.debitBalance);
  const creditLimit = Number(data.creditLimit);
  const creditDebt = Number(data.creditDebt);
  const transactionsRaw = Array.isArray(data.transactions) ? data.transactions : null;

  if (transactionsRaw === null) return null;
  if (!safeInteger(debitBalance) || debitBalance < 0) return null;
  if (creditLimit !== BANK_CREDIT_LIMIT) return null;
  if (!safeInteger(creditDebt) || creditDebt < 0 || creditDebt > BANK_CREDIT_LIMIT) return null;

  const transactions = [];
  for (let i = 0; i < transactionsRaw.length; i++) {
    const tx = sanitizeTransaction(transactionsRaw[i]);
    if (tx) transactions.push(tx);
  }

  return {
    version: 1,
    ownerKey: ownerKey,
    userEmail: userEmail || normalizeEmail(profile.email),
    userId: userId || profile.uid || "",
    debitBalance: debitBalance,
    creditLimit: BANK_CREDIT_LIMIT,
    creditDebt: creditDebt,
    transactions: transactions
  };
}

function loadBankStateForCurrentUser() {
  bankLoadError = "";
  const ownerKey = getCurrentOwnerKey();
  if (!ownerKey) {
    bankState = null;
    return;
  }

  const key = getBankStorageKey(ownerKey);
  const raw = loadFromStorage(key, null);

  if (!raw.ok) {
    bankLoadError = "Не удалось прочитать банковские данные из localStorage. Сохранённые данные не перезаписаны.";
    bankState = null;
    return;
  }

  if (raw.missing || raw.value === null) {
    bankState = createInitialBankState(ownerKey);
    const saved = saveToStorage(key, bankState);
    if (!saved) {
      bankLoadError = "Не удалось сохранить начальное состояние банковских счетов.";
    }
    return;
  }

  const sanitized = sanitizeBankState(raw.value, ownerKey);
  if (!sanitized) {
    bankLoadError = "Данные банковского счёта повреждены. Чтобы не потерять информацию, состояние не было сброшено. Очистите ключ " + key + " в localStorage только если готовы начать заново.";
    bankState = null;
    return;
  }

  sanitized.userEmail = normalizeEmail(profile.email) || sanitized.userEmail;
  sanitized.userId = profile.uid || sanitized.userId;
  bankState = sanitized;
}

function persistBankState() {
  if (!bankState) return false;
  const ownerKey = getCurrentOwnerKey();
  if (!ownerKey) return false;
  const key = getBankStorageKey(ownerKey);
  return saveToStorage(key, bankState);
}

function ensureBankReady() {
  if (!profile.isLoggedIn) {
    showMessage("Сначала войдите в аккаунт, чтобы пользоваться банком.", "error");
    return false;
  }
  if (bankLoadError) {
    showMessage(bankLoadError, "error");
    return false;
  }
  if (!bankState) {
    loadBankStateForCurrentUser();
  }
  if (!bankState) {
    showMessage("Банковское состояние недоступно.", "error");
    return false;
  }
  return true;
}

function getCreditAvailable() {
  if (!bankState) return BANK_CREDIT_LIMIT;
  return bankState.creditLimit - bankState.creditDebt;
}

function getNextTransactionId() {
  if (!bankState || !Array.isArray(bankState.transactions)) return 1;
  let maxId = 0;
  for (let i = 0; i < bankState.transactions.length; i++) {
    const id = Number(bankState.transactions[i].id);
    if (Number.isInteger(id) && id > maxId) maxId = id;
  }
  return maxId + 1;
}

function parseAmountInput(rawValue) {
  const text = String(rawValue || "").trim();
  if (text === "") {
    return { ok: false, error: "Введите сумму." };
  }
  if (!/^[0-9]+$/.test(text)) {
    return { ok: false, error: "Сумма должна быть целым положительным числом в рублях (без пробелов, дробей и символов)." };
  }
  const num = Number(text);
  if (!Number.isSafeInteger(num)) {
    return { ok: false, error: "Сумма слишком большая или небезопасная для расчёта." };
  }
  if (num <= 0) {
    return { ok: false, error: "Сумма должна быть больше нуля." };
  }
  return { ok: true, value: num };
}

function createTransaction(type, amount, interest, orderId, debitAfter, debtAfter) {
  return {
    id: getNextTransactionId(),
    createdAt: new Date().toISOString(),
    type: type,
    amount: amount,
    interest: interest,
    orderId: orderId === undefined ? null : orderId,
    debitAfter: debitAfter,
    debtAfter: debtAfter
  };
}

function commitBankOperation(newState, transaction) {
  if (!safeInteger(newState.debitBalance) || newState.debitBalance < 0) {
    return { ok: false, error: "Операция отклонена: баланс дебета не может быть отрицательным." };
  }
  if (!safeInteger(newState.creditDebt) || newState.creditDebt < 0) {
    return { ok: false, error: "Операция отклонена: задолженность не может быть отрицательной." };
  }
  if (newState.creditDebt > BANK_CREDIT_LIMIT) {
    return { ok: false, error: "Операция отклонена: задолженность не может превышать кредитный лимит." };
  }
  if (transaction) {
    newState.transactions.push(transaction);
  }
  bankState = newState;
  const saved = persistBankState();
  if (!saved) {
    loadBankStateForCurrentUser();
    renderBank();
    renderTransactions();
    return { ok: false, error: "Не удалось сохранить операцию. Состояние перечитано из хранилища." };
  }
  renderBank();
  renderTransactions();
  renderOrders();
  renderAdminAll();
  return { ok: true };
}

function calculateCreditUsage(amount) {
  const interest = Math.round(amount * BANK_INTEREST_RATE);
  const totalDebtIncrease = amount + interest;
  return { amount: amount, interest: interest, totalDebtIncrease: totalDebtIncrease };
}


function handleTopUp(event) {
  event.preventDefault();
  clearFormMessage(topupMessage);
  if (!ensureBankReady()) return;

  const parsed = parseAmountInput(topupAmountInput.value);
  if (!parsed.ok) {
    showFormMessage(topupMessage, parsed.error, "error");
    return;
  }

  const amount = parsed.value;
  const newDebit = bankState.debitBalance + amount;
  if (!Number.isSafeInteger(newDebit)) {
    showFormMessage(topupMessage, "Сумма слишком большая: итоговый баланс выходит за безопасный диапазон.", "error");
    return;
  }

  const nextState = {
    version: 1,
    ownerKey: bankState.ownerKey,
    userEmail: bankState.userEmail,
    userId: bankState.userId,
    debitBalance: newDebit,
    creditLimit: BANK_CREDIT_LIMIT,
    creditDebt: bankState.creditDebt,
    transactions: bankState.transactions.slice()
  };
  const tx = createTransaction("TOP_UP", amount, 0, null, newDebit, nextState.creditDebt);
  const result = commitBankOperation(nextState, tx);
  if (!result.ok) {
    showFormMessage(topupMessage, result.error, "error");
    return;
  }

  topupAmountInput.value = "";
  showFormMessage(topupMessage, "Дебетовый счёт пополнен на " + money(amount) + ".", "success");
  showMessage("Пополнение выполнено.", "success");
}

function handleCreditToDebit(event) {
  event.preventDefault();
  clearFormMessage(creditToDebitMessage);
  if (!ensureBankReady()) return;

  const parsed = parseAmountInput(creditToDebitAmountInput.value);
  if (!parsed.ok) {
    showFormMessage(creditToDebitMessage, parsed.error, "error");
    return;
  }

  const amount = parsed.value;
  const usage = calculateCreditUsage(amount);
  const available = getCreditAvailable();

  if (usage.totalDebtIncrease > available) {
    showFormMessage(
      creditToDebitMessage,
      "Недостаточно доступного кредита. Нужно " + money(usage.totalDebtIncrease) + " (сумма " + money(amount) + " + проценты " + money(usage.interest) + "), доступно " + money(available) + ".",
      "error"
    );
    return;
  }

  const newDebit = bankState.debitBalance + amount;
  const newDebt = bankState.creditDebt + usage.totalDebtIncrease;
  if (!Number.isSafeInteger(newDebit) || !Number.isSafeInteger(newDebt)) {
    showFormMessage(creditToDebitMessage, "Операция отклонена: результат выходит за безопасный диапазон чисел.", "error");
    return;
  }

  const nextState = {
    version: 1,
    ownerKey: bankState.ownerKey,
    userEmail: bankState.userEmail,
    userId: bankState.userId,
    debitBalance: newDebit,
    creditLimit: BANK_CREDIT_LIMIT,
    creditDebt: newDebt,
    transactions: bankState.transactions.slice()
  };
  const tx = createTransaction("CREDIT_TO_DEBIT", amount, usage.interest, null, newDebit, newDebt);
  const result = commitBankOperation(nextState, tx);
  if (!result.ok) {
    showFormMessage(creditToDebitMessage, result.error, "error");
    return;
  }

  creditToDebitAmountInput.value = "";
  showFormMessage(
    creditToDebitMessage,
    "Перевод выполнен: +" + money(amount) + " на дебет. Долг увеличился на " + money(usage.totalDebtIncrease) + " (в том числе проценты " + money(usage.interest) + ").",
    "success"
  );
  showMessage("Перевод Credit → Debit выполнен.", "success");
}

function handleDebitToCredit(event) {
  event.preventDefault();
  clearFormMessage(debitToCreditMessage);
  if (!ensureBankReady()) return;

  const parsed = parseAmountInput(debitToCreditAmountInput.value);
  if (!parsed.ok) {
    showFormMessage(debitToCreditMessage, parsed.error, "error");
    return;
  }

  const amount = parsed.value;

  if (bankState.creditDebt === 0) {
    showFormMessage(debitToCreditMessage, "Кредитная задолженность уже равна нулю. Погашение недоступно.", "error");
    return;
  }
  if (amount > bankState.debitBalance) {
    showFormMessage(debitToCreditMessage, "Недостаточно средств на дебетовом счёте. Доступно: " + money(bankState.debitBalance) + ".", "error");
    return;
  }
  if (amount > bankState.creditDebt) {
    showFormMessage(debitToCreditMessage, "Сумма погашения больше текущей задолженности. Текущий долг: " + money(bankState.creditDebt) + ".", "error");
    return;
  }

  const newDebit = bankState.debitBalance - amount;
  const newDebt = bankState.creditDebt - amount;

  const nextState = {
    version: 1,
    ownerKey: bankState.ownerKey,
    userEmail: bankState.userEmail,
    userId: bankState.userId,
    debitBalance: newDebit,
    creditLimit: BANK_CREDIT_LIMIT,
    creditDebt: newDebt,
    transactions: bankState.transactions.slice()
  };
  const tx = createTransaction("DEBIT_TO_CREDIT", amount, 0, null, newDebit, newDebt);
  const result = commitBankOperation(nextState, tx);
  if (!result.ok) {
    showFormMessage(debitToCreditMessage, result.error, "error");
    return;
  }

  debitToCreditAmountInput.value = "";
  showFormMessage(debitToCreditMessage, "Задолженность погашена на " + money(amount) + ". Новые проценты не начислялись.", "success");
  showMessage("Погашение выполнено.", "success");
}

function hasSuccessfulPayment(orderId) {
  if (!bankState || !Array.isArray(bankState.transactions)) return false;
  for (let i = 0; i < bankState.transactions.length; i++) {
    const tx = bankState.transactions[i];
    if ((tx.type === "PAYMENT_DEBIT" || tx.type === "PAYMENT_CREDIT") && tx.orderId === orderId) {
      return true;
    }
  }
  return false;
}

function getOrderPaymentStatus(orderId) {
  return hasSuccessfulPayment(orderId) ? "DEMO_PAID" : "DEMO_CREATED";
}

function payOrder(orderId) {
  if (!ensureBankReady()) return;

  const order = orders.find(function (o) { return o.id === orderId; });
  if (!order) {
    showMessage("Заказ не найден.", "error");
    return;
  }

  const ownerKey = getCurrentOwnerKey();
  const sameUid = profile.uid && order.userId && order.userId === profile.uid;
  const sameEmail = !order.userId && profile.email && normalizeEmail(order.userEmail) === normalizeEmail(profile.email);
  if (!sameUid && !sameEmail) {
    showMessage("Этот заказ не принадлежит текущему профилю.", "error");
    return;
  }

  if (hasSuccessfulPayment(orderId)) {
    showMessage("Заказ №" + orderId + " уже оплачен. Повторное списание запрещено.", "error");
    renderOrders();
    renderBank();
    renderTransactions();
    return;
  }

  if (order.paymentMethod !== "Debit" && order.paymentMethod !== "Credit") {
    showMessage("У заказа указан недопустимый способ оплаты.", "error");
    return;
  }

  const total = Number(order.total);
  if (!Number.isSafeInteger(total) || total <= 0) {
    showMessage("Сумма заказа некорректна. Оплата отклонена.", "error");
    return;
  }

  let itemsSum = 0;
  for (let i = 0; i < order.items.length; i++) {
    const it = order.items[i];
    const price = Number(it.price);
    const qty = Number(it.quantity);
    if (!Number.isSafeInteger(price) || price < 0 || !Number.isInteger(qty) || qty <= 0) {
      showMessage("Данные заказа повреждены. Оплата отклонена.", "error");
      return;
    }
    itemsSum += price * qty;
  }
  if (itemsSum !== total) {
    showMessage("Сумма заказа не совпадает с составом. Оплата отклонена.", "error");
    return;
  }

  if (order.paymentMethod === "Debit") {
    if (bankState.debitBalance < total) {
      showMessage("Недостаточно средств на дебетовом счёте. Нужно " + money(total) + ", доступно " + money(bankState.debitBalance) + ". Заказ остаётся DEMO_CREATED.", "error");
      return;
    }
    const newDebit = bankState.debitBalance - total;
    const nextState = {
      version: 1,
      ownerKey: bankState.ownerKey,
      userEmail: bankState.userEmail,
      userId: bankState.userId,
      debitBalance: newDebit,
      creditLimit: BANK_CREDIT_LIMIT,
      creditDebt: bankState.creditDebt,
      transactions: bankState.transactions.slice()
    };
    const tx = createTransaction("PAYMENT_DEBIT", total, 0, orderId, newDebit, nextState.creditDebt);
    const result = commitBankOperation(nextState, tx);
    if (!result.ok) {
      showMessage(result.error, "error");
      return;
    }
    showMessage("Учебная оплата выполнена. Заказ №" + orderId + " оплачен с дебетового счёта.", "success");
    return;
  }

  const usage = calculateCreditUsage(total);
  const available = getCreditAvailable();
  if (usage.totalDebtIncrease > available) {
    showMessage(
      "Недостаточно доступного кредита для оплаты. Нужно " + money(usage.totalDebtIncrease) + " (сумма " + money(total) + " + проценты " + money(usage.interest) + "), доступно " + money(available) + ". Заказ остаётся DEMO_CREATED.",
      "error"
    );
    return;
  }

  const newDebt = bankState.creditDebt + usage.totalDebtIncrease;
  const nextState = {
    version: 1,
    ownerKey: bankState.ownerKey,
    userEmail: bankState.userEmail,
    userId: bankState.userId,
    debitBalance: bankState.debitBalance,
    creditLimit: BANK_CREDIT_LIMIT,
    creditDebt: newDebt,
    transactions: bankState.transactions.slice()
  };
  const tx = createTransaction("PAYMENT_CREDIT", total, usage.interest, orderId, nextState.debitBalance, newDebt);
  const result = commitBankOperation(nextState, tx);
  if (!result.ok) {
    showMessage(result.error, "error");
    return;
  }
  showMessage("Учебная оплата выполнена. Заказ №" + orderId + " оплачен кредитным счётом (проценты " + money(usage.interest) + ").", "success");
}


function renderDetails() {
  productDetails.textContent = "";
  if (selectedProductId === 0) {
    const text = document.createElement("p");
    text.className = "muted";
    text.textContent = "Товар не выбран. Введите ID или нажмите кнопку «Подробнее» в каталоге.";
    productDetails.appendChild(text);
    return;
  }
  const product = findProduct(selectedProductId);
  if (product === null) {
    const text = document.createElement("p");
    text.className = "muted";
    text.textContent = "Товар не найден.";
    productDetails.appendChild(text);
    return;
  }
  const title = document.createElement("h4");
  title.className = "detail-title";
  title.textContent = product.name;
  const idLine = document.createElement("p");
  idLine.className = "detail-line";
  idLine.textContent = "ID: " + product.id;
  const categoryLine = document.createElement("p");
  categoryLine.className = "detail-line";
  categoryLine.textContent = "Категория: " + product.category;
  const priceLine = document.createElement("p");
  priceLine.className = "detail-price";
  priceLine.textContent = money(product.price);
  productDetails.appendChild(title);
  productDetails.appendChild(idLine);
  productDetails.appendChild(categoryLine);
  productDetails.appendChild(priceLine);
  if (product.isArchived) {
    const archived = document.createElement("p");
    archived.className = "detail-archived";
    archived.textContent = "Товар в архиве: покупка недоступна.";
    productDetails.appendChild(archived);
  }
  addToCartButton.disabled = product.isArchived === true;
}

function clearChoice() {
  selectedProductId = 0;
  idInput.value = "";
  renderDetails();
}

function chooseProduct(idText) {
  const text = String(idText).trim();
  if (text === "") {
    showMessage("Введите ID товара.", "error");
    clearChoice();
    return;
  }
  const id = Number(text);
  const product = findProduct(id);
  if (product === null) {
    showMessage("Товар с ID " + text + " не найден. Выбор сброшен.", "error");
    clearChoice();
    return;
  }
  selectedProductId = id;
  idInput.value = String(id);
  renderDetails();
  showMessage("Выбран товар: " + product.name + ".", "info");
}


function categoryIcon(category) {
  const map = { "Электроника": "💻", "Одежда": "👟", "Дом": "🏠" };
  return map[category] || "🛍️";
}

function categorySlug(category) {
  const map = { "Электроника": "electronics", "Одежда": "clothes", "Дом": "home" };
  return map[category] || "default";
}
function getVisibleProducts() {
  const result = [];
  const search = searchText.toLowerCase();
  for (let i = 0; i < products.length; i++) {
    const product = products[i];
    if (product.isArchived) continue;
    if (selectedCategory !== "Все товары" && product.category !== selectedCategory) continue;
    if (search !== "" && !product.name.toLowerCase().includes(search)) continue;
    if (minPrice !== null && product.price < minPrice) continue;
    if (maxPrice !== null && product.price > maxPrice) continue;
    result.push(product);
  }
  if (sortDirection === "asc") {
    result.sort(function (a, b) { return a.price - b.price; });
  } else if (sortDirection === "desc") {
    result.sort(function (a, b) { return b.price - a.price; });
  }
  return result;
}

function renderCatalogFilterButtons() {
  if (!categoryButtonsBox) return;
  const allNames = ["Все товары"].concat(categories);
  if (allNames.indexOf(selectedCategory) === -1) selectedCategory = "Все товары";
  categoryButtonsBox.textContent = "";
  for (let i = 0; i < allNames.length; i++) {
    const button = document.createElement("button");
    button.className = "category-button" + (allNames[i] === selectedCategory ? " active" : "");
    button.type = "button";
    button.dataset.category = allNames[i];
    button.textContent = allNames[i];
    categoryButtonsBox.appendChild(button);
  }
}

function updateCategoryButtons() {
  if (!categoryButtonsBox) return;
  const buttons = categoryButtonsBox.querySelectorAll(".category-button");
  for (let i = 0; i < buttons.length; i++) {
    if (buttons[i].dataset.category === selectedCategory) buttons[i].classList.add("active");
    else buttons[i].classList.remove("active");
  }
}

function renderProducts() {
  const visibleProducts = getVisibleProducts();
  productList.textContent = "";

  if (visibleProducts.length === 0) {
    const empty = document.createElement("p");
    empty.className = "empty-state";
    empty.textContent = "По выбранным условиям товаров не найдено.";
    productList.appendChild(empty);
    counter.textContent = "Показано товаров: 0";
    return;
  }

  for (let i = 0; i < visibleProducts.length; i++) {
    const product = visibleProducts[i];
    const card = document.createElement("article");
    card.className = "product-card";
    if (product.id === selectedProductId) card.classList.add("selected");

    const thumb = document.createElement("div");
    thumb.className = "product-thumb thumb-" + categorySlug(product.category);
    const thumbIcon = document.createElement("span");
    thumbIcon.className = "product-thumb-icon";
    thumbIcon.textContent = categoryIcon(product.category);
    const thumbId = document.createElement("span");
    thumbId.className = "product-thumb-id";
    thumbId.textContent = "ID " + product.id;
    thumb.appendChild(thumbIcon);
    thumb.appendChild(thumbId);

    const body = document.createElement("div");
    body.className = "product-body";

    const price = document.createElement("p");
    price.className = "product-price";
    price.textContent = money(product.price);

    const title = document.createElement("h4");
    title.className = "product-title";
    title.textContent = product.name;

    const category = document.createElement("p");
    category.className = "product-category";
    category.textContent = product.category;

    const actions = document.createElement("div");
    actions.className = "card-actions";

    const cartButton = document.createElement("button");
    cartButton.className = "primary-button small-button add-cart-btn";
    cartButton.textContent = "В корзину";
    cartButton.addEventListener("click", function () { addProductToCart(product.id); });

    const detailsButton = document.createElement("button");
    detailsButton.className = "secondary-button small-button";
    detailsButton.textContent = "Подробнее";
    detailsButton.addEventListener("click", function () { chooseProduct(product.id); });

    actions.appendChild(cartButton);
    actions.appendChild(detailsButton);

    body.appendChild(price);
    body.appendChild(title);
    body.appendChild(category);
    body.appendChild(actions);

    card.appendChild(thumb);
    card.appendChild(body);
    productList.appendChild(card);
  }

  counter.textContent = "Показано товаров: " + visibleProducts.length;
}

function readPriceValue(input) {
  const text = input.value.trim();
  if (text === "") return { value: null, error: false };
  if (!/^\d+$/.test(text)) return { value: null, error: true };
  return { value: Number(text), error: false };
}

function applyFilters() {
  const minResult = readPriceValue(minPriceInput);
  const maxResult = readPriceValue(maxPriceInput);

  if (minResult.error || maxResult.error) {
    showMessage("Цена должна быть целым числом без пробелов и букв.", "error");
    return;
  }
  if (minResult.value !== null && maxResult.value !== null && minResult.value > maxResult.value) {
    showMessage("Минимальная цена не может быть больше максимальной.", "error");
    return;
  }

  minPrice = minResult.value;
  maxPrice = maxResult.value;
  searchText = searchInput.value.trim();
  renderProducts();

  if (getVisibleProducts().length === 0) {
    showMessage("Фильтры применены, но подходящих товаров нет.", "info");
  } else {
    showMessage("Фильтры применены.", "success");
  }
}

function resetFilters() {
  selectedCategory = "Все товары";
  sortDirection = "";
  searchText = "";
  minPrice = null;
  maxPrice = null;
  searchInput.value = "";
  minPriceInput.value = "";
  maxPriceInput.value = "";
  updateCategoryButtons();
  renderProducts();
  showMessage("Фильтры сброшены. Показаны все товары.", "info");
}

function addProductToCart(productId) {
  const product = findProduct(productId);
  if (product === null) {
    showMessage("Не удалось добавить товар: товар не найден.", "error");
    return;
  }
  if (product.isArchived) {
    showMessage("Товар в архиве. Восстановите его перед добавлением в корзину.", "error");
    return;
  }
  const index = cart.findIndex(function (item) { return item.productId === productId; });
  if (index === -1) {
    cart.push({ productId: productId, quantity: 1 });
  } else {
    cart[index].quantity += 1;
  }
  saveCart();
  renderCart();
  updateCheckoutPreview();
  showMessage("Товар добавлен в корзину: " + product.name + ".", "success");
}

function increaseQuantity(productId) {
  const index = cart.findIndex(function (item) { return item.productId === productId; });
  if (index === -1) return;
  cart[index].quantity += 1;
  saveCart();
  renderCart();
  updateCheckoutPreview();
}

function decreaseQuantity(productId) {
  const index = cart.findIndex(function (item) { return item.productId === productId; });
  if (index === -1) return;
  cart[index].quantity -= 1;
  if (cart[index].quantity <= 0) {
    cart.splice(index, 1);
  }
  saveCart();
  renderCart();
  updateCheckoutPreview();
}

function removeFromCart(productId) {
  const index = cart.findIndex(function (item) { return item.productId === productId; });
  if (index === -1) return;
  const product = findProduct(productId);
  cart.splice(index, 1);
  saveCart();
  renderCart();
  updateCheckoutPreview();
  showMessage("Товар удалён из корзины" + (product ? ": " + product.name : "") + ".", "info");
}

function clearCart(showInfoMessage) {
  cart = [];
  saveCart();
  renderCart();
  updateCheckoutPreview();
  if (showInfoMessage) showMessage("Корзина очищена.", "info");
}

function renderCart() {
  cartList.textContent = "";
  const totals = getCartTotals();
  const badge = document.getElementById("cart-units-badge");
  if (badge) badge.textContent = String(totals.units);

  if (cart.length === 0) {
    const empty = document.createElement("p");
    empty.className = "empty-state";
    empty.textContent = "Корзина пуста.";
    cartList.appendChild(empty);
  } else {
    for (let i = 0; i < cart.length; i++) {
      const item = cart[i];
      const product = findProduct(item.productId);
      if (product === null) continue;

      const row = document.createElement("div");
      row.className = "cart-item";

      const info = document.createElement("div");
      info.className = "cart-item-info";

      const title = document.createElement("p");
      title.className = "cart-item-title";
      title.textContent = product.name;

      const meta = document.createElement("p");
      meta.className = "cart-item-meta";
      if (product.isArchived) {
        row.classList.add("cart-item-unavailable");
        meta.textContent = money(product.price) + " за шт. · Сумма: " + money(product.price * item.quantity) + " · Недоступен: товар в архиве";
      } else {
        meta.textContent = money(product.price) + " за шт. · Сумма: " + money(product.price * item.quantity);
      }

      info.appendChild(title);
      info.appendChild(meta);

      const controls = document.createElement("div");
      controls.className = "cart-controls";

      const minusButton = document.createElement("button");
      minusButton.className = "qty-button";
      minusButton.textContent = "−";
      minusButton.title = "Уменьшить";
      minusButton.addEventListener("click", function () { decreaseQuantity(product.id); });

      const qty = document.createElement("span");
      qty.className = "qty-value";
      qty.textContent = String(item.quantity);

      const plusButton = document.createElement("button");
      plusButton.className = "qty-button";
      plusButton.textContent = "+";
      plusButton.title = "Увеличить";
      plusButton.addEventListener("click", function () { increaseQuantity(product.id); });

      const removeButton = document.createElement("button");
      removeButton.className = "remove-button";
      removeButton.textContent = "Удалить";
      removeButton.addEventListener("click", function () { removeFromCart(product.id); });

      controls.appendChild(minusButton);
      controls.appendChild(qty);
      controls.appendChild(plusButton);
      controls.appendChild(removeButton);

      row.appendChild(info);
      row.appendChild(controls);
      cartList.appendChild(row);
    }
  }

  cartPositions.textContent = String(totals.positions);
  cartUnits.textContent = String(totals.units);
  cartTotal.textContent = money(totals.sum);
}


function getProviderLabel(user) {
  if (!user || !Array.isArray(user.providerData)) return "аккаунт";
  for (let i = 0; i < user.providerData.length; i++) {
    const p = user.providerData[i] && user.providerData[i].providerId;
    if (p === "google.com") return "Google";
    if (p === "github.com") return "GitHub";
  }
  if (user.providerData[0] && user.providerData[0].providerId) {
    return user.providerData[0].providerId;
  }
  return "аккаунт";
}

function renderProfile() {
  if (profile.isLoggedIn) {
    authBadge.textContent = "Вход выполнен";
    authBadge.className = "auth-badge auth-badge-in";
    profileName.textContent = profile.name || "Пользователь";
    profileEmail.textContent = profile.email || "(email не предоставлен)";
    profileStatus.textContent = "Вы вошли через " + (profile.provider || "аккаунт");
    orderNameInput.value = profile.name || "";
    orderNameInput.readOnly = true;
    logoutButton.disabled = false;
    if (loginGoogleButton) loginGoogleButton.disabled = true;
    if (loginGithubButton) loginGithubButton.disabled = true;
  } else {
    authBadge.textContent = "Гость";
    authBadge.className = "auth-badge auth-badge-out";
    profileName.textContent = "—";
    profileEmail.textContent = "—";
    profileStatus.textContent = "Вход не выполнен";
    orderNameInput.value = "";
    orderNameInput.readOnly = true;
    logoutButton.disabled = true;
    if (loginGoogleButton) loginGoogleButton.disabled = false;
    if (loginGithubButton) loginGithubButton.disabled = false;
  }
}

function renderBank() {
  const loggedIn = profile.isLoggedIn;

  if (bankGuestNote) {
    if (!loggedIn) {
      bankGuestNote.textContent = "Войдите в аккаунт.";
      bankGuestNote.className = "form-message form-message-info bank-guest-note";
      bankGuestNote.style.display = "block";
    } else if (bankLoadError) {
      bankGuestNote.textContent = bankLoadError;
      bankGuestNote.className = "form-message form-message-error bank-guest-note";
      bankGuestNote.style.display = "block";
    } else {
      bankGuestNote.textContent = "";
      bankGuestNote.className = "form-message form-message-success bank-guest-note";
      bankGuestNote.style.display = "none";
    }
  }

  const debit = bankState ? bankState.debitBalance : BANK_INITIAL_DEBIT;
  const limit = BANK_CREDIT_LIMIT;
  const debt = bankState ? bankState.creditDebt : 0;
  const available = limit - debt;

  debitBalanceEl.textContent = money(debit);
  creditLimitEl.textContent = money(limit);
  creditDebtEl.textContent = money(debt);
  creditAvailableEl.textContent = money(available);

  const disabled = !loggedIn || !!bankLoadError || !bankState;
  [topupAmountInput, creditToDebitAmountInput, debitToCreditAmountInput].forEach(function (el) {
    if (el) el.disabled = disabled;
  });
  [topupForm, creditToDebitForm, debitToCreditForm].forEach(function (form) {
    if (!form) return;
    const btn = form.querySelector('button[type="submit"]');
    if (btn) btn.disabled = disabled;
  });
}

function updateCheckoutPreview() {
  const totals = getCartTotals();
  previewCount.textContent = String(totals.units);
  previewTotal.textContent = money(totals.sum);
  if (profile.isLoggedIn) {
    const contact = profile.email ? profile.email : "без email";
    previewUser.textContent = (profile.name || "Пользователь") + " (" + contact + ")";
  } else {
    previewUser.textContent = "Не выполнен вход";
  }
}

async function handleOAuthLogin(providerName) {
  clearFormMessage(authMessage);
  const provider = providerName === "github" ? githubProvider : googleProvider;
  if (providerName !== "github") {
    provider.setCustomParameters({ prompt: "select_account" });
  }
  try {
    await signInWithPopup(auth, provider);
  } catch (error) {
    const code = error && error.code ? error.code : "";
    if (code === "auth/popup-closed-by-user") {
      showFormMessage(authMessage, "Окно входа было закрыто. Попробуйте ещё раз.", "info");
      return;
    }
    if (code === "auth/cancelled-popup-request") return;
    if (code === "auth/account-exists-with-different-credential") {
      showFormMessage(authMessage, "Этот email уже привязан к другому способу входа. Войдите через тот способ, который использовали раньше.", "error");
      return;
    }
    if (code === "auth/popup-blocked") {
      showFormMessage(authMessage, "Браузер заблокировал всплывающее окно. Разрешите pop-up для этого сайта и попробуйте снова.", "error");
      return;
    }
    if (code === "auth/unauthorized-domain") {
      showFormMessage(authMessage, "Этот домен не разрешён в Firebase. Добавьте 127.0.0.1 или localhost в Authentication → Settings → Authorized domains.", "error");
      return;
    }
    showFormMessage(authMessage, "Ошибка входа: " + (error && error.message ? error.message : "неизвестная ошибка"), "error");
  }
}

async function handleLogout() {
  clearFormMessage(authMessage);
  try {
    await signOut(auth);
    showMessage("Вы вышли из аккаунта.", "info");
  } catch (error) {
    showFormMessage(authMessage, "Не удалось выйти: " + (error && error.message ? error.message : "ошибка"), "error");
  }
}

function getOrdersForCurrentUser() {
  if (!profile.isLoggedIn) return [];
  const result = [];
  for (let i = 0; i < orders.length; i++) {
    const order = orders[i];
    const sameUid = profile.uid && order.userId && order.userId === profile.uid;
    const sameEmail = !order.userId && profile.email && normalizeEmail(order.userEmail) === normalizeEmail(profile.email);
    if (sameUid || sameEmail) result.push(order);
  }
  return result;
}

function getSelectedPaymentMethod() {
  const checked = checkoutForm.querySelector('input[name="payment-method"]:checked');
  if (!checked) return "";
  return checked.value;
}

function getNextOrderId() {
  let maxId = 0;
  for (let i = 0; i < orders.length; i++) {
    if (orders[i].id > maxId) maxId = orders[i].id;
  }
  return maxId + 1;
}


function renderOrders() {
  ordersList.textContent = "";

  if (!profile.isLoggedIn) {
    ordersCount.textContent = "Заказов: 0";
    const empty = document.createElement("p");
    empty.className = "empty-state";
    empty.textContent = "Войдите через Google или GitHub, чтобы увидеть историю своих заказов.";
    ordersList.appendChild(empty);
    return;
  }

  const userOrders = getOrdersForCurrentUser();
  ordersCount.textContent = "Заказов: " + userOrders.length;

  if (userOrders.length === 0) {
    const empty = document.createElement("p");
    empty.className = "empty-state";
    empty.textContent = "У вас пока нет заказов.";
    ordersList.appendChild(empty);
    return;
  }

  const sorted = userOrders.slice().sort(function (a, b) {
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

  for (let i = 0; i < sorted.length; i++) {
    const order = sorted[i];
    const paid = getOrderPaymentStatus(order.id);
    const card = document.createElement("article");
    card.className = "order-card";

    const top = document.createElement("div");
    top.className = "order-top";

    const title = document.createElement("p");
    title.className = "order-title";
    title.textContent = "Заказ №" + order.id;

    const status = document.createElement("span");
    status.className = "order-status " + (paid === "DEMO_PAID" ? "order-status-paid" : "order-status-created");
    status.textContent = paid;

    top.appendChild(title);
    top.appendChild(status);

    const meta = document.createElement("p");
    meta.className = "order-meta";
    meta.textContent = "Дата: " + formatDateTime(order.createdAt) + " · Способ: " + order.paymentMethod;

    const items = document.createElement("p");
    items.className = "order-items";
    const names = [];
    for (let j = 0; j < order.items.length; j++) {
      names.push(order.items[j].name + " × " + order.items[j].quantity);
    }
    items.textContent = "Состав: " + names.join(", ");

    const total = document.createElement("p");
    total.className = "order-total";
    total.textContent = "Сумма: " + money(order.total);

    card.appendChild(top);
    card.appendChild(meta);
    card.appendChild(items);
    card.appendChild(total);

    if (order.userAddress) {
      const addr = document.createElement("p");
      addr.className = "order-meta";
      addr.textContent = "Адрес: " + order.userAddress;
      card.appendChild(addr);
    }

    const actions = document.createElement("div");
    actions.className = "order-actions";

    if (paid === "DEMO_PAID") {
      const badge = document.createElement("span");
      badge.className = "order-paid-badge";
      badge.textContent = "Оплата подтверждена (учебная)";
      actions.appendChild(badge);
    } else {
      const payBtn = document.createElement("button");
      payBtn.className = "primary-button pay-order-button";
      payBtn.textContent = "Оплатить (" + order.paymentMethod + ")";
      payBtn.addEventListener("click", function () { payOrder(order.id); });
      actions.appendChild(payBtn);

      const hint = document.createElement("span");
      hint.className = "muted";
      hint.textContent = "Списание произойдёт по правилам выбранного счёта.";
      actions.appendChild(hint);
    }

    card.appendChild(actions);
    ordersList.appendChild(card);
  }
}

function handleCheckout(event) {
  event.preventDefault();
  clearFormMessage(checkoutMessage);

  if (!profile.isLoggedIn) {
    showFormMessage(checkoutMessage, "Сначала войдите через Google или GitHub.", "error");
    showMessage("Для оформления заказа нужно войти в аккаунт.", "error");
    return;
  }

  const totals = getCartTotals();
  if (totals.positions === 0) {
    showFormMessage(checkoutMessage, "Корзина пуста. Добавьте товар перед оформлением заказа.", "error");
    return;
  }
  for (let i = 0; i < cart.length; i++) {
    const current = findProduct(cart[i].productId);
    if (current && current.isArchived) {
      showFormMessage(checkoutMessage, "В корзине есть товар в архиве. Уберите его или восстановите товар перед заказом.", "error");
      return;
    }
  }

  const name = (profile.name || orderNameInput.value).trim();
  const address = orderAddressInput.value.trim();
  const paymentMethod = getSelectedPaymentMethod();
  const comment = orderCommentInput.value.trim();

  if (name.length < 2) {
    showFormMessage(checkoutMessage, "Имя в профиле слишком короткое. Попробуйте войти заново.", "error");
    return;
  }
  if (address.length < 5) {
    showFormMessage(checkoutMessage, "Введите адрес доставки (минимум 5 символов).", "error");
    return;
  }
  if (paymentMethod !== "Debit" && paymentMethod !== "Credit") {
    showFormMessage(checkoutMessage, "Выберите способ оплаты: Debit или Credit.", "error");
    return;
  }

  const orderItems = [];
  for (let i = 0; i < cart.length; i++) {
    const item = cart[i];
    const product = findProduct(item.productId);
    if (product === null) continue;
    orderItems.push({
      productId: product.id,
      name: product.name,
      price: product.price,
      quantity: item.quantity
    });
  }

  if (orderItems.length === 0) {
    showFormMessage(checkoutMessage, "Не удалось сформировать заказ. Корзина пуста или повреждена.", "error");
    renderCart();
    updateCheckoutPreview();
    return;
  }

  const order = {
    id: getNextOrderId(),
    createdAt: new Date().toISOString(),
    userId: profile.uid,
    userName: name,
    userEmail: normalizeEmail(profile.email),
    userAddress: address,
    items: orderItems,
    total: totals.sum,
    paymentMethod: paymentMethod,
    comment: comment,
    status: "DEMO_CREATED"
  };

  orders.push(order);
  const saved = saveOrders();
  if (!saved) {
    showFormMessage(checkoutMessage, "Заказ не сохранён: не удалось записать данные в localStorage (см. сообщение выше).", "error");
    return;
  }

  clearCart(false);
  checkoutForm.reset();
  orderNameInput.value = profile.name || "";

  showFormMessage(checkoutMessage, "Заказ №" + order.id + " оформлен.", "success");
  showMessage("Заказ успешно оформлен. Корзина очищена.", "success");
  renderOrders();
  updateCheckoutPreview();
}


function getTransactionTypeLabel(type) {
  const map = {
    TOP_UP: "Пополнение дебета",
    CREDIT_TO_DEBIT: "Перевод Credit → Debit",
    DEBIT_TO_CREDIT: "Погашение Debit → Credit",
    PAYMENT_DEBIT: "Оплата заказа (Debit)",
    PAYMENT_CREDIT: "Оплата заказа (Credit)"
  };
  return map[type] || type;
}

function renderTransactions() {
  transactionsList.textContent = "";

  if (!profile.isLoggedIn) {
    transactionsCount.textContent = "Операций: 0";
    const empty = document.createElement("p");
    empty.className = "empty-state";
    empty.textContent = "Войдите в аккаунт, чтобы увидеть историю банковских операций.";
    transactionsList.appendChild(empty);
    return;
  }

  if (bankLoadError || !bankState) {
    transactionsCount.textContent = "Операций: 0";
    const empty = document.createElement("p");
    empty.className = "empty-state";
    empty.textContent = bankLoadError || "Нет данных банковского счёта.";
    transactionsList.appendChild(empty);
    return;
  }

  const txs = bankState.transactions.slice().sort(function (a, b) {
    return b.id - a.id;
  });
  transactionsCount.textContent = "Операций: " + txs.length;

  if (txs.length === 0) {
    const empty = document.createElement("p");
    empty.className = "empty-state";
    empty.textContent = "Операций пока нет.";
    transactionsList.appendChild(empty);
    return;
  }

  for (let i = 0; i < txs.length; i++) {
    const tx = txs[i];
    const card = document.createElement("article");
    card.className = "tx-card";

    const top = document.createElement("div");
    top.className = "tx-top";

    const left = document.createElement("div");
    const title = document.createElement("p");
    title.className = "tx-title";
    title.textContent = "№" + tx.id + " · " + getTransactionTypeLabel(tx.type);

    const meta = document.createElement("p");
    meta.className = "tx-meta";
    meta.textContent = formatDateTime(tx.createdAt);

    left.appendChild(title);
    left.appendChild(meta);

    const amount = document.createElement("p");
    const isPlusToDebit = tx.type === "TOP_UP" || tx.type === "CREDIT_TO_DEBIT";
    const isMinusFromDebit = tx.type === "DEBIT_TO_CREDIT" || tx.type === "PAYMENT_DEBIT";
    amount.className = "tx-amount " + (isPlusToDebit ? "tx-amount-plus" : (isMinusFromDebit ? "tx-amount-minus" : ""));
    const sign = isPlusToDebit ? "+" : (isMinusFromDebit ? "−" : "");
    amount.textContent = sign + money(tx.amount);

    top.appendChild(left);
    top.appendChild(amount);

    const details = document.createElement("div");
    details.className = "tx-details";

    const typeBadge = document.createElement("span");
    typeBadge.className = "tx-badge";
    typeBadge.textContent = tx.type;
    details.appendChild(typeBadge);

    const interest = document.createElement("span");
    interest.textContent = "Проценты: " + money(tx.interest);
    details.appendChild(interest);

    if (tx.orderId !== null && tx.orderId !== undefined) {
      const order = document.createElement("span");
      order.textContent = "Заказ: №" + tx.orderId;
      details.appendChild(order);
    }

    const debitAfter = document.createElement("span");
    debitAfter.textContent = "Debit после: " + money(tx.debitAfter);
    details.appendChild(debitAfter);

    const debtAfter = document.createElement("span");
    debtAfter.textContent = "Долг после: " + money(tx.debtAfter);
    details.appendChild(debtAfter);

    card.appendChild(top);
    card.appendChild(details);
    transactionsList.appendChild(card);
  }
}


function bindEvents() {
  if (categoryButtonsBox) {
    categoryButtonsBox.addEventListener("click", function (event) {
      const button = event.target.closest(".category-button");
      if (!button) return;
      selectedCategory = button.dataset.category || "Все товары";
      updateCategoryButtons();
      renderProducts();
    });
  }

  sortAscButton.addEventListener("click", function () {
    sortDirection = "asc";
    renderProducts();
    showMessage("Товары отсортированы по возрастанию цены.", "info");
  });

  sortDescButton.addEventListener("click", function () {
    sortDirection = "desc";
    renderProducts();
    showMessage("Товары отсортированы по убыванию цены.", "info");
  });

  searchButton.addEventListener("click", applyFilters);
  searchInput.addEventListener("keydown", function (event) {
    if (event.key === "Enter") {
      event.preventDefault();
      applyFilters();
    }
  });

  applyPriceButton.addEventListener("click", applyFilters);
  resetButton.addEventListener("click", resetFilters);

  showProductButton.addEventListener("click", function () { chooseProduct(idInput.value); });
  idInput.addEventListener("keydown", function (event) {
    if (event.key === "Enter") {
      event.preventDefault();
      chooseProduct(idInput.value);
    }
  });

  addToCartButton.addEventListener("click", function () {
    if (selectedProductId === 0) {
      showMessage("Сначала выберите товар.", "error");
      return;
    }
    addProductToCart(selectedProductId);
  });

  clearCartButton.addEventListener("click", function () { clearCart(true); });

  if (loginGoogleButton) {
    loginGoogleButton.addEventListener("click", function () { handleOAuthLogin("google"); });
  }
  if (loginGithubButton) {
    loginGithubButton.addEventListener("click", function () { handleOAuthLogin("github"); });
  }
  logoutButton.addEventListener("click", handleLogout);
  if (adminToggleButton) adminToggleButton.addEventListener("click", function () { setAdminMode(!isAdmin); });

  checkoutForm.addEventListener("submit", handleCheckout);

  topupForm.addEventListener("submit", handleTopUp);
  creditToDebitForm.addEventListener("submit", handleCreditToDebit);
  debitToCreditForm.addEventListener("submit", handleDebitToCredit);
  bindAdminEvents();
}

function applyAuthUser(user) {
  isAdmin = false;
  if (user) {
    profile = {
      uid: user.uid || "",
      name: user.displayName || (user.email ? user.email.split("@")[0] : "Пользователь"),
      email: normalizeEmail(user.email || ""),
      photoURL: user.photoURL || "",
      provider: getProviderLabel(user),
      isLoggedIn: true
    };
    saveProfile();
    clearFormMessage(authMessage);
    loadBankStateForCurrentUser();
    renderProfile();
    renderBank();
    renderOrders();
    renderTransactions();
    updateCheckoutPreview();
    renderAdminVisibility();
    renderAdminAll();
    if (catalogLoadError) showMessage(catalogLoadError, "error");
    else showMessage("Вход выполнен: " + profile.name + ".", "success");
  } else {
    profile = { uid: "", name: "", email: "", photoURL: "", provider: "", isLoggedIn: false };
    bankState = null;
    bankLoadError = "";
    saveProfile();
    clearFormMessage(authMessage);
    renderProfile();
    renderBank();
    renderOrders();
    renderTransactions();
    updateCheckoutPreview();
    renderAdminVisibility();
    renderAdminAll();
  }
}


function adminGuard() {
  if (!profile.isLoggedIn) {
    showMessage("Режим администратора доступен только после входа.", "error");
    return false;
  }
  if (!isAdmin) {
    showMessage("Включите режим администратора.", "error");
    return false;
  }
  return true;
}

function setAdminMode(enabled) {
  if (!profile.isLoggedIn) {
    showMessage("Сначала войдите через Google или GitHub.", "error");
    return;
  }
  isAdmin = enabled === true;
  renderAdminVisibility();
  renderAdminAll();
  showMessage(isAdmin ? "Режим администратора включён." : "Режим администратора выключен.", "info");
}

function renderAdminVisibility() {
  if (!adminToggleButton || !adminPanel) return;
  adminToggleButton.hidden = !profile.isLoggedIn;
  adminToggleButton.textContent = isAdmin ? "Выключить режим администратора" : "Режим администратора";
  adminPanel.hidden = !isAdmin;
}

function renderAdminAll() {
  if (!isAdmin) return;
  renderAdminProducts();
  renderAdminCategories();
  renderAdminOrders();
  renderAnalytics();
}

function parseStrictPositiveInteger(text) {
  const value = String(text || "").trim();
  if (!/^[0-9]+$/.test(value)) return null;
  const number = Number(value);
  return Number.isSafeInteger(number) && number > 0 ? number : null;
}

function setFormMessage(element, text, type) {
  if (!element) return;
  element.textContent = text;
  element.className = "form-message form-message-" + type;
}

function populateProductCategoryOptions() {
  if (!adminProductCategory) return;
  const current = adminProductCategory.value;
  adminProductCategory.textContent = "";
  for (let i = 0; i < categories.length; i++) {
    const option = document.createElement("option");
    option.value = categories[i];
    option.textContent = categories[i];
    adminProductCategory.appendChild(option);
  }
  if (categories.indexOf(current) !== -1) adminProductCategory.value = current;
}

function renderAdminProducts() {
  if (!adminProductTable || !adminProductCount) return;
  adminProductTable.textContent = "";
  let active = 0;
  let archived = 0;
  for (let i = 0; i < products.length; i++) {
    if (products[i].isArchived) archived++;
    else active++;
  }
  adminProductCount.textContent = "Активных: " + active + " · Архивных: " + archived;
  populateProductCategoryOptions();
  if (catalogLoadError) {
    const empty = document.createElement("p");
    empty.className = "empty-state";
    empty.textContent = catalogLoadError;
    adminProductTable.appendChild(empty);
    return;
  }
  for (let i = 0; i < products.length; i++) {
    const product = products[i];
    const row = document.createElement("div");
    row.className = "admin-row";
    row.innerHTML = '<span>' + product.id + '</span><span>' + escapeHtml(product.name) + '</span><span>' + escapeHtml(product.category) + '</span><span>' + money(product.price) + '</span><span>' + (product.isArchived ? "архивный" : "активный") + '</span>';
    const actions = document.createElement("span");
    actions.className = "admin-row-actions";
    const edit = document.createElement("button");
    edit.type = "button";
    edit.className = "secondary-button small-button";
    edit.textContent = "Правка";
    edit.addEventListener("click", function () {
      adminProductEditId.value = String(product.id);
      adminProductName.value = product.name;
      adminProductCategory.value = product.category;
      adminProductPrice.value = String(product.price);
      setFormMessage(adminProductMessage, "Товар ID " + product.id + " выбран для правки.", "info");
    });
    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "secondary-button small-button";
    toggle.textContent = product.isArchived ? "Восстановить" : "В архив";
    toggle.addEventListener("click", function () { changeProductArchive(product.id, !product.isArchived); });
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "remove-button";
    remove.textContent = "Удалить";
    remove.addEventListener("click", function () { deleteProduct(product.id); });
    actions.appendChild(edit);
    actions.appendChild(toggle);
    actions.appendChild(remove);
    row.appendChild(actions);
    adminProductTable.appendChild(row);
  }
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, function (char) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char];
  });
}

function saveProductFromForm(event) {
  event.preventDefault();
  if (!adminGuard()) return;
  const name = adminProductName.value.trim();
  const category = adminProductCategory.value;
  const price = parseStrictPositiveInteger(adminProductPrice.value);
  const editText = adminProductEditId.value.trim();
  if (name.length < 2) return setFormMessage(adminProductMessage, "Название после trim() должно быть не короче 2 символов.", "error");
  if (categories.indexOf(category) === -1) return setFormMessage(adminProductMessage, "Выберите существующую категорию.", "error");
  if (price === null) return setFormMessage(adminProductMessage, "Цена должна быть положительным безопасным целым числом в рублях.", "error");
  const next = cloneCatalog();
  if (editText !== "") {
    const id = parseStrictPositiveInteger(editText);
    const index = id === null ? -1 : next.products.findIndex(function (p) { return p.id === id; });
    if (index === -1) return setFormMessage(adminProductMessage, "Товар с таким ID не найден. Изменения не внесены.", "error");
    next.products[index].name = name;
    next.products[index].category = category;
    next.products[index].price = price;
  } else {
    next.products.push({ id: nextProductId, name: name, category: category, price: price, isArchived: false });
    next.nextProductId = nextProductId + 1;
  }
  if (!commitCatalog(next)) return setFormMessage(adminProductMessage, "Не удалось сохранить каталог в localStorage.", "error");
  adminProductEditId.value = "";
  adminProductName.value = "";
  adminProductPrice.value = "";
  setFormMessage(adminProductMessage, "Товар сохранён. Цены в корзине пересчитаны по каталогу; старые заказы не изменены.", "success");
}

function changeProductArchive(id, archived) {
  if (!adminGuard()) return;
  const next = cloneCatalog();
  const index = next.products.findIndex(function (p) { return p.id === id; });
  if (index === -1) return showMessage("Товар не найден.", "error");
  next.products[index].isArchived = archived;
  if (!commitCatalog(next)) return showMessage("Не удалось сохранить каталог в localStorage.", "error");
  showMessage(archived ? "Товар перемещён в архив." : "Товар восстановлен.", "success");
}

function deleteProduct(id) {
  if (!adminGuard()) return;
  const inCart = cart.some(function (item) { return item.productId === id; });
  const inOrders = orders.some(function (order) {
    return order.items.some(function (item) { return item.productId === id; });
  });
  if (inCart || inOrders) {
    showMessage("Товар встречается в корзине или заказах. Удалите позицию из корзины или используйте архив.", "error");
    return;
  }
  if (!window.confirm("Удалить товар ID " + id + " окончательно?")) return;
  const next = cloneCatalog();
  next.products = next.products.filter(function (p) { return p.id !== id; });
  if (!commitCatalog(next)) return showMessage("Не удалось сохранить каталог в localStorage.", "error");
  showMessage("Товар удалён. ID больше не будет использован.", "success");
}

function renderAdminCategories() {
  if (!adminCategoryList) return;
  adminCategoryList.textContent = "";
  if (catalogLoadError) {
    const empty = document.createElement("p");
    empty.className = "empty-state";
    empty.textContent = catalogLoadError;
    adminCategoryList.appendChild(empty);
    return;
  }
  for (let i = 0; i < categories.length; i++) {
    const row = document.createElement("div");
    row.className = "admin-row admin-category-row";
    const input = document.createElement("input");
    input.type = "text";
    input.value = categories[i];
    input.dataset.oldName = categories[i];
    input.setAttribute("aria-label", "Название категории");
    const rename = document.createElement("button");
    rename.type = "button";
    rename.className = "secondary-button small-button";
    rename.textContent = "Переименовать";
    rename.addEventListener("click", function () {
      renameCategory(input.dataset.oldName, input.value);
    });
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "remove-button";
    remove.textContent = "Удалить";
    remove.addEventListener("click", function () { deleteCategory(categories[i]); });
    row.appendChild(input);
    row.appendChild(rename);
    row.appendChild(remove);
    adminCategoryList.appendChild(row);
  }
}

function addCategory(event) {
  event.preventDefault();
  if (!adminGuard()) return;
  const name = adminCategoryName.value.trim();
  if (name.length < 2) return setFormMessage(adminCategoryMessage, "Название после trim() должно быть не короче 2 символов.", "error");
  if (categories.some(function (x) { return x.toLowerCase() === name.toLowerCase(); })) {
    return setFormMessage(adminCategoryMessage, "Такая категория уже есть (проверка без учёта регистра).", "error");
  }
  const next = cloneCatalog();
  next.categories.push(name);
  if (!commitCatalog(next)) return setFormMessage(adminCategoryMessage, "Не удалось сохранить каталог в localStorage.", "error");
  adminCategoryName.value = "";
  setFormMessage(adminCategoryMessage, "Категория добавлена.", "success");
}

function renameCategory(oldName, rawNewName) {
  if (!adminGuard()) return;
  const newName = String(rawNewName || "").trim();
  if (newName.length < 2) return setFormMessage(adminCategoryMessage, "Название после trim() должно быть не короче 2 символов.", "error");
  if (categories.indexOf(oldName) === -1) return setFormMessage(adminCategoryMessage, "Категория не найдена.", "error");
  if (newName.toLowerCase() !== oldName.toLowerCase() && categories.some(function (x) { return x.toLowerCase() === newName.toLowerCase(); })) {
    return setFormMessage(adminCategoryMessage, "Такая категория уже есть (проверка без учёта регистра).", "error");
  }
  const next = cloneCatalog();
  next.categories = next.categories.map(function (x) { return x === oldName ? newName : x; });
  next.products = next.products.map(function (p) { return p.category === oldName ? Object.assign({}, p, { category: newName }) : p; });
  if (!commitCatalog(next)) return setFormMessage(adminCategoryMessage, "Не удалось сохранить каталог в localStorage.", "error");
  if (selectedCategory === oldName) selectedCategory = newName;
  renderCatalogFilterButtons();
  setFormMessage(adminCategoryMessage, "Категория переименована; товары, включая архивные, обновлены.", "success");
}

function deleteCategory(name) {
  if (!adminGuard()) return;
  if (products.some(function (p) { return p.category === name; })) {
    return setFormMessage(adminCategoryMessage, "Категория содержит товары, включая архивные. Удаление отклонено.", "error");
  }
  if (!window.confirm("Удалить пустую категорию «" + name + "»?")) return;
  const next = cloneCatalog();
  next.categories = next.categories.filter(function (x) { return x !== name; });
  if (!commitCatalog(next)) return setFormMessage(adminCategoryMessage, "Не удалось сохранить каталог в localStorage.", "error");
  if (selectedCategory === name) selectedCategory = "Все товары";
  renderCatalogFilterButtons();
  renderProducts();
  setFormMessage(adminCategoryMessage, "Категория удалена.", "success");
}

function renderAdminOrders() {
  if (!adminOrderTable) return;
  adminOrderTable.textContent = "";
  const paymentFilter = adminPaymentFilter ? adminPaymentFilter.value : "all";
  const stageFilter = adminFulfillmentFilter ? adminFulfillmentFilter.value : "all";
  const sorted = orders.slice().sort(function (a, b) {
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });
  let shown = 0;
  for (let i = 0; i < sorted.length; i++) {
    const order = sorted[i];
    const paid = hasSuccessfulPayment(order.id);
    const stage = getFulfillmentStatus(order.id);
    if (paymentFilter === "paid" && !paid) continue;
    if (paymentFilter === "unpaid" && paid) continue;
    if (stageFilter !== "all" && stageFilter !== stage) continue;
    shown++;
    const row = document.createElement("div");
    row.className = "admin-row admin-order-row";
    const items = order.items.map(function (item) {
      return item.name + " × " + item.quantity + " (ID " + item.productId + ")";
    }).join(", ");
    row.innerHTML = '<span>№' + order.id + '</span><span>' + escapeHtml(formatDateTime(order.createdAt)) + '</span><span>' + escapeHtml(order.userName || order.userEmail) + '</span><span>' + escapeHtml(items) + '</span><span>' + money(order.total) + '</span><span>' + order.paymentMethod + '</span><span>' + (paid ? "DEMO_PAID" : "DEMO_CREATED") + '</span><span>' + stage + '</span>';
    const actions = document.createElement("span");
    const nextStage = getNextFulfillmentStatus(stage, paid);
    const button = document.createElement("button");
    button.type = "button";
    button.className = "primary-button small-button";
    button.textContent = nextStage ? stage + " → " + nextStage : "Завершено";
    button.disabled = !nextStage;
    if (nextStage) button.addEventListener("click", function () { advanceFulfillment(order.id); });
    actions.appendChild(button);
    row.appendChild(actions);
    adminOrderTable.appendChild(row);
  }
  if (shown === 0) {
    const empty = document.createElement("p");
    empty.className = "empty-state";
    empty.textContent = "Заказов не найдено";
    adminOrderTable.appendChild(empty);
  }
}

function advanceFulfillment(orderId) {
  if (!adminGuard()) return;
  const order = orders.find(function (o) { return o.id === orderId; });
  if (!order) return showMessage("Заказ не найден.", "error");
  const stage = getFulfillmentStatus(orderId);
  const nextStage = getNextFulfillmentStatus(stage, hasSuccessfulPayment(orderId));
  if (!nextStage) return showMessage("Переход стадии недоступен. Обратные переходы запрещены.", "error");
  if (!commitFulfillment(orderId, nextStage)) return showMessage("Не удалось сохранить стадию обработки.", "error");
  showMessage("Заказ №" + orderId + ": " + stage + " → " + nextStage + ".", "success");
  renderAdminOrders();
}

function analyticsText(value) {
  if (ordersLoadError || bankLoadError) return "—";
  return value;
}

function renderAnalytics() {
  if (!analyticsRating) return;
  if (ordersLoadError || bankLoadError) {
    const reason = ordersLoadError || bankLoadError;
    if (analyticsMessage) analyticsMessage.textContent = reason;
    [analyticsActive, analyticsArchived, analyticsOrders, analyticsPaid, analyticsUnpaid, analyticsRevenue, analyticsAverage, analyticsUnits].forEach(function (el) {
      if (el) el.textContent = "—";
    });
    analyticsRating.textContent = "";
    return;
  }
  let active = 0;
  let archived = 0;
  for (let i = 0; i < products.length; i++) {
    if (products[i].isArchived) archived++;
    else active++;
  }
  let revenue = 0;
  let units = 0;
  let paidCount = 0;
  const ratingMap = {};
  for (let i = 0; i < orders.length; i++) {
    if (!hasSuccessfulPayment(orders[i].id)) continue;
    paidCount++;
    revenue += Number(orders[i].total) || 0;
    for (let j = 0; j < orders[i].items.length; j++) {
      const item = orders[i].items[j];
      const qty = Number(item.quantity) || 0;
      units += qty;
      const key = String(item.productId);
      if (!ratingMap[key]) ratingMap[key] = { id: Number(item.productId), name: item.name, qty: 0 };
      ratingMap[key].qty += qty;
    }
  }
  const average = paidCount === 0 ? 0 : revenue / paidCount;
  if (analyticsActive) analyticsActive.textContent = analyticsText(active);
  if (analyticsArchived) analyticsArchived.textContent = analyticsText(archived);
  if (analyticsOrders) analyticsOrders.textContent = analyticsText(orders.length);
  if (analyticsPaid) analyticsPaid.textContent = analyticsText(paidCount);
  if (analyticsUnpaid) analyticsUnpaid.textContent = analyticsText(orders.length - paidCount);
  if (analyticsRevenue) analyticsRevenue.textContent = analyticsText(money(revenue));
  if (analyticsAverage) analyticsAverage.textContent = analyticsText(average.toLocaleString("ru-RU", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " ₽");
  if (analyticsUnits) analyticsUnits.textContent = analyticsText(units);
  analyticsRating.textContent = "";
  const rating = Object.keys(ratingMap).map(function (key) { return ratingMap[key]; });
  rating.sort(function (a, b) {
    if (b.qty !== a.qty) return b.qty - a.qty;
    return a.id - b.id;
  });
  for (let i = 0; i < Math.min(5, rating.length); i++) {
    const item = document.createElement("div");
    item.className = "analytics-rating-item";
    item.textContent = "ID " + rating[i].id + " · " + rating[i].name + " · " + rating[i].qty + " шт.";
    analyticsRating.appendChild(item);
  }
  if (analyticsMessage) analyticsMessage.textContent = paidCount === 0 ? "Продаж пока нет" : "";
}

function bindAdminEvents() {
  if (adminProductForm) adminProductForm.addEventListener("submit", saveProductFromForm);
  if (adminCategoryForm) adminCategoryForm.addEventListener("submit", addCategory);
  [adminPaymentFilter, adminFulfillmentFilter].forEach(function (el) {
    if (el) el.addEventListener("change", renderAdminOrders);
  });
}

async function init() {
  const source = await loadProducts();
  loadState();
  loadAdminState();
  bindEvents();
  renderProfile();
  renderCatalogFilterButtons();
  renderProducts();
  renderDetails();
  renderCart();
  renderOrders();
  updateCheckoutPreview();
  if (profile.isLoggedIn) loadBankStateForCurrentUser();
  renderBank();
  renderTransactions();
  renderAdminVisibility();
  renderAdminAll();
  if (source === "json") {
    showMessage("Каталог загружен из products.json и сохранён в os_catalog.", "info");
  } else if (source === "storage") {
    showMessage("Каталог восстановлен из localStorage. Войдите через Google или GitHub, чтобы пользоваться банком и оформлять заказы.", "info");
  } else {
    showMessage(catalogLoadError || "Не удалось загрузить каталог.", "error");
  }
  onAuthStateChanged(auth, function (user) {
    applyAuthUser(user);
  });
}

init();
