export const truffleLayersAsset = '/menu/truffle-burger-layers-v1.webp';
const original = 'https://meqttgiksyuyffuoghwx.supabase.co/storage/v1/object/public/menu-images/qr-archive/v1/d17d373cd45dbce677cb5aeeee5bb7ed5543712fb91a82b257ca466c825bbaac.jpg';
const approved = new Map([
  ['BC4', new Set(['clopos-bc4-new-truffle-burger', 'clopos-bc4-29-truffle-burger'])],
  ['BC5', new Set(['new:4:truffle-burger', '27:24:truffle-burger'])],
]);
export const lemonChickenLayersAsset = '/menu/lemon-butter-chicken-layers-v1.webp';
const chickenOriginal = 'https://meqttgiksyuyffuoghwx.supabase.co/storage/v1/object/public/menu-images/qr-archive/v1/08a990ab9b0f1f9650308d7c2803ff7f944e28ddf8a50f56e0f6e4339794be75.jpg';
const chickenApproved = new Map([
  ['BC4', new Set(['clopos-bc4-new-lemon-butter-chicken', 'clopos-bc4-29-lemon-butter-chicken'])],
  ['BC5', new Set(['new:2:lemon-butter-chicken', '27:25:lemon-butter-chicken'])],
]);
// Do not match by display name or category: those may change by language or branch.
// Reject unrelated overrides even when they belong to an approved placement.
export const qrTruffleLayersFor = (branch, product) =>
  product?.image === original && approved.get(branch)?.has(product.id) ? truffleLayersAsset :
  product?.image === chickenOriginal && chickenApproved.get(branch)?.has(product.id) ? lemonChickenLayersAsset : null;
