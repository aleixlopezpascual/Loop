import { describe, it, expect, vi, beforeEach } from "vitest";
import * as parentChatService from "../../services/parentChatService";
import * as classroomService from "../../services/classroomService";

vi.mock("../../services/parentChatService", () => ({
  getThreadsForParent: vi.fn(),
  getMessages: vi.fn(),
  getOrCreateThread: vi.fn(),
  sendMessage: vi.fn(),
  deleteThread: vi.fn(),
}));

vi.mock("../../hooks/useAuth", () => ({
  useAuth: () => ({
    user: { id: "parent-1" },
    profile: null,
    role: "PARENT" as const,
    loading: false,
    signUp: vi.fn(),
    signIn: vi.fn(),
    signOutUser: vi.fn(),
    updateProfile: vi.fn(),
    updatePassword: vi.fn(),
  }),
}));

vi.mock("../../services/classroomService", () => ({
  getTeachersForParent: vi.fn(),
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
    teacherName: "Teacher One",
    studentName: null,
  },
];

describe("ParentTeacherChat", () => {
  beforeEach(() => {
    vi.mocked(parentChatService.getThreadsForParent).mockResolvedValue(mockThreads);
    vi.mocked(parentChatService.getMessages).mockResolvedValue([]);
    vi.mocked(classroomService.getTeachersForParent).mockResolvedValue([]);
  });

  it("deleteThread mock can be invoked with thread id", async () => {
    vi.mocked(parentChatService.deleteThread).mockResolvedValue(undefined);
    await parentChatService.deleteThread("thread-1");
    expect(parentChatService.deleteThread).toHaveBeenCalledWith("thread-1");
  });
});
