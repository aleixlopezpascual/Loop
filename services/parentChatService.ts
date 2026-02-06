import { supabase, supabaseConfigError } from "./supabase";
import { ParentTeacherMessage, ParentTeacherThread, ParentTeacherThreadWithNames } from "../types";
import { getUserProfilesByIds } from "./classroomService";

const requireSupabase = () => {
  if (!supabase) {
    throw new Error(supabaseConfigError || "Supabase client not configured");
  }
  return supabase;
};

type ThreadRow = {
  id: string;
  parent_id: string;
  teacher_id: string;
  student_id: string | null;
  created_at: number;
  updated_at: number;
};

type MessageRow = {
  id: string;
  thread_id: string;
  sender_id: string;
  body: string;
  created_at: number;
};

const mapThread = (row: ThreadRow): ParentTeacherThread => ({
  id: row.id,
  parentId: row.parent_id,
  teacherId: row.teacher_id,
  studentId: row.student_id ?? null,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

const mapMessage = (row: MessageRow): ParentTeacherMessage => ({
  id: row.id,
  threadId: row.thread_id,
  senderId: row.sender_id,
  body: row.body,
  createdAt: row.created_at,
});

export const getOrCreateThread = async (params: {
  parentId: string;
  teacherId: string;
  studentId?: string | null;
}): Promise<ParentTeacherThread> => {
  const client = requireSupabase();
  const { data: existing } = await client
    .from("parent_teacher_threads")
    .select("*")
    .eq("parent_id", params.parentId)
    .eq("teacher_id", params.teacherId)
    .eq("student_id", params.studentId ?? null)
    .maybeSingle();
  if (existing) return mapThread(existing);
  const now = Date.now();
  const { data: created, error } = await client
    .from("parent_teacher_threads")
    .insert({
      parent_id: params.parentId,
      teacher_id: params.teacherId,
      student_id: params.studentId ?? null,
      created_at: now,
      updated_at: now,
    })
    .select("*")
    .single();
  if (error || !created) {
    throw error ?? new Error("Failed to create thread");
  }
  return mapThread(created);
};

export const getThreadsForParent = async (
  parentId: string
): Promise<ParentTeacherThreadWithNames[]> => {
  const client = requireSupabase();
  const { data, error } = await client
    .from("parent_teacher_threads")
    .select("*")
    .eq("parent_id", parentId)
    .order("updated_at", { ascending: false });
  if (error || !data) {
    throw error ?? new Error("Failed to load threads");
  }
  const threads = data.map((row: ThreadRow) => mapThread(row));
  const teacherIds = [...new Set(threads.map((t) => t.teacherId))];
  const studentIds = [...new Set(threads.map((t) => t.studentId).filter(Boolean) as string[])];
  const profiles = await getUserProfilesByIds([...teacherIds, ...studentIds]);
  return threads.map((t) => ({
    ...t,
    teacherName: profiles.get(t.teacherId)?.name,
    studentName: t.studentId ? (profiles.get(t.studentId)?.name ?? null) : null,
  }));
};

export const getThreadsForTeacher = async (
  teacherId: string
): Promise<ParentTeacherThreadWithNames[]> => {
  const client = requireSupabase();
  const { data, error } = await client
    .from("parent_teacher_threads")
    .select("*")
    .eq("teacher_id", teacherId)
    .order("updated_at", { ascending: false });
  if (error || !data) {
    throw error ?? new Error("Failed to load threads");
  }
  const threads = data.map((row: ThreadRow) => mapThread(row));
  const parentIds = [...new Set(threads.map((t) => t.parentId))];
  const studentIds = [...new Set(threads.map((t) => t.studentId).filter(Boolean) as string[])];
  const profiles = await getUserProfilesByIds([...parentIds, ...studentIds]);
  return threads.map((t) => ({
    ...t,
    parentName: profiles.get(t.parentId)?.name,
    studentName: t.studentId ? (profiles.get(t.studentId)?.name ?? null) : null,
  }));
};

export const getMessages = async (
  threadId: string,
  limit = 100
): Promise<ParentTeacherMessage[]> => {
  const client = requireSupabase();
  const { data, error } = await client
    .from("parent_teacher_messages")
    .select("*")
    .eq("thread_id", threadId)
    .order("created_at", { ascending: true })
    .limit(limit);
  if (error || !data) {
    throw error ?? new Error("Failed to load messages");
  }
  return data.map((row: MessageRow) => mapMessage(row));
};

export const sendMessage = async (params: {
  threadId: string;
  senderId: string;
  body: string;
}): Promise<ParentTeacherMessage> => {
  const client = requireSupabase();
  const now = Date.now();
  const { data: msg, error: msgError } = await client
    .from("parent_teacher_messages")
    .insert({
      thread_id: params.threadId,
      sender_id: params.senderId,
      body: params.body.trim(),
      created_at: now,
    })
    .select("*")
    .single();
  if (msgError || !msg) {
    throw msgError ?? new Error("Failed to send message");
  }
  await client.from("parent_teacher_threads").update({ updated_at: now }).eq("id", params.threadId);
  return mapMessage(msg);
};

export const deleteThread = async (threadId: string): Promise<void> => {
  const client = requireSupabase();
  const { error } = await client.from("parent_teacher_threads").delete().eq("id", threadId);
  if (error) throw error;
};
