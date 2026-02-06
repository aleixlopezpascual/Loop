import { describe, it, expect, vi, beforeEach } from "vitest";

const mockFrom = vi.fn();

vi.mock("../../services/supabase", () => ({
  isSupabaseConfigured: true,
  supabase: {
    from: mockFrom,
  },
}));

function buildChainResolving(resolveValue: { data: unknown; error: Error | null }) {
  const chain = {
    select: vi.fn().mockReturnThis(),
    order: vi.fn().mockResolvedValue(resolveValue),
    insert: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    in: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue(resolveValue),
  };
  mockFrom.mockReturnValue(chain);
  return chain;
}

describe("communityService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("getCommunityNotes", () => {
    it("returns empty array when community_notes has no rows", async () => {
      buildChainResolving({ data: [], error: null });
      const { getCommunityNotes } = await import("../../services/communityService");
      const result = await getCommunityNotes();
      expect(result).toEqual([]);
    });

    it("returns notes with author names and like counts, sorted by likes then date", async () => {
      const note1 = {
        id: "cn-1",
        notebook_id: "nb-1",
        user_id: "u-1",
        title: "Note A",
        description: "Desc A",
        tags: ["tag1"],
        created_at: 1000,
      };
      const note2 = {
        id: "cn-2",
        notebook_id: "nb-2",
        user_id: "u-1",
        title: "Note B",
        description: "Desc B",
        tags: [],
        created_at: 2000,
      };
      let callIndex = 0;
      mockFrom.mockImplementation((table: string) => {
        const chain = {
          select: vi.fn().mockReturnThis(),
          order: vi.fn().mockImplementation(() => {
            if (table === "community_notes") {
              callIndex++;
              return Promise.resolve({ data: [note1, note2], error: null });
            }
            return Promise.resolve({ data: null, error: null });
          }),
          eq: vi.fn().mockReturnThis(),
          in: vi.fn().mockImplementation(() => {
            callIndex++;
            if (table === "users")
              return Promise.resolve({ data: [{ id: "u-1", name: "Alice" }], error: null });
            if (table === "community_note_likes") {
              if (callIndex === 3)
                return Promise.resolve({
                  data: [{ community_note_id: "cn-2" }, { community_note_id: "cn-2" }],
                  error: null,
                });
              return Promise.resolve({ data: [], error: null });
            }
            return Promise.resolve({ data: [], error: null });
          }),
        };
        return chain;
      });

      const { getCommunityNotes } = await import("../../services/communityService");
      const result = await getCommunityNotes("user-x");

      expect(result).toHaveLength(2);
      expect(result[0].id).toBe("cn-2");
      expect(result[0].likeCount).toBe(2);
      expect(result[0].authorName).toBe("Alice");
      expect(result[1].id).toBe("cn-1");
      expect(result[1].likeCount).toBe(0);
    });

    it("throws when community_notes select returns error", async () => {
      buildChainResolving({ data: null, error: new Error("DB error") });
      const { getCommunityNotes } = await import("../../services/communityService");
      await expect(getCommunityNotes()).rejects.toThrow("DB error");
    });
  });

  describe("shareNotebookToCommunity", () => {
    it("throws when notebook not found or not owned", async () => {
      mockFrom.mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({ data: null, error: null }),
      });
      const { shareNotebookToCommunity } = await import("../../services/communityService");
      await expect(
        shareNotebookToCommunity("u-1", "nb-1", { title: "T", description: "D" })
      ).rejects.toThrow("Notebook not found or you do not own it.");
    });

    it("returns CommunityNote on success", async () => {
      mockFrom.mockImplementation((table: string) => {
        if (table === "notebooks") {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            single: vi.fn().mockResolvedValue({ data: { id: "nb-1" }, error: null }),
          };
        }
        if (table === "community_notes") {
          return {
            insert: vi.fn().mockReturnThis(),
            select: vi.fn().mockReturnThis(),
            single: vi.fn().mockResolvedValue({
              data: {
                id: "cn-new",
                notebook_id: "nb-1",
                user_id: "u-1",
                title: "T",
                description: "D",
                tags: [],
                created_at: 12345,
              },
              error: null,
            }),
          };
        }
        if (table === "users") {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            single: vi.fn().mockResolvedValue({ data: { name: "Alice" }, error: null }),
          };
        }
        return {};
      });
      const { shareNotebookToCommunity } = await import("../../services/communityService");
      const result = await shareNotebookToCommunity("u-1", "nb-1", {
        title: "T",
        description: "D",
      });
      expect(result.id).toBe("cn-new");
      expect(result.authorName).toBe("Alice");
      expect(result.likeCount).toBe(0);
      expect(result.userLiked).toBe(false);
    });
  });

  describe("likeCommunityNote", () => {
    it("does not throw on unique violation (23505)", async () => {
      mockFrom.mockReturnValue({
        insert: vi.fn().mockResolvedValue({ error: { code: "23505" } }),
      });
      const { likeCommunityNote } = await import("../../services/communityService");
      await expect(likeCommunityNote("u-1", "cn-1")).resolves.toBeUndefined();
    });
  });

  describe("unlikeCommunityNote", () => {
    it("calls delete with user_id and community_note_id", async () => {
      const chain = { delete: vi.fn().mockReturnThis(), eq: vi.fn() };
      chain.eq.mockReturnValueOnce(chain).mockResolvedValueOnce({ error: null });
      mockFrom.mockReturnValue(chain);
      const { unlikeCommunityNote } = await import("../../services/communityService");
      await unlikeCommunityNote("u-1", "cn-1");
      expect(mockFrom).toHaveBeenCalledWith("community_note_likes");
      expect(chain.delete).toHaveBeenCalled();
      expect(chain.eq).toHaveBeenCalledWith("user_id", "u-1");
      expect(chain.eq).toHaveBeenCalledWith("community_note_id", "cn-1");
    });
  });

  describe("getNotebookByCommunityNoteId", () => {
    it("returns null when community note not found", async () => {
      mockFrom.mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({ data: null, error: new Error("not found") }),
      });
      const { getNotebookByCommunityNoteId } = await import("../../services/communityService");
      const result = await getNotebookByCommunityNoteId("cn-1");
      expect(result).toBeNull();
    });

    it("returns Note when community note and notebook exist", async () => {
      mockFrom.mockImplementation((table: string) => {
        const chain = {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          single: vi.fn().mockImplementation(() => {
            if (table === "community_notes")
              return Promise.resolve({ data: { notebook_id: "nb-1" }, error: null });
            if (table === "notebooks")
              return Promise.resolve({
                data: {
                  id: "nb-1",
                  title: "My Note",
                  date: "Feb 6",
                  content: "Hello",
                  attachments: [],
                },
                error: null,
              });
            return Promise.resolve({ data: null, error: null });
          }),
        };
        return chain;
      });
      const { getNotebookByCommunityNoteId } = await import("../../services/communityService");
      const result = await getNotebookByCommunityNoteId("cn-1");
      expect(result).not.toBeNull();
      expect(result!.title).toBe("My Note");
      expect(result!.content).toBe("Hello");
      expect(result!.attachments).toEqual([]);
    });
  });
});
