export default async function handler(req,res){
 const origins=["https://ealiaj90.github.io","https://ea-voice-ervist.vercel.app","https://ea-voice-git-main-ervist.vercel.app"];
 const origin=req.headers.origin;if(origins.includes(origin)){res.setHeader("Access-Control-Allow-Origin",origin);res.setHeader("Vary","Origin");}
 res.setHeader("Access-Control-Allow-Methods","POST, OPTIONS");res.setHeader("Access-Control-Allow-Headers","Content-Type");
 if(req.method==="OPTIONS")return res.status(204).end();if(req.method!=="POST")return res.status(405).json({error:"Method not allowed"});
 const key=process.env.GEMINI_API_KEY;if(!key)return res.status(500).json({error:"GEMINI_API_KEY mungon në Vercel."});
 try{
 const {text}=req.body||{};if(!text||typeof text!=="string"||text.length>1000)return res.status(400).json({error:"Komanda mungon ose është shumë e gjatë."});
 // Support natural commands such as: "Hap WhatsApp-in, gjej kontaktin Saimir dhe shkruaj natën e mirë vëlla."
 const normalized=text.toLocaleLowerCase("sq-AL").replace(/[’\x27]/g,"\x27");
 const contactMatch=normalized.match(/(?:hap|hape|hapë)\s+whatsapp(?:-in)?[, .]+(?:gjej|kërko|kerko)\s+(?:(?:kontaktin|emrin\s+e)\s+)?(.+?)\s+(?:dhe|edhe)\s+(?:shkruaj|thuaj|dërgo|dergo)\s+(?:një\s+mesazh\s+)?(.+?)[.!?]*$/i);
 if(contactMatch){
   let recipient=contactMatch[1].trim().replace(/[,.!?]+$/g,"");
   if(recipient.endsWith("it") && recipient.length>4) recipient=recipient.slice(0,-2);
   else if(recipient.endsWith("ës")) recipient=recipient.slice(0,-2)+"a";
   let message=contactMatch[2].trim().replace(/^["“]|["”]$/g,"").replace(/[.!?]+$/g,"");
   message=message.charAt(0).toLocaleUpperCase("sq-AL")+message.slice(1);
   return res.status(200).json({action:"whatsapp_message",app:"whatsapp",recipient,message,query:"",subject:"",body:"",date:"",time:"",reply:"Po përgatis mesazhin për "+recipient+" në WhatsApp."});
 }
 // Deterministic Albanian WhatsApp message handling: do not rely on the LLM for this common command.
 const waMatch=normalized.match(/(?:dërgo|dergo|shkruaj)\s+(.+?)\s+në\s+whatsapp\s+(?:një\s+)?mesazh\s+(?:duke\s+i\s+thënë|me\s+tekstin)\s+(.+?)[.!?]*$/i)
   || normalized.match(/(?:dërgo|dergo|shkruaj)\s+(.+?)\s+në\s+whatsapp\s*[:,]?\s*(?:një\s+)?(?:mesazh(?:in)?\s*)?["“]?(.+?)["”]?[.!?]*$/i);
 if(waMatch){
   let recipient=waMatch[1].trim().replace(/^(?:mesazh(?:in)?\s+)?/i,"").replace(/(?:\s+një)$/i,"");
   if(recipient.endsWith("ës")) recipient=recipient.slice(0,-2)+"a";
   else if(recipient.endsWith("e")) recipient=recipient.slice(0,-1)+"a";
   recipient=recipient.charAt(0).toLocaleUpperCase("sq-AL")+recipient.slice(1);
   let message=waMatch[2].trim().replace(/^["“]|["”]$/g,"").replace(/[.!?]+$/g,"");
   message=message.charAt(0).toLocaleUpperCase("sq-AL")+message.slice(1);
   return res.status(200).json({action:"whatsapp_message",app:"whatsapp",recipient,message,query:"",subject:"",body:"",date:"",time:"",reply:"Po përgatis mesazhin në WhatsApp."});
 }
 const prompt=`Ti je Dynamic Intent Engine i EA VOICE, asistent iPhone që kupton shqip dhe gjermanisht. Kthe VETËM JSON me fushat action, app, recipient, message, query, subject, body, date, time, reply.
Veprimet:
open_app (app whatsapp,youtube,google_maps,spotify,gmail,google,amazon,safari)
web_search (query)
tell_time
tell_date
whatsapp_message (recipient dhe message; vetëm përgatit mesazhin, mos pretendo dërgim)
sms_message (recipient dhe message; përgatit SMS)
phone_call (recipient; hap thirrjen)
email_compose (recipient,subject,body; përgatit email)
calendar_event (subject,date,time; kërkon konfirmim/Shortcuts)
reminder (subject,date,time; kërkon Shortcuts)
alarm (time; kërkon Shortcuts)
unknown.
RREGULL I RËNDËSISHËM: Kur kërkesa përmban njëkohësisht hapjen e WhatsApp-it dhe shkrimin/dërgimin e një mesazhi për dikë (p.sh. 'Hape WhatsApp-in dhe shkruaj Orides, Natën e mirë'), zgjidh gjithmonë action='whatsapp_message', JO open_app. Vendos recipient='Orida' dhe message='Natën e mirë'. Edhe kur fjalia fillon me 'Hape WhatsApp-in', nëse përmendet tekst për t'ia shkruar dikujt, është whatsapp_message. Nxirr emrin e personit dhe tekstin e mesazhit nga kërkesa. Nëse mungon mesazhi ose marrësi, përdor unknown dhe kërko informacion. Mos shpik numra telefoni ose adresa emaili. Për evente/kujtesa/alarm, ruaj datën/orën siç u tha, mos shpik datë. reply shkurt në shqip. Për çdo veprim që mund të dërgojë diçka, sqaro se do përgatitet dhe kërkon miratim. App dhe fushat e papërdorura bosh.`;
 const response=await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",{method:"POST",headers:{"Content-Type":"application/json","x-goog-api-key":key},body:JSON.stringify({contents:[{role:"user",parts:[{text:prompt+"\n\nKërkesa: "+text}]}],generationConfig:{temperature:0,responseMimeType:"application/json"}})});
 const data=await response.json().catch(()=>({}));if(!response.ok)return res.status(response.status).json({error:data?.error?.message||"Gabim nga Gemini."});
 const raw=(data?.candidates?.[0]?.content?.parts||[]).map(p=>p.text||"").join("").trim();let intent;try{intent=JSON.parse(raw)}catch{return res.status(502).json({error:"Përgjigje e pavlefshme nga Gemini."})}
 const actions=["open_app","web_search","tell_time","tell_date","whatsapp_message","sms_message","phone_call","email_compose","calendar_event","reminder","alarm","unknown"];
 if(!actions.includes(intent.action))return res.status(422).json({error:"Veprim i panjohur."});
 return res.status(200).json({action:intent.action,app:intent.app||"",recipient:intent.recipient||"",message:intent.message||"",query:intent.query||"",subject:intent.subject||"",body:intent.body||"",date:intent.date||"",time:intent.time||"",reply:intent.reply||""});
 }catch(e){return res.status(500).json({error:e?.message||"Gabim gjatë analizimit."})}
}