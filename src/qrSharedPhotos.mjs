import shared from './qrSharedPhotoIndex.mjs';

const rockefellerOriginal = 'https://meqttgiksyuyffuoghwx.supabase.co/storage/v1/object/public/menu-images/qr-archive/v1/a5e041d7a67f35f31ff41712d3cce1eaaba94816b7682a2d562565f1c461b5e0.jpg';
const rockefellerNew = '/menu/rockefeller-burger-natural-fries-v1.webp';
const rockefellerPositions = {
  BC4: new Set(['clopos-bc4-6-rockefeller-burger', 'clopos-bc4-29-rockefeller-burger']),
  BC5: new Set(['27:9:rockefeller-burger', '6:69:rockefeller-burger'])
};

/**
 * Consider only explicitly reviewed branch/ID/source tuples. A new source,
 * branch-builder override, or an absent mapping keeps its exact own media.
 */
export function shareQrDishPhoto(product, branch, protectedImage = false) {
  if (String(branch).toUpperCase() === 'BISTRO') branch = 'Bistro';
  if (protectedImage) return product;
  if (rockefellerPositions[branch]?.has(product.id) && product.image === rockefellerOriginal) {
    return { ...product, image: rockefellerNew };
  }
  if (!Object.hasOwn(shared, branch)) return product;
  const layer = shared[branch];
  if (!Object.hasOwn(layer, product.id)) return product;
  const [expected, image] = layer[product.id];
  return product.image === expected ? { ...product, image } : product;
}
