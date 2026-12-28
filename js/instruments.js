// It's Not a Tuna: notes, instruments and preset tunings.
// Strings are stored in string-number order: string 1 first (the highest
// string on a guitar, the far string on a pedal steel).
'use strict';

const NOTES_SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const NOTES_FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];

function noteIndex(name) {
  let i = NOTES_SHARP.indexOf(name);
  if (i < 0) i = NOTES_FLAT.indexOf(name);
  return i;
}
function noteMidi(st) { return (st.oct + 1) * 12 + noteIndex(st.note); }
function midiNote(m) { return { note: NOTES_SHARP[((m % 12) + 12) % 12], oct: Math.floor(m / 12) - 1 }; }

// "E4 B3 G3" -> [{note, oct, cents}], optional label with a colon: "3a:G3"
function S(spec) {
  return spec.trim().split(/\s+/).map(tok => {
    let label;
    if (tok.includes(':')) [label, tok] = tok.split(':');
    const m = tok.match(/^([A-G]#?)(-?\d)$/);
    if (!m) throw new Error('bad note ' + tok);
    const s = { note: m[1], oct: +m[2], cents: 0 };
    if (label) s.label = label;
    return s;
  });
}

// Changes (pedals and knee levers). shifts: string number (1-based) -> semitones,
// or [full, indent] for a string that also has an indent (half-stop) part way.
function C(id, name, kind, shifts) {
  const out = { id, name, kind, shifts: {} };
  for (const [n, v] of Object.entries(shifts)) {
    const sh = { semi: Array.isArray(v) ? v[0] : v, cents: 0 };
    if (Array.isArray(v)) sh.indent = { semi: v[1], cents: 0 };
    out.shifts[n - 1] = sh;
  }
  return out;
}

const KNEE_KINDS = ['LKL', 'LKR', 'LKV', 'RKL', 'RKR', 'RKV'];
const KNEE_NAMES = {
  LKL: 'Left knee left', LKR: 'Left knee right', LKV: 'Left knee vertical',
  RKL: 'Right knee left', RKR: 'Right knee right', RKV: 'Right knee vertical',
};

// Bryce's E9: 10 strings, 3 pedals, 4 knee levers.
const E9_CHANGES = [
  C('A', 'A', 'pedal', { 5: 2, 10: 2 }),
  C('B', 'B', 'pedal', { 3: 1, 6: 1 }),
  C('C', 'C', 'pedal', { 4: 2, 5: 2 }),
  C('LKL', 'LKL', 'LKL', { 4: 1, 8: 1 }),
  C('LKR', 'LKR', 'LKR', { 4: -1, 8: -1 }),
  C('RKL', 'RKL', 'RKL', { 1: [2, 1], 2: 1, 6: -1 }),   // string 1: G# full, G at the indent
  C('RKR', 'RKR', 'RKR', { 2: [-2, -1], 9: -1 }),       // string 2: C# full, D at the indent
];

// The instruments, in menu order. counts: how many strings it comes in (pairs count as two).
// type drives the string order on screen and the tension maths: 'steel' shows string 1 on the left.
// tension: false for nylon, gut and orchestral strings, where steel-string tension maths doesn't apply.
const INSTRUMENTS = [
  { k: 'guitar', name: 'Guitar', type: 'guitar', counts: [5, 6, 7, 8, 9, 10, 11, 12], def: 6 },
  { k: 'bass', name: 'Bass guitar', type: 'bass', counts: [4, 5, 6], def: 4 },
  { k: 'steel', name: 'Pedal steel', type: 'steel', counts: [10, 11, 12], def: 10, pedals: true, sweeten: true },
  { k: 'lap', name: 'Lap steel', type: 'steel', counts: [6], def: 6, sweeten: true },
  { k: 'banjo', name: 'Banjo', type: 'guitar', counts: [4, 5], def: 5 },
  { k: 'uke', name: 'Ukulele', type: 'guitar', counts: [4], def: 4, tension: false },
  { k: 'bouzouki', name: 'Bouzouki', type: 'guitar', counts: [6, 8], def: 8, pairs: true },
  { k: 'mandolin', name: 'Mandolin', type: 'guitar', counts: [8], def: 8, pairs: true },
  { k: 'violin', name: 'Violin', type: 'guitar', counts: [4], def: 4, tension: false },
  { k: 'cello', name: 'Cello', type: 'bass', counts: [4], def: 4, tension: false },
  { k: 'dbass', name: 'Double bass', type: 'bass', counts: [4, 5], def: 4, tension: false },
];
const instInfo = k => INSTRUMENTS.find(x => x.k === k) || INSTRUMENTS[0];
// Pairs: "D4/D3" is a course of two strings, the second an octave or unison partner (labelled 1 and 1o).
function PS(spec) {
  const out = [];
  spec.trim().split(/\s+/).forEach((tok, i) => {
    const [a, b] = tok.split('/');
    out.push(...S(`${i + 1}:${a} ${i + 1}o:${b || a}`));
  });
  return out;
}
function P(inst, id, name, scale, strings, extra) {
  return Object.assign({ id, inst, name, type: instInfo(inst).type, scale, strings: typeof strings === 'string' ? S(strings) : strings }, extra || {});
}

const PRESETS = [
  // Guitar (string 1 first)
  P('guitar', 'gtr5-openg', 'Open G, 5-string (GDGBD)', 25.5, 'D4 B3 G3 D3 G2'),
  P('guitar', 'gtr5-opena', 'Open A, 5-string (AEAC#E)', 25.5, 'E4 C#4 A3 E3 A2'),
  P('guitar', 'gtr6-std', 'Standard (EADGBE)', 25.5, 'E4 B3 G3 D3 A2 E2'),
  P('guitar', 'gtr6-half', 'Half step down', 25.5, 'D#4 A#3 F#3 C#3 G#2 D#2'),
  P('guitar', 'gtr6-whole', 'Whole step down', 25.5, 'D4 A3 F3 C3 G2 D2'),
  P('guitar', 'gtr6-dropd', 'Drop D', 25.5, 'E4 B3 G3 D3 A2 D2'),
  P('guitar', 'gtr6-dropc', 'Drop C', 25.5, 'D4 A3 F3 C3 G2 C2'),
  P('guitar', 'gtr6-dadgad', 'DADGAD', 25.5, 'D4 A3 G3 D3 A2 D2'),
  P('guitar', 'gtr6-openg', 'Open G (DGDGBD)', 25.5, 'D4 B3 G3 D3 G2 D2'),
  P('guitar', 'gtr6-opend', 'Open D (DADF#AD)', 25.5, 'D4 A3 F#3 D3 A2 D2'),
  P('guitar', 'gtr6-opene', 'Open E (EBEG#BE)', 25.5, 'E4 B3 G#3 E3 B2 E2'),
  P('guitar', 'gtr6-opena', 'Open A (EAEAC#E)', 25.5, 'E4 C#4 A3 E3 A2 E2'),
  P('guitar', 'gtr6-openc', 'Open C (CGCGCE)', 25.5, 'E4 C4 G3 C3 G2 C2'),
  P('guitar', 'gtr6-opendm', 'Open D minor (DADFAD)', 25.5, 'D4 A3 F3 D3 A2 D2'),
  P('guitar', 'gtr7-std', 'Standard (BEADGBE)', 25.5, 'E4 B3 G3 D3 A2 E2 B1'),
  P('guitar', 'gtr7-dropa', 'Drop A', 25.5, 'E4 B3 G3 D3 A2 E2 A1'),
  P('guitar', 'gtr7-openg', 'Russian open G (DGBDGBD)', 25.5, 'D4 B3 G3 D3 B2 G2 D2'),
  P('guitar', 'gtr8-std', 'Standard (F#BEADGBE)', 27, 'E4 B3 G3 D3 A2 E2 B1 F#1'),
  P('guitar', 'gtr8-drope', 'Drop E', 27, 'E4 B3 G3 D3 A2 E2 B1 E1'),
  P('guitar', 'gtr9-std', 'Extended range (C#F#BEADGBE)', 28, 'E4 B3 G3 D3 A2 E2 B1 F#1 C#1'),
  P('guitar', 'gtr10-yepes', '10-string classical (Yepes)', 25.6, 'E4 B3 G3 D3 A2 E2 C2 A#1 G#1 F#1'),
  P('guitar', 'gtr11-alto', '11-string, diatonic basses', 25.6, 'E4 B3 G3 D3 A2 E2 D2 C2 B1 A1 G1'),
  P('guitar', 'gtr12-std', 'Standard, 6 pairs', 25.5, PS('E4/E4 B3/B3 G3/G4 D3/D4 A2/A3 E2/E3')),
  P('guitar', 'gtr12-dropd', 'Drop D, 6 pairs', 25.5, PS('E4/E4 B3/B3 G3/G4 D3/D4 A2/A3 D2/D3')),
  P('guitar', 'gtr12-dadgad', 'DADGAD, 6 pairs', 25.5, PS('D4/D4 A3/A3 G3/G4 D3/D4 A2/A3 D2/D3')),
  P('guitar', 'gtr12-openg', 'Open G, 6 pairs', 25.5, PS('D4/D4 B3/B3 G3/G4 D3/D4 G2/G3 D2/D3')),
  P('guitar', 'gtr12-opend', 'Open D, 6 pairs', 25.5, PS('D4/D4 A3/A3 F#3/F#4 D3/D4 A2/A3 D2/D3')),

  // Bass guitar
  P('bass', 'bass4-std', 'Standard (EADG)', 34, 'G2 D2 A1 E1'),
  P('bass', 'bass4-dropd', 'Drop D', 34, 'G2 D2 A1 D1'),
  P('bass', 'bass4-half', 'Half step down', 34, 'F#2 C#2 G#1 D#1'),
  P('bass', 'bass4-dropc', 'Drop C', 34, 'F2 C2 G1 C1'),
  P('bass', 'bass4-bead', 'BEAD', 35, 'D2 A1 E1 B0'),
  P('bass', 'bass4-tenor', 'Tenor (ADGC)', 34, 'C3 G2 D2 A1'),
  P('bass', 'bass5-std', 'Standard (BEADG)', 35, 'G2 D2 A1 E1 B0'),
  P('bass', 'bass5-highc', 'High C (EADGC)', 34, 'C3 G2 D2 A1 E1'),
  P('bass', 'bass6-std', 'Standard (BEADGC)', 35, 'C3 G2 D2 A1 E1 B0'),

  // Pedal steel
  P('steel', 'steel-e9-10', 'E9 (3 pedals, 4 knees)', 24, 'F#4 D#4 G#4 E4 B3 G#3 F#3 E3 D3 B2', { changes: E9_CHANGES }),
  P('steel', 'steel-c6-10', 'C6', 24, 'D4 E4 C4 A3 G3 E3 C3 A2 F2 C2', { changes: [] }),
  P('steel', 'steel-e9-11', 'E9 with low E', 24, 'F#4 D#4 G#4 E4 B3 G#3 F#3 E3 D3 B2 E2', { changes: E9_CHANGES }),
  P('steel', 'steel-e9-12', 'E9 extended', 24, 'F#4 D#4 G#4 E4 B3 G#3 F#3 E3 D3 B2 G#2 E2', { changes: E9_CHANGES }),
  P('steel', 'steel-c6-12', 'C6 extended', 24, 'G4 E4 D4 C4 A3 G3 E3 C3 A2 F2 C2 G1', { changes: [] }),
  P('steel', 'steel-uni-12', 'Universal (E9/B6)', 24, 'F#4 D#4 G#4 E4 B3 G#3 F#3 E3 B2 G#2 E2 B1', { changes: [] }),

  // Lap steel
  P('lap', 'lap-c6', 'C6 (CEGACE)', 22.5, 'E4 C4 A3 G3 E3 C3'),
  P('lap', 'lap-a6', 'A6 (C#EF#AC#E)', 22.5, 'E4 C#4 A3 F#3 E3 C#3'),
  P('lap', 'lap-e7', 'E7 (BDEG#BE)', 22.5, 'E4 B3 G#3 E3 D3 B2'),
  P('lap', 'lap-openg', 'Open G (GBDGBD)', 22.5, 'D4 B3 G3 D3 B2 G2'),
  P('lap', 'lap-opend', 'Open D (DADF#AD)', 22.5, 'D4 A3 F#3 D3 A2 D2'),
  P('lap', 'lap-opene', 'Open E (EBEG#BE)', 22.5, 'E4 B3 G#3 E3 B2 E2'),

  // Banjo (5-string: string 5 is the short high drone)
  P('banjo', 'banjo4-tenor', 'Tenor (CGDA)', 22, 'A4 D4 G3 C3'),
  P('banjo', 'banjo4-irish', 'Irish tenor (GDAE)', 23, 'E4 A3 D3 G2'),
  P('banjo', 'banjo4-plectrum', 'Plectrum (CGBD)', 26.25, 'D4 B3 G3 C3'),
  P('banjo', 'banjo4-chicago', 'Chicago (DGBE)', 22, 'E4 B3 G3 D3'),
  P('banjo', 'banjo5-openg', 'Open G (gDGBD)', 26.25, 'D4 B3 G3 D3 G4'),
  P('banjo', 'banjo5-doublec', 'Double C (gCGCD)', 26.25, 'D4 C4 G3 C3 G4'),
  P('banjo', 'banjo5-sawmill', 'Sawmill / G modal (gDGCD)', 26.25, 'D4 C4 G3 D3 G4'),
  P('banjo', 'banjo5-openc', 'Open C (gCGBD)', 26.25, 'D4 B3 G3 C3 G4'),
  P('banjo', 'banjo5-opend', 'Open D (f#DF#AD)', 26.25, 'D4 A3 F#3 D3 F#4'),

  // Ukulele
  P('uke', 'uke-std', 'Standard, high G (GCEA)', 15, 'A4 E4 C4 G4'),
  P('uke', 'uke-lowg', 'Low G (GCEA)', 17, 'A4 E4 C4 G3'),
  P('uke', 'uke-d', 'D tuning (ADF#B)', 13, 'B4 F#4 D4 A4'),
  P('uke', 'uke-bari', 'Baritone (DGBE)', 19, 'E4 B3 G3 D3'),

  // Bouzouki (pairs)
  P('bouzouki', 'bouz-greek3', 'Greek trichordo (DAD)', 26, PS('D4/D4 A3/A3 D3/D4')),
  P('bouzouki', 'bouz-irish-gdad', 'Irish (GDAD)', 25.5, PS('D4/D4 A3/A3 D3/D4 G2/G3')),
  P('bouzouki', 'bouz-irish-gdae', 'Irish (GDAE)', 25.5, PS('E4/E4 A3/A3 D3/D4 G2/G3')),
  P('bouzouki', 'bouz-irish-adad', 'Irish (ADAD)', 25.5, PS('D4/D4 A3/A3 D3/D4 A2/A3')),
  P('bouzouki', 'bouz-greek4', 'Greek tetrachordo (CFAD)', 26, PS('D4/D4 A3/A3 F3/F4 C3/C4')),

  // Mandolin (pairs)
  P('mandolin', 'mando-std', 'Standard (GDAE)', 13.9, PS('E5 A4 D4 G3')),
  P('mandolin', 'mando-aeae', 'Cross tuning (AEAE)', 13.9, PS('E5 A4 E4 A3')),
  P('mandolin', 'mando-gdgd', 'Cross tuning (GDGD)', 13.9, PS('D5 G4 D4 G3')),
  P('mandolin', 'mando-openg', 'Open G (GDGB)', 13.9, PS('B4 G4 D4 G3')),

  // Violin, cello, double bass
  P('violin', 'vln-std', 'Standard (GDAE)', 12.9, 'E5 A4 D4 G3'),
  P('violin', 'vln-aeae', 'Cross tuning (AEAE)', 12.9, 'E5 A4 E4 A3'),
  P('violin', 'vln-adae', 'Cross tuning (ADAE)', 12.9, 'E5 A4 D4 A3'),
  P('violin', 'vln-gdgd', 'Cross tuning (GDGD)', 12.9, 'D5 G4 D4 G3'),
  P('cello', 'cello-std', 'Standard (CGDA)', 27.2, 'A3 D3 G2 C2'),
  P('dbass', 'dbass-std', 'Orchestral (EADG)', 41.3, 'G2 D2 A1 E1'),
  P('dbass', 'dbass-solo', 'Solo (F#BEA)', 41.3, 'A2 E2 B1 F#1'),
  P('dbass', 'dbass5-lowb', '5-string, low B (BEADG)', 41.3, 'G2 D2 A1 E1 B0'),
  P('dbass', 'dbass5-highc', '5-string, high C (EADGC)', 41.3, 'C3 G2 D2 A1 E1'),
];

// Just-intonation offsets from equal temperament, in cents, by semitones above the root.
const JI_CENTS = [0, 11.73, 3.91, 15.64, -13.69, -1.96, -9.78, 1.96, 13.69, -15.64, 17.6, -11.73];

if (typeof module !== 'undefined') module.exports = { PRESETS, INSTRUMENTS, NOTES_SHARP, noteMidi, JI_CENTS };
