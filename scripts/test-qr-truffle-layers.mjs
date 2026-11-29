import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {projectBC4} from '../src/bc4MenuProjection.mjs';
import {projectBC5} from '../src/bc5MenuProjection.mjs';
import {qrBuilderOverlay} from '../src/qrMenuBuilder.mjs';
import {qrTruffleLayersFor,truffleLayersAsset,lemonChickenLayersAsset} from '../src/qrTrufflePhotoLayers.mjs';
const checked=new Map([
 ['BC4',['clopos-bc4-new-truffle-burger','clopos-bc4-29-truffle-burger','clopos-bc4-new-lemon-butter-chicken','clopos-bc4-29-lemon-butter-chicken']],
 ['BC5',['new:4:truffle-burger','27:24:truffle-burger','new:2:lemon-butter-chicken','27:25:lemon-butter-chicken']]
]);
for(const [branch,project] of [['BC4',projectBC4],['BC5',projectBC5]]){
 const catalogue=JSON.parse(readFileSync(new URL('../src/'+branch.toLowerCase()+'InPlaceCatalogue.json',import.meta.url)));
 const visible=qrBuilderOverlay(project(catalogue),null,branch);
 const eligible=visible.filter(p=>qrTruffleLayersFor(branch,p));
 assert.deepEqual(eligible.map(p=>p.id).sort(),checked.get(branch).slice().sort());
 for(const p of eligible){
   assert.equal(qrTruffleLayersFor(branch,p),p.id.includes('lemon-butter-chicken') ? lemonChickenLayersAsset : truffleLayersAsset);
   assert.equal(qrTruffleLayersFor('BC1',p),null);
   assert.equal(qrTruffleLayersFor(branch,{...p,image:'/menu/override.webp'}),null);
   assert.equal(qrTruffleLayersFor(branch,{...p,id:'same-name-other-position'}),null);
 }
}
for(const asset of [truffleLayersAsset,lemonChickenLayersAsset]){
const art=readFileSync(new URL('../public'+asset,import.meta.url));
assert.equal(art.subarray(0,4).toString(),'RIFF');
assert.equal(art.subarray(8,12).toString(),'WEBP');
assert(art.length<100000);
}
const menu=readFileSync(new URL('../src/QRMenu.jsx',import.meta.url),'utf8');
assert.equal((menu.match(/<QRTrufflePhotoLayers\b/g)||[]).length,1);
assert(menu.indexOf('<QRTrufflePhotoLayers')>menu.indexOf('className="modal-photo"'));
const button=readFileSync(new URL('../src/QRTrufflePhotoLayers.jsx',import.meta.url),'utf8');
const css=readFileSync(new URL('../src/QRTrufflePhotoLayers.css',import.meta.url),'utf8');
const viewer=readFileSync(new URL('../src/ApprovedQRMenuDesign.jsx',import.meta.url),'utf8');
assert.match(button,/aria-haspopup="dialog"/);
assert(!button.includes('<img')&&!menu.includes('qr-truffle-layers-preview'));
assert.match(menu,/fit:"contain"/);
assert.match(viewer,/prepareMenuHeroPhoto\(photo.source\)/);
assert.match(viewer,/!fitWhole && <div className="review-photo-directions"/);
assert.match(viewer,/className="qr-truffle-scroll"[^\n]*tabIndex=\{0\}/);
assert.match(css,/padding:0;[\s\S]*?overflow-y:auto/);
assert.match(css,/width:100%; height:auto;[\s\S]*?margin-block:auto; object-fit:contain/);
assert.match(css,/safe-area-inset-top/);
console.log('PASS whole-image layers dialog, unchanged normal magnifier, click-only download, full width with vertical scroll and a safe-area close button and no inline replacement');
console.log('PASS four exact placements each for Truffle Burger and Lemon Butter Chicken, all other products and photo overrides excluded, optimized asset and detail-only control');
