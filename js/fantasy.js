/* ── FANTASY LEAGUE & FIREBASE LIVE SYNC SCRIPT — THE CAGE ── */

/* ── ADMIN AUTH ──────────────────────────────────────────────────────────────
   Password hash (SHA-256). Default password: cage2026
──────────────────────────────────────────────────────────────────────────── */
const ADMIN_HASH = '2de345f241b505d2294ae9d72fc30aed7bd3fb3828a052464008e7d1faf7a739';

async function sha256(str) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
}

function isAdmin() {
  return sessionStorage.getItem('cage_admin') === '1';
}

function setAdminUI(admin) {
  const gate  = document.getElementById('admin-gate');
  const bar   = document.getElementById('admin-bar');
  const cover = document.getElementById('lock-cover');
  const logEl = document.getElementById('log-bar');
  if (!gate || !bar || !cover || !logEl) return;
  if (admin) {
    gate.style.display  = 'none';
    bar.classList.remove('hidden');
    cover.style.display = 'none';
    logEl.classList.remove('log-locked');
  } else {
    gate.style.display  = 'none'; // hidden after dismiss
    bar.classList.add('hidden');
    cover.style.display = 'flex';
    logEl.classList.add('log-locked');
  }
}

function toggleAdminForm() {
  const form   = document.getElementById('admin-form');
  const toggle = document.getElementById('admin-toggle');
  if (!form || !toggle) return;
  const open = form.classList.toggle('open');
  toggle.classList.toggle('open', open);
  if (open) setTimeout(() => document.getElementById('gate-pw').focus(), 60);
}

async function tryLogin() {
  const pw  = document.getElementById('gate-pw').value;
  const inp = document.getElementById('gate-pw');
  const err = document.getElementById('gate-err');
  if (!pw) { err.textContent = 'Enter the admin password.'; return; }
  const hash = await sha256(pw);
  if (hash === ADMIN_HASH) {
    sessionStorage.setItem('cage_admin', '1');
    err.textContent = '';
    setAdminUI(true);
  } else {
    inp.classList.add('err');
    err.textContent = 'Incorrect password. Try again.';
    inp.value = '';
    setTimeout(() => inp.classList.remove('err'), 400);
  }
}

function viewOnly() {
  sessionStorage.removeItem('cage_admin');
  setAdminUI(false);
}

function logOut() {
  sessionStorage.removeItem('cage_admin');
  document.getElementById('gate-pw').value = '';
  document.getElementById('gate-err').textContent = '';
  document.getElementById('admin-gate').style.display = 'flex';
  setAdminUI(false);
}

function reopenGate() {
  document.getElementById('gate-pw').value = '';
  document.getElementById('gate-err').textContent = '';
  document.getElementById('admin-gate').style.display = 'flex';
}

/* ── TEAMS & PLAYERS DATA ────────────────────────────────────────────────── */
const TEAMS = {
  'Iron Wall':   {id: 'iw', color: '#C8FF00', group: 'A'},
  'Street Dogs': {id: 'sd', color: '#FF3B3B', group: 'A'},
  'Dark Horses': {id: 'dh', color: '#A78BFA', group: 'A'},
  'Rapid FC':    {id: 'rf', color: '#F59E0B', group: 'B'},
  'Cold Blooded':{id: 'cb', color: '#38BDF8', group: 'B'},
  'The Outlaws': {id: 'ol', color: '#FB923C', group: 'B'},
};

const PLAYERS = {
  'Iron Wall':   ['Lekan', 'Khalid', 'Ayoola', 'Feranmi', 'Peter', 'Morotoluwa'],
  'Street Dogs': ['Glory', 'Daniel', 'Timi', 'Huncho', 'Coag', 'Tomide'],
  'Dark Horses': ['Destiny', 'Oliver', 'Yunus', 'Ayomipo', 'Fortune', 'Turbo'],
  'Rapid FC':    ['Palmer', 'Victor', 'Ilyas', 'Afolabi', 'Dayo', 'A.Y.'],
  'Cold Blooded':['Wizzy', 'Deji', 'Caleb', 'Tobi Dev', 'Pelumi', 'Sijibomi', 'Promise'],
  'The Outlaws': ['Oblack', 'Daniel', 'Dorgu', 'Fefesco', 'Miracle', 'Ope'],
};

const FIXTURES = [
  {id: 0, label: 'Match 01', home: 'Iron Wall',    away: 'Street Dogs',  day: 'Fri 9 May',  time: '4:00 PM'},
  {id: 1, label: 'Match 02', home: 'Rapid FC',     away: 'The Outlaws',  day: 'Fri 9 May',  time: '4:35 PM'},
  {id: 2, label: 'Match 03', home: 'Iron Wall',    away: 'Dark Horses',  day: 'Sat 10 May', time: '8:00 AM'},
  {id: 3, label: 'Match 04', home: 'Rapid FC',     away: 'Cold Blooded', day: 'Sat 10 May', time: '8:35 AM'},
  {id: 4, label: 'Match 05', home: 'Street Dogs',  away: 'Dark Horses',  day: 'Sun 11 May', time: '4:00 PM'},
  {id: 5, label: 'Match 06', home: 'Cold Blooded', away: 'The Outlaws',  day: 'Sun 11 May', time: '4:35 PM'},
];

const PTS = { goals: 4, assists: 2, br: 1, saves: 1, appearance: 1 };
let currentMatch = 0;

/* ── FIREBASE REALTIME DATABASE ── */
const FIREBASE_URL = 'https://cage-2026-default-rtdb.firebaseio.com';
const FB_PATH      = '/cage_fantasy_2026.json';

let _cloudCache = null;
let _lastFetch  = 0;

function fbReady() { return true; }

function showSyncStatus(msg, color = '#C8FF00') {
  const el = document.getElementById('sync-status');
  if (!el) return;
  el.textContent = msg;
  el.style.color = color;
  el.style.opacity = '1';
}

function hideSyncStatus() {
  const el = document.getElementById('sync-status');
  if (el) el.style.opacity = '0';
}

function showBanner(msg, col = '#FF3B3B') {
  let b = document.getElementById('err-banner');
  if (!b) {
    b = document.createElement('div');
    b.id = 'err-banner';
    b.style.cssText = 'position:fixed;bottom:24px;left:50%;transform:translateX(-50%);z-index:9999;' +
      'padding:14px 24px;font-family:"Barlow Condensed",sans-serif;font-size:13px;letter-spacing:.5px;' +
      'max-width:94vw;text-align:center;border-radius:2px;transition:opacity .5s;line-height:1.6;cursor:pointer;';
    b.onclick = () => { b.style.opacity = '0'; };
    document.body.appendChild(b);
  }
  b.style.background = col === '#FF3B3B' ? 'rgba(255,59,59,0.13)' : 'rgba(200,255,0,0.09)';
  b.style.border  = '1px solid ' + col + '66';
  b.style.color   = col;
  b.style.opacity = '1';
  b.innerHTML     = msg;
  clearTimeout(b._t);
  if (col !== '#FF3B3B') b._t = setTimeout(() => { b.style.opacity = '0'; }, 5000);
}

async function cloudGet() {
  if (_cloudCache && Date.now() - _lastFetch < 8000) return _cloudCache;
  try {
    const r = await fetch(FIREBASE_URL + FB_PATH);
    if (!r.ok) { showSyncStatus('⚠ Read error ' + r.status, '#FF3B3B'); return _cloudCache || {}; }
    const data = await r.json();
    _cloudCache = data || {};
    _lastFetch  = Date.now();
    return _cloudCache;
  } catch (e) {
    console.error('Firebase GET error', e);
    return _cloudCache || {};
  }
}

async function cloudSet(data) {
  _cloudCache = data;
  _lastFetch  = Date.now();
  showSyncStatus('⟳ Saving…', '#F59E0B');
  try {
    const r = await fetch(FIREBASE_URL + FB_PATH, {
      method:  'PUT',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify(data)
    });
    if (r.ok) {
      showSyncStatus('✓ Live for everyone', '#C8FF00');
      setTimeout(hideSyncStatus, 2500);
    } else {
      const txt = await r.text();
      showSyncStatus('⚠ Save failed ' + r.status, '#FF3B3B');
      console.error('Firebase PUT error', r.status, txt);
    }
  } catch (e) {
    showSyncStatus('⚠ Network error', '#FF3B3B');
    console.error('cloudSet error', e);
  }
}

async function getStats() { return await cloudGet(); }
async function saveStats(s) { await cloudSet(s); }

function safeKey(team, name) { return team + '|||' + name.replace(/\./g, '_'); }

function calcPts(s, goalsAgainst) {
  const appeared = (s.app || 0) > 0 ? 1 : 0;
  const gcPenalty = Math.floor((goalsAgainst || 0) / 2);
  return appeared
    + (s.g  || 0) * PTS.goals
    + (s.a  || 0) * PTS.assists
    + (s.br || 0) * PTS.br
    + (s.sv || 0) * PTS.saves
    - gcPenalty;
}

async function getMatchStats(mid) {
  const all = await getStats();
  return all[mid] || {};
}

async function setMatchStats(mid, ms) {
  const all = await getStats();
  all[mid] = ms;
  await saveStats(all);
}

function buildPlayerList(mid) {
  const f = FIXTURES[mid];
  const players = [];
  [f.home, f.away].forEach(team => {
    if (PLAYERS[team]) {
      PLAYERS[team].forEach(name => players.push({ team, name }));
    }
  });
  return players;
}

function switchMatch(mid, btn) {
  currentMatch = mid;
  document.querySelectorAll('.mtab').forEach(t => t.classList.remove('active'));
  btn.classList.add('active');
  updateLogBar(mid);
  renderAll();
}

function updateLogBar(mid) {
  const sel = document.getElementById('log-player');
  if (!sel) return;
  const players = buildPlayerList(mid);
  sel.innerHTML = players.map(p => `<option value="${safeKey(p.team, p.name)}">${p.name} (${p.team})</option>`).join('');
  ['log-goals', 'log-assists', 'log-br', 'log-saves', 'log-gc'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = 0;
  });
  const appEl = document.getElementById('log-app');
  if (appEl) appEl.value = 0;
}

async function logStat() {
  const sel = document.getElementById('log-player');
  if (!sel) return;
  const val = sel.value;
  const displayName = sel.options[sel.selectedIndex].text.replace(/\s\(.*\)$/, '');
  const team = val.split('|||')[0];
  const app = parseInt(document.getElementById('log-app').value) || 0;
  const g   = parseInt(document.getElementById('log-goals').value) || 0;
  const a   = parseInt(document.getElementById('log-assists').value) || 0;
  const br  = parseInt(document.getElementById('log-br').value) || 0;
  const sv  = parseInt(document.getElementById('log-saves').value) || 0;
  const gc  = parseInt(document.getElementById('log-gc').value) || 0;
  if (app + g + a + br + sv + gc === 0) { alert('Enter at least one stat.'); return; }
  const key = val;
  const ms = await getMatchStats(currentMatch);
  if (!ms[key]) ms[key] = { team, name: displayName, app: 0, g: 0, a: 0, br: 0, sv: 0, gc: 0 };
  ms[key].app = (ms[key].app || 0) + app;
  ms[key].g  += g;
  ms[key].a  += a;
  ms[key].br += br;
  ms[key].sv += sv;
  ms[key].gc  = (ms[key].gc || 0) + gc;
  await setMatchStats(currentMatch, ms);
  ['log-goals', 'log-assists', 'log-br', 'log-saves', 'log-gc'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = 0;
  });
  const appEl = document.getElementById('log-app');
  if (appEl) appEl.value = 0;
  renderAll();
}

async function resetMatch() {
  if (!confirm('Reset all stats for this match?')) return;
  const all = await getStats();
  all[currentMatch] = {};
  await saveStats(all);
  renderAll();
}

/* ── EDIT MODAL ── */
let _editKey = null;

async function openEditModal() {
  const sel = document.getElementById('log-player');
  if (!sel) return;
  const val = sel.value;
  const displayName = sel.options[sel.selectedIndex].text.replace(/\s\(.*\)$/, '');
  const team = val.split('|||')[0];
  _editKey = val;

  const ms = await getMatchStats(currentMatch);
  const s  = ms[_editKey] || { app: 0, g: 0, a: 0, br: 0, sv: 0, gc: 0 };

  document.getElementById('edit-player-label').textContent = `${displayName} · ${team}`;
  document.getElementById('edit-app').value     = s.app || 0;
  document.getElementById('edit-goals').value    = s.g || 0;
  document.getElementById('edit-assists').value  = s.a || 0;
  document.getElementById('edit-br').value       = s.br || 0;
  document.getElementById('edit-saves').value    = s.sv || 0;
  document.getElementById('edit-gc').value       = s.gc || 0;

  const modal = document.getElementById('edit-modal');
  if (modal) modal.style.display = 'flex';
}

function closeEditModal() {
  const modal = document.getElementById('edit-modal');
  if (modal) modal.style.display = 'none';
  _editKey = null;
}

async function saveEdit() {
  if (!_editKey) return;
  const sel = document.getElementById('log-player');
  const displayName = sel.options[sel.selectedIndex].text.replace(/\s\(.*\)$/, '');
  const team = _editKey.split('|||')[0];

  const ms = await getMatchStats(currentMatch);
  ms[_editKey] = {
    team,
    name: displayName,
    app : parseInt(document.getElementById('edit-app').value) || 0,
    g   : parseInt(document.getElementById('edit-goals').value) || 0,
    a   : parseInt(document.getElementById('edit-assists').value) || 0,
    br  : parseInt(document.getElementById('edit-br').value) || 0,
    sv  : parseInt(document.getElementById('edit-saves').value) || 0,
    gc  : parseInt(document.getElementById('edit-gc').value) || 0,
  };
  await setMatchStats(currentMatch, ms);
  closeEditModal();
  renderAll();
}

async function deletePlayerStats() {
  if (!_editKey) return;
  if (!confirm('Clear all stats for this player in this match?')) return;
  const ms = await getMatchStats(currentMatch);
  delete ms[_editKey];
  await setMatchStats(currentMatch, ms);
  closeEditModal();
  renderAll();
}

async function renderAll() {
  await renderMatchPanels();
  await renderLeaderboard();
}

async function renderMatchPanels() {
  const container = document.getElementById('match-panels');
  if (!container) return;
  showSyncStatus('⟳ Loading…', '#F59E0B');
  const allStats = await getStats();
  hideSyncStatus();
  container.innerHTML = FIXTURES.map((f, i) => renderMatchPanel(f, i, i === currentMatch, allStats)).join('');
}

function renderMatchPanel(f, mid, active, allStats) {
  const ms = allStats[mid] || {};
  const players = buildPlayerList(mid);
  const htc = TEAMS[f.home].color;
  const atc = TEAMS[f.away].color;

  let hGoals = 0, aGoals = 0;
  const playerRows = [];
  players.forEach(p => {
    const key = safeKey(p.team, p.name);
    const s = ms[key] || { app: 0, g: 0, a: 0, br: 0, sv: 0, gc: 0 };
    if (p.team === f.home) hGoals += s.g || 0;
    if (p.team === f.away) aGoals += s.g || 0;
    playerRows.push({ ...p, ...s });
  });

  playerRows.forEach(p => {
    const goalsAgainst = p.team === f.home ? aGoals : hGoals;
    p.pts = calcPts(p, goalsAgainst);
  });

  const hasData = playerRows.some(r => r.pts > 0);
  const mom = [...playerRows].sort((a, b) => b.pts - a.pts)[0];

  const scoreHTML = hasData
    ? `<div class="score-num">${hGoals} — ${aGoals}</div>`
    : `<div class="score-num pending">VS</div>`;

  const pitchSVG = buildPitchSVG(f, playerRows, htc, atc, hGoals, aGoals);

  const tableRows = [...playerRows].sort((a, b) => {
    if (a.team !== b.team) return a.team === f.home ? -1 : 1;
    return b.pts - a.pts;
  }).map((p, i) => {
    const tc = TEAMS[p.team].color;
    const ptsClass = p.pts > 0 ? '' : 'pts-zero';
    const isFirst = i === 0 || (i > 0 && playerRows[i - 1].team !== p.team);
    return `
      <tr${isFirst && i > 0 ? ' style="border-top:1px solid rgba(255,255,255,0.06)"' : ''}>
        <td class="left">
          <div class="player-cell">
            <span class="player-dot" style="background:${tc}"></span>
            <div>
              <div class="player-name-cell">${p.name}</div>
              <div class="team-tag">${p.team}</div>
            </div>
          </div>
        </td>
        <td><span class="stat-val ${p.app ? 'has' : ''}">${p.app || '—'}</span></td>
        <td><span class="stat-val ${p.g ? 'has' : ''}">${p.g || '—'}</span></td>
        <td><span class="stat-val ${p.a ? 'has' : ''}">${p.a || '—'}</span></td>
        <td><span class="stat-val ${p.br ? 'has' : ''}">${p.br || '—'}</span></td>
        <td><span class="stat-val ${p.sv ? 'has' : ''}">${p.sv || '—'}</span></td>
        <td><span class="stat-val ${p.gc ? 'has' : ''}" style="${p.gc ? 'color:#FF3B3B' : ''}">${p.gc || '—'}</span></td>
        <td><span class="pts-big ${ptsClass}">${p.pts || '0'}</span></td>
      </tr>`;
  }).join('');

  const scorers = playerRows.filter(p => p.g > 0 || p.a > 0);
  const scorerChips = scorers.map(p => {
    const tc = TEAMS[p.team].color;
    const parts = [];
    if (p.g) parts.push(`${p.g > 1 ? p.g + '× ' : ''}⚽`);
    if (p.a) parts.push(`${p.a > 1 ? p.a + '× ' : ''}👟`);
    return `<div class="scorer-chip"><span class="sdot" style="background:${tc}"></span>${p.name} ${parts.join(' ')}</div>`;
  }).join('');

  const momHTML = hasData && mom && mom.pts > 0 ? `
    <div class="mom-row">
      <span class="mom-star">⭐</span>
      <div>
        <div class="mom-label">Man of the Match</div>
        <div class="mom-name" style="color:${TEAMS[mom.team].color}">${mom.name}</div>
      </div>
      <div class="mom-pts">${mom.pts}<span style="font-size:12px;color:rgba(242,242,237,0.3);"> pts</span></div>
    </div>` : '';

  return `
  <div class="match-panel ${active ? 'active' : ''}" id="panel-${mid}">
    ${momHTML}

    <!-- SCOREBOARD -->
    <div class="scoreboard">
      <div class="score-inner">
        <div class="score-team">
          <div class="score-team-name" style="color:${htc}">${f.home}</div>
          <div class="score-team-group">Group ${TEAMS[f.home].group}</div>
        </div>
        <div class="score-mid">
          <div class="score-match-num">${f.label}</div>
          ${scoreHTML}
          <div style="font-size:10px;letter-spacing:2px;color:rgba(242,242,237,0.2);text-transform:uppercase">${f.time}</div>
        </div>
        <div class="score-team right">
          <div class="score-team-name" style="color:${atc}">${f.away}</div>
          <div class="score-team-group">Group ${TEAMS[f.away].group}</div>
        </div>
      </div>
      ${scorers.length ? `<div class="score-meta" style="flex-wrap:wrap;gap:8px;padding:10px 32px 14px">
        ${scorerChips}
      </div>` : `<div class="score-meta"><span class="score-meta-l">${f.day} · Metropolitano</span><span class="score-stage">Group ${TEAMS[f.home].group}</span></div>`}
    </div>

    <!-- MINI PITCH -->
    <div class="pitch-section">
      <div class="pitch-label">4v4 · Formation View · ${f.home} vs ${f.away}</div>
      <div class="pitch-svg-wrap">
        ${pitchSVG}
      </div>
    </div>

    <!-- PLAYER STATS TABLE -->
    <div class="stats-table-wrap">
      <table class="stats-table">
        <thead>
          <tr class="stats-table-head">
            <th class="left" style="width:200px">Player</th>
            <th title="Appeared">AP</th>
            <th title="Goals">G</th>
            <th title="Assists">A</th>
            <th title="Ball Recoveries">BR</th>
            <th title="Saves">SV</th>
            <th title="Goals Conceded">GC</th>
            <th>PTS</th>
          </tr>
        </thead>
        <tbody>${tableRows}</tbody>
      </table>
    </div>
  </div>`;
}

function buildPitchSVG(f, rows, htc, atc, hg, ag) {
  const W = 560, H = 260;
  const homePlayers = rows.filter(r => r.team === f.home).sort((a, b) => b.pts - a.pts);
  const awayPlayers = rows.filter(r => r.team === f.away).sort((a, b) => b.pts - a.pts);

  const homePos = [{x: 48, y: 130}, {x: 110, y: 85}, {x: 110, y: 175}, {x: 175, y: 130}];
  const awayPos = [{x: 512, y: 130}, {x: 450, y: 85}, {x: 450, y: 175}, {x: 385, y: 130}];
  const roles   = ['GK', 'DEF', 'DEF', 'MID/FWD'];

  function playerNode(p, pos, color, idx) {
    const pts = calcPts(p || { app: 0, g: 0, a: 0, br: 0, sv: 0, gc: 0 }, 0);
    const name = p ? (p.name.split(' ')[0].length > 7 ? p.name.split(' ')[0].substring(0, 6) + '.' : p.name.split(' ')[0]) : '?';
    const highlight = pts > 0 ? 'filter:url(#glow)' : '';
    return `
      <g style="${highlight}">
        <circle cx="${pos.x}" cy="${pos.y}" r="18" fill="${color}" opacity="0.85"/>
        <circle cx="${pos.x}" cy="${pos.y}" r="18" fill="none" stroke="rgba(255,255,255,0.15)" stroke-width="1"/>
        ${pts > 0 ? `<circle cx="${pos.x + 13}" cy="${pos.y - 13}" r="9" fill="#C8FF00"/><text x="${pos.x + 13}" y="${pos.y - 9}" text-anchor="middle" fill="#060806" font-size="8" font-weight="700" font-family="'Barlow Condensed',sans-serif">${pts}</text>` : ''}
        <text x="${pos.x}" y="${pos.y + 4}" text-anchor="middle" fill="rgba(0,0,0,0.8)" font-size="9" font-weight="700" font-family="'Barlow Condensed',sans-serif">${name}</text>
        <text x="${pos.x}" y="${pos.y + 18}" text-anchor="middle" fill="rgba(255,255,255,0.45)" font-size="8" font-family="sans-serif">${roles[idx]}</text>
      </g>`;
  }

  const homeNodes = homePos.map((pos, i) => playerNode(homePlayers[i], pos, htc, i)).join('');
  const awayNodes = awayPos.map((pos, i) => playerNode(awayPlayers[i], pos, atc, i)).join('');

  const scoreLabel = (hg > 0 || ag > 0)
    ? `<text x="${W / 2}" y="22" text-anchor="middle" fill="white" font-size="16" font-weight="700" font-family="'Black Ops One',cursive" letter-spacing="3">${hg} — ${ag}</text>`
    : `<text x="${W / 2}" y="20" text-anchor="middle" fill="rgba(255,255,255,0.2)" font-size="11" letter-spacing="4" font-family="'Barlow Condensed',sans-serif">UPCOMING</text>`;

  return `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <filter id="glow"><feGaussianBlur stdDeviation="3" result="blur"/><feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  </defs>
  <rect width="${W}" height="${H}" rx="6" fill="#16401a"/>
  <rect x="0" y="0" width="70" height="${H}" fill="rgba(255,255,255,0.018)" rx="6"/>
  <rect x="140" y="0" width="70" height="${H}" fill="rgba(255,255,255,0.018)"/>
  <rect x="280" y="0" width="70" height="${H}" fill="rgba(255,255,255,0.018)"/>
  <rect x="420" y="0" width="70" height="${H}" fill="rgba(255,255,255,0.018)"/>
  <rect x="18" y="18" width="${W - 36}" height="${H - 36}" rx="2" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="2"/>
  <line x1="${W / 2}" y1="18" x2="${W / 2}" y2="${H - 18}" stroke="rgba(255,255,255,0.2)" stroke-width="1.5"/>
  <circle cx="${W / 2}" cy="${H / 2}" r="36" fill="none" stroke="rgba(255,255,255,0.18)" stroke-width="1.5"/>
  <circle cx="${W / 2}" cy="${H / 2}" r="4" fill="rgba(255,255,255,0.3)"/>
  <rect x="18" y="${H / 2 - 32}" width="28" height="64" fill="none" stroke="rgba(255,255,255,0.2)" stroke-width="1.5"/>
  <rect x="4" y="${H / 2 - 20}" width="16" height="40" fill="none" stroke="${htc}" stroke-width="2" opacity="0.6"/>
  <rect x="${W - 46}" y="${H / 2 - 32}" width="28" height="64" fill="none" stroke="rgba(255,255,255,0.2)" stroke-width="1.5"/>
  <rect x="${W - 20}" y="${H / 2 - 20}" width="16" height="40" fill="none" stroke="${atc}" stroke-width="2" opacity="0.6"/>
  <circle cx="68" cy="${H / 2}" r="2.5" fill="rgba(255,255,255,0.3)"/>
  <circle cx="${W - 68}" cy="${H / 2}" r="2.5" fill="rgba(255,255,255,0.3)"/>
  ${scoreLabel}
  <text x="48" y="${H - 8}" text-anchor="middle" fill="${htc}" font-size="10" font-family="'Bebas Neue',sans-serif" letter-spacing="1" opacity="0.8">${f.home}</text>
  <text x="${W - 48}" y="${H - 8}" text-anchor="middle" fill="${atc}" font-size="10" font-family="'Bebas Neue',sans-serif" letter-spacing="1" opacity="0.8">${f.away}</text>
  ${homeNodes}
  ${awayNodes}
</svg>`;
}

async function renderLeaderboard() {
  const all = await getStats();
  const totals = {};

  Object.entries(PLAYERS).forEach(([team, players]) => {
    players.forEach(name => {
      const key = safeKey(team, name);
      totals[key] = { name, team, app: 0, g: 0, a: 0, br: 0, sv: 0, gc: 0, pts: 0 };
    });
  });

  Object.values(all).forEach(ms => {
    Object.entries(ms).forEach(([key, s]) => {
      if (!totals[key]) return;
      totals[key].app += s.app || 0;
      totals[key].g   += s.g   || 0;
      totals[key].a   += s.a   || 0;
      totals[key].br  += s.br  || 0;
      totals[key].sv  += s.sv  || 0;
      totals[key].gc  += s.gc  || 0;
    });
  });
  Object.values(totals).forEach(p => { p.pts = calcPts(p, p.gc); });

  const sorted = Object.values(totals).sort((a, b) => b.pts - a.pts || b.g - a.g || b.a - a.a);
  const maxPts = Math.max(...sorted.map(s => s.pts), 1);

  const body = document.getElementById('lb-body');
  if (!body) return;
  body.innerHTML = sorted.map((p, i) => {
    const tc = TEAMS[p.team] ? TEAMS[p.team].color : '#C8FF00';
    const rankClass = i === 0 ? 'gold' : i === 1 ? 'silver' : i === 2 ? 'bronze' : '';
    const pct = Math.round(p.pts / maxPts * 100);
    return `<tr>
      <td><span class="rank-num ${rankClass}">${i + 1}</span></td>
      <td class="left">
        <div class="lb-name">
          ${p.name}
          <span class="lb-team-pill" style="border-color:${tc}40;color:${tc}99">${p.team}</span>
        </div>
      </td>
      <td>${p.app || '—'}</td>
      <td>${p.g   || '—'}</td>
      <td>${p.a   || '—'}</td>
      <td>${p.br  || '—'}</td>
      <td>${p.sv  || '—'}</td>
      <td style="${p.gc ? 'color:#FF3B3B' : ''}">${p.gc || '—'}</td>
      <td><span class="lb-pts ${p.pts === 0 ? 'zero' : ''}">${p.pts}</span></td>
      <td class="pts-bar-cell">
        <div class="pts-bar-bg">
          <div class="pts-bar-fill" style="width:${pct}%;background:${tc}"></div>
        </div>
      </td>
    </tr>`;
  }).join('');
}

// DEMO SEED DATA FALLBACK
const DEMO_DATA = {
  "0": {
    "Iron Wall|||Lekan":      {"team":"Iron Wall",   "name":"Lekan",      "g":2,"a":1,"br":3,"sv":0},
    "Iron Wall|||Khalid":     {"team":"Iron Wall",   "name":"Khalid",     "g":1,"a":2,"br":1,"sv":0},
    "Iron Wall|||Ayoola":     {"team":"Iron Wall",   "name":"Ayoola",     "g":0,"a":0,"br":4,"sv":2},
    "Iron Wall|||Feranmi":    {"team":"Iron Wall",   "name":"Feranmi",    "g":0,"a":1,"br":2,"sv":0},
    "Street Dogs|||Glory":    {"team":"Street Dogs", "name":"Glory",      "g":1,"a":0,"br":2,"sv":1},
    "Street Dogs|||Daniel":   {"team":"Street Dogs", "name":"Daniel",     "g":2,"a":1,"br":0,"sv":0},
    "Street Dogs|||Timi":     {"team":"Street Dogs", "name":"Timi",       "g":0,"a":2,"br":3,"sv":0},
    "Street Dogs|||Huncho":   {"team":"Street Dogs", "name":"Huncho",     "g":0,"a":0,"br":1,"sv":3}
  },
  "1": {
    "Rapid FC|||Palmer":      {"team":"Rapid FC",    "name":"Palmer",     "g":3,"a":0,"br":1,"sv":0},
    "Rapid FC|||Victor":      {"team":"Rapid FC",    "name":"Victor",     "g":1,"a":2,"br":2,"sv":0},
    "Rapid FC|||Dayo":        {"team":"Rapid FC",    "name":"Dayo",       "g":0,"a":1,"br":3,"sv":1},
    "Rapid FC|||A_Y_":        {"team":"Rapid FC",    "name":"A.Y.",       "g":0,"a":0,"br":0,"sv":0},
    "The Outlaws|||Oblack":   {"team":"The Outlaws", "name":"Oblack",     "g":1,"a":1,"br":0,"sv":0},
    "The Outlaws|||Daniel":   {"team":"The Outlaws", "name":"Daniel",     "g":2,"a":0,"br":2,"sv":0},
    "The Outlaws|||Dorgu":    {"team":"The Outlaws", "name":"Dorgu",      "g":0,"a":2,"br":1,"sv":2}
  },
  "2": {
    "Iron Wall|||Morotoluwa": {"team":"Iron Wall",   "name":"Morotoluwa", "g":1,"a":0,"br":4,"sv":3},
    "Iron Wall|||Peter":      {"team":"Iron Wall",   "name":"Peter",      "g":0,"a":2,"br":2,"sv":0},
    "Dark Horses|||Destiny":  {"team":"Dark Horses", "name":"Destiny",    "g":2,"a":1,"br":1,"sv":0},
    "Dark Horses|||Oliver":   {"team":"Dark Horses", "name":"Oliver",     "g":1,"a":1,"br":3,"sv":0},
    "Dark Horses|||Turbo":    {"team":"Dark Horses", "name":"Turbo",      "g":0,"a":0,"br":2,"sv":4}
  }
};

/* ── INIT ON DOM LOAD ── */
function initFantasy() {
  if (isAdmin()) {
    setAdminUI(true);
  }

  _cloudCache = DEMO_DATA;
  updateLogBar(0);
  renderAll();

  (async () => {
    try {
      showSyncStatus('⟳ Connecting…', '#F59E0B');
      const r = await fetch(FIREBASE_URL + FB_PATH);
      if (r.ok) {
        const real = await r.json();
        if (real && typeof real === 'object' && Object.keys(real).length > 0) {
          _cloudCache = real;
          _lastFetch  = Date.now();
          hideSyncStatus();
          renderAll();
        } else {
          hideSyncStatus();
        }
      } else {
        showSyncStatus('⚠ Firebase read error ' + r.status, '#FF3B3B');
        console.error('Firebase initial fetch failed:', r.status);
      }
    } catch (e) {
      showSyncStatus('⚠ Network error', '#FF3B3B');
      console.error('Firebase initial fetch error:', e);
    }
  })();

  setInterval(async () => {
    _lastFetch = 0;
    await renderAll();
  }, 15000);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initFantasy);
} else {
  initFantasy();
}
