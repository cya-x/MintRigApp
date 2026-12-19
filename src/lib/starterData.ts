import { GymType, MetricType } from '../types';

export interface StarterGym {
  id: string;
  name: string;
  gymType: GymType;
  equipmentNote: string;
  sortOrder: number;
}

export interface StarterCategory {
  id: string;
  name: string;
  sortOrder: number;
  isCore: boolean;
}

export interface StarterExercise {
  id: string;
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
}

export interface StarterWorkout {
  id: string;
  name: string;
  description: string;
  exerciseIds: string[];
  preferredGymId: string;
}

export const STARTER_GYMS: StarterGym[] = [
  {
    id: 'gym-member',
    name: 'Member Gym',
    gymType: 'member',
    equipmentNote: 'Full racks, straight pull-up bar, cables, dumbbells, bench, mat, resistance bands',
    sortOrder: 0,
  },
  {
    id: 'gym-office-1',
    name: 'Office Gym 1',
    gymType: 'office',
    equipmentNote: 'Pull-up bar, dumbbells, adjustable bench, floor mat',
    sortOrder: 1,
  },
  {
    id: 'gym-office-2',
    name: 'Office Gym 2',
    gymType: 'office',
    equipmentNote: 'Dual cable machine, dumbbells, resistance bands, mat',
    sortOrder: 2,
  },
  {
    id: 'gym-office-3',
    name: 'Office Gym 3',
    gymType: 'office',
    equipmentNote: 'Assisted pull-up machine, kettlebells, mat',
    sortOrder: 3,
  },
  {
    id: 'gym-office-4',
    name: 'Office Gym 4',
    gymType: 'office',
    equipmentNote: 'Floor mat, light dumbbells, mini bands',
    sortOrder: 4,
  },
];

export const STARTER_CATEGORIES: StarterCategory[] = [
  { id: 'cat-abs', name: 'Abs', sortOrder: 0, isCore: true },
  { id: 'cat-physio', name: 'Physio', sortOrder: 1, isCore: true },
  { id: 'cat-pull-ups', name: 'Pull-ups', sortOrder: 2, isCore: true },
  { id: 'cat-leg-raises', name: 'Leg Raises', sortOrder: 3, isCore: true },
  { id: 'cat-pistons', name: 'Pistons', sortOrder: 4, isCore: true },
  { id: 'cat-evil-straddles', name: 'Evil Straddles', sortOrder: 5, isCore: true },
  { id: 'cat-shoulders', name: 'Shoulder Conditioning', sortOrder: 6, isCore: true },
];

const ALL_GYMS = ['gym-member', 'gym-office-1', 'gym-office-2', 'gym-office-3', 'gym-office-4'];
const BAR_GYMS = ['gym-member', 'gym-office-1', 'gym-office-3'];
const CABLE_GYMS = ['gym-member', 'gym-office-2'];
const DB_GYMS = ['gym-member', 'gym-office-1', 'gym-office-2', 'gym-office-4'];

export const STARTER_EXERCISES: StarterExercise[] = [
  // Abs
  {
    id: 'ex-hollow-hold',
    name: 'Hollow Body Hold',
    categoryId: 'cat-abs',
    metricType: 'duration',
    targetValue: 35,
    defaultSets: 3,
    defaultRestSec: 45,
    gymIds: ALL_GYMS,
    referenceUrl: 'https://www.youtube.com/results?search_query=hollow+body+hold+aerial+conditioning',
    referenceLabel: 'Search hollow body form',
    notes: 'Press lower back gently into the mat, squeeze glutes, and keep ribs tucked down.',
  },
  {
    id: 'ex-dead-bug-press',
    name: 'Weighted Dead Bug',
    categoryId: 'cat-abs',
    metricType: 'reps',
    targetValue: 12,
    defaultSets: 3,
    defaultRestSec: 45,
    gymIds: DB_GYMS,
    referenceUrl: 'https://www.youtube.com/results?search_query=dumbbell+dead+bug+core+control',
    referenceLabel: 'Search dead bug demo',
    notes: 'Alternate opposite arm and leg slowly while keeping lumbar spine flat on the floor.',
  },
  {
    id: 'ex-cable-chop',
    name: 'Tall-Kneeling Cable Pallof Press',
    categoryId: 'cat-abs',
    metricType: 'reps',
    targetValue: 10,
    defaultSets: 3,
    defaultRestSec: 45,
    gymIds: CABLE_GYMS,
    referenceUrl: 'https://www.youtube.com/results?search_query=tall+kneeling+pallof+press',
    referenceLabel: 'Search Pallof press',
    notes: '10 reps per side. Pause 2 seconds with arms extended to build anti-rotation core stability.',
  },
  // Physio
  {
    id: 'ex-wrist-eccentrics',
    name: 'Dumbbell Wrist Flexor & Extensor Curls',
    categoryId: 'cat-physio',
    metricType: 'reps',
    targetValue: 12,
    defaultSets: 3,
    defaultRestSec: 30,
    gymIds: DB_GYMS,
    referenceUrl: 'https://www.youtube.com/results?search_query=wrist+eccentric+curls+climber+physio',
    referenceLabel: 'Search wrist physio demo',
    notes: 'Slow 3-second lowering phase resting forearms on a bench or your thighs.',
  },
  {
    id: 'ex-band-ext-rot',
    name: 'Band External Rotation',
    categoryId: 'cat-physio',
    metricType: 'reps',
    targetValue: 15,
    defaultSets: 3,
    defaultRestSec: 30,
    gymIds: ['gym-member', 'gym-office-2', 'gym-office-4'],
    referenceUrl: 'https://www.youtube.com/results?search_query=resistance+band+external+rotation+shoulder+physio',
    referenceLabel: 'Search external rotation',
    notes: 'Keep elbows pinned softly at ribs and control both directions smoothly.',
  },
  {
    id: 'ex-forearm-prep',
    name: 'Quadruped Wrist Rocks & Knuckle Raises',
    categoryId: 'cat-physio',
    metricType: 'duration',
    targetValue: 60,
    defaultSets: 2,
    defaultRestSec: 20,
    gymIds: ALL_GYMS,
    referenceUrl: 'https://www.youtube.com/results?search_query=wrist+warm+up+rocks+handstand+aerial',
    referenceLabel: 'Search wrist warm-up',
    notes: 'Spread fingers wide and shift weight lightly forward, side-to-side, and gently back.',
  },
  // Pull-ups
  {
    id: 'ex-strict-pullup',
    name: 'Strict Pull-Ups (or Banded)',
    categoryId: 'cat-pull-ups',
    metricType: 'reps',
    targetValue: 6,
    defaultSets: 3,
    defaultRestSec: 90,
    gymIds: BAR_GYMS,
    referenceUrl: 'https://www.youtube.com/results?search_query=strict+pull+up+form+hollow+aerial',
    referenceLabel: 'Search pull-up cues',
    notes: 'Start from an active dead hang, keep chest open without swinging, lower all the way down.',
  },
  {
    id: 'ex-lockoff-hold',
    name: 'Top & 90° Pull-Up Lock-Off',
    categoryId: 'cat-pull-ups',
    metricType: 'duration',
    targetValue: 15,
    defaultSets: 3,
    defaultRestSec: 90,
    gymIds: BAR_GYMS,
    referenceUrl: 'https://www.youtube.com/results?search_query=pull+up+lock+off+holds+aerial+strength',
    referenceLabel: 'Search lock-off holds',
    notes: 'Hold chin over bar or elbows at 90 degrees with shoulders packed down away from ears.',
  },
  {
    id: 'ex-lat-pulldown',
    name: 'Single-Arm Cable Lat Pulldown',
    categoryId: 'cat-pull-ups',
    metricType: 'reps',
    targetValue: 10,
    defaultSets: 3,
    defaultRestSec: 60,
    gymIds: CABLE_GYMS,
    referenceUrl: 'https://www.youtube.com/results?search_query=single+arm+cable+lat+pulldown+form',
    referenceLabel: 'Search lat pulldown',
    notes: '10 reps per arm. Let the shoulder blade elevate fully at the top, then depress and pull.',
  },
  // Leg Raises
  {
    id: 'ex-hanging-leg-raise',
    name: 'Hanging Straight-Leg Raises',
    categoryId: 'cat-leg-raises',
    metricType: 'reps',
    targetValue: 8,
    defaultSets: 3,
    defaultRestSec: 75,
    gymIds: BAR_GYMS,
    referenceUrl: 'https://www.youtube.com/results?search_query=hanging+leg+raise+strict+toes+to+bar',
    referenceLabel: 'Search hanging leg raises',
    notes: 'Minimize sway on the bar. Point toes and lift from the lower abs and hip flexors.',
  },
  {
    id: 'ex-floor-leg-lift',
    name: 'Seated Pike Leg Lifts',
    categoryId: 'cat-leg-raises',
    metricType: 'reps',
    targetValue: 12,
    defaultSets: 3,
    defaultRestSec: 45,
    gymIds: ALL_GYMS,
    referenceUrl: 'https://www.youtube.com/results?search_query=seated+pike+compression+leg+lifts',
    referenceLabel: 'Search pike compression',
    notes: 'Sit tall, hands beside knees or mid-thigh, keep knees locked and avoid leaning back.',
  },
  {
    id: 'ex-candle-lower',
    name: 'Bench Dragon-Flag / Candle Lowers',
    categoryId: 'cat-leg-raises',
    metricType: 'reps',
    targetValue: 6,
    defaultSets: 3,
    defaultRestSec: 60,
    gymIds: ['gym-member', 'gym-office-1'],
    referenceUrl: 'https://www.youtube.com/results?search_query=candlestick+lowering+eccentric+bench',
    referenceLabel: 'Search candle lowers',
    notes: 'Hold behind the bench edge and lower slowly in one clean line from shoulders to ankles.',
  },
  // Pistons
  {
    id: 'ex-hanging-piston',
    name: 'Hanging Knee-to-Chest Pistons',
    categoryId: 'cat-pistons',
    metricType: 'reps',
    targetValue: 10,
    defaultSets: 3,
    defaultRestSec: 60,
    gymIds: BAR_GYMS,
    referenceUrl: 'https://www.youtube.com/results?search_query=aerial+piston+conditioning+drill',
    referenceLabel: 'Search piston drills',
    notes: 'Alternate driving one knee high while extending the other straight with crisp control.',
  },
  {
    id: 'ex-floor-piston',
    name: 'Supine Hollow Pistons',
    categoryId: 'cat-pistons',
    metricType: 'duration',
    targetValue: 40,
    defaultSets: 3,
    defaultRestSec: 45,
    gymIds: ALL_GYMS,
    referenceUrl: 'https://www.youtube.com/results?search_query=hollow+body+single+leg+piston+switches',
    referenceLabel: 'Search hollow pistons',
    notes: 'Stay in a tight hollow dish on the mat while pumping straight legs alternately.',
  },
  {
    id: 'ex-band-piston',
    name: 'Banded Standing Hip Flexor Pistons',
    categoryId: 'cat-pistons',
    metricType: 'reps',
    targetValue: 12,
    defaultSets: 3,
    defaultRestSec: 40,
    gymIds: ['gym-member', 'gym-office-2', 'gym-office-4'],
    referenceUrl: 'https://www.youtube.com/results?search_query=banded+hip+flexor+march+piston',
    referenceLabel: 'Search banded hip lifts',
    notes: 'Place mini band around feet. Drive knee above hip height and hold 1 second at top.',
  },
  // Evil Straddles
  {
    id: 'ex-seated-straddle-lifts',
    name: 'Seated Straddle Compression Lifts',
    categoryId: 'cat-evil-straddles',
    metricType: 'reps',
    targetValue: 10,
    defaultSets: 3,
    defaultRestSec: 45,
    gymIds: ALL_GYMS,
    referenceUrl: 'https://www.youtube.com/results?search_query=seated+straddle+lifts+aerial+conditioning',
    referenceLabel: 'Search straddle lifts',
    notes: 'Hands forward between legs for spice. Keep quads firing and heels hovering softly.',
  },
  {
    id: 'ex-straddle-hold',
    name: 'Floor Straddle Hover Hold',
    categoryId: 'cat-evil-straddles',
    metricType: 'duration',
    targetValue: 20,
    defaultSets: 3,
    defaultRestSec: 60,
    gymIds: ALL_GYMS,
    referenceUrl: 'https://www.youtube.com/results?search_query=evil+straddle+compression+hold',
    referenceLabel: 'Search straddle hover',
    notes: 'Lift both straight legs wide off the floor and smile through the hip flexor burn.',
  },
  {
    id: 'ex-hanging-straddle',
    name: 'Hanging Straddle-Ups (Slow Negatives)',
    categoryId: 'cat-evil-straddles',
    metricType: 'reps',
    targetValue: 5,
    defaultSets: 3,
    defaultRestSec: 90,
    gymIds: BAR_GYMS,
    referenceUrl: 'https://www.youtube.com/results?search_query=hanging+straddle+ups+aerial+inversion+prep',
    referenceLabel: 'Search hanging straddles',
    notes: 'Tuck pelvis, bring wide straight legs up smoothly, and resist gravity on the descent.',
  },
  // Shoulder Conditioning
  {
    id: 'ex-scap-pullup',
    name: 'Scapular Pull-Up Shrugs',
    categoryId: 'cat-shoulders',
    metricType: 'reps',
    targetValue: 10,
    defaultSets: 3,
    defaultRestSec: 45,
    gymIds: BAR_GYMS,
    referenceUrl: 'https://www.youtube.com/results?search_query=scapular+pull+ups+aerial+shoulder',
    referenceLabel: 'Search scap pull-ups',
    notes: 'Arms stay completely straight. Move strictly through shoulder depression and elevation.',
  },
  {
    id: 'ex-face-pull',
    name: 'Cable Face Pulls',
    categoryId: 'cat-shoulders',
    metricType: 'reps',
    targetValue: 15,
    defaultSets: 3,
    defaultRestSec: 45,
    gymIds: CABLE_GYMS,
    referenceUrl: 'https://www.youtube.com/results?search_query=cable+face+pulls+external+rotation',
    referenceLabel: 'Search face pulls',
    notes: 'Lead with thumbs back toward ears and squeeze rear delts for 1 full beat.',
  },
  {
    id: 'ex-cuban-press',
    name: 'Light Dumbbell Y-T-W Raises',
    categoryId: 'cat-shoulders',
    metricType: 'reps',
    targetValue: 8,
    defaultSets: 2,
    defaultRestSec: 45,
    gymIds: DB_GYMS,
    referenceUrl: 'https://www.youtube.com/results?search_query=dumbbell+ytw+shoulder+conditioning',
    referenceLabel: 'Search Y-T-W raises',
    notes: 'Go very light (1–3 kg) on a bench or hinge forward and pause at the top of each letter.',
  },
];

export const STARTER_WORKOUTS: StarterWorkout[] = [
  {
    id: 'wo-aerial-prep',
    name: 'Full Aerial Prep',
    description: 'Balanced regular-gym session hitting physio, shoulders, pull-ups, core, and straddle compression.',
    exerciseIds: [
      'ex-forearm-prep',
      'ex-scap-pullup',
      'ex-strict-pullup',
      'ex-hollow-hold',
      'ex-hanging-leg-raise',
      'ex-seated-straddle-lifts',
    ],
    preferredGymId: 'gym-member',
  },
  {
    id: 'wo-office-minimal',
    name: 'Office Floor Quickie',
    description: 'No pull-up bar needed—compression, pistons, physio, and core ready for any small office gym.',
    exerciseIds: [
      'ex-forearm-prep',
      'ex-hollow-hold',
      'ex-floor-piston',
      'ex-floor-leg-lift',
      'ex-straddle-hold',
    ],
    preferredGymId: 'gym-office-4',
  },
];
