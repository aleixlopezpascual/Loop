import React, { useContext, useEffect } from "react";
import { describe, it, expect, beforeEach } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { AppContext, AppProvider } from "../App";
import {
  LearningStyle,
  LoopResponse,
  UserProfile,
  Note,
  StudyTask,
  Subject,
  LiveSession,
  type AppContextType,
} from "../types";

// Consumer that exposes context to a ref and renders key state for assertions
function TestConsumer({
  actionRef,
}: {
  actionRef: React.MutableRefObject<ReturnType<typeof useContext<typeof AppContext>> | null>;
}) {
  const ctx = useContext(AppContext);
  useEffect(() => {
    actionRef.current = ctx;
  }, [ctx, actionRef]);
  const { state } = ctx;
  return (
    <div>
      <span data-testid="current-result-title">{state.currentResult?.title ?? ""}</span>
      <span data-testid="notebook-count">{state.notebookHistory.length}</span>
      <span data-testid="ai-history-count">{state.aiHistory.length}</span>
      <span data-testid="study-plan-count">{state.studyPlan.length}</span>
      <span data-testid="subjects-count">{state.subjects.length}</span>
      <span data-testid="live-history-count">{state.liveHistory.length}</span>
      <span data-testid="learning-style">{state.learningStyle}</span>
      <span data-testid="profile-name">{state.userProfile.name}</span>
      <span data-testid="xp">{state.gamification.xp}</span>
      <span data-testid="pomodoro-mode">{state.pomodoro.mode}</span>
      <span data-testid="pomodoro-active">{String(state.pomodoro.isActive)}</span>
    </div>
  );
}

function TestApp({ actionRef }: { actionRef: React.MutableRefObject<AppContextType | null> }) {
  return (
    <AppProvider>
      <MemoryRouter>
        <TestConsumer actionRef={actionRef} />
      </MemoryRouter>
    </AppProvider>
  );
}

const mockLoopResult: LoopResponse = {
  id: "result-1",
  title: "Test Study Guide",
  summary: "Summary",
  outline: [{ point: "P1", subpoints: [], visualKeyword: "Key" }],
  flashcards: [],
  studyPlan: [],
  activities: [],
  quiz: [],
  timestamp: 123,
};

describe("AppContext", () => {
  let actionRef: React.MutableRefObject<AppContextType | null>;

  beforeEach(() => {
    localStorage.clear();
    actionRef = { current: null };
  });

  it("provides initial state from localStorage (empty)", async () => {
    render(<TestApp actionRef={actionRef} />);
    await waitFor(() => expect(actionRef.current).toBeTruthy());
    expect(screen.getByTestId("notebook-count").textContent).toBe("0");
    expect(screen.getByTestId("pomodoro-mode").textContent).toBe("FOCUS");
  });

  it("setResult updates currentResult and aiHistory", async () => {
    render(<TestApp actionRef={actionRef} />);
    await waitFor(() => expect(actionRef.current).toBeTruthy());
    act(() => {
      actionRef.current?.setResult(mockLoopResult);
    });
    await waitFor(() => {
      expect(screen.getByTestId("current-result-title").textContent).toBe("Test Study Guide");
    });
    expect(screen.getByTestId("ai-history-count").textContent).toBe("1");
  });

  it("addNote and deleteNote update notebookHistory", async () => {
    render(<TestApp actionRef={actionRef} />);
    await waitFor(() => expect(actionRef.current).toBeTruthy());
    const note: Note = {
      id: "new-1",
      title: "New Note",
      date: "Oct 25",
      content: "Content",
      attachments: [],
    };
    act(() => {
      actionRef.current?.addNote(note);
    });
    await waitFor(() => expect(screen.getByTestId("notebook-count").textContent).toBe("1"));
    act(() => {
      actionRef.current?.deleteNote("new-1");
    });
    await waitFor(() => expect(screen.getByTestId("notebook-count").textContent).toBe("0"));
  });

  it("setAiHistory replaces aiHistory with given guides", async () => {
    render(<TestApp actionRef={actionRef} />);
    await waitFor(() => expect(actionRef.current).toBeTruthy());
    const guides: LoopResponse[] = [
      mockLoopResult,
      { ...mockLoopResult, id: "result-2", title: "Second Guide", timestamp: 456 },
    ];
    act(() => {
      actionRef.current?.setAiHistory(guides);
    });
    await waitFor(() => expect(screen.getByTestId("ai-history-count").textContent).toBe("2"));
    expect(actionRef.current?.state.aiHistory).toHaveLength(2);
    expect(actionRef.current?.state.aiHistory[0].title).toBe("Test Study Guide");
    expect(actionRef.current?.state.aiHistory[1].title).toBe("Second Guide");
  });

  it("deleteAiResult removes from aiHistory and clears currentResult when matching", async () => {
    render(<TestApp actionRef={actionRef} />);
    await waitFor(() => expect(actionRef.current).toBeTruthy());
    act(() => {
      actionRef.current?.setResult(mockLoopResult);
    });
    await waitFor(() => expect(screen.getByTestId("ai-history-count").textContent).toBe("1"));
    act(() => {
      actionRef.current?.deleteAiResult("result-1");
    });
    await waitFor(() => {
      expect(screen.getByTestId("ai-history-count").textContent).toBe("0");
      expect(screen.getByTestId("current-result-title").textContent).toBe("");
    });
  });

  it("addStudyTask and deleteStudyTask update studyPlan", async () => {
    render(<TestApp actionRef={actionRef} />);
    await waitFor(() => expect(actionRef.current).toBeTruthy());
    expect(screen.getByTestId("study-plan-count").textContent).toBe("0");
    const subject = { name: "Math", color: "#ef4444" };
    const task: StudyTask = {
      id: "task-new",
      title: "New Task",
      day: "Wed",
      hour: 9,
      subject,
      completed: false,
    };
    act(() => {
      actionRef.current?.addStudyTask(task);
    });
    await waitFor(() => expect(screen.getByTestId("study-plan-count").textContent).toBe("1"));
    act(() => {
      actionRef.current?.deleteStudyTask("task-new");
    });
    await waitFor(() => expect(screen.getByTestId("study-plan-count").textContent).toBe("0"));
  });

  it("addSubject, editSubject, deleteSubject update subjects and linked tasks", async () => {
    render(<TestApp actionRef={actionRef} />);
    await waitFor(() => expect(actionRef.current).toBeTruthy());
    const initialCount = Number(screen.getByTestId("subjects-count").textContent);
    act(() => {
      actionRef.current?.addSubject({ name: "Music", color: "#ec4899" });
    });
    await waitFor(() =>
      expect(screen.getByTestId("subjects-count").textContent).toBe(String(initialCount + 1))
    );
    act(() => {
      actionRef.current?.editSubject("Music", { name: "Music", color: "#000000" });
    });
    await waitFor(() => {
      const music = actionRef.current.state.subjects.find((s: Subject) => s.name === "Music");
      expect(music?.color).toBe("#000000");
    });
    act(() => {
      actionRef.current?.deleteSubject("Music");
    });
    await waitFor(() =>
      expect(screen.getByTestId("subjects-count").textContent).toBe(String(initialCount))
    );
  });

  it("addLiveSession and deleteLiveSession update liveHistory", async () => {
    render(<TestApp actionRef={actionRef} />);
    await waitFor(() => expect(actionRef.current).toBeTruthy());
    const session: LiveSession = {
      id: "live-1",
      date: "Oct 25",
      duration: "10:00",
      topic: "Topic",
    };
    act(() => {
      actionRef.current?.addLiveSession(session);
    });
    await waitFor(() => expect(screen.getByTestId("live-history-count").textContent).toBe("3"));
    act(() => {
      actionRef.current?.deleteLiveSession("live-1");
    });
    await waitFor(() => expect(screen.getByTestId("live-history-count").textContent).toBe("2"));
  });

  it("setUserProfile and setLearningStyle update state", async () => {
    render(<TestApp actionRef={actionRef} />);
    await waitFor(() => expect(actionRef.current).toBeTruthy());
    const profile: UserProfile = {
      name: "Test User",
      email: "test@test.com",
      avatar: null,
      age: 15,
    };
    act(() => {
      actionRef.current?.setUserProfile(profile);
    });
    await waitFor(() => expect(screen.getByTestId("profile-name").textContent).toBe("Test User"));
    act(() => {
      actionRef.current?.setLearningStyle(LearningStyle.STRUCTURED);
    });
    await waitFor(() =>
      expect(screen.getByTestId("learning-style").textContent).toBe(LearningStyle.STRUCTURED)
    );
  });

  it("updateXP updates gamification.xp", async () => {
    render(<TestApp actionRef={actionRef} />);
    await waitFor(() => expect(actionRef.current).toBeTruthy());
    const before = Number(screen.getByTestId("xp").textContent);
    act(() => {
      actionRef.current?.updateXP(100);
    });
    await waitFor(() => expect(screen.getByTestId("xp").textContent).toBe(String(before + 100)));
  });

  it("togglePomodoro toggles isActive", async () => {
    render(<TestApp actionRef={actionRef} />);
    await waitFor(() => expect(actionRef.current).toBeTruthy());
    expect(screen.getByTestId("pomodoro-active").textContent).toBe("false");
    act(() => {
      actionRef.current?.togglePomodoro();
    });
    await waitFor(() => expect(screen.getByTestId("pomodoro-active").textContent).toBe("true"));
    act(() => {
      actionRef.current?.togglePomodoro();
    });
    await waitFor(() => expect(screen.getByTestId("pomodoro-active").textContent).toBe("false"));
  });

  it("resetPomodoro sets isActive false and resets timeLeft", async () => {
    render(<TestApp actionRef={actionRef} />);
    await waitFor(() => expect(actionRef.current).toBeTruthy());
    act(() => {
      actionRef.current?.togglePomodoro();
    });
    await waitFor(() => expect(screen.getByTestId("pomodoro-active").textContent).toBe("true"));
    act(() => {
      actionRef.current?.resetPomodoro();
    });
    await waitFor(() => {
      expect(screen.getByTestId("pomodoro-active").textContent).toBe("false");
      expect(actionRef.current.state.pomodoro.timeLeft).toBe(25 * 60);
    });
  });

  it("switchPomodoroMode toggles FOCUS and BREAK", async () => {
    render(<TestApp actionRef={actionRef} />);
    await waitFor(() => expect(actionRef.current).toBeTruthy());
    expect(screen.getByTestId("pomodoro-mode").textContent).toBe("FOCUS");
    act(() => {
      actionRef.current?.switchPomodoroMode();
    });
    await waitFor(() => expect(screen.getByTestId("pomodoro-mode").textContent).toBe("BREAK"));
    act(() => {
      actionRef.current?.switchPomodoroMode();
    });
    await waitFor(() => expect(screen.getByTestId("pomodoro-mode").textContent).toBe("FOCUS"));
  });
});
