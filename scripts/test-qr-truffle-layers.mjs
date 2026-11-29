import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {projectBC4} from '../src/bc4MenuProjection.mjs';
import {projectBC5} from '../src/bc5MenuProjection.mjs';
import {qrBuilderOverlay} from '../src/qrMenuBuilder.mjs';
import {qrTruffleLayersFor,truffleLayersAsset} from '../src/qrTrufflePhotoLayers.mjs';
const checked=new Map([
 ['BC4',['clopos-bc4-new-truffle-burger','clopos-bc4-29-truffle-burger']],
 ['BC5',['new:4:truffle-burger','27:24:truffle-burger']]
]);
for(const [branch,project] of [['BC4',projectBC4],['BC5',projectBC5]]){
 const catalogue=JSON.parse(readFileSync(new URL('../src/'+branch.toLowerCase()+'InPlaceCatalogue.json',import.meta.url)));
 const visible=qrBuilderOverlay(project(catalogue),null,branch);
 const eligible=visible.filter(p=>qrTruffleLayersFor(branch,p));
 assert.deepEqual(eligible.map(p=>p.id).sort(),checked.get(branch).slice().sort());
 for(const p of eligible){
   assert.equal(qrTruffleLayersFor(branch,p),truffleLayersAsset);
   assert.equal(qrTruffleLayersFor('BC1',p),null);
   assert.equal(qrTruffleLayersFor(branch,{...p,image:'/menu/override.webp'}),null);
   assert.equal(qrTruffleLayersFor(branch,{...p,id:'same-name-other-position'}),null);
 }
}
const art=readFileSync(new URL('../public'+truffleLayersAsset,import.meta.url));
assert.equal(art.subarray(0,4).toString(),'RIFF');
assert.equal(art.subarray(8,12).toString(),'WEBP');
assert(art.length<100000);
const menu=readFileSync(new URL('../src/QRMenu.jsx',import.meta.url),'utf8');
assert.equal((menu.match(/<QRTrufflePhotoLayers /g)||[]).length,1);
assert(menu.indexOf('<QRTrufflePhotoLayers ')>menu.indexOf('className="modal-photo"'));
console.log('PASS four exact Truffle Burger placements, all other products and photo overrides excluded, optimized asset and detail-only control');
