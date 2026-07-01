const SOUND_KEY = 'pixeljigsaw-pro-sound-enabled';

export class SoundManager {
  constructor() {
    this.enabled = localStorage.getItem(SOUND_KEY) !== 'false';
    this.ctx = null;
    this.masterGain = null;
  }

  unlock() {
    if (this.ctx) return;
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    this.ctx = new AudioContext();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.18;
    this.masterGain.connect(this.ctx.destination);
  }

  setEnabled(value) {
    this.enabled = Boolean(value);
    localStorage.setItem(SOUND_KEY, String(this.enabled));
    if (this.enabled) this.unlock();
  }

  toggle() {
    this.setEnabled(!this.enabled);
    return this.enabled;
  }

  play(type = 'click') {
    if (!this.enabled) return;
    this.unlock();
    if (!this.ctx || !this.masterGain) return;
    if (this.ctx.state === 'suspended') this.ctx.resume?.();

    const now = this.ctx.currentTime;
    const makeTone = (freq, start, duration, gain = 0.3, wave = 'sine') => {
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(freq, now + start);
      env.gain.setValueAtTime(0.0001, now + start);
      env.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), now + start + 0.012);
      env.gain.exponentialRampToValueAtTime(0.0001, now + start + duration);
      osc.connect(env);
      env.connect(this.masterGain);
      osc.start(now + start);
      osc.stop(now + start + duration + 0.03);
    };

    const makeNoise = (start, duration, gain = 0.12) => {
      const length = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
      const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      const env = this.ctx.createGain();
      env.gain.setValueAtTime(gain, now + start);
      env.gain.exponentialRampToValueAtTime(0.0001, now + start + duration);
      src.connect(env);
      env.connect(this.masterGain);
      src.start(now + start);
      src.stop(now + start + duration + 0.02);
    };

    switch (type) {
      case 'snap':
        makeTone(340, 0, 0.09, 0.32, 'triangle');
        makeTone(680, 0.045, 0.12, 0.22, 'sine');
        makeNoise(0.005, 0.055, 0.06);
        break;
      case 'complete':
        [523, 659, 784, 1046].forEach((f, i) => makeTone(f, i * 0.07, 0.19, 0.22, 'sine'));
        makeNoise(0.22, 0.22, 0.05);
        break;
      case 'error':
        makeTone(210, 0, 0.12, 0.25, 'sawtooth');
        makeTone(156, 0.08, 0.16, 0.18, 'sawtooth');
        break;
      case 'success':
        makeTone(520, 0, 0.11, 0.25, 'triangle');
        makeTone(780, 0.065, 0.15, 0.18, 'sine');
        break;
      case 'reveal':
        makeTone(420, 0, 0.14, 0.17, 'sine');
        makeTone(560, 0.08, 0.18, 0.16, 'sine');
        break;
      case 'shuffle':
        makeNoise(0, 0.09, 0.09);
        makeTone(270, 0.035, 0.08, 0.14, 'triangle');
        break;
      case 'build':
        makeTone(300, 0, 0.12, 0.16, 'sine');
        makeTone(450, 0.07, 0.14, 0.16, 'sine');
        break;
      default:
        makeTone(640, 0, 0.045, 0.12, 'triangle');
    }
  }
}
