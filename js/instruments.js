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

const PRESETS = [
  // Pedal steel
  { id: 'steel-e9-10', cat: 'Pedal steel', name: 'E9, 10 strings (3 pedals, 4 knees)', type: 'steel', scale: 24,
    strings: S('F#4 D#4 G#4 E4 B3 G#3 F#3 E3 D3 B2'), changes: E9_CHANGES },
  { id: 'steel-e9-12', cat: 'Pedal steel', name: 'E9 extended, 12 strings', type: 'steel', scale: 24,
    strings: S('F#4 D#4 G#4 E4 B3 G#3 F#3 E3 D3 B2 G#2 E2'), changes: E9_CHANGES },
  { id: 'steel-c6-10', cat: 'Pedal steel', name: 'C6, 10 strings (no changes yet)', type: 'steel', scale: 24,
    strings: S('D4 E4 C4 A3 G3 E3 C3 A2 F2 C2'), changes: [] },
  { id: 'steel-c6-12', cat: 'Pedal steel', name: 'C6, 12 strings (no changes yet)', type: 'steel', scale: 24,
    strings: S('G4 E4 D4 C4 A3 G3 E3 C3 A2 F2 C2 G1'), changes: [] },

  // Guitar
  { id: 'gtr6-std', cat: '6-string guitar', name: 'Standard (EADGBE)', type: 'guitar', scale: 25.5, strings: S('E4 B3 G3 D3 A2 E2') },
  { id: 'gtr6-half', cat: '6-string guitar', name: 'Half step down', type: 'guitar', scale: 25.5, strings: S('D#4 A#3 F#3 C#3 G#2 D#2') },
  { id: 'gtr6-whole', cat: '6-string guitar', name: 'Whole step down', type: 'guitar', scale: 25.5, strings: S('D4 A3 F3 C3 G2 D2') },
  { id: 'gtr6-dropd', cat: '6-string guitar', name: 'Drop D', type: 'guitar', scale: 25.5, strings: S('E4 B3 G3 D3 A2 D2') },
  { id: 'gtr6-dropc', cat: '6-string guitar', name: 'Drop C', type: 'guitar', scale: 25.5, strings: S('D4 A3 F3 C3 G2 C2') },
  { id: 'gtr6-dadgad', cat: '6-string guitar', name: 'DADGAD', type: 'guitar', scale: 25.5, strings: S('D4 A3 G3 D3 A2 D2') },
  { id: 'gtr6-openg', cat: '6-string guitar', name: 'Open G', type: 'guitar', scale: 25.5, strings: S('D4 B3 G3 D3 G2 D2') },
  { id: 'gtr6-opend', cat: '6-string guitar', name: 'Open D', type: 'guitar', scale: 25.5, strings: S('D4 A3 F#3 D3 A2 D2') },
  { id: 'gtr6-opene', cat: '6-string guitar', name: 'Open E', type: 'guitar', scale: 25.5, strings: S('E4 B3 G#3 E3 B2 E2') },
  { id: 'gtr6-openc', cat: '6-string guitar', name: 'Open C', type: 'guitar', scale: 25.5, strings: S('E4 C4 G3 C3 G2 C2') },
  { id: 'gtr7-std', cat: '7 and 8-string guitar', name: '7-string standard (BEADGBE)', type: 'guitar', scale: 25.5, strings: S('E4 B3 G3 D3 A2 E2 B1') },
  { id: 'gtr7-dropa', cat: '7 and 8-string guitar', name: '7-string drop A', type: 'guitar', scale: 25.5, strings: S('E4 B3 G3 D3 A2 E2 A1') },
  { id: 'gtr8-std', cat: '7 and 8-string guitar', name: '8-string standard (F#BEADGBE)', type: 'guitar', scale: 27, strings: S('E4 B3 G3 D3 A2 E2 B1 F#1') },
  { id: 'gtr12-std', cat: '12-string guitar', name: '12-string standard', type: 'guitar', scale: 25.5,
    strings: S('1:E4 1o:E4 2:B3 2o:B3 3:G3 3o:G4 4:D3 4o:D4 5:A2 5o:A3 6:E2 6o:E3') },
  { id: 'gtr12-dropd', cat: '12-string guitar', name: '12-string drop D', type: 'guitar', scale: 25.5,
    strings: S('1:E4 1o:E4 2:B3 2o:B3 3:G3 3o:G4 4:D3 4o:D4 5:A2 5o:A3 6:D2 6o:D3') },

  // Bass
  { id: 'bass4-std', cat: 'Bass', name: '4-string standard (EADG)', type: 'bass', scale: 34, strings: S('G2 D2 A1 E1') },
  { id: 'bass4-dropd', cat: 'Bass', name: '4-string drop D', type: 'bass', scale: 34, strings: S('G2 D2 A1 D1') },
  { id: 'bass4-half', cat: 'Bass', name: '4-string half step down', type: 'bass', scale: 34, strings: S('F#2 C#2 G#1 D#1') },
  { id: 'bass4-bead', cat: 'Bass', name: '4-string BEAD', type: 'bass', scale: 35, strings: S('D2 A1 E1 B0') },
  { id: 'bass5-std', cat: 'Bass', name: '5-string standard (BEADG)', type: 'bass', scale: 35, strings: S('G2 D2 A1 E1 B0') },
  { id: 'bass5-highc', cat: 'Bass', name: '5-string high C (EADGC)', type: 'bass', scale: 34, strings: S('C3 G2 D2 A1 E1') },
  { id: 'bass6-std', cat: 'Bass', name: '6-string standard (BEADGC)', type: 'bass', scale: 35, strings: S('C3 G2 D2 A1 E1 B0') },
];

// Just-intonation offsets from equal temperament, in cents, by semitones above the root.
const JI_CENTS = [0, 11.73, 3.91, 15.64, -13.69, -1.96, -9.78, 1.96, 13.69, -15.64, 17.6, -11.73];

if (typeof module !== 'undefined') module.exports = { PRESETS, NOTES_SHARP, noteMidi, JI_CENTS };
