import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/router';
import { supabase } from '../lib/supabaseClient';

const OCCASIONS = ['mehendi', 'sangeet', 'wedding', 'reception'];

export default function Dashboard() {
  const router = useRouter();
  const [session, setSession] = useState(null);
  const [agency, setAgency] = useState(null);
  const [checklist, setChecklist] = useState([]);
  const [guests, setGuests] = useState([]);
  const [csvText, setCsvText] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const [selectedOccasions, setSelectedOccasions] = useState(['wedding', 'reception']);
  const [venueType, setVenueType] = useState('standard');
  const [guestCount, setGuestCount] = useState(100);
  const [theme, setTheme] = useState([]);
  const [dietary, setDietary] = useState([]);
  const [fireworks, setFireworks] = useState(false);
  const [liveBand, setLiveBand] = useState(false);
  const [hasKids, setHasKids] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (!data.session) {
        router.push('/');
      } else {
        setSession(data.session);
      }
    });
  }, [router]);

  const loadData = useCallback(async () => {
    if (!session) return;
    const uid = session.user.id;

    const { data: agencyRow } = await supabase.from('agencies').select('*').eq('id', uid).single();
    setAgency(agencyRow);

    const { data: checklistRows } = await supabase
      .from('checklist_items')
      .select('*')
      .eq('agency_id', uid)
      .order('occasion', { ascending: true });
    setChecklist(checklistRows || []);

    const { data: guestRows } = await supabase
      .from('guests')
      .select('*')
      .eq('agency_id', uid)
      .order('created_at', { ascending: false });
    setGuests(guestRows || []);
  }, [session]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function authedFetch(url, body) {
    const token = session?.access_token;
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + token,
      },
      body: JSON.stringify(body || {}),
    });
    const data = await res.json();
    return { ok: res.ok, data };
  }

  async function handleSignOut() {
    await supabase.auth.signOut();
    router.push('/');
  }

  async function handleToggleSubscription() {
    setBusy(true);
    const { ok, data } = await authedFetch('/api/admin/toggle-subscription');
    setStatusMsg(ok ? 'Subscription is now: ' + (data.is_subscribed ? 'ACTIVE' : 'INACTIVE') : data.error);
    await loadData();
    setBusy(false);
  }

  function toggleArrayValue(arr, setArr, value) {
    setArr(arr.includes(value) ? arr.filter((v) => v !== value) : [...arr, value]);
  }

  async function handleGenerateChecklist(e) {
    e.preventDefault();
    setBusy(true);
    setStatusMsg('');
    const answers = {
      venueType,
      expectedGuestCount: guestCount,
      theme,
      dietary,
      fireworks,
      liveBand,
      hasKids,
    };
    const { ok, data } = await authedFetch('/api/questionnaire', { answers, occasions: selectedOccasions });
    setStatusMsg(ok ? 'Checklist generated: ' + data.count + ' items.' : data.error);
    if (ok) await loadData();
    setBusy(false);
  }

  async function handleToggleItem(itemId) {
    const { ok, data } = await authedFetch('/api/checklist/toggle', { itemId });
    if (ok) {
      await loadData();
    } else {
      setStatusMsg(data.error);
    }
  }

  async function handleUploadGuests(e) {
    e.preventDefault();
    if (!csvText.trim()) return;
    setBusy(true);
    const { ok, data } = await authedFetch('/api/guests/upload', { csvText });
    setStatusMsg(ok ? data.count + ' guests uploaded.' : data.error);
    if (ok) {
      setCsvText('');
      await loadData();
    }
    setBusy(false);
  }

  async function handleSendRsvp() {
    setBusy(true);
    const { ok, data } = await authedFetch('/api/rsvp/send');
    setStatusMsg(
      ok
        ? 'Sent to ' + data.sent + ' guest(s).' + (data.failures?.length ? ' ' + data.failures.length + ' failed.' : '')
        : data.error
    );
    if (ok) await loadData();
    setBusy(false);
  }

  if (!session) {
    return <div className="loading-screen">Loading...</div>;
  }

  const isSubscribed = agency?.is_subscribed;
  const doneCount = checklist.filter((i) => i.status === 'done').length;

  return (
    <div className="dash">
      <header className="dash-header">
        <h1>RUNSHEET</h1>
        <div className="header-right">
          <span className={'sub-badge ' + (isSubscribed ? 'active' : 'inactive')}>
            {isSubscribed ? 'Subscription: ACTIVE' : 'Subscription: INACTIVE'}
          </span>
          <button onClick={handleToggleSubscription} disabled={busy} className="btn-ghost">
            {isSubscribed ? 'Deactivate (test)' : 'Activate (test)'}
          </button>
          <button onClick={handleSignOut} className="btn-ghost">
            Sign out
          </button>
        </div>
      </header>

      {statusMsg && <div className="status-bar">{statusMsg}</div>}

      {!isSubscribed && (
        <div className="lock-banner">
          Your subscription is inactive. Checklist generation and RSVP sending are locked until you activate it
          (use the test button above — swap this for a real payment flow before launch).
        </div>
      )}

      <section className="card">
        <h2>1. Onboarding Questionnaire → Checklist</h2>
        <form onSubmit={handleGenerateChecklist}>
          <div className="field-group">
            <label>Which occasions are happening?</label>
            <div className="chip-row">
              {OCCASIONS.map((occ) => (
                <label key={occ} className="chip">
                  <input
                    type="checkbox"
                    checked={selectedOccasions.includes(occ)}
                    onChange={() => toggleArrayValue(selectedOccasions, setSelectedOccasions, occ)}
                  />
                  {occ}
                </label>
              ))}
            </div>
          </div>

          <div className="field-group">
            <label>Venue type</label>
            <select value={venueType} onChange={(e) => setVenueType(e.target.value)}>
              <option value="standard">Standard banquet hall</option>
              <option value="destination">Destination venue</option>
              <option value="outdoor">Outdoor / lawn</option>
            </select>
          </div>

          <div className="field-group">
            <label>Expected guest count</label>
            <input type="number" value={guestCount} min={1} onChange={(e) => setGuestCount(e.target.value)} />
          </div>

          <div className="field-group">
            <label>Theme (select any)</label>
            <div className="chip-row">
              {['royal', 'beach', 'minimal', 'vintage'].map((t) => (
                <label key={t} className="chip">
                  <input type="checkbox" checked={theme.includes(t)} onChange={() => toggleArrayValue(theme, setTheme, t)} />
                  {t}
                </label>
              ))}
            </div>
          </div>

          <div className="field-group">
            <label>Dietary requirements</label>
            <div className="chip-row">
              {['jain', 'vegan'].map((d) => (
                <label key={d} className="chip">
                  <input type="checkbox" checked={dietary.includes(d)} onChange={() => toggleArrayValue(dietary, setDietary, d)} />
                  {d}
                </label>
              ))}
            </div>
          </div>

          <div className="field-group checkbox-stack">
            <label className="checkbox-inline">
              <input type="checkbox" checked={fireworks} onChange={(e) => setFireworks(e.target.checked)} /> Fireworks planned
            </label>
            <label className="checkbox-inline">
              <input type="checkbox" checked={liveBand} onChange={(e) => setLiveBand(e.target.checked)} /> Live band
            </label>
            <label className="checkbox-inline">
              <input type="checkbox" checked={hasKids} onChange={(e) => setHasKids(e.target.checked)} /> Kids attending
            </label>
          </div>

          <button type="submit" disabled={busy || !isSubscribed} className="btn-primary">
            Generate Checklist
          </button>
        </form>
      </section>

      <section className="card">
        <h2>
          2. Checklist ({doneCount}/{checklist.length} done)
        </h2>
        {checklist.length === 0 && <p className="empty">No checklist yet — generate one above.</p>}
        {OCCASIONS.map((occ) => {
          const items = checklist.filter((i) => i.occasion === occ);
          if (items.length === 0) return null;
          return (
            <div key={occ} className="occ-block">
              <h3>{occ}</h3>
              {items.map((item) => (
                <div
                  key={item.id}
                  className={'task-row status-' + item.status}
                  onClick={() => handleToggleItem(item.id)}
                >
                  <span className="dot" />
                  <span className="task-title">{item.title}</span>
                  <span className="task-cat">{item.category}</span>
                  <span className="task-status">{item.status.replace('_', ' ')}</span>
                </div>
              ))}
            </div>
          );
        })}
      </section>

      <section className="card">
        <h2>3. Guest List Upload</h2>
        <p className="hint">
          Paste CSV content with columns: <code>name,phone,occasion,headcount</code>. Phone numbers should include
          the country code, e.g. +919812345678. Re-upload any time as the list changes — new rows just get added.
        </p>
        <form onSubmit={handleUploadGuests}>
          <textarea
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            placeholder={'name,phone,occasion,headcount\nRhea Kapoor,+919812345678,wedding,1\nAnand Verma,+919812345679,reception,2'}
            rows={6}
          />
          <button type="submit" disabled={busy} className="btn-primary">
            Upload Guests
          </button>
        </form>
      </section>

      <section className="card">
        <h2>4. AI RSVP &amp; Logistics Tracker</h2>
        <button onClick={handleSendRsvp} disabled={busy || !isSubscribed} className="btn-primary">
          Send RSVP Messages to Pending Guests
        </button>
        <div className="table-wrap">
          <table className="guest-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Phone</th>
                <th>Occasion</th>
                <th>Status</th>
                <th>Headcount</th>
                <th>Arrival</th>
                <th>Departure</th>
                <th>Dietary</th>
              </tr>
            </thead>
            <tbody>
              {guests.map((g) => (
                <tr key={g.id}>
                  <td>{g.name}</td>
                  <td>{g.phone}</td>
                  <td>{g.occasion}</td>
                  <td>
                    <span className={'pill pill-' + g.rsvp_status}>{g.rsvp_status.replace('_', ' ')}</span>
                  </td>
                  <td>{g.headcount}</td>
                  <td>{g.arrival_details || '—'}</td>
                  <td>{g.departure_details || '—'}</td>
                  <td>{g.dietary_notes || '—'}</td>
                </tr>
              ))}
              {guests.length === 0 && (
                <tr>
                  <td colSpan={8} className="empty">
                    No guests uploaded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
