export class CardioTimerAudio {
  private context: AudioContext | null = null;

  async prepare(): Promise<{ ok: boolean; errorMessage: string }> {
    if (typeof window === "undefined") {
      return { ok: false, errorMessage: "当前环境不支持声音提示。" };
    }
    try {
      const AudioContextClass =
        window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioContextClass) {
        return { ok: false, errorMessage: "当前浏览器不支持声音，仍可看阶段提示。" };
      }
      if (!this.context || this.context.state === "closed") {
        this.context = new AudioContextClass();
      }
      if (this.context.state !== "running") {
        await this.context.resume();
      }
      if (this.context.state !== "running") {
        throw new Error("audio_not_running");
      }
      return { ok: true, errorMessage: "" };
    } catch {
      return { ok: false, errorMessage: "声音未开启，请再点一次。" };
    }
  }

  play(finished = false): boolean {
    if (!this.context || this.context.state !== "running") return false;
    try {
      const context = this.context;
      const frequencies = finished ? [660, 880, 1046] : [660, 880];
      frequencies.forEach((frequency, index) => {
        const startAt = context.currentTime + index * 0.2;
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        oscillator.type = "sine";
        oscillator.frequency.setValueAtTime(frequency, startAt);
        gain.gain.setValueAtTime(0, startAt);
        gain.gain.linearRampToValueAtTime(0.06, startAt + 0.015);
        gain.gain.linearRampToValueAtTime(0, startAt + 0.15);
        oscillator.connect(gain);
        gain.connect(context.destination);
        oscillator.onended = () => {
          oscillator.disconnect();
          gain.disconnect();
        };
        oscillator.start(startAt);
        oscillator.stop(startAt + 0.17);
      });
      return true;
    } catch {
      return false;
    }
  }
}
