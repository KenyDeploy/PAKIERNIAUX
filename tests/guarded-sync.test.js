import assert from "node:assert/strict";
import test from "node:test";
import React, { act } from "react";
import { Window } from "happy-dom";
import { createServer } from "vite";

test("guarded client preserves offline edits, detects conflicts and isolates two authenticated sessions", async () => {
  const window = new Window({ url:"http://localhost" });
  for (const key of ["window","document","navigator","localStorage"])
    Object.defineProperty(globalThis,key,{ value:key === "window" ? window : window[key],configurable:true,writable:true });
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  const defaults = { plans:[],exercises:[],measurements:[],workouts:[],completedDays:[],waterByDate:{},activeSession:null };
  let owner = "a", authChanged, online = true, directWrites = 0;
  const db = { a:{ data:{ ...defaults,plans:[{id:1,name:"Wersja bazowa",exercises:[]}] },revision:4 }, b:{ data:defaults,revision:0 } };
  globalThis.__guardedClient = {
    auth:{
      async getSession(){ return { data:{ session:{user:{id:owner}} } }; },
      onAuthStateChange(callback){ authChanged=callback;return {data:{subscription:{unsubscribe(){}}}}; },
    },
    from(){
      let id;
      const query = { select(){return query;},eq(key,value){id=value;return query;},maybeSingle(){return query;},
        abortSignal(){return Promise.resolve(online && id===owner ? {data:db[id]} : {error:new Error("offline")});},
        upsert(){directWrites++;throw new Error("Unconditional writes are forbidden");} };
      return query;
    },
    rpc(name,{expected_revision,changed,removed}){
      assert.equal(name,"pakiernia_save");
      const id = owner;
      return { async abortSignal(){
        if (!online) throw new Error("offline");
        const row = db[id];
        if (row.revision !== expected_revision) return {data:{ok:false,...row}};
        const data = { ...row.data,...changed };for (const key of removed) delete data[key];
        db[id] = {data,revision:row.revision+1};
        return {data:{ok:true,revision:db[id].revision}};
      }};
    },
  };
  const server = await createServer({ server:{middlewareMode:true,hmr:false,ws:false},plugins:[{
    name:"test-supabase-revisioned",enforce:"pre",
    resolveId(id){if(id==="./supabase")return "\0guarded-supabase";},
    load(id){if(id==="\0guarded-supabase")return "export const supabase = globalThis.__guardedClient;";},
  }]});
  const {createRoot} = await import("react-dom/client");
  let root, api;
  const delay = () => new Promise(resolve => setTimeout(resolve,20));
  const pause = async () => { await act(delay); };
  try {
    const {useTrainingData} = await server.ssrLoadModule("/src/useTrainingData.js");
    const App = () => { api=useTrainingData(defaults);return React.createElement("span",null,api.syncStatus); };
    const mount = async () => { root=createRoot(document.createElement("div"));await act(()=>root.render(React.createElement(App)));await pause(); };
    await mount();
    assert.equal(api.data.plans[0].name,"Wersja bazowa");
    online=false;
    await act(()=>api.updateData(current=>({...current, plans:[{id:1,name:"Wersja z telefonu",exercises:[]}], waterByDate:{ "2026-12-10":1 }})));
    await act(async()=>{ await api.retrySync(); });
    await act(()=>root.unmount()); await mount();
    assert.equal(api.cloudHydrated,true);
    assert.equal(api.data.plans[0].name,"Wersja z telefonu");
    online=true;
    db.a={data:{...db.a.data,plans:[]},revision:5};
    await act(async()=>{ await api.retrySync(); });
    assert.deepEqual(api.syncConflict,["plans / 1"]);
    assert.deepEqual(db.a.data.plans,[]);
    await act(()=>assert.equal(api.resolveConflict("remote"),true));await pause();
    assert.deepEqual(db.a.data.plans,[]);
    assert.equal(db.a.data.waterByDate["2026-12-10"],1);
    assert.equal(api.conflictBackup().device.plans[0].name,"Wersja z telefonu");
    owner="b";await act(()=>authChanged("SIGNED_IN",{user:{id:owner}}));await pause();
    assert.equal(api.authUser.id,"b");assert.deepEqual(api.data.waterByDate,{});
    assert.equal(api.conflictBackup(),null);
    assert.equal(directWrites,0);
  } finally {
    if(root) await act(()=>root.unmount());
    await server.close();window.happyDOM.abort();delete globalThis.__guardedClient;
  }
});
