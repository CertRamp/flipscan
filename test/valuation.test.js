import test from "node:test";
import assert from "node:assert/strict";
import {validateMarketRange as check} from "../valuation.js";
const e=(price,match="exact",status="sold",currency="EUR")=>({price,match,status,currency});
const cases=[
["two exact EUR prices",20,40,[e(20),e(40)],true],
["one source",20,40,[e(20)],false],
["similar only",20,40,[e(20),e(40,"similar")],false],
["unknown status",20,40,[e(20),e(40,"exact","unknown")],false],
["USD",20,40,[e(20),e(40,"exact","sold","USD")],false],
["lower than evidence",10,40,[e(20),e(40)],false],
["higher than evidence",20,50,[e(20),e(40)],false],
["reversed range",40,20,[e(20),e(40)],false],
["missing range",null,null,[e(20),e(40)],false],
["within evidence",25,35,[e(20),e(40)],true],
["zero",0,20,[e(20),e(40)],false]
];
for(const [name,low,high,sources,expected] of cases){
 test(name,()=>assert.equal(check(low,high,sources).low!==null,expected));
}
