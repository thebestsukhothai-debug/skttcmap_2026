export type WeatherCondition = 'sunny' | 'partly-cloudy' | 'rain' | 'thunderstorm';

export interface SukhothaiWeatherData {
  source: string;
  stationNameTh: string;
  stationNumber: string;
  observedAt: string;
  temperatureC: number;
  maxTempC: number | null;
  minTempC: number | null;
  humidityPct: number | null;
  rainfallMm: number;
  rainfall24hMm: number;
  windSpeedKmh: number | null;
  percentRainCover: number | null;
  descriptionTh: string;
  condition: WeatherCondition;
  fetchedAt: string;
}

export async function fetchSukhothaiWeather(): Promise<SukhothaiWeatherData> {
  const res = await fetch('/api/weather', {
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new Error(`Weather API error: ${res.status}`);
  }
  return (await res.json()) as SukhothaiWeatherData;
}

export function getWeatherThaiMeta(condition: WeatherCondition): {
  labelTh: string;
  shortTh: string;
} {
  switch (condition) {
    case 'sunny':
      return { labelTh: 'แดดจัด ท้องฟ้าแจ่มใส', shortTh: 'แดดจัด' };
    case 'partly-cloudy':
      return { labelTh: 'มีเมฆบางส่วน', shortTh: 'มีเมฆ' };
    case 'rain':
      return { labelTh: 'ฝนตก', shortTh: 'ฝนตก' };
    case 'thunderstorm':
      return { labelTh: 'ฝนฟ้าคะนอง ฟ้าร้อง', shortTh: 'ฟ้าร้อง' };
  }
}

// Procedural Web Audio API synthesizer for rain & distant thunder (zero external assets)
export class WeatherAudioEngine {
  private ctx: AudioContext | null = null;
  private rainGain: GainNode | null = null;
  private rainSource: AudioBufferSourceNode | null = null;
  private enabled = false;
  private currentCondition: WeatherCondition = 'sunny';
  private weatherActive = true;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private ensureRainBed(ctx: AudioContext) {
    if (this.rainGain && this.rainSource) return;
    const sampleRate = ctx.sampleRate;
    const length = sampleRate * 2;
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      // Soft pink-brown noise for natural steady rainfall
      lastOut = (lastOut + 0.04 * white) / 1.04;
      data[i] = lastOut * 2.2;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1150;
    filter.Q.value = 0.65;

    const gain = ctx.createGain();
    gain.gain.value = 0;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start();

    this.rainSource = src;
    this.rainGain = gain;
  }

  public setState(enabled: boolean, weatherActive: boolean, condition: WeatherCondition) {
    this.enabled = enabled;
    this.weatherActive = weatherActive;
    this.currentCondition = condition;

    if (!enabled) {
      if (this.rainGain && this.ctx) {
        this.rainGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.18);
      }
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx) return;
    this.ensureRainBed(ctx);
    if (!this.rainGain) return;

    const targetGain =
      !weatherActive
        ? 0
        : condition === 'thunderstorm'
          ? 0.22
          : condition === 'rain'
            ? 0.14
            : 0;
    this.rainGain.gain.setTargetAtTime(targetGain, ctx.currentTime, 0.35);
  }

  public playThunderClap() {
    if (!this.enabled || !this.weatherActive || this.currentCondition !== 'thunderstorm') return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const duration = 2.6;
    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * duration), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      const t = i / ctx.sampleRate;
      const env = Math.exp(-t * 1.65) * (0.65 + 0.35 * Math.sin(t * 22));
      data[i] = (Math.random() * 2 - 1) * env;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.setValueAtTime(240, ctx.currentTime);
    lowpass.frequency.exponentialRampToValueAtTime(65, ctx.currentTime + 2.2);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.01, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.55, ctx.currentTime + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

    src.connect(lowpass);
    lowpass.connect(gain);
    gain.connect(ctx.destination);
    src.start();
  }

  public dispose() {
    try {
      this.rainSource?.stop();
    } catch {
      // ignore if already stopped
    }
    this.rainSource = null;
    this.rainGain = null;
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
