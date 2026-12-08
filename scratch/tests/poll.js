// Polls (1.24.2, 1.25.0: remove my vote, end time): after voting, the pop-up used to reopen on the choices whenever "Members see poll results"
// was off, so it looked as if Submit had done nothing. It must stay closed and say the vote is saved.
const ROOT=process.env.HOH_ROOT||require("path").join(__dirname,"..","..");
const fs=require("fs"); const {JSDOM}=require("jsdom");
const html=fs.readFileSync(process.env.HOH_INDEX||ROOT+"/index.html","utf8");
const ORIGIN="https://houstonhatzalahapp.org", SB="https://gcvbohdarppaolqhdnri.supabase.co";
let pass=0, fail=0; const check=(l,ok)=>{ console.log((ok?"  PASS ":"  FAIL ")+l); ok?pass++:fail++; };
const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
const secBtn=(d,name)=>[...d.querySelectorAll("#admScreen button, #admScreen .adm-nav *, #admScreen [data-k]")].find(b=>b.textContent.trim().replace(/\s+\d+$/,"")===name);
const json=(x,st)=>new Response(JSON.stringify(x),{status:st||200,headers:{"Content-Type":"application/json"}});
async function boot(ann, o){ o=o||{};
  const errs=[], rpc=[], writes=[]; const reads=[], tallies=[]; const clock={skew:o.skew||0};
  const rows={ settings:[{id:1,setting:"Org Name",value:"HoH"}], tiles:[{id:1,label:"Members Directory",type:"directory",active:"X",order_col:1},{id:2,label:"Admin",type:"admin",active:"X",order_col:2}],
    roster:[{id:1,unit:"H-24",first_name:"Joseph",last_name:"Eber",email:"t@houstonhatzalah.org",active:"X",admin:o.admin?"X":""}],
    announcements:[Object.assign({id:7,order_col:1,kind:"poll",title:"New Hatzalah jackets: pick your size",body:"Pick your size.",target:"",audience:"everyone",options:"S\nM\nL\nXL",show_results:"",anonymous:"",show_until:"",show_until_time:"",active:"X",notify:""},ann)],
    certifications:[],cert_docs:[],push_subs:[] };
  const dom=new JSDOM(html,{runScripts:"dangerously",pretendToBeVisual:true,url:ORIGIN+"/",beforeParse(w){
    const RD=w.Date; clock.w=w; clock.RD=RD;
    w.Date=class extends RD{ constructor(...a){ if(a.length) super(...a); else super(RD.now()+clock.skew); } static now(){ return RD.now()+clock.skew; } };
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
      if(fn==="announcement_respond"||fn==="announcement_change_vote"||fn==="announcement_remove_vote"){ const b=JSON.parse(q.body||"{}"); rpc.push(Object.assign({fn},b));
        if(o.failSave) return Promise.resolve(json({ok:false,error:"Poll is closed."}));
        if(fn==="announcement_remove_vote"){ if(o.failRemove) return Promise.resolve(json({ok:false,error:"You can only remove your own vote"}));
          const ix=reads.findIndex(r=>r.ann_id===b.p_ann_id&&r.unit===b.p_unit); if(ix<0) return Promise.resolve(json({ok:false,error:"You have not voted in this poll"}));
          reads.splice(ix,1); if(b.p_choice){ const t=tallies.findIndex(t=>t.choice===b.p_choice); if(t>-1) tallies.splice(t,1); } return Promise.resolve(json({ok:true,removed:1})); }
        if(fn==="announcement_respond"){ const mine=reads.find(r=>r.ann_id===b.p_ann_id&&r.unit===b.p_unit);
          const ch=ann.anonymous?"":b.p_choice; if(mine){ mine.action=b.p_action; mine.choice=ch; } else reads.push({id:reads.length+1,ann_id:b.p_ann_id,unit:b.p_unit,action:b.p_action,choice:ch});
          if(ann.anonymous) tallies.push({ann_id:b.p_ann_id,choice:b.p_choice,votes:1}); }
        else { tallies.forEach(t=>{ if(t.choice===b.p_old) t.choice=b.p_new; }); }
        return Promise.resolve(json({ok:true})); }
      if(fn) return Promise.resolve(json({}));
      if(q.method && q.method!=="GET"){ writes.push({method:q.method,path:u,body:q.body}); return Promise.resolve(json([])); }
      if(u.indexOf(SB+"/auth/")===0) return Promise.resolve(json({error:"x"}));
      const m=u.match(/\/rest\/v1\/([a-z_]+)\?/);
      if(m){ if(m[1]==="announcement_reads") return Promise.resolve(json(reads)); if(m[1]==="poll_tallies") return Promise.resolve(json(tallies)); return Promise.resolve(json(rows[m[1]]||[])); }
      return Promise.resolve(new Response("ok",{status:200})); };
    w.onerror=(m,s,l,c,e)=>errs.push(String(e&&e.stack||m).split("\n")[0]);
  }});
  const w=dom.window, d=w.document; await wait(3300);
  const $=(id)=>d.getElementById(id); const click=(el)=>el.dispatchEvent(new w.MouseEvent("click",{bubbles:true,cancelable:true}));
  return { w,d,$,click,rpc,errs,writes,clock,
    unvote:()=>$("nxUnvote"), unvoteShown:()=>!$("nxUnvote").classList.contains("hidden"), ends:()=>$("nxEnds").textContent,
    localVote:()=>w.localStorage.getItem("hoh_anonvote_7"),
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

  // 5. remove my vote, named poll
  a=await boot({});
  a.click(a.card()); await wait(100);
  check("Remove my vote is not offered before you have voted", !a.unvoteShown());
  a.pick("L"); await wait(30); a.click(a.$("nxGo")); await wait(700);
  a.click(a.card()); await wait(100);
  check("after voting, reopening offers Remove my vote", a.unvoteShown() && a.unvote().textContent==="Remove my vote");
  a.click(a.unvote()); await wait(50);
  check("the first tap only asks you to tap again; nothing is sent", /Tap again/.test(a.unvote().textContent) && a.rpc.length===1 && a.shown());
  a.click(a.unvote()); await wait(700);
  const rm=a.rpc[a.rpc.length-1];
  check("the second tap removes the vote on the server (your unit, this poll)", a.rpc.length===2 && rm.fn==="announcement_remove_vote" && rm.p_unit==="H-24" && rm.p_ann_id===7 && rm.p_choice==="");
  check("the pop-up closes and says the vote was removed", !a.shown() && /vote was removed/i.test(a.toast()));
  check("the home card is back to Tap to vote", /Tap to vote/.test(a.cardSub()));
  a.click(a.card()); await wait(100);
  check("reopening shows a fresh poll: nothing picked, Submit, no Remove link", a.picked().length===0 && a.$("nxGo").textContent==="Submit" && !a.unvoteShown());
  a.pick("M"); await wait(30); a.click(a.$("nxGo")); await wait(700);
  check("and you can vote again afterwards", a.rpc.length===3 && a.rpc[2].fn==="announcement_respond" && a.rpc[2].p_choice==="M" && /You voted/.test(a.cardSub()));
  check("no page errors (remove vote)", a.errs.length===0); a.errs.slice(0,3).forEach(e=>console.log("   !",e)); a.close();

  // 6. remove my vote with results showing
  a=await boot({show_results:"X"});
  a.click(a.card()); await wait(100); a.pick("M"); await wait(30); a.click(a.$("nxGo")); await wait(800);
  check("on the results view the Remove my vote link is there too", a.shown() && a.unvoteShown());
  a.click(a.unvote()); await wait(30); a.click(a.unvote()); await wait(700);
  check("removing from the results view works and closes it", a.rpc[a.rpc.length-1].fn==="announcement_remove_vote" && !a.shown() && /Tap to vote/.test(a.cardSub())); a.close();

  // 7. anonymous: only the phone knows the choice, so it sends it
  a=await boot({anonymous:"X"});
  a.click(a.card()); await wait(100); a.pick("S"); await wait(30); a.click(a.$("nxGo")); await wait(800);
  a.click(a.card()); await wait(100);
  check("anonymous: this phone voted, so it offers Remove my vote", a.unvoteShown() && a.localVote()==="S");
  a.click(a.unvote()); await wait(30); a.click(a.unvote()); await wait(800);
  const ra=a.rpc[a.rpc.length-1];
  check("anonymous: removal tells the server which count to lower (S) and forgets it on the phone", ra.fn==="announcement_remove_vote" && ra.p_choice==="S" && !a.localVote() && !a.shown() && /Tap to vote/.test(a.cardSub()));
  a.close();

  // 8. the server refuses
  a=await boot({}, {failRemove:true});
  a.click(a.card()); await wait(100); a.pick("L"); await wait(30); a.click(a.$("nxGo")); await wait(700);
  a.click(a.card()); await wait(100); a.click(a.unvote()); await wait(30); a.click(a.unvote()); await wait(600);
  check("if the server refuses, it stays open, says why, and the vote stands", a.shown() && /only remove your own/.test(a.$("nxErr").textContent) && a.unvote().textContent==="Remove my vote" && /You voted|Save my vote/.test(a.cardSub()+a.$("nxGo").textContent));
  a.close();

  // 9. end time
  const us=(d)=>(d.getMonth()+1)+"/"+d.getDate()+"/"+d.getFullYear(), hm=(d)=>("0"+d.getHours()).slice(-2)+":"+("0"+d.getMinutes()).slice(-2);
  const now=new Date(); const later=new Date(now.getTime()+2*3600e3); later.setSeconds(0,0);
  a=await boot({show_until:us(later),show_until_time:hm(later)});
  check("a poll with an end time two hours away is showing", !!a.card());
  a.click(a.card()); await wait(100);
  check("the pop-up says when it closes, with the time ("+a.ends()+")", /^Closes .* at \d{1,2}:\d{2}/.test(a.ends()));
  a.pick("L"); await wait(30);
  a.clock.skew=3*3600e3;                     // three hours pass with the pop-up open
  a.click(a.$("nxGo")); await wait(400);
  check("a vote after the end time is refused: This poll has closed, nothing sent", /poll has closed/.test(a.$("nxErr").textContent) && a.rpc.length===0);
  a.close();
  a=await boot({show_until:us(later),show_until_time:hm(later)},{skew:3*3600e3});
  check("once the end time has passed the poll is gone from the home screen", !a.card()); a.close();
  a=await boot({show_until:us(later),show_until_time:hm(later)},{skew:later.getTime()-Date.now()-6500});   // the page takes ~3 s to start
  check("a few seconds before the end time it is still there", !!a.card());
  await wait(5200);
  check("and an app left open drops it at the end time, without a reload", !a.card()); a.close();
  const today=new Date();
  a=await boot({show_until:us(today),show_until_time:""});
  a.click(a.card()); await wait(100);
  check("a date with no time still runs to the end of that day ("+a.ends()+")", !!a.card() && /^Closes at the end of /.test(a.ends())); a.close();
  const yest=new Date(Date.now()-864e5);
  a=await boot({show_until:us(yest),show_until_time:"23:59"});
  check("yesterday's date is closed whatever the time", !a.card()); a.close();
  a=await boot({show_until:"",show_until_time:"08:00"});
  check("a time with no date never closes it", !!a.card()); a.close();

  // 10. the admin form
  a=await boot({show_until:us(later),show_until_time:"17:30"},{admin:true});
  a.click([...a.d.querySelectorAll("#grid .tile")].find(t=>/Admin/.test(t.textContent))); await wait(600);
  a.click(secBtn(a.d,"Announcements")); await wait(600);
  const dt=a.d.querySelector('#admGenPane input[data-h="Show Until"]'), tm=a.d.querySelector('#admGenPane input[data-h="Show Until Time"]');
  check("Admin, Announcements: an End time box sits beside the Show until date, showing 17:30", !!dt && dt.type==="date" && !!tm && tm.type==="time" && tm.value==="17:30");
  tm.value="09:15"; tm.dispatchEvent(new a.w.Event("input",{bubbles:true})); tm.dispatchEvent(new a.w.Event("change",{bubbles:true})); await wait(100);
  a.click(a.$("admGenSave")); await wait(1500);
  const sv=a.writes.filter(x=>/\/announcements/.test(x.path)).map(x=>x.body||"").join(" ");
  check("saving sends the new time to the database as show_until_time 09:15", /"show_until_time":"09:15"/.test(sv));
  check("no page errors (admin)", a.errs.length===0); a.errs.slice(0,3).forEach(e=>console.log("   !",e)); a.close();
  console.log("  ("+pass+" passed, "+fail+" failed)"); process.exit(fail?1:0);
})();
