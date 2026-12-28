// It's Not a Tuna: pitch detection.
// McLeod Pitch Method (normalised square difference function) computed with an
// FFT, parabolic peak interpolation, then refined on a later multiple of the
// period so the error is divided by that multiple.
// The whole factory is turned into a string and loaded into the AudioWorklet,
// so it must not reference anything outside itself.
'use strict';

function PitchCoreFactory() {
  function makeFFT(n) {
    const levels = Math.round(Math.log2(n));
    const cos = new Float64Array(n / 2), sin = new Float64Array(n / 2);
    for (let i = 0; i < n / 2; i++) { cos[i] = Math.cos(2 * Math.PI * i / n); sin[i] = Math.sin(2 * Math.PI * i / n); }
    const rev = new Uint32Array(n);
    for (let i = 0; i < n; i++) { let r = 0, x = i; for (let j = 0; j < levels; j++) { r = (r << 1) | (x & 1); x >>= 1; } rev[i] = r; }
    return function transform(re, im, inverse) {
      for (let i = 0; i < n; i++) {
        const j = rev[i];
        if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
      }
      for (let size = 2; size <= n; size <<= 1) {
        const half = size >> 1, step = n / size;
        for (let i = 0; i < n; i += size) {
          for (let j = i, k = 0; j < i + half; j++, k += step) {
            const c = cos[k], s = inverse ? sin[k] : -sin[k], l = j + half;
            const tre = re[l] * c - im[l] * s, tim = re[l] * s + im[l] * c;
            re[l] = re[j] - tre; im[l] = im[j] - tim; re[j] += tre; im[j] += tim;
          }
        }
      }
    };
  }

  class Detector {
    constructor(sampleRate, opts) {
      opts = opts || {};
      this.sr = sampleRate;
      this.W = opts.window || 4096;
      this.N = this.W * 2;
      this.fft = makeFFT(this.N);
      this.re = new Float64Array(this.N);
      this.im = new Float64Array(this.N);
      this.x = new Float64Array(this.W);
      this.nsdf = new Float64Array(this.W);
      this.minF = opts.minF || 25;
      this.maxF = opts.maxF || 2000;
      this.k = opts.k || 0.9;
      this.long = opts.long || this.W * 2;
      this.y = new Float64Array(this.long);
      this.hann = {};
      for (const L of [this.W, this.long]) {
        const h = new Float64Array(L);
        for (let i = 0; i < L; i++) h[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (L - 1));
        this.hann[L] = h;
      }
    }

    // Power of a single DFT bin at any frequency, over the windowed signal y[0..L).
    power(L, f) {
      const y = this.y, w = 2 * Math.PI * f / this.sr, c = Math.cos(w), s = Math.sin(w);
      let cr = 1, ci = 0, re = 0, im = 0;
      for (let i = 0; i < L; i++) {
        const v = y[i];
        re += v * cr; im += v * ci;
        const t = cr * c - ci * s; ci = cr * s + ci * c; cr = t;
      }
      return re * re + im * im;
    }

    // Find the exact top of a spectral peak near fc (two rounds of log-parabolic fitting).
    peakAt(L, fc) {
      let f = fc;
      const bin = this.sr / L;
      for (const step of [0.5, 0.15]) {
        const d = step * bin;
        const a = Math.log(this.power(L, f - d) + 1e-30);
        const b = Math.log(this.power(L, f) + 1e-30);
        const c = Math.log(this.power(L, f + d) + 1e-30);
        const den = a - 2 * b + c;
        if (!(den < 0)) break;
        f += Math.max(-1.5, Math.min(1.5, 0.5 * (a - c) / den)) * d;
      }
      return { f, e: this.power(L, f) };
    }

    // Refine a coarse estimate from the first three harmonics. Low notes use the long buffer.
    refine(buf, f0) {
      const L = f0 < 80 ? this.long : this.W;
      const off = buf.length - L, y = this.y, win = this.hann[L];
      let mean = 0;
      for (let i = 0; i < L; i++) mean += buf[off + i];
      mean /= L;
      for (let i = 0; i < L; i++) y[i] = (buf[off + i] - mean) * win[i];
      const est = [];
      let emax = 0;
      for (let h = 1; h <= 3; h++) {
        if (h * f0 > this.sr * 0.45) break;
        const p = this.peakAt(L, h * f0);
        est.push({ f: p.f / h, e: p.e });
        if (p.e > emax) emax = p.e;
      }
      let sw = 0, sf = 0;
      for (const q of est) if (q.e > 0.05 * emax) { sw += q.e; sf += q.e * q.f; }
      const f = sw > 0 ? sf / sw : f0;
      return Math.abs(1200 * Math.log2(f / f0)) < 40 ? f : f0;
    }

    interp(p) {
      const n = this.nsdf, a = n[p - 1], b = n[p], c = n[p + 1];
      const d = a - 2 * b + c;
      const shift = d < 0 ? 0.5 * (a - c) / d : 0;
      return { tau: p + shift, value: b - 0.25 * (a - c) * shift };
    }

    // buf: the latest `long` samples, oldest first (a shorter buffer of W also works).
    detect(full) {
      const buf = full.length > this.W ? full.subarray(full.length - this.W) : full;
      const W = this.W, N = this.N, re = this.re, im = this.im, x = this.x, nsdf = this.nsdf;
      let mean = 0;
      for (let i = 0; i < W; i++) mean += buf[i];
      mean /= W;
      let ss = 0;
      for (let i = 0; i < W; i++) { const v = buf[i] - mean; x[i] = v; re[i] = v; ss += v * v; }
      re.fill(0, W); im.fill(0);
      const rms = Math.sqrt(ss / W);
      if (rms < 1e-6) return { f: 0, clarity: 0, rms };

      this.fft(re, im, false);
      for (let i = 0; i < N; i++) { re[i] = re[i] * re[i] + im[i] * im[i]; im[i] = 0; }
      this.fft(re, im, true); // autocorrelation * N

      const searchMax = Math.min(W - 2, Math.ceil(this.sr / this.minF));
      const lagMax = Math.max(searchMax, W >> 1);
      const minLag = Math.max(2, Math.floor(this.sr / this.maxF));
      let m = 2 * ss;
      nsdf[0] = 1;
      for (let t = 1; t <= lagMax + 1; t++) {
        const a = x[t - 1], b = x[W - t];
        m -= a * a + b * b;
        nsdf[t] = m > 1e-12 ? 2 * (re[t] / N) / m : 0;
      }

      // Key maxima: the highest point of each positive lobe after the first zero crossing.
      let t = 1;
      while (t < searchMax && nsdf[t] > 0) t++;
      const peaks = [];
      let nmax = 0;
      while (t < searchMax) {
        while (t < searchMax && nsdf[t] <= 0) t++;
        let pi = -1, pv = -Infinity;
        while (t < searchMax && nsdf[t] > 0) { if (nsdf[t] > pv) { pv = nsdf[t]; pi = t; } t++; }
        if (pi >= minLag && pi < searchMax) { peaks.push(pi); if (pv > nmax) nmax = pv; }
      }
      if (!peaks.length) return { f: 0, clarity: 0, rms };
      const thr = this.k * nmax;
      let p = peaks[0];
      for (const q of peaks) { if (nsdf[q] >= thr) { p = q; break; } }
      let { tau, value } = this.interp(p);

      // Refine on the furthest clean multiple of the period within half the window.
      const kMax = Math.floor((W >> 1) / tau);
      for (let mult = kMax; mult >= 2; mult--) {
        const c = Math.round(tau * mult);
        let best = -1, bv = -Infinity;
        for (let j = c - 3; j <= c + 3; j++) {
          if (j > 1 && j < lagMax && nsdf[j] > bv && nsdf[j] >= nsdf[j - 1] && nsdf[j] >= nsdf[j + 1]) { bv = nsdf[j]; best = j; }
        }
        if (best > 0 && bv > 0.8 * value) {
          const r = this.interp(best);
          const t2 = r.tau / mult;
          if (Math.abs(t2 - tau) < 0.5) { tau = t2; break; }
        }
      }
      const coarse = this.sr / tau;
      const f = full.length >= this.long || coarse >= 80 ? this.refine(full, coarse) : coarse;
      return { f, coarse, clarity: value, rms };
    }
  }

  return { Detector };
}

if (typeof module !== 'undefined') module.exports = { PitchCoreFactory };
