const origin = 'https://meqttgiksyuyffuoghwx.supabase.co';
const objectPath = '/storage/v1/object/public/menu-images/';
const renderPath = '/storage/v1/render/image/public/menu-images/';

// Restrict derivatives to RMS's own public menu bucket. Unsupported or legacy
// URLs continue on the existing path, including bundled vector artwork.
export function qrPhotoVariants(source, compact = false) {
  if (typeof source !== 'string' || !source.startsWith(origin + objectPath)) return null;
  let url;
  try { url = new URL(source); } catch { return null; }
  if (url.origin !== origin || !url.pathname.startsWith(objectPath) ||
      url.search || url.hash || !/\.(jpe?g|webp|png)$/i.test(url.pathname)) return null;

  const derivative = (size, quality) =>
    origin + renderPath + url.pathname.slice(objectPath.length) +
    '?width=' + size + '&height=' + size + '&resize=contain&quality=' + quality;
  return { medium: derivative(compact ? 240 : 480, 72), high: derivative(960, 84), full: source };
}
