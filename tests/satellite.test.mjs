import test from 'node:test';
import assert from 'node:assert/strict';
import {global} from '../geo.mjs';
import {satellitePriority,sourceReadout} from '../native/satellite.mjs';
const bias={base:0,dem:.1,hd:.25,detail:.45,downgrade:-.2};
test('satellite prioritizes regional imagery but leaves ordinary mode intact',()=>{
 const [x,y]=global(47.55,-1.4),t={x:Math.floor(x),y:Math.floor(y)};
 assert.ok(satellitePriority({t,step:'hd'},bias,true)<satellitePriority({t,step:'base'},bias,true));
 assert.equal(satellitePriority({t,step:'hd'},bias,false),.25);
 const [a,b]=global(-33.86,151.2);
 assert.equal(satellitePriority({t:{x:a,y:b},step:'hd'},bias,true),.25);
});
test('resolution readout distinguishes global preview from HD',()=>{
 assert.match(sourceReadout({source:'EOX',photoWidth:16},'EOX'),/16 px.*aperçu mondial/);
 assert.equal(sourceReadout({source:'IGN',photoWidth:512},'IGN zoom 19'),'IGN zoom 19 · 512 px/tuile');
 assert.equal(sourceReadout(null,'image non chargée'),'image non chargée');
});
