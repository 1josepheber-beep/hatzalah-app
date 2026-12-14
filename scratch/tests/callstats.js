// Call statistics (1.16.0): the import parser + name matching, the member's My Standing
// with real counts and history, and Admin → Call stats. Reuses the jump bag harness boot.
const ROOT=process.env.HOH_ROOT||require("path").join(__dirname,"..","..");
const fs=require("fs"); const {JSDOM}=require("jsdom");
const html=fs.readFileSync(ROOT+"/index.html","utf8");
const ORIGIN="https://houstonhatzalahapp.org", SB="https://gcvbohdarppaolqhdnri.supabase.co";
let pass=0, fail=0; const check=(l,ok)=>{ console.log((ok?"  PASS ":"  FAIL ")+l); ok?pass++:fail++; };
const ITEMS=[{id:1,order_col:1,pouch:"Main compartment",name:"Gloves (box)",qty:"1",expires:"",active:"X"}];
const jb=fs.readFileSync(__dirname+"/jumpbag.js","utf8"); eval(jb.slice(jb.indexOf("function boot(o){"), jb.indexOf("const wait=")));
const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
const click=(w,el)=>el.dispatchEvent(new w.MouseEvent("click",{bubbles:true}));
const secBtn=(d,label)=>[...d.querySelectorAll("#admSecs .adm-secit")].find(x=>x.getAttribute("data-label")===label);
const q=(d)=>{ const n=new Date(); return n.getFullYear()+"-Q"+(Math.floor(n.getMonth()/3)+1); };
const prevQ=(p,k)=>{ const m=/^(\d{4})-Q(\d)$/.exec(p); let i=+m[1]*4+(+m[2]-1)-k; return Math.floor(i/4)+"-Q"+((i%4)+1); };
const cur=q(), p1=prevQ(cur,1), p2=prevQ(cur,2);

(async()=>{
  // ===== 1. member: My Standing with real numbers
  const stats=[
    {id:1,unit:"H-24",crew_name:"JOSEPH EBER",period:cur,total:17,lead:3,driver:7,other:7,unknown:0,source:"eso",updated_at:"2026-11-22T17:00:00Z"},
    {id:2,unit:"H-24",crew_name:"JOSEPH EBER",period:p1,total:36,lead:6,driver:14,other:14,unknown:2,source:"eso",updated_at:"2026-11-22T17:00:00Z"},
    {id:3,unit:"H-24",crew_name:"JOSEPH EBER",period:p2,total:12,lead:5,driver:4,other:3,unknown:0,source:"eso",updated_at:"2026-11-22T17:00:00Z"},
    {id:4,unit:"H-22",crew_name:"JOSEPH FRIED",period:cur,total:4,lead:1,driver:1,other:2,unknown:0,source:"eso",updated_at:"2026-11-22T17:00:00Z"}];
  let a=boot({}); a.rows.roster[0].status="Primary"; a.rows.call_stats=stats.map(s=>Object.assign({},s)); a.rows.call_stats_names=[]; await wait(3200);
  click(a.w,a.d.getElementById("rstatus")); await wait(500);
  let sb=a.d.getElementById("standBody");
  if(!/calls this quarter/.test(sb.textContent)) console.log("   standBody:", sb.textContent.replace(/\s+/g," ").slice(0,300));
  check("My Standing shows this quarter's real count with the Lead / Driver / Other split", /17 calls this quarter/.test(sb.textContent) && /3\s*Lead/.test(sb.querySelector(".stand-roles").textContent.replace(/\s+/g," ")) && /7\s*Driver/.test(sb.querySelector(".stand-roles").textContent.replace(/\s+/g," ")));
  check("…measured against the Primary minimum (15): '2 above'", /2 above/.test(sb.textContent) && /min 15 for Primary/.test(sb.textContent));
  check("previous quarters listed with their counts, under-minimum ones in red", sb.querySelectorAll(".stand-histrow:not(.head)").length===2 && /36/.test(sb.querySelectorAll(".stand-histrow:not(.head)")[0].textContent) && sb.querySelectorAll(".stand-histrow:not(.head)")[1].querySelector(".low"));
  check("the footer says where the numbers come from and when", /Counts come from ESO records/.test(sb.textContent) && /updated Nov 22, 2026/.test(sb.textContent));
  check("no 'Coming soon' / example wording any more", !/Coming soon|not real yet|Example only/.test(sb.textContent));
  // under the minimum
  a=boot({}); a.rows.roster[0].status="Primary"; a.rows.call_stats=[Object.assign({},stats[0],{total:9,lead:2,driver:3,other:4})]; a.rows.call_stats_names=[]; await wait(3200);
  click(a.w,a.d.getElementById("rstatus")); await wait(500); sb=a.d.getElementById("standBody");
  check("under the minimum: '6 more needed' and the card is flagged", /6 more/.test(sb.textContent) && !!sb.querySelector(".stand-card.under"));
  // nothing on record
  a=boot({}); a.rows.roster[0].status="Primary"; a.rows.call_stats=[]; a.rows.call_stats_names=[]; await wait(3200);
  click(a.w,a.d.getElementById("rstatus")); await wait(500); sb=a.d.getElementById("standBody");
  check("no rows at all: a plain 'No data yet' screen with the tiers, no made-up numbers", /No data yet/.test(sb.textContent) && !/calls this quarter/.test(sb.textContent) && /15\+ calls/.test(sb.textContent));
  // Medical Control (Doc): calls shown for the record, never a minimum
  a=boot({}); a.rows.roster[0].status="Primary"; a.rows.roster[0].type="Medical Control"; a.rows.roster[0].unit="MD-1"; a.rows.call_stats=[Object.assign({},stats[0],{unit:"MD-1",total:2,lead:0,driver:0,other:2})]; a.rows.call_stats_names=[];
  a.w.localStorage.setItem("hoh_member_v1",JSON.stringify({email:"t@houstonhatzalah.org",unit:"MD-1"})); await wait(3200);
  click(a.w,a.d.getElementById("rstatus")); await wait(500); sb=a.d.getElementById("standBody");
  check("Medical Control: calls listed, 'no call minimum', no bar, no 'more needed'", /2 calls this quarter/.test(sb.textContent) && /Medical Control has no call minimum/.test(sb.textContent) && !sb.querySelector(".stand-bar") && !/more needed|min 15/.test(sb.textContent));
  check("no page errors (member)", a.errs.length===0); a.errs.slice(0,3).forEach(e=>console.log("   !",e));

  // ===== 2. the parser and the name matching (through the page's own functions)
  const b=boot({admin:true}); b.rows.roster[0].status="Primary"; b.rows.roster[1].status="Primary"; b.rows.call_stats=stats.map(s=>Object.assign({},s)); b.rows.call_stats_names=[];
  b.rows.roster.push({id:9,unit:"H-42",first_name:"Israel",last_name:"Leibowitz",email:"i@x.org",active:"X",type:"Responder",status:"Primary"},
    {id:10,unit:"D-230",first_name:"Yitzchak",last_name:"Abramovitz",email:"ya@x.org",active:"No",type:"Dispatcher"},
    {id:11,unit:"H-44",first_name:"Yitzchak",last_name:"Abramovitz",email:"yb@x.org",active:"X",type:"Responder",status:"Backup"},
    {id:12,unit:"H-38",first_name:"Naftali",last_name:"Kraus",email:"nk@x.org",active:"No",type:"Responder"},
    {id:13,unit:"MD-1",first_name:"Lars",last_name:"Thestrup",email:"lt@x.org",active:"X",type:"Medical Control",status:"Primary"});
  b.rows.call_stats.push({id:5,unit:"MD-1",crew_name:"LARS THESTRUP, MD",period:cur,total:1,lead:0,driver:0,other:1,unknown:0,source:"eso",updated_at:"2026-11-22T17:00:00Z"});
  await wait(3200);
  const w=b.w.HOH_TEST;
  console.log("   match:", ["JOSEPH EBER","Yisroel Leibowitz","NAFTALI KRAUSS","Yitzchak Abramovitz","ELIMELECH (ELI) FRIED","Joseph Eber, MD","TECHSUPPORT ESO"].map(n=>n+"="+w.csMatchUnit(n)).join(" "));
  check("names: exact, Yisroel/Israel by unique last name, Krauss/Kraus, the active responder over the inactive dispatcher, '(Eli)' and ', MD' ignored",
    w.csMatchUnit("JOSEPH EBER")==="H-24" && w.csMatchUnit("Yisroel Leibowitz")==="H-42" && w.csMatchUnit("NAFTALI KRAUSS")==="H-38" && w.csMatchUnit("Yitzchak Abramovitz")==="H-44" && w.csMatchUnit("ELIMELECH (ELI) FRIED")==="H-22" && w.csMatchUnit("Joseph Eber, MD")==="H-24" && w.csMatchUnit("TECHSUPPORT ESO")==="");
  const csv="Crew Full Name,ESO Record Created Date,Crew Standard Role,Incident Number\n"+
    "JOSEPH EBER,10/02/2026,Lead,26-0001\nJOSEPH EBER,10/02/2026,Lead,26-0001\nJOSEPH EBER,10/05/2026,Driver,26-0002\nJOSEPH EBER,11/01/2026,Other,26-0003\nJoseph Eber,11/02/2026,,26-0004\n"+
    "Yisroel Leibowitz,10/09/2026,Driver,26-0005\nTECHSUPPORT ESO,10/09/2026,Other,26-0006\n"+
    "JOSEPH EBER,09/28/2026,Lead,26-0000\n";
  const P=w.csParse(csv);
  const je=P.rows.find(r=>r.crew_name==="JOSEPH EBER"&&r.period==="2026-Q4");
  check("parser: one row per crew member per quarter, the same incident counted once, roles split, blank role = unknown, name spelling kept apart  "+JSON.stringify(je), !!je && je.total===3 && je.lead===1 && je.driver===1 && je.other===1 && P.rows.some(r=>r.crew_name==="Joseph Eber"&&r.unknown===1));
  check("parser: a file that starts mid-quarter leaves that quarter alone and says so", !P.rows.some(r=>r.period==="2026-Q3") && P.warnings.some(x=>/Q3 2026 is only partly covered/.test(x)));
  check("parser: units filled from the roster, unknown names reported, last-name-only matches flagged for a look", P.rows.find(r=>r.crew_name==="Yisroel Leibowitz").unit==="H-42" && P.unmatched.join()==="TECHSUPPORT ESO" && P.loose.length===1 && /Yisroel Leibowitz → Leibowitz, Israel \(H-42\)/.test(P.loose[0]));
  const pre=w.csParse("Crew Full Name\tQuarter\tRole\tCalls\nJOSEPH EBER\t2026-Q3\tLead\t6\nJOSEPH EBER\tQ3 2026\tDriver\t14\nJOSEPH EBER\t2026-Q3\tOther\t16");
  check("parser: a pre-counted tab-separated list with a Quarter column (both spellings)", pre.rows.length===1 && pre.rows[0].period==="2026-Q3" && pre.rows[0].total===36 && pre.rows[0].driver===14 && pre.format==="counts");
  check("parser: a useless paste gets a plain error", /header row/.test(w.csParse("hello").error) && /crew name column/.test(w.csParse("a,b\n1,2").error));

  // ===== 3. admin: Call stats section, import, link a name
  click(b.w,[...b.d.querySelectorAll("#grid .tile")].find(t=>/Admin/.test(t.textContent))); await wait(600);
  check("admin has a 'Call stats' section under People", !!secBtn(b.d,"Call stats"));
  click(b.w,secBtn(b.d,"Call stats")); await wait(500);
  const pane=b.d.getElementById("admGenPane");
  const mainTable=()=>pane.querySelector(".cs-table:not(.plain)");
  const rowsTxt=[...mainTable().querySelectorAll(".cs-row:not(.head)")].map(r=>[...r.children].map(c=>c.textContent.replace(/\s+/g," ").trim()).join(" | "));
  check("the table lists active responders for this quarter, most calls first, with Lead/Driver/Other  ("+rowsTxt.slice(0,2).join(" | ")+")", /^Eber, Joseph/.test(rowsTxt[0]) && /\| 17 \| 3 \| 7 \| 7$/.test(rowsTxt[0]) && rowsTxt.some(t=>/^Fried, Joseph/.test(t) && /\| 4 \| 1 \| 1 \| 2$/.test(t)));
  check("Medical Control (MD-1) is not in the standings table at all", !rowsTxt.some(t=>/Thestrup/.test(t)));
  check("the under-minimum count in the header and red numbers for those under", /under minimum/.test(pane.querySelector(".adm-mh .u").textContent) && !!pane.querySelector(".cs-row .low"));
  click(b.w,[...pane.querySelectorAll('[data-csu]')].find(x=>x.getAttribute("data-csu")==="H-24")); await wait(200);
  check("tapping a member shows their quarter history", /Eber, Joseph/.test(pane.querySelector("h3").textContent) && pane.querySelectorAll(".cs-table.plain .cs-row:not(.head)").length===3 && /All time/.test(pane.textContent) && /65/.test(pane.textContent));
  click(b.w,pane.querySelector("#csBackLink")); await wait(100);
  click(b.w,pane.querySelector("#csImportBtn")); await wait(200);
  check("Import screen with a paste box and a source picker", !!pane.querySelector("#csPaste") && !!pane.querySelector("#csSource"));
  pane.querySelector("#csPaste").value=csv; click(b.w,pane.querySelector("#csParseBtn")); await wait(200);
  check("Check the data: a preview with counts, the partial-quarter warning, the loose match and the unmatched name", /responder-quarters/.test(pane.querySelector(".cs-preview").textContent) && /partly covered/.test(pane.querySelector(".cs-preview").textContent) && /please check: Yisroel Leibowitz/.test(pane.querySelector(".cs-preview").textContent) && /TECHSUPPORT ESO/.test(pane.querySelector(".cs-preview").textContent));
  b.writes.length=0; click(b.w,pane.querySelector("#csApplyBtn")); await wait(400);
  const up=b.writes.find(x=>/^call_stats\?on_conflict=crew_name,period,source/.test(x.path)); console.log("   writes:", b.writes.map(x=>x.method+" "+x.path+" "+(x.body&&x.body.length)).join(" ; "));
  const ln=b.writes.find(x=>/^call_stats_names\?on_conflict/.test(x.path));
  check("Import upserts the rows (unit filled, source eso) and saves the new name links", !!up && up.body.length===4 && up.body.every(r=>r.source==="eso"&&r.period==="2026-Q4") && up.body.find(r=>r.crew_name==="Yisroel Leibowitz").unit==="H-42" && /merge-duplicates/.test(up.prefer||"") && !!ln && ln.body.some(x=>x.crew_name==="Yisroel Leibowitz"&&x.unit==="H-42"));
  // an unlinked name in the stored data can be linked from the import screen
  b.rows.call_stats.push({id:9,unit:"",crew_name:"MOSHE K",period:cur,total:5,lead:1,driver:2,other:2,unknown:0,source:"eso",updated_at:"2026-11-22T17:00:00Z"});
  click(b.w,secBtn(b.d,"Call stats")); await wait(400);
  check("the table warns about names not linked to a member", /not linked to a member: MOSHE K/.test(pane.textContent));
  click(b.w,pane.querySelector("#csFixNames")); await wait(200);
  const sel=pane.querySelector('[data-cslink="MOSHE K"]'); check("…and the import screen offers a member picker for it", !!sel);
  b.writes.length=0; sel.value="H-22"; sel.dispatchEvent(new b.w.Event("change",{bubbles:true})); await wait(400);
  check("picking a member saves the link and moves that name's rows to the member", b.writes.some(x=>/^call_stats_names/.test(x.path) && x.body[0].unit==="H-22") && b.writes.some(x=>x.method==="PATCH" && /^call_stats\?crew_name=eq\.MOSHE%20K/.test(x.path) && x.body.unit==="H-22"));
  // ===== 4. clearance: a member can only be set Primary once an admin has cleared them
  click(b.w,[...b.d.querySelectorAll("#admSecs .adm-secit")].find(x=>x.getAttribute("data-label")==="Members")); await wait(500);
  click(b.w,b.d.querySelector('#admList .adm-row[data-u="H-30"]')||b.d.querySelectorAll("#admList .adm-row")[2]); await wait(400);
  const clr=b.d.getElementById("adClr"), stSel=b.d.getElementById("adSt");
  check("the member form has a 'Cleared as Primary' switch, off for someone never cleared", !!clr && !clr.classList.contains("on"));
  stSel.value="Primary"; b.writes.length=0;
  click(b.w,b.d.getElementById("admSave")); await wait(300);
  check("setting Primary without clearance is blocked and says why, and nothing is saved", /needs clearance first/.test(b.d.getElementById("admMsg").textContent) && !b.writes.some(x=>/^roster/.test(x.path)));
  click(b.w,clr); await wait(50); b.writes.length=0;
  click(b.w,b.d.getElementById("admSave")); await wait(400);
  const rw=b.writes.find(x=>/^roster/.test(x.path));
  check("turning the switch on saves the status with the clearance, its date and who cleared them  "+JSON.stringify(rw&&{s:rw.body.status,c:rw.body.cleared_primary,d:rw.body.cleared_primary_at,by:rw.body.cleared_primary_by}), !!rw && rw.body.status==="Primary" && rw.body.cleared_primary==="X" && /^\d{4}-\d{2}-\d{2}$/.test(rw.body.cleared_primary_at) && /\(H-24\)/.test(rw.body.cleared_primary_by));
  check("no page errors (admin)", b.errs.length===0); b.errs.slice(0,3).forEach(e=>console.log("   !",e));

  // ===== 5. end of quarter, shipped switched off
  {
    const st=[{id:1,unit:"H-24",crew_name:"JOSEPH EBER",period:cur,total:3,lead:1,driver:1,other:1,unknown:0,source:"eso",updated_at:new Date().toISOString()},
              {id:2,unit:"H-22",crew_name:"JOSEPH FRIED",period:cur,total:4,lead:1,driver:1,other:2,unknown:0,source:"eso",updated_at:new Date().toISOString()}];
    const c=boot({admin:true});
    c.rows.roster[0].status="Primary"; c.rows.roster[1].status="Primary";
    c.rows.call_stats=st; c.rows.call_stats_names=[]; c.rows.standings_log=[];
    c.rows.settings.push({id:90,setting:"Standings Primary Minimum",value:"8"},{id:91,setting:"Standings Backup Minimum",value:"5"},
      {id:92,setting:"Standings Notices",value:"Off"},{id:93,setting:"Standings Auto Downgrade",value:"Off"},{id:94,setting:"Standings Quarters Before Downgrade",value:"2"});
    await wait(3200);
    click(c.w,[...c.d.querySelectorAll("#grid .tile")].find(t=>/Admin/.test(t.textContent))); await wait(600);
    click(c.w,secBtn(c.d,"Call stats")); await wait(600);
    const pane2=c.d.getElementById("admGenPane"), eq=pane2.querySelector(".cs-endq");
    check("Call stats has an 'End of quarter' panel saying both switches are off", !!eq && /notices off/.test(eq.textContent) && /auto downgrade off/.test(eq.textContent) && /2 below minimum/.test(eq.textContent));
    click(c.w,c.d.getElementById("csEndQh")); await wait(300);
    const eqRows=[...c.d.getElementById("admGenPane").querySelectorAll(".cs-endq .cs-row:not(.head)")].map(r=>r.textContent.replace(/\s+/g," "));
    check("…listing who is below their minimum and what it would do, nothing more  "+JSON.stringify(eqRows.slice(0,1)), eqRows.length===2 && eqRows.every(t=>/would be emailed/.test(t)) && /Nothing is emailed/.test(c.d.getElementById("admGenPane").querySelector(".cs-endq .adm-help").textContent));
    check("…and it says a downgrade keeps the member's clearance", /keeps the member\u2019s Primary clearance/.test(c.d.getElementById("admGenPane").querySelector(".cs-endq .adm-note").textContent));
    check("no page errors (end of quarter)", c.errs.length===0); c.errs.slice(0,3).forEach(e=>console.log("   !",e));
  }

  // ===== 6. a name that is not one of ours
  {
    const st=[{id:1,unit:"",crew_name:"TECHSUPPORT ESO",period:cur,total:9,lead:0,driver:0,other:0,unknown:9,source:"eso",updated_at:new Date().toISOString()},
              {id:2,unit:"H-24",crew_name:"JOSEPH EBER",period:cur,total:17,lead:3,driver:7,other:7,unknown:0,source:"eso",updated_at:new Date().toISOString()}];
    const c=boot({admin:true}); c.rows.roster[0].status="Primary"; c.rows.call_stats=st; c.rows.call_stats_names=[]; c.rows.standings_log=[];
    await wait(3200);
    click(c.w,[...c.d.querySelectorAll("#grid .tile")].find(t=>/Admin/.test(t.textContent))); await wait(600);
    click(c.w,secBtn(c.d,"Call stats")); await wait(600);
    check("an unknown name is reported once", /not linked to a member: TECHSUPPORT ESO/.test(c.d.getElementById("admGenPane").textContent));
    click(c.w,c.d.getElementById("csFixNames")); await wait(400);
    const ign=c.d.getElementById("admGenPane").querySelector('[data-csign="TECHSUPPORT ESO"]');
    check("the unmatched name offers 'Not a member' next to the member picker", !!ign);
    click(c.w,ign); await wait(400);
    const lk=c.writes.find(x=>/^call_stats_names/.test(x.path));
    check("marking it saves the name as ignored  "+JSON.stringify(lk&&lk.body), !!lk && lk.body[0].crew_name==="TECHSUPPORT ESO" && lk.body[0].unit==="IGNORE");
    c.rows.call_stats_names=[{crew_name:"TECHSUPPORT ESO",unit:"IGNORE"}];
    click(c.w,secBtn(c.d,"Members")); await wait(300); click(c.w,secBtn(c.d,"Call stats")); await wait(700);
    check("…and it is no longer reported as unmatched", !/not linked to a member/.test(c.d.getElementById("admGenPane").textContent));
    check("no page errors (ignored names)", c.errs.length===0); c.errs.slice(0,3).forEach(e=>console.log("   !",e));
  }

  // ===== 6b. excusing a quarter, with a reason
  {
    const st=[{id:1,unit:"H-24",crew_name:"JOSEPH EBER",period:cur,total:3,lead:1,driver:1,other:1,unknown:0,source:"eso",updated_at:new Date().toISOString()}];
    const c=boot({admin:true}); c.rows.roster[0].status="Primary"; c.rows.roster[1].status="Backup";
    c.rows.call_stats=st; c.rows.call_stats_names=[]; c.rows.standings_log=[]; c.rows.call_totals=[];
    c.rows.settings.push({id:90,setting:"Standings Primary Minimum",value:"8"},{id:91,setting:"Standings Backup Minimum",value:"5"});
    await wait(3200);
    click(c.w,[...c.d.querySelectorAll("#grid .tile")].find(t=>/Admin/.test(t.textContent))); await wait(600);
    click(c.w,secBtn(c.d,"Call stats")); await wait(600);
    click(c.w,c.d.getElementById("csEndQh")); await wait(300);
    const P=()=>c.d.getElementById("admGenPane");
    check("a member with no calls at all this quarter is listed as below minimum too", [...P().querySelectorAll(".cs-endq .cs-row:not(.head)")].length===2 && /Fried/.test(P().querySelector(".cs-endq").textContent));
    const exb=P().querySelector('[data-csex="H-24"]');
    check("each line below the minimum offers 'Excuse this quarter'", !!exb);
    click(c.w,exb); await wait(300);
    check("…which asks for a reason before anything is saved", !!c.d.getElementById("csExWhy") && !!c.d.getElementById("csExSave"));
    c.writes.length=0; click(c.w,c.d.getElementById("csExSave")); await wait(300);
    check("no reason, no excuse", !c.writes.some(x=>/^standings_log/.test(x.path)) && !!c.d.getElementById("csExWhy"));
    c.d.getElementById("csExWhy").value="Recovering from surgery";
    c.w.fetch=((orig)=>(u,o)=>{ if(typeof u==="string" && /standings_log\?on_conflict/.test(u) && o && o.method==="POST"){ const b=JSON.parse(o.body); c.rows.standings_log.push(Object.assign({id:501},b[0])); } return orig(u,o); })(c.w.fetch);
    click(c.w,c.d.getElementById("csExSave")); await wait(600);
    const ew=c.writes.find(x=>/^standings_log\?on_conflict=unit,period/.test(x.path));
    check("the excuse is saved with the reason and who gave it  "+JSON.stringify(ew&&{a:ew.body[0].action,n:ew.body[0].note,by:ew.body[0].by_whom,s:ew.body[0].streak}), !!ew && ew.body[0].unit==="H-24" && ew.body[0].period===cur && ew.body[0].action==="excused" && ew.body[0].note==="Recovering from surgery" && /\(H-24\)/.test(ew.body[0].by_whom) && ew.body[0].streak===0);
    check("the panel then shows them as excused with the reason, and counts one fewer below minimum", /Excused: Recovering from surgery/.test(P().querySelector(".cs-endq").textContent) && /1 below minimum/.test(P().querySelector(".cs-endq .adm-itemsub").textContent) && /1 excused/.test(P().querySelector(".cs-endq .adm-itemsub").textContent) && !!P().querySelector('[data-csunex="H-24"]'));
    check("no page errors (excuse)", c.errs.length===0); c.errs.slice(0,3).forEach(e=>console.log("   !",e));
  }

  // ===== 6c. the organization's total on My Standing, behind its switch
  {
    const st=[{id:1,unit:"H-24",crew_name:"JOSEPH EBER",period:cur,total:18,lead:3,driver:7,other:8,unknown:0,source:"eso",updated_at:new Date().toISOString()},
              {id:2,unit:"H-24",crew_name:"JOSEPH EBER",period:p1,total:35,lead:5,driver:14,other:14,unknown:2,source:"eso",updated_at:new Date().toISOString()}];
    const tot=[{period:cur,total:120,source:"eso"},{period:p1,total:160,source:"eso"}];
    let c=boot({}); c.rows.roster[0].status="Primary"; c.rows.call_stats=st.map(x=>Object.assign({},x)); c.rows.call_stats_names=[]; c.rows.call_totals=tot;
    await wait(3200); click(c.w,c.d.getElementById("rstatus")); await wait(600);
    check("switched off (the default), My Standing says nothing about the organization's total", !c.d.querySelector("#standBody .stand-org") && !/Hatzalah ran/.test(c.d.getElementById("standBody").textContent) && !c.d.querySelector("#standBody .stand-of"));
    c=boot({}); c.rows.roster[0].status="Primary"; c.rows.call_stats=st.map(x=>Object.assign({},x)); c.rows.call_stats_names=[]; c.rows.call_totals=tot;
    c.rows.settings.push({id:95,setting:"Standings Show Total Calls",value:"On"});
    await wait(3200); click(c.w,c.d.getElementById("rstatus")); await wait(700);
    const org=c.d.querySelector("#standBody .stand-org");
    check("switched on, it shows the quarter's total and the member's share  ("+(org&&org.textContent)+")", !!org && /Hatzalah ran 120 calls this quarter/.test(org.textContent) && /you were on 18 \(15%\)/.test(org.textContent));
    check("…and past quarters read 'of 160'", /of 160/.test(c.d.querySelector("#standBody .stand-histrow:not(.head)").textContent));
    check("no page errors (totals)", c.errs.length===0); c.errs.slice(0,3).forEach(e=>console.log("   !",e));
  }

  // ===== 6d. putting someone back to Primary after an automatic drop needs a reason
  {
    const c=boot({admin:true});
    c.rows.roster[1].status="Backup"; c.rows.roster[1].cleared_primary="X";
    c.rows.standings_log=[{id:77,unit:"H-22",period:p1,status:"primary",need:8,total:2,short:true,streak:2,action:"downgrade",note:"",by_whom:""}];
    c.rows.call_stats=[]; c.rows.call_stats_names=[]; c.rows.call_totals=[];
    await wait(3200);
    click(c.w,[...c.d.querySelectorAll("#grid .tile")].find(t=>/Admin/.test(t.textContent))); await wait(600);
    click(c.w,secBtn(c.d,"Members")); await wait(400);
    click(c.w,[...c.d.querySelectorAll("#admList .adm-row, #admGenPane .adm-row, .adm-mrow")].find(x=>/Fried/.test(x.textContent))); await wait(500);
    const stSel=c.d.getElementById("adSt"); stSel.value="Primary"; c.writes.length=0;
    click(c.w,c.d.getElementById("admSave")); await wait(700);
    check("the save stops and asks for the reason, naming the quarter of the drop", !!c.d.getElementById("adOvrWhy") && /moved this member to Backup/.test(c.d.getElementById("admMsg").textContent) && !c.writes.some(x=>/^roster/.test(x.path)));
    c.d.getElementById("adOvrWhy").value="Back from leave, cleared by the board";
    click(c.w,c.d.getElementById("admSave")); await wait(700);
    const rw2=c.writes.find(x=>/^roster/.test(x.path)), lw=c.writes.find(x=>/^standings_log\?id=eq\.77/.test(x.path));
    check("with a reason the status is saved and the reason goes on the standings record  "+JSON.stringify(lw&&lw.body), !!rw2 && rw2.body.status==="Primary" && !!lw && lw.body.action==="overridden" && lw.body.note==="Back from leave, cleared by the board" && /\(H-24\)/.test(lw.body.by_whom));
    check("no page errors (override)", c.errs.length===0); c.errs.slice(0,3).forEach(e=>console.log("   !",e));
  }

  // ===== 7. the standings switches are switches, not text boxes
  {
    const c=boot({admin:true});
    c.rows.settings.push({id:90,setting:"Standings Primary Minimum",value:"8"},{id:91,setting:"Standings Backup Minimum",value:"5"},
      {id:92,setting:"Standings Notices",value:"Off"},{id:93,setting:"Standings Auto Downgrade",value:"Off"},{id:94,setting:"Standings Quarters Before Downgrade",value:"2"});
    await wait(3200);
    click(c.w,[...c.d.querySelectorAll("#grid .tile")].find(t=>/Admin/.test(t.textContent))); await wait(600);
    click(c.w,secBtn(c.d,"Settings")); await wait(700);
    const pane3=c.d.getElementById("admGenPane");
    const card=[...pane3.querySelectorAll(".adm-gsec")].find(x=>x.querySelector(".adm-itemt").textContent.trim()==="Standings");
    const sws=card?[...card.querySelectorAll("[data-onoff]")]:[];
    check("Notices and Auto Downgrade are switches, both off, with no box to type in", sws.length>=2 && sws.every(x=>!x.classList.contains("on")) && /Off/.test(card.querySelector("[data-onofftxt]").textContent) && card.querySelectorAll('input[type="text"]').length===2);
    check("Quarters Before Downgrade is a picker of 1 to 4, set to 2", !!card.querySelector("select") && card.querySelector("select").value==="2" && card.querySelectorAll("select option").length===4);
    click(c.w,sws[0]); await wait(100);
    check("tapping the switch turns it on and says so", sws[0].classList.contains("on") && /^On/.test(card.querySelector("[data-onofftxt]").textContent));
    c.writes.length=0;
    click(c.w,c.d.getElementById("admGenSave")); await wait(500);
    const sv=c.writes.filter(x=>/^settings\?id=eq\.92/.test(x.path));
    check("saving writes exactly 'On' for that one setting and leaves the other alone  "+JSON.stringify(c.writes.map(x=>[x.path,x.body])), sv.length===1 && sv[0].body.value==="On" && !c.writes.some(x=>/id=eq\.93/.test(x.path)));
    check("no page errors (switches)", c.errs.length===0); c.errs.slice(0,3).forEach(e=>console.log("   !",e));
  }

  // ===== Show Rank (1.26.0): the member's own position, from the database
  {
    const st=[{id:1,unit:"H-24",crew_name:"JOSEPH EBER",period:cur,total:18,lead:4,driver:7,other:7,unknown:0,source:"eso",updated_at:"2026-12-01T12:00:00Z"},
              {id:2,unit:"H-24",crew_name:"JOSEPH EBER",period:p1,total:30,lead:6,driver:12,other:12,unknown:0,source:"eso",updated_at:"2026-12-01T12:00:00Z"},
              {id:3,unit:"H-24",crew_name:"JOSEPH EBER",period:p2,total:9,lead:2,driver:3,other:4,unknown:0,source:"eso",updated_at:"2026-12-01T12:00:00Z"}];
    const ranks=[{period:cur,pos:3,of_n:20},{period:p1,pos:1,of_n:20}];
    const go=async(setRank, rk, status)=>{ const c=boot({}); c.rows.roster[0].status=status||"Primary"; c.rows.call_stats=st.map(x=>Object.assign({},x)); c.rows.call_stats_names=[]; c.rows["rpc:call_rank_mine"]=rk;
      if(setRank) c.rows.settings.push({id:96,setting:"Standings Show Rank",value:setRank}); await wait(3200); click(c.w,c.d.getElementById("rstatus")); await wait(700); return c; };
    let c=await go("", ranks);
    check("Show Rank off (the default): no rank anywhere, and the database is not even asked", !c.d.querySelector("#standBody .stand-rank") && !c.d.querySelector("#standBody .rk") && (c.rows.__rpc||[]).indexOf("call_rank_mine")<0);
    c=await go("On", ranks);
    const rl=c.d.querySelector("#standBody .stand-rank");
    check("Show Rank on: this quarter reads '#3 of 20 responders this quarter'  ("+(rl&&rl.textContent)+")", !!rl && /#3 of 20 responders this quarter/.test(rl.textContent) && (c.rows.__rpc||[]).indexOf("call_rank_mine")>-1);
    check("top three get the highlighted style", rl.classList.contains("top"));
    const hr=[...c.d.querySelectorAll("#standBody .stand-histrow:not(.head)")];
    check("previous quarters get a Rank column: #1 of 20, and a dash where there is none", /Rank/.test(c.d.querySelector("#standBody .stand-histrow.head").textContent) && /#1 of 20/.test(hr[0].textContent) && hr[1].querySelector(".rk").textContent==="\u2013");
    check("it works without Show Total Calls (the two switches are separate)", !c.d.querySelector("#standBody .stand-org"));
    check("no page errors (rank on)", c.errs.length===0); c.errs.slice(0,3).forEach(e=>console.log("   !",e));
    c=await go("On", [{period:cur,pos:20,of_n:20}]);
    const last=c.d.querySelector("#standBody .stand-rank");
    check("last place is shown plainly: '#20 of 20', without the highlight", !!last && /#20 of 20/.test(last.textContent) && !last.classList.contains("top"));
    check("with no rank for past quarters the history table keeps its five columns", !c.d.querySelector("#standBody .stand-histrow.ranked"));
    c=await go("On", []);
    check("on, but the database returns nothing (not in the ranked group): no rank line, no errors", !c.d.querySelector("#standBody .stand-rank") && c.errs.length===0);
    c=await go("On", ranks, "Observer");
    check("an Observer is ranked with everyone else and sees it", /#3 of 20/.test((c.d.querySelector("#standBody .stand-rank")||{}).textContent||""));
    // admin settings card
    c=boot({admin:true}); c.rows.settings.push({id:97,setting:"Standings Show Total Calls",value:"Off"},{id:98,setting:"Standings Show Rank",value:"Off"}); await wait(3200);
    click(c.w,[...c.d.querySelectorAll("#grid .tile")].find(t=>/Admin/.test(t.textContent))); await wait(600);
    click(c.w,secBtn(c.d,"Settings")); await wait(700);
    const card4=[...c.d.querySelectorAll("#admGenPane .adm-gsec")].find(x=>x.querySelector(".adm-itemt").textContent.trim()==="Standings");
    const sws4=card4?[...card4.querySelectorAll("[data-onoff]")]:[];
    check("Admin, Settings, Standings: a Show Rank switch under Show Total Calls, both off", sws4.length===2 && sws4.every(x=>!x.classList.contains("on")) && /Show Rank/.test(card4.textContent) && card4.textContent.indexOf("Show Total Calls")<card4.textContent.indexOf("Show Rank"));
  }

  console.log("  ("+pass+" passed, "+fail+" failed)"); process.exit(fail?1:0);
})();
