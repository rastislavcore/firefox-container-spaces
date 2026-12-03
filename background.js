
const DEFAULT = "firefox-default";
const queues = new Map();
const active = new Map();
const last = new Map();
const space = t => t.cookieStoreId || DEFAULT;
function serial(w, fn) {
  const next = (queues.get(w) || Promise.resolve()).catch(()=>{}).then(fn);
  queues.set(w,next);
  next.finally(()=>{if(queues.get(w)===next) queues.delete(w);}).catch(()=>{});
  return next;
}
async function switchSpace(w,id,preferred) {
  const win = await browser.windows.get(w);
  if(win.incognito) throw Error("Private windows are not supported.");
  let tabs = await browser.tabs.query({windowId:w});
  const candidates = tabs.filter(t=>space(t)===id && !t.pinned);
  let target = candidates.find(t=>t.id===preferred) ||
    candidates.find(t=>t.id===last.get(w+":"+id)) || candidates.find(t=>t.active) || candidates[0];
  if(!target) target=await browser.tabs.create({windowId:w,cookieStoreId:id,active:false});
  tabs=await browser.tabs.query({windowId:w});
  const show=tabs.filter(t=>space(t)===id && t.hidden).map(t=>t.id);
  if(show.length) await browser.tabs.show(show);
  active.set(w,id);
  await browser.tabs.update(target.id,{active:true});
  last.set(w+":"+id,target.id);
  tabs=await browser.tabs.query({windowId:w});
  const hide=tabs.filter(t=>space(t)!==id && !t.pinned && !t.active && !t.hidden && !t.sharingState?.camera && !t.sharingState?.microphone && !t.sharingState?.screen).map(t=>t.id);
  if(hide.length) await browser.tabs.hide(hide);
}
browser.runtime.onMessage.addListener(m=>{
  if(m.type==="switch") return serial(m.windowId,()=>switchSpace(m.windowId,m.id)).then(()=>({ok:true}),e=>({error:String(e)}));
  if(m.type==="status") return Promise.resolve({id:active.get(m.windowId)});
  if(m.type==="new") return serial(m.windowId,async()=>{
    const id=active.get(m.windowId)||DEFAULT;
    await browser.tabs.create({windowId:m.windowId,cookieStoreId:id});
  }).then(()=>({ok:true}),e=>({error:String(e)}));
  if(m.type==="reset") return serial(m.windowId,async()=>{
    active.delete(m.windowId);
    const tabs=await browser.tabs.query({windowId:m.windowId,hidden:true});
    if(tabs.length) await browser.tabs.show(tabs.map(t=>t.id));
  }).then(()=>({ok:true}),e=>({error:String(e)}));
});
browser.tabs.onActivated.addListener(({tabId,windowId})=>{
  serial(windowId,async()=>{
    if(!active.has(windowId)) return;
    const t=await browser.tabs.get(tabId).catch(()=>null);
    if(!t || t.pinned || !t.active) return;
    if(space(t)!==active.get(windowId)) await switchSpace(windowId,space(t),tabId);
    else last.set(windowId+":"+space(t),tabId);
  }).catch(console.error);
});
browser.windows.onRemoved.addListener(w=>{active.delete(w); for(const k of last.keys()) if(k.startsWith(w+":")) last.delete(k);});
