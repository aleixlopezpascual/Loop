import { supabase, isSupabaseConfigured } from "./supabase";
import type { Note, AttachmentItem } from "../types";
import type { LekoResponse } from "../types";

type NotebookRow = {
  id: string;
  user_id: string;
  title: string;
  date: string;
  content: string;
  attachments: (string | AttachmentItem)[];
  created_at: number;
};

function normalizeAttachment(item: string | AttachmentItem): AttachmentItem {
  if (typeof item === "string") return { src: item };
  return item?.src != null ? item : { src: "" };
}

function rowToNote(row: NotebookRow): Note {
  const raw = Array.isArray(row.attachments) ? row.attachments : [];
  const attachments = raw.map(normalizeAttachment).filter((a) => a.src.length > 0);
  return {
    id: row.id,
    title: row.title,
    date: row.date,
    content: row.content ?? "",
    attachments,
  };
}

export async function getNotebooks(userId: string): Promise<Note[]> {
  if (!isSupabaseConfigured || !supabase) return [];
  const { data, error } = await supabase
    .from("notebooks")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map(rowToNote);
}

export async function createNotebook(
  userId: string,
  note: { title: string; date: string; content: string; attachments: AttachmentItem[] }
): Promise<Note> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error("Supabase is not configured.");
  }
  const created_at = Date.now();
  const { data, error } = await supabase
    .from("notebooks")
    .insert({
      user_id: userId,
      title: note.title,
      date: note.date,
      content: note.content,
      attachments: note.attachments ?? [],
      created_at,
    })
    .select()
    .single();
  if (error) throw error;
  return rowToNote(data as NotebookRow);
}

export async function updateNotebook(
  userId: string,
  id: string,
  note: { title: string; date: string; content: string; attachments: AttachmentItem[] }
): Promise<Note> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error("Supabase is not configured.");
  }
  const { data, error } = await supabase
    .from("notebooks")
    .update({
      title: note.title,
      date: note.date,
      content: note.content,
      attachments: note.attachments ?? [],
    })
    .eq("id", id)
    .eq("user_id", userId)
    .select()
    .single();
  if (error) throw error;
  return rowToNote(data as NotebookRow);
}

export async function deleteNotebook(userId: string, id: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error("Supabase is not configured.");
  }
  const { error } = await supabase.from("notebooks").delete().eq("id", id).eq("user_id", userId);
  if (error) throw error;
}

export async function getStudyGuides(userId: string): Promise<LekoResponse[]> {
  if (!isSupabaseConfigured || !supabase) return [];
  const { data, error } = await supabase
    .from("study_guides")
    .select("content")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map((row: { content: LekoResponse }) => row.content);
}

/** Returns an existing study guide for this notebook if one was already generated. */
export async function getStudyGuideByNotebookId(
  userId: string,
  notebookId: string
): Promise<LekoResponse | null> {
  if (!isSupabaseConfigured || !supabase) return null;
  const { data, error } = await supabase
    .from("study_guides")
    .select("content")
    .eq("user_id", userId)
    .eq("source_notebook_id", notebookId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data?.content ?? null;
}

export async function deleteStudyGuide(userId: string, id: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  const { error } = await supabase.from("study_guides").delete().eq("id", id).eq("user_id", userId);
  if (error) throw error;
}

export async function saveStudyGuide(
  userId: string,
  result: LekoResponse,
  sourceNotebookId?: string | null
): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  const created_at = result.timestamp ?? Date.now();
  const { error } = await supabase.from("study_guides").insert({
    id: result.id,
    user_id: userId,
    content: result,
    source_notebook_id: sourceNotebookId ?? null,
    created_at,
  });
  if (error) throw error;
}
