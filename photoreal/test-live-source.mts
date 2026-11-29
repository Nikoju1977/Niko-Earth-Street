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
