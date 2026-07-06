import { getAgencyFromRequest } from '../../../lib/verifyUser';
import { supabaseAdmin } from '../../../lib/supabaseAdmin';

// A small, dependency-free CSV parser. Handles quoted fields containing commas.
function splitCsvLine(line) {
  const result = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === ',' && !inQuotes) {
      result.push(current);
      current = '';
    } else {
      current += char;
    }
  }
  result.push(current);
  return result;
}

function parseCsv(text) {
  const lines = text.trim().split(/\r?\n/);
  if (lines.length === 0) return [];
  const headers = splitCsvLine(lines[0]).map((h) => h.trim().toLowerCase());
  const rows = [];
  for (let i = 1; i < lines.length; i++) {
    if (!lines[i].trim()) continue;
    const values = splitCsvLine(lines[i]);
    const row = {};
    headers.forEach((h, idx) => {
      row[h] = (values[idx] || '').trim();
    });
    rows.push(row);
  }
  return rows;
}

function normalizePhone(phone) {
  let cleaned = phone.replace(/[^0-9+]/g, '');
  if (!cleaned.startsWith('+')) {
    cleaned = '+' + cleaned;
  }
  return cleaned;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const agencyId = await getAgencyFromRequest(req);
  if (!agencyId) {
    return res.status(401).json({ error: 'Not authenticated' });
  }

  const { csvText } = req.body || {};
  if (!csvText || typeof csvText !== 'string') {
    return res.status(400).json({ error: 'Missing csvText' });
  }

  let rows;
  try {
    rows = parseCsv(csvText);
  } catch (e) {
    return res.status(400).json({ error: 'Could not parse CSV: ' + e.message });
  }

  const guestRows = rows
    .filter((r) => r.name && r.phone)
    .map((r) => ({
      agency_id: agencyId,
      name: r.name,
      phone: normalizePhone(r.phone),
      occasion: r.occasion || 'wedding',
      headcount: parseInt(r.headcount || '1', 10) || 1,
      rsvp_status: 'not_sent',
    }));

  if (guestRows.length === 0) {
    return res.status(400).json({
      error: 'No valid rows found. Your CSV needs at least "name" and "phone" columns.',
    });
  }

  const { error } = await supabaseAdmin.from('guests').insert(guestRows);
  if (error) {
    return res.status(500).json({ error: error.message });
  }

  return res.status(200).json({ success: true, count: guestRows.length });
}
