import {test} from "node:test";
import assert from "node:assert/strict";
import {createRateLimiter} from "../rate-limit.js";
test("capacity does not reset existing quotas",()=>{
 let t=0;const r=createRateLimiter({limit:2,maxKeys:2,windowMs:100,now:()=>t});
 assert.equal(r.allow("a"),true);assert.equal(r.allow("a"),true);assert.equal(r.allow("b"),true);
 assert.equal(r.allow("c"),false);assert.equal(r.allow("a"),false);assert.equal(r.allow("b"),true);
 assert.equal(r.allow("b"),false);t=100;assert.equal(r.allow("c"),true);assert.equal(r.allow("a"),true);
});
test("keys expire independently and boundary is inclusive",()=>{
 let t=0;const r=createRateLimiter({limit:1,maxKeys:2,windowMs:100,now:()=>t});
 assert.equal(r.allow("a"),true);t=50;assert.equal(r.allow("b"),true);t=100;
 assert.equal(r.allow("c"),true);assert.equal(r.allow("b"),false);assert.equal(r.allow("a"),false);
 t=150;assert.equal(r.allow("b"),true);
});
