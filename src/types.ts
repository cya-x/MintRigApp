export type MetricType = 'reps' | 'duration';
export type GymType = 'member' | 'office';
export type AppTab = 'workout' | 'library' | 'calendar' | 'tracker' | 'gyms';

export interface UserProfile {
  ownerId: string;
  displayName: string;
  starterSeeded: boolean;
  soundEnabled: boolean;
  hapticEnabled: boolean;
  defaultRestSec: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Gym {
  id: string;
  ownerId: string;
  name: string;
  gymType: GymType;
  equipmentNote: string;
  sortOrder: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Category {
  id: string;
  ownerId: string;
  name: string;
  sortOrder: number;
  isCore: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Exercise {
  id: string;
  ownerId: string;
  name: string;
  categoryId: string;
  metricType: MetricType;
  targetValue: number;
  defaultSets: number;
  defaultRestSec: number;
  gymIds: string[];
  referenceUrl: string;
  referenceLabel: string;
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CustomWorkout {
  id: string;
  ownerId: string;
  name: string;
  description: string;
  exerciseIds: string[];
  preferredGymId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ScheduledWorkout {
  id: string;
  ownerId: string;
  title: string;
  dateIso: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  durationMinutes: number;
  gymId: string;
  gymNameSnapshot: string;
  workoutId: string;
  notes: string;
  googleEventId: string;
  googleEventUrl: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SessionExerciseSnapshot {
  exerciseId: string;
  name: string;
  categoryName: string;
  metricType: MetricType;
  targetValue: number;
  targetSets: number;
  setsCompleted: number;
  note: string;
}

export interface AiCoachSummary {
  summaryTitle: string;
  recap: string;
  highlights: string[];
  nextTip: string;
  hypeMessage: string;
}

export interface WorkoutSession {
  id: string;
  ownerId: string;
  dateKey: string; // YYYY-MM-DD
  completedAtIso: string;
  gymId: string;
  gymNameSnapshot: string;
  workoutName: string;
  durationMinutes: number;
  totalSetsCompleted: number;
  exercises: SessionExerciseSnapshot[];
  status: 'completed';
  aiSummary?: AiCoachSummary;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export const LIMITS = {
  displayName: 80,
  gymName: 60,
  gymEquipmentNote: 240,
  categoryName: 50,
  exerciseName: 90,
  referenceUrl: 500,
  referenceLabel: 80,
  exerciseNotes: 600,
  workoutName: 80,
  workoutDescription: 300,
  scheduleTitle: 100,
  scheduleNotes: 400,
  sessionNote: 400,
  maxGymsPerExercise: 10,
  maxExercisesPerWorkout: 30,
  maxExercisesPerSession: 30,
} as const;

export const ID_PATTERN = /^[a-zA-Z0-9_\-]+$/;
export const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
export const TIME_STR_PATTERN = /^\d{2}:\d{2}$/;
