import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BookmarkCheck,
  BookmarkPlus,
  Building2,
  Check,
  CheckCircle2,
  Dumbbell,
  ExternalLink,
  GripVertical,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  Trophy,
  X,
} from 'lucide-react';
import {
  AiCoachSummary,
  Category,
  CustomWorkout,
  Exercise,
  Gym,
  LIMITS,
  SessionExerciseSnapshot,
  UserProfile,
  WorkoutSession,
} from '../types';
import {
  formatMetricShort,
  formatSeconds,
  getTodayKey,
  isSafeHttpUrl,
  playTimerChime,
  triggerHaptic,
} from '../lib/feedback';
import { generateStaticCoachSummary } from '../lib/coachTemplate';

type Phase = 'select_gym' | 'pick_exercises' | 'ready' | 'active' | 'summary';

interface WorkoutViewProps {
  gyms: Gym[];
  categories: Category[];
  exercises: Exercise[];
  workouts: CustomWorkout[];
  profile: UserProfile | null;
  pendingLaunchWorkout: CustomWorkout | null;
  onClearPendingLaunch: () => void;
  onCompleteWorkout: (payload: {
    dateKey: string;
    completedAtIso: string;
    gymId: string;
    gymNameSnapshot: string;
    workoutName: string;
    durationMinutes: number;
    totalSetsCompleted: number;
    exercises: SessionExerciseSnapshot[];
  }) => Promise<WorkoutSession>;
  onAttachAiSummary: (sessionId: string, summary: AiCoachSummary) => Promise<void>;
  onSaveCustomWorkout?: (
    data: Omit<CustomWorkout, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onGoToLibrary: () => void;
  onGoToGyms?: () => void;
}

interface ActiveExerciseLog {
  exercise: Exercise;
  categoryName: string;
  setsCompleted: number;
  note: string;
}

export const WorkoutView: React.FC<WorkoutViewProps> = ({
  gyms,
  categories,
  exercises,
  workouts,
  profile,
  pendingLaunchWorkout,
  onClearPendingLaunch,
  onCompleteWorkout,
  onAttachAiSummary,
  onSaveCustomWorkout,
  onGoToLibrary,
  onGoToGyms,
}) => {
  const [phase, setPhase] = useState<Phase>('select_gym');
  const [selectedGymId, setSelectedGymId] = useState<string>('');
  const [catStepIndex, setCatStepIndex] = useState(0);
  // categoryId -> selected exerciseIds (max 2)
  const [picksByCat, setPicksByCat] = useState<Record<string, string[]>>({});
  const [orderedExercises, setOrderedExercises] = useState<Exercise[]>([]);
  const [workoutTitle, setWorkoutTitle] = useState('Aerial Prep Session');
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  // Active workout state
  const [activeLogs, setActiveLogs] = useState<ActiveExerciseLog[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [sessionStartMs, setSessionStartMs] = useState<number>(Date.now());

  // Monotonic countdown timer state (for duration sets OR optional rest timer)
  const [timerMode, setTimerMode] = useState<'set' | 'rest'>('set');
  const [timerDuration, setTimerDuration] = useState(30);
  const [timerRemaining, setTimerRemaining] = useState(30);
  const [timerRunning, setTimerRunning] = useState(false);
  const timerEndMsRef = useRef<number | null>(null);

  // Summary state
  const [savedSession, setSavedSession] = useState<WorkoutSession | null>(null);
  const [savingSession, setSavingSession] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savingTemplate, setSavingTemplate] = useState(false);
  const [savedTemplateKey, setSavedTemplateKey] = useState<string | null>(null);

  const gymMap = useMemo(() => new Map(gyms.map((g) => [g.id, g])), [gyms]);
  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );
  const exerciseMap = useMemo(
    () => new Map(exercises.map((e) => [e.id, e])),
    [exercises]
  );

  // Launch custom workout sent from LibraryView
  useEffect(() => {
    if (!pendingLaunchWorkout) return;
    const resolved = pendingLaunchWorkout.exerciseIds
      .map((id) => exerciseMap.get(id))
      .filter((e): e is Exercise => Boolean(e));
    if (resolved.length > 0) {
      setSelectedGymId(pendingLaunchWorkout.preferredGymId || gyms[0]?.id || '');
      setOrderedExercises(resolved);
      setWorkoutTitle(pendingLaunchWorkout.name);
      setPhase('ready');
    }
    onClearPendingLaunch();
  }, [pendingLaunchWorkout, exerciseMap, gyms, onClearPendingLaunch]);

  const currentGym = gymMap.get(selectedGymId) || null;
  const activeCategories = useMemo(
    () =>
      categories.filter((cat) =>
        exercises.some((ex) => ex.categoryId === cat.id)
      ),
    [categories, exercises]
  );
  const currentCat = activeCategories[catStepIndex] || null;

  const compatibleInCurrentCat = useMemo(() => {
    if (!currentCat || !selectedGymId) return [];
    return exercises.filter(
      (ex) => ex.categoryId === currentCat.id && ex.gymIds.includes(selectedGymId)
    );
  }, [exercises, currentCat, selectedGymId]);

  const currentEntry = activeLogs[activeIndex] || null;
  const soundOn = profile?.soundEnabled ?? true;
  const hapticOn = profile?.hapticEnabled ?? true;

  // Reset timer when switching active exercise
  useEffect(() => {
    if (phase !== 'active' || !currentEntry) return;
    setTimerRunning(false);
    timerEndMsRef.current = null;
    if (currentEntry.exercise.metricType === 'duration') {
      setTimerMode('set');
      setTimerDuration(currentEntry.exercise.targetValue);
      setTimerRemaining(currentEntry.exercise.targetValue);
    } else {
      const rest = currentEntry.exercise.defaultRestSec || profile?.defaultRestSec || 45;
      setTimerMode('rest');
      setTimerDuration(rest);
      setTimerRemaining(rest);
    }
  }, [phase, activeIndex, currentEntry?.exercise.id]);

  // High-accuracy monotonic countdown tick
  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      if (!timerEndMsRef.current) return;
      const diffMs = timerEndMsRef.current - Date.now();
      if (diffMs <= 0) {
        timerEndMsRef.current = null;
        setTimerRunning(false);
        setTimerRemaining(0);
        playTimerChime(soundOn);
        triggerHaptic(hapticOn);
      } else {
        setTimerRemaining(Math.ceil(diffMs / 1000));
      }
    }, 200);
    return () => window.clearInterval(id);
  }, [timerRunning, soundOn, hapticOn]);

  const toggleTimer = () => {
    if (timerRunning) {
      if (timerEndMsRef.current) {
        setTimerRemaining(Math.max(0, Math.ceil((timerEndMsRef.current - Date.now()) / 1000)));
      }
      timerEndMsRef.current = null;
      setTimerRunning(false);
    } else {
      const startFrom = timerRemaining > 0 ? timerRemaining : timerDuration;
      setTimerRemaining(startFrom);
      timerEndMsRef.current = Date.now() + startFrom * 1000;
      setTimerRunning(true);
    }
  };

  const resetTimer = (nextDuration?: number, nextMode?: 'set' | 'rest') => {
    const dur = nextDuration ?? timerDuration;
    if (nextMode) setTimerMode(nextMode);
    timerEndMsRef.current = null;
    setTimerRunning(false);
    setTimerDuration(dur);
    setTimerRemaining(dur);
  };

  const adjustTimer = (deltaSec: number) => {
    const next = Math.max(5, Math.min(3600, timerRemaining + deltaSec));
    setTimerRemaining(next);
    if (!timerRunning) {
      setTimerDuration(Math.max(timerDuration, next));
    } else {
      timerEndMsRef.current = Date.now() + next * 1000;
    }
  };

  const chooseGym = (gymId: string) => {
    setSelectedGymId(gymId);
    setCatStepIndex(0);
    setPicksByCat({});
    const g = gymMap.get(gymId);
    setWorkoutTitle(g ? `${g.name} Aerial Prep` : 'Aerial Prep Session');
    setPhase('pick_exercises');
  };

  const togglePickExercise = (catId: string, exerciseId: string) => {
    setPicksByCat((prev) => {
      const current = prev[catId] || [];
      if (current.includes(exerciseId)) {
        return { ...prev, [catId]: current.filter((id) => id !== exerciseId) };
      }
      if (current.length >= 2) {
        return prev;
      }
      return { ...prev, [catId]: [...current, exerciseId] };
    });
  };

  const buildOrderedFromPicks = () => {
    const list: Exercise[] = [];
    for (const cat of activeCategories) {
      const ids = picksByCat[cat.id] || [];
      for (const id of ids) {
        const ex = exerciseMap.get(id);
        if (ex) list.push(ex);
      }
    }
    setOrderedExercises(list);
    setPhase('ready');
  };

  const totalPickedCount = useMemo(
    () => Object.values(picksByCat).reduce((sum, arr) => sum + arr.length, 0),
    [picksByCat]
  );

  const moveOrdered = (index: number, delta: number) => {
    setOrderedExercises((prev) => {
      const next = [...prev];
      const target = index + delta;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const handleDropReorder = (toIndex: number) => {
    if (dragIndex === null || dragIndex === toIndex) {
      setDragIndex(null);
      return;
    }
    setOrderedExercises((prev) => {
      const next = [...prev];
      const [moved] = next.splice(dragIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
    setDragIndex(null);
  };

  const removeOrdered = (index: number) => {
    setOrderedExercises((prev) => prev.filter((_, i) => i !== index));
  };

  const currentLineupKey = useMemo(() => {
    const ids = orderedExercises.map((e) => e.id).join(',');
    return `${workoutTitle.trim().toLowerCase()}|${ids}`;
  }, [workoutTitle, orderedExercises]);

  const alreadyInLibrary = useMemo(() => {
    if (orderedExercises.length === 0) return false;
    if (savedTemplateKey === currentLineupKey) return true;
    const ids = orderedExercises.map((e) => e.id).join(',');
    const nameLower = workoutTitle.trim().toLowerCase();
    return workouts.some(
      (wo) => wo.name.trim().toLowerCase() === nameLower && wo.exerciseIds.join(',') === ids
    );
  }, [orderedExercises, savedTemplateKey, currentLineupKey, workouts, workoutTitle]);

  const handleSaveAsCustomWorkout = async () => {
    if (!onSaveCustomWorkout || orderedExercises.length === 0 || alreadyInLibrary) return;
    setSavingTemplate(true);
    try {
      await onSaveCustomWorkout({
        name: workoutTitle.trim() || 'Custom Workout',
        description: currentGym ? `Built at ${currentGym.name}` : '',
        exerciseIds: orderedExercises.map((e) => e.id),
        preferredGymId: selectedGymId,
      });
      setSavedTemplateKey(currentLineupKey);
    } finally {
      setSavingTemplate(false);
    }
  };

  const startActiveWorkout = () => {
    if (orderedExercises.length === 0) return;
    const logs: ActiveExerciseLog[] = orderedExercises.map((ex) => ({
      exercise: ex,
      categoryName: categoryMap.get(ex.categoryId)?.name || 'General',
      setsCompleted: 0,
      note: '',
    }));
    setActiveLogs(logs);
    setActiveIndex(0);
    setSessionStartMs(Date.now());
    setSavedSession(null);
    setSaveError(null);
    setPhase('active');
  };

  const markSetComplete = () => {
    if (!currentEntry) return;
    const ex = currentEntry.exercise;
    const nextSets = Math.min(ex.defaultSets, currentEntry.setsCompleted + 1);
    setActiveLogs((prev) =>
      prev.map((item, idx) =>
        idx === activeIndex ? { ...item, setsCompleted: nextSets } : item
      )
    );
    playTimerChime(soundOn);
    triggerHaptic(hapticOn, 90);

    // Offer rest countdown automatically if more sets remain and rest is configured
    if (nextSets < ex.defaultSets && ex.defaultRestSec > 0) {
      setTimerMode('rest');
      setTimerDuration(ex.defaultRestSec);
      setTimerRemaining(ex.defaultRestSec);
      timerEndMsRef.current = Date.now() + ex.defaultRestSec * 1000;
      setTimerRunning(true);
    } else if (ex.metricType === 'duration') {
      resetTimer(ex.targetValue, 'set');
    }
  };

  const adjustSetsCompleted = (delta: number) => {
    setActiveLogs((prev) =>
      prev.map((item, idx) => {
        if (idx !== activeIndex) return item;
        const max = Math.max(item.exercise.defaultSets, item.setsCompleted + 1, 1);
        return { ...item, setsCompleted: Math.max(0, Math.min(max, item.setsCompleted + delta)) };
      })
    );
  };

  const updateCurrentNote = (val: string) => {
    setActiveLogs((prev) =>
      prev.map((item, idx) =>
        idx === activeIndex ? { ...item, note: val.slice(0, LIMITS.sessionNote) } : item
      )
    );
  };

  const finishWorkout = async () => {
    setTimerRunning(false);
    timerEndMsRef.current = null;
    setPhase('summary');
    setSavingSession(true);
    setSaveError(null);

    const durationMinutes = Math.max(1, Math.round((Date.now() - sessionStartMs) / 60000));
    const exercisesSnapshot: SessionExerciseSnapshot[] = activeLogs.map((entry) => ({
      exerciseId: entry.exercise.id,
      name: entry.exercise.name,
      categoryName: entry.categoryName,
      metricType: entry.exercise.metricType,
      targetValue: entry.exercise.targetValue,
      targetSets: entry.exercise.defaultSets,
      setsCompleted: entry.setsCompleted,
      note: entry.note.trim(),
    }));
    const totalSetsCompleted = exercisesSnapshot.reduce((s, e) => s + e.setsCompleted, 0);
    const gymNameSnapshot = currentGym?.name || 'Fitness Gym';
    const finalTitle = workoutTitle.trim() || 'Aerial Prep Session';
    const completedAtIso = new Date().toISOString();

    try {
      const created = await onCompleteWorkout({
        dateKey: getTodayKey(),
        completedAtIso,
        gymId: selectedGymId,
        gymNameSnapshot,
        workoutName: finalTitle,
        durationMinutes,
        totalSetsCompleted,
        exercises: exercisesSnapshot,
      });
      const summary = generateStaticCoachSummary({
        gymName: gymNameSnapshot,
        workoutName: finalTitle,
        durationMinutes,
        totalSetsCompleted,
        exercises: exercisesSnapshot,
        completedAtIso,
      });
      await onAttachAiSummary(created.id, summary);
      setSavedSession({ ...created, aiSummary: summary });
      setSavingSession(false);
    } catch (err) {
      setSavingSession(false);
      setSaveError(
        err instanceof Error ? err.message : 'Could not save workout. Please try again.'
      );
    }
  };

  const resetAllToHome = () => {
    setTimerRunning(false);
    timerEndMsRef.current = null;
    setPhase('select_gym');
    setSelectedGymId('');
    setPicksByCat({});
    setOrderedExercises([]);
    setActiveLogs([]);
    setSavedSession(null);
    setSaveError(null);
    setSavedTemplateKey(null);
  };

  // --- Empty state ---
  if (gyms.length === 0 || exercises.length === 0) {
    return (
      <div className="bg-white border border-[#CFE2D8] rounded-3xl p-8 text-center space-y-4">
        <h1 className="text-xl font-bold text-[#10261E]">Add your first exercises</h1>
        <p className="text-sm text-[#48665A] max-w-md mx-auto">
          Your gyms and categories are ready. Add your own exercises, tag which gyms they work in, and paste any reference video links—then come back here to train.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={onGoToLibrary}
            className="min-h-[44px] px-5 rounded-xl bg-[#10996D] text-white text-sm font-semibold hover:bg-[#0B7A56] cursor-pointer"
          >
            Open library
          </button>
          {onGoToGyms && (
            <button
              type="button"
              onClick={onGoToGyms}
              className="min-h-[44px] px-4 rounded-xl bg-[#E8F3EE] text-[#064E3B] text-sm font-semibold hover:bg-[#D7F2E6] cursor-pointer"
            >
              Rename gyms
            </button>
          )}
        </div>
      </div>
    );
  }

  // --- PHASE 1: SELECT GYM ---
  if (phase === 'select_gym') {
    return (
      <div className="space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div className="space-y-1">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#10261E]">
              Which gym are you in?
            </h1>
            <p className="text-sm text-[#48665A]">
              Pick your location and we will filter every category to equipment available there.
            </p>
          </div>
          {onGoToGyms && (
            <button
              type="button"
              onClick={onGoToGyms}
              className="text-xs font-semibold text-[#0B7A56] hover:underline self-start sm:self-auto cursor-pointer whitespace-nowrap min-h-[36px] inline-flex items-center"
            >
              Rename gyms
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {gyms.map((gym) => {
            const availCount = exercises.filter((e) => e.gymIds.includes(gym.id)).length;
            return (
              <button
                key={gym.id}
                type="button"
                onClick={() => chooseGym(gym.id)}
                className="group text-left bg-white border border-[#CFE2D8] hover:border-[#10996D] rounded-3xl p-5 space-y-3 transition-all hover:shadow-sm cursor-pointer"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="w-10 h-10 rounded-2xl bg-[#E8F3EE] group-hover:bg-[#D7F2E6] text-[#0B7A56] flex items-center justify-center transition-colors">
                    {gym.gymType === 'member' ? (
                      <Dumbbell className="w-5 h-5" />
                    ) : (
                      <Building2 className="w-5 h-5" />
                    )}
                  </div>
                  <ArrowRight className="w-4 h-4 text-[#48665A] group-hover:text-[#10996D] group-hover:translate-x-0.5 transition-all mt-1" />
                </div>
                <div className="space-y-0.5">
                  <h2 className="text-base font-bold text-[#10261E]">{gym.name}</h2>
                  <p className="text-xs text-[#0B7A56] font-medium tabular-nums">
                    {gym.gymType === 'member' ? 'Member gym' : 'Office gym'} · {availCount} drills ready
                  </p>
                </div>
                {gym.equipmentNote && (
                  <p className="text-xs text-[#48665A] leading-relaxed line-clamp-2">
                    {gym.equipmentNote}
                  </p>
                )}
              </button>
            );
          })}
        </div>

        {workouts.length > 0 && (
          <div className="space-y-3 pt-2">
            <h2 className="text-base font-bold text-[#10261E]">Or launch a custom workout</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {workouts.map((wo) => {
                const gymName = gymMap.get(wo.preferredGymId)?.name;
                return (
                  <button
                    key={wo.id}
                    type="button"
                    onClick={() => {
                      const resolved = wo.exerciseIds
                        .map((id) => exerciseMap.get(id))
                        .filter((e): e is Exercise => Boolean(e));
                      if (resolved.length === 0) return;
                      setSelectedGymId(wo.preferredGymId || gyms[0].id);
                      setOrderedExercises(resolved);
                      setWorkoutTitle(wo.name);
                      setPhase('ready');
                    }}
                    className="text-left bg-white border border-[#CFE2D8] hover:border-[#10996D] rounded-2xl p-4 flex items-center justify-between gap-4 transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#10261E] truncate">{wo.name}</p>
                      <p className="text-xs text-[#48665A] tabular-nums">
                        {wo.exerciseIds.length} exercises
                        {gymName ? ` · Default: ${gymName}` : ''}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#064E3B] bg-[#D7F2E6] px-3 min-h-[36px] rounded-xl shrink-0">
                      <Play className="w-3.5 h-3.5" />
                      Start
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  }

  // --- PHASE 2: PICK 1–2 PER CATEGORY ---
  if (phase === 'pick_exercises' && currentCat) {
    const pickedIds = picksByCat[currentCat.id] || [];
    const isLast = catStepIndex >= activeCategories.length - 1;

    return (
      <div className="space-y-6 max-w-3xl">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              if (catStepIndex === 0) setPhase('select_gym');
              else setCatStepIndex((i) => i - 1);
            }}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-3 -ml-3 rounded-xl text-sm font-medium text-[#48665A] hover:text-[#10261E] hover:bg-[#E8F3EE] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            {catStepIndex === 0 ? 'Change gym' : 'Back'}
          </button>

          <p className="text-xs font-medium text-[#48665A] tabular-nums">
            {currentGym?.name} · Category {catStepIndex + 1} of {activeCategories.length}
          </p>
        </div>

        {/* Category progress dots / jump strip */}
        <div className="flex flex-wrap gap-1.5">
          {activeCategories.map((cat, idx) => {
            const count = (picksByCat[cat.id] || []).length;
            const isActive = idx === catStepIndex;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCatStepIndex(idx)}
                className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                  isActive
                    ? 'bg-[#10996D] text-white'
                    : count > 0
                      ? 'bg-[#D7F2E6] text-[#064E3B]'
                      : 'bg-[#E8F3EE] text-[#48665A] hover:text-[#10261E]'
                }`}
              >
                {cat.name}
                {count > 0 ? ` (${count})` : ''}
              </button>
            );
          })}
        </div>

        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#10261E]">
            {currentCat.name}
          </h1>
          <p className="text-sm text-[#48665A] tabular-nums">
            Select 1 or 2 exercises available at {currentGym?.name} ({pickedIds.length}/2 selected).
          </p>
        </div>

        {compatibleInCurrentCat.length === 0 ? (
          <div className="bg-white border border-[#CFE2D8] rounded-3xl p-6 space-y-2">
            <p className="text-sm font-semibold text-[#10261E]">
              No {currentCat.name.toLowerCase()} exercises tagged for {currentGym?.name} yet.
            </p>
            <p className="text-xs text-[#48665A]">
              You can skip this category now and tag more drills in your library later.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {compatibleInCurrentCat.map((ex) => {
              const selected = pickedIds.includes(ex.id);
              const disabled = !selected && pickedIds.length >= 2;
              const hasLink = isSafeHttpUrl(ex.referenceUrl);

              return (
                <div
                  key={ex.id}
                  onClick={() => {
                    if (!disabled) togglePickExercise(currentCat.id, ex.id);
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if ((e.key === 'Enter' || e.key === ' ') && !disabled) {
                      e.preventDefault();
                      togglePickExercise(currentCat.id, ex.id);
                    }
                  }}
                  className={`rounded-3xl border p-4 sm:p-5 flex items-start justify-between gap-4 transition-all cursor-pointer ${
                    selected
                      ? 'bg-[#D7F2E6]/65 border-[#10996D]'
                      : disabled
                        ? 'bg-white/60 border-[#DCEAE2] opacity-55 cursor-not-allowed'
                        : 'bg-white border-[#CFE2D8] hover:border-[#10996D]/60'
                  }`}
                >
                  <div className="space-y-1 min-w-0">
                    <p className="text-[15px] font-bold text-[#10261E]">{ex.name}</p>
                    <p className="text-xs text-[#48665A] tabular-nums">
                      {ex.defaultSets} sets × {formatMetricShort(ex.metricType, ex.targetValue)}
                      {ex.defaultRestSec > 0 ? ` · ${ex.defaultRestSec}s rest` : ''}
                    </p>
                    {ex.notes && (
                      <p className="text-xs text-[#48665A] leading-relaxed pt-0.5">{ex.notes}</p>
                    )}
                    {hasLink && (
                      <a
                        href={ex.referenceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#0B7A56] hover:underline pt-1"
                      >
                        <ExternalLink className="w-3 h-3" />
                        {ex.referenceLabel || 'Reference link'}
                      </a>
                    )}
                  </div>

                  <div
                    className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                      selected
                        ? 'bg-[#10996D] border-[#10996D] text-white'
                        : 'bg-[#F5FAF7] border-[#CFE2D8] text-transparent'
                    }`}
                    aria-hidden="true"
                  >
                    <Check className="w-4 h-4" />
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-[#DCEAE2]">
          <p className="text-xs text-[#48665A] tabular-nums">
            Total picked so far: <strong className="text-[#10261E]">{totalPickedCount}</strong>
          </p>
          <div className="flex items-center gap-2">
            {totalPickedCount > 0 && !isLast && (
              <button
                type="button"
                onClick={buildOrderedFromPicks}
                className="min-h-[44px] px-4 rounded-xl bg-[#E8F3EE] text-[#10261E] text-sm font-medium hover:bg-[#DCEAE2] cursor-pointer whitespace-nowrap"
              >
                Review lineup ({totalPickedCount})
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (isLast) buildOrderedFromPicks();
                else setCatStepIndex((i) => i + 1);
              }}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-xl bg-[#10996D] text-white text-sm font-semibold hover:bg-[#0B7A56] cursor-pointer whitespace-nowrap"
            >
              {isLast
                ? `Review & reorder (${totalPickedCount})`
                : pickedIds.length === 0
                  ? 'Skip category'
                  : 'Next category'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // --- PHASE 3: READY & REORDER ---
  if (phase === 'ready') {
    const estimatedMins = Math.max(
      5,
      Math.round(
        orderedExercises.reduce((total, ex) => {
          const workSec = ex.metricType === 'duration' ? ex.targetValue : Math.max(25, ex.targetValue * 3);
          return total + ex.defaultSets * (workSec + Math.max(20, ex.defaultRestSec));
        }, 0) / 60
      )
    );

    return (
      <div className="space-y-6 max-w-3xl">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setPhase(activeCategories.length > 0 && totalPickedCount > 0 ? 'pick_exercises' : 'select_gym')}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-3 -ml-3 rounded-xl text-sm font-medium text-[#48665A] hover:text-[#10261E] hover:bg-[#E8F3EE] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </button>
          <span className="text-xs font-medium text-[#48665A] tabular-nums">
            {currentGym?.name || 'Gym'} · ~{estimatedMins} min
          </span>
        </div>

        <div className="space-y-3">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#10261E]">
            Ready to start?
          </h1>
          <p className="text-sm text-[#48665A]">
            Reorder your exercises using the arrows or drag handles before you begin.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div>
              <label className="block text-xs font-semibold text-[#10261E] mb-1">
                Workout title
              </label>
              <input
                type="text"
                value={workoutTitle}
                onChange={(e) => setWorkoutTitle(e.target.value)}
                maxLength={LIMITS.workoutName}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-[#CFE2D8] text-sm focus:border-[#10996D] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#10261E] mb-1">
                Gym location
              </label>
              <select
                value={selectedGymId}
                onChange={(e) => setSelectedGymId(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-white border border-[#CFE2D8] text-sm focus:border-[#10996D] focus:outline-none"
              >
                {gyms.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {orderedExercises.length === 0 ? (
          <div className="bg-white border border-[#CFE2D8] rounded-3xl p-8 text-center space-y-3">
            <p className="text-sm font-semibold text-[#10261E]">No exercises selected yet</p>
            <button
              type="button"
              onClick={() => {
                setCatStepIndex(0);
                setPhase('pick_exercises');
              }}
              className="min-h-[44px] px-5 rounded-xl bg-[#10996D] text-white text-sm font-semibold cursor-pointer"
            >
              Pick exercises
            </button>
          </div>
        ) : (
          <div className="bg-white border border-[#CFE2D8] rounded-3xl divide-y divide-[#E4EFE9] overflow-hidden">
            {orderedExercises.map((ex, idx) => {
              const catName = categoryMap.get(ex.categoryId)?.name || 'General';
              const isDragging = dragIndex === idx;
              return (
                <div
                  key={`${ex.id}-${idx}`}
                  draggable
                  onDragStart={() => setDragIndex(idx)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => handleDropReorder(idx)}
                  onDragEnd={() => setDragIndex(null)}
                  className={`p-3.5 sm:p-4 flex items-center gap-3 transition-colors ${
                    isDragging ? 'bg-[#D7F2E6]/60' : 'bg-white'
                  }`}
                >
                  <span
                    className="text-[#48665A]/60 cursor-grab active:cursor-grabbing hidden sm:flex items-center justify-center w-6 h-8 shrink-0"
                    aria-hidden="true"
                  >
                    <GripVertical className="w-4 h-4" />
                  </span>

                  <span className="font-mono text-xs font-semibold text-[#0B7A56] w-6 shrink-0 tabular-nums">
                    {idx + 1}.
                  </span>

                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-[#10261E] truncate">{ex.name}</p>
                    <p className="text-xs text-[#48665A] tabular-nums">
                      {catName} · {ex.defaultSets} sets × {formatMetricShort(ex.metricType, ex.targetValue)}
                    </p>
                  </div>

                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => moveOrdered(idx, -1)}
                      disabled={idx === 0}
                      aria-label={`Move ${ex.name} up`}
                      className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-[#48665A] hover:bg-[#E8F3EE] disabled:opacity-25 cursor-pointer"
                    >
                      <ArrowUp className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveOrdered(idx, 1)}
                      disabled={idx === orderedExercises.length - 1}
                      aria-label={`Move ${ex.name} down`}
                      className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-[#48665A] hover:bg-[#E8F3EE] disabled:opacity-25 cursor-pointer"
                    >
                      <ArrowDown className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeOrdered(idx)}
                      aria-label={`Remove ${ex.name}`}
                      className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-[#48665A] hover:bg-red-50 hover:text-red-700 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={startActiveWorkout}
            disabled={orderedExercises.length === 0}
            className="w-full min-h-[52px] rounded-2xl bg-[#10996D] text-white text-base font-bold flex items-center justify-center gap-2 hover:bg-[#0B7A56] disabled:bg-[#9CCBBB] transition-colors cursor-pointer"
          >
            <Play className="w-5 h-5" />
            Start workout
          </button>

          {onSaveCustomWorkout && orderedExercises.length > 0 && (
            <button
              type="button"
              onClick={() => void handleSaveAsCustomWorkout()}
              disabled={savingTemplate || alreadyInLibrary}
              className={`w-full min-h-[44px] rounded-2xl text-sm font-semibold flex items-center justify-center gap-2 transition-colors ${
                alreadyInLibrary
                  ? 'bg-[#D7F2E6]/70 text-[#064E3B] cursor-default'
                  : 'bg-[#E8F3EE] text-[#10261E] hover:bg-[#D7F2E6] cursor-pointer'
              }`}
            >
              {alreadyInLibrary ? (
                <>
                  <BookmarkCheck className="w-4 h-4 text-[#0B7A56]" />
                  Saved in Library → Workouts
                </>
              ) : (
                <>
                  <BookmarkPlus className="w-4 h-4" />
                  {savingTemplate ? 'Saving...' : 'Save as custom workout'}
                </>
              )}
            </button>
          )}
        </div>
      </div>
    );
  }

  // --- PHASE 4: ACTIVE EXERCISE ---
  if (phase === 'active' && currentEntry) {
    const ex = currentEntry.exercise;
    const isDuration = ex.metricType === 'duration';
    const isLast = activeIndex >= activeLogs.length - 1;
    const hasLink = isSafeHttpUrl(ex.referenceUrl);

    const ringRadius = 74;
    const ringCirc = 2 * Math.PI * ringRadius;
    const fraction = timerDuration > 0 ? Math.max(0, Math.min(1, timerRemaining / timerDuration)) : 0;
    const dashOffset = ringCirc * (1 - fraction);

    return (
      <div className="space-y-5 max-w-2xl mx-auto">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              setTimerRunning(false);
              setPhase('ready');
            }}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-3 -ml-3 rounded-xl text-sm font-medium text-[#48665A] hover:text-[#10261E] hover:bg-[#E8F3EE] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Lineup
          </button>
          <p className="text-xs font-semibold text-[#0B7A56] tabular-nums">
            Exercise {activeIndex + 1} of {activeLogs.length}
          </p>
        </div>

        {/* Thin progress track */}
        <div className="w-full h-1.5 rounded-full bg-[#DCEAE2] overflow-hidden">
          <div
            className="h-full bg-[#10996D] transition-all duration-300"
            style={{ width: `${((activeIndex + 1) / activeLogs.length) * 100}%` }}
          />
        </div>

        <div className="bg-white border border-[#CFE2D8] rounded-3xl p-5 sm:p-7 space-y-6">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-[#0B7A56]">
              {currentEntry.categoryName} · {currentGym?.name}
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#10261E]">
              {ex.name}
            </h1>
            <p className="text-sm text-[#48665A] tabular-nums">
              Target: <strong className="text-[#10261E]">{ex.defaultSets} sets</strong> ×{' '}
              <strong className="text-[#10261E]">
                {formatMetricShort(ex.metricType, ex.targetValue)}
              </strong>
              {ex.defaultRestSec > 0 ? ` · ${ex.defaultRestSec}s rest` : ''}
            </p>
            {hasLink && (
              <a
                href={ex.referenceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 min-h-[38px] px-3 mt-1 rounded-xl bg-[#D7F2E6] text-[#064E3B] text-xs font-semibold hover:bg-[#C2EADA] transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                {ex.referenceLabel || 'Open reference video / source'}
              </a>
            )}
          </div>

          {ex.notes && (
            <div className="rounded-2xl bg-[#F5FAF7] border border-[#DCEAE2] px-4 py-3 text-sm text-[#48665A] leading-relaxed">
              {ex.notes}
            </div>
          )}

          {/* Set completion tracker */}
          <div className="flex flex-wrap items-center justify-between gap-3 py-3 border-y border-[#E4EFE9]">
            <div>
              <p className="text-xs font-medium text-[#48665A]">Sets completed</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-[#10261E]">
                {currentEntry.setsCompleted} / {ex.defaultSets}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => adjustSetsCompleted(-1)}
                disabled={currentEntry.setsCompleted === 0}
                aria-label="Decrease completed sets"
                className="min-w-[44px] min-h-[44px] rounded-xl bg-[#E8F3EE] text-[#10261E] font-bold text-lg hover:bg-[#DCEAE2] disabled:opacity-35 cursor-pointer"
              >
                −
              </button>
              <button
                type="button"
                onClick={markSetComplete}
                className="min-h-[44px] px-4 rounded-xl bg-[#D7F2E6] text-[#064E3B] text-sm font-bold hover:bg-[#C2EADA] transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Check className="w-4 h-4" />
                Done set
              </button>
            </div>
          </div>

          {/* Timer block: primary for duration exercises, rest timer toggle for count exercises */}
          <div className="flex flex-col items-center gap-4 pt-1">
            {isDuration && (
              <div className="inline-flex p-1 bg-[#E8F3EE] rounded-xl">
                <button
                  type="button"
                  onClick={() => resetTimer(ex.targetValue, 'set')}
                  className={`min-h-[36px] px-4 rounded-lg text-xs font-semibold cursor-pointer ${
                    timerMode === 'set' ? 'bg-white text-[#10261E] shadow-xs' : 'text-[#48665A]'
                  }`}
                >
                  Set timer ({ex.targetValue}s)
                </button>
                <button
                  type="button"
                  onClick={() => resetTimer(ex.defaultRestSec || 45, 'rest')}
                  className={`min-h-[36px] px-4 rounded-lg text-xs font-semibold cursor-pointer ${
                    timerMode === 'rest' ? 'bg-white text-[#10261E] shadow-xs' : 'text-[#48665A]'
                  }`}
                >
                  Rest ({ex.defaultRestSec || 45}s)
                </button>
              </div>
            )}

            {!isDuration && (
              <p className="text-xs font-medium text-[#48665A]">
                Optional rest timer between sets
              </p>
            )}

            <div className="relative w-44 h-44 flex items-center justify-center">
              <svg className="w-44 h-44 -rotate-90" viewBox="0 0 180 180" aria-hidden="true">
                <circle
                  cx="90"
                  cy="90"
                  r={ringRadius}
                  fill="none"
                  stroke="#E8F3EE"
                  strokeWidth="12"
                />
                <circle
                  cx="90"
                  cy="90"
                  r={ringRadius}
                  fill="none"
                  stroke={timerMode === 'rest' ? '#48665A' : '#10996D'}
                  strokeWidth="12"
                  strokeLinecap="round"
                  strokeDasharray={ringCirc}
                  strokeDashoffset={dashOffset}
                  className="transition-all duration-200"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-mono text-4xl font-bold tabular-nums text-[#10261E]">
                  {formatSeconds(timerRemaining)}
                </span>
                <span className="text-xs font-medium text-[#48665A]">
                  {timerRemaining === 0
                    ? 'Time!'
                    : timerMode === 'rest'
                      ? 'Rest'
                      : 'Hold / work'}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => adjustTimer(-10)}
                className="min-h-[44px] px-3 rounded-xl bg-[#E8F3EE] text-xs font-mono font-semibold text-[#10261E] hover:bg-[#DCEAE2] cursor-pointer"
              >
                -10s
              </button>
              <button
                type="button"
                onClick={toggleTimer}
                className="min-h-[48px] px-6 rounded-2xl bg-[#10996D] text-white text-sm font-bold inline-flex items-center gap-2 hover:bg-[#0B7A56] transition-colors cursor-pointer min-w-[128px] justify-center"
              >
                {timerRunning ? (
                  <>
                    <Pause className="w-4 h-4" />
                    Pause
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4" />
                    {timerRemaining === 0 ? 'Restart' : 'Start'}
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => resetTimer()}
                aria-label="Reset timer"
                className="min-w-[44px] min-h-[44px] rounded-xl bg-[#E8F3EE] text-[#10261E] flex items-center justify-center hover:bg-[#DCEAE2] cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => adjustTimer(10)}
                className="min-h-[44px] px-3 rounded-xl bg-[#E8F3EE] text-xs font-mono font-semibold text-[#10261E] hover:bg-[#DCEAE2] cursor-pointer"
              >
                +10s
              </button>
            </div>
          </div>

          {/* Per-exercise notes */}
          <div className="space-y-1.5 pt-2">
            <label htmlFor="exercise-note-input" className="block text-xs font-semibold text-[#10261E]">
              How did it go? (optional note)
            </label>
            <textarea
              id="exercise-note-input"
              value={currentEntry.note}
              onChange={(e) => updateCurrentNote(e.target.value)}
              maxLength={LIMITS.sessionNote}
              rows={2}
              placeholder="e.g., Used thinner band, felt super solid on set 3!"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5FAF7] border border-[#CFE2D8] text-sm text-[#10261E] placeholder:text-[#48665A]/70 focus:border-[#10996D] focus:bg-white focus:outline-none resize-none"
            />
          </div>
        </div>

        {/* Navigation footer */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setActiveIndex((i) => Math.max(0, i - 1))}
            disabled={activeIndex === 0}
            className="min-h-[50px] px-4 rounded-2xl bg-[#E8F3EE] text-[#10261E] text-sm font-semibold disabled:opacity-35 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Previous
          </button>
          <button
            type="button"
            onClick={() => {
              if (isLast) void finishWorkout();
              else setActiveIndex((i) => i + 1);
            }}
            className="flex-1 min-h-[50px] rounded-2xl bg-[#10996D] text-white text-sm font-bold hover:bg-[#0B7A56] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            {isLast ? (
              <>
                <CheckCircle2 className="w-5 h-5" />
                Complete workout
              </>
            ) : (
              <>
                Next exercise
                <SkipForward className="w-4 h-4" />
              </>
            )}
          </button>
        </div>
      </div>
    );
  }

  // --- PHASE 5: COMPLETE & AI AERIAL COACH HYPE ---
  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      <div className="bg-white border border-[#CFE2D8] rounded-3xl p-6 sm:p-8 space-y-6">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-[#D7F2E6] text-[#064E3B] flex items-center justify-center shrink-0">
            <Trophy className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <p className="text-xs font-semibold text-[#0B7A56]">Workout logged</p>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#10261E]">
              {savedSession?.aiSummary?.summaryTitle || workoutTitle}
            </h1>
            <p className="text-xs text-[#48665A] tabular-nums">
              {currentGym?.name} · {savedSession?.durationMinutes || 1} min ·{' '}
              {savedSession?.totalSetsCompleted ??
                activeLogs.reduce((s, e) => s + e.setsCompleted, 0)}{' '}
              sets completed
            </p>
          </div>
        </div>

        {savingSession && (
          <p className="text-sm text-[#48665A] animate-pulse">Saving workout to your log...</p>
        )}

        {saveError && (
          <div className="bg-red-50 border border-red-200 rounded-2xl p-4 text-sm text-red-800 space-y-2">
            <p>{saveError}</p>
            <button
              type="button"
              onClick={() => void finishWorkout()}
              className="min-h-[40px] px-4 rounded-xl bg-red-600 text-white text-xs font-semibold cursor-pointer"
            >
              Retry save
            </button>
          </div>
        )}

        {/* Coach recap generated instantaneously offline from your exercises and notes */}

        {savedSession?.aiSummary && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-[#D7F2E6]/70 border border-[#10996D]/25 p-5 space-y-2">
              <p className="text-xs font-semibold text-[#064E3B]">Coach hype</p>
              <p className="text-[15px] font-medium text-[#064E3B] leading-relaxed">
                {savedSession.aiSummary.hypeMessage}
              </p>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#10261E]">Session recap</p>
              <p className="text-sm text-[#48665A] leading-relaxed">
                {savedSession.aiSummary.recap}
              </p>
            </div>

            {savedSession.aiSummary.highlights.length > 0 && (
              <ul className="space-y-1.5 pt-1">
                {savedSession.aiSummary.highlights.map((hl, i) => (
                  <li key={i} className="text-sm text-[#10261E] flex items-start gap-2">
                    <Check className="w-4 h-4 text-[#10996D] shrink-0 mt-0.5" />
                    <span>{hl}</span>
                  </li>
                ))}
              </ul>
            )}

            {savedSession.aiSummary.nextTip && (
              <p className="text-xs text-[#48665A] pt-3 border-t border-[#E4EFE9] leading-relaxed">
                <strong className="text-[#10261E]">Next time:</strong>{' '}
                {savedSession.aiSummary.nextTip}
              </p>
            )}
          </div>
        )}

        {/* Exercise & notes recap */}
        <div className="space-y-2 pt-3 border-t border-[#E4EFE9]">
          <p className="text-xs font-semibold text-[#10261E]">Exercises logged</p>
          <div className="divide-y divide-[#E4EFE9]">
            {activeLogs.map((entry, idx) => (
              <div key={`${entry.exercise.id}-${idx}`} className="py-2.5 space-y-0.5">
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className="font-semibold text-[#10261E]">{entry.exercise.name}</span>
                  <span className="font-mono text-xs text-[#48665A] tabular-nums shrink-0">
                    {entry.setsCompleted}/{entry.exercise.defaultSets} sets
                  </span>
                </div>
                {entry.note && (
                  <p className="text-xs text-[#48665A] italic">"{entry.note}"</p>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-2.5">
          {onSaveCustomWorkout && orderedExercises.length > 0 && (
            <button
              type="button"
              onClick={() => void handleSaveAsCustomWorkout()}
              disabled={savingTemplate || alreadyInLibrary}
              className={`w-full min-h-[44px] rounded-2xl text-sm font-semibold flex items-center justify-center gap-2 transition-colors ${
                alreadyInLibrary
                  ? 'bg-[#D7F2E6]/70 text-[#064E3B] cursor-default'
                  : 'bg-[#E8F3EE] text-[#10261E] hover:bg-[#D7F2E6] cursor-pointer'
              }`}
            >
              {alreadyInLibrary ? (
                <>
                  <BookmarkCheck className="w-4 h-4 text-[#0B7A56]" />
                  Saved in Library → Workouts
                </>
              ) : (
                <>
                  <BookmarkPlus className="w-4 h-4" />
                  {savingTemplate ? 'Saving...' : 'Save as custom workout'}
                </>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={resetAllToHome}
            className="w-full min-h-[48px] rounded-2xl bg-[#10996D] text-white text-sm font-bold hover:bg-[#0B7A56] transition-colors cursor-pointer"
          >
            Back to workouts
          </button>
        </div>
      </div>
    </div>
  );
};
