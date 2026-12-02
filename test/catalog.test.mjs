import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { buildCatalog, run } from "../scripts/build-catalog.mjs";
const node=(id, prerequisites=[])=>({id,title:id,prerequisites,sources:[]});
function fixture(nodes, action) {
  const root=mkdtempSync(join(tmpdir(),"babel-catalog-"));
  const dir=join(root,"frameworks","example");
  mkdirSync(join(dir,"nodes"),{recursive:true});
  writeFileSync(join(dir,"framework.json"),JSON.stringify({schemaVersion:1,frameworkId:"example",title:"Example",description:"",nodes}));
  for(const n of nodes)writeFileSync(join(dir,"nodes",n.id+".md"),"Example "+n.id);
  try{return action(root,dir)}finally{rmSync(root,{recursive:true,force:true})}
}
test("deterministic catalog and generated snapshot check",()=>fixture([node("b",["a"]),node("a")],root=>{
  const first=run(root);
  assert.equal(first.topics[0].nodeCount,2);
  assert.deepEqual(run(root,true),first);
  writeFileSync(join(root,"snapshots","example.json"),"{}");
  assert.throws(()=>run(root,true),/Stale generated file/);
}));
test("reject cycles",()=>fixture([node("a",["b"]),node("b",["a"])],root=>assert.throws(()=>buildCatalog(root),/cycle/)));
test("reject missing prerequisite",()=>fixture([node("a",["missing"])],root=>assert.throws(()=>buildCatalog(root),/Missing prerequisite/)));
test("reject duplicate IDs",()=>fixture([node("a"),node("a")],root=>assert.throws(()=>buildCatalog(root),/Duplicate node ID/)));
test("reject unindexed files",()=>fixture([node("a")],(root,dir)=>{
  writeFileSync(join(dir,"nodes","orphan.md"),"unindexed");
  assert.throws(()=>buildCatalog(root),/Unexpected or missing/);
}));
test("reject symlinks",()=>fixture([node("a")],(root,dir)=>{
  rmSync(join(dir,"nodes","a.md"));
  symlinkSync(join(dir,"framework.json"),join(dir,"nodes","a.md"));
  assert.throws(()=>buildCatalog(root),/Invalid file/);
}));
