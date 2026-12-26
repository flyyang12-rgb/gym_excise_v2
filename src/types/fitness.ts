export type GoalKey = "muscleGain" | "fatLoss";
export type Frequency = 3 | 4 | 5;
export type ModuleKey = "training" | "equipment" | "stretch";
export type GuideTabKey = "steps" | "breathing" | "mistakes" | "alternative";

export type EquipmentKey =
  | "treadmill"
  | "elliptical"
  | "bike"
  | "cable"
  | "smith"
  | "bench"
  | "dumbbell";

export interface GoalConfigItem {
  label: string;
  reason: string;
  durationText: string;
}

export interface EquipmentItem {
  name: string;
  image: string;
  useFor: string[];
  simple: string;
  standard: string;
}

export interface CardioTimerSegment {
  label: string;
  durationSeconds: number;
}

export interface ExerciseItem {
  name: string;
  sets: string;
  note?: string;
  phase?: "warmup" | "strength" | "cardio";
  durationSeconds?: number;
  equipment?: EquipmentKey;
  extraEquipment?: EquipmentKey;
  timerSegments?: CardioTimerSegment[];
  stance?: string;
  grip?: string;
  firstMove?: string;
}

export interface WorkoutTemplate {
  title: string;
  focus: string;
  duration: string;
  warmupTitle: string;
  warmupText: string;
  tags: string[];
  exercises: ExerciseItem[];
  goal?: GoalKey;
}

export interface PlanScheduleEntry {
  day: string;
  type: "train" | "recovery";
  key: string;
}

export interface PlanWorkout extends WorkoutTemplate {
  id: string;
  day: string;
  type: "train" | "recovery";
  key: string;
}

export interface ExerciseMedia {
  src: string;
  alt: string;
  attribution: string;
  attributionUrl: string;
  approximate: boolean;
}

export interface ExerciseGuideResult {
  name: string;
  hasSpecificGuide: boolean;
  memoryCue: string;
  target: string;
  secondary: string[];
  steps: string[];
  breathing: string;
  mistakes: string[];
  alternative: string;
  media: ExerciseMedia | null;
}

export interface StretchMedia {
  type?: "video" | "image";
  src: string;
  poster: string;
  alt: string;
  attribution: string;
  attributionUrl: string;
  sourceUrl: string;
  approximate?: boolean;
  note?: string;
}

export interface StretchItem {
  id: string;
  title: string;
  area: string;
  seconds: number;
  sides: number;
  memoryCue: string;
  safetyNote: string;
  cue: string;
  steps: string[];
  avoid: string;
  media: StretchMedia | null;
}

export interface WarmupItem {
  id: string;
  title: string;
  area: string;
  suitableFor: string[];
  repetitions: string;
  tempo: string;
  breathing: string;
  memoryCue: string;
  safetyNote: string;
  cue: string;
  steps: string[];
  avoid: string;
  media: StretchMedia | null;
}

export interface TrainingNote {
  id: string;
  text: string;
  createdAt: string;
}

export type ProgressStore = Record<string, Record<string, Record<string, boolean>>>;

export interface UserProfileState {
  heightCm: number | null;
  weightKg: number | null;
  workStartTime: string;
  workEndTime: string;
  goal: GoalKey;
  trainDaysPerWeek: Frequency;
}

export interface BmiInfo {
  bmi: string;
  label: string;
  status: string;
}

export interface AiCoachAnswer {
  title: string;
  lead: string;
  steps: string[];
  warning: string;
}

export interface AiChatEntry {
  id: string;
  role: "user" | "assistant";
  text?: string;
  answer?: AiCoachAnswer;
}

export interface AiCoachContext {
  summary: string;
  profile: {
    heightCm: number | null;
    weightKg: number | null;
    bmi: string;
    bmiLabel: string;
    goal: string;
    trainDaysPerWeek: Frequency;
  };
  todayWorkout: {
    title: string;
    focus: string;
    duration: string;
    currentExercise: string;
    exercises: Array<{
      name: string;
      sets: string;
      note?: string;
    }>;
  } | null;
}
