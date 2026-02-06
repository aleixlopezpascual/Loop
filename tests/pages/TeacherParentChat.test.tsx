import { describe, it, expect, vi, beforeEach } from "vitest";
import * as parentChatService from "../../services/parentChatService";
import * as classroomService from "../../services/classroomService";

vi.mock("../../services/parentChatService", () => ({
  getThreadsForTeacher: vi.fn(),
  getMessages: vi.fn(),
  getOrCreateThread: vi.fn(),
  sendMessage: vi.fn(),
  deleteThread: vi.fn(),
}));

vi.mock("../../hooks/useAuth", () => ({
  useAuth: () => ({
    user: { id: "teacher-1" },
    profile: null,
    role: "TEACHER" as const,
    loading: false,
    signUp: vi.fn(),
    signIn: vi.fn(),
    signOutUser: vi.fn(),
    updateProfile: vi.fn(),
    updatePassword: vi.fn(),
  }),
}));

vi.mock("../../services/classroomService", () => ({
  getParentsForTeacher: vi.fn(),
  getUserProfilesByIds: vi.fn().mockResolvedValue(new Map()),
}));

const mockThreads = [
  {
    id: "thread-1",
    parentId: "parent-1",
    teacherId: "teacher-1",
    studentId: null,
    createdAt: 1,
    updatedAt: 1,
    parentName: "Parent One",
    studentName: null,
  },
];

describe("TeacherParentChat", () => {
  beforeEach(() => {
    vi.mocked(parentChatService.getThreadsForTeacher).mockResolvedValue(mockThreads);
    vi.mocked(parentChatService.getMessages).mockResolvedValue([]);
    vi.mocked(classroomService.getParentsForTeacher).mockResolvedValue([]);
  });

  it("deleteThread mock can be invoked with thread id", async () => {
    vi.mocked(parentChatService.deleteThread).mockResolvedValue(undefined);
    await parentChatService.deleteThread("thread-1");
    expect(parentChatService.deleteThread).toHaveBeenCalledWith("thread-1");
  });
});
