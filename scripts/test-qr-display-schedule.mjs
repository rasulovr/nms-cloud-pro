import assert from 'node:assert/strict';
import {cleanQrDisplaySchedule, qrBakuSlot, qrRuleShows, qrProductDisplay, qrOfferDisplay, qrDisplayFormRule, updateQrDisplaySchedule, qrIsScheduledNovelty, qrCategoryPlacement,qrOrderCategories,qrHasExplicitCategoryOrder} from '../src/qrDisplaySchedule.mjs';
import {cleanQrBuilder,emptyQrBuilder} from '../src/qrMenuBuilder.mjs';
import {isNewProduct} from '../src/qrMenuTags.mjs';
const rule= (start,end,days=[0],priority=null) => ({priority,windows:[{days,start,end}]});
const on=(s)=>qrBakuSlot(new Date(s));
const monday=on('2026-11-30T05:00:00.000Z');
assert.deepEqual(monday,{day:0,minute:540});
const breakfast=rule('09:00','13:00');
assert(!qrRuleShows(breakfast,on('2026-11-30T04:59:59.999Z')));
assert(qrRuleShows(breakfast,monday));
assert(qrRuleShows(breakfast,on('2026-11-30T08:59:59.999Z')));
assert(!qrRuleShows(breakfast,on('2026-11-30T09:00:00.000Z')));
assert(!qrRuleShows(breakfast,on('2026-12-01T05:00:00.000Z')));
const overnight=rule('22:00','02:00',[6]);
assert(qrRuleShows(overnight,on('2026-11-29T18:00:00Z')));
assert(qrRuleShows(overnight,on('2026-11-29T21:59:59.999Z')));
assert(!qrRuleShows(overnight,on('2026-11-29T22:00:00Z')));
assert(!qrRuleShows(overnight,on('2026-11-30T21:00:00Z')));
assert(qrRuleShows({windows:[...breakfast.windows,...rule('15:00','18:00',[1]).windows]},on('2026-12-01T11:00:00Z')));
const schedule=cleanQrDisplaySchedule({
  categories:{Breakfast:{...breakfast,priority:3},Lunch:rule('13:00','18:00',[0],999),Coffee:{priority:0,windows:[]}},
  new:rule('08:00','11:00',[0],5),
  new_items:{n:rule('09:00','10:00',[0],2)},
  special:rule('09:00','12:00'),
  offer_items:{opening:rule('09:30','10:00',[0],4),'williams-pineapple':rule('09:00','13:00',[0],1)}
});
const newBreakfast={category:'Breakfast',id:'n'};
assert.deepEqual(qrProductDisplay(schedule,newBreakfast,true,monday),{visible:true,categoryPlacement:0,itemPriority:2});
assert(!qrProductDisplay(schedule,newBreakfast,true,{day:0,minute:600}).visible);
assert(!qrProductDisplay(schedule,newBreakfast,false,{day:0,minute:780}).visible); // independently scheduled item
const ordinaryBreakfast={category:'Breakfast',id:'ordinary'};
assert.deepEqual(qrProductDisplay(schedule,ordinaryBreakfast,false,{day:0,minute:780}),{visible:true,categoryPlacement:2,itemPriority:Infinity});
assert.equal(qrCategoryPlacement(schedule,'Breakfast',{day:1,minute:540}),2);
assert.equal(qrCategoryPlacement(schedule,'Coffee',{day:0,minute:600}),1);
const base=['Coffee','Breakfast','Desserts','Lunch','Dinner'];
const at=minute=>[...base].sort((a,b)=>qrCategoryPlacement(schedule,a,{day:0,minute})-qrCategoryPlacement(schedule,b,{day:0,minute}));
assert.deepEqual(at(779),['Breakfast','Coffee','Desserts','Dinner','Lunch']);
assert.deepEqual(at(780),['Lunch','Coffee','Desserts','Dinner','Breakfast']);
assert.equal(updateQrDisplaySchedule(schedule,'categories','Breakfast',rule('08:00','14:00')).categories.Breakfast.priority,3);
assert(qrProductDisplay(schedule,{category:'Coffee',id:'c'},false,{day:0,minute:480}).visible);
assert(!qrOfferDisplay(schedule,'opening',monday).visible);
assert.deepEqual(qrOfferDisplay(schedule,'opening',{day:0,minute:570}),{visible:true,priority:4});
assert.deepEqual(qrOfferDisplay(schedule,'williams-pineapple',monday),{visible:true,priority:1});
assert(!qrOfferDisplay(schedule,'williams-pineapple',{day:0,minute:720}).visible);
assert(qrIsScheduledNovelty({id:'x',category:'Coffee'}, {x:['new']}, isNewProduct));
assert(qrIsScheduledNovelty({id:'n',menuBuilderNew:true}, {}, isNewProduct));
assert(qrIsScheduledNovelty({category:'Новинки'}, {}, isNewProduct));
assert(!qrIsScheduledNovelty({id:'x',category:'Coffee',menuBuilderTags:[]},{x:['new']},isNewProduct));
assert(qrDisplayFormRule({windows:[{days:[],start:'09:00',end:'13:00'}]}).error);
assert(qrDisplayFormRule({windows:[{days:[0],start:'09:00',end:'09:00'}]}).error);
assert(qrDisplayFormRule({priority:'-2',windows:[]}).error);
assert.equal(qrDisplayFormRule({priority:'',windows:[]}).rule,null);
assert.deepEqual(qrDisplayFormRule({priority:'0',windows:[]}).rule,{priority:0,windows:[]});
assert.deepEqual(qrDisplayFormRule({priority:'12',windows:[]}).rule,{priority:12,windows:[]});
assert.deepEqual(cleanQrBuilder({...emptyQrBuilder(),display_schedule:schedule}).display_schedule,schedule);
assert.deepEqual(cleanQrDisplaySchedule(JSON.parse('{"categories":{"__proto__":{"priority":1}}}')).categories,{});
assert.equal(updateQrDisplaySchedule(schedule,'categories','Breakfast',null).categories.Breakfast,undefined);
assert.equal(updateQrDisplaySchedule(schedule,'categories','Breakfast',null).offer_items.opening.priority,4);
console.log('QR display schedules: category promotion/demotion without hiding, normal order, legacy priority, midnight, validation and retained novelty/special visibility passed.');

const ranked=cleanQrDisplaySchedule({...schedule,
  category_order:['Lunch','Breakfast','Coffee','Desserts','Dinner','Deleted','Lunch'],
  categories:{
    Breakfast:{...breakfast,outside_position:3},
    Lunch:rule('12:00','18:00'),
  }
});
assert(qrHasExplicitCategoryOrder(ranked));
assert(!qrHasExplicitCategoryOrder(schedule));
assert.deepEqual(qrOrderCategories(base,schedule,{day:0,minute:780}),at(780));
assert.deepEqual(qrOrderCategories(base,ranked,{day:0,minute:540}),['Breakfast','Coffee','Desserts','Dinner','Lunch']);
assert.deepEqual(qrOrderCategories(base,ranked,{day:0,minute:720}),['Lunch','Breakfast','Coffee','Desserts','Dinner']);
assert.deepEqual(qrOrderCategories(base,ranked,{day:0,minute:780}),['Lunch','Coffee','Breakfast','Desserts','Dinner']);
assert.deepEqual(qrOrderCategories(base,ranked,{day:1,minute:600}),['Coffee','Desserts','Breakfast','Dinner','Lunch']);
const collision=cleanQrDisplaySchedule({...ranked,categories:{...ranked.categories,Lunch:{...ranked.categories.Lunch,outside_position:3},Dinner:{...breakfast,outside_position:4}}});
assert.deepEqual(qrOrderCategories(base,collision,{day:1,minute:600}),['Coffee','Desserts','Lunch','Dinner','Breakfast']);
assert.deepEqual(qrOrderCategories(['Lunch','Breakfast'],collision,{day:1,minute:600}),['Breakfast','Lunch']);
assert.deepEqual(qrOrderCategories([...base,'New'],ranked,{day:0,minute:720}),['Lunch','Breakfast','Coffee','Desserts','Dinner','New']);
assert.equal(qrDisplayFormRule({...breakfast,outside_position:'0'},true).error!==undefined,true);
assert.equal(qrDisplayFormRule({...breakfast,outside_position:'501'},true).error!==undefined,true);
assert.equal(qrDisplayFormRule({...breakfast,outside_position:'12'},true).rule.outside_position,12);
assert.equal(qrDisplayFormRule({...breakfast,outside_position:'12'}).rule.outside_position,undefined);
assert.deepEqual(cleanQrBuilder({...emptyQrBuilder(),display_schedule:ranked}).display_schedule,ranked);
assert.deepEqual(qrOrderCategories([],collision,{day:1,minute:600}),[]);
for(let n=1;n<20;n++){
  const ids=Array.from({length:n},(_,i)=>'category'+i);
  for(let m=0;m<20;m++){
    const config=cleanQrDisplaySchedule({category_order:ids.toReversed(),categories:Object.fromEntries(ids.map((id,i)=>[id,{...breakfast,outside_position:(i*i+m)%21+1}]))});
    assert.deepEqual(qrOrderCategories(ids,config,{day:1,minute:720}).sort(),ids.toSorted());
  }
}
console.log('Category ordering: persisted manual rank, exact position, overlap, weekdays, collision handling and legacy compatibility passed.');
