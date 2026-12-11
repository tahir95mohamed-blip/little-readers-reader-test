// src/util/base-url.ts
var baseUrl;
function setBaseUrl(url) {
  baseUrl = url.endsWith("/") ? url : `${url}/`;
}
function getBaseUrl() {
  if (baseUrl) {
    return baseUrl;
  }
  const script = document.querySelector('script[src*="pdflip"]');
  if (script?.src) {
    setBaseUrl(new URL(".", script.src).href);
    return baseUrl;
  }
  return new URL("./", document.baseURI).href;
}
function resolveAsset(path) {
  return new URL(path, getBaseUrl()).href;
}

// src/core/page-cache.ts
function defaultPixelBudget() {
  const coarse = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
  return coarse ? 24e6 : 96e6;
}
var PageCache = class {
  constructor(source, limit = 16, pixelBudget = defaultPixelBudget()) {
    this.source = source;
    this.limit = limit;
    this.pixelBudget = pixelBudget;
  }
  source;
  limit;
  pixelBudget;
  entries = /* @__PURE__ */ new Map();
  clock = 0;
  /**
   * Returns the page rendered at least `height` device pixels high. Heights are rounded up
   * to steps of 128 px with 10 % tolerance, so that small resizes do not trigger a new render.
   */
  get(page, height) {
    const rounded = Math.ceil(height / 128) * 128;
    const entry = this.entries.get(page);
    if (entry && entry.height >= rounded * 0.9) {
      entry.lastUsed = ++this.clock;
      return entry.image;
    }
    const controller = new AbortController();
    const image = this.source.render(page, rounded, controller.signal);
    const created = {
      height: rounded,
      image,
      controller,
      lastUsed: ++this.clock,
      pixels: 0
    };
    this.entries.set(page, created);
    image.then(
      (result) => {
        created.pixels = result.width * result.height;
        if (entry) void entry.image.then(releaseImage, () => void 0);
        this.evict(page);
      },
      () => {
        if (this.entries.get(page) === created) {
          if (entry) this.entries.set(page, entry);
          else this.entries.delete(page);
        }
      }
    );
    this.evict(page);
    return image;
  }
  totalPixels() {
    let total = 0;
    for (const entry of this.entries.values()) total += entry.pixels;
    return total;
  }
  evict(keep) {
    const sorted = [...this.entries.entries()].filter(([page]) => page !== keep).sort((a, b) => a[1].lastUsed - b[1].lastUsed);
    let total = this.totalPixels();
    for (const [page, entry] of sorted) {
      if (this.entries.size <= this.limit && total <= this.pixelBudget) break;
      if (this.clock - entry.lastUsed < 4) continue;
      entry.controller.abort();
      void entry.image.then(releaseImage, () => void 0);
      this.entries.delete(page);
      total -= entry.pixels;
    }
  }
  clear() {
    for (const entry of this.entries.values()) {
      entry.controller.abort();
      void entry.image.then(releaseImage, () => void 0);
    }
    this.entries.clear();
  }
};
function releaseImage(image) {
  if (typeof HTMLCanvasElement !== "undefined" && image instanceof HTMLCanvasElement) {
    image.width = 0;
    image.height = 0;
  } else if (typeof ImageBitmap !== "undefined" && image instanceof ImageBitmap) {
    image.close();
  }
}

// src/core/spreads.ts
function buildSpreads(pageCount, double) {
  const spreads = [];
  if (pageCount <= 0) {
    return spreads;
  }
  if (!double) {
    for (let page = 1; page <= pageCount; page++) {
      spreads.push({ pages: [page] });
    }
    return spreads;
  }
  spreads.push({ pages: [null, 1] });
  for (let page = 2; page <= pageCount; page += 2) {
    spreads.push({ pages: [page, page + 1 <= pageCount ? page + 1 : null] });
  }
  return spreads;
}
function spreadIndexForPage(page, pageCount, double) {
  const clamped = Math.min(Math.max(1, page), Math.max(1, pageCount));
  return double ? Math.floor(clamped / 2) : clamped - 1;
}
function visiblePages(spread) {
  return (spread?.pages ?? []).filter((page) => page !== null);
}

// src/i18n/index.ts
var en = {
  book: "Flip book",
  first: "First page",
  prev: "Previous page",
  next: "Next page",
  last: "Last page",
  pageOf: "{page} of {total}",
  goToPage: "Go to page",
  zoomIn: "Zoom in",
  zoomOut: "Zoom out",
  thumbnails: "Thumbnails",
  outline: "Table of contents",
  search: "Search",
  searchPlaceholder: "Search in document",
  searchNoResults: "No results",
  searchResults: "{count} results",
  autoplayStart: "Start autoplay",
  autoplayStop: "Stop autoplay",
  singlePage: "Single page",
  doublePage: "Double page",
  soundOn: "Turn sound on",
  soundOff: "Turn sound off",
  share: "Share",
  copyLink: "Copy link",
  linkCopied: "Link copied",
  shareMail: "Send by e-mail",
  mailSubject: "Have a look at this document",
  download: "Download PDF",
  fullscreen: "Fullscreen",
  exitFullscreen: "Exit fullscreen",
  close: "Close",
  loading: "Loading \u2026",
  error: "The document could not be loaded.",
  errorNotFound: "The document was not found.",
  errorInvalid: "The file is not a valid PDF document.",
  errorPassword: "The document is password protected.",
  page: "Page {page}",
  noOutline: "This document has no table of contents."
};
var de = {
  book: "Bl\xE4tterkatalog",
  first: "Erste Seite",
  prev: "Vorherige Seite",
  next: "N\xE4chste Seite",
  last: "Letzte Seite",
  pageOf: "{page} von {total}",
  goToPage: "Gehe zu Seite",
  zoomIn: "Vergr\xF6\xDFern",
  zoomOut: "Verkleinern",
  thumbnails: "Seiten\xFCbersicht",
  outline: "Inhaltsverzeichnis",
  search: "Suche",
  searchPlaceholder: "Im Dokument suchen",
  searchNoResults: "Keine Treffer",
  searchResults: "{count} Treffer",
  autoplayStart: "Automatisch bl\xE4ttern",
  autoplayStop: "Automatisches Bl\xE4ttern anhalten",
  singlePage: "Einzelseite",
  doublePage: "Doppelseite",
  soundOn: "Ton einschalten",
  soundOff: "Ton ausschalten",
  share: "Teilen",
  copyLink: "Link kopieren",
  linkCopied: "Link kopiert",
  shareMail: "Per E-Mail senden",
  mailSubject: "Schau dir dieses Dokument an",
  download: "PDF herunterladen",
  fullscreen: "Vollbild",
  exitFullscreen: "Vollbild beenden",
  close: "Schlie\xDFen",
  loading: "Wird geladen \u2026",
  error: "Das Dokument konnte nicht geladen werden.",
  errorNotFound: "Das Dokument wurde nicht gefunden.",
  errorInvalid: "Die Datei ist kein g\xFCltiges PDF-Dokument.",
  errorPassword: "Das Dokument ist passwortgesch\xFCtzt.",
  page: "Seite {page}",
  noOutline: "Dieses Dokument hat kein Inhaltsverzeichnis."
};
var fr = {
  book: "Livre feuilletable",
  first: "Premi\xE8re page",
  prev: "Page pr\xE9c\xE9dente",
  next: "Page suivante",
  last: "Derni\xE8re page",
  pageOf: "{page} sur {total}",
  goToPage: "Aller \xE0 la page",
  zoomIn: "Zoom avant",
  zoomOut: "Zoom arri\xE8re",
  thumbnails: "Miniatures",
  outline: "Table des mati\xE8res",
  search: "Rechercher",
  searchPlaceholder: "Rechercher dans le document",
  searchNoResults: "Aucun r\xE9sultat",
  searchResults: "{count} r\xE9sultats",
  autoplayStart: "Lecture automatique",
  autoplayStop: "Arr\xEAter la lecture automatique",
  singlePage: "Page simple",
  doublePage: "Double page",
  soundOn: "Activer le son",
  soundOff: "Couper le son",
  share: "Partager",
  copyLink: "Copier le lien",
  linkCopied: "Lien copi\xE9",
  shareMail: "Envoyer par e-mail",
  mailSubject: "Regarde ce document",
  download: "T\xE9l\xE9charger le PDF",
  fullscreen: "Plein \xE9cran",
  exitFullscreen: "Quitter le plein \xE9cran",
  close: "Fermer",
  loading: "Chargement \u2026",
  error: "Le document n\u2019a pas pu \xEAtre charg\xE9.",
  errorNotFound: "Le document est introuvable.",
  errorInvalid: "Le fichier n\u2019est pas un document PDF valide.",
  errorPassword: "Le document est prot\xE9g\xE9 par un mot de passe.",
  page: "Page {page}",
  noOutline: "Ce document n\u2019a pas de table des mati\xE8res."
};
var locales = { en, de, fr };
function resolveLabels(locale, overrides) {
  let lang = locale;
  if (lang === "auto") {
    lang = typeof document !== "undefined" && document.documentElement.lang || "en";
  }
  const base = locales[lang.toLowerCase()] ?? locales[lang.toLowerCase().split(/[-_]/)[0] ?? ""] ?? en;
  return { ...base, ...overrides };
}
function format(text, values) {
  return text.replace(
    /\{(\w+)\}/g,
    (match, key) => key in values ? String(values[key]) : match
  );
}

// src/options.ts
var defaultControls = [
  "first",
  "prev",
  "pageNumber",
  "next",
  "last",
  "thumbnails",
  "outline",
  "search",
  "zoomIn",
  "zoomOut",
  "autoplay",
  "pageMode",
  "sound",
  "share",
  "download",
  "fullscreen"
];
var defaults = {
  pageMode: "auto",
  direction: "ltr",
  flipStyle: "soft",
  startPage: 1,
  duration: 700,
  height: "auto",
  background: "transparent",
  controls: defaultControls,
  controlsPosition: "bottom",
  openPanel: "none",
  zoomMax: 4,
  wheel: "zoom",
  // off by default: an unexpected sound is the most frequent complaint about flip books
  sound: false,
  autoplay: true,
  autoplayInterval: 5e3,
  autoplayStart: false,
  download: true,
  deepLink: true,
  links: true,
  linkTarget: "_blank",
  textLayer: true,
  maxTextureSize: 4096,
  lazy: true,
  rangeChunkSize: 65536 * 8,
  pdfjs: {},
  locale: "auto"
};
function resolveOptions(init2) {
  const options = { ...defaults, ...stripUndefined(init2) };
  options.pdfjs = { ...defaults.pdfjs, ...init2.pdfjs };
  options.startPage = Math.max(1, Math.floor(options.startPage) || 1);
  options.duration = Math.max(0, options.duration);
  options.zoomMax = Math.max(1, options.zoomMax);
  if (!options.autoplay) {
    options.controls = options.controls.filter((c) => c !== "autoplay");
  }
  if (options.download === false) {
    options.controls = options.controls.filter((c) => c !== "download");
  }
  return options;
}
function stripUndefined(value) {
  return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== void 0));
}
var booleanOptions = /* @__PURE__ */ new Set([
  "sound",
  "autoplay",
  "autoplayStart",
  "deepLink",
  "links",
  "textLayer",
  "lazy"
]);
var numberOptions = /* @__PURE__ */ new Set([
  "startPage",
  "duration",
  "pageRatio",
  "zoomMax",
  "autoplayInterval",
  "maxTextureSize",
  "pixelRatio",
  "rangeChunkSize"
]);
var listOptions = /* @__PURE__ */ new Set(["controls"]);
function optionsFromElement(element) {
  const result = {};
  const json = element.dataset.pdflipOptions;
  if (json) {
    try {
      Object.assign(result, JSON.parse(json));
    } catch {
      console.warn("[pdflip] data-pdflip-options is not valid JSON", element);
    }
  }
  for (const [key, raw] of Object.entries(element.dataset)) {
    if (!key.startsWith("pdflip") || key === "pdflip" || key === "pdflipOptions" || raw === void 0) {
      continue;
    }
    const name = key.charAt(6).toLowerCase() + key.slice(7);
    result[name] = parseValue(name, raw);
  }
  return result;
}
function parseValue(name, raw) {
  if (booleanOptions.has(name)) {
    return raw === "" || raw === "true" || raw === "1";
  }
  if (numberOptions.has(name)) {
    const value = Number(raw);
    return Number.isFinite(value) ? value : void 0;
  }
  if (listOptions.has(name)) {
    return raw.split(",").map((part) => part.trim()).filter(Boolean);
  }
  if (name === "download") {
    if (raw === "false" || raw === "0") return false;
    if (raw === "" || raw === "true" || raw === "1") return true;
    return raw;
  }
  if (name === "height") {
    const value = Number(raw);
    return raw !== "auto" && Number.isFinite(value) ? value : raw;
  }
  return raw;
}

// src/source/images.ts
var ImageSource = class _ImageSource {
  constructor(urls, first) {
    this.urls = urls;
    this.sizes = urls.map(() => first);
  }
  urls;
  images = /* @__PURE__ */ new Map();
  sizes;
  static async open(urls) {
    if (urls.length === 0) {
      throw new Error("No images given");
    }
    const first = await loadImage(urls[0]);
    const source = new _ImageSource(urls, {
      width: first.naturalWidth,
      height: first.naturalHeight
    });
    source.images.set(1, Promise.resolve(first));
    return source;
  }
  get pageCount() {
    return this.urls.length;
  }
  pageSize(page) {
    return this.sizes[page - 1] ?? this.sizes[0];
  }
  image(page) {
    let promise = this.images.get(page);
    if (!promise) {
      promise = loadImage(this.urls[page - 1]).then((image) => {
        this.sizes[page - 1] = { width: image.naturalWidth, height: image.naturalHeight };
        return image;
      });
      this.images.set(page, promise);
    }
    return promise;
  }
  async render(page, height, signal) {
    const image = await this.image(page);
    signal?.throwIfAborted();
    if (height >= image.naturalHeight) {
      return image;
    }
    const canvas = document.createElement("canvas");
    canvas.height = Math.max(1, Math.round(height));
    canvas.width = Math.max(1, Math.round(image.naturalWidth / image.naturalHeight * height));
    canvas.getContext("2d")?.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas;
  }
  async outline() {
    return [];
  }
  async links() {
    return [];
  }
  async textRuns() {
    return [];
  }
  destroy() {
    this.images.clear();
  }
};
function loadImage(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.decoding = "async";
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Image could not be loaded: ${url}`));
    image.src = url;
  });
}

// src/source/pdf.ts
var pdfjsPromise;
function loadPdfjs(options) {
  if (options.lib) {
    return Promise.resolve(options.lib);
  }
  pdfjsPromise ??= import(
    /* @vite-ignore */
    options.src ?? resolveAsset("pdfjs/pdf.min.mjs")
  ).then(
    (module) => {
      module.GlobalWorkerOptions.workerSrc = options.workerSrc ?? resolveAsset("pdfjs/pdf.worker.min.mjs");
      return module;
    }
  );
  return pdfjsPromise;
}
var PdfSource = class _PdfSource {
  constructor(pdfjs, document2, close) {
    this.pdfjs = pdfjs;
    this.document = document2;
    this.close = close;
  }
  pdfjs;
  document;
  close;
  sizes = [];
  pages = /* @__PURE__ */ new Map();
  texts = /* @__PURE__ */ new Map();
  static async open(input, options, rangeChunkSize, onProgress, password) {
    const pdfjs = await loadPdfjs(options);
    const target = input instanceof Blob ? { data: new Uint8Array(await input.arrayBuffer()) } : input instanceof ArrayBuffer ? { data: new Uint8Array(input) } : input instanceof Uint8Array ? { data: input } : { url: String(input) };
    const task = pdfjs.getDocument({
      ...target,
      disableRange: options.disableRange ?? false,
      httpHeaders: options.httpHeaders,
      withCredentials: options.withCredentials ?? false,
      password: typeof password === "string" ? password : void 0,
      cMapUrl: options.cMapUrl ?? resolveAsset("pdfjs/cmaps/"),
      cMapPacked: true,
      standardFontDataUrl: options.standardFontDataUrl ?? resolveAsset("pdfjs/standard_fonts/"),
      wasmUrl: options.wasmUrl ?? resolveAsset("pdfjs/wasm/"),
      rangeChunkSize
    });
    if (onProgress) {
      task.onProgress = ({ loaded, total }) => {
        if (total > 0) onProgress(Math.min(1, loaded / total));
      };
    }
    if (typeof password === "function") {
      task.onPassword = (update) => {
        void Promise.resolve(password()).then(update);
      };
    }
    const document2 = await task.promise;
    const source = new _PdfSource(pdfjs, document2, () => task.destroy());
    const first = await source.page(1);
    const [, , width, height] = first.view;
    const rotated = first.rotate % 180 !== 0;
    for (let i = 0; i < document2.numPages; i++) {
      source.sizes.push(rotated ? { width: height, height: width } : { width, height });
    }
    return source;
  }
  get pageCount() {
    return this.document.numPages;
  }
  pageSize(page) {
    return this.sizes[page - 1] ?? this.sizes[0] ?? { width: 595, height: 842 };
  }
  page(page) {
    let promise = this.pages.get(page);
    if (!promise) {
      promise = this.document.getPage(page).then((proxy) => {
        const viewport = proxy.getViewport({ scale: 1 });
        this.sizes[page - 1] = { width: viewport.width, height: viewport.height };
        return proxy;
      });
      this.pages.set(page, promise);
    }
    return promise;
  }
  async render(page, height, signal) {
    const proxy = await this.page(page);
    signal?.throwIfAborted();
    const base = proxy.getViewport({ scale: 1 });
    const viewport = proxy.getViewport({ scale: height / base.height });
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.floor(viewport.width));
    canvas.height = Math.max(1, Math.floor(viewport.height));
    const task = proxy.render({ canvas, viewport, background: "#ffffff" });
    const abort = () => task.cancel();
    signal?.addEventListener("abort", abort, { once: true });
    try {
      await task.promise;
    } finally {
      signal?.removeEventListener("abort", abort);
    }
    return canvas;
  }
  async outline() {
    const nodes = await this.document.getOutline();
    if (!nodes) {
      return [];
    }
    return Promise.all(nodes.map((node) => this.outlineItem(node)));
  }
  async outlineItem(node) {
    const item = {
      title: node.title,
      page: await this.resolveDestination(node.dest),
      items: await Promise.all(node.items.map((child) => this.outlineItem(child)))
    };
    if (node.url) {
      item.url = node.url;
    }
    return item;
  }
  async resolveDestination(dest) {
    try {
      const explicit = typeof dest === "string" ? await this.document.getDestination(dest) : dest;
      const target = explicit?.[0];
      if (typeof target === "number") {
        return target + 1;
      }
      if (target && typeof target === "object") {
        return await this.document.getPageIndex(target) + 1;
      }
    } catch {
    }
    return null;
  }
  async links(page) {
    const proxy = await this.page(page);
    const viewport = proxy.getViewport({ scale: 1 });
    const annotations = await proxy.getAnnotations({ intent: "display" });
    const links = [];
    for (const annotation of annotations) {
      if (annotation.subtype !== "Link") continue;
      const [ax, ay, bx, by] = annotation.rect;
      const [x1, y1] = viewport.convertToViewportPoint(ax, ay);
      const [x2, y2] = viewport.convertToViewportPoint(bx, by);
      const rect = normalizeRect(x1, y1, x2, y2, viewport.width, viewport.height);
      if (annotation.url) {
        links.push({ rect, url: annotation.url });
      } else if (annotation.dest) {
        const target = await this.resolveDestination(annotation.dest);
        if (target) links.push({ rect, page: target });
      }
    }
    return links;
  }
  text(page) {
    let promise = this.texts.get(page);
    if (!promise) {
      promise = this.page(page).then((proxy) => proxy.getTextContent());
      this.texts.set(page, promise);
    }
    return promise;
  }
  async textRuns(page) {
    const [proxy, content] = await Promise.all([this.page(page), this.text(page)]);
    const viewport = proxy.getViewport({ scale: 1 });
    const runs = [];
    for (const item of content.items) {
      if (!("str" in item) || !item.str) continue;
      const text = item;
      const m = this.pdfjs.Util.transform(viewport.transform, text.transform);
      const fontHeight = Math.hypot(m[2], m[3]);
      const width = text.width * viewport.scale;
      runs.push({
        text: text.str,
        rect: {
          x: m[4] / viewport.width,
          y: (m[5] - fontHeight) / viewport.height,
          width: width / viewport.width,
          height: fontHeight * 1.15 / viewport.height
        }
      });
    }
    return runs;
  }
  async renderTextLayer(page, container) {
    const [proxy, content] = await Promise.all([this.page(page), this.text(page)]);
    const layer = new this.pdfjs.TextLayer({
      textContentSource: content,
      container,
      viewport: proxy.getViewport({ scale: 1 })
    });
    await layer.render();
  }
  destroy() {
    void this.close();
  }
};
function normalizeRect(x1, y1, x2, y2, width, height) {
  const left = Math.min(x1, x2);
  const top = Math.min(y1, y2);
  return {
    x: left / width,
    y: top / height,
    width: Math.abs(x2 - x1) / width,
    height: Math.abs(y2 - y1) / height
  };
}

// src/ui/icons.ts
var paths = {
  first: "M18 6l-6 6 6 6M7 6v12",
  prev: "M15 6l-6 6 6 6",
  next: "M9 6l6 6-6 6",
  last: "M6 6l6 6-6 6M17 6v12",
  zoomIn: "M10.5 4a6.5 6.5 0 1 0 0 13a6.5 6.5 0 1 0 0-13zM20 20l-4.8-4.8M10.5 7.5v6M7.5 10.5h6",
  zoomOut: "M10.5 4a6.5 6.5 0 1 0 0 13a6.5 6.5 0 1 0 0-13zM20 20l-4.8-4.8M7.5 10.5h6",
  thumbnails: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
  outline: "M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01",
  search: "M10.5 4a6.5 6.5 0 1 0 0 13a6.5 6.5 0 1 0 0-13zM20 20l-4.8-4.8",
  play: "M8 5l11 7-11 7z",
  pause: "M8.5 5v14M15.5 5v14",
  singlePage: "M7 3h10v18H7z",
  doublePage: "M3 5h8v14H3zM13 5h8v14h-8z",
  soundOn: "M4 9v6h4l5 4V5L8 9zM16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11",
  soundOff: "M4 9v6h4l5 4V5L8 9zM16.5 9.5l5 5M21.5 9.5l-5 5",
  share: "M12 15V3M8 7l4-4 4 4M5 12v8h14v-8",
  download: "M12 3v12M7.5 10.5L12 15l4.5-4.5M5 20h14",
  fullscreen: "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5",
  exitFullscreen: "M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5",
  close: "M6 6l12 12M18 6L6 18",
  copy: "M9 9h10v10H9zM5 15V5h10",
  mail: "M3 6h18v12H3zM3 7l9 6 9-6"
};
var SVG = "http://www.w3.org/2000/svg";
function icon(name) {
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  svg.setAttribute("class", "pdflip-icon");
  const path = document.createElementNS(SVG, "path");
  path.setAttribute("d", paths[name]);
  svg.append(path);
  return svg;
}

// src/ui/search.ts
function normalize(text) {
  return text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}
function searchRuns(page, runs, query) {
  const needle = normalize(query.trim()).replace(/\s+/g, " ");
  if (needle.length === 0) return [];
  let text = "";
  let display = "";
  const offsets = [];
  for (const [runIndex, run] of runs.entries()) {
    if (text.length > 0 && !text.endsWith(" ") && !run.text.startsWith(" ")) {
      text += " ";
      display += " ";
    }
    const start = text.length;
    const normalized = normalize(run.text).replace(/\s+/g, " ");
    const original = run.text.replace(/\s+/g, " ");
    text += normalized;
    display += original.length === normalized.length ? original : normalized;
    offsets.push({ run, index: runIndex, start, end: text.length });
  }
  const hits = [];
  let index = text.indexOf(needle);
  while (index !== -1) {
    const end = index + needle.length;
    const rects = [];
    const parts = [];
    for (const { run, index: runIndex, start, end: runEnd } of offsets) {
      if (runEnd <= index || start >= end) continue;
      parts.push({
        run: runIndex,
        from: Math.max(index, start) - start,
        to: Math.min(end, runEnd) - start
      });
      const length = Math.max(1, runEnd - start);
      const from = (Math.max(index, start) - start) / length;
      const to = (Math.min(end, runEnd) - start) / length;
      rects.push({
        x: run.rect.x + run.rect.width * from,
        y: run.rect.y,
        width: run.rect.width * (to - from),
        height: run.rect.height
      });
    }
    const snippetStart = Math.max(0, index - 40);
    const snippet = display.slice(snippetStart, Math.min(display.length, end + 40));
    hits.push({ page, rects, parts, snippet, start: index - snippetStart, length: needle.length });
    index = text.indexOf(needle, end);
  }
  return hits;
}
async function searchDocument(source, query, signal, onHits) {
  for (let page = 1; page <= source.pageCount; page++) {
    if (signal.aborted) return;
    const runs = await source.textRuns(page);
    if (signal.aborted) return;
    onHits(searchRuns(page, runs, query), page);
  }
}

// src/util/dom.ts
function el(tag, attributes = {}, ...children) {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) {
    if (value === void 0 || value === null || value === false) continue;
    element.setAttribute(name, value === true ? "" : String(value));
  }
  for (const child of children) {
    if (child === null || child === void 0 || child === false) continue;
    element.append(child);
  }
  return element;
}
function prefersReducedMotion() {
  return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}
var idCounter = 0;
function uniqueId(prefix) {
  idCounter += 1;
  return `${prefix}-${idCounter}`;
}

// src/util/sound.ts
var FlipSound = class {
  constructor(url) {
    this.url = url;
  }
  url;
  context;
  buffer;
  play(duration) {
    try {
      this.context ??= new AudioContext();
      if (this.context.state === "suspended") {
        void this.context.resume();
      }
      if (this.url) {
        void this.playFile();
      } else {
        this.playNoise(Math.min(0.6, Math.max(0.25, duration / 1e3)));
      }
    } catch {
    }
  }
  async playFile() {
    const context = this.context;
    this.buffer ??= fetch(this.url).then((response) => response.arrayBuffer()).then((data) => context.decodeAudioData(data)).catch(() => void 0);
    const buffer = await this.buffer;
    if (!buffer) return;
    const node = context.createBufferSource();
    node.buffer = buffer;
    node.connect(context.destination);
    node.start();
  }
  playNoise(seconds) {
    const context = this.context;
    const length = Math.floor(context.sampleRate * seconds);
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    let previous = 0;
    for (let i = 0; i < length; i++) {
      previous = (previous + (Math.random() * 2 - 1) * 0.2) * 0.96;
      data[i] = previous;
    }
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(1800, context.currentTime);
    filter.frequency.linearRampToValueAtTime(3200, context.currentTime + seconds);
    filter.Q.value = 0.7;
    const gain = context.createGain();
    const now = context.currentTime;
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.35, now + seconds * 0.35);
    gain.gain.exponentialRampToValueAtTime(1e-3, now + seconds);
    source.connect(filter).connect(gain).connect(context.destination);
    source.start(now);
    source.stop(now + seconds);
  }
  destroy() {
    void this.context?.close();
    this.context = void 0;
  }
};

// src/core/fold.ts
var EPSILON = 0.5;
function constrainPointer(w, h, corner, pointer) {
  const spineNear = { x: 0, y: corner === "top" ? 0 : h };
  const spineFar = { x: 0, y: corner === "top" ? h : 0 };
  let p = limitDistance(spineNear, pointer, w);
  p = limitDistance(spineFar, p, Math.hypot(w, h));
  return p;
}
function limitDistance(center, point, max) {
  const dx = point.x - center.x;
  const dy = point.y - center.y;
  const distance = Math.hypot(dx, dy);
  if (distance <= max || distance === 0) {
    return point;
  }
  return { x: center.x + dx / distance * max, y: center.y + dy / distance * max };
}
function computeFold(w, h, corner, pointer) {
  const c = { x: w, y: corner === "top" ? 0 : h };
  const p = constrainPointer(w, h, corner, pointer);
  const dx = c.x - p.x;
  const dy = c.y - p.y;
  const length = Math.hypot(dx, dy);
  if (length < EPSILON) {
    return null;
  }
  const normal = { x: dx / length, y: dy / length };
  const origin = { x: (c.x + p.x) / 2, y: (c.y + p.y) / 2 };
  const side = (q) => (q.x - origin.x) * normal.x + (q.y - origin.y) * normal.y;
  const leaf = [
    { x: 0, y: 0 },
    { x: w, y: 0 },
    { x: w, y: h },
    { x: 0, y: h }
  ];
  const lifted = clipPolygon(leaf, (q) => side(q));
  const flat = clipPolygon(leaf, (q) => -side(q));
  const a11 = 1 - 2 * normal.x * normal.x;
  const a12 = -2 * normal.x * normal.y;
  const a21 = a12;
  const a22 = 1 - 2 * normal.y * normal.y;
  const k = 2 * (origin.x * normal.x + origin.y * normal.y);
  const tx = k * normal.x;
  const ty = k * normal.y;
  const backMatrix = [-a11, -a21, a12, a22, a11 * w + tx, a21 * w + ty];
  const backClip = lifted.map((q) => ({ x: w - q.x, y: q.y }));
  const progress = Math.min(1, Math.max(0, (w - p.x) / (2 * w)));
  return { flat, lifted, backMatrix, backClip, origin, normal, progress };
}
function clipPolygon(polygon, inside) {
  const result = [];
  for (let i = 0; i < polygon.length; i++) {
    const current = polygon[i];
    const next = polygon[(i + 1) % polygon.length];
    const dc = inside(current);
    const dn = inside(next);
    if (dc >= 0) {
      result.push(current);
    }
    if (dc >= 0 !== dn >= 0) {
      const t = dc / (dc - dn);
      result.push({
        x: current.x + (next.x - current.x) * t,
        y: current.y + (next.y - current.y) * t
      });
    }
  }
  return result;
}
function polygonToCss(points, offsetX = 0, offsetY = 0) {
  if (points.length < 3) {
    return "polygon(0 0, 0 0, 0 0)";
  }
  return `polygon(${points.map((q) => `${round(q.x - offsetX)}px ${round(q.y - offsetY)}px`).join(", ")})`;
}
function matrixToCss(m) {
  return `matrix(${m.map(round).join(", ")})`;
}
function round(value) {
  return Math.round(value * 100) / 100;
}
function autoFlipPointer(w, h, corner, t) {
  const baseY = corner === "top" ? 0 : h;
  const x = w - 2 * w * t;
  const lift = Math.sin(Math.PI * t) * h * 0.12;
  const y = corner === "top" ? baseY + lift : baseY - lift;
  return { x, y };
}
function easeInOut(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
}

// src/view/page-view.ts
var PageView = class {
  element;
  canvas;
  linkLayer;
  highlightLayer;
  textLayer;
  page = null;
  /** Height in device pixels of what is painted at the moment. */
  paintedHeight = 0;
  textPage = null;
  hits = [];
  activeHit;
  constructor(className) {
    this.canvas = el("canvas", { class: "pdflip-page-canvas", "aria-hidden": "true" });
    this.linkLayer = el("div", { class: "pdflip-links" });
    this.highlightLayer = el("div", { class: "pdflip-highlights", "aria-hidden": "true" });
    this.textLayer = el("div", { class: "pdflip-text textLayer" });
    this.element = el(
      "div",
      { class: `pdflip-page is-empty ${className}`, role: "img", "aria-hidden": "true" },
      // the content wrapper is mirrored back in right-to-left books, the page box is not
      el(
        "div",
        { class: "pdflip-page-content" },
        this.canvas,
        this.highlightLayer,
        this.textLayer,
        this.linkLayer
      )
    );
  }
  /** Switches the page; returns true if it actually changed. */
  setPage(page, label) {
    if (page === this.page) return false;
    this.page = page;
    this.paintedHeight = 0;
    this.element.classList.toggle("is-empty", page === null);
    this.element.classList.add("is-loading");
    if (page === null) {
      this.element.removeAttribute("aria-label");
      this.element.setAttribute("aria-hidden", "true");
    } else {
      this.element.setAttribute("aria-label", label);
      this.element.removeAttribute("aria-hidden");
    }
    const context = this.canvas.getContext("2d");
    context?.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.linkLayer.replaceChildren();
    this.highlightLayer.replaceChildren();
    this.hits = [];
    this.activeHit = void 0;
    this.textLayer.replaceChildren();
    this.textPage = null;
    return true;
  }
  paint(image, height) {
    if (paintImage(this.canvas, image)) {
      this.paintedHeight = height;
      this.element.classList.remove("is-loading");
    }
  }
  setLinks(links, target, onPage, pageLabel) {
    this.linkLayer.replaceChildren(
      ...links.map((link) => {
        const anchor = el("a", {
          class: "pdflip-link",
          href: link.url ?? `#page-${link.page}`,
          target: link.url ? target : void 0,
          rel: link.url && target === "_blank" ? "noopener" : void 0,
          "aria-label": link.url ?? pageLabel(link.page ?? 1)
        });
        place(anchor, link.rect);
        if (link.page !== void 0) {
          const page = link.page;
          anchor.addEventListener("click", (event) => {
            event.preventDefault();
            onPage(page);
          });
        }
        anchor.addEventListener("pointerdown", (event) => event.stopPropagation());
        return anchor;
      })
    );
  }
  /**
   * Marks search hits. Where the text layer is rendered, the marks are measured on its
   * glyph boxes (exact); otherwise they are estimated from the text runs.
   */
  setHighlights(hits, active) {
    this.hits = hits;
    this.activeHit = active;
    const spans = [
      ...this.textLayer.querySelectorAll("span:not(.markedContent)")
    ].filter((span) => span.textContent !== "");
    const box = this.element.getBoundingClientRect();
    const marks = [];
    for (const hit of hits) {
      const rects = spans.length > 0 && box.width > 0 ? measure(hit.parts, spans, box) : hit.rects;
      for (const rect of rects.length > 0 ? rects : hit.rects) {
        const mark = el("div", {
          class: hit === active ? "pdflip-highlight is-active" : "pdflip-highlight"
        });
        place(mark, rect);
        marks.push(mark);
      }
    }
    this.highlightLayer.replaceChildren(...marks);
  }
  /** Re-measures the marks once the text layer has been rendered. */
  refreshHighlights() {
    if (this.hits.length > 0) this.setHighlights(this.hits, this.activeHit);
  }
};
function measure(parts, spans, box) {
  const rects = [];
  const range = document.createRange();
  for (const part of parts) {
    const node = spans[part.run]?.firstChild;
    if (!node || node.nodeType !== Node.TEXT_NODE) return [];
    const length = node.textContent?.length ?? 0;
    range.setStart(node, Math.min(part.from, length));
    range.setEnd(node, Math.min(part.to, length));
    for (const r of range.getClientRects()) {
      rects.push({
        x: (r.left - box.left) / box.width,
        y: (r.top - box.top) / box.height,
        width: r.width / box.width,
        height: r.height / box.height
      });
    }
  }
  return rects;
}
function place(element, rect) {
  element.style.left = `${rect.x * 100}%`;
  element.style.top = `${rect.y * 100}%`;
  element.style.width = `${rect.width * 100}%`;
  element.style.height = `${rect.height * 100}%`;
}
function paintImage(canvas, image) {
  const width = image instanceof HTMLImageElement ? image.naturalWidth : image.width;
  const height = image instanceof HTMLImageElement ? image.naturalHeight : image.height;
  if (!width || !height) return false;
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  const context = canvas.getContext("2d");
  if (!context) return false;
  context.clearRect(0, 0, width, height);
  context.drawImage(image, 0, 0);
  return true;
}

// src/view/book-view.ts
var Face = class {
  element;
  canvas;
  page = null;
  constructor(className) {
    this.canvas = el("canvas", { class: "pdflip-page-canvas", "aria-hidden": "true" });
    this.element = el(
      "div",
      { class: `pdflip-face ${className}` },
      el("div", { class: "pdflip-page-content" }, this.canvas)
    );
  }
};
var HOVER_ZONE = 80;
var DRAG_THRESHOLD = 6;
var BookView = class {
  constructor(host) {
    this.host = host;
    this.slots = [new PageView("pdflip-slot-left"), new PageView("pdflip-slot-right")];
    this.flat = new Face("pdflip-turn-flat");
    this.back = new Face("pdflip-turn-back");
    this.shadeBackGradient = el("div", { class: "pdflip-shade-gradient pdflip-shade-back" });
    this.back.element.append(this.shadeBackGradient);
    this.backWrap = el("div", { class: "pdflip-turn-back-wrap" }, this.back.element);
    this.shadeFlatGradient = el("div", { class: "pdflip-shade-gradient pdflip-shade-crease" });
    this.shadeFlat = el("div", { class: "pdflip-shade" }, this.shadeFlatGradient);
    this.shadeUnderGradient = el("div", { class: "pdflip-shade-gradient pdflip-shade-cast" });
    this.shadeUnder = el("div", { class: "pdflip-shade" }, this.shadeUnderGradient);
    this.hardFront = new Face("pdflip-hard-front");
    this.hardBack = new Face("pdflip-hard-back");
    this.hardLeaf = el(
      "div",
      { class: "pdflip-hard-leaf" },
      this.hardFront.element,
      this.hardBack.element
    );
    this.turnLayer = el(
      "div",
      { class: "pdflip-turn", hidden: true },
      this.shadeUnder,
      this.flat.element,
      this.shadeFlat,
      this.backWrap,
      this.hardLeaf
    );
    this.book = el(
      "div",
      { class: "pdflip-book" },
      this.slots[0].element,
      this.slots[1].element,
      this.turnLayer
    );
    this.stage = el("div", { class: "pdflip-stage" }, this.book);
    this.element = el("div", { class: "pdflip-viewport" }, this.stage);
    this.element.addEventListener("pointerdown", (event) => this.onPointerDown(event));
    this.element.addEventListener("pointermove", (event) => this.onPointerMove(event));
    this.element.addEventListener("pointerup", (event) => this.onPointerUp(event));
    this.element.addEventListener("pointercancel", (event) => this.onPointerUp(event, true));
    this.element.addEventListener("pointerleave", () => this.onPointerLeave());
    this.element.addEventListener("dblclick", (event) => this.onDoubleClick(event));
    this.element.addEventListener("wheel", (event) => this.onWheel(event), { passive: false });
  }
  host;
  element;
  stage;
  book;
  slots;
  turnLayer;
  flat;
  back;
  backWrap;
  hardLeaf;
  hardFront;
  hardBack;
  shadeUnder;
  shadeUnderGradient;
  shadeFlat;
  shadeFlatGradient;
  shadeBackGradient;
  spreads = [];
  index = 0;
  double = true;
  /** Page size in CSS pixels at zoom 1. */
  width = 0;
  height = 0;
  zoom = 1;
  pan = { x: 0, y: 0 };
  turn;
  animation;
  drag;
  hovering = false;
  pointers = /* @__PURE__ */ new Map();
  pinch;
  refreshTimer;
  lastWheelTurn = 0;
  /**
   * The wheel never hijacks page scrolling in an embedded book: it zooms with Ctrl/⌘ (and
   * trackpad pinch, which browsers report as Ctrl+wheel), pans while zoomed and only zooms
   * or turns without a modifier in fullscreen and in the lightbox.
   */
  onWheel(event) {
    const mode = this.host.wheel;
    if (mode === "none" && !event.ctrlKey) return;
    if (event.ctrlKey || event.metaKey || mode === "zoom" && this.host.immersive()) {
      event.preventDefault();
      const factor = Math.exp(-event.deltaY * (event.deltaMode === 1 ? 0.05 : 2e-3));
      this.zoomAt(this.zoom * factor, event.clientX, event.clientY);
      if (this.zoom < 1.02) this.resetZoom();
      return;
    }
    if (this.zoom > 1.01) {
      event.preventDefault();
      this.pan = { x: this.pan.x - event.deltaX, y: this.pan.y - event.deltaY };
      this.clampPan();
      this.applyStageTransform();
      return;
    }
    if (mode === "flip") {
      event.preventDefault();
      const now = performance.now();
      if (now - this.lastWheelTurn < 450 || Math.abs(event.deltaY) < 4) return;
      this.lastWheelTurn = now;
      this.turnTo(this.index + (event.deltaY > 0 ? 1 : -1));
    }
  }
  // ---------------------------------------------------------------- layout
  /** Fits the book into the viewport. */
  layout(availableWidth, availableHeight, double, ratio) {
    const modeChanged = double !== this.double || this.spreads.length === 0;
    const currentPage = this.currentPage();
    this.double = double;
    if (modeChanged) {
      this.spreads = buildSpreads(this.host.source.pageCount, double);
      this.index = spreadIndexForPage(currentPage, this.host.source.pageCount, double);
    }
    const columns = double ? 2 : 1;
    let height = Math.min(availableHeight, availableWidth / (columns * ratio));
    height = Math.max(50, Math.floor(height));
    this.height = height;
    this.width = Math.floor(height * ratio);
    this.book.style.width = `${this.width * columns}px`;
    this.book.style.height = `${this.height}px`;
    this.book.classList.toggle("is-double", double);
    this.book.classList.toggle("is-single", !double);
    this.book.style.setProperty("--pdflip-page-width", `${this.width}px`);
    this.book.style.setProperty("--pdflip-page-height", `${this.height}px`);
    this.turnLayer.style.left = double ? `${this.width}px` : "0px";
    this.book.classList.toggle("is-rtl", this.host.rtl);
    this.clampPan();
    this.applyStageTransform();
    this.cancelTurn();
    this.showSpread(this.index, true);
  }
  spineX() {
    return this.double ? this.width : 0;
  }
  currentPage() {
    const pages = this.spreads[this.index]?.pages.filter((page) => page !== null);
    return pages?.[0] ?? 1;
  }
  get isTurning() {
    return this.turn !== void 0;
  }
  // ---------------------------------------------------------------- spreads
  /** Shows a spread immediately, without animation. */
  showSpread(index, force = false) {
    const clamped = Math.min(Math.max(0, index), Math.max(0, this.spreads.length - 1));
    if (clamped === this.index && !force) return;
    this.index = clamped;
    const pages = this.spreads[clamped]?.pages ?? [];
    if (this.double) {
      this.setSlot(0, pages[0] ?? null);
      this.setSlot(1, pages[1] ?? null);
    } else {
      this.setSlot(0, null);
      this.setSlot(1, pages[0] ?? null);
    }
    this.book.classList.toggle("is-front-cover", this.double && pages[0] === null);
    this.book.classList.toggle("is-back-cover", this.double && pages[1] === null);
    for (const slot of this.slots) {
      if (slot.page !== null) this.host.decorate(slot);
    }
    this.preload();
  }
  setSlot(slot, page) {
    const view = this.slots[slot];
    if (view.setPage(page, page === null ? "" : this.host.pageLabel(page))) {
      this.paint(view, page);
    } else if (page !== null && view.paintedHeight < this.renderHeight() * 0.9) {
      this.paint(view, page);
    }
  }
  paint(view, page) {
    if (page === null) return;
    const height = this.renderHeight();
    this.host.cache.get(page, height).then(
      (image) => {
        if (view.page === page) view.paint(image, height);
      },
      () => void 0
    );
  }
  paintFace(face, page) {
    face.element.classList.toggle("is-empty", page === null);
    if (face.page === page) return;
    face.page = page;
    const context = face.canvas.getContext("2d");
    context?.clearRect(0, 0, face.canvas.width, face.canvas.height);
    if (page === null) return;
    this.host.cache.get(page, this.renderHeight()).then(
      (image) => {
        if (face.page === page) paintImage(face.canvas, image);
      },
      () => void 0
    );
  }
  renderHeight() {
    return Math.min(this.host.maxTextureSize, this.height * this.zoom * this.host.pixelRatio);
  }
  /** Renders the neighbouring spreads in the background so that turning is instant. */
  preload() {
    const height = this.renderHeight();
    for (const offset of [1, -1, 2]) {
      for (const page of this.spreads[this.index + offset]?.pages ?? []) {
        if (page !== null) void this.host.cache.get(page, height).catch(() => void 0);
      }
    }
  }
  // ---------------------------------------------------------------- turning
  canTurn(to) {
    return to >= 0 && to < this.spreads.length && to !== this.index;
  }
  /** Turns to a spread with an animation (one sheet, also when skipping pages). */
  turnTo(index, corner = "bottom") {
    const target = Math.min(Math.max(0, index), this.spreads.length - 1);
    this.finishAnimation();
    if (!this.canTurn(target) || this.zoom > 1.01) {
      if (this.zoom > 1.01) this.resetZoom();
      if (target !== this.index && this.host.allowTurn(this.index, target)) {
        this.jump(target);
      }
      return;
    }
    if (!this.host.allowTurn(this.index, target)) return;
    const turn = this.createTurn(target, corner);
    if (!turn) return;
    const forward = target > this.index;
    const w = this.width;
    const start = forward ? { x: w, y: corner === "top" ? 0 : this.height } : autoFlipPointer(w, this.height, corner, 1);
    turn.pointer = start;
    this.beginTurn(turn);
    const duration = prefersReducedMotion() ? 0 : this.host.duration;
    this.animate(
      duration,
      (t) => {
        const progress = forward ? t : 1 - t;
        return autoFlipPointer(w, this.height, corner, easeInOut(progress));
      },
      () => this.completeTurn(true)
    );
  }
  jump(target) {
    const previous = this.index;
    this.showSpread(target);
    this.host.turned(this.index, previous);
  }
  createTurn(to, corner) {
    const from = this.index;
    const forward = to > from;
    const a = this.spreads[forward ? from : to]?.pages ?? [];
    const b = this.spreads[forward ? to : from]?.pages ?? [];
    const turn = this.double ? {
      from,
      to,
      corner,
      hard: false,
      pointer: { x: 0, y: 0 },
      front: a[1] ?? null,
      back: b[0] ?? null,
      under: b[1] ?? null,
      left: a[0] ?? null
    } : {
      from,
      to,
      corner,
      hard: false,
      pointer: { x: 0, y: 0 },
      front: a[0] ?? null,
      back: null,
      under: b[0] ?? null,
      left: null
    };
    turn.hard = this.isHardSheet(turn.front, turn.back);
    return turn;
  }
  isHardSheet(front, back) {
    const style = this.host.flipStyle;
    if (style === "hard") return true;
    if (style === "soft" || !this.double) return false;
    const last = this.host.source.pageCount;
    return front === 1 || back === 1 || front === last || back === last || front === null || back === null;
  }
  beginTurn(turn) {
    this.turn = turn;
    this.host.turnStarted();
    if (this.double) {
      this.setSlot(0, turn.left);
      this.setSlot(1, turn.under);
    } else {
      this.setSlot(1, turn.under);
    }
    if (!this.hovering) {
      const target = this.spreads[turn.to]?.pages ?? [];
      this.book.classList.toggle("is-front-cover", this.double && target[0] === null);
      this.book.classList.toggle("is-back-cover", this.double && target[1] === null);
    }
    this.turnLayer.hidden = false;
    this.turnLayer.classList.toggle("is-hard", turn.hard);
    this.turnLayer.classList.toggle("is-single", !this.double);
    if (turn.hard) {
      this.paintFace(this.hardFront, turn.front);
      this.paintFace(this.hardBack, turn.back);
    } else {
      this.paintFace(this.flat, turn.front);
      this.paintFace(this.back, turn.back);
    }
    this.renderTurn();
  }
  renderTurn() {
    const turn = this.turn;
    if (!turn) return;
    const w = this.width;
    const h = this.height;
    if (turn.hard) {
      const p = constrainPointer(w, h, turn.corner, turn.pointer);
      const progress = Math.min(1, Math.max(0, (w - p.x) / (2 * w)));
      this.hardLeaf.style.transform = `rotateY(${-180 * progress}deg)`;
      this.hardLeaf.style.setProperty("--pdflip-light", String(Math.sin(Math.PI * progress)));
      return;
    }
    const fold = computeFold(w, h, turn.corner, turn.pointer);
    if (!fold) {
      this.flat.element.style.clipPath = "";
      this.backWrap.hidden = true;
      this.shadeUnder.hidden = true;
      this.shadeFlat.hidden = true;
      return;
    }
    this.backWrap.hidden = false;
    this.shadeUnder.hidden = false;
    this.shadeFlat.hidden = false;
    this.flat.element.style.clipPath = polygonToCss(fold.flat);
    this.back.element.style.transform = matrixToCss(fold.backMatrix);
    this.back.element.style.clipPath = polygonToCss(fold.backClip);
    this.backWrap.style.opacity = !this.double && fold.progress > 0.6 ? String(Math.max(0, (1 - fold.progress) / 0.4)) : "1";
    this.shadeUnder.style.clipPath = polygonToCss(fold.lifted);
    this.shadeFlat.style.clipPath = polygonToCss(fold.flat);
    this.placeShade(this.shadeUnderGradient, fold.origin, fold.normal, fold);
    this.placeShade(
      this.shadeFlatGradient,
      fold.origin,
      { x: -fold.normal.x, y: -fold.normal.y },
      fold
    );
    this.placeShade(
      this.shadeBackGradient,
      { x: w - fold.origin.x, y: fold.origin.y },
      { x: -fold.normal.x, y: fold.normal.y },
      fold
    );
  }
  /** Puts a gradient strip so that it starts on the fold line and runs along `normal`. */
  placeShade(element, origin, normal, fold) {
    const angle = Math.atan2(normal.y, normal.x);
    const size = Math.hypot(this.width, this.height) * 2;
    element.style.width = `${size}px`;
    element.style.height = `${size * 2}px`;
    element.style.transform = `translate(${origin.x}px, ${origin.y}px) rotate(${angle}rad) translateY(-50%)`;
    element.style.setProperty("--pdflip-progress", String(fold.progress));
    element.style.setProperty("--pdflip-shade-width", `${Math.max(16, this.width * 0.18)}px`);
  }
  completeTurn(done) {
    const turn = this.turn;
    if (!turn) return;
    this.turn = void 0;
    this.turnLayer.hidden = true;
    this.flat.page = null;
    this.back.page = null;
    this.hardFront.page = null;
    this.hardBack.page = null;
    const previous = this.index;
    this.index = done ? turn.to : turn.from;
    this.showSpread(this.index, true);
    if (done) this.host.turned(this.index, previous);
  }
  cancelTurn() {
    this.finishAnimation();
    if (this.turn) this.completeTurn(false);
  }
  animate(duration, path, done) {
    const start = performance.now();
    const step = (now) => {
      const t = duration <= 0 ? 1 : Math.min(1, (now - start) / duration);
      if (this.turn) {
        this.turn.pointer = path(t);
        this.renderTurn();
      }
      if (t < 1) {
        this.animation.frame = requestAnimationFrame(step);
      } else {
        this.animation = void 0;
        done();
      }
    };
    this.animation = {
      frame: requestAnimationFrame(step),
      finish: () => {
        if (this.turn) this.turn.pointer = path(1);
        done();
      }
    };
  }
  finishAnimation() {
    const animation = this.animation;
    if (!animation) return;
    cancelAnimationFrame(animation.frame);
    this.animation = void 0;
    animation.finish();
  }
  // ---------------------------------------------------------------- pointer
  /** Pointer position in book coordinates: spine at x = 0, forward direction to the right. */
  toBook(clientX, clientY) {
    const rect = this.book.getBoundingClientRect();
    const scale = rect.height / this.height || 1;
    let offset = (clientX - rect.left) / scale;
    if (this.host.rtl) {
      offset = this.width * (this.double ? 2 : 1) - offset;
    }
    return { x: offset - this.spineX(), y: (clientY - rect.top) / scale };
  }
  onPointerDown(event) {
    if (event.button !== 0 && event.pointerType === "mouse") return;
    this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (this.pointers.size === 2) {
      this.startPinch();
      return;
    }
    if (this.pointers.size > 2) return;
    if (event.target.closest(".pdflip-text") && this.zoom > 1.01) {
      return;
    }
    this.finishAnimation();
    const point = this.toBook(event.clientX, event.clientY);
    this.drag = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      side: point.x < 0 ? "left" : "right",
      lastX: point.x,
      lastTime: event.timeStamp,
      velocity: 0
    };
    if (this.zoom > 1.01) {
      this.drag.pan = { ...this.pan };
    } else if (this.turn) {
      this.drag.turn = this.turn;
    }
    this.element.setPointerCapture?.(event.pointerId);
  }
  onPointerMove(event) {
    if (this.pointers.has(event.pointerId)) {
      this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    }
    if (this.pinch) {
      this.updatePinch();
      return;
    }
    const drag = this.drag;
    if (!drag) {
      this.hover(event);
      return;
    }
    if (drag.pointerId !== event.pointerId) return;
    if (drag.pan) {
      this.pan = {
        x: drag.pan.x + event.clientX - drag.startX,
        y: drag.pan.y + event.clientY - drag.startY
      };
      this.clampPan();
      this.applyStageTransform();
      return;
    }
    const point = this.toBook(event.clientX, event.clientY);
    const dt = Math.max(1, event.timeStamp - drag.lastTime);
    drag.velocity = (point.x - drag.lastX) / dt;
    drag.lastX = point.x;
    drag.lastTime = event.timeStamp;
    if (!drag.turn) {
      if (Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < DRAG_THRESHOLD)
        return;
      const target = this.index + (drag.side === "right" ? 1 : -1);
      if (!this.canTurn(target) || !this.host.allowTurn(this.index, target)) {
        this.drag = void 0;
        return;
      }
      const start = this.toBook(drag.startX, drag.startY);
      const turn = this.createTurn(target, start.y < this.height / 2 ? "top" : "bottom");
      if (!turn) return;
      turn.pointer = point;
      drag.turn = turn;
      this.beginTurn(turn);
      this.hovering = false;
    }
    this.hovering = false;
    drag.turn.pointer = point;
    this.renderTurn();
  }
  onPointerUp(event, cancelled = false) {
    this.pointers.delete(event.pointerId);
    if (this.pinch) {
      if (this.pointers.size < 2) this.endPinch();
      return;
    }
    const drag = this.drag;
    if (!drag || drag.pointerId !== event.pointerId) return;
    this.drag = void 0;
    if (drag.pan) return;
    const turn = drag.turn;
    if (!turn) {
      if (!cancelled) this.turnTo(this.index + (drag.side === "right" ? 1 : -1), "bottom");
      return;
    }
    const forward = turn.to > turn.from;
    const moved = Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) >= DRAG_THRESHOLD;
    if (!moved && !cancelled) {
      this.releaseTurn(turn, forward);
      return;
    }
    const point = turn.pointer;
    let complete = forward ? point.x < 0 : point.x > 0;
    if (Math.abs(drag.velocity) > 0.5) complete = forward ? drag.velocity < 0 : drag.velocity > 0;
    if (cancelled) complete = false;
    this.releaseTurn(turn, forward ? complete : !complete);
  }
  /**
   * Lets go of the sheet: it falls to the left (`toLeft`) or back to the right,
   * which for a backward turn means completing or cancelling it.
   */
  releaseTurn(turn, toLeft) {
    this.hovering = false;
    const forward = turn.to > turn.from;
    const w = this.width;
    const h = this.height;
    const from = constrainPointer(w, h, turn.corner, turn.pointer);
    const baseY = turn.corner === "top" ? 0 : h;
    const target = { x: toLeft ? -w : w, y: baseY };
    const distance = Math.abs(target.x - from.x) / (2 * w);
    const duration = prefersReducedMotion() ? 0 : Math.max(120, this.host.duration * distance);
    const done = forward ? toLeft : !toLeft;
    this.animate(
      duration,
      (t) => {
        const e = easeInOut(t);
        return { x: from.x + (target.x - from.x) * e, y: from.y + (target.y - from.y) * e };
      },
      () => this.completeTurn(done)
    );
  }
  /** Peels the corner a little when the pointer comes close, as an invitation to drag. */
  hover(event) {
    if (event.pointerType !== "mouse" || this.zoom > 1.01 || this.animation) return;
    if (this.turn && !this.hovering) return;
    const point = this.toBook(event.clientX, event.clientY);
    const w = this.width;
    const h = this.height;
    const corner = point.y < h / 2 ? "top" : "bottom";
    const cornerY = corner === "top" ? 0 : h;
    const nearRight = w - point.x < HOVER_ZONE && point.x <= w && Math.abs(point.y - cornerY) < HOVER_ZONE;
    const leftEdge = this.double ? -w : 0;
    const nearLeft = this.double && point.x - leftEdge < HOVER_ZONE && point.x >= leftEdge && Math.abs(point.y - cornerY) < HOVER_ZONE;
    const target = this.index + (nearRight ? 1 : -1);
    if ((nearRight || nearLeft) && this.canTurn(target) && !this.host.flipStyle.startsWith("hard")) {
      if (!this.hovering) {
        const turn2 = this.createTurn(target, corner);
        if (!turn2 || turn2.hard) return;
        this.hovering = true;
        turn2.pointer = nearRight ? { x: w, y: cornerY } : { x: -w, y: cornerY };
        this.beginTurn(turn2);
      }
      const turn = this.turn;
      const peek = 0.35;
      const anchor = nearRight ? { x: w, y: cornerY } : { x: -w, y: cornerY };
      turn.pointer = {
        x: anchor.x + (point.x - anchor.x) * peek * 2.5,
        y: anchor.y + (point.y - anchor.y) * peek * 2.5
      };
      if (nearRight) turn.pointer.x = Math.min(turn.pointer.x, w - 12);
      else turn.pointer.x = Math.max(turn.pointer.x, -w + 12);
      this.renderTurn();
    } else if (this.hovering) {
      this.onPointerLeave();
    }
  }
  onPointerLeave() {
    if (!this.hovering || !this.turn || this.drag) return;
    const turn = this.turn;
    const forward = turn.to > turn.from;
    this.releaseTurn(turn, !forward);
  }
  onDoubleClick(event) {
    if (event.target.closest("a")) return;
    if (this.zoom > 1.01) {
      this.resetZoom();
    } else {
      this.zoomAt(2, event.clientX, event.clientY);
    }
  }
  // ---------------------------------------------------------------- zoom
  zoomAt(zoom, clientX, clientY) {
    this.cancelTurn();
    const next = Math.min(this.host.zoomMax, Math.max(1, zoom));
    const rect = this.element.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const sx = clientX ?? cx;
    const sy = clientY ?? cy;
    const qx = (sx - cx - this.pan.x) / this.zoom;
    const qy = (sy - cy - this.pan.y) / this.zoom;
    this.zoom = next;
    this.pan = { x: sx - cx - next * qx, y: sy - cy - next * qy };
    this.clampPan();
    this.applyStageTransform();
    this.element.classList.toggle("is-zoomed", next > 1.01);
    this.host.zoomChanged(next);
    clearTimeout(this.refreshTimer);
    this.refreshTimer = setTimeout(() => this.showSpread(this.index, true), 200);
  }
  resetZoom() {
    this.zoom = 1;
    this.pan = { x: 0, y: 0 };
    this.applyStageTransform();
    this.element.classList.remove("is-zoomed");
    this.host.zoomChanged(1);
  }
  clampPan() {
    const bookWidth = this.width * (this.double ? 2 : 1) * this.zoom;
    const bookHeight = this.height * this.zoom;
    const maxX = Math.max(0, (bookWidth - this.element.clientWidth) / 2);
    const maxY = Math.max(0, (bookHeight - this.element.clientHeight) / 2);
    this.pan.x = Math.min(maxX, Math.max(-maxX, this.pan.x));
    this.pan.y = Math.min(maxY, Math.max(-maxY, this.pan.y));
  }
  applyStageTransform() {
    this.stage.style.transform = `translate(${this.pan.x}px, ${this.pan.y}px) scale(${this.zoom})`;
  }
  startPinch() {
    const [a, b] = [...this.pointers.values()];
    if (!a || !b) return;
    this.cancelTurn();
    this.drag = void 0;
    this.pinch = { distance: Math.hypot(a.x - b.x, a.y - b.y), zoom: this.zoom };
  }
  updatePinch() {
    const [a, b] = [...this.pointers.values()];
    if (!a || !b || !this.pinch) return;
    const distance = Math.hypot(a.x - b.x, a.y - b.y);
    this.zoomAt(
      this.pinch.zoom * distance / this.pinch.distance,
      (a.x + b.x) / 2,
      (a.y + b.y) / 2
    );
  }
  endPinch() {
    this.pinch = void 0;
    if (this.zoom < 1.05) this.resetZoom();
  }
  /** Page views of the current spread (for search highlights). */
  visibleViews() {
    return this.slots.filter((slot) => slot.page !== null);
  }
  destroy() {
    this.finishAnimation();
    clearTimeout(this.refreshTimer);
    this.element.remove();
  }
};

// src/flipbook.ts
var instances = /* @__PURE__ */ new WeakMap();
var Flipbook = class {
  options;
  labels;
  id;
  root;
  source;
  cache;
  view;
  main;
  panel;
  toolbar;
  status;
  loader;
  buttons = /* @__PURE__ */ new Map();
  pageInput;
  pageTotal;
  ratio = Math.SQRT1_2;
  forcedMode;
  soundEnabled;
  sound;
  autoplayTimer;
  openPanelName;
  outlineItems;
  thumbnailObserver;
  search;
  resizeObserver;
  listeners = /* @__PURE__ */ new Map();
  cleanup = [];
  destroyed = false;
  /** Resolves when the document is loaded and the first spread is shown. */
  ready;
  constructor(container, init2) {
    instances.get(container)?.destroy();
    instances.set(container, this);
    this.options = resolveOptions(init2);
    this.labels = resolveLabels(this.options.locale, this.options.labels);
    this.id = this.options.id ?? container.id ?? uniqueId("pdflip");
    if (!this.id) this.id = uniqueId("pdflip");
    this.forcedMode = this.options.pageMode;
    this.soundEnabled = this.options.sound;
    this.sound = new FlipSound(this.options.soundUrl);
    this.root = container;
    this.root.classList.add("pdflip");
    this.root.classList.toggle("is-rtl", this.options.direction === "rtl");
    this.root.dataset.controls = this.options.controlsPosition;
    this.root.setAttribute("role", "region");
    this.root.setAttribute("aria-roledescription", this.labels.book);
    if (!this.root.hasAttribute("aria-label"))
      this.root.setAttribute("aria-label", this.labels.book);
    if (!this.root.hasAttribute("tabindex")) this.root.tabIndex = 0;
    this.root.style.setProperty("--pdflip-background", this.options.background);
    this.panel = el("div", { class: "pdflip-panel", hidden: true });
    this.loader = el(
      "div",
      { class: "pdflip-loader", role: "progressbar", "aria-label": this.labels.loading },
      el("div", { class: "pdflip-loader-bar" })
    );
    this.main = el("div", { class: "pdflip-main" }, this.panel, this.loader);
    this.toolbar = el("div", {
      class: "pdflip-toolbar",
      role: "toolbar",
      "aria-label": this.labels.book
    });
    this.status = el("div", { class: "pdflip-status", role: "status", "aria-live": "polite" });
    this.root.replaceChildren(this.main, this.toolbar, this.status);
    if (this.options.controlsPosition === "hidden") this.toolbar.hidden = true;
    this.buildToolbar();
    this.resizeObserver = new ResizeObserver(() => this.layout());
    this.bindKeyboard();
    this.reserveSpace();
    this.ready = (this.options.lazy ? this.whenVisible() : Promise.resolve()).then(
      () => this.load()
    );
  }
  static get(element) {
    return instances.get(element);
  }
  // ---------------------------------------------------------------- loading
  /** Keeps the page from jumping when the book appears (no layout shift). */
  reserveSpace() {
    if (this.options.height !== "auto") {
      const height = this.options.height;
      this.root.style.height = typeof height === "number" ? `${height}px` : height;
      return;
    }
    const ratio = this.options.pageRatio ?? Math.SQRT1_2;
    const double = this.forcedMode === "double" || this.forcedMode === "auto" && this.root.clientWidth >= 640;
    this.main.style.aspectRatio = String((double ? 2 : 1) * ratio);
    this.main.style.maxHeight = "90vh";
  }
  whenVisible() {
    if (typeof IntersectionObserver === "undefined") return Promise.resolve();
    return new Promise((resolve) => {
      const observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            observer.disconnect();
            resolve();
          }
        },
        { rootMargin: "400px" }
      );
      observer.observe(this.root);
      this.cleanup.push(() => observer.disconnect());
    });
  }
  async load() {
    try {
      const { source } = this.options;
      this.source = Array.isArray(source) ? await ImageSource.open(source) : await PdfSource.open(
        source,
        this.options.pdfjs,
        this.options.rangeChunkSize,
        (ratio) => this.loader.style.setProperty("--pdflip-loaded", String(ratio)),
        this.options.password
      );
      if (this.destroyed) {
        this.source.destroy();
        return this;
      }
      const size = this.source.pageSize(1);
      this.ratio = this.options.pageRatio ?? size.width / size.height;
      this.cache = new PageCache(this.source);
      this.view = new BookView({
        source: this.source,
        cache: this.cache,
        flipStyle: this.options.flipStyle,
        rtl: this.options.direction === "rtl",
        duration: this.options.duration,
        zoomMax: this.options.zoomMax,
        maxTextureSize: this.options.maxTextureSize,
        pixelRatio: this.options.pixelRatio ?? window.devicePixelRatio ?? 1,
        wheel: this.options.wheel,
        immersive: () => this.isFullscreen() || this.root.closest("dialog") !== null,
        pageLabel: (page) => format(this.labels.page, { page }),
        allowTurn: (from, to) => this.allowTurn(from, to),
        turnStarted: () => {
          if (this.soundEnabled) this.sound.play(this.options.duration);
        },
        turned: (index, previous) => this.turned(index, previous),
        zoomChanged: (zoom) => {
          this.root.classList.toggle("is-zoomed", zoom > 1.01);
          this.updateControls();
          this.emit("zoom", zoom);
        },
        decorate: (view) => this.decorate(view)
      });
      this.view.element.style.background = this.options.background;
      this.main.append(this.view.element);
      this.loader.remove();
      this.root.classList.add("is-ready");
      const startPage = this.pageFromHash() ?? this.options.startPage;
      this.resizeObserver.observe(this.root);
      this.layout();
      this.view.showSpread(
        spreadIndexForPage(startPage, this.source.pageCount, this.view.double),
        true
      );
      this.updateControls();
      if (this.options.openPanel !== "none") this.togglePanel(this.options.openPanel);
      if (this.options.autoplay && this.options.autoplayStart) this.startAutoplay();
      this.options.onReady?.(this);
      this.emit("ready", this);
    } catch (error) {
      this.loader.remove();
      const reason = error instanceof Error ? error : new Error(String(error));
      const { message, hint } = describeError(reason, this.options.source, this.labels);
      const download = this.downloadUrl();
      this.main.append(
        el(
          "div",
          { class: "pdflip-error", role: "alert" },
          el("p", {}, message),
          download ? el(
            "p",
            {},
            el("a", { href: download, target: "_blank", rel: "noopener" }, this.labels.download)
          ) : null
        )
      );
      this.main.style.aspectRatio = "";
      this.root.classList.add("has-error");
      console.error(`[pdflip] ${hint}`, reason);
      this.emit("error", reason);
    }
    return this;
  }
  /** Sizes the book to the container and picks single or double pages. */
  layout() {
    const view = this.view;
    if (!view || !this.source) return;
    const panelWidth = !this.panel.hidden && this.root.clientWidth > 720 ? this.panel.offsetWidth : 0;
    const width = this.root.clientWidth - panelWidth;
    if (this.options.height === "auto" && !this.isFullscreen()) {
      const doubleWanted = this.forcedMode === "double" || this.forcedMode === "auto" && width >= 640;
      const bookHeight = width / ((doubleWanted ? 2 : 1) * this.ratio);
      const max = window.innerHeight * 0.9;
      this.main.style.height = `${Math.round(Math.min(max, bookHeight + 32))}px`;
      this.main.style.aspectRatio = "";
      this.main.style.maxHeight = "";
    } else if (this.options.height !== "auto" && !this.isFullscreen()) {
      const height = this.options.height;
      this.root.style.height = typeof height === "number" ? `${height}px` : height;
      this.main.style.height = "";
    } else {
      this.main.style.height = "";
    }
    const padding = 16;
    const availableWidth = Math.max(100, view.element.clientWidth - padding * 2);
    const availableHeight = Math.max(100, view.element.clientHeight - padding * 2);
    const double = this.forcedMode === "double" || this.forcedMode === "auto" && availableWidth / availableHeight > this.ratio * 1.25 && availableWidth >= 480;
    view.layout(availableWidth, availableHeight, double && this.source.pageCount > 1, this.ratio);
    this.updateControls();
  }
  // ---------------------------------------------------------------- navigation
  get pageCount() {
    return this.source?.pageCount ?? 0;
  }
  /** 1-based page that is shown (the left one of a spread). */
  get page() {
    return this.view?.currentPage() ?? 1;
  }
  next() {
    this.view?.turnTo(this.view.index + 1);
  }
  prev() {
    this.view?.turnTo(this.view.index - 1);
  }
  first() {
    this.view?.turnTo(0);
  }
  last() {
    if (this.view) this.view.turnTo(this.view.spreads.length - 1);
  }
  goTo(page) {
    const view = this.view;
    if (!view || !this.source) return;
    view.turnTo(spreadIndexForPage(page, this.source.pageCount, view.double));
  }
  allowTurn(from, to) {
    const view = this.view;
    if (!view || !this.options.beforeFlip) return true;
    const pages = visiblePages(view.spreads[to]);
    const event = {
      page: pages[0] ?? 1,
      pages,
      previousPage: visiblePages(view.spreads[from])[0] ?? 1
    };
    return this.options.beforeFlip(event) !== false;
  }
  turned(index, previous) {
    const view = this.view;
    const pages = visiblePages(view.spreads[index]);
    const event = {
      page: pages[0] ?? 1,
      pages,
      previousPage: visiblePages(view.spreads[previous])[0] ?? 1
    };
    this.updateControls();
    this.updateHash();
    this.status.textContent = format(this.labels.pageOf, {
      page: pages.join("\u2013"),
      total: this.pageCount
    });
    this.options.onFlip?.(event);
    this.emit("flip", event);
    if (this.autoplayTimer && index >= view.spreads.length - 1) this.stopAutoplay();
  }
  // ---------------------------------------------------------------- page decoration
  decorate(view) {
    const source = this.source;
    const page = view.page;
    if (!source || page === null) return;
    if (this.options.links) {
      void source.links(page).then((links) => {
        if (view.page !== page) return;
        view.setLinks(
          links,
          this.options.linkTarget,
          (target) => this.goTo(target),
          (target) => format(this.labels.page, { page: target })
        );
      });
    }
    if (this.options.textLayer && source.renderTextLayer && view.textPage !== page) {
      view.textPage = page;
      const size = source.pageSize(page);
      view.textLayer.style.setProperty(
        "--total-scale-factor",
        String((this.view?.height ?? size.height) / size.height)
      );
      void source.renderTextLayer(page, view.textLayer).then(() => view.refreshHighlights()).catch(() => void 0);
    } else if (this.view) {
      const size = source.pageSize(page);
      view.textLayer.style.setProperty(
        "--total-scale-factor",
        String(this.view.height / size.height)
      );
    }
    this.highlight(view);
  }
  highlight(view) {
    const search = this.search;
    if (!search || view.page === null) {
      view.setHighlights([], void 0);
      return;
    }
    const hits = search.hits.filter((hit) => hit.page === view.page);
    const active = search.hits[search.active];
    view.setHighlights(hits, active?.page === view.page ? active : void 0);
  }
  // ---------------------------------------------------------------- toolbar
  buildToolbar() {
    const groups = [[], [], []];
    for (const control of this.options.controls) {
      if (["first", "prev", "pageNumber", "next", "last"].includes(control))
        groups[1].push(control);
      else if (["thumbnails", "outline", "search"].includes(control)) groups[0].push(control);
      else groups[2].push(control);
    }
    for (const group of groups) {
      const container = el("div", { class: "pdflip-toolbar-group" });
      for (const control of group) {
        container.append(this.createControl(control));
      }
      this.toolbar.append(container);
    }
  }
  createControl(control) {
    if (control === "pageNumber") {
      this.pageInput = el("input", {
        class: "pdflip-page-input",
        type: "text",
        inputmode: "numeric",
        "aria-label": this.labels.goToPage,
        size: 4
      });
      this.pageTotal = el("span", { class: "pdflip-page-total" });
      this.pageInput.addEventListener("change", () => {
        const page = Number.parseInt(this.pageInput.value, 10);
        if (Number.isFinite(page)) this.goTo(page);
        this.updateControls();
      });
      this.pageInput.addEventListener("focus", () => this.pageInput.select());
      return el("label", { class: "pdflip-page-number" }, this.pageInput, this.pageTotal);
    }
    const definitions = {
      first: ["first", this.labels.first, () => this.first()],
      prev: ["prev", this.labels.prev, () => this.prev()],
      next: ["next", this.labels.next, () => this.next()],
      last: ["last", this.labels.last, () => this.last()],
      zoomIn: ["zoomIn", this.labels.zoomIn, () => this.zoomBy(1.5)],
      zoomOut: ["zoomOut", this.labels.zoomOut, () => this.zoomBy(1 / 1.5)],
      thumbnails: ["thumbnails", this.labels.thumbnails, () => this.togglePanel("thumbnails")],
      outline: ["outline", this.labels.outline, () => this.togglePanel("outline")],
      search: ["search", this.labels.search, () => this.togglePanel("search")],
      autoplay: [
        "play",
        this.labels.autoplayStart,
        () => this.autoplayTimer ? this.stopAutoplay() : this.startAutoplay()
      ],
      pageMode: ["singlePage", this.labels.singlePage, () => this.togglePageMode()],
      sound: ["soundOn", this.labels.soundOff, () => this.toggleSound()],
      share: ["share", this.labels.share, () => void this.share()],
      download: ["download", this.labels.download, () => this.download()],
      fullscreen: ["fullscreen", this.labels.fullscreen, () => void this.toggleFullscreen()],
      close: [
        "close",
        this.labels.close,
        () => this.root.dispatchEvent(new CustomEvent("pdflip:close", { bubbles: true }))
      ]
    };
    const [iconName, label, action] = definitions[control];
    const button = el(
      "button",
      {
        type: "button",
        class: `pdflip-button pdflip-button-${control}`,
        "aria-label": label,
        title: label
      },
      icon(iconName)
    );
    button.addEventListener("click", action);
    this.buttons.set(control, button);
    return button;
  }
  setButton(control, iconName, label, pressed) {
    const button = this.buttons.get(control);
    if (!button) return;
    button.replaceChildren(icon(iconName));
    button.setAttribute("aria-label", label);
    button.title = label;
    if (pressed !== void 0) button.setAttribute("aria-pressed", String(pressed));
  }
  updateControls() {
    const view = this.view;
    if (!view) return;
    const atStart = view.index <= 0;
    const atEnd = view.index >= view.spreads.length - 1;
    for (const [control, disabled] of [
      ["first", atStart],
      ["prev", atStart],
      ["next", atEnd],
      ["last", atEnd],
      ["zoomIn", view.zoom >= this.options.zoomMax - 0.01],
      ["zoomOut", view.zoom <= 1.01]
    ]) {
      const button = this.buttons.get(control);
      if (button) button.disabled = disabled;
    }
    if (this.pageInput && this.pageTotal) {
      const pages = visiblePages(view.spreads[view.index]);
      if (document.activeElement !== this.pageInput) this.pageInput.value = pages.join("\u2013");
      this.pageTotal.textContent = `/ ${this.pageCount}`;
    }
    this.setButton(
      "pageMode",
      view.double ? "singlePage" : "doublePage",
      view.double ? this.labels.singlePage : this.labels.doublePage
    );
    this.setButton(
      "sound",
      this.soundEnabled ? "soundOn" : "soundOff",
      this.soundEnabled ? this.labels.soundOff : this.labels.soundOn,
      this.soundEnabled
    );
    this.setButton(
      "autoplay",
      this.autoplayTimer ? "pause" : "play",
      this.autoplayTimer ? this.labels.autoplayStop : this.labels.autoplayStart,
      Boolean(this.autoplayTimer)
    );
    const fullscreen = this.isFullscreen();
    this.setButton(
      "fullscreen",
      fullscreen ? "exitFullscreen" : "fullscreen",
      fullscreen ? this.labels.exitFullscreen : this.labels.fullscreen,
      fullscreen
    );
    for (const panel of ["thumbnails", "outline", "search"]) {
      this.buttons.get(panel)?.setAttribute("aria-pressed", String(this.openPanelName === panel));
    }
    this.markCurrentThumbnail();
  }
  // ---------------------------------------------------------------- zoom, mode, sound, autoplay
  zoomBy(factor) {
    const view = this.view;
    if (!view) return;
    view.zoomAt(view.zoom * factor);
  }
  setPageMode(mode) {
    this.forcedMode = mode;
    this.layout();
  }
  togglePageMode() {
    this.setPageMode(this.view?.double ? "single" : "double");
  }
  toggleSound() {
    this.soundEnabled = !this.soundEnabled;
    this.updateControls();
  }
  startAutoplay() {
    const view = this.view;
    if (!view) return;
    this.stopAutoplay();
    if (view.index >= view.spreads.length - 1) this.first();
    this.autoplayTimer = setInterval(
      () => {
        if (document.hidden) return;
        this.next();
      },
      Math.max(1e3, this.options.autoplayInterval)
    );
    this.updateControls();
  }
  stopAutoplay() {
    clearInterval(this.autoplayTimer);
    this.autoplayTimer = void 0;
    this.updateControls();
  }
  // ---------------------------------------------------------------- fullscreen
  isFullscreen() {
    return document.fullscreenElement === this.root || this.root.classList.contains("is-pseudo-fullscreen");
  }
  async toggleFullscreen() {
    if (this.isFullscreen()) {
      if (document.fullscreenElement === this.root) await document.exitFullscreen();
      this.root.classList.remove("is-pseudo-fullscreen");
    } else if (this.root.requestFullscreen && document.fullscreenEnabled) {
      await this.root.requestFullscreen();
    } else {
      this.root.classList.add("is-pseudo-fullscreen");
    }
    this.root.classList.toggle("is-fullscreen", this.isFullscreen());
    this.updateControls();
    this.layout();
  }
  // ---------------------------------------------------------------- share & download
  shareUrl() {
    const url = new URL(window.location.href);
    url.hash = `pdflip-${this.id}/${this.page}`;
    return url.href;
  }
  async share() {
    const url = this.shareUrl();
    if (navigator.share) {
      try {
        await navigator.share({ title: document.title, url });
        return;
      } catch (error) {
        if (error.name === "AbortError") return;
      }
    }
    this.togglePopover("share", [
      [
        "copy",
        this.labels.copyLink,
        async () => {
          await navigator.clipboard?.writeText(url);
          this.announce(this.labels.linkCopied);
        }
      ],
      [
        "mail",
        this.labels.shareMail,
        () => {
          window.location.href = `mailto:?subject=${encodeURIComponent(this.labels.mailSubject)}&body=${encodeURIComponent(url)}`;
        }
      ]
    ]);
  }
  togglePopover(control, items) {
    const button = this.buttons.get(control);
    const existing = this.root.querySelector(".pdflip-popover");
    existing?.remove();
    if (!button || existing) return;
    const menu = el("div", { class: "pdflip-popover", role: "menu" });
    for (const [iconName, label, action] of items) {
      const item = el(
        "button",
        { type: "button", class: "pdflip-popover-item", role: "menuitem" },
        icon(iconName),
        label
      );
      item.addEventListener("click", () => {
        menu.remove();
        void action();
      });
      menu.append(item);
    }
    button.after(menu);
    menu.firstElementChild?.focus();
    const close = (event) => {
      if (!menu.contains(event.target) && event.target !== button) {
        menu.remove();
        document.removeEventListener("pointerdown", close);
      }
    };
    document.addEventListener("pointerdown", close);
  }
  downloadUrl() {
    const { download, source } = this.options;
    if (typeof download === "string") return download;
    return typeof source === "string" || source instanceof URL ? String(source) : void 0;
  }
  download() {
    const url = this.downloadUrl();
    if (!url) return;
    const link = el("a", { href: url, download: "" });
    document.body.append(link);
    link.click();
    link.remove();
  }
  // ---------------------------------------------------------------- panels
  togglePanel(name) {
    if (this.openPanelName === name) {
      this.closePanel();
      return;
    }
    this.openPanelName = name;
    this.panel.hidden = false;
    this.panel.dataset.panel = name;
    this.thumbnailObserver?.disconnect();
    if (name === "thumbnails") this.renderThumbnails();
    if (name === "outline") void this.renderOutline();
    if (name === "search") this.renderSearch();
    this.updateControls();
    this.layout();
  }
  closePanel() {
    this.openPanelName = void 0;
    this.panel.hidden = true;
    this.thumbnailObserver?.disconnect();
    this.panel.replaceChildren();
    this.updateControls();
    this.layout();
  }
  panelHeader(title) {
    const close = el(
      "button",
      {
        type: "button",
        class: "pdflip-button pdflip-panel-close",
        "aria-label": this.labels.close,
        title: this.labels.close
      },
      icon("close")
    );
    close.addEventListener("click", () => {
      this.closePanel();
      this.root.focus();
    });
    return el(
      "div",
      { class: "pdflip-panel-header" },
      el("h2", { class: "pdflip-panel-title" }, title),
      close
    );
  }
  renderThumbnails() {
    const source = this.source;
    if (!source) return;
    const list = el("ol", { class: "pdflip-thumbnails" });
    const ratio = this.ratio;
    const pixelRatio = window.devicePixelRatio || 1;
    this.thumbnailObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const canvas = entry.target;
          this.thumbnailObserver?.unobserve(canvas);
          const page = Number(canvas.dataset.page);
          void source.render(page, 200 * pixelRatio).then((image) => {
            canvas.width = image.width;
            canvas.height = image.height;
            canvas.getContext("2d")?.drawImage(image, 0, 0);
            canvas.parentElement?.classList.remove("is-loading");
          });
        }
      },
      { root: this.panel, rootMargin: "200px" }
    );
    for (let page = 1; page <= source.pageCount; page++) {
      const canvas = el("canvas", { "data-page": page, "aria-hidden": "true" });
      canvas.style.aspectRatio = String(ratio);
      const button = el(
        "button",
        { type: "button", class: "pdflip-thumbnail is-loading", "data-page": page },
        canvas,
        el("span", {}, String(page))
      );
      button.setAttribute("aria-label", format(this.labels.page, { page }));
      button.addEventListener("click", () => this.goTo(page));
      list.append(el("li", {}, button));
      this.thumbnailObserver.observe(canvas);
    }
    this.panel.replaceChildren(this.panelHeader(this.labels.thumbnails), list);
    this.markCurrentThumbnail();
  }
  markCurrentThumbnail() {
    if (this.openPanelName !== "thumbnails" || !this.view) return;
    const pages = visiblePages(this.view.spreads[this.view.index]);
    for (const button of this.panel.querySelectorAll(".pdflip-thumbnail")) {
      const current = pages.includes(Number(button.dataset.page));
      if (current) button.setAttribute("aria-current", "page");
      else button.removeAttribute("aria-current");
      if (current && pages[0] === Number(button.dataset.page))
        button.scrollIntoView({ block: "nearest" });
    }
  }
  async renderOutline() {
    this.outlineItems ??= this.options.outline ?? await this.source?.outline() ?? [];
    if (this.openPanelName !== "outline") return;
    const build = (items) => el(
      "ul",
      { class: "pdflip-outline-list" },
      ...items.map((item) => {
        const target = item.url ? el(
          "a",
          { href: item.url, target: this.options.linkTarget, rel: "noopener" },
          item.title
        ) : el("button", { type: "button", disabled: item.page === null }, item.title);
        if (!item.url && item.page !== null) {
          const page = item.page;
          target.addEventListener("click", () => this.goTo(page));
        }
        return el("li", {}, target, item.items.length > 0 ? build(item.items) : null);
      })
    );
    const content = this.outlineItems.length > 0 ? build(this.outlineItems) : el("p", { class: "pdflip-panel-empty" }, this.labels.noOutline);
    this.panel.replaceChildren(
      this.panelHeader(this.labels.outline),
      el("nav", { class: "pdflip-outline" }, content)
    );
  }
  renderSearch() {
    const input = el("input", {
      type: "search",
      class: "pdflip-search-input",
      placeholder: this.labels.searchPlaceholder,
      "aria-label": this.labels.search,
      value: this.search?.query ?? ""
    });
    const summary = el("p", { class: "pdflip-search-summary", role: "status" });
    const results = el("ol", { class: "pdflip-search-results" });
    const form = el("form", { class: "pdflip-search", role: "search" }, input);
    let timer;
    const run = () => this.runSearch(input.value, summary, results);
    input.addEventListener("input", () => {
      clearTimeout(timer);
      timer = setTimeout(run, 250);
    });
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      if (this.search && this.search.query === input.value && this.search.hits.length > 0) {
        this.showHit((this.search.active + 1) % this.search.hits.length);
      } else {
        run();
      }
    });
    this.panel.replaceChildren(this.panelHeader(this.labels.search), form, summary, results);
    input.focus();
    if (this.search) this.runSearch(this.search.query, summary, results);
  }
  runSearch(query, summary, results) {
    this.search?.controller.abort();
    results.replaceChildren();
    summary.textContent = "";
    if (!this.source || query.trim().length < 2) {
      this.search = void 0;
      this.refreshHighlights();
      return;
    }
    const controller = new AbortController();
    const search = { query, hits: [], active: 0, controller };
    this.search = search;
    void searchDocument(this.source, query, controller.signal, (hits) => {
      for (const hit of hits) {
        const index = search.hits.length;
        search.hits.push(hit);
        const snippet = el(
          "span",
          { class: "pdflip-search-snippet" },
          hit.snippet.slice(0, hit.start),
          el("mark", {}, hit.snippet.slice(hit.start, hit.start + hit.length)),
          hit.snippet.slice(hit.start + hit.length)
        );
        const button = el(
          "button",
          { type: "button", class: "pdflip-search-hit" },
          el("span", { class: "pdflip-search-page" }, format(this.labels.page, { page: hit.page })),
          snippet
        );
        button.addEventListener("click", () => this.showHit(index));
        results.append(el("li", {}, button));
      }
      summary.textContent = search.hits.length > 0 ? format(this.labels.searchResults, { count: search.hits.length }) : this.labels.searchNoResults;
      if (hits.length > 0 && search.hits.length === hits.length) this.refreshHighlights();
    });
  }
  showHit(index) {
    const search = this.search;
    const hit = search?.hits[index];
    if (!search || !hit) return;
    search.active = index;
    this.panel.querySelectorAll(".pdflip-search-hit").forEach((button, i) => {
      button.classList.toggle("is-active", i === index);
    });
    if (visiblePages(this.view?.spreads[this.view.index]).includes(hit.page)) {
      this.refreshHighlights();
    } else {
      this.goTo(hit.page);
    }
  }
  refreshHighlights() {
    for (const view of this.view?.visibleViews() ?? []) this.highlight(view);
  }
  // ---------------------------------------------------------------- keyboard, hash, events
  bindKeyboard() {
    const onKey = (event) => {
      const target = event.target;
      if (target.closest("input, textarea, select, [contenteditable]") || event.altKey || event.ctrlKey || event.metaKey)
        return;
      const rtl = this.options.direction === "rtl";
      const keys = {
        ArrowRight: () => rtl ? this.prev() : this.next(),
        ArrowLeft: () => rtl ? this.next() : this.prev(),
        PageDown: () => this.next(),
        PageUp: () => this.prev(),
        Home: () => this.first(),
        End: () => this.last(),
        "+": () => this.zoomBy(1.5),
        "=": () => this.zoomBy(1.5),
        "-": () => this.zoomBy(1 / 1.5),
        "0": () => this.view?.resetZoom()
      };
      const action = keys[event.key];
      if (action) {
        event.preventDefault();
        action();
      }
    };
    this.root.addEventListener("keydown", onKey);
    const onFullscreen = () => {
      this.root.classList.toggle("is-fullscreen", this.isFullscreen());
      this.updateControls();
    };
    document.addEventListener("fullscreenchange", onFullscreen);
    this.root.addEventListener("pointerdown", (event) => {
      if (this.autoplayTimer && !event.target.closest(".pdflip-toolbar"))
        this.stopAutoplay();
    });
    this.cleanup.push(() => document.removeEventListener("fullscreenchange", onFullscreen));
  }
  pageFromHash() {
    if (!this.options.deepLink) return void 0;
    const match = window.location.hash.match(/^#pdflip-(.+)\/(\d+)$/);
    if (!match || decodeURIComponent(match[1]) !== this.id) return void 0;
    return Number(match[2]);
  }
  updateHash() {
    if (!this.options.deepLink) return;
    const hash = `#pdflip-${encodeURIComponent(this.id)}/${this.page}`;
    if (window.location.hash !== hash && (window.location.hash === "" || window.location.hash.startsWith("#pdflip-"))) {
      history.replaceState(history.state, "", hash);
    }
  }
  announce(message) {
    this.status.textContent = message;
  }
  on(event, listener) {
    let set = this.listeners.get(event);
    if (!set) {
      set = /* @__PURE__ */ new Set();
      this.listeners.set(event, set);
    }
    set.add(listener);
    return () => set.delete(listener);
  }
  emit(event, value) {
    for (const listener of this.listeners.get(event) ?? []) {
      listener(value);
    }
    this.root.dispatchEvent(new CustomEvent(`pdflip:${event}`, { detail: value }));
  }
  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    this.stopAutoplay();
    this.search?.controller.abort();
    this.resizeObserver.disconnect();
    this.thumbnailObserver?.disconnect();
    for (const fn of this.cleanup) fn();
    this.view?.destroy();
    this.cache?.clear();
    this.source?.destroy();
    this.sound.destroy();
    this.root.replaceChildren();
    this.root.classList.remove(
      "pdflip",
      "is-ready",
      "is-rtl",
      "is-zoomed",
      "is-fullscreen",
      "has-error"
    );
    instances.delete(this.root);
  }
};
function describeError(error, source, labels) {
  const name = error.name;
  const status = error.status;
  if (name === "PasswordException") {
    return {
      message: labels.errorPassword,
      hint: "The PDF is encrypted; pass the `password` option."
    };
  }
  if (name === "InvalidPDFException") {
    return { message: labels.errorInvalid, hint: "The file is not a valid PDF." };
  }
  if (name === "MissingPDFException" || status === 404) {
    return { message: labels.errorNotFound, hint: `The PDF was not found: ${String(source)}` };
  }
  if (typeof source === "string" && /^https?:/i.test(source)) {
    const url = new URL(source, window.location.href);
    if (url.origin !== window.location.origin && (name === "UnexpectedResponseException" || error instanceof TypeError || /fetch|network/i.test(error.message))) {
      return {
        message: labels.error,
        hint: `The PDF is on another origin (${url.origin}) and the server does not allow cross-origin requests. Serve it from your own domain or send an Access-Control-Allow-Origin header.`
      };
    }
  }
  if (/offset|range/i.test(error.message)) {
    return {
      message: labels.error,
      hint: "The server or a cache breaks byte range requests; set `pdfjs.disableRange: true` or exclude PDFs from compression."
    };
  }
  return { message: labels.error, hint: error.message };
}

// src/lightbox.ts
var open;
function openLightbox(init2, trigger) {
  closeLightbox();
  const labels = resolveLabels(init2.locale ?? "auto", init2.labels);
  const container = el("div", { class: "pdflip-lightbox-book" });
  if (init2.id) container.id = init2.id;
  const close = el(
    "button",
    {
      type: "button",
      class: "pdflip-button pdflip-lightbox-close",
      "aria-label": labels.close,
      title: labels.close
    },
    icon("close")
  );
  const dialog = el(
    "dialog",
    { class: "pdflip-lightbox", "aria-label": labels.book },
    close,
    container
  );
  document.body.append(dialog);
  const book = new Flipbook(container, { height: "100%", ...init2 });
  open = { dialog, book, trigger: trigger ?? document.activeElement };
  close.addEventListener("click", () => closeLightbox());
  dialog.addEventListener("close", () => closeLightbox());
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) closeLightbox();
  });
  container.addEventListener("pdflip:close", () => closeLightbox());
  history.pushState({ pdflipLightbox: true }, "");
  window.addEventListener("popstate", onPopState);
  dialog.showModal();
  document.documentElement.classList.add("pdflip-lightbox-open");
  container.focus();
  return book;
}
function onPopState() {
  closeLightbox(true);
}
function closeLightbox(fromHistory = false) {
  const current = open;
  if (!current) return;
  open = void 0;
  window.removeEventListener("popstate", onPopState);
  const pushed = !fromHistory && history.state?.pdflipLightbox === true;
  current.book.destroy();
  if (current.dialog.open) current.dialog.close();
  current.dialog.remove();
  document.documentElement.classList.remove("pdflip-lightbox-open");
  if (pushed) {
    history.back();
  } else if (window.location.hash.startsWith("#pdflip-")) {
    history.replaceState(history.state, "", window.location.pathname + window.location.search);
  }
  if (current.trigger instanceof HTMLElement) current.trigger.focus();
}

// src/auto.ts
function init(root = document) {
  for (const element of root.querySelectorAll(
    "[data-pdflip]:not([data-pdflip-lightbox])"
  )) {
    if (Flipbook.get(element)) continue;
    const source = element.dataset.pdflip;
    if (!source) continue;
    new Flipbook(element, { ...optionsFromElement(element), source: parseSource(source) });
  }
  for (const element of root.querySelectorAll("._df_book[source]")) {
    if (Flipbook.get(element)) continue;
    new Flipbook(element, { ...compatOptions(element), source: element.getAttribute("source") });
  }
  for (const element of root.querySelectorAll(
    "._df_thumb[source]:not([data-pdflip-thumb])"
  )) {
    upgradeDflipThumb(element);
  }
  for (const element of root.querySelectorAll("img[data-pdflip-cover]")) {
    void renderCover(element);
  }
  for (const element of root.querySelectorAll("._df_book, ._df_thumb, ._df_button")) {
    element.classList.add("pdflip-compat");
  }
  openFromHash();
}
function parseSource(value) {
  const trimmed = value.trim();
  if (trimmed.startsWith("[")) {
    try {
      return JSON.parse(trimmed);
    } catch {
    }
  }
  return trimmed;
}
var delegated = false;
function bindLightboxTriggers() {
  if (delegated) return;
  delegated = true;
  document.addEventListener("click", (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey)
      return;
    const trigger = event.target.closest(
      "[data-pdflip-lightbox], ._df_thumb[source], ._df_button[source]"
    );
    if (!trigger) return;
    const init2 = lightboxOptions(trigger);
    if (!init2) return;
    event.preventDefault();
    openLightbox(init2, trigger);
  });
}
function lightboxOptions(trigger) {
  if (trigger.matches("[data-pdflip-lightbox]")) {
    const source2 = trigger.dataset.pdflipLightbox || trigger.dataset.pdflip || trigger.getAttribute("href");
    if (!source2) return void 0;
    return {
      ...optionsFromElement(trigger),
      source: parseSource(source2),
      id: trigger.id || void 0
    };
  }
  const source = trigger.getAttribute("source");
  return source ? { ...compatOptions(trigger), source, id: trigger.id || void 0 } : void 0;
}
function compatOptions(element) {
  const options = optionsFromElement(element);
  const height = element.getAttribute("height");
  if (height && height !== "auto") options.height = Number(height) || height;
  const direction = element.getAttribute("direction");
  if (direction === "2") options.direction = "rtl";
  const pageMode = element.getAttribute("pagemode");
  if (pageMode === "1") options.pageMode = "single";
  if (pageMode === "2") options.pageMode = "double";
  const openPage = element.getAttribute("openpage");
  if (openPage) options.startPage = Number(openPage);
  return options;
}
function upgradeDflipThumb(element) {
  element.dataset.pdflipThumb = "";
  const thumb = element.getAttribute("thumb");
  const title = element.textContent?.trim() ?? "";
  element.setAttribute("role", "button");
  element.tabIndex = 0;
  element.replaceChildren();
  if (thumb) {
    const image = document.createElement("img");
    image.src = thumb;
    image.alt = "";
    image.loading = "lazy";
    element.append(image);
  }
  if (title) {
    const caption = document.createElement("span");
    caption.className = "pdflip-thumb-title";
    caption.textContent = title;
    element.append(caption);
  }
  element.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      element.click();
    }
  });
}
async function renderCover(image) {
  const url = image.dataset.pdflipCover;
  if (!url || image.dataset.pdflipCoverDone) return;
  image.dataset.pdflipCoverDone = "1";
  const observer = new IntersectionObserver(async (entries) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    observer.disconnect();
    const source = await PdfSource.open(url, {}, 65536);
    const width = Math.max(200, image.clientWidth || 300) * (window.devicePixelRatio || 1);
    const size = source.pageSize(1);
    const canvas = await source.render(
      1,
      width * size.height / size.width
    );
    image.src = canvas.toDataURL("image/jpeg", 0.85);
    source.destroy();
  });
  observer.observe(image);
}
function openFromHash() {
  const match = window.location.hash.match(/^#pdflip-(.+)\/(\d+)$/);
  if (!match) return;
  const trigger = document.getElementById(decodeURIComponent(match[1]));
  if (!trigger || Flipbook.get(trigger)) return;
  const init2 = lightboxOptions(trigger);
  if (init2) openLightbox({ ...init2, startPage: Number(match[2]) }, trigger);
}

// src/index.ts
var version = "0.1.0";

// src/esm.ts
setBaseUrl(new URL(".", import.meta.url).href);
export {
  Flipbook,
  ImageSource,
  PdfSource,
  bindLightboxTriggers,
  closeLightbox,
  defaults,
  init,
  loadPdfjs,
  locales,
  openLightbox,
  renderCover,
  setBaseUrl,
  version
};
//# sourceMappingURL=pdflip.mjs.map