const $=id=>document.getElementById(id);
const micButton=$("micButton"),orb=$("orb");
const API_URL="https://ea-voice-ervist.vercel.app/api/transcribe";
let mediaStream=null,recorder=null,chunks=[],recording=false;
function setStatus(s){$("status").textContent=s}
function speak(text){if(!("speechSynthesis"in window))return;window.speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text);u.lang="sq-AL";u.rate=1;window.speechSynthesis.speak(u)}
function reply(text){$("assistantTitle").textContent="EA VOICE";$("assistantText").textContent=text;$("assistantReply").textContent=text;speak(text)}
function openPage(url,message){reply(message);window.location.href=url}
function executeCommand(raw){const c=raw.toLowerCase().trim();$("userCommand").textContent=raw;
if(c.includes("hap google")||c.includes("çel google")||c.includes("cel google"))return openPage("https://www.google.com","Po hap Google.");
if(c.includes("hap youtube")||c.includes("çel youtube")||c.includes("cel youtube"))return openPage("https://www.youtube.com","Po hap YouTube.");
if(c.includes("hap amazon")||c.includes("çel amazon")||c.includes("cel amazon"))return openPage("https://www.amazon.de","Po hap Amazon.");
if(c.includes("sa është ora")||c.includes("sa eshte ora")||c.includes("sa është ora tani"))return reply("Tani është ora "+new Date().toLocaleTimeString("sq-AL",{hour:"2-digit",minute:"2-digit"}));
if(c.startsWith("kërko ")||c.startsWith("kerko ")){const q=raw.replace(/^(kërko|kerko)\s+/i,"");return openPage("https://www.google.com/search?q="+encodeURIComponent(q),"Po kërkoj në internet për "+q)}
if(c.startsWith("hape faqen ")||c.startsWith("hap faqen ")){const q=raw.replace(/^(hape|hap) faqen\s+/i,"").trim();return openPage("https://www.google.com/search?q="+encodeURIComponent(q),"Po kërkoj faqen "+q)}
if(c.includes("sa është data")||c.includes("sa eshte data"))return reply("Sot është "+new Date().toLocaleDateString("sq-AL",{weekday:"long",year:"numeric",month:"long",day:"numeric"}));
reply("E dëgjova: "+raw+". Kjo komandë ende nuk është lidhur me një veprim.");}
function blobToBase64(blob){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(",")[1]);reader.onerror=()=>reject(new Error("Nuk u lexua regjistrimi audio."));reader.readAsDataURL(blob);});}
async function transcribe(blob){try{setStatus("DUKE PËRPUNUAR");$("assistantTitle").textContent="Po përpunoj zërin...";$("assistantText").textContent="Gemini po njeh shqipen ose gjermanishten.";
const audio=await blobToBase64(blob);
const response=await fetch(API_URL,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({audio,mimeType:blob.type||"audio/mp4"})});
const data=await response.json().catch(()=>({}));
if(!response.ok)throw new Error(data.error||"Gabim gjatë lidhjes me Gemini.");
const text=(data.text||"").trim();if(!text){reply("Nuk arrita të kuptoj fjalët. Fol më afër mikrofonit dhe provo përsëri.");return;}executeCommand(text);
}catch(e){reply("Nuk u përpunua audio: "+(e.message||e)+". Kontrollo API Key në Vercel dhe provo përsëri.");}
finally{setStatus("READY");orb.classList.remove("listening");micButton.textContent="🎙️";$("micLabel").textContent="SHTYP PËR TË FOLUR";}}
async function startRecording(){if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){reply("Regjistrimi i audios nuk mbështetet nga ky shfletues.");return}
try{mediaStream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,channelCount:1}});chunks=[];
const mime=["audio/mp4","audio/webm;codecs=opus","audio/webm"].find(t=>MediaRecorder.isTypeSupported(t));
recorder=new MediaRecorder(mediaStream,mime?{mimeType:mime}:undefined);
recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
recorder.onstop=()=>{const blob=new Blob(chunks,{type:recorder.mimeType||"audio/mp4"});mediaStream.getTracks().forEach(t=>t.stop());mediaStream=null;recording=false;transcribe(blob)};
recorder.start();recording=true;orb.classList.add("listening");micButton.textContent="⏹️";setStatus("LISTENING");$("assistantTitle").textContent="Po të dëgjoj...";$("assistantText").textContent="Fol shqip ose gjermanisht. Shtyp përsëri për ta përfunduar.";$("micLabel").textContent="SHTYP PËR TË NDALUAR";
}catch(e){if(mediaStream)mediaStream.getTracks().forEach(t=>t.stop());mediaStream=null;reply("Nuk u lejua mikrofoni: "+(e.name||e)+". Kontrollo lejen e shfletuesit.");}}
micButton.addEventListener("click",()=>{if(recording){recorder.stop();$("micLabel").textContent="PO PËRPUNOJ...";return}startRecording();});
document.querySelectorAll("[data-command]").forEach(b=>b.addEventListener("click",()=>executeCommand(b.dataset.command)));
if("serviceWorker"in navigator&&location.protocol==="https:"){window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}))}
