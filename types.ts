export enum AgeGroup {
  CHILD = 'Child (5-10)',
  PRETEEN = 'Preteen (11-14)',
  TEEN = 'Teenager (15-18)',
  YOUNG_ADULT = 'Young Adult (18-25)',
  ADULT = 'Adults',
}

export enum LearningStyle {
  VISUAL = 'Visual',
  PLAYFUL = 'Playful',
  STRUCTURED = 'Structured',
}

export interface UserProfile {
  name: string;
  email: string;
  avatar: string | null;
  age: number;
}

export interface OutlinePoint {
  point: string;
  subpoints: string[];
  visualKeyword?: string;
}

export interface Flashcard {
  front: string;
  back: string;
}

export interface Subject {
  name: string;
  color: string;
}

export interface StudyTask {
  id: string;
  title: string;
  day: string;
  hour: number;
  subject: Subject;
  completed: boolean;
}

export interface Activity {
  title: string;
  description: string;
}

export interface QuizQuestion {
  question: string;
  options: string[];
  correctAnswer: number;
}

export interface LekoResponse {
  id: string; // Added ID for history tracking
  title: string;
  summary: string;
  outline: OutlinePoint[];
  flashcards: Flashcard[];
  studyPlan: { day: string; tasks: string[] }[]; // Keep original format for AI response
  activities: Activity[];
  quiz?: QuizQuestion[];
  timestamp: number;
}

export interface Note {
  id: string;
  title: string;
  date: string;
  content: string;
  attachments: string[];
}

export interface FlashcardDeck {
  id: string;
  title: string;
  date: string;
  cards: Flashcard[];
}

export interface LiveSession {
  id: string;
  date: string;
  duration: string;
  topic: string;
}

export interface CommunityPost {
  id: string;
  title: string;
  author: string;
  likes: number;
  tags: string[];
  ageGroup: AgeGroup;
  description: string;
}

// GAMIFICATION TYPES
export type PetStage = 'EGG' | 'BABY' | 'EXPERT';

export interface PetState {
  name: string;
  stage: PetStage;
  mood: 'HAPPY' | 'SLEEPING' | 'TALKING';
}

export interface Challenge {
  id: string;
  title: string;
  total: number;
  current: number;
  rewardXP: number;
  completed: boolean;
}

export interface GamificationState {
  xp: number;
  level: number; // 1: Beginner, 2: Student, 3: Expert
  streak: number;
  challenges: Challenge[];
  pet: PetState;
}

export interface PomodoroState {
  timeLeft: number;
  isActive: boolean;
  mode: 'FOCUS' | 'BREAK';
  completedCount: number;
}

export interface AppState {
  userProfile: UserProfile;
  ageGroup: AgeGroup;
  learningStyle: LearningStyle;
  currentResult: LekoResponse | null;
  isGenerating: boolean;
  
  // History States
  aiHistory: LekoResponse[];
  notebookHistory: Note[];
  flashcardsHistory: FlashcardDeck[];
  studyPlan: StudyTask[]; // Active custom plan
  subjects: Subject[]; // Custom subjects list
  liveHistory: LiveSession[];

  gamification: GamificationState;
  pomodoro: PomodoroState;
}

export type AppContextType = {
  state: AppState;
  setUserProfile: (profile: UserProfile) => void;
  setAgeGroup: (age: AgeGroup) => void;
  setLearningStyle: (style: LearningStyle) => void;
  setResult: (result: LekoResponse) => void;
  setIsGenerating: (isGenerating: boolean) => void;
  
  // Actions
  addNote: (note: Note) => void;
  deleteNote: (id: string) => void;
  deleteFlashcardDeck: (id: string) => void;
  deleteAiResult: (id: string) => void;
  addStudyTask: (task: StudyTask) => void;
  deleteStudyTask: (id: string) => void;
  
  // Subject Actions
  addSubject: (subject: Subject) => void;
  editSubject: (oldName: string, newSubject: Subject) => void;
  deleteSubject: (name: string) => void;

  addLiveSession: (session: LiveSession) => void;
  deleteLiveSession: (id: string) => void;
  
  updateXP: (amount: number) => void;
  togglePomodoro: () => void;
  resetPomodoro: () => void;
  switchPomodoroMode: () => void;
};