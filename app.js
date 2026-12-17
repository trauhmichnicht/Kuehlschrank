"use strict";
/* ==========================================================================
   Kühlschrank-App: Vorrat per Barcode erfassen, Füllstand und Haltbarkeit
   verfolgen, Einkaufsliste nach Supermarkt-Gängen sortieren.

   Aufbau dieser Datei:
     1. Gespeicherte Daten laden und sichern
     2. Kleine Hilfsfunktionen (Datum, Text, IDs)
     3. Emoji und Kategorie erraten
     4. Daten ändern (Produkte, Packungen, Einkaufsliste)
     5. Bausteine für die Anzeige (Kreisdiagramm, MHD-Anzeige)
     6. Ansicht "Vorrat"
     7. Ansicht "Einkaufsliste"
     8. Ausklappfenster (Formulare)
     9. Barcode-Scanner und Produktdatenbank
    10. Kurze Meldungen ("Toast")
    11. Klicks auswerten und App starten
   ========================================================================== */


/* ==========================================================================
   1. GESPEICHERTE DATEN
   Alles wird im Speicher des Browsers auf dem iPhone abgelegt
   ("localStorage"). Es gibt keinen Server: Die Daten verlassen das Gerät nie.
   ========================================================================== */

const STORAGE_KEY = "kuehlschrank-v1";
const SOON_DAYS = 2;     // so viele Tage vor Ablauf wird ein Produkt orange markiert
const LOW_LEVEL = 25;    // ab diesem Füllstand (in %) gilt ein Produkt als "wird knapp"

/* So sehen die gespeicherten Daten aus:
   products  = alle Produkte, die die App kennt (Name, Emoji, Kategorie, Barcode …).
               Ein Produkt bleibt gespeichert, auch wenn nichts mehr davon da ist,
               damit der nächste Scan sofort erkannt wird.
   packages  = die einzelnen Packungen im Vorrat. Zwei Joghurts = zwei Packungen,
               jede mit eigenem MHD, Lagerort und Füllstand ("rest" in Prozent).
   shopping  = die Einträge der Einkaufsliste.
   settings  = Einstellungen (Reihenfolge der Kategorien, Sortierung, Filter). */
let state = loadState();

/* Dinge, die nur für die aktuelle Anzeige wichtig sind und nicht gespeichert werden */
const ui = {
  tab: "vorrat",            // welcher Tab offen ist: "vorrat" oder "einkauf"
  expanded: new Set(),      // welche Produkte im Vorrat gerade aufgeklappt sind
  search: ""                // Suchtext im Vorrat
};

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return normalizeState(JSON.parse(raw));
  } catch (error) {
    // Beschädigte Daten: lieber leer starten als gar nicht
    console.warn("Gespeicherte Daten konnten nicht gelesen werden", error);
  }
  return normalizeState({});
}

/* Prüft geladene (oder importierte) Daten und füllt fehlende Teile auf,
   damit der Rest des Programms sich darauf verlassen kann. */
function normalizeState(data) {
  const settings = (data && data.settings) || {};
  return {
    products: data && typeof data.products === "object" && data.products ? data.products : {},
    packages: Array.isArray(data && data.packages)
      ? data.packages.map((p) => ({ ...p, rest: clampPercent(p.rest) }))
      : [],
    shopping: Array.isArray(data && data.shopping) ? data.shopping : [],
    settings: {
      order: fixCategoryOrder(settings.order),
      sort: settings.sort === "kategorie" ? "kategorie" : "mhd",
      filter: PLACES[settings.filter] ? settings.filter : "alle"
    }
  };
}

/* Stellt sicher, dass die Reihenfolge der Kategorien jede Kategorie genau
   einmal enthält (wichtig, falls später neue Kategorien dazukommen). */
function fixCategoryOrder(order) {
  const known = DEFAULT_CATEGORIES.map((c) => c.id);
  const result = Array.isArray(order) ? order.filter((id, i) => known.includes(id) && order.indexOf(id) === i) : [];
  known.forEach((id) => { if (!result.includes(id)) result.push(id); });
  return result;
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (error) {
    showToast("Speichern hat nicht geklappt. Ist der Speicher voll?");
  }
}


/* ==========================================================================
   2. HILFSFUNKTIONEN
   ========================================================================== */

/* Erzeugt eine eindeutige Kennung für neue Einträge */
function uid() {
  if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

/* Macht Text sicher für die Anzeige: Zeichen wie < oder " würden sonst
   als HTML-Befehl verstanden und könnten die Seite durcheinanderbringen. */
function esc(value) {
  return String(value == null ? "" : value)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

/* Vereinheitlicht Text zum Vergleichen: klein geschrieben, ohne doppelte Leerzeichen */
function norm(text) {
  return String(text || "").toLowerCase().replace(/\s+/g, " ").trim();
}

/* Begrenzt eine Zahl auf 0 bis 100 (Prozent) */
function clampPercent(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 100;
  return Math.min(100, Math.max(0, Math.round(n)));
}

/* Nimmt nur das erste Emoji aus einer Eingabe (falls jemand mehrere tippt).
   Intl.Segmenter erkennt auch zusammengesetzte Emojis wie 👩‍🍳 als eines. */
function firstEmoji(text) {
  const value = String(text || "").trim();
  if (!value) return "";
  if (window.Intl && Intl.Segmenter) {
    const first = new Intl.Segmenter("de", { granularity: "grapheme" }).segment(value)[Symbol.iterator]().next();
    return first.value ? first.value.segment : value;
  }
  return Array.from(value).slice(0, 2).join("");
}

/* ---------- Datum ----------
   Daten werden als Text "JJJJ-MM-TT" gespeichert (z. B. "2026-12-20").
   So lassen sie sich einfach vergleichen und sortieren. */

function toISO(date) {
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${m}-${d}`;
}

function parseISO(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function todayISO() {
  return toISO(new Date());
}

/* Datum in n Tagen ab heute */
function addDaysISO(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return toISO(date);
}

/* Wie viele Tage bis zu diesem Datum? (negativ = schon vorbei) */
function daysUntil(iso) {
  return Math.round((parseISO(iso) - parseISO(todayISO())) / 86400000);
}

/* "2026-12-20" → "20.12.26" */
function formatDate(iso) {
  const [y, m, d] = iso.split("-");
  return `${d}.${m}.${y.slice(2)}`;
}

/* Beschreibt in Worten, wie lange etwas noch hält */
function relativeText(iso) {
  const n = daysUntil(iso);
  if (n < -1) return `seit ${-n} Tagen abgelaufen`;
  if (n === -1) return "seit gestern abgelaufen";
  if (n === 0) return "läuft heute ab";
  if (n === 1) return "läuft morgen ab";
  if (n < 60) return `noch ${n} Tage`;
  return `noch ${Math.round(n / 30)} Monate`;
}

/* Ampel für das MHD: abgelaufen (rot), bald (orange), ok, oder kein Datum */
function mhdStatus(iso) {
  if (!iso) return "none";
  const n = daysUntil(iso);
  if (n < 0) return "expired";
  if (n <= SOON_DAYS) return "soon";
  return "ok";
}


/* ==========================================================================
   3. EMOJI UND KATEGORIE ERRATEN
   ========================================================================== */

/* Schneller Zugriff auf eine Kategorie über ihre id */
const CATEGORY_MAP = Object.fromEntries(DEFAULT_CATEGORIES.map((c) => [c.id, c]));

function getCategory(id) {
  return CATEGORY_MAP[id] || CATEGORY_MAP.sonstiges;
}

/* Kategorien in der Reihenfolge, die der Nutzer eingestellt hat */
function orderedCategories() {
  return state.settings.order.map(getCategory);
}

/* Die Stichwort-Regeln aus data.js einmal in Listen zerlegen, damit das
   Vergleichen später schneller geht */
const NAME_RULES = KEYWORD_RULES.map(([emoji, category, words]) => ({ emoji, category, keywords: words.split("|") }));
const CATEGORY_RULES = TAG_RULES.map(([category, words]) => ({ category, keywords: words.split("|") }));

/* Prüft, ob ein Stichwort zu einem Text passt (Erklärung der Zeichen = ^ $ in data.js) */
function keywordMatches(text, words, keyword) {
  const mode = keyword[0];
  if (mode === "=") return words.includes(keyword.slice(1));
  if (mode === "^") return words.some((w) => w.startsWith(keyword.slice(1)));
  if (mode === "$") return words.some((w) => w.endsWith(keyword.slice(1)));
  return text.includes(keyword);
}

/* Errät aus einem Produktnamen Emoji und Kategorie.
   Gibt z. B. { emoji: "🥛", category: "milch" } zurück, oder null. */
function guessFromText(rawText) {
  const text = norm(rawText);
  if (!text) return null;
  // Einzelne Wörter, getrennt an allem, was kein Buchstabe oder keine Ziffer ist
  const words = text.split(/[^a-z0-9äöüßéèêàâîôûç]+/).filter(Boolean);
  for (const rule of NAME_RULES) {
    if (rule.keywords.some((kw) => keywordMatches(text, words, kw))) {
      return { emoji: rule.emoji, category: rule.category };
    }
  }
  return null;
}

/* Errät die Kategorie aus den Kategorie-Kürzeln von Open Food Facts.
   Von hinten nach vorne, weil die genauesten Kürzel am Ende stehen. */
function guessCategoryFromTags(tags) {
  for (let i = tags.length - 1; i >= 0; i--) {
    const tag = String(tags[i]).replace(/^[a-z]{2}:/, "");   // "en:" am Anfang entfernen
    for (const rule of CATEGORY_RULES) {
      if (rule.keywords.some((kw) => tag.includes(kw))) return rule.category;
    }
  }
  return null;
}


/* ==========================================================================
   4. DATEN ÄNDERN
   ========================================================================== */

/* Barcodes vereinheitlichen: Nur Ziffern. Amerikanische 12-stellige Codes
   (UPC) bekommen eine 0 davor, dann sind sie identisch mit der 13-stelligen
   europäischen Schreibweise (EAN). So wird dasselbe Produkt immer erkannt. */
function normalizeBarcode(code) {
  let digits = String(code || "").replace(/\D/g, "");
  if (digits.length === 12) digits = "0" + digits;
  return digits;
}

function findProductByBarcode(code) {
  return Object.values(state.products).find((p) => p.barcode && p.barcode === code) || null;
}

function findProductByName(name) {
  const wanted = norm(name);
  if (!wanted) return null;
  return Object.values(state.products).find((p) => norm(p.name) === wanted) || null;
}

/* Reihenfolge der Packungen eines Produkts: frühestes MHD zuerst,
   Packungen ohne MHD zum Schluss. Bei gleichem MHD die angebrochene zuerst. */
function comparePackages(a, b) {
  if (a.mhd !== b.mhd) {
    if (!a.mhd) return 1;
    if (!b.mhd) return -1;
    return a.mhd < b.mhd ? -1 : 1;
  }
  if (a.rest !== b.rest) return a.rest - b.rest;
  return String(a.added || "").localeCompare(String(b.added || ""));
}

/* Alle Packungen eines Produkts, wahlweise nur an einem Lagerort */
function packagesOf(productId, place) {
  return state.packages
    .filter((p) => p.productId === productId && (!place || place === "alle" || p.place === place))
    .sort(comparePackages);
}

/* Die Packung, die gerade "in Benutzung" ist: eine angebrochene, sonst die
   mit dem frühesten MHD. Ihr Füllstand erscheint im Kreisdiagramm. */
function currentPackage(packages) {
  return packages.find((p) => p.rest < 100) || packages[0] || null;
}

/* Gesamter Vorrat eines Produkts in "vollen Packungen" (2 Joghurts, einer halb = 1,5) */
function totalAmount(packages) {
  return packages.reduce((sum, p) => sum + p.rest, 0) / 100;
}

/* Legt ein neues Produkt an oder aktualisiert ein bestehendes */
function upsertProduct(existing, fields) {
  const product = existing || { id: uid(), created: new Date().toISOString() };
  Object.assign(product, fields);
  state.products[product.id] = product;
  return product;
}

/* Eine Packung ist aufgebraucht (oder wurde weggeworfen): entfernen.
   War es die letzte, bietet die App an, das Produkt auf die Einkaufsliste zu setzen. */
function consumePackage(packageId) {
  const pkg = state.packages.find((p) => p.id === packageId);
  if (!pkg) return;
  state.packages = state.packages.filter((p) => p.id !== packageId);
  saveState();
  refresh();

  const product = state.products[pkg.productId];
  if (!product) return;
  const left = packagesOf(product.id).length;
  if (left === 0 && !findOpenShoppingItem(product)) {
    showToast(`${product.name} ist aufgebraucht.`, {
      label: "Auf die Liste",
      run: () => addProductToShopping(product.id)
    });
  } else if (left === 0) {
    showToast(`${product.name} ist aufgebraucht und steht schon auf der Liste.`);
  } else {
    showToast(`Packung entfernt, noch ${left}x ${product.name} da.`);
  }
}

/* ---------- Einkaufsliste ---------- */

/* Sucht einen offenen (noch nicht gekauften) Listeneintrag für ein Produkt */
function findOpenShoppingItem(product) {
  return state.shopping.find((item) =>
    !item.done && (item.productId === product.id || norm(item.name) === norm(product.name))
  ) || null;
}

/* Das Produkt aus dem Vorrat, das zu einem Listeneintrag gehört (falls bekannt) */
function productForShoppingItem(item) {
  return (item.productId && state.products[item.productId]) || findProductByName(item.name);
}

function addShoppingItem(fields) {
  state.shopping.push({
    id: uid(),
    name: fields.name,
    emoji: fields.emoji,
    category: fields.category,
    amount: fields.amount || "",
    unit: fields.unit || "",
    productId: fields.productId || null,
    done: false,
    added: new Date().toISOString()
  });
  saveState();
}

/* Setzt ein Produkt aus dem Vorrat auf die Einkaufsliste */
function addProductToShopping(productId) {
  const product = state.products[productId];
  if (!product) return;
  if (findOpenShoppingItem(product)) {
    showToast(`${product.name} steht schon auf der Einkaufsliste.`);
    return;
  }
  addShoppingItem({ name: product.name, emoji: product.emoji, category: product.category, productId: product.id });
  refresh();
  showToast(`${product.emoji} ${product.name} steht jetzt auf der Einkaufsliste.`);
}


/* ==========================================================================
   5. BAUSTEINE FÜR DIE ANZEIGE
   ========================================================================== */

/* Kreisdiagramm für den Füllstand. Der farbige Teil zeigt, wie viel noch da ist.
   Die Farbe wechselt von Grün (viel) über Orange zu Rot (fast leer).
   Gezeichnet wird es im CSS (Klasse "pie"), hier wird nur der Wert übergeben. */
function pieHtml(rest, size) {
  const level = rest > 50 ? "high" : rest > LOW_LEVEL ? "mid" : "low";
  return `<span class="pie pie-${size} lvl-${level}" style="--p:${rest}" role="img" aria-label="noch ${rest} Prozent"></span>`;
}

/* Anzeige "MHD: 20.12.26" in der passenden Ampelfarbe */
function mhdHtml(iso) {
  if (!iso) return `<span class="mhd mhd-none">ohne MHD</span>`;
  return `<span class="mhd mhd-${mhdStatus(iso)}">MHD: ${formatDate(iso)}</span>`;
}

/* Menge auf der Einkaufsliste, z. B. "500 g" */
function amountText(item) {
  return [item.amount, item.unit].filter(Boolean).join(" ");
}

/* Auswahlliste mit allen Kategorien (für Formulare) */
function categoryOptions(selected) {
  return orderedCategories()
    .map((c) => `<option value="${c.id}" ${c.id === selected ? "selected" : ""}>${c.emoji} ${esc(c.name)}</option>`)
    .join("");
}

/* Drei Knöpfe für den Lagerort (Kühlschrank / Gefrierfach / Vorrat) */
function placeButtons(selected) {
  return Object.entries(PLACES)
    .map(([id, place]) => `<button type="button" class="seg-btn ${id === selected ? "is-active" : ""}" data-place="${id}">${place.emoji} ${place.short}</button>`)
    .join("");
}

/* Kopfzeile eines Ausklappfensters mit Titel und Schließen-Knopf */
function sheetHeader(title) {
  return `<div class="sheet-head"><h2>${title}</h2><button type="button" class="sheet-x" data-action="close-sheet" aria-label="Schließen">✕</button></div>`;
}

const view = document.getElementById("view");

/* Zeichnet die aktuelle Ansicht neu, nachdem sich Daten geändert haben */
function refresh() {
  if (ui.tab === "vorrat") refreshVorrat();
  else refreshEinkauf();
  updateBadge();
  updateNameSuggestions();
}

/* Kleine Zahl am Einkaufs-Tab: wie viele Dinge noch zu kaufen sind */
function updateBadge() {
  const open = state.shopping.filter((i) => !i.done).length;
  const badge = document.getElementById("shop-badge");
  badge.hidden = open === 0;
  badge.textContent = open;
}

/* Füllt die Vorschlagsliste für Namensfelder mit allen bekannten Produkten */
function updateNameSuggestions() {
  const names = new Set(Object.values(state.products).map((p) => p.name));
  state.shopping.forEach((i) => names.add(i.name));
  document.getElementById("product-names").innerHTML =
    [...names].sort((a, b) => a.localeCompare(b, "de")).map((n) => `<option value="${esc(n)}"></option>`).join("");
}

/* Wechselt zwischen den Tabs "Vorrat" und "Einkauf" */
function switchTab(tab) {
  ui.tab = tab;
  document.querySelectorAll(".tab").forEach((btn) => btn.classList.toggle("is-active", btn.dataset.tab === tab));
  document.getElementById("view-title").textContent = tab === "vorrat" ? "Vorrat" : "Einkaufsliste";
  document.getElementById("add-manual-btn").hidden = tab !== "vorrat";
  if (tab === "vorrat") renderVorrat();
  else renderEinkauf();
  updateBadge();
  updateNameSuggestions();
  window.scrollTo(0, 0);
}


/* ==========================================================================
   6. ANSICHT "VORRAT"
   ========================================================================== */

/* Grundgerüst: Filter, Suche, Sortierung und ein leerer Bereich für die Liste.
   Das Gerüst wird nur beim Tab-Wechsel gebaut; danach wird nur die Liste
   erneuert, damit z. B. das Suchfeld beim Tippen nicht neu entsteht. */
function renderVorrat() {
  view.innerHTML = `
    <div class="toolbar">
      <div class="chips" id="place-chips"></div>
      <div class="toolbar-row">
        <label class="search">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/></svg>
          <input id="stock-search" type="search" placeholder="Im Vorrat suchen" autocomplete="off" value="${esc(ui.search)}">
        </label>
        <div class="segmented" id="sort-seg" aria-label="Sortierung">
          <button type="button" class="seg-btn" data-action="sort" data-sort="mhd">MHD</button>
          <button type="button" class="seg-btn" data-action="sort" data-sort="kategorie">Kategorie</button>
        </div>
      </div>
    </div>
    <div id="stock-alert"></div>
    <div id="stock-list"></div>`;

  // Beim Tippen ins Suchfeld sofort filtern
  document.getElementById("stock-search").addEventListener("input", (event) => {
    ui.search = event.target.value;
    refreshVorrat();
  });
  refreshVorrat();
}

function refreshVorrat() {
  const filter = state.settings.filter;

  // --- Filter-Knöpfe mit Anzahl der Packungen je Lagerort ---
  const countAt = (place) => state.packages.filter((p) => place === "alle" || p.place === place).length;
  const chips = [["alle", "Alle"], ...Object.entries(PLACES).map(([id, p]) => [id, `${p.emoji} ${p.short}`])];
  document.getElementById("place-chips").innerHTML = chips
    .map(([id, label]) => `<button type="button" class="chip ${filter === id ? "is-active" : ""}" data-action="place-filter" data-place="${id}">${label} <span class="chip-count">${countAt(id)}</span></button>`)
    .join("");

  // --- Sortier-Knöpfe hervorheben ---
  document.querySelectorAll("#sort-seg .seg-btn").forEach((b) => b.classList.toggle("is-active", b.dataset.sort === state.settings.sort));

  // --- Packungen nach Produkt gruppieren ---
  const search = norm(ui.search);
  const groups = [];
  Object.values(state.products).forEach((product) => {
    const pkgs = packagesOf(product.id, filter);
    if (!pkgs.length) return;
    if (search && !norm(`${product.name} ${product.brand || ""}`).includes(search)) return;
    groups.push({ product, pkgs });
  });

  // --- Hinweis auf abgelaufene und bald ablaufende Packungen ---
  const visiblePkgs = groups.flatMap((g) => g.pkgs);
  const expired = visiblePkgs.filter((p) => mhdStatus(p.mhd) === "expired").length;
  const soon = visiblePkgs.filter((p) => mhdStatus(p.mhd) === "soon").length;
  const alertParts = [];
  if (expired) alertParts.push(`<b class="txt-expired">${expired} abgelaufen</b>`);
  if (soon) alertParts.push(`<b class="txt-soon">${soon} ${soon === 1 ? "läuft" : "laufen"} bald ab</b>`);
  document.getElementById("stock-alert").innerHTML = alertParts.length
    ? `<div class="alert">⚠️ ${alertParts.join(" · ")}</div>` : "";

  // --- Leerer Zustand ---
  const list = document.getElementById("stock-list");
  if (!groups.length) {
    list.innerHTML = state.packages.length
      ? `<div class="empty"><p>Hier ist nichts zu finden.</p></div>`
      : `<div class="empty">
           <div class="empty-emoji">🧊</div>
           <p><strong>Dein Vorrat ist noch leer.</strong><br>Scanne den Barcode eines Produkts, um es einzuräumen.</p>
           <button type="button" class="btn-primary" data-action="scan">Barcode scannen</button>
           <button type="button" class="btn-link" data-action="no-barcode">Produkt ohne Barcode hinzufügen</button>
         </div>`;
    return;
  }

  // --- Liste zeichnen: nach MHD in einer Liste oder nach Kategorie in Abschnitten ---
  const byMhd = (a, b) => comparePackages(a.pkgs[0], b.pkgs[0]) || a.product.name.localeCompare(b.product.name, "de");
  if (state.settings.sort === "mhd") {
    groups.sort(byMhd);
    list.innerHTML = `<div class="card-list">${groups.map(groupHtml).join("")}</div>`;
  } else {
    list.innerHTML = orderedCategories().map((cat) => {
      const inCat = groups.filter((g) => getCategory(g.product.category).id === cat.id).sort(byMhd);
      if (!inCat.length) return "";
      return `<h3 class="section-title">${cat.emoji} ${esc(cat.name)}</h3><div class="card-list">${inCat.map(groupHtml).join("")}</div>`;
    }).join("");
  }
}

/* Eine Zeile im Vorrat, z. B. "🥣 Joghurt 2x · MHD: 20.12.26" mit Kreisdiagramm.
   Antippen klappt die Zeile auf und zeigt jede einzelne Packung. */
function groupHtml({ product, pkgs }) {
  const next = pkgs[0];                    // Packung mit dem frühesten MHD
  const current = currentPackage(pkgs);    // Packung, die gerade benutzt wird
  const open = ui.expanded.has(product.id);
  const relative = next.mhd ? `<span class="rel rel-${mhdStatus(next.mhd)}">${relativeText(next.mhd)}</span>` : "";

  return `
    <div class="group ${open ? "is-open" : ""}">
      <div class="group-row" data-action="toggle-group" data-pid="${product.id}" role="button" tabindex="0" aria-expanded="${open}">
        <span class="item-emoji">${esc(product.emoji)}</span>
        <span class="group-main">
          <span class="group-name">${esc(product.name)} <b class="count">${pkgs.length}x</b></span>
          <span class="group-sub">${mhdHtml(next.mhd)} ${relative}</span>
        </span>
        <button type="button" class="pie-btn" data-action="edit-pkg" data-pkg="${current.id}" aria-label="Füllstand von ${esc(product.name)} ändern">
          ${pieHtml(current.rest, "md")}
        </button>
      </div>
      ${open ? groupPanelHtml(product, pkgs) : ""}
    </div>`;
}

/* Der aufgeklappte Teil: alle Packungen einzeln plus Aktionen */
function groupPanelHtml(product, pkgs) {
  const rows = pkgs.map((pkg) => {
    const details = [
      pkg.mhd ? relativeText(pkg.mhd) : "",
      PLACES[pkg.place] ? PLACES[pkg.place].name : "",
      pkg.rest < 100 ? `noch ${pkg.rest} %` : "voll"
    ].filter(Boolean).join(" · ");
    return `
      <button type="button" class="pkg-row" data-action="edit-pkg" data-pkg="${pkg.id}">
        ${pieHtml(pkg.rest, "sm")}
        <span class="pkg-main">${mhdHtml(pkg.mhd)}<small>${details}</small></span>
        <svg class="chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>
      </button>`;
  }).join("");

  const meta = [product.brand, product.size].filter(Boolean).join(" · ");
  return `
    <div class="group-panel">
      ${meta ? `<p class="panel-meta">${esc(meta)}</p>` : ""}
      ${rows}
      <div class="panel-actions">
        <button type="button" data-action="add-more" data-pid="${product.id}">＋ Packung</button>
        <button type="button" data-action="to-list" data-pid="${product.id}">🛒 Auf die Liste</button>
        <button type="button" data-action="edit-product" data-pid="${product.id}">✎ Bearbeiten</button>
      </div>
    </div>`;
}


/* ==========================================================================
   7. ANSICHT "EINKAUFSLISTE"
   ========================================================================== */

function renderEinkauf() {
  view.innerHTML = `
    <form class="shop-form" id="shop-form" autocomplete="off">
      <input id="shop-name" class="input" list="product-names" placeholder="Was brauchst du?" enterkeyhint="done" aria-label="Produkt" required>
      <div class="shop-form-row">
        <input id="shop-amount" class="input" inputmode="decimal" placeholder="Menge" aria-label="Menge (optional)">
        <select id="shop-unit" class="input" aria-label="Einheit">
          ${UNITS.map((u) => `<option value="${u}">${u || "Einheit"}</option>`).join("")}
        </select>
        <button type="submit" class="btn-primary">Hinzufügen</button>
      </div>
    </form>
    <div id="low-stock"></div>
    <div id="shop-list"></div>`;

  document.getElementById("shop-form").addEventListener("submit", onShopFormSubmit);
  refreshEinkauf();
}

/* Neuer Eintrag aus dem Formular oben */
function onShopFormSubmit(event) {
  event.preventDefault();
  const nameInput = document.getElementById("shop-name");
  const amountInput = document.getElementById("shop-amount");
  const unitSelect = document.getElementById("shop-unit");
  const name = nameInput.value.trim();
  if (!name) return;

  // Kennt die App das Produkt schon? Dann Emoji und Kategorie übernehmen,
  // sonst aus dem Namen erraten.
  const product = findProductByName(name);
  const guess = guessFromText(name);
  const category = product ? product.category : guess ? guess.category : "sonstiges";
  const emoji = product ? product.emoji : guess ? guess.emoji : getCategory(category).emoji;
  const amount = amountInput.value.trim();
  const unit = amount ? unitSelect.value : "";

  // Steht der Artikel schon offen auf der Liste? Dann nur die Menge aktualisieren.
  const existing = state.shopping.find((i) => !i.done && norm(i.name) === norm(name));
  if (existing) {
    if (amount) { existing.amount = amount; existing.unit = unit; }
    saveState();
    showToast(`${existing.name} steht schon auf der Liste${amount ? ", Menge angepasst" : ""}.`);
  } else {
    addShoppingItem({ name: product ? product.name : name, emoji, category, amount, unit, productId: product ? product.id : null });
  }

  // Formular leeren und für den nächsten Eintrag bereit machen
  nameInput.value = "";
  amountInput.value = "";
  unitSelect.value = "";
  refresh();
  nameInput.focus();
}

function refreshEinkauf() {
  // --- Vorschläge: Produkte im Vorrat, die fast leer sind ---
  const lowProducts = Object.values(state.products).filter((product) => {
    const pkgs = packagesOf(product.id);
    return pkgs.length && totalAmount(pkgs) * 100 <= LOW_LEVEL && !findOpenShoppingItem(product);
  });
  document.getElementById("low-stock").innerHTML = lowProducts.length
    ? `<div class="suggest">
         <p class="suggest-title">Wird knapp</p>
         <div class="chip-row">
           ${lowProducts.map((p) => `<button type="button" class="chip" data-action="suggest-add" data-pid="${p.id}">${pieHtml(currentPackage(packagesOf(p.id)).rest, "xs")} ${esc(p.emoji)} ${esc(p.name)} ＋</button>`).join("")}
         </div>
       </div>`
    : "";

  const list = document.getElementById("shop-list");
  const open = state.shopping.filter((i) => !i.done);
  const done = state.shopping.filter((i) => i.done);

  if (!state.shopping.length) {
    list.innerHTML = `<div class="empty"><div class="empty-emoji">🛒</div><p><strong>Die Einkaufsliste ist leer.</strong><br>Trag oben ein, was du brauchst. Die Liste wird automatisch nach den Gängen im Supermarkt sortiert.</p></div>`;
    return;
  }

  // --- Offene Einträge nach Kategorie, in der Reihenfolge des Supermarkts ---
  let html = orderedCategories().map((cat) => {
    const items = open.filter((i) => getCategory(i.category).id === cat.id)
      .sort((a, b) => a.name.localeCompare(b.name, "de"));
    if (!items.length) return "";
    return `<h3 class="section-title">${cat.emoji} ${esc(cat.name)}</h3><div class="card-list">${items.map(shopRowHtml).join("")}</div>`;
  }).join("");

  if (!open.length) html = `<div class="empty small"><p>✅ Alles erledigt!</p></div>`;

  // --- Bereits gekaufte Einträge ("im Wagen") ---
  if (done.length) {
    html += `
      <div class="done-head">
        <h3 class="section-title">Im Wagen (${done.length})</h3>
        <button type="button" class="btn-link" data-action="clear-done">Entfernen</button>
      </div>
      <div class="card-list is-done">${done.sort((a, b) => a.name.localeCompare(b.name, "de")).map(shopRowHtml).join("")}</div>`;
  }
  list.innerHTML = html;
}

/* Eine Zeile der Einkaufsliste: Abhak-Kreis, Emoji, Name, Menge und,
   falls das Produkt noch im Vorrat ist, ein Kreisdiagramm mit dem Füllstand */
function shopRowHtml(item) {
  const product = productForShoppingItem(item);
  const pkgs = product ? packagesOf(product.id) : [];
  const stock = pkgs.length
    ? `<span class="stock-chip" title="So viel ist noch zu Hause">${pieHtml(currentPackage(pkgs).rest, "sm")}<small>${pkgs.length}x da</small></span>`
    : "";
  const amount = amountText(item);
  return `
    <div class="shop-row ${item.done ? "is-done" : ""}">
      <button type="button" class="check" data-action="toggle-shop" data-id="${item.id}" aria-label="${item.done ? "Wieder auf die Liste" : "Abhaken"}" aria-pressed="${item.done}">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 12.5 4 4 8-9"/></svg>
      </button>
      <button type="button" class="shop-main" data-action="edit-shop" data-id="${item.id}">
        <span class="item-emoji">${esc(item.emoji)}</span>
        <span class="shop-name">${esc(item.name)}</span>
        ${amount ? `<span class="amount">${esc(amount)}</span>` : ""}
      </button>
      ${stock}
    </div>`;
}


/* ==========================================================================
   8. AUSKLAPPFENSTER (FORMULARE)
   ========================================================================== */

const sheetRoot = document.getElementById("sheet-root");
const sheetContent = document.getElementById("sheet-content");

/* Öffnet das Fenster mit dem übergebenen Inhalt. "setup" wird danach
   aufgerufen, um z. B. Knöpfe im neuen Inhalt mit Funktionen zu verbinden. */
function openSheet(html, setup) {
  sheetContent.innerHTML = html;
  sheetRoot.hidden = false;
  document.body.classList.add("no-scroll");
  // Erst im nächsten Bild die Klasse setzen, damit das Hochgleiten animiert wird
  requestAnimationFrame(() => sheetRoot.classList.add("is-open"));
  sheetContent.scrollTop = 0;
  if (setup) setup(sheetContent);
}

function closeSheet() {
  if (sheetRoot.hidden) return;
  sheetRoot.classList.remove("is-open");
  document.body.classList.remove("no-scroll");
  // Kurz warten, bis die Animation fertig ist, dann ganz ausblenden
  setTimeout(() => {
    if (!sheetRoot.classList.contains("is-open")) {
      sheetRoot.hidden = true;
      sheetContent.innerHTML = "";
    }
  }, 220);
}

/* Verbindet die drei Lagerort-Knöpfe in einem Formular: Antippen markiert einen
   davon. Gibt eine Funktion zurück, die den gewählten Ort liefert. */
function setupPlacePicker(container) {
  container.addEventListener("click", (event) => {
    const btn = event.target.closest("[data-place]");
    if (!btn) return;
    container.querySelectorAll("[data-place]").forEach((b) => b.classList.toggle("is-active", b === btn));
  });
  return () => {
    const active = container.querySelector(".is-active");
    return active ? active.dataset.place : "kuehlschrank";
  };
}

/* ---------- Einräumen (nach dem Scan oder ohne Barcode) ----------
   opts.product  = bereits bekanntes Produkt (z. B. nach erneutem Scan)
   opts.barcode  = gescannter Barcode
   opts.info     = Daten aus Open Food Facts
   opts.notFound = Datenbank kennt den Barcode nicht
   opts.offline  = Datenbank war nicht erreichbar */
function openAddForm(opts = {}) {
  const known = opts.product || null;
  const info = opts.info || {};
  const name = known ? known.name : info.name || "";
  const guess = guessFromText(name);
  const tagCategory = info.tags ? guessCategoryFromTags(info.tags) : null;
  const category = known ? known.category : tagCategory || (guess && guess.category) || "sonstiges";
  const emoji = known ? known.emoji : (guess && guess.emoji) || getCategory(category).emoji;
  const place = known && known.place ? known.place : getCategory(category).place;
  // MHD-Vorschlag: so lange haltbar wie beim letzten Mal (falls bekannt)
  const mhd = known && Number.isFinite(known.shelfDays) ? addDaysISO(known.shelfDays) : "";

  // Hinweis oben im Formular
  let notice = "";
  if (opts.offline) notice = `<p class="notice">📡 Keine Verbindung zur Produktdatenbank. Gib den Namen bitte selbst ein. Beim nächsten Scan erkennt die App das Produkt.</p>`;
  else if (opts.notFound || (opts.barcode && !known && !name)) notice = `<p class="notice">🔎 Dieses Produkt kennt die Datenbank noch nicht. Gib einen Namen ein. Beim nächsten Scan erkennt die App es sofort.</p>`;
  if (known) {
    const pkgs = packagesOf(known.id);
    if (pkgs.length) notice += `<p class="notice ok">Schon im Vorrat: <b>${pkgs.length}x</b>${pkgs[0].mhd ? ` · nächstes MHD ${formatDate(pkgs[0].mhd)}` : ""}</p>`;
  }

  const meta = [opts.barcode ? `Barcode ${opts.barcode}` : "", (known && known.size) || info.size || ""].filter(Boolean).join(" · ");

  openSheet(`
    ${sheetHeader("Einräumen")}
    <form class="form" id="add-form" autocomplete="off">
      ${notice}
      <div class="name-row">
        <input class="emoji-input" id="f-emoji" value="${esc(emoji)}" aria-label="Emoji (antippen zum Ändern)">
        <div class="name-fields">
          <input class="input" id="f-name" list="product-names" placeholder="Produktname" value="${esc(name)}" required>
          <input class="input input-small" id="f-brand" placeholder="Marke (optional)" value="${esc(known ? known.brand || "" : info.brand || "")}">
        </div>
      </div>
      ${meta ? `<p class="meta">${esc(meta)}</p>` : ""}

      <label class="field"><span class="label">Kategorie</span>
        <select class="input" id="f-category">${categoryOptions(category)}</select>
      </label>

      <div class="field"><span class="label">Lagerort</span>
        <div class="segmented" id="f-place">${placeButtons(place)}</div>
      </div>

      <div class="field"><span class="label">Anzahl</span>
        <div class="stepper">
          <button type="button" data-step="-1" aria-label="Eins weniger">−</button>
          <output id="f-count">1</output>
          <button type="button" data-step="1" aria-label="Eins mehr">+</button>
        </div>
      </div>

      <div class="field"><span class="label">Mindestens haltbar bis</span>
        <input class="input" type="date" id="f-mhd" value="${mhd}">
        <div class="chip-row" id="f-mhd-chips">
          ${MHD_SHORTCUTS.map((s) => `<button type="button" class="chip" data-days="${s.days}">${s.label}</button>`).join("")}
          <button type="button" class="chip" data-days="none">Ohne MHD</button>
        </div>
        ${mhd ? `<small class="hint">Vorschlag: so lange haltbar wie beim letzten Mal. Bitte kurz prüfen.</small>` : ""}
      </div>

      <button type="submit" class="btn-primary btn-block">In den Vorrat legen</button>
    </form>`, (root) => {
    const form = root.querySelector("#add-form");
    const nameInput = root.querySelector("#f-name");
    const emojiInput = root.querySelector("#f-emoji");
    const categorySelect = root.querySelector("#f-category");
    const mhdInput = root.querySelector("#f-mhd");
    const countOut = root.querySelector("#f-count");
    const getPlace = setupPlacePicker(root.querySelector("#f-place"));
    let count = 1;
    let linkedProduct = known;    // Produkt, mit dem dieses Formular verbunden ist
    // Merkt sich, ob der Nutzer Emoji oder Kategorie selbst geändert hat.
    // Dann überschreibt das automatische Erraten seine Wahl nicht mehr.
    const touched = { emoji: Boolean(known), category: Boolean(known) };

    emojiInput.addEventListener("input", () => { touched.emoji = true; });
    emojiInput.addEventListener("focus", () => emojiInput.select());
    categorySelect.addEventListener("change", () => {
      touched.category = true;
      if (!touched.emoji) emojiInput.value = getCategory(categorySelect.value).emoji;
    });

    // Beim Tippen des Namens: bekanntes Produkt übernehmen oder Emoji/Kategorie erraten
    nameInput.addEventListener("input", () => {
      const match = !opts.barcode && !known ? findProductByName(nameInput.value) : null;
      if (match) {
        linkedProduct = match;
        emojiInput.value = match.emoji;
        categorySelect.value = match.category;
        root.querySelectorAll("#f-place [data-place]").forEach((b) => b.classList.toggle("is-active", b.dataset.place === match.place));
        if (Number.isFinite(match.shelfDays) && !mhdInput.value) mhdInput.value = addDaysISO(match.shelfDays);
        return;
      }
      if (!known) linkedProduct = null;
      const g = guessFromText(nameInput.value);
      if (!g) return;
      if (!touched.category) {
        categorySelect.value = g.category;
        root.querySelectorAll("#f-place [data-place]").forEach((b) => b.classList.toggle("is-active", b.dataset.place === getCategory(g.category).place));
      }
      if (!touched.emoji) emojiInput.value = g.emoji;
    });

    // Plus/Minus für die Anzahl
    root.querySelector(".stepper").addEventListener("click", (event) => {
      const btn = event.target.closest("[data-step]");
      if (!btn) return;
      count = Math.min(99, Math.max(1, count + Number(btn.dataset.step)));
      countOut.textContent = count;
    });

    // Schnellknöpfe für das MHD
    root.querySelector("#f-mhd-chips").addEventListener("click", (event) => {
      const btn = event.target.closest("[data-days]");
      if (!btn) return;
      mhdInput.value = btn.dataset.days === "none" ? "" : addDaysISO(Number(btn.dataset.days));
    });

    // Neue Produkte: Cursor gleich ins Namensfeld setzen
    if (!name) setTimeout(() => nameInput.focus(), 250);

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const productName = nameInput.value.trim();
      if (!productName) return;
      const chosenCategory = categorySelect.value;
      saveNewPackages({
        product: linkedProduct || (opts.barcode ? findProductByBarcode(opts.barcode) : null) || (!opts.barcode ? findProductByName(productName) : null),
        barcode: opts.barcode || null,
        name: productName,
        brand: root.querySelector("#f-brand").value.trim(),
        size: (known && known.size) || info.size || "",
        emoji: firstEmoji(emojiInput.value) || getCategory(chosenCategory).emoji,
        category: chosenCategory,
        place: getPlace(),
        count,
        mhd: mhdInput.value || null
      });
    });
  });
}

/* Speichert die eingeräumten Packungen und hakt das Produkt auf der Einkaufsliste ab */
function saveNewPackages(data) {
  const fields = {
    name: data.name,
    brand: data.brand,
    emoji: data.emoji,
    category: data.category,
    place: data.place
  };
  if (data.size) fields.size = data.size;
  if (data.barcode && (!data.product || !data.product.barcode)) fields.barcode = data.barcode;
  // Haltbarkeit merken, um sie beim nächsten Mal vorzuschlagen
  if (data.mhd && daysUntil(data.mhd) >= 0) fields.shelfDays = daysUntil(data.mhd);
  const product = upsertProduct(data.product, fields);

  const now = new Date().toISOString();
  for (let i = 0; i < data.count; i++) {
    state.packages.push({ id: uid(), productId: product.id, place: data.place, mhd: data.mhd, rest: 100, added: now });
  }

  // Wenn das Produkt auf der Einkaufsliste stand, ist es jetzt gekauft
  const listItem = findOpenShoppingItem(product);
  if (listItem) {
    listItem.done = true;
    listItem.productId = product.id;
  }

  // Filter und Suche zurücksetzen, falls das neue Produkt sonst unsichtbar wäre
  if (state.settings.filter !== "alle" && state.settings.filter !== data.place) state.settings.filter = "alle";
  ui.search = "";
  const searchInput = document.getElementById("stock-search");
  if (searchInput) searchInput.value = "";

  saveState();
  closeSheet();
  if (ui.tab !== "vorrat") switchTab("vorrat");
  else refresh();
  showToast(`${data.count}x ${product.emoji} ${product.name} eingeräumt${listItem ? " und auf der Liste abgehakt" : ""}.`);
}

/* ---------- Packung bearbeiten: Füllstand, MHD, Lagerort ---------- */
function openPackageSheet(packageId) {
  const pkg = state.packages.find((p) => p.id === packageId);
  if (!pkg) return;
  const product = state.products[pkg.productId] || { name: "Produkt", emoji: "📦" };
  const meta = [product.brand, product.size].filter(Boolean).join(" · ");

  openSheet(`
    ${sheetHeader(`${esc(product.emoji)} ${esc(product.name)}`)}
    <div class="form">
      ${meta ? `<p class="meta">${esc(meta)}</p>` : ""}
      <div class="level-box">
        <span id="p-pie">${pieHtml(pkg.rest, "xl")}</span>
        <div class="level-text"><strong id="p-percent">${pkg.rest} %</strong><span>noch da</span></div>
      </div>
      <!-- Schieberegler: wie viel ist nach dem Kochen noch übrig? -->
      <input type="range" id="p-range" class="range" min="0" max="100" step="5" value="${pkg.rest}" aria-label="Füllstand in Prozent">
      <div class="chip-row level-chips" id="p-chips">
        <button type="button" class="chip" data-level="100">Voll</button>
        <button type="button" class="chip" data-level="75">¾</button>
        <button type="button" class="chip" data-level="50">Halb</button>
        <button type="button" class="chip" data-level="25">¼</button>
        <button type="button" class="chip" data-level="10">Fast leer</button>
      </div>

      <label class="field"><span class="label">Mindestens haltbar bis</span>
        <input class="input" type="date" id="p-mhd" value="${pkg.mhd || ""}">
      </label>

      <div class="field"><span class="label">Lagerort</span>
        <div class="segmented" id="p-place">${placeButtons(pkg.place)}</div>
      </div>

      <div class="btn-row">
        <button type="button" class="btn-secondary" id="p-used">Aufgebraucht</button>
        <button type="button" class="btn-primary" id="p-save">Speichern</button>
      </div>
    </div>`, (root) => {
    const range = root.querySelector("#p-range");
    const getPlace = setupPlacePicker(root.querySelector("#p-place"));

    // Kreisdiagramm und Prozentzahl sofort mitbewegen
    const showLevel = (value) => {
      root.querySelector("#p-pie").innerHTML = pieHtml(value, "xl");
      root.querySelector("#p-percent").textContent = value === 0 ? "leer" : `${value} %`;
    };
    range.addEventListener("input", () => showLevel(Number(range.value)));
    root.querySelector("#p-chips").addEventListener("click", (event) => {
      const btn = event.target.closest("[data-level]");
      if (!btn) return;
      range.value = btn.dataset.level;
      showLevel(Number(range.value));
    });

    root.querySelector("#p-used").addEventListener("click", () => {
      closeSheet();
      consumePackage(pkg.id);
    });

    root.querySelector("#p-save").addEventListener("click", () => {
      const rest = clampPercent(range.value);
      closeSheet();
      // Auf 0 % geschoben heißt: aufgebraucht
      if (rest === 0) { consumePackage(pkg.id); return; }
      pkg.rest = rest;
      pkg.mhd = root.querySelector("#p-mhd").value || null;
      pkg.place = getPlace();
      saveState();
      refresh();
      showToast(`Gespeichert: ${product.name} noch ${rest} %.`);
    });
  });
}

/* ---------- Produkt bearbeiten (Name, Emoji, Kategorie) ---------- */
function openProductSheet(productId) {
  const product = state.products[productId];
  if (!product) return;
  const count = packagesOf(product.id).length;

  openSheet(`
    ${sheetHeader("Produkt bearbeiten")}
    <form class="form" id="product-form" autocomplete="off">
      <div class="name-row">
        <input class="emoji-input" id="e-emoji" value="${esc(product.emoji)}" aria-label="Emoji">
        <div class="name-fields">
          <input class="input" id="e-name" value="${esc(product.name)}" placeholder="Produktname" required>
          <input class="input input-small" id="e-brand" value="${esc(product.brand || "")}" placeholder="Marke (optional)">
        </div>
      </div>
      ${product.barcode ? `<p class="meta">Barcode ${esc(product.barcode)}</p>` : ""}
      <label class="field"><span class="label">Kategorie</span>
        <select class="input" id="e-category">${categoryOptions(product.category)}</select>
      </label>
      <button type="submit" class="btn-primary btn-block">Speichern</button>
      ${count ? `<button type="button" class="btn-danger btn-block" id="e-remove">Alle ${count} Packungen entfernen</button>` : ""}
    </form>`, (root) => {
    root.querySelector("#e-emoji").addEventListener("focus", (e) => e.target.select());

    root.querySelector("#product-form").addEventListener("submit", (event) => {
      event.preventDefault();
      const name = root.querySelector("#e-name").value.trim();
      if (!name) return;
      const category = root.querySelector("#e-category").value;
      upsertProduct(product, {
        name,
        brand: root.querySelector("#e-brand").value.trim(),
        emoji: firstEmoji(root.querySelector("#e-emoji").value) || getCategory(category).emoji,
        category
      });
      // Offene Listeneinträge dieses Produkts gleich mit anpassen
      state.shopping.filter((i) => i.productId === product.id && !i.done)
        .forEach((i) => Object.assign(i, { name: product.name, emoji: product.emoji, category: product.category }));
      saveState();
      closeSheet();
      refresh();
    });

    const removeBtn = root.querySelector("#e-remove");
    if (removeBtn) removeBtn.addEventListener("click", () => {
      if (!confirm(`Alle Packungen von „${product.name}“ aus dem Vorrat entfernen?`)) return;
      state.packages = state.packages.filter((p) => p.productId !== product.id);
      ui.expanded.delete(product.id);
      saveState();
      closeSheet();
      refresh();
      showToast(`${product.name} aus dem Vorrat entfernt.`, { label: "Auf die Liste", run: () => addProductToShopping(product.id) });
    });
  });
}

/* ---------- Eintrag der Einkaufsliste bearbeiten ---------- */
function openShopSheet(itemId) {
  const item = state.shopping.find((i) => i.id === itemId);
  if (!item) return;

  openSheet(`
    ${sheetHeader("Eintrag bearbeiten")}
    <form class="form" id="shop-edit" autocomplete="off">
      <div class="name-row">
        <input class="emoji-input" id="s-emoji" value="${esc(item.emoji)}" aria-label="Emoji">
        <div class="name-fields">
          <input class="input" id="s-name" value="${esc(item.name)}" placeholder="Name" required>
        </div>
      </div>
      <div class="field"><span class="label">Menge</span>
        <div class="shop-form-row">
          <input class="input" id="s-amount" inputmode="decimal" value="${esc(item.amount)}" placeholder="z. B. 2 oder 500">
          <select class="input" id="s-unit">${UNITS.map((u) => `<option value="${u}" ${u === item.unit ? "selected" : ""}>${u || "Einheit"}</option>`).join("")}</select>
        </div>
      </div>
      <label class="field"><span class="label">Kategorie (Gang im Supermarkt)</span>
        <select class="input" id="s-category">${categoryOptions(getCategory(item.category).id)}</select>
      </label>
      <button type="submit" class="btn-primary btn-block">Speichern</button>
      <button type="button" class="btn-danger btn-block" id="s-delete">Von der Liste löschen</button>
    </form>`, (root) => {
    root.querySelector("#s-emoji").addEventListener("focus", (e) => e.target.select());

    root.querySelector("#shop-edit").addEventListener("submit", (event) => {
      event.preventDefault();
      const name = root.querySelector("#s-name").value.trim();
      if (!name) return;
      const amount = root.querySelector("#s-amount").value.trim();
      const category = root.querySelector("#s-category").value;
      Object.assign(item, {
        name,
        amount,
        unit: amount ? root.querySelector("#s-unit").value : "",
        category,
        emoji: firstEmoji(root.querySelector("#s-emoji").value) || getCategory(category).emoji
      });
      saveState();
      closeSheet();
      refresh();
    });

    root.querySelector("#s-delete").addEventListener("click", () => {
      state.shopping = state.shopping.filter((i) => i.id !== item.id);
      saveState();
      closeSheet();
      refresh();
    });
  });
}

/* ---------- Einstellungen ---------- */
function openSettings() {
  openSheet(`
    ${sheetHeader("Einstellungen")}
    <div class="form">
      <h3 class="sub-title">Reihenfolge im Supermarkt</h3>
      <p class="hint">So sortiert die App deine Einkaufsliste. Voreingestellt ist der typische Weg durch eine Lidl- oder Aldi-Filiale. Mit den Pfeilen kannst du sie an deinen Markt anpassen.</p>
      <ol class="order-list" id="order-list"></ol>
      <button type="button" class="btn-secondary btn-block" id="order-reset">Lidl/Aldi-Reihenfolge wiederherstellen</button>

      <h3 class="sub-title">Datensicherung</h3>
      <p class="hint">Deine Daten liegen nur auf diesem iPhone. Sichere sie ab und zu als Datei, z. B. in iCloud Drive. So kannst du sie nach einem Gerätewechsel wieder laden.</p>
      <div class="btn-row">
        <button type="button" class="btn-secondary" id="backup-export">Sichern</button>
        <button type="button" class="btn-secondary" id="backup-import">Sicherung laden</button>
      </div>
      <input type="file" id="backup-file" accept="application/json,.json" hidden>

      <h3 class="sub-title">Über die App</h3>
      <p class="hint">Produktnamen und Kategorien stammen aus <a href="https://de.openfoodfacts.org" target="_blank" rel="noopener">Open Food Facts</a>, einer freien Datenbank (Lizenz ODbL). Die Barcode-Erkennung nutzt die freien Bibliotheken barcode-detector und zxing-wasm (MIT-Lizenz).</p>
    </div>`, (root) => {
    const listEl = root.querySelector("#order-list");

    // Zeichnet die Kategorien mit Pfeil-Knöpfen zum Verschieben
    const drawOrder = () => {
      const order = state.settings.order;
      listEl.innerHTML = order.map((id, i) => {
        const c = getCategory(id);
        return `<li>
          <span>${c.emoji} ${esc(c.name)}</span>
          <span class="order-btns">
            <button type="button" data-move="-1" data-index="${i}" ${i === 0 ? "disabled" : ""} aria-label="${esc(c.name)} nach oben">▲</button>
            <button type="button" data-move="1" data-index="${i}" ${i === order.length - 1 ? "disabled" : ""} aria-label="${esc(c.name)} nach unten">▼</button>
          </span>
        </li>`;
      }).join("");
    };
    drawOrder();

    listEl.addEventListener("click", (event) => {
      const btn = event.target.closest("[data-move]");
      if (!btn) return;
      const i = Number(btn.dataset.index);
      const j = i + Number(btn.dataset.move);
      const order = state.settings.order;
      [order[i], order[j]] = [order[j], order[i]];   // die beiden Einträge tauschen
      saveState();
      drawOrder();
      refresh();
    });

    root.querySelector("#order-reset").addEventListener("click", () => {
      state.settings.order = fixCategoryOrder([]);
      saveState();
      drawOrder();
      refresh();
    });

    root.querySelector("#backup-export").addEventListener("click", exportBackup);
    const fileInput = root.querySelector("#backup-file");
    root.querySelector("#backup-import").addEventListener("click", () => fileInput.click());
    fileInput.addEventListener("change", () => {
      if (fileInput.files[0]) importBackup(fileInput.files[0]);
      fileInput.value = "";
    });
  });
}

/* Speichert alle Daten als Datei. Auf dem iPhone öffnet sich das Teilen-Menü,
   dort kann man "In Dateien sichern" wählen. */
async function exportBackup() {
  const json = JSON.stringify(state, null, 2);
  const fileName = `kuehlschrank-sicherung-${todayISO()}.json`;
  const file = new File([json], fileName, { type: "application/json" });
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: "Kühlschrank-Sicherung" });
      return;
    }
  } catch (error) {
    if (error && error.name === "AbortError") return;   // Nutzer hat abgebrochen
  }
  // Ersatzweg: Datei direkt herunterladen
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

/* Lädt eine Sicherungsdatei und ersetzt die aktuellen Daten */
async function importBackup(file) {
  try {
    const data = JSON.parse(await file.text());
    if (!data || !Array.isArray(data.packages) || typeof data.products !== "object") throw new Error("kein Backup");
    if (!confirm("Sicherung laden? Die aktuellen Daten in der App werden dabei ersetzt.")) return;
    state = normalizeState(data);
    saveState();
    closeSheet();
    switchTab(ui.tab);
    showToast("Sicherung geladen.");
  } catch (error) {
    showToast("Diese Datei ist keine gültige Sicherung.");
  }
}

/* ---------- Barcode von Hand eintippen ---------- */
function openManualBarcode() {
  openSheet(`
    ${sheetHeader("Barcode eintippen")}
    <form class="form" id="code-form" autocomplete="off">
      <p class="hint">Gib die Ziffern unter dem Strichcode ein (meist 8 oder 13 Stellen).</p>
      <input class="input input-code" id="code-input" inputmode="numeric" pattern="[0-9 ]*" placeholder="z. B. 4012345678901" required>
      <button type="submit" class="btn-primary btn-block">Produkt suchen</button>
    </form>`, (root) => {
    const input = root.querySelector("#code-input");
    setTimeout(() => input.focus(), 250);
    root.querySelector("#code-form").addEventListener("submit", (event) => {
      event.preventDefault();
      handleBarcode(input.value);
    });
  });
}


/* ==========================================================================
   9. BARCODE-SCANNER UND PRODUKTDATENBANK
   ========================================================================== */

const scannerEl = document.getElementById("scanner");
const video = document.getElementById("scanner-video");
const scanner = {
  active: false,                          // läuft der Scanner gerade?
  stream: null,                           // das Kamerabild
  timer: null,                            // Zeitgeber für den nächsten Erkennungsversuch
  canvas: document.createElement("canvas"),
  detector: null,                         // der Barcode-Leser (wird beim ersten Mal geladen)
  detectorName: "",                       // welcher der Lese-Wege funktioniert hat
  loading: null                           // läuft das Laden gerade?
};

function setScanHint(text) {
  document.getElementById("scanner-hint").textContent = text;
}

/* Kleingedruckte Zusatzinfo unter dem Hinweis (z. B. Fehlergründe) */
function setScanDetail(text) {
  const el = document.getElementById("scanner-detail");
  el.textContent = text;
  el.hidden = !text;
}

/* Lädt eine zusätzliche Skriptdatei erst, wenn sie gebraucht wird */
function loadScript(src) {
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src;
    script.onload = resolve;
    script.onerror = () => reject(new Error(`${src} konnte nicht geladen werden`));
    document.head.appendChild(script);
  });
}

/* ---------- Barcode-Leser besorgen ----------
   Es gibt mehrere Wege, einen Barcode zu lesen. Die App probiert sie der Reihe
   nach durch und nimmt den ersten, der funktioniert:
     1. Ein im Browser eingebauter Leser ("BarcodeDetector"). Safari hat ihn
        bisher nicht, Chrome auf Android schon.
     2. Die schnelle Bibliothek "zxing-wasm" aus den Dateien der App
        (barcode-detector.js und zxing_reader.wasm).
     3. Dieselbe Bibliothek aus dem Internet, falls diese Dateien beim
        Hochladen auf GitHub vergessen wurden.
     4. Eine langsamere Ersatz-Bibliothek in reinem JavaScript ("zxing-js").
        Sie läuft auch, wenn das iPhone WebAssembly abschaltet, z. B. im
        Blockierungsmodus (Einstellungen › Datenschutz & Sicherheit).
     5. Dieselbe Ersatz-Bibliothek aus dem Internet.
   Jeder Weg muss zuerst einen Test-Barcode richtig lesen. Nur dann wird er benutzt. */

const BARCODE_FORMATS = ["ean_13", "ean_8", "upc_a", "upc_e"];   // die Barcode-Arten auf Lebensmitteln
const TEST_CODE = "4006381333931";                                 // beliebiger gültiger EAN-13-Code zum Testen
const LOAD_TIMEOUT_MS = 20000;                                     // so lange darf ein Weg höchstens laden

/* Wo die Bibliotheken liegen: direkt neben index.html (ohne Unterordner, damit
   das Hochladen auf GitHub einfach bleibt) und als Ersatz im Internet (jsDelivr) */
const SCANNER_SOURCES = {
  wasmLocal: {
    script: "barcode-detector.js?v=3",
    wasm: (file) => new URL(file, document.baseURI).href
  },
  wasmOnline: {
    script: "https://cdn.jsdelivr.net/npm/barcode-detector@3.2.6/dist/iife/ponyfill.js",
    wasm: (file) => `https://fastly.jsdelivr.net/npm/zxing-wasm@3.1.9/dist/reader/${file}`
  },
  jsLocal: "zxing-library.min.js?v=1",
  jsOnline: "https://cdn.jsdelivr.net/npm/@zxing/library@0.23.0/umd/index.min.js"
};

/* Bricht ab, wenn etwas zu lange dauert (statt ewig "Scanner wird geladen …" zu zeigen) */
function withTimeout(promise, ms, what) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error(`${what} hat zu lange gedauert`)), ms))
  ]);
}

/* Zeichnet einen EAN-13-Barcode auf eine Zeichenfläche. Damit prüft die App,
   ob ein Leser wirklich funktioniert, bevor sie ihn benutzt.
   Ein EAN-13-Code besteht aus 95 schmalen Streifen: Start, 6 Ziffern links,
   Mitte, 6 Ziffern rechts, Ende. Jede Ziffer wird als 7 Streifen geschrieben. */
function drawTestBarcode(code) {
  const L = ["0001101", "0011001", "0010011", "0111101", "0100011", "0110001", "0101111", "0111011", "0110111", "0001011"];
  const G = ["0100111", "0110011", "0011011", "0100001", "0011101", "0111001", "0000101", "0010001", "0001001", "0010111"];
  const R = L.map((p) => p.replace(/./g, (bit) => (bit === "0" ? "1" : "0")));
  // Die erste Ziffer steckt in der Mischung aus L- und G-Mustern der linken Hälfte
  const parity = ["LLLLLL", "LLGLGG", "LLGGLG", "LLGGGL", "LGLLGG", "LGGLLG", "LGGGLL", "LGLGLG", "LGLGGL", "LGGLGL"][Number(code[0])];
  let bits = "101";
  for (let i = 1; i <= 6; i++) bits += (parity[i - 1] === "L" ? L : G)[Number(code[i])];
  bits += "01010";
  for (let i = 7; i <= 12; i++) bits += R[Number(code[i])];
  bits += "101";

  const bar = 3;                 // Breite eines Streifens in Pixeln
  const margin = 12 * bar;       // weißer Rand links und rechts
  const canvas = document.createElement("canvas");
  canvas.width = bits.length * bar + margin * 2;
  canvas.height = 120;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#000";
  for (let i = 0; i < bits.length; i++) {
    if (bits[i] === "1") ctx.fillRect(margin + i * bar, 10, bar, 100);
  }
  return canvas;
}

/* Weg 1: im Browser eingebauter Leser */
async function createNativeDetector() {
  if (!("BarcodeDetector" in window)) throw new Error("nicht vorhanden");
  const supported = await window.BarcodeDetector.getSupportedFormats();
  const usable = BARCODE_FORMATS.filter((f) => supported.includes(f));
  if (!usable.length) throw new Error("kann keine EAN-Codes lesen");
  return new window.BarcodeDetector({ formats: usable });
}

/* Wege 2 und 3: zxing-wasm (schnell, braucht WebAssembly) */
async function createWasmDetector(source) {
  if (typeof WebAssembly !== "object") throw new Error("WebAssembly ist ausgeschaltet (Blockierungsmodus?)");
  if (!window.BarcodeDetectionAPI) await loadScript(source.script);
  const api = window.BarcodeDetectionAPI;
  // Einen eventuell fehlgeschlagenen früheren Ladeversuch vergessen
  if (api.purgeZXingModule) api.purgeZXingModule();
  // Der Bibliothek sagen, wo ihre Erkennungsdatei (.wasm) liegt
  api.setZXingModuleOverrides({
    locateFile: (path, prefix) => (path.endsWith(".wasm") ? source.wasm(path) : prefix + path)
  });
  return new api.BarcodeDetector({ formats: BARCODE_FORMATS });
}

/* Wege 4 und 5: zxing-js (reines JavaScript, langsamer, läuft aber überall).
   Diese Bibliothek hat eine andere Bedienung. Deshalb wird sie hier so
   "verpackt", dass sie sich genauso benutzen lässt wie die anderen Leser:
   detect(bild) liefert eine Liste gefundener Codes. */
async function createJsDetector(script) {
  if (!window.ZXing) await loadScript(script);
  const Z = window.ZXing;
  const hints = new Map();
  hints.set(Z.DecodeHintType.POSSIBLE_FORMATS, [Z.BarcodeFormat.EAN_13, Z.BarcodeFormat.EAN_8, Z.BarcodeFormat.UPC_A, Z.BarcodeFormat.UPC_E]);
  const reader = new Z.MultiFormatReader();
  reader.setHints(hints);
  return {
    async detect(canvas) {
      try {
        // Bild in Helligkeitswerte umwandeln, in Schwarz/Weiß zerlegen, dann lesen
        const bitmap = new Z.BinaryBitmap(new Z.HybridBinarizer(new Z.HTMLCanvasElementLuminanceSource(canvas)));
        return [{ rawValue: reader.decodeWithState(bitmap).getText() }];
      } catch (error) {
        return [];   // kein Barcode im Bild: das ist der Normalfall zwischen zwei Treffern
      } finally {
        reader.reset();
      }
    }
  };
}

/* Liefert den Barcode-Leser. Läuft das Laden schon, wird auf denselben
   Ladevorgang gewartet, statt ein zweites Mal von vorn zu beginnen. */
function getDetector() {
  if (scanner.detector) return Promise.resolve(scanner.detector);
  if (!scanner.loading) {
    scanner.loading = findWorkingDetector().finally(() => { scanner.loading = null; });
  }
  return scanner.loading;
}

/* Probiert alle Wege der Reihe nach durch. Merkt sich den ersten, der klappt.
   Klappt keiner, enthält der Fehler die Gründe aller Versuche. */
async function findWorkingDetector() {
  const attempts = [
    ["eingebaut", () => createNativeDetector()],
    ["zxing-wasm (App)", () => createWasmDetector(SCANNER_SOURCES.wasmLocal)],
    ["zxing-wasm (Internet)", () => createWasmDetector(SCANNER_SOURCES.wasmOnline)],
    ["zxing-js (App)", () => createJsDetector(SCANNER_SOURCES.jsLocal)],
    ["zxing-js (Internet)", () => createJsDetector(SCANNER_SOURCES.jsOnline)]
  ];
  const testImage = drawTestBarcode(TEST_CODE);
  const problems = [];

  for (const [name, create] of attempts) {
    try {
      const detector = await withTimeout(create(), LOAD_TIMEOUT_MS, name);
      const found = await withTimeout(detector.detect(testImage), LOAD_TIMEOUT_MS, name);
      if (!found.some((c) => c.rawValue === TEST_CODE)) throw new Error("liest den Test-Barcode nicht");
      scanner.detector = detector;
      scanner.detectorName = name;
      return detector;
    } catch (error) {
      problems.push(`${name}: ${error && error.message ? error.message : error}`);
    }
  }
  const error = new Error("Kein Barcode-Leser funktioniert");
  error.details = problems;
  throw error;
}

/* Öffnet die Kamera und sucht laufend nach einem Barcode */
async function openScanner() {
  closeSheet();
  scannerEl.hidden = false;
  scanner.active = true;
  setScanHint("Kamera wird gestartet …");
  setScanDetail("");

  // Den Barcode-Leser schon laden, während die Kamera startet: das spart Zeit
  const detectorPromise = getDetector();
  detectorPromise.catch(() => {});   // Fehler werden weiter unten behandelt

  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    setScanHint("Die Kamera ist hier nicht verfügbar. Die App muss über https:// geöffnet werden. Du kannst die Nummer auch eintippen.");
    return;
  }

  try {
    // Rückkamera ("environment") in guter Auflösung anfordern
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } }
    });
    if (!scanner.active) { stream.getTracks().forEach((t) => t.stop()); return; }   // inzwischen abgebrochen
    scanner.stream = stream;
    video.srcObject = stream;
    await video.play().catch(() => {});
  } catch (error) {
    setScanHint(error && error.name === "NotAllowedError"
      ? "Kein Zugriff auf die Kamera. Erlaube ihn in den iPhone-Einstellungen (Safari › Kamera) oder tippe die Nummer ein."
      : "Die Kamera konnte nicht gestartet werden. Tippe die Nummer ein.");
    return;
  }

  let detector;
  try {
    if (!scanner.detector) setScanHint("Scanner wird geladen …");
    detector = await detectorPromise;
  } catch (error) {
    console.error(error, error.details);
    if (!scanner.active) return;
    setScanHint("Der Scanner konnte nicht geladen werden. Schließe die App ganz und öffne sie mit Internet erneut.");
    // Die genauen Gründe klein darunter anzeigen, damit man den Fehler finden kann
    setScanDetail((error.details || [String(error)]).join("\n"));
    return;
  }
  if (!scanner.active) return;
  setScanHint("Halte den Barcode in den Rahmen");
  scanLoop(detector);
}

/* Etwa sechsmal pro Sekunde ein Bild aus der Mitte des Kamerabilds prüfen */
function scanLoop(detector) {
  const context = scanner.canvas.getContext("2d", { willReadFrequently: true });
  const tick = async () => {
    if (!scanner.active) return;
    try {
      if (video.readyState >= 2 && video.videoWidth) {
        // Nur den mittleren Streifen auswerten (dort ist der Rahmen): schneller und genauer
        const vw = video.videoWidth;
        const vh = video.videoHeight;
        const sw = Math.round(vw * 0.9);
        const sh = Math.round(Math.min(vh * 0.5, vw * 0.6));
        const sx = Math.round((vw - sw) / 2);
        const sy = Math.round((vh - sh) / 2);
        const scale = Math.min(1, 1280 / sw);     // sehr große Bilder verkleinern
        scanner.canvas.width = Math.round(sw * scale);
        scanner.canvas.height = Math.round(sh * scale);
        context.drawImage(video, sx, sy, sw, sh, 0, 0, scanner.canvas.width, scanner.canvas.height);

        const codes = await detector.detect(scanner.canvas);
        const hit = codes.find((c) => /^\d{8,14}$/.test(c.rawValue));
        if (hit && scanner.active) {
          scannerEl.classList.add("is-hit");      // kurzes grünes Aufleuchten
          setTimeout(() => {
            scannerEl.classList.remove("is-hit");
            stopScanner();
            handleBarcode(hit.rawValue);
          }, 180);
          return;
        }
      }
    } catch (error) {
      // Ein einzelnes unlesbares Bild ist normal: einfach weitermachen
    }
    scanner.timer = setTimeout(tick, 150);
  };
  tick();
}

/* Kamera ausschalten und Scanner schließen */
function stopScanner() {
  scanner.active = false;
  clearTimeout(scanner.timer);
  if (scanner.stream) scanner.stream.getTracks().forEach((t) => t.stop());
  scanner.stream = null;
  video.srcObject = null;
  scannerEl.hidden = true;
}

/* Ein Barcode wurde gelesen oder eingetippt: Produkt suchen und Formular öffnen */
async function handleBarcode(raw) {
  const code = normalizeBarcode(raw);
  if (code.length < 8) {
    showToast("Diese Nummer ist zu kurz für einen Barcode.");
    return;
  }

  // Schon einmal gescannt? Dann sofort einräumen, ohne Internet.
  const known = findProductByBarcode(code);
  if (known) {
    openAddForm({ product: known, barcode: code });
    return;
  }

  openSheet(`${sheetHeader("Einen Moment …")}<div class="loading"><span class="spinner"></span><p>Suche Produkt ${esc(code)} …</p></div>`);
  try {
    const info = await lookupProduct(code);
    openAddForm({ barcode: code, info: info || {}, notFound: !info || !info.name });
  } catch (error) {
    openAddForm({ barcode: code, offline: true });
  }
}

/* Fragt die freie Datenbank Open Food Facts nach dem Produkt.
   Gibt { name, brand, size, tags } zurück, oder null, wenn es unbekannt ist.
   Wirft einen Fehler, wenn keine Verbindung besteht. */
async function lookupProduct(code) {
  const fields = "product_name,product_name_de,generic_name_de,generic_name,brands,quantity,categories_tags";
  const url = `https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=${fields}`;
  // Nach 8 Sekunden aufgeben, damit man nicht ewig wartet
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`Status ${response.status}`);
    const data = await response.json();
    if (data.status !== 1 || !data.product) return null;
    const p = data.product;
    return {
      name: String(p.product_name_de || p.product_name || p.generic_name_de || p.generic_name || "").trim(),
      brand: String(p.brands || "").split(",")[0].trim(),
      size: String(p.quantity || "").trim(),
      tags: Array.isArray(p.categories_tags) ? p.categories_tags : []
    };
  } finally {
    clearTimeout(timeout);
  }
}


/* ==========================================================================
   10. KURZE MELDUNGEN ("TOAST")
   Erscheinen unten für ein paar Sekunden, optional mit einem Knopf.
   ========================================================================== */

const toastEl = document.getElementById("toast");
let toastTimer = null;

function showToast(message, action) {
  clearTimeout(toastTimer);
  toastEl.innerHTML = `<span>${esc(message)}</span>${action ? `<button type="button">${esc(action.label)}</button>` : ""}`;
  toastEl.hidden = false;
  requestAnimationFrame(() => toastEl.classList.add("is-visible"));
  if (action) {
    toastEl.querySelector("button").addEventListener("click", () => {
      hideToast();
      action.run();
    });
  }
  // Mit Knopf etwas länger stehen lassen, damit man ihn erwischt
  toastTimer = setTimeout(hideToast, action ? 6000 : 3500);
}

function hideToast() {
  toastEl.classList.remove("is-visible");
  toastTimer = setTimeout(() => { toastEl.hidden = true; }, 250);
}


/* ==========================================================================
   11. KLICKS AUSWERTEN UND APP STARTEN
   Statt jedem Knopf einzeln eine Funktion zu geben, hört die App an einer
   Stelle auf alle Klicks und schaut am Attribut "data-action", was gemeint ist.
   ========================================================================== */

document.addEventListener("click", (event) => {
  const el = event.target.closest("[data-action]");
  if (!el) return;
  const { action, pid, pkg, id } = el.dataset;

  switch (action) {
    case "tab":            switchTab(el.dataset.tab); break;
    case "scan":           openScanner(); break;
    case "close-scanner":  stopScanner(); break;
    case "manual-barcode": stopScanner(); openManualBarcode(); break;
    case "no-barcode":     stopScanner(); openAddForm({}); break;
    case "open-settings":  openSettings(); break;
    case "close-sheet":    closeSheet(); break;

    // Vorrat
    case "place-filter":
      state.settings.filter = el.dataset.place;
      saveState();
      refreshVorrat();
      break;
    case "sort":
      state.settings.sort = el.dataset.sort;
      saveState();
      refreshVorrat();
      break;
    case "toggle-group":
      if (ui.expanded.has(pid)) ui.expanded.delete(pid);
      else ui.expanded.add(pid);
      refreshVorrat();
      break;
    case "edit-pkg":       openPackageSheet(pkg); break;
    case "add-more":       openAddForm({ product: state.products[pid] }); break;
    case "to-list":        addProductToShopping(pid); break;
    case "edit-product":   openProductSheet(pid); break;

    // Einkaufsliste
    case "toggle-shop": {
      const item = state.shopping.find((i) => i.id === id);
      if (item) { item.done = !item.done; saveState(); refresh(); }
      break;
    }
    case "edit-shop":      openShopSheet(id); break;
    case "suggest-add":    addProductToShopping(pid); break;
    case "clear-done":
      state.shopping = state.shopping.filter((i) => !i.done);
      saveState();
      refresh();
      break;
  }
});

/* Aufgeklappte Vorrats-Zeilen auch per Tastatur (Enter/Leertaste) bedienbar machen */
document.addEventListener("keydown", (event) => {
  if ((event.key === "Enter" || event.key === " ") && event.target.matches(".group-row")) {
    event.preventDefault();
    event.target.click();
  }
});

/* Wenn die App in den Hintergrund geht, die Kamera ausschalten (spart Akku) */
document.addEventListener("visibilitychange", () => {
  if (document.hidden && scanner.active) stopScanner();
  // Beim Zurückkommen neu zeichnen: Über Nacht ändern sich die "noch X Tage"-Angaben
  if (!document.hidden) refresh();
});

/* Service Worker anmelden: Er speichert die App-Dateien, damit sie auch offline startet */
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js").catch((error) => console.warn("Service Worker nicht registriert", error));
  });
}

/* Den Browser bitten, die Daten dauerhaft zu behalten und nicht bei Platzmangel zu löschen */
if (navigator.storage && navigator.storage.persist) {
  navigator.storage.persist().catch(() => {});
}

// Los geht's: mit dem Vorrat starten
switchTab("vorrat");
