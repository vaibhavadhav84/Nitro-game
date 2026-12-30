// Additive motor, filtered wind and tyre noise, and short synthesized cues.
export class Motor {
  start(volume) {
    if (!this.ctx) {
      const a = (this.ctx = new AudioContext());
      this.master = a.createGain();
      this.master.connect(a.destination);
      this.motor = a.createBiquadFilter();
      this.motor.type = 'lowpass';
      this.motor.connect(this.master);
      this.voices = [1, 1.009, 2, 3.98].map((m, i) => {
        const osc = a.createOscillator(),
          g = a.createGain();
        g.gain.value = [0.073, 0.06, 0.048, 0.024][i];
        osc.type = i === 2 ? 'triangle' : 'sawtooth';
        osc.connect(g).connect(this.motor);
        osc.start();
        return { osc, m };
      });
      const b = a.createBuffer(1, a.sampleRate * 2, a.sampleRate),
        data = b.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      this.noise = (freq, q) => {
        const src = a.createBufferSource(),
          gain = a.createGain(),
          f = a.createBiquadFilter();
        src.buffer = b;
        src.loop = true;
        f.type = 'bandpass';
        f.frequency.value = freq;
        f.Q.value = q;
        gain.gain.value = 0;
        src.connect(f).connect(gain).connect(this.master);
        src.start();
        return gain.gain;
      };
      this.wind = this.noise(500, 0.7);
      this.tyres = this.noise(1900, 18);
      this.jet = this.noise(2800, 1);
      this.crash = this.noise(220, 0.5);
    }
    this.master.gain.value = volume * 0.62;
    this.ctx.resume().catch(() => {});
  }
  mute() {
    if (this.master) this.master.gain.value = 0;
  }
  update(c) {
    const t = this.ctx.currentTime;
    const x = (c.v / c.top) * 6,
      gear = Math.min(5, Math.floor(x));
    const pitch = (42 + gear * 9 + (x - gear) * 72) * [1, 0.72, 1.21][c.car];
    for (const { osc, m } of this.voices) osc.frequency.setTargetAtTime(pitch * m, t, 0.065);
    this.motor.frequency.setTargetAtTime(250 + pitch * 3 + c.boost * 800, t, 0.085);
    this.wind.setTargetAtTime(c.v * 0.0028, t, 0.12);
    this.jet.setTargetAtTime(c.boost * 0.27, t, 0.06);
    this.tyres.setTargetAtTime(c.drifting ? 0.47 : 0, t, 0.065);
  }
  cue(name) {
    const a = this.ctx,
      t = a.currentTime;
    if (['Barrier', 'Impact', 'Land', 'Knockdown'].includes(name)) {
      this.crash.setValueAtTime(name === 'Land' ? 0.42 : 0.85, t);
      this.crash.setTargetAtTime(0, t, 0.08);
      return;
    }
    const notes =
      name === 'finish'
        ? [392, 494, 587, 784, 988]
        : name === 'go'
          ? [880]
          : name === 'count'
            ? [440]
            : [660, 992];
    notes.forEach((freq, i) => {
      const osc = a.createOscillator(),
        g = a.createGain(),
        s = t + i * 0.105;
      osc.type = 'triangle';
      osc.frequency.value = freq;
      osc.connect(g).connect(this.master);
      g.gain.setValueAtTime(0.3, s);
      g.gain.exponentialRampToValueAtTime(0.001, s + 0.35);
      osc.start(s);
      osc.stop(s + 0.4);
    });
  }
}
