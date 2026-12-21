export default async function handler(req, res) {
  const allowedOrigins = [
    "https://ealiaj90.github.io",
    "https://ea-voice-ervist.vercel.app",
    "https://ea-voice-git-main-ervist.vercel.app"
  ];
  const origin = req.headers.origin;
  if (allowedOrigins.includes(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
  }
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  const key = process.env.GEMINI_API_KEY;
  if (!key) return res.status(500).json({ error: "GEMINI_API_KEY mungon në Vercel Environment Variables." });

  try {
    const { audio, mimeType } = req.body || {};
    if (!audio || typeof audio !== "string" || !mimeType || typeof mimeType !== "string") {
      return res.status(400).json({ error: "Audio ose formati i audios mungon." });
    }
    if (audio.length > 5_500_000) {
      return res.status(413).json({ error: "Regjistrimi është shumë i gjatë. Provo një komandë më të shkurtër." });
    }

    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": key
        },
        body: JSON.stringify({
          contents: [{
            role: "user",
            parts: [
              { text: "Transkripto saktësisht fjalët që dëgjon në këtë audio. Folësi mund të flasë shqip (Albanian) ose gjermanisht (German), edhe duke i përzier. Ruaj gjuhën origjinale; mos përkthe, mos përmblidh, mos shto shpjegime dhe mos shpik fjalë. Kthe vetëm tekstin e dëgjuar." },
              { inline_data: { mime_type: mimeType, data: audio } }
            ]
          }],
          generationConfig: { temperature: 0 }
        })
      }
    );

    const data = await response.json();
    if (!response.ok) {
      const message = data?.error?.message || "Gabim nga Gemini API.";
      return res.status(response.status).json({ error: message });
    }
    const transcript = (data?.candidates?.[0]?.content?.parts || [])
      .map(part => part.text || "")
      .join(" ")
      .trim();
    if (!transcript) return res.status(422).json({ error: "Gemini nuk arriti të dallojë fjalët në audio." });
    return res.status(200).json({ text: transcript });
  } catch (error) {
    return res.status(500).json({ error: error?.message || "Gabim gjatë përpunimit të audios." });
  }
}
