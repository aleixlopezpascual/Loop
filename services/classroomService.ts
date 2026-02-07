import { supabase, supabaseConfigError } from "./supabase";
import {
  ClassMember,
  Classroom,
  ActivityPulse,
  ActivitySubmission,
  ClassPulse,
  ClassPulseStat,
  LiveSession,
  Mission,
  MissionProgress,
  MissionStatus,
  MissionSubmission,
  ParentInvite,
  PlannerEvent,
  PlannerEventType,
  StudentReportProfile,
  SubmissionConceptStat,
  UserRole,
} from "../types";

type ClassroomRow = {
  id: string;
  name: string;
  grade: string | null;
  subject: string | null;
  teacher_id: string;
  join_code: string;
  created_at: number;
};

type ClassMemberRow = {
  id: string;
  class_id: string;
  user_id: string;
  role: UserRole;
  joined_at: number;
};

type MissionRow = {
  id: string;
  class_id: string;
  teacher_id: string;
  title: string;
  evaluation_criteria: string | null;
  evaluation_files: Mission["evaluationFiles"] | null;
  status: MissionStatus;
  due_date: string | null;
  created_at: number;
  updated_at: number;
  content: Mission["content"];
  source_url: string | null;
  source_notes: string | null;
  source_files: Mission["sourceFiles"] | null;
};

type SubmissionRow = {
  id: string;
  class_id: string;
  mission_id: string;
  student_id: string;
  score: number;
  total: number;
  concepts: SubmissionConceptStat[];
  completed_at: number;
};

type ActivitySubmissionRow = {
  id: string;
  class_id: string;
  mission_id: string;
  student_id: string;
  activity_index: number;
  response: string;
  score: number;
  feedback: string;
  created_at: number;
};

type MissionProgressRow = {
  id: string;
  class_id: string;
  mission_id: string;
  student_id: string;
  completed_activities: number[];
  updated_at: number;
};

type LiveSessionRow = {
  id: string;
  user_id: string;
  class_id: string | null;
  mission_id: string | null;
  topic: string;
  duration_ms: number;
  started_at: number;
  ended_at: number;
  transcript: string | null;
  summary: string | null;
};

type UserContactRow = {
  id: string;
  email: string;
};

type UserProfileRow = {
  id: string;
  name: string;
  email: string;
};

type PlannerEventRow = {
  id: string;
  creator_id: string;
  student_id: string | null;
  class_id: string | null;
  type: string;
  title: string;
  day: string;
  hour: number;
  end_hour: number | null;
  all_day: boolean | null;
  event_date: string | null;
  created_at: number;
};

const requireSupabase = () => {
  if (!supabase) {
    throw new Error(supabaseConfigError || "Supabase client not configured");
  }
  return supabase;
};

const mapClassroom = (row: ClassroomRow): Classroom => ({
  id: row.id,
  name: row.name,
  grade: row.grade ?? undefined,
  subject: row.subject ?? undefined,
  teacherId: row.teacher_id,
  joinCode: row.join_code,
  createdAt: row.created_at,
});

const mapClassMember = (row: ClassMemberRow): ClassMember => ({
  id: row.id,
  classId: row.class_id,
  userId: row.user_id,
  role: row.role,
  joinedAt: row.joined_at,
});

const mapMission = (row: MissionRow): Mission => ({
  id: row.id,
  classId: row.class_id,
  teacherId: row.teacher_id,
  title: row.title,
  evaluationCriteria: row.evaluation_criteria ?? undefined,
  evaluationFiles: row.evaluation_files ?? undefined,
  status: row.status,
  dueDate: row.due_date ?? undefined,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
  content: row.content,
  sourceUrl: row.source_url ?? undefined,
  sourceNotes: row.source_notes ?? undefined,
  sourceFiles: row.source_files ?? undefined,
});

const mapSubmission = (row: SubmissionRow): MissionSubmission => ({
  id: row.id,
  classId: row.class_id,
  missionId: row.mission_id,
  studentId: row.student_id,
  score: row.score,
  total: row.total,
  concepts: row.concepts,
  completedAt: row.completed_at,
});

const mapLiveSession = (row: LiveSessionRow): LiveSession => ({
  id: row.id,
  userId: row.user_id,
  classId: row.class_id ?? undefined,
  missionId: row.mission_id ?? undefined,
  topic: row.topic,
  durationMs: row.duration_ms,
  startedAt: row.started_at,
  endedAt: row.ended_at,
  transcript: row.transcript ?? undefined,
  summary: row.summary ?? undefined,
  date: new Date(row.started_at).toLocaleDateString(),
  duration: `${Math.floor(row.duration_ms / 60000)}m ${Math.floor(
    (row.duration_ms % 60000) / 1000
  )}s`,
});

const mapActivitySubmission = (row: ActivitySubmissionRow): ActivitySubmission => ({
  id: row.id,
  classId: row.class_id,
  missionId: row.mission_id,
  studentId: row.student_id,
  activityIndex: row.activity_index,
  response: row.response,
  score: row.score,
  feedback: row.feedback,
  createdAt: row.created_at,
});

const generateJoinCode = () => {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from({ length: 6 }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
};

export const createClassroom = async (params: {
  name: string;
  grade: string;
  subject?: string;
  teacherId: string;
}): Promise<Classroom> => {
  if (!params.grade.trim()) {
    throw new Error("Grade is required to create a class.");
  }
  const client = requireSupabase();
  const payload: Omit<Classroom, "id"> = {
    name: params.name,
    grade: params.grade,
    subject: params.subject,
    teacherId: params.teacherId,
    joinCode: generateJoinCode(),
    createdAt: Date.now(),
  };
  const { data, error } = await client
    .from("classes")
    .insert({
      name: payload.name,
      grade: payload.grade,
      subject: payload.subject ?? null,
      teacher_id: payload.teacherId,
      join_code: payload.joinCode,
      created_at: payload.createdAt,
    })
    .select("*")
    .single();
  if (error || !data) {
    throw error ?? new Error("Failed to create class");
  }
  return mapClassroom(data);
};

export const getTeacherClasses = async (teacherId: string): Promise<Classroom[]> => {
  const client = requireSupabase();
  const { data, error } = await client
    .from("classes")
    .select("*")
    .eq("teacher_id", teacherId)
    .order("created_at", { ascending: false });
  if (error || !data) {
    throw error ?? new Error("Failed to load classes");
  }
  return data.map(mapClassroom);
};

export const updateClassroom = async (
  classId: string,
  updates: { name?: string; grade?: string; subject?: string }
): Promise<Classroom> => {
  const client = requireSupabase();
  const payload: Partial<ClassroomRow> = {
    name: updates.name,
    grade: updates.grade ?? null,
    subject: updates.subject ?? null,
  };
  const { data, error } = await client
    .from("classes")
    .update(payload)
    .eq("id", classId)
    .select("*")
    .single();
  if (error || !data) {
    throw error ?? new Error("Failed to update class");
  }
  return mapClassroom(data);
};

export const deleteClassroom = async (classId: string) => {
  const client = requireSupabase();
  const { error } = await client.from("classes").delete().eq("id", classId);
  if (error) {
    throw error;
  }
};

export const getClassById = async (classId: string): Promise<Classroom | null> => {
  const client = requireSupabase();
  const { data, error } = await client.from("classes").select("*").eq("id", classId).maybeSingle();
  if (error || !data) return null;
  return mapClassroom(data);
};

export const getClassByCode = async (joinCode: string): Promise<Classroom | null> => {
  const client = requireSupabase();
  const { data, error } = await client
    .from("classes")
    .select("*")
    .eq("join_code", joinCode)
    .maybeSingle();
  if (error || !data) return null;
  return mapClassroom(data);
};

export const addClassMember = async (params: {
  classId: string;
  userId: string;
  role: UserRole;
}): Promise<ClassMember> => {
  const client = requireSupabase();
  const id = `${params.classId}_${params.userId}`;
  const payload: ClassMember = {
    id,
    classId: params.classId,
    userId: params.userId,
    role: params.role,
    joinedAt: Date.now(),
  };
  const { data, error } = await client
    .from("class_members")
    .upsert({
      id: payload.id,
      class_id: payload.classId,
      user_id: payload.userId,
      role: payload.role,
      joined_at: payload.joinedAt,
    })
    .select("*")
    .single();
  if (error || !data) {
    throw error ?? new Error("Failed to add class member");
  }
  return mapClassMember(data);
};

export const getClassMembers = async (classId: string): Promise<ClassMember[]> => {
  const client = requireSupabase();
  const { data, error } = await client.from("class_members").select("*").eq("class_id", classId);
  if (error || !data) {
    throw error ?? new Error("Failed to load class members");
  }
  return data.map(mapClassMember);
};

export const getUserEmailsByIds = async (userIds: string[]): Promise<Map<string, string>> => {
  if (userIds.length === 0) return new Map();
  const client = requireSupabase();
  const { data, error } = await client.from("users").select("id,email").in("id", userIds);
  if (error || !data) {
    throw error ?? new Error("Failed to load user emails");
  }
  const map = new Map<string, string>();
  (data as UserContactRow[]).forEach((row) => {
    map.set(row.id, row.email);
  });
  return map;
};

export const getUserProfilesByIds = async (
  userIds: string[]
): Promise<Map<string, { name: string; email: string }>> => {
  if (userIds.length === 0) return new Map();
  const client = requireSupabase();
  const { data, error } = await client.from("users").select("id,name,email").in("id", userIds);
  if (error || !data) {
    throw error ?? new Error("Failed to load user profiles");
  }
  const map = new Map<string, { name: string; email: string }>();
  (data as UserProfileRow[]).forEach((row) => {
    map.set(row.id, { name: row.name, email: row.email });
  });
  return map;
};

export const getStudentsForTeacher = async (teacherId: string): Promise<StudentReportProfile[]> => {
  const classes = await getTeacherClasses(teacherId);
  const classIds = classes.map((c) => c.id);
  const seen = new Set<string>();
  const classIdsByUser = new Map<string, string[]>();
  for (const classId of classIds) {
    const members = await getClassMembers(classId);
    for (const m of members) {
      if (m.role !== "STUDENT") continue;
      if (!seen.has(m.userId)) {
        seen.add(m.userId);
        classIdsByUser.set(m.userId, []);
      }
      classIdsByUser.get(m.userId)!.push(classId);
    }
  }
  const userIds = Array.from(seen);
  if (userIds.length === 0) return [];
  const profiles = await getUserProfilesByIds(userIds);
  return userIds.map((userId) => {
    const p = profiles.get(userId);
    return {
      userId,
      name: p?.name ?? "Student",
      email: p?.email ?? "",
      classIds: classIdsByUser.get(userId) ?? [],
    };
  });
};

export const getStudentsForParent = async (parentId: string): Promise<StudentReportProfile[]> => {
  const client = requireSupabase();
  const { data: links, error: linkError } = await client
    .from("parent_students")
    .select("student_id")
    .eq("parent_id", parentId);
  if (linkError || !links) {
    throw linkError ?? new Error("Failed to load parent-student links");
  }
  const studentIds = links.map((row: { student_id: string }) => row.student_id);
  if (studentIds.length === 0) return [];
  const classIdsByUser = new Map<string, string[]>();
  for (const studentId of studentIds) {
    const members = await getClassMembersByUserId(studentId);
    classIdsByUser.set(
      studentId,
      members.map((m) => m.classId)
    );
  }
  const profiles = await getUserProfilesByIds(studentIds);
  return studentIds.map((studentId) => {
    const p = profiles.get(studentId);
    return {
      userId: studentId,
      name: p?.name ?? "Student",
      email: p?.email ?? "",
      classIds: classIdsByUser.get(studentId) ?? [],
    };
  });
};

export const updateLinkedStudentName = async (
  parentId: string,
  studentId: string,
  name: string
): Promise<void> => {
  const client = requireSupabase();
  const { data: link } = await client
    .from("parent_students")
    .select("parent_id")
    .eq("parent_id", parentId)
    .eq("student_id", studentId)
    .maybeSingle();
  if (!link) {
    throw new Error("Student is not linked to this parent");
  }
  const { error } = await client.from("users").update({ name: name.trim() }).eq("id", studentId);
  if (error) throw error;
};

/**
 * Updates a linked child's auth email and/or password via Edge Function (admin API).
 * Parent must be the current session user.
 */
export const updateLinkedStudentAuth = async (
  studentId: string,
  updates: { email?: string; password?: string }
): Promise<void> => {
  const client = requireSupabase();
  const { email, password } = updates;
  if (!email && !password) {
    throw new Error("email or password is required");
  }
  const { data, error } = await client.functions.invoke("update-linked-student-auth", {
    body: {
      studentId,
      ...(email !== undefined && email !== "" && { email }),
      ...(password !== undefined && password !== "" && { password }),
    },
  });
  if (error) throw error;
  if (data?.error) {
    throw new Error(
      typeof data.error === "string" ? data.error : (data.error?.message ?? "Failed to update")
    );
  }
};

const getClassMembersByUserId = async (userId: string): Promise<ClassMember[]> => {
  const client = requireSupabase();
  const { data, error } = await client.from("class_members").select("*").eq("user_id", userId);
  if (error || !data) return [];
  return data.map(mapClassMember);
};

export const createChildInvite = async (params: {
  parentId: string;
  childEmail: string;
  childName?: string;
}): Promise<ParentInvite> => {
  const client = requireSupabase();
  const token = Array.from(crypto.getRandomValues(new Uint8Array(24)))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  const now = Date.now();
  const { data, error } = await client
    .from("parent_invites")
    .insert({
      parent_id: params.parentId,
      child_email: params.childEmail.toLowerCase().trim(),
      child_name: params.childName?.trim() ?? null,
      token,
      created_at: now,
    })
    .select("*")
    .single();
  if (error || !data) {
    throw error ?? new Error("Failed to create invite");
  }
  return {
    id: data.id,
    parentId: data.parent_id,
    childEmail: data.child_email,
    childName: data.child_name ?? null,
    token: data.token,
    createdAt: data.created_at,
  };
};

export const getParentInviteByToken = async (token: string): Promise<ParentInvite | null> => {
  const client = requireSupabase();
  const { data, error } = await client.rpc("get_parent_invite_by_token", {
    invite_token: token,
  });
  if (error || !data || !Array.isArray(data) || data.length === 0) return null;
  const row = data[0];
  return {
    id: row.id,
    parentId: row.parent_id,
    parentEmail: row.parent_email ?? undefined,
    childEmail: row.child_email,
    childName: row.child_name ?? null,
    token,
    createdAt: row.created_at,
  };
};

export const linkParentAfterInvite = async (inviteToken: string): Promise<void> => {
  const client = requireSupabase();
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user) {
    throw new Error("Must be signed in to complete invite");
  }
  const { error: rpcError } = await client.rpc("complete_parent_invite", {
    invite_token: inviteToken,
  });
  if (rpcError) {
    throw rpcError;
  }
};

export const getParentIdsForStudent = async (studentId: string): Promise<string[]> => {
  const client = requireSupabase();
  const { data, error } = await client
    .from("parent_students")
    .select("parent_id")
    .eq("student_id", studentId);
  if (error || !data) return [];
  return data.map((row: { parent_id: string }) => row.parent_id);
};

export const getParentsForStudent = async (
  studentId: string
): Promise<{ parentId: string; name: string }[]> => {
  const parentIds = await getParentIdsForStudent(studentId);
  if (parentIds.length === 0) return [];
  const profiles = await getUserProfilesByIds(parentIds);
  return parentIds.map((id) => ({
    parentId: id,
    name: profiles.get(id)?.name ?? "Parent",
  }));
};

export const getTeachersForStudent = async (
  studentId: string
): Promise<{ teacherId: string; name: string }[]> => {
  const client = requireSupabase();
  const { data: memberData, error: memberError } = await client
    .from("class_members")
    .select("class_id")
    .eq("user_id", studentId);
  if (memberError || !memberData) return [];
  const classIds = memberData.map((row: { class_id: string }) => row.class_id);
  if (classIds.length === 0) return [];
  const { data: classRows, error: classError } = await client
    .from("classes")
    .select("teacher_id")
    .in("id", classIds);
  if (classError || !classRows) return [];
  const teacherIds = [...new Set((classRows as { teacher_id: string }[]).map((r) => r.teacher_id))];
  const profiles = await getUserProfilesByIds(teacherIds);
  return teacherIds.map((id) => ({
    teacherId: id,
    name: profiles.get(id)?.name ?? "Teacher",
  }));
};

export const getTeachersForParent = async (
  parentId: string
): Promise<{ teacherId: string; name: string; email: string }[]> => {
  const students = await getStudentsForParent(parentId);
  const classIds = new Set<string>();
  for (const s of students) {
    s.classIds.forEach((id) => classIds.add(id));
  }
  if (classIds.size === 0) return [];
  const client = requireSupabase();
  const { data: classRows, error: classError } = await client
    .from("classes")
    .select("teacher_id")
    .in("id", Array.from(classIds));
  if (classError || !classRows) return [];
  const teacherIds = [...new Set((classRows as { teacher_id: string }[]).map((r) => r.teacher_id))];
  const profiles = await getUserProfilesByIds(teacherIds);
  return teacherIds.map((id) => ({
    teacherId: id,
    name: profiles.get(id)?.name ?? "Teacher",
    email: profiles.get(id)?.email ?? "",
  }));
};

export const getParentsForTeacher = async (
  teacherId: string
): Promise<{ parentId: string; name: string; email: string }[]> => {
  const students = await getStudentsForTeacher(teacherId);
  const studentIds = students.map((s) => s.userId);
  if (studentIds.length === 0) return [];
  const client = requireSupabase();
  const { data: links, error: linkError } = await client
    .from("parent_students")
    .select("parent_id")
    .in("student_id", studentIds);
  if (linkError || !links) return [];
  const parentIds = [...new Set((links as { parent_id: string }[]).map((r) => r.parent_id))];
  const profiles = await getUserProfilesByIds(parentIds);
  return parentIds.map((id) => ({
    parentId: id,
    name: profiles.get(id)?.name ?? "Parent",
    email: profiles.get(id)?.email ?? "",
  }));
};

export const getStudentClasses = async (
  studentId: string
): Promise<{ classId: string; className: string }[]> => {
  const client = requireSupabase();
  const { data: memberData, error: memberError } = await client
    .from("class_members")
    .select("class_id")
    .eq("user_id", studentId);
  if (memberError || !memberData) {
    throw memberError ?? new Error("Failed to load class memberships");
  }
  const classIds = memberData.map((row) => row.class_id);
  if (classIds.length === 0) return [];
  const { data: classData, error: classError } = await client
    .from("classes")
    .select("id,name")
    .in("id", classIds);
  if (classError || !classData) {
    throw classError ?? new Error("Failed to load classes");
  }
  return classData.map((row: { id: string; name: string }) => ({
    classId: row.id,
    className: row.name,
  }));
};

export const createMission = async (params: {
  classId: string;
  teacherId: string;
  title: string;
  evaluationCriteria?: string;
  evaluationFiles?: { path: string; name: string; url?: string; mimeType?: string }[];
  dueDate?: string;
  status?: MissionStatus;
  content: Mission["content"];
  sourceUrl?: string;
  sourceNotes?: string;
  sourceFiles?: { path: string; name: string }[];
}): Promise<Mission> => {
  const client = requireSupabase();
  const payload: Omit<Mission, "id"> = {
    classId: params.classId,
    teacherId: params.teacherId,
    title: params.title,
    evaluationCriteria: params.evaluationCriteria,
    evaluationFiles: params.evaluationFiles,
    dueDate: params.dueDate,
    status: params.status ?? "ASSIGNED",
    createdAt: Date.now(),
    updatedAt: Date.now(),
    content: params.content,
    sourceUrl: params.sourceUrl,
    sourceNotes: params.sourceNotes,
    sourceFiles: params.sourceFiles,
  };
  const { data, error } = await client
    .from("missions")
    .insert({
      class_id: payload.classId,
      teacher_id: payload.teacherId,
      title: payload.title,
      evaluation_criteria: payload.evaluationCriteria ?? null,
      evaluation_files: payload.evaluationFiles ?? null,
      status: payload.status,
      due_date: payload.dueDate ?? null,
      created_at: payload.createdAt,
      updated_at: payload.updatedAt,
      content: payload.content,
      source_url: payload.sourceUrl ?? null,
      source_notes: payload.sourceNotes ?? null,
      source_files: payload.sourceFiles ?? null,
    })
    .select("*")
    .single();
  if (error || !data) {
    throw error ?? new Error("Failed to create mission");
  }
  return mapMission(data);
};

export const getClassMissions = async (classId: string): Promise<Mission[]> => {
  const client = requireSupabase();
  const { data, error } = await client
    .from("missions")
    .select("*")
    .eq("class_id", classId)
    .order("created_at", { ascending: false });
  if (error || !data) {
    throw error ?? new Error("Failed to load missions");
  }
  return data.map(mapMission);
};

export const getMissionById = async (missionId: string): Promise<Mission | null> => {
  const client = requireSupabase();
  const { data, error } = await client
    .from("missions")
    .select("*")
    .eq("id", missionId)
    .maybeSingle();
  if (error || !data) return null;
  return mapMission(data);
};

export const getStudentMissions = async (studentId: string): Promise<Mission[]> => {
  const client = requireSupabase();
  const { data: memberData, error: memberError } = await client
    .from("class_members")
    .select("class_id")
    .eq("user_id", studentId);
  if (memberError || !memberData) {
    throw memberError ?? new Error("Failed to load class memberships");
  }
  const classIds = memberData.map((row) => row.class_id);
  if (classIds.length === 0) return [];
  const { data, error } = await client.from("missions").select("*").in("class_id", classIds);
  if (error || !data) {
    throw error ?? new Error("Failed to load missions");
  }
  return data.map(mapMission);
};

const mapPlannerEvent = (row: PlannerEventRow): PlannerEvent => ({
  id: row.id,
  creatorId: row.creator_id,
  studentId: row.student_id ?? undefined,
  classId: row.class_id ?? undefined,
  type: row.type as PlannerEventType,
  title: row.title,
  day: row.day,
  hour: row.hour,
  endHour: row.end_hour ?? undefined,
  allDay: row.all_day ?? undefined,
  eventDate: row.event_date ?? undefined,
  createdAt: row.created_at,
});

export const getPlannerEventsForStudent = async (studentId: string): Promise<PlannerEvent[]> => {
  const client = requireSupabase();
  const { data: studentEventsData, error: studentError } = await client
    .from("planner_events")
    .select("*")
    .eq("student_id", studentId)
    .order("created_at", { ascending: false });
  if (studentError) throw studentError;
  const studentEvents = (studentEventsData ?? []).map(mapPlannerEvent);

  const { data: memberData } = await client
    .from("class_members")
    .select("class_id")
    .eq("user_id", studentId);
  const classIds = [...new Set((memberData ?? []).map((r: { class_id: string }) => r.class_id))];
  if (classIds.length === 0) return studentEvents;

  const { data: classEventsData, error: classError } = await client
    .from("planner_events")
    .select("*")
    .in("class_id", classIds)
    .order("created_at", { ascending: false });
  if (classError) throw classError;
  const classEvents = (classEventsData ?? []).map(mapPlannerEvent);

  const byId = new Map<string, PlannerEvent>();
  for (const ev of [...studentEvents, ...classEvents]) {
    if (!byId.has(ev.id)) byId.set(ev.id, ev);
  }
  return Array.from(byId.values()).sort((a, b) => b.createdAt - a.createdAt);
};

const PARENT_EVENT_TYPES = ["EXTRACURRICULAR", "SICK_DAY", "DOCTOR_APPOINTMENT"] as const;

export const getPlannerEventsForTeacher = async (teacherId: string): Promise<PlannerEvent[]> => {
  const client = requireSupabase();
  const { data: classes } = await client.from("classes").select("id").eq("teacher_id", teacherId);
  const classIds = (classes ?? []).map((r: { id: string }) => r.id);
  if (classIds.length === 0) return [];

  const { data: classEventsData, error: classError } = await client
    .from("planner_events")
    .select("*")
    .in("class_id", classIds)
    .order("created_at", { ascending: false });
  if (classError) throw classError;
  const classEvents = (classEventsData ?? []).map(mapPlannerEvent);

  const { data: memberRows } = await client
    .from("class_members")
    .select("user_id")
    .in("class_id", classIds)
    .eq("role", "STUDENT");
  const studentIds = [...new Set((memberRows ?? []).map((r: { user_id: string }) => r.user_id))];
  if (studentIds.length === 0) return classEvents;

  const { data: studentEventsData, error: studentError } = await client
    .from("planner_events")
    .select("*")
    .in("student_id", studentIds)
    .in("type", PARENT_EVENT_TYPES)
    .order("created_at", { ascending: false });
  if (studentError) throw studentError;
  const studentEvents = (studentEventsData ?? []).map(mapPlannerEvent);

  const byId = new Map<string, PlannerEvent>();
  for (const ev of [...classEvents, ...studentEvents]) {
    if (!byId.has(ev.id)) byId.set(ev.id, ev);
  }
  return Array.from(byId.values()).sort((a, b) => b.createdAt - a.createdAt);
};

export const getPlannerEventsForParent = async (
  parentId: string,
  studentId: string | null
): Promise<PlannerEvent[]> => {
  const client = requireSupabase();
  if (!studentId) return [];
  const { data: links, error: linkError } = await client
    .from("parent_students")
    .select("student_id")
    .eq("parent_id", parentId)
    .eq("student_id", studentId)
    .maybeSingle();
  if (linkError || !links) return [];
  const { data: studentEventsData, error: studentError } = await client
    .from("planner_events")
    .select("*")
    .eq("student_id", studentId)
    .order("created_at", { ascending: false });
  if (studentError) throw studentError;
  const studentEvents = (studentEventsData ?? []).map(mapPlannerEvent);

  const { data: memberData } = await client
    .from("class_members")
    .select("class_id")
    .eq("user_id", studentId);
  const classIds = [...new Set((memberData ?? []).map((r: { class_id: string }) => r.class_id))];
  if (classIds.length === 0) return studentEvents;

  const { data: classEventsData, error: classError } = await client
    .from("planner_events")
    .select("*")
    .in("class_id", classIds)
    .order("created_at", { ascending: false });
  if (classError) throw classError;
  const classEvents = (classEventsData ?? []).map(mapPlannerEvent);

  const byId = new Map<string, PlannerEvent>();
  for (const ev of [...studentEvents, ...classEvents]) {
    if (!byId.has(ev.id)) byId.set(ev.id, ev);
  }
  return Array.from(byId.values()).sort((a, b) => b.createdAt - a.createdAt);
};

export const createPlannerEvent = async (params: {
  creatorId: string;
  studentId?: string | null;
  classId?: string | null;
  type: PlannerEventType;
  title: string;
  day: string;
  hour: number;
  endHour?: number | null;
  allDay?: boolean | null;
  eventDate?: string | null;
}): Promise<PlannerEvent> => {
  const client = requireSupabase();
  const { data, error } = await client
    .from("planner_events")
    .insert({
      creator_id: params.creatorId,
      student_id: params.studentId ?? null,
      class_id: params.classId ?? null,
      type: params.type,
      title: params.title,
      day: params.day,
      hour: params.hour,
      end_hour: params.endHour ?? null,
      all_day: params.allDay ?? false,
      event_date: params.eventDate ?? null,
      created_at: Date.now(),
    })
    .select("*")
    .single();
  if (error || !data) throw error ?? new Error("Failed to create planner event");
  return mapPlannerEvent(data as PlannerEventRow);
};

export const updatePlannerEvent = async (
  eventId: string,
  updates: {
    title?: string;
    day?: string;
    hour?: number;
    endHour?: number | null;
    allDay?: boolean | null;
    type?: PlannerEventType;
    eventDate?: string | null;
  }
): Promise<PlannerEvent> => {
  const client = requireSupabase();
  const payload: Record<string, unknown> = {};
  if (updates.title !== undefined) payload.title = updates.title;
  if (updates.day !== undefined) payload.day = updates.day;
  if (updates.hour !== undefined) payload.hour = updates.hour;
  if (updates.endHour !== undefined) payload.end_hour = updates.endHour ?? null;
  if (updates.allDay !== undefined) payload.all_day = updates.allDay ?? false;
  if (updates.type !== undefined) payload.type = updates.type;
  if (updates.eventDate !== undefined) payload.event_date = updates.eventDate ?? null;
  const { data, error } = await client
    .from("planner_events")
    .update(payload)
    .eq("id", eventId)
    .select("*")
    .single();
  if (error || !data) throw error ?? new Error("Failed to update planner event");
  return mapPlannerEvent(data as PlannerEventRow);
};

export const deletePlannerEvent = async (eventId: string): Promise<void> => {
  const client = requireSupabase();
  const { error } = await client.from("planner_events").delete().eq("id", eventId);
  if (error) throw error;
};

export const getStudentSubmissions = async (studentId: string): Promise<MissionSubmission[]> => {
  const client = requireSupabase();
  const { data, error } = await client.from("submissions").select("*").eq("student_id", studentId);
  if (error || !data) {
    throw error ?? new Error("Failed to load submissions");
  }
  return data.map(mapSubmission);
};

export const getStudentActivitySubmissions = async (
  studentId: string
): Promise<ActivitySubmission[]> => {
  const client = requireSupabase();
  const { data, error } = await client
    .from("activity_submissions")
    .select("*")
    .eq("student_id", studentId);
  if (error || !data) {
    throw error ?? new Error("Failed to load activity submissions");
  }
  return data.map(mapActivitySubmission);
};

export const createLiveSession = async (params: {
  userId: string;
  classId?: string | null;
  missionId?: string | null;
  topic: string;
  durationMs: number;
  startedAt: number;
  endedAt: number;
  transcript?: string | null;
  summary?: string | null;
}): Promise<LiveSession> => {
  const client = requireSupabase();
  const { data, error } = await client
    .from("live_sessions")
    .insert({
      user_id: params.userId,
      class_id: params.classId ?? null,
      mission_id: params.missionId ?? null,
      topic: params.topic,
      duration_ms: params.durationMs,
      started_at: params.startedAt,
      ended_at: params.endedAt,
      transcript: params.transcript ?? null,
      summary: params.summary ?? null,
    })
    .select("*")
    .single();
  if (error || !data) {
    throw error ?? new Error("Failed to save live session");
  }
  return mapLiveSession(data);
};

export const getLiveSessionsByUser = async (params: {
  userId: string;
  missionId?: string | null;
}): Promise<LiveSession[]> => {
  const client = requireSupabase();
  let query = client
    .from("live_sessions")
    .select("*")
    .eq("user_id", params.userId)
    .order("started_at", { ascending: false });
  if (params.missionId) {
    query = query.eq("mission_id", params.missionId);
  }
  const { data, error } = await query;
  if (error || !data) {
    throw error ?? new Error("Failed to load live sessions");
  }
  return data.map(mapLiveSession);
};

export const deleteLiveSessionById = async (sessionId: string) => {
  const client = requireSupabase();
  const { error } = await client.from("live_sessions").delete().eq("id", sessionId);
  if (error) {
    throw error;
  }
};

export const submitMission = async (params: {
  classId: string;
  missionId: string;
  studentId: string;
  score: number;
  total: number;
  concepts: SubmissionConceptStat[];
}): Promise<MissionSubmission> => {
  const client = requireSupabase();
  const payload: Omit<MissionSubmission, "id"> = {
    classId: params.classId,
    missionId: params.missionId,
    studentId: params.studentId,
    score: params.score,
    total: params.total,
    concepts: params.concepts,
    completedAt: Date.now(),
  };
  const { data, error } = await client
    .from("submissions")
    .insert({
      class_id: payload.classId,
      mission_id: payload.missionId,
      student_id: payload.studentId,
      score: payload.score,
      total: payload.total,
      concepts: payload.concepts,
      completed_at: payload.completedAt,
    })
    .select("*")
    .single();
  if (error || !data) {
    throw error ?? new Error("Failed to submit mission");
  }
  return mapSubmission(data);
};

export const submitActivityResponse = async (params: {
  classId: string;
  missionId: string;
  studentId: string;
  activityIndex: number;
  response: string;
  score: number;
  feedback: string;
}): Promise<ActivitySubmission> => {
  const client = requireSupabase();
  const payload: Omit<ActivitySubmission, "id"> = {
    classId: params.classId,
    missionId: params.missionId,
    studentId: params.studentId,
    activityIndex: params.activityIndex,
    response: params.response,
    score: params.score,
    feedback: params.feedback,
    createdAt: Date.now(),
  };
  const { data, error } = await client
    .from("activity_submissions")
    .upsert(
      {
        class_id: payload.classId,
        mission_id: payload.missionId,
        student_id: payload.studentId,
        activity_index: payload.activityIndex,
        response: payload.response,
        score: payload.score,
        feedback: payload.feedback,
        created_at: payload.createdAt,
      },
      { onConflict: "mission_id,student_id,activity_index" }
    )
    .select("*")
    .single();
  if (error || !data) {
    throw error ?? new Error("Failed to submit activity response");
  }
  return mapActivitySubmission(data);
};

export const saveMissionProgress = async (params: {
  classId: string;
  missionId: string;
  studentId: string;
  completedActivities: number[];
}): Promise<MissionProgress> => {
  const client = requireSupabase();
  const id = `${params.missionId}_${params.studentId}`;
  const payload: MissionProgress = {
    id,
    classId: params.classId,
    missionId: params.missionId,
    studentId: params.studentId,
    completedActivities: params.completedActivities,
    updatedAt: Date.now(),
  };
  const { data, error } = await client
    .from("mission_progress")
    .upsert({
      id: payload.id,
      class_id: payload.classId,
      mission_id: payload.missionId,
      student_id: payload.studentId,
      completed_activities: payload.completedActivities,
      updated_at: payload.updatedAt,
    })
    .select("*")
    .single();
  if (error || !data) {
    throw error ?? new Error("Failed to save progress");
  }
  return {
    id: data.id,
    classId: data.class_id,
    missionId: data.mission_id,
    studentId: data.student_id,
    completedActivities: data.completed_activities,
    updatedAt: data.updated_at,
  };
};

export const getClassPulse = async (classId: string, missionId: string): Promise<ClassPulse> => {
  const client = requireSupabase();
  const { data, error } = await client
    .from("submissions")
    .select("*")
    .eq("class_id", classId)
    .eq("mission_id", missionId);
  if (error || !data) {
    throw error ?? new Error("Failed to load submissions");
  }
  const submissions = data.map(mapSubmission);
  if (submissions.length === 0) {
    return {
      classId,
      missionId,
      completionRate: 0,
      averageScore: 0,
      conceptStats: [],
    };
  }

  const latestByStudent = new Map<string, MissionSubmission>();
  submissions.forEach((submission) => {
    const current = latestByStudent.get(submission.studentId);
    if (!current || submission.completedAt > current.completedAt) {
      latestByStudent.set(submission.studentId, submission);
    }
  });
  const latestSubmissions = Array.from(latestByStudent.values());

  const conceptMap = new Map<string, { correct: number; total: number }>();
  let totalScore = 0;
  latestSubmissions.forEach((submission) => {
    totalScore += submission.total ? submission.score / submission.total : 0;
    submission.concepts.forEach((concept) => {
      const current = conceptMap.get(concept.concept) || { correct: 0, total: 0 };
      conceptMap.set(concept.concept, {
        correct: current.correct + concept.correct,
        total: current.total + concept.total,
      });
    });
  });

  const conceptStats: ClassPulseStat[] = Array.from(conceptMap.entries()).map(
    ([concept, totals]) => ({
      concept,
      correct: totals.correct,
      total: totals.total,
      accuracy: totals.total ? totals.correct / totals.total : 0,
    })
  );

  return {
    classId,
    missionId,
    completionRate: latestSubmissions.length,
    averageScore: totalScore / latestSubmissions.length,
    conceptStats,
  };
};

export const getLatestMissionSubmissions = async (
  classId: string,
  missionId: string
): Promise<MissionSubmission[]> => {
  const client = requireSupabase();
  const { data, error } = await client
    .from("submissions")
    .select("*")
    .eq("class_id", classId)
    .eq("mission_id", missionId);
  if (error || !data) {
    throw error ?? new Error("Failed to load submissions");
  }
  const submissions = data.map(mapSubmission);
  const latestByStudent = new Map<string, MissionSubmission>();
  submissions.forEach((submission) => {
    const current = latestByStudent.get(submission.studentId);
    if (!current || submission.completedAt > current.completedAt) {
      latestByStudent.set(submission.studentId, submission);
    }
  });
  return Array.from(latestByStudent.values());
};

export const getActivityPulse = async (
  classId: string,
  missionId: string
): Promise<ActivityPulse> => {
  const client = requireSupabase();
  const { data, error } = await client
    .from("activity_submissions")
    .select("*")
    .eq("class_id", classId)
    .eq("mission_id", missionId);
  if (error || !data) {
    throw error ?? new Error("Failed to load activity submissions");
  }
  if (data.length === 0) {
    return { classId, missionId, averageScore: 0, submissionsCount: 0, activityStats: [] };
  }
  const totalScore = data.reduce((acc, row) => acc + row.score, 0);
  const activityTotals = new Map<number, { totalScore: number; count: number }>();
  data.forEach((row) => {
    const current = activityTotals.get(row.activity_index) || { totalScore: 0, count: 0 };
    activityTotals.set(row.activity_index, {
      totalScore: current.totalScore + row.score,
      count: current.count + 1,
    });
  });
  const activityStats = Array.from(activityTotals.entries())
    .map(([activityIndex, totals]) => ({
      activityIndex,
      averageScore: totals.count ? totals.totalScore / totals.count : 0,
      submissionsCount: totals.count,
    }))
    .sort((a, b) => a.activityIndex - b.activityIndex);
  return {
    classId,
    missionId,
    averageScore: totalScore / data.length,
    submissionsCount: data.length,
    activityStats,
  };
};

export const updateMissionStatus = async (missionId: string, status: MissionStatus) => {
  const client = requireSupabase();
  const { error } = await client
    .from("missions")
    .update({ status, updated_at: Date.now() })
    .eq("id", missionId);
  if (error) {
    throw error;
  }
};

export const updateMission = async (
  missionId: string,
  updates: {
    title?: string;
    dueDate?: string;
  }
): Promise<Mission> => {
  const client = requireSupabase();
  const payload: Partial<MissionRow> = {
    title: updates.title,
    due_date: updates.dueDate ?? null,
    updated_at: Date.now(),
  };
  const { data, error } = await client
    .from("missions")
    .update(payload)
    .eq("id", missionId)
    .select("*")
    .single();
  if (error || !data) {
    throw error ?? new Error("Failed to update mission");
  }
  return mapMission(data);
};

export const deleteMission = async (missionId: string) => {
  const client = requireSupabase();
  const { error } = await client.from("missions").delete().eq("id", missionId);
  if (error) {
    throw error;
  }
};
