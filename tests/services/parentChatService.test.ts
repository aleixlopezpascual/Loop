import { describe, it, expect, vi, beforeEach } from "vitest";

const mockEq = vi.fn();
const mockDelete = vi.fn();
const mockFrom = vi.fn();

vi.mock("../../services/supabase", () => ({
  isSupabaseConfigured: true,
  supabase: {
    from: (...args: unknown[]) => mockFrom(...args),
  },
}));

vi.mock("../../services/classroomService", () => ({
  getUserProfilesByIds: vi.fn().mockResolvedValue(new Map()),
}));

function buildDeleteChain(resolveValue: { error: Error | null }) {
  mockEq.mockResolvedValueOnce(resolveValue);
  mockDelete.mockReturnValueOnce({ eq: mockEq });
  mockFrom.mockReturnValueOnce({ delete: mockDelete });
}

describe("parentChatService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("deleteThread", () => {
    it("calls supabase delete on parent_teacher_threads with thread id", async () => {
      buildDeleteChain({ error: null });

      const { deleteThread } = await import("../../services/parentChatService");
      await deleteThread("thread-123");

      expect(mockFrom).toHaveBeenCalledWith("parent_teacher_threads");
      expect(mockDelete).toHaveBeenCalled();
      expect(mockEq).toHaveBeenCalledWith("id", "thread-123");
    });

    it("throws when supabase returns error", async () => {
      buildDeleteChain({ error: new Error("DB error") });

      const { deleteThread } = await import("../../services/parentChatService");

      await expect(deleteThread("thread-456")).rejects.toThrow("DB error");
    });
  });
});
