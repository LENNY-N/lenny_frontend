import { test } from "node:test";
import assert from "node:assert/strict";
import { safeReturnPath, safeHttpUrl } from "../src/utils/urls.js";
test("login return paths accept only local destinations",()=>{
  assert.equal(safeReturnPath("/jobs/123?tab=details#notes"),"/jobs/123?tab=details#notes");
  for(const url of ["//evil.example","https://evil.example","/\\evil.example","/%2f%2fevil.example","/%5cevil.example","/\n/evil.example",null,"/"])
    assert.equal(safeReturnPath(url),null,String(url));
});
test("profile links reject executable schemes and embedded credentials",()=>{
  assert.equal(safeHttpUrl("https://example.test/work.jpg"),"https://example.test/work.jpg");
  for(const url of ["javascript:alert(1)","data:text/html,hi","https://user:password@example.test","file:///c:/x",null])assert.equal(safeHttpUrl(url),null);
});
