/**
 * Ссылки Gumroad: data-checkout → страница продукта, data-checkout-pay → форма оплаты.
 */
(function () {
  const FALLBACK_PRODUCT = 'https://astikautomator.gumroad.com/l/sslvrt';

  function resolveCheckoutUrl(tier) {
    if (typeof getCheckoutUrl === 'function') return getCheckoutUrl(tier);
    const checkout = (typeof APP_CONFIG !== 'undefined' && APP_CONFIG.billing?.checkout) || {};
    if (tier === 'starter') return checkout.starter || checkout.product || checkout.url || FALLBACK_PRODUCT;
    if (tier === 'pro') return checkout.pro || checkout.product || checkout.url || FALLBACK_PRODUCT;
    if (tier === 'ultra') return checkout.ultra || checkout.product || checkout.url || FALLBACK_PRODUCT;
    return checkout.product || checkout.url || checkout.base || FALLBACK_PRODUCT;
  }

  function resolveCheckoutPayUrl(tier) {
    if (typeof getCheckoutPayUrl === 'function') return getCheckoutPayUrl(tier);
    const checkout = (typeof APP_CONFIG !== 'undefined' && APP_CONFIG.billing?.checkout) || {};
    if (tier === 'starter') return checkout.payStarter || checkout.pay || resolveCheckoutUrl('starter');
    if (tier === 'pro') return checkout.payPro || checkout.pay || resolveCheckoutUrl('pro');
    if (tier === 'ultra') return checkout.payUltra || checkout.pay || resolveCheckoutUrl('ultra');
    return checkout.pay || resolveCheckoutUrl();
  }

  function applyLink(el, url) {
    if (el.tagName === 'A') {
      el.href = url;
      el.target = '_blank';
      el.rel = 'noopener noreferrer';
      return;
    }
    if (el.tagName === 'BUTTON') {
      el.addEventListener('click', () => window.open(url, '_blank', 'noopener,noreferrer'));
    }
  }

  function wireCheckoutLinks(root = document) {
    root.querySelectorAll('[data-checkout-pay], [data-checkout-pay-tier]').forEach((el) => {
      const tier = el.dataset.checkoutPayTier || el.dataset.checkoutTier;
      applyLink(el, resolveCheckoutPayUrl(tier));
    });
    root.querySelectorAll('[data-checkout], [data-checkout-tier]').forEach((el) => {
      if (el.hasAttribute('data-checkout-pay') || el.hasAttribute('data-checkout-pay-tier')) return;
      const tier = el.dataset.checkoutTier;
      applyLink(el, resolveCheckoutUrl(tier));
    });
  }

  if (typeof globalThis !== 'undefined') {
    globalThis.resolveCheckoutUrl = resolveCheckoutUrl;
    globalThis.resolveCheckoutPayUrl = resolveCheckoutPayUrl;
    globalThis.wireCheckoutLinks = wireCheckoutLinks;
    globalThis.FALLBACK_CHECKOUT_URL = FALLBACK_PRODUCT;
  }
})();
