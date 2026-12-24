// All music and sounds are played live by the phone, so there are no audio
// files to download and the music never loops in the same way twice.

const CHORD_SECONDS = 9;
const STEP_SECONDS = CHORD_SECONDS / 12;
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

const hz = (semitone) => 130.81 * 2 ** (semitone / 12);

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

    // A soft room, made from fading noise.
    const seconds = 3.2;
    const length = Math.floor(ctx.sampleRate * seconds);
    const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      let smooth = 0;
      for (let i = 0; i < length; i++) {
        smooth += ((Math.random() * 2 - 1) - smooth) * 0.28;
        data[i] = smooth * (1 - i / length) ** 2.6;
      }
    }
    const makeRoom = (bus, amount) => {
      const room = ctx.createConvolver();
      room.buffer = impulse;
      const wet = ctx.createGain();
      wet.gain.value = amount;
      room.connect(wet).connect(bus);
      return room;
    };
    this.musicRoom = makeRoom(this.music, 0.9);
    this.soundRoom = makeRoom(this.sounds, 0.5);
  }

  setMusicVolume(v) {
    this.music.gain.setTargetAtTime(v ** 2, this.ctx.currentTime, 0.08);
  }

  setSoundVolume(v) {
    this.sounds.gain.setTargetAtTime(v ** 2, this.ctx.currentTime, 0.03);
  }

  setLevel(n) {
    this.key = KEYS[Math.floor((n - 1) / 3) % KEYS.length];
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
      const chord = CHORDS[Math.floor(this.step / 12) % CHORDS.length];
      if (inChord === 0) this.pad(chord, this.nextStep);
      const strong = inChord % 4 === 0;
      if (Math.random() < (strong ? 0.8 : 0.3)) this.wander(chord, this.nextStep, strong);
      this.nextStep += STEP_SECONDS;
      this.step++;
    }
  }

  pad(chord, at) {
    const { ctx } = this;
    const end = at + CHORD_SECONDS + 4;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(500, at);
    filter.frequency.linearRampToValueAtTime(1100, at + CHORD_SECONDS / 2);
    filter.frequency.linearRampToValueAtTime(500, end);
    const level = ctx.createGain();
    level.gain.setValueAtTime(0, at);
    level.gain.linearRampToValueAtTime(0.055, at + 3.5);
    level.gain.setValueAtTime(0.055, at + CHORD_SECONDS - 0.5);
    level.gain.linearRampToValueAtTime(0, end);
    filter.connect(level);
    level.connect(this.music);
    level.connect(this.musicRoom);
    for (const note of chord) {
      for (const detune of [-5, 5]) {
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.value = hz(note + this.key);
        osc.detune.value = detune;
        osc.connect(filter);
        osc.start(at);
        osc.stop(end);
      }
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
    this.bell(note, at + late, strong ? 0.13 : 0.08, 2.8, this.music, this.musicRoom);
  }

  // One soft, kalimba-like note.
  bell(note, at, volume, length, bus, room) {
    const { ctx } = this;
    const out = ctx.createGain();
    out.connect(bus);
    out.connect(room);
    for (const [ratio, amount, fade] of [[1, 1, 1], [2, 0.22, 0.6], [5.4, 0.05, 0.12]]) {
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.frequency.value = hz(note + this.key) * ratio;
      env.gain.setValueAtTime(0, at);
      env.gain.linearRampToValueAtTime(volume * amount, at + 0.012);
      env.gain.exponentialRampToValueAtTime(0.0001, at + length * fade);
      osc.connect(env).connect(out);
      osc.start(at);
      osc.stop(at + length * fade + 0.05);
    }
  }

  // --- Game sounds ---------------------------------------------------------

  // Each arrow that leaves plays the next note of a gentle rise and fall.
  arrowAway(count) {
    const span = SCALE.length - 1;
    const p = count % (span * 2);
    const note = SCALE[p <= span ? p : span * 2 - p];
    this.bell(note + 12, this.ctx.currentTime, 0.42, 1.3, this.sounds, this.soundRoom);
    this.breeze();
  }

  breeze() {
    const { ctx } = this;
    const at = ctx.currentTime;
    if (!this.noise) {
      this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    const source = ctx.createBufferSource();
    source.buffer = this.noise;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 0.8;
    filter.frequency.setValueAtTime(500, at);
    filter.frequency.exponentialRampToValueAtTime(1800, at + 0.45);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, at);
    env.gain.linearRampToValueAtTime(0.05, at + 0.12);
    env.gain.linearRampToValueAtTime(0, at + 0.55);
    source.connect(filter).connect(env).connect(this.sounds);
    source.start(at);
    source.stop(at + 0.6);
  }

  // Blocked: a quiet wooden tap. Information, not a telling-off.
  blocked() {
    const { ctx } = this;
    const at = ctx.currentTime;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, at);
    osc.frequency.exponentialRampToValueAtTime(370, at + 0.09);
    env.gain.setValueAtTime(0, at);
    env.gain.linearRampToValueAtTime(0.9, at + 0.006);
    env.gain.exponentialRampToValueAtTime(0.0001, at + 0.2);
    osc.connect(env);
    env.connect(this.sounds);
    env.connect(this.soundRoom);
    osc.start(at);
    osc.stop(at + 0.22);
  }

  hint() {
    const at = this.ctx.currentTime;
    this.bell(28, at, 0.16, 1.2, this.sounds, this.soundRoom);
    this.bell(31, at + 0.14, 0.16, 1.4, this.sounds, this.soundRoom);
  }

  tap() {
    this.bell(24, this.ctx.currentTime, 0.1, 0.35, this.sounds, this.soundRoom);
  }

  levelDone() {
    const at = this.ctx.currentTime + 0.05;
    [12, 16, 19, 24, 28, 31].forEach((note, i) => {
      this.bell(note, at + i * 0.17, 0.24, 2.6, this.sounds, this.soundRoom);
    });
  }
}
