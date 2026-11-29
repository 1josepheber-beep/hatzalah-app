// PDF reader (1.24.1): a real browser and the real PDF library. Going Back before a long document had
// finished drawing used to leave every later PDF stuck on "Loading document" until the app was restarted.
const fs=require("fs"); const path=require("path");
// use whichever Playwright has its browser installed (the local copy can be newer than the downloaded browser)
const {chromium}=(()=>{ for(const m of [process.env.HOH_PLAYWRIGHT,"playwright","/opt/npm-tools/node_modules/playwright"].filter(Boolean)){
  try{ const p=require(m); if(fs.existsSync(p.chromium.executablePath())) return p; }catch(e){} } return require("playwright"); })();
const ROOT=process.env.HOH_ROOT||path.join(__dirname,"..","..");
const html=fs.readFileSync(process.env.HOH_INDEX||ROOT+"/index.html","utf8");
const PJ=path.join(__dirname,"node_modules","pdfjs-dist");
const ORIGIN="https://houstonhatzalahapp.org", SB="https://gcvbohdarppaolqhdnri.supabase.co";
let pass=0, fail=0; const check=(l,ok)=>{ console.log((ok?"  PASS ":"  FAIL ")+l); ok?pass++:fail++; };
const MIME={js:"application/javascript",png:"image/png",json:"application/json",webmanifest:"application/manifest+json",pfb:"application/octet-stream",bcmap:"application/octet-stream"};
// a plain PDF with n pages of text
function makePdf(n,label){
  const objs=[]; const add=(s)=>{ objs.push(s); return objs.length; };
  const font=add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"); const pagesId=add("PAGES"); const kids=[];
  for(let i=1;i<=n;i++){
    let t="BT /F1 11 Tf 50 760 Td 14 TL ("+label+" page "+i+" of "+n+") Tj T*\n";
    for(let k=0;k<48;k++) t+="(Line "+(k+1)+": the quick brown fox jumps over the lazy dog, again and again and again.) Tj T*\n";
    t+="ET";
    const c=add("<< /Length "+t.length+" >>\nstream\n"+t+"\nendstream");
    kids.push(add("<< /Type /Page /Parent "+pagesId+" 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 "+font+" 0 R >> >> /Contents "+c+" 0 R >>"));
  }
  objs[pagesId-1]="<< /Type /Pages /Kids ["+kids.map(k=>k+" 0 R").join(" ")+"] /Count "+n+" >>";
  const cat=add("<< /Type /Catalog /Pages "+pagesId+" 0 R >>");
  let out="%PDF-1.4\n"; const off=[];
  objs.forEach((o,i)=>{ off.push(out.length); out+=(i+1)+" 0 obj\n"+o+"\nendobj\n"; });
  const x=out.length; out+="xref\n0 "+(objs.length+1)+"\n0000000000 65535 f \n"+off.map(o=>("0000000000"+o).slice(-10)+" 00000 n \n").join("");
  out+="trailer\n<< /Size "+(objs.length+1)+" /Root "+cat+" 0 R >>\nstartxref\n"+x+"\n%%EOF"; return Buffer.from(out,"latin1");
}
const FILES={"long.pdf":makePdf(40,"Long"),"short.pdf":makePdf(3,"Short"),"late.pdf":makePdf(5,"Late")};
const rows={ settings:[{id:1,setting:"Org Name",value:"HoH"}], tiles:[{id:1,label:"Resources",type:"resources",active:"X",order_col:1}],
  roster:[{id:1,unit:"H-24",first_name:"Joseph",last_name:"Eber",email:"t@houstonhatzalah.org",active:"X"}],
  resources:[{id:1,order_col:1,title:"Long manual",file:"doc:long.pdf",active:"X"},{id:2,order_col:2,title:"Short sheet",file:"doc:short.pdf",active:"X"},
             {id:3,order_col:3,title:"Late arrival",file:"doc:late.pdf",active:"X"},{id:4,order_col:4,title:"Never arrives",file:"doc:stall.pdf",active:"X"}],
  certifications:[],cert_docs:[],announcement_reads:[],announcements:[],push_subs:[] };
(async()=>{
  const errs=[]; const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:412,height:880},deviceScaleFactor:2,hasTouch:true,isMobile:true,serviceWorkers:"block"});
  const pg=await ctx.newPage(); pg.on("pageerror",e=>errs.push(String(e)));
  await pg.route("**/*",async r=>{ const u=r.request().url();
    if(u===ORIGIN+"/") return r.fulfill({contentType:"text/html",body:html});
    if(u.indexOf(ORIGIN+"/")===0){ const p=ROOT+decodeURIComponent(new URL(u).pathname); if(fs.existsSync(p)&&fs.statSync(p).isFile()) return r.fulfill({contentType:MIME[path.extname(p).slice(1)]||"application/octet-stream",body:fs.readFileSync(p)}); return r.fulfill({status:404,body:""}); }
    const pj=u.match(/cdn\.jsdelivr\.net\/npm\/pdfjs-dist@[^/]+\/(.+)$/);
    if(pj){ const p=path.join(PJ,pj[1].split("?")[0]); if(fs.existsSync(p)) return r.fulfill({contentType:MIME[path.extname(p).slice(1)]||"application/octet-stream",headers:{"Access-Control-Allow-Origin":"*"},body:fs.readFileSync(p)}); return r.fulfill({status:404,body:""}); }
    if(u.indexOf(SB+"/auth/")===0) return r.fulfill({status:400,contentType:"application/json",body:'{"error":"x"}'});
    const sg=u.match(/\/storage\/v1\/object\/sign\/[^/]+\/([^?]+)/);
    if(sg && r.request().method()==="POST") return r.fulfill({contentType:"application/json",body:JSON.stringify({signedURL:"/object/sign/docs/"+sg[1]+"?token=t"})});
    if(sg){ const nm=decodeURIComponent(sg[1]);
      if(nm==="stall.pdf") return;                                  // never answers
      if(nm==="late.pdf") await new Promise(z=>setTimeout(z,1500));  // arrives after you have left
      return r.fulfill({contentType:"application/pdf",headers:{"Access-Control-Allow-Origin":"*","Accept-Ranges":"none"},body:FILES[nm]}); }
    if(u.indexOf("/rest/v1/rpc/")>-1) return r.fulfill({contentType:"application/json",body:"{}"});
    if(r.request().method()!=="GET" && u.indexOf(SB)===0) return r.fulfill({contentType:"application/json",body:"[]"});
    const m=u.match(/\/rest\/v1\/([a-z_]+)\?/); if(m) return r.fulfill({contentType:"application/json",body:JSON.stringify(rows[m[1]]||[])});
    if(u.indexOf(SB)===0) return r.fulfill({contentType:"application/json",body:"[]"});
    return r.abort(); });
  await pg.addInitScript(()=>{ localStorage.setItem("hoh_member_v1",JSON.stringify({email:"t@houstonhatzalah.org",unit:"H-24"}));
    localStorage.setItem("hoh_sbauth_v1",JSON.stringify({token:"tok",refresh:"ref",exp:Date.now()+3600e3,email:"t@houstonhatzalah.org",sub:"u1"})); localStorage.setItem("hoh_push_asked","1"); });
  await pg.goto(ORIGIN+"/"); await pg.waitForTimeout(3500);
  const st=()=>pg.evaluate(()=>{ const bd=document.getElementById("pdfBody"); return {open:document.getElementById("pdfScreen").classList.contains("open"), pages:bd.querySelectorAll("canvas").length, msg:(bd.querySelector(".pdf-msg")||{}).textContent||"", pg:document.getElementById("pdfPg").textContent, title:document.getElementById("pdfTitle").textContent}; });
  const openDoc=(t)=>pg.evaluate((t)=>{ [...document.querySelectorAll("#resScreen .res-row")].find(e=>e.getAttribute("data-t")===t).click(); },t);
  const back=async()=>{ await pg.evaluate(()=>document.getElementById("pdfBack").click()); await pg.waitForTimeout(400); };
  const until=async(fn,ms)=>{ const t0=Date.now(); let s; while(Date.now()-t0<ms){ s=await st(); if(fn(s)) return s; await pg.waitForTimeout(25); } return s; };
  await pg.evaluate(()=>{ [...document.querySelectorAll("#grid .tile")].find(x=>/Resources/.test(x.textContent)).click(); }); await pg.waitForTimeout(800);
  check("Resources lists the documents", await pg.evaluate(()=>document.querySelectorAll("#resScreen .res-row").length)===4);

  // 1. a short document opens
  await openDoc("Short sheet"); let s=await until(x=>x.pages===3,8000);
  check("a short PDF opens and draws its 3 pages", s.pages===3 && s.msg==="" && /3 pages/.test(s.pg)); await back();

  // 2. THE BUG: leave a long document while it is still drawing, then open another
  await openDoc("Long manual"); s=await until(x=>x.pages>=1,8000);
  check("the long PDF starts drawing (caught part-way: "+s.pages+" of 40)", s.pages>=1 && s.pages<40);
  await back(); s=await st();
  check("Back closes the reader and clears it", !s.open && s.pages===0);
  await openDoc("Short sheet"); s=await until(x=>x.pages===3,6000);
  check("the next PDF opens after leaving one half-drawn (was stuck on Loading document)", s.pages===3 && s.msg==="");
  await pg.waitForTimeout(800); s=await st();
  check("and nothing from the abandoned document turns up in it", s.pages===3 && /3 pages/.test(s.pg) && s.title==="Short sheet"); await back();

  // 3. three times in a row, as fast as a thumb can go
  for(let i=0;i<3;i++){ await openDoc("Long manual"); await until(x=>x.pages>=1,8000); await back(); }
  await openDoc("Short sheet"); s=await until(x=>x.pages===3,6000);
  check("still opens after doing that three times running", s.pages===3); await back();

  // 4. leave before the document has even arrived; it must not appear inside the next one
  await openDoc("Late arrival"); await pg.waitForTimeout(200); await back();
  await openDoc("Short sheet"); s=await until(x=>x.pages===3,6000); await pg.waitForTimeout(2200); s=await st();
  check("a document that arrives after you left does not replace the one on screen", s.pages===3 && /3 pages/.test(s.pg) && s.title==="Short sheet"); await back();

  // 5. zoom while the pages are still being drawn
  await openDoc("Long manual"); await until(x=>x.pages>=2,8000);
  await pg.evaluate(()=>document.getElementById("pdfZin").click());
  s=await until(x=>x.pages>=40 && /150%/.test(x.pg),20000); await pg.waitForTimeout(1200); s=await st();
  check("zooming part-way through redraws the document once: exactly 40 pages, not a mix", s.pages===40 && /40 pages/.test(s.pg) && /150%/.test(s.pg));
  const widths=await pg.evaluate(()=>[...new Set([...document.querySelectorAll("#pdfBody canvas")].map(c=>c.style.width))]);
  check("every page is at the new size", widths.length===1); await back();

  // 6. the long document, left alone, draws all the way
  await openDoc("Long manual"); s=await until(x=>x.pages===40,20000);
  check("the long PDF finishes when left alone (40 pages)", s.pages===40); await back();

  // 7. a connection that never answers
  await openDoc("Never arrives"); await pg.waitForTimeout(3000); s=await st();
  check("a stalled document shows Loading at first", /Loading document/.test(s.msg));
  s=await until(x=>/long time/.test(x.msg),34000);
  check("after 30 seconds it says so, with a way out, instead of loading for ever", /long time/.test(s.msg) && await pg.evaluate(()=>!!document.getElementById("pdfFallback")));
  await back(); await openDoc("Short sheet"); s=await until(x=>x.pages===3,6000);
  check("and the next PDF still opens", s.pages===3 && s.msg===""); await pg.waitForTimeout(600); await back();

  check("no page errors", errs.length===0); errs.slice(0,3).forEach(e=>console.log("   !",e));
  console.log("  ("+pass+" passed, "+fail+" failed)"); await b.close(); process.exit(fail?1:0);
})();
