// Romantic Music Box / Soft Piano Synthesizer (Web Audio API) + Custom MP3 support
const MELODIES = {
  starlight: {
    name: 'Starlight Lullaby',
    tempoMs: 520,
    // Gentle pentatonic music-box arpeggio in C major / A minor
    notes: [
      523.25, 659.25, 783.99, 1046.5, 987.77, 783.99, 659.25, 523.25,
      440.0, 523.25, 659.25, 880.0, 783.99, 659.25, 523.25, 440.0,
      349.23, 440.0, 523.25, 698.46, 659.25, 523.25, 440.0, 349.23,
      392.0, 493.88, 587.33, 783.99, 783.99, 659.25, 587.33, 493.88,
    ],
  },
  waltz: {
    name: 'Midnight Waltz',
    tempoMs: 460,
    notes: [
      587.33, 739.99, 880.0, 1174.66, 987.77, 880.0,
      493.88, 659.25, 783.99, 987.77, 880.0, 739.99,
      440.0, 587.33, 739.99, 880.0, 739.99, 659.25,
      392.0, 493.88, 659.25, 783.99, 659.25, 587.33,
    ],
  },
  newyear: {
    name: 'Warm New Year Wish',
    tempoMs: 560,
    // Inspired by Auld Lang Syne warm music-box motif
    notes: [
      392.0, 523.25, 523.25, 523.25, 659.25, 587.33, 523.25, 587.33,
      659.25, 523.25, 523.25, 659.25, 783.99, 880.0, 880.0, 0,
      880.0, 783.99, 659.25, 659.25, 523.25, 587.33, 523.25, 587.33,
      659.25, 523.25, 440.0, 440.0, 392.0, 523.25, 523.25, 0,
    ],
  },
};

export class RomanticMusicPlayer {
  constructor() {
    this.mode = 'builtin';
    this.builtinTrack = 'starlight';
    this.customUrl = '';
    this.customTitle = 'เพลงของเรา';
    this.isPlaying = false;
    this.audioCtx = null;
    this.timer = null;
    this.step = 0;
    this.htmlAudio = null;
  }

  configure(musicConfig = {}) {
    const wasPlaying = this.isPlaying;
    this.stop();
    this.mode = musicConfig.mode === 'custom' && musicConfig.customUrl ? 'custom' : 'builtin';
    this.builtinTrack = MELODIES[musicConfig.builtinTrack] ? musicConfig.builtinTrack : 'starlight';
    this.customUrl = (musicConfig.customUrl || '').trim();
    this.customTitle = (musicConfig.customTitle || 'เพลงของเรา').trim();
    if (wasPlaying) {
      this.play();
    }
  }

  getTrackLabel() {
    if (this.mode === 'custom' && this.customUrl) {
      return this.customTitle || 'เพลงของเรา';
    }
    return MELODIES[this.builtinTrack]?.name || 'Starlight Lullaby';
  }

  playBellNote(freq) {
    if (!freq || !this.audioCtx) return;
    const now = this.audioCtx.currentTime;

    const osc = this.audioCtx.createOscillator();
    const harmonic = this.audioCtx.createOscillator();
    const gain = this.audioCtx.createGain();
    const harmGain = this.audioCtx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);

    harmonic.type = 'triangle';
    harmonic.frequency.setValueAtTime(freq * 2, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.11, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.85);

    harmGain.gain.setValueAtTime(0.0001, now);
    harmGain.gain.exponentialRampToValueAtTime(0.022, now + 0.02);
    harmGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.9);

    osc.connect(gain);
    harmonic.connect(harmGain);
    gain.connect(this.audioCtx.destination);
    harmGain.connect(this.audioCtx.destination);

    osc.start(now);
    harmonic.start(now);
    osc.stop(now + 1.9);
    harmonic.stop(now + 1.0);
  }

  async play() {
    if (this.isPlaying) return true;

    if (this.mode === 'custom' && this.customUrl) {
      try {
        if (!this.htmlAudio || this.htmlAudio.src !== this.customUrl) {
          this.htmlAudio = new Audio(this.customUrl);
          this.htmlAudio.loop = true;
          this.htmlAudio.volume = 0.65;
        }
        await this.htmlAudio.play();
        this.isPlaying = true;
        return true;
      } catch {
        // Fallback to built-in music box if custom URL fails
        this.mode = 'builtin';
      }
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;
    if (!this.audioCtx) {
      this.audioCtx = new AudioCtx();
    }
    if (this.audioCtx.state === 'suspended') {
      await this.audioCtx.resume();
    }

    const melody = MELODIES[this.builtinTrack] || MELODIES.starlight;
    this.isPlaying = true;

    const tick = () => {
      if (!this.isPlaying) return;
      const freq = melody.notes[this.step % melody.notes.length];
      this.playBellNote(freq);
      this.step += 1;
    };

    tick();
    this.timer = setInterval(tick, melody.tempoMs);
    return true;
  }

  stop() {
    this.isPlaying = false;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    if (this.htmlAudio) {
      this.htmlAudio.pause();
    }
  }

  async toggle() {
    if (this.isPlaying) {
      this.stop();
      return false;
    }
    return this.play();
  }
}

export const BUILTIN_TRACKS = Object.entries(MELODIES).map(([id, info]) => ({
  id,
  name: info.name,
}));
