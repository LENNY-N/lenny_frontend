import { before, after, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { build } from "vite";
let dir, client, expired;
const originalFetch = globalThis.fetch;
const store = () => { const data = new Map(); return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)}; };
const json = (data, status=200) => new Response(JSON.stringify(data), {status,headers:{"Content-Type":"application/json"}});
const unauthorized = () => json({code:"security.authentication_required"},401);
before(async () => {
  globalThis.localStorage=store(); globalThis.sessionStorage=store();
  dir=await mkdtemp(join(tmpdir(),"lenny-client-test-"));
  await build({configFile:false,logLevel:"silent",define:{"import.meta.env.VITE_API_URL":JSON.stringify("https://api.example")},build:{ssr:true,outDir:dir,rollupOptions:{input:"src/api/client.js",output:{entryFileNames:"client.mjs"}}}});
  client=await import(pathToFileURL(join(dir,"client.mjs")));
});
beforeEach(()=>{ expired=0;client.onSessionExpired(()=>expired++);client.setTokens({accessToken:"old",refreshToken:"refresh"},false); });
after(async()=>{globalThis.fetch=originalFetch;delete globalThis.localStorage;delete globalThis.sessionStorage;if(dir)await rm(dir,{recursive:true,force:true});});
test("concurrent expired requests share one refresh, preserve session storage and retry once",async()=>{
  let refreshes=0;
  globalThis.fetch=async(url,opts)=>{
    if(url.endsWith("/auth/refresh")){refreshes++;await new Promise(r=>setTimeout(r,10));return json({accessToken:"new",refreshToken:"next"});}
    return opts.headers.Authorization==="Bearer new"?json({ok:true}):unauthorized();
  };
  const result=await Promise.all([client.api("/one"),client.api("/two"),client.api("/three")]);
  assert.equal(refreshes,1);assert.ok(result.every(r=>r.ok));assert.equal(expired,0);
  assert.equal(localStorage.getItem("lenny-tokens"),null);assert.equal(client.getTokens().accessToken,"new");
});
test("refresh outage preserves the account and never retries the original write",async()=>{
  let writes=0;
  globalThis.fetch=async url=>{if(url.endsWith("/auth/refresh"))throw new TypeError("connection reset");writes++;return unauthorized();};
  await assert.rejects(client.api("/save",{method:"POST",body:{x:1}}),e=>e.code==="network");
  assert.equal(writes,1);assert.equal(client.getTokens().accessToken,"old");assert.equal(expired,0);
});
test("refresh server failure does not expose internal diagnostics or log out",async()=>{
  globalThis.fetch=async url=>url.endsWith("/auth/refresh")?json({detail:"SQL password secret stacktrace"},503):unauthorized();
  await assert.rejects(client.api("/me"),e=>e.status===503&&!e.message.includes("secret"));
  assert.ok(client.getTokens());assert.equal(expired,0);
});
test("invalid refresh credentials expire the current session once",async()=>{
  globalThis.fetch=async()=>unauthorized();await assert.rejects(client.api("/me"),e=>e.status===401);
  assert.equal(client.getTokens(),null);assert.equal(expired,1);
});
test("a second 401 stops rather than entering a refresh loop",async()=>{
  let calls=0;globalThis.fetch=async url=>{calls++;return url.endsWith("/auth/refresh")?json({accessToken:"new",refreshToken:"next"}):unauthorized();};
  await assert.rejects(client.api("/me"),e=>e.status===401);assert.equal(calls,3);assert.equal(expired,1);
});
test("403 permissions failure does not refresh or log out",async()=>{
  let calls=0;globalThis.fetch=async()=>{calls++;return json({detail:"Access denied"},403);};
  await assert.rejects(client.api("/admin/dashboard"),e=>e.status===403);assert.equal(calls,1);assert.ok(client.getTokens());
});
test("late refresh cannot resurrect a logged-out session",async()=>{
  let finish, started;const ready=new Promise(r=>started=r);
  globalThis.fetch=async url=>{if(url.endsWith("/auth/refresh")){started();return new Promise(r=>finish=r);}return unauthorized();};
  const pending=client.api("/me");await ready;client.setTokens(null);finish(json({accessToken:"late",refreshToken:"late"}));
  await assert.rejects(pending);assert.equal(client.getTokens(),null);assert.equal(expired,0);
});
test("late refresh cannot overwrite a newly signed-in account",async()=>{
  let finish, started;const ready=new Promise(r=>started=r);
  globalThis.fetch=async url=>{if(url.endsWith("/auth/refresh")){started();return new Promise(r=>finish=r);}return unauthorized();};
  const pending=client.api("/me");await ready;client.setTokens({accessToken:"other",refreshToken:"other"});finish(json({accessToken:"late",refreshToken:"late"}));
  await assert.rejects(pending);assert.equal(client.getTokens().accessToken,"other");
});
test("malformed refresh response preserves existing credentials",async()=>{
  globalThis.fetch=async url=>url.endsWith("/auth/refresh")?json({accessToken:null}):unauthorized();
  await assert.rejects(client.api("/me"),e=>e.code==="response.invalid");assert.equal(client.getTokens().accessToken,"old");
});
test("hanging requests time out and release the request",async()=>{
  globalThis.fetch=(_url,{signal})=>new Promise((_resolve,reject)=>signal.addEventListener("abort",()=>reject(new DOMException("Aborted","AbortError"))));
  await assert.rejects(client.api("/slow",{timeoutMs:15}),e=>e.code==="timeout");assert.ok(client.getTokens());
});
test("network-failed writes are not replayed and warn about uncertain completion",async()=>{
  let calls=0;globalThis.fetch=async()=>{calls++;throw new TypeError("offline");};
  await assert.rejects(client.api("/write",{method:"DELETE"}),e=>e.code==="network"&&e.message.includes("whether your change was saved"));assert.equal(calls,1);
});
test("invalid success JSON surfaces an error instead of false empty data",async()=>{
  globalThis.fetch=async()=>new Response("<html>upstream error</html>",{status:200});
  await assert.rejects(client.api("/categories",{auth:false}),e=>e.code==="response.invalid");
});
test("204 saves succeed without JSON",async()=>{
  globalThis.fetch=async()=>new Response(null,{status:204});assert.equal(await client.api("/write",{method:"DELETE"}),null);
});
test("protected downloads refresh expired credentials",async()=>{
  globalThis.fetch=async(url,{headers})=>url.endsWith("/auth/refresh")?json({accessToken:"new",refreshToken:"next"}):headers.Authorization==="Bearer new"?new Response("file",{headers:{"Content-Type":"application/pdf"}}):unauthorized();
  const blob=await client.fetchProtectedBlob("/api/v1/files/document");assert.equal(blob.type,"application/pdf");assert.equal(await blob.text(),"file");
});
test("untrusted file paths cannot send credentials to another host or outside the API",async()=>{
  let calls=0;globalThis.fetch=async()=>{calls++;return json({});};
  for(const path of ["https://evil.example/x","//evil.example/x","/\\evil.example/x","/api/v1/../../../private"])
    await assert.rejects(client.fetchProtectedBlob(path),e=>e.code==="request.invalid");
  assert.equal(calls,0);
});
test("blocked storage returns a failed persistence result without crashing",()=>{
  const original=globalThis.sessionStorage;globalThis.sessionStorage={getItem:()=>null,removeItem:()=>{},setItem:()=>{throw new Error("blocked");}};
  assert.equal(client.setTokens({accessToken:"x"},false),false);globalThis.sessionStorage=original;
});
