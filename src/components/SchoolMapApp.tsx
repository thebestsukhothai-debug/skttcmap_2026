import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUp,
  Building2,
  ChevronDown,
  ChevronUp,
  Cloud,
  CloudLightning,
  CloudRain,
  CloudSun,
  Droplets,
  Eye,
  EyeOff,
  Fish,
  Footprints,
  Gauge,
  Layers,
  MapPin,
  Maximize2,
  Minimize2,
  Moon,
  Navigation,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  Sun,
  Sunrise,
  Sunset,
  Target,
  Trophy,
  User,
  Users,
  Volume2,
  VolumeX,
  Wind,
  X,
} from 'lucide-react';
import {
  CAMPUS_BUILDINGS,
  CampusBuilding,
  CampusCategory,
  FloorPlanSlot,
} from '../data/campusData';
import {
  CampusScene,
  FishingState,
  PenaltyState,
  ProjectedLabel,
  STUDENT_CHARACTER_PRESETS,
  StudentGender,
} from '../scene/CampusScene';
import { subscribeVisitorStats, VisitorStatsState } from '../services/visitorStats';
import {
  fetchSukhothaiWeather,
  getWeatherThaiMeta,
  SukhothaiWeatherData,
  WeatherAudioEngine,
  WeatherCondition,
} from '../services/weatherService';
import {
  classifyClientPm25,
  fetchSukhothaiAirQuality,
  getAirQualityUiMeta,
  SukhothaiAirQualityData,
} from '../services/airQualityService';

declare const __APP_VERSION__: string | undefined;

const APP_VERSION =
  typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : 'version.1.261218';

const CATEGORY_TABS: Array<{ id: CampusCategory; label: string }> = [
  { id: 'all', label: 'ทั้งหมด' },
  { id: 'academic', label: 'อาคารเรียน' },
  { id: 'workshop', label: 'แผนกวิชาช่าง' },
  { id: 'facility', label: 'สนาม/บริการ' },
  { id: 'landmark', label: 'จุดสำคัญ' },
];

function getThailandTimeHours(): number {
  const now = new Date();
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Bangkok',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(now);
    const hourStr = parts.find((p) => p.type === 'hour')?.value;
    const minStr = parts.find((p) => p.type === 'minute')?.value;
    if (hourStr !== undefined && minStr !== undefined) {
      const h = Number(hourStr) % 24;
      const m = Number(minStr);
      if (Number.isFinite(h) && Number.isFinite(m)) {
        return h + m / 60;
      }
    }
  } catch {
    // Fallback to fixed UTC+7 offset if timezone lookup fails
  }
  const bangkok = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  return bangkok.getUTCHours() + bangkok.getUTCMinutes() / 60;
}

function formatThaiTime(hours: number): { clock: string; period: string; isNight: boolean } {
  const normalized = ((hours % 24) + 24) % 24;
  const totalMinutes = Math.round(normalized * 60) % (24 * 60);
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  const clock = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')} น.`;

  if (normalized >= 5.5 && normalized < 9) return { clock, period: 'ยามเช้า', isNight: false };
  if (normalized >= 9 && normalized < 16.5) return { clock, period: 'กลางวัน', isNight: false };
  if (normalized >= 16.5 && normalized < 19) return { clock, period: 'ยามเย็น', isNight: false };
  return { clock, period: 'กลางคืน', isNight: true };
}

function getThaiCompassInfo(headingDeg: number): {
  abbr: string;
  shortTh: string;
  labelTh: string;
  deg: number;
} {
  const normalized = ((headingDeg % 360) + 360) % 360;
  const deg = Math.round(normalized) % 360;
  const dirs = [
    { abbr: 'N', shortTh: 'เหนือ', labelTh: 'เหนือ' },
    { abbr: 'NE', shortTh: 'ตอ.น.', labelTh: 'ตะวันออกเฉียงเหนือ' },
    { abbr: 'E', shortTh: 'ตะวันออก', labelTh: 'ตะวันออก' },
    { abbr: 'SE', shortTh: 'ตอ.ต.', labelTh: 'ตะวันออกเฉียงใต้' },
    { abbr: 'S', shortTh: 'ใต้', labelTh: 'ใต้' },
    { abbr: 'SW', shortTh: 'ตต.ต.', labelTh: 'ตะวันตกเฉียงใต้' },
    { abbr: 'W', shortTh: 'ตะวันตก', labelTh: 'ตะวันตก' },
    { abbr: 'NW', shortTh: 'ตต.น.', labelTh: 'ตะวันตกเฉียงเหนือ' },
  ];
  const idx = Math.round(normalized / 45) % 8;
  return { ...dirs[idx], deg };
}

function renderWeatherIcon(
  condition: WeatherCondition,
  isNight: boolean,
  className = 'w-4 h-4 shrink-0',
) {
  switch (condition) {
    case 'sunny':
      return isNight ? (
        <Moon className={`${className} text-amber-300`} />
      ) : (
        <Sun className={`${className} text-amber-500`} />
      );
    case 'partly-cloudy':
      return <CloudSun className={`${className} text-sky-500`} />;
    case 'rain':
      return <CloudRain className={`${className} text-blue-500`} />;
    case 'thunderstorm':
      return <CloudLightning className={`${className} text-indigo-400`} />;
  }
}

export default function SchoolMapApp() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<CampusScene | null>(null);
  const labelRefs = useRef<Map<string, HTMLButtonElement>>(new Map());

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(false);
  const [timePanelOpen, setTimePanelOpen] = useState<boolean>(false);
  const [showLabels, setShowLabels] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeCategory, setActiveCategory] = useState<CampusCategory>('all');
  const [timeOfDay, setTimeOfDay] = useState<number>(() => getThailandTimeHours());
  const [eastGateOpen, setEastGateOpen] = useState<boolean>(false);
  const [adminFloor, setAdminFloor] = useState<null | 1 | 2 | 3>(null);
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const [walkMode, setWalkMode] = useState<boolean>(false);
  const [characterPresetId, setCharacterPresetId] = useState<string>('male_1');
  const [charPickerTab, setCharPickerTab] = useState<StudentGender>('male');
  const [charPickerOpen, setCharPickerOpen] = useState<boolean>(false);
  const [walkSprinting, setWalkSprinting] = useState<boolean>(false);
  const [fishingState, setFishingState] = useState<FishingState>({
    nearLagoon: false,
    isSitting: false,
    status: 'idle',
    caughtCount: 0,
    lastCatch: null,
    missedMessage: null,
  });
  const [penaltyState, setPenaltyState] = useState<PenaltyState>({
    nearGoal: null,
    isPlaying: false,
    goalSide: 'north',
    status: 'idle',
    aimNormalized: 0,
    goalsScored: 0,
    attempts: 0,
    streak: 0,
    lastOutcomeMessage: null,
  });
  const [joystickKnob, setJoystickKnob] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const joystickPadRef = useRef<HTMLDivElement | null>(null);
  const joystickPointerId = useRef<number | null>(null);
  const [headingDeg, setHeadingDeg] = useState<number>(10);
  const [contextLost, setContextLost] = useState<boolean>(false);
  const [retryKey, setRetryKey] = useState<number>(0);
  const [hintPhase, setHintPhase] = useState<'visible' | 'fading' | 'hidden'>('visible');
  const [leftHintDismissed, setLeftHintDismissed] = useState<boolean>(false);
  const [rightHintDismissed, setRightHintDismissed] = useState<boolean>(false);
  const [visitorStats, setVisitorStats] = useState<VisitorStatsState>({
    activeViewers: null,
    totalVisits: null,
    todayVisits: null,
    loading: true,
  });
  const [showTodayDetail, setShowTodayDetail] = useState<boolean>(false);
  const [devCreditExpanded, setDevCreditExpanded] = useState<boolean>(false);
  const appRootRef = useRef<HTMLDivElement | null>(null);
  const [isNativeFullscreen, setIsNativeFullscreen] = useState<boolean>(false);
  const [isImmersiveExpanded, setIsImmersiveExpanded] = useState<boolean>(false);

  const weatherAudioRef = useRef<WeatherAudioEngine | null>(null);
  const [weatherData, setWeatherData] = useState<SukhothaiWeatherData | null>(null);
  const [weatherLoading, setWeatherLoading] = useState<boolean>(true);
  const [weatherError, setWeatherError] = useState<string | null>(null);
  const [weatherPanelOpen, setWeatherPanelOpen] = useState<boolean>(false);
  const [weatherEnabled, setWeatherEnabled] = useState<boolean>(true);
  const [weatherOverride, setWeatherOverride] = useState<WeatherCondition | null>(null);
  const [weatherAudioOn, setWeatherAudioOn] = useState<boolean>(false);

  const [airData, setAirData] = useState<SukhothaiAirQualityData | null>(null);
  const [airLoading, setAirLoading] = useState<boolean>(true);
  const [airError, setAirError] = useState<string | null>(null);
  const [airPanelOpen, setAirPanelOpen] = useState<boolean>(false);
  const [pm25Override, setPm25Override] = useState<number | null>(null);

  const loadWeather = useCallback(async () => {
    setWeatherLoading(true);
    setWeatherError(null);
    try {
      const data = await fetchSukhothaiWeather();
      setWeatherData(data);
    } catch {
      setWeatherError('ไม่สามารถดึงข้อมูลสภาพอากาศจากกรมอุตุฯ ได้ชั่วคราว');
    } finally {
      setWeatherLoading(false);
    }
  }, []);

  const loadAirQuality = useCallback(async () => {
    setAirLoading(true);
    setAirError(null);
    try {
      const data = await fetchSukhothaiAirQuality();
      setAirData(data);
    } catch {
      setAirError('ไม่สามารถดึงข้อมูลคุณภาพอากาศ PM 2.5 ได้ชั่วคราว');
    } finally {
      setAirLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadWeather();
    void loadAirQuality();
    const timer = window.setInterval(() => {
      void loadWeather();
      void loadAirQuality();
    }, 600_000);
    return () => {
      window.clearInterval(timer);
    };
  }, [loadWeather, loadAirQuality]);

  useEffect(() => {
    const engine = new WeatherAudioEngine();
    weatherAudioRef.current = engine;
    return () => {
      engine.dispose();
      weatherAudioRef.current = null;
    };
  }, []);

  useEffect(() => {
    const unsubscribe = subscribeVisitorStats((nextStats) => {
      setVisitorStats(nextStats);
    });
    return () => {
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    const fadeTimer = window.setTimeout(() => {
      setHintPhase((prev) => (prev === 'visible' ? 'fading' : prev));
    }, 9500);
    const hideTimer = window.setTimeout(() => {
      setHintPhase('hidden');
    }, 10000);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(hideTimer);
    };
  }, []);

  const selectedBuilding: CampusBuilding | null = useMemo(
    () => CAMPUS_BUILDINGS.find((b) => b.id === selectedId) ?? null,
    [selectedId],
  );

  const filteredBuildings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return CAMPUS_BUILDINGS.filter((b) => {
      if (activeCategory !== 'all' && b.category !== activeCategory) return false;
      if (!q) return true;
      const inFloorPlans =
        b.floorPlans?.some((fp) =>
          fp.slots.some(
            (s) =>
              s.name.toLowerCase().includes(q) ||
              s.shortName.toLowerCase().includes(q) ||
              s.details?.some((d) => d.toLowerCase().includes(q)),
          ),
        ) ?? false;
      return (
        b.code.toLowerCase().includes(q) ||
        b.nameTh.toLowerCase().includes(q) ||
        b.shortNameTh.toLowerCase().includes(q) ||
        b.subRooms.some((r) => r.toLowerCase().includes(q)) ||
        inFloorPlans
      );
    });
  }, [activeCategory, searchQuery]);

  const timeInfo = useMemo(() => formatThaiTime(timeOfDay), [timeOfDay]);
  const compassInfo = useMemo(() => getThaiCompassInfo(headingDeg), [headingDeg]);
  const effectiveCondition: WeatherCondition =
    weatherOverride ?? weatherData?.condition ?? 'partly-cloudy';
  const weatherMeta = useMemo(
    () => getWeatherThaiMeta(effectiveCondition),
    [effectiveCondition],
  );
  const effectivePm25 = pm25Override ?? airData?.pm25 ?? null;
  const effectiveAirInfo = useMemo(
    () => (effectivePm25 !== null ? classifyClientPm25(effectivePm25) : null),
    [effectivePm25],
  );
  const airUiMeta = useMemo(
    () => getAirQualityUiMeta(effectiveAirInfo?.level ?? 'good'),
    [effectiveAirInfo],
  );
  const currentBangkokHourPrefix = useMemo(() => {
    const h = Math.floor(((timeOfDay % 24) + 24) % 24);
    return `${String(h).padStart(2, '0')}:`;
  }, [timeOfDay]);

  const activeFloorPlan = useMemo(() => {
    if (!selectedBuilding?.floorPlans || adminFloor === null) return null;
    return selectedBuilding.floorPlans.find((fp) => fp.floor === adminFloor) ?? null;
  }, [selectedBuilding, adminFloor]);

  const selectedRoomSlot: FloorPlanSlot | null = useMemo(() => {
    if (!activeFloorPlan || !selectedRoomId) return null;
    return activeFloorPlan.slots.find((s) => s.id === selectedRoomId) ?? null;
  }, [activeFloorPlan, selectedRoomId]);

  const handleSelectBuilding = useCallback(
    (id: string | null) => {
      setSelectedId(id);
      if (id !== 'M') {
        setAdminFloor(null);
        setSelectedRoomId(null);
      }
      if (walkMode) {
        if (id === null) {
          setWalkMode(false);
          sceneRef.current?.focusBuilding(null);
        } else {
          sceneRef.current?.teleportStudentNearBuilding(id);
        }
      } else {
        sceneRef.current?.focusBuilding(id);
      }
      if (id && typeof window !== 'undefined' && window.innerWidth < 640) {
        setSidebarOpen(false);
      }
    },
    [walkMode],
  );

  const handleToggleWalkMode = useCallback(() => {
    setLeftHintDismissed(true);
    setWalkMode((prev) => {
      const next = !prev;
      if (next) {
        setSelectedId(null);
        setAdminFloor(null);
        setSelectedRoomId(null);
        if (typeof window !== 'undefined' && window.innerWidth < 640) {
          setSidebarOpen(false);
          setTimePanelOpen(false);
          setWeatherPanelOpen(false);
          setAirPanelOpen(false);
        }
      } else {
        setWalkSprinting(false);
        setJoystickKnob({ x: 0, y: 0 });
        joystickPointerId.current = null;
        sceneRef.current?.setWalkJoystick(0, 0);
      }
      return next;
    });
  }, []);

  const updateJoystickFromPointer = useCallback((clientX: number, clientY: number) => {
    const pad = joystickPadRef.current;
    if (!pad) return;
    const rect = pad.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.36;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR && dist > 0) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setJoystickKnob({ x: dx, y: dy });
    // Forward is negative screen Y
    sceneRef.current?.setWalkJoystick(dx / maxR, -dy / maxR);
  }, []);

  const handleToggleSidebar = useCallback(() => {
    setLeftHintDismissed(true);
    setSidebarOpen((prev) => {
      const next = !prev;
      if (next && typeof window !== 'undefined' && window.innerWidth < 640) {
        setTimePanelOpen(false);
        setWeatherPanelOpen(false);
        setAirPanelOpen(false);
      }
      return next;
    });
  }, []);

  const handleToggleTimePanel = useCallback(() => {
    setRightHintDismissed(true);
    setTimePanelOpen((prev) => {
      const next = !prev;
      if (next) {
        setWeatherPanelOpen(false);
        setAirPanelOpen(false);
        if (typeof window !== 'undefined' && window.innerWidth < 640) {
          setSidebarOpen(false);
        }
      }
      return next;
    });
  }, []);

  const handleToggleWeatherPanel = useCallback(() => {
    setWeatherPanelOpen((prev) => {
      const next = !prev;
      if (next) {
        setTimePanelOpen(false);
        setAirPanelOpen(false);
        if (typeof window !== 'undefined' && window.innerWidth < 640) {
          setSidebarOpen(false);
        }
      }
      return next;
    });
  }, []);

  const handleToggleAirPanel = useCallback(() => {
    setAirPanelOpen((prev) => {
      const next = !prev;
      if (next) {
        setWeatherPanelOpen(false);
        setTimePanelOpen(false);
        if (typeof window !== 'undefined' && window.innerWidth < 640) {
          setSidebarOpen(false);
        }
      }
      return next;
    });
  }, []);

  useEffect(() => {
    const syncFs = () => {
      const doc = document as Document & { webkitFullscreenElement?: Element | null };
      const active = Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);
      setIsNativeFullscreen(active);
      if (active) {
        setIsImmersiveExpanded(false);
      }
    };
    document.addEventListener('fullscreenchange', syncFs);
    document.addEventListener('webkitfullscreenchange', syncFs);
    return () => {
      document.removeEventListener('fullscreenchange', syncFs);
      document.removeEventListener('webkitfullscreenchange', syncFs);
    };
  }, []);

  const isExpandedView = isNativeFullscreen || isImmersiveExpanded;

  const handleToggleFullscreen = useCallback(async () => {
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => Promise<void> | void;
    };
    const rootEl = (appRootRef.current ?? document.documentElement) as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    };

    if (doc.fullscreenElement || doc.webkitFullscreenElement) {
      try {
        if (doc.exitFullscreen) {
          await doc.exitFullscreen();
        } else if (doc.webkitExitFullscreen) {
          await doc.webkitExitFullscreen();
        }
      } catch {
        // Ignore browser exit errors
      }
      setIsNativeFullscreen(false);
      setIsImmersiveExpanded(false);
      return;
    }

    if (isImmersiveExpanded) {
      setIsImmersiveExpanded(false);
      return;
    }

    setWeatherPanelOpen(false);
    setAirPanelOpen(false);
    setTimePanelOpen(false);

    try {
      if (rootEl.requestFullscreen) {
        await rootEl.requestFullscreen();
        return;
      }
      if (rootEl.webkitRequestFullscreen) {
        await rootEl.webkitRequestFullscreen();
        return;
      }
    } catch {
      // Fallback to immersive full-viewport mode (e.g. iOS Safari or restricted iframe)
    }
    setIsImmersiveExpanded(true);
  }, [isImmersiveExpanded]);

  const handleUpdateLabels = useCallback((snapshots: ProjectedLabel[]) => {
    for (let i = 0; i < snapshots.length; i++) {
      const snap = snapshots[i];
      const el = labelRefs.current.get(snap.id);
      if (!el) continue;

      if (!snap.visible || snap.distance > 310) {
        el.style.opacity = '0';
        el.style.pointerEvents = 'none';
      } else {
        const scale = Math.max(0.76, Math.min(1.02, 165 / Math.max(snap.distance, 60)));
        el.style.opacity = '1';
        el.style.pointerEvents = 'auto';
        el.style.transform = `translate3d(${snap.x.toFixed(1)}px, ${snap.y.toFixed(1)}px, 0) translate(-50%, -100%) scale(${scale.toFixed(3)})`;
      }
    }
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    setContextLost(false);
    let campusScene: CampusScene | null = null;
    try {
      campusScene = new CampusScene(container, {
        onSelectBuilding: (id) => {
          setSelectedId(id);
          sceneRef.current?.focusBuilding(id);
        },
        onHoverBuilding: (id) => {
          setHoveredId(id);
        },
        onUpdateLabels: handleUpdateLabels,
        onCompassChange: (deg) => setHeadingDeg(deg),
        onContextLost: (lost) => setContextLost(lost),
        onThunderFlash: () => {
          weatherAudioRef.current?.playThunderClap();
        },
        onFishingChange: (st) => {
          setFishingState(st);
        },
        onPenaltyChange: (st) => {
          setPenaltyState(st);
        },
      });
      sceneRef.current = campusScene;
    } catch {
      setContextLost(true);
    }

    return () => {
      campusScene?.dispose();
      sceneRef.current = null;
    };
  }, [handleUpdateLabels, retryKey]);

  useEffect(() => {
    sceneRef.current?.setTimeOfDay(timeOfDay);
  }, [timeOfDay, retryKey]);

  useEffect(() => {
    sceneRef.current?.setWeather(effectiveCondition, weatherEnabled);
  }, [effectiveCondition, weatherEnabled, retryKey]);

  useEffect(() => {
    sceneRef.current?.setAirQualityPm25(effectivePm25 ?? 0);
  }, [effectivePm25, retryKey]);

  useEffect(() => {
    weatherAudioRef.current?.setState(weatherAudioOn, weatherEnabled, effectiveCondition);
  }, [weatherAudioOn, weatherEnabled, effectiveCondition]);

  useEffect(() => {
    sceneRef.current?.setEastGateOpen(eastGateOpen);
  }, [eastGateOpen]);

  useEffect(() => {
    if (selectedId !== 'M') {
      setAdminFloor(null);
      setSelectedRoomId(null);
      return;
    }
    sceneRef.current?.setAdminFloorView(adminFloor);
  }, [selectedId, adminFloor]);

  useEffect(() => {
    sceneRef.current?.setAdminHighlightedRoom(selectedRoomId);
  }, [selectedRoomId]);

  useEffect(() => {
    sceneRef.current?.setWalkMode(walkMode);
    if (!walkMode) setCharPickerOpen(false);
  }, [walkMode, retryKey]);

  useEffect(() => {
    sceneRef.current?.setStudentCharacter(characterPresetId);
  }, [characterPresetId, retryKey]);

  useEffect(() => {
    sceneRef.current?.setWalkSprinting(walkSprinting);
  }, [walkSprinting]);

  const activeCharacter = useMemo(
    () =>
      STUDENT_CHARACTER_PRESETS.find((p) => p.id === characterPresetId) ??
      STUDENT_CHARACTER_PRESETS[0],
    [characterPresetId],
  );

  const visibleCharacterList = useMemo(
    () => STUDENT_CHARACTER_PRESETS.filter((p) => p.gender === charPickerTab),
    [charPickerTab],
  );

  const panelSurface = timeInfo.isNight
    ? 'bg-slate-900/92 text-slate-100 border-slate-700/80'
    : 'bg-white/95 text-slate-900 border-slate-200/90';

  const solidPanelSurface = timeInfo.isNight
    ? 'bg-slate-900 text-slate-100 border-slate-700'
    : 'bg-white text-slate-900 border-slate-200';

  const hintSurface = timeInfo.isNight
    ? 'bg-slate-800/95 text-sky-100 border-slate-600/90'
    : 'bg-sky-50/95 text-slate-700 border-sky-200/90';

  const hintCaretSurface = timeInfo.isNight
    ? 'bg-slate-800 border-slate-600/90'
    : 'bg-sky-50 border-sky-200/90';

  const mutedText = timeInfo.isNight ? 'text-slate-400' : 'text-slate-500';

  const anyRightPopoverOpen = weatherPanelOpen || airPanelOpen || timePanelOpen;
  const showLeftHint =
    !contextLost && !sidebarOpen && !leftHintDismissed && hintPhase !== 'hidden';
  const showRightHint =
    !contextLost && !anyRightPopoverOpen && !rightHintDismissed && hintPhase !== 'hidden';

  return (
    <div
      ref={appRootRef}
      className={`overflow-hidden bg-sky-200 ${
        isImmersiveExpanded
          ? 'fixed inset-0 z-50 w-screen h-[100dvh]'
          : 'relative w-screen h-[100dvh]'
      }`}
    >
      {/* Dedicated Three.js Canvas Mount Container */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* WebGL Context Lost / Blocked Fallback */}
      {contextLost && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-slate-900/90 text-white p-6">
          <div className="max-w-lg w-full rounded-2xl bg-slate-800 border border-slate-700 p-6 text-center shadow-2xl">
            <h2 className="font-display text-lg font-semibold mb-2">
              การแสดงผล 3 มิติถูกพักชั่วคราวโดยเบราว์เซอร์
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 mb-4 leading-relaxed">
              เบราว์เซอร์จำกัดการใช้ WebGL ชั่วคราวจากการรีโหลดซ้ำ คุณยังสามารถเลือกดูข้อมูลอาคารจากเมนูด้านซ้าย หรือกดปุ่มด้านล่างเพื่อโหลดมุมมอง 3 มิติใหม่ (หรือรีเฟรชแท็บ)
            </p>
            <div className="rounded-xl overflow-hidden border border-slate-700 bg-white mb-4 max-h-64 flex items-center justify-center">
              <img
                src="/assets/aistudio/62-11-15_MAP_f7958c17.jpg"
                alt="แผนผังวิทยาลัยเทคนิคสุโขทัย"
                className="max-h-64 w-auto object-contain"
                referrerPolicy="no-referrer"
              />
            </div>
            <button
              type="button"
              onClick={() => setRetryKey((k) => k + 1)}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-medium transition-colors cursor-pointer"
            >
              ลองโหลดแผนที่ 3 มิติอีกครั้ง
            </button>
          </div>
        </div>
      )}

      {/* Floating Thai Building Labels Layer */}
      <div
        className={`absolute inset-0 z-10 pointer-events-none overflow-hidden transition-opacity duration-200 ${
          showLabels ? 'opacity-100' : 'opacity-0'
        }`}
      >
        {CAMPUS_BUILDINGS.filter((b) => b.style !== 'teacher-house').map((b) => {
          const isSelected = selectedId === b.id;
          const isHovered = hoveredId === b.id;
          return (
            <button
              key={b.id}
              ref={(el) => {
                if (el) labelRefs.current.set(b.id, el);
                else labelRefs.current.delete(b.id);
              }}
              type="button"
              onClick={() => handleSelectBuilding(b.id)}
              style={{
                opacity: 0,
                left: 0,
                top: 0,
                willChange: 'transform, opacity',
              }}
              className={`absolute flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-medium shadow-md transition-colors duration-150 cursor-pointer whitespace-nowrap ${
                isSelected
                  ? 'bg-blue-600 text-white border-blue-400 z-30 ring-2 ring-amber-300'
                  : isHovered
                    ? 'bg-amber-400 text-slate-950 border-amber-300 z-20'
                    : timeInfo.isNight
                      ? 'bg-slate-900/92 text-slate-100 border-slate-700 hover:bg-blue-700 hover:text-white'
                      : 'bg-white/95 text-slate-800 border-slate-200 hover:bg-blue-600 hover:text-white hover:border-blue-500'
              }`}
            >
              <span
                className={`font-display font-bold px-1.5 py-0.5 rounded text-[11px] leading-none ${
                  isSelected
                    ? 'bg-white/20 text-white'
                    : isHovered
                      ? 'bg-slate-900/15 text-slate-950'
                      : 'bg-blue-600 text-white'
                }`}
              >
                {b.code}
              </span>
              <span className="font-display">{b.nameTh}</span>
            </button>
          );
        })}
      </div>

      {/* Left Collapsible Building & Department Navigation (hidden during immersive fallback mode) */}
      {isImmersiveExpanded ? null : !sidebarOpen ? (
        <div className="absolute top-3 left-3 sm:top-4 sm:left-4 z-20 flex flex-col items-start gap-2 pointer-events-none">
          <div className="flex items-center gap-1 sm:gap-2">
            <button
              type="button"
              onClick={handleToggleSidebar}
              aria-expanded={false}
              title="เปิดรายชื่อแผนกและอาคาร"
              className={`pointer-events-auto flex items-center gap-1.5 sm:gap-2 px-2 py-1.5 sm:px-3 sm:py-2 rounded-xl border shadow-lg text-[11px] sm:text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${panelSurface}`}
            >
              <Building2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-blue-500 shrink-0" />
              <span className="font-display font-semibold sm:hidden">แผนก</span>
              <span className="font-display font-semibold hidden sm:inline">รายชื่อแผนก</span>
              <ChevronDown className="w-3 h-3 sm:w-3.5 sm:h-3.5 opacity-75 shrink-0" />
            </button>

            <button
              type="button"
              onClick={handleToggleWalkMode}
              aria-pressed={walkMode}
              title="สลับโหมดตัวละครนักเรียนเดินสำรวจ (มุมมองบุคคลที่ 3)"
              className={`pointer-events-auto flex items-center gap-1 sm:gap-1.5 px-2 py-1.5 sm:px-3 sm:py-2 rounded-xl border shadow-lg text-[11px] sm:text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
                walkMode
                  ? 'bg-blue-600 text-white border-blue-400 hover:bg-blue-700'
                  : panelSurface
              }`}
            >
              <Footprints className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${walkMode ? 'text-amber-300' : 'text-blue-500'}`} />
              <span className="font-display font-semibold sm:hidden">
                {walkMode ? 'ออก' : 'เดิน'}
              </span>
              <span className="font-display font-semibold hidden sm:inline">
                {walkMode ? 'ออกโหมดเดิน' : 'เดินสำรวจ'}
              </span>
            </button>
          </div>

          {showLeftHint && (
            <div
              className={`relative max-w-[175px] rounded-xl border px-2.5 py-1.5 shadow-md text-[11px] leading-snug transition-opacity duration-500 ${
                hintPhase === 'fading' ? 'opacity-0 pointer-events-none' : 'opacity-100 pointer-events-auto'
              } ${hintSurface}`}
            >
              <span
                aria-hidden="true"
                className={`absolute -top-1 left-5 w-2 h-2 rotate-45 border-l border-t ${hintCaretSurface}`}
              />
              <div className="flex items-start gap-1.5">
                <button
                  type="button"
                  onClick={handleToggleSidebar}
                  className="text-left cursor-pointer hover:underline"
                >
                  กดเปิดดูรายชื่อแผนก / อาคาร
                </button>
                <button
                  type="button"
                  onClick={() => setLeftHintDismissed(true)}
                  aria-label="ปิดคำแนะนำ"
                  className="shrink-0 p-0.5 rounded opacity-60 hover:opacity-100 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        <aside className="absolute top-3 left-3 bottom-3 sm:top-4 sm:left-4 sm:bottom-4 z-30 flex items-start pointer-events-none">
          <div
            className={`pointer-events-auto w-[min(20rem,calc(100vw-1.5rem))] max-h-full flex flex-col rounded-2xl border shadow-2xl overflow-hidden transition-colors duration-300 ${panelSurface}`}
          >
            {/* Header */}
            <div className="px-4 pt-3.5 pb-3 border-b border-slate-200/70 dark:border-slate-700/60">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h1 className="font-display text-sm sm:text-base font-bold leading-snug truncate">
                    วิทยาลัยเทคนิคสุโขทัย
                  </h1>
                  <p className={`text-[11px] sm:text-xs mt-0.5 ${mutedText}`}>
                    แผนที่ 3 มิติ · อ.เมือง จ.สุโขทัย
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleSelectBuilding(null)}
                    title="มุมมองรวมทั้งวิทยาลัย"
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-blue-600 text-white hover:bg-blue-700 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>ภาพรวม</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleToggleSidebar}
                    aria-label="ย่อรายชื่อแผนก"
                    title="ย่อรายชื่อแผนก"
                    className={`p-1.5 rounded-lg border cursor-pointer transition-colors ${
                      timeInfo.isNight
                        ? 'border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200'
                        : 'border-slate-200 bg-slate-100 hover:bg-slate-200 text-slate-700'
                    }`}
                  >
                    <ChevronUp className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Search Input */}
              <div className="relative mt-3">
                <Search
                  className={`w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none ${mutedText}`}
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ค้นหาอาคาร, แผนกวิชา, ห้อง..."
                  className={`w-full pl-9 pr-8 py-2 text-xs rounded-xl border outline-none transition-colors ${
                    timeInfo.isNight
                      ? 'bg-slate-800 border-slate-700 text-slate-100 placeholder-slate-400 focus:border-blue-500'
                      : 'bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:bg-white'
                  }`}
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="ล้างคำค้นหา"
                    className={`absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer ${mutedText}`}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Category Filter Tabs */}
              <div className="flex flex-wrap gap-1 mt-2.5">
                {CATEGORY_TABS.map((tab) => {
                  const active = activeCategory === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveCategory(tab.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-blue-600 text-white'
                          : timeInfo.isNight
                            ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Scrollable Building List */}
            <div className="flex-1 overflow-y-auto campus-scroll p-2 space-y-1">
              {filteredBuildings.length === 0 ? (
                <div className={`py-8 text-center text-xs ${mutedText}`}>
                  ไม่พบอาคารที่ค้นหา
                </div>
              ) : (
                filteredBuildings.map((b) => {
                  const isSelected = selectedId === b.id;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => handleSelectBuilding(b.id)}
                      className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-blue-600 text-white shadow-sm'
                          : timeInfo.isNight
                            ? 'hover:bg-slate-800 text-slate-200'
                            : 'hover:bg-slate-100 text-slate-800'
                      }`}
                    >
                      <span
                        className={`shrink-0 min-w-[2.4rem] text-center font-display font-bold text-xs px-1.5 py-1 rounded-lg ${
                          isSelected
                            ? 'bg-white/20 text-white'
                            : timeInfo.isNight
                              ? 'bg-slate-800 text-blue-400 border border-slate-700'
                              : 'bg-blue-50 text-blue-700 border border-blue-100'
                        }`}
                      >
                        {b.code}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-medium truncate">{b.nameTh}</div>
                        {b.subRooms.length > 0 && (
                          <div
                            className={`text-[11px] truncate ${
                              isSelected ? 'text-blue-100' : mutedText
                            }`}
                          >
                            {b.subRooms[0]}
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {/* Footer info */}
            <div
              className={`px-4 py-2.5 border-t text-[11px] flex items-center justify-between ${
                timeInfo.isNight ? 'border-slate-800 text-slate-400' : 'border-slate-100 text-slate-500'
              }`}
            >
              <span>2/4 หมู่ 5 ต.บ้านกล้วย</span>
              <span>โทร. 055-611201</span>
            </div>
          </div>
        </aside>
      )}

      {/* Immersive Full-Viewport Floating Exit & Walk Toggle (for iOS / fallback mode) */}
      {isImmersiveExpanded && (
        <div className="absolute top-3 right-3 sm:top-4 sm:right-4 z-30 flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleToggleWalkMode}
            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-xl border shadow-lg text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
              walkMode
                ? 'bg-blue-600 text-white border-blue-400'
                : panelSurface
            }`}
          >
            <Footprints className={`w-3.5 h-3.5 shrink-0 ${walkMode ? 'text-amber-300' : 'text-blue-500'}`} />
            <span>{walkMode ? 'ออกโหมดเดิน' : 'เดินสำรวจ'}</span>
          </button>
          <button
            type="button"
            onClick={() => void handleToggleFullscreen()}
            aria-label="ย่อออกจากเต็มหน้าจอ"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white border border-blue-400 shadow-lg text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap"
          >
            <Minimize2 className="w-3.5 h-3.5 shrink-0" />
            <span>ย่อหน้าจอ</span>
          </button>
        </div>
      )}

      {/* Right-Side Compact Weather + PM 2.5 + Time Control & Quick Tools */}
      {!isImmersiveExpanded && (
      <div
        className={`absolute top-3 right-3 sm:top-4 sm:right-4 flex flex-col items-end gap-1.5 sm:gap-2 ${
          anyRightPopoverOpen ? 'z-30' : 'z-20'
        }`}
      >
        {/* Slim Top-Right Row: Unified Weather/PM2.5 Pill + Time Control */}
        <div className="flex items-center justify-end gap-1 sm:gap-2">
          {/* Unified Weather + PM 2.5 Split Button */}
          <div
            className={`flex items-center rounded-xl border shadow-lg overflow-hidden transition-colors ${panelSurface}`}
          >
            <button
              type="button"
              onClick={handleToggleWeatherPanel}
              aria-expanded={weatherPanelOpen}
              title={`สภาพอากาศสุโขทัย: ${weatherMeta.labelTh}${
                weatherData ? ` · ${weatherData.temperatureC.toFixed(1)}°C` : ''
              }`}
              className={`flex items-center gap-1 sm:gap-1.5 px-2 py-1.5 sm:px-2.5 sm:py-2 cursor-pointer transition-colors whitespace-nowrap ${
                weatherPanelOpen
                  ? 'bg-blue-600 text-white'
                  : 'hover:bg-blue-500/10'
              }`}
            >
              {renderWeatherIcon(effectiveCondition, timeInfo.isNight, 'w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0')}
              <span className="font-display text-[11px] sm:text-xs font-bold tabular-nums">
                {weatherData
                  ? `${Math.round(weatherData.temperatureC)}°`
                  : weatherLoading
                    ? '…'
                    : '--'}
                <span className="hidden sm:inline">C</span>
              </span>
            </button>

            <button
              type="button"
              onClick={handleToggleAirPanel}
              aria-expanded={airPanelOpen}
              title={`คุณภาพอากาศ PM 2.5 สุโขทัย: ${
                effectivePm25 !== null ? `${effectivePm25.toFixed(1)} µg/m³` : 'กำลังโหลด'
              }${effectiveAirInfo ? ` (${effectiveAirInfo.levelLabelTh})` : ''}`}
              className={`flex items-center gap-1 sm:gap-1.5 px-2 py-1.5 sm:px-2.5 sm:py-2 border-l cursor-pointer transition-colors whitespace-nowrap ${
                timeInfo.isNight ? 'border-slate-700/80' : 'border-slate-200/90'
              } ${airPanelOpen ? 'bg-blue-600 text-white' : 'hover:bg-blue-500/10'}`}
            >
              <span
                aria-hidden="true"
                className={`w-2 h-2 rounded-sm shrink-0 ${airUiMeta.dotColor}`}
              />
              <span className={`text-[10px] sm:text-[11px] font-medium ${airPanelOpen ? 'text-blue-100' : mutedText}`}>
                PM
              </span>
              <span className="font-display text-[11px] sm:text-xs font-bold tabular-nums">
                {effectivePm25 !== null
                  ? Math.round(effectivePm25)
                  : airLoading
                    ? '…'
                    : '--'}
              </span>
            </button>
          </div>

          {/* Time Control Toggle Button */}
          <button
            type="button"
            onClick={handleToggleTimePanel}
            aria-expanded={timePanelOpen}
            title={timePanelOpen ? 'ย่อช่องปรับเวลา' : 'เปิดช่องปรับเวลา'}
            className={`flex items-center gap-1 sm:gap-1.5 rounded-xl border px-2 py-1.5 sm:px-3 sm:py-2 shadow-lg cursor-pointer transition-colors whitespace-nowrap ${
              timePanelOpen ? 'bg-blue-600 text-white border-blue-500' : panelSurface
            }`}
          >
            {timeInfo.isNight ? (
              <Moon className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${timePanelOpen ? 'text-amber-200' : 'text-amber-300'}`} />
            ) : (
              <Sun className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${timePanelOpen ? 'text-amber-200' : 'text-amber-500'}`} />
            )}
            <span className="hidden sm:inline font-display text-xs font-semibold">เวลา</span>
            <span className="font-display text-[11px] sm:text-xs font-bold tabular-nums">
              <span className="sm:hidden">{timeInfo.clock.replace(' น.', '')}</span>
              <span className="hidden sm:inline">{timeInfo.clock}</span>
            </span>
          </button>
        </div>

        {/* Expanded Unified Weather / PM 2.5 Popover */}
        {(weatherPanelOpen || airPanelOpen) && (
          <div
            className={`w-[min(19.5rem,calc(100vw-1.5rem))] max-h-[72vh] overflow-y-auto campus-scroll rounded-2xl border p-3.5 shadow-2xl transition-colors ${solidPanelSurface}`}
          >
            {/* Tab Switcher + 3D Toggle + Close */}
            <div className="flex items-center justify-between gap-1.5 pb-2.5 mb-2.5 border-b border-slate-200/70 dark:border-slate-800">
              <div
                className={`inline-flex items-center gap-1 p-0.5 rounded-lg ${
                  timeInfo.isNight ? 'bg-slate-800' : 'bg-slate-100'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setWeatherPanelOpen(true);
                    setAirPanelOpen(false);
                  }}
                  className={`px-2 py-1 rounded-md text-[11px] font-semibold cursor-pointer transition-colors ${
                    weatherPanelOpen
                      ? 'bg-blue-600 text-white shadow-sm'
                      : timeInfo.isNight
                        ? 'text-slate-300 hover:text-white'
                        : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  สภาพอากาศ
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAirPanelOpen(true);
                    setWeatherPanelOpen(false);
                  }}
                  className={`px-2 py-1 rounded-md text-[11px] font-semibold cursor-pointer transition-colors ${
                    airPanelOpen
                      ? 'bg-blue-600 text-white shadow-sm'
                      : timeInfo.isNight
                        ? 'text-slate-300 hover:text-white'
                        : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  ฝุ่น PM 2.5
                </button>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setWeatherEnabled((v) => !v)}
                  aria-pressed={weatherEnabled}
                  title="เปิด/ปิดเอฟเฟกต์ใน 3 มิติ"
                  className={`px-2 py-1 rounded-lg text-[10px] font-display font-semibold cursor-pointer transition-colors ${
                    weatherEnabled
                      ? 'bg-blue-600 text-white hover:bg-blue-700'
                      : timeInfo.isNight
                        ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {weatherEnabled ? '3D: เปิด' : '3D: ปิด'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setWeatherPanelOpen(false);
                    setAirPanelOpen(false);
                  }}
                  aria-label="ปิดหน้าต่าง"
                  className={`p-1 rounded-lg cursor-pointer transition-colors ${
                    timeInfo.isNight ? 'hover:bg-slate-800' : 'hover:bg-slate-100'
                  }`}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {airPanelOpen ? (
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <Gauge className={`w-4 h-4 shrink-0 ${airUiMeta.textClass}`} />
                      <span className="font-display text-xs font-bold truncate">
                        คุณภาพอากาศ PM 2.5
                      </span>
                    </div>
                    <p className={`text-[10px] mt-0.5 truncate ${mutedText}`}>
                      {airData?.locationNameTh ?? 'อ.เมือง จ.สุโขทัย'}
                      {airData?.observedAt ? ` · ${airData.observedAt}` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void loadAirQuality()}
                    disabled={airLoading}
                    title="อัปเดตค่าฝุ่น PM 2.5 ล่าสุด"
                    className={`p-1.5 rounded-lg border cursor-pointer transition-colors shrink-0 ${
                      timeInfo.isNight
                        ? 'border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200'
                        : 'border-slate-200 bg-slate-100 hover:bg-slate-200 text-slate-700'
                    } ${airLoading ? 'opacity-60' : ''}`}
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${airLoading ? 'animate-spin' : ''}`} />
                  </button>
                </div>

                {effectivePm25 !== null && effectiveAirInfo ? (
                  <div className="mt-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-baseline gap-1.5">
                        <span className="font-display text-2xl font-bold tabular-nums">
                          {effectivePm25.toFixed(1)}
                        </span>
                        <span className={`text-xs ${mutedText}`}>µg/m³</span>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-lg border text-[11px] font-semibold ${airUiMeta.badgeClass}`}
                      >
                        {effectiveAirInfo.levelLabelTh}
                      </span>
                    </div>

                    {pm25Override !== null && airData && (
                      <p className="mt-1 text-[10px] text-amber-500 font-medium">
                        กำลังจำลองค่า PM 2.5 (ค่าจริง: {airData.pm25.toFixed(1)} µg/m³)
                      </p>
                    )}

                    {/* Thailand PCD 5-tier PM2.5 Bar */}
                    <div className="mt-2.5">
                      <div className="relative h-2 rounded-sm overflow-hidden grid grid-cols-5 gap-0.5">
                        <div className="bg-sky-500" title="0-15 ดีมาก" />
                        <div className="bg-emerald-500" title="15.1-25 ดี" />
                        <div className="bg-amber-400" title="25.1-37.5 ปานกลาง" />
                        <div className="bg-orange-500" title="37.6-75 เริ่มมีผลกระทบ" />
                        <div className="bg-rose-500" title=">75 มีผลกระทบ" />
                      </div>
                      <div className="relative h-2">
                        <span
                          aria-hidden="true"
                          style={{
                            left: `${Math.min(97, Math.max(3, (effectivePm25 / 95) * 100))}%`,
                          }}
                          className="absolute top-0.5 -translate-x-1/2 w-2 h-2 rotate-45 bg-current border border-white/60"
                        />
                      </div>
                      <div className={`flex justify-between text-[9px] tabular-nums ${mutedText}`}>
                        <span>0</span>
                        <span>15</span>
                        <span>25</span>
                        <span>37.5</span>
                        <span>75+</span>
                      </div>
                    </div>

                    {/* Secondary Air Quality Metrics */}
                    <div
                      className={`grid grid-cols-4 gap-1.5 mt-2 pt-2 border-t text-center ${
                        timeInfo.isNight ? 'border-slate-800' : 'border-slate-100'
                      }`}
                    >
                      <div>
                        <div className={`text-[10px] ${mutedText}`}>TH AQI</div>
                        <div className="font-display text-xs font-bold tabular-nums">
                          {effectiveAirInfo.thAqi}
                        </div>
                      </div>
                      <div>
                        <div className={`text-[10px] ${mutedText}`}>US AQI</div>
                        <div className="font-display text-xs font-bold tabular-nums">
                          {airData?.usAqi ?? '-'}
                        </div>
                      </div>
                      <div>
                        <div className={`text-[10px] ${mutedText}`}>PM 10</div>
                        <div className="font-display text-xs font-bold tabular-nums">
                          {airData?.pm10 !== null && airData?.pm10 !== undefined
                            ? airData.pm10.toFixed(0)
                            : '-'}
                        </div>
                      </div>
                      <div>
                        <div className={`text-[10px] ${mutedText}`}>O₃</div>
                        <div className="font-display text-xs font-bold tabular-nums">
                          {airData?.ozone ?? '-'}
                        </div>
                      </div>
                    </div>

                    {/* 24-Hour Hourly Trend Bar Chart */}
                    {airData && airData.hourlyPm25.length > 0 && (
                      <div
                        className={`mt-2 pt-2 border-t ${
                          timeInfo.isNight ? 'border-slate-800' : 'border-slate-100'
                        }`}
                      >
                        <div className={`flex items-center justify-between text-[10px] mb-1 ${mutedText}`}>
                          <span>แนวโน้มรายชั่วโมงวันนี้ (µg/m³)</span>
                          <span>00–23 น.</span>
                        </div>
                        <div className="flex items-end gap-0.5 h-9">
                          {(() => {
                            const maxVal = Math.max(
                              40,
                              ...airData.hourlyPm25.map((h) => h.pm25),
                            );
                            return airData.hourlyPm25.map((pt) => {
                              const hMeta = getAirQualityUiMeta(classifyClientPm25(pt.pm25).level);
                              const isCurrent = pt.hour.startsWith(currentBangkokHourPrefix);
                              const pct = Math.max(12, Math.round((pt.pm25 / maxVal) * 100));
                              return (
                                <div
                                  key={pt.hour}
                                  title={`${pt.hour} น. : ${pt.pm25.toFixed(1)} µg/m³`}
                                  style={{ height: `${pct}%` }}
                                  className={`flex-1 rounded-t-xs transition-opacity ${hMeta.barColor} ${
                                    isCurrent ? 'opacity-100 ring-1 ring-white' : 'opacity-65 hover:opacity-100'
                                  }`}
                                />
                              );
                            });
                          })()}
                        </div>
                      </div>
                    )}

                    {/* Health Recommendation */}
                    <div
                      className={`mt-2 p-2 rounded-xl border text-[11px] leading-relaxed flex items-start gap-1.5 ${
                        timeInfo.isNight
                          ? 'bg-slate-800/70 border-slate-700/80 text-slate-200'
                          : 'bg-slate-50 border-slate-200/80 text-slate-700'
                      }`}
                    >
                      <ShieldAlert className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${airUiMeta.textClass}`} />
                      <span>{effectiveAirInfo.healthAdviceTh}</span>
                    </div>

                    {/* Test / Preview PM 2.5 Haze in 3D */}
                    <div className="mt-2">
                      <div className={`text-[10px] font-medium mb-1 ${mutedText}`}>
                        โหมดแสดงผล (จริง / จำลองหมอกฝุ่น 3D)
                      </div>
                      <div className="grid grid-cols-4 gap-1">
                        {(
                          [
                            { val: null, label: 'ค่าจริง' },
                            { val: 12, label: 'ดีมาก 12' },
                            { val: 55, label: 'เริ่มมีผล 55' },
                            { val: 95, label: 'ฝุ่นสูง 95' },
                          ] as Array<{ val: number | null; label: string }>
                        ).map((opt) => {
                          const active = pm25Override === opt.val;
                          return (
                            <button
                              key={opt.label}
                              type="button"
                              onClick={() => {
                                setPm25Override(opt.val);
                                if (opt.val !== null && !weatherEnabled) setWeatherEnabled(true);
                              }}
                              className={`py-1 px-1 rounded-lg text-[10px] font-medium cursor-pointer transition-colors whitespace-nowrap ${
                                active
                                  ? 'bg-blue-600 text-white'
                                  : timeInfo.isNight
                                    ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className={`mt-2.5 py-2 text-xs ${mutedText}`}>
                    {airError ? (
                      <div className="flex items-center justify-between gap-2 text-rose-500">
                        <span>{airError}</span>
                        <button
                          type="button"
                          onClick={() => void loadAirQuality()}
                          className="underline cursor-pointer shrink-0"
                        >
                          ลองใหม่
                        </button>
                      </div>
                    ) : (
                      'กำลังโหลดข้อมูลคุณภาพอากาศ PM 2.5…'
                    )}
                  </div>
                )}

                <p className={`mt-2 text-[10px] ${mutedText}`}>
                  {airData?.source ?? 'Open-Meteo CAMS · เกณฑ์กรมควบคุมมลพิษ'}
                </p>
              </div>
            ) : (
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      {renderWeatherIcon(effectiveCondition, timeInfo.isNight, 'w-4 h-4 shrink-0')}
                      <span className="font-display text-xs font-bold truncate">
                        {weatherData?.stationNameTh ?? 'สถานีตรวจอากาศสุโขทัย'}
                      </span>
                    </div>
                    <p className={`text-[10px] mt-0.5 truncate ${mutedText}`}>
                      {weatherData?.source ?? 'กรมอุตุนิยมวิทยา / Open-Meteo'}
                      {weatherData?.observedAt ? ` · ${weatherData.observedAt}` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void loadWeather()}
                    disabled={weatherLoading}
                    title="อัปเดตข้อมูลสภาพอากาศล่าสุด"
                    className={`p-1.5 rounded-lg border cursor-pointer transition-colors shrink-0 ${
                      timeInfo.isNight
                        ? 'border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200'
                        : 'border-slate-200 bg-slate-100 hover:bg-slate-200 text-slate-700'
                    } ${weatherLoading ? 'opacity-60' : ''}`}
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${weatherLoading ? 'animate-spin' : ''}`} />
                  </button>
                </div>

                {weatherData ? (
                  <div className="mt-2.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <div className="flex items-baseline gap-1.5">
                        <span className="font-display text-2xl font-bold tabular-nums">
                          {weatherData.temperatureC.toFixed(1)}°C
                        </span>
                        {weatherData.minTempC !== null && weatherData.maxTempC !== null && (
                          <span className={`text-[11px] tabular-nums ${mutedText}`}>
                            ({Math.round(weatherData.minTempC)}°–{Math.round(weatherData.maxTempC)}°)
                          </span>
                        )}
                      </div>
                      <span className="text-xs font-medium text-blue-500 text-right">
                        {weatherData.descriptionTh}
                      </span>
                    </div>

                    {weatherOverride !== null && (
                      <p className="mt-1 text-[10px] text-amber-500 font-medium">
                        กำลังจำลองใน 3D: {weatherMeta.labelTh} (ข้อมูลจริง: {weatherData.descriptionTh})
                      </p>
                    )}

                    <div
                      className={`grid grid-cols-3 gap-1.5 mt-2.5 pt-2.5 border-t text-[11px] ${
                        timeInfo.isNight ? 'border-slate-800' : 'border-slate-100'
                      }`}
                    >
                      <div className="flex items-center gap-1">
                        <Droplets className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                        <span className="tabular-nums">
                          {weatherData.humidityPct !== null ? `${weatherData.humidityPct}%` : '-'}
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        <CloudRain className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                        <span className="tabular-nums">{weatherData.rainfallMm.toFixed(1)} มม.</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <Wind className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                        <span className="tabular-nums">
                          {weatherData.windSpeedKmh !== null
                            ? `${weatherData.windSpeedKmh} กม./ชม.`
                            : '-'}
                        </span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className={`mt-2.5 py-2 text-xs ${mutedText}`}>
                    {weatherError ? (
                      <div className="flex items-center justify-between gap-2 text-rose-500">
                        <span>{weatherError}</span>
                        <button
                          type="button"
                          onClick={() => void loadWeather()}
                          className="underline cursor-pointer shrink-0"
                        >
                          ลองใหม่
                        </button>
                      </div>
                    ) : (
                      'กำลังโหลดข้อมูลสภาพอากาศจริง…'
                    )}
                  </div>
                )}

                {/* 3D Weather On/Off + Sound Controls */}
                <div
                  className={`mt-3 pt-2.5 border-t flex items-center gap-1.5 ${
                    timeInfo.isNight ? 'border-slate-800' : 'border-slate-100'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setWeatherEnabled((v) => !v)}
                    aria-pressed={weatherEnabled}
                    className={`flex-1 flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                      weatherEnabled
                        ? 'bg-blue-600 text-white hover:bg-blue-700'
                        : timeInfo.isNight
                          ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    <Cloud className="w-3.5 h-3.5 shrink-0" />
                    <span>{weatherEnabled ? 'สภาพอากาศ 3D: เปิด' : 'สภาพอากาศ 3D: ปิด'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setWeatherAudioOn((v) => !v)}
                    aria-pressed={weatherAudioOn}
                    title="เปิด/ปิดเสียงฝนและฟ้าร้อง"
                    className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
                      weatherAudioOn
                        ? 'bg-emerald-600 text-white border-emerald-500 hover:bg-emerald-700'
                        : timeInfo.isNight
                          ? 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
                          : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200'
                    }`}
                  >
                    {weatherAudioOn ? (
                      <Volume2 className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <VolumeX className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span>เสียง</span>
                  </button>
                </div>

                {/* Live vs Manual 3D Weather Preview Presets */}
                <div className="mt-2.5">
                  <div className={`text-[10px] font-medium mb-1.5 ${mutedText}`}>
                    รูปแบบสภาพอากาศใน 3D
                  </div>
                  <div className="grid grid-cols-5 gap-1">
                    {(
                      [
                        { id: null, label: 'ค่าจริง' },
                        { id: 'sunny', label: 'แดดจัด' },
                        { id: 'partly-cloudy', label: 'มีเมฆ' },
                        { id: 'rain', label: 'ฝนตก' },
                        { id: 'thunderstorm', label: 'ฟ้าร้อง' },
                      ] as Array<{ id: WeatherCondition | null; label: string }>
                    ).map((mode) => {
                      const active = weatherOverride === mode.id;
                      return (
                        <button
                          key={mode.label}
                          type="button"
                          onClick={() => {
                            setWeatherOverride(mode.id);
                            if (!weatherEnabled) setWeatherEnabled(true);
                          }}
                          className={`py-1.5 px-1 rounded-lg text-[10px] font-medium cursor-pointer transition-colors whitespace-nowrap ${
                            active
                              ? 'bg-blue-600 text-white'
                              : timeInfo.isNight
                                ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                          }`}
                        >
                          {mode.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Expanded Time Slider Card */}
        {timePanelOpen && (
          <div
            className={`w-[min(16rem,calc(100vw-1.5rem))] rounded-2xl border p-3.5 shadow-2xl transition-colors ${solidPanelSurface}`}
          >
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <div className="flex items-center gap-1.5">
                {timeInfo.isNight ? (
                  <Moon className="w-4 h-4 text-amber-300 shrink-0" />
                ) : (
                  <Sun className="w-4 h-4 text-amber-500 shrink-0" />
                )}
                <span className="font-display text-xs font-semibold">เวลาในวิทยาลัย</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="font-display text-xs font-bold tabular-nums">
                  {timeInfo.clock} · {timeInfo.period}
                </span>
                <button
                  type="button"
                  onClick={() => setTimePanelOpen(false)}
                  aria-label="ปิดช่องปรับเวลา"
                  className={`p-1 rounded-lg cursor-pointer transition-colors ${
                    timeInfo.isNight ? 'hover:bg-slate-800' : 'hover:bg-slate-100'
                  }`}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Continuous Time Slider */}
            <input
              type="range"
              min={0}
              max={24}
              step={0.25}
              value={timeOfDay}
              onChange={(e) => setTimeOfDay(parseFloat(e.target.value))}
              aria-label="ปรับเวลากลางวันและกลางคืน"
              className="w-full time-slider"
              style={{
                background:
                  'linear-gradient(90deg, #0f172a 0%, #1e293b 20%, #fb923c 30%, #38bdf8 50%, #fb923c 73%, #1e293b 84%, #0f172a 100%)',
                borderRadius: '9999px',
                height: '8px',
              }}
            />

            {/* Quick Day/Night Presets */}
            <div className="grid grid-cols-4 gap-1 mt-3">
              {[
                { label: 'เช้า', val: 7.5, icon: Sunrise },
                { label: 'กลางวัน', val: 12.0, icon: Sun },
                { label: 'เย็น', val: 17.75, icon: Sunset },
                { label: 'กลางคืน', val: 21.0, icon: Moon },
              ].map((preset) => {
                const Icon = preset.icon;
                const isNear = Math.abs(timeOfDay - preset.val) < 1.2;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setTimeOfDay(preset.val)}
                    className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                      isNear
                        ? 'bg-blue-600 text-white'
                        : timeInfo.isNight
                          ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{preset.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {showRightHint && (
          <div
            className={`relative max-w-[175px] rounded-xl border px-2.5 py-1.5 shadow-md text-[11px] leading-snug transition-opacity duration-500 ${
              hintPhase === 'fading' ? 'opacity-0 pointer-events-none' : 'opacity-100 pointer-events-auto'
            } ${hintSurface}`}
          >
            <span
              aria-hidden="true"
              className={`absolute -top-1 right-5 w-2 h-2 rotate-45 border-l border-t ${hintCaretSurface}`}
            />
            <div className="flex items-start gap-1.5">
              <button
                type="button"
                onClick={handleToggleTimePanel}
                className="text-left cursor-pointer hover:underline"
              >
                กดเปิดปรับเวลา เช้า-ค่ำ
              </button>
              <button
                type="button"
                onClick={() => setRightHintDismissed(true)}
                aria-label="ปิดคำแนะนำ"
                className="shrink-0 p-0.5 rounded opacity-60 hover:opacity-100 cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          </div>
        )}

        {/* Slim Secondary Tools (Fullscreen on Mobile/Tablet + Hide Labels + Compass) — auto-collapsed when popover is open */}
        {!anyRightPopoverOpen && (
          <div className="flex items-center gap-1 sm:gap-2">
            <button
              type="button"
              onClick={() => void handleToggleFullscreen()}
              aria-pressed={isExpandedView}
              title={isExpandedView ? 'ย่อออกจากเต็มหน้าจอ' : 'ขยายเต็มหน้าจอ (แท็บเล็ต / มือถือ)'}
              className={`flex items-center gap-1 sm:gap-1.5 px-2 py-1 sm:px-3 sm:py-1.5 rounded-xl border shadow-md text-[11px] sm:text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                isExpandedView ? '' : 'xl:hidden '
              }${
                isExpandedView
                  ? 'bg-blue-600 text-white border-blue-400 hover:bg-blue-700'
                  : panelSurface
              }`}
            >
              {isExpandedView ? (
                <Minimize2 className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5 shrink-0 text-blue-500" />
              )}
              <span className="sm:hidden">{isExpandedView ? 'ย่อจอ' : 'เต็มจอ'}</span>
              <span className="hidden sm:inline">{isExpandedView ? 'ย่อหน้าจอ' : 'เต็มหน้าจอ'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowLabels((v) => !v)}
              title={showLabels ? 'ซ่อนป้ายชื่ออาคาร' : 'แสดงป้ายชื่ออาคาร'}
              className={`flex items-center gap-1 sm:gap-1.5 px-2 py-1 sm:px-3 sm:py-1.5 rounded-xl border shadow-md text-[11px] sm:text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${panelSurface}`}
            >
              {showLabels ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              <span className="sm:hidden">{showLabels ? 'ซ่อนป้าย' : 'ป้าย'}</span>
              <span className="hidden sm:inline">
                {showLabels ? 'ซ่อนป้ายชื่ออาคาร' : 'แสดงป้ายชื่ออาคาร'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleSelectBuilding(null)}
              className={`flex items-center gap-1 sm:gap-1.5 px-2 py-1 sm:px-3 sm:py-1.5 rounded-xl border shadow-md text-[11px] sm:text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${panelSurface}`}
              title={`มุมมองหันหน้าไปทิศ${compassInfo.labelTh} (${compassInfo.deg}°) · เข็มสีแดง (น.) ชี้ทิศเหนือจริง (-10° จากแกนแผนผังวิทยาลัย) · คลิกเพื่อกลับภาพรวม`}
            >
              <svg
                viewBox="0 0 28 28"
                className="w-4 h-4 sm:w-5 sm:h-5 shrink-0"
                aria-hidden="true"
              >
                <circle
                  cx="14"
                  cy="14"
                  r="12"
                  fill="none"
                  stroke="currentColor"
                  strokeOpacity="0.22"
                  strokeWidth="1.2"
                />
                <line x1="14" y1="1.8" x2="14" y2="3.8" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1" />
                <line x1="14" y1="24.2" x2="14" y2="26.2" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1" />
                <line x1="1.8" y1="14" x2="3.8" y2="14" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1" />
                <line x1="24.2" y1="14" x2="26.2" y2="14" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1" />
                <g
                  style={{
                    transform: `rotate(${-headingDeg}deg)`,
                    transformOrigin: '14px 14px',
                  }}
                >
                  <text
                    x="14"
                    y="6.1"
                    textAnchor="middle"
                    fontSize="5.6"
                    fontWeight="800"
                    fill="#dc2626"
                  >
                    น.
                  </text>
                  <polygon points="14,7.2 17,14 11,14" fill="#ef4444" />
                  <polygon
                    points="14,22.8 17,14 11,14"
                    fill="currentColor"
                    fillOpacity="0.3"
                  />
                  <circle cx="14" cy="14" r="1.4" fill="currentColor" />
                </g>
              </svg>
              <span className="font-display font-bold text-blue-500">{compassInfo.abbr}</span>
              <span className="hidden sm:inline">{compassInfo.labelTh}</span>
              <span className={`hidden sm:inline tabular-nums text-[11px] ${mutedText}`}>
                {compassInfo.deg}°
              </span>
            </button>
          </div>
        )}
      </div>
      )}

      {/* Selected Building Detail Card (Bottom Center) */}
      {selectedBuilding && (
        <div
          className={`absolute bottom-4 left-1/2 -translate-x-1/2 z-20 ${
            selectedBuilding.floorPlans
              ? 'w-[min(780px,calc(100vw-1.5rem))]'
              : 'w-[min(460px,calc(100vw-2rem))]'
          }`}
        >
          <div
            className={`rounded-2xl border shadow-2xl p-4 max-h-[52vh] overflow-y-auto campus-scroll transition-colors duration-200 ${panelSurface}`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <div className="shrink-0 w-10 h-10 rounded-xl bg-blue-600 text-white font-display font-bold text-sm flex items-center justify-center shadow-sm">
                  {selectedBuilding.code}
                </div>
                <div className="min-w-0">
                  <h2 className="font-display text-sm sm:text-base font-bold leading-snug">
                    {selectedBuilding.nameTh}
                  </h2>
                  <p className={`text-xs mt-1 leading-relaxed ${mutedText}`}>
                    {selectedBuilding.description}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setAdminFloor(null);
                  setSelectedRoomId(null);
                  setSelectedId(null);
                }}
                aria-label="ปิดหน้าต่างข้อมูลอาคาร"
                className={`shrink-0 p-1.5 rounded-lg cursor-pointer transition-colors ${
                  timeInfo.isNight ? 'hover:bg-slate-800' : 'hover:bg-slate-100'
                }`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {selectedBuilding.floorPlans ? (
              <div
                className={`mt-3 pt-3 border-t ${
                  timeInfo.isNight ? 'border-slate-800' : 'border-slate-100'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                  <div className={`text-[11px] font-semibold flex items-center gap-1.5 ${mutedText}`}>
                    <Layers className="w-3.5 h-3.5 text-blue-500" />
                    <span>ผังห้องภายใน 3 มิติ · หันหน้าเข้าอาคาร (ซ้าย → ขวา)</span>
                  </div>

                  {/* Interactive Floor Selector (also toggles 3D cutaway inside Building M) */}
                  <div
                    className={`inline-flex items-center gap-1 p-1 rounded-lg ${
                      timeInfo.isNight ? 'bg-slate-800' : 'bg-slate-100'
                    }`}
                  >
                    {(
                      [
                        { id: null, label: 'ภายนอก' },
                        { id: 1, label: 'ชั้น 1' },
                        { id: 2, label: 'ชั้น 2' },
                        { id: 3, label: 'ชั้น 3' },
                      ] as const
                    ).map((tab) => {
                      const active = adminFloor === tab.id;
                      return (
                        <button
                          key={tab.label}
                          type="button"
                          onClick={() => {
                            setAdminFloor(tab.id);
                            setSelectedRoomId(null);
                          }}
                          className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
                            active
                              ? 'bg-blue-600 text-white shadow-sm'
                              : timeInfo.isNight
                                ? 'text-slate-300 hover:text-white'
                                : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {tab.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {activeFloorPlan ? (
                  <div>
                    <div className={`flex items-center justify-between text-[11px] mb-1.5 ${mutedText}`}>
                      <span>← ฝั่งซ้าย (ด้านห้อง สอจ.)</span>
                      <span className="font-medium text-blue-500">
                        กำลังแสดงภายใน {activeFloorPlan.label} บนแผนที่ 3 มิติ
                      </span>
                      <span>ฝั่งขวา →</span>
                    </div>

                    {/* Horizontal Left-to-Right Architectural Floor Strip */}
                    <div className="overflow-x-auto pb-1 campus-scroll">
                      <div className="flex items-stretch gap-1 min-w-[660px]">
                        {activeFloorPlan.slots.map((slot) => {
                          const isStairs = slot.type === 'stairs';
                          const isRoomSelected = selectedRoomId === slot.id;
                          return (
                            <button
                              key={slot.id}
                              type="button"
                              onClick={() =>
                                setSelectedRoomId((prev) => (prev === slot.id ? null : slot.id))
                              }
                              style={{ flex: slot.span ?? 1 }}
                              className={`flex flex-col justify-between p-2 rounded-lg border text-left transition-colors cursor-pointer min-h-[62px] ${
                                isRoomSelected
                                  ? 'bg-blue-600 text-white border-blue-400 ring-2 ring-amber-300'
                                  : isStairs
                                    ? timeInfo.isNight
                                      ? 'bg-amber-950/60 text-amber-200 border-amber-700/60 hover:bg-amber-900/70'
                                      : 'bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100'
                                    : timeInfo.isNight
                                      ? 'bg-slate-800/90 text-slate-100 border-slate-700 hover:bg-slate-700'
                                      : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-blue-50 hover:border-blue-300'
                              }`}
                            >
                              <span
                                className={`text-[10px] font-medium ${
                                  isRoomSelected
                                    ? 'text-blue-100'
                                    : isStairs
                                      ? timeInfo.isNight
                                        ? 'text-amber-300'
                                        : 'text-amber-700'
                                      : mutedText
                                }`}
                              >
                                {isStairs ? 'บันไดขึ้น-ลง' : 'ห้อง'}
                              </span>
                              <span className="text-[11px] font-semibold leading-snug mt-0.5">
                                {slot.name}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {selectedRoomSlot && (
                      <div
                        className={`mt-2 px-3 py-2 rounded-lg border text-xs flex flex-wrap items-center justify-between gap-2 ${
                          timeInfo.isNight
                            ? 'bg-slate-800/80 border-slate-700 text-slate-100'
                            : 'bg-blue-50/80 border-blue-200 text-slate-800'
                        }`}
                      >
                        <div>
                          <span className="font-semibold">{selectedRoomSlot.name}</span>
                          {selectedRoomSlot.details && (
                            <span className={`ml-2 text-[11px] ${mutedText}`}>
                              · {selectedRoomSlot.details.join(' · ')}
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-blue-500 font-medium">
                          กำลังเน้นตำแหน่งห้องในโมเดล 3 มิติ
                        </span>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {selectedBuilding.floorPlans.map((fp) => (
                      <div
                        key={fp.floor}
                        className={`flex items-start justify-between gap-2 p-2 rounded-lg border text-xs ${
                          timeInfo.isNight
                            ? 'bg-slate-800/60 border-slate-700/80'
                            : 'bg-slate-50 border-slate-200/80'
                        }`}
                      >
                        <div className="min-w-0 flex-1 leading-relaxed">
                          <span className="font-display font-bold text-blue-500 mr-1.5">
                            {fp.label}:
                          </span>
                          <span>
                            {fp.slots
                              .map((s) =>
                                s.details
                                  ? `${s.name} (${s.details.join(' ')})`
                                  : s.type === 'stairs'
                                    ? `[${s.shortName}]`
                                    : s.name,
                              )
                              .join(' · ')}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setAdminFloor(fp.floor);
                            setSelectedRoomId(null);
                          }}
                          className="shrink-0 px-2.5 py-1 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-medium cursor-pointer transition-colors whitespace-nowrap"
                        >
                          เปิดดู 3 มิติ
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              selectedBuilding.subRooms.length > 0 && (
                <div
                  className={`mt-3 pt-2.5 border-t space-y-1 ${
                    timeInfo.isNight ? 'border-slate-800' : 'border-slate-100'
                  }`}
                >
                  <div className={`text-[11px] font-semibold flex items-center gap-1 ${mutedText}`}>
                    <Building2 className="w-3.5 h-3.5" />
                    <span>รายละเอียดชั้น / ห้องภายใน</span>
                  </div>
                  <ul className="space-y-0.5 text-xs">
                    {selectedBuilding.subRooms.map((room) => (
                      <li key={room} className="flex items-center gap-1.5">
                        <MapPin className="w-3 h-3 shrink-0 text-blue-500" />
                        <span>{room}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )
            )}

            <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
              {selectedBuilding.id === 'LAGOON' && (
                <button
                  type="button"
                  onClick={() => {
                    setWalkMode(true);
                    setSelectedId(null);
                    sceneRef.current?.startFishing(true);
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-cyan-600 text-white hover:bg-cyan-700 cursor-pointer transition-colors"
                >
                  <Fish className="w-3.5 h-3.5" />
                  <span>ไปนั่งตกปลาริมสระใหญ่</span>
                </button>
              )}
              {selectedBuilding.id === 'R' && (
                <button
                  type="button"
                  onClick={() => {
                    setWalkMode(true);
                    setSelectedId(null);
                    sceneRef.current?.startPenaltyGame('north');
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer transition-colors"
                >
                  <Target className="w-3.5 h-3.5" />
                  <span>เล่นเตะฟุตบอลยิงลูกโทษ</span>
                </button>
              )}
              {walkMode && (
                <button
                  type="button"
                  onClick={() => {
                    sceneRef.current?.teleportStudentNearBuilding(selectedBuilding.id);
                    setSelectedId(null);
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-blue-600 text-white hover:bg-blue-700 cursor-pointer transition-colors"
                >
                  <Navigation className="w-3.5 h-3.5" />
                  <span>พานักเรียนมาจุดนี้</span>
                </button>
              )}
              {selectedBuilding.id === 'EAST_GATE' && (
                <button
                  type="button"
                  onClick={() => setEastGateOpen((v) => !v)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                    eastGateOpen
                      ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                      : 'bg-blue-600 text-white hover:bg-blue-700'
                  }`}
                >
                  {eastGateOpen ? 'เลื่อนปิดประตูตามปกติ' : 'เลื่อนเปิดประตู (กรณีมีงาน)'}
                </button>
              )}
              {adminFloor !== null && (
                <button
                  type="button"
                  onClick={() => {
                    setAdminFloor(null);
                    setSelectedRoomId(null);
                  }}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium bg-blue-600 text-white hover:bg-blue-700 cursor-pointer transition-colors"
                >
                  ปิดหลังคากลับสู่มุมมองภายนอก
                </button>
              )}
              <button
                type="button"
                onClick={() => handleSelectBuilding(null)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                  timeInfo.isNight
                    ? 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                กลับสู่มุมมองรวม
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Third-Person Student Walk Mode Controls (Virtual Thumbstick + Character Gender Dock) */}
      {walkMode && !contextLost && (
        <>
          {/* Virtual Touch Thumbstick (Bottom-Left) */}
          {!sidebarOpen && !penaltyState.isPlaying && (
            <div className="absolute bottom-4 left-4 z-20 flex flex-col items-center gap-1.5 select-none">
              <div
                ref={joystickPadRef}
                role="application"
                aria-label="ปุ่มควบคุมทิศทางการเดิน"
                style={{ touchAction: 'none' }}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  joystickPointerId.current = e.pointerId;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  updateJoystickFromPointer(e.clientX, e.clientY);
                }}
                onPointerMove={(e) => {
                  if (joystickPointerId.current !== e.pointerId) return;
                  e.stopPropagation();
                  updateJoystickFromPointer(e.clientX, e.clientY);
                }}
                onPointerUp={(e) => {
                  if (joystickPointerId.current !== e.pointerId) return;
                  e.stopPropagation();
                  joystickPointerId.current = null;
                  setJoystickKnob({ x: 0, y: 0 });
                  sceneRef.current?.setWalkJoystick(0, 0);
                }}
                onPointerCancel={(e) => {
                  if (joystickPointerId.current !== e.pointerId) return;
                  joystickPointerId.current = null;
                  setJoystickKnob({ x: 0, y: 0 });
                  sceneRef.current?.setWalkJoystick(0, 0);
                }}
                className={`relative w-26 h-26 sm:w-28 sm:h-28 rounded-full border-2 shadow-xl flex items-center justify-center cursor-grab active:cursor-grabbing ${
                  timeInfo.isNight
                    ? 'bg-slate-900/80 border-slate-600/90'
                    : 'bg-white/80 border-slate-300/90'
                }`}
              >
                <span className={`absolute top-1.5 text-[10px] font-bold ${mutedText}`}>▲</span>
                <span className={`absolute bottom-1.5 text-[10px] font-bold ${mutedText}`}>▼</span>
                <span className={`absolute left-2 text-[10px] font-bold ${mutedText}`}>◀</span>
                <span className={`absolute right-2 text-[10px] font-bold ${mutedText}`}>▶</span>
                <div
                  style={{
                    transform: `translate3d(${joystickKnob.x}px, ${joystickKnob.y}px, 0)`,
                  }}
                  className="w-11 h-11 rounded-full bg-blue-600 border-2 border-white shadow-md pointer-events-none"
                />
              </div>
              <span
                className={`text-[10px] font-medium px-2 py-0.5 rounded-md border ${panelSurface}`}
              >
                เลื่อนเดิน · ลากจอมองรอบ
              </span>
            </div>
          )}

          {/* Compact Roblox Character Picker & Walk Dock */}
          {!selectedBuilding && (
            <div className="absolute bottom-4 right-3 sm:right-auto sm:left-1/2 sm:-translate-x-1/2 z-20 max-w-[calc(100vw-9.25rem)] sm:max-w-[calc(100vw-16rem)] flex flex-col items-end sm:items-center gap-2">
              {/* Popover: 10 Roblox Characters (ชาย 5 / หญิง 5) */}
              {charPickerOpen && (
                <div
                  className={`w-72 sm:w-80 rounded-2xl border shadow-2xl p-3 text-xs ${solidPanelSurface}`}
                >
                  <div
                    className={`flex items-center justify-between gap-2 pb-2 mb-2 border-b ${
                      timeInfo.isNight ? 'border-slate-700/80' : 'border-slate-200/80'
                    }`}
                  >
                    <div>
                      <div className="font-display font-bold text-sm">
                        เลือกตัวละครสไตล์ Roblox
                      </div>
                      <div className={`text-[11px] ${mutedText}`}>
                        เลือกได้ 10 แบบ (ชาย 5 · หญิง 5)
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setCharPickerOpen(false)}
                      aria-label="ปิดหน้าต่างเลือกตัวละคร"
                      className={`p-1 rounded-lg cursor-pointer ${
                        timeInfo.isNight
                          ? 'text-slate-400 hover:bg-slate-800'
                          : 'text-slate-500 hover:bg-slate-100'
                      }`}
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Gender Tabs: ชาย 5 | หญิง 5 */}
                  <div
                    className={`grid grid-cols-2 gap-1 p-1 rounded-xl mb-2.5 ${
                      timeInfo.isNight ? 'bg-slate-800' : 'bg-slate-100'
                    }`}
                  >
                    {(
                      [
                        { id: 'male', label: 'ตัวละครชาย (5)' },
                        { id: 'female', label: 'ตัวละครหญิง (5)' },
                      ] as const
                    ).map((tab) => {
                      const active = charPickerTab === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setCharPickerTab(tab.id)}
                          className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors ${
                            active
                              ? tab.id === 'male'
                                ? 'bg-blue-600 text-white shadow-sm'
                                : 'bg-pink-600 text-white shadow-sm'
                              : timeInfo.isNight
                                ? 'text-slate-300 hover:text-white'
                                : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {tab.label}
                        </button>
                      );
                    })}
                  </div>

                  {/* 5 Presets List for Selected Gender */}
                  <div className="space-y-1.5 max-h-56 overflow-y-auto pr-0.5">
                    {visibleCharacterList.map((preset) => {
                      const isSelected = preset.id === activeCharacter.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => {
                            setCharacterPresetId(preset.id);
                            setCharPickerOpen(false);
                          }}
                          className={`w-full flex items-center gap-2.5 p-2 rounded-xl border text-left cursor-pointer transition-colors ${
                            isSelected
                              ? preset.gender === 'male'
                                ? 'border-blue-500 bg-blue-600/15'
                                : 'border-pink-500 bg-pink-600/15'
                              : timeInfo.isNight
                                ? 'border-slate-700/80 bg-slate-800/70 hover:bg-slate-800'
                                : 'border-slate-200 bg-slate-50/80 hover:bg-slate-100'
                          }`}
                        >
                          {/* Mini Roblox Blocky Avatar Badge */}
                          <span
                            style={{ backgroundColor: preset.swatchColor }}
                            className="w-8 h-8 rounded-lg border border-white/30 shadow-sm shrink-0 flex flex-col items-center justify-center text-white font-display font-bold text-xs"
                          >
                            {preset.numberLabel}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-1">
                              <span className="font-semibold text-xs truncate">
                                {preset.nameTh}
                              </span>
                              {isSelected && (
                                <span
                                  className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-md ${
                                    preset.gender === 'male'
                                      ? 'bg-blue-600 text-white'
                                      : 'bg-pink-600 text-white'
                                  }`}
                                >
                                  กำลังใช้
                                </span>
                              )}
                            </div>
                            <div className={`text-[11px] truncate ${mutedText}`}>
                              {preset.outfitTh}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Fishing Status / Bite Alert Banner above Walk Bar */}
              {(fishingState.isSitting || fishingState.nearLagoon) && !charPickerOpen && (
                <div
                  className={`flex flex-wrap items-center justify-center gap-2 px-3 py-1.5 rounded-xl border shadow-lg text-xs font-medium ${
                    fishingState.isSitting && fishingState.status === 'biting'
                      ? 'bg-amber-500 text-slate-950 border-amber-300'
                      : fishingState.isSitting && fishingState.status === 'caught'
                        ? 'bg-emerald-600 text-white border-emerald-400'
                        : solidPanelSurface
                  }`}
                >
                  <Fish className="w-4 h-4 shrink-0" />
                  {fishingState.isSitting ? (
                    <>
                      {fishingState.status === 'biting' ? (
                        <span className="font-bold">
                          ปลากินเบ็ดแล้ว! กด Space หรือแตะ &quot;ดึงเบ็ด!&quot;
                        </span>
                      ) : fishingState.status === 'reeling' ? (
                        <span>กำลังเย่อปลาขึ้นจากสระ...</span>
                      ) : fishingState.status === 'caught' && fishingState.lastCatch ? (
                        <span className="font-semibold">
                          ตกได้ {fishingState.lastCatch.nameTh} ({fishingState.lastCatch.sizeCm} ซม.)
                          {fishingState.lastCatch.rarity === 'legendary'
                            ? ' · หายากระดับตำนาน!'
                            : fishingState.lastCatch.rarity === 'rare'
                              ? ' · ปลาหายาก!'
                              : ''}
                        </span>
                      ) : fishingState.missedMessage ? (
                        <span>{fishingState.missedMessage}</span>
                      ) : (
                        <span>กำลังนั่งตกปลาริมสระใหญ่ · รอทุ่นกระตุก</span>
                      )}
                      {fishingState.caughtCount > 0 && (
                        <span
                          className={`px-1.5 py-0.5 rounded-md text-[11px] font-bold tabular-nums ${
                            fishingState.status === 'biting'
                              ? 'bg-slate-950/15 text-slate-950'
                              : fishingState.status === 'caught'
                                ? 'bg-white/20 text-white'
                                : 'bg-cyan-600 text-white'
                          }`}
                        >
                          ได้แล้ว {fishingState.caughtCount} ตัว
                        </span>
                      )}
                    </>
                  ) : (
                    <span>อยู่ริมสระน้ำใหญ่แล้ว — กด F หรือแตะ &quot;นั่งตกปลา&quot;</span>
                  )}
                </div>
              )}

              {/* Penalty Shootout Status, Scoreboard & Goal Celebration Banner */}
              {(penaltyState.isPlaying || (penaltyState.nearGoal !== null && !fishingState.isSitting)) &&
                !charPickerOpen && (
                  <div
                    className={`flex flex-wrap items-center justify-center gap-2 px-3.5 py-2 rounded-2xl border shadow-xl text-xs font-medium ${
                      penaltyState.isPlaying && penaltyState.status === 'goal'
                        ? 'bg-emerald-600 text-white border-amber-300'
                        : penaltyState.isPlaying && penaltyState.status === 'saved'
                          ? 'bg-amber-500 text-slate-950 border-amber-300'
                          : penaltyState.isPlaying && penaltyState.status === 'missed'
                            ? 'bg-rose-600 text-white border-rose-400'
                            : solidPanelSurface
                    }`}
                  >
                    {penaltyState.isPlaying && penaltyState.status === 'goal' ? (
                      <Trophy className="w-4 h-4 shrink-0 text-amber-300" />
                    ) : (
                      <Target className="w-4 h-4 shrink-0 text-emerald-500" />
                    )}

                    {penaltyState.isPlaying ? (
                      <>
                        {penaltyState.status === 'goal' ? (
                          <span className="font-bold text-sm">
                            {penaltyState.lastOutcomeMessage ?? 'ยิงเข้าประตู! ยินดีด้วย!'}
                          </span>
                        ) : penaltyState.status === 'saved' || penaltyState.status === 'missed' ? (
                          <span className="font-semibold">
                            {penaltyState.lastOutcomeMessage}
                          </span>
                        ) : (
                          <span>
                            เตะจุดโทษ (ประตูฝั่ง{penaltyState.goalSide === 'north' ? 'เหนือ' : 'ใต้'}) ·
                            เล็ง A/D หรือแตะมุม แล้วกด Space ยิง!
                          </span>
                        )}
                        <span
                          className={`px-2 py-0.5 rounded-lg text-[11px] font-bold tabular-nums ${
                            penaltyState.status === 'goal'
                              ? 'bg-amber-300 text-slate-950'
                              : penaltyState.status === 'saved'
                                ? 'bg-slate-950/15 text-slate-950'
                                : penaltyState.status === 'missed'
                                  ? 'bg-white/20 text-white'
                                  : 'bg-emerald-600 text-white'
                          }`}
                        >
                          ยิงเข้า {penaltyState.goalsScored} ลูก ({penaltyState.attempts} ครั้ง)
                        </span>
                      </>
                    ) : (
                      <span>
                        อยู่หน้าประตูฟุตบอลแล้ว — กด E หรือแตะ &quot;ยิงลูกโทษ&quot;
                      </span>
                    )}
                  </div>
                )}

              {/* Bottom Walk Controls Bar */}
              <div
                className={`flex flex-wrap items-center justify-end sm:justify-center gap-1.5 sm:gap-2 px-2.5 py-2 rounded-2xl border shadow-xl ${panelSurface}`}
              >
                {/* Character Picker Trigger */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    setCharPickerTab(activeCharacter.gender);
                    setCharPickerOpen((v) => !v);
                  }}
                  aria-expanded={charPickerOpen}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
                    charPickerOpen
                      ? 'bg-blue-600 text-white border-blue-500 shadow-sm'
                      : timeInfo.isNight
                        ? 'bg-slate-800 text-slate-100 border-slate-700 hover:bg-slate-700'
                        : 'bg-slate-100 text-slate-800 border-slate-200 hover:bg-slate-200'
                  }`}
                >
                  <span
                    style={{ backgroundColor: activeCharacter.swatchColor }}
                    className="w-4 h-4 rounded-sm inline-flex items-center justify-center text-[10px] font-bold text-white shrink-0"
                  >
                    {activeCharacter.numberLabel}
                  </span>
                  <User className="w-3.5 h-3.5 shrink-0 hidden sm:inline" />
                  <span>
                    {activeCharacter.nameTh} ({activeCharacter.gender === 'male' ? 'ช' : 'ญ'}
                    {activeCharacter.numberLabel})
                  </span>
                  <ChevronUp
                    className={`w-3.5 h-3.5 shrink-0 transition-transform ${
                      charPickerOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {penaltyState.isPlaying ? (
                  <>
                    {/* Aim Direction Quick Presets + Fine Slider */}
                    <div
                      className={`flex items-center gap-1 p-1 rounded-xl border ${
                        timeInfo.isNight
                          ? 'bg-slate-800/90 border-slate-700'
                          : 'bg-slate-100 border-slate-200'
                      }`}
                    >
                      {(
                        [
                          { label: 'ซ้าย', val: -0.82 },
                          { label: 'กลาง', val: 0 },
                          { label: 'ขวา', val: 0.82 },
                        ] as const
                      ).map((preset) => {
                        const isClose = Math.abs(penaltyState.aimNormalized - preset.val) < 0.25;
                        return (
                          <button
                            key={preset.label}
                            type="button"
                            onClick={(e) => {
                              e.currentTarget.blur();
                              sceneRef.current?.setPenaltyAim(preset.val);
                            }}
                            className={`px-2 py-1 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors ${
                              isClose
                                ? 'bg-blue-600 text-white'
                                : timeInfo.isNight
                                  ? 'text-slate-300 hover:bg-slate-700'
                                  : 'text-slate-700 hover:bg-slate-200'
                            }`}
                          >
                            {preset.label}
                          </button>
                        );
                      })}
                      <input
                        type="range"
                        min={-1}
                        max={1}
                        step={0.05}
                        value={penaltyState.aimNormalized}
                        onChange={(e) => {
                          sceneRef.current?.setPenaltyAim(Number(e.target.value));
                        }}
                        aria-label="ปรับทิศทางยิงลูกโทษ"
                        className="w-16 sm:w-20 accent-blue-600 cursor-pointer mx-1"
                      />
                    </div>

                    {/* Shoot / Next Kick Button */}
                    <button
                      type="button"
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        e.currentTarget.blur();
                        sceneRef.current?.shootPenalty();
                      }}
                      title="เตะยิงประตู (กด Spacebar)"
                      className={`flex items-center gap-1 px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-all whitespace-nowrap shadow-sm ${
                        penaltyState.status === 'ready'
                          ? 'bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white'
                          : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                      }`}
                    >
                      <Target className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {penaltyState.status === 'goal' ||
                        penaltyState.status === 'saved' ||
                        penaltyState.status === 'missed'
                          ? 'เตะลูกต่อไป'
                          : 'ยิงประตู!'}
                      </span>
                    </button>

                    {/* Exit Penalty Shootout */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        sceneRef.current?.stopPenaltyGame();
                      }}
                      title="ออกจากเกมยิงลูกโทษ (กด E)"
                      className={`px-2.5 py-1.5 rounded-xl border text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
                        timeInfo.isNight
                          ? 'bg-slate-800 text-slate-100 border-slate-700 hover:bg-slate-700'
                          : 'bg-slate-100 text-slate-800 border-slate-200 hover:bg-slate-200'
                      }`}
                    >
                      ออกเกม
                    </button>
                  </>
                ) : fishingState.isSitting ? (
                  <>
                    {/* Reel In Button when Sitting & Fishing */}
                    <button
                      type="button"
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        e.currentTarget.blur();
                        sceneRef.current?.reelFishing();
                      }}
                      title="ดึงเบ็ด (กด Spacebar)"
                      className={`flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition-all whitespace-nowrap shadow-sm ${
                        fishingState.status === 'biting'
                          ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 scale-105'
                          : 'bg-cyan-600 hover:bg-cyan-700 text-white'
                      }`}
                    >
                      <Fish className="w-3.5 h-3.5 shrink-0" />
                      <span>{fishingState.status === 'biting' ? 'ดึงเบ็ด!' : 'ดึงเบ็ด'}</span>
                    </button>

                    {/* Stand Up Button */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        sceneRef.current?.stopFishing();
                      }}
                      title="ลุกขึ้นเดินต่อ (กด F หรือเดิน)"
                      className={`px-2.5 py-1.5 rounded-xl border text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
                        timeInfo.isNight
                          ? 'bg-slate-800 text-slate-100 border-slate-700 hover:bg-slate-700'
                          : 'bg-slate-100 text-slate-800 border-slate-200 hover:bg-slate-200'
                      }`}
                    >
                      ลุกขึ้น
                    </button>
                  </>
                ) : (
                  <>
                    {/* Jump Button (also triggered via Spacebar) */}
                    <button
                      type="button"
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        e.currentTarget.blur();
                        sceneRef.current?.triggerWalkJump();
                      }}
                      title="กระโดด (กด Spacebar)"
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white text-xs font-semibold cursor-pointer transition-all whitespace-nowrap shadow-sm"
                    >
                      <ArrowUp className="w-3.5 h-3.5 shrink-0" />
                      <span>กระโดด</span>
                    </button>

                    {/* Penalty Kick Button when near football goal */}
                    {penaltyState.nearGoal && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.currentTarget.blur();
                          setCharPickerOpen(false);
                          sceneRef.current?.startPenaltyGame(penaltyState.nearGoal ?? undefined);
                        }}
                        title="เล่นเกมเตะฟุตบอลยิงลูกโทษ (กด E)"
                        className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer transition-colors whitespace-nowrap shadow-sm"
                      >
                        <Target className="w-3.5 h-3.5 shrink-0" />
                        <span>ยิงลูกโทษ</span>
                      </button>
                    )}

                    {/* Sit & Fish Button (near lagoon -> sit immediately; far -> warp to lakeside deck) */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        setCharPickerOpen(false);
                        sceneRef.current?.startFishing(true);
                      }}
                      title={
                        fishingState.nearLagoon
                          ? 'นั่งตกปลาข้างสระใหญ่ (กด F)'
                          : 'วาร์ปไปนั่งตกปลาข้างสระใหญ่'
                      }
                      className={`flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                        fishingState.nearLagoon
                          ? 'bg-cyan-600 hover:bg-cyan-700 text-white shadow-sm'
                          : timeInfo.isNight
                            ? 'bg-slate-800 text-cyan-300 border border-slate-700 hover:bg-slate-700'
                            : 'bg-cyan-50 text-cyan-800 border border-cyan-200 hover:bg-cyan-100'
                      }`}
                    >
                      <Fish className="w-3.5 h-3.5 shrink-0" />
                      <span>{fishingState.nearLagoon ? 'นั่งตกปลา' : 'ตกปลาสระใหญ่'}</span>
                    </button>
                  </>
                )}

                {/* Sprint / Run Toggle */}
                {!fishingState.isSitting && !penaltyState.isPlaying && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      setWalkSprinting((v) => !v);
                    }}
                    aria-pressed={walkSprinting}
                    className={`px-2.5 py-1.5 rounded-xl border text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
                      walkSprinting
                        ? 'bg-amber-500 text-slate-950 border-amber-400'
                        : timeInfo.isNight
                          ? 'bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700'
                          : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
                    }`}
                  >
                    {walkSprinting ? 'กำลังวิ่ง' : 'วิ่ง'}
                  </button>
                )}

                {/* Return to Main Entrance */}
                {!penaltyState.isPlaying && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      sceneRef.current?.teleportStudentNearBuilding(null);
                    }}
                    title="ย้ายตัวละครกลับหน้าประตูทางเข้า"
                    className={`px-2.5 py-1.5 rounded-xl border text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
                      timeInfo.isNight
                        ? 'bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700'
                        : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
                    }`}
                  >
                    หน้าประตู
                  </button>
                )}

                {/* Exit Walk Mode */}
                <button
                  type="button"
                  onClick={handleToggleWalkMode}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-medium cursor-pointer transition-colors whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                  <span>ภาพรวม</span>
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Subtle Bottom-Left Developer Credit (auto-hides when sidebar, walk joystick, immersive mode, or detail card is active) */}
      {!contextLost && !sidebarOpen && !walkMode && !selectedBuilding && !isImmersiveExpanded && (
        <div className="absolute bottom-3 left-3 sm:bottom-4 sm:left-4 z-10 max-w-[calc(100vw-1.5rem)]">
          {/* Desktop / Tablet: Slim subtle one-line watermark card */}
          <div
            className={`hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-[11px] shadow-sm opacity-85 hover:opacity-100 transition-opacity whitespace-nowrap ${panelSurface}`}
          >
            <span className={mutedText}>ผู้พัฒนา :</span>
            <span className="font-medium">นายสราวุธ ภู่แขวงแสง</span>
            <span className={mutedText}>ครูแผนกวิชาช่างก่อสร้าง</span>
            <span className={`text-[10px] opacity-75 ml-0.5 ${mutedText}`}>{APP_VERSION}</span>
          </div>

          {/* Mobile: Compact tap-to-expand badge so it never clutters small screens */}
          <button
            type="button"
            onClick={() => setDevCreditExpanded((v) => !v)}
            aria-expanded={devCreditExpanded}
            className={`sm:hidden flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[11px] shadow-sm opacity-90 cursor-pointer transition-colors text-left ${panelSurface}`}
          >
            {devCreditExpanded ? (
              <span className="leading-snug">
                <span className={mutedText}>ผู้พัฒนา : </span>
                <span className="font-medium">นายสราวุธ ภู่แขวงแสง</span>{' '}
                <span className={mutedText}>ครูแผนกวิชาช่างก่อสร้าง</span>{' '}
                <span className={`text-[10px] opacity-75 ${mutedText}`}>{APP_VERSION}</span>
              </span>
            ) : (
              <span className={`font-medium ${mutedText}`}>
                ผู้พัฒนา <span className="text-[10px] opacity-75 ml-0.5">{APP_VERSION}</span>
              </span>
            )}
          </button>
        </div>
      )}

      {/* Compact Bottom-Right Visitor Counter & Controls Guide */}
      {!contextLost && !selectedBuilding && !isImmersiveExpanded && (
        <div className="absolute bottom-3 right-3 sm:bottom-4 sm:right-4 z-10 flex flex-col items-end gap-1.5">
          {!walkMode && (
            <button
              type="button"
              onClick={() => setShowTodayDetail((v) => !v)}
              title="สถิติผู้เข้าชมแผนที่วิทยาลัย (คลิกเพื่อดูยอดวันนี้)"
              className={`flex items-center gap-1.5 px-2.5 py-1.5 sm:px-3 sm:py-1.5 rounded-xl border shadow-sm text-[11px] font-medium cursor-pointer transition-colors whitespace-nowrap opacity-90 hover:opacity-100 ${panelSurface}`}
            >
              <Users className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              <span className="tabular-nums">
                <span className="hidden sm:inline">กำลังชม </span>
                <strong className="font-display font-bold">
                  {visitorStats.activeViewers !== null
                    ? visitorStats.activeViewers.toLocaleString('th-TH')
                    : '…'}
                </strong>
                <span className="hidden sm:inline"> คน</span>
              </span>
              <span aria-hidden="true" className={mutedText}>
                ·
              </span>
              <span className="tabular-nums">
                <span className="hidden sm:inline">ทั้งหมด </span>
                <strong className="font-display font-bold text-blue-500">
                  {visitorStats.totalVisits !== null
                    ? visitorStats.totalVisits.toLocaleString('th-TH')
                    : '…'}
                </strong>
                <span className="hidden sm:inline"> ครั้ง</span>
              </span>
              {showTodayDetail && visitorStats.todayVisits !== null && (
                <>
                  <span aria-hidden="true" className={mutedText}>
                    ·
                  </span>
                  <span className={`tabular-nums ${mutedText}`}>
                    วันนี้ {visitorStats.todayVisits.toLocaleString('th-TH')}
                  </span>
                </>
              )}
            </button>
          )}

          <div
            className={`hidden sm:flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs shadow-md ${panelSurface}`}
          >
            {walkMode ? (
              <>
                <span>W A S D / ลูกศร เดิน</span>
                <span aria-hidden="true">·</span>
                <span>Space กระโดด/ดึงเบ็ด</span>
                <span aria-hidden="true">·</span>
                <span>F ตกปลา</span>
                <span aria-hidden="true">·</span>
                <span>Shift วิ่ง</span>
                <span aria-hidden="true">·</span>
                <span>ลากหน้าจอมองรอบตัว</span>
              </>
            ) : (
              <>
                <span>ลากซ้ายเพื่อหมุน 360°</span>
                <span aria-hidden="true">·</span>
                <span>เลื่อนล้อเพื่อซูม</span>
                <span aria-hidden="true">·</span>
                <span>ลากขวาเพื่อเลื่อนมุมมอง</span>
                <span aria-hidden="true">·</span>
                <span>คลิกป้ายชื่ออาคารเพื่อซูมเข้าดู</span>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
