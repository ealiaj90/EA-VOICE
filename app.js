const $=id=>document.getElementById(id);
const micButton=$("micButton"),orb=$("orb");
const API_URL="https://ea-voice-ervist.vercel.app/api/transcribe",INTENT_URL="https://ea-voice-ervist.vercel.app/api/intent";
let mediaStream=null,recorder=null,chunks=[],recording=false;
function setStatus(s){$("status").textContent=s}
function speak(t){if(!("speechSynthesis"in window))return;window.speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(t);u.lang="sq-AL";u.rate=1;window.speechSynthesis.speak(u)}
function reply(t){$("assistantTitle").textContent="EA VOICE";$("assistantText").textContent=t;$("assistantReply").textContent=t;speak(t)}
function launch(url,msg){reply(msg);setTimeout(()=>{location.href=url},300)}
function appUrl(a){return({whatsapp:"https://wa.me/",youtube:"https://www.youtube.com/",google_maps:"https://www.google.com/maps",spotify:"https://open.spotify.com/",gmail:"https://mail.google.com/",google:"https://www.google.com/",amazon:"https://www.amazon.de/",safari:"https://www.apple.com/safari/"})[a]}
function shortcut(name,input){return "shortcuts://run-shortcut?name="+encodeURIComponent(name)+"&input=text&text="+encodeURIComponent(input)}
function executeIntent(i,raw){
 $("userCommand").textContent=raw;
 const rec=(i.recipient||"").trim(),msg=(i.message||"").trim();
 switch(i.action){
 case"open_app":{const u=appUrl(i.app);if(u)return launch(u,i.reply||"Po hap aplikacionin.");break}
 case"web_search":if(i.query)return launch("https://www.google.com/search?q="+encodeURIComponent(i.query),"Po kërkoj në internet.");break;
 case"tell_time":return reply("Tani është ora "+new Date().toLocaleTimeString("sq-AL",{hour:"2-digit",minute:"2-digit"}));
 case"tell_date":return reply("Sot është "+new Date().toLocaleDateString("sq-AL",{weekday:"long",year:"numeric",month:"long",day:"numeric"}));
 case"whatsapp_message":if(rec&&msg){const payload=JSON.stringify({action:"whatsapp_message",recipient:rec,message:msg});return launch(shortcut("EA VOICE WhatsApp",payload),"Po kërkoj kontaktin "+rec+" dhe po përgatis mesazhin në WhatsApp.");}if(msg)return launch("whatsapp://send?text="+encodeURIComponent(msg),"Mesazhi u përgatit në WhatsApp. Zgjidh kontaktin dhe shtyp Send.");break;
 case"sms_message":if(rec&&msg)return launch("sms:"+encodeURIComponent(rec)+"&body="+encodeURIComponent(msg),"SMS u përgatit për "+rec+". Kontrolloje dhe shtyp Send.");break;
 case"phone_call":if(rec)return launch("shortcuts://run-shortcut?name="+encodeURIComponent("EA VOICE Call Contact")+"&input=text&text="+encodeURIComponent(rec),"Po kërkoj kontaktin "+rec+" për telefonatë. Nëse Shortcut nuk është krijuar, shiko udhëzimet më poshtë.");break;
 case"email_compose":return launch("mailto:"+encodeURIComponent(rec)+"?subject="+encodeURIComponent(i.subject||"")+"&body="+encodeURIComponent(i.body||msg),"Emaili u përgatit. Kontrolloje para dërgimit.");
 case"calendar_event":case"reminder":case"alarm":{const payload=JSON.stringify({action:i.action,title:i.subject||msg||raw,date:i.date||"",time:i.time||""});const name=i.action==="calendar_event"?"EA VOICE Calendar":i.action==="reminder"?"EA VOICE Reminder":"EA VOICE Alarm";return launch(shortcut(name,payload),"Kërkesa u përgatit. Për ta krijuar automatikisht, duhet të konfigurojmë Shortcut-in përkatës në iPhone.");}
 case"unknown":return reply(i.reply||"Më duhet pak më shumë informacion. Ma thuaj edhe një herë.");
 }
 reply(i.reply||"Nuk arrita ta kryej këtë veprim. Mund të më japësh më shumë hollësi?");
}
async function understandAndExecute(raw){
 $("userCommand").textContent=raw;setStatus("DUKE KUPTUAR");$("assistantTitle").textContent="Po kuptoj kërkesën...";$("assistantText").textContent="Gemini po zgjedh veprimin e duhur.";
 try{const r=await fetch(INTENT_URL,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({text:raw})});const d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.error||"Gabim Gemini.");executeIntent(d,raw)}
 catch(e){reply("Nuk u analizua komanda: "+e.message)}finally{setStatus("READY")}
}
function blobToBase64(b){return new Promise((ok,no)=>{const f=new FileReader();f.onload=()=>ok(String(f.result).split(",")[1]);f.onerror=()=>no(Error("Nuk u lexua audio."));f.readAsDataURL(b)})}
async function transcribe(b){try{setStatus("DUKE PËRPUNUAR");$("assistantTitle").textContent="Po përpunoj zërin...";$("assistantText").textContent="Gemini po njeh shqipen ose gjermanishten.";const audio=await blobToBase64(b);const r=await fetch(API_URL,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({audio,mimeType:b.type||"audio/mp4"})});const d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.error||"Gabim Gemini.");const t=(d.text||"").trim();if(!t)return reply("Nuk arrita të kuptoj fjalët.");await understandAndExecute(t)}catch(e){reply("Gabim: "+e.message)}finally{setStatus("READY");orb.classList.remove("listening");micButton.textContent="🎙️";$("micLabel").textContent="SHTYP PËR TË FOLUR"}}
async function startRecording(){if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder)return reply("Mikrofoni nuk mbështetet.");try{mediaStream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,channelCount:1}});chunks=[];const mime=["audio/mp4","audio/webm;codecs=opus","audio/webm"].find(t=>MediaRecorder.isTypeSupported(t));recorder=new MediaRecorder(mediaStream,mime?{mimeType:mime}:undefined);recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};recorder.onstop=()=>{const b=new Blob(chunks,{type:recorder.mimeType||"audio/mp4"});mediaStream.getTracks().forEach(t=>t.stop());mediaStream=null;recording=false;transcribe(b)};recorder.start();recording=true;orb.classList.add("listening");micButton.textContent="⏹️";setStatus("LISTENING");$("assistantTitle").textContent="Po të dëgjoj...";$("assistantText").textContent="Fol shqip ose gjermanisht. Shtyp përsëri për ta ndaluar.";$("micLabel").textContent="SHTYP PËR TË NDALUAR"}catch(e){if(mediaStream)mediaStream.getTracks().forEach(t=>t.stop());mediaStream=null;reply("Nuk u lejua mikrofoni: "+e.name)}}
micButton.addEventListener("click",()=>{if(recording){recorder.stop();$("micLabel").textContent="PO PËRPUNOJ..."}else startRecording()});
document.querySelectorAll("[data-command]").forEach(b=>b.addEventListener("click",()=>understandAndExecute(b.dataset.command)));
if("serviceWorker"in navigator&&location.protocol==="https:")addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
