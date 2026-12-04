import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { OperationType, db, handleFirestoreError, testConnection } from '../firebase';

export interface VisitorStatsState {
  activeViewers: number | null;
  totalVisits: number | null;
  todayVisits: number | null;
  loading: boolean;
}

const SESSION_STORAGE_KEY = 'stc_campus_map_session_id';
const HEARTBEAT_INTERVAL_MS = 25_000;
const ACTIVE_TTL_MS = 65_000;

let pageVisitRecordedPromise: Promise<void> | null = null;

function generateRandomId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().replace(/-/g, '')}`;
  }
  const rand = Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
  return `${prefix}_${Date.now().toString(36)}${rand.slice(0, 14)}`;
}

function getOrCreateTabSessionId(): string {
  try {
    const existing = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (existing && /^[a-zA-Z0-9_-]{12,64}$/.test(existing)) {
      return existing;
    }
    const created = generateRandomId('ses');
    window.sessionStorage.setItem(SESSION_STORAGE_KEY, created);
    return created;
  } catch {
    return generateRandomId('ses');
  }
}

function getDeviceType(): 'mobile' | 'desktop' {
  if (typeof window === 'undefined') return 'desktop';
  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  return coarse || window.innerWidth < 768 ? 'mobile' : 'desktop';
}

function getThailandDateKeys(): { dateKey: string; dayDocId: string } {
  const now = new Date();
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Bangkok',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(now);
    const y = parts.find((p) => p.type === 'year')?.value;
    const m = parts.find((p) => p.type === 'month')?.value;
    const d = parts.find((p) => p.type === 'day')?.value;
    if (y && m && d) {
      return {
        dateKey: `${y}-${m}-${d}`,
        dayDocId: `day_${y}_${m}_${d}`,
      };
    }
  } catch {
    // Fallback to UTC+7 if Intl timezone formatting fails
  }
  const th = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  const y = String(th.getUTCFullYear());
  const m = String(th.getUTCMonth() + 1).padStart(2, '0');
  const d = String(th.getUTCDate()).padStart(2, '0');
  return {
    dateKey: `${y}-${m}-${d}`,
    dayDocId: `day_${y}_${m}_${d}`,
  };
}

async function incrementCounterDoc(statId: string): Promise<void> {
  const ref = doc(db, 'map_stats', statId);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) {
        tx.set(ref, {
          totalVisits: 1,
          updatedAt: serverTimestamp(),
        });
      } else {
        const current = snap.data()?.totalVisits;
        const nextValue = typeof current === 'number' && current >= 1 ? current + 1 : 1;
        tx.update(ref, {
          totalVisits: nextValue,
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `map_stats/${statId}`);
  }
}

async function writeVisitLog(
  sessionId: string,
  dateKey: string,
  deviceType: 'mobile' | 'desktop',
): Promise<void> {
  const visitId = generateRandomId('log');
  const path = `visit_logs/${visitId}`;
  try {
    await setDoc(doc(db, 'visit_logs', visitId), {
      sessionId,
      dateKey,
      deviceType,
      visitedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

function recordVisitOncePerLoad(sessionId: string, deviceType: 'mobile' | 'desktop'): Promise<void> {
  if (pageVisitRecordedPromise) {
    return pageVisitRecordedPromise;
  }
  const { dateKey, dayDocId } = getThailandDateKeys();
  pageVisitRecordedPromise = Promise.allSettled([
    incrementCounterDoc('campus_map'),
    incrementCounterDoc(dayDocId),
    writeVisitLog(sessionId, dateKey, deviceType),
  ]).then(() => undefined);
  return pageVisitRecordedPromise;
}

export function subscribeVisitorStats(
  onChange: (state: VisitorStatsState) => void,
): () => void {
  const sessionId = getOrCreateTabSessionId();
  const deviceType = getDeviceType();
  const { dayDocId } = getThailandDateKeys();

  let disposed = false;
  let state: VisitorStatsState = {
    activeViewers: null,
    totalVisits: null,
    todayVisits: null,
    loading: true,
  };

  const emit = (patch: Partial<VisitorStatsState>) => {
    if (disposed) return;
    state = { ...state, ...patch };
    onChange(state);
  };

  void testConnection();
  void recordVisitOncePerLoad(sessionId, deviceType);

  // Presence heartbeat for current active viewers
  const presenceRef = doc(db, 'active_viewers', sessionId);
  let hasCreatedPresence = false;

  const sendHeartbeat = async () => {
    if (disposed) return;
    try {
      if (hasCreatedPresence) {
        await updateDoc(presenceRef, {
          deviceType,
          lastSeen: serverTimestamp(),
        });
        return;
      }
      const existingSnap = await getDoc(presenceRef);
      if (existingSnap.exists() && existingSnap.data()?.status === 'online') {
        await updateDoc(presenceRef, {
          deviceType,
          lastSeen: serverTimestamp(),
        });
      } else {
        if (existingSnap.exists()) {
          await deleteDoc(presenceRef).catch(() => undefined);
        }
        await setDoc(presenceRef, {
          sessionId,
          status: 'online',
          deviceType,
          enteredAt: serverTimestamp(),
          lastSeen: serverTimestamp(),
        });
      }
      hasCreatedPresence = true;
    } catch {
      hasCreatedPresence = false;
      try {
        await deleteDoc(presenceRef).catch(() => undefined);
        await setDoc(presenceRef, {
          sessionId,
          status: 'online',
          deviceType,
          enteredAt: serverTimestamp(),
          lastSeen: serverTimestamp(),
        });
        hasCreatedPresence = true;
      } catch (error) {
        try {
          handleFirestoreError(error, OperationType.WRITE, `active_viewers/${sessionId}`);
        } catch {
          // Non-fatal: keep 3D map responsive if offline/blocked
        }
      }
    }
  };

  void sendHeartbeat();
  const heartbeatTimer = window.setInterval(() => {
    void sendHeartbeat();
  }, HEARTBEAT_INTERVAL_MS);

  const removePresence = () => {
    void deleteDoc(presenceRef).catch(() => undefined);
  };
  window.addEventListener('pagehide', removePresence);

  // Subscribe to aggregate total visits
  const unsubTotal = onSnapshot(
    doc(db, 'map_stats', 'campus_map'),
    (snap) => {
      const val = snap.data()?.totalVisits;
      emit({
        totalVisits: typeof val === 'number' ? val : 1,
        loading: false,
      });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, 'map_stats/campus_map');
      } catch {
        emit({ loading: false });
      }
    },
  );

  // Subscribe to today's Thailand visits
  const unsubToday = onSnapshot(
    doc(db, 'map_stats', dayDocId),
    (snap) => {
      const val = snap.data()?.totalVisits;
      emit({
        todayVisits: typeof val === 'number' ? val : 0,
      });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, `map_stats/${dayDocId}`);
      } catch {
        // Non-fatal
      }
    },
  );

  // Subscribe to active viewers matching rules query (status == 'online', limit <= 500)
  let activeLastSeenDocs: Array<{ id: string; lastSeenMs: number }> = [];
  let serverClockOffsetMs = 0;

  const recomputeActiveCount = () => {
    const estimatedServerNowMs = Date.now() + serverClockOffsetMs;
    const cutoff = estimatedServerNowMs - ACTIVE_TTL_MS;
    let count = 0;
    let includesSelf = false;
    for (let i = 0; i < activeLastSeenDocs.length; i++) {
      const entry = activeLastSeenDocs[i];
      if (entry.lastSeenMs >= cutoff) {
        count += 1;
        if (entry.id === sessionId) includesSelf = true;
      }
    }
    if (!includesSelf) count += 1;
    emit({
      activeViewers: Math.max(1, count),
      loading: false,
    });
  };

  const activeQuery = query(
    collection(db, 'active_viewers'),
    where('status', '==', 'online'),
    limit(500),
  );

  const unsubActive = onSnapshot(
    activeQuery,
    (snap) => {
      const nowMs = Date.now();
      activeLastSeenDocs = snap.docs.map((d) => {
        const ts = d.data()?.lastSeen;
        const ms = ts instanceof Timestamp ? ts.toMillis() : nowMs + serverClockOffsetMs;
        if (d.id === sessionId && ts instanceof Timestamp) {
          serverClockOffsetMs = ms - nowMs;
        }
        return { id: d.id, lastSeenMs: ms };
      });
      recomputeActiveCount();
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'active_viewers');
      } catch {
        emit({ activeViewers: state.activeViewers ?? 1, loading: false });
      }
    },
  );

  const activeSweepTimer = window.setInterval(() => {
    recomputeActiveCount();
  }, 15_000);

  return () => {
    disposed = true;
    window.clearInterval(heartbeatTimer);
    window.clearInterval(activeSweepTimer);
    window.removeEventListener('pagehide', removePresence);
    unsubTotal();
    unsubToday();
    unsubActive();
    removePresence();
  };
}
