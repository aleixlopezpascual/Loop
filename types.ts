export enum LearningStyle {
  VISUAL = "Visual",
  PLAYFUL = "Playful",
  STRUCTURED = "Structured",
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

export type PlannerEventType = "CLASS" | "EXTRACURRICULAR" | "SICK_DAY" | "DOCTOR_APPOINTMENT";

export interface PlannerEvent {
  id: string;
  creatorId: string;
  studentId?: string | null;
  classId?: string | null;
  type: PlannerEventType;
  title: string;
  day: string;
  hour: number;
  /** End hour (inclusive). If set, event runs from hour to endHour. */
  endHour?: number | null;
  /** If true, event is all-day (no specific time). */
  allDay?: boolean | null;
  /** If set, event is one-time on this date (YYYY-MM-DD); if null, event is recurring weekly */
  eventDate?: string | null;
  createdAt: number;
}

export interface Activity {
  title: string;
  description: string;
  expectedOutput?: string;
}

export interface QuizQuestion {
  question: string;
  options: string[];
  correctAnswer: number;
  conceptTag?: string;
  explanation?: string;
}

export interface LoopResponse {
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

/** Single attachment (image/drawing) with optional position and size for editor. */
export interface AttachmentItem {
  src: string;
  width?: number;
  height?: number;
  x?: number;
  y?: number;
}

export interface Note {
  id: string;
  title: string;
  date: string;
  content: string;
  attachments: AttachmentItem[];
}

export interface FlashcardDeck {
  id: string;
  title: string;
  date: string;
  cards: Flashcard[];
}

export interface LiveSession {
  id: string;
  topic: string;
  date?: string;
  duration?: string;
  durationMs?: number;
  startedAt?: number;
  endedAt?: number;
  userId?: string;
  classId?: string | null;
  missionId?: string | null;
  transcript?: string | null;
  summary?: string | null;
}

export interface CommunityPost {
  id: string;
  title: string;
  author: string;
  likes: number;
  tags: string[];
  description: string;
}

/** DB-backed community note with author, like count, and current user's like status. */
export interface CommunityNote {
  id: string;
  notebookId: string;
  userId: string;
  authorName: string;
  title: string;
  description: string;
  tags: string[];
  createdAt: number;
  likeCount: number;
  userLiked: boolean;
}

// GAMIFICATION TYPES
export type PetStage = "EGG" | "BABY" | "EXPERT";

export interface PetState {
  name: string;
  stage: PetStage;
  mood: "HAPPY" | "SLEEPING" | "TALKING";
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
  mode: "FOCUS" | "BREAK";
  completedCount: number;
}

export interface AppState {
  userProfile: UserProfile;
  learningStyle: LearningStyle;
  currentResult: LoopResponse | null;
  isGenerating: boolean;
  activeMission: Mission | null;

  // History States
  aiHistory: LoopResponse[];
  notebookHistory: Note[];
  flashcardsHistory: FlashcardDeck[];
  studyPlan: StudyTask[]; // Active custom plan
  subjects: Subject[]; // Custom subjects list
  liveHistory: LiveSession[];

  gamification: GamificationState;
  pomodoro: PomodoroState;
}

export type UserRole = "TEACHER" | "STUDENT" | "PARENT";

export interface UserAccount {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatar?: string | null;
  createdAt: number;
}

export interface Classroom {
  id: string;
  name: string;
  grade?: string;
  subject?: string;
  teacherId: string;
  joinCode: string;
  createdAt: number;
}

export interface ClassMember {
  id: string;
  classId: string;
  userId: string;
  role: UserRole;
  joinedAt: number;
}

export type MissionStatus = "DRAFT" | "ASSIGNED";

export interface Mission {
  id: string;
  classId: string;
  title: string;
  evaluationCriteria?: string;
  evaluationFiles?: { path: string; name: string; url?: string; mimeType?: string }[];
  status: MissionStatus;
  teacherId: string;
  dueDate?: string;
  createdAt: number;
  updatedAt: number;
  content: LoopResponse;
  sourceUrl?: string;
  sourceNotes?: string;
  sourceFiles?: { path: string; name: string; url?: string }[];
}

export interface SubmissionConceptStat {
  concept: string;
  correct: number;
  total: number;
}

export interface MissionSubmission {
  id: string;
  classId: string;
  missionId: string;
  studentId: string;
  score: number;
  total: number;
  concepts: SubmissionConceptStat[];
  completedAt: number;
}

export interface ActivitySubmission {
  id: string;
  classId: string;
  missionId: string;
  studentId: string;
  activityIndex: number;
  response: string;
  score: number;
  feedback: string;
  createdAt: number;
}

export interface MissionProgress {
  id: string;
  classId: string;
  missionId: string;
  studentId: string;
  completedActivities: number[];
  updatedAt: number;
}

export interface ClassPulseStat {
  concept: string;
  accuracy: number;
  correct: number;
  total: number;
}

export interface ClassPulse {
  classId: string;
  missionId: string;
  completionRate: number;
  averageScore: number;
  conceptStats: ClassPulseStat[];
}

export interface ActivityPulseStat {
  activityIndex: number;
  averageScore: number;
  submissionsCount: number;
}

export interface ActivityPulse {
  classId: string;
  missionId: string;
  averageScore: number;
  submissionsCount: number;
  activityStats: ActivityPulseStat[];
}

export interface StudentRisk {
  name: string;
  reason: string;
}

export interface ClassInsights {
  keyMisconceptions: string[];
  recommendedReteachConcept: string;
  suggestedFollowUpActivity: string;
  studentsAtRisk: StudentRisk[];
}

export interface StudentReportProfile {
  userId: string;
  name: string;
  email: string;
  classIds: string[];
}

export interface StudentInterventions {
  trendSummary: string;
  interventions: string[];
}

export interface ParentStudentLink {
  parentId: string;
  studentId: string;
  consentedAt: number | null;
  consentPolicyVersion: string | null;
  createdAt: number;
}

export interface ParentInvite {
  id: string;
  parentId: string;
  parentEmail?: string;
  childEmail: string;
  childName: string | null;
  token: string;
  createdAt: number;
}

export interface ParentTeacherThread {
  id: string;
  parentId: string;
  teacherId: string;
  studentId: string | null;
  createdAt: number;
  updatedAt: number;
}

export interface ParentTeacherMessage {
  id: string;
  threadId: string;
  senderId: string;
  body: string;
  createdAt: number;
}

export interface ParentTeacherThreadWithNames extends ParentTeacherThread {
  teacherName?: string;
  parentName?: string;
  studentName?: string | null;
}

export type AppContextType = {
  state: AppState;
  setUserProfile: (profile: UserProfile) => void;
  setLearningStyle: (style: LearningStyle) => void;
  setResult: (result: LoopResponse) => void;
  setIsGenerating: (isGenerating: boolean) => void;
  setActiveMission: (mission: Mission | null) => void;

  // Actions
  setNotebookHistory: (notes: Note[]) => void;
  setAiHistory: (guides: LoopResponse[]) => void;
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
