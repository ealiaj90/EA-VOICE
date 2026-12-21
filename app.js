const $=id=>document.getElementById(id);
const micButton=$("micButton"),orb=$("orb");
const SpeechRecognition=window.SpeechRecognition||window.webkitSpeechRecognition;
let recognition=null,listening=false;
function speak(text){if(!("speechSynthesis"in window))return;window.speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text);u.lang="sq-AL";u.rate=1;window.speechSynthesis.speak(u)}
function reply(text){$("assistantTitle").textContent="EA VOICE";$("assistantText").textContent=text;$("assistantReply").textContent=text;speak(text)}
function openPage(url,message){reply(message);setTimeout(()=>window.open(url,"_blank","noopener"),250)}
function executeCommand(raw){const c=raw.toLowerCase().trim();$("userCommand").textContent=raw;
if(c.includes("hap google"))return openPage("https://www.google.com","Po hap Google.");
if(c.includes("hap youtube"))return openPage("https://www.youtube.com","Po hap YouTube.");
if(c.includes("hap amazon"))return openPage("https://www.amazon.de","Po hap Amazon.");
if(c.includes("sa është ora")||c.includes("sa eshte ora"))return reply("Tani është ora "+new Date().toLocaleTimeString("sq-AL",{hour:"2-digit",minute:"2-digit"}));
if(c.startsWith("kërko ")||c.startsWith("kerko ")){const q=raw.replace(/^(kërko|kerko)\s+/i,"");return openPage("https://www.google.com/search?q="+encodeURIComponent(q),"Po kërkoj në internet për "+q)}
if(c.startsWith("hape faqen ")) {const q=raw.replace(/^hape faqen\s+/i,"").trim();return openPage("https://www.google.com/search?q="+encodeURIComponent(q),"Po kërkoj faqen "+q)}
reply("E kuptova komandën, por këtë veprim ende nuk e kam programuar.")}
function startListening(){if(!SpeechRecognition){reply("Ky shfletues nuk e mbështet njohjen e zërit. Do të shtojmë një motor tjetër zëri.");return}if(listening){recognition.stop();return}
recognition=new SpeechRecognition();recognition.lang="sq-AL";recognition.continuous=false;recognition.interimResults=true;
recognition.onstart=()=>{listening=true;orb.classList.add("listening");$("assistantTitle").textContent="Po të dëgjoj...";$("assistantText").textContent="Fol tani në shqip.";$("status").textContent="LISTENING";$("micLabel").textContent="PO DËGJOJ..."};
recognition.onresult=e=>{const r=e.results[e.results.length-1];$("userCommand").textContent=r[0].transcript;if(r.isFinal)executeCommand(r[0].transcript)};
recognition.onerror=e=>reply("Nuk u aktivizua mikrofoni: "+e.error+". Kontrollo lejen e mikrofonit në Safari.");
recognition.onend=()=>{listening=false;orb.classList.remove("listening");$("status").textContent="READY";$("micLabel").textContent="SHTYP PËR TË FOLUR"};
try{recognition.start()}catch(e){reply("Mikrofoni nuk mund të niset. Provo përsëri.")}}
micButton.addEventListener("click",startListening);
document.querySelectorAll("[data-command]").forEach(b=>b.addEventListener("click",()=>executeCommand(b.dataset.command)));
if("serviceWorker"in navigator&&location.protocol==="https:"){window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}))}
