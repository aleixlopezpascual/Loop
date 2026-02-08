import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import LiveClass from "../../pages/LiveClass";
import { AppContext } from "../../App";
import { LearningStyle, type AppContextType, type AppState } from "../../types";

const { connectMock, GoogleGenAIMock } = vi.hoisted(() => {
  const connectMock = vi.fn();
  const GoogleGenAIMock = vi.fn().mockImplementation(function () {
    return { live: { connect: connectMock } };
  });
  return { connectMock, GoogleGenAIMock };
});

vi.mock("@google/genai", () => ({
  GoogleGenAI: GoogleGenAIMock,
  Modality: { AUDIO: "AUDIO", TEXT: "TEXT" },
}));

vi.mock("../../hooks/useAuth", () => ({
  useAuth: () => ({ user: null }),
}));

vi.mock("../../services/classroomService", () => ({
  createLiveSession: vi.fn(),
  deleteLiveSessionById: vi.fn(),
  getLiveSessionsByUser: vi.fn().mockResolvedValue([]),
}));

vi.mock("../../services/geminiService", () => ({
  summarizeLiveSession: vi.fn(),
  askLoopText: vi.fn(),
}));

const defaultState: AppState = {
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
  pomodoro: { timeLeft: 25 * 60, isActive: false, mode: "FOCUS" as const, completedCount: 0 },
};

const mockContextValue: AppContextType = {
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

class MockAudioContext {
  destination = {};
  currentTime = 0;
  constructor(_opts?: AudioContextOptions) {}
  createGain() {
    return { gain: { value: 1 }, connect: vi.fn() };
  }
  createMediaStreamSource() {
    return { connect: vi.fn(), disconnect: vi.fn() };
  }
  createScriptProcessor() {
    return { connect: vi.fn(), disconnect: vi.fn(), onaudioprocess: null as null | (() => void) };
  }
  createBufferSource() {
    return { buffer: null, connect: vi.fn(), start: vi.fn(), onended: null as null | (() => void) };
  }
  createBuffer() {
    return { getChannelData: () => new Float32Array(1), duration: 0 };
  }
  close = vi.fn();
}

const originalEnv = { ...process.env };

function renderLiveClass() {
  return render(
    <AppContext.Provider value={mockContextValue}>
      <MemoryRouter>
        <LiveClass />
      </MemoryRouter>
    </AppContext.Provider>
  );
}

describe("LiveClass", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.defineProperty(globalThis, "AudioContext", {
      value: MockAudioContext,
      configurable: true,
    });
    Object.defineProperty(globalThis, "webkitAudioContext", {
      value: MockAudioContext,
      configurable: true,
    });
    Object.defineProperty(navigator, "mediaDevices", {
      value: { getUserMedia: vi.fn().mockResolvedValue({ getTracks: () => [] }) },
      configurable: true,
    });
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it("disables start button when Gemini API key is missing", () => {
    delete process.env.GEMINI_API_KEY;
    delete process.env.API_KEY;

    renderLiveClass();

    expect(screen.getByText(/Missing Gemini API key/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Start voice/i })).toBeDisabled();
  });

  it("connects and shows End Class button", async () => {
    process.env.GEMINI_API_KEY = "test-key";
    process.env.GEMINI_LIVE_MODEL_ID = "gemini-2.5-flash-native-audio-preview-12-2025";

    const session = { sendRealtimeInput: vi.fn(), close: vi.fn() };
    connectMock.mockImplementation(({ callbacks }) => {
      queueMicrotask(() => {
        callbacks.onopen?.();
      });
      return Promise.resolve(session);
    });

    renderLiveClass();

    fireEvent.click(screen.getByRole("button", { name: /Start voice/i }));

    await waitFor(() => {
      expect(connectMock).toHaveBeenCalledTimes(1);
    });

    expect(GoogleGenAIMock).toHaveBeenCalledWith({
      apiKey: "test-key",
      apiVersion: "v1alpha",
    });
    expect(connectMock.mock.calls[0][0].model).toBe(process.env.GEMINI_LIVE_MODEL_ID);

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /End voice/i })).toBeInTheDocument();
    });
    expect(screen.getByText(/Conversation active/i)).toBeInTheDocument();

    await waitFor(() => {
      expect(session.sendRealtimeInput).toHaveBeenCalled();
    });

    fireEvent.click(screen.getByRole("button", { name: /End voice/i }));

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Start voice/i })).toBeInTheDocument();
    });
    expect(session.close).toHaveBeenCalled();
  });
});
