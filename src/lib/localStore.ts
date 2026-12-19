import {
  AiCoachSummary,
  Category,
  CustomWorkout,
  Exercise,
  Gym,
  LIMITS,
  ScheduledWorkout,
  SessionExerciseSnapshot,
  UserProfile,
  WorkoutSession,
} from '../types';
import {
  STARTER_CATEGORIES,
  STARTER_EXERCISES,
  STARTER_GYMS,
  STARTER_WORKOUTS,
} from './starterData';

const STORAGE_KEY = 'mintrig_local_data_v1';
const LOCAL_OWNER = 'local';

export interface LocalDatabase {
  version: number;
  profile: UserProfile;
  gyms: Gym[];
  categories: Category[];
  exercises: Exercise[];
  workouts: CustomWorkout[];
  scheduled: ScheduledWorkout[];
  sessions: WorkoutSession[];
}

function clampStr(val: string | undefined | null, max: number): string {
  return (val ?? '').trim().slice(0, max);
}

function clampUrl(val: string | undefined | null, max: number): string {
  const trimmed = (val ?? '').trim().slice(0, max);
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`.slice(0, max);
}

function clampInt(val: number, min: number, max: number, fallback: number): number {
  const n = Math.round(Number(val));
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

export function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const ts = Date.now().toString(36);
  return `${prefix}-${ts}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function createStarterDatabase(): LocalDatabase {
  const nowIso = new Date().toISOString();
  return {
    version: 1,
    profile: {
      ownerId: LOCAL_OWNER,
      displayName: 'Aerial Athlete',
      starterSeeded: true,
      soundEnabled: true,
      hapticEnabled: true,
      defaultRestSec: 45,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    gyms: STARTER_GYMS.map((g) => ({
      ...g,
      ownerId: LOCAL_OWNER,
      createdAt: nowIso,
      updatedAt: nowIso,
    })),
    categories: STARTER_CATEGORIES.map((c) => ({
      ...c,
      ownerId: LOCAL_OWNER,
      createdAt: nowIso,
      updatedAt: nowIso,
    })),
    exercises: STARTER_EXERCISES.map((ex) => ({
      ...ex,
      ownerId: LOCAL_OWNER,
      createdAt: nowIso,
      updatedAt: nowIso,
    })),
    workouts: STARTER_WORKOUTS.map((wo) => ({
      ...wo,
      ownerId: LOCAL_OWNER,
      createdAt: nowIso,
      updatedAt: nowIso,
    })),
    scheduled: [],
    sessions: [],
  };
}

export function loadLocalDatabase(): LocalDatabase {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seeded = createStarterDatabase();
      saveLocalDatabase(seeded);
      return seeded;
    }
    const parsed = JSON.parse(raw) as Partial<LocalDatabase>;
    if (!parsed || typeof parsed !== 'object') {
      const seeded = createStarterDatabase();
      saveLocalDatabase(seeded);
      return seeded;
    }
    const base = createStarterDatabase();
    const legacyNames: Record<string, { old: string; next: string }> = {
      'gym-member': { old: 'Member Gym', next: 'Gym 1' },
      'gym-office-1': { old: 'Office Gym 1', next: 'Gym 2' },
      'gym-office-2': { old: 'Office Gym 2', next: 'Gym 3' },
      'gym-office-3': { old: 'Office Gym 3', next: 'Gym 4' },
      'gym-office-4': { old: 'Office Gym 4', next: 'Gym 5' },
    };
    let migrated = false;
    const rawGyms = Array.isArray(parsed.gyms) ? parsed.gyms : base.gyms;
    const gyms = rawGyms.map((g) => {
      const rule = legacyNames[g.id];
      if (rule && g.name === rule.old) {
        migrated = true;
        return { ...g, name: rule.next };
      }
      return g;
    });
    const rawScheduled = Array.isArray(parsed.scheduled) ? parsed.scheduled : [];
    const scheduled = rawScheduled.map((s) => {
      const rule = legacyNames[s.gymId];
      if (rule && s.gymNameSnapshot === rule.old) {
        migrated = true;
        return { ...s, gymNameSnapshot: rule.next };
      }
      return s;
    });
    const nextDb: LocalDatabase = {
      version: 1,
      profile: {
        ...base.profile,
        ...(parsed.profile || {}),
        ownerId: LOCAL_OWNER,
      },
      gyms,
      categories: Array.isArray(parsed.categories) ? parsed.categories : base.categories,
      exercises: Array.isArray(parsed.exercises) ? parsed.exercises : base.exercises,
      workouts: Array.isArray(parsed.workouts) ? parsed.workouts : base.workouts,
      scheduled,
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
    };
    if (migrated) saveLocalDatabase(nextDb);
    return nextDb;
  } catch {
    return createStarterDatabase();
  }
}

export function saveLocalDatabase(db: LocalDatabase): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch (err) {
    console.error('Could not persist MintRig data to localStorage:', err);
  }
}

export function exportDatabaseJson(db: LocalDatabase): string {
  return JSON.stringify(
    {
      ...db,
      exportedAt: new Date().toISOString(),
      app: 'MintRig',
    },
    null,
    2
  );
}

export function parseBackupJson(rawText: string): LocalDatabase {
  const parsed = JSON.parse(rawText) as Partial<LocalDatabase>;
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Backup file is not valid JSON.');
  }
  if (!Array.isArray(parsed.gyms) || !Array.isArray(parsed.categories) || !Array.isArray(parsed.exercises)) {
    throw new Error('Backup file is missing MintRig gyms, categories, or exercises.');
  }
  const base = createStarterDatabase();
  return {
    version: 1,
    profile: {
      ...base.profile,
      ...(parsed.profile || {}),
      ownerId: LOCAL_OWNER,
      updatedAt: new Date().toISOString(),
    },
    gyms: parsed.gyms,
    categories: parsed.categories,
    exercises: parsed.exercises,
    workouts: Array.isArray(parsed.workouts) ? parsed.workouts : [],
    scheduled: Array.isArray(parsed.scheduled) ? parsed.scheduled : [],
    sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
  };
}

export function buildGymRecord(
  input: Omit<Gym, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Gym {
  const nowIso = new Date().toISOString();
  return {
    id: existingId || makeId('gym'),
    ownerId: LOCAL_OWNER,
    name: clampStr(input.name, LIMITS.gymName) || 'New Gym',
    gymType: input.gymType === 'member' ? 'member' : 'office',
    equipmentNote: clampStr(input.equipmentNote, LIMITS.gymEquipmentNote),
    sortOrder: clampInt(input.sortOrder, 0, 100, 0),
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export function buildCategoryRecord(
  input: Omit<Category, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Category {
  const nowIso = new Date().toISOString();
  return {
    id: existingId || makeId('cat'),
    ownerId: LOCAL_OWNER,
    name: clampStr(input.name, LIMITS.categoryName) || 'Category',
    sortOrder: clampInt(input.sortOrder, 0, 100, 10),
    isCore: Boolean(input.isCore),
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export function buildExerciseRecord(
  input: Omit<Exercise, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Exercise {
  const nowIso = new Date().toISOString();
  return {
    id: existingId || makeId('ex'),
    ownerId: LOCAL_OWNER,
    name: clampStr(input.name, LIMITS.exerciseName) || 'Untitled Exercise',
    categoryId: input.categoryId,
    metricType: input.metricType === 'duration' ? 'duration' : 'reps',
    targetValue: clampInt(input.targetValue, 1, 3600, input.metricType === 'duration' ? 30 : 10),
    defaultSets: clampInt(input.defaultSets, 1, 20, 3),
    defaultRestSec: clampInt(input.defaultRestSec, 0, 600, 45),
    gymIds: Array.from(new Set(input.gymIds)).slice(0, LIMITS.maxGymsPerExercise),
    referenceUrl: clampUrl(input.referenceUrl, LIMITS.referenceUrl),
    referenceLabel: clampStr(input.referenceLabel, LIMITS.referenceLabel),
    notes: clampStr(input.notes, LIMITS.exerciseNotes),
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export function buildWorkoutRecord(
  input: Omit<CustomWorkout, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): CustomWorkout {
  const nowIso = new Date().toISOString();
  return {
    id: existingId || makeId('wo'),
    ownerId: LOCAL_OWNER,
    name: clampStr(input.name, LIMITS.workoutName) || 'Custom Workout',
    description: clampStr(input.description, LIMITS.workoutDescription),
    exerciseIds: input.exerciseIds.slice(0, LIMITS.maxExercisesPerWorkout),
    preferredGymId: clampStr(input.preferredGymId, 128),
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export function buildScheduledRecord(
  input: Omit<ScheduledWorkout, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): ScheduledWorkout {
  const nowIso = new Date().toISOString();
  return {
    id: existingId || makeId('sched'),
    ownerId: LOCAL_OWNER,
    title: clampStr(input.title, LIMITS.scheduleTitle) || 'Aerial Prep Workout',
    dateIso: input.dateIso,
    startTime: input.startTime,
    durationMinutes: clampInt(input.durationMinutes, 5, 480, 45),
    gymId: clampStr(input.gymId, 128),
    gymNameSnapshot: clampStr(input.gymNameSnapshot, LIMITS.gymName),
    workoutId: clampStr(input.workoutId, 128),
    notes: clampStr(input.notes, LIMITS.scheduleNotes),
    googleEventId: '',
    googleEventUrl: clampUrl(input.googleEventUrl, LIMITS.referenceUrl),
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export function buildSessionRecord(input: {
  dateKey: string;
  completedAtIso: string;
  gymId: string;
  gymNameSnapshot: string;
  workoutName: string;
  durationMinutes: number;
  totalSetsCompleted: number;
  exercises: SessionExerciseSnapshot[];
  aiSummary?: AiCoachSummary;
}): WorkoutSession {
  const nowIso = new Date().toISOString();
  const cleanExercises: SessionExerciseSnapshot[] = input.exercises
    .slice(0, LIMITS.maxExercisesPerSession)
    .map((ex) => ({
      exerciseId: ex.exerciseId,
      name: clampStr(ex.name, LIMITS.exerciseName) || 'Exercise',
      categoryName: clampStr(ex.categoryName, LIMITS.categoryName) || 'General',
      metricType: ex.metricType === 'duration' ? 'duration' : 'reps',
      targetValue: clampInt(ex.targetValue, 1, 3600, 10),
      targetSets: clampInt(ex.targetSets, 1, 20, 3),
      setsCompleted: clampInt(ex.setsCompleted, 0, 20, 0),
      note: clampStr(ex.note, LIMITS.sessionNote),
    }));

  return {
    id: makeId('sess'),
    ownerId: LOCAL_OWNER,
    dateKey: input.dateKey,
    completedAtIso: input.completedAtIso.slice(0, 40),
    gymId: clampStr(input.gymId, 128),
    gymNameSnapshot: clampStr(input.gymNameSnapshot, LIMITS.gymName) || 'Gym',
    workoutName: clampStr(input.workoutName, LIMITS.workoutName) || 'Aerial Prep',
    durationMinutes: clampInt(input.durationMinutes, 0, 600, 1),
    totalSetsCompleted: clampInt(input.totalSetsCompleted, 0, 200, 0),
    exercises: cleanExercises,
    status: 'completed',
    ...(input.aiSummary ? { aiSummary: sanitizeSummary(input.aiSummary) } : {}),
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export function sanitizeSummary(summary: AiCoachSummary): AiCoachSummary {
  return {
    summaryTitle: clampStr(summary.summaryTitle, 120) || 'Workout complete',
    recap: clampStr(summary.recap, 800),
    highlights: (summary.highlights || []).slice(0, 8).map((h) => clampStr(h, 200)).filter(Boolean),
    nextTip: clampStr(summary.nextTip, 400),
    hypeMessage: clampStr(summary.hypeMessage, 600),
  };
}
