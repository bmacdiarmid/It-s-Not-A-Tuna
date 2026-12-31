// It's Not a Tuna: app wiring (audio, state, screen).
(function () {
  'use strict';
  const $ = s => document.querySelector(s);
  const LS = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } },
  };
  const clone = o => JSON.parse(JSON.stringify(o));
  // Running inside the device preview? (?device=iphone|ipad&o=portrait|landscape)
  const QS = new URLSearchParams(location.search);
  const EMBED = ['iphone', 'ipad'].includes(QS.get('device')) ? QS.get('device') : null;
  if (EMBED) document.documentElement.classList.add('embed', 'dev-' + EMBED, 'o-' + (QS.get('o') === 'landscape' ? 'landscape' : 'portrait'));

  // ---------- Title: the tuna swimming through the tuning hoop, inside the tin-can label ----------
  (function drawLogo() {
    const cv = document.getElementById('logoFish'); if (!cv || typeof Displays === 'undefined') return;
    const w = cv.width, h = cv.height, dpr = window.devicePixelRatio || 1;
    cv.style.width = w + 'px'; cv.style.height = h + 'px'; cv.width = w * dpr; cv.height = h * dpr;
    const g = cv.getContext('2d'); g.scale(dpr, dpr);
    const cx = w / 2, cy = h / 2, rx = h * 0.2, ry = h * 0.44;
    const hoop = (a0, a1) => { g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, a0, a1); g.stroke(); };
    g.lineWidth = 2.5; g.strokeStyle = '#58d68d'; g.shadowColor = 'rgba(88,214,141,.6)'; g.shadowBlur = 5;
    hoop(Math.PI / 2, Math.PI * 1.5);                 // back of the hoop
    g.shadowBlur = 0; Displays.drawTuna(g, cx, cy, w * 0.86, 1, 0, true);
    g.shadowBlur = 5; hoop(-Math.PI / 2, Math.PI / 2); // front of the hoop, over the fish
  })();

  // ---------- Help icons: one floating summary, on hover (mouse) or tap (touch), kept on screen ----------
  (function () {
    const pop = document.createElement('div'); pop.id = 'tipPop'; pop.hidden = true; document.body.appendChild(pop);
    let cur = null;
    function show(el) {
      cur = el; document.querySelectorAll('.info.on').forEach(x => x.classList.remove('on')); el.classList.add('on');
      pop.textContent = el.dataset.tip; pop.hidden = false;
      const r = el.getBoundingClientRect(), pw = pop.offsetWidth, ph = pop.offsetHeight;
      let x = Math.max(8, Math.min(window.innerWidth - pw - 8, r.left + r.width / 2 - pw / 2));
      let y = r.bottom + 8; if (y + ph > window.innerHeight - 8) y = r.top - ph - 8;
      pop.style.left = x + 'px'; pop.style.top = Math.max(8, y) + 'px';
    }
    function hide() { if (cur) cur.classList.remove('on'); cur = null; pop.hidden = true; }
    document.addEventListener('mouseover', e => { const el = e.target.closest('.info'); if (el) show(el); });
    document.addEventListener('mouseout', e => { if (e.target.closest('.info') && !e.target.closest('.info').contains(e.relatedTarget)) hide(); });
    document.addEventListener('focusin', e => { const el = e.target.closest('.info'); if (el) show(el); });
    document.addEventListener('focusout', e => { if (e.target.closest('.info')) hide(); });
    // A tap shows it (and doesn't open or close the menu it sits in); a tap anywhere else hides it.
    document.addEventListener('click', e => {
      const el = e.target.closest('.info');
      if (el) { e.preventDefault(); e.stopPropagation(); if (cur === el && !pop.hidden && e.pointerType !== 'mouse') hide(); else show(el); return; }
      hide();
    }, true);
    window.addEventListener('scroll', hide, true);
  })();

  // ---------- Settings and state ----------
  const SET = Object.assign({
    a4: 440, style: 'strings', mode: 'auto', window: 1, sens: -60, steady: false, avg: 1,
    deviceId: '', channel: 'auto', acc: 'sharp', instId: 'gtr6-std',
    tUnit: 'lb', tTargets: {}, tFamily: 'nickel', tEqual: true, theme: 'sunset', strobe: 'bar',
  }, LS.get('cs.settings', {}));
  // Beta 0.5: Bryce likes about 20 lb on every string, so that's the starting target for guitar and steel.
  if (!SET.tMig) { SET.tTargets.steel = SET.tTargets.steel || 20; SET.tTargets.guitar = SET.tTargets.guitar || 20; SET.tMig = 1; }
  const saveSet = () => LS.set('cs.settings', SET);
  // 0.6.2: Sunset beach is the default background, once, for everyone (a choice made after this sticks).
  if (SET.themeV !== 2) { SET.theme = 'sunset'; SET.themeV = 2; saveSet(); }
  // 0.7.4: the app opens on 6-string guitar, standard tuning. Once, anyone still on the old E9 default moves to it
  // (a saved custom tuning stays open); a pick made after this sticks.
  if (SET.instV !== 2) {
    if (SET.instId === 'steel-e9-10') { SET.instId = 'gtr6-std'; const c = LS.get('cs.current', null); if (c && c.baseId === 'steel-e9-10') LS.set('cs.current', null); }
    SET.instV = 2; saveSet();
  }
  if (!['sunset', 'deepsea', 'night', 'moonlit'].includes(SET.theme)) { SET.theme = 'sunset'; saveSet(); } // Beach day was retired in 0.6.4
  // 0.5.4: it always opens on The Tuna (key 'strings', once called Create); picking another display lasts until the app is closed.
  SET.style = 'strings';
  if (SET.strobe !== 'rotary') SET.strobe = 'bar';
  let custom = LS.get('cs.custom', []);
  // Tunings saved before 0.7 only know guitar, bass or steel: file them under that instrument.
  custom.forEach(o => { if (!INSTRUMENTS.some(x => x.k === o.inst)) o.inst = o.type === 'steel' ? 'steel' : o.type === 'bass' ? 'bass' : 'guitar'; });
  custom.forEach(o => {
    (o.strings || []).forEach(x => { if (x.type === 'plain' && x.gauge > 0.04 && x.gauge <= 0.3) x.gauge = Math.round(x.gauge * 1000) / 10000; });
    (o.order || []).forEach(r => { if (r.type === 'plain' && r.to > 0.04 && r.to <= 0.3) r.to = Math.round(r.to * 1000) / 10000; });
  });
  LS.set('cs.custom', custom);
  let inst = null;        // working copy of the current instrument
  let dirty = false;
  const active = new Map(); // change id -> 'full' or 'indent'
  let lockIdx = null;
  let build = null;        // Lock strings mode in The Tuna: { locked: Set of string indexes, sel, fresh }

  function findInst(id) {
    return PRESETS.find(p => p.id === id) || custom.find(p => p.id === id) || null;
  }
  function normalise(o) {
    // Tunings saved before 0.7 only know guitar, bass or steel.
    if (!INSTRUMENTS.some(x => x.k === o.inst)) o.inst = o.type === 'steel' ? 'steel' : o.type === 'bass' ? 'bass' : 'guitar';
    o.type = instInfo(o.inst).type;
    o.changes = o.changes || [];
    o.strings.forEach(s => { s.cents = +s.cents || 0; });
    o.scale = o.scale || (o.type === 'bass' ? 34 : o.type === 'steel' ? 24 : 25.5);
    o.order = Array.isArray(o.order) ? o.order : [];
    // Before 0.7.2, typing 115 for a .0115 plain string saved .115. No plain string is over .040, so fix it.
    const fixPlain = x => { if (x.type === 'plain' && x.gauge > 0.04 && x.gauge <= 0.3) x.gauge = Math.round(x.gauge * 1000) / 10000; };
    o.strings.forEach(fixPlain);
    o.order.forEach(r => { if (r.type === 'plain' && r.to > 0.04 && r.to <= 0.3) r.to = Math.round(r.to * 1000) / 10000; });
    fillGauges(o);
    return o;
  }

  // ---------- String tensions ----------
  const kindOf = o => (o.type === 'bass' ? 'bass' : 'guitar');
  const scaleFor = (o, i) => (o.scale2 && o.strings.length > 1 ? o.scale + (o.scale2 - o.scale) * i / (o.strings.length - 1) : o.scale);
  const openFreq = s => midiFreq(noteMidi(s)) * Math.pow(2, (s.cents || 0) / 1200);
  // A saved tuning keeps its own target and wound type; otherwise the last ones used for that kind of instrument.
  const targetLb = () => inst.tTarget || SET.tTargets[inst.type] || DEFAULT_TARGET[inst.type] || 17;
  const family = () => inst.tFamily || SET.tFamily;
  function fillGauges(o) {
    const pg = PRESET_GAUGES[o.id];
    o.strings.forEach((s, i) => {
      if (!(s.gauge > 0)) {
        if (pg && pg.length === o.strings.length) { s.gauge = pg[i].gauge; s.type = pg[i].type; }
        else {
          const g = suggestGauge((SET.tTargets[o.type] || DEFAULT_TARGET[o.type] || 17), scaleFor(o, i), openFreq(s), SET.tFamily, kindOf(o));
          s.gauge = g.gauge; s.type = g.type;
        }
      }
      if (!STRING_TYPES[s.type]) s.type = s.gauge <= 0.0195 ? 'plain' : 'nickel';
    });
  }
  function stringTension(s, i, freq) {
    const uw = s.uw > 0 ? s.uw : unitWeightEst(s.gauge, s.type, kindOf(inst));
    return tensionLb(uw, scaleFor(inst, i), freq);
  }
  function changeTensions(s, i) {
    const out = [];
    for (const c of inst.changes) {
      const sh = c.shifts[i];
      if (!sh) continue;
      for (const v of [sh, sh.indent]) {
        if (v && v.semi) out.push(stringTension(s, i, midiFreq(noteMidi(s) + v.semi + tTrans) * Math.pow(2, (v.cents || 0) / 1200)));
      }
    }
    return out;
  }
  let tTrans = 0; // what-if transposition in the tension calculator, in semitones
  const tFreq = s => openFreq(s) * Math.pow(2, tTrans / 12);
  const transLabel = v => (v === 0 ? 'None' : (v > 0 ? 'Up ' : 'Down ') + Math.abs(v));
  // Would this string sit closer to the target tension on another gauge? Uses the real tuning.
  function gaugeAdvice(i) {
    const s = inst.strings[i]; if (!s) return null;
    const f = openFreq(s), now = stringTension(s, i, f), target = targetLb();
    if (Math.abs(now / target - 1) <= (SET.tEqual ? 0.1 : 0.35)) return null;
    const g = suggestGauge(target, scaleFor(inst, i), f, s.type === 'plain' ? family() : s.type, kindOf(inst));
    if (Math.abs(g.gauge - s.gauge) < 0.0005) return null;
    const newT = tensionLb(unitWeightEst(g.gauge, g.type, kindOf(inst)), scaleFor(inst, i), f);
    return { dir: g.gauge > s.gauge ? 1 : -1, g, now, newT, target };
  }
  // Gauges as makers print them: whole thousandths as .046, half sizes and finer as .0115.
  const gname = g => { const t = Math.round(g * 10000); return t % 10 ? '.' + String(t).padStart(4, '0') : '.' + String(t / 10).padStart(3, '0'); };
  // What you type in a gauge box: .0115, 0.0115, 11.5 or 46 (thousandths). On a plain string, 115 means .0115:
  // plain strings stop around .030, so 115 can't mean .115 there. Returns inches, or null if it isn't a gauge.
  function parseGauge(text, plain) {
    const t = String(text).trim().replace(',', '.').replace(/^0(?=\.)/, '');
    if (!t) return null;
    let v;
    if (/^\.\d+$/.test(t)) v = parseFloat('0' + t);
    else { const n = parseFloat(t); if (!Number.isFinite(n)) return null; v = plain && n > 30 && n <= 300 ? n / 10000 : n / 1000; }
    v = Math.round(v * 10000) / 10000;
    return v >= 0.005 && v <= 0.25 ? v : null;
  }
  // Best gauge for a string at your target tension, for The Tuna display. ok: the string on now is close enough.
  function bestGauge(i) {
    const s = inst.strings[i]; if (!s) return null;
    const f = openFreq(s), target = targetLb();
    const g = suggestGauge(target, scaleFor(inst, i), f, s.type === 'plain' ? family() : s.type, kindOf(inst));
    const ok = Math.abs(stringTension(s, i, f) / target - 1) <= 0.1 || Math.abs(g.gauge - s.gauge) < 0.0005;
    return { text: gname(g.gauge) + (g.type === 'plain' ? 'p' : 'w'), ok, dir: g.gauge > s.gauge ? 1 : -1 };
  }
  function adviceText(i) {
    const a = gaugeAdvice(i); if (!a) return '';
    const s = inst.strings[i], u = SET.tUnit;
    return `String ${s.label || i + 1} is at ${fmtT(a.now)} ${u} on a ${gname(s.gauge)}. A ${a.dir > 0 ? 'heavier \u25b2' : 'lighter \u25bc'} ${gname(a.g.gauge)} ${STRING_TYPES[a.g.type].toLowerCase()} would be about ${fmtT(a.newT)} ${u}, closer to your ${fmtT(a.target)} ${u} target.`;
  }
  const UNIT = { lb: 1, kg: 0.453592, N: 4.44822 };
  const fmtT = (lb, d) => (lb * UNIT[SET.tUnit]).toFixed(d === undefined ? 1 : d);

  function renderTension() {
    const k = UNIT[SET.tUnit], target = targetLb(), hasCh = inst.changes.length > 0;
    $('#tScale').value = inst.scale;
    $('#tMulti').checked = !!inst.scale2;
    $('#tScale2Wrap').hidden = !inst.scale2;
    if (inst.scale2) $('#tScale2').value = inst.scale2;
    if (document.activeElement !== $('#cScale')) $('#cScale').value = inst.scale;
    $('#cMulti').checked = !!inst.scale2;
    $('#cScale2Wrap').hidden = !inst.scale2;
    if (inst.scale2 && document.activeElement !== $('#cScale2')) $('#cScale2').value = inst.scale2;
    $('#tUnit').value = SET.tUnit;
    $('#tTrans').value = tTrans;
    $('#tTransV').textContent = transLabel(tTrans);
    $('#tTransApply').hidden = !tTrans;
    $('#tEqual').checked = !!SET.tEqual;
    $('#tTargetU').textContent = SET.tUnit;
    if (document.activeElement !== $('#tTarget')) $('#tTarget').value = +(target * k).toFixed(1);
    $('#tFamily').innerHTML = Object.entries(STRING_TYPES).filter(([t]) => t !== 'plain').map(([t, n]) => `<option value="${t}">${n}</option>`).join('');
    $('#tFamily').value = family();
    renderOrder();
    const cur = isCustom() ? findInst(SET.instId) : null;
    $('#tSaveBtn').textContent = cur ? `Save to \u201c${cur.name}\u201d` : 'Save as a tuning';
    const SHORT = { plain: 'Plain', nickel: 'Nickel', stainless: 'Stainless', pb: 'Phos. bronze', bronze: '80/20', flat: 'Flat' };
    const typeOpts = sel => Object.entries(STRING_TYPES).map(([t, n]) => `<option value="${t}" title="${n}" ${t === sel ? 'selected' : ''}>${SHORT[t] || n}</option>`).join('');
    const eq = !!SET.tEqual;
    let h = `<tr><th>String</th><th>Note</th><th>Gauge</th><th>Type</th><th title="Unit weight, lb/in. Leave blank for the estimate.">Unit wt</th><th class="${tTrans ? 'trn' : ''}" title="${tTrans ? 'At the transposed tuning' : 'At open tuning'}">Tension</th>${hasCh ? '<th title="Tension range with pedals and levers">Changes</th>' : ''}${eq ? '<th title="Gauge for your target tension">Suggest</th>' : '<th></th>'}</tr>`;
    let total = 0;
    inst.strings.forEach((s, i) => {
      const t = stringTension(s, i, tFreq(s));
      total += t;
      let sg = '';
      if (eq) {
        const g = suggestGauge(target, scaleFor(inst, i), tFreq(s), s.type === 'plain' ? family() : s.type, kindOf(inst));
        const same = Math.abs(t / target - 1) <= 0.1 || (Math.abs(g.gauge - s.gauge) < 0.0005 && (g.type === 'plain') === (s.type === 'plain'));
        const nt = tensionLb(unitWeightEst(g.gauge, g.type, kindOf(inst)), scaleFor(inst, i), tFreq(s));
        sg = same ? '<td class="sg ok">\u2713</td>' : `<td class="sg ${g.gauge > s.gauge ? 'up' : 'dn'}" title="${STRING_TYPES[g.type]}, about ${fmtT(nt)} ${SET.tUnit}">${g.gauge > s.gauge ? '\u25b2' : '\u25bc'} ${gname(g.gauge)}${g.type === 'plain' ? 'p' : 'w'}</td>`;
      }
      const est = unitWeightEst(s.gauge, s.type, kindOf(inst));
      const r = t / target, col = Math.abs(r - 1) <= 0.15 ? 'var(--green)' : Math.abs(r - 1) <= 0.3 ? 'var(--amber)' : 'var(--red)';
      const ch = hasCh ? changeTensions(s, i) : [];
      const rng = ch.length ? (fmtT(Math.min(...ch)) === fmtT(Math.max(...ch)) ? fmtT(ch[0]) : fmtT(Math.min(...ch)) + '\u2013' + fmtT(Math.max(...ch))) : '\u2014';
      const tm = noteMidi(s) + tTrans;
      h += `<tr data-i="${i}"><td>${esc(s.label || String(i + 1))}</td><td class="${tTrans ? 'trn' : ''}">${nameOf(tm)}${octOf(tm)}</td>
        <td><input class="g" data-k="g" inputmode="decimal" value="${gname(s.gauge)}" title="Type .0115, 11.5 or 46"></td>
        <td><select data-k="type">${typeOpts(s.type)}</select></td>
        <td><input class="uw" data-k="uw" placeholder="${est.toFixed(7)}" value="${s.uw > 0 ? s.uw : ''}"></td>
        <td class="lb">${fmtT(t)}</td>${hasCh ? `<td class="rng">${rng}</td>` : ''}${eq ? sg : `
        <td><div class="bar" title="Against your target of ${fmtT(target)} ${SET.tUnit}"><i style="width:${Math.min(100, r / 1.6 * 100)}%;background:${col}"></i><b style="left:${100 / 1.6}%"></b></div></td>`}</tr>`;
    });
    $('#tensTable').innerHTML = h;
    const other = SET.tUnit === 'lb' ? `${(total * UNIT.kg).toFixed(1)} kg` : `${total.toFixed(1)} lb`;
    $('#tensTotal').innerHTML = (tTrans ? `<span class="trn">Every string ${tTrans > 0 ? 'up' : 'down'} ${Math.abs(tTrans)} semitone${Math.abs(tTrans) > 1 ? 's' : ''}.</span> ` : '') + `Total at open tuning: <b>${fmtT(total)} ${SET.tUnit}</b> (${other}) across ${inst.strings.length} strings` +
      (inst.scale2 ? ` &middot; multiscale ${inst.scale}\u2013${inst.scale2} in` : ` &middot; ${inst.scale} in scale`);
  }
  function loadInst(id, keepEdits) {
    const cur = LS.get('cs.current', null);
    if (keepEdits && cur && cur.baseId === id && cur.inst) { inst = normalise(cur.inst); dirty = true; }
    else { const base = findInst(id) || PRESETS[0]; inst = normalise(clone(base)); dirty = false; SET.instId = base.id; }
    active.clear(); lockIdx = null; build = null; tTrans = 0; freshReading();
    saveSet(); renderAll();
  }
  function touch() {
    dirty = true;
    LS.set('cs.current', { baseId: SET.instId, inst });
    renderAll();
  }
  const isCustom = () => custom.some(c => c.id === SET.instId);

  // ---------- Notes and targets ----------
  const names = () => (SET.acc === 'flat' ? NOTES_FLAT : NOTES_SHARP);
  const nameOf = m => names()[((m % 12) + 12) % 12];
  const octOf = m => Math.floor(m / 12) - 1;
  const midiFreq = m => SET.a4 * Math.pow(2, (m - 69) / 12);

  function targets() {
    const held = inst.changes.filter(c => active.has(c.id));
    return inst.strings.map((st, i) => {
      let raise = null, lower = null;
      for (const c of held) {
        let sh = c.shifts[i];
        // At the indent, strings with an indent value use it; the others are taken as fully moved.
        if (sh && sh.indent && active.get(c.id) === 'indent') sh = sh.indent;
        if (!sh || !sh.semi) continue;
        if (sh.semi > 0) { if (!raise || sh.semi > raise.semi) raise = sh; }
        else if (!lower || sh.semi < lower.semi) lower = sh;
      }
      const changed = !!(raise || lower);
      const semi = (raise ? raise.semi : 0) + (lower ? lower.semi : 0);
      const cents = changed ? (raise ? +raise.cents || 0 : 0) + (lower ? +lower.cents || 0 : 0) : (st.cents || 0);
      const midi = noteMidi(st) + semi;
      return { i, label: st.label || String(i + 1), midi, cents, changed, f: midiFreq(midi) * Math.pow(2, cents / 1200) };
    });
  }

  // ---------- Pitch tracking ----------
  let hist = [], holdUntil = 0, curKey = null, reading = null, lastGood = 0, level = 0, heardF = 0, heardAt = 0;

  function median(a) { const s = a.slice().sort((x, y) => x - y); return s[s.length >> 1]; }
  function pickTarget(f) {
    if (build && build.sel !== null && !build.locked.has(build.sel) && inst.strings[build.sel]) {
      const m = Math.round(69 + 12 * Math.log2(f / SET.a4)), s = inst.strings[build.sel];
      return { key: 'b' + m, midi: m, cents: 0, f: midiFreq(m), label: 'String ' + (s.label || build.sel + 1) + ' \u00b7 locking' };
    }
    if (SET.mode === 'chromatic' || !inst.strings.length) {
      const m = Math.round(69 + 12 * Math.log2(f / SET.a4));
      return { key: 'm' + m, midi: m, cents: 0, f: midiFreq(m), label: 'Chromatic' };
    }
    const ts = targets();
    const held = inst.changes.filter(c => active.has(c.id)).map(c => c.name + (active.get(c.id) === 'indent' ? ' \u00bd' : '')).join(' + ');
    const wrap = t => Object.assign({}, t, { key: 's' + t.i, label: 'String ' + t.label + (held ? ' · ' + held : '') });
    if (lockIdx !== null && ts[lockIdx]) return wrap(ts[lockIdx]);
    let best = null, bd = Infinity, cur = null, cd = Infinity;
    for (const t of ts) {
      const d = Math.abs(1200 * Math.log2(f / t.f));
      if (d < bd) { bd = d; best = t; }
      if ('s' + t.i === curKey) { cur = t; cd = d; }
    }
    if (cur && cd < bd + 25 && cd < 150) best = cur; // stickiness between near-equal strings
    return best ? wrap(best) : null;
  }

  function onPitch(r) {
    level = r.rms;
    const db = 20 * Math.log10(r.rms + 1e-12);
    const now = performance.now();
    // A new pluck: wait until the analysis window holds only the new note.
    if (r.recent > 1.8 * r.rms) { holdUntil = now + (hist.length && median(hist) < 80 ? 180 : 95); hist = []; }
    if (now < holdUntil) return;
    if (!(r.f > 0) || db < SET.sens || r.clarity < 0.8) return;
    if (hist.length && Math.abs(1200 * Math.log2(r.f / median(hist))) > 40) hist = [];
    hist.push(r.f);
    if (hist.length > 5) hist.shift();
    const f = median(hist);
    heardF = f; heardAt = now;
    const T = pickTarget(f);
    if (!T) return;
    const c = 1200 * Math.log2(f / T.f);
    if (!reading || reading.key !== T.key || now - lastGood > 350) reading = { key: T.key, cents: c, samples: [] };
    else if (!SET.steady) reading.cents += (c - reading.cents) * 0.3;
    // Steady: a trimmed average of the last few moments, so quick wobbles don't hide the trend.
    const smp = reading.samples;
    smp.push({ t: now, c });
    while (smp.length && smp[0].t < now - SET.avg * 1000) smp.shift();
    if (SET.steady) {
      const v = smp.map(x => x.c).sort((a, b) => a - b), cut = Math.floor(v.length * 0.2);
      const keep = v.slice(cut, v.length - cut);
      reading.cents = keep.reduce((a, b) => a + b, 0) / keep.length;
    }
    Object.assign(reading, { f, T });
    curKey = T.key;
    lastGood = now;
  }

  // ---------- Audio ----------
  let ctx = null, stream = null, node = null, src = null, wakeLock = null;
  function workletURL() {
    const code = `${PitchCoreFactory.toString()}
const { Detector } = PitchCoreFactory();
class CSPitch extends AudioWorkletProcessor {
  constructor() {
    super();
    const W = sampleRate > 60000 ? 8192 : 4096;
    this.det = new Detector(sampleRate, { window: W, long: W * 2 });
    this.L = W * 2; this.ring = new Float32Array(this.L); this.lin = new Float32Array(this.L);
    this.pos = 0; this.count = 0; this.filled = 0; this.hop = Math.round(sampleRate / 90);
    this.ch = 'auto'; this.e = [0, 0]; this.pick = 0;
    this.port.onmessage = e => { if (e.data && e.data.channel !== undefined) this.ch = e.data.channel; };
  }
  process(inputs) {
    const inp = inputs[0];
    if (!inp || !inp.length) return true;
    let d = inp[0];
    if (this.ch === 'auto' && inp.length > 1) {
      for (let c = 0; c < 2; c++) { let s = 0; const x = inp[c]; for (let i = 0; i < x.length; i++) s += x[i] * x[i]; this.e[c] = this.e[c] * 0.99 + s; }
      if (this.e[1 - this.pick] > this.e[this.pick] * 2) this.pick = 1 - this.pick;
      d = inp[this.pick];
    } else if (this.ch !== 'auto') d = inp[Math.min(+this.ch, inp.length - 1)];
    const L = this.L, ring = this.ring;
    for (let i = 0; i < d.length; i++) { ring[this.pos] = d[i]; this.pos = (this.pos + 1) % L; }
    this.count += d.length; this.filled = Math.min(L, this.filled + d.length);
    if (this.count >= this.hop) {
      this.count = 0;
      const lin = this.lin, p = this.pos;
      lin.set(ring.subarray(p), 0); lin.set(ring.subarray(0, p), L - p);
      const r = this.det.detect(this.filled >= L ? lin : lin.subarray(L - this.det.W));
      let e = 0; for (let i = L - this.hop; i < L; i++) e += lin[i] * lin[i];
      r.recent = Math.sqrt(e / this.hop);
      this.port.postMessage(r);
    }
    return true;
  }
}
registerProcessor('cs-pitch', CSPitch);`;
    return URL.createObjectURL(new Blob([code], { type: 'application/javascript' }));
  }

  async function startAudio() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setHint('This browser can’t use the microphone here. Open the app from its launcher (localhost) or over https.');
      return;
    }
    try {
      if (!ctx) {
        ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
        await ctx.audioWorklet.addModule(workletURL());
      }
      await ctx.resume();
      const audio = {
        echoCancellation: false, noiseSuppression: false, autoGainControl: false,
        channelCount: { ideal: 2 },
      };
      if (SET.deviceId) audio.deviceId = { exact: SET.deviceId };
      try { stream = await navigator.mediaDevices.getUserMedia({ audio }); }
      catch (e) {
        if (SET.deviceId && (e.name === 'OverconstrainedError' || e.name === 'NotFoundError')) {
          SET.deviceId = ''; saveSet(); delete audio.deviceId;
          stream = await navigator.mediaDevices.getUserMedia({ audio });
        } else throw e;
      }
      src = ctx.createMediaStreamSource(stream);
      node = new AudioWorkletNode(ctx, 'cs-pitch', {
        numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1],
        channelCount: 2, channelCountMode: 'explicit', channelInterpretation: 'discrete',
      });
      node.port.onmessage = e => onPitch(e.data);
      node.port.postMessage({ channel: SET.channel });
      const mute = ctx.createGain(); mute.gain.value = 0;
      src.connect(node); node.connect(mute); mute.connect(ctx.destination);
      listening = true;
      $('#startBtn').textContent = 'Stop';
      setHint('');
      fillDevices();
      try { if ('wakeLock' in navigator) wakeLock = await navigator.wakeLock.request('screen'); } catch (e) { /* optional */ }
    } catch (e) {
      console.error(e);
      setHint(e.name === 'NotAllowedError' ? 'Microphone access was blocked. Allow it in the browser’s site settings, then try again.' : 'Couldn’t start the microphone: ' + e.message);
      stopAudio();
    }
  }
  function stopAudio() {
    if (stream) stream.getTracks().forEach(t => t.stop());
    if (src) src.disconnect();
    if (node) node.disconnect();
    stream = src = node = null;
    listening = false; reading = null; level = 0; hist = [];
    $('#startBtn').textContent = 'Start listening';
    if (wakeLock) { wakeLock.release().catch(() => {}); wakeLock = null; }
  }
  let listening = false;
  async function restartAudio() { if (listening) { stopAudio(); await startAudio(); } }

  async function fillDevices() {
    try {
      const devs = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'audioinput');
      const sel = $('#devSel');
      sel.innerHTML = '<option value="">Default microphone</option>' +
        devs.filter(d => d.deviceId && d.deviceId !== 'default').map(d => `<option value="${esc(d.deviceId)}">${esc(d.label || 'Input')}</option>`).join('');
      sel.value = SET.deviceId;
      if (sel.value !== SET.deviceId) sel.value = '';
    } catch (e) { /* ignore */ }
  }
  if (navigator.mediaDevices && navigator.mediaDevices.addEventListener) navigator.mediaDevices.addEventListener('devicechange', fillDevices);

  // ---------- Drawing ----------
  const canvas = $('#display'), g = canvas.getContext('2d');
  let cw = 0, chh = 0, lastT = performance.now();
  function resize() {
    const r = canvas.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    cw = r.width; chh = r.height;
    canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  new ResizeObserver(resize).observe(canvas);

  function displayState() {
    const now = performance.now();
    const has = !!(listening && reading && now - lastGood < 450);
    const st = { has, window: SET.window, level };
    let midi = null, label = '';
    if (reading && listening && now - lastGood < 4000) {
      midi = reading.T.midi; label = reading.T.label;
      st.cents = reading.cents; st.freq = reading.f;
    } else if (lockIdx !== null && SET.mode === 'auto') {
      const t = targets()[lockIdx]; if (t) { midi = t.midi; label = 'String ' + t.label + ' (locked)'; }
    }
    if (midi !== null) { st.note = nameOf(midi); st.oct = octOf(midi); }
    st.label = label && SET.steady ? label + ' \u00b7 steady' : label;
    st.idx = reading && listening && now - lastGood < 4000 && reading.T.key[0] === 's' ? reading.T.i : null;
    if (SET.style === 'strings') {
      // Chromatic on top, every string and its target below.
      const ts = targets(), order = inst.type === 'steel' ? ts : ts.slice().reverse();
      const tens = instInfo(inst.inst).tension !== false;
      st.lanes = order.map(t => { const a = tens ? gaugeAdvice(t.i) : null; const sg = inst.strings[t.i] || {}; return { label: t.label, note: nameOf(t.midi), oct: octOf(t.midi), changed: t.changed, gauge: a ? a.dir : 0, best: tens ? bestGauge(t.i) : null, g: +sg.gauge || 0, wound: sg.type ? sg.type !== 'plain' : t.midi < 55 }; });
      if (reading && listening && now - lastGood < 4000) {
        const fs = reading.T.f * Math.pow(2, reading.cents / 1200);
        const m = Math.round(69 + 12 * Math.log2(fs / SET.a4));
        st.chrom = { note: nameOf(m), oct: octOf(m), cents: 1200 * Math.log2(fs / midiFreq(m)) };
        st.note = st.chrom.note; st.oct = st.chrom.oct;
        let best = st.idx, bd = best !== null ? Math.abs(1200 * Math.log2(fs / ts[best].f)) : Infinity;
        if (best === null) ts.forEach(t => { const d = Math.abs(1200 * Math.log2(fs / t.f)); if (d < bd) { bd = d; best = t.i; } });
        if (best !== null && bd <= 60) { st.near = { lane: order.findIndex(t => t.i === best), cents: 1200 * Math.log2(fs / ts[best].f) }; st.idx = best; }
        else st.idx = null;
      }
      if (build) {
        st.build = true;
        st.lanes.forEach((l, k) => { const i = order[k].i; l.lock = build.locked.has(i); l.sel = build.sel === i; });
        const k = build.sel !== null && !build.locked.has(build.sel) ? order.findIndex(t => t.i === build.sel) : -1;
        if (k >= 0) {
          st.near = null; st.idx = null;
          if (st.chrom && reading.T.key[0] === 'b') {
            // The string being locked shows whatever you're playing, to the cent.
            Object.assign(st.lanes[k], { note: st.chrom.note, oct: st.chrom.oct, live: true });
            st.near = { lane: k, cents: st.chrom.cents, free: true };
          }
        }
      }
    }
    return st;
  }

  let lastHot = null, lastTip = null;
  function frame(t) {
    const dt = Math.min(0.1, (t - lastT) / 1000); lastT = t;
    const st = displayState();
    if (cw > 0) Displays.draw(SET.style === 'strobe' && SET.strobe === 'rotary' ? 'rotary' : SET.style, g, cw, chh, st, dt);
    // Level meter
    const db = 20 * Math.log10(level + 1e-12);
    $('#lvl').style.width = Math.max(0, Math.min(100, (db + 90) / 90 * 100)) + '%';
    $('#lvl').style.background = db < SET.sens ? '#5d5a54' : '#58d68d';
    $('#gate').style.left = Math.max(0, Math.min(100, (SET.sens + 90) / 90 * 100)) + '%';
    $('#freq').textContent = st.has ? st.freq.toFixed(2) + ' Hz' : '— Hz';
    if (st.has && reading.T.key[0] === 's' && SET.style !== 'strings') {
      const heard = Math.round(69 + 12 * Math.log2(st.freq / SET.a4));
      $('#heard').textContent = Math.abs(st.cents) > 60 ? 'Hearing ' + nameOf(heard) + octOf(heard) : '';
    } else $('#heard').textContent = '';
    const hot = st.has && st.idx !== null && st.idx !== undefined ? st.idx : null;
    const tip = st.idx !== null && st.idx !== undefined && instInfo(inst.inst).tension !== false ? adviceText(st.idx) : '';
    if (tip !== lastTip) { lastTip = tip; $('#gaugeTip').textContent = tip; $('#gaugeTip').hidden = !tip; }
    if (hot !== lastHot) {
      lastHot = hot;
      document.querySelectorAll('.str').forEach(el => el.classList.toggle('hot', +el.dataset.i === hot));
    }
    requestAnimationFrame(frame);
  }

  // ---------- Rendering the panel ----------
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function setHint(t) { $('#hint').textContent = t; $('#hint').hidden = !t; }

  // Three menus: instrument, how many strings, tuning. Saved tunings sit under the presets for the same instrument and count.
  const pairsFor = (k, n) => instInfo(k).pairs || (k === 'guitar' && n === 12);
  function countsFor(k) {
    const c = new Set(instInfo(k).counts);
    custom.filter(t => t.inst === k).forEach(t => c.add(t.strings.length));
    return [...c].sort((x, y) => x - y);
  }
  function renderInstSel() {
    const k = inst.inst, n = inst.strings.length;
    $('#instKind').innerHTML = INSTRUMENTS.map(i => `<option value="${i.k}">${esc(i.name)}</option>`).join('');
    $('#instKind').value = k;
    const counts = countsFor(k); if (n && !counts.includes(n)) { counts.push(n); counts.sort((x, y) => x - y); }
    $('#instCount').innerHTML = counts.map(c => `<option value="${c}">${c}${pairsFor(k, c) ? ` · ${c / 2} pairs` : ''}</option>`).join('');
    $('#instCount').value = String(n);
    const pre = PRESETS.filter(p => p.inst === k && p.strings.length === n), mine = custom.filter(p => p.inst === k && p.strings.length === n);
    const ids = [...pre, ...mine].map(p => p.id);
    let h = pre.map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join('');
    if (mine.length) h += `<optgroup label="My tunings">${mine.map(p => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('')}</optgroup>`;
    const cur = ids.includes(inst.id) ? inst.id : '__cur';
    if (cur === '__cur') h = `<option value="__cur">${build && build.fresh ? 'Custom (locking strings)' : 'Unsaved tuning'}</option>` + h;
    h += '<option value="__build">Custom: build in The Tuna…</option>';
    $('#instSel').innerHTML = h;
    $('#instSel').value = cur;
    $('#dirty').hidden = !dirty;
  }
  function firstTuning(k, n) {
    const p = PRESETS.find(x => x.inst === k && x.strings.length === n) || custom.find(x => x.inst === k && x.strings.length === n);
    return p ? p.id : null;
  }

  function renderChanges() {
    const box = $('#changes');
    if (!inst.changes.length || SET.mode === 'chromatic' || !instInfo(inst.inst).pedals) { box.innerHTML = ''; return; }
    box.innerHTML = '<div class="lbl">Hold a change to tune its stop (click to toggle)</div>' + inst.changes.map(c =>
      `<span class="chg"><button data-id="${esc(c.id)}" data-pos="full" class="${c.kind === 'pedal' ? '' : 'knee'} ${active.get(c.id) === 'full' ? 'on' : ''}" title="${esc(c.kind === 'pedal' ? 'Pedal ' + c.name : KNEE_NAMES[c.kind] || c.kind)}">${esc(c.name)}</button>` +
      (hasIndent(c) ? `<button data-id="${esc(c.id)}" data-pos="indent" class="ind ${active.get(c.id) === 'indent' ? 'on' : ''}" title="${esc(c.name)} at the indent">\u00bd</button>` : '') + '</span>').join('');
  }

  const hasIndent = c => Object.values(c.shifts).some(s => s && s.indent);

  function renderStrings() {
    const ts = targets();
    const order = inst.type === 'steel' ? ts : ts.slice().reverse(); // guitars and basses: low string on the left
    $('#strings').innerHTML = order.map(t => {
      const n = nameOf(t.midi), acc = n.length > 1 ? (n[1] === '#' ? '♯' : '♭') : '';
      const c = Math.abs(t.cents) >= 0.05 ? (t.cents > 0 ? '+' : '−') + Math.abs(t.cents).toFixed(1) + '¢' : '';
      return `<div class="str ${t.changed ? 'changed' : ''} ${lockIdx === t.i ? 'locked' : ''}" data-i="${t.i}" title="Click to lock onto this string">
        <div class="n">${esc(t.label)}</div><div class="nt">${n[0]}${acc}<sub>${octOf(t.midi)}</sub></div><div class="c">${c}</div></div>`;
    }).join('');
    lastHot = undefined;
    $('#strings').style.opacity = SET.mode === 'chromatic' ? 0.45 : 1;
    $('#stringTip').textContent = SET.mode === 'chromatic' ? 'Chromatic shows the nearest note, ignoring the tuning.' :
      lockIdx !== null ? 'Tuning only this string. Click it again to go back to auto.' : 'Auto picks the nearest string. Click a string to tune only that one.';
  }

  const noteOpts = sel => names().map((n, i) => `<option value="${NOTES_SHARP[i]}" ${NOTES_SHARP[i] === sel ? 'selected' : ''}>${n}</option>`).join('');
  const octOpts = sel => [0, 1, 2, 3, 4, 5, 6].map(o => `<option ${o === sel ? 'selected' : ''}>${o}</option>`).join('');

  function renderEditor() {
    const info = instInfo(inst.inst), showC = info.sweeten || inst.strings.some(x => x.cents);
    let h = `<tr><th>String</th><th>Note</th><th>Octave</th>${showC ? '<th>Sweetener (¢)</th>' : ''}<th></th></tr>`;
    inst.strings.forEach((s, i) => {
      h += `<tr data-i="${i}"><td><input data-k="label" value="${esc(s.label || String(i + 1))}" style="width:3.2em"></td>
        <td><select data-k="note">${noteOpts(NOTES_SHARP[noteIndex(s.note)])}</select></td>
        <td><select data-k="oct">${octOpts(s.oct)}</select></td>
        ${showC ? `<td><input data-k="cents" type="number" step="0.1" min="-50" max="50" value="${s.cents || 0}"></td>` : ''}
        <td><button class="x" data-k="del" title="Remove string" ${inst.strings.length < 2 ? 'disabled' : ''}>×</button></td></tr>`;
    });
    $('#tuneTable').innerHTML = h;
    $('#jiRoot').innerHTML = noteOpts($('#jiRoot').value || (inst.type === 'steel' ? 'E' : 'E'));
    $('#revertBtn').disabled = !dirty;
    renderMine();
  }

  function renderMine() {
    $('#overRow').hidden = !custom.length;
    const keep = isCustom() ? SET.instId : $('#overSel').value;
    $('#overSel').innerHTML = custom.map(c => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('');
    if (custom.some(c => c.id === keep)) $('#overSel').value = keep;
    $('#myList').innerHTML = custom.length ? custom.map(c => renaming === c.id ? `<div class="it" data-id="${esc(c.id)}">
        <input class="rn" value="${esc(c.name)}" aria-label="New name">
        <button data-a="rnok" class="primary">Save</button><button data-a="rnno">Cancel</button></div>` : `<div class="it" data-id="${esc(c.id)}">
        <span class="nm">${esc(c.name)}</span>${c.id === SET.instId ? '<span class="cur">open</span>' : ''}
        <button data-a="ren">Rename</button><button data-a="del" class="danger">Delete</button></div>`).join('')
      : '<div class="empty">Nothing saved yet.</div>';
  }

  function renderCope() {
    const ch = inst.changes;
    if (!ch.length) { $('#copeTable').innerHTML = '<tr><td class="tip">No pedals or knee levers yet.</td></tr>'; return; }
    let h = '<tr><th>String</th>' + ch.map((c, j) => `<th><input data-j="${j}" data-k="name" value="${esc(c.name)}"><div class="kind">${esc(c.kind === 'pedal' ? 'pedal' : c.kind === c.name ? 'knee' : c.kind)} <button class="x" data-j="${j}" data-k="delc" title="Remove">×</button></div></th>`).join('') + '</tr>';
    inst.strings.forEach((s, i) => {
      h += `<tr><th>${esc(s.label || String(i + 1))} <span class="kind">${nameOf(noteMidi(s))}</span></th>`;
      ch.forEach((c, j) => {
        const sh = c.shifts[i] || { semi: 0, cents: 0 };
        const opts = [-3, -2, -1, 0, 1, 2, 3].map(v => `<option value="${v}" ${v === sh.semi ? 'selected' : ''}>${v === 0 ? '·' : (v > 0 ? '+' : '−') + Math.abs(v)}</option>`).join('');
        const to = sh.semi ? nameOf(noteMidi(s) + sh.semi) : '';
        const at = `data-i="${i}" data-j="${j}"`;
        h += `<td class="${sh.semi ? 'on' : ''}"><select ${at} data-k="semi">${opts}</select>` +
          (sh.semi ? `<div class="to">${to}</div><input type="number" step="0.1" ${at} data-k="ccents" value="${sh.cents || 0}" title="Sweetener for the changed note (cents)">` : '');
        if (sh.semi && sh.indent) {
          const iopts = [-3, -2, -1, 0, 1, 2, 3].map(v => `<option value="${v}" ${v === sh.indent.semi ? 'selected' : ''}>${v === 0 ? '\u00b7' : (v > 0 ? '+' : '\u2212') + Math.abs(v)}</option>`).join('');
          h += `<div class="indent"><span class="il">\u00bd indent <button class="x" ${at} data-k="idel" title="Remove the indent">\u00d7</button></span>` +
            `<select ${at} data-k="isemi">${iopts}</select><div class="to">${sh.indent.semi ? nameOf(noteMidi(s) + sh.indent.semi) : 'open'}</div>` +
            `<input type="number" step="0.1" ${at} data-k="icents" value="${sh.indent.cents || 0}" title="Sweetener for the indent note (cents)"></div>`;
        } else if (sh.semi) h += `<button class="addind" ${at} data-k="iadd" title="Add an indent (half-stop) on this string">+ indent</button>`;
        h += '</td>';
      });
      h += '</tr>';
    });
    $('#copeTable').innerHTML = h;
  }

  function renderSettings() {
    $('#a4In').value = SET.a4;
    $('#winSel').value = String(SET.window);
    $('#sensIn').value = SET.sens; $('#sensV').textContent = SET.sens + ' dB';
    $('#chSel').value = String(SET.channel);
    $('#accSel').value = SET.acc;
    $('#themeSel').value = SET.theme;
    document.querySelectorAll('#modeSeg button').forEach(b => b.setAttribute('aria-checked', b.dataset.mode === SET.mode));
    document.querySelectorAll('#styleBar button').forEach(b => b.setAttribute('aria-selected', b.dataset.style === SET.style));
    $('#scaleBox').hidden = SET.style !== 'strings';
    $('#strobeSeg').hidden = SET.style !== 'strobe';
    $('#buildBtn').hidden = SET.style !== 'strings';
    $('#customBtn').hidden = SET.style !== 'strings' || !!build;
    document.querySelectorAll('#strobeSeg button').forEach(b => b.setAttribute('aria-checked', b.dataset.k === SET.strobe));
    const info = instInfo(inst.inst);
    $('#copeBox').hidden = !info.pedals;
    $('#jiBox').hidden = !info.sweeten;
    $('#tensBox').hidden = info.tension === false;
    $('.canvasWrap').classList.toggle('create', SET.style === 'strings');
    $('#steadyIn').checked = SET.steady;
    $('#avgSel').value = String(SET.avg);
    $('#avgSel').disabled = !SET.steady;
  }

  function renderAll() {
    // Each part redraws on its own, so a problem in one can never leave the others showing the old tuning.
    for (const f of [renderInstSel, renderChanges, renderStrings, renderEditor, renderCope, renderTension, renderSettings, renderBuild]) {
      try { f(); } catch (err) { console.error('It\'s Not a Tuna: ' + f.name + ' failed', err); }
    }
  }
  // A new tuning: forget the last reading so the display doesn't keep showing a string from the old one.
  function freshReading() { reading = null; hist = []; lastGood = 0; curKey = null; lastHot = undefined; lastTip = null; }

  // ---------- Events ----------
  $('#styleBar').innerHTML = Object.entries(Displays.STYLES).filter(([k]) => k !== 'rotary').map(([k, v]) => `<button role="tab" data-style="${k}">${v.name}</button>`).join('');
  $('#styleBar').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; SET.style = b.dataset.style; saveSet(); renderSettings(); });
  $('#startBtn').addEventListener('click', () => (listening ? stopAudio() : startAudio()));
  $('#strobeSeg').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; SET.strobe = b.dataset.k; saveSet(); renderSettings(); });
  $('#instKind').addEventListener('change', e => {
    const k = e.target.value, id = firstTuning(k, instInfo(k).def) || firstTuning(k, countsFor(k)[0]);
    if (id) { $('#saveName').value = ''; LS.set('cs.current', null); loadInst(id); }
  });
  $('#instCount').addEventListener('change', e => {
    const id = firstTuning(inst.inst, +e.target.value);
    if (id) { $('#saveName').value = ''; LS.set('cs.current', null); loadInst(id); }
  });
  $('#instSel').addEventListener('change', e => {
    const v = e.target.value;
    if (v === '__cur') return;
    if (v === '__build') { startBuild(true); return; }
    SET.instId = v; $('#saveName').value = ''; LS.set('cs.current', null); loadInst(SET.instId);
  });
  $('#modeSeg').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; SET.mode = b.dataset.mode; reading = null; saveSet(); renderAll(); });

  $('#changes').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const c = inst.changes.find(x => x.id === b.dataset.id), pos = b.dataset.pos || 'full';
    if (active.get(c.id) === pos) active.delete(c.id);
    else {
      // One knee works one lever at a time (left, right or vertical); the two knees can be used together.
      if (c.kind !== 'pedal') for (const o of inst.changes) if (o.kind !== 'pedal' && o.id !== c.id && o.kind[0] === c.kind[0]) active.delete(o.id);
      active.set(c.id, pos);
    }
    reading = null; renderChanges(); renderStrings();
  });
  $('#strings').addEventListener('click', e => {
    const el = e.target.closest('.str'); if (!el || SET.mode === 'chromatic') return;
    const i = +el.dataset.i;
    lockIdx = lockIdx === i ? null : i; reading = null;
    renderStrings();
  });
  document.addEventListener('keydown', e => {
    if (e.target.matches('input, select, textarea')) return;
    if (e.key === 'Escape') { lockIdx = null; active.clear(); reading = null; renderChanges(); renderStrings(); }
    if (e.key === ' ') { e.preventDefault(); listening ? stopAudio() : startAudio(); }
  });

  // Tuning editor
  $('#tuneTable').addEventListener('change', e => {
    const tr = e.target.closest('tr'); if (!tr) return;
    const i = +tr.dataset.i, k = e.target.dataset.k, s = inst.strings[i];
    if (k === 'note') s.note = e.target.value;
    else if (k === 'oct') s.oct = +e.target.value;
    else if (k === 'cents') s.cents = Math.max(-50, Math.min(50, +e.target.value || 0));
    else if (k === 'label') { s.label = e.target.value.trim(); if (!s.label || s.label === String(i + 1)) delete s.label; }
    touch();
  });
  // The note you're playing right now, to the nearest semitone (heard in the last 3 seconds).
  function heardNote() {
    if (!listening || !heardF || performance.now() - heardAt > 3000) return null;
    return midiNote(Math.round(69 + 12 * Math.log2(heardF / SET.a4)));
  }
  function eFlash(t) { $('#editMsg').textContent = t; setTimeout(() => { if ($('#editMsg').textContent === t) $('#editMsg').textContent = ''; }, 3500); }
  const NO_NOTE = () => (listening ? 'Play the note first, then press the button within a couple of seconds.' : 'Press Start listening, play the note, then press the button.');
  $('#tuneTable').addEventListener('click', e => {
    if (e.target.dataset.k !== 'del') return;
    const i = +e.target.closest('tr').dataset.i;
    inst.strings.splice(i, 1);
    inst.order = inst.order.filter(r => r.i !== i).map(r => (r.i > i ? Object.assign(r, { i: r.i - 1 }) : r));
    for (const c of inst.changes) {
      const ns = {};
      for (const [k, v] of Object.entries(c.shifts)) { const n = +k; if (n < i) ns[n] = v; else if (n > i) ns[n - 1] = v; }
      c.shifts = ns;
    }
    lockIdx = null; touch();
  });
  $('#jiAmt').addEventListener('input', e => { $('#jiAmtV').textContent = e.target.value + '%'; });
  $('#jiApply').addEventListener('click', () => {
    const root = noteIndex($('#jiRoot').value), amt = +$('#jiAmt').value / 100;
    inst.strings.forEach(s => { const iv = ((noteIndex(s.note) - root) % 12 + 12) % 12; s.cents = Math.round(JI_CENTS[iv] * amt * 10) / 10; });
    touch();
  });
  $('#jiReset').addEventListener('click', () => { inst.strings.forEach(s => { s.cents = 0; }); touch(); });

  // ---------- Lock strings (The Tuna builds tunings) ----------
  // Pick a string, play it until it sounds right, lock it: the exact pitch (note and cents) becomes that string.
  const laneOrder = () => { const ts = targets(); return inst.type === 'steel' ? ts : ts.slice().reverse(); };
  const sLabel = i => (inst.strings[i] && inst.strings[i].label) || String(i + 1);
  let bNote = '', bNoteAt = 0;
  function bFlash(t) { bNote = t; bNoteAt = performance.now(); renderBuild(); setTimeout(renderBuild, 4000); }
  function startBuild(fresh) {
    if (fresh) {
      // A new tuning from the current one's notes; nothing is locked yet. Pedals and levers stay.
      bakeTrans();
      inst = normalise(Object.assign(clone(inst), { id: 'new-' + Date.now().toString(36), name: 'Custom', cat: 'My tunings' }));
      inst.strings.forEach(x => { x.cents = 0; });
      active.clear(); lockIdx = null;
      build = { locked: new Set(), sel: laneOrder()[0].i, fresh: true };
      dirty = true; LS.set('cs.current', { baseId: SET.instId, inst });
    } else build = { locked: new Set(inst.strings.map((x, i) => i)), sel: null, fresh: false };
    bNote = '';
    SET.style = 'strings'; saveSet(); freshReading(); renderAll();
  }
  function nextOpen(from) {
    const ord = laneOrder().map(t => t.i), k = ord.indexOf(from);
    for (let j = 1; j <= ord.length; j++) { const i = ord[(k + j) % ord.length]; if (!build.locked.has(i)) return i; }
    return null;
  }
  function lockSel() {
    if (!build || build.sel === null || build.locked.has(build.sel)) return;
    const i = build.sel;
    const fresh = listening && reading && performance.now() - lastGood < 1500 && reading.T.key[0] === 'b';
    if (!fresh) { bFlash(listening ? `Play string ${sLabel(i)} first, then lock it while it's sounding.` : 'Press Start listening, play the string, then lock it.'); return; }
    const fs = reading.T.f * Math.pow(2, reading.cents / 1200);
    const m = Math.round(69 + 12 * Math.log2(fs / SET.a4)), c = 1200 * Math.log2(fs / midiFreq(m)), n = midiNote(m);
    const s = inst.strings[i];
    s.note = n.note; s.oct = n.oct; s.cents = Math.max(-50, Math.min(50, Math.round(c * 10) / 10));
    if (instInfo(inst.inst).tension !== false) { const g = suggestGauge(targetLb(), scaleFor(inst, i), openFreq(s), family(), kindOf(inst)); s.gauge = g.gauge; s.type = g.type; delete s.uw; }
    build.locked.add(i);
    build.sel = nextOpen(i);
    const ct = Math.abs(s.cents) >= 0.05 ? ` ${s.cents > 0 ? '+' : '−'}${Math.abs(s.cents).toFixed(1)}¢` : '';
    freshReading(); touch();
    bFlash(`Locked string ${sLabel(i)} at ${nameOf(m)}${n.oct}${ct}.` + (build.sel === null ? ' All strings locked: name it and save.' : ''));
  }
  function renderBuild() {
    const on = !!build && SET.style === 'strings';
    $('#buildBar').hidden = !on;
    $('#buildBtn').textContent = build ? '🔒 Locking…' : '🔒 Lock strings';
    $('#buildBtn').classList.toggle('on', !!build);
    $('#customBtn').hidden = SET.style !== 'strings' || !!build;
    if (!on) return;
    const sel = build.sel, open = sel !== null && !build.locked.has(sel);
    $('#bLock').disabled = !open;
    $('#bLock').textContent = open ? `🔒 Lock string ${sLabel(sel)}` : '🔒 Lock';
    const all = build.locked.size === inst.strings.length;
    $('#bMsg').textContent = bNote && performance.now() - bNoteAt < 3800 ? bNote :
      open ? `Play string ${sLabel(sel)}, tune it how you want it, then lock it. Tap any string to switch.` :
      all ? (build.fresh ? 'All strings locked. Name it and save it.' : 'Tap a string to unlock it and tune it again.') : 'Tap a string to choose it.';
    if (!$('#bSave').dataset.sure) { $('#bSave').textContent = isCustom() && !build.fresh ? 'Save changes' : 'Save tuning'; delete $('#bSave').dataset.label; }
    $('#bName').placeholder = isCustom() && !build.fresh ? 'New name (blank keeps it)' : 'Name this tuning';
  }
  $('#buildBtn').addEventListener('click', () => { if (build) { build = null; renderAll(); } else startBuild(false); });
  $('#customBtn').addEventListener('click', () => startBuild(true));
  $('#bLock').addEventListener('click', lockSel);
  $('#bDone').addEventListener('click', () => { build = null; freshReading(); renderAll(); });
  let toastT = 0;
  function toast(t) { const el = $('#toast'); el.textContent = t; el.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { el.hidden = true; }, 3500); }
  // Saved: the bar closes, so say so on the display. A problem (name taken) stays in the bar.
  const bSay = t => (build ? bFlash(t) : toast(t));
  $('#bSave').addEventListener('click', () => {
    const name = $('#bName').value.trim();
    const ok = isCustom() && !build.fresh && !name ? replaceCustom(SET.instId, bSay) : saveNew(name, bSay, $('#bSave'));
    if (ok) $('#bName').value = '';
    $('#saveMsg').textContent = '';
  });
  $('#display').addEventListener('click', e => {
    if (!build || SET.style !== 'strings') return;
    const r = e.currentTarget.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, n = inst.strings.length;
    if (!n || y < r.height * 0.46 || y > r.height * 0.9) return;
    const k = Math.floor((x - r.width * 0.04) / (r.width * 0.92 / n)); if (k < 0 || k >= n) return;
    const i = laneOrder()[k].i;
    if (build.locked.has(i)) { build.locked.delete(i); build.sel = i; }
    else if (build.sel === i) { lockSel(); return; }
    else build.sel = i;
    freshReading(); renderBuild();
  });

  // Saving
  function persistCustom() { LS.set('cs.custom', custom); }
  // The Transpose slider is a what-if, but what you see is what gets saved: move the notes for real first.
  function bakeTrans() {
    const n = tTrans; if (!n) return '';
    inst.strings.forEach(s => { const m = midiNote(noteMidi(s) + n); s.note = m.note; s.oct = m.oct; });
    tTrans = 0; freshReading();
    return ` (moved ${n > 0 ? 'up' : 'down'} ${Math.abs(n)} semitone${Math.abs(n) > 1 ? 's' : ''})`;
  }
  function flash(t) { $('#saveMsg').textContent = t; setTimeout(() => { if ($('#saveMsg').textContent === t) $('#saveMsg').textContent = ''; }, 3000); }
  // Save the working tuning as a new one. btn (optional) asks once more when the notes match a saved tuning.
  function saveNew(typed, say, btn) {
    if (!inst.strings.length) { say('Add at least one string first'); return false; }
    const moved = bakeTrans(); // what you see is what gets saved
    // No name typed: name it after its notes (low to high), not after the preset it started from.
    const auto = `${inst.strings.length}-string ${inst.strings.slice().reverse().map(x => nameOf(noteMidi(x))).join(' ')}`;
    const name = typed || auto;
    const key = t => JSON.stringify(t.strings.map(x => [noteMidi(x), +x.cents || 0]));
    const same = custom.find(c => c.name.toLowerCase() === name.toLowerCase());
    if (same) { $('#overSel').value = same.id; say(`You already have “${same.name}”. Type a new name, or replace it from Edit tuning.`); return false; }
    const twin = custom.find(c => key(c) === key(inst) && JSON.stringify(c.changes) === JSON.stringify(inst.changes));
    if (btn) {
      const label = btn.dataset.label || (btn.dataset.label = btn.textContent);
      if (twin && !btn.dataset.sure) {
        btn.dataset.sure = '1'; btn.textContent = 'Save anyway';
        setTimeout(() => { delete btn.dataset.sure; btn.textContent = label; }, 4000);
        say(`Same notes as “${twin.name}”. Press Save anyway to keep a second copy.`); return false;
      }
      delete btn.dataset.sure; btn.textContent = label;
    }
    const o = clone(inst);
    o.id = 'my-' + Date.now().toString(36); o.name = name; o.cat = 'My tunings';
    o.tTarget = targetLb(); o.tFamily = family();
    custom.push(o); persistCustom();
    SET.instId = o.id; dirty = false; build = null; LS.set('cs.current', null);
    saveSet(); loadInst(o.id); say('Saved “' + name + '”' + moved);
    return true;
  }
  function replaceCustom(id, say) {
    const i = custom.findIndex(c => c.id === id); if (i < 0) { say('Pick a saved tuning to replace'); return false; }
    const name = custom[i].name, moved = bakeTrans();
    custom[i] = Object.assign(clone(inst), { id: custom[i].id, name, cat: 'My tunings', tTarget: targetLb(), tFamily: family() });
    persistCustom(); SET.instId = custom[i].id; dirty = false; build = null; LS.set('cs.current', null);
    saveSet(); loadInst(custom[i].id); say('Replaced “' + name + '”' + moved);
    return true;
  }
  $('#saveBtn').addEventListener('click', () => saveNew($('#saveName').value.trim(), flash, $('#saveBtn')));
  $('#overwriteBtn').addEventListener('click', () => replaceCustom($('#overSel').value, flash));
  let armed = null, armTimer = 0, renaming = null;
  // Rename in place: the name turns into a box; Enter or Save keeps it, Esc or Cancel doesn't.
  function finishRename(id) {
    const t = custom.find(c => c.id === id), box = document.querySelector('#myList .rn');
    if (!t || !box) { renaming = null; renderMine(); return; }
    const name = box.value.trim();
    if (!name) { flash('Type a name first'); box.focus(); return; }
    if (custom.some(c => c.id !== id && c.name.toLowerCase() === name.toLowerCase())) { flash(`You already have “${name}”. Pick another name.`); box.focus(); return; }
    const old = t.name; t.name = name; persistCustom();
    if (inst && inst.id === id) inst.name = name;
    renaming = null; renderInstSel(); renderMine();
    if (old !== name) flash(`Renamed “${old}” to “${name}”`);
  }
  $('#myList').addEventListener('keydown', e => {
    if (!e.target.matches('.rn')) return;
    if (e.key === 'Enter') { e.preventDefault(); finishRename(renaming); }
    if (e.key === 'Escape') { e.stopPropagation(); renaming = null; renderMine(); }
  });
  $('#myList').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const id = b.closest('.it').dataset.id, t = custom.find(c => c.id === id); if (!t) return;
    if (b.dataset.a === 'ren') { renaming = id; armed = null; renderMine(); const box = document.querySelector('#myList .rn'); box.focus(); box.select(); return; }
    if (b.dataset.a === 'rnok') { finishRename(id); return; }
    if (b.dataset.a === 'rnno') { renaming = null; renderMine(); return; }
    // Delete asks once more on the same button, so nothing goes with one stray click.
    if (armed !== id) {
      armed = id; renderMine();
      const btn = document.querySelector(`#myList .it[data-id="${CSS.escape(id)}"] [data-a=del]`);
      btn.textContent = 'Really delete?'; btn.classList.add('sure');
      clearTimeout(armTimer); armTimer = setTimeout(() => { armed = null; renderMine(); }, 4000);
      return;
    }
    armed = null; clearTimeout(armTimer);
    custom = custom.filter(c => c.id !== id); persistCustom();
    if (SET.instId === id) { LS.set('cs.current', null); loadInst('gtr6-std'); }
    else renderAll();
    flash('Deleted \u201c' + t.name + '\u201d');
  });
  $('#revertBtn').addEventListener('click', () => { LS.set('cs.current', null); loadInst(SET.instId); });
  $('#exportBtn').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify({ app: "It's Not a Tuna", version: 1, tunings: custom }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'its-not-a-tuna-tunings.json'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  });
  $('#importIn').addEventListener('change', async e => {
    const file = e.target.files[0]; if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      const list = Array.isArray(data) ? data : data.tunings;
      let n = 0;
      for (const t of list || []) {
        if (!t || !Array.isArray(t.strings) || !t.strings.every(s => noteIndex(s.note) >= 0 && Number.isFinite(+s.oct))) continue;
        const o = normalise(clone(t));
        o.id = 'my-' + Date.now().toString(36) + n; o.cat = 'My tunings'; o.name = String(o.name || 'Imported tuning');
        custom.push(o); n++;
      }
      persistCustom(); renderInstSel(); renderMine(); flash(n ? `Imported ${n} tuning${n > 1 ? 's' : ''}` : 'No tunings found in that file');
    } catch (err) { flash('That file isn’t a tunings export'); }
    e.target.value = '';
  });

  // Copedent editor
  $('#copeTable').addEventListener('change', e => {
    const k = e.target.dataset.k, j = +e.target.dataset.j, i = +e.target.dataset.i, c = inst.changes[j];
    if (!c) return;
    if (k === 'name') { c.name = e.target.value.trim() || c.name; }
    else if (k === 'semi') { const v = +e.target.value; if (v) c.shifts[i] = { semi: v, cents: (c.shifts[i] && c.shifts[i].cents) || 0 }; else delete c.shifts[i]; }
    else if (k === 'ccents') { if (c.shifts[i]) c.shifts[i].cents = Math.max(-50, Math.min(50, +e.target.value || 0)); }
    else if (k === 'isemi') { if (c.shifts[i] && c.shifts[i].indent) c.shifts[i].indent.semi = +e.target.value; }
    else if (k === 'icents') { if (c.shifts[i] && c.shifts[i].indent) c.shifts[i].indent.cents = Math.max(-50, Math.min(50, +e.target.value || 0)); }
    touch();
  });
  $('#copeTable').addEventListener('click', e => {
    const k = e.target.dataset.k;
    if (k === 'iadd' || k === 'idel') {
      const c = inst.changes[+e.target.dataset.j], sh = c && c.shifts[+e.target.dataset.i];
      if (!sh) return;
      if (k === 'iadd') sh.indent = { semi: sh.semi > 0 ? Math.max(1, sh.semi - 1) : Math.min(-1, sh.semi + 1), cents: 0 };
      else { delete sh.indent; if (active.get(c.id) === 'indent' && !hasIndent(c)) active.delete(c.id); }
      touch(); return;
    }
    if (k !== 'delc') return;
    const c = inst.changes.splice(+e.target.dataset.j, 1)[0];
    active.delete(c.id); touch();
  });
  const uid = () => 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  $('#addPedal').addEventListener('click', () => {
    const used = new Set(inst.changes.map(c => c.name));
    let L = 'A'; while (used.has(L)) L = String.fromCharCode(L.charCodeAt(0) + 1);
    inst.changes.push({ id: uid(), name: L, kind: 'pedal', shifts: {} });
    $('#copeBox').open = true; touch();
  });
  $('#kneeAdd').addEventListener('click', e => {
    const b = e.target.closest('button[data-k]'); if (!b) return;
    const k = b.dataset.k;
    const n = inst.changes.filter(c => c.kind === k).length;
    inst.changes.push({ id: uid(), name: n ? k + (n + 1) : k, kind: k, shifts: {} });
    $('#copeBox').open = true; touch();
  });

  // String tensions
  $('#tensTable').addEventListener('change', e => {
    const tr = e.target.closest('tr'); if (!tr) return;
    const s = inst.strings[+tr.dataset.i], k = e.target.dataset.k;
    if (k === 'g') { const v = parseGauge(e.target.value, s.type === 'plain'); if (v) { s.gauge = v; delete s.uw; } }
    else if (k === 'type') s.type = e.target.value;
    else if (k === 'uw') { const v = parseFloat(e.target.value); if (v > 0 && v < 0.05) s.uw = v; else delete s.uw; }
    touch();
  });
  for (const p of ['t', 'c']) {
  $('#' + p + 'Scale').addEventListener('change', e => { const v = +e.target.value; if (v >= 10 && v <= 40) inst.scale = v; touch(); });
  $('#' + p + 'Multi').addEventListener('change', e => { if (e.target.checked) inst.scale2 = inst.scale + 1.5; else delete inst.scale2; touch(); });
  $('#' + p + 'Scale2').addEventListener('change', e => { const v = +e.target.value; if (v >= 10 && v <= 40) inst.scale2 = v; touch(); });
  }
  $('#tUnit').addEventListener('change', e => { SET.tUnit = e.target.value; saveSet(); renderTension(); });
  $('#tTarget').addEventListener('change', e => { const v = +e.target.value / UNIT[SET.tUnit]; if (v > 1) { SET.tTargets[inst.type] = v; inst.tTarget = v; saveSet(); touch(); } else renderTension(); });
  $('#tFamily').addEventListener('change', e => { SET.tFamily = e.target.value; inst.tFamily = e.target.value; saveSet(); touch(); });
  $('#tEqual').addEventListener('change', e => { SET.tEqual = e.target.checked; saveSet(); renderTension(); });
  $('#tTrans').addEventListener('input', e => { tTrans = +e.target.value; renderTension(); });
  $('#tTransApply').addEventListener('click', () => {
    const n = tTrans;
    inst.strings.forEach(s => { const m = midiNote(noteMidi(s) + n); s.note = m.note; s.oct = m.oct; });
    tTrans = 0; freshReading();
    touch(); tFlash(`Tuning moved ${n > 0 ? 'up' : 'down'} ${Math.abs(n)} semitone${Math.abs(n) > 1 ? 's' : ''}. Save it to keep it.`);
  });
  $('#tSuggest').addEventListener('click', () => {
    const target = targetLb();
    inst.strings.forEach((s, i) => {
      const g = suggestGauge(target, scaleFor(inst, i), tFreq(s), s.type === 'plain' ? family() : s.type, kindOf(inst));
      s.gauge = g.gauge; s.type = g.type; delete s.uw;
    });
    touch(); tFlash('Gauges set for about ' + fmtT(target) + ' ' + SET.tUnit + ' a string' + (tTrans ? ' at the transposed tuning' : ''));
  });
  function tFlash(t) { $('#tMsg').textContent = t; setTimeout(() => { if ($('#tMsg').textContent === t) $('#tMsg').textContent = ''; }, 3500); }
  // Save the tension setup (gauges, types, unit weights, scale, target, wound type, next order) with the tuning.
  $('#tSaveBtn').addEventListener('click', () => {
    inst.tTarget = targetLb(); inst.tFamily = family();
    const i = custom.findIndex(c => c.id === SET.instId);
    const moved = i >= 0 ? bakeTrans() : '';
    if (i < 0) {
      $('#editBox').open = true; $('#saveName').focus();
      tFlash('Built-in tunings can’t be changed. Name it under Edit tuning → Save, and the gauges go with it.');
      return;
    }
    const name = custom[i].name;
    custom[i] = Object.assign(clone(inst), { id: custom[i].id, name, cat: 'My tunings' });
    persistCustom(); dirty = false; LS.set('cs.current', null);
    renderAll(); tFlash('Saved to “' + name + '”' + moved);
  });

  // Next string order: gauge changes to make the next time strings are bought. Saved with the tuning.
  const g3 = gname;
  function renderOrder() {
    const SHORT = { plain: 'Plain', nickel: 'Nickel', stainless: 'Stainless', pb: 'Phos. bronze', bronze: '80/20', flat: 'Flat' };
    const typeOpts = sel => Object.entries(STRING_TYPES).map(([t, n]) => `<option value="${t}" title="${n}" ${t === sel ? 'selected' : ''}>${SHORT[t] || n}</option>`).join('');
    const strOpts = sel => inst.strings.map((s, i) => `<option value="${i}" ${i === sel ? 'selected' : ''}>${esc(s.label || String(i + 1))} · ${nameOf(noteMidi(s))}${s.oct}</option>`).join('');
    const rows = inst.order.filter(r => inst.strings[r.i]);
    $('#orderTable').innerHTML = rows.length ? '<tr><th>String</th><th>Now</th><th>Order</th><th>Type</th><th>Note</th><th></th></tr>' + inst.order.map((r, k) => {
      const s = inst.strings[r.i]; if (!s) return '';
      return `<tr data-k="${k}"><td><select data-f="i">${strOpts(r.i)}</select></td><td class="now">${g3(s.gauge)}</td>
        <td><input class="g" data-f="to" inputmode="decimal" value="${gname(r.to)}" title="Type .0115, 11.5 or 46"></td>
        <td><select data-f="type">${typeOpts(r.type)}</select></td>
        <td><input data-f="note" value="${esc(r.note || '')}" placeholder="why"></td>
        <td><button class="x" data-f="del" title="Remove">×</button></td></tr>`;
    }).join('') : '<tr><td class="tip">No changes planned. Add a row, or add the suggested gauges.</td></tr>';
    $('#orderFit').hidden = $('#orderCopy').hidden = !rows.length;
  }
  $('#orderTable').addEventListener('change', e => {
    const tr = e.target.closest('tr'); if (!tr) return;
    const r = inst.order[+tr.dataset.k], f = e.target.dataset.f; if (!r) return;
    if (f === 'i') r.i = +e.target.value;
    else if (f === 'to') { const v = parseGauge(e.target.value, r.type === 'plain'); if (v) r.to = v; }
    else if (f === 'type') r.type = e.target.value;
    else if (f === 'note') r.note = e.target.value.trim();
    touch();
  });
  $('#orderTable').addEventListener('click', e => {
    if (e.target.dataset.f !== 'del') return;
    inst.order.splice(+e.target.closest('tr').dataset.k, 1); touch();
  });
  $('#orderAdd').addEventListener('click', () => {
    if (!inst.strings.length) return;
    const used = new Set(inst.order.map(r => r.i));
    let i = inst.strings.findIndex((_, n) => !used.has(n)); if (i < 0) i = 0;
    const s = inst.strings[i];
    inst.order.push({ i, to: s.gauge, type: s.type, note: '' }); touch();
  });
  $('#orderSuggest').addEventListener('click', () => {
    const target = targetLb(); let n = 0;
    inst.strings.forEach((s, i) => {
      const g = suggestGauge(target, scaleFor(inst, i), openFreq(s), s.type === 'plain' ? family() : s.type, kindOf(inst));
      if (Math.abs(g.gauge - s.gauge) < 0.0005 && g.type === s.type) return;
      if (Math.abs(stringTension(s, i, openFreq(s)) / target - 1) <= 0.1) return;
      const row = { i, to: g.gauge, type: g.type, note: `${fmtT(target, 0)} ${SET.tUnit}` };
      const k = inst.order.findIndex(r => r.i === i);
      if (k >= 0) inst.order[k] = row; else inst.order.push(row);
      n++;
    });
    inst.order.sort((a, b) => a.i - b.i);
    if (n) touch();
    oFlash(n ? `Added ${n} change${n > 1 ? 's' : ''} for your ${fmtT(target)} ${SET.tUnit} target` : 'Every string is already close to your target');
  });
  $('#orderFit').addEventListener('click', () => {
    let n = 0;
    for (const r of inst.order) { const s = inst.strings[r.i]; if (!s) continue; s.gauge = r.to; s.type = r.type; delete s.uw; n++; }
    inst.order = []; touch();
    oFlash(`${n} string${n > 1 ? 's' : ''} updated to the new gauges.` + (isCustom() ? ' Press Save to keep it.' : ''));
  });
  $('#orderCopy').addEventListener('click', async () => {
    const name = (findInst(SET.instId) || inst).name;
    const lines = [`It's Not a Tuna: next string order for ${name}`, ''];
    for (const r of inst.order) {
      const s = inst.strings[r.i]; if (!s) continue;
      lines.push(`${(s.label || String(r.i + 1)).padStart(3)}  ${(nameOf(noteMidi(s)) + s.oct).padEnd(4)}  ${g3(s.gauge)} -> ${g3(r.to)}  ${STRING_TYPES[r.type]}${r.note ? '  (' + r.note + ')' : ''}`);
    }
    const text = lines.join('\n');
    try { await navigator.clipboard.writeText(text); oFlash('Copied. Paste it into your order.'); } catch (err) { oFlash('Couldn’t copy'); }
    window.CS_lastOrder = text;
  });
  function oFlash(t) { $('#oMsg').textContent = t; setTimeout(() => { if ($('#oMsg').textContent === t) $('#oMsg').textContent = ''; }, 3500); }
  $('#tCopy').addEventListener('click', async () => {
    const name = isCustom() ? findInst(SET.instId).name : (findInst(SET.instId) || inst).name;
    const lines = [`It's Not a Tuna: ${name}${dirty ? ' (edited)' : ''}`, inst.scale2 ? `Multiscale ${inst.scale}-${inst.scale2} in` : `Scale ${inst.scale} in`];
    if (tTrans) lines.push(`Transposed ${tTrans > 0 ? 'up' : 'down'} ${Math.abs(tTrans)} semitone${Math.abs(tTrans) > 1 ? 's' : ''}`);
    lines.push('');
    let total = 0;
    inst.strings.forEach((s, i) => {
      const t = stringTension(s, i, tFreq(s)); total += t;
      const tm = noteMidi(s) + tTrans;
      const g = gname(s.gauge);
      lines.push(`${(s.label || String(i + 1)).padStart(3)}  ${(nameOf(tm) + octOf(tm)).padEnd(4)}  ${g.padEnd(6)}  ${STRING_TYPES[s.type].padEnd(16)}  ${fmtT(t).padStart(5)} ${SET.tUnit}${s.uw > 0 ? ' *' : ''}`);
    });
    lines.push('', `Total ${fmtT(total)} ${SET.tUnit} at open tuning`);
    if (inst.strings.some(s => s.uw > 0)) lines.push('* unit weight from the maker\u2019s chart');
    const text = lines.join('\n');
    try { await navigator.clipboard.writeText(text); tFlash('Copied. Paste it into an email or order form.'); }
    catch (err) {
      const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); tFlash('Copied'); } catch (e2) { tFlash('Couldn\u2019t copy'); }
      ta.remove();
    }
    window.CS_lastCopy = text;
  });

  // Steady averaging
  $('#steadyIn').addEventListener('change', e => { SET.steady = e.target.checked; if (reading) reading.samples = []; saveSet(); renderSettings(); });
  $('#avgSel').addEventListener('change', e => { SET.avg = +e.target.value; saveSet(); });

  // Settings
  $('#a4In').addEventListener('change', e => { const v = +e.target.value; if (v >= 400 && v <= 480) SET.a4 = v; saveSet(); renderAll(); });
  $('#winSel').addEventListener('change', e => { SET.window = +e.target.value; saveSet(); });
  $('#sensIn').addEventListener('input', e => { SET.sens = +e.target.value; $('#sensV').textContent = SET.sens + ' dB'; saveSet(); });
  $('#chSel').addEventListener('change', e => { SET.channel = e.target.value === 'auto' ? 'auto' : +e.target.value; saveSet(); if (node) node.port.postMessage({ channel: SET.channel }); });
  $('#accSel').addEventListener('change', e => { SET.acc = e.target.value; saveSet(); renderAll(); });
  const THEME_BAR = { deepsea: '#0d3150', night: '#0f1116', sunset: '#24163f', moonlit: '#070d22' };
  $('#themeSel').addEventListener('change', e => {
    SET.theme = e.target.value; saveSet();
    if (SET.theme === 'night') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = SET.theme;
    document.querySelector('meta[name=theme-color]').setAttribute('content', THEME_BAR[SET.theme] || THEME_BAR.sunset);
  });
  $('#devSel').addEventListener('change', e => { SET.deviceId = e.target.value; saveSet(); restartAudio(); });

  // ---------- Phones: interruptions and installing ----------
  // iOS pauses audio for calls, Siri or switching apps. Pick up again on return, or on the next tap.
  function resumeIfNeeded() {
    if (listening && ctx && ctx.state !== 'running') {
      ctx.resume().then(() => setHint(''), () => setHint('Tap anywhere to keep listening.'));
      if (ctx.state !== 'running') setHint('Tap anywhere to keep listening.');
    }
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    resumeIfNeeded();
    if (listening && wakeLock === null && 'wakeLock' in navigator) navigator.wakeLock.request('screen').then(l => { wakeLock = l; }, () => {});
    if (stream && stream.getAudioTracks().some(t => t.readyState === 'ended')) restartAudio(); // the mic was taken away
  });
  document.addEventListener('pointerdown', resumeIfNeeded);
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }

  // ---------- Device preview ----------
  const DEVICES = {
    iphone: { name: 'iPhone', w: 393, h: 852, bz: 12, ro: 58, rs: 47, sbh: 59, sbp: 34, sbf: '16px', hw: 135, size: '6.1\u2033 iPhone (393 \u00d7 852)' },
    ipad: { name: 'iPad', w: 820, h: 1180, bz: 20, ro: 40, rs: 22, sbh: 24, sbp: 22, sbf: '13px', hw: 300, size: '11\u2033 iPad (820 \u00d7 1180)' },
  };
  const ICONS = '<svg viewBox="0 0 18 12"><rect x="0" y="8" width="3" height="4" rx="1" fill="#fff"/><rect x="5" y="5.5" width="3" height="6.5" rx="1" fill="#fff"/><rect x="10" y="3" width="3" height="9" rx="1" fill="#fff"/><rect x="15" y="0" width="3" height="12" rx="1" fill="#fff"/></svg>' +
    '<svg viewBox="0 0 16 12"><path d="M8 11.5 5.4 8.6a3.7 3.7 0 0 1 5.2 0Zm-4.4-4.8a6.3 6.3 0 0 1 8.8 0l1.5-1.6a8.5 8.5 0 0 0-11.8 0Zm-3-3.1a10.6 10.6 0 0 1 14.8 0L16.9 2A12.8 12.8 0 0 0-.9 2Z" fill="#fff"/></svg>' +
    '<svg viewBox="0 0 27 12"><rect x=".5" y=".5" width="23" height="11" rx="3" fill="none" stroke="#fff" stroke-opacity=".5"/><rect x="2" y="2" width="20" height="8" rx="2" fill="#fff"/><rect x="25" y="4" width="1.6" height="4" rx=".8" fill="#fff" fill-opacity=".5"/></svg>';
  let preview = null;
  function openPreview(dev, orient) {
    if (listening) stopAudio(); // the preview uses the mic itself
    preview = { dev, orient: orient || 'portrait' };
    const D = DEVICES[dev], land = preview.orient === 'landscape';
    const w = land ? D.h : D.w, h = land ? D.w : D.h;
    const stage = $('#devStage');
    const showBar = !(dev === 'iphone' && land);
    stage.innerHTML = `<div class="devbar"><b>Preview</b>
        <button data-dev="iphone" class="${dev === 'iphone' ? 'on' : ''}">iPhone</button>
        <button data-dev="ipad" class="${dev === 'ipad' ? 'on' : ''}">iPad</button>
        <button id="devRot">Rotate</button>
        <button id="devExit" class="primary">Back to normal view</button>
        <span class="tip">${D.size}, ${land ? 'landscape' : 'portrait'}, as installed on the Home Screen. It works: tap Start to try the mic. Esc to close.</span></div>
      <div class="devfit"><div class="device ${land ? 'land' : ''}" style="--bz:${D.bz}px;--ro:${D.ro}px;--rs:${D.rs}px;--sbh:${D.sbh}px;--sbp:${D.sbp}px;--sbf:${D.sbf};--hw:${D.hw}px;width:${w + 2 * D.bz}px;height:${h + 2 * D.bz}px">
        <div class="screen"><iframe title="${D.name} preview" src="./?device=${dev}&o=${preview.orient}" allow="microphone; screen-wake-lock; clipboard-write"></iframe>
          ${showBar ? `<div class="sb"><span>${dev === 'ipad' ? '9:41&nbsp;&nbsp;Sat Dec 26' : '9:41'}</span><span>${ICONS}</span></div>` : ''}
          ${dev === 'iphone' ? '<div class="island"></div>' : ''}<div class="home"></div></div></div></div>`;
    stage.hidden = false;
    document.body.style.overflow = 'hidden';
    fitPreview();
  }
  function fitPreview() {
    if (!preview) return;
    const dv = document.querySelector('#devStage .device'), fit = document.querySelector('#devStage .devfit');
    if (!dv || !fit) return;
    const W = dv.offsetWidth, H = dv.offsetHeight;
    const s = Math.min(1, (fit.clientWidth - 40) / W, (fit.clientHeight - 30) / H);
    dv.style.transform = `scale(${s})`;
  }
  function closePreview() {
    preview = null;
    // Settings or tunings may have changed inside the preview; reload to pick them up.
    location.reload();
  }
  $('#previewCtl').addEventListener('click', e => { const b = e.target.closest('button'); if (b) openPreview(b.dataset.dev); });
  $('#devStage').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || !preview) return;
    if (b.id === 'devExit') closePreview();
    else if (b.id === 'devRot') openPreview(preview.dev, preview.orient === 'portrait' ? 'landscape' : 'portrait');
    else if (b.dataset.dev) openPreview(b.dataset.dev, preview.dev === b.dataset.dev ? preview.orient : 'portrait');
  });
  window.addEventListener('resize', fitPreview);
  document.addEventListener('keydown', e => { if (preview && e.key === 'Escape') { e.stopImmediatePropagation(); closePreview(); } }, true);

  // ---------- Start ----------
  loadInst(SET.instId, true);
  resize();
  requestAnimationFrame(frame);
  window.CS = { get reading() { return reading; }, get listening() { return listening; }, targets: () => targets(), set: SET }; // for testing
})();
