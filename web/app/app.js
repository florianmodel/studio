// studio web app: run list, intake form, live log, beat-sheet approval, preview, renders, compare.
const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const api = async (path, opts = {}) => {
  const r = await fetch(path, { ...opts, headers: { 'content-type': 'application/json' }, body: opts.body && JSON.stringify(opts.body) });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error || r.statusText);
  return j;
};
const ago = (iso) => {
  const s = (Date.now() - new Date(iso)) / 1000;
  return s < 60 ? 'just now' : s < 3600 ? `${Math.round(s / 60)} min ago` : s < 86400 ? `${Math.round(s / 3600)} h ago` : new Date(iso).toLocaleDateString();
};
const STATUS = { created: 'created', running: 'running', 'awaiting-approval': 'needs approval', built: 'built', rendering: 'rendering',
  rendered: 'rendered', failed: 'failed', 'render-failed': 'render failed', stopped: 'stopped' };
const pill = (s) => `<span class="pill ${esc(s)}">${esc(STATUS[s] || s)}</span>`;

let config = { agents: {} };
let source = null;   // current EventSource
let runs = [];

async function refreshRuns() {
  runs = await api('/api/runs');
  const cur = location.hash.split('/')[2];
  $('#runs').innerHTML = runs.length ? runs.map((r) => `<li><a href="#/run/${r.id}" class="${r.id === cur ? 'on' : ''}">
    <div class="t">${esc(r.intake?.product?.split(':')[0] || r.id)}</div>
    <div class="m">${pill(r.status)} ${esc(config.agents[r.agent]?.label || r.agent)} · ${ago(r.created)}</div></a></li>`).join('')
    : '<li class="empty" style="padding:12px">No runs yet.</li>';
}

// ---------------------------------------------------------------- new run
async function viewNew() {
  const fixtures = await api('/api/fixtures');
  const agents = Object.entries(config.agents);
  $('#view').innerHTML = `
    <h1>New run</h1>
    <p class="sub">The agent captures the UI and writes a beat sheet, then waits for your approval before it builds.</p>
    <form class="card" id="f">
      <label>Start from a fixture <select name="fixture"><option value="">None, fill in below</option>
        ${fixtures.map((f) => `<option value="${esc(f.id)}">${esc(f.label)}</option>`).join('')}</select></label>
      <div class="row">
        <div><div style="font-weight:500;margin-bottom:6px">Agent</div><div class="seg">
          ${agents.map(([k, a], i) => `<label class="${a.available ? '' : 'na'}" title="${a.available ? '' : 'CLI not found'}">
            <input type="radio" name="agent" value="${k}" ${i === 0 && a.available ? 'checked' : ''}>${esc(a.label)}</label>`).join('')}
        </div></div>
        <label>Model <small>blank = the CLI's default</small><input type="text" name="model" list="models" placeholder="default"></label>
        <datalist id="models"></datalist>
      </div>
      <label>What it does, for whom <small>one sentence</small><input type="text" name="product" required></label>
      <label>The benefit a viewer must get in 3 seconds<input type="text" name="b0" required></label>
      <div class="row"><label>Second benefit<input type="text" name="b1"></label><label>Third benefit<input type="text" name="b2"></label></div>
      <label>UI source <small>a URL, a source path, or a folder of screenshots</small><input type="text" name="ui" required></label>
      <label>CTA <small>exactly as it should read</small><input type="text" name="cta" required></label>
      <div class="row">
        <div><div style="font-weight:500;margin-bottom:6px">Formats</div><div class="checks">
          ${['16:9', '9:16', '1:1'].map((f) => `<label><input type="checkbox" name="fmt" value="${f}" ${f === '16:9' ? 'checked' : ''}>${f}</label>`).join('')}</div></div>
        <div><div style="font-weight:500;margin-bottom:6px">Background music</div><div class="seg">
          <label><input type="radio" name="music" value="yes" checked>On</label><label><input type="radio" name="music" value="no">Off</label></div></div>
      </div>
      <label>Notes <small>optional</small><textarea name="notes" rows="3"></textarea></label>
      <div><button class="btn primary" type="submit">Start run</button> <span id="err" style="color:var(--bad)"></span></div>
    </form>`;
  const f = $('#f');
  const setModels = () => {
    const a = config.agents[f.agent.value];
    $('#models').innerHTML = (a?.models || []).filter(Boolean).map((m) => `<option value="${esc(m)}">`).join('');
  };
  f.querySelectorAll('[name=agent]').forEach((r) => r.addEventListener('change', setModels));
  setModels();
  f.fixture.addEventListener('change', () => {
    const fx = fixtures.find((x) => x.id === f.fixture.value);
    if (!fx) return;
    const i = fx.intake;
    f.product.value = i.product; f.ui.value = i.ui; f.cta.value = i.cta; f.notes.value = i.notes || '';
    [0, 1, 2].forEach((n) => (f[`b${n}`].value = i.benefits[n] || ''));
    f.querySelectorAll('[name=fmt]').forEach((c) => (c.checked = (i.formats || ['16:9']).includes(c.value)));
    f.querySelector(`[name=music][value=${i.music === false ? 'no' : 'yes'}]`).checked = true;
  });
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    f.querySelector('button').disabled = true;
    try {
      const run = await api('/api/runs', { method: 'POST', body: {
        agent: f.agent.value, model: f.model.value.trim(), fixture: f.fixture.value || null,
        intake: { product: f.product.value, benefits: [f.b0.value, f.b1.value, f.b2.value].filter(Boolean), ui: f.ui.value, cta: f.cta.value,
          formats: [...f.querySelectorAll('[name=fmt]:checked')].map((c) => c.value), music: f.music.value === 'yes', notes: f.notes.value },
      } });
      location.hash = `#/run/${run.id}`;
    } catch (err) { $('#err').textContent = err.message; f.querySelector('button').disabled = false; }
  });
}

// ---------------------------------------------------------------- one run
async function viewRun(id) {
  const run = await api(`/api/runs/${id}`);
  const busy = ['running', 'rendering'].includes(run.status);
  const usage = Object.entries(run.usage || {}).map(([ph, u]) =>
    `${ph}: ${u.seconds ?? '?'} s${u.cost != null ? ` · $${u.cost.toFixed(2)}` : ''}${u.turns ? ` · ${u.turns} turns` : ''}${u.usage?.input_tokens ? ` · ${Math.round((u.usage.input_tokens + (u.usage.cached_input_tokens || 0)) / 1000)}k in` : ''}`);
  $('#view').innerHTML = `
    <h1>${esc(run.intake?.product?.split(':')[0] || id)}</h1>
    <div class="meta">${pill(run.status)}<span>${esc(config.agents[run.agent]?.label || run.agent)}${run.model ? ' · ' + esc(run.model) : ''}</span>
      <span>music ${run.intake?.music === false ? 'off' : 'on'}</span><span>${esc(id)}</span>${usage.map((u) => `<span>${esc(u)}</span>`).join('')}</div>
    <div class="row" style="margin:16px 0 0">
      ${busy ? '<button class="btn danger" id="stop">Stop</button>' : ''}
      <a class="btn" href="/runs/${id}/intake.md" target="_blank">intake.md</a>
      ${run.review ? `<a class="btn" href="/runs/${id}/review.md" target="_blank">review.md</a>` : ''}
    </div>
    <h2>Log</h2><div class="log" id="log"></div>
    ${run.beats != null ? `
      <h2>Beat sheet ${run.status === 'awaiting-approval' ? '<span class="pill awaiting-approval">waiting for you</span>' : ''}</h2>
      ${run.status === 'awaiting-approval'
        ? `<textarea class="beats" id="beats">${esc(run.beats)}</textarea>
           <div class="row" style="margin-top:10px"><button class="btn primary" id="approve">Approve and build</button>
           <span class="sub" style="margin:0">Edit the sheet first if you like; your edits win.</span></div>`
        : `<div class="card"><pre class="md">${esc(run.beats)}</pre></div>`}` : ''}
    ${run.hasComposition ? `
      <h2>Preview</h2>
      <hyperframes-player src="/runs/${id}/index.html" controls></hyperframes-player>
      <div class="row" style="margin-top:12px">
        <button class="btn primary" data-render="1" ${busy ? 'disabled' : ''}>Render with music</button>
        <button class="btn" data-render="0" ${busy ? 'disabled' : ''}>Render without music</button>
      </div>` : ''}
    ${run.renders.length ? `<h2>Renders</h2><div class="grid2">${run.renders.map((f) => `<div>
      <video src="/runs/${id}/renders/${encodeURIComponent(f)}" controls preload="metadata"></video>
      <div class="meta"><a href="/runs/${id}/renders/${encodeURIComponent(f)}" download>${esc(f)}</a></div></div>`).join('')}</div>` : ''}`;

  const log = $('#log');
  source?.close();
  source = new EventSource(`/api/runs/${id}/events`);
  let lastStatus = run.status;
  source.onmessage = (m) => {
    const e = JSON.parse(m.data);
    const stick = log.scrollTop + log.clientHeight >= log.scrollHeight - 30;
    const line = document.createElement('div');
    line.className = e.kind;
    const t = new Date(e.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    line.textContent = e.kind === 'status' ? `${t}  → ${STATUS[e.status] || e.status}` : `${t}  ${e.text}`;
    log.append(line);
    if (stick) log.scrollTop = log.scrollHeight;
    // a status change re-draws the page, once the replay of old events is over
    if (e.kind === 'status' && e.status !== lastStatus && Date.now() - e.at < 5000) {
      lastStatus = e.status;
      setTimeout(() => { if (location.hash === `#/run/${id}`) { viewRun(id); refreshRuns(); } }, 400);
    }
  };
  $('#stop')?.addEventListener('click', () => api(`/api/runs/${id}/stop`, { method: 'POST' }));
  $('#approve')?.addEventListener('click', async () => {
    const beats = $('#beats').value;
    await api(`/api/runs/${id}/approve`, { method: 'POST', body: { beats, edited: beats !== run.beats } });
  });
  document.querySelectorAll('[data-render]').forEach((b) => b.addEventListener('click', () =>
    api(`/api/runs/${id}/render`, { method: 'POST', body: { music: b.dataset.render === '1' } })));
}

// ---------------------------------------------------------------- compare two runs
async function viewCompare(a, b) {
  const pick = (name, sel) => `<select name="${name}"><option value="">Pick a run</option>${runs.map((r) =>
    `<option value="${r.id}" ${r.id === sel ? 'selected' : ''}>${esc(r.intake?.product?.split(':')[0])} · ${esc(config.agents[r.agent]?.label)} · ${ago(r.created)}</option>`).join('')}</select>`;
  $('#view').innerHTML = `<h1>Compare</h1><p class="sub">Two runs side by side: the same intake on Claude and on Codex, or two takes.</p>
    <div class="grid2"><div>${pick('a', a)}<div id="ca"></div></div><div>${pick('b', b)}<div id="cb"></div></div></div>`;
  const go = () => (location.hash = `#/compare/${$('[name=a]').value}/${$('[name=b]').value}`);
  $('[name=a]').addEventListener('change', go);
  $('[name=b]').addEventListener('change', go);
  for (const [id, el] of [[a, '#ca'], [b, '#cb']]) {
    if (!id) continue;
    const r = await api(`/api/runs/${id}`);
    const u = Object.values(r.usage || {});
    const secs = u.reduce((s, x) => s + (x.seconds || 0), 0), cost = u.reduce((s, x) => s + (x.cost || 0), 0);
    const film = r.renders.find((f) => !f.includes('no-music')) || r.renders[0];
    $(el).innerHTML = `<div class="meta" style="margin:10px 0">${pill(r.status)}<span>${esc(config.agents[r.agent]?.label)}${r.model ? ' · ' + esc(r.model) : ''}</span>
        <span>${Math.round(secs / 60)} min</span>${cost ? `<span>$${cost.toFixed(2)}</span>` : ''}</div>
      ${film ? `<video src="/runs/${id}/renders/${encodeURIComponent(film)}" controls preload="metadata"></video>`
        : r.hasComposition ? `<hyperframes-player src="/runs/${id}/index.html" controls></hyperframes-player>` : '<div class="empty">Not built yet.</div>'}
      <h2>Beat sheet</h2><div class="card"><pre class="md">${esc(r.beats || 'none yet')}</pre></div>
      ${r.review ? `<h2>Review</h2><div class="card"><pre class="md">${esc(r.review)}</pre></div>` : ''}`;
  }
}

// ---------------------------------------------------------------- router
async function route() {
  source?.close(); source = null;
  const [, view, a, b] = location.hash.split('/');
  await refreshRuns();
  try {
    if (view === 'run' && a) return await viewRun(a);
    if (view === 'compare') return await viewCompare(a, b);
    return await viewNew();
  } catch (e) { $('#view').innerHTML = `<p class="empty">${esc(e.message)}</p>`; }
}

config = await api('/api/config');
window.addEventListener('hashchange', route);
setInterval(refreshRuns, 5000);
route();
