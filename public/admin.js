const T = { reservations: ['name', 'phone', 'product', 'holdUntil', 'at'], contact: ['name', 'email', 'message', 'at'], subscribe: ['email', 'at'] };
const $ = id => document.getElementById(id), mk = (t, txt, cls) => { const n = document.createElement(t); if (txt !== undefined) n.textContent = txt; if (cls) n.className = cls; return n; };
let key = '';   // kept in memory only, never stored
const headers = () => ({ 'x-admin-key': key });
const say = (txt, err) => { const m = $('msg'); m.className = err ? 'status err' : 'status'; m.textContent = txt; };

async function load() {
  const btn = $('go'); btn.disabled = true; say('Checking…');
  try {
    const r = await fetch('/api/admin', { headers: headers() });
    if (!r.ok) { $('out').replaceChildren(); say(r.status === 429 ? 'Too many attempts. Try again later.' : 'Wrong key.', true); return; }
    say(''); show(await r.json());
  } catch { say('Could not reach the server. Check your connection and try again.', true); }
  finally { btn.disabled = false; }
}

function show(d) {
  const o = $('out'); o.replaceChildren();
  const tools = mk('div', undefined, 'tools'), refresh = mk('button', 'Refresh', 'link'); refresh.type = 'button'; refresh.onclick = load; tools.append(refresh); o.append(tools);
  for (const [coll, cols] of Object.entries(T)) {
    o.append(mk('h3', coll[0].toUpperCase() + coll.slice(1) + ' (' + d[coll].length + ')'));
    const w = mk('div', undefined, 'box'), t = mk('table'), hr = mk('tr'); [...cols, ''].forEach(c => hr.append(mk('th', c))); t.append(hr);
    d[coll].slice().reverse().forEach(row => {
      const tr = mk('tr'); cols.forEach(c => tr.append(mk('td', c === 'at' ? new Date(row[c]).toLocaleString() : (row[c] || ''))));
      const td = mk('td'), b = mk('button', 'Delete', 'link'); b.type = 'button'; let armed = false;
      b.onclick = async () => {   // two-step: first click arms, second click deletes
        if (!armed) { armed = true; b.textContent = 'Confirm delete'; setTimeout(() => { armed = false; b.textContent = 'Delete'; }, 4000); return; }
        b.disabled = true;
        try { const r = await fetch(`/api/admin/${coll}/${encodeURIComponent(row.id)}`, { method: 'DELETE', headers: headers() }); if (r.ok) return load(); say('Could not delete that entry.', true); }
        catch { say('Could not reach the server.', true); }
        b.disabled = false;
      };
      td.append(b); tr.append(td); t.append(tr);
    });
    w.append(t); o.append(w);
  }
}
$('k').addEventListener('submit', e => { e.preventDefault(); key = $('key').value; load(); });
