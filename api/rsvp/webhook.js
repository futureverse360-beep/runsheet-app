import { supabaseAdmin } from '../../../lib/supabaseAdmin';
import { parseGuestReply } from '../../../lib/gemini';

// This route is PUBLIC on purpose — Twilio calls it directly whenever a guest
// replies on WhatsApp. It has no user login, so it must never trust anything
// in the request except the guest's phone number, which it uses to look up
// the correct guest row.
export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).send('Method not allowed');
  }

  const from = (req.body.From || '').replace('whatsapp:', '');
  const messageBody = req.body.Body || '';

  res.setHeader('Content-Type', 'text/xml');

  if (!from || !messageBody) {
    return res.status(200).send('<Response></Response>');
  }

  const { data: guest, error } = await supabaseAdmin
    .from('guests')
    .select('*')
    .eq('phone', from)
    .order('created_at', { ascending: false })
    .limit(1)
    .single();

  if (error || !guest) {
    // We don't recognize this number — still acknowledge Twilio so it
    // doesn't retry, but there's nothing to update.
    return res.status(200).send('<Response></Response>');
  }

  await supabaseAdmin.from('messages').insert({
    agency_id: guest.agency_id,
    guest_id: guest.id,
    direction: 'inbound',
    body: messageBody,
  });

  let parsed;
  try {
    parsed = await parseGuestReply(messageBody);
  } catch (e) {
    parsed = { intent: 'unrelated', confidence: 0 };
  }

  const updates = {};
  if (parsed.confidence >= 0.5) {
    if (parsed.intent === 'confirm_yes') updates.rsvp_status = 'confirmed_yes';
    if (parsed.intent === 'confirm_no') updates.rsvp_status = 'confirmed_no';
    if (parsed.headcount) updates.headcount = parsed.headcount;
    if (parsed.arrival_details) updates.arrival_details = parsed.arrival_details;
    if (parsed.departure_details) updates.departure_details = parsed.departure_details;
    if (parsed.dietary_notes) updates.dietary_notes = parsed.dietary_notes;
  }

  if (Object.keys(updates).length > 0) {
    await supabaseAdmin.from('guests').update(updates).eq('id', guest.id);
  }

  return res.status(200).send('<Response></Response>');
}

// Twilio sends this as standard form-encoded data, which Next.js parses
// into req.body automatically — no special config needed here.
