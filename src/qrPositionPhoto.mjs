import { resolveQrArchiveImage } from './qrArchivedImages.mjs';
import { shareQrDishPhoto } from './qrSharedPhotos.mjs';

const appHost = 'app.rms.rest';
const storageHost = 'meqttgiksyuyffuoghwx.supabase.co';
const storagePath = /^\/storage\/v1\/object\/public\/(?:menu-images|qr-menu-images)\/(.+)$/;
const assetPath = /^\/menu\/(?:[\w.-]+\/)*[\w.-]+$/;
const suffix = /\.(?:jpe?g|png|webp|avif|gif|svg)$/i;
export const qrPositionImageBucket = 'menu-images';

export function qrPositionEffectiveImage(id, branch, source, explicit = false) {
  const image = resolveQrArchiveImage(String(source || '').trim()) || '';
  return shareQrDishPhoto({id:String(id),image}, branch, explicit).image;
}

export function qrPositionOriginal(source, name = '') {
  const raw = resolveQrArchiveImage(String(source || '').trim());
  if (!raw || !(raw.startsWith("https://") || raw.startsWith("/menu/")) || /[\u0000-\u0020\\]/.test(raw)) return null;
  let url;
  try { url = new URL(raw, 'https://' + appHost); } catch { return null; }
  if (url.protocol !== 'https:' || url.username || url.password || url.port ||
      /%(?:2f|5c|00|2e)/i.test(url.pathname)) return null;
  // An absolute first-party app reference becomes relative for production and previews.
  const local = url.hostname === appHost && (raw.startsWith('/menu/') || raw.startsWith('https://')) &&
    assetPath.test(url.pathname) && !url.pathname.split('/').some(x => x === '.' || x === '..');
  const storage = url.hostname === storageHost && storagePath.test(url.pathname);
  if ((!local && !storage) || !suffix.test(url.pathname)) return null;
  const objectName = url.pathname.split('/').at(-1);
  const extension = objectName.split('.').at(-1).toLowerCase();
  const clean = String(name).normalize('NFKC').replace(/[^\p{L}\p{N} _-]+/gu,' ').trim().replace(/\s+/g,'-').slice(0,80);
  const filename = clean ? clean + '.' + extension : objectName;
  url.search = ''; url.hash = '';
  const original = local ? url.pathname : url.href;
  if (storage) url.searchParams.set('download',filename);
  return {url:original, href:storage ? url.href : original, filename, storage};
}

export function qrPositionPhotoEdit(input, initial = '') {
  const typed = String(input || '').trim();
  const original = qrPositionOriginal(typed);
  if (!typed || original) return {value:original?.url ?? ''};
  if (typed === String(initial || '').trim()) return {value:typed, legacy:true};
  return {error:'Используйте адрес фото RMS Pro или загрузите исходный файл.'};
}

export function qrPositionUploadType(file) {
  const mime = String(file?.type || '').toLowerCase();
  const ext = ({'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/avif':'avif','image/gif':'gif'})[mime];
  if (!ext) return {error:'Загрузите фото в формате JPG, PNG, WebP, AVIF или GIF.'};
  if (!Number.isFinite(file.size) || file.size <= 0 || file.size > 25 * 1024 * 1024)
    return {error:'Допустимый размер фото: до 25 МБ.'};
  return {mime, ext};
}
