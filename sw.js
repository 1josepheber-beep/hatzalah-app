/* Hatzalah of Houston - service worker */

/* Two caches, on purpose.

   SHELL is versioned. It holds the app's own files, and it gets wiped on every
   new version so a stale page can never come back after an update.

   DATA is NOT versioned, and is never deleted on update. It holds the things
   that are expensive to fetch and slow to lose: protocol pages, ERG pages,
   cabinet and apartment photos, and the last good copy of every Supabase
   response. Before this split, every deploy emptied the lot, so anyone who
   updated the app started again from nothing and had no offline copy until
   they had re-opened each screen with a signal. */
var VERSION = "1.28.1";
var SHELL   = "hoh-shell-" + VERSION;
var DATA    = "hoh-data";          /* deliberately has no version in the name */

/* ruleof9.webp used to live here and now comes from Supabase, but it was left
   on this list long after the file was gone. That mattered more than it looks:
   addAll() is all or nothing, so one 404 threw away the WHOLE precache and the
   catch below swallowed the error without a word. The shell was never really
   saved on install -- the app only limped along on whatever the fetch handler
   happened to keep afterwards. */
/* The app asks for the protocol index as "proto_index.js?v=1". To the cache
   that is a different address from "proto_index.js", so the plain name was
   being saved and the real request was missing it. */
var SHELL_FILES = ["./","./index.html","./proto_index.js?v=1","./manifest.webmanifest",
                   "./icon-192.png","./icon-512.png","./logo.png","./badge-96.png"];

/* A dead-slow connection is worse than no connection: fetch() will sit there
   for 30 seconds or more instead of failing, so the screen just hangs. Give the
   network a short window, then serve what we already have. */
var NET_TIMEOUT_MS = 4000;

/* Age of a saved copy, from the Date header the host sent with it. */
function isStale(res, ms){
  try{
    var d = res && res.headers && res.headers.get("date");
    if(!d) return true;
    var t = Date.parse(d);
    return isNaN(t) ? true : (Date.now() - t) > ms;
  }catch(e){ return true; }
}

/* A fetch that gives up after ms. The request is really aborted, not just
   abandoned: a request left hanging on a weak signal kept running inside the
   worker, and a worker with work still pending is a worker the browser will
   not replace -- which is how one phone stayed on an old build with the new
   one "waiting" behind it. */
function timedFetch(req, ms){
  return new Promise(function(resolve, reject){
    var settled = false, ctl = null;
    try{ if(typeof AbortController !== "undefined"){ ctl = new AbortController(); req = new Request(req, {signal: ctl.signal}); } }catch(e){ ctl = null; }
    var timer = setTimeout(function(){ if(!settled){ settled = true; try{ if(ctl) ctl.abort(); }catch(e){} reject(new Error("slow")); } }, ms);
    fetch(req).then(function(res){
      if(settled) return;
      settled = true; clearTimeout(timer); resolve(res);
    }, function(err){
      if(settled) return;
      settled = true; clearTimeout(timer); reject(err);
    });
  });
}
var SLOW_FILE_MS = 60000;   /* a picture that has not arrived in a minute is not coming */
/* The PAGE itself is different: a member opening the app on a call cannot
   wait on the network at all. If the saved copy is somehow missing, the network
   gets this long and no more, then any saved page we can find is served. A
   Dec 2026 report showed the launch splash stuck for a full minute because the
   page was missing from the box and the 60 s file limit applied to it. */
var PAGE_NET_MS = 4000;

/* The saved page, under either of its names, from the current box or any older
   one that has not been cleared yet. Never returns HTML for a non-page request. */
function anySavedPage(){
  var names = ["./", "./index.html"];
  function fromCache(c){
    return names.reduce(function(p, n){
      return p.then(function(hit){ return hit || c.match(n, {ignoreVary:true}); });
    }, Promise.resolve(null));
  }
  return caches.open(SHELL).then(fromCache).then(function(hit){
    if(hit) return hit;
    return caches.keys().then(function(keys){
      var shells = keys.filter(function(k){ return k.indexOf("hoh-shell-")===0 && k!==SHELL; });
      return shells.reduce(function(p, k){
        return p.then(function(h){ return h || caches.open(k).then(fromCache); });
      }, Promise.resolve(null));
    });
  }).catch(function(){ return null; });
}

self.addEventListener("message",function(e){
  if(e.data && e.data.type === "SKIP_WAITING") self.skipWaiting();
  if(e.data && e.data.type === "WHICH_VERSION" && e.source){
    e.source.postMessage({type:"SW_VERSION", version:VERSION});
  }
});

/* A push from the sender (announcement or a personal message). The payload is
   encrypted to this phone only; by the time it reaches here it is plain JSON. */
/* Two pictures on a notification: "icon" is the full-colour logo on the card,
   "badge" is the tiny status-bar icon. Android flattens the badge to a single
   colour mask, so it must be a white silhouette on a transparent background -
   the colour logo there shows up as a solid white square. */
self.addEventListener("push",function(e){
  var data={};
  try{ data=e.data ? e.data.json() : {}; }
  catch(x){ try{ data={title:"Hatzalah of Houston", body:e.data?e.data.text():""}; }catch(y){ data={}; } }
  var title=String(data.title||"Hatzalah of Houston");
  var kind=String(data.kind||"");
  var opts={ body:String(data.body||""), icon:"./icon-192.png", badge:"./badge-96.png",
             tag:String(data.tag||"hoh-"+Date.now()), renotify:true,
             data:{ url:String(data.url||"./"), kind:kind, title:title } };
  if(kind==="scene-timer"){
    /* The Scene Timer alarm: buzz hard and stay on screen until it is tapped.
       The notification is always shown (iPhones drop a site's push rights
       after a few pushes that show nothing); it shares its tag with the
       in-app alarm so the two never stack. If the app is in front, the page
       is nudged as well so it rings on the spot. */
    opts.requireInteraction=true;
    opts.vibrate=[300,150,300,150,300,150,300];
    e.waitUntil(clients.matchAll({type:"window",includeUncontrolled:true}).then(function(cs){
      for(var i=0;i<cs.length;i++){ if(cs[i].visibilityState==="visible"){ try{ cs[i].postMessage({type:"PUSH_SCENE"}); }catch(x){} } }
    })["catch"](function(){}).then(function(){ return self.registration.showNotification(title, opts); }));
    return;
  }
  e.waitUntil(self.registration.showNotification(title, opts));
});

/* Tapping a notification brings the app forward (or opens it) and tells the
   page what was tapped, so it can show the message straight away. */
self.addEventListener("notificationclick",function(e){
  e.notification.close();
  var d=(e.notification && e.notification.data) || {};
  var msg={type:"PUSH_OPEN", kind:String(d.kind||""), title:String(d.title||"")};
  e.waitUntil(clients.matchAll({type:"window",includeUncontrolled:true}).then(function(cs){
    for(var i=0;i<cs.length;i++){
      if("focus" in cs[i]){ try{ cs[i].postMessage(msg); }catch(x){} return cs[i].focus(); }
    }
    if(clients.openWindow) return clients.openWindow("./");
  }));
});

/* The page itself: "/" and "/index.html". It is the one thing that must
   always come fresh with a new version. */
function isPageUrl(u){
  try{ var p=new URL(u, location.href).pathname; return p==="/" || /\/index\.html$/.test(p); }catch(e){ return false; }
}

/* Hand-over. Every release used to start with an empty box and throw the old
   one away, so the first open after an update re-downloaded every picture
   and script while the old page was still drawing -- and if one of those
   downloads failed, the page got HTML back instead of the file. Tiles
   flickered, the page jammed, and only a hard refresh got out of it.
   Now the previous version's files are copied into the new box first. The
   page is the exception: it is always re-fetched, so the update still lands. */
function handOver(newCache){
  return caches.keys().then(function(keys){
    var olds=keys.filter(function(k){ return k.indexOf("hoh-shell-")===0 && k!==SHELL; });
    return Promise.all(olds.map(function(k){
      return caches.open(k).then(function(oc){
        return oc.keys().then(function(reqs){
          return Promise.all(reqs.map(function(r){
            /* The page is carried over as well now. It used to be skipped so an
               update would always land, but with no network at activate time
               that left the box with NO page at all -- a member opening the app
               later sat on the launch splash. The page is re-checked on every
               open anyway, so the update still lands the moment there is signal. */
            return newCache.match(r.url, {ignoreVary:true}).then(function(have){
              if(have) return null;
              return oc.match(r).then(function(res){ return res ? newCache.put(r.url, res) : null; });
            }).catch(function(){});
          }));
        });
      }).catch(function(){});
    }));
  }).catch(function(){});
}

self.addEventListener("install",function(e){
  self.skipWaiting();
  /* One file at a time, each with its own catch, so a single missing or renamed
     file can never again take the whole shell down with it. */
  e.waitUntil(caches.open(SHELL).then(function(c){
    return Promise.all(SHELL_FILES.map(function(f){
      return c.add(new Request(f,{cache:"reload"})).catch(function(){
        try{ console.warn("sw: could not precache", f); }catch(e){}
      });
    })).then(function(){ return handOver(c); });
  }).catch(function(){}));
});

self.addEventListener("activate",function(e){
  e.waitUntil(
    caches.open(SHELL).then(function(c){ return handOver(c).then(function(){ return c; }); }).then(function(c){
      return caches.keys().then(function(keys){
        return Promise.all(keys.map(function(k){
          if(k === SHELL || k === DATA) return null;   /* keep the current shell and ALL saved content */
          return caches.delete(k);                     /* older shells go, now that their files are carried over */
        }));
      }).then(function(){
        /* Re-pull the page itself so an update takes effect immediately, saved
           under both of its names: the installed app opens "/", a link opens
           "/index.html". The old copy is REPLACED, never deleted first: if this
           download fails (weak signal mid-update) the member keeps a working
           page and the re-check on the next open with signal brings the new one. */
        return timedFetch(new Request("./index.html",{cache:"reload"}), PAGE_NET_MS).then(function(res){
          if(res && res.ok) return Promise.all([c.put("./index.html", res.clone()), c.put("./", res.clone())]);
        }).catch(function(){});
      });
    }).then(function(){ return self.clients.claim(); })
     .then(function(){
       /* Tell every open tab a new build is in place. */
       return self.clients.matchAll({type:"window"}).then(function(cs){
         cs.forEach(function(c){ c.postMessage({type:"UPDATE_READY", version:VERSION}); });
       });
     })
  );
});

self.addEventListener("fetch",function(e){
  var req = e.request;
  if(req.method !== "GET") return;
  var url = new URL(req.url);

  if(url.hostname.indexOf("supabase.co") > -1){

    /* Signed document links carry a one-time token, so every request is a
       different URL and caching them would only waste space. These genuinely
       need a connection. */
    if(url.pathname.indexOf("/object/sign/") > -1 || url.search.indexOf("token=") > -1){
      return;
    }

    /* Photos from the public bucket - tile icons, member photos, cabinet
       pictures. These arrive through <img> tags, which are cross-origin
       "no-cors" requests, so the browser hands back an OPAQUE response:
       status 0, res.ok false. Checking res.ok therefore threw every single
       image away and nothing was ever saved. Accept opaque here, and serve
       cache-first since an uploaded file never changes under the same name. */
    if(url.pathname.indexOf("/object/public/") > -1){
      /* A deliberate re-check from the page (cache:"no-store" -- the problem
         report's probe of a photo that failed to load) goes to the network for
         the real answer. A good copy replaces whatever was saved; a 404 clears
         the saved entry. That matters because an <img> load is no-cors, so a
         404 comes back opaque and indistinguishable from a success, gets saved
         like one, and would otherwise block the same file for ever -- even
         after it was uploaded. */
      if(req.cache === "no-store"){
        e.respondWith(
          timedFetch(req, SLOW_FILE_MS).then(function(res){
            if(res && res.ok){
              var copy = res.clone();
              caches.open(DATA).then(function(c){ c.put(req.url, copy); });
            } else if(res && res.type !== "opaque"){
              caches.open(DATA).then(function(c){ c.delete(req.url, {ignoreVary:true}); });
            }
            return res;
          }).catch(function(){
            return caches.match(req.url, {ignoreVary:true}).then(function(hit){ return hit || Response.error(); });
          })
        );
        return;
      }
      e.respondWith(
        caches.match(req.url, {ignoreVary:true}).then(function(hit){
          if(hit) return hit;
          return timedFetch(req, SLOW_FILE_MS).then(function(res){
            if(res && (res.ok || res.type === "opaque")){
              var copy = res.clone();
              caches.open(DATA).then(function(c){ c.put(req.url, copy); });
            }
            return res;
          }).catch(function(){ return hit || Response.error(); });
        })
      );
      return;
    }

    /* Everything else from Supabase - the roster, hospitals, certifications,
       equipment, cabinets, apartments - tries the network briefly, then falls
       back to the last good copy. */
    e.respondWith(
      timedFetch(req, NET_TIMEOUT_MS).then(function(res){
        if(res && res.ok){
          var copy = res.clone();
          /* Key on the URL alone. Supabase sends a Vary header and the
             Authorization token changes between sessions, so matching on the
             full Request could never find what we had already saved. */
          caches.open(DATA).then(function(c){ c.put(req.url, copy); });
        }
        return res;
      }).catch(function(err){
        /* Say so when a saved copy is served instead of a live answer, and
           why. The page logs it, so a report can show "served from the saved
           copy (slow)" rather than looking like a healthy load. */
        var reason = (err && err.message === "slow") ? "slow" : "offline";
        function marked(res, source){
          try{
            var h = new Headers(res.headers);
            h.set("X-HoH-Source", source); h.set("X-HoH-Reason", reason);
            return res.blob().then(function(b){ return new Response(b, {status:res.status, statusText:res.statusText, headers:h}); });
          }catch(e){ return Promise.resolve(res); }
        }
        return caches.match(req.url, {cacheName:DATA, ignoreVary:true}).then(function(hit){
          if(hit) return marked(hit, "cache");
          return caches.match(req.url, {ignoreVary:true}).then(function(any){
            if(any) return marked(any, "cache");
            /* Nothing saved yet. Hand back an empty list so the screen shows its
               "nothing here" state instead of spinning forever. */
            return new Response("[]",{status:200,headers:{"Content-Type":"application/json","X-HoH-Source":"empty","X-HoH-Reason":reason}});
          });
        });
      })
    );
    return;
  }

  /* Protocol, ERG, cabinet and apartment images never change once published, so
     serve them from disk the moment we have them. Tile icons live here too
     now -- they used to sit in the per-version box and vanish on every
     update. They are re-checked quietly once a day in case one is replaced. */
  if(url.origin === location.origin &&
     (url.pathname.indexOf("/protocols/") > -1 || url.pathname.indexOf("/cabinets/") > -1 ||
      url.pathname.indexOf("/erg/") > -1 || url.pathname.indexOf("/apartments/") > -1 ||
      url.pathname.indexOf("/tile-icons/") > -1)){
    var icon = url.pathname.indexOf("/tile-icons/") > -1;
    e.respondWith(
      caches.match(req.url, {ignoreVary:true}).then(function(hit){
        if(hit && hit.ok){
          if(icon && isStale(hit, 86400000)){
            fetch(new Request(req, {cache:"no-store"})).then(function(res){
              if(res && res.ok){ var copy=res.clone(); caches.open(DATA).then(function(c){ c.put(req.url, copy); }); }
            }).catch(function(){});
          }
          return hit;
        }
        return timedFetch(req, SLOW_FILE_MS).then(function(res){
          if(res && (res.ok || res.type === "opaque")){
            var copy = res.clone();
            caches.open(DATA).then(function(c){ c.put(req.url, copy); });
          }
          return res;
        }).catch(function(){ return hit || Response.error(); });
      })
    );
    return;
  }

  /* The app's own files.

     These used to be network-first: every single open waited for a 728 KB
     download before anything appeared, and on a middling connection it timed
     out and served the cached copy anyway - which is why it felt slow AND
     sometimes showed an old version.

     Now the saved copy is served straight away, and a fresh one is fetched
     quietly in the background. When that turns out to be a new build, the
     page is told, and it offers a reload. Fast every time, and never silently
     out of date. */
  if(url.origin === location.origin){
    var page = isPageUrl(req.url) || req.mode === "navigate";
    e.respondWith(
      caches.open(SHELL).then(function(cache){
        return cache.match(req.url, {ignoreVary:true}).then(function(hit){

          /* The page is always re-checked (that is how an update is noticed).
             Other files are re-checked once a day: re-downloading every
             script and picture on every open was pure load, and on a weak
             signal it was the load that broke the first open after an update. */
          var recheck = !hit || page || isStale(hit, 86400000);
          var fresh = !recheck ? Promise.resolve(null) :
            timedFetch(new Request(req, {cache:"no-store"}), page ? PAGE_NET_MS : SLOW_FILE_MS).then(function(res){
              if(res && res.ok){
                var tag = res.headers.get("etag") || res.headers.get("last-modified") || "";
                var oldTag = hit ? (hit.headers.get("etag") || hit.headers.get("last-modified") || "") : "";
                cache.put(req.url, res.clone());
                /* Only shout about the page itself, not every asset. */
                if(hit && tag && oldTag && tag !== oldTag && page){
                  self.clients.matchAll({type:"window"}).then(function(cs){
                    cs.forEach(function(c){ c.postMessage({type:"UPDATE_READY"}); });
                  });
                }
              }
              return res;
            }).catch(function(){ return null; });

          /* Serve what we have; fall back to the network only if we have nothing. */
          if(hit) return hit;
          /* The page under its other name (installed app opens "/", a link opens
             "/index.html") is as good as a hit, and costs no waiting. */
          var alt = page ? anySavedPage() : Promise.resolve(null);
          return alt.then(function(saved){
            if(saved){
              /* heal the box so the next open is a plain hit */
              try{ cache.put(req.url, saved.clone()); }catch(e){}
              return saved;
            }
            return fresh.then(function(res){
              if(res) return res;
              /* Nothing saved and no network. A picture or script must NOT get
                 HTML -- handing HTML to an <img> or a <script> is what jammed
                 the page -- so look in the other box, and otherwise fail
                 honestly so the browser can retry. */
              if(page) return Response.error();
              return caches.match(req.url, {cacheName:DATA, ignoreVary:true}).then(function(d){ return d || Response.error(); });
            });
          });
        });
      })
    );
    return;
  }

  /* The PDF viewer's own scripts come from a CDN. Without them a saved SOP is
     just bytes with nothing to display them, so these two files (and the
     fonts the viewer fetches on demand) are kept, cache-first, pinned to one
     version so an upgrade is a new address rather than a stale script. This
     is the ONLY cross-origin host touched; see the note below for why. */
  if(url.hostname === "cdn.jsdelivr.net" && url.pathname.indexOf("/npm/pdfjs-dist@") === 0){
    e.respondWith(
      caches.match(req.url, {ignoreVary:true}).then(function(hit){
        if(hit) return hit;
        return fetch(req).then(function(res){
          if(res && (res.ok || res.type === "opaque")){
            var copy = res.clone();
            caches.open(DATA).then(function(c){ c.put(req.url, copy); });
          }
          return res;
        }).catch(function(){ return hit; });
      })
    );
    return;
  }

  /* Cross-origin (map tiles, Leaflet, Google, fonts): left alone on purpose.
     Intercepting these breaks the map inside an installed app. */
  return;
});
