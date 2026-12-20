import { useCallback, useRef, useState } from 'react';
import {
  Activity,
  Building2,
  CalendarDays,
  Dumbbell,
  Library,
  WifiOff,
} from 'lucide-react';
import {
  AiCoachSummary,
  AppTab,
  CustomWorkout,
  SessionExerciseSnapshot,
} from './types';
import {
  buildCategoryRecord,
  buildExerciseRecord,
  buildGymRecord,
  buildScheduledRecord,
  buildSessionRecord,
  buildWorkoutRecord,
  createStarterDatabase,
  exportDatabaseJson,
  loadLocalDatabase,
  LocalDatabase,
  sanitizeSummary,
  saveLocalDatabase,
} from './lib/localStore';
import { getTodayKey } from './lib/feedback';
import { useOnlineStatus } from './hooks/usePWAInstall';
import { ErrorBoundary } from './components/ErrorBoundary';
import { WorkoutView } from './components/WorkoutView';
import { LibraryView } from './components/LibraryView';
import { CalendarView } from './components/CalendarView';
import { TrackerView } from './components/TrackerView';
import { GymsView } from './components/GymsView';
import { PWAInstallButton } from './components/PWAInstallButton';

const NAV_ITEMS: Array<{ id: AppTab; label: string; icon: typeof Dumbbell }> = [
  { id: 'workout', label: 'Workout', icon: Dumbbell },
  { id: 'library', label: 'Library', icon: Library },
  { id: 'calendar', label: 'Calendar', icon: CalendarDays },
  { id: 'tracker', label: 'Tracker', icon: Activity },
  { id: 'gyms', label: 'Gyms', icon: Building2 },
];

function MintRigApp() {
  const isOnline = useOnlineStatus();
  const [activeTab, setActiveTab] = useState<AppTab>('workout');
  const [db, setDb] = useState<LocalDatabase>(() => loadLocalDatabase());
  const dbRef = useRef<LocalDatabase>(db);
  const [pendingLaunchWorkout, setPendingLaunchWorkout] = useState<CustomWorkout | null>(null);

  const commitDb = useCallback((updater: (prev: LocalDatabase) => LocalDatabase): LocalDatabase => {
    const next = updater(dbRef.current);
    dbRef.current = next;
    setDb(next);
    saveLocalDatabase(next);
    return next;
  }, []);

  const handleExportBackup = useCallback(() => {
    const json = exportDatabaseJson(dbRef.current);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mintrig-backup-${getTodayKey()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, []);

  const handleImportBackup = useCallback(
    (nextDb: LocalDatabase) => {
      commitDb(() => nextDb);
    },
    [commitDb]
  );

  const handleClearExercises = useCallback(() => {
    commitDb((prev) => ({
      ...prev,
      exercises: [],
      workouts: [],
      scheduled: prev.scheduled.map((s) => ({ ...s, workoutId: '' })),
    }));
  }, [commitDb]);

  const handleResetStarter = useCallback(() => {
    commitDb(() => createStarterDatabase());
  }, [commitDb]);

  const { profile, gyms, categories, exercises, workouts, scheduled, sessions } = db;

  return (
    <div className="min-h-screen bg-[#F5FAF7] text-[#10261E] flex flex-col lg:flex-row">
      {/* Desktop Left Navigation Rail */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-white border-r border-[#DCEAE2] p-5 justify-between sticky top-0 h-screen">
        <div className="space-y-8">
          <div className="flex items-center gap-2.5 px-2">
            <img
              src={`${import.meta.env.BASE_URL}pwa-192x192.png`}
              alt="MintRig"
              className="w-8 h-8 rounded-lg object-cover shrink-0"
            />
            <span className="font-display font-bold text-lg tracking-tight text-[#10261E]">
              MintRig
            </span>
          </div>

          <nav className="space-y-1" aria-label="Main navigation">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full min-h-[44px] px-3 rounded-xl flex items-center gap-3 text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#D7F2E6] text-[#064E3B]'
                      : 'text-[#48665A] hover:bg-[#F5FAF7] hover:text-[#10261E]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-3 pt-4 border-t border-[#E4EFE9]">
          <PWAInstallButton compact />
          <p className="px-1 text-[11px] text-[#48665A] leading-relaxed">
            Stored locally on this device. Back up anytime from Gyms.
          </p>
        </div>
      </aside>

      {/* Mobile Compact Header */}
      <header className="lg:hidden sticky top-0 z-30 h-12 bg-[#F5FAF7]/90 backdrop-blur-md border-b border-[#DCEAE2] px-4 flex items-center justify-between pt-safe">
        <div className="flex items-center gap-2">
          <img
            src={`${import.meta.env.BASE_URL}pwa-192x192.png`}
            alt="MintRig"
            className="w-7 h-7 rounded-lg object-cover shrink-0"
          />
          <span className="font-display font-bold text-base tracking-tight text-[#10261E] whitespace-nowrap">
            MintRig
          </span>
        </div>
        <PWAInstallButton compact />
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-8 py-6 pb-24 lg:pb-10 space-y-6">
        {activeTab === 'workout' && (
          <WorkoutView
            gyms={gyms}
            categories={categories}
            exercises={exercises}
            workouts={workouts}
            profile={profile}
            pendingLaunchWorkout={pendingLaunchWorkout}
            onClearPendingLaunch={() => setPendingLaunchWorkout(null)}
            onCompleteWorkout={async (payload: {
              dateKey: string;
              completedAtIso: string;
              gymId: string;
              gymNameSnapshot: string;
              workoutName: string;
              durationMinutes: number;
              totalSetsCompleted: number;
              exercises: SessionExerciseSnapshot[];
            }) => {
              const created = buildSessionRecord(payload);
              commitDb((prev) => ({
                ...prev,
                sessions: [created, ...prev.sessions],
              }));
              return created;
            }}
            onAttachAiSummary={async (sessionId: string, summary: AiCoachSummary) => {
              const clean = sanitizeSummary(summary);
              commitDb((prev) => ({
                ...prev,
                sessions: prev.sessions.map((s) =>
                  s.id === sessionId ? { ...s, aiSummary: clean } : s
                ),
              }));
            }}
            onSaveCustomWorkout={async (data) => {
              const saved = buildWorkoutRecord(data);
              commitDb((prev) => ({
                ...prev,
                workouts: [...prev.workouts, saved].sort((a, b) => a.name.localeCompare(b.name)),
              }));
            }}
            onGoToLibrary={() => setActiveTab('library')}
            onGoToGyms={() => setActiveTab('gyms')}
          />
        )}

        {activeTab === 'library' && (
          <LibraryView
            gyms={gyms}
            categories={categories}
            exercises={exercises}
            workouts={workouts}
            onSaveExercise={async (data, existingId) => {
              const saved = buildExerciseRecord(data, existingId);
              commitDb((prev) => {
                const next = existingId
                  ? prev.exercises.map((e) => (e.id === existingId ? saved : e))
                  : [...prev.exercises, saved];
                return {
                  ...prev,
                  exercises: next.sort((a, b) => a.name.localeCompare(b.name)),
                };
              });
            }}
            onDeleteExercise={async (exerciseId) => {
              commitDb((prev) => ({
                ...prev,
                exercises: prev.exercises.filter((e) => e.id !== exerciseId),
                workouts: prev.workouts.map((wo) => ({
                  ...wo,
                  exerciseIds: wo.exerciseIds.filter((id) => id !== exerciseId),
                })),
              }));
            }}
            onSaveCategory={async (data, existingId) => {
              const saved = buildCategoryRecord(data, existingId);
              commitDb((prev) => {
                const next = existingId
                  ? prev.categories.map((c) => (c.id === existingId ? saved : c))
                  : [...prev.categories, saved];
                return {
                  ...prev,
                  categories: next.sort((a, b) => a.sortOrder - b.sortOrder),
                };
              });
            }}
            onDeleteCategory={async (categoryId) => {
              commitDb((prev) => ({
                ...prev,
                categories: prev.categories.filter((c) => c.id !== categoryId),
              }));
            }}
            onSaveWorkout={async (data, existingId) => {
              const saved = buildWorkoutRecord(data, existingId);
              commitDb((prev) => {
                const next = existingId
                  ? prev.workouts.map((w) => (w.id === existingId ? saved : w))
                  : [...prev.workouts, saved];
                return {
                  ...prev,
                  workouts: next.sort((a, b) => a.name.localeCompare(b.name)),
                };
              });
            }}
            onDeleteWorkout={async (workoutId) => {
              commitDb((prev) => ({
                ...prev,
                workouts: prev.workouts.filter((w) => w.id !== workoutId),
                scheduled: prev.scheduled.map((s) =>
                  s.workoutId === workoutId ? { ...s, workoutId: '' } : s
                ),
              }));
            }}
            onLaunchWorkout={(workout) => {
              setPendingLaunchWorkout(workout);
              setActiveTab('workout');
            }}
          />
        )}

        {activeTab === 'calendar' && (
          <CalendarView
            gyms={gyms}
            workouts={workouts}
            exercises={exercises}
            scheduled={scheduled}
            onSaveScheduled={async (data, existingId) => {
              const saved = buildScheduledRecord(data, existingId);
              commitDb((prev) => {
                const next = existingId
                  ? prev.scheduled.map((s) => (s.id === existingId ? saved : s))
                  : [...prev.scheduled, saved];
                return {
                  ...prev,
                  scheduled: next.sort((a, b) =>
                    `${a.dateIso} ${a.startTime}`.localeCompare(`${b.dateIso} ${b.startTime}`)
                  ),
                };
              });
              return saved;
            }}
            onDeleteScheduled={async (scheduleId) => {
              commitDb((prev) => ({
                ...prev,
                scheduled: prev.scheduled.filter((s) => s.id !== scheduleId),
              }));
            }}
          />
        )}

        {activeTab === 'tracker' && (
          <TrackerView
            sessions={sessions}
            onDeleteSession={async (sessionId) => {
              commitDb((prev) => ({
                ...prev,
                sessions: prev.sessions.filter((s) => s.id !== sessionId),
              }));
            }}
          />
        )}

        {activeTab === 'gyms' && (
          <GymsView
            gyms={gyms}
            exercises={exercises}
            profile={profile}
            onSaveGym={async (data, existingId) => {
              const saved = buildGymRecord(data, existingId);
              commitDb((prev) => {
                const next = existingId
                  ? prev.gyms.map((g) => (g.id === existingId ? saved : g))
                  : [...prev.gyms, saved];
                return {
                  ...prev,
                  gyms: next.sort((a, b) => a.sortOrder - b.sortOrder),
                  scheduled: existingId
                    ? prev.scheduled.map((s) =>
                        s.gymId === existingId ? { ...s, gymNameSnapshot: saved.name } : s
                      )
                    : prev.scheduled,
                };
              });
            }}
            onDeleteGym={async (gymId) => {
              commitDb((prev) => ({
                ...prev,
                gyms: prev.gyms.filter((g) => g.id !== gymId),
                exercises: prev.exercises.map((ex) => ({
                  ...ex,
                  gymIds: ex.gymIds.filter((id) => id !== gymId),
                })),
                workouts: prev.workouts.map((wo) =>
                  wo.preferredGymId === gymId ? { ...wo, preferredGymId: '' } : wo
                ),
              }));
            }}
            onUpdatePrefs={async (patch) => {
              commitDb((prev) => ({
                ...prev,
                profile: {
                  ...prev.profile,
                  ...patch,
                  updatedAt: new Date().toISOString(),
                },
              }));
            }}
            onExportBackup={handleExportBackup}
            onImportBackup={handleImportBackup}
            onClearExercises={handleClearExercises}
            onResetStarter={handleResetStarter}
          />
        )}
      </main>

      {/* Mobile Fixed Bottom Tab Bar */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#DCEAE2] pb-safe"
      >
        <div className="grid grid-cols-5 h-16 items-center">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                  active ? 'text-[#0B7A56]' : 'text-[#48665A]'
                }`}
              >
                <Icon className="w-5 h-5" strokeWidth={active ? 2.4 : 1.9} />
                <span className="text-[10px] font-semibold tracking-tight">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Offline Banner */}
      {!isOnline && (
        <div className="fixed bottom-20 lg:bottom-5 left-4 z-50 flex items-center gap-2 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white shadow-lg">
          <WifiOff className="w-3.5 h-3.5" />
          Offline — workouts are saved on this device.
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MintRigApp />
    </ErrorBoundary>
  );
}
