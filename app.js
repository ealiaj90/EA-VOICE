const $=id=>document.getElementById(id);
const micButton=$("micButton"),orb=$("orb");
const API_URL="https://ea-voice-ervist.vercel.app/api/transcribe";
const INTENT_URL="https://ea-voice-ervist.vercel.app/api/intent";
let mediaStream=null,recorder=null,chunks=[],recording=false;
function setStatus(s){$("status").textContent=s}
function speak(text){if(!("speechSynthesis"in window))return;window.speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text);u.lang="sq-AL";u.rate=1;window.speechSynthesis.speak(u)}
function reply(text){$("assistantTitle").textContent="EA VOICE";$("assistantText").textContent=text;$("assistantReply").textContent=text;speak(text)}
function openPage(url,message){reply(message);setTimeout(()=>{window.location.href=url},250)}
function appUrl(app){
const urls={whatsapp:"https://wa.me/",youtube:"https://www.youtube.com/",google_maps:"https://www.google.com/maps",spotify:"https://open.spotify.com/",gmail:"https://mail.google.com/",google:"https://www.google.com/",amazon:"https://www.amazon.de/",safari:"https://www.apple.com/safari/"};
return urls[app]||null;
}
function executeIntent(intent,raw){
$("userCommand").textContent=raw;
switch(intent.action){
case "open_app":{const url=appUrl(intent.app);if(url)return openPage(url,intent.reply||"Po hap aplikacionin.");break;}
case "web_search":if(intent.query)return openPage("https://www.google.com/search?q="+encodeURIComponent(intent.query),intent.reply||"Po kërkoj në internet.");break;
case "tell_time":return reply("Tani është ora "+new Date().toLocaleTimeString("sq-AL",{hour:"2-digit",minute:"2-digit"}));
case "tell_date":return reply("Sot është "+new Date().toLocaleDateString("sq-AL",{weekday:"long",year:"numeric",month:"long",day:"numeric"}));
case "unknown":return reply(intent.reply||"Nuk e kuptova. Ma thuaj edhe një herë.");
}
reply("Nuk arrita ta kryej këtë veprim. Provo ta thuash ndryshe.");
}
async function understandAndExecute(raw){
$("userCommand").textContent=raw;setStatus("DUKE KUPTUAR");$("assistantTitle").textContent="Po kuptoj kërkesën...";$("assistantText").textContent="Gemini po përcakton veprimin, edhe nëse e formulon ndryshe.";
try{
const response=await fetch(INTENT_URL,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({text:raw})});
const data=await response.json().catch(()=>({}));
if(!response.ok)throw new Error(data.error||"Nuk u analizua komanda.");
executeIntent(data,raw);
}catch(e){reply("Nuk u analizua komanda: "+(e.message||e));}
finally{setStatus("READY");}
}
function blobToBase64(blob){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(",")[1]);reader.onerror=()=>reject(new Error("Nuk u lexua regjistrimi audio."));reader.readAsDataURL(blob);});}
async function transcribe(blob){try{setStatus("DUKE PËRPUNUAR");$("assistantTitle").textContent="Po përpunoj zërin...";$("assistantText").textContent="Gemini po njeh shqipen ose gjermanishten.";
const audio=await blobToBase64(blob);const response=await fetch(API_URL,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({audio,mimeType:blob.type||"audio/mp4"})});
const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data.error||"Gabim gjatë lidhjes me Gemini.");
const text=(data.text||"").trim();if(!text){reply("Nuk arrita të kuptoj fjalët. Fol më afër mikrofonit dhe provo përsëri.");return;}await understandAndExecute(text);
}catch(e){reply("Nuk u përpunua audio: "+(e.message||e)+". Kontrollo lidhjen me Gemini.");}
finally{setStatus("READY");orb.classList.remove("listening");micButton.textContent="🎙️";$("micLabel").textContent="SHTYP PËR TË FOLUR";}}
async function startRecording(){if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){reply("Regjistrimi i audios nuk mbështetet nga ky shfletues.");return}
try{mediaStream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,channelCount:1}});chunks=[];
const mime=["audio/mp4","audio/webm;codecs=opus","audio/webm"].find(t=>MediaRecorder.isTypeSupported(t));
recorder=new MediaRecorder(mediaStream,mime?{mimeType:mime}:undefined);recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
recorder.onstop=()=>{const blob=new Blob(chunks,{type:recorder.mimeType||"audio/mp4"});mediaStream.getTracks().forEach(t=>t.stop());mediaStream=null;recording=false;transcribe(blob)};
recorder.start();recording=true;orb.classList.add("listening");micButton.textContent="⏹️";setStatus("LISTENING");$("assistantTitle").textContent="Po të dëgjoj...";$("assistantText").textContent="Fol shqip ose gjermanisht. Shtyp përsëri për ta përfunduar.";$("micLabel").textContent="SHTYP PËR TË NDALUAR";
}catch(e){if(mediaStream)mediaStream.getTracks().forEach(t=>t.stop());mediaStream=null;reply("Nuk u lejua mikrofoni: "+(e.name||e)+". Kontrollo lejen e shfletuesit.");}}
micButton.addEventListener("click",()=>{if(recording){recorder.stop();$("micLabel").textContent="PO PËRPUNOJ...";return}startRecording()});
document.querySelectorAll("[data-command]").forEach(b=>b.addEventListener("click",()=>understandAndExecute(b.dataset.command)));
if("serviceWorker"in navigator&&location.protocol==="https:"){window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}))}
