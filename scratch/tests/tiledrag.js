// Home-grid edit mode: a press whose release never arrives must not switch on edit mode
// after the tap already opened a screen (seen in a browser phone simulator).
const ROOT=process.env.HOH_ROOT||require("path").join(__dirname,"..","..");
const fs=require("fs"); const {JSDOM}=require("jsdom");
const html=fs.readFileSync(ROOT+"/index.html","utf8");
const demoSrc=fs.readFileSync(ROOT+"/demo/demo-data.js","utf8");
const ORIGIN="https://houstonhatzalahapp.org", SB="https://gcvbohdarppaolqhdnri.supabase.co";
let pass=0, fail=0; const check=(l,ok)=>{ console.log((ok?"  PASS ":"  FAIL ")+l); ok?pass++:fail++; };
const errs=[];
const dom=new JSDOM(html,{runScripts:"dangerously",pretendToBeVisual:true,url:ORIGIN+"/",beforeParse(w){
  w.matchMedia=()=>({matches:false,addListener(){},removeListener(){},addEventListener(){},removeEventListener(){}});
  w.scrollTo=()=>{}; w.Response=Response; w.document.elementFromPoint=()=>null; w.HTMLElement.prototype.scrollIntoView=function(){};
  Object.defineProperty(w.HTMLImageElement.prototype,"complete",{get:()=>true,configurable:true});
  w.navigator.serviceWorker={register:()=>Promise.resolve({addEventListener(){},update:()=>Promise.resolve()}),addEventListener(){},ready:new Promise(()=>{}),controller:null};
  w.localStorage.setItem("hoh_demo","demo");
  w.caches={keys:()=>Promise.resolve([]),open:()=>Promise.resolve({keys:()=>Promise.resolve([]),match:()=>Promise.resolve(undefined),put:()=>Promise.resolve()})};
  w.URL.createObjectURL=()=>"blob:demo"; w.URL.revokeObjectURL=()=>{}; w.AudioContext=undefined; w.webkitAudioContext=undefined;
  new Function("window", demoSrc)(w);
  w.fetch=(u,o)=>{ u=typeof u==="string"?u:u.url;
    if(u.indexOf(SB+"/rest/v1/rpc/guest_demo")===0) return Promise.resolve(new Response(JSON.stringify({ok:true,name:"Visiting org"}),{status:200,headers:{"Content-Type":"application/json"}}));
    return Promise.resolve(new Response("",{status:200})); };
  w.onerror=(m,s,l,c,e)=>errs.push(String(e&&e.stack||m).split("\n")[0]);
}});
const w=dom.window, d=w.document; const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
const tile=(label)=>[...d.querySelectorAll("#grid .tile")].find(t=>(t.querySelector(".lab")||t).textContent.trim()===label);
const M=(type,el)=>el.dispatchEvent(new w.MouseEvent(type,{bubbles:true,cancelable:true,clientX:10,clientY:10,button:0}));
const state=()=>({ghost:!!d.querySelector("#grid .tile.dragging"), bar:!d.getElementById("reBar").classList.contains("hidden"), open:(d.querySelector(".screen.open")||{}).id||"none"});
(async()=>{
  await wait(1600);
  // 1. press + tap on a tile, release never delivered
  const t=tile("Equipment Finder");
  M("mousedown",t); M("click",t);
  let s=state();
  check("a tap opens the tile's screen", s.open==="placeScreen" && !s.bar);
  await wait(800);
  s=state();
  check("800 ms later (long-press timer time) edit mode did NOT switch on and no tile ghost appeared", !s.bar && !s.ghost && s.open==="placeScreen");
  // back home
  d.querySelector("#placeScreen .back").click(); await wait(300);
  // 2. a genuine long press still enters edit mode
  const t2=tile("Hospitals");
  M("mousedown",t2); await wait(650);
  s=state();
  check("a real long press (no tap) still switches edit mode on with the tile picked up", s.bar && s.ghost);
  M("mouseup",w); await wait(100);
  d.getElementById("reDone").click(); await wait(100);
  check("Done leaves edit mode", !state().bar && !state().ghost);
  // 3. a drag in progress is dropped if a screen opens by other means
  M("mousedown",t2); await wait(650);
  check("edit mode on again, dragging", state().bar && state().ghost);
  d.getElementById("unitWrap").dispatchEvent(new w.MouseEvent("click",{bubbles:true}));
  await wait(200);
  check("opening another screen mid-drag releases the ghost (edit mode itself stays on)", !state().ghost);
  check("no script errors", errs.length===0 || (console.log(errs),false));
  console.log(pass+" passed, "+fail+" failed"); process.exit(fail?1:0);
})();
