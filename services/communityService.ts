import { supabase, isSupabaseConfigured } from "./supabase";
import type { CommunityNote, Note, AttachmentItem } from "../types";

function normalizeAttachment(item: string | AttachmentItem): AttachmentItem {
  if (typeof item === "string") return { src: item };
  return item?.src != null ? item : { src: "" };
}

type CommunityNoteRow = {
  id: string;
  notebook_id: string;
  user_id: string;
  title: string;
  description: string;
  tags: string[];
  created_at: number;
};

export async function getCommunityNotes(userId?: string | null): Promise<CommunityNote[]> {
  if (!isSupabaseConfigured || !supabase) return [];

  const { data: rows, error } = await supabase
    .from("community_notes")
    .select("id, notebook_id, user_id, title, description, tags, created_at")
    .order("created_at", { ascending: false });

  if (error) throw error;

  const notes = (rows ?? []) as CommunityNoteRow[];
  const noteIds = notes.map((n) => n.id);
  if (noteIds.length === 0) return [];

  const authorIds = [...new Set(notes.map((n) => n.user_id))];
  const { data: userRows } = await supabase.from("users").select("id, name").in("id", authorIds);
  const nameById: Record<string, string> = {};
  for (const u of userRows ?? []) {
    const r = u as { id: string; name: string };
    nameById[r.id] = r.name ?? "Unknown";
  }

  const { data: likeRows } = await supabase
    .from("community_note_likes")
    .select("community_note_id")
    .in("community_note_id", noteIds);
  const countByNote: Record<string, number> = {};
  for (const id of noteIds) countByNote[id] = 0;
  for (const row of likeRows ?? []) {
    const r = row as { community_note_id: string };
    if (r.community_note_id)
      countByNote[r.community_note_id] = (countByNote[r.community_note_id] ?? 0) + 1;
  }

  let likedIds = new Set<string>();
  if (userId) {
    const { data: userLikes } = await supabase
      .from("community_note_likes")
      .select("community_note_id")
      .eq("user_id", userId)
      .in("community_note_id", noteIds);
    likedIds = new Set(
      (userLikes ?? []).map((r: { community_note_id: string }) => r.community_note_id)
    );
  }

  const result: CommunityNote[] = notes.map((n) => ({
    id: n.id,
    notebookId: n.notebook_id,
    userId: n.user_id,
    authorName: nameById[n.user_id] ?? "Unknown",
    title: n.title,
    description: n.description ?? "",
    tags: Array.isArray(n.tags) ? n.tags : [],
    createdAt: n.created_at,
    likeCount: countByNote[n.id] ?? 0,
    userLiked: likedIds.has(n.id),
  }));

  result.sort((a, b) => {
    if (b.likeCount !== a.likeCount) return b.likeCount - a.likeCount;
    return b.createdAt - a.createdAt;
  });

  return result;
}

export async function shareNotebookToCommunity(
  userId: string,
  notebookId: string,
  payload: { title: string; description: string; tags?: string[] }
): Promise<CommunityNote> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error("Supabase is not configured.");
  }
  const { data: notebook } = await supabase
    .from("notebooks")
    .select("id")
    .eq("id", notebookId)
    .eq("user_id", userId)
    .single();
  if (!notebook) {
    throw new Error("Notebook not found or you do not own it.");
  }
  const created_at = Date.now();
  const { data, error } = await supabase
    .from("community_notes")
    .insert({
      notebook_id: notebookId,
      user_id: userId,
      title: payload.title,
      description: payload.description,
      tags: payload.tags ?? [],
      created_at,
    })
    .select("id, notebook_id, user_id, title, description, tags, created_at")
    .single();

  if (error) throw error;

  const row = data as CommunityNoteRow;
  const { data: userRow } = await supabase.from("users").select("name").eq("id", userId).single();
  const authorName = (userRow as { name: string } | null)?.name ?? "Unknown";

  return {
    id: row.id,
    notebookId: row.notebook_id,
    userId: row.user_id,
    authorName,
    title: row.title,
    description: row.description ?? "",
    tags: Array.isArray(row.tags) ? row.tags : [],
    createdAt: row.created_at,
    likeCount: 0,
    userLiked: false,
  };
}

export async function likeCommunityNote(userId: string, communityNoteId: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error("Supabase is not configured.");
  }
  const { error } = await supabase.from("community_note_likes").insert({
    user_id: userId,
    community_note_id: communityNoteId,
    created_at: Date.now(),
  });
  if (error && error.code !== "23505") throw error;
  // 23505 = unique violation, idempotent like
}

export async function unlikeCommunityNote(userId: string, communityNoteId: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error("Supabase is not configured.");
  }
  const { error } = await supabase
    .from("community_note_likes")
    .delete()
    .eq("user_id", userId)
    .eq("community_note_id", communityNoteId);
  if (error) throw error;
}

/** Get full notebook content for a community note (read-only). Requires RLS allowing read when notebook is shared. */
export async function getNotebookByCommunityNoteId(communityNoteId: string): Promise<Note | null> {
  if (!isSupabaseConfigured || !supabase) return null;
  const { data: cn, error: cnError } = await supabase
    .from("community_notes")
    .select("notebook_id")
    .eq("id", communityNoteId)
    .single();
  if (cnError || !cn) return null;
  const notebookId = (cn as { notebook_id: string }).notebook_id;
  const { data: row, error } = await supabase
    .from("notebooks")
    .select("id, title, date, content, attachments")
    .eq("id", notebookId)
    .single();
  if (error || !row) return null;
  const r = row as {
    id: string;
    title: string;
    date: string;
    content: string;
    attachments: (string | AttachmentItem)[];
  };
  const raw = Array.isArray(r.attachments) ? r.attachments : [];
  const attachments = raw.map(normalizeAttachment).filter((a) => a.src.length > 0);
  return {
    id: r.id,
    title: r.title,
    date: r.date,
    content: r.content ?? "",
    attachments,
  };
}
