/**
 * Подписки и лимиты Astik Flow Automation (Free / Starter / Pro / Ultra).
 */

const PLANS = {
  free: { id: 'free', label: 'Free', badge: 'Free' },
  starter: { id: 'starter', label: 'Starter', badge: 'Starter' },
  pro: { id: 'pro', label: 'Pro', badge: 'Pro' },
  ultra: { id: 'ultra', label: 'Ultra', badge: 'Ultra' }
};

const TIER_RANK = { free: 0, starter: 1, pro: 2, ultra: 3, lifetime: 3 };

/**
 * Лимиты под монетизацию: дневной потолок + лимит за запуск → апгрейд на следующий тариф.
 * Ultra = «безлимит» для пользователя (высокий fair-use потолок в коде).
 */
const PLAN_LIMITS = {
  free: {
    promptsPerRun: 5,
    promptsPerDay: 30,
    imageQualities: ['1k', '2k', '4k'],
    videoQualities: ['270p', '720p'],
    scales: ['1x'],
    customFolder: false,
    renameFiles: false,
    useCharacter: false,
    maxProfiles: 2
  },
  starter: {
    promptsPerRun: 30,
    promptsPerDay: 90,
    imageQualities: ['1k', '2k', '4k'],
    videoQualities: ['270p', '720p'],
    scales: ['1x', 'x2'],
    customFolder: true,
    renameFiles: true,
    useCharacter: false,
    maxProfiles: 8
  },
  pro: {
    promptsPerRun: 100,
    promptsPerDay: 1000,
    imageQualities: ['1k', '2k', '4k'],
    videoQualities: ['270p', '720p', '1080p'],
    scales: ['1x', 'x2', 'x3', 'x4'],
    customFolder: true,
    renameFiles: true,
    useCharacter: false,
    maxProfiles: 30
  },
  ultra: {
    promptsPerRun: Infinity,
    promptsPerDay: 3000,
    imageQualities: ['1k', '2k', '4k'],
    videoQualities: ['270p', '720p', '1080p', '4k'],
    scales: ['1x', 'x2', 'x3', 'x4'],
    customFolder: true,
    renameFiles: true,
    useCharacter: false,
    maxProfiles: Infinity
  }
};

const TIER_MARKETING = {
  starter: ['Своя папка на диске', 'Нумерация 001_промт…', '30 за запуск · 90 в день'],
  pro: ['100 за запуск · 1000 в день', '1080p видео · GIF', 'x3/x4 · до 30 профилей'],
  ultra: ['Безлимит за запуск', '3000 промтов в день', '4K видео · все функции']
};

const UPGRADE_PATH = {
  free: 'starter',
  starter: 'pro',
  pro: 'ultra',
  ultra: null
};

/** @deprecated use PLAN_LIMITS */
const FREE_LIMITS = PLAN_LIMITS.free;

function formatLimit(n) {
  return Number.isFinite(n) ? String(n) : '∞';
}

function formatPlanIssue(issue) {
  if (typeof issue === 'string') return issue;
  const key = issue?.key;
  const params = issue?.params || {};
  if (!key) return '';
  if (typeof globalThis.t === 'function') {
    const msg = globalThis.t(`issue.${key}`, params);
    if (msg && msg !== `issue.${key}`) return msg;
  }
  const fallbacks = {
    promptsPerRun: `Не более ${params.max} промтов за запуск (${params.plan})`,
    imageQuality: `Качество ${params.quality} недоступно в вашем тарифе`,
    videoQuality: `Видео ${params.quality} доступно в Pro или Ultra`,
    scale: `Масштаб ${params.scale} доступен в Pro или Ultra`,
    customFolder: 'Своя папка на диске — тариф Стандарт и выше',
    renameFiles: 'Нумерация файлов (001_промт…) — тариф Стандарт и выше',
    character: 'Функция персонажей пока недоступна',
    dailyLimit: `Дневной лимит ${params.plan}: ${params.max} промтов (осталось ${params.left})`,
    noPrompts: 'Введите хотя бы один промт'
  };
  return fallbacks[key] || key;
}

function suggestUpgradePlan(planId) {
  return UPGRADE_PATH[normalizePlanId(planId)] || null;
}

const STORAGE_KEYS = {
  licenseKey: 'licenseKey',
  subscriberEmail: 'subscriberEmail',
  subscription: 'subscriptionState',
  usage: 'usageStats',
  usageMirror: 'usageStatsMirror',
  installId: 'installId'
};

const USAGE_INTEGRITY_SALT = 'astik-flow-usage-v2';

/** Локальный календарный день пользователя (не UTC) */
function todayKey() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

async function ensureInstallId() {
  const data = await readStorage([STORAGE_KEYS.installId]);
  if (data[STORAGE_KEYS.installId]) return data[STORAGE_KEYS.installId];
  const id = (typeof crypto !== 'undefined' && crypto.randomUUID)
    ? crypto.randomUUID()
    : `inst-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  await writeStorage({ [STORAGE_KEYS.installId]: id });
  return id;
}

async function computeUsageChecksum(installId, date, promptsToday) {
  const payload = `${USAGE_INTEGRITY_SALT}|${installId}|${date}|${promptsToday}`;
  if (typeof crypto !== 'undefined' && crypto.subtle?.digest) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(payload));
    return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 24);
  }
  let hash = 0;
  for (let i = 0; i < payload.length; i++) {
    hash = ((hash << 5) - hash) + payload.charCodeAt(i);
    hash |= 0;
  }
  return `f${Math.abs(hash).toString(16)}`;
}

function normalizeUsageRecord(raw, today) {
  if (!raw || typeof raw !== 'object' || raw.date !== today) {
    return { date: today, promptsToday: 0, checksum: '' };
  }
  const n = Number(raw.promptsToday);
  return {
    date: today,
    promptsToday: Number.isFinite(n) && n > 0 ? Math.floor(n) : 0,
    checksum: typeof raw.checksum === 'string' ? raw.checksum : ''
  };
}

async function verifyUsageChecksum(record, installId) {
  if (!record?.checksum || !installId) return false;
  const expected = await computeUsageChecksum(installId, record.date, record.promptsToday);
  return record.checksum === expected;
}

async function persistUsageStats(usage) {
  const installId = await ensureInstallId();
  const payload = {
    date: usage.date,
    promptsToday: Math.max(0, Math.floor(usage.promptsToday || 0)),
    installId,
    lastAt: Date.now()
  };
  payload.checksum = await computeUsageChecksum(installId, payload.date, payload.promptsToday);
  await writeStorage({
    [STORAGE_KEYS.usage]: payload,
    [STORAGE_KEYS.usageMirror]: { ...payload }
  });
  return payload;
}

async function getValidatedUsageStats() {
  const today = todayKey();
  const installId = await ensureInstallId();
  const data = await readStorage([STORAGE_KEYS.usage, STORAGE_KEYS.usageMirror]);
  const primary = normalizeUsageRecord(data[STORAGE_KEYS.usage], today);
  const mirror = normalizeUsageRecord(data[STORAGE_KEYS.usageMirror], today);

  let promptsToday = 0;
  if (primary.date === today && mirror.date === today) {
    promptsToday = Math.max(primary.promptsToday, mirror.promptsToday);
  } else if (primary.date === today) {
    promptsToday = primary.promptsToday;
  } else if (mirror.date === today) {
    promptsToday = mirror.promptsToday;
  }

  const primaryOk = await verifyUsageChecksum(primary, installId);
  const mirrorOk = await verifyUsageChecksum(mirror, installId);
  if (!primaryOk && !mirrorOk && promptsToday > 0) {
    promptsToday = Math.max(primary.promptsToday, mirror.promptsToday);
  }

  return { date: today, promptsToday, installId };
}

async function getUsageStats() {
  return getValidatedUsageStats();
}

/**
 * Резервирует дневную квоту (проверка + запись). Вызывать при старте каждого нового промта.
 */
async function reserveDailyPrompts(count, planId) {
  const n = Math.max(0, Math.floor(count || 0));
  if (n === 0) return { ok: true, usage: await getUsageStats() };

  const limits = getLimitsForPlan(planId);
  if (!Number.isFinite(limits.promptsPerDay)) {
    return { ok: true, usage: await getUsageStats() };
  }

  const usage = await getValidatedUsageStats();
  if (usage.promptsToday + n > limits.promptsPerDay) {
    return {
      ok: false,
      usage,
      left: Math.max(0, limits.promptsPerDay - usage.promptsToday)
    };
  }

  usage.promptsToday += n;
  const saved = await persistUsageStats(usage);
  return { ok: true, usage: saved };
}

/** @deprecated используйте reserveDailyPrompts */
async function recordPromptUsage(count) {
  const state = await getSubscriptionState();
  const planId = normalizePlanId(state.plan || 'free');
  const res = await reserveDailyPrompts(count, planId);
  return res.usage;
}

function normalizePlanId(planId) {
  if (planId === 'lifetime') return 'ultra';
  if (PLAN_LIMITS[planId]) return planId;
  return 'free';
}

function getLimitsForPlan(planId) {
  return PLAN_LIMITS[normalizePlanId(planId)] || PLAN_LIMITS.free;
}

function isPaidPlan(planId) {
  return TIER_RANK[normalizePlanId(planId)] > 0;
}

function isProPlan(planId) {
  return isPaidPlan(planId);
}

function tierAtLeast(current, required) {
  return (TIER_RANK[normalizePlanId(current)] || 0) >= (TIER_RANK[normalizePlanId(required)] || 0);
}

async function readStorage(keys) {
  if (typeof chrome !== 'undefined' && chrome.storage?.local) {
    return chrome.storage.local.get(keys);
  }
  return {};
}

async function writeStorage(data) {
  if (typeof chrome !== 'undefined' && chrome.storage?.local) {
    await chrome.storage.local.set(data);
  }
}

async function getStoredLicenseKey() {
  const data = await readStorage([STORAGE_KEYS.licenseKey]);
  return (data[STORAGE_KEYS.licenseKey] || '').trim();
}

async function getCachedSubscription() {
  const data = await readStorage([STORAGE_KEYS.subscription]);
  return data[STORAGE_KEYS.subscription] || null;
}

async function setCachedSubscription(state) {
  await writeStorage({ [STORAGE_KEYS.subscription]: state });
}

function defaultFreeState() {
  return { plan: 'free', active: true, source: 'default', checkedAt: Date.now() };
}

function normalizeApiResponse(json, meta = {}) {
  if (!json?.valid) return null;
  const plan = normalizePlanId(json.plan || 'starter');
  return {
    plan,
    active: true,
    source: meta.source || 'api',
    licenseKey: meta.key || null,
    subscriberEmail: meta.email || json.email || null,
    expiresAt: json.expiresAt || null,
    checkedAt: Date.now()
  };
}

function isApiConfigured(apiUrl) {
  return Boolean(
    apiUrl
    && /^https:\/\/.+\/v1\/license\/verify$/i.test(apiUrl)
    && !apiUrl.includes('example.com')
    && !apiUrl.includes('ВАШ_АККАУНТ')
    && !apiUrl.includes('YOUR_')
  );
}

async function callLicenseApi(body) {
  const config = typeof APP_CONFIG !== 'undefined' ? APP_CONFIG : {};
  const apiUrl = config.billing?.licenseApiUrl || '';
  if (!isApiConfigured(apiUrl)) return { configured: false, apiUrl };
  const extId = typeof chrome !== 'undefined' && chrome.runtime?.id ? chrome.runtime.id : '';
  const resp = await fetch(apiUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...body, extensionId: extId, version: config.version || '2.0.0' })
  });
  if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
  return { configured: true, json: await resp.json() };
}

async function getStoredSubscriberEmail() {
  const data = await readStorage([STORAGE_KEYS.subscriberEmail]);
  return (data[STORAGE_KEYS.subscriberEmail] || '').trim().toLowerCase();
}

async function verifyByEmail(email) {
  const normalized = (email || '').trim().toLowerCase();
  if (!normalized || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
    return { ok: false, error: 'Enter a valid email address' };
  }

  const apiTry = await callLicenseApi({ email: normalized }).catch((e) => ({ error: e }));
  if (apiTry.error) {
    const cached = await getCachedSubscription();
    if (cached?.subscriberEmail === normalized && cached.active && isPaidPlan(cached.plan)) {
      return { ok: true, state: cached, warning: 'Could not verify online — using cached subscription' };
    }
    return { ok: false, error: String(apiTry.error?.message || apiTry.error) };
  }

  if (!apiTry.configured) {
    return { ok: false, error: 'Subscription verification is temporarily unavailable. Please try again later or contact support.' };
  }

  const state = normalizeApiResponse(apiTry.json, { email: normalized, source: 'email' });
  if (!state) {
    return { ok: false, error: apiTry.json?.message || 'No active subscription found for this email. Use the same address as on Gumroad.' };
  }

  await writeStorage({ [STORAGE_KEYS.subscriberEmail]: normalized, [STORAGE_KEYS.licenseKey]: '' });
  await setCachedSubscription(state);
  return { ok: true, state };
}

async function verifyLicenseKey(key) {
  const trimmed = (key || '').trim();
  if (!trimmed) {
    return { ok: false, error: 'Enter your license key' };
  }

  if (!isApiConfigured((APP_CONFIG || {}).billing?.licenseApiUrl)) {
    return { ok: false, error: 'Subscription verification is temporarily unavailable. Please try again later or contact support.' };
  }

  try {
    const { json } = await callLicenseApi({ key: trimmed });
    const state = normalizeApiResponse(json, { key: trimmed, source: 'license' });
    if (!state) return { ok: false, error: json?.message || 'Invalid or expired license key' };
    await writeStorage({ [STORAGE_KEYS.licenseKey]: trimmed, [STORAGE_KEYS.subscriberEmail]: '' });
    await setCachedSubscription(state);
    return { ok: true, state };
  } catch (e) {
    const cached = await getCachedSubscription();
    if (cached?.licenseKey === trimmed && cached.active && isPaidPlan(cached.plan)) {
      return { ok: true, state: cached, warning: 'Could not verify online — using cached subscription' };
    }
    return { ok: false, error: String(e?.message || e) };
  }
}

async function clearLicense() {
  await writeStorage({
    [STORAGE_KEYS.licenseKey]: '',
    [STORAGE_KEYS.subscriberEmail]: '',
    [STORAGE_KEYS.subscription]: defaultFreeState()
  });
  return defaultFreeState();
}

async function getSubscriptionState(options = {}) {
  const cached = await getCachedSubscription();
  const key = await getStoredLicenseKey();
  const email = await getStoredSubscriberEmail();

  if (email && (!cached || cached.subscriberEmail !== email)) {
    const verify = await verifyByEmail(email);
    if (verify.ok) return verify.state;
  }

  if (key && (!cached || cached.licenseKey !== key)) {
    const verify = await verifyLicenseKey(key);
    if (verify.ok) return verify.state;
  }

  if (cached?.active && isPaidPlan(cached.plan)) {
    if (cached.expiresAt && Date.now() > new Date(cached.expiresAt).getTime()) {
      await clearLicense();
      return defaultFreeState();
    }
    const staleMs = 6 * 60 * 60 * 1000;
    if (options.refresh && cached.subscriberEmail && Date.now() - (cached.checkedAt || 0) > staleMs) {
      const verify = await verifyByEmail(cached.subscriberEmail);
      if (verify.ok) return verify.state;
      if (!verify.ok && !verify.warning) {
        await clearLicense();
        return defaultFreeState();
      }
    }
    return cached;
  }

  if (!cached) await setCachedSubscription(defaultFreeState());
  return cached || defaultFreeState();
}

async function isProUser() {
  return isPaidPlan((await getSubscriptionState()).plan);
}

function checkSettingsAgainstPlan(settings, planId) {
  const issues = [];
  const limits = getLimitsForPlan(planId);
  const count = settings.promptCount || 0;
  const planKey = normalizePlanId(planId);
  const planName = typeof globalThis.t === 'function'
    ? globalThis.t(`plan.${planKey}`)
    : (PLANS[planKey]?.label || 'Free');

  if (Number.isFinite(limits.promptsPerRun) && count > limits.promptsPerRun) {
    issues.push({ key: 'promptsPerRun', params: { max: limits.promptsPerRun, plan: planName } });
  }

  const q = (settings.downloadQuality || '2k').toLowerCase();
  if (settings.mediaType !== 'video' && !limits.imageQualities.includes(q)) {
    issues.push({ key: 'imageQuality', params: { quality: q.toUpperCase() } });
  }

  const vq = (settings.videoQuality || '720p').toLowerCase();
  if (settings.mediaType === 'video' && !limits.videoQualities.includes(vq)) {
    issues.push({ key: 'videoQuality', params: { quality: vq.toUpperCase() } });
  }

  const scale = settings.scale || '1x';
  if (!limits.scales.includes(scale)) {
    issues.push({ key: 'scale', params: { scale } });
  }

  if (settings.customSaveFolder && !limits.customFolder) {
    issues.push({ key: 'customFolder' });
  }

  if (settings.renameFiles && !limits.renameFiles) {
    issues.push({ key: 'renameFiles' });
  }

  if (settings.useCharacter && !limits.useCharacter) {
    issues.push({ key: 'character' });
  }

  return { allowed: issues.length === 0, issues };
}

async function checkRunAllowed(prompts, settings) {
  const count = Array.isArray(prompts) ? prompts.length : 0;
  if (count === 0) {
    return { allowed: false, error: formatPlanIssue({ key: 'noPrompts' }) };
  }

  const state = await getSubscriptionState();
  const planId = normalizePlanId(state.plan || 'free');
  const limits = getLimitsForPlan(planId);

  const settingsCheck = checkSettingsAgainstPlan({ ...settings, promptCount: count }, planId);
  if (!settingsCheck.allowed) {
    const first = formatPlanIssue(settingsCheck.issues[0]);
    return {
      allowed: false,
      error: first,
      issues: settingsCheck.issues.map(formatPlanIssue),
      plan: planId
    };
  }

  if (Number.isFinite(limits.promptsPerDay)) {
    const usage = await getUsageStats();
    if (usage.promptsToday + count > limits.promptsPerDay) {
      const left = Math.max(0, limits.promptsPerDay - usage.promptsToday);
      const next = suggestUpgradePlan(planId);
      const planName = typeof globalThis.t === 'function'
        ? globalThis.t(`plan.${planId}`)
        : (PLANS[planId]?.label || planId);
      const nextLabel = next
        ? (typeof globalThis.t === 'function' ? globalThis.t(`plan.${next}`) : PLANS[next]?.label)
        : null;
      return {
        allowed: false,
        error: formatPlanIssue({
          key: 'dailyLimit',
          params: { plan: planName, max: limits.promptsPerDay, left }
        }),
        plan: planId,
        upgrade: !!next,
        suggestPlan: next,
        suggestLabel: nextLabel
      };
    }
  }

  return { allowed: true, plan: planId };
}

function getPlanDisplay(state) {
  return PLANS[normalizePlanId(state?.plan)]?.badge || 'Free';
}

function getCheckoutUrl(tier) {
  const config = typeof APP_CONFIG !== 'undefined' ? APP_CONFIG : {};
  const checkout = config.billing?.checkout || {};
  if (tier === 'starter') return checkout.starter || checkout.product || checkout.url || '#';
  if (tier === 'pro') return checkout.pro || checkout.product || checkout.url || '#';
  if (tier === 'ultra') return checkout.ultra || checkout.product || checkout.url || '#';
  return checkout.product || checkout.url || checkout.base || '#';
}

/** Прямая форма оплаты Gumroad (?wanted=true) */
function getCheckoutPayUrl(tier) {
  const config = typeof APP_CONFIG !== 'undefined' ? APP_CONFIG : {};
  const checkout = config.billing?.checkout || {};
  if (tier === 'starter') return checkout.payStarter || checkout.pay || getCheckoutUrl('starter');
  if (tier === 'pro') return checkout.payPro || checkout.pay || getCheckoutUrl('pro');
  if (tier === 'ultra') return checkout.payUltra || checkout.pay || getCheckoutUrl('ultra');
  return checkout.pay || getCheckoutUrl();
}

const exportObj = {
  PLANS,
  PLAN_LIMITS,
  FREE_LIMITS,
  TIER_MARKETING,
  TIER_RANK,
  getLimitsForPlan,
  getSubscriptionState,
  verifyLicenseKey,
  verifyByEmail,
  clearLicense,
  isProUser,
  isPaidPlan,
  isProPlan,
  tierAtLeast,
  checkRunAllowed,
  checkSettingsAgainstPlan,
  reserveDailyPrompts,
  recordPromptUsage,
  getUsageStats,
  getPlanDisplay,
  getCheckoutUrl,
  getCheckoutPayUrl,
  UPGRADE_PATH,
  formatLimit,
  formatPlanIssue,
  suggestUpgradePlan,
  normalizePlanId,
  todayKey
};

if (typeof globalThis !== 'undefined') {
  Object.assign(globalThis, exportObj);
}
