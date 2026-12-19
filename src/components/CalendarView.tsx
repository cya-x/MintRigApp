import React, { useMemo, useState } from 'react';
import {
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Pencil,
  Trash2,
  X,
} from 'lucide-react';
import {
  CustomWorkout,
  Exercise,
  Gym,
  LIMITS,
  ScheduledWorkout,
} from '../types';
import {
  buildGoogleCalendarUrl,
  CalendarInviteInput,
  downloadIcsInvite,
} from '../lib/calendarExport';
import { formatDateReadable, getTodayKey } from '../lib/feedback';
import { ConfirmDialog } from './ConfirmDialog';

interface CalendarViewProps {
  gyms: Gym[];
  workouts: CustomWorkout[];
  exercises: Exercise[];
  scheduled: ScheduledWorkout[];
  onSaveScheduled: (
    data: Omit<ScheduledWorkout, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => Promise<ScheduledWorkout>;
  onDeleteScheduled: (scheduleId: string) => Promise<void>;
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export const CalendarView: React.FC<CalendarViewProps> = ({
  gyms,
  workouts,
  exercises,
  scheduled,
  onSaveScheduled,
  onDeleteScheduled,
}) => {
  const today = getTodayKey();
  const [cursor, setCursor] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [selectedDate, setSelectedDate] = useState(today);

  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<ScheduledWorkout | null>(null);
  const [title, setTitle] = useState('');
  const [dateIso, setDateIso] = useState(today);
  const [startTime, setStartTime] = useState('12:30');
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [gymId, setGymId] = useState('');
  const [workoutId, setWorkoutId] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [lastSaved, setLastSaved] = useState<ScheduledWorkout | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ScheduledWorkout | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const gymMap = useMemo(() => new Map(gyms.map((g) => [g.id, g])), [gyms]);
  const workoutMap = useMemo(() => new Map(workouts.map((w) => [w.id, w])), [workouts]);
  const exerciseMap = useMemo(() => new Map(exercises.map((e) => [e.id, e])), [exercises]);

  const monthDays = useMemo(() => {
    const year = cursor.getFullYear();
    const month = cursor.getMonth();
    const firstDay = new Date(year, month, 1);
    const startWeekday = (firstDay.getDay() + 6) % 7; // Mon = 0
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: Array<{ dateKey: string | null; dayNum: number | null }> = [];
    for (let i = 0; i < startWeekday; i++) cells.push({ dateKey: null, dayNum: null });
    for (let d = 1; d <= daysInMonth; d++) {
      const key = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ dateKey: key, dayNum: d });
    }
    return cells;
  }, [cursor]);

  const scheduledByDate = useMemo(() => {
    const map = new Map<string, ScheduledWorkout[]>();
    for (const s of scheduled) {
      const list = map.get(s.dateIso) || [];
      list.push(s);
      map.set(s.dateIso, list);
    }
    return map;
  }, [scheduled]);

  const buildDescription = (targetWorkoutId: string, targetNotes: string) => {
    const parts: string[] = ['Scheduled via MintRig (Aerial prep in regular fitness gyms)'];
    const wo = workoutMap.get(targetWorkoutId);
    if (wo) {
      parts.push(`Workout: ${wo.name}`);
      const names = wo.exerciseIds
        .map((id) => exerciseMap.get(id)?.name)
        .filter(Boolean);
      if (names.length > 0) {
        parts.push(`Exercises: ${names.join(', ')}`);
      }
    }
    if (targetNotes.trim()) parts.push(`Notes: ${targetNotes.trim()}`);
    return parts.join('\n');
  };

  const toInvite = (item: {
    title: string;
    dateIso: string;
    startTime: string;
    durationMinutes: number;
    gymName: string;
    workoutId: string;
    notes: string;
  }): CalendarInviteInput => ({
    title: item.title.trim() || 'Aerial Prep Workout',
    dateIso: item.dateIso,
    startTime: item.startTime,
    durationMinutes: Math.max(5, Math.min(480, Math.round(item.durationMinutes || 45))),
    location: item.gymName,
    description: buildDescription(item.workoutId, item.notes),
  });

  const openNewSchedule = (dateKey?: string) => {
    setEditing(null);
    setTitle('Aerial Prep Workout');
    setDateIso(dateKey || selectedDate || today);
    setStartTime('12:30');
    setDurationMinutes(45);
    setGymId(gyms[0]?.id || '');
    setWorkoutId('');
    setNotes('');
    setFormError(null);
    setShowModal(true);
  };

  const openEditSchedule = (item: ScheduledWorkout) => {
    setEditing(item);
    setTitle(item.title);
    setDateIso(item.dateIso);
    setStartTime(item.startTime);
    setDurationMinutes(item.durationMinutes);
    setGymId(item.gymId);
    setWorkoutId(item.workoutId);
    setNotes(item.notes);
    setFormError(null);
    setShowModal(true);
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setFormError('Please enter a title.');
      return;
    }

    setSaving(true);
    setFormError(null);
    const gymName = gymMap.get(gymId)?.name || '';
    const clampedDuration = Math.max(5, Math.min(480, Math.round(durationMinutes || 45)));
    const invite = toInvite({
      title,
      dateIso,
      startTime,
      durationMinutes: clampedDuration,
      gymName,
      workoutId,
      notes,
    });
    const gcalUrl = buildGoogleCalendarUrl(invite);

    try {
      const saved = await onSaveScheduled(
        {
          title: title.trim(),
          dateIso,
          startTime,
          durationMinutes: clampedDuration,
          gymId,
          gymNameSnapshot: gymName,
          workoutId,
          notes: notes.trim(),
          googleEventId: '',
          googleEventUrl: gcalUrl,
        },
        editing?.id
      );

      setSelectedDate(dateIso);
      setLastSaved(saved);
      setShowModal(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not save workout.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleteBusy(true);
    try {
      await onDeleteScheduled(deleteTarget.id);
      if (lastSaved?.id === deleteTarget.id) setLastSaved(null);
      setDeleteTarget(null);
    } finally {
      setDeleteBusy(false);
    }
  };

  const selectedDayItems = scheduledByDate.get(selectedDate) || [];
  const upcomingCount = scheduled.filter((s) => s.dateIso >= today).length;

  const modalInvite = toInvite({
    title,
    dateIso,
    startTime,
    durationMinutes,
    gymName: gymMap.get(gymId)?.name || '',
    workoutId,
    notes,
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#10261E]">
            Calendar
          </h1>
          <p className="text-sm text-[#48665A]">
            {upcomingCount} upcoming {upcomingCount === 1 ? 'workout' : 'workouts'} · Saved locally
            with one-tap Google Calendar links and .ics files.
          </p>
        </div>

        <button
          type="button"
          onClick={() => openNewSchedule(selectedDate)}
          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl bg-[#10996D] text-white text-sm font-semibold hover:bg-[#0B7A56] transition-colors cursor-pointer whitespace-nowrap self-start sm:self-auto"
        >
          <CalendarPlus className="w-4 h-4" />
          Schedule workout
        </button>
      </div>

      {lastSaved && (
        <div className="bg-[#D7F2E6]/60 border border-[#10996D]/30 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5 min-w-0">
            <p className="text-sm font-semibold text-[#064E3B] truncate">
              Saved “{lastSaved.title}” for {formatDateReadable(lastSaved.dateIso)} at{' '}
              {lastSaved.startTime}
            </p>
            <p className="text-xs text-[#0B7A56]">
              Send it to Google Calendar or download an .ics invite (no account needed).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <a
              href={buildGoogleCalendarUrl(
                toInvite({
                  title: lastSaved.title,
                  dateIso: lastSaved.dateIso,
                  startTime: lastSaved.startTime,
                  durationMinutes: lastSaved.durationMinutes,
                  gymName: lastSaved.gymNameSnapshot || gymMap.get(lastSaved.gymId)?.name || '',
                  workoutId: lastSaved.workoutId,
                  notes: lastSaved.notes,
                })
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl bg-[#10996D] text-white text-xs font-semibold hover:bg-[#0B7A56] transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Add to Google Calendar
            </a>
            <button
              type="button"
              onClick={() =>
                downloadIcsInvite(
                  toInvite({
                    title: lastSaved.title,
                    dateIso: lastSaved.dateIso,
                    startTime: lastSaved.startTime,
                    durationMinutes: lastSaved.durationMinutes,
                    gymName:
                      lastSaved.gymNameSnapshot || gymMap.get(lastSaved.gymId)?.name || '',
                    workoutId: lastSaved.workoutId,
                    notes: lastSaved.notes,
                  }),
                  lastSaved.id
                )
              }
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl bg-white border border-[#CFE2D8] text-[#10261E] text-xs font-semibold hover:bg-[#F5FAF7] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              .ics
            </button>
            <button
              type="button"
              onClick={() => setLastSaved(null)}
              aria-label="Dismiss notice"
              className="min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center text-[#064E3B] hover:bg-[#D7F2E6] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Month Grid */}
        <div className="lg:col-span-7 bg-white border border-[#CFE2D8] rounded-3xl p-4 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#10261E]">
              {cursor.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
            </h2>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() =>
                  setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))
                }
                aria-label="Previous month"
                className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-[#48665A] hover:bg-[#E8F3EE] cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() =>
                  setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))
                }
                aria-label="Next month"
                className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-[#48665A] hover:bg-[#E8F3EE] cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center">
            {WEEKDAYS.map((day) => (
              <div key={day} className="text-[11px] font-semibold text-[#48665A] py-1">
                {day}
              </div>
            ))}
            {monthDays.map((cell, idx) => {
              if (!cell.dateKey) return <div key={`empty-${idx}`} />;
              const count = (scheduledByDate.get(cell.dateKey) || []).length;
              const isSelected = cell.dateKey === selectedDate;
              const isToday = cell.dateKey === today;

              return (
                <button
                  key={cell.dateKey}
                  type="button"
                  onClick={() => setSelectedDate(cell.dateKey!)}
                  className={`min-h-[46px] rounded-2xl flex flex-col items-center justify-center gap-0.5 text-sm font-mono tabular-nums transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#10996D] text-white font-bold'
                      : isToday
                        ? 'bg-[#D7F2E6] text-[#064E3B] font-bold'
                        : 'text-[#10261E] hover:bg-[#F5FAF7]'
                  }`}
                >
                  <span>{cell.dayNum}</span>
                  {count > 0 && (
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        isSelected ? 'bg-white' : 'bg-[#10996D]'
                      }`}
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </div>
          <p className="text-[11px] text-[#48665A] pt-1">
            Tap any day to view or schedule a workout. Mint markers indicate scheduled sessions.
          </p>
        </div>

        {/* Selected day agenda */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white border border-[#CFE2D8] rounded-3xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-[#10261E]">
                {formatDateReadable(selectedDate)}
              </h2>
              <button
                type="button"
                onClick={() => openNewSchedule(selectedDate)}
                className="min-h-[38px] px-3 rounded-xl bg-[#E8F3EE] text-[#064E3B] text-xs font-semibold hover:bg-[#DCEAE2] cursor-pointer"
              >
                + Add
              </button>
            </div>

            {selectedDayItems.length === 0 ? (
              <p className="text-sm text-[#48665A] py-4">
                Nothing scheduled for this day yet.
              </p>
            ) : (
              <div className="divide-y divide-[#E4EFE9]">
                {selectedDayItems.map((item) => {
                  const invite = toInvite({
                    title: item.title,
                    dateIso: item.dateIso,
                    startTime: item.startTime,
                    durationMinutes: item.durationMinutes,
                    gymName: item.gymNameSnapshot || gymMap.get(item.gymId)?.name || '',
                    workoutId: item.workoutId,
                    notes: item.notes,
                  });
                  const gcalUrl = buildGoogleCalendarUrl(invite);

                  return (
                    <div key={item.id} className="py-3.5 first:pt-0 last:pb-0 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-[#10261E]">{item.title}</p>
                          <p className="text-xs text-[#48665A] tabular-nums">
                            {item.startTime} · {item.durationMinutes} min
                            {item.gymNameSnapshot ? ` · ${item.gymNameSnapshot}` : ''}
                          </p>
                        </div>
                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => openEditSchedule(item)}
                            aria-label={`Edit ${item.title}`}
                            className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-[#48665A] hover:bg-[#E8F3EE] cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(item)}
                            aria-label={`Delete ${item.title}`}
                            className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-[#48665A] hover:bg-red-50 hover:text-red-700 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {item.notes && (
                        <p className="text-xs text-[#48665A] leading-relaxed">{item.notes}</p>
                      )}

                      <div className="flex flex-wrap items-center gap-2 pt-0.5">
                        <a
                          href={gcalUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-xl bg-[#E8F3EE] text-[#064E3B] text-xs font-semibold hover:bg-[#D7F2E6] transition-colors"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          Google Calendar
                        </a>
                        <button
                          type="button"
                          onClick={() => downloadIcsInvite(invite, item.id)}
                          className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-xl bg-[#F5FAF7] border border-[#CFE2D8] text-[#10261E] text-xs font-medium hover:bg-[#E8F3EE] transition-colors cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Download .ics
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Schedule Modal */}
      {showModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#10261E]/40 backdrop-blur-xs sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleFormSubmit}
            className="w-full sm:max-w-md max-h-[92vh] overflow-y-auto bg-white rounded-t-3xl sm:rounded-3xl border border-[#CFE2D8] p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-[#10261E]">
                {editing ? 'Edit scheduled workout' : 'Schedule workout'}
              </h2>
              <button
                type="button"
                onClick={() => setShowModal(false)}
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

            <div>
              <label className="block text-xs font-semibold text-[#10261E] mb-1">Title</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={LIMITS.scheduleTitle}
                required
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F5FAF7] border border-[#CFE2D8] text-sm focus:border-[#10996D] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div className="col-span-2">
                <label className="block text-xs font-semibold text-[#10261E] mb-1">Date</label>
                <input
                  type="date"
                  value={dateIso}
                  onChange={(e) => setDateIso(e.target.value)}
                  required
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#F5FAF7] border border-[#CFE2D8] text-sm font-mono focus:border-[#10996D] focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#10261E] mb-1">Time</label>
                <input
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  required
                  className="w-full min-h-[44px] px-2.5 rounded-xl bg-[#F5FAF7] border border-[#CFE2D8] text-sm font-mono focus:border-[#10996D] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-semibold text-[#10261E] mb-1">Gym</label>
                <select
                  value={gymId}
                  onChange={(e) => setGymId(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#F5FAF7] border border-[#CFE2D8] text-sm focus:border-[#10996D] focus:bg-white focus:outline-none"
                >
                  <option value="">Undecided</option>
                  {gyms.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#10261E] mb-1">
                  Duration (min)
                </label>
                <input
                  type="number"
                  min={5}
                  max={480}
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value))}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#F5FAF7] border border-[#CFE2D8] text-sm font-mono tabular-nums focus:border-[#10996D] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#10261E] mb-1">
                Linked custom workout (optional)
              </label>
              <select
                value={workoutId}
                onChange={(e) => {
                  const id = e.target.value;
                  setWorkoutId(id);
                  const wo = workouts.find((w) => w.id === id);
                  if (wo) {
                    setTitle(wo.name);
                    if (wo.preferredGymId) setGymId(wo.preferredGymId);
                  }
                }}
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#F5FAF7] border border-[#CFE2D8] text-sm focus:border-[#10996D] focus:bg-white focus:outline-none"
              >
                <option value="">None (pick in gym)</option>
                {workouts.map((wo) => (
                  <option key={wo.id} value={wo.id}>
                    {wo.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#10261E] mb-1">
                Notes (optional)
              </label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                maxLength={LIMITS.scheduleNotes}
                rows={2}
                placeholder="Focus, gear to pack (chalk, bands)..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5FAF7] border border-[#CFE2D8] text-sm focus:border-[#10996D] focus:bg-white focus:outline-none resize-none"
              />
            </div>

            <div className="rounded-2xl bg-[#F5FAF7] border border-[#CFE2D8] p-3.5 space-y-2.5">
              <p className="text-xs text-[#48665A]">
                Export directly to your phone calendar—no sign-in or paid sync needed.
              </p>
              <div className="flex flex-wrap gap-2">
                <a
                  href={buildGoogleCalendarUrl(modalInvite)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-xl bg-white border border-[#CFE2D8] text-[#064E3B] text-xs font-semibold hover:bg-[#D7F2E6]/50"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Open in Google Calendar
                </a>
                <button
                  type="button"
                  onClick={() => downloadIcsInvite(modalInvite, editing?.id || 'draft')}
                  className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-xl bg-white border border-[#CFE2D8] text-[#10261E] text-xs font-semibold hover:bg-[#E8F3EE] cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download .ics
                </button>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E4EFE9]">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="min-h-[44px] px-4 rounded-xl text-sm font-medium bg-[#E8F3EE] text-[#10261E] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="min-h-[44px] px-5 rounded-xl text-sm font-semibold bg-[#10996D] text-white hover:bg-[#0B7A56] disabled:bg-[#75BEA5] cursor-pointer"
              >
                {saving ? 'Saving...' : editing ? 'Save changes' : 'Save workout'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        title={`Delete "${deleteTarget?.title}"?`}
        description="This removes the scheduled workout from MintRig. If you added it to Google Calendar, remove it there too."
        confirmLabel="Delete"
        destructive
        busy={deleteBusy}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
