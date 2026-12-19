import { AiCoachSummary, SessionExerciseSnapshot } from '../types';

export interface StaticCoachInput {
  gymName: string;
  workoutName: string;
  durationMinutes: number;
  totalSetsCompleted: number;
  exercises: SessionExerciseSnapshot[];
  completedAtIso?: string;
}

const TITLES_FULL = [
  'Gravity officially defeated',
  'Top-tier rigging energy',
  'Clean lines, serious grit',
  'Air-ready strength unlocked',
  'Circus prep: nailed it',
];

const TITLES_SOLID = [
  'Strong show at the gym',
  'Every rep counts today',
  'Steady climb to the rafters',
  'Showing up is the magic',
];

const HYPE_LINES = [
  'Chalk dust and confetti for you! You walked into a regular fitness gym, owned your conditioning list, and made future-you in the air so much stronger.',
  'Standing ovation from the crash mat! Consistency like this is what turns tricky climbs and clean inversions into second nature.',
  'Huge win! You stayed focused, logged your work, and kept building the grip, core, and shoulder armor every aerialist dreams of.',
  'Bravo! Gravity definitely felt that session. Go hydrate, give your forearms a break, and bask in that post-workout glow.',
];

const CAUTION_PATTERN = /\b(pain|hurt|hurts|tweaked|tweak|sore|tight|ache|aching|twinge|pinch|strain|cramp)\b/i;

function pick<T>(items: readonly T[], seed: number): T {
  return items[Math.abs(seed) % items.length];
}

function stableSeed(input: StaticCoachInput): number {
  const base = `${input.workoutName}|${input.gymName}|${input.completedAtIso || ''}|${input.totalSetsCompleted}|${input.durationMinutes}`;
  let hash = 0;
  for (let i = 0; i < base.length; i++) {
    hash = (hash * 31 + base.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

function listReadable(items: string[]): string {
  if (items.length === 0) return '';
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`;
}

function truncate(text: string, maxLen: number): string {
  const clean = text.trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 1).trimEnd()}…`;
}

/**
 * Generates an instant, offline, zero-API-cost aerial coach summary strictly from the logged session data.
 */
export function generateStaticCoachSummary(input: StaticCoachInput): AiCoachSummary {
  const seed = stableSeed(input);
  const gymLabel = input.gymName.trim() || 'the gym';
  const duration = Math.max(1, Math.round(input.durationMinutes || 1));
  const exercises = input.exercises;

  const totalTargetSets = exercises.reduce((sum, ex) => sum + Math.max(0, ex.targetSets), 0);
  const completionRatio = totalTargetSets > 0 ? input.totalSetsCompleted / totalTargetSets : 1;

  const uniqueCategories = Array.from(
    new Set(exercises.map((e) => e.categoryName.trim()).filter(Boolean))
  );
  const notedExercises = exercises.filter((e) => e.note.trim().length > 0);
  const cautionNotes = notedExercises.filter((e) => CAUTION_PATTERN.test(e.note));
  const completedAllExercises = exercises.filter(
    (e) => e.targetSets > 0 && e.setsCompleted >= e.targetSets
  );

  const summaryTitle =
    completionRatio >= 0.85
      ? pick(TITLES_FULL, seed)
      : pick(TITLES_SOLID, seed);

  const focusNames = listReadable(uniqueCategories.slice(0, 4));
  const recapParts = [
    `You wrapped up "${input.workoutName}" at ${gymLabel} in about ${duration} min, logging ${input.totalSetsCompleted} ${
      input.totalSetsCompleted === 1 ? 'set' : 'sets'
    } across ${exercises.length} ${exercises.length === 1 ? 'exercise' : 'exercises'}.`,
  ];
  if (focusNames) {
    recapParts.push(`Focus areas hit today: ${focusNames}.`);
  }
  if (notedExercises.length > 0) {
    recapParts.push(
      `You also saved ${notedExercises.length} training ${
        notedExercises.length === 1 ? 'note' : 'notes'
      } so future-you knows exactly what clicked.`
    );
  }

  const highlights: string[] = [];

  if (completedAllExercises.length > 0) {
    const first = completedAllExercises[0];
    highlights.push(
      completedAllExercises.length === exercises.length
        ? `Hit every planned set across all ${exercises.length} exercises.`
        : `Cleared all planned sets on ${first.name}${
            completedAllExercises.length > 1
              ? ` (+${completedAllExercises.length - 1} more)`
              : ''
          }.`
    );
  } else if (input.totalSetsCompleted > 0) {
    highlights.push(
      `Logged ${input.totalSetsCompleted} solid ${
        input.totalSetsCompleted === 1 ? 'set' : 'sets'
      } — momentum matters more than perfection.`
    );
  }

  const categoryLower = uniqueCategories.map((c) => c.toLowerCase());
  if (categoryLower.some((c) => c.includes('physio'))) {
    highlights.push('Put in your physio work — happy wrists and joints last longer in the air.');
  } else if (categoryLower.some((c) => c.includes('shoulder'))) {
    highlights.push('Showed your shoulders real conditioning love.');
  }

  if (categoryLower.some((c) => c.includes('straddle') || c.includes('piston'))) {
    highlights.push('Survived the spicy hip-flexor work — clean inversions thank you.');
  } else if (categoryLower.some((c) => c.includes('pull'))) {
    highlights.push('Built pulling power for stronger climbs and locks.');
  }

  for (const item of notedExercises.slice(0, 2)) {
    highlights.push(`${item.name} note: "${truncate(item.note, 90)}"`);
  }

  let nextTip: string;
  if (cautionNotes.length > 0) {
    const firstCaution = cautionNotes[0].name;
    nextTip = `Your note on ${firstCaution} flagged some discomfort or tightness — listen to your body, ease the load next time, and give that area extra recovery.`;
  } else if (completionRatio >= 1 && notedExercises.length > 0) {
    nextTip = `Check your note from ${notedExercises[0].name} before your next session — when every set feels controlled, nudge one set by a few seconds or a rep.`;
  } else if (completionRatio < 0.75) {
    nextTip = 'Next session, consider keeping the lineup tighter by picking 1 exercise per category so it feels snappy and sustainable.';
  } else {
    nextTip = 'Grab water, stretch your forearms and lats, and leave a quick note next time on how grip or energy felt so you can spot trends.';
  }

  return {
    summaryTitle,
    recap: recapParts.join(' '),
    highlights: highlights.slice(0, 4),
    nextTip,
    hypeMessage: pick(HYPE_LINES, seed),
  };
}
