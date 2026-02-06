import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import Generator from "../../pages/Generator";
import { AppContext } from "../../App";
import { AuthContext } from "../../context/AuthContext";
import type { AppContextType } from "../../types";
import { LearningStyle, LekoResponse } from "../../types";

const mockGenerateStudyMaterial = vi.fn();
vi.mock("../../services/geminiService", () => ({
  generateStudyMaterial: (...args: unknown[]) => mockGenerateStudyMaterial(...args),
}));

const mockDeleteStudyGuide = vi.fn();
vi.mock("../../services/notebookService", () => ({
  saveStudyGuide: vi.fn(),
  deleteStudyGuide: (...args: unknown[]) => mockDeleteStudyGuide(...args),
}));

const mockSetResult = vi.fn();
const mockSetIsGenerating = vi.fn();

const defaultState = {
  userProfile: { name: "", email: "", avatar: null, age: 13 },
  learningStyle: LearningStyle.VISUAL,
  currentResult: null,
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
    pet: { name: "Leko", stage: "BABY", mood: "HAPPY" },
  },
  pomodoro: { timeLeft: 25 * 60, isActive: false, mode: "FOCUS" as const, completedCount: 0 },
};

const mockDeleteAiResult = vi.fn();
const mockContextValue = {
  state: defaultState,
  setResult: mockSetResult,
  setIsGenerating: mockSetIsGenerating,
  setActiveMission: vi.fn(),
  deleteAiResult: mockDeleteAiResult,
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

function renderGenerator(
  initialEntry = "/generator",
  overrides?: { state?: typeof defaultState; authUser?: { id: string } | null }
) {
  const state = overrides?.state ?? defaultState;
  const authUser = overrides?.authUser !== undefined ? overrides.authUser : null;
  const value = { ...mockContextValue, state } as AppContextType;
  const authValue = {
    user: authUser,
    profile: null,
    role: "STUDENT" as const,
    loading: false,
    signUp: vi.fn(),
    signIn: vi.fn(),
    signOutUser: vi.fn(),
    updateProfile: vi.fn(),
    updatePassword: vi.fn(),
  };
  return render(
    <AuthContext.Provider value={authValue as never}>
      <AppContext.Provider value={value}>
        <MemoryRouter initialEntries={[initialEntry]}>
          <Routes>
            <Route path="/generator" element={<Generator />} />
            <Route path="/toolkit" element={<div data-testid="toolkit-page">Toolkit</div>} />
          </Routes>
        </MemoryRouter>
      </AppContext.Provider>
    </AuthContext.Provider>
  );
}

// Generator uses useNavigate() from the router; we can't inject mockNavigate without changing the component.
// So we assert setResult and setIsGenerating calls and (optionally) that we don't navigate on error.
// For "navigate to results" we could use a wrapper that uses Router with createMemoryHistory and then
// check history. For simplicity we assert the main effects: generateStudyMaterial called, setResult called
// with result that has id and timestamp, setIsGenerating(true) then setIsGenerating(false).

describe("Generator", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders main UI: heading, inputs, submit button", () => {
    renderGenerator();
    expect(screen.getByRole("heading", { name: /create new outline/i })).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/paste lecture notes/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/https:\/\/en\.wikipedia/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Generate Material/i })).toBeInTheDocument();
  });

  it("submit with text calls generateStudyMaterial, setResult, and setIsGenerating", async () => {
    const apiResult: LekoResponse = {
      id: "api-1",
      title: "API Title",
      summary: "Summary",
      outline: [],
      flashcards: [],
      studyPlan: [],
      activities: [],
      quiz: [],
      timestamp: 0,
    };
    mockGenerateStudyMaterial.mockResolvedValueOnce(apiResult);

    renderGenerator();
    const textarea = screen.getByPlaceholderText(/Paste lecture notes/i);
    fireEvent.change(textarea, { target: { value: "My notes" } });
    const submitBtn = screen.getByRole("button", { name: /Generate Material/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(mockGenerateStudyMaterial).toHaveBeenCalledTimes(1);
      expect(mockGenerateStudyMaterial).toHaveBeenCalledWith(
        "User Notes:\nMy notes",
        undefined,
        LearningStyle.VISUAL,
        undefined,
        { videoBase64: undefined, videoMimeType: undefined }
      );
    });
    expect(mockSetIsGenerating).toHaveBeenCalledWith(true);
    await waitFor(() => {
      expect(mockSetResult).toHaveBeenCalledTimes(1);
      const [result] = mockSetResult.mock.calls[0];
      expect(result.title).toBe("API Title");
      expect(result.id).toBeDefined();
      expect(result.timestamp).toBeDefined();
    });
    expect(mockSetIsGenerating).toHaveBeenCalledWith(false);
  });

  it("submit button is disabled when form is empty", () => {
    renderGenerator();
    const submitBtn = screen.getByRole("button", { name: /Generate Material/i });
    expect(submitBtn).toBeDisabled();
  });

  it("when generateStudyMaterial throws, setIsGenerating(false) and does not call setResult", async () => {
    mockGenerateStudyMaterial.mockRejectedValueOnce(new Error("API error"));
    const alertSpy = vi.spyOn(globalThis, "alert").mockImplementation(() => {});

    renderGenerator();
    fireEvent.change(screen.getByPlaceholderText(/Paste lecture notes/i), {
      target: { value: "Notes" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Generate Material/i }));

    await waitFor(() => {
      expect(mockSetIsGenerating).toHaveBeenCalledWith(false);
    });
    expect(mockSetResult).not.toHaveBeenCalled();
    expect(alertSpy).toHaveBeenCalledWith("Something went wrong with Leko! Please try again.");
    alertSpy.mockRestore();
  });

  it("clicking delete on a history item calls deleteStudyGuide when user is logged in and deleteAiResult", async () => {
    const historyItem: LekoResponse = {
      id: "guide-1",
      title: "To Delete",
      summary: "S",
      outline: [],
      flashcards: [],
      studyPlan: [],
      activities: [],
      quiz: [],
      timestamp: 1,
    };
    const stateWithHistory = {
      ...defaultState,
      aiHistory: [historyItem],
    };
    mockDeleteStudyGuide.mockResolvedValueOnce(undefined);

    renderGenerator("/generator", {
      state: stateWithHistory,
      authUser: { id: "user-1" },
    });

    const itemCard = screen.getByText("To Delete").closest("div.flex");
    expect(itemCard).toBeInTheDocument();
    const deleteBtn = itemCard!.querySelector("button");
    expect(deleteBtn).toBeInTheDocument();
    fireEvent.click(deleteBtn!);

    await waitFor(() => {
      expect(mockDeleteStudyGuide).toHaveBeenCalledWith("user-1", "guide-1");
    });
    expect(mockDeleteAiResult).toHaveBeenCalledWith("guide-1");
  });
});
