// The launch-splash bug (Dec 25, 2026 report): with the page missing from the shell box and a
// dead network, the worker must still serve a saved page in well under a minute, and an
// update with no signal must never leave the box without a page.
const ROOT=process.env.HOH_ROOT||require("path").join(__dirname,"..","..");
const fs=require("fs"), vm=require("vm");
const ORIGIN="https://houstonhatzalahapp.org";
let pass=0, fail=0; const check=(l,ok)=>{ console.log((ok?"  PASS ":"  FAIL ")+l); ok?pass++:fail++; };
const sw=fs.readFileSync(ROOT+"/sw.js","utf8");

// --- a tiny in-memory Cache Storage ---
function makeCaches(){
  const store={};
  const mk=(name)=>({
    match:(req,opts)=>{ const u=typeof req==="string"?new URL(req,ORIGIN+"/sw.js").href:req.url; return Promise.resolve(store[name][u]?store[name][u].clone():undefined); },
    put:(req,res)=>{ const u=typeof req==="string"?new URL(req,ORIGIN+"/sw.js").href:req.url; store[name][u]=res; return Promise.resolve(); },
    delete:(req)=>{ const u=typeof req==="string"?new URL(req,ORIGIN+"/sw.js").href:req.url; delete store[name][u]; return Promise.resolve(true); },
    add:(req)=>Promise.reject(new Error("offline")),
    keys:()=>Promise.resolve(Object.keys(store[name]).map(u=>({url:u}))),
  });
  return { store,
    open:(name)=>{ store[name]=store[name]||{}; return Promise.resolve(mk(name)); },
    keys:()=>Promise.resolve(Object.keys(store)),
    delete:(name)=>{ delete store[name]; return Promise.resolve(true); },
    match:(req,opts)=>{ const u=typeof req==="string"?new URL(req,ORIGIN+"/sw.js").href:req.url; const names=opts&&opts.cacheName?[opts.cacheName]:Object.keys(store); for(const n of names){ if(store[n]&&store[n][u]) return Promise.resolve(store[n][u].clone()); } return Promise.resolve(undefined); } };
}
function page(body){ return new Response(body,{status:200,headers:{"Content-Type":"text/html","etag":'"'+body.length+'"'}}); }

function bootWorker(opts){
  const listeners={}, caches=makeCaches();
  const ctx={ self:{ addEventListener:(t,f)=>{ listeners[t]=f; }, skipWaiting(){}, registration:{}, clients:{ claim:()=>Promise.resolve(), matchAll:()=>Promise.resolve([]) } },
    caches, clients:{}, location:{origin:ORIGIN, href:ORIGIN+"/sw.js"}, console:{warn(){},log(){}}, setTimeout, clearTimeout, Promise, URL, Headers, Response, Error, Date,
    AbortController: class { constructor(){ this.signal={aborted:false}; } abort(){ this.signal.aborted=true; } },
    Request: class { constructor(input, init){ const src=typeof input==="string"?null:input; this.url=typeof input==="string"?new URL(input,ORIGIN+"/sw.js").href:input.url; this.method=(src&&src.method)||"GET"; this.mode=(src&&src.mode)||(init&&init.mode)||"cors"; this.cache=(init&&init.cache)||(src&&src.cache)||"default"; this.signal=init&&init.signal; this.headers=new Headers(); } },
    // DEAD network: never answers, only aborts
    fetch:(req)=>new Promise((res,rej)=>{ const s=req&&req.signal; const iv=setInterval(()=>{ if(!s||s.aborted){ clearInterval(iv); rej(new Error("Failed to fetch")); } },10); }) };
  vm.createContext(ctx);
  vm.runInContext(sw+"\n;this.__SHELL=SHELL;", ctx);
  return {ctx, listeners, caches};
}
function request(ctx, listeners, url, mode){
  return new Promise((resolve,reject)=>{
    const req=new ctx.Request(url,{mode:mode||"navigate"}); if(mode==="navigate") req.mode="navigate";
    let responded=false;
    listeners.fetch({ request:req, respondWith:(p)=>{ responded=true; Promise.resolve(p).then(resolve,reject); } });
    if(!responded) resolve("passthrough");
  });
}
(async()=>{
  // ---- 1. page missing from the box, old box still has it, network dead ----
  {
    const {ctx,listeners,caches}=bootWorker();
    const shell=ctx.__SHELL;
    await caches.open(shell);                                   // current box: empty (no page)
    const old=await caches.open("hoh-shell-old");                // previous version's box still has the page
    await old.put("./index.html", page("<html>old page</html>"));
    const t0=Date.now();
    const res=await request(ctx, listeners, ORIGIN+"/", "navigate");
    const took=Date.now()-t0, body=res&&res.text?await res.text():"";
    check("installed app opens '/' with the page missing from its box and no signal: a saved page is served", /old page/.test(body));
    check("…and it arrives in well under a second, not after the 60 s file limit (took "+took+" ms)", took<1000);
    const healed=await caches.match(ORIGIN+"/", {cacheName:shell});
    check("the box is healed: '/' is saved again for the next open", !!healed);
  }
  // ---- 2. page missing everywhere, network dead: fails after ~4 s, never 60 ----
  {
    const {ctx,listeners,caches}=bootWorker();
    await caches.open(ctx.__SHELL);
    const t0=Date.now();
    let res=null; try{ res=await request(ctx, listeners, ORIGIN+"/", "navigate"); }catch(e){ res=null; }
    const took=Date.now()-t0;
    check("with nothing saved at all, the page request gives up after the short page limit (took "+took+" ms), so the browser shows its own error instead of a minute of splash", took>=3500 && took<6000 && (!res || res.type==="error" || res.status===0));
  }
  // ---- 3. update with no signal: the saved page must survive ----
  {
    const {ctx,listeners,caches}=bootWorker();
    const shell=ctx.__SHELL;
    const old=await caches.open("hoh-shell-old");
    await old.put("./", page("<html>v-old</html>")); await old.put("./index.html", page("<html>v-old</html>"));
    await old.put("./logo.png", new Response("png",{status:200}));
    let done=null;
    await listeners.install({ waitUntil:(p)=>{ done=p; } }); await done;        // precache fails (offline), hand-over runs
    await listeners.activate({ waitUntil:(p)=>{ done=p; } }); await done;       // re-pull of the page fails (offline)
    const cur=await caches.open(shell);
    const p1=await cur.match("./"), p2=await cur.match("./index.html");
    check("after an update with NO network, the new box still holds the page under both names (carried over, never deleted first)", !!p1 && !!p2 && /v-old/.test(await p1.text()));
    check("other files were carried over too", !!(await cur.match("./logo.png")));
    check("the old box was cleared only after the carry-over", !(await caches.keys()).includes("hoh-shell-old"));
    const res=await request(ctx, listeners, ORIGIN+"/", "navigate");
    check("and opening the app right after that update, still offline, serves the page immediately", /v-old/.test(await res.text()));
  }
  // ---- 4. page present: served instantly, as before ----
  {
    const {ctx,listeners,caches}=bootWorker();
    const cur=await caches.open(ctx.__SHELL); await cur.put("./", page("<html>v-now</html>"));
    const t0=Date.now(); const res=await request(ctx, listeners, ORIGIN+"/", "navigate");
    check("normal case unchanged: the saved page is served at once (took "+(Date.now()-t0)+" ms)", /v-now/.test(await res.text()) && (Date.now()-t0)<300);
  }
  console.log(pass+" passed, "+fail+" failed"); process.exit(fail?1:0);
})().catch(e=>{ console.error(e); process.exit(1); });
