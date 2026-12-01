type SoundEffect =
  | 'click'
  | 'submit'
  | 'too_low'
  | 'too_high'
  | 'closer'
  | 'hot'
  | 'hint'
  | 'achievement'
  | 'victory'
  | 'game_over';

class SoundController {
  private ctx: AudioContext | null = null;
  private enabled = true;

  setEnabled(value: boolean): void {
    this.enabled = value;
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  private getContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      if (!this.ctx) {
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainLevel = 0.08,
    delaySec = 0,
    endFreq?: number
  ): void {
    const ctx = this.getContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime + delaySec;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== undefined) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
      }

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(gainLevel, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch {
      // Graceful fallback if audio cannot play
    }
  }

  play(effect: SoundEffect): void {
    if (!this.enabled) return;

    switch (effect) {
      case 'click':
        this.playTone(540, 0.045, 'triangle', 0.05);
        break;
      case 'submit':
        this.playTone(330, 0.09, 'sine', 0.06, 0, 440);
        break;
      case 'too_low':
        this.playTone(290, 0.14, 'triangle', 0.07, 0, 420);
        break;
      case 'too_high':
        this.playTone(460, 0.14, 'triangle', 0.07, 0, 300);
        break;
      case 'closer':
        this.playTone(523.25, 0.12, 'sine', 0.07, 0);
        this.playTone(659.25, 0.14, 'sine', 0.07, 0.07);
        break;
      case 'hot':
        this.playTone(587.33, 0.1, 'triangle', 0.08, 0);
        this.playTone(783.99, 0.12, 'triangle', 0.08, 0.06);
        this.playTone(987.77, 0.16, 'sine', 0.07, 0.12);
        break;
      case 'hint':
        this.playTone(698.46, 0.12, 'sine', 0.06, 0);
        this.playTone(1046.5, 0.22, 'sine', 0.07, 0.08);
        break;
      case 'achievement':
        this.playTone(523.25, 0.12, 'triangle', 0.08, 0);
        this.playTone(659.25, 0.12, 'triangle', 0.08, 0.09);
        this.playTone(783.99, 0.12, 'triangle', 0.08, 0.18);
        this.playTone(1046.5, 0.28, 'sine', 0.09, 0.27);
        break;
      case 'victory':
        this.playTone(523.25, 0.14, 'triangle', 0.09, 0);
        this.playTone(659.25, 0.14, 'triangle', 0.09, 0.1);
        this.playTone(783.99, 0.14, 'triangle', 0.09, 0.2);
        this.playTone(1046.5, 0.38, 'sine', 0.1, 0.3);
        break;
      case 'game_over':
        this.playTone(392.0, 0.18, 'sine', 0.07, 0);
        this.playTone(349.23, 0.18, 'sine', 0.07, 0.16);
        this.playTone(293.66, 0.32, 'sine', 0.07, 0.32);
        break;
    }
  }
}

export const soundController = new SoundController();
