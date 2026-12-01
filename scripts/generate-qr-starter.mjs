import {createHash} from 'node:crypto';

const local=(ru,az,en)=>({ru,az,en});
export const groups=[
 ['breakfast',local('Завтраки','Səhər yeməkləri','Breakfast'),[
  ['oatmeal',650,local('Овсянка с фруктами','Meyvəli yulaf sıyığı','Oatmeal with fruit'),local('Овсяная каша с бананом и ягодами.','Banan və giləmeyvə ilə yulaf sıyığı.','Oatmeal with banana and berries.')],
  ['croissant',450,local('Классический круассан','Klassik kruassan','Classic croissant'),local('Слоёный круассан на сливочном масле.','Kərə yağı ilə qat-qat kruassan.','Flaky butter croissant.')]
 ]],
 ['mains',local('Горячие блюда','İsti yeməklər','Main dishes'),[
  ['pasta',1150,local('Паста с томатами','Pomidorlu pasta','Tomato pasta'),local('Паста с томатным соусом и базиликом.','Pomidor sousu və reyhanla pasta.','Pasta with tomato sauce and basil.')],
  ['chicken',1490,local('Курица с овощами','Tərəvəzli toyuq','Chicken with vegetables'),local('Курица на гриле со свежими овощами.','Təzə tərəvəzlərlə qril toyuq.','Grilled chicken with fresh vegetables.')]
 ]],
 ['desserts',local('Десерты','Desertlər','Desserts'),[
  ['cheesecake',790,local('Ягодный чизкейк','Giləmeyvəli çizkeyk','Berry cheesecake'),local('Сливочный чизкейк с ягодами.','Giləmeyvə ilə qaymaqlı çizkeyk.','Creamy cheesecake with berries.')],
  ['cookies',350,local('Печенье с шоколадом','Şokoladlı peçenye','Chocolate chip cookies'),local('Печенье с кусочками шоколада.','Şokolad parçaları ilə peçenye.','Cookies with chocolate chips.')]
 ]],
 ['drinks',local('Напитки','İçkilər','Drinks'),[
  ['cappuccino',550,local('Капучино','Kapuçino','Cappuccino'),local('Эспрессо со вспененным молоком.','Süd köpüyü ilə espresso.','Espresso with steamed milk and foam.')],
  ['lemonade',650,local('Лимонад с мятой','Nanəli limonad','Mint lemonade'),local('Лимон, мята и лёд.','Limon, nanə və buz.','Lemon, mint and ice.')]
 ]]
];
const key=(scope,id)=>{
 const h=createHash('sha256').update(`rms-generic-qr-v1:${scope}:${id}`).digest('hex');
 return `${h.slice(0,8)}-${h.slice(8,12)}-5${h.slice(13,16)}-8${h.slice(17,20)}-${h.slice(20,32)}`;
};
export function starterDocument(){
 const doc={items:{},categories:{},order:{},offer:null};
 for(const [group,names,rows] of groups){
  const category='cat:'+key('category',group);
  doc.categories[category]={names};doc.order[category]=[];
  for(const [slug,price_cents,names,descriptions] of rows){
   const id=key('item',slug);
   doc.order[category].push(id);
   doc.items[id]={kind:'new',category,price_cents,image:'/menu/starter-'+slug+'.jpg',copy:{names,descriptions}};
  }
 }
 return doc;
}
