import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {projectBC5} from '../src/bc5MenuProjection.mjs';
import {qrPositionEffectiveImage} from '../src/qrPositionPhoto.mjs';

export const groups = [
  ['1',['1:29:syrniki','1:30:bagel-with-salmon','1:28:pancakes-nutella-marshmallow']],
  ['3',['3:51:cheese-balls','3:45:yankees-hummus']],
  ['6',['6:66:burger-williams','6:64:trump-steyk']],
  ['9',['9:82:monroe-brownie','9:81:toffee-cheesecake']],
  ['10',['10:104:espresso','10:108:cappuccino','10:110:coffee-latte']],
  ['14',['14:134:pineapple-rosemary','14:137:kiwi-boom']],
];

function key(prefix,id){
  const h=createHash('sha256').update(`rms-bc5-starter-v1:${prefix}:${id}`).digest('hex');
  return `${h.slice(0,8)}-${h.slice(8,12)}-5${h.slice(13,16)}-8${h.slice(17,20)}-${h.slice(20,32)}`;
}

export function starterDocument(){
  const catalogue=JSON.parse(readFileSync(new URL('../src/bc5InPlaceCatalogue.json',import.meta.url),'utf8'));
  const rows=new Map(projectBC5(catalogue).map(row=>[row.id,row]));
  const doc={items:{},categories:{},order:{},offer:null};
  const locales=['ru','az','en'];
  for(const [cat,ids] of groups){
    const category='cat:'+key('category',cat);
    doc.order[category]=[];
    for(const id of ids){
      const row=rows.get(id);
      if(row.category!==cat||!Number.isInteger(row.baseCents))throw Error('Invalid template selection: '+id);
      const image=qrPositionEffectiveImage(id,'BC5',row.image)||'';
      if(image&&!/^\/menu\/[\w.-]+$|^https:\/\/meqttgiksyuyffuoghwx\.supabase\.co\/storage\/v1\/object\/public\//.test(image))throw Error('Template image is not first-party: '+id);
      doc.categories[category]={names:row.categoryNames};
      const item=key('item',id);
      doc.order[category].push(item);
      doc.items[item]={kind:'new',category,image,price_cents:row.baseCents,copy:{
        names:Object.fromEntries(locales.map(l=>[l,row.snapshotCopy[l].name])),
        descriptions:Object.fromEntries(locales.map(l=>[l,row.snapshotCopy[l].description]))
      }};
    }
  }
  return doc;
}
