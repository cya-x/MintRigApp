import React, { useRef, useState } from 'react';
import {
  Building2,
  Check,
  Download,
  Dumbbell,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  Vibrate,
  X,
} from 'lucide-react';
import { Exercise, Gym, GymType, LIMITS, UserProfile } from '../types';
import { LocalDatabase, parseBackupJson } from '../lib/localStore';
import { ConfirmDialog } from './ConfirmDialog';
import { PWAInstallButton } from './PWAInstallButton';

interface GymsViewProps {
  gyms: Gym[];
  exercises: Exercise[];
  profile: UserProfile | null;
  onSaveGym: (
    data: Omit<Gym, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => Promise<void>;
  onDeleteGym: (gymId: string) => Promise<void>;
  onUpdatePrefs: (
    patch: Partial<Pick<UserProfile, 'soundEnabled' | 'hapticEnabled' | 'defaultRestSec'>>
  ) => Promise<void>;
  onExportBackup: () => void;
  onImportBackup: (nextDb: LocalDatabase) => void;
  onClearExercises: () => void;
  onResetStarter: () => void;
}

export const GymsView: React.FC<GymsViewProps> = ({
  gyms,
  exercises,
  profile,
  onSaveGym,
  onDeleteGym,
  onUpdatePrefs,
  onExportBackup,
  onImportBackup,
  onClearExercises,
  onResetStarter,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [showModal, setShowModal] = useState(false);
  const [editingGym, setEditingGym] = useState<Gym | null>(null);
  const [name, setName] = useState('');
  const [gymType, setGymType] = useState<GymType>('office');
  const [equipmentNote, setEquipmentNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<Gym | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const [renamingGymId, setRenamingGymId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [renameSaving, setRenameSaving] = useState(false);

  const [pendingImport, setPendingImport] = useState<LocalDatabase | null>(null);
  const [confirmClearExercises, setConfirmClearExercises] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [dataNotice, setDataNotice] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  const startInlineRename = (gym: Gym) => {
    setRenamingGymId(gym.id);
    setRenameDraft(gym.name);
  };

  const cancelInlineRename = () => {
    setRenamingGymId(null);
    setRenameDraft('');
  };

  const commitInlineRename = async (gym: Gym) => {
    const trimmed = renameDraft.trim();
    if (!trimmed) {
      cancelInlineRename();
      return;
    }
    if (trimmed === gym.name) {
      cancelInlineRename();
      return;
    }
    setRenameSaving(true);
    try {
      await onSaveGym(
        {
          name: trimmed,
          gymType: gym.gymType,
          equipmentNote: gym.equipmentNote,
          sortOrder: gym.sortOrder,
        },
        gym.id
      );
      setDataNotice({ kind: 'ok', text: `Renamed "${gym.name}" to "${trimmed}".` });
      cancelInlineRename();
    } catch (err) {
      setDataNotice({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Could not rename gym.',
      });
    } finally {
      setRenameSaving(false);
    }
  };

  const openNewGym = () => {
    setEditingGym(null);
    setName('');
    setGymType('office');
    setEquipmentNote('');
    setError(null);
    setShowModal(true);
  };

  const openEditGym = (gym: Gym) => {
    setEditingGym(gym);
    setName(gym.name);
    setGymType(gym.gymType);
    setEquipmentNote(gym.equipmentNote);
    setError(null);
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Please enter a gym name.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSaveGym(
        {
          name: name.trim(),
          gymType,
          equipmentNote: equipmentNote.trim(),
          sortOrder: editingGym ? editingGym.sortOrder : gyms.length,
        },
        editingGym?.id
      );
      setShowModal(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save gym.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleteBusy(true);
    try {
      await onDeleteGym(deleteTarget.id);
      setDeleteTarget(null);
    } finally {
      setDeleteBusy(false);
    }
  };

  const handleFilePicked = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setDataNotice(null);
    try {
      const text = await file.text();
      const parsed = parseBackupJson(text);
      setPendingImport(parsed);
    } catch (err) {
      setDataNotice({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Could not read that backup file.',
      });
    }
  };

  const handleConfirmImport = () => {
    if (!pendingImport) return;
    onImportBackup(pendingImport);
    setDataNotice({
      kind: 'ok',
      text: `Restored ${pendingImport.gyms.length} gyms, ${pendingImport.exercises.length} exercises, and ${pendingImport.sessions.length} workout sessions.`,
    });
    setPendingImport(null);
  };

  const handleConfirmClearExercises = () => {
    onClearExercises();
    setConfirmClearExercises(false);
    setDataNotice({
      kind: 'ok',
      text: 'Cleared all exercises and custom workouts. Your gyms, categories, schedule, and history are untouched.',
    });
  };

  const handleConfirmReset = () => {
    onResetStarter();
    setConfirmReset(false);
    setDataNotice({
      kind: 'ok',
      text: 'Reset to Gym 1–5, your 7 core categories, and an empty exercise library.',
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#10261E]">
            Gyms & settings
          </h1>
          <p className="text-sm text-[#48665A]">
            {gyms.length} fitness gyms configured · Tap any gym name to rename it.
          </p>
        </div>

        <button
          type="button"
          onClick={openNewGym}
          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl bg-[#10996D] text-white text-sm font-semibold hover:bg-[#0B7A56] transition-colors cursor-pointer whitespace-nowrap self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          Add gym
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {gyms.map((gym) => {
          const count = exercises.filter((e) => e.gymIds.includes(gym.id)).length;
          const isRenaming = renamingGymId === gym.id;
          return (
            <div
              key={gym.id}
              className="bg-white border border-[#CFE2D8] rounded-3xl p-5 flex flex-col justify-between gap-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <div className="w-10 h-10 rounded-2xl bg-[#E8F3EE] text-[#0B7A56] flex items-center justify-center shrink-0">
                    {gym.gymType === 'member' ? (
                      <Dumbbell className="w-5 h-5" />
                    ) : (
                      <Building2 className="w-5 h-5" />
                    )}
                  </div>
                  <div className="space-y-0.5 min-w-0 flex-1">
                    {isRenaming ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          void commitInlineRename(gym);
                        }}
                        className="flex items-center gap-1.5"
                      >
                        <input
                          type="text"
                          value={renameDraft}
                          onChange={(e) => setRenameDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Escape') cancelInlineRename();
                          }}
                          maxLength={LIMITS.gymName}
                          autoFocus
                          aria-label={`Rename ${gym.name}`}
                          className="min-w-0 flex-1 min-h-[38px] px-2.5 rounded-xl bg-[#F5FAF7] border border-[#10996D] text-sm font-bold text-[#10261E] focus:bg-white focus:outline-none"
                        />
                        <button
                          type="submit"
                          disabled={renameSaving}
                          aria-label="Save gym name"
                          className="min-w-[38px] min-h-[38px] rounded-xl bg-[#10996D] text-white flex items-center justify-center hover:bg-[#0B7A56] disabled:opacity-50 cursor-pointer shrink-0"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={cancelInlineRename}
                          aria-label="Cancel rename"
                          className="min-w-[38px] min-h-[38px] rounded-xl bg-[#E8F3EE] text-[#48665A] flex items-center justify-center hover:bg-[#DCEAE2] cursor-pointer shrink-0"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </form>
                    ) : (
                      <button
                        type="button"
                        onClick={() => startInlineRename(gym)}
                        title="Tap to rename"
                        className="group flex items-center gap-1.5 text-left max-w-full cursor-pointer"
                      >
                        <h2 className="text-base font-bold text-[#10261E] truncate group-hover:text-[#0B7A56] transition-colors">
                          {gym.name}
                        </h2>
                        <Pencil className="w-3.5 h-3.5 text-[#48665A]/60 group-hover:text-[#0B7A56] shrink-0" />
                      </button>
                    )}
                    <p className="text-xs text-[#48665A] tabular-nums">
                      {gym.gymType === 'member' ? 'Member gym' : 'Office gym'} · {count}{' '}
                      {count === 1 ? 'exercise' : 'exercises'}
                    </p>
                  </div>
                </div>
                {!isRenaming && (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditGym(gym)}
                      aria-label={`Edit ${gym.name}`}
                      className="inline-flex items-center gap-1 min-h-[38px] px-3 rounded-xl bg-[#E8F3EE] text-[#064E3B] text-xs font-semibold hover:bg-[#D7F2E6] cursor-pointer"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(gym)}
                      disabled={gyms.length <= 1}
                      aria-label={`Delete ${gym.name}`}
                      className="min-w-[38px] min-h-[38px] rounded-xl flex items-center justify-center text-[#48665A] hover:bg-red-50 hover:text-red-700 disabled:opacity-30 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              <p className="text-sm text-[#48665A] leading-relaxed">
                {gym.equipmentNote || 'Tap Edit to note what equipment is available here.'}
              </p>
            </div>
          );
        })}
      </div>

      {/* Preferences */}
      <div className="bg-white border border-[#CFE2D8] rounded-3xl divide-y divide-[#E4EFE9]">
        <div className="p-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {profile?.soundEnabled ? (
              <Volume2 className="w-5 h-5 text-[#10996D]" />
            ) : (
              <VolumeX className="w-5 h-5 text-[#48665A]" />
            )}
            <div>
              <p className="text-sm font-semibold text-[#10261E]">Timer chime</p>
              <p className="text-xs text-[#48665A]">Gentle bell when a timed set finishes.</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void onUpdatePrefs({ soundEnabled: !(profile?.soundEnabled ?? true) })}
            className={`min-h-[40px] px-4 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
              profile?.soundEnabled ?? true
                ? 'bg-[#D7F2E6] text-[#064E3B]'
                : 'bg-[#E8F3EE] text-[#48665A]'
            }`}
          >
            {profile?.soundEnabled ?? true ? 'On' : 'Off'}
          </button>
        </div>

        <div className="p-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Vibrate className="w-5 h-5 text-[#10996D]" />
            <div>
              <p className="text-sm font-semibold text-[#10261E]">Phone vibration</p>
              <p className="text-xs text-[#48665A]">Haptic buzz on Android when a set ends.</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void onUpdatePrefs({ hapticEnabled: !(profile?.hapticEnabled ?? true) })}
            className={`min-h-[40px] px-4 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
              profile?.hapticEnabled ?? true
                ? 'bg-[#D7F2E6] text-[#064E3B]'
                : 'bg-[#E8F3EE] text-[#48665A]'
            }`}
          >
            {profile?.hapticEnabled ?? true ? 'On' : 'Off'}
          </button>
        </div>

        <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-[#10261E]">Install MintRig</p>
            <p className="text-xs text-[#48665A]">
              Add to your home screen for quick gym access. No account required.
            </p>
          </div>
          <PWAInstallButton />
        </div>
      </div>

      {/* Local Backup & Data */}
      <div className="bg-white border border-[#CFE2D8] rounded-3xl p-5 space-y-4">
        <div className="space-y-1">
          <h2 className="text-base font-bold text-[#10261E]">Local backup & data</h2>
          <p className="text-xs text-[#48665A] leading-relaxed">
            Your gyms, exercises, links, schedule, and workout history are saved privately on this
            device using browser storage. Export a JSON backup occasionally so you never lose your
            researched links or switch phones smoothly.
          </p>
        </div>

        {dataNotice && (
          <p
            className={`text-xs rounded-xl px-3.5 py-2.5 border ${
              dataNotice.kind === 'ok'
                ? 'bg-[#D7F2E6]/60 border-[#10996D]/30 text-[#064E3B]'
                : 'bg-red-50 border-red-200 text-red-700'
            }`}
          >
            {dataNotice.text}
          </p>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          className="hidden"
          onChange={(e) => void handleFilePicked(e)}
        />

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              onExportBackup();
              setDataNotice({
                kind: 'ok',
                text: 'Backup downloaded as a JSON file.',
              });
            }}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl bg-[#10996D] text-white text-sm font-semibold hover:bg-[#0B7A56] transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Export backup
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl bg-[#E8F3EE] text-[#10261E] text-sm font-medium hover:bg-[#DCEAE2] transition-colors cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            Import backup
          </button>

          {exercises.length > 0 && (
            <button
              type="button"
              onClick={() => setConfirmClearExercises(true)}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl bg-white border border-[#CFE2D8] text-[#48665A] text-sm font-medium hover:bg-red-50 hover:text-red-700 hover:border-red-200 transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              Clear exercises
            </button>
          )}

          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl bg-white border border-[#CFE2D8] text-[#48665A] text-sm font-medium hover:bg-red-50 hover:text-red-700 hover:border-red-200 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            Reset all data
          </button>
        </div>
      </div>

      {showModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#10261E]/40 backdrop-blur-xs sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSubmit}
            className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl border border-[#CFE2D8] p-6 space-y-5 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-[#10261E]">
                {editingGym ? 'Edit gym' : 'Add gym'}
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

            {error && (
              <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5">
                {error}
              </p>
            )}

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#10261E] mb-1.5">
                  Gym name
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={LIMITS.gymName}
                  placeholder="e.g., Canary Wharf Office Gym"
                  required
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F5FAF7] border border-[#CFE2D8] text-sm focus:border-[#10996D] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#10261E] mb-1.5">
                  Location type
                </label>
                <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#E8F3EE]">
                  <button
                    type="button"
                    onClick={() => setGymType('member')}
                    className={`min-h-[38px] rounded-lg text-xs font-semibold cursor-pointer ${
                      gymType === 'member'
                        ? 'bg-white text-[#10261E] shadow-xs'
                        : 'text-[#48665A]'
                    }`}
                  >
                    Member gym
                  </button>
                  <button
                    type="button"
                    onClick={() => setGymType('office')}
                    className={`min-h-[38px] rounded-lg text-xs font-semibold cursor-pointer ${
                      gymType === 'office'
                        ? 'bg-white text-[#10261E] shadow-xs'
                        : 'text-[#48665A]'
                    }`}
                  >
                    Office gym
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#10261E] mb-1.5">
                  Available equipment notes
                </label>
                <textarea
                  value={equipmentNote}
                  onChange={(e) => setEquipmentNote(e.target.value)}
                  maxLength={LIMITS.gymEquipmentNote}
                  rows={3}
                  placeholder="Pull-up bar, cables, benches, dumbbells, bands..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5FAF7] border border-[#CFE2D8] text-sm focus:border-[#10996D] focus:bg-white focus:outline-none resize-none"
                />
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
                {saving ? 'Saving...' : editingGym ? 'Save changes' : 'Add gym'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        title={`Remove "${deleteTarget?.name}"?`}
        description="This removes the gym from your list. Exercises will keep their other gym tags."
        confirmLabel="Remove"
        destructive
        busy={deleteBusy}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />

      <ConfirmDialog
        open={!!pendingImport}
        title="Replace current data with backup?"
        description={
          pendingImport
            ? `This will replace everything on this device with ${pendingImport.gyms.length} gyms, ${pendingImport.exercises.length} exercises, ${pendingImport.workouts.length} workouts, and ${pendingImport.sessions.length} logged sessions.`
            : ''
        }
        confirmLabel="Import backup"
        onConfirm={handleConfirmImport}
        onCancel={() => setPendingImport(null)}
      />

      <ConfirmDialog
        open={confirmClearExercises}
        title="Clear all exercises and workouts?"
        description="This removes every exercise and custom workout so you can build your own list from scratch. Your gyms, categories, calendar, and past workout logs stay safe."
        confirmLabel="Clear exercises"
        destructive
        onConfirm={handleConfirmClearExercises}
        onCancel={() => setConfirmClearExercises(false)}
      />

      <ConfirmDialog
        open={confirmReset}
        title="Reset all app data?"
        description="This resets everything on this device to Gym 1–5, the 7 core categories, and a blank exercise library, removing your schedule and workout history. Export a backup first if you want to keep anything."
        confirmLabel="Reset data"
        destructive
        onConfirm={handleConfirmReset}
        onCancel={() => setConfirmReset(false)}
      />
    </div>
  );
};
