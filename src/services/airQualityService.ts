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

export async function fetchSukhothaiAirQuality(): Promise<SukhothaiAirQualityData> {
  const res = await fetch('/api/air-quality', {
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new Error(`Air quality API error: ${res.status}`);
  }
  return (await res.json()) as SukhothaiAirQualityData;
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
