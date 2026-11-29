import shared from './qrSharedPhotoIndex.mjs';

const rockefellerOriginal = 'https://meqttgiksyuyffuoghwx.supabase.co/storage/v1/object/public/menu-images/qr-archive/v1/a5e041d7a67f35f31ff41712d3cce1eaaba94816b7682a2d562565f1c461b5e0.jpg';
const rockefellerNew = '/menu/rockefeller-burger-natural-fries-v1.webp';
const rockefellerPositions = {
  BC4: new Set(['clopos-bc4-6-rockefeller-burger', 'clopos-bc4-29-rockefeller-burger']),
  BC5: new Set(['27:9:rockefeller-burger', '6:69:rockefeller-burger'])
};

const chestnutSoupImages = new Map([
  ['27:16:washington-state-chestnut-soup', 'https://meqttgiksyuyffuoghwx.supabase.co/storage/v1/object/public/menu-images/qr-archive/v1/2cd26b4eff4b1452f18783109c80ba67b205187a620bfa5a06ce27846fddb1af.jpg'],
  ['4:57:washington-state-chestnut-soup', 'https://meqttgiksyuyffuoghwx.supabase.co/storage/v1/object/public/menu-images/qr-archive/v1/2198aa5e49d4ebef9607deaf88c8bcf66f3fce39ae1a2193592dab10dc1f0370.jpg']
]);
const chestnutSoupPreviousCustomPhoto = 'https://meqttgiksyuyffuoghwx.supabase.co/storage/v1/object/public/menu-images/qr-positions/3107e057-45e0-4d06-bbe2-09760ff40f3d.png';
const chestnutSoupPhoto = '/menu/washington-chestnut-soup-stone-v1.webp';

/**
 * Consider only explicitly reviewed branch/ID/source tuples. A new source,
 * branch-builder override, or an absent mapping keeps its exact own media.
 */
export function shareQrDishPhoto(product, branch, protectedImage = false) {
  if (String(branch).toUpperCase() === 'BISTRO') branch = 'Bistro';
  // Replace this reviewed legacy upload as well, without intercepting future overrides.
  if (branch === 'BC5' && chestnutSoupImages.has(product.id) && product.image === chestnutSoupPreviousCustomPhoto) {
    return { ...product, image: chestnutSoupPhoto };
  }
  if (protectedImage) return product;
  if (branch === 'BC5' && product.id === '3:51:cheese-balls' && product.image === 'https://meqttgiksyuyffuoghwx.supabase.co/storage/v1/object/public/menu-images/qr-archive/v1/b435990b4e077cd2949f9fe33252051c73e3284e40a808b115e9528a6eb98c96.jpg') {
    return { ...product, image: '/menu/mozzarella-cheese-balls-torn-v1.webp' };
  }
  if (branch === 'BC5' && chestnutSoupImages.has(product.id) && chestnutSoupImages.get(product.id) === product.image) {
    return { ...product, image: chestnutSoupPhoto };
  }
  if (rockefellerPositions[branch]?.has(product.id) && product.image === rockefellerOriginal) {
    return { ...product, image: rockefellerNew };
  }
  if (!Object.hasOwn(shared, branch)) return product;
  const layer = shared[branch];
  if (!Object.hasOwn(layer, product.id)) return product;
  const [expected, image] = layer[product.id];
  return product.image === expected ? { ...product, image } : product;
}
