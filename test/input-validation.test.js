import test from "node:test";
import assert from "node:assert/strict";
import {parseInputs,validPhoto} from "../input-validation.js";
test("defaults and valid decimal strings",()=>{
 assert.deepEqual(parseInputs({price:"12.50"}),{price:12.5,fees:13,extra:5,target:5});
});
for(const value of [null,"",true,{},-1,Infinity,"1e3","1,50",1000001,1.234]){
 test("rejects price "+String(value),()=>assert.equal(parseInputs({price:value}),null));
}
test("rejects excessive fees",()=>assert.equal(parseInputs({price:1,fees:100}),null));
test("accepts zero and cent precision",()=>assert.equal(parseInputs({price:0,fees:99.99,extra:0,target:0}).fees,99.99));
const photo=(type,bytes)=>"data:image/"+type+";base64,"+Buffer.from(bytes).toString("base64");
test("accepts JPEG signature",()=>assert.equal(validPhoto(photo("jpeg",[255,216,255,...Array(9).fill(0)])),true));
test("accepts PNG signature",()=>assert.equal(validPhoto(photo("png",[137,80,78,71,13,10,26,10,...Array(16).fill(0)])),true));
test("accepts WebP signature",()=>assert.equal(validPhoto(photo("webp",[82,73,70,70,0,0,0,0,87,69,66,80,0,0,0,0])),true));
test("rejects mismatched signature",()=>assert.equal(validPhoto(photo("png",Array(30).fill(0))),false));
test("rejects invalid base64 and unsupported MIME",()=>{
 assert.equal(validPhoto("data:image/jpeg;base64,abc"),false);
 assert.equal(validPhoto(photo("gif",Array(30).fill(0))),false);
});
