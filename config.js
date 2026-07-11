/**
 * Astik Flow Automation — production configuration.
 */
const APP_CONFIG = {
  brand: 'Astik',
  name: 'Astik Flow Automation',
  version: '2.0.0',
  tagline: 'Batch generation and autosave in Google Flow',

  links: {
    website: 'store/index.html',
    store: 'store/index.html',
    help: 'store/help.html',
    privacy: 'store/privacy.html',
    terms: 'store/terms.html',
    support: 'store/support.html',
    docs: 'store/help.html',
    supportEmail: 'mailto:support@astik.app',
    flow: 'https://labs.google/fx/tools/flow'
  },

  billing: {
    licenseApiUrl: 'https://astik-flow-license.popastik.workers.dev/v1/license/verify',

    checkout: {
      product: 'https://astikautomator.gumroad.com/l/sslvrt',
      base: 'https://astikautomator.gumroad.com/l/sslvrt',
      url: 'https://astikautomator.gumroad.com/l/sslvrt',
      starter: 'https://astikautomator.gumroad.com/l/sslvrt?variant=STARTER',
      pro: 'https://astikautomator.gumroad.com/l/sslvrt?variant=PRO',
      ultra: 'https://astikautomator.gumroad.com/l/sslvrt?variant=ULTRA',
      pay: 'https://astikautomator.gumroad.com/l/sslvrt?wanted=true',
      payStarter: 'https://astikautomator.gumroad.com/l/sslvrt?variant=STARTER&wanted=true',
      payPro: 'https://astikautomator.gumroad.com/l/sslvrt?variant=PRO&wanted=true',
      payUltra: 'https://astikautomator.gumroad.com/l/sslvrt?variant=ULTRA&wanted=true'
    },

    plans: {
      free: { usd: 0, perRun: 5, perDay: 30 },
      starter: { usd: 10, perRun: 30, perDay: 90 },
      pro: { usd: 25, perRun: 100, perDay: 1000 },
      ultra: { usd: 60, perRun: null, perDay: 3000 }
    },

    gumroadVariants: {
      starter: 'STARTER — $10/mo — folder · numbering · 30/run · 90/day · 8 profiles · x2',
      pro: 'PRO — $25/mo — 100/run · 1000/day · 1080p · x3/x4 · 30 profiles',
      ultra: 'ULTRA — $60/mo — unlimited run · 3000/day · 4K · unlimited profiles'
    },

    licensePortal: 'https://app.gumroad.com/library'
  }
};

if (typeof globalThis !== 'undefined') {
  globalThis.APP_CONFIG = APP_CONFIG;
}
