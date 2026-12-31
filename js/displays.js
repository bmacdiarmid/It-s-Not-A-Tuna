// It's Not a Tuna: the tuner display styles, drawn on one canvas.
// Each style gets (ctx, w, h, st, dt). st = {
//   has: bool (a note is sounding), cents, note: 'G#', oct, label, freq,
//   window (in-tune window in cents), level (0..1) }
'use strict';

const Displays = (function () {
  const C = {
    bg: '#0f1116', panel: '#171a21', ink: '#efe6d2', dim: '#5d5a54', faint: '#2a2d35',
    green: '#58d68d', amber: '#f2b543', red: '#ef5f5a', gold: '#d8b46a',
  };
  const SERIF = '"Inter", system-ui, -apple-system, "Segoe UI", sans-serif'; // note names
  const SANS = SERIF;
  const MONO = '"SF Mono", Menlo, Consolas, monospace';

  let strobePhase = 0, rotPhase = 0, needle = 0, needleV = 0, glow = 0;

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function tuneColor(st) {
    if (!st.has) return C.dim;
    const a = Math.abs(st.cents);
    return a <= st.window ? C.green : a <= Math.max(5, st.window * 3) ? C.amber : C.red;
  }
  function centsText(st) {
    if (!st.has) return '';
    const c = st.cents;
    const v = Math.abs(c) < 0.05 ? '0.0' : (c > 0 ? '+' : '−') + Math.abs(c).toFixed(1);
    return v + '¢';
  }
  const TUNA = 'In Tuna';
  const isIn = st => st.has && Math.abs(st.cents) <= st.window;
  function tunaText(st) { return isIn(st) ? TUNA : centsText(st); }
  function bg(ctx, w, h, col) { ctx.fillStyle = col || C.bg; ctx.fillRect(0, 0, w, h); }

  // Note name with the sharp/flat raised and the octave lowered.
  function noteText(ctx, st, x, y, size, color, align) {
    if (!st.note) return;
    const letter = st.note[0];
    const acc = st.note.length > 1 ? (st.note[1] === '#' ? '♯' : '♭') : '';
    ctx.fillStyle = color;
    ctx.textBaseline = 'alphabetic';
    ctx.font = `600 ${size}px ${SERIF}`;
    const lw = ctx.measureText(letter).width;
    ctx.font = `600 ${size * 0.5}px ${SERIF}`;
    const aw = Math.max(acc ? ctx.measureText(acc).width : 0, ctx.measureText(String(st.oct)).width);
    const total = lw + aw + size * 0.04;
    let x0 = align === 'left' ? x : align === 'right' ? x - total : x - total / 2;
    ctx.font = `600 ${size}px ${SERIF}`;
    ctx.textAlign = 'left';
    ctx.fillText(letter, x0, y);
    ctx.font = `600 ${size * 0.5}px ${SERIF}`;
    if (acc) ctx.fillText(acc, x0 + lw + size * 0.04, y - size * 0.42);
    if (st.oct !== undefined && st.oct !== null) ctx.fillText(String(st.oct), x0 + lw + size * 0.04, y);
  }
  function small(ctx, text, x, y, size, color, align) {
    ctx.fillStyle = color; ctx.font = `${size}px ${SANS}`; ctx.textAlign = align || 'center';
    ctx.textBaseline = 'alphabetic'; ctx.fillText(text, x, y);
  }
  function footer(ctx, w, h, st, color) {
    const s = Math.max(12, Math.min(w, h) * 0.045);
    small(ctx, st.label || '', w / 2, h - s * 0.9, s, color || C.dim);
  }

  // 1. Strobe bands: three rows of bands that drift and freeze when in tune.
  function strobe(ctx, w, h, st, dt) {
    bg(ctx, w, h);
    const col = tuneColor(st);
    if (st.has) strobePhase += clamp(st.cents, -60, 60) * dt * 9;
    const top = h * 0.34, rowH = h * 0.11, gap = h * 0.022, bw = Math.max(24, w / 14);
    const inTune = st.has && Math.abs(st.cents) <= st.window;
    glow += ((inTune ? 1 : 0) - glow) * Math.min(1, dt * 8);
    for (let r = 0; r < 3; r++) {
      const y = top + r * (rowH + gap);
      const width = bw / Math.pow(2, r);
      const off = ((strobePhase * Math.pow(2, r)) % (width * 2) + width * 2) % (width * 2);
      ctx.save();
      ctx.beginPath(); ctx.rect(w * 0.06, y, w * 0.88, rowH); ctx.clip();
      ctx.fillStyle = C.faint; ctx.fillRect(w * 0.06, y, w * 0.88, rowH);
      ctx.fillStyle = st.has ? col : C.dim;
      ctx.globalAlpha = st.has ? 0.9 : 0.35;
      for (let x = w * 0.06 - width * 2 + off; x < w * 0.94; x += width * 2) ctx.fillRect(x, y, width, rowH);
      ctx.restore();
    }
    if (glow > 0.01) {
      ctx.strokeStyle = C.green; ctx.globalAlpha = glow; ctx.lineWidth = 3;
      ctx.strokeRect(w * 0.06 - 4, top - 4, w * 0.88 + 8, 3 * rowH + 2 * gap + 8);
      ctx.globalAlpha = 1;
    }
    const ns = Math.min(h * 0.22, w * 0.15);
    noteText(ctx, st, w / 2, top - h * 0.05, ns, st.has ? C.ink : C.dim);
    const cs = Math.min(h * 0.075, w * 0.055);
    small(ctx, tunaText(st), w / 2, top + 3 * rowH + 2 * gap + cs * 1.3, cs, col);
    footer(ctx, w, h, st);
  }

  // 2. Rotary strobe: rings of segments that spin and stop when in tune.
  function rotary(ctx, w, h, st, dt) {
    bg(ctx, w, h);
    const col = tuneColor(st);
    if (st.has) rotPhase += clamp(st.cents, -60, 60) * dt * 0.06;
    const cx = w / 2, cy = h * 0.47, R = Math.min(w, h) * 0.4;
    const rings = [[1.0, 0.86, 24, 1], [0.84, 0.7, 48, 2], [0.68, 0.54, 96, 4]];
    for (const [ro, ri, n, sp] of rings) {
      ctx.fillStyle = C.faint;
      ctx.beginPath(); ctx.arc(cx, cy, R * ro, 0, 7); ctx.arc(cx, cy, R * ri, 7, 0, true); ctx.fill();
      ctx.fillStyle = st.has ? col : C.dim;
      ctx.globalAlpha = st.has ? 0.9 : 0.35;
      for (let i = 0; i < n; i += 2) {
        const a0 = rotPhase * sp + i * 2 * Math.PI / n, a1 = a0 + 2 * Math.PI / n;
        ctx.beginPath(); ctx.arc(cx, cy, R * ro, a0, a1); ctx.arc(cx, cy, R * ri, a1, a0, true); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    const ns = R * 0.62;
    noteText(ctx, st, cx, cy + ns * 0.3, ns, st.has ? C.ink : C.dim);
    small(ctx, tunaText(st), cx, cy + R * 0.38, isIn(st) ? R * 0.09 : R * 0.12, col);
    footer(ctx, w, h, st);
  }

  // 3. LED ladder: a row of LEDs with a green centre, like a classic clip-on tuner.
  const LED_EDGES = [1, 3, 6, 10, 15, 22, 30, 40, 50];
  function ledIndex(c) { // -9..9, 0 = centre
    const a = Math.abs(c);
    let i = 0;
    while (i < LED_EDGES.length && a > LED_EDGES[i]) i++;
    i = Math.min(i, LED_EDGES.length);
    return c < 0 ? -i : i;
  }
  function led(ctx, w, h, st) {
    bg(ctx, w, h, '#0b0c10');
    const n = 9, cx = w / 2, y = h * 0.62;
    const sp = Math.min(w * 0.88 / (2 * n + 3), h * 0.12), r = sp * 0.36;
    const lit = st.has ? ledIndex(st.cents) : null;
    for (let i = -n; i <= n; i++) {
      const x = cx + i * sp;
      const isLit = lit !== null && (i === lit || (Math.abs(lit) <= 1 && i === 0 && Math.abs(st.cents) <= st.window));
      const base = i === 0 ? C.green : Math.abs(i) <= 2 ? C.amber : C.red;
      ctx.beginPath();
      ctx.arc(x, y, i === 0 ? r * 1.35 : r, 0, 7);
      ctx.fillStyle = isLit ? base : '#22252c';
      if (isLit) { ctx.shadowColor = base; ctx.shadowBlur = r * 2.2; }
      ctx.fill();
      ctx.shadowBlur = 0;
    }
    // Flat and sharp arrows
    const ar = sp * 0.8, ay = y;
    const flatOn = st.has && st.cents < -st.window, sharpOn = st.has && st.cents > st.window;
    ctx.fillStyle = flatOn ? C.red : '#22252c';
    ctx.beginPath(); ctx.moveTo(cx - (n + 1.2) * sp, ay); ctx.lineTo(cx - (n + 1.2) * sp - ar, ay - ar * 0.6); ctx.lineTo(cx - (n + 1.2) * sp - ar, ay + ar * 0.6); ctx.fill();
    ctx.fillStyle = sharpOn ? C.red : '#22252c';
    ctx.beginPath(); ctx.moveTo(cx + (n + 1.2) * sp, ay); ctx.lineTo(cx + (n + 1.2) * sp + ar, ay - ar * 0.6); ctx.lineTo(cx + (n + 1.2) * sp + ar, ay + ar * 0.6); ctx.fill();
    // Scale labels
    const ls = Math.max(10, sp * 0.32);
    small(ctx, '−50', cx - n * sp, y + sp * 0.9, ls, C.dim);
    small(ctx, '0', cx, y + sp * 0.9, ls, C.dim);
    small(ctx, '+50', cx + n * sp, y + sp * 0.9, ls, C.dim);
    // LCD style note window
    const bw = Math.min(w * 0.36, h * 0.5), bh = h * 0.3, bx = cx - bw / 2, by = h * 0.12;
    ctx.fillStyle = '#16191f'; ctx.strokeStyle = '#2c3038'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 10); ctx.fill(); ctx.stroke();
    if (st.note) {
      ctx.fillStyle = st.has ? '#cfe9ff' : C.dim;
      ctx.font = `600 ${bh * 0.72}px ${MONO}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const acc = st.note.length > 1 ? (st.note[1] === '#' ? '♯' : '♭') : '';
      ctx.fillText(st.note[0] + acc, cx - bw * 0.06, by + bh * 0.54);
      ctx.font = `600 ${bh * 0.3}px ${MONO}`;
      ctx.fillText(String(st.oct), bx + bw * 0.85, by + bh * 0.72);
    }
    small(ctx, tunaText(st), cx, y + sp * 1.9, Math.max(13, sp * 0.45), tuneColor(st));
    footer(ctx, w, h, st);
  }

  // 4. VU (once called Needle): a damped needle on a meter face.
  function analog(ctx, w, h, st, dt) {
    bg(ctx, w, h, '#14130f');
    const target = st.has ? clamp(st.cents, -50, 50) : 0;
    // Damped spring, critically damped-ish
    const k = 90, damp = 2 * Math.sqrt(k) * 0.8;
    const steps = Math.max(1, Math.ceil(dt / 0.004));
    for (let i = 0; i < steps; i++) {
      const sdt = dt / steps;
      needleV += (k * (target - needle) - damp * needleV) * sdt;
      needle += needleV * sdt;
    }
    const cx = w / 2, cy = h * 0.86, R = Math.min(w * 0.46, h * 0.72);
    const span = Math.PI * 0.56, a0 = -Math.PI / 2 - span / 2;
    const ang = c => a0 + (c + 50) / 100 * span;
    // Face
    ctx.fillStyle = '#efe6d2';
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, R * 1.08, ang(-58), ang(58)); ctx.closePath(); ctx.fill();
    // Green zone
    const gz = Math.max(st.window, 1);
    ctx.fillStyle = 'rgba(64,170,104,.55)';
    ctx.beginPath(); ctx.arc(cx, cy, R, ang(-gz), ang(gz)); ctx.arc(cx, cy, R * 0.86, ang(gz), ang(-gz), true); ctx.fill();
    // Ticks
    ctx.strokeStyle = '#2a2722'; ctx.fillStyle = '#2a2722';
    for (let c = -50; c <= 50; c += 5) {
      const a = ang(c), big = c % 10 === 0;
      const r1 = R * (big ? 0.83 : 0.88);
      ctx.lineWidth = big ? 2 : 1;
      ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); ctx.lineTo(cx + Math.cos(a) * R * 0.97, cy + Math.sin(a) * R * 0.97); ctx.stroke();
      if (big) {
        ctx.font = `${Math.max(10, R * 0.06)}px ${SANS}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(c === 0 ? '0' : (c > 0 ? '+' : '−') + Math.abs(c), cx + Math.cos(a) * R * 0.74, cy + Math.sin(a) * R * 0.74);
      }
    }
    ctx.font = `${R * 0.08}px ${SERIF}`; ctx.fillStyle = '#6b655a';
    ctx.fillText('♭', cx + Math.cos(ang(-44)) * R * 0.6, cy + Math.sin(ang(-44)) * R * 0.6);
    ctx.fillText('♯', cx + Math.cos(ang(44)) * R * 0.6, cy + Math.sin(ang(44)) * R * 0.6);
    // Note on the face
    const ns = Math.min(R * 0.3, h * 0.2);
    noteText(ctx, st, w * 0.05, h * 0.9, ns, st.has ? C.ink : C.dim, 'left');
    ctx.fillStyle = tuneColor(st); ctx.font = `600 ${ns * 0.42}px ${SANS}`; ctx.textAlign = 'right';
    if (isIn(st)) ctx.font = `600 ${Math.min(ns * 0.42, w * 0.045)}px ${SANS}`;
    ctx.fillText(tunaText(st), w * 0.95, h * 0.9);
    // Needle
    const a = ang(clamp(needle, -55, 55));
    ctx.strokeStyle = '#b3261e'; ctx.lineWidth = Math.max(2, R * 0.012); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * R * 0.98, cy + Math.sin(a) * R * 0.98); ctx.stroke();
    ctx.fillStyle = '#2a2722'; ctx.beginPath(); ctx.arc(cx, cy, R * 0.04, 0, 7); ctx.fill();
    small(ctx, st.label || '', cx, cy + R * 0.14, Math.max(12, Math.min(w, h) * 0.04), '#8b8577');
  }

  // 5. Big readout: large note and exact cents.
  function big(ctx, w, h, st) {
    bg(ctx, w, h);
    const col = tuneColor(st);
    const ns = Math.min(h * 0.48, w * 0.3);
    noteText(ctx, st, w * 0.5, h * 0.52, ns, st.has ? C.ink : C.dim);
    const cs = Math.min(h * 0.14, w * 0.1);
    ctx.fillStyle = col; ctx.font = `600 ${cs}px ${SANS}`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.fillText(st.has ? centsText(st) : '—', w / 2, h * 0.72);
    // Thin scale bar
    const bx = w * 0.15, bw = w * 0.7, by = h * 0.8;
    ctx.fillStyle = C.faint; ctx.fillRect(bx, by, bw, 4);
    ctx.fillStyle = C.green; ctx.fillRect(w / 2 - 1, by - 6, 2, 16);
    if (st.has) {
      const x = w / 2 + clamp(st.cents, -50, 50) / 50 * bw / 2;
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, by + 2, 7, 0, 7); ctx.fill();
      const t = Math.abs(st.cents) <= st.window ? TUNA : st.cents < 0 ? 'flat: tune up' : 'sharp: tune down';
      small(ctx, t, w / 2, by + 32, Math.max(13, h * 0.04), col);
    }
    footer(ctx, w, h, st);
  }

  // ---------- Fun displays ----------
  let fishX = 0, fishV = 0, fishFace = 1, wagT = 0, belt = 0, bubX = 0, bubV = 0;
  const bubbles = [];
  // More sensitive near the centre: 5 cents covers about a third of the travel.
  function sens(c) { const a = Math.min(Math.abs(c), 50) / 50; return Math.sign(c) * Math.sqrt(a); }
  function spring(pos, vel, target, dt, k) {
    const damp = 2 * Math.sqrt(k) * 0.9;
    const n = Math.max(1, Math.ceil(dt / 0.004));
    for (let i = 0; i < n; i++) { const s = dt / n; vel += (k * (target - pos) - damp * vel) * s; pos += vel * s; }
    return [pos, vel];
  }

  // A yellowfin tuna, drawn facing right, centred on (x, y), L pixels long.
  function drawTuna(ctx, x, y, L, face, wag, happy) {
    ctx.save();
    ctx.translate(x, y); ctx.scale(face * L, L);
    // Tail, hinged at the narrow part of the body
    ctx.save();
    ctx.translate(-0.37, 0); ctx.rotate(wag);
    ctx.fillStyle = '#22396b';
    ctx.beginPath(); ctx.moveTo(0, -0.025);
    ctx.quadraticCurveTo(-0.06, -0.12, -0.15, -0.24); ctx.quadraticCurveTo(-0.1, -0.08, -0.09, 0);
    ctx.quadraticCurveTo(-0.1, 0.08, -0.15, 0.24); ctx.quadraticCurveTo(-0.06, 0.12, 0, 0.025);
    ctx.closePath(); ctx.fill();
    ctx.restore();
    // Second dorsal and anal fins (the long yellow ones)
    ctx.fillStyle = '#f2c230';
    ctx.beginPath(); ctx.moveTo(-0.02, -0.16); ctx.lineTo(-0.1, -0.33); ctx.lineTo(-0.11, -0.15); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-0.04, 0.15); ctx.lineTo(-0.12, 0.31); ctx.lineTo(-0.13, 0.13); ctx.closePath(); ctx.fill();
    // Body
    const g = ctx.createLinearGradient(0, -0.2, 0, 0.18);
    g.addColorStop(0, '#16285a'); g.addColorStop(0.45, '#3d5f9a'); g.addColorStop(0.55, '#b9c6d6'); g.addColorStop(1, '#e8edf3');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(0.5, 0.01);
    ctx.bezierCurveTo(0.36, -0.2, -0.08, -0.21, -0.37, -0.025);
    ctx.lineTo(-0.37, 0.025);
    ctx.bezierCurveTo(-0.08, 0.2, 0.32, 0.18, 0.5, 0.01);
    ctx.closePath(); ctx.fill();
    // Yellow side stripe
    ctx.strokeStyle = 'rgba(242,194,48,.7)'; ctx.lineWidth = 0.018;
    ctx.beginPath(); ctx.moveTo(0.3, -0.04); ctx.bezierCurveTo(0.1, -0.06, -0.15, -0.05, -0.33, -0.015); ctx.stroke();
    // Finlets
    ctx.fillStyle = '#f2c230';
    for (let i = 0; i < 5; i++) {
      const fx = -0.15 - i * 0.045, top = -0.13 + i * 0.022, bot = 0.12 - i * 0.02;
      ctx.beginPath(); ctx.moveTo(fx, top); ctx.lineTo(fx - 0.03, top - 0.035); ctx.lineTo(fx - 0.035, top + 0.01); ctx.fill();
      ctx.beginPath(); ctx.moveTo(fx, bot); ctx.lineTo(fx - 0.03, bot + 0.035); ctx.lineTo(fx - 0.035, bot - 0.01); ctx.fill();
    }
    // First dorsal fin
    ctx.fillStyle = '#22396b';
    ctx.beginPath(); ctx.moveTo(0.2, -0.15); ctx.lineTo(0.12, -0.25); ctx.lineTo(0.05, -0.17); ctx.closePath(); ctx.fill();
    // Long pectoral fin
    ctx.fillStyle = 'rgba(34,57,107,.85)';
    ctx.beginPath(); ctx.moveTo(0.24, 0.02); ctx.quadraticCurveTo(0.08, 0.02, -0.06, 0.06); ctx.quadraticCurveTo(0.1, 0.06, 0.24, 0.05); ctx.fill();
    // Gill and eye
    ctx.strokeStyle = 'rgba(20,30,60,.5)'; ctx.lineWidth = 0.01;
    ctx.beginPath(); ctx.arc(0.43, 0.01, 0.12, Math.PI * 0.72, Math.PI * 1.25); ctx.stroke();
    ctx.fillStyle = '#f5f1e6'; ctx.beginPath(); ctx.arc(0.4, -0.035, 0.03, 0, 7); ctx.fill();
    ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(0.405, -0.035, 0.017, 0, 7); ctx.fill();
    if (happy) { // a little smile
      ctx.strokeStyle = '#111'; ctx.lineWidth = 0.008;
      ctx.beginPath(); ctx.arc(0.455, 0.02, 0.025, 0.2, 1.6); ctx.stroke();
    }
    ctx.restore();
  }

  // 7. Fishy Fish: a tug of war. Two tuna, tails tied to one rope, swim away from each other; the rope's red flag
  // moves with the pitch. Flat = the left fish is winning, sharp = the right. In tune: the flag sits on the centre line.
  function tuna(ctx, w, h, st, dt) {
    const sea = ctx.createLinearGradient(0, 0, 0, h);
    sea.addColorStop(0, '#0d3a5c'); sea.addColorStop(1, '#06182a');
    ctx.fillStyle = sea; ctx.fillRect(0, 0, w, h);
    // light rays
    ctx.fillStyle = 'rgba(255,255,255,.035)';
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(w * (0.15 + i * 0.22), 0); ctx.lineTo(w * (0.25 + i * 0.22), 0); ctx.lineTo(w * (0.05 + i * 0.22), h); ctx.lineTo(w * (-0.05 + i * 0.22), h); ctx.fill(); }
    const cx = w / 2, cy = h * 0.56, span = w * 0.15;
    const inTune = st.has && Math.abs(st.cents) <= st.window;
    // Scale
    ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.lineWidth = 1;
    for (const c of [-50, -20, -10, -5, -2, 0, 2, 5, 10, 20, 50]) {
      const x = cx + sens(c) * span; ctx.beginPath(); ctx.moveTo(x, h * 0.84); ctx.lineTo(x, h * (c % 10 === 0 ? 0.875 : 0.86)); ctx.stroke();
    }
    small(ctx, '♭ tune up', w * 0.16, h * 0.93, Math.max(11, h * 0.032), 'rgba(255,255,255,.4)');
    small(ctx, 'tune down ♯', w * 0.84, h * 0.93, Math.max(11, h * 0.032), 'rgba(255,255,255,.4)');
    // Centre line: where the flag should sit
    ctx.save();
    ctx.strokeStyle = inTune ? C.green : 'rgba(216,180,106,.55)'; ctx.lineWidth = Math.max(2, w * 0.004);
    if (inTune) { ctx.shadowColor = C.green; ctx.shadowBlur = 16; }
    ctx.setLineDash([8, 7]); ctx.beginPath(); ctx.moveTo(cx, h * 0.3); ctx.lineTo(cx, h * 0.82); ctx.stroke();
    ctx.restore();
    // Rope physics: flat pulls left, sharp pulls right
    const target = st.has ? sens(st.cents) * span : fishX * 0.98;
    [fishX, fishV] = spring(fishX, fishV, target, dt, 30);
    const effort = st.has ? Math.min(1, Math.abs(st.cents) / 25) : 0.1;
    const win = !st.has || inTune ? 0 : st.cents < 0 ? -1 : 1;   // which fish is winning
    wagT += dt * (4 + effort * 8);
    const L = Math.min(w * 0.22, h * 0.4), R = w * 0.1, mx = cx + fishX;
    const bob = Math.sin(wagT * 0.7) * L * 0.02;
    const la = mx - R, ra = mx + R;                    // where the rope meets each tail
    const lx = la - L * 0.37, rx = ra + L * 0.37;      // fish centres (the tail hinge is 0.37 L behind the centre)
    // Rope, a little slack when nobody's winning, taut when one is
    const sag = L * (0.07 - effort * 0.05);
    ctx.strokeStyle = '#c9a66b'; ctx.lineWidth = Math.max(2.5, L * 0.03); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(la, cy + bob); ctx.quadraticCurveTo(mx, cy + bob + sag * 2, ra, cy - bob); ctx.stroke();
    ctx.strokeStyle = 'rgba(90,64,30,.6)'; ctx.lineWidth = Math.max(1, L * 0.008);
    for (let i = 1; i < 10; i++) { const t = i / 10, x = la + (ra - la) * t, y = cy + bob * (1 - 2 * t) + sag * 4 * t * (1 - t); ctx.beginPath(); ctx.moveTo(x - L * 0.012, y - L * 0.012); ctx.lineTo(x + L * 0.012, y + L * 0.012); ctx.stroke(); }
    // Red flag hanging from the middle of the rope
    const fy = cy + sag, fl = L * 0.22, flap = Math.sin(wagT * 1.3) * L * 0.02;
    ctx.fillStyle = inTune ? C.green : C.red;
    ctx.beginPath(); ctx.moveTo(mx - L * 0.035, fy); ctx.lineTo(mx + L * 0.035, fy); ctx.lineTo(mx + flap * 0.5, fy + fl); ctx.lineTo(mx - L * 0.01 + flap, fy + fl * 0.8); ctx.closePath(); ctx.fill();
    ctx.lineCap = 'butt';
    // Bubbles from both noses when in tune
    if (inTune && Math.random() < dt * 14) { const left = Math.random() < 0.5; bubbles.push({ x: left ? lx - L * 0.48 : rx + L * 0.48, y: cy - L * 0.02, r: 2 + Math.random() * 5, v: 30 + Math.random() * 40 }); }
    for (let i = bubbles.length - 1; i >= 0; i--) {
      const b = bubbles[i]; b.y -= b.v * dt; b.x += Math.sin(b.y * 0.05) * 0.4;
      if (b.y < -10) { bubbles.splice(i, 1); continue; }
      ctx.strokeStyle = 'rgba(220,240,255,.6)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 7); ctx.stroke();
    }
    // The two fish, facing away from each other. The winner's tail beats hard; the loser's barely keeps up.
    ctx.globalAlpha = st.has ? 1 : 0.45;
    const wagL = Math.sin(wagT * (win === -1 ? 1.6 : 1)) * (win === -1 ? 0.12 + effort * 0.3 : 0.12);
    const wagR = Math.sin(wagT * (win === 1 ? 1.6 : 1) + 1.3) * (win === 1 ? 0.12 + effort * 0.3 : 0.12);
    drawTuna(ctx, lx, cy + bob, L, -1, wagL, inTune || win === -1);
    drawTuna(ctx, rx, cy - bob, L, 1, wagR, inTune || win === 1);
    ctx.globalAlpha = 1;
    // Note and cents
    const ns = Math.min(h * 0.17, w * 0.1);
    noteText(ctx, st, w * 0.05, h * 0.2, ns, st.has ? C.ink : 'rgba(239,230,210,.4)', 'left');
    ctx.fillStyle = tuneColor(st); ctx.font = `600 ${ns * 0.45}px ${SANS}`; ctx.textAlign = 'right';
    if (inTune) ctx.font = `600 ${Math.min(ns * 0.45, w * 0.045)}px ${SANS}`;
    ctx.fillText(tunaText(st), w * 0.95, h * 0.2);
    footer(ctx, w, h, st, 'rgba(255,255,255,.45)');
  }

  // Sushi pieces, side view, each sitting on a coloured kaiten plate. s = size.
  function plate(ctx, x, y, s, col) {
    ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(x, y + s * 0.18, s * 0.62, s * 0.12, 0, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.ellipse(x, y + s * 0.17, s * 0.5, s * 0.07, 0, 0, 7); ctx.fill();
  }
  function rice(ctx, x, y, s) { ctx.fillStyle = '#f7f3ea'; ctx.beginPath(); ctx.roundRect(x - s * 0.38, y - s * 0.12, s * 0.76, s * 0.3, s * 0.13); ctx.fill(); }
  function topping(ctx, x, y, s, col, stripe) {
    ctx.fillStyle = col; ctx.beginPath(); ctx.roundRect(x - s * 0.44, y - s * 0.26, s * 0.88, s * 0.2, s * 0.1); ctx.fill();
    if (!stripe) return;
    ctx.strokeStyle = stripe; ctx.lineWidth = Math.max(1, s * 0.03);
    for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(x + i * s * 0.15 - s * 0.05, y - s * 0.25); ctx.lineTo(x + i * s * 0.15 + s * 0.05, y - s * 0.07); ctx.stroke(); }
  }
  function nori(ctx, x, y, s, w) { ctx.fillStyle = '#1d2a1f'; ctx.fillRect(x - w / 2, y - s * 0.28, w, s * 0.46); }
  const SUSHI = {
    tuna(ctx, x, y, s) { rice(ctx, x, y, s); topping(ctx, x, y, s, '#d6404f', 'rgba(255,220,220,.55)'); },
    salmon(ctx, x, y, s) { rice(ctx, x, y, s); topping(ctx, x, y, s, '#f4874b', 'rgba(255,240,225,.85)'); },
    tamago(ctx, x, y, s) {
      rice(ctx, x, y, s);
      ctx.fillStyle = '#f5cf45'; ctx.beginPath(); ctx.roundRect(x - s * 0.42, y - s * 0.32, s * 0.84, s * 0.26, s * 0.06); ctx.fill();
      ctx.fillStyle = 'rgba(160,100,10,.35)'; ctx.fillRect(x - s * 0.42, y - s * 0.2, s * 0.84, s * 0.02);
      nori(ctx, x, y, s, s * 0.16);
    },
    unagi(ctx, x, y, s) {
      rice(ctx, x, y, s); topping(ctx, x, y, s, '#7a4a25', null);
      ctx.fillStyle = 'rgba(40,20,5,.65)'; ctx.beginPath(); ctx.roundRect(x - s * 0.4, y - s * 0.26, s * 0.8, s * 0.07, s * 0.04); ctx.fill();
      nori(ctx, x, y, s, s * 0.12);
    },
    ebi(ctx, x, y, s) {
      rice(ctx, x, y, s);
      ctx.fillStyle = '#fbefe4'; ctx.beginPath(); ctx.roundRect(x - s * 0.44, y - s * 0.26, s * 0.84, s * 0.2, s * 0.1); ctx.fill();
      ctx.fillStyle = '#f26b3a';
      for (let i = -2; i <= 1; i++) ctx.fillRect(x + i * s * 0.18 - s * 0.02, y - s * 0.26, s * 0.08, s * 0.2);
      ctx.beginPath(); ctx.moveTo(x + s * 0.38, y - s * 0.2); ctx.lineTo(x + s * 0.6, y - s * 0.34); ctx.lineTo(x + s * 0.56, y - s * 0.1); ctx.closePath(); ctx.fill();
    },
    maki(ctx, x, y, s) {
      for (const dx of [-0.24, 0.24]) {
        const cx = x + dx * s, cy = y - s * 0.06, r = s * 0.22;
        ctx.fillStyle = '#1d2a1f'; ctx.beginPath(); ctx.ellipse(cx, cy, r, r * 1.05, 0, 0, 7); ctx.fill();
        ctx.fillStyle = '#f7f3ea'; ctx.beginPath(); ctx.ellipse(cx, cy, r * 0.8, r * 0.85, 0, 0, 7); ctx.fill();
        ctx.fillStyle = '#5fb04a'; ctx.beginPath(); ctx.ellipse(cx, cy, r * 0.32, r * 0.34, 0, 0, 7); ctx.fill();
      }
    },
    ikura(ctx, x, y, s) {
      ctx.fillStyle = '#1d2a1f'; ctx.beginPath(); ctx.roundRect(x - s * 0.36, y - s * 0.22, s * 0.72, s * 0.4, s * 0.12); ctx.fill();
      ctx.fillStyle = '#ff7a2a';
      for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.arc(x - s * 0.26 + i * s * 0.104, y - s * 0.25 - (i % 2) * s * 0.05, s * 0.065, 0, 7); ctx.fill(); }
      ctx.fillStyle = 'rgba(255,255,255,.7)';
      for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.arc(x - s * 0.28 + i * s * 0.104, y - s * 0.27 - (i % 2) * s * 0.05, s * 0.018, 0, 7); ctx.fill(); }
    },
    cucumber(ctx, x, y, s) {
      ctx.fillStyle = '#1d2a1f'; ctx.beginPath(); ctx.roundRect(x - s * 0.34, y - s * 0.2, s * 0.68, s * 0.38, s * 0.1); ctx.fill();
      ctx.fillStyle = '#f7f3ea'; ctx.beginPath(); ctx.ellipse(x, y - s * 0.2, s * 0.32, s * 0.08, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#5fb04a'; ctx.beginPath(); ctx.ellipse(x, y - s * 0.2, s * 0.12, s * 0.04, 0, 0, 7); ctx.fill();
    },
  };
  // Everything but tuna rides the belt. Tuna is served only when you're in tune.
  const BELT = [['salmon', '#3b82c4'], ['tamago', '#4aa35a'], ['ebi', '#c64848'], ['maki', '#8a5cc2'], ['unagi', '#3b82c4'], ['ikura', '#d18b2f'], ['cucumber', '#4aa35a']];
  let served = 0;

  // 8. Sushi belt: a strobe where the plates stop when you're in tune, and the one in front turns into tuna.
  function sushi(ctx, w, h, st, dt) {
    bg(ctx, w, h, '#1a1410');
    const inTune = st.has && Math.abs(st.cents) <= st.window;
    const s = Math.min(w * 0.13, h * 0.24), gap = s * 1.7;
    if (st.has && !inTune) belt += clamp(st.cents, -60, 60) * dt * 7;
    if (inTune) { // glide the nearest plate to the front
      const front = w / 2 - ((belt % gap) + gap) % gap;
      const d = front - Math.round(front / gap) * gap;
      belt += d * Math.min(1, dt * 7);
    }
    served += ((inTune ? 1 : 0) - served) * Math.min(1, dt * (inTune ? 6 : 10));
    // Wooden counter
    const cg = ctx.createLinearGradient(0, h * 0.72, 0, h);
    cg.addColorStop(0, '#6b4a2b'); cg.addColorStop(1, '#3b2816');
    ctx.fillStyle = cg; ctx.fillRect(0, h * 0.72, w, h * 0.28);
    // Belt
    const by = h * 0.6, bh = h * 0.1;
    ctx.fillStyle = '#9aa3ad'; ctx.fillRect(0, by, w, bh);
    ctx.fillStyle = '#6f7882'; ctx.fillRect(0, by + bh * 0.8, w, bh * 0.2);
    const link = Math.max(18, w / 30), off = ((belt % link) + link) % link;
    ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = 1;
    for (let x = -link + off; x < w; x += link) { ctx.beginPath(); ctx.moveTo(x, by); ctx.lineTo(x, by + bh * 0.8); ctx.stroke(); }
    // The front spot
    ctx.fillStyle = `rgba(88,214,141,${0.12 + 0.25 * served})`;
    ctx.beginPath(); ctx.ellipse(w / 2, by + bh * 0.4, s * 0.85, bh * 0.55, 0, 0, 7); ctx.fill();
    // Plates
    const q = Math.floor(belt / gap), poff = belt - q * gap;
    ctx.globalAlpha = st.has ? 1 : 0.5;
    for (let j = 0; j < Math.ceil(w / gap) + 3; j++) {
      const x = poff + (j - 1) * gap, n = j - 1 - q, L = BELT.length;
      const [kind, pcol] = BELT[(((n * 3) % L) + L) % L];
      const y = by - s * 0.2;
      const atFront = Math.abs(x - w / 2) < gap / 2;
      if (atFront && served > 0.5) {
        const pop = 1 + 0.12 * Math.sin(Math.min(1, (served - 0.5) * 2) * Math.PI);
        ctx.save(); ctx.translate(x, y); ctx.scale(pop, pop);
        ctx.shadowColor = C.green; ctx.shadowBlur = 18 * served;
        plate(ctx, 0, 0, s, '#d8b46a'); ctx.shadowBlur = 0; SUSHI.tuna(ctx, 0, 0, s);
        ctx.restore();
      } else { plate(ctx, x, y, s, pcol); SUSHI[kind](ctx, x, y, s); }
    }
    ctx.globalAlpha = 1;
    // Lantern-style sign
    const ns = Math.min(h * 0.2, w * 0.12);
    noteText(ctx, st, w / 2, h * 0.3, ns, st.has ? C.ink : C.dim);
    const msg = !st.has ? '' : inTune ? TUNA + ' ✓' : centsText(st) + (st.cents < 0 ? '  ← tune up' : '  tune down →');
    small(ctx, msg, w / 2, h * 0.4, Math.max(13, h * 0.05), tuneColor(st));
    footer(ctx, w, h, st, 'rgba(255,235,210,.55)');
  }

  // 9. Spirit level: centre the bubble.
  function level(ctx, w, h, st, dt) {
    bg(ctx, w, h, '#14161b');
    const inTune = st.has && Math.abs(st.cents) <= st.window;
    const cx = w / 2, cy = h * 0.58, vw = w * 0.74, vh = Math.min(h * 0.16, w * 0.09);
    // Level body
    ctx.fillStyle = '#d9b44a'; ctx.beginPath(); ctx.roundRect(w * 0.05, cy - vh * 1.1, w * 0.9, vh * 2.2, 10); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,.12)'; ctx.fillRect(w * 0.05, cy + vh * 0.7, w * 0.9, vh * 0.4);
    // Vial
    ctx.fillStyle = '#c8e86a'; ctx.strokeStyle = '#6b7a2e'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(cx - vw / 2, cy - vh / 2, vw, vh, vh / 2); ctx.fill(); ctx.stroke();
    const travel = vw / 2 - vh * 0.7;
    const target = st.has ? sens(st.cents) * travel : bubX * 0.97;
    [bubX, bubV] = spring(bubX, bubV, target, dt, 25);
    // Centre lines
    const gapPx = vh * 0.54 + sens(st.window) * travel;
    ctx.strokeStyle = '#2f3a12'; ctx.lineWidth = 2;
    for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(cx + sx * gapPx, cy - vh / 2); ctx.lineTo(cx + sx * gapPx, cy + vh / 2); ctx.stroke(); }
    // Bubble
    ctx.save();
    ctx.beginPath(); ctx.roundRect(cx - vw / 2, cy - vh / 2, vw, vh, vh / 2); ctx.clip();
    ctx.fillStyle = inTune ? 'rgba(255,255,255,.95)' : 'rgba(255,255,255,.8)';
    ctx.beginPath(); ctx.ellipse(cx + bubX, cy, vh * 0.52, vh * 0.36, 0, 0, 7); ctx.fill();
    ctx.restore();
    if (inTune) { ctx.strokeStyle = C.green; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(cx - vw / 2 - 4, cy - vh / 2 - 4, vw + 8, vh + 8, vh / 2 + 4); ctx.stroke(); }
    const ns = Math.min(h * 0.2, w * 0.12);
    noteText(ctx, st, cx, h * 0.3, ns, st.has ? C.ink : C.dim);
    small(ctx, tunaText(st), cx, cy + vh * 1.9, Math.max(13, h * 0.05), tuneColor(st));
    footer(ctx, w, h, st);
  }


  // 10. Strings: a chromatic tuner that also shows every string and its target note.
  // st.chrom = {note, oct, cents}; st.lanes = [{label, note, oct, changed, gauge: 1 heavier | -1 lighter | 0}];
  // st.near = {lane, cents} for the string you're nearest to, if any. lane.best = {text, ok, dir}: best gauge for the target tension.
  let chromX = 0, chromV = 0, vibT = 0;
  // A small padlock: shut (filled) for a locked string, open for one still being tuned.
  function padlock(ctx, x, y, s, shut, col) {
    ctx.save(); ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = Math.max(1.5, s * 0.12);
    const bw = s * 0.78, bh = s * 0.56, by = y - bh * 0.15, r = bw * 0.28, sx = shut ? x : x + bw * 0.34;
    ctx.beginPath(); ctx.roundRect(x - bw / 2, by, bw, bh, s * 0.1); shut ? ctx.fill() : ctx.stroke();
    ctx.beginPath(); ctx.moveTo(sx - r, by); ctx.lineTo(sx - r, by - s * 0.2); ctx.arc(sx, by - s * 0.2, r, Math.PI, 0); ctx.lineTo(sx + r, shut ? by : by - s * 0.1); ctx.stroke();
    ctx.restore();
  }
  function stringsView(ctx, w, h, st, dt) {
    bg(ctx, w, h);
    const ch = st.chrom, has = st.has && ch;
    const L = st.lanes || [], n = L.length;
    const near = has && st.near ? st.near : null;
    // 0.7.7: the big meter reads the string you're on, against that string's own tuning (cents offsets, sweetener,
    // pedals included), so it agrees with every other display. Off every string, or in Chromatic, it's chromatic.
    const onStr = near && L[near.lane] && !near.free;
    const cst = !has ? { has: false, window: st.window, note: st.note, oct: st.oct }
      : onStr ? { has: true, cents: near.cents, window: st.window, note: L[near.lane].note, oct: L[near.lane].oct }
      : { has: true, cents: near ? near.cents : ch.cents, window: st.window, note: ch.note, oct: ch.oct };
    const col = tuneColor(cst);
    const ns = Math.min(h * 0.17, w * 0.1);
    noteText(ctx, cst, w / 2, h * 0.2, ns, has ? C.ink : C.dim);
    small(ctx, has ? tunaText(cst) : '', w / 2, h * 0.275, Math.max(13, h * 0.05), col);
    const mx0 = w * 0.14, mx1 = w * 0.86, my = h * 0.34, half = (mx1 - mx0) / 2;
    ctx.strokeStyle = C.faint; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(mx0, my); ctx.lineTo(mx1, my); ctx.stroke();
    ctx.fillStyle = C.dim; ctx.font = `${Math.max(10, h * 0.03)}px ${SANS}`; ctx.textAlign = 'center';
    for (const c of [-50, -25, 0, 25, 50]) {
      const x = mx0 + half + c / 50 * half;
      ctx.fillRect(x - 1, my - (c ? 5 : 9), 2, c ? 10 : 18);
      if (c) ctx.fillText((c > 0 ? '+' : '−') + Math.abs(c), x, my + Math.max(16, h * 0.05));
    }
    [chromX, chromV] = spring(chromX, chromV, has ? clamp(cst.cents, -50, 50) / 50 : chromX, dt, 60);
    if (has) { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(mx0 + half + chromX * half, my, Math.max(6, h * 0.022), 0, 7); ctx.fill(); }
    small(ctx, onStr ? 'string ' + L[near.lane].label : 'chromatic', mx0, my - 12, Math.max(10, h * 0.03), C.dim, 'left');
    // The strings: one lane each, drawn as a real string (thickness from its gauge, wound ones wrapped).
    // The one you're playing vibrates and takes the tuning colour.
    if (!n) { footer(ctx, w, h, st); return; }
    const top = h * 0.46, bot = h * 0.9, lh = bot - top, x0 = w * 0.04, lw = (w * 0.92) / n;
    const fs = Math.max(11, Math.min(lw * 0.36, h * 0.06));
    vibT += dt * 55;
    L.forEach((l, k) => {
      const x = x0 + k * lw, cx = x + lw / 2, on = near && near.lane === k;
      const tc = on ? tuneColor({ has: true, cents: near.cents, window: st.window }) : null;
      const ok = on && Math.abs(near.cents) <= st.window;
      ctx.fillStyle = ok ? 'rgba(88,214,141,.18)' : on ? '#1c2029' : '#14171d';
      ctx.beginPath(); ctx.roundRect(x + 2, top, lw - 4, lh, 8); ctx.fill();
      if (on) { ctx.strokeStyle = tc; ctx.lineWidth = 2; ctx.stroke(); }
      else if (st.build && l.sel) { ctx.save(); ctx.setLineDash([5, 4]); ctx.strokeStyle = C.gold; ctx.lineWidth = 2; ctx.stroke(); ctx.restore(); }
      if (st.build) padlock(ctx, cx, top + fs * 2.35, Math.min(lw * 0.34, fs * 0.95), l.lock, l.lock ? C.gold : l.sel ? C.ink : C.dim);
      // the string, between a little nut and saddle
      const sy0 = top + fs * (st.build ? 3.3 : 1.7), sy1 = bot - fs * 3.2;
      // No gauge on file (violin, uke…): guess one from the pitch so low strings still look heavier.
      const lm = ({ C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[l.note[0]] || 0) + (l.note[1] === '#' ? 1 : l.note[1] === 'b' ? -1 : 0) + 12 * (l.oct + 1);
      const tw = clamp((l.g > 0 ? l.g : 0.046 * Math.pow(2, -(lm - 40) / 20)) * 120, 1.2, lw * 0.14);
      ctx.fillStyle = '#3a3d45';
      ctx.fillRect(cx - Math.max(tw * 1.8, 5), sy0 - 3, Math.max(tw * 3.6, 10), 3);
      ctx.fillRect(cx - Math.max(tw * 1.8, 5), sy1, Math.max(tw * 3.6, 10), 3);
      const amp = on ? Math.min(lw * 0.16, 2 + tw * 1.2) : 0;
      const base = l.wound ? '#c2b8a3' : '#d4d8de';
      const path = (a) => {
        ctx.beginPath();
        for (let j = 0; j <= 24; j++) { const t = j / 24, y = sy0 + (sy1 - sy0) * t, xo = a * Math.sin(Math.PI * t); j ? ctx.lineTo(cx + xo, y) : ctx.moveTo(cx + xo, y); }
      };
      ctx.save();
      ctx.lineCap = 'round';
      if (on) {
        // the blur of a vibrating string: faint at both extremes, solid where it is now
        ctx.globalAlpha = 0.22; ctx.strokeStyle = tc; ctx.lineWidth = tw;
        path(amp); ctx.stroke(); path(-amp); ctx.stroke();
        ctx.globalAlpha = 1;
        if (ok) { ctx.shadowColor = C.green; ctx.shadowBlur = 12; }
      } else ctx.globalAlpha = 0.6;
      const a = amp * Math.cos(vibT);
      ctx.strokeStyle = on ? tc : base; ctx.lineWidth = tw;
      path(a); ctx.stroke();
      ctx.shadowBlur = 0;
      if (l.wound && tw >= 2.2) { // the winding
        ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = tw; ctx.lineCap = 'butt';
        ctx.setLineDash([1, Math.max(1.6, tw * 0.45)]); path(a); ctx.stroke(); ctx.setLineDash([]);
      }
      ctx.restore();
      small(ctx, l.label, cx, top + fs * 1.1, fs * 0.75, on ? C.ink : C.dim);
      noteText(ctx, { note: l.note, oct: l.oct }, cx, bot - fs * 1.75, fs * 1.15, st.build && !l.lock && !l.live ? '#55524b' : l.changed ? C.gold : on ? C.ink : '#9a958a');
      if (l.best) {
        const gs = Math.max(9, Math.min(lw * 0.24, fs * 0.72));
        // Narrow lanes (phones): drop the arrow, then the dot, so neighbours never touch. Colour still says change or keep.
        ctx.font = `${gs}px ${SANS}`;
        let t = l.best.ok ? l.best.text : (l.best.dir > 0 ? '▲' : '▼') + l.best.text;
        if (ctx.measureText(t).width > lw - 6) t = l.best.text;
        if (ctx.measureText(t).width > lw - 6) t = l.best.text.slice(1);
        small(ctx, t, cx, bot - fs * 0.45, gs, l.best.ok ? C.green : C.amber);
      }
    });
    if (near) {
      const t = Math.abs(near.cents) <= st.window ? TUNA : (near.cents > 0 ? '+' : '−') + Math.abs(near.cents).toFixed(1) + '¢ on string ' + L[near.lane].label;
      small(ctx, t, w / 2, h * 0.97, Math.max(11, h * 0.04), tuneColor({ has: true, cents: near.cents, window: st.window }));
    } else small(ctx, st.build ? '' : has ? 'Not near a string in this tuning' : (st.label || ''), w / 2, h * 0.97, Math.max(11, h * 0.04), C.dim);
  }

  const STYLES = {
    strings: { name: 'The Tuna', draw: stringsView },
    analog: { name: 'VU', draw: analog },
    led: { name: 'LED', draw: led },
    big: { name: 'Big readout', draw: big },
    tuna: { name: 'Fishy Fish', draw: tuna },
    sushi: { name: 'Sushi belt', draw: sushi },
    level: { name: 'Spirit level', draw: level },
    strobe: { name: 'Strobe', draw: strobe },
    rotary: { name: 'Rotary strobe', draw: rotary },
  };
  return { STYLES, drawTuna, draw(style, ctx, w, h, st, dt) { (STYLES[style] || STYLES.strobe).draw(ctx, w, h, st, dt); } };
})();
