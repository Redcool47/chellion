/* Chellion — daily chess quiz engine. */
(function () {
  'use strict';

  const { TIERS, BANDS, EPOCH_DATE, ROUNDS } = window.KR;
  const ROUND_SECONDS = 25;
  const STORE_KEY = 'chellion-daily-v1';
  const STATS_KEY = 'chellion-stats-v1';
  const PREFS_KEY = 'chellion-prefs-v1';
  const PLAYER_KEY = 'chellion-player-v1';
  const API = 'https://chellion-api.webmadefast.workers.dev';
  const CRESTS = [
    { id: 'pawn', at: 0 }, { id: 'knight', at: 3 }, { id: 'bishop', at: 7 },
    { id: 'rook', at: 14 }, { id: 'queen', at: 30 }, { id: 'king', at: 60 }
  ];
  const ORDER = ['pawn', 'knight', 'bishop', 'rook', 'queen', 'king'];
  const $ = (id) => document.getElementById(id);
  const pieceSrc = (p) => `assets/pieces-px/${p}.png`;

  /* ---------------------------------------------------------------- utilities */
  const norm = (s) => String(s)
    .toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[’'`]/g, '')
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\b(the|a|an)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const localDay = (d = new Date()) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  // Calendar days (UTC-midnight math) so DST never shifts the day number.
  const dayNumber = (d = new Date()) => {
    const [y, m, dd] = localDay(d).split('-').map(Number);
    const [ey, em, ed] = EPOCH_DATE.split('-').map(Number);
    return Math.round((Date.UTC(y, m - 1, dd) - Date.UTC(ey, em - 1, ed)) / 864e5) + 1;
  };

  const nextReset = (d = new Date()) => {
    const t = new Date(d);
    t.setHours(24, 0, 0, 0); // local midnight
    return t;
  };

  const fmt = (n) => n == null ? '' : n.toLocaleString('en-US');
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const pad = (n) => String(n).padStart(2, '0');

  /* ------------------------------------------------------------------- day */
  const day = dayNumber();
  let activeDay = day;
  let practice = false;
  let prompts = [];

  // Prompts come from the Worker; the answer pools never reach the browser.
  const loadPrompts = async (d) => {
    const res = await api(`/day?date=${dateForDay(d)}`);
    if (!res || !Array.isArray(res.prompts) || res.prompts.length !== ROUNDS) return null;
    return res.prompts;
  };

  const offlineNote = () => {
    const note = $('landing-note');
    note.textContent = 'Can’t reach the board. Check your connection and try again.';
    note.hidden = false;
  };

  try { localStorage.removeItem('chellion-bank-v1'); } catch { /* ignore */ }

  /* ------------------------------------------------------------------- state */
  let state = null;
  let timerId = 0;
  let advanceId = 0;
  let timerEnd = 0;
  let pausedLeft = 0;

  const stopTimer = () => { clearInterval(timerId); timerId = 0; pausedLeft = 0; };

  /* ------------------------------------------------------- record and prefs */
  const readJSON = (key, fallback) => {
    try {
      const v = JSON.parse(localStorage.getItem(key) || 'null');
      return v && typeof v === 'object' ? v : fallback;
    } catch { return fallback; }
  };
  const writeJSON = (key, value) => {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode */ }
  };

  const loadStats = () => Object.assign({
    history: {}, gamesPlayed: 0, totalScore: 0, bestScore: 0,
    currentStreak: 0, maxStreak: 0, lastPlayed: ''
  }, readJSON(STATS_KEY, {}));

  // Best score of the day wins; the streak counts consecutive days played.
  const recordDay = (result) => {
    const s = loadStats();
    const key = localDay();
    const prev = s.history[key];
    s.history[key] = {
      score: Math.max(result.score, prev ? prev.score : 0),
      best: prev && prev.score >= result.score ? prev.best : result.best,
    };
    if (!prev) {
      s.gamesPlayed += 1;
      s.totalScore += result.score;
    } else if (result.score > prev.score) {
      s.totalScore += result.score - prev.score;
    }
    s.bestScore = Math.max(s.bestScore, result.score);
    if (s.lastPlayed !== key) {
      const y = new Date();
      y.setDate(y.getDate() - 1);
      s.currentStreak = s.lastPlayed === localDay(y) ? s.currentStreak + 1 : 1;
      s.maxStreak = Math.max(s.maxStreak, s.currentStreak);
      s.lastPlayed = key;
    }
    writeJSON(STATS_KEY, s);
    return s;
  };

  // Anonymous local id: a replay updates your score instead of stacking a second one.
  const playerId = () => {
    let id = '';
    try { id = localStorage.getItem(PLAYER_KEY) || ''; } catch { /* private mode */ }
    if (!/^[a-z0-9]{8,64}$/.test(id)) {
      id = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
      try { localStorage.setItem(PLAYER_KEY, id); } catch { /* private mode */ }
    }
    return id;
  };

  const api = async (path, init) => {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 5000);
    try {
      const r = await fetch(`${API}${path}`, { ...init, signal: ctrl.signal });
      if (r.status === 429) return { limited: true };
      return r.ok ? await r.json() : null;
    } catch { return null; } finally { clearTimeout(t); }
  };

  const post = (path, body) => api(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  const showPeer = (data) => {
    const el = $('peer-line');
    if (!data || !data.count) { el.hidden = true; return; }
    el.textContent = data.count < 3
      ? `one of the first ${data.count} on today’s board`
      : `better than ${data.betterThan}% of ${data.count} players today`;
    el.hidden = false;
  };

  const submitScore = (payload) => post('/submit', payload).then(showPeer);

  const showPeerForDay = (date, score) =>
    api(`/dist?date=${encodeURIComponent(date)}&score=${score}`).then(showPeer);

  // Catmull-Rom through the points, the same curve Krillion uses.
  const distPath = (pts) => {
    if (pts.length < 2) return '';
    let d = `M ${pts[0][0]} ${pts[0][1]}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[Math.max(0, i - 1)];
      const p1 = pts[i];
      const p2 = pts[i + 1];
      const p3 = pts[Math.min(pts.length - 1, i + 2)];
      d += ` C ${p1[0] + (p2[0] - p0[0]) / 6} ${p1[1] + (p2[1] - p0[1]) / 6}`
        + `, ${p2[0] - (p3[0] - p1[0]) / 6} ${p2[1] - (p3[1] - p1[1]) / 6}`
        + `, ${p2[0]} ${p2[1]}`;
    }
    return d;
  };

  // Score curve for the day, with the player's own score marked. Same shape as
  // Krillion's: 5-point smoothing of the bucket counts, normalised to the peak,
  // and the area you beat shaded up to your score.
  const showDist = (date, score) => {
    const box = $('dist-graph');
    if (!box) return;
    box.hidden = true;
    api(`/hist?date=${encodeURIComponent(date)}`).then((data) => {
      if (!data || !data.count || !Array.isArray(data.dist)) return;
      const K = [0.06, 0.24, 0.4, 0.24, 0.06];
      const smooth = data.dist.map((_, i) => {
        let sum = 0;
        let w = 0;
        for (let j = -2; j <= 2; j++) {
          const k = i + j;
          if (k < 0 || k >= data.dist.length) continue;
          sum += data.dist[k] * K[j + 2];
          w += K[j + 2];
        }
        return w ? sum / w : 0;
      });
      const max = Math.max(...smooth);
      if (!(max > 0)) return;

      const n = smooth.length;
      const pts = [[0, 78]];
      smooth.forEach((v, i) => pts.push([(i + 0.5) / n * 320, 78 - v / max * 68]));
      pts.push([320, 78]);

      const x = Math.min(score, 700) / 700 * 320;
      let y = 78;
      for (let i = 0; i < pts.length - 1; i++) {
        const [a, b] = pts[i];
        const [c, d] = pts[i + 1];
        if (x >= a && x <= c) { y = b + (d - b) * (c === a ? 0 : (x - a) / (c - a)); break; }
      }

      const line = distPath(pts);
      const area = `${line} L 320 78 L 0 78 Z`;
      const labelX = Math.min(Math.max(x, 16), 304);
      const ticks = [100, 200, 300, 400, 500, 600].map((s) => {
        const tx = s / 700 * 320;
        const label = Math.abs(tx - x) < 18 ? '' :
          `<text x="${tx}" y="90" text-anchor="middle" font-family="Silkscreen, monospace" font-size="8" fill="var(--ink-soft)">${s}</text>`;
        return `<line x1="${tx}" y1="78" x2="${tx}" y2="81.5" stroke="var(--line-dark)" />${label}`;
      }).join('');

      $('dist-svg').innerHTML = `
        <defs>
          <linearGradient id="dg-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="var(--tier-bishop)" stop-opacity=".45" />
            <stop offset="100%" stop-color="var(--tier-bishop)" stop-opacity=".02" />
          </linearGradient>
          <clipPath id="dg-beaten"><rect x="0" y="0" width="${x}" height="96" /></clipPath>
        </defs>
        <path d="${area}" fill="url(#dg-fill)" opacity=".28" />
        <path d="${area}" fill="url(#dg-fill)" clip-path="url(#dg-beaten)" />
        <path d="${line}" fill="none" stroke="var(--tier-bishop)" stroke-width="1.4" stroke-opacity=".75" />
        <line x1="0" y1="78" x2="320" y2="78" stroke="var(--line)" />
        ${ticks}
        <line x1="${x}" y1="${Math.min(y, 74) - 3}" x2="${x}" y2="78" stroke="var(--tier-queen)" stroke-width="1.2" />
        <circle cx="${x}" cy="${y}" r="2.6" fill="var(--tier-queen)" />
        <text x="${labelX}" y="90" text-anchor="middle" font-family="Silkscreen, monospace" font-size="8" letter-spacing=".12em" fill="var(--tier-queen)">YOU</text>
        <text x="0" y="90" font-family="Silkscreen, monospace" font-size="8" fill="var(--ink-soft)">0</text>
        <text x="320" y="90" text-anchor="end" font-family="Silkscreen, monospace" font-size="8" fill="var(--ink-soft)">700</text>`;
      box.hidden = false;
    });
  };

  // What other players answered, fetched once per day and only after a miss.
  let popularity = null;
  let popularityFor = null;
  const loadPopularity = () => {
    if (popularityFor === activeDay) return Promise.resolve(popularity);
    popularityFor = activeDay;
    return api(`/popularity?date=${encodeURIComponent(dateForDay(activeDay))}`).then((res) => {
      popularity = res;
      return res;
    });
  };
  const showPopular = (id) => {
    loadPopularity().then((res) => {
      const el = $('fb-pop');
      if (!el || !res || !res.prompts || !res.prompts[id]) return;
      const list = Object.entries(res.prompts[id]).slice(0, 3);
      if (!list.length) return;
      el.textContent = `players said · ${list.map(([a, n]) => `${a} (${n})`).join(', ')}`;
      el.hidden = false;
    });
  };

  let prefs = Object.assign({ muted: false, contrast: false, crest: 'pawn' }, readJSON(PREFS_KEY, {}));
  const savePrefs = () => writeJSON(PREFS_KEY, prefs);
  const crestId = () => {
    const open = CRESTS.filter((c) => loadStats().maxStreak >= c.at).map((c) => c.id);
    return open.includes(prefs.crest) ? prefs.crest : 'pawn';
  };
  const applyPrefs = () => {
    document.documentElement.dataset.contrast = prefs.contrast ? 'high' : 'normal';
  };
  const applyCrest = () => {
    const id = crestId();
    $('mascot-img').src = id === 'pawn' ? 'assets/mascot-pawn.png' : pieceSrc(TIERS[id].piece);
  };

  /* Sound is synthesised, so there are no audio files to ship. */
  let audioCtx = null;
  const beep = (freq, ms = 100, type = 'triangle', level = 0.04) => {
    if (prefs.muted) return;
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      gain.gain.value = level;
      osc.connect(gain).connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + ms / 1000);
    } catch { /* no audio available */ }
  };

  const loadToday = () => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
      return saved && saved.day === day ? saved : null;
    } catch { return null; }
  };

  const saveToday = (result) => {
    const prev = loadToday();
    writeJSON(STORE_KEY, { day, result: prev && prev.result.score > result.score ? prev.result : result });
  };

  /* ----------------------------------------------------------------- screens */
  function show(name) {
    ['landing', 'game', 'summary'].forEach((id) => { $(id).hidden = id !== name; });
    document.body.dataset.screen = name;
    window.scrollTo({ top: 0 });
  }

  /* ----------------------------------------------------------------- mascot */
  function setMascot(piece) {
    [$('wander-img')].forEach((img) => {
      if (img.getAttribute('src') === pieceSrc(piece)) return;
      img.classList.remove('pop');
      void img.offsetWidth;
      img.setAttribute('src', pieceSrc(piece));
      img.classList.add('pop');
    });
  }

  /* ------------------------------------------------------------------- board */
  const FILES = 'abcdefgh';

  function renderBoard(fen) {
    const board = $('board');
    const chars = [];
    for (const row of fen.split(' ')[0]) {
      if (/\d/.test(row)) chars.push(...Array(Number(row)).fill(''));
      else if (row !== '/') chars.push(row);
    }
    board.innerHTML = '';
    chars.forEach((ch, i) => {
      const r = Math.floor(i / 8);
      const f = i % 8;
      const sq = document.createElement('div');
      sq.className = 'sq ' + ((r + f) % 2 ? 'dark' : 'light');
      if (ch) {
        const img = document.createElement('img');
        img.src = pieceSrc((ch === ch.toUpperCase() ? 'w' : 'b') + ch.toUpperCase());
        img.alt = '';
        img.draggable = false;
        sq.appendChild(img);
      }
      if (r === 7) sq.insertAdjacentHTML('beforeend', `<span class="coord file">${FILES[f]}</span>`);
      if (f === 0) sq.insertAdjacentHTML('beforeend', `<span class="coord rank">${8 - r}</span>`);
      board.appendChild(sq);
    });
    board.setAttribute('aria-label', 'Chess position: ' + fen);
  }

  /* ---------------------------------------------------------------- progress */
  function renderProgress() {
    $('progress').innerHTML = state.rounds.map((r, i) => {
      const cls = r.outcome === 'hit' ? 'done' : r.outcome === 'miss' ? 'miss' : i === state.index ? 'current' : '';
      return `<span class="pip ${cls}"></span>`;
    }).join('');
  }

  function updateHud() {
    const tier = TIERS[state.best];
    $('rank-img').src = pieceSrc(tier.piece);
    $('rank-name').textContent = tier.name.toUpperCase();
    $('score').textContent = state.score;
  }

  /* ------------------------------------------------------------- saved run */
  const RUN_KEY = 'chellion-run-v2';
  const loadRun = () => {
    try {
      const r = JSON.parse(localStorage.getItem(RUN_KEY) || 'null');
      if (!r || r.day !== day || !Array.isArray(r.results) || r.index < 0 || r.index >= ROUNDS) return null;
      return r;
    } catch { return null; }
  };
  const clearRun = () => { try { localStorage.removeItem(RUN_KEY); } catch { /* ignore */ } };
  const saveRun = (next) => {
    if (!state || practice) return;
    if (next >= ROUNDS) { clearRun(); return; }
    try {
      localStorage.setItem(RUN_KEY, JSON.stringify({
        day, index: next, score: state.score, best: state.best,
        results: state.rounds.map((r) => ({
          id: r.prompt.id, outcome: r.outcome, answer: r.answer,
          tier: r.tier ? { tier: r.tier.tier, display: r.tier.display } : null,
        })),
      }));
    } catch { /* ignore */ }
  };

  /* ------------------------------------------------------------------- round */
  async function startDive(practiceDay) {
    clearTimeout(advanceId);
    stopTimer();
    practice = practiceDay != null;
    activeDay = practice ? practiceDay : day;
    const loaded = await loadPrompts(activeDay);
    if (!loaded) { offlineNote(); return; }
    prompts = loaded;
    if (!practice) clearRun();
    state = {
      index: 0, score: 0, best: 'pawn', locked: false, checking: false,
      rounds: prompts.map((p) => ({ prompt: p, outcome: null }))
    };
    setMascot('wP');
    show('game');
    renderProgress();
    trailAt = null;
    renderTrail();
    updateHud();
    presentRound();
  }

  async function resumeDive(run) {
    clearTimeout(advanceId);
    stopTimer();
    practice = false;
    activeDay = day;
    const loaded = await loadPrompts(day);
    if (!loaded) { offlineNote(); return; }
    prompts = loaded;
    // The bank can change between builds; an old run that no longer lines up is dropped.
    if (run.results.some((r, i) => r && r.id !== prompts[i].id)) {
      clearRun();
      return startDive();
    }
    state = {
      index: run.index, score: run.score, best: run.best, locked: false, checking: false,
      rounds: prompts.map((p, i) => {
        const r = run.results[i];
        return {
          prompt: p,
          outcome: r ? r.outcome : null,
          answer: r ? r.answer : undefined,
          tier: r && r.tier ? r.tier : null,
        };
      }),
    };
    setMascot(TIERS[state.best] ? TIERS[state.best].piece : 'wP');
    show('game');
    renderProgress();
    trailAt = null;
    renderTrail();
    updateHud();
    presentRound();
  }

  function countdown(done) {
    const el = $('countdown');
    const n = $('countdown-n');
    let left = 3;
    el.hidden = false;
    n.textContent = left;
    const id = setInterval(() => {
      left--;
      if (left <= 0) {
        clearInterval(id);
        el.hidden = true;
        done();
      } else n.textContent = left;
    }, 1000);
  }

  function presentRound() {
    renderRound();
    countdown(enableRound);
  }

  /* The trail board: one square per 10 points, your best piece as the runner.
     The last row lights up from 600 and the whole board fills at 700. */
  let trailAt = null;
  function renderTrail() {
    const el = $('trail');
    if (!el || !state) return;
    const idx = Math.min(69, Math.floor(state.score / 10));
    const landed = trailAt !== null && idx > trailAt;
    trailAt = idx;
    let cells = '';
    for (let i = 0; i < 70; i++) {
      const row = Math.floor(i / 10);
      const cls = ['ts'];
      if ((row + i) % 2) cls.push('dark');
      if (i <= idx) cls.push('seen');
      cells += `<div class="${cls.join(' ')}">`
        + (i === idx ? `<img class="runner" src="${pieceSrc(TIERS[state.best].piece)}" alt="" />` : '')
        + (i === idx && landed ? '<span class="ripple"></span>' : '')
        + '</div>';
    }
    el.innerHTML = cells;
    el.classList.toggle('endgame', state.score >= 600);
    el.classList.toggle('finished', state.score >= 700);
    moveSceneRunner();
  }

  /* The same runner on the real background board: one square per 1/64 of the day. */
  function moveSceneRunner() {
    const grid = $('scene-cells');
    if (!grid || !state) return;
    if (!grid.childElementCount) {
      grid.innerHTML = Array.from({ length: 64 }, () => '<span></span>').join('')
        + `<img class="scene-runner" id="scene-runner" src="${pieceSrc('wP')}" alt="" />`;
    }
    const runner = $('scene-runner');
    const idx = Math.min(63, Math.floor(state.score / 700 * 63));
    const row = 7 - Math.floor(idx / 8);
    const col = idx % 8;
    runner.style.gridArea = `${row + 1} / ${col + 1}`;
    runner.src = pieceSrc(TIERS[state.best].piece);
    runner.classList.remove('pop');
    void runner.offsetWidth;
    runner.classList.add('pop');
  }

  function enableRound() {
    const input = $('answer');
    input.disabled = false;
    $('dive-btn').disabled = false;
    if (matchMedia('(pointer: fine)').matches) input.focus({ preventScroll: true });
    startTimer();
  }

  function renderRound() {
    const p = state.rounds[state.index].prompt;
    clearTimeout(advanceId);
    $('prompt-kicker').textContent = `PROMPT ${state.index + 1} OF ${ROUNDS}`;
    $('prompt-cat').textContent = p.category === 'bestmove' ? 'FIND THE MOVE' : p.category.toUpperCase();
    $('prompt-text').textContent = p.text;
    $('feedback').hidden = true;
    $('feedback').innerHTML = '';
    $('prompt-card').classList.remove('is-answered');
    $('prompt-hint').hidden = p.kind === 'board';
    $('prompt-hint').textContent = '▼ rarer answers rank higher ▼';

    const wrap = $('board-wrap');
    if (p.kind === 'board') {
      renderBoard(p.fen);
      const turn = p.fen.split(' ')[1] === 'w' ? 'WHITE' : 'BLACK';
      $('board-meta').textContent = `${turn} TO MOVE`;
      wrap.hidden = false;
    } else wrap.hidden = true;

    const input = $('answer');
    $('answer-bar').hidden = false;
    input.value = '';
    input.disabled = true;
    input.placeholder = p.kind === 'board' ? 'your move…' : 'your answer…';
    $('dive-btn').disabled = true;
    $('seconds').textContent = ROUND_SECONDS;
    $('timer-ring').style.strokeDashoffset = '0';
    $('timer').classList.remove('warn');

    const card = $('prompt-card');
    card.classList.remove('enter');
    void card.offsetWidth;
    card.classList.add('enter');

    renderProgress();
  }

  function startTimer() {
    stopTimer();
    timerEnd = Date.now() + ROUND_SECONDS * 1000;
    runTimer();
    // The preview can end while the tab is hidden, and no visibilitychange follows.
    if (document.hidden) pauseTimer();
  }

  function runTimer() {
    const ring = $('timer-ring');
    const secs = $('seconds');
    const timer = $('timer');

    const paint = () => {
      const left = Math.max(0, (timerEnd - Date.now()) / 1000);
      secs.textContent = Math.ceil(left);
      ring.style.strokeDashoffset = String(138.23 * (1 - left / ROUND_SECONDS));
      timer.classList.toggle('warn', left <= 7);
      if (left <= 0) {
        stopTimer();
        submit(true);
      }
    };
    paint();
    timerId = setInterval(paint, 100);
  }

  /* A hidden tab must not spend the player's clock. */
  const pauseTimer = () => {
    if (!timerId || pausedLeft) return;
    pausedLeft = Math.max(0, (timerEnd - Date.now()) / 1000);
    clearInterval(timerId);
    timerId = 0;
  };
  const resumeTimer = () => {
    if (!pausedLeft || !state || state.locked) return;
    timerEnd = Date.now() + pausedLeft * 1000;
    pausedLeft = 0;
    runTimer();
  };

  /* ------------------------------------------------------------------ submit */
  const shakeCard = () => {
    const card = $('prompt-card');
    card.classList.remove('shake');
    void card.offsetWidth;
    card.classList.add('shake');
  };

  function submit(timedOut) {
    if (!state || state.locked) return;
    const input = $('answer');
    const typed = input.value.trim();
    if (!timedOut && !typed) {
      shakeCard();
      return;
    }

    const round = state.rounds[state.index];
    const p = round.prompt;

    if (timedOut) return settle(round, null, true, '');

    // The answer pools live on the server, so grading is one round trip.
    state.checking = true;
    input.disabled = true;
    $('dive-btn').disabled = true;
    post('/guess', { date: dateForDay(activeDay), id: p.id, guess: typed }).then((res) => {
      state.checking = false;
      if (!state || state.locked) return;
      input.disabled = false;
      $('dive-btn').disabled = false;
      if (!res) {
        showRetry(typed, 'the board is offline - try again');
        return;
      }
      if (res.limited) {
        showRetry(typed, 'too many guesses - give it a minute');
        return;
      }
      if (res.suggest) {
        input.value = res.suggest.display;
        input.select();
        showCorrection(typed, res.suggest.display);
        return;
      }
      if (res.hit) return settle(round, res.hit, false, typed);
      showRetry(typed);
      shakeCard();
      input.select();
    });
  }

  function settle(round, hit, timedOut, typed) {
    const input = $('answer');
    state.locked = true;
    stopTimer();
    input.disabled = true;
    $('dive-btn').disabled = true;
    $('answer-bar').hidden = true;
    $('prompt-card').classList.add('is-answered');

    if (hit) {
      round.outcome = 'hit';
      round.answer = typed;
      round.tier = hit;
      state.score += TIERS[hit.tier].score;
      if (TIERS[hit.tier].rank > TIERS[state.best].rank) state.best = hit.tier;
      // A short beat before the reveal, so a hit lands instead of flashing.
      const at = state.index;
      $('prompt-card').classList.add('is-scoring');
      setTimeout(() => {
        if (!state || state.index !== at || !state.locked) return;
        $('prompt-card').classList.remove('is-scoring');
        showHit(round.prompt, hit);
      }, 520);
    } else {
      round.outcome = 'miss';
      round.answer = timedOut ? '' : typed;
      showMiss(round.prompt, timedOut, typed);
      // A timeout never asked the server, so fetch the popular pick for the reveal.
      if (timedOut) {
        post('/guess', { date: dateForDay(activeDay), id: round.prompt.id, guess: '__' })
          .then((res) => { if (res && res.top) fillTop(res.top); });
      }
    }

    saveRun(state.index + 1);
    updateHud();
    renderProgress();
    renderTrail();
    advanceId = setTimeout(nextRound, hit ? 2750 : 2600);
  }

  function showHit(p, hit) {
    const tier = TIERS[hit.tier];
    beep(400 + tier.rank * 70, 120);
    const fb = $('feedback');
    fb.style.setProperty('--tier-color', `var(${tier.color.slice(4, -1)})`);
    fb.innerHTML = `
      <div class="fb-track" style="--steps:${tier.rank - 1}">
        <div class="fb-track-squares">${'<span></span>'.repeat(6)}</div>
        <img class="fb-runner" src="${pieceSrc('wP')}" alt="" />
      </div>
      <div class="fb-reveal">
        <div class="fb-tier">${esc(tier.name)}</div>
        <div class="fb-score">+${tier.score}</div>
        <div class="fb-line">${esc(hit.display)}</div>
        <div class="fb-sub">${esc(hit.note || tier.blurb)}</div>
      </div>`;
    fb.hidden = false;
    $('prompt-hint').hidden = true;
    const track = fb.querySelector('.fb-track');
    const runner = fb.querySelector('.fb-runner');
    // A timer, not rAF: the reveal must also animate while the tab is hidden.
    setTimeout(() => track.classList.add('run'), 30);
    setTimeout(() => {
      runner.src = pieceSrc(tier.piece);
      runner.classList.add('promoted');
    }, 620);
    setMascot(tier.piece);
  }

  function showMiss(p, timedOut, typed) {
    beep(140, 220, 'sawtooth', 0.05);
    const fb = $('feedback');
    fb.style.setProperty('--tier-color', 'var(--ink-soft)');
    fb.innerHTML = `
      <div class="fb-tier fb-bad">${timedOut ? '⏱ Out of time' : '✕ No move'}</div>
      <div class="fb-line">${timedOut ? 'The clock took the turn.' : `“${esc(typed)}” isn’t in the pool.`}</div>
      <div class="fb-sub" id="fb-top" hidden></div>
      <div class="fb-sub" id="fb-pop" hidden></div>`;
    fb.hidden = false;
    $('prompt-hint').hidden = true;
    showPopular(p.id);
  }

  function fillTop(top) {
    const el = $('fb-top');
    if (!el || !top || !top.display) return;
    el.textContent = `top answer · ${top.display}${top.count ? ` (${fmt(top.count)})` : ''}`;
    el.hidden = false;
  }

  function showRetry(typed, hint) {
    beep(210, 55, 'square', 0.025);
    const fb = $('feedback');
    fb.style.setProperty('--tier-color', 'var(--ink-soft)');
    fb.innerHTML = `
      <div class="fb-tier fb-bad">✕ No move</div>
      <div class="fb-line">“${esc(typed)}” isn’t in the pool.</div>
      <div class="fb-sub">${hint || 'try again · the clock is still running'}</div>`;
    fb.hidden = false;
  }

  function showCorrection(from, to) {
    const fb = $('feedback');
    fb.style.setProperty('--tier-color', 'var(--ink-soft)');
    fb.innerHTML = `
      <div class="fb-tier">Did you mean…</div>
      <div class="fb-line"><s>${esc(from)}</s> <b>${esc(to)}</b></div>
      <div class="fb-sub">press enter to take it · or keep typing</div>`;
    fb.hidden = false;
  }

  function nextRound() {
    clearTimeout(advanceId);
    state.locked = false;
    state.index++;
    if (state.index >= ROUNDS) return finish();
    setMascot('wP');
    presentRound();
  }

  /* ----------------------------------------------------------------- summary */
  function finish() {
    stopTimer();
    if (!practice) clearRun();
    show('summary');
    const score = state.score;
    const band = BANDS.slice().reverse().find((b) => score >= b.min) || BANDS[0];
    const top = TIERS[state.best];

    $('sum-title').textContent = practice ? 'PRACTICE COMPLETE' : 'MATCH COMPLETE';
    $('sum-score').textContent = score;
    $('sum-band').textContent = band.verdict;
    $('sum-band').style.setProperty('--band-color', `var(${TIERS[band.tier].color.slice(4, -1)})`);
    $('sum-depth').innerHTML = `TOP PIECE · <img src="${pieceSrc(top.piece)}" alt="" /> ${esc(top.name.toUpperCase())} · DAY #${activeDay}`;
    $('sum-list').innerHTML = state.rounds.map((r) => {
      const t = r.tier ? TIERS[r.tier.tier] : null;
      return `<div class="sum-row">
        <div class="sum-prompt">${esc(r.prompt.text)}</div>
        <div class="sum-answer">${r.outcome === 'hit'
          ? `you said <b>${esc(r.answer)}</b>${norm(r.answer) === norm(r.tier.display) ? '' : ` · ${esc(r.tier.display)}`}`
          : `<b>${esc(r.answer || 'no answer')}</b> · not in the pool`}</div>
        <div class="sum-tier ${t ? 'tier-' + t.id : 'miss'}">${t ? `<img src="${pieceSrc(t.piece)}" alt="" /> ${esc(t.name)}` : 'MISS'}</div>
      </div>`;
    }).join('');

    $('peer-line').hidden = true;
    $('dist-graph').hidden = true;
    if (!practice) {
      saveToday({ score, best: state.best, band: band.tier });
      recordDay({ score, best: state.best, band: band.tier });
      const answers = {};
      state.rounds.forEach((r) => {
        if (r.answer && r.prompt.id) answers[r.prompt.id] = r.answer.trim();
      });
      const date = dateForDay(activeDay);
      submitScore({ date, player: playerId(), answers }).then(() => showDist(date, score));
    }
    $('copy-btn').textContent = shareLabel();
    stopLandingNote();
    updateResetLabel();
    setMascot(top.piece);
  }

  const resultLine = () => {
    const saved = state ? null : loadToday();
    const score = state ? state.score : (saved ? saved.result.score : 0);
    const band = BANDS.slice().reverse().find((b) => score >= b.min) || BANDS[0];
    return `CHELLION · DAY #${activeDay} · ${score}/700 · ${band.verdict}`;
  };

  const shareLabel = () => (navigator.share ? 'SHARE RESULT' : 'COPY RESULT');

  async function shareResult() {
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Chellion', text: resultLine(), url: location.href });
        $('copy-btn').textContent = 'SHARED ✓';
        setTimeout(() => { $('copy-btn').textContent = shareLabel(); }, 1600);
        return;
      } catch { /* the sheet was dismissed or unsupported: fall back to copy */ }
    }
    copyResult();
  }

  async function copyResult() {
    const line = resultLine();
    let ok = false;
    try {
      await navigator.clipboard.writeText(line);
      ok = true;
    } catch {
      const ta = document.createElement('textarea');
      ta.value = line;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { ok = document.execCommand('copy'); } catch { ok = false; }
      ta.remove();
    }
    $('copy-btn').textContent = ok ? 'COPIED ✓' : 'COPY FAILED';
    if (ok) setTimeout(() => { $('copy-btn').textContent = shareLabel(); }, 1600);
  }

  /* ------------------------------------------------------------------ landing */
  function updateResetLabel() {
    const ms = nextReset() - Date.now();
    const s = Math.max(0, Math.floor(ms / 1000));
    $('reset-label').textContent = `RESETS IN ${pad(Math.floor(s / 3600))}:${pad(Math.floor(s % 3600 / 60))}:${pad(s % 60)}`;
  }

  function renderRecord() {
    const s = loadStats();
    const el = $('record-line');
    if (!s.gamesPlayed) { el.hidden = true; return; }
    const avg = Math.round(s.totalScore / s.gamesPlayed);
    el.textContent = `${s.currentStreak}-DAY STREAK · BEST ${s.bestScore} · AVG ${avg}`;
    el.hidden = false;
  }

  // How many players are on today's board; fetched once per day.
  let playersFor = null;
  function renderPlayers() {
    if (playersFor === day) return;
    playersFor = day;
    api(`/dist?date=${encodeURIComponent(dateForDay(day))}&score=0`).then((res) => {
      const el = $('players-line');
      if (!el || !res || !res.count || playersFor !== day) return;
      el.textContent = `${res.count} player${res.count === 1 ? '' : 's'} on today’s board`;
      el.hidden = false;
    });
  }

  function stopLandingNote() {
    renderRecord();
    const saved = loadToday();
    const note = $('landing-note');
    if (!saved) {
      note.hidden = true;
      $('begin-btn').textContent = loadRun() ? '▶ RESUME MATCH' : '▼ BEGIN MATCH ▼';
      return;
    }
    const tier = TIERS[saved.result.best] || TIERS.pawn;
    note.innerHTML = `Today’s board is done · <b>${saved.result.score}/700</b> · top piece <img src="${pieceSrc(tier.piece)}" alt="" /> ${tier.name}`;
    note.hidden = false;
    $('begin-btn').textContent = 'VIEW TODAY’S RESULT';
  }

  /* ------------------------------------------------------------------- dialog */
  const dateForDay = (n) => {
    const [ey, em, ed] = EPOCH_DATE.split('-').map(Number);
    const d = new Date(ey, em - 1, ed + n - 1);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  };

  const openArchive = () => {
    const rows = [];
    for (let d = day - 1; d >= Math.max(1, day - 30); d--) {
      rows.push(`<button class="archive-day" data-day="${d}">DAY #${d}<span>${dateForDay(d)}</span></button>`);
    }
    $('dialog-title').textContent = 'Archive';
    $('dialog-body').innerHTML = `<p>Replay an earlier board. Practice only - it doesn’t change today’s record.</p><div class="archive-list">${rows.join('') || '<p class="muted small">Nothing here yet - the archive fills up as days pass.</p>'}</div>`;
    $('dialog').showModal();
  };

  const recordBlock = () => {
    const s = loadStats();
    if (!s.gamesPlayed) return '<p class="muted small">No finished boards yet - today is day one.</p>';
    const avg = Math.round(s.totalScore / s.gamesPlayed);
    const row = (k, v) => `<div class="tier-line"><span class="tier-chip">${k}</span><span class="muted small">${v}</span></div>`;
    return row('PLAYED', s.gamesPlayed) + row('BEST', `${s.bestScore}/700`) + row('AVERAGE', `${avg}/700`)
      + row('STREAK', `${s.currentStreak} now · ${s.maxStreak} best`);
  };

  const crestBlock = () => {
    const s = loadStats();
    const current = crestId();
    return `<p class="muted small">Your landing mascot. Longer streaks unlock the bigger pieces.</p>
      <div class="crest-grid">${CRESTS.map((c) => {
        const open = s.maxStreak >= c.at;
        return `<button class="crest${open ? '' : ' locked'}${c.id === current ? ' on' : ''}" data-crest="${c.id}"${open ? '' : ' disabled'} aria-pressed="${c.id === current}">
          <img src="${pieceSrc(TIERS[c.id].piece)}" alt="" />
          <span>${TIERS[c.id].name}</span>
          <small>${c.at ? c.at + '-day' : 'start'}</small>
        </button>`;
      }).join('')}</div>`;
  };

  const HELP = () => `
    <p>Seven prompts. Twenty-five seconds each. Type an answer - a wrong one doesn’t lock you out.</p>
    <h3>The match</h3>
    <ul>
      <li><b>7 prompts</b>, one at a time, 25s on the clock.</li>
      <li>Wrong answers can be retried until the clock runs out; a near miss gets a <b>did you mean</b> correction you can take with Enter.</li>
      <li>Switching tabs pauses the clock. Leaving mid-match keeps your run - the home button then says <b>Resume match</b>.</li>
      <li>Finished scores go anonymously to a daily board, so the result screen can say how you placed. No account, no name.</li>
      <li>After a miss you can see what other players answered on that prompt.</li>
      <li>Rarer answers earn a bigger piece. The rarest answer of the day is <b>one in a Chellion</b>.</li>
      <li>Most prompts are open-ended; a few show a board and want the best move in SAN or UCI.</li>
      <li>A new board unlocks at <b>local midnight</b> on your own clock.</li>
    </ul>
    <h3>Pieces</h3>
    ${ORDER.map((id) => {
      const t = TIERS[id];
      return `<div class="tier-line"><span class="tier-chip tier-${id}"><img src="${pieceSrc(t.piece)}" alt="" /> ${t.name}</span><span class="muted small">${t.score} pts · ${t.blurb}</span></div>`;
    }).join('')}
    <h3>Results (out of 700)</h3>
    ${BANDS.map((b) => `<div class="tier-line"><span class="tier-chip tier-${b.tier}">${b.range}</span><span class="muted small">${esc(b.verdict)}</span></div>`).join('')}
    <h3>Your record</h3>
    ${recordBlock()}
    <h3>Crest</h3>
    ${crestBlock()}
    <h3>Settings</h3>
    <div class="settings-row">
      <button class="btn" data-pref="muted">SOUND ${prefs.muted ? 'OFF' : 'ON'}</button>
      <button class="btn" data-pref="contrast">CONTRAST ${prefs.contrast ? 'HIGH' : 'NORMAL'}</button>
    </div>
    <p class="muted small">Sound and contrast are saved in this browser.</p>
    <p class="day-top">Piece art: lichess cburnett set (open source). Weights are curated for this fan build.</p>`;

  function openDialog() {
    $('dialog-title').textContent = 'How to play';
    $('dialog-body').innerHTML = HELP();
    $('dialog').showModal();
  }

  /* -------------------------------------------------------------------- wiring */
  $('begin-btn').addEventListener('click', () => {
    const saved = loadToday();
    if (saved) {
      const band = BANDS.slice().reverse().find((b) => saved.result.score >= b.min) || BANDS[0];
      const top = TIERS[saved.result.best] || TIERS.pawn;
      show('summary');
      $('sum-title').textContent = 'MATCH COMPLETE';
      $('copy-btn').textContent = shareLabel();
      $('sum-score').textContent = saved.result.score;
      $('sum-band').textContent = band.verdict;
      $('sum-band').style.setProperty('--band-color', `var(${TIERS[band.tier].color.slice(4, -1)})`);
      $('sum-depth').innerHTML = `TOP PIECE · <img src="${pieceSrc(top.piece)}" alt="" /> ${esc(top.name.toUpperCase())} · DAY #${day}`;
      $('sum-list').innerHTML = '<div class="sum-row"><div class="sum-prompt">Today’s board is already recorded in this browser.</div><div class="sum-answer">Play again to chase a better piece.</div></div>';
      setMascot(top.piece);
      $('peer-line').hidden = true;
      showPeerForDay(dateForDay(day), saved.result.score);
      showDist(dateForDay(day), saved.result.score);
      return;
    }
    const run = loadRun();
    if (run) return resumeDive(run);
    startDive();
  });

  $('dive-btn').addEventListener('click', () => submit(false));
  $('again-btn').addEventListener('click', () => {
    if (practice) return startDive(activeDay);
    stopLandingNote();
    startDive();
  });
  $('copy-btn').addEventListener('click', shareResult);
  $('home-btn').addEventListener('click', () => {
    practice = false;
    activeDay = day;
    show('landing');
    stopLandingNote();
    renderPlayers();
    setMascot(TIERS[state && state.best || 'pawn'].piece);
  });
  $('dialog-close').addEventListener('click', () => $('dialog').close());
  document.querySelectorAll('[data-open]').forEach((b) => b.addEventListener('click', openDialog));
  $('archive-btn').addEventListener('click', openArchive);
  $('dialog-body').addEventListener('click', (e) => {
    const dayBtn = e.target.closest('[data-day]');
    if (dayBtn) {
      $('dialog').close();
      startDive(Number(dayBtn.dataset.day));
      return;
    }
    const prefBtn = e.target.closest('[data-pref]');
    if (prefBtn) {
      const key = prefBtn.dataset.pref;
      prefs[key] = !prefs[key];
      savePrefs();
      applyPrefs();
      $('dialog-body').innerHTML = HELP();
      if (key === 'muted' && !prefs.muted) beep(520, 90);
      return;
    }
    const crestBtn = e.target.closest('[data-crest]');
    if (crestBtn) {
      prefs.crest = crestBtn.dataset.crest;
      savePrefs();
      applyCrest();
      $('dialog-body').innerHTML = HELP();
    }
  });

  $('answer').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); submit(false); }
  });
  $('answer').addEventListener('input', () => {
    if (!state || !state.locked) $('feedback').hidden = true;
  });

  document.addEventListener('keydown', (e) => {
    if (e.target && e.target.id === 'answer') return;
    if (!$('game').hidden && e.key === 'Enter' && state && state.locked && !$('feedback').hidden) {
      clearTimeout(advanceId);
      nextRound();
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pauseTimer(); else resumeTimer();
  });
  window.addEventListener('pageshow', resumeTimer);
  window.addEventListener('focus', resumeTimer);

  /* --------------------------------------------------------------------- init */
  applyPrefs();
  applyCrest();
  $('day-label').textContent = `DAY #${day}`;
  updateResetLabel();
  setInterval(updateResetLabel, 1000);
  stopLandingNote();
  renderPlayers();
  show('landing');
  if (location.hash === '#play') startDive();
})();
