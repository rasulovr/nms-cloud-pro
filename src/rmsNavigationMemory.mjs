// Only navigation identifiers are kept, never form fields or order data.
export function navigationKey(...parts) {
  return 'rms.navigation.v1:' + parts.map(p => encodeURIComponent(p)).join(':')
}
export function readNavigation(key, allowed, fallback = '') {
  if (!key) return fallback
  try {
    const value = window.sessionStorage.getItem(key)
    return typeof value === 'string' && value.length <= 220 && (!allowed || allowed.includes(value))
      ? value : fallback
  } catch { return fallback }
}
export function writeNavigation(key, value, defaultValue = '') {
  if (!key) return
  try {
    if (typeof value !== 'string' || !value || value === defaultValue || value.length > 220) window.sessionStorage.removeItem(key)
    else window.sessionStorage.setItem(key, value)
  } catch { /* navigation also works with storage disabled */ }
}
