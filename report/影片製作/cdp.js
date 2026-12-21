// 用 Edge 的除錯介面開網頁、逐格截圖（不用安裝套件，Node 內建 WebSocket）
const {spawn}=require("child_process"),fs=require("fs"),path=require("path"),os=require("os");
const EDGE="C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
exports.open=async function(url,w,h,dpr,port){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),"edgecdp"));
  const p=spawn(EDGE,["--headless=new","--remote-debugging-port="+port,"--user-data-dir="+dir,"--allow-file-access-from-files","--hide-scrollbars","--no-first-run","--force-color-profile=srgb","about:blank"],{stdio:"ignore"});
  let t;for(let i=0;i<80;i++){try{t=(await(await fetch(`http://127.0.0.1:${port}/json`)).json()).find(x=>x.type=="page");if(t)break}catch(e){}await new Promise(r=>setTimeout(r,150))}
  const ws=new WebSocket(t.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);
  let id=0;const wait={};let loaded;const load=new Promise(r=>loaded=r);
  ws.onmessage=m=>{const d=JSON.parse(m.data);if(d.id){const[a,b]=wait[d.id];delete wait[d.id];d.error?b(new Error(JSON.stringify(d.error))):a(d.result)}else if(d.method=="Page.loadEventFired")loaded();else if(d.method=="Runtime.exceptionThrown")console.log("頁面錯誤",JSON.stringify(d.params.exceptionDetails).slice(0,600))};
  const send=(method,params={})=>new Promise((a,b)=>{wait[++id]=[a,b];ws.send(JSON.stringify({id,method,params}))});
  await send("Page.enable");await send("Runtime.enable");
  await send("Emulation.setDeviceMetricsOverride",{width:w,height:h,deviceScaleFactor:dpr,mobile:false});
  await send("Page.navigate",{url});await load;
  const ev=async e=>{const r=await send("Runtime.evaluate",{expression:e,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw new Error(JSON.stringify(r.exceptionDetails).slice(0,900));return r.result.value};
  const shot=async(fmt="png",q)=>Buffer.from((await send("Page.captureScreenshot",{format:fmt,...(q?{quality:q}:{}),optimizeForSpeed:true})).data,"base64");
  const close=async()=>{try{await send("Browser.close")}catch(e){}p.kill();setTimeout(()=>{try{fs.rmSync(dir,{recursive:true,force:true})}catch(e){}},300)};
  return{send,ev,shot,close};
};
