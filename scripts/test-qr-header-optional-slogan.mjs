import assert from 'node:assert/strict';
import { cleanQrBuilder, cleanWinterFeatured, emptyQrBuilder, qrWinterFeatured, winterSloganForm } from '../src/qrMenuBuilder.mjs';

const image = '/menu/header-photo.webp';
const product = { id: 'dish', image, branches: ['BC5'] };
const settings = { enabled: true, product_id: 'dish', slogan_mode: 'full', slogans: {} };
const saved = cleanQrBuilder({ ...emptyQrBuilder(), winter_featured: settings });
assert.deepEqual(winterSloganForm([product], saved.winter_featured), saved.winter_featured);
for (const lang of ['az', 'en', 'ru']) {
  assert.deepEqual(qrWinterFeatured([product], saved.winter_featured, lang), { image, full: '' });
}
const mixed = cleanWinterFeatured({ ...settings, slogans: { ru: 'Мой лозунг', en: '   ' } });
assert.deepEqual(qrWinterFeatured([product], mixed, 'ru'), { image, full: 'Мой лозунг' });
assert.deepEqual(qrWinterFeatured([product], mixed, 'en'), { image, full: '' });
assert.equal(qrWinterFeatured([product], { ...settings, slogans: { ru: 'a'.repeat(111) } }, 'en'), null);
assert.equal(qrWinterFeatured([product], settings, 'en', ['dish']), null);
assert.equal(qrWinterFeatured([{ ...product, image: '' }], settings, 'en'), null);
assert.equal(qrWinterFeatured([{ ...product, is_available: false }], settings, 'en'), null);
assert.equal(qrWinterFeatured([product], { ...settings, enabled: false, restore_classic: true }, 'en'), null);

const legacy = { enabled: true, product_id: 'dish', ru_instrumental: 'блюдом', slogans: { en: 'Try us' } };
const named = { ...product, snapshotCopy: { ru: { name: 'Блюдо' }, en: { name: 'Dish' }, az: { name: 'Yemək' } } };
assert.deepEqual(qrWinterFeatured([named], legacy, 'en'), { image, first: 'Try us', second: 'with Dish' });
assert.deepEqual(qrWinterFeatured([named], winterSloganForm([named], legacy), 'en'), { image, full: 'Try us with Dish' });
console.log('PASS photo-only, per-language and legacy QR header settings');
