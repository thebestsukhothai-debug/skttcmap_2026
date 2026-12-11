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

function classifyWmoWeatherCode(
  code: number,
  rainMm: number,
): { condition: WeatherCondition; descriptionTh: string } {
  if (code >= 95) {
    return { condition: 'thunderstorm', descriptionTh: 'ฝนฟ้าคะนอง' };
  }
  if (
    (code >= 51 && code <= 67) ||
    (code >= 80 && code <= 82) ||
    rainMm > 0.2
  ) {
    return {
      condition: 'rain',
      descriptionTh: rainMm >= 5 ? 'ฝนตกหนัก' : 'มีฝนตกเล็กน้อย',
    };
  }
  if (code === 2 || code === 3 || code === 45 || code === 48) {
    return {
      condition: 'partly-cloudy',
      descriptionTh: code === 3 ? 'มีเมฆมาก' : 'มีเมฆบางส่วน',
    };
  }
  return { condition: 'sunny', descriptionTh: 'ท้องฟ้าแจ่มใส แดดจัด' };
}

async function fetchOpenMeteoWeatherFallback(): Promise<SukhothaiWeatherData> {
  const url =
    'https://api.open-meteo.com/v1/forecast' +
    '?latitude=17.0055&longitude=99.8265' +
    '&current=temperature_2m,relative_humidity_2m,precipitation,rain,weather_code,wind_speed_10m' +
    '&daily=temperature_2m_max,temperature_2m_min' +
    '&timezone=Asia%2FBangkok&forecast_days=1';

  const res = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!res.ok) {
    throw new Error(`Open-Meteo weather error: ${res.status}`);
  }
  const raw = await res.json();
  const cur = raw?.current ?? {};
  const temp = Number(cur.temperature_2m);
  if (!Number.isFinite(temp)) {
    throw new Error('Invalid weather response');
  }

  const rainMm = Number(cur.rain ?? cur.precipitation ?? 0) || 0;
  const wmoCode = Number(cur.weather_code ?? 1) || 0;
  const { condition, descriptionTh } = classifyWmoWeatherCode(wmoCode, rainMm);
  const maxRaw = raw?.daily?.temperature_2m_max?.[0];
  const minRaw = raw?.daily?.temperature_2m_min?.[0];
  const humRaw = cur.relative_humidity_2m;
  const windRaw = cur.wind_speed_10m;

  return {
    source: 'Open-Meteo · สุโขทัย',
    stationNameTh: 'อ.เมือง จ.สุโขทัย',
    stationNumber: '48372',
    observedAt: String(cur.time ?? '').replace('T', ' '),
    temperatureC: Math.round(temp * 10) / 10,
    maxTempC: Number.isFinite(Number(maxRaw)) ? Math.round(Number(maxRaw) * 10) / 10 : null,
    minTempC: Number.isFinite(Number(minRaw)) ? Math.round(Number(minRaw) * 10) / 10 : null,
    humidityPct: Number.isFinite(Number(humRaw)) ? Math.round(Number(humRaw)) : null,
    rainfallMm: Math.round(rainMm * 10) / 10,
    rainfall24hMm: Math.round(rainMm * 10) / 10,
    windSpeedKmh: Number.isFinite(Number(windRaw)) ? Math.round(Number(windRaw) * 10) / 10 : null,
    percentRainCover: null,
    descriptionTh,
    condition,
    fetchedAt: new Date().toISOString(),
  };
}

export async function fetchSukhothaiWeather(): Promise<SukhothaiWeatherData> {
  // Try server-side TMD proxy first; fall back seamlessly to CORS-enabled Open-Meteo on static hosts
  try {
    const res = await fetch('/api/weather', {
      headers: { Accept: 'application/json' },
    });
    const contentType = res.headers.get('content-type') ?? '';
    if (res.ok && contentType.includes('application/json')) {
      const data = (await res.json()) as Partial<SukhothaiWeatherData>;
      if (typeof data?.temperatureC === 'number' && typeof data?.condition === 'string') {
        return data as SukhothaiWeatherData;
      }
    }
  } catch {
    // Fallback below
  }
  return await fetchOpenMeteoWeatherFallback();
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
