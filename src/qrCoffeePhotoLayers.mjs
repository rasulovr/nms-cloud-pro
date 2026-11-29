// Stable menu item IDs, not translated names or similarly named iced/large variants.
const hotCoffeeByBranch = {
  "BC1": {
    "f050a2af-ccc1-4f27-97d6-1b1832068d77": "americano",
    "9b18c2ad-da20-4a7c-a2ff-e85473aa73df": "cappuccino",
    "438afd8d-4920-49f6-803d-263e94ac1811": "latte",
    "06cc85aa-2c2e-408d-bd64-a9dcd7cce48c": "raf",
    "7d849447-8b05-449a-8b78-17d3486ea1cf": "espresso"
  },
  "BC2": {
    "f050a2af-ccc1-4f27-97d6-1b1832068d77": "americano",
    "9b18c2ad-da20-4a7c-a2ff-e85473aa73df": "cappuccino",
    "438afd8d-4920-49f6-803d-263e94ac1811": "latte",
    "06cc85aa-2c2e-408d-bd64-a9dcd7cce48c": "raf",
    "7d849447-8b05-449a-8b78-17d3486ea1cf": "espresso"
  },
  "BC4": {
    "f050a2af-ccc1-4f27-97d6-1b1832068d77": "americano",
    "9b18c2ad-da20-4a7c-a2ff-e85473aa73df": "cappuccino",
    "438afd8d-4920-49f6-803d-263e94ac1811": "latte",
    "06cc85aa-2c2e-408d-bd64-a9dcd7cce48c": "raf",
    "7d849447-8b05-449a-8b78-17d3486ea1cf": "espresso",
    "clopos-bc4-10-espresso": "espresso",
    "clopos-bc4-10-espresso-machiato": "macchiato",
    "clopos-bc4-10-americano": "americano",
    "clopos-bc4-10-cappuccino": "cappuccino",
    "clopos-bc4-10-raf-qehve": "raf",
    "clopos-bc4-10-coffee-latte": "latte"
  },
  "BC5": {
    "1b0066c6-22f3-4d0f-af14-98dd20529c4a": "americano",
    "9eac7993-fb06-41f3-b6db-925ab2759b71": "cappuccino",
    "53bb3a53-bd38-48d5-9c11-fe1d1295a6be": "latte",
    "bc81da47-f41d-4f72-a336-b04db1fb1694": "espresso",
    "75f16fce-544c-45cf-98e0-3bde7c7832a7": "raf",
    "10:104:espresso": "espresso",
    "10:106:espresso-machiato": "macchiato",
    "10:107:americano": "americano",
    "10:108:cappuccino": "cappuccino",
    "10:112:raf-coffee": "raf",
    "10:110:coffee-latte": "latte"
  },
  "BISTRO": {
    "f050a2af-ccc1-4f27-97d6-1b1832068d77": "americano",
    "9b18c2ad-da20-4a7c-a2ff-e85473aa73df": "cappuccino",
    "438afd8d-4920-49f6-803d-263e94ac1811": "latte",
    "06cc85aa-2c2e-408d-bd64-a9dcd7cce48c": "raf",
    "7d849447-8b05-449a-8b78-17d3486ea1cf": "espresso"
  }
};
const coffeeCutawaysEnabled = false;

export function qrCoffeePhotoLayersFor(branch, product) {
  if (!coffeeCutawaysEnabled || !product?.image) return null;
  const items = Object.hasOwn(hotCoffeeByBranch, branch) ? hotCoffeeByBranch[branch] : null;
  const drink = items && Object.hasOwn(items, product.id) ? items[product.id] : null;
  if (!drink) return null;
  return {drink, source: `/menu/coffee-${drink}-cutaway-v2.webp`};
}
