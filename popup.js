
(async()=>{
 const w=await browser.windows.getCurrent();
 const status=document.getElementById("status");
 if(w.incognito){status.textContent="Private windows are not supported.";return;}
 const send=async(type,id)=>{
   try {const r=await browser.runtime.sendMessage({type,id,windowId:w.id});if(r?.error)throw Error(r.error);window.close();}
   catch(e){status.textContent=String(e);}
 };
 const [containers,tabs,state]=await Promise.all([browser.contextualIdentities.query({}),browser.tabs.query({windowId:w.id}),browser.runtime.sendMessage({type:"status",windowId:w.id})]);
 const current=state.id;
 for(const c of [{name:"Default",cookieStoreId:"firefox-default",colorCode:"#888"},...containers]){
   const b=document.createElement("button"),dot=document.createElement("span"),name=document.createElement("span"),count=document.createElement("span");
   dot.className="dot";dot.style.setProperty("--color",c.colorCode||"#888");
   name.textContent=c.name;count.className="count";count.textContent=tabs.filter(t=>(t.cookieStoreId||"firefox-default")===c.cookieStoreId&&!t.pinned).length;
   b.append(dot,name,count);b.setAttribute("aria-current",String(current===c.cookieStoreId));b.onclick=()=>send("switch",c.cookieStoreId);document.getElementById("spaces").append(b);
 }
 document.getElementById("new").onclick=()=>send("new");
 document.getElementById("reset").onclick=()=>send("reset");
})().catch(e=>document.getElementById("status").textContent=String(e));
