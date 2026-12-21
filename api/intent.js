export default async function handler(req, res) {
  const allowedOrigins = ["https://ealiaj90.github.io","https://ea-voice-ervist.vercel.app","https://ea-voice-git-main-ervist.vercel.app"];
  const origin = req.headers.origin;
  if (allowedOrigins.includes(origin)) { res.setHeader("Access-Control-Allow-Origin", origin); res.setHeader("Vary", "Origin"); }
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") return res.status(405).json({error:"Method not allowed"});
  const key = process.env.GEMINI_API_KEY;
  if (!key) return res.status(500).json({error:"GEMINI_API_KEY mungon në Vercel."});
  try {
    const { text } = req.body || {};
    if (!text || typeof text !== "string" || text.length > 1000) return res.status(400).json({error:"Komanda mungon ose është shumë e gjatë."});
    const prompt = `Ti je motori i qëllimeve (intent engine) i EA VOICE, asistent personal që kupton shqip dhe gjermanisht. Analizo kërkesën e përdoruesit dhe kthe VETËM JSON sipas skemës.
Lejohen vetëm këto action:
- "open_app": hap një aplikacion të njohur. app duhet të jetë një nga: whatsapp, youtube, google_maps, spotify, gmail, google, amazon, safari.
- "web_search": kërko në internet. query është kërkimi.
- "tell_time": trego orën.
- "tell_date": trego datën.
- "unknown": kërko sqarim të shkurtër.
Mos pretendo se mund të dërgosh mesazhe, të lexosh biseda, të bësh telefonata, të ndryshosh cilësime ose të kryesh veprime që nuk janë në listë. Për kërkesa të tilla përdor unknown dhe shpjego shkurt se ky veprim nuk është lidhur ende.
Kupto formulime të ndryshme që kanë të njëjtin kuptim. Për "hap", "ma hap", "dua të përdor", "shko te" dhe emra aplikacionesh, zgjidh open_app kur qëllimi është i qartë. Nëse përdoruesi thotë "kërko/gjej" diçka, zgjidh web_search.
Përgjigjja duhet të jetë JSON objekt me fushat: action, app, query, reply. Vendos app/query si string bosh kur nuk duhen. reply është një fjali e shkurtër në shqip.`;
    const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent", {
      method:"POST", headers:{"Content-Type":"application/json","x-goog-api-key":key},
      body:JSON.stringify({contents:[{role:"user",parts:[{text:prompt+"\n\nKërkesa: "+text}]}],generationConfig:{temperature:0,responseMimeType:"application/json"}})
    });
    const data=await response.json();
    if(!response.ok) return res.status(response.status).json({error:data?.error?.message||"Gabim nga Gemini."});
    const raw=(data?.candidates?.[0]?.content?.parts||[]).map(p=>p.text||"").join("").trim();
    let intent; try { intent=JSON.parse(raw); } catch { return res.status(502).json({error:"Gemini ktheu përgjigje të pavlefshme."}); }
    const allowed=["open_app","web_search","tell_time","tell_date","unknown"];
    if(!allowed.includes(intent.action)) intent={action:"unknown",app:"",query:"",reply:"Nuk e kuptova plotësisht kërkesën."};
    const apps=["whatsapp","youtube","google_maps","spotify","gmail","google","amazon","safari"];
    if(intent.action==="open_app"&&!apps.includes(intent.app)) intent={action:"unknown",app:"",query:"",reply:"Nuk e kam lidhur ende këtë aplikacion."};
    return res.status(200).json({action:intent.action,app:intent.app||"",query:intent.query||"",reply:intent.reply||""});
  } catch(e) { return res.status(500).json({error:e?.message||"Gabim gjatë analizimit të komandës."}); }
}
