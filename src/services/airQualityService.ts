export type AirQualityLevel =
  | 'very-good'
  | 'good'
  | 'moderate'
  | 'unhealthy-sensitive'
  | 'unhealthy';

export interface SukhothaiAirQualityData {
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

async function fetchOpenMeteoAirQualityDirect(): Promise<SukhothaiAirQualityData> {
  const lat = 17.0055;
  const lon = 99.8265;
  const url =
    `https://air-quality-api.open-meteo.com/v1/air-quality` +
    `?latitude=${lat}&longitude=${lon}` +
    `&current=pm2_5,pm10,ozone,us_aqi` +
    `&hourly=pm2_5&forecast_days=1&timezone=Asia%2FBangkok`;

  const res = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!res.ok) {
    throw new Error(`Open-Meteo air quality error: ${res.status}`);
  }
  const raw = await res.json();
  const current = raw?.current ?? {};
  const pm25Raw = Number(current.pm2_5);
  if (!Number.isFinite(pm25Raw)) {
    throw new Error('Invalid air quality data');
  }

  const pm25 = Math.round(pm25Raw * 10) / 10;
  const pm10Raw = Number(current.pm10);
  const usAqiRaw = Number(current.us_aqi);
  const ozoneRaw = Number(current.ozone);

  const hourlyTimes: string[] = Array.isArray(raw?.hourly?.time) ? raw.hourly.time : [];
  const hourlyValues: unknown[] = Array.isArray(raw?.hourly?.pm2_5) ? raw.hourly.pm2_5 : [];
  const hourlyPm25: Array<{ hour: string; pm25: number }> = [];
  for (let i = 0; i < Math.min(hourlyTimes.length, hourlyValues.length); i++) {
    const val = Number(hourlyValues[i]);
    if (!Number.isFinite(val)) continue;
    const hourPart =
      String(hourlyTimes[i]).split('T')[1]?.slice(0, 5) ?? `${String(i).padStart(2, '0')}:00`;
    hourlyPm25.push({ hour: hourPart, pm25: Math.round(val * 10) / 10 });
  }

  const classified = classifyClientPm25(pm25);

  return {
    source: 'Open-Meteo CAMS · เกณฑ์กรมควบคุมมลพิษ',
    locationNameTh: 'อ.เมือง จ.สุโขทัย',
    latitude: lat,
    longitude: lon,
    observedAt: String(current.time ?? '').replace('T', ' '),
    pm25,
    pm10: Number.isFinite(pm10Raw) ? Math.round(pm10Raw * 10) / 10 : null,
    usAqi: Number.isFinite(usAqiRaw) ? Math.round(usAqiRaw) : null,
    thAqi: classified.thAqi,
    ozone: Number.isFinite(ozoneRaw) ? Math.round(ozoneRaw) : null,
    level: classified.level,
    levelLabelTh: classified.levelLabelTh,
    healthAdviceTh: classified.healthAdviceTh,
    hourlyPm25,
    fetchedAt: new Date().toISOString(),
  };
}

export async function fetchSukhothaiAirQuality(): Promise<SukhothaiAirQualityData> {
  // Try server proxy first; fall back directly to Open-Meteo CORS endpoint on static hosting
  try {
    const res = await fetch('/api/air-quality', {
      headers: { Accept: 'application/json' },
    });
    const contentType = res.headers.get('content-type') ?? '';
    if (res.ok && contentType.includes('application/json')) {
      const data = (await res.json()) as Partial<SukhothaiAirQualityData>;
      if (typeof data?.pm25 === 'number') {
        return data as SukhothaiAirQualityData;
      }
    }
  } catch {
    // Fallback below
  }
  return await fetchOpenMeteoAirQualityDirect();
}

export function classifyClientPm25(pm25: number): {
  thAqi: number;
  level: AirQualityLevel;
  levelLabelTh: string;
  healthAdviceTh: string;
} {
  const v = Math.max(0, pm25);
  if (v <= 15.0) {
    return {
      thAqi: Math.round((v / 15.0) * 25),
      level: 'very-good',
      levelLabelTh: 'ดีมาก',
      healthAdviceTh: 'คุณภาพอากาศดีมาก เหมาะสำหรับกิจกรรมกลางแจ้งและออกกำลังกายทุกประเภท',
    };
  }
  if (v <= 25.0) {
    return {
      thAqi: Math.round(25 + ((v - 15.0) / 10.0) * 25),
      level: 'good',
      levelLabelTh: 'ดี',
      healthAdviceTh: 'คุณภาพอากาศดี สามารถทำกิจกรรมกลางแจ้งและเรียนภาคปฏิบัติได้ตามปกติ',
    };
  }
  if (v <= 37.5) {
    return {
      thAqi: Math.round(50 + ((v - 25.0) / 12.5) * 50),
      level: 'moderate',
      levelLabelTh: 'ปานกลาง',
      healthAdviceTh: 'ทำกิจกรรมกลางแจ้งได้ตามปกติ ผู้ที่มีโรคทางเดินหายใจควรสังเกตอาการ',
    };
  }
  if (v <= 75.0) {
    return {
      thAqi: Math.round(100 + ((v - 37.5) / 37.5) * 100),
      level: 'unhealthy-sensitive',
      levelLabelTh: 'เริ่มมีผลกระทบต่อสุขภาพ',
      healthAdviceTh: 'ควรลดระยะเวลากิจกรรมกลางแจ้งที่ออกแรงมาก และสวมหน้ากากป้องกันฝุ่น PM 2.5',
    };
  }
  return {
    thAqi: Math.round(200 + (v - 75.0)),
    level: 'unhealthy',
    levelLabelTh: 'มีผลกระทบต่อสุขภาพ',
    healthAdviceTh: 'หลีกเลี่ยงกิจกรรมกลางแจ้ง ควรอยู่ในอาคารและสวมหน้ากาก N95 เมื่อออกนอกอาคาร',
  };
}

export function getAirQualityUiMeta(level: AirQualityLevel): {
  shortTh: string;
  dotColor: string;
  badgeClass: string;
  textClass: string;
  barColor: string;
} {
  switch (level) {
    case 'very-good':
      return {
        shortTh: 'ดีมาก',
        dotColor: 'bg-sky-500',
        badgeClass: 'bg-sky-500/15 text-sky-600 dark:text-sky-300 border-sky-500/30',
        textClass: 'text-sky-500',
        barColor: 'bg-sky-500',
      };
    case 'good':
      return {
        shortTh: 'ดี',
        dotColor: 'bg-emerald-500',
        badgeClass: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/30',
        textClass: 'text-emerald-500',
        barColor: 'bg-emerald-500',
      };
    case 'moderate':
      return {
        shortTh: 'ปานกลาง',
        dotColor: 'bg-amber-400',
        badgeClass: 'bg-amber-500/15 text-amber-600 dark:text-amber-300 border-amber-500/30',
        textClass: 'text-amber-500',
        barColor: 'bg-amber-400',
      };
    case 'unhealthy-sensitive':
      return {
        shortTh: 'เริ่มมีผลฯ',
        dotColor: 'bg-orange-500',
        badgeClass: 'bg-orange-500/15 text-orange-600 dark:text-orange-300 border-orange-500/30',
        textClass: 'text-orange-500',
        barColor: 'bg-orange-500',
      };
    case 'unhealthy':
      return {
        shortTh: 'มีผลกระทบ',
        dotColor: 'bg-rose-500',
        badgeClass: 'bg-rose-500/15 text-rose-600 dark:text-rose-300 border-rose-500/30',
        textClass: 'text-rose-500',
        barColor: 'bg-rose-500',
      };
  }
}
