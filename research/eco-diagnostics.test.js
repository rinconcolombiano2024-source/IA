"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { compareCooling, diagnose } = require("./eco-diagnostics");
const base = {itKwh:100,pue:1.2,siteWue:2,gridWaterPerKwh:0.5,gridKgCo2PerKwh:0.4};
test("dry cooling tradeoff includes electricity water",()=>{
 const r=compareCooling(base,{...base,pue:1.5,siteWue:0});
 assert.equal(r.waterSavedLiters,185);
 assert.equal(r.additionalEnergyKwh,30);
 assert.equal(r.additionalCo2Kg,12);
 assert.equal(r.requiresHumanReview,true);
});
test("reject incomparable workloads and invalid measurements",()=>{
 assert.throws(()=>compareCooling(base,{...base,itKwh:200}),RangeError);
 assert.throws(()=>compareCooling(base,{...base,pue:0.9}),RangeError);
});
test("diagnostics preserve passing checks and require review for failures",()=>{
 const r=diagnose([{id:"a",status:"pass"},{id:"b",status:"fail"},{id:"c",status:"unknown"}]);
 assert.deepEqual(r.map(x=>x.requiresHumanReview),[false,true,true]);
 assert.throws(()=>diagnose([{id:"x",status:"invented"}]),TypeError);
});
