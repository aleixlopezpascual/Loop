/* eslint-disable react-refresh/only-export-components */
import React, { useState, createContext, useEffect } from "react";
import { HashRouter, Routes, Route, Navigate } from "react-router-dom";
import Layout from "./components/Layout";
import RequireAuth from "./components/RequireAuth";
import RequireRole from "./components/RequireRole";
import Home from "./pages/Home";
import Generator from "./pages/Generator";
import Results from "./pages/Results";
import StudyPlan from "./pages/StudyPlan";
import Settings from "./pages/Settings";
import LiveClass from "./pages/LiveClass";
import Quiz from "./pages/Quiz";
import Presentation from "./pages/Presentation";
import SmartNotebook from "./pages/SmartNotebook";
import Toolkit from "./pages/Toolkit";
import Auth from "./pages/Auth";
import AuthSuccess from "./pages/AuthSuccess";
import TeacherDashboard from "./pages/TeacherDashboard";
import TeacherStudentReports from "./pages/TeacherStudentReports";
import StudentReportDetail from "./pages/StudentReportDetail";
import ParentDashboard from "./pages/ParentDashboard";
import ParentStudentReports from "./pages/ParentStudentReports";
import ParentTeacherChat from "./pages/ParentTeacherChat";
import TeacherParentChat from "./pages/TeacherParentChat";
import ClassDetail from "./pages/ClassDetail";
import MissionBuilder from "./pages/MissionBuilder";
import StudentDashboard from "./pages/StudentDashboard";
import MissionDetail from "./pages/MissionDetail";
import { AuthProvider } from "./context/AuthContext";
import { useAuth } from "./hooks/useAuth";
import {
  LearningStyle,
  AppState,
  AppContextType,
  LekoResponse,
  UserProfile,
  Note,
  FlashcardDeck,
  StudyTask,
  LiveSession,
  Subject,
  Mission,
} from "./types";

// Mock Data for Initial State
const INITIAL_NOTES: Note[] = [
  {
    id: "1",
    title: "Biology Class - Cells",
    date: "Oct 24",
    content: "The mitochondria is the powerhouse of the cell.",
    attachments: [],
  },
  {
    id: "2",
    title: "History Project Ideas",
    date: "Oct 22",
    content: "Focus on the Roman Empire architecture.",
    attachments: [],
  },
];

const INITIAL_DECKS: FlashcardDeck[] = [
  {
    id: "1",
    title: "French Vocabulary",
    date: "Oct 24",
    cards: [
      { front: "Bonjour", back: "Hello" },
      { front: "Chat", back: "Cat" },
    ],
  },
  {
    id: "2",
    title: "Chemical Elements",
    date: "Oct 22",
    cards: [
      { front: "H", back: "Hydrogen" },
      { front: "O", back: "Oxygen" },
    ],
  },
];

const INITIAL_TASKS: StudyTask[] = [
  {
    id: "1",
    title: "Math Homework",
    day: "Mon",
    hour: 14,
    subject: { name: "Math", color: "#ef4444" },
    completed: false,
  },
  {
    id: "2",
    title: "Read History Ch. 4",
    day: "Tue",
    hour: 10,
    subject: { name: "History", color: "#eab308" },
    completed: false,
  },
];

const INITIAL_SUBJECTS: Subject[] = [
  { name: "Math", color: "#ef4444" },
  { name: "Science", color: "#22c55e" },
  { name: "History", color: "#eab308" },
  { name: "English", color: "#3b82f6" },
  { name: "Art", color: "#a855f7" },
];

const INITIAL_LIVE: LiveSession[] = [
  { id: "1", date: "Oct 24", duration: "15:30", topic: "Science Q&A" },
  { id: "2", date: "Oct 20", duration: "08:45", topic: "Math Help" },
];

const initialState: AppState = {
  userProfile: {
    name: "",
    email: "",
    avatar: null,
    age: 13,
  },
  learningStyle: LearningStyle.VISUAL,
  currentResult: null,
  isGenerating: false,
  activeMission: null,

  // History States
  aiHistory: [],
  notebookHistory: INITIAL_NOTES,
  flashcardsHistory: INITIAL_DECKS,
  studyPlan: INITIAL_TASKS,
  subjects: INITIAL_SUBJECTS,
  liveHistory: INITIAL_LIVE,

  gamification: {
    xp: 350,
    level: 2,
    streak: 5,
    challenges: [],
    pet: { name: "Leko", stage: "BABY", mood: "HAPPY" },
  },
  pomodoro: {
    timeLeft: 25 * 60,
    isActive: false,
    mode: "FOCUS",
    completedCount: 0,
  },
};

export const AppContext = createContext<AppContextType>({} as AppContextType);

export const getInitialAppState = (): AppState => {
  const savedProfile = localStorage.getItem("leko_profile");
  const lastPomodoroDate = localStorage.getItem("leko_pomodoro_date");
  const today = new Date().toDateString();
  const shouldResetPomodoro = lastPomodoroDate !== today;
  const savedSubjects = localStorage.getItem("leko_subjects");
  return {
    ...initialState,
    userProfile: savedProfile ? JSON.parse(savedProfile) : initialState.userProfile,
    subjects: savedSubjects ? JSON.parse(savedSubjects) : initialState.subjects,
    pomodoro: {
      ...initialState.pomodoro,
      completedCount: shouldResetPomodoro
        ? 0
        : parseInt(localStorage.getItem("leko_pomodoro_count") || "0"),
    },
  };
};

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<AppState>(getInitialAppState);

  // Persistence Effects
  useEffect(() => {
    localStorage.setItem("leko_profile", JSON.stringify(state.userProfile));
  }, [state.userProfile]);

  useEffect(() => {
    localStorage.setItem("leko_subjects", JSON.stringify(state.subjects));
  }, [state.subjects]);

  useEffect(() => {
    localStorage.setItem("leko_pomodoro_date", new Date().toDateString());
    localStorage.setItem("leko_pomodoro_count", state.pomodoro.completedCount.toString());
  }, [state.pomodoro.completedCount]);

  const setUserProfile = (profile: UserProfile) =>
    setState((prev) => ({ ...prev, userProfile: profile }));
  const setLearningStyle = (style: LearningStyle) =>
    setState((prev) => ({ ...prev, learningStyle: style }));
  const setResult = (result: LekoResponse) => {
    setState((prev) => {
      const history = prev.aiHistory.filter((h) => h.id !== result.id);
      return {
        ...prev,
        currentResult: result,
        aiHistory: [result, ...history],
      };
    });
  };
  const setIsGenerating = (isGenerating: boolean) =>
    setState((prev) => ({ ...prev, isGenerating }));
  const setActiveMission = (mission: Mission | null) =>
    setState((prev) => ({ ...prev, activeMission: mission }));

  // Actions
  const addNote = (note: Note) =>
    setState((prev) => ({ ...prev, notebookHistory: [note, ...prev.notebookHistory] }));
  const deleteNote = (id: string) =>
    setState((prev) => ({
      ...prev,
      notebookHistory: prev.notebookHistory.filter((n) => n.id !== id),
    }));

  const deleteFlashcardDeck = (id: string) =>
    setState((prev) => ({
      ...prev,
      flashcardsHistory: prev.flashcardsHistory.filter((d) => d.id !== id),
    }));

  const deleteAiResult = (id: string) =>
    setState((prev) => ({
      ...prev,
      aiHistory: prev.aiHistory.filter((r) => r.id !== id),
      currentResult: prev.currentResult?.id === id ? null : prev.currentResult,
    }));

  const addStudyTask = (task: StudyTask) =>
    setState((prev) => ({ ...prev, studyPlan: [...prev.studyPlan, task] }));
  const deleteStudyTask = (id: string) =>
    setState((prev) => ({ ...prev, studyPlan: prev.studyPlan.filter((t) => t.id !== id) }));

  // Subject Actions
  const addSubject = (subject: Subject) =>
    setState((prev) => ({ ...prev, subjects: [...prev.subjects, subject] }));
  const editSubject = (oldName: string, newSubject: Subject) =>
    setState((prev) => ({
      ...prev,
      subjects: prev.subjects.map((s) => (s.name === oldName ? newSubject : s)),
      // Update linked tasks
      studyPlan: prev.studyPlan.map((t) =>
        t.subject.name === oldName ? { ...t, subject: newSubject } : t
      ),
    }));
  const deleteSubject = (name: string) =>
    setState((prev) => ({
      ...prev,
      subjects: prev.subjects.filter((s) => s.name !== name),
      studyPlan: prev.studyPlan.filter((t) => t.subject.name !== name), // Optional: Remove tasks or keep them orphan? Removing for consistency.
    }));

  const addLiveSession = (session: LiveSession) =>
    setState((prev) => ({ ...prev, liveHistory: [session, ...prev.liveHistory] }));
  const deleteLiveSession = (id: string) =>
    setState((prev) => ({ ...prev, liveHistory: prev.liveHistory.filter((s) => s.id !== id) }));

  const updateXP = (amount: number) =>
    setState((prev) => ({
      ...prev,
      gamification: { ...prev.gamification, xp: prev.gamification.xp + amount },
    }));

  // Pomodoro
  const togglePomodoro = () =>
    setState((prev) => ({
      ...prev,
      pomodoro: { ...prev.pomodoro, isActive: !prev.pomodoro.isActive },
    }));
  const resetPomodoro = () =>
    setState((prev) => ({
      ...prev,
      pomodoro: {
        ...prev.pomodoro,
        isActive: false,
        timeLeft: prev.pomodoro.mode === "FOCUS" ? 25 * 60 : 5 * 60,
      },
    }));
  const switchPomodoroMode = () =>
    setState((prev) => {
      const newMode = prev.pomodoro.mode === "FOCUS" ? "BREAK" : "FOCUS";
      return {
        ...prev,
        pomodoro: {
          ...prev.pomodoro,
          isActive: false,
          mode: newMode,
          timeLeft: newMode === "FOCUS" ? 25 * 60 : 5 * 60,
        },
      };
    });

  // Timer Effect
  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | null = null;
    if (state.pomodoro.isActive && state.pomodoro.timeLeft > 0) {
      interval = setInterval(() => {
        setState((prev) => ({
          ...prev,
          pomodoro: { ...prev.pomodoro, timeLeft: prev.pomodoro.timeLeft - 1 },
        }));
      }, 1000);
    } else if (state.pomodoro.timeLeft === 0 && state.pomodoro.isActive) {
      // Timer Done
      setState((prev) => {
        // Check if date changed during the session (e.g., crossing midnight)
        const now = new Date();
        const todayString = now.toDateString();
        const lastDate = localStorage.getItem("leko_pomodoro_date");

        let currentCount = prev.pomodoro.completedCount;
        if (lastDate && lastDate !== todayString) {
          currentCount = 0; // Reset for new day
        }

        const isFocus = prev.pomodoro.mode === "FOCUS";
        const newCount = isFocus ? currentCount + 1 : currentCount;

        return {
          ...prev,
          pomodoro: {
            ...prev.pomodoro,
            isActive: false,
            completedCount: newCount,
            mode: isFocus ? "BREAK" : "FOCUS",
            timeLeft: isFocus ? 5 * 60 : 25 * 60,
          },
          gamification: {
            ...prev.gamification,
            xp: prev.gamification.xp + (isFocus ? 50 : 10),
          },
        };
      });
    }
    return () => clearInterval(interval);
  }, [state.pomodoro.isActive, state.pomodoro.timeLeft]);

  const contextValue: AppContextType = {
    state,
    setUserProfile,
    setLearningStyle,
    setResult,
    setIsGenerating,
    setActiveMission,
    addNote,
    deleteNote,
    deleteFlashcardDeck,
    deleteAiResult,
    addStudyTask,
    deleteStudyTask,
    addSubject,
    editSubject,
    deleteSubject,
    addLiveSession,
    deleteLiveSession,
    updateXP,
    togglePomodoro,
    resetPomodoro,
    switchPomodoroMode,
  };

  return <AppContext.Provider value={contextValue}>{children}</AppContext.Provider>;
};

const SettingsGate: React.FC = () => {
  const { role, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="animate-spin rounded-full h-10 w-10 border-4 border-[#001d3d]/20 border-t-[#001d3d]" />
      </div>
    );
  }
  if (role === "STUDENT") {
    return <Navigate to="/student" replace />;
  }
  return <Settings />;
};

const App: React.FC = () => (
  <AuthProvider>
    <AppProvider>
      <HashRouter>
        <Layout>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/auth" element={<Auth />} />
            <Route path="/auth/success" element={<AuthSuccess />} />
            <Route
              path="/teacher"
              element={
                <RequireAuth>
                  <RequireRole role="TEACHER">
                    <TeacherDashboard />
                  </RequireRole>
                </RequireAuth>
              }
            />
            <Route
              path="/teacher/class/:classId"
              element={
                <RequireAuth>
                  <RequireRole role="TEACHER">
                    <ClassDetail />
                  </RequireRole>
                </RequireAuth>
              }
            />
            <Route
              path="/teacher/class/:classId/mission/new"
              element={
                <RequireAuth>
                  <RequireRole role="TEACHER">
                    <MissionBuilder />
                  </RequireRole>
                </RequireAuth>
              }
            />
            <Route
              path="/teacher/reports"
              element={
                <RequireAuth>
                  <RequireRole role="TEACHER">
                    <TeacherStudentReports />
                  </RequireRole>
                </RequireAuth>
              }
            />
            <Route
              path="/teacher/reports/student/:studentId"
              element={
                <RequireAuth>
                  <RequireRole role="TEACHER">
                    <StudentReportDetail />
                  </RequireRole>
                </RequireAuth>
              }
            />
            <Route
              path="/teacher/chat"
              element={
                <RequireAuth>
                  <RequireRole role="TEACHER">
                    <TeacherParentChat />
                  </RequireRole>
                </RequireAuth>
              }
            />
            <Route
              path="/parent"
              element={
                <RequireAuth>
                  <RequireRole role="PARENT">
                    <ParentDashboard />
                  </RequireRole>
                </RequireAuth>
              }
            />
            <Route
              path="/parent/reports"
              element={
                <RequireAuth>
                  <RequireRole role="PARENT">
                    <ParentStudentReports />
                  </RequireRole>
                </RequireAuth>
              }
            />
            <Route
              path="/parent/reports/student/:studentId"
              element={
                <RequireAuth>
                  <RequireRole role="PARENT">
                    <StudentReportDetail />
                  </RequireRole>
                </RequireAuth>
              }
            />
            <Route
              path="/parent/chat"
              element={
                <RequireAuth>
                  <RequireRole role="PARENT">
                    <ParentTeacherChat />
                  </RequireRole>
                </RequireAuth>
              }
            />
            <Route
              path="/student"
              element={
                <RequireAuth>
                  <RequireRole role="STUDENT">
                    <StudentDashboard />
                  </RequireRole>
                </RequireAuth>
              }
            />
            <Route
              path="/student/mission/:missionId"
              element={
                <RequireAuth>
                  <RequireRole role="STUDENT">
                    <MissionDetail />
                  </RequireRole>
                </RequireAuth>
              }
            />
            <Route
              path="/generator"
              element={
                <RequireAuth>
                  <Generator />
                </RequireAuth>
              }
            />
            <Route
              path="/results"
              element={
                <RequireAuth>
                  <Results />
                </RequireAuth>
              }
            />
            <Route
              path="/study-plan"
              element={
                <RequireAuth>
                  <StudyPlan />
                </RequireAuth>
              }
            />
            <Route
              path="/settings"
              element={
                <RequireAuth>
                  <SettingsGate />
                </RequireAuth>
              }
            />
            <Route
              path="/live"
              element={
                <RequireAuth>
                  <LiveClass />
                </RequireAuth>
              }
            />
            <Route
              path="/live/:sessionId"
              element={
                <RequireAuth>
                  <LiveClass />
                </RequireAuth>
              }
            />
            <Route
              path="/quiz"
              element={
                <RequireAuth>
                  <Quiz />
                </RequireAuth>
              }
            />
            <Route
              path="/presentation"
              element={
                <RequireAuth>
                  <Presentation />
                </RequireAuth>
              }
            />
            <Route
              path="/notebook"
              element={
                <RequireAuth>
                  <SmartNotebook />
                </RequireAuth>
              }
            />
            <Route
              path="/toolkit"
              element={
                <RequireAuth>
                  <Toolkit />
                </RequireAuth>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Layout>
      </HashRouter>
    </AppProvider>
  </AuthProvider>
);

export default App;
