import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ExternalLink,
  Pencil,
  Play,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  Category,
  CustomWorkout,
  Exercise,
  Gym,
  LIMITS,
  MetricType,
} from '../types';
import { formatMetricShort, isSafeHttpUrl } from '../lib/feedback';
import { ConfirmDialog } from './ConfirmDialog';

interface LibraryViewProps {
  gyms: Gym[];
  categories: Category[];
  exercises: Exercise[];
  workouts: CustomWorkout[];
  onSaveExercise: (
    data: Omit<Exercise, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => Promise<void>;
  onDeleteExercise: (exerciseId: string) => Promise<void>;
  onSaveCategory: (
    data: Omit<Category, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => Promise<void>;
  onDeleteCategory: (categoryId: string) => Promise<void>;
  onSaveWorkout: (
    data: Omit<CustomWorkout, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => Promise<void>;
  onDeleteWorkout: (workoutId: string) => Promise<void>;
  onLaunchWorkout: (workout: CustomWorkout) => void;
}

export const LibraryView: React.FC<LibraryViewProps> = ({
  gyms,
  categories,
  exercises,
  workouts,
  onSaveExercise,
  onDeleteExercise,
  onSaveCategory,
  onDeleteCategory,
  onSaveWorkout,
  onDeleteWorkout,
  onLaunchWorkout,
}) => {
  const [section, setSection] = useState<'exercises' | 'workouts'>('exercises');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [gymFilter, setGymFilter] = useState('all');

  const [showExerciseModal, setShowExerciseModal] = useState(false);
  const [editingExercise, setEditingExercise] = useState<Exercise | null>(null);

  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [catBusy, setCatBusy] = useState(false);

  const [showWorkoutModal, setShowWorkoutModal] = useState(false);
  const [editingWorkout, setEditingWorkout] = useState<CustomWorkout | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<{
    type: 'exercise' | 'workout' | 'category';
    id: string;
    name: string;
  } | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Exercise form state
  const [exName, setExName] = useState('');
  const [exCatId, setExCatId] = useState('');
  const [exMetricType, setExMetricType] = useState<MetricType>('reps');
  const [exTargetValue, setExTargetValue] = useState(10);
  const [exSets, setExSets] = useState(3);
  const [exRestSec, setExRestSec] = useState(45);
  const [exGymIds, setExGymIds] = useState<string[]>([]);
  const [exRefUrl, setExRefUrl] = useState('');
  const [exRefLabel, setExRefLabel] = useState('');
  const [exNotes, setExNotes] = useState('');

  // Workout form state
  const [woName, setWoName] = useState('');
  const [woDesc, setWoDesc] = useState('');
  const [woPreferredGym, setWoPreferredGym] = useState('');
  const [woExerciseIds, setWoExerciseIds] = useState<string[]>([]);
  const [woExSearch, setWoExSearch] = useState('');

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );
  const gymMap = useMemo(() => new Map(gyms.map((g) => [g.id, g])), [gyms]);
  const exerciseMap = useMemo(
    () => new Map(exercises.map((e) => [e.id, e])),
    [exercises]
  );

  const filteredExercises = useMemo(() => {
    const q = search.trim().toLowerCase();
    return exercises.filter((ex) => {
      if (categoryFilter !== 'all' && ex.categoryId !== categoryFilter) return false;
      if (gymFilter !== 'all' && !ex.gymIds.includes(gymFilter)) return false;
      if (q) {
        const catName = categoryMap.get(ex.categoryId)?.name.toLowerCase() ?? '';
        return (
          ex.name.toLowerCase().includes(q) ||
          ex.notes.toLowerCase().includes(q) ||
          catName.includes(q)
        );
      }
      return true;
    });
  }, [exercises, search, categoryFilter, gymFilter, categoryMap]);

  const openNewExercise = () => {
    setEditingExercise(null);
    setExName('');
    setExCatId(categories[0]?.id || '');
    setExMetricType('reps');
    setExTargetValue(10);
    setExSets(3);
    setExRestSec(45);
    setExGymIds(gyms.length > 0 ? [gyms[0].id] : []);
    setExRefUrl('');
    setExRefLabel('');
    setExNotes('');
    setFormError(null);
    setShowExerciseModal(true);
  };

  const openEditExercise = (ex: Exercise) => {
    setEditingExercise(ex);
    setExName(ex.name);
    setExCatId(ex.categoryId);
    setExMetricType(ex.metricType);
    setExTargetValue(ex.targetValue);
    setExSets(ex.defaultSets);
    setExRestSec(ex.defaultRestSec);
    setExGymIds(ex.gymIds);
    setExRefUrl(ex.referenceUrl);
    setExRefLabel(ex.referenceLabel);
    setExNotes(ex.notes);
    setFormError(null);
    setShowExerciseModal(true);
  };

  const handleExerciseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!exName.trim()) {
      setFormError('Please enter an exercise name.');
      return;
    }
    if (!exCatId) {
      setFormError('Please select a category.');
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      await onSaveExercise(
        {
          name: exName.trim(),
          categoryId: exCatId,
          metricType: exMetricType,
          targetValue: Math.max(1, Math.min(3600, Math.round(exTargetValue || 1))),
          defaultSets: Math.max(1, Math.min(20, Math.round(exSets || 1))),
          defaultRestSec: Math.max(0, Math.min(600, Math.round(exRestSec || 0))),
          gymIds: exGymIds,
          referenceUrl: exRefUrl.trim(),
          referenceLabel: exRefLabel.trim(),
          notes: exNotes.trim(),
        },
        editingExercise?.id
      );
      setShowExerciseModal(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not save exercise.');
    } finally {
      setSaving(false);
    }
  };

  const openNewWorkout = () => {
    setEditingWorkout(null);
    setWoName('');
    setWoDesc('');
    setWoPreferredGym(gyms[0]?.id || '');
    setWoExerciseIds([]);
    setWoExSearch('');
    setFormError(null);
    setShowWorkoutModal(true);
  };

  const openEditWorkout = (wo: CustomWorkout) => {
    setEditingWorkout(wo);
    setWoName(wo.name);
    setWoDesc(wo.description);
    setWoPreferredGym(wo.preferredGymId);
    setWoExerciseIds(wo.exerciseIds.filter((id) => exerciseMap.has(id)));
    setWoExSearch('');
    setFormError(null);
    setShowWorkoutModal(true);
  };

  const moveWorkoutEx = (index: number, delta: number) => {
    setWoExerciseIds((prev) => {
      const next = [...prev];
      const target = index + delta;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const toggleWorkoutEx = (exerciseId: string) => {
    setWoExerciseIds((prev) =>
      prev.includes(exerciseId)
        ? prev.filter((id) => id !== exerciseId)
        : prev.length < LIMITS.maxExercisesPerWorkout
          ? [...prev, exerciseId]
          : prev
    );
  };

  const handleWorkoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!woName.trim()) {
      setFormError('Please name your workout.');
      return;
    }
    if (woExerciseIds.length === 0) {
      setFormError('Pick at least one exercise for this workout.');
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      await onSaveWorkout(
        {
          name: woName.trim(),
          description: woDesc.trim(),
          exerciseIds: woExerciseIds,
          preferredGymId: woPreferredGym,
        },
        editingWorkout?.id
      );
      setShowWorkoutModal(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not save workout.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCategoryName.trim()) return;
    setCatBusy(true);
    try {
      await onSaveCategory({
        name: newCategoryName.trim(),
        sortOrder: categories.length,
        isCore: false,
      });
      setNewCategoryName('');
    } finally {
      setCatBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleteBusy(true);
    try {
      if (deleteTarget.type === 'exercise') await onDeleteExercise(deleteTarget.id);
      if (deleteTarget.type === 'workout') await onDeleteWorkout(deleteTarget.id);
      if (deleteTarget.type === 'category') await onDeleteCategory(deleteTarget.id);
      setDeleteTarget(null);
    } finally {
      setDeleteBusy(false);
    }
  };

  const workoutPickerList = useMemo(() => {
    const q = woExSearch.trim().toLowerCase();
    return exercises.filter((ex) => {
      if (!q) return true;
      const cat = categoryMap.get(ex.categoryId)?.name.toLowerCase() ?? '';
      return ex.name.toLowerCase().includes(q) || cat.includes(q);
    });
  }, [exercises, woExSearch, categoryMap]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#10261E]">
            Exercise library
          </h1>
          <p className="text-sm text-[#48665A]">
            {exercises.length} drills · {categories.length} categories · {workouts.length} custom workouts
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowCategoryModal(true)}
            className="min-h-[44px] px-4 rounded-xl bg-[#E8F3EE] text-[#10261E] text-sm font-medium hover:bg-[#DCEAE2] transition-colors cursor-pointer whitespace-nowrap"
          >
            Categories
          </button>
          <button
            type="button"
            onClick={section === 'exercises' ? openNewExercise : openNewWorkout}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl bg-[#10996D] text-white text-sm font-semibold hover:bg-[#0B7A56] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            {section === 'exercises' ? 'Add exercise' : 'New workout'}
          </button>
        </div>
      </div>

      {/* Section segmented control */}
      <div className="inline-flex p-1 bg-[#E8F3EE] rounded-2xl">
        <button
          type="button"
          onClick={() => setSection('exercises')}
          className={`min-h-[40px] px-4 rounded-xl text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
            section === 'exercises'
              ? 'bg-white text-[#10261E] shadow-xs'
              : 'text-[#48665A] hover:text-[#10261E]'
          }`}
        >
          Exercises ({exercises.length})
        </button>
        <button
          type="button"
          onClick={() => setSection('workouts')}
          className={`min-h-[40px] px-4 rounded-xl text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
            section === 'workouts'
              ? 'bg-white text-[#10261E] shadow-xs'
              : 'text-[#48665A] hover:text-[#10261E]'
          }`}
        >
          Custom workouts ({workouts.length})
        </button>
      </div>

      {section === 'exercises' ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-6 relative">
              <Search className="w-4 h-4 text-[#48665A] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search drills or cues..."
                className="w-full min-h-[44px] pl-10 pr-4 rounded-xl bg-white border border-[#CFE2D8] text-sm text-[#10261E] placeholder:text-[#48665A]/70 focus:border-[#10996D] focus:outline-none"
              />
            </div>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Filter by category"
              className="sm:col-span-3 min-h-[44px] px-3 rounded-xl bg-white border border-[#CFE2D8] text-sm text-[#10261E] focus:border-[#10996D] focus:outline-none"
            >
              <option value="all">All categories</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
            <select
              value={gymFilter}
              onChange={(e) => setGymFilter(e.target.value)}
              aria-label="Filter by gym"
              className="sm:col-span-3 min-h-[44px] px-3 rounded-xl bg-white border border-[#CFE2D8] text-sm text-[#10261E] focus:border-[#10996D] focus:outline-none"
            >
              <option value="all">All gyms</option>
              {gyms.map((gym) => (
                <option key={gym.id} value={gym.id}>
                  {gym.name}
                </option>
              ))}
            </select>
          </div>

          {filteredExercises.length === 0 ? (
            <div className="bg-white border border-[#CFE2D8] rounded-3xl p-8 text-center space-y-3">
              <p className="text-base font-semibold text-[#10261E]">
                {exercises.length === 0
                  ? 'Your exercise library is empty'
                  : 'No exercises match this filter'}
              </p>
              <p className="text-sm text-[#48665A] max-w-md mx-auto">
                {exercises.length === 0
                  ? 'Build your own list by adding exercises, picking a category, tagging which gyms have the right equipment, and saving reference video links.'
                  : 'Try clearing your search, or add a new exercise tagged to your gyms.'}
              </p>
              <button
                type="button"
                onClick={openNewExercise}
                className="min-h-[44px] px-5 rounded-xl bg-[#10996D] text-white text-sm font-semibold hover:bg-[#0B7A56] transition-colors cursor-pointer"
              >
                {exercises.length === 0 ? 'Add first exercise' : 'Add exercise'}
              </button>
            </div>
          ) : (
            <div className="bg-white border border-[#CFE2D8] rounded-3xl divide-y divide-[#E4EFE9] overflow-hidden">
              {filteredExercises.map((ex) => {
                const catName = categoryMap.get(ex.categoryId)?.name || 'Uncategorized';
                const gymNames = ex.gymIds
                  .map((id) => gymMap.get(id)?.name)
                  .filter(Boolean)
                  .join(', ');
                const hasLink = isSafeHttpUrl(ex.referenceUrl);

                return (
                  <div
                    key={ex.id}
                    className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#F9FCFA] transition-colors"
                  >
                    <div className="space-y-1 min-w-0">
                      <p className="text-[15px] font-semibold text-[#10261E]">{ex.name}</p>
                      <p className="text-xs text-[#48665A] flex flex-wrap items-center gap-x-1.5 gap-y-0.5 tabular-nums">
                        <span className="font-medium text-[#0B7A56]">{catName}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {ex.defaultSets} sets × {formatMetricShort(ex.metricType, ex.targetValue)}
                        </span>
                        {ex.defaultRestSec > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{ex.defaultRestSec}s rest</span>
                          </>
                        )}
                      </p>
                      <p className="text-xs text-[#48665A]">
                        {gymNames ? `Gyms: ${gymNames}` : 'No gym tagged yet'}
                      </p>
                      {ex.notes && (
                        <p className="text-xs text-[#48665A]/90 leading-relaxed pt-0.5 max-w-2xl">
                          {ex.notes}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                      {hasLink && (
                        <a
                          href={ex.referenceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-xl text-xs font-medium text-[#064E3B] bg-[#D7F2E6] hover:bg-[#C2EADA] transition-colors whitespace-nowrap"
                          title={ex.referenceLabel || 'Open reference video or source'}
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          Reference
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => openEditExercise(ex)}
                        aria-label={`Edit ${ex.name}`}
                        className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[#48665A] hover:bg-[#E8F3EE] hover:text-[#10261E] transition-colors cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setDeleteTarget({ type: 'exercise', id: ex.id, name: ex.name })
                        }
                        aria-label={`Delete ${ex.name}`}
                        className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[#48665A] hover:bg-red-50 hover:text-red-700 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {workouts.length === 0 ? (
            <div className="bg-white border border-[#CFE2D8] rounded-3xl p-8 text-center space-y-3">
              <p className="text-base font-semibold text-[#10261E]">No custom workouts yet</p>
              <p className="text-sm text-[#48665A]">
                Save your favorite ordered routines so you can jump straight into training.
              </p>
              <button
                type="button"
                onClick={openNewWorkout}
                className="min-h-[44px] px-5 rounded-xl bg-[#10996D] text-white text-sm font-semibold hover:bg-[#0B7A56] transition-colors cursor-pointer"
              >
                Create workout
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {workouts.map((wo) => {
                const resolved = wo.exerciseIds
                  .map((id) => exerciseMap.get(id))
                  .filter((e): e is Exercise => Boolean(e));
                const gymName = gymMap.get(wo.preferredGymId)?.name;

                return (
                  <div
                    key={wo.id}
                    className="bg-white border border-[#CFE2D8] rounded-3xl p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-0.5">
                          <h3 className="text-lg font-bold text-[#10261E]">{wo.name}</h3>
                          <p className="text-xs text-[#48665A] tabular-nums">
                            {resolved.length} exercises
                            {gymName ? ` · Default: ${gymName}` : ''}
                          </p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => openEditWorkout(wo)}
                            aria-label={`Edit ${wo.name}`}
                            className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-[#48665A] hover:bg-[#E8F3EE] cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setDeleteTarget({ type: 'workout', id: wo.id, name: wo.name })
                            }
                            aria-label={`Delete ${wo.name}`}
                            className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-[#48665A] hover:bg-red-50 hover:text-red-700 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {wo.description && (
                        <p className="text-sm text-[#48665A] leading-relaxed">{wo.description}</p>
                      )}

                      <ol className="pt-2 space-y-1 border-t border-[#E4EFE9]">
                        {resolved.slice(0, 6).map((ex, i) => (
                          <li
                            key={`${wo.id}-${ex.id}-${i}`}
                            className="text-xs text-[#10261E] flex items-center justify-between gap-2 tabular-nums"
                          >
                            <span className="truncate">
                              <span className="font-mono text-[#48665A] mr-2">{i + 1}.</span>
                              {ex.name}
                            </span>
                            <span className="text-[#48665A] whitespace-nowrap shrink-0">
                              {ex.defaultSets}×{formatMetricShort(ex.metricType, ex.targetValue)}
                            </span>
                          </li>
                        ))}
                        {resolved.length > 6 && (
                          <li className="text-xs text-[#48665A]">
                            +{resolved.length - 6} more exercises
                          </li>
                        )}
                      </ol>
                    </div>

                    <button
                      type="button"
                      onClick={() => onLaunchWorkout(wo)}
                      disabled={resolved.length === 0}
                      className="w-full min-h-[44px] rounded-xl bg-[#10996D] text-white text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#0B7A56] disabled:bg-[#9CCBBB] transition-colors cursor-pointer"
                    >
                      <Play className="w-4 h-4" />
                      Review & start
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Exercise Editor Modal */}
      {showExerciseModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#10261E]/40 backdrop-blur-xs sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleExerciseSubmit}
            className="w-full sm:max-w-lg max-h-[92vh] overflow-y-auto bg-white rounded-t-3xl sm:rounded-3xl border border-[#CFE2D8] p-6 space-y-5 shadow-xl"
          >
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-[#10261E]">
                {editingExercise ? 'Edit exercise' : 'New exercise'}
              </h2>
              <button
                type="button"
                onClick={() => setShowExerciseModal(false)}
                aria-label="Close modal"
                className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-[#48665A] hover:bg-[#E8F3EE] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5">
                {formError}
              </p>
            )}

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#10261E] mb-1.5">
                  Exercise name
                </label>
                <input
                  type="text"
                  value={exName}
                  onChange={(e) => setExName(e.target.value)}
                  maxLength={LIMITS.exerciseName}
                  placeholder="e.g., Hollow Body Hold"
                  required
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F5FAF7] border border-[#CFE2D8] text-sm focus:border-[#10996D] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#10261E] mb-1.5">
                    Category
                  </label>
                  <select
                    value={exCatId}
                    onChange={(e) => setExCatId(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#F5FAF7] border border-[#CFE2D8] text-sm focus:border-[#10996D] focus:bg-white focus:outline-none"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#10261E] mb-1.5">
                    Tracking type
                  </label>
                  <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#E8F3EE]">
                    <button
                      type="button"
                      onClick={() => setExMetricType('reps')}
                      className={`min-h-[36px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        exMetricType === 'reps'
                          ? 'bg-white text-[#10261E] shadow-xs'
                          : 'text-[#48665A]'
                      }`}
                    >
                      Count (reps)
                    </button>
                    <button
                      type="button"
                      onClick={() => setExMetricType('duration')}
                      className={`min-h-[36px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        exMetricType === 'duration'
                          ? 'bg-white text-[#10261E] shadow-xs'
                          : 'text-[#48665A]'
                      }`}
                    >
                      Duration (sec)
                    </button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#10261E] mb-1.5">
                    Sets
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={exSets}
                    onChange={(e) => setExSets(Number(e.target.value))}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#F5FAF7] border border-[#CFE2D8] text-sm font-mono tabular-nums focus:border-[#10996D] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#10261E] mb-1.5">
                    {exMetricType === 'duration' ? 'Seconds' : 'Reps'}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={3600}
                    value={exTargetValue}
                    onChange={(e) => setExTargetValue(Number(e.target.value))}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#F5FAF7] border border-[#CFE2D8] text-sm font-mono tabular-nums focus:border-[#10996D] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#10261E] mb-1.5">
                    Rest (sec)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={600}
                    value={exRestSec}
                    onChange={(e) => setExRestSec(Number(e.target.value))}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#F5FAF7] border border-[#CFE2D8] text-sm font-mono tabular-nums focus:border-[#10996D] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-[#10261E]">
                    Available at gyms
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setExGymIds(
                        exGymIds.length === gyms.length ? [] : gyms.map((g) => g.id)
                      )
                    }
                    className="text-xs font-medium text-[#0B7A56] hover:underline cursor-pointer"
                  >
                    {exGymIds.length === gyms.length ? 'Clear all' : 'Select all'}
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {gyms.map((gym) => {
                    const checked = exGymIds.includes(gym.id);
                    return (
                      <button
                        key={gym.id}
                        type="button"
                        onClick={() =>
                          setExGymIds((prev) =>
                            prev.includes(gym.id)
                              ? prev.filter((id) => id !== gym.id)
                              : [...prev, gym.id]
                          )
                        }
                        className={`min-h-[44px] px-3.5 rounded-xl border text-left text-sm font-medium transition-colors cursor-pointer ${
                          checked
                            ? 'bg-[#D7F2E6] border-[#10996D] text-[#064E3B]'
                            : 'bg-[#F5FAF7] border-[#CFE2D8] text-[#48665A] hover:text-[#10261E]'
                        }`}
                      >
                        {checked ? '✓ ' : ''}
                        {gym.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#10261E] mb-1.5">
                    Reference video / source URL
                  </label>
                  <input
                    type="text"
                    value={exRefUrl}
                    onChange={(e) => setExRefUrl(e.target.value)}
                    maxLength={LIMITS.referenceUrl}
                    placeholder="https://youtube.com/..."
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F5FAF7] border border-[#CFE2D8] text-sm focus:border-[#10996D] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#10261E] mb-1.5">
                    Link label (optional)
                  </label>
                  <input
                    type="text"
                    value={exRefLabel}
                    onChange={(e) => setExRefLabel(e.target.value)}
                    maxLength={LIMITS.referenceLabel}
                    placeholder="e.g., Form check clip"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F5FAF7] border border-[#CFE2D8] text-sm focus:border-[#10996D] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#10261E] mb-1.5">
                  Form cues / notes
                </label>
                <textarea
                  value={exNotes}
                  onChange={(e) => setExNotes(e.target.value)}
                  maxLength={LIMITS.exerciseNotes}
                  rows={3}
                  placeholder="Optional reminders on posture, band color, or tempo..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5FAF7] border border-[#CFE2D8] text-sm focus:border-[#10996D] focus:bg-white focus:outline-none resize-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E4EFE9]">
              <button
                type="button"
                onClick={() => setShowExerciseModal(false)}
                className="min-h-[44px] px-4 rounded-xl text-sm font-medium bg-[#E8F3EE] text-[#10261E] hover:bg-[#DCEAE2] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="min-h-[44px] px-5 rounded-xl text-sm font-semibold bg-[#10996D] text-white hover:bg-[#0B7A56] disabled:bg-[#75BEA5] cursor-pointer"
              >
                {saving ? 'Saving...' : editingExercise ? 'Save changes' : 'Add exercise'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Custom Workout Modal */}
      {showWorkoutModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#10261E]/40 backdrop-blur-xs sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleWorkoutSubmit}
            className="w-full sm:max-w-lg max-h-[92vh] overflow-y-auto bg-white rounded-t-3xl sm:rounded-3xl border border-[#CFE2D8] p-6 space-y-5 shadow-xl"
          >
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-[#10261E]">
                {editingWorkout ? 'Edit custom workout' : 'New custom workout'}
              </h2>
              <button
                type="button"
                onClick={() => setShowWorkoutModal(false)}
                aria-label="Close modal"
                className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-[#48665A] hover:bg-[#E8F3EE] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5">
                {formError}
              </p>
            )}

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#10261E] mb-1.5">
                  Workout name
                </label>
                <input
                  type="text"
                  value={woName}
                  onChange={(e) => setWoName(e.target.value)}
                  maxLength={LIMITS.workoutName}
                  placeholder="e.g., Lunchtime Pull & Core"
                  required
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F5FAF7] border border-[#CFE2D8] text-sm focus:border-[#10996D] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#10261E] mb-1.5">
                  Description (optional)
                </label>
                <input
                  type="text"
                  value={woDesc}
                  onChange={(e) => setWoDesc(e.target.value)}
                  maxLength={LIMITS.workoutDescription}
                  placeholder="Focus or notes for this session"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F5FAF7] border border-[#CFE2D8] text-sm focus:border-[#10996D] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#10261E] mb-1.5">
                  Default gym
                </label>
                <select
                  value={woPreferredGym}
                  onChange={(e) => setWoPreferredGym(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#F5FAF7] border border-[#CFE2D8] text-sm focus:border-[#10996D] focus:bg-white focus:outline-none"
                >
                  <option value="">Any gym</option>
                  {gyms.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </div>

              {woExerciseIds.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-[#10261E]">
                    Selected order ({woExerciseIds.length})
                  </p>
                  <div className="rounded-2xl bg-[#F5FAF7] border border-[#CFE2D8] divide-y divide-[#DCEAE2]">
                    {woExerciseIds.map((id, idx) => {
                      const ex = exerciseMap.get(id);
                      if (!ex) return null;
                      return (
                        <div
                          key={`${id}-${idx}`}
                          className="flex items-center justify-between gap-2 px-3 py-2"
                        >
                          <span className="text-sm text-[#10261E] truncate">
                            <span className="font-mono text-xs text-[#48665A] mr-2">
                              {idx + 1}.
                            </span>
                            {ex.name}
                          </span>
                          <div className="flex items-center gap-0.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => moveWorkoutEx(idx, -1)}
                              disabled={idx === 0}
                              aria-label={`Move ${ex.name} up`}
                              className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-[#48665A] hover:bg-white disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowUp className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveWorkoutEx(idx, 1)}
                              disabled={idx === woExerciseIds.length - 1}
                              aria-label={`Move ${ex.name} down`}
                              className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-[#48665A] hover:bg-white disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowDown className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleWorkoutEx(id)}
                              aria-label={`Remove ${ex.name}`}
                              className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-[#48665A] hover:text-red-700 hover:bg-red-50 cursor-pointer"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#10261E]">Add exercises</p>
                <input
                  type="text"
                  value={woExSearch}
                  onChange={(e) => setWoExSearch(e.target.value)}
                  placeholder="Filter exercises..."
                  className="w-full min-h-[40px] px-3 rounded-xl bg-[#F5FAF7] border border-[#CFE2D8] text-sm focus:border-[#10996D] focus:bg-white focus:outline-none"
                />
                <div className="max-h-48 overflow-y-auto rounded-2xl border border-[#CFE2D8] divide-y divide-[#E4EFE9]">
                  {workoutPickerList.map((ex) => {
                    const selected = woExerciseIds.includes(ex.id);
                    const cat = categoryMap.get(ex.categoryId)?.name || '';
                    return (
                      <button
                        key={ex.id}
                        type="button"
                        onClick={() => toggleWorkoutEx(ex.id)}
                        className={`w-full min-h-[44px] px-3.5 py-2 flex items-center justify-between text-left transition-colors cursor-pointer ${
                          selected ? 'bg-[#D7F2E6]/70' : 'bg-white hover:bg-[#F5FAF7]'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[#10261E] truncate">{ex.name}</p>
                          <p className="text-xs text-[#48665A]">
                            {cat} · {ex.defaultSets}×{formatMetricShort(ex.metricType, ex.targetValue)}
                          </p>
                        </div>
                        <span className="text-xs font-semibold text-[#064E3B] shrink-0 ml-2">
                          {selected ? 'Added' : '+ Add'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E4EFE9]">
              <button
                type="button"
                onClick={() => setShowWorkoutModal(false)}
                className="min-h-[44px] px-4 rounded-xl text-sm font-medium bg-[#E8F3EE] text-[#10261E] hover:bg-[#DCEAE2] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="min-h-[44px] px-5 rounded-xl text-sm font-semibold bg-[#10996D] text-white hover:bg-[#0B7A56] disabled:bg-[#75BEA5] cursor-pointer"
              >
                {saving ? 'Saving...' : editingWorkout ? 'Save changes' : 'Create workout'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Categories Modal */}
      {showCategoryModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#10261E]/40 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md bg-white border border-[#CFE2D8] rounded-3xl p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-[#10261E]">Categories</h2>
              <button
                type="button"
                onClick={() => setShowCategoryModal(false)}
                aria-label="Close categories"
                className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-[#48665A] hover:bg-[#E8F3EE] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddCategory} className="flex gap-2">
              <input
                type="text"
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                maxLength={LIMITS.categoryName}
                placeholder="Add new category..."
                className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-[#F5FAF7] border border-[#CFE2D8] text-sm focus:border-[#10996D] focus:bg-white focus:outline-none"
              />
              <button
                type="submit"
                disabled={catBusy || !newCategoryName.trim()}
                className="min-h-[44px] px-4 rounded-xl bg-[#10996D] text-white text-sm font-semibold hover:bg-[#0B7A56] disabled:bg-[#9CCBBB] cursor-pointer whitespace-nowrap"
              >
                Add
              </button>
            </form>

            <div className="divide-y divide-[#E4EFE9] max-h-72 overflow-y-auto border border-[#CFE2D8] rounded-2xl">
              {categories.map((cat) => {
                const count = exercises.filter((e) => e.categoryId === cat.id).length;
                return (
                  <div
                    key={cat.id}
                    className="px-4 py-2.5 flex items-center justify-between gap-2"
                  >
                    <div>
                      <p className="text-sm font-medium text-[#10261E]">{cat.name}</p>
                      <p className="text-xs text-[#48665A] tabular-nums">{count} exercises</p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setDeleteTarget({ type: 'category', id: cat.id, name: cat.name })
                      }
                      disabled={count > 0}
                      title={
                        count > 0
                          ? 'Move or delete exercises in this category first'
                          : `Delete ${cat.name}`
                      }
                      aria-label={`Delete ${cat.name}`}
                      className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-[#48665A] hover:bg-red-50 hover:text-red-700 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        title={`Delete "${deleteTarget?.name}"?`}
        description={
          deleteTarget?.type === 'exercise'
            ? 'This permanently removes the exercise from your library.'
            : deleteTarget?.type === 'workout'
              ? 'This removes the custom workout template. Your past completed logs stay intact.'
              : 'This removes the empty category from your library.'
        }
        confirmLabel="Delete"
        destructive
        busy={deleteBusy}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
