/**
 * 100% offline Web Audio API chess sound synthesizer.
 * Zero external MP3 dependencies.
 */
class SoundEffects {
  private ctx: AudioContext | null = null;
  public enabled = true;

  private getCtx(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'triangle',
    gainVal = 0.14,
    freqEnd?: number
  ) {
    const ctx = this.getCtx();
    if (!ctx) return;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (freqEnd) {
      osc.frequency.exponentialRampToValueAtTime(freqEnd, ctx.currentTime + duration);
    }

    gain.gain.setValueAtTime(gainVal, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  }

  playMove() {
    this.playTone(260, 0.07, 'triangle', 0.12, 160);
  }

  playCapture() {
    this.playTone(340, 0.09, 'sawtooth', 0.14, 120);
  }

  playCheck() {
    this.playTone(540, 0.14, 'sine', 0.16, 420);
  }

  playCastle() {
    this.playTone(240, 0.06, 'triangle', 0.12, 180);
    window.setTimeout(() => this.playTone(300, 0.07, 'triangle', 0.12, 200), 65);
  }

  playGameOver() {
    this.playTone(392, 0.14, 'sine', 0.14);
    window.setTimeout(() => this.playTone(523.25, 0.22, 'sine', 0.16), 120);
  }

  playSuccess() {
    this.playTone(523.25, 0.1, 'sine', 0.14);
    window.setTimeout(() => this.playTone(659.25, 0.16, 'sine', 0.15), 90);
  }

  playError() {
    this.playTone(190, 0.16, 'sawtooth', 0.12, 130);
  }
}

export const soundFx = new SoundEffects();
