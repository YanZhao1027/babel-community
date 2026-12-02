import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, readdirSync, lstatSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ID = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,79}$/;
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const json = (value) => JSON.stringify(value, null, 2) + "\n";
function requireThat(condition, message) { if (!condition) throw new Error(message); }
function text(value, max, empty = false) {
  requireThat(typeof value === "string" && value.length <= max && (empty || value.trim()), "Invalid text");
  return value;
}
function id(value) { requireThat(typeof value === "string" && ID.test(value), "Invalid ID"); return value; }
function keys(value, expected) {
  requireThat(value && typeof value === "object" && !Array.isArray(value) &&
    Object.keys(value).sort().join(",") === expected, "Unexpected metadata fields");
}
function readText(path, limit) {
  const stat = lstatSync(path);
  requireThat(stat.isFile() && !stat.isSymbolicLink() && stat.size <= limit, "Invalid file: " + path);
  return readFileSync(path, "utf8");
}
function list(values, parse) {
  requireThat(Array.isArray(values) && values.length <= 500, "Invalid array");
  const parsed = values.map(parse);
  requireThat(new Set(parsed).size === parsed.length, "Duplicate entry");
  return parsed.sort();
}
export function readFramework(directory, expectedId) {
  const entries = readdirSync(directory, {withFileTypes:true});
  requireThat(entries.length === 2 && entries.some(e=>e.name==="framework.json"&&e.isFile()) &&
    entries.some(e=>e.name==="nodes"&&e.isDirectory()) && !entries.some(e=>e.isSymbolicLink()), "Invalid framework tree: " + directory);
  const index = JSON.parse(readText(join(directory,"framework.json"), 1_000_000));
  keys(index,"description,frameworkId,nodes,schemaVersion,title");
  requireThat(index.schemaVersion===1 && id(index.frameworkId)===expectedId, "Framework ID must match directory");
  requireThat(Array.isArray(index.nodes)&&index.nodes.length>0&&index.nodes.length<=500,"Invalid node count");
  const nodes = index.nodes.map(n=>{
    keys(n,"id,prerequisites,sources,title");
    const nodeId=id(n.id);
    return {id:nodeId,title:text(n.title,200),markdown:text(readText(join(directory,"nodes",nodeId+".md"),120_000),30_000,true),
      prerequisites:list(n.prerequisites,id),sources:list(n.sources,s=>text(s,1000))};
  }).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
  const byId = new Map(nodes.map(n=>[n.id,n]));
  requireThat(byId.size===nodes.length,"Duplicate node ID");
  const files=readdirSync(join(directory,"nodes"),{withFileTypes:true});
  requireThat(files.length===nodes.length&&files.every(e=>e.isFile()&&!e.isSymbolicLink()&&e.name.endsWith(".md")&&byId.has(e.name.slice(0,-3))),"Unexpected or missing node files");
  const visiting=new Set(), visited=new Set();
  function visit(key) {
    requireThat(!visiting.has(key),"Prerequisite cycle: "+key);
    if(visited.has(key)) return;
    const node=byId.get(key);
    requireThat(node,"Missing prerequisite: "+key);
    visiting.add(key);
    for(const parent of node.prerequisites) visit(parent);
    visiting.delete(key);visited.add(key);
  }
  for(const node of nodes)visit(node.id);
  const framework={schemaVersion:1,id:expectedId,title:text(index.title,200),description:text(index.description,10000,true),nodes};
  const canonical=JSON.stringify(framework);
  requireThat(Buffer.byteLength(canonical)<=900_000,"Framework too large");
  const revision=createHash("sha256").update(canonical).digest("hex");
  return {revision,framework};
}
export function buildCatalog(directory) {
  const base=join(directory,"frameworks");
  requireThat(lstatSync(base).isDirectory()&&!lstatSync(base).isSymbolicLink(),"Invalid frameworks directory");
  const entries=readdirSync(base,{withFileTypes:true}).sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0);
  requireThat(entries.length>0&&entries.length<=100,"Invalid topic count");
  const snapshots=new Map();
  const topics=entries.map(e=>{
    requireThat(e.isDirectory()&&!e.isSymbolicLink(),"Invalid topic directory");
    const saved=readFramework(join(base,e.name),id(e.name));
    const {framework,revision}=saved;
    const snapshotPath="snapshots/"+framework.id+".json";
    snapshots.set(snapshotPath,json(saved));
    return {id:framework.id,title:framework.title,description:framework.description,revision,nodeCount:framework.nodes.length,snapshotPath};
  });
  const catalog={schemaVersion:1,communityId:"babel-community",channel:"preview",topics};
  return {catalog,snapshots};
}
export function run(directory, check=false) {
  const {catalog,snapshots}=buildCatalog(directory);
  const files=new Map([["catalog.json",json(catalog)],...snapshots]);
  const out=join(directory,"snapshots");
  if(!check)mkdirSync(out,{recursive:true});
  requireThat(lstatSync(out).isDirectory()&&!lstatSync(out).isSymbolicLink(),"Invalid snapshot directory");
  for(const [path,content] of files) {
    const target=join(directory,path);
    if(check)requireThat(readText(target,2_000_000)===content,"Stale generated file: "+path+"; run node scripts/build-catalog.mjs");
    else writeFileSync(target,content);
  }
  requireThat(readdirSync(out).every(name=>snapshots.has("snapshots/"+name)),"Unexpected snapshot; remove obsolete generated snapshots explicitly");
  return catalog;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const catalog=run(root,process.argv.includes("--check"));
  console.log(catalog.topics.map(t=>t.id+": "+t.nodeCount+" nodes "+t.revision.slice(0,12)).join("\n"));
}
