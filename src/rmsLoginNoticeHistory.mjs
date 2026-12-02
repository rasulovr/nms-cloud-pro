// Separate this browser's observed failures from the server's rate-limit counters.
export const loginNoticeStorageKey = 'rms_login_notice_history_v1';
const day = 24 * 60 * 60 * 1000;
const maxAccounts = 12;
const maxAttempts = 30;

async function loginKey(login) {
  const value = String(login ?? '').trim().toLowerCase().replace(/@(rms|nms)\.local\.az$|@rms\.internal$/i, '');
  if (!value || value.length > 254 || !globalThis.crypto?.subtle) return null;
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(bytes), x => x.toString(16).padStart(2, '0')).join('');
}

function recentRows(storage, now) {
  let rows = {};
  try { rows = JSON.parse(storage.getItem(loginNoticeStorageKey)) ?? {}; } catch {}
  return Object.fromEntries(Object.entries(rows).filter(([id, values]) => /^[a-f0-9]{64}$/.test(id) && Array.isArray(values))
    .map(([id, values]) => [id, values.filter(value => Number.isSafeInteger(value) && now - value >= 0 && now - value < day).sort((a,b)=>a-b).slice(-maxAttempts)])
    .filter(([, values]) => values.length)
    .sort((a,b) => b[1].at(-1)-a[1].at(-1)).slice(0,maxAccounts));
}

export async function recordBrowserLoginFailure(login, now = Date.now(), storage) {
  try {
    const key = await loginKey(login);
    if (!key) return;
    storage ??= globalThis.localStorage;
    const rows = recentRows(storage, now);
    rows[key] = [...(rows[key] ?? []), now].slice(-maxAttempts);
    const other = Object.entries(rows).filter(([id]) => id !== key).slice(0,maxAccounts-1);
    storage.setItem(loginNoticeStorageKey, JSON.stringify(Object.fromEntries([[key, rows[key]], ...other])));
  } catch { /* Local notice history must never block authentication. */ }
}

export async function readBrowserLoginFailures(login, now = Date.now(), storage) {
  try {
    const key = await loginKey(login);
    if (!key) return null;
    storage ??= globalThis.localStorage;
    const rows = recentRows(storage, now), values = rows[key];
    return values?.length ? {count:values.length,last:new Date(values.at(-1)).toISOString(),capped:values.length===maxAttempts} : null;
  } catch { return null; }
}

export function isInvalidPasswordError(error) {
  return error?.code === 'invalid_credentials' ||
    ([400,401].includes(Number(error?.status)) && /^(invalid login credentials|invalid (?:email|login) or password|неверный логин или пароль)[.!]?$/i.test(String(error?.message ?? '').trim()));
}
