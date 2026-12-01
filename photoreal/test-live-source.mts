import test from "node:test";import assert from "node:assert/strict";import {classifyLiveLink,officialPlayer} from "../frontend/src/viewer/liveSource.ts";
test("safe live link classification",()=>{assert.equal(classifyLiveLink("https://example.com/live.m3u8?x=1"),"hls");assert.equal(classifyLiveLink("https://example.com/mix.webm"),"direct");assert.equal(classifyLiveLink("https://www.youtube.com/live/abc"),"platform");assert.equal(classifyLiveLink("https://www.twitch.tv/dj"),"platform");assert.equal(classifyLiveLink("javascript:alert(1)"),"invalid");assert.equal(classifyLiveLink("https://127.0.0.1/x"),"invalid");assert.equal(classifyLiveLink("https://youtube.com.example.org/video.mp4"),"direct");});

test("official players accept known IDs and reject unsupported or spoofed links",()=>{
 assert.equal(classifyLiveLink("https://vm.tiktok.com/ZN9PvoNuuk/"),"platform");
 assert.equal(officialPlayer("https://vm.tiktok.com/ZN9PvoNuuk/","nikoju1977.github.io"),null);
 assert.equal(officialPlayer("https://www.tiktok.com/@dj/live","nikoju1977.github.io"),null);
 assert.equal(officialPlayer("https://www.tiktok.com/@dj/video/6718335390845095173","nikoju1977.github.io")?.src,"https://www.tiktok.com/player/v1/6718335390845095173");
 assert.equal(officialPlayer("https://youtu.be/abcdefghijk","nikoju1977.github.io")?.src,"https://www.youtube.com/embed/abcdefghijk?playsinline=1");
 assert.match(officialPlayer("https://www.twitch.tv/dj","nikoju1977.github.io")?.src??"",/parent=nikoju1977.github.io/);
 assert.equal(officialPlayer("https://youtube.com.example.org/watch?v=abcdefghijk","nikoju1977.github.io"),null);
 assert.equal(officialPlayer("https://www.twitch.tv/dj","evil.com&channel=other"),null);
});

import {screenMatrix} from "../frontend/src/viewer/screenProjection.ts";
test("touch screen projection maps each corner exactly, including perspective",()=>{
 const points=[{x:10,y:15},{x:220,y:30},{x:190,y:145},{x:30,y:120}];
 const matrix=screenMatrix(points,960,540);assert.ok(matrix);
 const m=matrix.slice(9,-1).split(",").map(Number);
 [[0,0],[960,0],[960,540],[0,540]].forEach(([x,y],i)=>{const w=m[3]*x+m[7]*y+m[15];assert.ok(Math.abs((m[0]*x+m[4]*y+m[12])/w-points[i].x)<1e-6);assert.ok(Math.abs((m[1]*x+m[5]*y+m[13])/w-points[i].y)<1e-6);});
 assert.equal(screenMatrix(Array(4).fill({x:0,y:0}),960,540),null);
});
