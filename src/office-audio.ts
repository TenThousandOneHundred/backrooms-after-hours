// A shoe pressing into carpet has a low heel impact followed by the longer rub of
// the forefoot. Render short variations once; a running step weights the heel and
// a crouched step rolls more slowly onto the toe. No audio files are required.
export type CarpetGait = 'crouch' | 'walk' | 'run';

export function carpetContact(ac: AudioContext, gait: CarpetGait, variant: number) {
  const rate = 24000;
  const duration = gait === 'run' ? .24 : gait === 'walk' ? .29 : .34;
  const buffer = ac.createBuffer(1, Math.ceil(duration * rate), rate);
  const samples = buffer.getChannelData(0);
  let seed = 67433 + variant * 7919;
  let sole = 0, fibre = 0, phase = 0;
  const toeAt = duration * (.21 + .018 * variant);
  const weight = gait === 'crouch' ? .34 : gait === 'run' ? 1 : .72;
  for (let i = 0; i < samples.length; i++) {
    const t = i / rate;
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const noise = seed / 2147483648 - 1;
    sole += .052 * (noise - sole);
    fibre += (.21 + variant * .018) * (noise - fibre);
    const heel = (1 - Math.exp(-t * 210)) * Math.exp(-t * 47);
    phase += 2 * Math.PI * (65 + variant * 2 + 47 * Math.exp(-t * 55)) / rate;
    const toe = Math.max(0, (t - toeAt) / (duration - toeAt));
    const brush = Math.sin(Math.PI * toe) ** 2 * (1 - toe);
    samples[i] = ((.41 * Math.sin(phase) + 1.8 * sole) * weight * heel
      + (fibre - sole) * (weight * heel + .96 * brush)) * Math.min(1, (duration - t) * 240);
  }
  return buffer;
}

// The room carries a low mains tone. The sharper vibration and electrical hiss
// have a separate path so a partition can absorb them while the low tone carries.
export function fluorescentTone(ac: AudioContext, diffuse: AudioNode, local: AudioNode, noise: AudioBuffer) {
  const sources: AudioScheduledSourceNode[] = [];
  function hum(hz: number, harmonics: number[], level: number, destination: AudioNode) {
    const osc = ac.createOscillator(), gain = ac.createGain();
    osc.setPeriodicWave(ac.createPeriodicWave(new Float32Array(harmonics.length), new Float32Array(harmonics)));
    osc.frequency.value = hz;
    gain.gain.value = level;
    osc.connect(gain).connect(destination);
    sources.push(osc);
  }
  hum(60, [0, .37, 1, .15, .12], .032, diffuse);
  hum(119.8, [0, 1, .49, .16, .22, .09, .13, .05, .08], .061, local);
  const hiss = ac.createBufferSource(), band = ac.createBiquadFilter(), level = ac.createGain();
  hiss.buffer = noise;
  hiss.loop = true;
  band.type = 'bandpass';
  band.frequency.value = 1240;
  band.Q.value = .78;
  level.gain.value = .039;
  hiss.connect(band).connect(level).connect(local);
  const ripple = ac.createOscillator(), depth = ac.createGain();
  ripple.frequency.value = 120;
  depth.gain.value = .021;
  ripple.connect(depth).connect(level.gain);
  sources.push(hiss, ripple);
  for (const source of sources) source.start();
  return sources;
}
