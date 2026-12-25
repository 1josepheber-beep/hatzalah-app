// Usage tracking: screens, quick actions, call buttons and search report to gtag as
// screen_open / action_tap plus a /screen|/action page view; never the search words.
const ROOT=process.env.HOH_ROOT||require("path").join(__dirname,"..","..");
const fs=require("fs"); const {JSDOM}=require("jsdom");
const html=fs.readFileSync(ROOT+"/index.html","utf8");
const ORIGIN="https://houstonhatzalahapp.org", SB="https://gcvbohdarppaolqhdnri.supabase.co";
let pass=0, fail=0; const check=(l,ok)=>{ console.log((ok?"  PASS ":"  FAIL ")+l); ok?pass++:fail++; };
const json=(x)=>new Response(JSON.stringify(x),{status:200,headers:{"Content-Type":"application/json"}});
const rows={ settings:[{id:1,setting:"Org Name",value:"HoH"},{id:2,setting:"Dispatch Number",value:"8322102000"},{id:3,setting:"Medical Control Number",value:"2819687888"}],
  tiles:[{id:1,label:"Hospitals",type:"hospitals",active:"X",order_col:1}],
  roster:[{id:1,unit:"H-24",first_name:"Joseph",last_name:"Eber",email:"t@houstonhatzalah.org",active:"X",type:"Responder"}],
  hospitals:[{id:1,hospital_name:"Memorial Hermann",phone_call:"7137044000",address_navigate:"6411 Fannin",specialties_summary:"Trauma I",order_col:1}], certifications:[], vehicles:[] };
const events=[], errs=[];
const dom=new JSDOM(html,{runScripts:"dangerously",pretendToBeVisual:true,url:ORIGIN+"/",beforeParse(w){
  w.matchMedia=()=>({matches:false,addListener(){},removeListener(){},addEventListener(){},removeEventListener(){}});
  w.scrollTo=()=>{}; w.Response=Response; w.HTMLElement.prototype.scrollIntoView=function(){}; w.document.elementFromPoint=()=>null;
  Object.defineProperty(w.HTMLImageElement.prototype,"complete",{get:()=>true,configurable:true});
  w.navigator.serviceWorker={register:()=>Promise.resolve({addEventListener(){},update:()=>Promise.resolve()}),addEventListener(){},ready:new Promise(()=>{}),controller:null};
  w.localStorage.setItem("hoh_member_v1",JSON.stringify({email:"t@houstonhatzalah.org",unit:"H-24"}));
  w.localStorage.setItem("hoh_sbauth_v1",JSON.stringify({token:"tok",refresh:"ref",exp:Date.now()+3600e3,email:"t@houstonhatzalah.org",sub:"u1"}));
  w.localStorage.setItem("hoh_push_asked","1");
  w.caches={keys:()=>Promise.resolve([]),open:()=>Promise.resolve({keys:()=>Promise.resolve([]),match:()=>Promise.resolve(undefined),put:()=>Promise.resolve()})};
  w.URL.createObjectURL=()=>"blob:x"; w.URL.revokeObjectURL=()=>{}; w.AudioContext=undefined; w.webkitAudioContext=undefined;
  w.gtag=function(){ events.push(Array.prototype.slice.call(arguments)); };   // Google's tag, stubbed
  w.fetch=(u,o)=>{ u=typeof u==="string"?u:u.url; o=o||{};
    if(o.method && o.method!=="GET") return Promise.resolve(json([]));
    if(u.indexOf(SB+"/auth/")===0) return Promise.resolve(json({error:"x"}));
    if(u.indexOf("/rest/v1/rpc/")>-1) return Promise.resolve(json({}));
    if(u.indexOf("/rest/v1/")>-1 && u.indexOf("?")<0) return Promise.resolve(json({definitions:{}}));
    const m=u.match(/\/rest\/v1\/([a-z_]+)\?/); if(m) return Promise.resolve(json(rows[m[1]]||[]));
    return Promise.resolve(new Response("ok",{status:200})); };
  w.onerror=(m,s,l,c,e)=>errs.push(String(e&&e.stack||m).split("\n")[0]);
}});
const w=dom.window, d=w.document; const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
const click=(el)=>{ if(!el) throw new Error("nothing to click"); el.dispatchEvent(new w.MouseEvent("click",{bubbles:true,cancelable:true})); };
const since=()=>{ const n=events.length; return ()=>events.slice(n); };
const has=(evs,kind,name)=>evs.some(e=>e[0]==="event"&&e[1]===kind&&e[2]&&e[2].item_name===name);
const pv=(evs,path)=>evs.some(e=>e[0]==="event"&&e[1]==="page_view"&&e[2]&&e[2].page_path===path);
(async()=>{
  w.dispatchEvent(new w.Event("load")); await wait(1500);
  let g=since(); click(d.getElementById("unitWrap")); await wait(400);
  check("opening My Profile sends screen_open 'My Profile' + page view /screen/my-profile with the unit", has(g(),"screen_open","My Profile") && pv(g(),"/screen/my-profile") && g().some(e=>e[2]&&e[2].member_unit==="H-24"));
  g=since(); click(d.getElementById("qActions")); await wait(100); click(d.getElementById("qVitals")); await wait(300);
  check("quick actions: opening Vitals sends action 'Quick Actions' then screen_open 'Vitals'", has(g(),"action_tap","Quick Actions") && has(g(),"screen_open","Vitals") && pv(g(),"/screen/vitals"));
  g=since(); click(d.getElementById("mcBtn")); await wait(100); click(d.getElementById("dispBtn")); await wait(100);
  check("the two call buttons send action_tap 'Call Medical Control' / 'Call Dispatch' (no phone number in the event)", has(g(),"action_tap","Call Medical Control") && has(g(),"action_tap","Call Dispatch") && !JSON.stringify(g()).match(/281968|832210/));
  g=since(); click(d.getElementById("availHdr")); await wait(300);
  check("the availability header button sends screen_open 'My Availability'", has(g(),"screen_open","My Availability"));
  // search: the results box is delegated -- put a hospital hit in it (as renderGlobal would) and open it;
  // the event must carry the kind of result, never the words typed or the hospital's name
  g=since(); d.getElementById("search").value="Memorial";
  d.getElementById("sresults").innerHTML='<div class="sr-item" data-t="h" data-q="Memorial">Memorial Hermann</div>';
  click(d.querySelector("#sresults .sr-item")); await wait(300);
  const sev=g().find(e=>e[1]==="action_tap"&&e[2].item_name==="Search");
  check("opening a search result sends action_tap 'Search' with result_kind=hospital and NOT the words typed", !!sev && sev[2].result_kind==="hospital" && pv(g(),"/action/search") && JSON.stringify(g()).indexOf("Memorial")<0);
  // and the Call Notes check, isolated from the Quick Actions tap that precedes it
  g=since(); w.eval("0"); click(d.getElementById("qActions")); const afterQ=events.length; click(d.getElementById("qNotes")); await wait(300);
  const notesOnly=events.slice(afterQ);
  check("Call Notes: exactly two events go out on open (screen_open + page view), nothing about the notes", notesOnly.length===2 && has(notesOnly,"screen_open","Call Notes") && pv(notesOnly,"/screen/call-notes"));
  check("no page errors", errs.length===0 || (console.log(errs),false));
  console.log(pass+" passed, "+fail+" failed"); process.exit(fail?1:0);
})();
