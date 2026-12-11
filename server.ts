import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

type WeatherCondition = 'sunny' | 'partly-cloudy' | 'rain' | 'thunderstorm';

interface SukhothaiWeatherPayload {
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

type AirQualityLevel =
  | 'very-good'
  | 'good'
  | 'moderate'
  | 'unhealthy-sensitive'
  | 'unhealthy';

interface SukhothaiAirQualityPayload {
  source: string;
  locationNameTh: string;
  latitude: number;
  longitude: number;
  observedAt: string;
  pm25: number;
  pm10: number | null;
  usAqi: number | null;
  thAqi: number;
  ozone: number | null;
  level: AirQualityLevel;
  levelLabelTh: string;
  healthAdviceTh: string;
  hourlyPm25: Array<{ hour: string; pm25: number }>;
  fetchedAt: string;
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const TMD_UID = process.env.TMD_API_UID || 'api';
const TMD_UKEY = process.env.TMD_API_UKEY || 'api12345';

const CACHE_TTL_MS = 5 * 60 * 1000;
let cachedWeather: { data: SukhothaiWeatherPayload; expiresAt: number } | null = null;
const AIR_CACHE_TTL_MS = 10 * 60 * 1000;
let cachedAirQuality: { data: SukhothaiAirQualityPayload; expiresAt: number } | null = null;

function toNum(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function classifyCondition(
  rainfallMm: number,
  rainfall24hMm: number,
  descriptionTh: string,
  percentRainCover: number | null,
  humidityPct: number | null,
): WeatherCondition {
  const desc = descriptionTh.trim();
  if (/พายุ|ฝนฟ้าคะนอง|thunder|storm/i.test(desc) || rainfallMm >= 8) {
    return 'thunderstorm';
  }
  if (
    rainfallMm > 0 ||
    rainfall24hMm >= 2 ||
    /ฝน|rain|drizzle|shower/i.test(desc)
  ) {
    return 'rain';
  }
  if (
    /เมฆ|มืดครึ้ม|หมอก|cloudy|overcast/i.test(desc) ||
    (percentRainCover !== null && percentRainCover >= 20) ||
    (humidityPct !== null && humidityPct >= 82)
  ) {
    return 'partly-cloudy';
  }
  return 'sunny';
}

function getBangkokDateDdMmYyyy(): string {
  const now = new Date();
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Bangkok',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).formatToParts(now);
  const d = parts.find((p) => p.type === 'day')?.value ?? '01';
  const m = parts.find((p) => p.type === 'month')?.value ?? '01';
  const y = parts.find((p) => p.type === 'year')?.value ?? '2026';
  return `${d}/${m}/${y}`;
}

async function fetchJsonWithTimeout(url: string, timeoutMs = 8000): Promise<any> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} from ${url}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function fetchSukhothaiWeatherFromTMD(): Promise<SukhothaiWeatherPayload> {
  const now = Date.now();
  if (cachedWeather && now < cachedWeather.expiresAt) {
    return cachedWeather.data;
  }

  const base = 'https://data.tmd.go.th/api';
  const qs = `uid=${encodeURIComponent(TMD_UID)}&ukey=${encodeURIComponent(TMD_UKEY)}&format=json`;

  const [res3h, resToday, res7d] = await Promise.allSettled([
    fetchJsonWithTimeout(`${base}/Weather3Hours/V2/?${qs}`),
    fetchJsonWithTimeout(`${base}/WeatherToday/V2/?${qs}`),
    fetchJsonWithTimeout(`${base}/WeatherForecast7Days/V2/?${qs}`),
  ]);

  const pickStation = (payload: any) => {
    const list: any[] = payload?.Stations?.Station ?? [];
    return (
      list.find((s) => s?.WmoStationNumber === '48372') ||
      list.find((s) =>
        /สุโขทัย|SUKHOTHAI/i.test(
          `${s?.StationNameThai ?? ''} ${s?.StationNameEnglish ?? ''} ${s?.Province ?? ''}`,
        ),
      ) ||
      null
    );
  };

  const station3h = res3h.status === 'fulfilled' ? pickStation(res3h.value) : null;
  const stationToday = resToday.status === 'fulfilled' ? pickStation(resToday.value) : null;

  if (!station3h && !stationToday) {
    throw new Error('ไม่สามารถเชื่อมต่อข้อมูลสถานีตรวจอากาศสุโขทัยของกรมอุตุนิยมวิทยาได้');
  }

  const obs3h = station3h?.Observation ?? {};
  const obsToday = stationToday?.Observation ?? {};

  // Extract 7-day forecast for Sukhothai (matching today's Bangkok date)
  let descriptionTh = '';
  let percentRainCover: number | null = null;
  let forecastMaxTemp: number | null = null;
  let forecastMinTemp: number | null = null;

  if (res7d.status === 'fulfilled') {
    const provinces: any[] = res7d.value?.Provinces?.Province ?? [];
    const skt = provinces.find((p) =>
      /สุโขทัย|Sukhothai/i.test(`${p?.ProvinceNameThai ?? ''} ${p?.ProvinceNameEnglish ?? ''}`),
    );
    const f = skt?.SevenDaysForecast;
    const dates: string[] = Array.isArray(f?.ForecastDate) ? f.ForecastDate : [];
    if (dates.length > 0) {
      const todayStr = getBangkokDateDdMmYyyy();
      let idx = dates.findIndex((d) => d === todayStr);
      if (idx === -1) idx = dates.length - 1;
      descriptionTh = String(f?.DescriptionThai?.[idx] ?? '').trim();
      percentRainCover = toNum(f?.PercentRainCover?.[idx]);
      forecastMaxTemp = toNum(f?.MaximumTemperature?.[idx]);
      forecastMinTemp = toNum(f?.MinimumTemperature?.[idx]);
    }
  }

  const airTemp =
    toNum(obs3h.AirTemperature) ?? toNum(obsToday.Temperature) ?? toNum(obsToday.MaxTemperature) ?? 30;
  const maxTempC = toNum(obsToday.MaxTemperature) ?? forecastMaxTemp;
  const minTempC = toNum(obsToday.MinTemperature) ?? forecastMinTemp;
  const humidityPct = toNum(obs3h.RelativeHumidity) ?? toNum(obsToday.RelativeHumidity);
  const rainfallMm = toNum(obs3h.Rainfall) ?? toNum(obsToday.Rainfall) ?? 0;
  const rainfall24hMm = toNum(obs3h.Rainfall24Hr) ?? rainfallMm;
  const windSpeedKnots = toNum(obs3h.WindSpeed) ?? toNum(obsToday.WindSpeed);
  const windSpeedKmh =
    windSpeedKnots !== null ? Math.round(windSpeedKnots * 1.852 * 10) / 10 : null;

  const condition = classifyCondition(
    rainfallMm,
    rainfall24hMm,
    descriptionTh,
    percentRainCover,
    humidityPct,
  );

  if (!descriptionTh) {
    descriptionTh =
      condition === 'thunderstorm'
        ? 'ฝนฟ้าคะนอง'
        : condition === 'rain'
          ? 'มีฝนตก'
          : condition === 'partly-cloudy'
            ? 'มีเมฆบางส่วน'
            : 'อากาศแจ่มใส แดดจัด';
  }

  const payload: SukhothaiWeatherPayload = {
    source: 'กรมอุตุนิยมวิทยา (TMD)',
    stationNameTh: String(station3h?.StationNameThai ?? stationToday?.StationNameThai ?? 'สุโขทัย'),
    stationNumber: String(station3h?.WmoStationNumber ?? stationToday?.WmoStationNumber ?? '48372'),
    observedAt: String(obs3h.DateTime ?? obsToday.DateTime ?? ''),
    temperatureC: Math.round(airTemp * 10) / 10,
    maxTempC,
    minTempC,
    humidityPct,
    rainfallMm,
    rainfall24hMm,
    windSpeedKmh,
    percentRainCover,
    descriptionTh,
    condition,
    fetchedAt: new Date().toISOString(),
  };

  cachedWeather = { data: payload, expiresAt: now + CACHE_TTL_MS };
  return payload;
}

function classifyThailandPm25(pm25: number): {
  thAqi: number;
  level: AirQualityLevel;
  levelLabelTh: string;
  healthAdviceTh: string;
} {
  const v = Math.max(0, pm25);
  let thAqi = 0;
  if (v <= 15.0) {
    thAqi = Math.round((v / 15.0) * 25);
    return {
      thAqi,
      level: 'very-good',
      levelLabelTh: 'ดีมาก',
      healthAdviceTh: 'คุณภาพอากาศดีมาก เหมาะสำหรับกิจกรรมกลางแจ้งและออกกำลังกายทุกประเภท',
    };
  }
  if (v <= 25.0) {
    thAqi = Math.round(25 + ((v - 15.0) / 10.0) * 25);
    return {
      thAqi,
      level: 'good',
      levelLabelTh: 'ดี',
      healthAdviceTh: 'คุณภาพอากาศดี สามารถทำกิจกรรมกลางแจ้งและเรียนภาคปฏิบัติได้ตามปกติ',
    };
  }
  if (v <= 37.5) {
    thAqi = Math.round(50 + ((v - 25.0) / 12.5) * 50);
    return {
      thAqi,
      level: 'moderate',
      levelLabelTh: 'ปานกลาง',
      healthAdviceTh: 'ทำกิจกรรมกลางแจ้งได้ตามปกติ ผู้ที่มีโรคทางเดินหายใจควรสังเกตอาการ',
    };
  }
  if (v <= 75.0) {
    thAqi = Math.round(100 + ((v - 37.5) / 37.5) * 100);
    return {
      thAqi,
      level: 'unhealthy-sensitive',
      levelLabelTh: 'เริ่มมีผลกระทบต่อสุขภาพ',
      healthAdviceTh: 'ควรลดระยะเวลากิจกรรมกลางแจ้งที่ออกแรงมาก และสวมหน้ากากป้องกันฝุ่น PM 2.5',
    };
  }
  thAqi = Math.round(200 + (v - 75.0));
  return {
    thAqi,
    level: 'unhealthy',
    levelLabelTh: 'มีผลกระทบต่อสุขภาพ',
    healthAdviceTh: 'หลีกเลี่ยงกิจกรรมกลางแจ้ง ควรอยู่ในอาคารและสวมหน้ากาก N95 เมื่อออกนอกอาคาร',
  };
}

async function fetchSukhothaiAirQualityFromApi(): Promise<SukhothaiAirQualityPayload> {
  const now = Date.now();
  if (cachedAirQuality && now < cachedAirQuality.expiresAt) {
    return cachedAirQuality.data;
  }

  // Sukhothai Technical College coordinates (ต.บ้านกล้วย อ.เมือง จ.สุโขทัย)
  const lat = 17.0055;
  const lon = 99.8265;
  const url =
    `https://air-quality-api.open-meteo.com/v1/air-quality` +
    `?latitude=${lat}&longitude=${lon}` +
    `&current=pm2_5,pm10,ozone,us_aqi` +
    `&hourly=pm2_5&forecast_days=1&timezone=Asia%2FBangkok`;

  const raw = await fetchJsonWithTimeout(url, 8000);
  const current = raw?.current ?? {};
  const pm25Raw = toNum(current.pm2_5);
  if (pm25Raw === null) {
    throw new Error('ไม่สามารถอ่านค่า PM 2.5 จากแหล่งข้อมูลได้');
  }

  const pm25 = Math.round(pm25Raw * 10) / 10;
  const pm10Val = toNum(current.pm10);
  const pm10 = pm10Val !== null ? Math.round(pm10Val * 10) / 10 : null;
  const usAqiVal = toNum(current.us_aqi);
  const usAqi = usAqiVal !== null ? Math.round(usAqiVal) : null;
  const ozoneVal = toNum(current.ozone);
  const ozone = ozoneVal !== null ? Math.round(ozoneVal) : null;

  const hourlyTimes: string[] = Array.isArray(raw?.hourly?.time) ? raw.hourly.time : [];
  const hourlyValues: unknown[] = Array.isArray(raw?.hourly?.pm2_5) ? raw.hourly.pm2_5 : [];
  const hourlyPm25: Array<{ hour: string; pm25: number }> = [];
  for (let i = 0; i < Math.min(hourlyTimes.length, hourlyValues.length); i++) {
    const val = toNum(hourlyValues[i]);
    if (val === null) continue;
    const hourPart = String(hourlyTimes[i]).split('T')[1]?.slice(0, 5) ?? `${String(i).padStart(2, '0')}:00`;
    hourlyPm25.push({ hour: hourPart, pm25: Math.round(val * 10) / 10 });
  }

  const classified = classifyThailandPm25(pm25);

  const payload: SukhothaiAirQualityPayload = {
    source: 'Open-Meteo CAMS · เกณฑ์กรมควบคุมมลพิษ',
    locationNameTh: 'อ.เมือง จ.สุโขทัย',
    latitude: lat,
    longitude: lon,
    observedAt: String(current.time ?? '').replace('T', ' '),
    pm25,
    pm10,
    usAqi,
    thAqi: classified.thAqi,
    ozone,
    level: classified.level,
    levelLabelTh: classified.levelLabelTh,
    healthAdviceTh: classified.healthAdviceTh,
    hourlyPm25,
    fetchedAt: new Date().toISOString(),
  };

  cachedAirQuality = { data: payload, expiresAt: now + AIR_CACHE_TTL_MS };
  return payload;
}

async function startServer() {
  const app = express();

  app.get('/api/weather', async (_req, res) => {
    try {
      const data = await fetchSukhothaiWeatherFromTMD();
      res.setHeader('Cache-Control', 'public, max-age=120');
      res.json(data);
    } catch (err) {
      if (cachedWeather) {
        res.json(cachedWeather.data);
        return;
      }
      const message = err instanceof Error ? err.message : 'Weather fetch failed';
      res.status(502).json({ error: message });
    }
  });

  app.get('/api/air-quality', async (_req, res) => {
    try {
      const data = await fetchSukhothaiAirQualityFromApi();
      res.setHeader('Cache-Control', 'public, max-age=180');
      res.json(data);
    } catch (err) {
      if (cachedAirQuality) {
        res.json(cachedAirQuality.data);
        return;
      }
      const message = err instanceof Error ? err.message : 'Air quality fetch failed';
      res.status(502).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
