import test from "node:test";import assert from "node:assert/strict";import {validLocalMesh} from "../frontend/src/viewer/localMesh.ts";
const room={width:5,depth:6,height:2.7,points:[]};
const m={vertices:[[0,0,0],[1,0,0],[0,1,0]],faces:[[0,1,2]],colors:[[255,0,0],[0,255,0],[0,0,255]]};
test("local mesh strict geometry bounds",()=>{assert(validLocalMesh(m,room));assert(!validLocalMesh({...m,faces:[[0,1,3]]},room));assert(!validLocalMesh({...m,faces:[[0,1,1]]},room));assert(!validLocalMesh({...m,vertices:[[0,0,0],[100,0,0],[0,1,0]]},room));assert(!validLocalMesh({...m,colors:[[999,0,0]]},room));});
