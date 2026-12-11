import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { build } from "vite";
let dir, management, requests, admin;
const originalFetch = globalThis.fetch;
const store = () => { const values = new Map(); return { getItem: k => values.get(k) ?? null, setItem: (k,v) => values.set(k,v), removeItem: k => values.delete(k) }; };
before(async () => {
  globalThis.localStorage = store(); globalThis.sessionStorage = store();
  localStorage.setItem("lenny-tokens", JSON.stringify({accessToken:"access",refreshToken:"refresh"}));
  dir = await mkdtemp(join(tmpdir(), "lenny-api-test-"));
  await build({ configFile:false, logLevel:"silent", define:{"import.meta.env.VITE_API_URL":JSON.stringify("https://api.example")}, build:{ssr:true,outDir:dir,rollupOptions:{input:{management:"src/api/management.js",requests:"src/api/requests.js",admin:"src/api/admin.js"},output:{entryFileNames:"[name].mjs"}}} });
  management = await import(pathToFileURL(join(dir,"management.mjs")));
  requests = await import(pathToFileURL(join(dir,"requests.mjs")));
  admin = await import(pathToFileURL(join(dir,"admin.mjs")));
});
after(async () => { globalThis.fetch=originalFetch; delete globalThis.localStorage; delete globalThis.sessionStorage; if(dir) await rm(dir,{recursive:true,force:true}); });
function reply(data, status=200) {
 const calls=[]; globalThis.fetch=async (url,options)=>{calls.push({url,options,body:options.body ? JSON.parse(options.body) : undefined});return new Response(status===204 ? null : JSON.stringify(data),{status,headers:{"Content-Type":"application/json"}});}; return calls;
}
test("account status and moderation commands preserve IDs and decisions",async()=>{
 let calls=reply({id:"account",status:"SUSPENDED"});
 assert.equal((await management.changeAccountStatus("account","SUSPENDED")).status,"SUSPENDED");
 assert.equal(calls[0].url,"https://api.example/api/v1/admin/accounts/account/status");
 assert.deepEqual(calls[0].body,{status:"SUSPENDED"});
 calls=reply({visible:false}); await management.moderateFeedback("review",false,"Abuse");
 assert.deepEqual(calls[0].body,{visible:false,reason:"Abuse"});
 assert.equal(calls[0].options.headers.Authorization,"Bearer access");
});
test("feedback and reports request subsequent pages and retain pagination metadata",async()=>{
 let calls=reply({items:[],page:2,hasNext:true});
 assert.equal((await management.listFeedback(2)).hasNext,true);
 assert.equal(calls[0].url,"https://api.example/api/v1/admin/feedback?page=2&size=20");
 calls=reply({items:[],page:1,hasNext:false});await management.listMyReports(1);
 assert.equal(calls[0].url,"https://api.example/api/v1/me/reports?page=1&size=20");
});
test("unblock accepts a bodyless 204 response",async()=>{
 const calls=reply(null,204);assert.equal(await management.unblockAccount("account"),null);
 assert.equal(calls[0].options.method,"DELETE");assert.equal(calls[0].url,"https://api.example/api/v1/me/blocks/account");
});
test("Google conflicts propagate for display instead of reporting success",async()=>{
 const calls=reply({code:"identity.google_identity_already_linked",detail:"Already linked"},409);
 await assert.rejects(management.linkGoogle("id-token"),e=>e.status===409&&e.code==="identity.google_identity_already_linked");
 assert.deepEqual(calls[0].body,{idToken:"id-token"});
});
test("phone verification preserves challenge and resend metadata; invalid codes surface",async()=>{
 const response={challengeId:"challenge",resendAvailableAt:"2030-01-01T00:00:00Z",expiresAt:"2030-01-01T00:05:00Z"};
 let calls=reply(response);assert.deepEqual(await management.requestPhoneVerification("+251911234567"),response);
 assert.deepEqual(calls[0].body,{phone:"+251911234567"});
 calls=reply({code:"identity.phone_otp_invalid",detail:"Invalid code"},422);
 await assert.rejects(management.verifyPhone("challenge","123456"),e=>e.status===422);
 assert.deepEqual(calls[0].body,{challengeId:"challenge",code:"123456"});
});
test("category suggestion uses backend route and advisory response",async()=>{
 const response={suggestedCategoryId:"category",name:{en:"Cleaning",am:""},advisory:true};
 const calls=reply(response);assert.deepEqual(await requests.suggestCategory("Clean my apartment"),response);
 assert.equal(calls[0].url,"https://api.example/api/v1/customers/me/category-suggestions");
 assert.deepEqual(calls[0].body,{description:"Clean my apartment"});
});

test("account directory encodes filters and preserves pagination", async()=>{
 const calls=reply({items:[],page:2,totalItems:50,hasNext:false});
 const result=await management.listAdminAccounts({search:"Name + email@example.test",role:"CUSTOMER",verificationType:"PROVIDER",verificationStatus:"PENDING",page:2,size:20,status:""});
 const query=new URL(calls[0].url).searchParams;
 assert.equal(query.get("search"),"Name + email@example.test");assert.equal(query.get("page"),"2");
 assert.equal(query.get("verificationType"),"PROVIDER");assert.equal(query.has("status"),false);assert.equal(result.totalItems,50);
});
test("missing account detail propagates not-found errors",async()=>{
 reply({code:"identity.account_not_found",detail:"Account missing"},404);
 await assert.rejects(management.getAdminAccount("missing"),e=>e.status===404);
});

test("admin access changes use authenticated PUT with an explicit boolean and an encoded account ID", async () => {
  for (const enabled of [true, false]) {
    const response = { id: "account/id", adminAccess: enabled, roles: enabled ? ["CUSTOMER", "ADMIN"] : ["CUSTOMER"], reauthenticationRequired: true };
    const calls = reply(response);
    assert.deepEqual(await management.changeAdminAccess("account/id", enabled), response);
    assert.equal(calls[0].url, "https://api.example/api/v1/admin/accounts/account%2Fid/admin-access");
    assert.equal(calls[0].options.method, "PUT");
    assert.equal(calls[0].options.headers.Authorization, "Bearer access");
    assert.deepEqual(calls[0].body, { enabled });
  }
});

test("admin access safeguards and expired permissions propagate without reporting success", async () => {
  for (const [status, code] of [[409, "identity.last_active_admin"], [403, "security.access_denied"]]) {
    reply({ code, detail: "Administrator access change refused" }, status);
    await assert.rejects(management.changeAdminAccess("target", false), error => error.status === status && error.code === code);
  }
});

test("admin deletion sends the selected account ID and handles a bodyless success", async () => {
  const calls = reply(null, 204);
  assert.equal(await management.deleteAdminAccount("account/id"), null);
  assert.equal(calls[0].url, "https://api.example/api/v1/admin/accounts/account%2Fid");
  assert.equal(calls[0].options.method, "DELETE");
  assert.equal(calls[0].options.headers.Authorization, "Bearer access");
  reply({ code: "identity.account_deletion_forbidden", detail: "Cannot delete this account" }, 403);
  await assert.rejects(management.deleteAdminAccount("admin"), error => error.status === 403);
});

test("category creation sends children together and category listing reconstructs their parent", async () => {
  const category = { nameEn: "Parent", nameAm: "ዋና", parentId: null, subcategories: [
    { nameEn: "Child", nameAm: "ንዑስ", active: true },
  ] };
  const calls = reply({ id: "root" });
  await admin.createCategory(category);
  assert.equal(calls[0].url, "https://api.example/api/v1/admin/categories");
  assert.equal(calls[0].options.method, "POST");
  assert.deepEqual(calls[0].body, category);
  reply([
    { id: "child", parentId: "root", name: { en: "Child", am: "ንዑስ" } },
    { id: "root", parentId: null, name: { en: "Parent", am: "ዋና" } },
  ]);
  const tree = await admin.listAdminCategories();
  assert.equal(tree.length, 1);
  assert.equal(tree[0].subcategories[0].id, "child");
});
