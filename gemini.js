// Calls Google's free-tier Gemini API to turn a guest's freeform WhatsApp
// reply into structured data. We ask Gemini to return ONLY JSON matching
// an exact shape, so the rest of the app never has to "understand" text —
// it just reads fields off an object.
export async function parseGuestReply(messageText) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error('GEMINI_API_KEY is not set');

  const prompt = `You are extracting structured RSVP data from a wedding guest's WhatsApp reply.
Reply with ONLY valid JSON, no explanation, no markdown fences, matching exactly this shape:
{
  "intent": "confirm_yes" | "confirm_no" | "tentative" | "provide_headcount" | "provide_arrival" | "provide_departure" | "provide_dietary" | "unrelated",
  "headcount": number or null,
  "arrival_details": string or null,
  "departure_details": string or null,
  "dietary_notes": string or null,
  "confidence": number between 0 and 1
}

Guest message: "${messageText.replace(/"/g, "'")}"`;

  const response = await fetch(
    'https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=' + apiKey,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0, responseMimeType: 'application/json' },
      }),
    }
  );

  if (!response.ok) {
    const errText = await response.text();
    throw new Error('Gemini API error: ' + errText);
  }

  const data = await response.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error('No response text from Gemini');

  const cleaned = text.replace(/```json|```/g, '').trim();
  return JSON.parse(cleaned);
}
