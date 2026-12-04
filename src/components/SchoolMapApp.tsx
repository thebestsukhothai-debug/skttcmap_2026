import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Building2,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Footprints,
  Layers,
  MapPin,
  Moon,
  Navigation,
  RotateCcw,
  Search,
  Sun,
  Sunrise,
  Sunset,
  User,
  Users,
  X,
} from 'lucide-react';
import {
  CAMPUS_BUILDINGS,
  CampusBuilding,
  CampusCategory,
  FloorPlanSlot,
} from '../data/campusData';
import { CampusScene, ProjectedLabel, StudentGender } from '../scene/CampusScene';
import { subscribeVisitorStats, VisitorStatsState } from '../services/visitorStats';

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
  const [studentGender, setStudentGender] = useState<StudentGender>('male');
  const [walkSprinting, setWalkSprinting] = useState<boolean>(false);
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
      }
      return next;
    });
  }, []);

  const handleToggleTimePanel = useCallback(() => {
    setRightHintDismissed(true);
    setTimePanelOpen((prev) => {
      const next = !prev;
      if (next && typeof window !== 'undefined' && window.innerWidth < 640) {
        setSidebarOpen(false);
      }
      return next;
    });
  }, []);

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
  }, [walkMode, retryKey]);

  useEffect(() => {
    sceneRef.current?.setStudentGender(studentGender);
  }, [studentGender, retryKey]);

  useEffect(() => {
    sceneRef.current?.setWalkSprinting(walkSprinting);
  }, [walkSprinting]);

  const panelSurface = timeInfo.isNight
    ? 'bg-slate-900/92 text-slate-100 border-slate-700/80'
    : 'bg-white/95 text-slate-900 border-slate-200/90';

  const hintSurface = timeInfo.isNight
    ? 'bg-slate-800/95 text-sky-100 border-slate-600/90'
    : 'bg-sky-50/95 text-slate-700 border-sky-200/90';

  const hintCaretSurface = timeInfo.isNight
    ? 'bg-slate-800 border-slate-600/90'
    : 'bg-sky-50 border-sky-200/90';

  const mutedText = timeInfo.isNight ? 'text-slate-400' : 'text-slate-500';

  const showLeftHint =
    !contextLost && !sidebarOpen && !leftHintDismissed && hintPhase !== 'hidden';
  const showRightHint =
    !contextLost && !timePanelOpen && !rightHintDismissed && hintPhase !== 'hidden';

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-sky-200">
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

      {/* Left Collapsible Building & Department Navigation */}
      {!sidebarOpen ? (
        <div className="absolute top-3 left-3 sm:top-4 sm:left-4 z-20 flex flex-col items-start gap-2 pointer-events-none">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={handleToggleSidebar}
              aria-expanded={false}
              title="เปิดรายชื่อแผนกและอาคาร"
              className={`pointer-events-auto flex items-center gap-2 px-3 py-2 rounded-xl border shadow-lg text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${panelSurface}`}
            >
              <Building2 className="w-4 h-4 text-blue-500 shrink-0" />
              <span className="font-display font-semibold">รายชื่อแผนก</span>
              <ChevronDown className="w-3.5 h-3.5 opacity-75 shrink-0" />
            </button>

            <button
              type="button"
              onClick={handleToggleWalkMode}
              aria-pressed={walkMode}
              title="สลับโหมดตัวละครนักเรียนเดินสำรวจ (มุมมองบุคคลที่ 3)"
              className={`pointer-events-auto flex items-center gap-1.5 px-3 py-2 rounded-xl border shadow-lg text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
                walkMode
                  ? 'bg-blue-600 text-white border-blue-400 hover:bg-blue-700'
                  : panelSurface
              }`}
            >
              <Footprints className={`w-4 h-4 shrink-0 ${walkMode ? 'text-amber-300' : 'text-blue-500'}`} />
              <span className="font-display font-semibold">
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

      {/* Right-Side Day / Night Time Control & Quick Tools */}
      <div className="absolute top-3 right-3 sm:top-4 sm:right-4 z-20 flex flex-col items-end gap-2">
        <div
          className={`border shadow-lg transition-all duration-200 ${
            timePanelOpen
              ? 'w-[min(16rem,calc(100vw-1.5rem))] rounded-2xl p-3.5 shadow-xl'
              : 'w-auto rounded-xl px-3 py-2'
          } ${panelSurface}`}
        >
          <button
            type="button"
            onClick={handleToggleTimePanel}
            aria-expanded={timePanelOpen}
            title={timePanelOpen ? 'ย่อช่องปรับเวลา' : 'เปิดช่องปรับเวลา'}
            className={`w-full flex items-center justify-between gap-2 cursor-pointer ${
              timePanelOpen ? 'mb-2.5' : ''
            }`}
          >
            <div className="flex items-center gap-1.5">
              {timeInfo.isNight ? (
                <Moon className="w-4 h-4 text-amber-300 shrink-0" />
              ) : (
                <Sun className="w-4 h-4 text-amber-500 shrink-0" />
              )}
              <span className="font-display text-xs font-semibold whitespace-nowrap">
                {timePanelOpen ? 'เวลาในวิทยาลัย' : 'เวลา'}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="font-display text-xs font-bold tabular-nums whitespace-nowrap">
                {timePanelOpen ? `${timeInfo.clock} · ${timeInfo.period}` : timeInfo.clock}
              </span>
              {timePanelOpen ? (
                <ChevronUp className="w-3.5 h-3.5 shrink-0 opacity-75" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5 shrink-0 opacity-75" />
              )}
            </div>
          </button>

          {timePanelOpen && (
            <div>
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
        </div>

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

        {/* Toggle Floating Labels + Compass Indicator */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => setShowLabels((v) => !v)}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 sm:px-3 sm:py-2 rounded-xl border shadow-md text-[11px] sm:text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${panelSurface}`}
          >
            {showLabels ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            <span className="sm:hidden">{showLabels ? 'ซ่อนป้าย' : 'แสดงป้าย'}</span>
            <span className="hidden sm:inline">
              {showLabels ? 'ซ่อนป้ายชื่ออาคาร' : 'แสดงป้ายชื่ออาคาร'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleSelectBuilding(null)}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 sm:px-3 sm:py-2 rounded-xl border shadow-md text-[11px] sm:text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${panelSurface}`}
            title={`มุมมองหันหน้าไปทิศ${compassInfo.labelTh} (${compassInfo.deg}°) · เข็มสีแดง (น.) ชี้ทิศเหนือจริง (-10° จากแกนแผนผังวิทยาลัย) · คลิกเพื่อกลับภาพรวม`}
          >
            <svg
              viewBox="0 0 28 28"
              className="w-5 h-5 shrink-0"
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
            <span className="sm:hidden">{compassInfo.shortTh}</span>
            <span className="hidden sm:inline">{compassInfo.labelTh}</span>
            <span className={`hidden sm:inline tabular-nums text-[11px] ${mutedText}`}>
              {compassInfo.deg}°
            </span>
          </button>
        </div>

        {/* Live Active Viewers & Persistent Visit Counter */}
        <button
          type="button"
          onClick={() => setShowTodayDetail((v) => !v)}
          title="สถิติผู้เข้าชมแผนที่วิทยาลัย (คลิกเพื่อดูยอดวันนี้)"
          className={`flex items-center gap-2 px-2.5 py-1.5 sm:px-3 sm:py-1.5 rounded-xl border shadow-md text-[11px] sm:text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${panelSurface}`}
        >
          <Users className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
          <span className="tabular-nums">
            กำลังชม{' '}
            <strong className="font-display font-bold">
              {visitorStats.activeViewers !== null
                ? visitorStats.activeViewers.toLocaleString('th-TH')
                : '…'}
            </strong>{' '}
            คน
          </span>
          <span aria-hidden="true" className={mutedText}>
            ·
          </span>
          <span className="tabular-nums">
            ทั้งหมด{' '}
            <strong className="font-display font-bold text-blue-500">
              {visitorStats.totalVisits !== null
                ? visitorStats.totalVisits.toLocaleString('th-TH')
                : '…'}
            </strong>{' '}
            ครั้ง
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
      </div>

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
          {!sidebarOpen && (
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

          {/* Compact Character & Walk Dock (Bottom-Center on tablet/desktop, Bottom-Right on narrow mobile) */}
          {!selectedBuilding && (
            <div className="absolute bottom-4 right-3 sm:right-auto sm:left-1/2 sm:-translate-x-1/2 z-20 max-w-[calc(100vw-9.25rem)] sm:max-w-[calc(100vw-18rem)]">
              <div
                className={`flex flex-wrap items-center justify-end sm:justify-center gap-1.5 sm:gap-2 px-2.5 py-2 rounded-2xl border shadow-xl ${panelSurface}`}
              >
                {/* Gender Switcher */}
                <div
                  className={`inline-flex items-center gap-1 p-1 rounded-xl ${
                    timeInfo.isNight ? 'bg-slate-800' : 'bg-slate-100'
                  }`}
                >
                  {(
                    [
                      { id: 'male', label: 'นักเรียนชาย' },
                      { id: 'female', label: 'นักเรียนหญิง' },
                    ] as const
                  ).map((opt) => {
                    const active = studentGender === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setStudentGender(opt.id)}
                        className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-blue-600 text-white shadow-sm'
                            : timeInfo.isNight
                              ? 'text-slate-300 hover:text-white'
                              : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        <User className="w-3.5 h-3.5 shrink-0" />
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Sprint / Run Toggle */}
                <button
                  type="button"
                  onClick={() => setWalkSprinting((v) => !v)}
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

                {/* Return to Main Entrance */}
                <button
                  type="button"
                  onClick={() => sceneRef.current?.teleportStudentNearBuilding(null)}
                  title="ย้ายตัวละครกลับหน้าประตูทางเข้า"
                  className={`px-2.5 py-1.5 rounded-xl border text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
                    timeInfo.isNight
                      ? 'bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700'
                      : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
                  }`}
                >
                  หน้าประตู
                </button>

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

      {/* Subtle Bottom-Left Developer Credit (auto-hides when sidebar, walk joystick, or detail card is active) */}
      {!contextLost && !sidebarOpen && !walkMode && !selectedBuilding && (
        <div className="absolute bottom-3 left-3 sm:bottom-4 sm:left-4 z-10 max-w-[calc(100vw-1.5rem)]">
          {/* Desktop / Tablet: Slim subtle one-line watermark card */}
          <div
            className={`hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-[11px] shadow-sm opacity-85 hover:opacity-100 transition-opacity whitespace-nowrap ${panelSurface}`}
          >
            <span className={mutedText}>ผู้พัฒนา :</span>
            <span className="font-medium">นายสราวุธ ภู่แขวงแสง</span>
            <span className={mutedText}>ครูแผนกวิชาช่างก่อสร้าง</span>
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
                <span className={mutedText}>ครูแผนกวิชาช่างก่อสร้าง</span>
              </span>
            ) : (
              <span className={`font-medium ${mutedText}`}>ผู้พัฒนา</span>
            )}
          </button>
        </div>
      )}

      {/* Subtle Bottom-Right Controls Guide when no card overlaps */}
      {!selectedBuilding && (
        <div
          className={`hidden sm:flex absolute bottom-4 right-4 z-10 items-center gap-2 px-3.5 py-2 rounded-xl border text-xs shadow-md ${panelSurface}`}
        >
          {walkMode ? (
            <>
              <span>W A S D / ลูกศร เดิน</span>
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
      )}
    </div>
  );
}
