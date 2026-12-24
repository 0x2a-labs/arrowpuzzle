// There are no audio files to download. The phone makes every note and chord
// once, echo included, when the game opens. After that it only plays them back:
// making them again and again while playing was too much for some phones, and
// crackled.

const CHORD_SECONDS = 9;
const STEP_SECONDS = CHORD_SECONDS / 12;
const ROOM_SECONDS = 3.2;
// Semitones above C3. Every chord shares notes with the C pentatonic scale, so
// melody notes and game sounds always fit whatever chord is playing.
const CHORDS = [
  [0, 7, 16, 19, 26],
  [-3, 7, 12, 16, 24],
  [-7, 5, 12, 16, 21],
  [-5, 7, 14, 19, 21],
];
const SCALE = [12, 14, 16, 19, 21, 24, 26, 28, 31, 33];
const KEYS = [0, 2, -3, 5];
// Every third note is made. The ones between are played slightly faster or slower.
const SPACING = 3;
const LONG = { name: 'long', length: 2.8, echo: 0.9, seconds: 4.5, from: 9, to: 39 };
const SHORT = { name: 'short', length: 1.3, echo: 0.5, seconds: 2.6, from: 21, to: 51 };
// Samples per second: enough for what is in each sound, to save memory.
const BRIGHT = 32000;
const DARK = 24000;

const hz = (semitone) => 130.81 * 2 ** (semitone / 12);
const keyOf = (level) => KEYS[Math.floor((level - 1) / 3) % KEYS.length];

// --- Making the sounds, one after the other, away from the rest of the game ------

const ready = new Map(); // name -> finished sound
const making = new Map(); // name -> promise of it
let queue = Promise.resolve();

function makeSound(name, rate, seconds, echo, draw) {
  if (!making.has(name)) {
    const job = queue.then(async () => {
      const ctx = new OfflineAudioContext(2, Math.ceil(rate * seconds), rate);
      const out = ctx.createGain();
      // Never cut off what is left of the echo.
      out.gain.setValueAtTime(1, seconds - 0.4);
      out.gain.linearRampToValueAtTime(0, seconds - 0.01);
      out.connect(ctx.destination);
      if (echo) {
        const room = ctx.createConvolver();
        room.buffer = roomFor(ctx);
        const wet = ctx.createGain();
        wet.gain.value = echo;
        const dry = ctx.createGain();
        dry.connect(out);
        dry.connect(room).connect(wet).connect(out);
        draw(ctx, dry);
      } else draw(ctx, out);
      const sound = await ctx.startRendering();
      if (making.has(name)) ready.set(name, sound);
      return sound;
    });
    making.set(name, job);
    queue = job.catch(() => {});
  }
  return making.get(name);
}

function forget(name) {
  ready.delete(name);
  making.delete(name);
}

// A soft room, made from fading noise.
const rooms = new Map();
function roomFor(ctx) {
  const rate = ctx.sampleRate;
  if (!rooms.has(rate)) {
    const length = Math.floor(rate * ROOM_SECONDS);
    const impulse = ctx.createBuffer(2, length, rate);
    const follow = 1 - 0.72 ** (48000 / rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      let smooth = 0;
      for (let i = 0; i < length; i++) {
        smooth += (Math.random() * 2 - 1 - smooth) * follow;
        data[i] = smooth * (1 - i / length) ** 2.6;
      }
    }
    rooms.set(rate, impulse);
  }
  return rooms.get(rate);
}

// One soft, kalimba-like note.
function makeBell(kind, note) {
  return makeSound(`${kind.name}:${note}`, BRIGHT, kind.seconds, kind.echo, (ctx, out) => {
    for (const [ratio, amount, fade] of [[1, 1, 1], [2, 0.22, 0.6], [5.4, 0.05, 0.12]]) {
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.frequency.value = hz(note) * ratio;
      env.gain.setValueAtTime(0, 0);
      env.gain.linearRampToValueAtTime(amount, 0.012);
      env.gain.exponentialRampToValueAtTime(0.0001, kind.length * fade);
      osc.connect(env).connect(out);
      osc.start(0);
      osc.stop(kind.length * fade + 0.05);
    }
  });
}

const padName = (chord, key) => `pad:${key}:${chord}`;

function makePad(chord, key) {
  const end = CHORD_SECONDS + 4;
  return makeSound(padName(chord, key), DARK, end + ROOM_SECONDS, 0.9, (ctx, out) => {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(500, 0);
    filter.frequency.linearRampToValueAtTime(1100, CHORD_SECONDS / 2);
    filter.frequency.linearRampToValueAtTime(500, end);
    const level = ctx.createGain();
    level.gain.setValueAtTime(0, 0);
    level.gain.linearRampToValueAtTime(0.055, 3.5);
    level.gain.setValueAtTime(0.055, CHORD_SECONDS - 0.5);
    level.gain.linearRampToValueAtTime(0, end);
    filter.connect(level).connect(out);
    for (const note of CHORDS[chord]) {
      for (const detune of [-5, 5]) {
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.value = hz(note + key);
        osc.detune.value = detune;
        osc.connect(filter);
        osc.start(0);
        osc.stop(end);
      }
    }
  });
}

// The air an arrow leaves behind.
const makeBreeze = () =>
  makeSound('breeze', BRIGHT, 1, 0, (ctx, out) => {
    const noise = ctx.createBuffer(1, BRIGHT, BRIGHT);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = noise;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 0.8;
    filter.frequency.setValueAtTime(500, 0);
    filter.frequency.exponentialRampToValueAtTime(1800, 0.45);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, 0);
    env.gain.linearRampToValueAtTime(0.05, 0.12);
    env.gain.linearRampToValueAtTime(0, 0.55);
    source.connect(filter).connect(env).connect(out);
    source.start(0);
    source.stop(0.6);
  });

// A quiet wooden tap. Information, not a telling-off.
const makeKnock = () =>
  makeSound('knock', BRIGHT, 1.6, 0.5, (ctx, out) => {
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.frequency.setValueAtTime(520, 0);
    osc.frequency.exponentialRampToValueAtTime(370, 0.09);
    env.gain.setValueAtTime(0, 0);
    env.gain.linearRampToValueAtTime(0.9, 0.006);
    env.gain.exponentialRampToValueAtTime(0.0001, 0.2);
    osc.connect(env).connect(out);
    osc.start(0);
    osc.stop(0.22);
  });

// Makes everything that is always needed. Phones allow this before the first touch.
export function prepareSounds(level, music) {
  const jobs = [makeKnock(), makeBreeze()];
  for (let n = SHORT.from; n <= SHORT.to; n += SPACING) jobs.push(makeBell(SHORT, n));
  if (music) jobs.push(makePad(0, keyOf(level)));
  for (let n = LONG.from; n <= LONG.to; n += SPACING) jobs.push(makeBell(LONG, n));
  return Promise.all(jobs);
}

// --- Playing them ------------------------------------------------------------------

export class Soundscape {
  constructor(ctx, { music = 0.6, sounds = 0.7 } = {}) {
    this.ctx = ctx;
    this.key = 0;
    this.playing = false;
    this.nextStep = 0;
    this.step = 0;
    this.melody = 4;

    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -14;
    limiter.ratio.value = 6;
    const out = ctx.createGain();
    out.gain.value = 0.75;
    limiter.connect(out).connect(ctx.destination);

    this.music = ctx.createGain();
    this.sounds = ctx.createGain();
    this.music.gain.value = music ** 2;
    this.sounds.gain.value = sounds ** 2;
    this.music.connect(limiter);
    this.sounds.connect(limiter);
  }

  setMusicVolume(v) {
    this.music.gain.setTargetAtTime(v ** 2, this.ctx.currentTime, 0.08);
  }

  setSoundVolume(v) {
    this.sounds.gain.setTargetAtTime(v ** 2, this.ctx.currentTime, 0.03);
  }

  setLevel(n) {
    this.key = keyOf(n);
  }

  startMusic() {
    if (this.playing) return;
    this.playing = true;
    this.nextStep = Math.max(this.nextStep, this.ctx.currentTime + 0.15);
    this.scheduleUntil(this.ctx.currentTime + 2);
    this.timer = setInterval(() => this.scheduleUntil(this.ctx.currentTime + 2), 400);
  }

  stopMusic() {
    this.playing = false;
    clearInterval(this.timer);
  }

  scheduleUntil(time) {
    // If the phone paused us for a while, carry on from now instead of rushing.
    if (this.nextStep < this.ctx.currentTime) this.nextStep = this.ctx.currentTime + 0.1;
    while (this.nextStep < time) {
      const inChord = this.step % 12;
      const chord = Math.floor(this.step / 12) % CHORDS.length;
      if (inChord === 0) this.pad(chord, this.nextStep);
      const strong = inChord % 4 === 0;
      if (Math.random() < (strong ? 0.8 : 0.3)) this.wander(CHORDS[chord], this.nextStep, strong);
      this.nextStep += STEP_SECONDS;
      this.step++;
    }
  }

  pad(chord, at) {
    // A new key waits for the next chord, which is made while this one plays.
    this.musicKey = this.nextKey ?? this.key;
    this.nextKey = this.key;
    const start = (sound) => this.play(sound, at, 1, this.music);
    const name = padName(chord, this.musicKey);
    if (ready.has(name)) start(ready.get(name));
    else makePad(chord, this.musicKey).then(start, () => {});
    makePad((chord + 1) % CHORDS.length, this.nextKey).catch(() => {});
    for (const old of [...making.keys()]) {
      const [kind, key] = old.split(':');
      if (kind === 'pad' && ![this.musicKey, this.nextKey].includes(Number(key))) forget(old);
    }
  }

  // A slow melody that moves by small steps, like someone humming.
  wander(chord, at, strong) {
    this.melody += Math.floor(Math.random() * 5) - 2;
    this.melody = Math.max(0, Math.min(SCALE.length - 1, this.melody));
    let note = SCALE[this.melody];
    if (strong) {
      const tones = SCALE.filter((s) => chord.some((c) => (((s - c) % 12) + 12) % 12 === 0));
      note = tones.reduce((a, b) => (Math.abs(b - note) < Math.abs(a - note) ? b : a));
      this.melody = SCALE.indexOf(note);
    }
    const late = Math.random() * 0.05;
    this.bell(LONG, note, at + late, strong ? 0.13 : 0.08, this.music);
  }

  play(sound, at, volume, bus, speed = 1) {
    // Still being made, in the first moment after opening.
    if (!sound) return null;
    const { ctx } = this;
    const source = ctx.createBufferSource();
    source.buffer = sound;
    source.playbackRate.value = speed;
    const level = ctx.createGain();
    level.gain.value = volume;
    source.connect(level).connect(bus);
    source.start(Math.max(at, ctx.currentTime));
    return level.gain;
  }

  bell(kind, note, at, volume, bus = this.sounds) {
    const wanted = note + (this.playing ? this.musicKey : this.key);
    const steps = Math.round((wanted - kind.from) / SPACING);
    const made = Math.max(kind.from, Math.min(kind.to, kind.from + steps * SPACING));
    return this.play(ready.get(`${kind.name}:${made}`), at, volume, bus, 2 ** ((wanted - made) / 12));
  }

  // --- Game sounds ---------------------------------------------------------

  // Each arrow that leaves plays the next note of a gentle rise and fall.
  arrowAway(count) {
    const span = SCALE.length - 1;
    const p = count % (span * 2);
    const note = SCALE[p <= span ? p : span * 2 - p];
    this.bell(SHORT, note + 12, this.ctx.currentTime, 0.42);
    this.play(ready.get('breeze'), this.ctx.currentTime, 1, this.sounds);
  }

  blocked() {
    this.play(ready.get('knock'), this.ctx.currentTime, 1, this.sounds);
  }

  hint() {
    const at = this.ctx.currentTime;
    this.bell(SHORT, 28, at, 0.16);
    this.bell(SHORT, 31, at + 0.14, 0.16);
  }

  tap() {
    const at = this.ctx.currentTime;
    // The same note, fading sooner.
    this.bell(SHORT, 24, at, 0.1)?.setTargetAtTime(0, at + 0.02, 0.08);
  }

  levelDone() {
    const at = this.ctx.currentTime + 0.05;
    [12, 16, 19, 24, 28, 31].forEach((note, i) => this.bell(LONG, note, at + i * 0.17, 0.24));
  }
}
