import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import MissionDetail from "../../pages/MissionDetail";
import { AppContext } from "../../App";
import { LearningStyle, type AppContextType, type Mission } from "../../types";

const mockGetMissionById = vi.fn();
vi.mock("../../services/classroomService", () => ({
  getMissionById: (...args: unknown[]) => mockGetMissionById(...args),
}));

const mockSetResult = vi.fn();
const mockSetActiveMission = vi.fn();

const mockMission: Mission = {
  id: "mission-1",
  classId: "class-1",
  title: "Solar System Scout",
  evaluationCriteria: "Assess concept mastery via quiz and reflection.",
  status: "ASSIGNED",
  teacherId: "teacher-1",
  createdAt: Date.now(),
  updatedAt: Date.now(),
  content: {
    id: "content-1",
    title: "Solar System",
    summary: "Summary",
    outline: [],
    flashcards: [],
    studyPlan: [],
    activities: [],
    quiz: [],
    timestamp: Date.now(),
  },
};

const mockContextValue = {
  state: {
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
      pet: { name: "Loop", stage: "BABY", mood: "HAPPY" },
    },
    pomodoro: { timeLeft: 25 * 60, isActive: false, mode: "FOCUS", completedCount: 0 },
  },
  setResult: mockSetResult,
  setActiveMission: mockSetActiveMission,
  setNotebookHistory: vi.fn(),
  setAiHistory: vi.fn(),
} as unknown as AppContextType;

describe("MissionDetail", () => {
  it("loads mission and starts study", async () => {
    mockGetMissionById.mockResolvedValueOnce(mockMission);

    render(
      <AppContext.Provider value={mockContextValue}>
        <MemoryRouter initialEntries={["/student/mission/mission-1"]}>
          <Routes>
            <Route path="/student/mission/:missionId" element={<MissionDetail />} />
            <Route path="/toolkit" element={<div data-testid="toolkit-page">Toolkit</div>} />
          </Routes>
        </MemoryRouter>
      </AppContext.Provider>
    );

    await waitFor(() => {
      expect(screen.getByText(/Solar System Scout/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /Start mission/i }));

    expect(mockSetActiveMission).toHaveBeenCalledWith(mockMission);
    expect(mockSetResult).toHaveBeenCalledWith(mockMission.content);
  });
});
