# It's Not a Tuna (beta 0.5)

A precise instrument tuner for bass, guitar, 12-string and pedal steel.

## Open it
Double-click **Open It's Not a Tuna.command**. It starts a small local server and opens
http://localhost:8790 in your browser. Click **Start listening** and allow the microphone.
Leave the Terminal window open while tuning; close it to stop.

(Browsers only allow the microphone on localhost or https, which is why the launcher exists.
For your phone it needs to be hosted on https, e.g. GitHub Pages; that's Beta 4.)

## What's new in beta 0.5

- **Strings display:** a chromatic tuner on top (nearest note and cents), with every string of the
  tuning and its target note below. The string you're nearest lights up and shows its own offset.
  Held pedals and levers show their changed notes in gold.
- **Instrument, Strings, Tuning:** three menus at the top. Guitar (5 to 12 strings), bass guitar,
  pedal steel, lap steel, banjo, ukulele, bouzouki, mandolin, violin, cello and double bass. Pedals,
  knee levers and the sweetener appear only for pedal steel (the sweetener for lap steel too).
- **Lock strings (The Tuna):** pick "Custom: build in The Tuna" or press Lock strings, play each
  string, and lock it: the exact pitch you play (note and cents) becomes that string. Then save.
- **Sushi belt:** salmon, tamago, ebi, maki, unagi, ikura and cucumber ride the belt; when you're in
  tune the belt stops and the plate in front turns into tuna.
- **Tensions:** Transpose (what-if, up or down 12 semitones, with Apply to tuning), Equal tension
  on/off with a target (default 20 lb for guitar and steel), a For target column with heavier or
  lighter suggestions, and Use suggested gauges.
- **Gauge tips on the tuner:** when you play a string whose tension is off the target (more than
  10% with Equal tension on, about a third with it off), a note under the display suggests the gauge.

## What's new in beta 0.4
- "In Tuna" shows on every display when a note is in tune.
- Stage display removed (eight displays now).
- Installable on a phone: app manifest, tuna icon (`icons/`), offline support (`sw.js`, network first so it's
  always the newest version when online), iPhone fixes (resumes after calls or app switching, keeps the screen
  on, bigger touch targets). Needs an https address to install; see Hosting below.

- Device preview (desktop only): Preview > iPhone or iPad in the header shows the working app in a
  device frame at the real screen size (6.1" iPhone 393x852, 11" iPad 820x1180), as installed on the Home
  Screen, with Rotate for landscape. The app inside it is live, mic included. Uses `?device=iphone|ipad&o=`.
- Phones turned sideways get a side-by-side layout that fits the screen height.

## Hosting (for phones)
The microphone and installing both need https. Any static host works; nothing needs building.
Upload the whole folder (Netlify Drop, GitHub Pages or Cloudflare Pages), open the address in Safari on the
iPhone, then Share > Add to Home Screen.

## What's new in beta 0.3
- Renamed to It's Not a Tuna.
- String tension calculator (String tensions panel): gauge, type and optional maker's unit weight
  per string; tension at open tuning and across every pedal, lever and indent; multiscale; lb/kg/N;
  suggest a set for a target tension; copy the string list for ordering. Plain steel is exact,
  wound strings are estimates within a few percent. Maths in `js/tension.js`.

## What's new in beta 0.2
- Indents (half-stops): any pedal or knee lever can have an indent on any string, with its own
  note and sweetener. Levers with an indent get a ½ button next to them. Bryce's E9 has RKL ½
  (string 1 to G) and RKR ½ (string 2 to D) built in.

## What's in beta 0.1
- Pitch engine: McLeod pitch method plus harmonic refinement, in an AudioWorklet. Tested
  to within about half a cent on synthetic guitar, bass and steel tones (`node test/detector-test.js`).
- Eight displays: The Tuna, VU, LED, Big readout, Strobe (with a Bar / Rotary switch), plus three fun ones:
  Fishy Fish (a tuna tug of war: get the flag on the centre line), Sushi belt (the plates stop when you're in tune) and Spirit level.
- Steady switch: averages the reading over 0.5 to 3 seconds (trimmed mean) so quick wobbles are easy to follow.
- Auto string, one-string (click a string), and Chromatic modes. Space = start/stop, Esc = clear.
- Presets: bass 4/5/6, guitar 6/7/8, 12-string, pedal steel E9 (10 and 12) and C6 (10 and 12).
  Bryce's E9: A, B, C pedals; LKL, LKR, RKL, RKR. The app opens on 6-string guitar, standard tuning.
- Edit tuning: add/remove strings, notes, octaves, sweeteners in cents, just-intonation helper.
- Pedals & knee levers: add pedals and knee levers (LKL/LKR/LKV/RKL/RKR/RKV), set semitone moves
  and a sweetener for each changed note. Hold a change to tune its stop.
- Save as new, overwrite any saved tuning, open or delete saved tunings (delete asks twice),
  export and import (stored in the browser).
- Settings: input device, input channel, A4 reference, in-tune window, sensitivity, sharps/flats.

## Next
- Beta 2 (in progress): indents done; next more pedal steel presets and copedent options.
- Beta 3: string tension calculator (done in 0.3).
- Beta 4 (in progress): phone install done in 0.4; next hosting and testing on Bryce's iPhone. Then iOS via Capacitor.

## Files
- `index.html`, `css/app.css`
- `js/pitch-core.js` (detector), `js/displays.js` (display styles), `js/instruments.js` (presets), `js/app.js` (app), `js/tension.js` (string tensions)
- `test/detector-test.js` (accuracy test, run with Node)
