// It's Not a Tuna: string tension maths.
// Tension (lb) = unit weight (lb/in) x (2 x scale (in) x frequency (Hz))^2 / 386.4
// Plain steel unit weight is exact from its density. Wound strings use a fitted
// coefficient (unit weight = c x gauge^2), which lands within a few percent of
// published charts. A string maker's own unit weight can be typed in to override it.
'use strict';

const STRING_TYPES = {
  plain: 'Plain steel',
  nickel: 'Nickel wound',
  stainless: 'Stainless wound',
  pb: 'Phosphor bronze',
  bronze: '80/20 bronze',
  flat: 'Flatwound',
};
const UW_COEF = {
  guitar: { plain: 0.2215, nickel: 0.183, stainless: 0.178, pb: 0.200, bronze: 0.195, flat: 0.205 },
  bass:   { plain: 0.2215, nickel: 0.172, stainless: 0.168, pb: 0.190, bronze: 0.185, flat: 0.190 },
};
const DEFAULT_TARGET = { guitar: 17, steel: 26, bass: 40 }; // lb per string

function unitWeightEst(gauge, type, kind) {
  const t = UW_COEF[kind === 'bass' ? 'bass' : 'guitar'];
  return (t[type] || t.nickel) * gauge * gauge;
}
function tensionLb(uw, scale, freq) { return uw * Math.pow(2 * scale * freq, 2) / 386.4; }

// The gauge that gives a target tension: plain up to .019 (guitar and steel), wound above.
function suggestGauge(targetLb, scale, freq, family, kind) {
  const need = targetLb * 386.4 / Math.pow(2 * scale * freq, 2);
  const t = UW_COEF[kind === 'bass' ? 'bass' : 'guitar'];
  const plain = Math.sqrt(need / t.plain);
  // Plain strings come in half sizes (.0095, .0115, .0135...); wound ones in whole thousandths.
  if (kind !== 'bass' && plain <= 0.0195) return { gauge: Math.max(0.007, Math.round(plain * 2000) / 2000), type: 'plain' };
  const g = Math.sqrt(need / (t[family] || t.nickel));
  return { gauge: Math.max(0.017, Math.round(g * 1000) / 1000), type: family || 'nickel' };
}

// Typical sets for the presets, string 1 first: [thousandths, type]. p = plain, n = nickel, b = phosphor bronze.
function G(spec) {
  return spec.trim().split(/\s+/).map(t => ({ gauge: parseInt(t, 10) / 1000, type: { p: 'plain', n: 'nickel', b: 'pb' }[t.slice(-1)] }));
}
const PRESET_GAUGES = {
  'steel-e9-10': G('13p 15p 11p 14p 17p 20p 24n 28n 32n 36n'),
  'steel-e9-12': G('13p 15p 11p 14p 17p 20p 24n 28n 32n 36n 42n 52n'),
  'gtr6-std': G('10p 13p 17p 26n 36n 46n'),
  'gtr6-half': G('10p 13p 17p 26n 36n 46n'),
  'gtr6-whole': G('11p 14p 18p 28n 38n 49n'),
  'gtr6-dropd': G('10p 13p 17p 26n 36n 46n'),
  'gtr6-dropc': G('10p 13p 17p 30n 42n 52n'),
  'gtr6-dadgad': G('10p 13p 17p 26n 36n 46n'),
  'gtr6-openg': G('10p 13p 17p 26n 36n 46n'),
  'gtr6-opend': G('10p 13p 17p 26n 36n 46n'),
  'gtr6-opene': G('10p 13p 17p 26n 36n 46n'),
  'gtr6-openc': G('10p 13p 17p 30n 42n 52n'),
  'gtr7-std': G('10p 13p 17p 26n 36n 46n 59n'),
  'gtr7-dropa': G('10p 13p 17p 26n 36n 46n 64n'),
  'gtr8-std': G('10p 13p 17p 26n 36n 46n 64n 80n'),
  'gtr12-std': G('10p 10p 14p 14p 23b 8p 30b 12p 39b 18p 47b 27b'),
  'gtr12-dropd': G('10p 10p 14p 14p 23b 8p 30b 12p 39b 18p 47b 27b'),
  'bass4-std': G('45n 65n 80n 105n'),
  'bass4-dropd': G('45n 65n 80n 105n'),
  'bass4-half': G('45n 65n 80n 105n'),
  'bass4-bead': G('65n 80n 105n 130n'),
  'bass5-std': G('45n 65n 80n 100n 130n'),
  'bass5-highc': G('30n 45n 65n 80n 105n'),
  'bass6-std': G('32n 45n 65n 80n 100n 130n'),
};

if (typeof module !== 'undefined') module.exports = { STRING_TYPES, UW_COEF, unitWeightEst, tensionLb, suggestGauge, PRESET_GAUGES };
