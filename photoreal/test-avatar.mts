import test from "node:test";
import assert from "node:assert/strict";
import {defaultAvatar,normalizeAvatar,smoothGait} from "../frontend/src/viewer/avatarProfile.ts";
import {languages,resolveLanguage,translate,rtl} from "../frontend/src/lib/locales.ts";
test("profile sanitizes malformed fields",()=>{const p=normalizeAvatar({skin:"invalid",height:9,build:-1,hairstyle:"invalid",jacket:"#aabbcc"});assert.equal(p.skin,defaultAvatar.skin);assert.equal(p.height,2.05);assert.equal(p.build,.8);assert.equal(p.hairstyle,"bald");assert.equal(p.jacket,"#aabbcc");});
test("gait transitions smoothly and settles after stopping",()=>{let s={speed:0,phase:0,gait:0,run:0};for(let i=0;i<120;i++)s=smoothGait(s,4,1/60);assert(s.run>.9);assert(s.gait>.9);for(let i=0;i<180;i++)s=smoothGait(s,0,1/60);assert(s.speed<.01);assert(s.gait<.01);assert(s.run<.01);});
test("avatar controls are translated in all catalog languages",()=>{assert.equal(languages.length,18);for(const l of languages){assert(translate(l,"Créer mon avatar").length>0);if(l!=="fr")assert.notEqual(translate(l,"Créer mon avatar"),"Créer mon avatar");}assert.equal(resolveLanguage("pt-BR"),"pt");assert.equal(resolveLanguage("unknown"),"fr");assert(rtl("ar"));});

import {visualBudget} from "../frontend/src/viewer/motion.ts";
test("mobile photographic budgets reduce resolution and residency under load",()=>{const high=visualBudget("detail",0,true),low=visualBudget("auto",3,true);assert.equal(high.centre,2048);assert.equal(low.centre,1024);assert.equal(low.neighbour,512);assert(low.tiles<high.tiles);assert(low.anisotropy<high.anisotropy);assert.equal(visualBudget("smooth",0,false).centre,1024);});
