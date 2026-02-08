import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Layout from "../../components/Layout";
import { AppContext } from "../../App";
import type { AppContextType } from "../../types";
import { LearningStyle } from "../../types";
import type { LoopResponse, PetStage } from "../../types";

const mockGetStudyGuides = vi.fn();
vi.mock("../../services/notebookService", () => ({
  getStudyGuides: (userId: string) => mockGetStudyGuides(userId),
}));

const mockUser = { id: "user-123", email: "student@test.com" } as unknown as { id: string };
const mockUseAuth = vi.fn();
vi.mock("../../hooks/useAuth", () => ({
  useAuth: () => mockUseAuth(),
}));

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
    pet: { name: "Loop", stage: "BABY" as PetStage, mood: "HAPPY" as const },
  },
  pomodoro: { timeLeft: 25 * 60, isActive: false, mode: "FOCUS" as const, completedCount: 0 },
};

const mockSetAiHistory = vi.fn();
const mockContextValue: AppContextType = {
  state: defaultState,
  setUserProfile: vi.fn(),
  setLearningStyle: vi.fn(),
  setResult: vi.fn(),
  setIsGenerating: vi.fn(),
  setActiveMission: vi.fn(),
  setNotebookHistory: vi.fn(),
  setAiHistory: mockSetAiHistory,
  addNote: vi.fn(),
  deleteNote: vi.fn(),
  deleteFlashcardDeck: vi.fn(),
  deleteAiResult: vi.fn(),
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

function renderLayout() {
  return render(
    <AppContext.Provider value={mockContextValue}>
      <MemoryRouter>
        <Layout>
          <div data-testid="layout-child">Child</div>
        </Layout>
      </MemoryRouter>
    </AppContext.Provider>
  );
}

describe("Layout", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseAuth.mockReturnValue({
      user: null,
      role: null,
      loading: false,
      signOutUser: vi.fn(),
    });
  });

  it("renders children", () => {
    renderLayout();
    expect(document.querySelector("[data-testid=layout-child]")).toBeInTheDocument();
  });

  it("when user is present, fetches study guides and calls setAiHistory", async () => {
    const guides: LoopResponse[] = [
      {
        id: "g1",
        title: "Guide One",
        summary: "S1",
        outline: [],
        flashcards: [],
        studyPlan: [],
        activities: [],
        quiz: [],
        timestamp: 1,
      },
    ];
    mockGetStudyGuides.mockResolvedValueOnce(guides);
    mockUseAuth.mockReturnValue({
      user: mockUser,
      role: "STUDENT",
      loading: false,
      signOutUser: vi.fn(),
    });

    renderLayout();

    await waitFor(() => {
      expect(mockGetStudyGuides).toHaveBeenCalledWith("user-123");
    });
    await waitFor(() => {
      expect(mockSetAiHistory).toHaveBeenCalledWith(guides);
    });
  });

  it("when user is null, does not call getStudyGuides", async () => {
    mockUseAuth.mockReturnValue({
      user: null,
      role: null,
      loading: false,
      signOutUser: vi.fn(),
    });

    renderLayout();

    await waitFor(() => {
      expect(mockGetStudyGuides).not.toHaveBeenCalled();
    });
  });
});
