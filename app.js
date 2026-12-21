const $=id=>document.getElementById(id);
const micButton=$("micButton"),orb=$("orb");
let mediaStream=null,recorder=null,chunks=[],recording=false,asr=null,loadingModel=null;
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
async function loadWhisper(){if(asr)return asr;if(loadingModel)return loadingModel;
loadingModel=(async()=>{setStatus("DUKE NGARKUAR");$("assistantTitle").textContent="Po përgatit zërin...";$("assistantText").textContent="Po shkarkohet Whisper Base për njohje më të mirë të shqipes. Herën e parë mund të zgjasë.";
const {pipeline,env}=await import("https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2");
env.allowLocalModels=false;env.useBrowserCache=true;
asr=await pipeline("automatic-speech-recognition","Xenova/whisper-base",{dtype:"q8",progress_callback:p=>{if(p.status==="progress"&&p.total){const n=Math.round(p.loaded/p.total*100);$("assistantText").textContent="Po shkarkohet modeli i zërit: "+n+"%";}}});
return asr;})();try{return await loadingModel}catch(e){loadingModel=null;asr=null;throw e}}
async function to16k(blob){const Ctx=window.AudioContext||window.webkitAudioContext;if(!Ctx)throw new Error("AudioContext nuk mbështetet");const ctx=new Ctx();try{const buf=await ctx.decodeAudioData(await blob.arrayBuffer());const input=buf.getChannelData(0);const ratio=buf.sampleRate/16000;const length=Math.floor(input.length/ratio);const out=new Float32Array(length);for(let i=0;i<length;i++){const pos=i*ratio;const a=Math.floor(pos),b=Math.min(a+1,input.length-1),f=pos-a;out[i]=input[a]*(1-f)+input[b]*f;}return out;}finally{await ctx.close()}}
async function transcribe(blob){try{setStatus("DUKE PËRPUNUAR");$("assistantTitle").textContent="Po përpunoj zërin...";$("assistantText").textContent="Po e kthej regjistrimin në tekst shqip.";
const model=await loadWhisper();const audio=await to16k(blob);const result=await model(audio,{language:"albanian",task:"transcribe",chunk_length_s:20,stride_length_s:4});const text=(result.text||"").trim();if(!text){reply("Nuk arrita të kuptoj fjalët. Fol më afër mikrofonit dhe provo përsëri.");return}executeCommand(text);
}catch(e){reply("Nuk u përpunua audio: "+(e.message||e)+". Kontrollo internetin dhe provo përsëri.");}finally{setStatus("READY");orb.classList.remove("listening");micButton.textContent="🎙️";$("micLabel").textContent="SHTYP PËR TË FOLUR";}}
async function startRecording(){if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){reply("Regjistrimi i audios nuk mbështetet nga ky shfletues. Hape në Safari ose Chrome të përditësuar.");return}
try{mediaStream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,channelCount:1}});chunks=[];const mime=["audio/mp4","audio/webm;codecs=opus","audio/webm"].find(t=>MediaRecorder.isTypeSupported(t));recorder=new MediaRecorder(mediaStream,mime?{mimeType:mime}:undefined);recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};recorder.onstop=()=>{const blob=new Blob(chunks,{type:recorder.mimeType||"audio/mp4"});mediaStream.getTracks().forEach(t=>t.stop());mediaStream=null;recording=false;transcribe(blob)};recorder.start();recording=true;orb.classList.add("listening");micButton.textContent="⏹️";setStatus("LISTENING");$("assistantTitle").textContent="Po të dëgjoj...";$("assistantText").textContent="Fol shqip. Shtyp përsëri për ta përfunduar."; $("micLabel").textContent="SHTYP PËR TË NDALUAR";
}catch(e){if(mediaStream)mediaStream.getTracks().forEach(t=>t.stop());mediaStream=null;reply("Nuk u lejua mikrofoni: "+(e.name||e)+". Kontrollo lejen e shfletuesit.");}}
micButton.addEventListener("click",()=>{if(recording){recorder.stop();$("micLabel").textContent="PO PËRPUNOJ...";return}startRecording();});
document.querySelectorAll("[data-command]").forEach(b=>b.addEventListener("click",()=>executeCommand(b.dataset.command)));
if("serviceWorker"in navigator&&location.protocol==="https:"){window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}))}
