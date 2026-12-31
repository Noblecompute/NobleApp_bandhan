/* ============================================================================
   100% JSON-Driven Royal Heritage Storefront Engine
   Reads configuration.json dynamically (read-only) — NO hardcoded brand/
   product/media data.

   Main page layout:
   1. Announcement Ticker (data.news)
   2. Clean Editorial Header (main_categories left | brand center | search right)
   3. Full-Width Responsive Hero Banner (data.hero)
   4. Arched Categories Horizontal Carousel (data.categories — extra_images first)
   5. One Horizontal Product Carousel per main_category (using main_category.name)
        - type === "product": direct products matching main_category
        - type === "category": products from its linked categories
   6. Optional populated CMS sections (auto-hidden when empty)
   7. Rich Deep Maroon Footer (data.footer)

   Routes:
   - #                              -> Main page
   - #/category/<slug>              -> Full category view
   - #/main/<id>[/<cat-slug>]       -> Full main_category view (+ child category cards)
   - #/search/<query>               -> Search results view
   - #/<product-id>                 -> Product detail gallery (+ swatches)
   ============================================================================ */

(() => {
  'use strict';

  const CONFIG_PATH = 'configuration.json';
  const MOBILE_QUERY = window.matchMedia('(max-width: 767px)');
  const REDUCED_MOTION_QUERY = window.matchMedia('(prefers-reduced-motion: reduce)');
  const HERO_INTERVAL_MS = 6000;
  const STORY_INTERVAL_MS = 5000;
  const HIGH_RES_MIN_WIDTH = 400;
  const SWATCH_MAX_DIM = 250;

  const state = {
    raw: null,
    data: null,
    mainCategories: [],
    categories: [],
    catalogProducts: [],
    staticSubpages: [],
    activeMainCatId: '',
    activeCategorySlug: '',
    searchQuery: '',
    sortBy: 'featured',
    heroSlides: [],
    heroIndex: 0,
    heroTimer: null,
    heroPaused: false,
    isMobile: MOBILE_QUERY.matches,
    theme: readStoredTheme(),
    activeProductId: '',
    lastCollectionHash: '#',
    mediaSizeCache: new Map(),
    carouselObservers: [],
    lightbox: {
      open: false,
      items: [],
      index: 0,
      isStory: false,
      timer: null,
      returnFocusEl: null,
    },
  };

  function readStoredTheme() {
    try {
      return localStorage.getItem('heritage_theme') === 'midnight' ? 'midnight' : 'ivory';
    } catch {
      return 'ivory';
    }
  }

  const dom = {
    newsBar: document.getElementById('news-bar'),
    header: document.getElementById('site-header'),
    drawer: document.getElementById('mobile-drawer'),
    loader: document.getElementById('loader-state'),
    error: document.getElementById('error-state'),
    homeView: document.getElementById('home-view'),
    collectionView: document.getElementById('collection-view'),
    subpageView: document.getElementById('subpage-view'),
    heroSection: document.getElementById('hero-section'),
    categoriesSection: document.getElementById('categories-section'),
    mainCategoriesSection: document.getElementById('main-categories-section'),
    storySection: document.getElementById('story-section'),
    newArrivalSection: document.getElementById('new-arrival-section'),
    showcaseSection: document.getElementById('showcase-section'),
    topicsSection: document.getElementById('topics-section'),
    mixSection: document.getElementById('mix-section'),
    extraImagesSection: document.getElementById('extra-images-section'),
    instagramSection: document.getElementById('instagram-section'),
    footer: document.getElementById('site-footer'),
    lightbox: document.getElementById('lightbox'),
    toast: document.getElementById('toast'),
    canvas: document.getElementById('gold-dust-canvas'),
  };

  const ICONS = {
    lotus:
      '<svg class="ornament-lotus" viewBox="0 0 36 24" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 3c-2.5 4.2-2.5 9.2 0 13 2.5-3.8 2.5-8.8 0-13Z"/><path d="M18 16c-4.5-1.5-7.4-5.2-8.2-9.2 3.8 1.4 6.5 4.4 8.2 9.2Z"/><path d="M18 16c4.5-1.5 7.4-5.2 8.2-9.2-3.8 1.4-6.5 4.4-8.2 9.2Z"/><path d="M18 16c-5.6.4-10.2-1.8-12.5-5.2 4.3-.4 8.8 1.4 12.5 5.2Z"/><path d="M18 16c5.6.4 10.2-1.8 12.5-5.2-4.3-.4-8.8 1.4-12.5 5.2Z"/><path d="M12 20c3.6-1.4 8.4-1.4 12 0"/><circle cx="18" cy="21" r="1.2" fill="currentColor" stroke="none"/></svg>',
    chevronLeft:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>',
    chevronRight:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg>',
    arrowRight:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" width="15" height="15"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>',
    arrowLeft:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" width="15" height="15"><path d="M19 12H5"/><path d="m12 19-7-7 7-7"/></svg>',
    expand:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" width="14" height="14"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>',
    search:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="16" height="16"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
    close:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="20" height="20"><path d="M18 6 6 18M6 6l12 12"/></svg>',
    menu:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
    sun:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>',
    moon:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>',
    copy:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="12" height="12"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
    images:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" width="11" height="11"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="10.5" r="1.5"/><path d="m21 15-4.5-4.5L7 19"/></svg>',
    facebook:
      '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M14 13.5h2.5l1-4H14v-2c0-1.03 0-2 2-2h1.5V2.14c-.326-.043-1.557-.14-2.857-.14C11.928 2 10 3.657 10 6.7v2.8H7v4h3V22h4v-8.5Z"/></svg>',
    instagram:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none"/></svg>',
    youtube:
      '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M21.58 7.19a2.51 2.51 0 0 0-1.77-1.77C18.25 5 12 5 12 5s-6.25 0-7.81.42A2.51 2.51 0 0 0 2.42 7.19C2 8.75 2 12 2 12s0 3.25.42 4.81a2.51 2.51 0 0 0 1.77 1.77C5.75 19 12 19 12 19s6.25 0 7.81-.42a2.51 2.51 0 0 0 1.77-1.77C22 15.25 22 12 22 12s0-3.25-.42-4.81ZM10 15V9l5.2 3L10 15Z"/></svg>',
    whatsapp:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5Z"/></svg>',
    twitter:
      '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M18.24 2.25h3.31l-7.23 8.26 8.5 11.24h-6.65l-5.21-6.82-5.97 6.82H1.68l7.73-8.84L1.25 2.25h6.82l4.71 6.23 5.46-6.23Zm-1.16 17.52h1.83L7.08 4.13H5.12l11.96 15.64Z"/></svg>',
    globe:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>',
    mapPin:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="15" height="15"><path d="M12 21s-7-5.6-7-11a7 7 0 0 1 14 0c0 5.4-7 11-7 11Z"/><circle cx="12" cy="10" r="2.5"/></svg>',
    phone:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="15" height="15"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6 19.8 19.8 0 0 1-3.1-8.7A2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7A2 2 0 0 1 22 16.9Z"/></svg>',
    mail:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="15" height="15"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>',
    clock:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="15" height="15"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  };

  /* ==========================================================================
     Utilities
     ========================================================================== */

  function el(tag, attrs = {}, children = []) {
    const node = document.createElement(tag);
    Object.entries(attrs).forEach(([key, val]) => {
      if (val === null || val === undefined || val === false) return;
      if (key === 'class') node.className = val;
      else if (key === 'text') node.textContent = String(val);
      else if (key === 'html') node.innerHTML = val;
      else if (key === 'style' && typeof val === 'object') Object.assign(node.style, val);
      else if (key.startsWith('on') && typeof val === 'function') node.addEventListener(key.slice(2), val);
      else node.setAttribute(key, val === true ? '' : String(val));
    });
    const list = Array.isArray(children) ? children : [children];
    list.forEach((child) => {
      if (child === null || child === undefined || child === false) return;
      node.appendChild(typeof child === 'string' ? document.createTextNode(child) : child);
    });
    return node;
  }

  function cleanStr(val) {
    return typeof val === 'string' ? val.trim() : val !== null && val !== undefined ? String(val).trim() : '';
  }

  function sanitizeHref(raw) {
    const s = cleanStr(raw);
    if (!s) return '';
    if (/^(https?:|mailto:|tel:|#|\/|\.\/)/i.test(s)) return s;
    if (/^javascript:/i.test(s) || /^data:/i.test(s)) return '';
    return s;
  }

  function isExternalHref(href) {
    return /^https?:/i.test(href) && !href.startsWith(window.location.origin);
  }

  function formatKeyLabel(key) {
    return String(key)
      .replace(/([a-z])([A-Z])/g, '$1 $2')
      .replace(/[_-]+/g, ' ')
      .trim();
  }

  function slugify(str) {
    return cleanStr(str)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function getInitials(label) {
    const words = cleanStr(label).split(/[\s-]+/).filter(Boolean);
    if (!words.length) return '✦';
    if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
    return (words[0][0] + words[1][0]).toUpperCase();
  }

  function pickFirst(obj, keys) {
    if (!obj || typeof obj !== 'object') return '';
    for (const k of keys) {
      const val = cleanStr(obj[k]);
      if (val) return val;
    }
    return '';
  }

  function normalizeList(val) {
    if (!Array.isArray(val)) return [];
    return val.filter((item) => item !== null && item !== undefined && item !== '');
  }

  function isItemEnabled(item) {
    if (!item || typeof item !== 'object') return Boolean(item);
    return item.is_enabled !== false;
  }

  function isProductSubpage(item) {
    if (!item || typeof item !== 'object') return false;
    return (
      Array.isArray(item.photos) ||
      Boolean(cleanStr(item.price)) ||
      Boolean(cleanStr(item.discount_price)) ||
      Array.isArray(item.options) ||
      Object.prototype.hasOwnProperty.call(item, 'is_category_cover') ||
      Object.prototype.hasOwnProperty.call(item, 'is_showcase') ||
      Object.prototype.hasOwnProperty.call(item, 'is_new_arrival') ||
      Object.prototype.hasOwnProperty.call(item, 'is_mix')
    );
  }

  function getProductSlug(item, idx = 0) {
    if (!item || typeof item !== 'object') return `item-${idx + 1}`;
    const raw = cleanStr(item.slug) || cleanStr(item.id) || cleanStr(item.name || item.title) || `page-${idx + 1}`;
    return slugify(raw);
  }

  function getMainCategorySlug(mc, idx = 0) {
    return slugify(cleanStr(mc?.id) || cleanStr(mc?.name) || `group-${idx + 1}`);
  }

  function getCategoryName(cat) {
    if (typeof cat === 'string') return cleanStr(cat);
    if (!cat || typeof cat !== 'object') return '';
    return cleanStr(cat.category_name || cat.name || cat.title);
  }

  function deduplicateVisualProducts(products) {
    const seen = new Set();
    return products.filter((p) => {
      const photos = getItemPhotos(p);
      const key = `${cleanStr(p.name || p.title).toLowerCase()}||${cleanStr(photos[0])}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  function parseNumericPrice(raw) {
    const s = cleanStr(raw);
    if (!s) return NaN;
    const stripped = s.replace(/₹|Rs\.?|INR|,|\s+/gi, '');
    if (!/^\d+(?:\.\d+)?$/.test(stripped)) return NaN;
    const num = Number(stripped);
    return Number.isFinite(num) ? num : NaN;
  }

  function formatPrice(raw) {
    const s = cleanStr(raw);
    if (!s) return '';
    const num = parseNumericPrice(s);
    if (!Number.isFinite(num)) return s;
    return `₹${new Intl.NumberFormat('en-IN', {
      maximumFractionDigits: Number.isInteger(num) ? 0 : 2,
    }).format(num)}`;
  }

  function getPriceInfo(item) {
    if (!item || typeof item !== 'object') {
      return { primary: '', original: '', discountPct: 0, numeric: NaN };
    }
    const baseRaw = pickFirst(item, ['price', 'mrp', 'amount']);
    const discRaw = pickFirst(item, ['discount_price', 'offer_price', 'sale_price']);
    const baseNum = parseNumericPrice(baseRaw);
    const discNum = parseNumericPrice(discRaw);
    const hasDiscount =
      Boolean(discRaw) &&
      cleanStr(discRaw) !== cleanStr(baseRaw) &&
      (!Number.isFinite(baseNum) || !Number.isFinite(discNum) || discNum < baseNum);

    if (hasDiscount) {
      const pct =
        Number.isFinite(baseNum) && Number.isFinite(discNum) && baseNum > 0 && discNum < baseNum
          ? Math.round(((baseNum - discNum) / baseNum) * 100)
          : 0;
      return {
        primary: formatPrice(discRaw),
        original: baseRaw ? formatPrice(baseRaw) : '',
        discountPct: pct,
        numeric: Number.isFinite(discNum) ? discNum : baseNum,
      };
    }

    return {
      primary: baseRaw ? formatPrice(baseRaw) : '',
      original: '',
      discountPct: 0,
      numeric: baseNum,
    };
  }

  /* ==========================================================================
     Smart Media Path Resolver (local media/ first, raw URL fallback)
     ========================================================================== */

  function getMediaCandidates(rawUrl) {
    const trimmed = cleanStr(rawUrl);
    if (!trimmed) return [];
    if (/^(data:|blob:)/i.test(trimmed)) return [trimmed];

    const mediaBase = cleanStr(state.raw?.github?.mediaBaseUrl);
    const withBase = (filePath) => {
      if (!mediaBase) return '';
      const base = mediaBase.endsWith('/') ? mediaBase : `${mediaBase}/`;
      return `${base}${filePath.replace(/^media\//i, '')}`;
    };

    const candidates = [];
    const pushUnique = (u) => {
      if (u && !candidates.includes(u)) candidates.push(u);
    };

    if (/^\.?\/?media\//i.test(trimmed)) {
      const localPath = trimmed.replace(/^\.?\//, '');
      pushUnique(localPath);
      pushUnique(withBase(localPath));
      return candidates;
    }

    if (!/^[a-z]+:/i.test(trimmed) && !trimmed.includes('/') && /\.(webp|png|jpe?g|gif|avif|svg)$/i.test(trimmed)) {
      pushUnique(`media/${trimmed}`);
      pushUnique(withBase(trimmed));
      pushUnique(trimmed);
      return candidates;
    }

    try {
      const parsed = new URL(trimmed, window.location.href);
      const match = parsed.pathname.match(/(?:^|\/)(media\/.+)$/i);
      if (match && match[1]) pushUnique(decodeURIComponent(match[1]));
    } catch {
      // Keep fallback below
    }

    pushUnique(trimmed);
    return candidates;
  }

  function applyMediaSource(img, rawUrl, opts = {}) {
    const candidates = getMediaCandidates(rawUrl);
    if (!candidates.length) {
      img.removeAttribute('src');
      img.classList.add('is-broken');
      return false;
    }

    let idx = 0;
    img.dataset.rawSrc = rawUrl;
    img.classList.remove('is-broken');
    const parent = opts.brokenTarget || img.parentElement;
    if (parent) parent.classList.remove('has-broken-img');

    img.onload = () => {
      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
        state.mediaSizeCache.set(rawUrl, { w: img.naturalWidth, h: img.naturalHeight });
        if (typeof opts.onDimensions === 'function') {
          opts.onDimensions(img.naturalWidth, img.naturalHeight, img);
        }
      }
    };

    img.onerror = () => {
      idx += 1;
      if (idx < candidates.length) {
        img.src = candidates[idx];
      } else {
        img.onerror = null;
        img.classList.add('is-broken');
        if (parent) parent.classList.add('has-broken-img');
        state.mediaSizeCache.set(rawUrl, null);
        if (typeof opts.onFail === 'function') opts.onFail();
      }
    };

    img.src = candidates[0];
    return true;
  }

  function probeMediaSize(rawUrl) {
    if (!rawUrl) return Promise.resolve(null);
    if (state.mediaSizeCache.has(rawUrl)) return Promise.resolve(state.mediaSizeCache.get(rawUrl));
    const candidates = getMediaCandidates(rawUrl);
    if (!candidates.length) return Promise.resolve(null);

    return new Promise((resolve) => {
      let idx = 0;
      const probe = new Image();
      probe.onload = () => {
        const size = probe.naturalWidth > 0 ? { w: probe.naturalWidth, h: probe.naturalHeight } : null;
        state.mediaSizeCache.set(rawUrl, size);
        resolve(size);
      };
      probe.onerror = () => {
        idx += 1;
        if (idx < candidates.length) probe.src = candidates[idx];
        else {
          state.mediaSizeCache.set(rawUrl, null);
          resolve(null);
        }
      };
      probe.src = candidates[0];
    });
  }

  function getItemPhotos(item) {
    if (!item || typeof item !== 'object') return [];
    const list = [];
    const seen = new Set();
    const push = (u) => {
      const s = cleanStr(u);
      if (s && !seen.has(s)) {
        seen.add(s);
        list.push(s);
      }
    };
    if (Array.isArray(item.photos)) {
      item.photos.forEach((ph) => push(typeof ph === 'string' ? ph : ph?.url || ph?.src || ph?.image));
    }
    if (!list.length) {
      const single = resolveResponsiveMedia(item, state.isMobile).src;
      if (single) push(single);
    }
    return list;
  }

  function isSwatchSize(size) {
    return Boolean(size && size.w > 0 && size.h > 0 && Math.max(size.w, size.h) <= SWATCH_MAX_DIM);
  }

  function resolveResponsiveMedia(item, isMobile = state.isMobile) {
    if (typeof item === 'string') return { src: item, fit: 'cover' };
    if (!item || typeof item !== 'object') return { src: '', fit: 'cover' };

    const desktop = pickFirst(item, ['desktop_image', 'desktopImage', 'banner_desktop']);
    const mobile = pickFirst(item, ['mobile_image', 'mobileImage', 'banner_mobile']);
    const fallback =
      pickFirst(item, ['image', 'img', 'media', 'src', 'thumbnail', 'cover', 'url', 'category_image']) ||
      (Array.isArray(item.photos) ? cleanStr(item.photos[0]) : '');

    const viewMode = cleanStr(item.view_mode || item.viewMode).toLowerCase();
    const useMobile = viewMode === 'mobile' ? true : viewMode === 'desktop' ? false : isMobile;
    const src = useMobile ? mobile || fallback || desktop : desktop || fallback || mobile;

    const rawFit = useMobile
      ? pickFirst(item, ['mobile_fit_mode', 'desktop_fit_mode', 'fit_mode', 'object_fit'])
      : pickFirst(item, ['desktop_fit_mode', 'mobile_fit_mode', 'fit_mode', 'object_fit']);
    const allowedFits = new Set(['contain', 'cover', 'fill', 'scale-down', 'none']);
    const fit = allowedFits.has(rawFit.toLowerCase()) ? rawFit.toLowerCase() : 'cover';

    return { src, fit };
  }

  /* ==========================================================================
     extra_images Targeted Cover Lookup (ALWAYS Priority #1)
     ========================================================================== */

  function findExtraImage(targetType, targetId, isMobile = state.isMobile) {
    const extras = normalizeList(state.data?.extra_images).filter(isItemEnabled);
    const typeLower = cleanStr(targetType).toLowerCase();
    const idStr = cleanStr(targetId);
    if (!idStr) return '';

    const match = extras.find(
      (ex) =>
        ex &&
        typeof ex === 'object' &&
        cleanStr(ex.target_type).toLowerCase() === typeLower &&
        cleanStr(ex.target_id) === idStr
    );
    if (!match) return '';

    const desktop = pickFirst(match, ['desktop_image', 'desktopImage']);
    const mobile = pickFirst(match, ['mobile_image', 'mobileImage']);
    const base = pickFirst(match, ['image', 'url', 'src']);
    return isMobile ? mobile || base || desktop : desktop || base || mobile;
  }

  function getUnattachedExtraImages(data) {
    return normalizeList(data?.extra_images).filter(
      (ex) =>
        isItemEnabled(ex) &&
        !(typeof ex === 'object' && cleanStr(ex.target_type) && cleanStr(ex.target_id))
    );
  }

  function findCategoryObjByName(catName) {
    const target = cleanStr(catName).toLowerCase();
    return (
      state.categories.find((c) => getCategoryName(c).toLowerCase() === target) || {
        category_name: cleanStr(catName),
      }
    );
  }

  function resolveCategoryCover(cat) {
    if (!cat || typeof cat !== 'object') return '';

    // 1. extra_images ALWAYS priority #1
    const extraSrc = findExtraImage('category', cat.id, state.isMobile);
    if (extraSrc) return extraSrc;

    // 2. Direct category_image
    const directImg = pickFirst(cat, ['category_image', 'image', 'cover', 'thumbnail']);
    if (directImg) return directImg;

    // 3. cover_product_id
    const coverId = cleanStr(cat.cover_product_id);
    if (coverId) {
      const match = state.catalogProducts.find((p) => cleanStr(p.id) === coverId);
      const photos = match ? getItemPhotos(match) : [];
      if (photos.length) return photos[0];
    }

    // 4. is_category_cover === true
    const catName = getCategoryName(cat).toLowerCase();
    const flagged = state.catalogProducts.find(
      (p) => cleanStr(p.category).toLowerCase() === catName && p.is_category_cover === true
    );
    if (flagged) {
      const photos = getItemPhotos(flagged);
      if (photos.length) return photos[0];
    }

    // 5. First enabled product photo in this category
    const firstMatch = state.catalogProducts.find(
      (p) => cleanStr(p.category).toLowerCase() === catName && getItemPhotos(p).length > 0
    );
    return firstMatch ? getItemPhotos(firstMatch)[0] : '';
  }

  function resolveMainCategoryCover(mc) {
    if (!mc || typeof mc !== 'object') return '';

    // 1. extra_images ALWAYS priority #1
    const extraSrc = findExtraImage('main_category', mc.id, state.isMobile);
    if (extraSrc) return extraSrc;

    // 2. Direct image on main_category
    const directImg = pickFirst(mc, ['main_category_image', 'image', 'cover', 'thumbnail']);
    if (directImg) return directImg;

    // 3. Linked category's prioritized cover
    if (cleanStr(mc.type).toLowerCase() === 'category' && Array.isArray(mc.categories)) {
      for (const catName of mc.categories) {
        const catCover = resolveCategoryCover(findCategoryObjByName(catName));
        if (catCover) return catCover;
      }
    }

    // 4. First product photo
    const prods = getProductsForMainCategory(mc);
    for (const p of prods) {
      const photos = getItemPhotos(p);
      if (photos.length) return photos[0];
    }
    return '';
  }

  function getProductsForCategory(catName) {
    const target = cleanStr(catName).toLowerCase();
    if (!target) return [];
    return deduplicateVisualProducts(
      state.catalogProducts.filter((p) => cleanStr(p.category).toLowerCase() === target)
    );
  }

  function getProductsForMainCategory(mc) {
    if (!mc || typeof mc !== 'object') return [];
    const type = cleanStr(mc.type).toLowerCase();
    const nameLower = cleanStr(mc.name).toLowerCase();

    if (type === 'product') {
      return state.catalogProducts.filter(
        (p) => cleanStr(p.main_category).toLowerCase() === nameLower
      );
    }

    if (type === 'category' && Array.isArray(mc.categories)) {
      const catSet = new Set(mc.categories.map((c) => cleanStr(c).toLowerCase()).filter(Boolean));
      return deduplicateVisualProducts(
        state.catalogProducts.filter((p) => catSet.has(cleanStr(p.category).toLowerCase()))
      );
    }

    return deduplicateVisualProducts(
      state.catalogProducts.filter((p) => cleanStr(p.main_category).toLowerCase() === nameLower)
    );
  }

  function attachHighResPromotion(img, photos, containerEl) {
    if (!photos.length) return;
    let promoted = false;

    const handleLoaded = async (w, h) => {
      if (promoted) return;
      if (w >= HIGH_RES_MIN_WIDTH) {
        containerEl.classList.remove('is-swatch-only');
        return;
      }
      for (let i = 1; i < photos.length; i += 1) {
        const size = await probeMediaSize(photos[i]);
        if (size && size.w >= HIGH_RES_MIN_WIDTH) {
          promoted = true;
          containerEl.classList.remove('is-swatch-only');
          applyMediaSource(img, photos[i], { brokenTarget: containerEl });
          return;
        }
      }
      if (Math.max(w, h) <= SWATCH_MAX_DIM) {
        containerEl.classList.add('is-swatch-only');
      }
    };

    applyMediaSource(img, photos[0], {
      brokenTarget: containerEl,
      onDimensions: (w, h) => handleLoaded(w, h),
      onFail: () => handleLoaded(0, 0),
    });
  }

  /* ==========================================================================
     Reusable Horizontal Carousel Wrapper (Smooth Scroll + Floating Arrows)
     ========================================================================== */

  function clearCarouselObservers() {
    state.carouselObservers.forEach((ro) => ro.disconnect());
    state.carouselObservers = [];
  }

  function createHorizontalCarousel(trackClass, items, ariaLabel = 'Carousel') {
    const track = el('div', { class: `h-carousel-track ${trackClass}`, role: 'region', 'aria-label': ariaLabel });
    items.forEach((node) => track.appendChild(node));

    const prevBtn = el('button', {
      type: 'button',
      class: 'carousel-arrow h-carousel-arrow h-carousel-arrow--prev',
      'aria-label': `Scroll ${ariaLabel} left`,
      html: ICONS.chevronLeft,
    });

    const nextBtn = el('button', {
      type: 'button',
      class: 'carousel-arrow h-carousel-arrow h-carousel-arrow--next',
      'aria-label': `Scroll ${ariaLabel} right`,
      html: ICONS.chevronRight,
    });

    const updateArrows = () => {
      const maxScroll = track.scrollWidth - track.clientWidth;
      const canScroll = maxScroll > 6;
      prevBtn.hidden = !canScroll;
      nextBtn.hidden = !canScroll;
      if (canScroll) {
        prevBtn.disabled = track.scrollLeft <= 4;
        nextBtn.disabled = track.scrollLeft >= maxScroll - 4;
      }
    };

    const scrollByPage = (dir) => {
      const step = Math.max(track.clientWidth * 0.82, 260);
      track.scrollBy({ left: dir * step, behavior: 'smooth' });
    };

    prevBtn.addEventListener('click', () => scrollByPage(-1));
    nextBtn.addEventListener('click', () => scrollByPage(1));
    track.addEventListener('scroll', updateArrows, { passive: true });

    const wrap = el('div', { class: 'h-carousel-wrap' }, [prevBtn, track, nextBtn]);

    // Update arrows after layout & on resize
    requestAnimationFrame(() => {
      updateArrows();
      setTimeout(updateArrows, 250);
    });
    if ('ResizeObserver' in window) {
      const ro = new ResizeObserver(updateArrows);
      ro.observe(track);
      state.carouselObservers.push(ro);
    }

    return wrap;
  }

  function detectPromoCode(text) {
    const match = cleanStr(text).match(/\b(?:use\s*code|promo\s*code|coupon|code)\s*[:\-–]?\s*([A-Z0-9]{4,16})\b/i);
    return match ? match[1].toUpperCase() : '';
  }

  let toastTimer = null;
  function showToast(message) {
    if (!dom.toast) return;
    dom.toast.textContent = message;
    dom.toast.hidden = false;
    requestAnimationFrame(() => dom.toast.classList.add('is-open'));
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      dom.toast.classList.remove('is-open');
      setTimeout(() => {
        dom.toast.hidden = true;
      }, 280);
    }, 2400);
  }

  async function copyText(value) {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = value;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    showToast(`Copied: ${value}`);
  }

  function makeOrnamentHead(titleText, opts = {}) {
    const { subtitle = '', tag = 'h2', href = '', viewAllText = '', fiveLotus = false } = opts;
    const ornament = fiveLotus
      ? el('div', { class: 'section-ornament section-ornament--five', 'aria-hidden': 'true' }, [
          el('span', { html: ICONS.lotus }),
          el('span', { html: ICONS.lotus }),
          el('span', { html: ICONS.lotus }),
          el('span', { html: ICONS.lotus }),
          el('span', { html: ICONS.lotus }),
        ])
      : el('div', { class: 'section-ornament', html: ICONS.lotus });

    return el('div', { class: 'section-head reveal' }, [
      ornament,
      href
        ? el(tag, { class: 'section-title' }, [el('a', { href, text: titleText })])
        : el(tag, { class: 'section-title', text: titleText }),
      subtitle ? el('div', { class: 'section-count', text: subtitle }) : null,
      href && viewAllText
        ? el('a', { class: 'section-view-all', href }, [
            el('span', { text: viewAllText }),
            el('span', { html: ICONS.arrowRight }),
          ])
        : null,
    ]);
  }

  /* ==========================================================================
     Sunset Scroll Progress, Hero Parallax, 3D Tilt & Silk Gold-Dust Motes
     ========================================================================== */

  function bindSunsetScroll() {
    let ticking = false;
    const applyScroll = () => {
      ticking = false;
      const docEl = document.documentElement;
      const maxScroll = Math.max(docEl.scrollHeight - window.innerHeight, 1);
      const progress = Math.min(1, Math.max(0, window.scrollY / maxScroll));
      docEl.style.setProperty('--scroll-p', progress.toFixed(4));
      docEl.style.setProperty('--scroll-y', `${Math.min(window.scrollY, 900).toFixed(1)}px`);
      dom.header.classList.toggle('is-scrolled', window.scrollY > 24);
    };

    const requestTick = () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(applyScroll);
      }
    };

    window.addEventListener('scroll', requestTick, { passive: true });
    window.addEventListener('resize', requestTick, { passive: true });
    applyScroll();
  }

  function bindTilt(card, maxDeg = 5.5) {
    if (!card || REDUCED_MOTION_QUERY.matches) return;
    card.classList.add('tilt-3d');
    card.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      const rect = card.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const px = (e.clientX - rect.left) / rect.width;
      const py = (e.clientY - rect.top) / rect.height;
      const rx = (0.5 - py) * maxDeg * 2;
      const ry = (px - 0.5) * maxDeg * 2;
      card.style.setProperty('--rx', `${rx.toFixed(2)}deg`);
      card.style.setProperty('--ry', `${ry.toFixed(2)}deg`);
      card.style.setProperty('--sheen-x', `${(px * 100).toFixed(1)}%`);
      card.style.setProperty('--sheen-y', `${(py * 100).toFixed(1)}%`);
    });

    card.addEventListener('pointerleave', () => {
      card.style.setProperty('--rx', '0deg');
      card.style.setProperty('--ry', '0deg');
      card.style.setProperty('--sheen-x', '50%');
      card.style.setProperty('--sheen-y', '50%');
    });
  }

  function initGoldDust() {
    if (!dom.canvas || REDUCED_MOTION_QUERY.matches) return;
    const ctx = dom.canvas.getContext('2d');
    if (!ctx) return;

    let w = 0;
    let h = 0;
    let rafId = 0;
    let running = false;
    const count = window.innerWidth < 768 ? 18 : 34;
    const motes = [];

    const resize = () => {
      w = dom.canvas.width = window.innerWidth;
      h = dom.canvas.height = window.innerHeight;
    };

    const spawn = (randomY = true) => ({
      x: Math.random() * (w || window.innerWidth),
      y: randomY ? Math.random() * (h || window.innerHeight) : (h || window.innerHeight) + 10,
      r: 0.6 + Math.random() * 1.9,
      vy: 0.12 + Math.random() * 0.28,
      vx: (Math.random() - 0.5) * 0.18,
      a: 0.12 + Math.random() * 0.36,
      phase: Math.random() * Math.PI * 2,
    });

    resize();
    for (let i = 0; i < count; i += 1) motes.push(spawn(true));

    let pointerX = 0;
    window.addEventListener('pointermove', (e) => {
      pointerX = (e.clientX / Math.max(window.innerWidth, 1) - 0.5) * 0.18;
    }, { passive: true });
    window.addEventListener('resize', resize, { passive: true });

    const stop = () => {
      running = false;
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const tick = () => {
      if (!running) return;
      ctx.clearRect(0, 0, w, h);
      const isDark = state.theme === 'midnight';
      const scrollP = parseFloat(document.documentElement.style.getPropertyValue('--scroll-p')) || 0;
      for (const m of motes) {
        m.y -= m.vy;
        m.x += m.vx + pointerX * m.r;
        m.phase += 0.016;
        if (m.y < -10) Object.assign(m, spawn(false));
        if (m.x < -10) m.x = w + 10;
        if (m.x > w + 10) m.x = -10;
        const twinkle = 0.6 + 0.4 * Math.sin(m.phase);
        const alpha = m.a * twinkle * (isDark ? 1.15 : 0.72 + scrollP * 0.32);
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fillStyle = isDark
          ? `rgba(246, 224, 152, ${alpha.toFixed(3)})`
          : `rgba(196, 132, 34, ${alpha.toFixed(3)})`;
        ctx.fill();
      }
      rafId = requestAnimationFrame(tick);
    };

    const start = () => {
      if (running) return;
      stop();
      running = true;
      rafId = requestAnimationFrame(tick);
    };

    start();
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) stop();
      else start();
    });
  }

  /* ==========================================================================
     Theme, Scroll & Reveals
     ========================================================================== */

  function applyTheme(theme) {
    state.theme = theme === 'midnight' ? 'midnight' : 'ivory';
    document.documentElement.setAttribute('data-theme', state.theme);
    try {
      localStorage.setItem('heritage_theme', state.theme);
    } catch {
      // Ignore storage errors
    }
    document.querySelectorAll('.theme-toggle-btn').forEach((btn) => {
      btn.innerHTML = state.theme === 'midnight' ? ICONS.sun : ICONS.moon;
      btn.setAttribute('aria-label', state.theme === 'midnight' ? 'Switch to Ivory theme' : 'Switch to Midnight theme');
    });
  }

  let revealObserver = null;
  function observeReveals() {
    if (revealObserver) revealObserver.disconnect();
    const nodes = document.querySelectorAll('.reveal');
    if (REDUCED_MOTION_QUERY.matches || !('IntersectionObserver' in window)) {
      nodes.forEach((n) => n.classList.add('is-visible'));
      return;
    }
    revealObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            revealObserver.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.04, rootMargin: '0px 0px -10px 0px' }
    );
    nodes.forEach((n) => revealObserver.observe(n));
  }

  function bindHeaderScroll() {
    bindSunsetScroll();
  }

  function applyBrandMeta(brand = {}) {
    const name = cleanStr(brand.brand_name);
    const tagline = cleanStr(brand.brand_tagline || state.data?.footer?.footer_tagline);
    document.title = name && tagline ? `${name} — ${tagline}` : name || tagline || 'Storefront';

    const logoRaw = cleanStr(brand.brand_logo);
    if (logoRaw) {
      const candidates = getMediaCandidates(logoRaw);
      let idx = 0;
      let link = document.querySelector('link[rel="icon"]');
      if (!link) {
        link = document.createElement('link');
        link.rel = 'icon';
        document.head.appendChild(link);
      }
      const tryFavicon = () => {
        if (idx >= candidates.length) return;
        const test = new Image();
        test.onload = () => {
          link.href = candidates[idx];
        };
        test.onerror = () => {
          idx += 1;
          tryFavicon();
        };
        test.src = candidates[idx];
      };
      tryFavicon();
    }
  }

  /* ==========================================================================
     Top Deep Maroon Announcement Ticker (from data.news)
     ========================================================================== */

  function renderNewsBar(newsList) {
    const items = normalizeList(newsList)
      .filter(isItemEnabled)
      .map((n) => (typeof n === 'string' ? { headline: n, link: '' } : n))
      .filter((n) => cleanStr(n.headline || n.title || n.text));

    if (!items.length) {
      dom.newsBar.hidden = true;
      dom.newsBar.innerHTML = '';
      return;
    }

    const buildGroup = () =>
      el(
        'div',
        { class: 'news-group' },
        items.map((item) => {
          const headline = cleanStr(item.headline || item.title || item.text);
          const href = sanitizeHref(item.link || item.url);
          const code = detectPromoCode(headline);
          const tag = href ? 'a' : 'div';
          const attrs = href
            ? {
                class: 'news-item',
                href,
                target: isExternalHref(href) ? '_blank' : undefined,
                rel: isExternalHref(href) ? 'noopener noreferrer' : undefined,
              }
            : { class: 'news-item' };

          return el(tag, attrs, [
            el('span', { class: 'news-gem', 'aria-hidden': 'true' }),
            el('span', { text: headline }),
            code
              ? el(
                  'button',
                  {
                    type: 'button',
                    class: 'promo-chip',
                    'aria-label': `Copy code ${code}`,
                    onclick: (e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      copyText(code);
                    },
                  },
                  [el('span', { html: ICONS.copy }), code]
                )
              : null,
          ]);
        })
      );

    const repeats = items.length < 3 ? 4 : 2;
    const track = el('div', { class: 'news-track' });
    for (let i = 0; i < repeats; i += 1) track.appendChild(buildGroup());

    dom.newsBar.innerHTML = '';
    dom.newsBar.appendChild(track);
    dom.newsBar.hidden = false;
  }

  /* ==========================================================================
     Editorial Header (main_categories left | brand center | search right)
     ========================================================================== */

  function createBrandLockup(brand = {}) {
    const name = cleanStr(brand.brand_name);
    const tagline = cleanStr(brand.brand_tagline);
    const logoUrl = cleanStr(brand.brand_logo);
    if (!name && !tagline && !logoUrl) return null;

    let logoNode = null;
    if (logoUrl) {
      const img = el('img', { class: 'brand-logo', alt: name || tagline || 'Logo' });
      const wrap = el('span', { class: 'brand-logo-wrap' }, [img]);
      applyMediaSource(img, logoUrl, { brokenTarget: wrap });
      logoNode = wrap;
    }

    return el(
      'a',
      {
        class: 'brand-lockup',
        href: '#',
        onclick: (e) => {
          e.preventDefault();
          state.searchQuery = '';
          state.activeMainCatId = '';
          state.activeCategorySlug = '';
          toggleDrawer(false);
          if (window.location.hash) window.location.hash = '';
          else renderRoute();
        },
      },
      [
        logoNode,
        name || tagline
          ? el('span', { class: 'brand-text' }, [
              name ? el('span', { class: 'brand-name', text: name }) : null,
              tagline ? el('span', { class: 'brand-tagline', text: tagline }) : null,
            ])
          : null,
      ]
    );
  }

  function renderHeader(data) {
    const brand = data.brand || {};
    const brandNode = createBrandLockup(brand);

    // Header links strictly use main_category.name
    const navEntries = state.mainCategories.map((mc, idx) => ({
      kind: 'main_category',
      id: cleanStr(mc.id),
      label: cleanStr(mc.name),
      link: `#/main/${getMainCategorySlug(mc, idx)}`,
    }));

    state.staticSubpages.forEach((page, idx) => {
      const title = cleanStr(page.title || page.name || page.label);
      const slug = getProductSlug(page, idx);
      if (title && slug) navEntries.push({ kind: 'subpage', id: slug, label: title, link: `#/${slug}` });
    });

    const activeHash = window.location.hash;

    const createNavLink = (entry, inDrawer = false) => {
      const isActive =
        (entry.kind === 'main_category' &&
          cleanStr(state.activeMainCatId) &&
          cleanStr(state.activeMainCatId) === entry.id) ||
        (entry.kind === 'subpage' && activeHash === entry.link);

      return el('a', {
        class: `nav-link${isActive ? ' is-active' : ''}`,
        href: entry.link,
        text: entry.label,
        onclick: () => inDrawer && toggleDrawer(false),
      });
    };

    const leftNav = el('div', { class: 'header-left' }, [
      el('button', {
        type: 'button',
        class: 'icon-btn menu-toggle',
        'aria-label': 'Open menu',
        html: ICONS.menu,
        onclick: () => toggleDrawer(true),
      }),
      navEntries.length
        ? el('nav', { class: 'primary-nav', 'aria-label': 'Primary' }, navEntries.map((e) => createNavLink(e)))
        : null,
    ]);

    const searchForm = state.catalogProducts.length
      ? el(
          'form',
          {
            class: 'header-search',
            role: 'search',
            onsubmit: (e) => {
              e.preventDefault();
              const q = cleanStr(e.currentTarget.querySelector('input')?.value);
              if (q) window.location.hash = `#/search/${encodeURIComponent(q)}`;
              else window.location.hash = '#';
            },
          },
          [
            el('input', {
              type: 'search',
              class: 'header-search-input',
              placeholder: 'Search...',
              value: state.searchQuery,
              'aria-label': 'Search products',
            }),
            el('button', { type: 'submit', class: 'header-search-btn', 'aria-label': 'Search', html: ICONS.search }),
          ]
        )
      : null;

    const themeBtn = el('button', {
      type: 'button',
      class: 'icon-btn theme-toggle-btn',
      'aria-label': state.theme === 'midnight' ? 'Switch to Ivory theme' : 'Switch to Midnight theme',
      html: state.theme === 'midnight' ? ICONS.sun : ICONS.moon,
      onclick: () => applyTheme(state.theme === 'midnight' ? 'ivory' : 'midnight'),
    });

    dom.header.innerHTML = '';
    dom.header.appendChild(el('div', { class: 'header-inner' }, [leftNav, brandNode || el('div'), el('div', { class: 'header-right' }, [searchForm, themeBtn])]));
    dom.header.hidden = false;

    // Mobile drawer includes main_categories AND categories
    dom.drawer.innerHTML = '';
    const drawerChildren = [
      el('div', { class: 'drawer-header' }, [
        createBrandLockup(brand) || el('span'),
        el('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Close menu', html: ICONS.close, onclick: () => toggleDrawer(false) }),
      ]),
      state.catalogProducts.length
        ? el(
            'form',
            {
              class: 'drawer-search',
              role: 'search',
              onsubmit: (e) => {
                e.preventDefault();
                const q = cleanStr(e.currentTarget.querySelector('input')?.value);
                toggleDrawer(false);
                if (q) window.location.hash = `#/search/${encodeURIComponent(q)}`;
              },
            },
            [
              el('input', { type: 'search', class: 'header-search-input', placeholder: 'Search collection...', value: state.searchQuery, 'aria-label': 'Search products' }),
              el('button', { type: 'submit', class: 'header-search-btn', 'aria-label': 'Search', html: ICONS.search }),
            ]
          )
        : null,
      el('nav', { class: 'drawer-nav', 'aria-label': 'Mobile collections' }, [
        el('a', { class: `nav-link${!activeHash || activeHash === '#' ? ' is-active' : ''}`, href: '#', text: 'Home', onclick: () => toggleDrawer(false) }),
        ...navEntries.map((e) => createNavLink(e, true)),
      ]),
      state.categories.length
        ? el('div', { class: 'drawer-sub-section' }, [
            el('div', { class: 'drawer-sub-heading', text: 'Categories' }),
            el(
              'nav',
              { class: 'drawer-nav', 'aria-label': 'Mobile categories' },
              state.categories.map((cat) => {
                const label = getCategoryName(cat);
                const slug = slugify(label);
                return el('a', {
                  class: `nav-link${state.activeCategorySlug === slug ? ' is-active' : ''}`,
                  href: `#/category/${slug}`,
                  text: label,
                  onclick: () => toggleDrawer(false),
                });
              })
            ),
          ])
        : null,
    ];

    dom.drawer.appendChild(el('div', { class: 'drawer-panel' }, drawerChildren));
    dom.drawer.onclick = (e) => {
      if (e.target === dom.drawer) toggleDrawer(false);
    };
  }

  function toggleDrawer(open) {
    if (!dom.drawer.childElementCount) return;
    if (open) {
      dom.drawer.hidden = false;
      dom.drawer.setAttribute('aria-hidden', 'false');
      requestAnimationFrame(() => dom.drawer.classList.add('is-open'));
    } else {
      dom.drawer.classList.remove('is-open');
      dom.drawer.setAttribute('aria-hidden', 'true');
      setTimeout(() => {
        dom.drawer.hidden = true;
      }, 300);
    }
  }

  /* ==========================================================================
     Full-Width Responsive Hero Banner (from data.hero)
     ========================================================================== */

  function stopHeroTimer() {
    clearInterval(state.heroTimer);
    state.heroTimer = null;
  }

  function startHeroTimer() {
    stopHeroTimer();
    if (state.heroSlides.length <= 1 || state.heroPaused || REDUCED_MOTION_QUERY.matches || dom.homeView.hidden) {
      return;
    }
    state.heroTimer = setInterval(() => goToHeroSlide(state.heroIndex + 1), HERO_INTERVAL_MS);
  }

  function goToHeroSlide(nextIdx) {
    const total = state.heroSlides.length;
    if (!total) return;
    state.heroIndex = ((nextIdx % total) + total) % total;
    dom.heroSection.querySelectorAll('.hero-slide').forEach((s, i) => s.classList.toggle('is-active', i === state.heroIndex));
    dom.heroSection.querySelectorAll('.hero-dot').forEach((d, i) => d.classList.toggle('is-active', i === state.heroIndex));
    if (total > 1) startHeroTimer();
  }

  function renderHero(heroList) {
    stopHeroTimer();
    const validSlides = normalizeList(heroList)
      .filter(isItemEnabled)
      .map((slide) => {
        const media = resolveResponsiveMedia(slide, state.isMobile);
        return { raw: slide, src: media.src, fit: media.fit };
      })
      .filter((s) => Boolean(s.src));

    state.heroSlides = validSlides.map((s) => s.raw);
    if (!validSlides.length) {
      dom.heroSection.hidden = true;
      dom.heroSection.innerHTML = '';
      return;
    }

    if (state.heroIndex >= validSlides.length) state.heroIndex = 0;
    const total = validSlides.length;
    const track = el('div', { class: 'hero-stage', role: 'region', 'aria-roledescription': 'carousel' });

    validSlides.forEach(({ raw: slide, src, fit }, i) => {
      const title = cleanStr(slide.title || slide.headline);
      const href = sanitizeHref(slide.link || slide.href || slide.url);

      const mainImg = el('img', {
        class: 'hero-media',
        alt: title || cleanStr(state.data.brand?.brand_name) || `Banner ${i + 1}`,
        style: { objectFit: fit },
        loading: i === 0 ? 'eager' : 'lazy',
      });

      const slideEl = el('div', { class: `hero-slide${i === state.heroIndex ? ' is-active' : ''}`, 'data-index': i }, [
        fit === 'contain'
          ? (() => {
              const bg = el('img', { class: 'hero-backdrop', alt: '', 'aria-hidden': 'true' });
              applyMediaSource(bg, src);
              return bg;
            })()
          : null,
        mainImg,
        title || href
          ? el('div', { class: 'hero-overlay' }, [
              title ? el('h1', { class: 'hero-title', text: title }) : null,
              href
                ? el('a', { class: 'hero-cta', href, target: isExternalHref(href) ? '_blank' : undefined, rel: isExternalHref(href) ? 'noopener noreferrer' : undefined }, [
                    el('span', { text: title ? 'Explore' : 'View' }),
                    el('span', { html: ICONS.arrowRight }),
                  ])
                : null,
            ])
          : null,
      ]);

      applyMediaSource(mainImg, src, { brokenTarget: slideEl });
      track.appendChild(slideEl);
    });

    let startX = 0;
    let pointerDown = false;
    track.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      startX = e.clientX;
      pointerDown = true;
    });
    track.addEventListener('pointerup', (e) => {
      if (!pointerDown) return;
      pointerDown = false;
      const dx = e.clientX - startX;
      if (Math.abs(dx) > 48 && total > 1) goToHeroSlide(state.heroIndex + (dx < 0 ? 1 : -1));
    });

    const wrap = el('div', { class: 'hero-banner-wrap' }, [
      track,
      total > 1
        ? el('button', { type: 'button', class: 'carousel-arrow hero-arrow--prev', 'aria-label': 'Previous banner', html: ICONS.chevronLeft, onclick: () => goToHeroSlide(state.heroIndex - 1) })
        : null,
      total > 1
        ? el('button', { type: 'button', class: 'carousel-arrow hero-arrow--next', 'aria-label': 'Next banner', html: ICONS.chevronRight, onclick: () => goToHeroSlide(state.heroIndex + 1) })
        : null,
      total > 1
        ? el(
            'div',
            { class: 'hero-dots' },
            validSlides.map((_, i) =>
              el('button', { type: 'button', class: `hero-dot${i === state.heroIndex ? ' is-active' : ''}`, 'aria-label': `Banner ${i + 1}`, onclick: () => goToHeroSlide(i) })
            )
          )
        : null,
    ]);

    wrap.addEventListener('pointerenter', () => {
      state.heroPaused = true;
      stopHeroTimer();
    });
    wrap.addEventListener('pointerleave', () => {
      state.heroPaused = false;
      startHeroTimer();
    });

    dom.heroSection.innerHTML = '';
    dom.heroSection.appendChild(wrap);
    dom.heroSection.hidden = false;
    startHeroTimer();
  }

  /* ==========================================================================
     Tall Flat-Bottom Arched Category Card (exact reference screenshot style)
     ========================================================================== */

  function createArchCard({ label, imageSrc, href, isActive = false }) {
    const frame = el('div', { class: 'arch-card-frame' });

    if (imageSrc) {
      const img = el('img', { alt: label, loading: 'lazy' });
      frame.appendChild(img);
      applyMediaSource(img, imageSrc, {
        brokenTarget: frame,
        onFail: () => {
          if (!frame.querySelector('.arch-monogram')) {
            frame.appendChild(
              el('div', { class: 'arch-monogram' }, [
                el('span', { class: 'arch-monogram-diamond', 'aria-hidden': 'true' }),
                el('span', { class: 'arch-monogram-mark', text: getInitials(label) }),
              ])
            );
          }
        },
      });
    } else {
      frame.classList.add('is-placeholder');
      frame.appendChild(
        el('div', { class: 'arch-monogram' }, [
          el('span', { class: 'arch-monogram-diamond', 'aria-hidden': 'true' }),
          el('span', { class: 'arch-monogram-mark', text: getInitials(label) }),
        ])
      );
    }

    frame.appendChild(el('div', { class: 'arch-card-scrim', 'aria-hidden': 'true' }));
    frame.appendChild(
      el('div', { class: 'arch-card-caption' }, [
        el('span', { class: 'arch-card-title', text: label }),
      ])
    );

    const card = el('a', { class: `arch-card${isActive ? ' is-active' : ''}`, href }, [frame]);
    bindTilt(frame, 6);
    return card;
  }

  /* ==========================================================================
     Main Page: Categories Arched Horizontal Strip (extra_images priority #1!)
     ========================================================================== */

  function renderHomeCategoriesStrip() {
    if (!state.categories.length) {
      dom.categoriesSection.hidden = true;
      dom.categoriesSection.innerHTML = '';
      return;
    }

    const cards = state.categories.map((cat) => {
      const label = getCategoryName(cat);
      const coverSrc = resolveCategoryCover(cat);
      return createArchCard({
        label,
        imageSrc: coverSrc,
        href: `#/category/${slugify(label)}`,
      });
    });

    dom.categoriesSection.innerHTML = '';
    dom.categoriesSection.appendChild(makeOrnamentHead('Categories'));
    dom.categoriesSection.appendChild(createHorizontalCarousel('arch-track', cards, 'Categories'));
    dom.categoriesSection.hidden = false;
  }

  /* ==========================================================================
     Sharp Editorial Product Card (exact MOST LOVED / RECOMMENDED FOR YOU look)
     ========================================================================== */

  function createProductCard(product, opts = {}) {
    const photos = getItemPhotos(product);
    const title = pickFirst(product, ['name', 'title', 'label']);
    const priceInfo = getPriceInfo(product);
    const rawBadge = pickFirst(product, ['badge', 'tag']);
    const badge = rawBadge || (priceInfo.discountPct > 0 ? `${priceInfo.discountPct}% OFF` : '');
    const productHref = `#/${getProductSlug(product)}`;

    const mediaWrap = el('div', { class: 'product-media-wrap' });
    if (photos.length) {
      const img = el('img', { alt: title || 'Product', loading: 'lazy' });
      mediaWrap.appendChild(img);
      attachHighResPromotion(img, photos, mediaWrap);
    } else {
      mediaWrap.classList.add('has-broken-img');
      mediaWrap.appendChild(
        el('div', { class: 'arch-monogram' }, [
          el('span', { class: 'arch-monogram-mark', text: getInitials(title) }),
        ])
      );
    }

    if (photos.length > 1) {
      mediaWrap.appendChild(
        el('span', { class: 'product-photo-count', 'aria-label': `${photos.length} photos` }, [
          el('span', { html: ICONS.images }),
          el('span', { text: String(photos.length) }),
        ])
      );
    }

    if (typeof opts.onQuickZoom === 'function' && photos.length) {
      mediaWrap.appendChild(
        el('button', {
          type: 'button',
          class: 'product-zoom-btn',
          'aria-label': `Preview ${title || 'product'}`,
          html: ICONS.expand,
          onclick: (e) => {
            e.preventDefault();
            e.stopPropagation();
            opts.onQuickZoom();
          },
        })
      );
    }

    const cardEl = el('article', { class: `product-card${opts.inRail ? ' product-card--rail' : ' reveal'}` }, [
      el('a', { class: 'product-media-link', href: productHref, 'aria-label': title || 'View product' }, [mediaWrap]),
      el('div', { class: 'product-info' }, [
        badge ? el('span', { class: 'product-badge-inline', text: badge }) : null,
        title ? el('h3', { class: 'product-title' }, [el('a', { href: productHref, text: title })]) : null,
        priceInfo.primary
          ? el('div', { class: 'product-price-row' }, [
              el('span', { class: 'product-price', text: priceInfo.primary }),
              priceInfo.original ? el('del', { class: 'product-price-old', text: priceInfo.original }) : null,
            ])
          : null,
      ]),
    ]);
    bindTilt(mediaWrap, 4.5);
    return cardEl;
  }

  function buildProductLightboxItems(products) {
    const items = [];
    const map = new Map();
    products.forEach((p, idx) => {
      const photos = getItemPhotos(p);
      if (photos.length) {
        map.set(idx, items.length);
        const priceInfo = getPriceInfo(p);
        items.push({
          src: photos[0],
          title: pickFirst(p, ['name', 'title']),
          desc: [pickFirst(p, ['category']), priceInfo.primary].filter(Boolean).join(' · '),
          link: `#/${getProductSlug(p)}`,
        });
      }
    });
    return { items, map };
  }

  /* ==========================================================================
     Main Page: Horizontal Carousels per main_category
     - direct_product === true  -> direct product carousel
     - direct_product !== true  -> linked category arch carousel
       (falls back to direct products if no categories are linked)
     ========================================================================== */

  function getMainCategoryLinkedCategories(mc) {
    if (!mc || !Array.isArray(mc.categories)) return [];
    const seen = new Set();
    return mc.categories
      .map(cleanStr)
      .filter((name) => {
        const key = name.toLowerCase();
        if (!key || seen.has(key)) return false;
        seen.add(key);
        return true;
      });
  }

  function shouldShowDirectProducts(mc) {
    if (!mc || typeof mc !== 'object') return false;
    if (mc.direct_product === true) return true;
    return getMainCategoryLinkedCategories(mc).length === 0;
  }

  function renderHomeMainCategoryRows() {
    if (!state.mainCategories.length) {
      dom.mainCategoriesSection.hidden = true;
      dom.mainCategoriesSection.innerHTML = '';
      return;
    }

    dom.mainCategoriesSection.innerHTML = '';

    let renderedBand = 0;
    state.mainCategories.forEach((mc, idx) => {
      const mcName = cleanStr(mc.name);
      const mcSlug = getMainCategorySlug(mc, idx);
      const showDirect = shouldShowDirectProducts(mc);
      const linkedCatNames = getMainCategoryLinkedCategories(mc);

      let contentEl = null;
      let viewAllText = '';

      if (showDirect) {
        const products = getProductsForMainCategory(mc);
        if (!products.length) return;

        const { items: lbItems, map: lbMap } = buildProductLightboxItems(products);
        const cards = products.map((prod, i) => {
          const lbIdx = lbMap.get(i);
          return createProductCard(prod, {
            inRail: true,
            onQuickZoom: lbIdx !== undefined ? () => openLightbox(lbItems, lbIdx, false) : undefined,
          });
        });

        viewAllText = products.length > 4 ? `View All ${products.length}` : '';
        contentEl = createHorizontalCarousel('product-track', cards, mcName);
      } else {
        if (!linkedCatNames.length) return;

        const cards = linkedCatNames.map((catName) => {
          const catObj = findCategoryObjByName(catName);
          return createArchCard({
            label: catName,
            imageSrc: resolveCategoryCover(catObj),
            href: `#/main/${mcSlug}/${slugify(catName)}`,
          });
        });

        viewAllText = linkedCatNames.length > 4 ? `View All ${linkedCatNames.length}` : '';
        const trackClass = cards.length <= 3 ? 'arch-track arch-track--centered' : 'arch-track';
        contentEl = createHorizontalCarousel(trackClass, cards, `${mcName} categories`);
      }

      const bandTone = renderedBand % 2 === 0 ? 'mc-band--champagne' : 'mc-band--silk';
      const useFiveLotus = renderedBand % 2 === 1;
      renderedBand += 1;

      const sectionEl = el('section', { class: `mc-carousel-section ${bandTone}` }, [
        el('div', { class: 'section-shell-wide' }, [
          makeOrnamentHead(mcName, {
            href: `#/main/${mcSlug}`,
            viewAllText,
            fiveLotus: useFiveLotus,
          }),
          contentEl,
        ]),
      ]);

      dom.mainCategoriesSection.appendChild(sectionEl);
    });

    dom.mainCategoriesSection.hidden = !dom.mainCategoriesSection.childElementCount;
  }

  /* ==========================================================================
     Full Collection Views (#/main/<id>[/<cat>], #/category/<slug>, #/search/<q>)
     ========================================================================== */

  function sortProducts(list) {
    const arr = list.slice();
    if (state.sortBy === 'price-asc') {
      arr.sort((a, b) => {
        const na = getPriceInfo(a).numeric;
        const nb = getPriceInfo(b).numeric;
        if (Number.isNaN(na) && Number.isNaN(nb)) return 0;
        if (Number.isNaN(na)) return 1;
        if (Number.isNaN(nb)) return -1;
        return na - nb;
      });
    } else if (state.sortBy === 'price-desc') {
      arr.sort((a, b) => {
        const na = getPriceInfo(a).numeric;
        const nb = getPriceInfo(b).numeric;
        if (Number.isNaN(na) && Number.isNaN(nb)) return 0;
        if (Number.isNaN(na)) return 1;
        if (Number.isNaN(nb)) return -1;
        return nb - na;
      });
    } else if (state.sortBy === 'name-asc') {
      arr.sort((a, b) => cleanStr(a.name || a.title).localeCompare(cleanStr(b.name || b.title)));
    }
    return arr;
  }

  function renderMainCategoryView(mc, selectedCatSlug = '') {
    const mcName = cleanStr(mc.name);
    const mcSlug = getMainCategorySlug(mc);
    const linkedCatNames = getMainCategoryLinkedCategories(mc);
    const showDirect = shouldShowDirectProducts(mc);
    const mcCover = findExtraImage('main_category', mc.id, state.isMobile);

    state.activeMainCatId = cleanStr(mc.id);
    state.activeCategorySlug = '';

    let activeCatName = '';
    if (!showDirect && linkedCatNames.length > 0 && selectedCatSlug) {
      activeCatName = linkedCatNames.find((cn) => slugify(cn) === slugify(selectedCatSlug)) || '';
    }
    state.lastCollectionHash = activeCatName ? `#/main/${mcSlug}/${slugify(activeCatName)}` : `#/main/${mcSlug}`;

    dom.collectionView.innerHTML = '';
    dom.collectionView.appendChild(
      el('div', { class: 'collection-topbar' }, [
        el('a', { class: 'subpage-back', href: '#' }, [el('span', { html: ICONS.arrowLeft }), el('span', { text: 'Home' })]),
        activeCatName
          ? el('a', { class: 'detail-pager-btn', href: `#/main/${mcSlug}` }, [el('span', { html: ICONS.arrowLeft }), el('span', { text: `All ${mcName}` })])
          : null,
      ])
    );

    if (showDirect) {
      const products = getProductsForMainCategory(mc);
      dom.collectionView.appendChild(
        makeOrnamentHead(mcName, {
          tag: 'h1',
          subtitle: `${pad2(products.length)} ${products.length === 1 ? 'Selection' : 'Selections'}`,
        })
      );

      if (mcCover) {
        const bImg = el('img', { alt: mcName, class: 'collection-cover-img' });
        const banner = el('div', { class: 'collection-cover-banner reveal' }, [bImg]);
        applyMediaSource(bImg, mcCover, { brokenTarget: banner });
        dom.collectionView.appendChild(banner);
      }

      renderProductGridBlock(dom.collectionView, products, mcName);
      return;
    }

    if (activeCatName) {
      const catProducts = getProductsForCategory(activeCatName);
      dom.collectionView.appendChild(
        makeOrnamentHead(activeCatName, {
          tag: 'h1',
          subtitle: catProducts.length ? `${pad2(catProducts.length)} ${catProducts.length === 1 ? 'Selection' : 'Selections'}` : 'Coming Soon',
        })
      );

      if (linkedCatNames.length > 1) {
        const cards = linkedCatNames.map((catName) => {
          const catObj = findCategoryObjByName(catName);
          const isActive = activeCatName.toLowerCase() === catName.toLowerCase();
          return createArchCard({
            label: catName,
            imageSrc: resolveCategoryCover(catObj),
            href: isActive ? `#/main/${mcSlug}` : `#/main/${mcSlug}/${slugify(catName)}`,
            isActive,
          });
        });
        const trackClass = cards.length <= 3 ? 'arch-track arch-track--compact arch-track--centered' : 'arch-track arch-track--compact';
        dom.collectionView.appendChild(el('div', { class: 'collection-subcats reveal' }, [createHorizontalCarousel(trackClass, cards, `${mcName} categories`)]));
      }

      renderProductGridBlock(dom.collectionView, catProducts, activeCatName);
      return;
    }

    dom.collectionView.appendChild(
      makeOrnamentHead(mcName, {
        tag: 'h1',
        subtitle: `${pad2(linkedCatNames.length)} ${linkedCatNames.length === 1 ? 'Category' : 'Categories'}`,
      })
    );

    if (mcCover) {
      const bImg = el('img', { alt: mcName, class: 'collection-cover-img' });
      const banner = el('div', { class: 'collection-cover-banner reveal' }, [bImg]);
      applyMediaSource(bImg, mcCover, { brokenTarget: banner });
      dom.collectionView.appendChild(banner);
    }

    const cards = linkedCatNames.map((catName) => {
      const catObj = findCategoryObjByName(catName);
      return createArchCard({
        label: catName,
        imageSrc: resolveCategoryCover(catObj),
        href: `#/main/${mcSlug}/${slugify(catName)}`,
      });
    });
    const trackClass = cards.length <= 3 ? 'arch-track arch-track--centered' : 'arch-track';
    dom.collectionView.appendChild(el('div', { class: 'collection-subcats reveal' }, [createHorizontalCarousel(trackClass, cards, `${mcName} categories`)]));
  }

  function renderCategoryView(cat) {
    const catName = getCategoryName(cat);
    const catSlug = slugify(catName);
    state.activeMainCatId = '';
    state.activeCategorySlug = catSlug;
    state.lastCollectionHash = `#/category/${catSlug}`;

    const products = getProductsForCategory(catName);
    dom.collectionView.innerHTML = '';
    dom.collectionView.appendChild(
      el('div', { class: 'collection-topbar' }, [
        el('a', { class: 'subpage-back', href: '#' }, [el('span', { html: ICONS.arrowLeft }), el('span', { text: 'Home' })]),
      ])
    );

    dom.collectionView.appendChild(
      makeOrnamentHead(catName, {
        tag: 'h1',
        subtitle: products.length ? `${pad2(products.length)} ${products.length === 1 ? 'Selection' : 'Selections'}` : 'Coming Soon',
      })
    );

    renderProductGridBlock(dom.collectionView, products, catName);
  }

  function renderSearchView(query) {
    state.activeMainCatId = '';
    state.activeCategorySlug = '';
    state.searchQuery = query;
    state.lastCollectionHash = `#/search/${encodeURIComponent(query)}`;

    const qLower = cleanStr(query).toLowerCase();
    const matches = deduplicateVisualProducts(
      state.catalogProducts.filter((p) =>
        [p.name, p.title, p.category, p.main_category, p.description, p.id]
          .map(cleanStr)
          .join(' ')
          .toLowerCase()
          .includes(qLower)
      )
    );

    dom.collectionView.innerHTML = '';
    dom.collectionView.appendChild(
      el('div', { class: 'collection-topbar' }, [
        el('a', { class: 'subpage-back', href: '#' }, [el('span', { html: ICONS.arrowLeft }), el('span', { text: 'Home' })]),
      ])
    );
    dom.collectionView.appendChild(
      makeOrnamentHead(`Search: "${query}"`, {
        tag: 'h1',
        subtitle: `${pad2(matches.length)} ${matches.length === 1 ? 'Match' : 'Matches'}`,
      })
    );
    renderProductGridBlock(dom.collectionView, matches, `Search "${query}"`);
  }

  function renderProductGridBlock(container, products, label) {
    const resultsWrap = el('div', { class: 'collection-results' });

    const draw = () => {
      resultsWrap.innerHTML = '';
      if (!products.length) {
        resultsWrap.appendChild(
          el('div', { class: 'empty-collection-card' }, [
            el('div', { class: 'empty-monogram', text: getInitials(label) }),
            el('h3', { text: `${label} — Coming Soon` }),
            el('p', { text: 'No products are published here yet. Explore our other collections.' }),
            el('a', { class: 'hero-cta', href: '#' }, [el('span', { text: 'Back to Home' }), el('span', { html: ICONS.arrowRight })]),
          ])
        );
        return;
      }

      const sorted = sortProducts(products);
      const { items: lbItems, map: lbMap } = buildProductLightboxItems(sorted);
      const grid = el('div', { class: 'product-grid' });
      sorted.forEach((prod, i) => {
        const lbIdx = lbMap.get(i);
        grid.appendChild(
          createProductCard(prod, {
            onQuickZoom: lbIdx !== undefined ? () => openLightbox(lbItems, lbIdx, false) : undefined,
          })
        );
      });
      resultsWrap.appendChild(grid);
      observeReveals();
    };

    if (products.length > 1) {
      container.appendChild(
        el('div', { class: 'collection-toolbar' }, [
          el('div', { class: 'collection-status', text: `${products.length} ${products.length === 1 ? 'item' : 'items'}` }),
          el(
            'select',
            {
              class: 'catalog-sort-select',
              'aria-label': 'Sort products',
              onchange: (e) => {
                state.sortBy = e.target.value;
                draw();
              },
            },
            [
              el('option', { value: 'featured', text: 'Sort: Featured', selected: state.sortBy === 'featured' }),
              el('option', { value: 'price-asc', text: 'Price: Low to High', selected: state.sortBy === 'price-asc' }),
              el('option', { value: 'price-desc', text: 'Price: High to Low', selected: state.sortBy === 'price-desc' }),
              el('option', { value: 'name-asc', text: 'Name: A–Z', selected: state.sortBy === 'name-asc' }),
            ]
          ),
        ])
      );
    }

    container.appendChild(resultsWrap);
    draw();
  }

  /* ==========================================================================
     Product Detail View (#/<product-id>) — Multi-photo gallery + Swatches
     ========================================================================== */

  function renderOptionsBlock(options) {
    const list = normalizeList(options);
    if (!list.length) return null;
    const groups = [];
    const simpleChips = [];
    list.forEach((opt) => {
      if (typeof opt === 'string' || typeof opt === 'number') simpleChips.push(cleanStr(opt));
      else if (opt && typeof opt === 'object') {
        const name = pickFirst(opt, ['name', 'label', 'title', 'type']);
        const values = Array.isArray(opt.values)
          ? opt.values.map(cleanStr).filter(Boolean)
          : Array.isArray(opt.options)
            ? opt.options.map(cleanStr).filter(Boolean)
            : [];
        if (name && values.length) groups.push({ name, values });
        else if (name) simpleChips.push(name);
      }
    });
    if (!groups.length && !simpleChips.length) return null;
    return el('div', { class: 'detail-options' }, [
      simpleChips.length
        ? el('div', { class: 'detail-option-group' }, [
            el('div', { class: 'detail-option-label', text: 'Options' }),
            el('div', { class: 'detail-option-list' }, simpleChips.map((c) => el('span', { class: 'detail-option-pill', text: c }))),
          ])
        : null,
      ...groups.map((g) =>
        el('div', { class: 'detail-option-group' }, [
          el('div', { class: 'detail-option-label', text: g.name }),
          el('div', { class: 'detail-option-list' }, g.values.map((v) => el('span', { class: 'detail-option-pill', text: v }))),
        ])
      ),
    ]);
  }

  function renderProductDetail(product, productIndex) {
    const title = pickFirst(product, ['name', 'title', 'label']);
    const category = pickFirst(product, ['category', 'type']);
    const mainCat = pickFirst(product, ['main_category']);
    const description = pickFirst(product, ['description', 'body', 'content', 'text']);
    const priceInfo = getPriceInfo(product);
    const photos = getItemPhotos(product);
    const productId = cleanStr(product.id);
    state.activeProductId = productId;

    let activePhotos = photos.slice();
    let activeIdx = 0;

    const mainImg = el('img', { class: 'detail-main-img', alt: title || 'Product' });
    const stage = el('div', { class: 'detail-stage' }, [mainImg]);
    const counter = el('span', { class: 'detail-counter', text: photos.length > 1 ? `01 / ${pad2(photos.length)}` : '' });
    counter.hidden = photos.length <= 1;

    const zoomBtn = el('button', {
      type: 'button',
      class: 'detail-zoom-btn',
      'aria-label': 'Open fullscreen gallery',
      html: ICONS.expand,
      onclick: () => {
        if (!activePhotos.length) return;
        const lbItems = activePhotos.map((src, i) => ({
          src,
          title,
          desc: `${pad2(i + 1)} / ${pad2(activePhotos.length)}${priceInfo.primary ? ` · ${priceInfo.primary}` : ''}`,
          isSwatch: isSwatchSize(state.mediaSizeCache.get(src)),
        }));
        openLightbox(lbItems, activeIdx, false);
      },
    });

    const prevPhotoBtn = el('button', { type: 'button', class: 'detail-nav-btn detail-nav-btn--prev', 'aria-label': 'Previous photo', html: ICONS.chevronLeft, onclick: () => setActivePhoto(activeIdx - 1) });
    const nextPhotoBtn = el('button', { type: 'button', class: 'detail-nav-btn detail-nav-btn--next', 'aria-label': 'Next photo', html: ICONS.chevronRight, onclick: () => setActivePhoto(activeIdx + 1) });

    stage.appendChild(prevPhotoBtn);
    stage.appendChild(nextPhotoBtn);
    stage.appendChild(counter);
    stage.appendChild(zoomBtn);

    const thumbsWrap = el('div', { class: 'detail-thumbs', role: 'list', 'aria-label': 'Product photos' });
    const swatchesSection = el('div', { class: 'detail-swatches', hidden: true });

    const setActivePhoto = (idx) => {
      if (!activePhotos.length) return;
      activeIdx = ((idx % activePhotos.length) + activePhotos.length) % activePhotos.length;
      const src = activePhotos[activeIdx];
      stage.classList.toggle('is-swatch-only', isSwatchSize(state.mediaSizeCache.get(src)));
      applyMediaSource(mainImg, src, {
        brokenTarget: stage,
        onDimensions: (w, h) => {
          if (activePhotos[activeIdx] === src) stage.classList.toggle('is-swatch-only', isSwatchSize({ w, h }));
        },
      });
      const hasMany = activePhotos.length > 1;
      prevPhotoBtn.hidden = !hasMany;
      nextPhotoBtn.hidden = !hasMany;
      counter.hidden = !hasMany;
      if (hasMany) counter.textContent = `${pad2(activeIdx + 1)} / ${pad2(activePhotos.length)}`;
      thumbsWrap.querySelectorAll('.detail-thumb').forEach((btn, i) => btn.classList.toggle('is-active', i === activeIdx));
    };

    const renderThumbnails = (list) => {
      thumbsWrap.innerHTML = '';
      thumbsWrap.hidden = list.length <= 1;
      list.forEach((src, i) => {
        const tImg = el('img', { alt: `${title} view ${i + 1}`, loading: 'lazy' });
        const btn = el('button', { type: 'button', class: `detail-thumb${i === activeIdx ? ' is-active' : ''}`, 'aria-label': `View photo ${i + 1}`, onclick: () => setActivePhoto(i) }, [tImg]);
        applyMediaSource(tImg, src, { brokenTarget: btn });
        thumbsWrap.appendChild(btn);
      });
    };

    const renderSwatches = (swatches) => {
      swatchesSection.innerHTML = '';
      if (!swatches.length) {
        swatchesSection.hidden = true;
        return;
      }
      const grid = el('div', { class: 'detail-swatch-grid' });
      const lbSwatches = swatches.map((src, i) => ({ src, title: `${title} — Swatch ${i + 1}`, desc: 'Fabric / Detail preview', isSwatch: true }));
      swatches.forEach((src, i) => {
        const sImg = el('img', { alt: `${title} swatch ${i + 1}`, loading: 'lazy' });
        const tile = el('button', { type: 'button', class: 'detail-swatch-tile', 'aria-label': `Preview swatch ${i + 1}`, onclick: () => openLightbox(lbSwatches, i, false) }, [sImg]);
        applyMediaSource(sImg, src, { brokenTarget: tile });
        grid.appendChild(tile);
      });
      swatchesSection.appendChild(el('div', { class: 'detail-option-label', text: `Swatches & Details (${swatches.length})` }));
      swatchesSection.appendChild(grid);
      swatchesSection.hidden = false;
    };

    if (photos.length) {
      renderThumbnails(activePhotos);
      setActivePhoto(0);
      if (photos.length > 1) {
        Promise.all(photos.map((url) => probeMediaSize(url).then((size) => ({ url, size })))).then((results) => {
          if (state.activeProductId !== productId) return;
          const fullPhotos = results.filter((r) => !isSwatchSize(r.size)).map((r) => r.url);
          const swatchPhotos = results.filter((r) => isSwatchSize(r.size)).map((r) => r.url);
          if (fullPhotos.length > 0 && swatchPhotos.length > 0) {
            const cur = activePhotos[activeIdx];
            activePhotos = fullPhotos;
            activeIdx = Math.max(0, fullPhotos.indexOf(cur));
            renderThumbnails(activePhotos);
            setActivePhoto(activeIdx);
            renderSwatches(swatchPhotos);
          }
        });
      }
    } else {
      stage.classList.add('has-broken-img');
      prevPhotoBtn.hidden = true;
      nextPhotoBtn.hidden = true;
      counter.hidden = true;
      zoomBtn.hidden = true;
      thumbsWrap.hidden = true;
    }

    mainImg.addEventListener('click', () => photos.length && zoomBtn.click());

    const prevProd = productIndex > 0 ? state.catalogProducts[productIndex - 1] : null;
    const nextProd = productIndex >= 0 && productIndex < state.catalogProducts.length - 1 ? state.catalogProducts[productIndex + 1] : null;

    const topBar = el('div', { class: 'detail-topbar' }, [
      el('a', { class: 'subpage-back', href: state.lastCollectionHash || '#' }, [el('span', { html: ICONS.arrowLeft }), el('span', { text: 'Back' })]),
      prevProd || nextProd
        ? el('div', { class: 'detail-pager' }, [
            prevProd ? el('a', { class: 'detail-pager-btn', href: `#/${getProductSlug(prevProd)}` }, [el('span', { html: ICONS.chevronLeft }), el('span', { text: 'Prev' })]) : null,
            nextProd ? el('a', { class: 'detail-pager-btn', href: `#/${getProductSlug(nextProd)}` }, [el('span', { text: 'Next' }), el('span', { html: ICONS.chevronRight })]) : null,
          ])
        : null,
    ]);

    const infoCol = el('div', { class: 'detail-info' }, [
      mainCat || category
        ? el('div', { class: 'detail-breadcrumbs' }, [
            mainCat ? el('span', { text: mainCat }) : null,
            mainCat && category ? el('span', { class: 'detail-sep', text: '/' }) : null,
            category ? el('a', { class: 'detail-cat-link', href: `#/category/${slugify(category)}`, text: category }) : null,
          ])
        : null,
      title ? el('h1', { class: 'detail-title', text: title }) : null,
      priceInfo.primary
        ? el('div', { class: 'detail-price-row' }, [
            el('span', { class: 'detail-price', text: priceInfo.primary }),
            priceInfo.original ? el('del', { class: 'detail-price-old', text: priceInfo.original }) : null,
            priceInfo.discountPct > 0 ? el('span', { class: 'detail-discount-badge', text: `${priceInfo.discountPct}% OFF` }) : null,
          ])
        : null,
      description ? el('p', { class: 'detail-desc', text: description }) : null,
      renderOptionsBlock(product.options),
      productId || photos.length
        ? el('div', { class: 'detail-meta-grid' }, [
            productId ? el('div', { class: 'detail-meta-item' }, [el('span', { class: 'detail-meta-k', text: 'Reference' }), el('span', { class: 'detail-meta-v', text: productId })]) : null,
            photos.length ? el('div', { class: 'detail-meta-item' }, [el('span', { class: 'detail-meta-k', text: 'Photos' }), el('span', { class: 'detail-meta-v', text: `${photos.length} ${photos.length === 1 ? 'Image' : 'Images'}` })]) : null,
          ])
        : null,
      el('div', { class: 'detail-actions' }, [
        el('button', { type: 'button', class: 'hero-cta', onclick: () => copyText(window.location.href) }, [el('span', { html: ICONS.copy }), el('span', { text: 'Copy Link' })]),
        photos.length ? el('button', { type: 'button', class: 'detail-secondary-btn', onclick: () => zoomBtn.click() }, [el('span', { html: ICONS.expand }), el('span', { text: 'Full View' })]) : null,
      ]),
      swatchesSection,
    ]);

    const card = el('div', { class: 'subpage-card' }, [
      el('div', { class: 'detail-layout' }, [el('div', { class: 'detail-gallery' }, [stage, thumbsWrap]), infoCol]),
    ]);

    const related = deduplicateVisualProducts(
      state.catalogProducts.filter(
        (p) => cleanStr(p.id) !== productId && cleanStr(p.name) !== cleanStr(product.name) && cleanStr(p.category).toLowerCase() === cleanStr(category).toLowerCase()
      )
    );

    let relatedSection = null;
    if (related.length) {
      const { items: lbItems, map: lbMap } = buildProductLightboxItems(related);
      const cards = related.map((rp, i) => {
        const lbIdx = lbMap.get(i);
        return createProductCard(rp, {
          inRail: true,
          onQuickZoom: lbIdx !== undefined ? () => openLightbox(lbItems, lbIdx, false) : undefined,
        });
      });
      relatedSection = el('section', { class: 'related-section' }, [
        makeOrnamentHead(`More in ${category}`),
        createHorizontalCarousel('product-track', cards, `More in ${category}`),
      ]);
    }

    dom.subpageView.innerHTML = '';
    dom.subpageView.appendChild(topBar);
    dom.subpageView.appendChild(card);
    if (relatedSection) dom.subpageView.appendChild(relatedSection);
  }

  function renderStaticSubpage(page) {
    state.activeProductId = '';
    const title = pickFirst(page, ['title', 'name', 'label']);
    const content = pickFirst(page, ['content', 'body', 'description', 'text']);
    const { src } = resolveResponsiveMedia(page, state.isMobile);
    let banner = null;
    if (src) {
      banner = el('img', { class: 'subpage-banner', alt: title });
      applyMediaSource(banner, src);
    }
    dom.subpageView.innerHTML = '';
    dom.subpageView.appendChild(el('a', { class: 'subpage-back', href: '#' }, [el('span', { html: ICONS.arrowLeft }), el('span', { text: 'Home' })]));
    dom.subpageView.appendChild(el('div', { class: 'subpage-card' }, [banner, el('div', { class: 'subpage-body' }, [title ? el('h1', { text: title }) : null, content ? el('p', { text: content }) : null])]));
  }

  /* ==========================================================================
     Optional Home CMS Sections (Auto-hidden when empty)
     ========================================================================== */

  function mergeSectionItems(topLevelArray, flagKey) {
    const out = [];
    const seen = new Set();
    normalizeList(topLevelArray).filter(isItemEnabled).forEach((item) => {
      if (item && typeof item === 'object' && cleanStr(item.id)) seen.add(cleanStr(item.id));
      out.push(item);
    });
    state.catalogProducts.forEach((p) => {
      if (p[flagKey] === true && !seen.has(cleanStr(p.id))) {
        seen.add(cleanStr(p.id));
        out.push(p);
      }
    });
    return out;
  }

  function renderStorySection(list) {
    const items = normalizeList(list).filter(isItemEnabled).map((item) => {
      const { src } = resolveResponsiveMedia(item, state.isMobile);
      return {
        src,
        title: typeof item === 'object' ? pickFirst(item, ['title', 'name', 'label']) : '',
        desc: typeof item === 'object' ? pickFirst(item, ['caption', 'description', 'subtitle']) : '',
        link: typeof item === 'object' ? sanitizeHref(item.link || item.url) : '',
      };
    }).filter((x) => x.src);

    if (!items.length) {
      dom.storySection.hidden = true;
      dom.storySection.innerHTML = '';
      return;
    }

    const rail = el('div', { class: 'story-rail reveal' });
    items.forEach((story, i) => {
      const img = el('img', { alt: story.title || `Story ${i + 1}`, loading: 'lazy' });
      const inner = el('div', { class: 'story-ring-inner' }, [img]);
      applyMediaSource(img, story.src, { brokenTarget: inner });
      rail.appendChild(el('button', { type: 'button', class: 'story-card', onclick: () => openLightbox(items, i, true) }, [el('div', { class: 'story-ring' }, [inner]), story.title ? el('span', { class: 'story-title', text: story.title }) : null]));
    });
    dom.storySection.innerHTML = '';
    dom.storySection.appendChild(makeOrnamentHead(formatKeyLabel('story')));
    dom.storySection.appendChild(rail);
    dom.storySection.hidden = false;
  }

  function renderOptionalProductRow(targetEl, schemaKey, items) {
    const valid = normalizeList(items).filter(isItemEnabled);
    if (!valid.length) {
      targetEl.hidden = true;
      targetEl.innerHTML = '';
      return;
    }
    const { items: lbItems, map: lbMap } = buildProductLightboxItems(valid);
    const cards = valid.map((item, i) => {
      const lbIdx = lbMap.get(i);
      return createProductCard(typeof item === 'object' ? item : { image: item }, {
        inRail: true,
        onQuickZoom: lbIdx !== undefined ? () => openLightbox(lbItems, lbIdx, false) : undefined,
      });
    });
    targetEl.innerHTML = '';
    targetEl.appendChild(makeOrnamentHead(formatKeyLabel(schemaKey)));
    targetEl.appendChild(createHorizontalCarousel('product-track', cards, formatKeyLabel(schemaKey)));
    targetEl.hidden = false;
  }

  function renderTopicsSection(list) {
    const items = normalizeList(list).filter(isItemEnabled);
    if (!items.length) {
      dom.topicsSection.hidden = true;
      dom.topicsSection.innerHTML = '';
      return;
    }
    const grid = el('div', { class: 'topics-grid reveal' });
    items.forEach((topic) => {
      const obj = typeof topic === 'object' ? topic : { title: topic };
      const title = pickFirst(obj, ['title', 'name', 'label', 'topic']);
      const { src } = resolveResponsiveMedia(obj, state.isMobile);
      grid.appendChild(createArchCard({ label: title, imageSrc: src, href: sanitizeHref(obj.link || obj.href || obj.url) || '#' }));
    });
    dom.topicsSection.innerHTML = '';
    dom.topicsSection.appendChild(makeOrnamentHead(formatKeyLabel('topics')));
    dom.topicsSection.appendChild(grid);
    dom.topicsSection.hidden = false;
  }

  function renderGallerySection(targetEl, titleText, rawItems) {
    const items = normalizeList(rawItems).filter(isItemEnabled).map((item) => {
      const obj = typeof item === 'object' ? item : { image: item };
      const { src } = resolveResponsiveMedia(obj, state.isMobile);
      return {
        src,
        title: pickFirst(obj, ['title', 'name']),
        desc: pickFirst(obj, ['caption', 'description', 'text']),
        link: sanitizeHref(obj.link || obj.url || obj.permalink),
      };
    }).filter((x) => x.src);

    if (!items.length) {
      targetEl.hidden = true;
      targetEl.innerHTML = '';
      return;
    }
    const grid = el('div', { class: 'insta-grid reveal' });
    items.forEach((post, i) => {
      const img = el('img', { alt: post.title || post.desc || `${titleText} ${i + 1}`, loading: 'lazy' });
      const card = el('button', { type: 'button', class: 'insta-card', onclick: () => openLightbox(items, i, false) }, [
        img,
        post.desc || post.title ? el('div', { class: 'insta-overlay' }, [el('span', { class: 'insta-caption', text: post.title || post.desc })]) : null,
      ]);
      applyMediaSource(img, post.src, { brokenTarget: card });
      grid.appendChild(card);
    });
    targetEl.innerHTML = '';
    targetEl.appendChild(makeOrnamentHead(titleText));
    targetEl.appendChild(grid);
    targetEl.hidden = false;
  }

  function renderHomeSections() {
    const data = state.data || {};
    renderHero(data.hero);
    renderHomeCategoriesStrip();
    renderHomeMainCategoryRows();
    renderStorySection(data.story);
    renderOptionalProductRow(dom.newArrivalSection, 'NewArrival', mergeSectionItems(data.NewArrival, 'is_new_arrival'));
    renderOptionalProductRow(dom.showcaseSection, 'showcase', mergeSectionItems(data.showcase, 'is_showcase'));
    renderTopicsSection(data.topics);
    renderOptionalProductRow(dom.mixSection, 'Mix', mergeSectionItems(data.Mix, 'is_mix'));
    renderGallerySection(dom.extraImagesSection, 'Gallery', getUnattachedExtraImages(data));
    renderGallerySection(dom.instagramSection, formatKeyLabel('instagram'), data.instagram);
    observeReveals();
  }

  /* ==========================================================================
     Rich Deep Maroon Footer (strictly from data.footer)
     ========================================================================== */

  function renderFooter(data) {
    const f = data.footer || {};
    const brand = data.brand || {};
    const company = cleanStr(f.footer_company || brand.brand_name);
    const tagline = cleanStr(f.footer_tagline || brand.brand_tagline);
    const address = cleanStr(f.footer_address);
    const phone = cleanStr(f.footer_phone);
    const email = cleanStr(f.footer_email);
    const hours = cleanStr(f.footer_hours);
    const copyright = cleanStr(f.footer_copyright);
    const companyLinks = normalizeList(f.company_links);
    const policyLinks = normalizeList(f.policy_links);
    const socialEntries = Object.entries(f.social_links || {}).map(([p, u]) => [p.toLowerCase(), sanitizeHref(u)]).filter(([, u]) => Boolean(u));

    dom.footer.innerHTML = '';

    const logoNode = brand.brand_logo
      ? (() => {
          const img = el('img', { class: 'brand-logo', alt: company || 'Logo' });
          const wrap = el('span', { class: 'brand-logo-wrap' }, [img]);
          applyMediaSource(img, brand.brand_logo, { brokenTarget: wrap });
          return wrap;
        })()
      : null;

    const catsCol = state.categories.length
      ? el('div', {}, [
          el('h3', { class: 'footer-heading', text: 'Categories' }),
          el('ul', { class: 'footer-list' }, state.categories.map((c) => {
            const label = getCategoryName(c);
            return el('li', {}, [el('a', { href: `#/category/${slugify(label)}`, text: label })]);
          })),
        ])
      : null;

    const mcCol = state.mainCategories.length
      ? el('div', {}, [
          el('h3', { class: 'footer-heading', text: 'Collections' }),
          el('ul', { class: 'footer-list' }, state.mainCategories.map((mc, idx) =>
            el('li', {}, [el('a', { href: `#/main/${getMainCategorySlug(mc, idx)}`, text: cleanStr(mc.name) })])
          )),
        ])
      : null;

    const renderLinkCol = (heading, links) => {
      const valid = links.map((l) => (typeof l === 'string' ? { label: l, link: '' } : l)).filter((l) => cleanStr(l.label || l.title || l.name) && sanitizeHref(l.link || l.href || l.url));
      if (!valid.length) return null;
      return el('div', {}, [
        el('h3', { class: 'footer-heading', text: heading }),
        el('ul', { class: 'footer-list' }, valid.map((item) => {
          const label = cleanStr(item.label || item.title || item.name);
          const href = sanitizeHref(item.link || item.href || item.url);
          return el('li', {}, [el('a', { href, text: label, target: isExternalHref(href) ? '_blank' : undefined, rel: isExternalHref(href) ? 'noopener noreferrer' : undefined })]);
        })),
      ]);
    };

    const contactItems = [
      address ? el('li', { class: 'footer-contact-row' }, [el('span', { html: ICONS.mapPin }), el('span', { text: address })]) : null,
      phone ? el('li', { class: 'footer-contact-row' }, [el('span', { html: ICONS.phone }), el('a', { href: `tel:${phone.replace(/[^\d+]/g, '')}`, text: phone })]) : null,
      email ? el('li', { class: 'footer-contact-row' }, [el('span', { html: ICONS.mail }), el('a', { href: `mailto:${email}`, text: email })]) : null,
      hours ? el('li', { class: 'footer-contact-row' }, [el('span', { html: ICONS.clock }), el('span', { text: hours })]) : null,
    ].filter(Boolean);

    const grid = el('div', { class: 'footer-grid' }, [
      el('div', { class: 'footer-brand-col' }, [
        el('div', { class: 'footer-brand-row' }, [logoNode, company ? el('span', { class: 'footer-brand-name', text: company }) : null]),
        tagline ? el('p', { class: 'footer-tagline', text: tagline }) : null,
      ]),
      catsCol,
      mcCol,
      renderLinkCol('Company', companyLinks),
      renderLinkCol('Policies', policyLinks),
      contactItems.length || socialEntries.length
        ? el('div', {}, [
            contactItems.length ? el('h3', { class: 'footer-heading', text: 'Contact' }) : null,
            contactItems.length ? el('ul', { class: 'footer-list' }, contactItems) : null,
            socialEntries.length
              ? el('div', { class: 'footer-social-block' }, [
                  el('div', { class: 'footer-subheading', text: 'Keep In Touch' }),
                  el('div', { class: 'social-row' }, socialEntries.map(([platform, url]) =>
                    el('a', { class: 'social-btn', href: url, target: '_blank', rel: 'noopener noreferrer', 'aria-label': platform, html: ICONS[platform] || ICONS.globe })
                  )),
                ])
              : null,
          ])
        : null,
    ]);

    dom.footer.appendChild(el('div', { class: 'footer-inner' }, [grid, copyright ? el('div', { class: 'footer-bottom', text: copyright }) : null]));
    dom.footer.hidden = false;
  }

  /* ==========================================================================
     Lightbox
     ========================================================================== */

  function openLightbox(items, index = 0, isStory = false) {
    if (!items || !items.length) return;
    state.lightbox.returnFocusEl = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    state.lightbox.items = items;
    state.lightbox.index = ((index % items.length) + items.length) % items.length;
    state.lightbox.isStory = isStory;
    state.lightbox.open = true;
    renderLightbox();
    dom.lightbox.hidden = false;
    document.body.style.overflow = 'hidden';
    dom.lightbox.querySelector('.lightbox-close')?.focus();
  }

  function closeLightbox() {
    clearTimeout(state.lightbox.timer);
    state.lightbox.open = false;
    dom.lightbox.hidden = true;
    dom.lightbox.innerHTML = '';
    document.body.style.overflow = '';
    if (state.lightbox.returnFocusEl && document.contains(state.lightbox.returnFocusEl)) {
      state.lightbox.returnFocusEl.focus();
    }
    state.lightbox.returnFocusEl = null;
  }

  function stepLightbox(delta) {
    const len = state.lightbox.items.length;
    if (len <= 1) return;
    state.lightbox.index = (state.lightbox.index + delta + len) % len;
    renderLightbox();
  }

  function renderLightbox() {
    clearTimeout(state.lightbox.timer);
    const { items, index, isStory } = state.lightbox;
    const item = items[index];
    if (!item || !item.src) return closeLightbox();

    const frame = el('div', { class: `lightbox-frame${item.isSwatch ? ' is-swatch-only' : ''}` });
    const img = el('img', { alt: item.title || item.desc || 'Preview' });
    frame.appendChild(img);
    applyMediaSource(img, item.src, {
      brokenTarget: frame,
      onDimensions: (w, h) => isSwatchSize({ w, h }) && frame.classList.add('is-swatch-only'),
    });

    const progress = isStory && items.length > 1
      ? el('div', { class: 'lightbox-progress' }, items.map((_, i) => el('span', { class: `lightbox-progress-seg${i < index ? ' is-done' : i === index ? ' is-active' : ''}` })))
      : null;

    const caption = item.title || item.desc || item.link || items.length > 1
      ? el('div', { class: 'lightbox-caption' }, [
          items.length > 1 && !isStory ? el('div', { class: 'lightbox-counter', text: `${pad2(index + 1)} / ${pad2(items.length)}` }) : null,
          item.title ? el('h3', { text: item.title }) : null,
          item.desc ? el('p', { text: item.desc }) : null,
          item.link
            ? el('a', { class: 'hero-cta', style: { marginTop: '14px' }, href: item.link, target: isExternalHref(item.link) ? '_blank' : undefined, rel: isExternalHref(item.link) ? 'noopener noreferrer' : undefined, onclick: () => item.link.startsWith('#/') && closeLightbox() }, [
                el('span', { text: 'View Details' }),
                el('span', { html: ICONS.arrowRight }),
              ])
            : null,
        ])
      : null;

    let startX = 0;
    let pointerDown = false;
    frame.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      startX = e.clientX;
      pointerDown = true;
    });
    frame.addEventListener('pointerup', (e) => {
      if (!pointerDown) return;
      pointerDown = false;
      const dx = e.clientX - startX;
      if (Math.abs(dx) > 48 && items.length > 1) stepLightbox(dx < 0 ? 1 : -1);
    });

    dom.lightbox.innerHTML = '';
    dom.lightbox.appendChild(el('button', { type: 'button', class: 'lightbox-close', 'aria-label': 'Close preview', html: ICONS.close, onclick: closeLightbox }));
    if (items.length > 1) {
      dom.lightbox.appendChild(el('button', { type: 'button', class: 'lightbox-nav lightbox-nav--prev', 'aria-label': 'Previous', html: ICONS.chevronLeft, onclick: () => stepLightbox(-1) }));
      dom.lightbox.appendChild(el('button', { type: 'button', class: 'lightbox-nav lightbox-nav--next', 'aria-label': 'Next', html: ICONS.chevronRight, onclick: () => stepLightbox(1) }));
    }
    dom.lightbox.appendChild(el('div', { class: 'lightbox-shell' }, [progress, frame, caption]));
    dom.lightbox.onclick = (e) => e.target === dom.lightbox && closeLightbox();

    if (isStory && items.length > 1) {
      state.lightbox.timer = setTimeout(() => {
        if (state.lightbox.index + 1 < items.length) {
          state.lightbox.index += 1;
          renderLightbox();
        } else closeLightbox();
      }, STORY_INTERVAL_MS);
    }
  }

  /* ==========================================================================
     Hash Router
     ========================================================================== */

  function renderRoute() {
    clearCarouselObservers();
    const rawHash = window.location.hash || '';
    state.activeProductId = '';

    const showHome = () => {
      state.activeMainCatId = '';
      state.activeCategorySlug = '';
      state.lastCollectionHash = '#';
      dom.collectionView.hidden = true;
      dom.collectionView.innerHTML = '';
      dom.subpageView.hidden = true;
      dom.subpageView.innerHTML = '';
      dom.homeView.hidden = false;
      renderHeader(state.data);
      renderHomeSections();
      startHeroTimer();
    };

    if (!rawHash || rawHash === '#' || !rawHash.startsWith('#/')) {
      showHome();
      return;
    }

    const parts = rawHash.slice(2).split('/').filter(Boolean).map((s) => decodeURIComponent(s));

    if (parts[0] === 'main' && parts[1]) {
      const target = slugify(parts[1]);
      const mc = state.mainCategories.find((item, i) => getMainCategorySlug(item, i) === target || slugify(item.name) === target);
      if (mc) {
        stopHeroTimer();
        dom.homeView.hidden = true;
        dom.subpageView.hidden = true;
        dom.subpageView.innerHTML = '';
        renderMainCategoryView(mc, parts[2] || '');
        dom.collectionView.hidden = false;
        renderHeader(state.data);
        observeReveals();
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      showHome();
      return;
    }

    if (parts[0] === 'category' && parts[1]) {
      const target = slugify(parts[1]);
      const cat = state.categories.find((c) => slugify(getCategoryName(c)) === target);
      if (cat) {
        stopHeroTimer();
        dom.homeView.hidden = true;
        dom.subpageView.hidden = true;
        dom.subpageView.innerHTML = '';
        renderCategoryView(cat);
        dom.collectionView.hidden = false;
        renderHeader(state.data);
        observeReveals();
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      showHome();
      return;
    }

    if (parts[0] === 'search' && parts[1]) {
      stopHeroTimer();
      dom.homeView.hidden = true;
      dom.subpageView.hidden = true;
      dom.subpageView.innerHTML = '';
      renderSearchView(parts.slice(1).join('/'));
      dom.collectionView.hidden = false;
      renderHeader(state.data);
      observeReveals();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    const targetSlug = slugify(parts.join('/'));
    const prodIdx = state.catalogProducts.findIndex((p, i) => getProductSlug(p, i) === targetSlug || slugify(p.name || p.title) === targetSlug);
    if (prodIdx >= 0) {
      stopHeroTimer();
      dom.homeView.hidden = true;
      dom.collectionView.hidden = true;
      dom.collectionView.innerHTML = '';
      renderProductDetail(state.catalogProducts[prodIdx], prodIdx);
      dom.subpageView.hidden = false;
      renderHeader(state.data);
      observeReveals();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    const staticPage = state.staticSubpages.find((p, i) => getProductSlug(p, i) === targetSlug || slugify(p.title || p.name) === targetSlug);
    if (staticPage) {
      stopHeroTimer();
      dom.homeView.hidden = true;
      dom.collectionView.hidden = true;
      dom.collectionView.innerHTML = '';
      renderStaticSubpage(staticPage);
      dom.subpageView.hidden = false;
      renderHeader(state.data);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    showHome();
  }

  /* ==========================================================================
     Keyboard, Breakpoint & Init
     ========================================================================== */

  window.addEventListener('keydown', (e) => {
    if (state.lightbox.open) {
      if (e.key === 'Escape') closeLightbox();
      else if (e.key === 'ArrowRight') stepLightbox(1);
      else if (e.key === 'ArrowLeft') stepLightbox(-1);
      return;
    }
    if (e.key === 'Escape') toggleDrawer(false);
    if (!dom.homeView.hidden && state.heroSlides.length > 1) {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowRight') goToHeroSlide(state.heroIndex + 1);
      else if (e.key === 'ArrowLeft') goToHeroSlide(state.heroIndex - 1);
    }
  });

  MOBILE_QUERY.addEventListener('change', (e) => {
    state.isMobile = e.matches;
    if (state.data) renderRoute();
  });

  window.addEventListener('hashchange', () => {
    if (state.data) renderRoute();
  });

  function showError(message) {
    dom.loader.hidden = true;
    dom.error.innerHTML = '';
    dom.error.appendChild(el('h2', { text: 'Unable to load configuration' }));
    dom.error.appendChild(el('p', { text: message }));
    dom.error.hidden = false;
    document.body.classList.remove('is-loading');
  }

  async function init() {
    applyTheme(state.theme);
    bindHeaderScroll();
    initGoldDust();

    try {
      const response = await fetch(CONFIG_PATH, { cache: 'no-store' });
      if (!response.ok) throw new Error(`Could not fetch ${CONFIG_PATH} (HTTP ${response.status}).`);
      const json = await response.json();
      state.raw = json;
      state.data = json && typeof json === 'object' && json.data ? json.data : json;
      if (!state.data || typeof state.data !== 'object') throw new Error(`Invalid JSON structure in ${CONFIG_PATH}.`);

      state.mainCategories = normalizeList(state.data.main_categories).filter((mc) => isItemEnabled(mc) && cleanStr(mc.name));
      state.categories = normalizeList(state.data.categories).filter((c) => isItemEnabled(c) && getCategoryName(c));

      const allSubpages = normalizeList(state.data.subpages).filter(isItemEnabled);
      state.catalogProducts = allSubpages.filter(isProductSubpage);
      state.staticSubpages = allSubpages.filter((p) => !isProductSubpage(p));

      applyBrandMeta(state.data.brand);
      renderNewsBar(state.data.news);
      renderFooter(state.data);

      dom.loader.hidden = true;
      dom.error.hidden = true;
      renderRoute();
      document.body.classList.remove('is-loading');
    } catch (err) {
      showError(`${err.message} If opening locally, serve this folder over HTTP (for example with VS Code Live Server or "python -m http.server").`);
    }
  }

  init();
})();
