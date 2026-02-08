import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import Quiz from "../../pages/Quiz";
import { AppContext } from "../../App";
import type { AppContextType } from "../../types";
import { LearningStyle, LoopResponse } from "../../types";

const mockExplainQuizResults = vi.fn();
vi.mock("../../services/geminiService", () => ({
  explainQuizResults: (...args: unknown[]) => mockExplainQuizResults(...args),
}));

const defaultState = {
  userProfile: { name: "", email: "", avatar: null, age: 13 },
  learningStyle: LearningStyle.VISUAL,
  currentResult: null as LoopResponse | null,
  isGenerating: false,
  activeMission: null,
  aiHistory: [],
  notebookHistory: [],
  flashcardsHistory: [],
  studyPlan: [],
  subjects: [],
  liveHistory: [],
  gamification: {
    xp: 0,
    level: 1,
    streak: 0,
    challenges: [],
    pet: { name: "Loop", stage: "BABY", mood: "HAPPY" },
  },
  pomodoro: { timeLeft: 25 * 60, isActive: false, mode: "FOCUS" as const, completedCount: 0 },
};

const mockContextValue = {
  state: defaultState,
  setResult: vi.fn(),
  setIsGenerating: vi.fn(),
  setActiveMission: vi.fn(),
  deleteAiResult: vi.fn(),
  setUserProfile: vi.fn(),
  setLearningStyle: vi.fn(),
  setNotebookHistory: vi.fn(),
  setAiHistory: vi.fn(),
  addNote: vi.fn(),
  deleteNote: vi.fn(),
  deleteFlashcardDeck: vi.fn(),
  addStudyTask: vi.fn(),
  deleteStudyTask: vi.fn(),
  addSubject: vi.fn(),
  editSubject: vi.fn(),
  deleteSubject: vi.fn(),
  addLiveSession: vi.fn(),
  deleteLiveSession: vi.fn(),
  updateXP: vi.fn(),
  togglePomodoro: vi.fn(),
  resetPomodoro: vi.fn(),
  switchPomodoroMode: vi.fn(),
};

const quizResult: LoopResponse = {
  id: "quiz-result-1",
  title: "Geography Quiz",
  summary: "A short summary.",
  outline: [],
  flashcards: [],
  studyPlan: [],
  activities: [],
  quiz: [
    {
      question: "What is the capital of France?",
      options: ["London", "Paris", "Berlin", "Madrid"],
      correctAnswer: 1,
      conceptTag: "Geography",
    },
    {
      question: "Which planet is closest to the Sun?",
      options: ["Venus", "Mercury", "Earth", "Mars"],
      correctAnswer: 1,
      conceptTag: "Science",
    },
  ],
  timestamp: Date.now(),
};

function renderQuiz(overrides?: { state?: typeof defaultState }) {
  const state = overrides?.state ?? { ...defaultState, currentResult: quizResult };
  const value = { ...mockContextValue, state } as AppContextType;
  return render(
    <AppContext.Provider value={value}>
      <MemoryRouter initialEntries={["/quiz"]}>
        <Routes>
          <Route path="/quiz" element={<Quiz />} />
          <Route path="/generator" element={<div data-testid="generator-page">Generator</div>} />
          <Route path="/results" element={<div data-testid="results-page">Results</div>} />
        </Routes>
      </MemoryRouter>
    </AppContext.Provider>
  );
}

describe("Quiz", () => {
  beforeEach(() => {
    mockExplainQuizResults.mockReset();
    mockExplainQuizResults.mockResolvedValue([
      "Paris is the capital of France.",
      "Mercury is the closest planet to the Sun.",
    ]);
  });

  it("redirects to generator when currentResult is null", () => {
    renderQuiz({ state: { ...defaultState, currentResult: null } });
    expect(screen.getByTestId("generator-page")).toBeInTheDocument();
  });

  it("shows No Quiz Generated when quiz is empty", () => {
    const noQuizResult: LoopResponse = {
      ...quizResult,
      quiz: [],
    };
    renderQuiz({ state: { ...defaultState, currentResult: noQuizResult } });
    expect(screen.getByText("No Quiz Generated")).toBeInTheDocument();
  });

  it("shows first question and Next Question button", () => {
    renderQuiz();
    expect(screen.getByText("What is the capital of France?")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Next Question/i })).toBeInTheDocument();
  });

  it("shows score and Review your answers after completing quiz, then AI explanations", async () => {
    renderQuiz();

    // Question 1: select Paris (index 1), Next
    fireEvent.click(screen.getByText("Paris"));
    fireEvent.click(screen.getByRole("button", { name: /Next Question/i }));

    await waitFor(() => {
      expect(screen.getByText("Which planet is closest to the Sun?")).toBeInTheDocument();
    });

    // Question 2: select Mercury (index 1), Finish
    fireEvent.click(screen.getByText("Mercury"));
    fireEvent.click(screen.getByRole("button", { name: /Finish Quiz/i }));

    await waitFor(() => {
      expect(screen.getByText("Quiz Complete!")).toBeInTheDocument();
    });
    expect(screen.getByText(/2 \/ 2/)).toBeInTheDocument();
    expect(screen.getByText("Review your answers")).toBeInTheDocument();

    await waitFor(() => {
      expect(mockExplainQuizResults).toHaveBeenCalledWith(quizResult.quiz, [1, 1]);
    });

    await waitFor(() => {
      expect(screen.getByText("Paris is the capital of France.")).toBeInTheDocument();
    });
    expect(screen.getByText("Mercury is the closest planet to the Sun.")).toBeInTheDocument();
  });

  it("Retry resets quiz and clears explanations", async () => {
    renderQuiz();

    fireEvent.click(screen.getByText("Paris"));
    fireEvent.click(screen.getByRole("button", { name: /Next Question/i }));
    await waitFor(() => {
      expect(screen.getByText("Which planet is closest to the Sun?")).toBeInTheDocument();
    });
    fireEvent.click(screen.getByText("Mercury"));
    fireEvent.click(screen.getByRole("button", { name: /Finish Quiz/i }));

    await waitFor(() => {
      expect(screen.getByText("Quiz Complete!")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /Retry/i }));

    await waitFor(() => {
      expect(screen.getByText("What is the capital of France?")).toBeInTheDocument();
    });
    expect(screen.queryByText("Quiz Complete!")).not.toBeInTheDocument();
  });
});
