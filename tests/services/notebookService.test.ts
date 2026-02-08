import { describe, it, expect, vi, beforeEach } from "vitest";
import type { LoopResponse } from "../../types";

const {
  mockFrom,
  mockOrder,
  mockEqUserId,
  mockSelect,
  mockEqUserIdDelete,
  mockEqId,
  mockDelete,
  mockEqNotebookId,
  mockOrderNotebook,
  mockLimit,
  mockMaybeSingle,
  buildStudyGuidesTable,
} = vi.hoisted(() => {
  const mockOrder = vi.fn();
  const mockEqUserId = vi.fn();
  const mockSelect = vi.fn();
  const mockEqUserIdDelete = vi.fn();
  const mockEqId = vi.fn();
  const mockDelete = vi.fn();
  const mockEqNotebookId = vi.fn();
  const mockOrderNotebook = vi.fn();
  const mockLimit = vi.fn();
  const mockMaybeSingle = vi.fn();
  const mockFrom = vi.fn((table: string) => {
    if (table === "study_guides") {
      mockEqUserId.mockReturnValue({ order: mockOrder, eq: mockEqNotebookId });
      mockSelect.mockReturnValue({ eq: mockEqUserId });
      mockEqNotebookId.mockReturnValue({ order: mockOrderNotebook });
      mockOrderNotebook.mockReturnValue({ limit: mockLimit });
      mockLimit.mockReturnValue({ maybeSingle: mockMaybeSingle });
      mockEqId.mockReturnValue({ eq: mockEqUserIdDelete });
      mockDelete.mockReturnValue({ eq: mockEqId });
      return { select: mockSelect, delete: mockDelete };
    }
    return {};
  });
  function buildStudyGuidesTable() {
    mockOrder.mockResolvedValue({ data: [], error: null });
    mockEqUserId.mockReturnValue({ order: mockOrder, eq: mockEqNotebookId });
    mockSelect.mockReturnValue({ eq: mockEqUserId });
    mockEqNotebookId.mockReturnValue({ order: mockOrderNotebook });
    mockOrderNotebook.mockReturnValue({ limit: mockLimit });
    mockLimit.mockReturnValue({ maybeSingle: mockMaybeSingle });
    mockMaybeSingle.mockResolvedValue({ data: null, error: null });
    mockEqUserIdDelete.mockResolvedValue({ error: null });
    mockEqId.mockReturnValue({ eq: mockEqUserIdDelete });
    mockDelete.mockReturnValue({ eq: mockEqId });
  }
  return {
    mockFrom,
    mockOrder,
    mockEqUserId,
    mockSelect,
    mockEqUserIdDelete,
    mockEqId,
    mockDelete,
    mockEqNotebookId,
    mockOrderNotebook,
    mockLimit,
    mockMaybeSingle,
    buildStudyGuidesTable,
  };
});

vi.mock("../../services/supabase", () => ({
  isSupabaseConfigured: true,
  supabase: { from: mockFrom },
}));

import {
  getStudyGuides,
  getStudyGuideByNotebookId,
  deleteStudyGuide,
} from "../../services/notebookService";

const sampleGuide: LoopResponse = {
  id: "guide-1",
  title: "Test Guide",
  summary: "Summary",
  outline: [],
  flashcards: [],
  studyPlan: [],
  activities: [],
  quiz: [],
  timestamp: 1000,
};

describe("notebookService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    buildStudyGuidesTable();
  });

  describe("getStudyGuides", () => {
    it("returns empty array when no rows", async () => {
      mockOrder.mockResolvedValueOnce({ data: [], error: null });

      const result = await getStudyGuides("user-1");

      expect(result).toEqual([]);
      expect(mockFrom).toHaveBeenCalledWith("study_guides");
      expect(mockSelect).toHaveBeenCalledWith("content");
      expect(mockEqUserId).toHaveBeenCalledWith("user_id", "user-1");
      expect(mockOrder).toHaveBeenCalledWith("created_at", { ascending: false });
    });

    it("returns LoopResponse[] from rows content", async () => {
      mockOrder.mockResolvedValueOnce({
        data: [
          { content: sampleGuide },
          { content: { ...sampleGuide, id: "guide-2", title: "Second" } },
        ],
        error: null,
      });

      const result = await getStudyGuides("user-2");

      expect(result).toHaveLength(2);
      expect(result[0].id).toBe("guide-1");
      expect(result[0].title).toBe("Test Guide");
      expect(result[1].id).toBe("guide-2");
      expect(result[1].title).toBe("Second");
    });

    it("throws when supabase returns error", async () => {
      mockOrder.mockResolvedValueOnce({ data: null, error: new Error("DB error") });

      await expect(getStudyGuides("user-1")).rejects.toThrow("DB error");
    });
  });

  describe("getStudyGuideByNotebookId", () => {
    it("returns null when no guide for notebook", async () => {
      mockMaybeSingle.mockResolvedValueOnce({ data: null, error: null });

      const result = await getStudyGuideByNotebookId("user-1", "notebook-uuid");

      expect(result).toBeNull();
      expect(mockEqUserId).toHaveBeenCalledWith("user_id", "user-1");
      expect(mockEqNotebookId).toHaveBeenCalledWith("source_notebook_id", "notebook-uuid");
    });

    it("returns guide content when one exists for notebook", async () => {
      mockMaybeSingle.mockResolvedValueOnce({ data: { content: sampleGuide }, error: null });

      const result = await getStudyGuideByNotebookId("user-1", "notebook-uuid");

      expect(result).toEqual(sampleGuide);
      expect(result?.title).toBe("Test Guide");
    });
  });

  describe("deleteStudyGuide", () => {
    it("calls delete with user_id and id", async () => {
      mockEqUserIdDelete.mockResolvedValueOnce({ error: null });

      await deleteStudyGuide("user-1", "guide-1");

      expect(mockFrom).toHaveBeenCalledWith("study_guides");
      expect(mockDelete).toHaveBeenCalled();
      expect(mockEqId).toHaveBeenCalledWith("id", "guide-1");
      expect(mockEqUserIdDelete).toHaveBeenCalledWith("user_id", "user-1");
    });
  });
});
