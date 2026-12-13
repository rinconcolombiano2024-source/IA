"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { createLearningJournal } = require("../src/infinity/learning-journal");

const training = Array.from({length:20}, (_,i) => ({
  id: "train-" + i, task:"code", model:i<10?"base":"candidate", passed:i<7||i>=10
}));
function fixture(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),"max-learning-"));
  t.after(() => fs.rmSync(dir,{recursive:true,force:true}));
  return dir;
}
test("separate executions preserve observations and learn a recommendation", t => {
  const dir = fixture(t);
  const script = path.resolve(__dirname,"../scripts/max-learn-local.cjs");
  const run = (mode, input) => spawnSync(process.execPath,[script,mode,dir],
    { input: input === undefined ? "" : JSON.stringify(input), encoding:"utf8", timeout:5000 });
  for (const rows of [training.slice(0,10),training.slice(10)]) {
    const result = run("append",rows);
    assert.equal(result.status,0,result.stderr);
  }
  const result = run("report");
  assert.equal(result.status,0,result.stderr);
  const report = JSON.parse(result.stdout);
  assert.equal(report.observations,20);
  assert.equal(report.recommendations.find(x=>x.task==="code").candidate,"candidate");
  assert.equal(report.liveRoutingChanged,false);
  assert.equal(JSON.parse(run("append",training).stdout).added,0);
});
test("rejects conflicts, private content, corrupt journal and concurrent writer", t => {
  const dir = fixture(t);
  const j = createLearningJournal(dir);
  j.append(training);
  assert.throws(()=>j.append([{...training[0],passed:false}]),/Conflicting/);
  assert.throws(()=>j.append([{...training[0],prompt:"private"}]),/metadata/);
  const file = path.join(dir,"max-learning-v1.json");
  fs.writeFileSync(file+".lock","busy",{mode:0o600});
  assert.throws(()=>j.append([{...training[0],id:"new"}]),{code:"EEXIST"});
  fs.unlinkSync(file+".lock");
  const old = JSON.parse(fs.readFileSync(file,"utf8"));
  old.observations[0].passed=false;
  fs.writeFileSync(file,JSON.stringify(old));
  assert.throws(()=>j.report(),/integrity/);
  assert.throws(()=>j.append([{...training[0],id:"new"}]),/integrity/);
  assert.deepEqual(JSON.parse(fs.readFileSync(file,"utf8")),old);
});
test("holdout binds task, baseline and candidate; detects overlapping IDs and regressions", t => {
  const j = createLearningJournal(fixture(t));
  j.append(training);
  const cases = Array.from({length:10},(_,i)=>({id:"hold-"+i,task:"code",baseline:"base",candidate:"candidate",baselinePassed:i<7,candidatePassed:true}));
  const request = {task:"code",baseline:"base",candidate:"candidate",cases};
  const result = j.assess(request);
  assert.equal(result.evaluation.decision,"independent_review_required");
  assert.equal(result.evaluation.deploymentAllowed,false);
  assert.match(result.journalChecksum,/^[a-f0-9]{64}$/);
  assert.throws(()=>j.assess({...request,cases:[{...cases[0],id:training[0].id}]}),/overlapping/);
  assert.throws(()=>j.assess({...request,cases:[{...cases[0],candidate:"different"}]}),/match/);
  assert.equal(j.assess({...request,cases:cases.map((c,i)=>i===0?{...c,candidatePassed:false}:c)}).evaluation.decision,"retain_baseline");
});
