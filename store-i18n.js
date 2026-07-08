(function () {
  const DEFAULT_LOCALE = 'en';
  const SUPPORTED = ['ru', 'en', 'de', 'es', 'uk'];
  let currentLocale = DEFAULT_LOCALE;

  function getStoreMessages() {
    if (typeof STORE_I18N !== 'undefined' && STORE_I18N[currentLocale]) {
      return STORE_I18N[currentLocale];
    }
    if (typeof STORE_I18N !== 'undefined' && STORE_I18N[DEFAULT_LOCALE]) {
      return STORE_I18N[DEFAULT_LOCALE];
    }
    return {};
  }

  function getLangLabels() {
    if (typeof I18N_MESSAGES !== 'undefined' && I18N_MESSAGES[currentLocale]?.lang) {
      return I18N_MESSAGES[currentLocale].lang;
    }
    if (typeof I18N_MESSAGES !== 'undefined' && I18N_MESSAGES[DEFAULT_LOCALE]?.lang) {
      return I18N_MESSAGES[DEFAULT_LOCALE].lang;
    }
    return { ru: 'Russian', en: 'English', de: 'German', es: 'Spanish', uk: 'Ukrainian' };
  }

  function getByPath(obj, key) {
    const parts = String(key).split('.');
    let cursor = obj;
    for (const part of parts) {
      if (!cursor || typeof cursor !== 'object' || !(part in cursor)) return undefined;
      cursor = cursor[part];
    }
    return cursor;
  }

  function interpolate(template, params) {
    if (typeof template !== 'string' || !params) return template;
    return template.replace(/\{(\w+)\}/g, (_, name) => (
      Object.prototype.hasOwnProperty.call(params, name) ? String(params[name]) : `{${name}}`
    ));
  }

  function t(key, params) {
    const primary = getByPath(getStoreMessages(), key);
    const fallback = typeof STORE_I18N !== 'undefined'
      ? getByPath(STORE_I18N[DEFAULT_LOCALE], key)
      : undefined;
    const value = primary !== undefined ? primary : fallback;
    if (value === undefined) return key;
    return interpolate(value, params);
  }

  function applyElementI18n(el) {
    const textKey = el.getAttribute('data-i18n');
    if (textKey) el.textContent = t(textKey);

    const htmlKey = el.getAttribute('data-i18n-html');
    if (htmlKey) el.innerHTML = t(htmlKey);

    const placeholderKey = el.getAttribute('data-i18n-placeholder');
    if (placeholderKey) el.setAttribute('placeholder', t(placeholderKey));

    const ariaKey = el.getAttribute('data-i18n-aria');
    if (ariaKey) el.setAttribute('aria-label', t(ariaKey));
  }

  function applyI18n(root) {
    const scope = root || document;
    const nodes = scope.querySelectorAll('[data-i18n], [data-i18n-html], [data-i18n-placeholder], [data-i18n-aria]');
    nodes.forEach(applyElementI18n);
    const titleKey = document.body?.getAttribute('data-page-title');
    if (titleKey) document.title = t(titleKey);
    const metaDesc = document.querySelector('meta[name="description"]');
    const descKey = metaDesc?.getAttribute('data-i18n-content');
    if (metaDesc && descKey) metaDesc.setAttribute('content', t(descKey));
    if (typeof wireCheckoutLinks === 'function') wireCheckoutLinks();
  }

  function initLangSelect() {
    const sel = document.getElementById('langSelect');
    if (!sel) return;
    const labels = getLangLabels();
    sel.innerHTML = SUPPORTED.map(
      (code) => `<option value="${code}">${labels[code] || code}</option>`
    ).join('');
    sel.value = currentLocale;
    sel.addEventListener('change', () => setLocale(sel.value));
  }

  function persistLocale(lang) {
    if (typeof chrome !== 'undefined' && chrome.storage?.local) {
      chrome.storage.local.set({ uiLocale: lang });
    }
    try {
      localStorage.setItem('uiLocale', lang);
    } catch {}
  }

  function setLocale(lang) {
    currentLocale = SUPPORTED.includes(lang) ? lang : DEFAULT_LOCALE;
    document.documentElement.lang = currentLocale;
    const sel = document.getElementById('langSelect');
    if (sel) sel.value = currentLocale;
    applyI18n(document);
    persistLocale(currentLocale);
  }

  function loadLocale(callback) {
    if (typeof chrome !== 'undefined' && chrome.storage?.local) {
      chrome.storage.local.get(['uiLocale'], (data) => {
        const stored = data?.uiLocale;
        if (SUPPORTED.includes(stored)) {
          callback(stored);
          return;
        }
        try {
          const local = localStorage.getItem('uiLocale');
          callback(SUPPORTED.includes(local) ? local : DEFAULT_LOCALE);
        } catch {
          callback(DEFAULT_LOCALE);
        }
      });
      return;
    }
    try {
      const local = localStorage.getItem('uiLocale');
      callback(SUPPORTED.includes(local) ? local : DEFAULT_LOCALE);
    } catch {
      callback(DEFAULT_LOCALE);
    }
  }

  function initStoreI18n() {
    loadLocale((lang) => {
      currentLocale = lang;
      document.documentElement.lang = currentLocale;
      initLangSelect();
      applyI18n(document);
    });

    if (typeof chrome !== 'undefined' && chrome.storage?.onChanged) {
      chrome.storage.onChanged.addListener((changes, area) => {
        if (area !== 'local' || !changes.uiLocale) return;
        const next = changes.uiLocale.newValue;
        if (SUPPORTED.includes(next) && next !== currentLocale) setLocale(next);
      });
    }
  }

  globalThis.storeT = t;
  globalThis.setStoreLocale = setLocale;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initStoreI18n);
  } else {
    initStoreI18n();
  }
})();
