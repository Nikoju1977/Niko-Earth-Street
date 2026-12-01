import test from "node:test";import assert from "node:assert/strict";
import {voicePeerId,stopVoiceTracks,voiceEligible} from "../frontend/src/viewer/voiceIdentity.ts";
test("voice identity is stable and scoped to room/member",async()=>{const room="a".repeat(32),a=await voicePeerId(room,"alice");assert.match(a,/^niko-[a-f0-9]{40}$/);assert.equal(a,await voicePeerId(room,"alice"));assert.notEqual(a,await voicePeerId(room,"bob"));assert.notEqual(a,await voicePeerId("b".repeat(32),"alice"));await assert.rejects(voicePeerId("bad","alice"));});
test("walking only and block enforcement",()=>{assert(voiceEligible("walk",false));assert(!voiceEligible("walk",true));assert(!voiceEligible("car",false));assert(!voiceEligible("fly",false));});
test("stop all microphone tracks",()=>{let stops=0;stopVoiceTracks({getTracks:()=>[{stop(){stops++;}},{stop(){stops++;}}] as MediaStreamTrack[]});assert.equal(stops,2);stopVoiceTracks(null);});
