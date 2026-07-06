import { getAgencyFromRequest } from '../../../lib/verifyUser';
import { requireActiveSubscription } from '../../../lib/subscriptionGuard';
import { supabaseAdmin } from '../../../lib/supabaseAdmin';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const agencyId = await getAgencyFromRequest(req);
  if (!agencyId) {
    return res.status(401).json({ error: 'Not authenticated' });
  }

  const active = await requireActiveSubscription(agencyId);
  if (!active) {
    return res.status(403).json({
      error: 'Your subscription is not active. Activate it to send RSVP messages.',
    });
  }

  const { data: agency } = await supabaseAdmin
    .from('agencies')
    .select('name')
    .eq('id', agencyId)
    .single();
  const agencyName = agency?.name || 'Our team';

  const { data: guests, error } = await supabaseAdmin
    .from('guests')
    .select('*')
    .eq('agency_id', agencyId)
    .eq('rsvp_status', 'not_sent');

  if (error) {
    return res.status(500).json({ error: error.message });
  }
  if (!guests || guests.length === 0) {
    return res.status(200).json({ success: true, sent: 0, message: 'No pending guests to message.' });
  }

  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  const fromNumber = process.env.TWILIO_WHATSAPP_FROM;

  if (!accountSid || !authToken || !fromNumber) {
    return res.status(500).json({ error: 'Twilio is not configured. Check your environment variables.' });
  }

  const authHeader = 'Basic ' + Buffer.from(accountSid + ':' + authToken).toString('base64');
  let sentCount = 0;
  const failures = [];

  for (const guest of guests) {
    const body =
      'Hi ' + guest.name + '! This is ' + agencyName + ' confirming your invite for the ' + guest.occasion + '. ' +
      'Please reply YES or NO to confirm, and let us know your travel plans if you are joining us!';

    try {
      const response = await fetch(
        'https://api.twilio.com/2010-04-01/Accounts/' + accountSid + '/Messages.json',
        {
          method: 'POST',
          headers: {
            Authorization: authHeader,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: new URLSearchParams({
            From: fromNumber,
            To: 'whatsapp:' + guest.phone,
            Body: body,
          }),
        }
      );

      const result = await response.json();

      if (response.ok) {
        sentCount++;
        await supabaseAdmin.from('guests').update({ rsvp_status: 'sent' }).eq('id', guest.id);
        await supabaseAdmin.from('messages').insert({
          agency_id: agencyId,
          guest_id: guest.id,
          direction: 'outbound',
          body,
        });
      } else {
        failures.push({ guest: guest.name, error: result.message || 'Unknown Twilio error' });
      }
    } catch (e) {
      failures.push({ guest: guest.name, error: e.message });
    }
  }

  return res.status(200).json({ success: true, sent: sentCount, failures });
}
