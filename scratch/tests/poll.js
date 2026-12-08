// Polls (1.24.2): after voting, the pop-up used to reopen on the choices whenever "Members see poll results"
// was off, so it looked as if Submit had done nothing. It must stay closed and say the vote is saved.
const ROOT=process.env.HOH_ROOT||require("path").join(__dirname,"..","..");
const fs=require("fs"); const {JSDOM}=require("jsdom");
const html=fs.readFileSync(process.env.HOH_INDEX||ROOT+"/index.html","utf8");
const ORIGIN="https://houstonhatzalahapp.org", SB="https://gcvbohdarppaolqhdnri.supabase.co";
let pass=0, fail=0; const check=(l,ok)=>{ console.log((ok?"  PASS ":"  FAIL ")+l); ok?pass++:fail++; };
const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
const json=(x,st)=>new Response(JSON.stringify(x),{status:st||200,headers:{"Content-Type":"application/json"}});
async function boot(ann, o){ o=o||{};
  const errs=[], rpc=[]; const reads=[], tallies=[];
  const rows={ settings:[{id:1,setting:"Org Name",value:"HoH"}], tiles:[{id:1,label:"Members Directory",type:"directory",active:"X",order_col:1}],
    roster:[{id:1,unit:"H-24",first_name:"Joseph",last_name:"Eber",email:"t@houstonhatzalah.org",active:"X"}],
    announcements:[Object.assign({id:7,order_col:1,kind:"poll",title:"New Hatzalah jackets: pick your size",body:"Pick your size.",target:"",audience:"everyone",options:"S\nM\nL\nXL",show_results:"",anonymous:"",show_until:"",active:"X",notify:""},ann)],
    certifications:[],cert_docs:[],push_subs:[] };
  const dom=new JSDOM(html,{runScripts:"dangerously",pretendToBeVisual:true,url:ORIGIN+"/",beforeParse(w){
    w.matchMedia=()=>({matches:false,addListener(){},removeListener(){},addEventListener(){},removeEventListener(){}});
    w.scrollTo=()=>{}; w.Response=Response; w.HTMLElement.prototype.scrollIntoView=function(){};
    w.navigator.serviceWorker={register:()=>Promise.resolve({addEventListener(){},update:()=>Promise.resolve()}),addEventListener(){},ready:new Promise(()=>{}),controller:null};
    w.localStorage.setItem("hoh_member_v1",JSON.stringify({email:"t@houstonhatzalah.org",unit:"H-24"}));
    w.localStorage.setItem("hoh_sbauth_v1",JSON.stringify({token:"tok",refresh:"ref",exp:Date.now()+3600e3,email:"t@houstonhatzalah.org",sub:"u1"}));
    w.localStorage.setItem("hoh_push_asked","1");
    w.caches={keys:()=>Promise.resolve([]),open:()=>Promise.resolve({keys:()=>Promise.resolve([]),match:()=>Promise.resolve(undefined),put:()=>Promise.resolve()})};
    w.URL.createObjectURL=()=>"blob:x"; w.URL.revokeObjectURL=()=>{};
    w.fetch=(u,q)=>{ u=typeof u==="string"?u:u.url; q=q||{};
      const fn=(u.match(/\/rest\/v1\/rpc\/([a-z_]+)/)||[])[1];
      if(fn==="announcement_respond"||fn==="announcement_change_vote"){ const b=JSON.parse(q.body||"{}"); rpc.push(Object.assign({fn},b));
        if(o.failSave) return Promise.resolve(json({ok:false,error:"Poll is closed."}));
        if(fn==="announcement_respond"){ const mine=reads.find(r=>r.ann_id===b.p_ann_id&&r.unit===b.p_unit);
          const ch=ann.anonymous?"":b.p_choice; if(mine){ mine.action=b.p_action; mine.choice=ch; } else reads.push({id:reads.length+1,ann_id:b.p_ann_id,unit:b.p_unit,action:b.p_action,choice:ch});
          if(ann.anonymous) tallies.push({ann_id:b.p_ann_id,choice:b.p_choice,votes:1}); }
        else { tallies.forEach(t=>{ if(t.choice===b.p_old) t.choice=b.p_new; }); }
        return Promise.resolve(json({ok:true})); }
      if(fn) return Promise.resolve(json({}));
      if(q.method && q.method!=="GET") return Promise.resolve(json([]));
      if(u.indexOf(SB+"/auth/")===0) return Promise.resolve(json({error:"x"}));
      const m=u.match(/\/rest\/v1\/([a-z_]+)\?/);
      if(m){ if(m[1]==="announcement_reads") return Promise.resolve(json(reads)); if(m[1]==="poll_tallies") return Promise.resolve(json(tallies)); return Promise.resolve(json(rows[m[1]]||[])); }
      return Promise.resolve(new Response("ok",{status:200})); };
    w.onerror=(m,s,l,c,e)=>errs.push(String(e&&e.stack||m).split("\n")[0]);
  }});
  const w=dom.window, d=w.document; await wait(3300);
  const $=(id)=>d.getElementById(id); const click=(el)=>el.dispatchEvent(new w.MouseEvent("click",{bubbles:true,cancelable:true}));
  return { w,d,$,click,rpc,errs,
    open:()=>d.querySelector("#noticeStack .cert-banner.poll").classList.contains("hidden")===false, 
    card:()=>d.querySelector("#noticeStack .cert-banner.poll"),
    cardSub:()=>(d.querySelector("#noticeStack .cert-banner.poll .cb-t span")||{}).textContent||"",
    shown:()=>!$("nxModal").classList.contains("hidden"),
    pick:(t)=>click([...d.querySelectorAll("#nxExtra .nx-opt")].find(x=>x.getAttribute("data-opt")===t)),
    picked:()=>([...d.querySelectorAll("#nxExtra .nx-opt.on")].map(x=>x.getAttribute("data-opt"))),
    toast:()=>$("toast").textContent, close:()=>w.close() };
}
(async()=>{
  // 1. the jacket poll as Joseph set it: named votes, results hidden from members
  let a=await boot({});
  check("the poll shows on the home screen as Tap to vote", !!a.card() && /Tap to vote/.test(a.cardSub()));
  a.click(a.card()); await wait(100);
  check("tapping it opens the pop-up with the sizes and Submit (greyed until one is picked)", a.shown() && a.d.querySelectorAll("#nxExtra .nx-opt").length===4 && a.$("nxGo").textContent==="Submit" && a.$("nxGo").disabled);
  a.pick("L"); await wait(30); a.click(a.$("nxGo")); await wait(700);
  check("Submit saves the vote (L) to the server once", a.rpc.length===1 && a.rpc[0].fn==="announcement_respond" && a.rpc[0].p_choice==="L" && a.rpc[0].p_action==="voted" && a.rpc[0].p_unit==="H-24");
  check("the pop-up closes and STAYS closed (it used to reopen on the choices)", !a.shown());
  check("a message says the vote is saved", /vote is saved/i.test(a.toast()));
  check("the home card now says You voted, tap to change it (not 'see the results')", /You voted/.test(a.cardSub()) && /change it/.test(a.cardSub()) && !/results/.test(a.cardSub()));
  a.click(a.card()); await wait(100);
  check("reopening shows the sizes with L already picked and Save my vote", a.shown() && a.picked().join()==="L" && a.$("nxGo").textContent==="Save my vote" && !a.d.querySelector("#nxExtra .nx-res"));
  a.pick("XL"); await wait(30); a.click(a.$("nxGo")); await wait(700);
  check("changing to XL saves and the pop-up stays closed again", a.rpc.length===2 && a.rpc[1].p_choice==="XL" && !a.shown());
  a.click(a.card()); await wait(100);
  check("the change stuck (XL picked)", a.picked().join()==="XL"); a.click(a.$("nxLater")); await wait(50);
  check("Later closes it without saving", !a.shown() && a.rpc.length===2);
  check("no page errors", a.errs.length===0); a.errs.slice(0,3).forEach(e=>console.log("   !",e)); a.close();

  // 2. results visible to members: coming back with the results is right, and must still happen
  a=await boot({show_results:"X"});
  a.click(a.card()); await wait(100); a.pick("M"); await wait(30); a.click(a.$("nxGo")); await wait(800);
  check("with results on, the pop-up comes back showing the results and your vote", a.shown() && a.d.querySelectorAll("#nxExtra .nx-res").length===4 && /your vote/.test(a.$("nxExtra").textContent) && a.$("nxGo").textContent==="Change my vote");
  check("and the home card says tap to see the results", /see the results/.test(a.cardSub()));
  a.click(a.$("nxLater")); await wait(50); check("Close shuts it", !a.shown()); a.close();

  // 3. anonymous poll, results hidden
  a=await boot({anonymous:"X"});
  a.click(a.card()); await wait(100); a.pick("S"); await wait(30); a.click(a.$("nxGo")); await wait(800);
  check("anonymous: the vote saves and the pop-up stays closed", a.rpc.length===1 && a.rpc[0].p_choice==="S" && !a.shown() && /vote is saved/i.test(a.toast()));
  a.click(a.card()); await wait(100); a.pick("M"); await wait(30); a.click(a.$("nxGo")); await wait(800);
  check("anonymous: changing the vote moves it (S to M) and stays closed", a.rpc.length===2 && a.rpc[1].fn==="announcement_change_vote" && a.rpc[1].p_old==="S" && a.rpc[1].p_new==="M" && !a.shown());
  a.close();

  // 4. the save fails
  a=await boot({}, {failSave:true});
  a.click(a.card()); await wait(100); a.pick("L"); await wait(30); a.click(a.$("nxGo")); await wait(600);
  check("if the save fails the pop-up stays open and shows why", a.shown() && /Poll is closed/.test(a.$("nxErr").textContent) && !/vote is saved/i.test(a.toast()));
  a.close();
  console.log("  ("+pass+" passed, "+fail+" failed)"); process.exit(fail?1:0);
})();
