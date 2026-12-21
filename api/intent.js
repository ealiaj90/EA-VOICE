export default async function handler(req, res) {
  const allowedOrigins = ["https://ealiaj90.github.io","https://ea-voice-ervist.vercel.app","https://ea-voice-git-main-ervist.vercel.app"];
  const origin=req.headers.origin;
  if(allowedOrigins.includes(origin)){res.setHeader("Access-Control-Allow-Origin",origin);res.setHeader("Vary","Origin");}
  res.setHeader("Access-Control-Allow-Methods","POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers","Content-Type");
  if(req.method==="OPTIONS")return res.status(204).end();
  if(req.method!=="POST")return res.status(405).json({error:"Method not allowed"});
  const key=process.env.GEMINI_API_KEY;
  if(!key)return res.status(500).json({error:"GEMINI_API_KEY mungon në Vercel."});
  try{
    const {text}=req.body||{};
    if(!text||typeof text!=="string"||text.length>1000)return res.status(400).json({error:"Komanda mungon ose është shumë e gjatë."});
    const prompt=`Ti je motori i qëllimeve i EA VOICE, asistent personal që kupton shqip dhe gjermanisht. Kthe VETËM JSON.
Lejohen action:
- "open_app": hap aplikacionin. app: whatsapp, youtube, google_maps, spotify, gmail, google, amazon, safari.
- "web_search": kërko në internet; query është kërkimi.
- "tell_time": trego orën.
- "tell_date": trego datën.
- "unknown": kërko sqarim.
Kupto formulime të ndryshme me të njëjtin kuptim, jo vetëm fjalë fikse. Për kërkesat për dërgim mesazhi, telefonata ose veprime që s'janë në listë, përdor unknown dhe mos pretendo se u kryen.
Kthe objektin me fushat action, app, query, reply. app/query bosh kur nuk duhen. reply një fjali të shkurtër në shqip.`;
    const response=await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",{
      method:"POST",headers:{"Content-Type":"application/json","x-goog-api-key":key},
      body:JSON.stringify({contents:[{role:"user",parts:[{text:prompt+"\n\nKërkesa: "+text}]}],generationConfig:{temperature:0,responseMimeType:"application/json"}})
    });
    const data=await response.json().catch(()=>({}));
    if(!response.ok){
      const busy=response.status===429||response.status===503||/high demand|overloaded|try again later/i.test(data?.error?.message||"");
      if(busy){
        const c=text.toLocaleLowerCase("sq").trim();
        const appRules=[
          ["whatsapp",/whats\s?app|mesazheve|mesazhe/],
          ["youtube",/youtube|video/],
          ["google_maps",/maps|hart[ëe]|navigim/],
          ["spotify",/spotify|muzik/],
          ["gmail",/gmail|email|e-mail/],
          ["amazon",/amazon/],
          ["google",/google/],
          ["safari",/safari|shfletues/]
        ];
        const found=appRules.find(([,pattern])=>pattern.test(c));
        if(found&&/(hap|hape|ma hap|dua|shko|çel|cel|përdor|perdor)/i.test(c))
          return res.status(200).json({action:"open_app",app:found[0],query:"",reply:"Gemini është i zënë për momentin. Po hap aplikacionin."});
        if(/sa është ora|sa eshte ora|ora tani/.test(c))return res.status(200).json({action:"tell_time",app:"",query:"",reply:"Po të tregoj orën."});
        if(/sa është data|sa eshte data|çfarë date|cfare date/.test(c))return res.status(200).json({action:"tell_date",app:"",query:"",reply:"Po të tregoj datën."});
        const search=c.match(/^(kërko|kerko|gjej|find)\s+(.+)/i);
        if(search)return res.status(200).json({action:"web_search",app:"",query:search[2],reply:"Gemini është i zënë për momentin. Po kërkoj në internet."});
        return res.status(200).json({action:"unknown",app:"",query:"",reply:"Gemini është përkohësisht i zënë. Provo përsëri pas pak ose thuaj një komandë më të thjeshtë."});
      }
      return res.status(response.status).json({error:data?.error?.message||"Gabim nga Gemini."});
    }
    const raw=(data?.candidates?.[0]?.content?.parts||[]).map(p=>p.text||"").join("").trim();
    let intent;try{intent=JSON.parse(raw)}catch{return res.status(502).json({error:"Gemini ktheu përgjigje të pavlefshme."})}
    const allowed=["open_app","web_search","tell_time","tell_date","unknown"];
    if(!allowed.includes(intent.action))intent={action:"unknown",app:"",query:"",reply:"Nuk e kuptova plotësisht kërkesën."};
    const apps=["whatsapp","youtube","google_maps","spotify","gmail","google","amazon","safari"];
    if(intent.action==="open_app"&&!apps.includes(intent.app))intent={action:"unknown",app:"",query:"",reply:"Nuk e kam lidhur ende këtë aplikacion."};
    return res.status(200).json({action:intent.action,app:intent.app||"",query:intent.query||"",reply:intent.reply||""});
  }catch(e){return res.status(500).json({error:e?.message||"Gabim gjatë analizimit të komandës."})}
}
