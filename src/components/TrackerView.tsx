import React, { useMemo, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Trash2, Trophy } from 'lucide-react';
import { WorkoutSession } from '../types';
import { computeStreak, formatDateReadable, getTodayKey } from '../lib/feedback';
import { ConfirmDialog } from './ConfirmDialog';

interface TrackerViewProps {
  sessions: WorkoutSession[];
  onDeleteSession: (sessionId: string) => Promise<void>;
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export const TrackerView: React.FC<TrackerViewProps> = ({ sessions, onDeleteSession }) => {
  const [cursor, setCursor] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [selectedSession, setSelectedSession] = useState<WorkoutSession | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<WorkoutSession | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const monthKey = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}`;
  const today = getTodayKey();

  const sessionsByDay = useMemo(() => {
    const map = new Map<string, WorkoutSession[]>();
    for (const s of sessions) {
      const list = map.get(s.dateKey) || [];
      list.push(s);
      map.set(s.dateKey, list);
    }
    return map;
  }, [sessions]);

  const monthWorkouts = useMemo(
    () => sessions.filter((s) => s.dateKey.startsWith(monthKey)),
    [sessions, monthKey]
  );

  const uniqueMonthDays = useMemo(
    () => new Set(monthWorkouts.map((s) => s.dateKey)).size,
    [monthWorkouts]
  );

  const totalMonthSets = useMemo(
    () => monthWorkouts.reduce((sum, s) => sum + s.totalSetsCompleted, 0),
    [monthWorkouts]
  );

  const streak = useMemo(
    () => computeStreak(sessions.map((s) => s.dateKey)),
    [sessions]
  );

  const monthCells = useMemo(() => {
    const year = cursor.getFullYear();
    const month = cursor.getMonth();
    const firstDay = new Date(year, month, 1);
    const startWeekday = (firstDay.getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: Array<{ dateKey: string | null; dayNum: number | null }> = [];
    for (let i = 0; i < startWeekday; i++) cells.push({ dateKey: null, dayNum: null });
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({
        dateKey: `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
        dayNum: d,
      });
    }
    return cells;
  }, [cursor]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleteBusy(true);
    try {
      await onDeleteSession(deleteTarget.id);
      if (selectedSession?.id === deleteTarget.id) setSelectedSession(null);
      setDeleteTarget(null);
    } finally {
      setDeleteBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#10261E]">
          Training tracker
        </h1>
        <p className="text-sm text-[#48665A]">
          Every workout day logged with your notes and coach recaps.
        </p>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        <div className="bg-white border border-[#CFE2D8] rounded-2xl p-4 sm:p-5">
          <p className="text-xs font-medium text-[#48665A]">Days this month</p>
          <p className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-[#10261E] mt-1">
            {uniqueMonthDays}
          </p>
        </div>
        <div className="bg-white border border-[#CFE2D8] rounded-2xl p-4 sm:p-5">
          <p className="text-xs font-medium text-[#48665A]">Current streak</p>
          <p className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-[#10996D] mt-1">
            {streak}d
          </p>
        </div>
        <div className="bg-white border border-[#CFE2D8] rounded-2xl p-4 sm:p-5">
          <p className="text-xs font-medium text-[#48665A]">Sets this month</p>
          <p className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-[#10261E] mt-1">
            {totalMonthSets}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Completed Days Grid */}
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

          <div className="grid grid-cols-7 gap-1.5 text-center">
            {WEEKDAYS.map((day) => (
              <div key={day} className="text-[11px] font-semibold text-[#48665A] py-1">
                {day}
              </div>
            ))}
            {monthCells.map((cell, idx) => {
              if (!cell.dateKey) return <div key={`empty-${idx}`} />;
              const daySessions = sessionsByDay.get(cell.dateKey) || [];
              const completed = daySessions.length > 0;
              const isToday = cell.dateKey === today;
              const isSelected = selectedSession && selectedSession.dateKey === cell.dateKey;

              return (
                <button
                  key={cell.dateKey}
                  type="button"
                  onClick={() => {
                    if (daySessions[0]) setSelectedSession(daySessions[0]);
                  }}
                  disabled={!completed}
                  aria-label={`${formatDateReadable(cell.dateKey)}${completed ? ', workout completed' : ''}`}
                  className={`min-h-[48px] rounded-2xl flex flex-col items-center justify-center gap-0.5 text-sm font-mono tabular-nums transition-colors ${
                    isSelected
                      ? 'bg-[#064E3B] text-white font-bold cursor-pointer'
                      : completed
                        ? 'bg-[#10996D] text-white font-bold hover:bg-[#0B7A56] cursor-pointer'
                        : isToday
                          ? 'bg-[#E8F3EE] text-[#10261E] font-semibold'
                          : 'text-[#48665A] bg-[#F5FAF7]/60'
                  }`}
                >
                  <span>{cell.dayNum}</span>
                  {completed && <Check className="w-3 h-3" />}
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Session Detail or Recent Sessions */}
        <div className="lg:col-span-5 space-y-4">
          {selectedSession ? (
            <div className="bg-white border border-[#CFE2D8] rounded-3xl p-5 space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-[#0B7A56]">
                    {formatDateReadable(selectedSession.dateKey)}
                  </p>
                  <h2 className="text-lg font-bold text-[#10261E]">
                    {selectedSession.workoutName}
                  </h2>
                  <p className="text-xs text-[#48665A] tabular-nums">
                    {selectedSession.gymNameSnapshot} · {selectedSession.durationMinutes} min ·{' '}
                    {selectedSession.totalSetsCompleted} sets
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(selectedSession)}
                  aria-label="Delete workout log"
                  className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-[#48665A] hover:bg-red-50 hover:text-red-700 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              {selectedSession.aiSummary && (
                <div className="rounded-2xl bg-[#D7F2E6]/70 p-4 space-y-1.5">
                  <p className="text-xs font-semibold text-[#064E3B] flex items-center gap-1.5">
                    <Trophy className="w-3.5 h-3.5" />
                    {selectedSession.aiSummary.summaryTitle}
                  </p>
                  <p className="text-xs text-[#064E3B] leading-relaxed">
                    {selectedSession.aiSummary.hypeMessage}
                  </p>
                </div>
              )}

              <div className="divide-y divide-[#E4EFE9]">
                {selectedSession.exercises.map((ex, i) => (
                  <div key={`${ex.exerciseId}-${i}`} className="py-2.5 space-y-0.5">
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <span className="font-medium text-[#10261E]">{ex.name}</span>
                      <span className="text-xs font-mono text-[#48665A] tabular-nums shrink-0">
                        {ex.setsCompleted}/{ex.targetSets}
                      </span>
                    </div>
                    {ex.note && <p className="text-xs text-[#48665A] italic">"{ex.note}"</p>}
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="bg-white border border-[#CFE2D8] rounded-3xl p-5 space-y-3">
              <h2 className="text-base font-bold text-[#10261E]">Recent workouts</h2>
              {sessions.length === 0 ? (
                <p className="text-sm text-[#48665A] py-2">
                  Complete your first workout to light up the tracker!
                </p>
              ) : (
                <div className="divide-y divide-[#E4EFE9]">
                  {sessions.slice(0, 8).map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSelectedSession(s)}
                      className="w-full py-3 first:pt-0 last:pb-0 text-left flex items-center justify-between gap-3 hover:opacity-80 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#10261E] truncate">
                          {s.workoutName}
                        </p>
                        <p className="text-xs text-[#48665A] tabular-nums">
                          {formatDateReadable(s.dateKey)} · {s.gymNameSnapshot}
                        </p>
                      </div>
                      <span className="font-mono text-xs text-[#0B7A56] tabular-nums shrink-0">
                        {s.totalSetsCompleted} sets
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={!!deleteTarget}
        title="Delete workout log?"
        description={`Remove "${deleteTarget?.workoutName}" from ${deleteTarget ? formatDateReadable(deleteTarget.dateKey) : ''}?`}
        confirmLabel="Delete"
        destructive
        busy={deleteBusy}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
