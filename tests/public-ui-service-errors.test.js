"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");
const source = fs.readFileSync(path.join(__dirname, "../public/app.js"), "utf8");

function harness(run, health = () => Promise.resolve({ok:true,json:async()=>({ok:true,publicAccess:true,requiresAuthenticationForGeneration:true})})) {
  function node() {
    const classes = new Set();
    return {
      value:"", textContent:"", children:[], events:{}, disabled:false,
      classList:{
        toggle(k,v){if(v)classes.add(k);else classes.delete(k);},
        add(k){classes.add(k);},
        contains(k){return classes.has(k);}
      },
      addEventListener(k,f){this.events[k]=f;},
      append(...items){this.children.push(...items);},
      remove(){this.removed=true;}, focus(){}
    };
  }
  const nodes=Object.fromEntries(["promptForm","prompt","sendButton","messages","formatSelect","healthDot","healthText","modelText"].map(k=>["#"+k,node()]));
  let calls=0;
  vm.runInNewContext(source,{
    document:{querySelector:k=>nodes[k],querySelectorAll:()=>[],createElement:()=>node()},
    fetch:(url,opts)=>url==="/api/public-status"?health():(calls++,run(url,opts)),
    setTimeout
  });
  const flatten=n=>[n.textContent,...n.children.filter(x=>!x.removed).flatMap(flatten)].join(" ");
  return {nodes, calls:()=>calls, submit:()=>nodes["#promptForm"].events.submit({preventDefault(){}}),
    output:()=>flatten(nodes["#messages"])};
}
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const json=(status,body)=>({status,ok:status>=200&&status<300,json:async()=>body});

test("HTML 503 is reported without losing the request or starting a local program",async()=>{
  const h=harness(async()=>({status:503,ok:false,json:async()=>{throw Error("HTML");}}));
  h.nodes["#prompt"].value="Mi pedido";
  await h.submit();
  assert.match(h.output(),/HTTP 503/);
  assert.doesNotMatch(h.output(),/start\.ps1/);
  assert.equal(h.nodes["#prompt"].value,"Mi pedido");
  assert.equal(h.nodes["#sendButton"].disabled,false);
  assert.equal(h.calls(),1);
});

test("authorization and missing configuration remain distinguishable",async()=>{
  for(const [status,body,pattern] of [[401,{},/cuenta autorizada/],[503,{code:"AUTH_NOT_CONFIGURED"},/falta de configuración/]]){
    const h=harness(async()=>json(status,body));
    h.nodes["#prompt"].value="Hola";
    await h.submit();
    assert.match(h.output(),pattern);
    assert.equal(h.nodes["#prompt"].value,"Hola");
  }
});

test("pending generation cannot be submitted twice or overwrite a newer draft",async()=>{
  let finish;
  const h=harness(()=>new Promise(resolve=>{finish=resolve;}));
  h.nodes["#prompt"].value="Primero";
  const pending=h.submit();
  h.nodes["#prompt"].value="Borrador nuevo";
  await h.submit();
  assert.equal(h.calls(),1);
  finish(json(503,{}));
  await pending;
  assert.equal(h.nodes["#prompt"].value,"Borrador nuevo");
});

test("network failure and malformed success preserve request without retry",async()=>{
  for(const run of [async()=>{throw Error("offline");},async()=>json(200,null)]){
    const h=harness(run);
    h.nodes["#prompt"].value="Conservar";
    await h.submit();
    assert.match(h.output(),/No pude confirmar/);
    assert.equal(h.nodes["#prompt"].value,"Conservar");
    assert.equal(h.calls(),1);
  }
});

test("successful generation still renders the result and clears the submitted prompt",async()=>{
  const h=harness(async()=>json(200,{type:"text",text:"Respuesta"}));
  h.nodes["#prompt"].value="Pregunta";
  await h.submit();
  assert.match(h.output(),/Respuesta/);
  assert.equal(h.nodes["#prompt"].value,"");
  assert.equal(h.nodes["#sendButton"].disabled,false);
});

test("public health distinguishes verified access from unavailable service",async()=>{
  const ok=harness(async()=>json(200,{}));
  const fail=harness(async()=>json(200,{}),async()=>({status:503,ok:false,json:async()=>{throw Error("HTML");}}));
  const invalid=harness(async()=>json(200,{}),async()=>json(200,{ok:true}));
  await tick();
  assert.equal(ok.nodes["#healthDot"].classList.contains("is-ok"),true);
  assert.match(ok.nodes["#modelText"].textContent,/Generación protegida/);
  for(const h of [fail,invalid]){
    assert.equal(h.nodes["#healthDot"].classList.contains("is-ok"),false);
    assert.equal(h.nodes["#healthDot"].classList.contains("is-warn"),true);
    assert.match(h.nodes["#healthText"].textContent,/Servicio no disponible/);
    assert.doesNotMatch(h.nodes["#modelText"].textContent,/start\.ps1/);
  }
});

test("public text policy is shown without claiming that the model responded",async()=>{
  const h=harness(async()=>json(200,{}),async()=>json(200,{ok:true,publicAccess:true,requiresAuthenticationForGeneration:false,publicTextOnly:true}));
  await tick();
  assert.match(h.nodes["#modelText"].textContent,/Chat de texto público/);
  assert.match(h.nodes["#modelText"].textContent,/aún no verificada/);
  assert.equal(h.calls(),0);
});

test("public private-tool and rate-limit errors explain recovery without resubmitting", async()=>{
  for (const [status, code, pattern] of [
    [403,"PRIVATE_TOOL",/modo Texto o Auto/],
    [429,"RATE_LIMITED",/límite temporal de consultas/]
  ]) {
    const h=harness(async()=>json(status,{code,error:"provider internal message"}));
    h.nodes["#prompt"].value="Conservar esta consulta";
    await h.submit();
    assert.match(h.output(),pattern);
    assert.doesNotMatch(h.output(),/provider internal message/);
    assert.equal(h.nodes["#prompt"].value,"Conservar esta consulta");
    assert.equal(h.nodes["#sendButton"].disabled,false);
    assert.equal(h.calls(),1);
  }
});

 test("public failure displays a safe request reference and preserves query", async()=> {
  const requestId="12345678-1234-1234-1234-123456789abc";
  const h=harness(async()=>json(502,{code:"MODEL_REQUEST_REJECTED",error:"El proveedor rechazó la solicitud.",requestId}));
  h.nodes["#prompt"].value="hola";
  await h.submit();
  assert.match(h.output(),/Referencia: 12345678-1234-1234-1234-123456789abc/);
  assert.equal(h.nodes["#prompt"].value,"hola");
});
