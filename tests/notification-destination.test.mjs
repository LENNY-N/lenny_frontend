import { test } from "node:test";
import assert from "node:assert/strict";
import { notificationDestination as target } from "../src/utils/notificationDestination.js";
test("admin destinations never point to customer or provider routes",()=>{
 for(const type of ["CONVERSATION","BOOKING","REQUEST","UNKNOWN"]) assert.equal(target({relatedEntityType:type,relatedEntityId:"id"},"admin"),null);
 assert.equal(target({relatedEntityType:"VERIFICATION",relatedEntityId:"id"},"admin"),"/admin/verifications?verificationId=id");
 assert.equal(target({relatedEntityType:"USER",relatedEntityId:"id"},"admin"),"/admin/accounts/id");
 assert.equal(target({relatedEntityType:"SUPPORT_CASE",relatedEntityId:"id"},"admin"),"/admin/support?caseId=id");
 assert.equal(target({relatedEntityType:"REPORT",relatedEntityId:"id"},"admin"),"/admin/reports");
});
test("participant destinations remain available",()=>{
 assert.equal(target({relatedEntityType:"CONVERSATION",relatedEntityId:"id"},"customer"),"/messages?c=id");
 assert.equal(target({relatedEntityType:"BOOKING"},"provider"),"/provider/jobs");
});
