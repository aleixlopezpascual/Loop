import React, { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  BarChart3,
  BookOpen,
  ChevronLeft,
  Loader2,
  PlusCircle,
  Pencil,
  Trash2,
} from "lucide-react";
import { ActivityPulse, ClassPulse, Classroom, Mission } from "../types";
import {
  deleteMission,
  getClassById,
  getClassMembers,
  getClassMissions,
  getActivityPulse,
  getClassPulse,
  updateMission,
} from "../services/classroomService";

const ClassDetail: React.FC = () => {
  const { classId } = useParams();
  const navigate = useNavigate();
  const [classroom, setClassroom] = useState<Classroom | null>(null);
  const [missions, setMissions] = useState<Mission[]>([]);
  const [activeMissionId, setActiveMissionId] = useState<string | null>(null);
  const [pulse, setPulse] = useState<ClassPulse | null>(null);
  const [activityPulse, setActivityPulse] = useState<ActivityPulse | null>(null);
  const [memberCount, setMemberCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [editingMissionId, setEditingMissionId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDueDate, setEditDueDate] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [pendingDeleteMissionId, setPendingDeleteMissionId] = useState<string | null>(null);
  const [deletingMissionId, setDeletingMissionId] = useState<string | null>(null);
  const [missionError, setMissionError] = useState("");

  useEffect(() => {
    const loadClass = async () => {
      if (!classId) return;
      setIsLoading(true);
      setLoadError("");
      try {
        const [classData, missionData, members] = await Promise.all([
          getClassById(classId),
          getClassMissions(classId),
          getClassMembers(classId),
        ]);
        setClassroom(classData);
        setMissions(missionData);
        setMemberCount(members.length);
        setActiveMissionId(missionData[0]?.id ?? null);
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : typeof error === "object" && error && "message" in error
              ? String((error as { message?: string }).message)
              : "Could not load class.";
        setLoadError(message);
      } finally {
        setIsLoading(false);
      }
    };
    loadClass();
  }, [classId]);

  useEffect(() => {
    const loadPulse = async () => {
      if (!classId || !activeMissionId) {
        setPulse(null);
        setActivityPulse(null);
        return;
      }
      const [quizPulse, activityData] = await Promise.all([
        getClassPulse(classId, activeMissionId),
        getActivityPulse(classId, activeMissionId).catch(() => ({
          classId,
          missionId: activeMissionId,
          averageScore: 0,
          submissionsCount: 0,
        })),
      ]);
      setPulse(quizPulse);
      setActivityPulse(activityData);
    };
    loadPulse();
  }, [classId, activeMissionId]);

  const activeMission = useMemo(
    () => missions.find((mission) => mission.id === activeMissionId) || null,
    [missions, activeMissionId]
  );

  useEffect(() => {
    setPendingDeleteMissionId(null);
  }, [activeMissionId]);

  const handleEditMission = (mission: Mission) => {
    setEditingMissionId(mission.id);
    setEditTitle(mission.title);
    setEditDueDate(mission.dueDate ?? "");
    setMissionError("");
  };

  const handleCancelEdit = () => {
    setEditingMissionId(null);
    setEditTitle("");
    setEditDueDate("");
    setMissionError("");
  };

  const handleSaveEdit = async () => {
    if (!editingMissionId) return;
    setIsSaving(true);
    setMissionError("");
    try {
      const updated = await updateMission(editingMissionId, {
        title: editTitle.trim() || "Untitled mission",
        dueDate: editDueDate || undefined,
      });
      setMissions((prev) => prev.map((mission) => (mission.id === updated.id ? updated : mission)));
      setEditingMissionId(null);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : typeof error === "object" && error && "message" in error
            ? String((error as { message?: string }).message)
            : "Could not update mission.";
      setMissionError(message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteMission = async (missionId: string) => {
    setPendingDeleteMissionId(null);
    setDeletingMissionId(missionId);
    setMissionError("");
    try {
      await deleteMission(missionId);
      setMissions((prev) => prev.filter((mission) => mission.id !== missionId));
      if (activeMissionId === missionId) {
        const remaining = missions.filter((mission) => mission.id !== missionId);
        setActiveMissionId(remaining[0]?.id ?? null);
      }
      if (editingMissionId === missionId) {
        handleCancelEdit();
      }
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : typeof error === "object" && error && "message" in error
            ? String((error as { message?: string }).message)
            : "Could not delete mission.";
      setMissionError(message);
    } finally {
      setDeletingMissionId(null);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center gap-2 text-[#3e2723]/60">
        <Loader2 className="animate-spin" size={18} /> Loading class...
      </div>
    );
  }

  if (!classroom) {
    return (
      <div className="space-y-4">
        <button
          onClick={() => navigate("/teacher")}
          className="flex items-center gap-2 text-[#001d3d] font-bold"
        >
          <ChevronLeft size={18} /> Back to classes
        </button>
        {loadError ? (
          <div className="rounded-xl bg-red-50 border border-red-100 text-red-700 text-sm font-semibold px-4 py-3">
            {loadError}
          </div>
        ) : (
          <p className="text-[#3e2723]/70">Class not found.</p>
        )}
      </div>
    );
  }

  const completionRate = memberCount
    ? Math.round(((pulse?.completionRate || 0) / memberCount) * 100)
    : 0;
  const averageScore = pulse?.averageScore ? Math.round(pulse.averageScore * 100) : 0;
  const averageActivityScore = activityPulse?.averageScore
    ? Math.round(activityPulse.averageScore)
    : 0;

  return (
    <div className="space-y-8 pb-12">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <button
            onClick={() => navigate("/teacher")}
            className="flex items-center gap-2 text-[#001d3d] font-bold mb-2"
          >
            <ChevronLeft size={18} /> Back to classes
          </button>
          <h2 className="text-3xl font-extrabold text-[#3e2723] font-display">{classroom.name}</h2>
          <p className="text-[#3e2723]/70 font-display">
            {classroom.grade || "Grade"} · {classroom.subject || "Subject"} · {memberCount} students
          </p>
        </div>
        <button
          onClick={() => navigate(`/teacher/class/${classroom.id}/mission/new`)}
          className="inline-flex items-center gap-2 bg-[#001d3d] text-white px-4 py-2 rounded-xl font-bold hover:bg-[#002855] transition-colors"
        >
          <PlusCircle size={18} /> New mission
        </button>
      </div>

      <section className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1 bg-white rounded-3xl border border-[#3e2723]/10 shadow-sm p-5 space-y-4">
          <div className="flex items-center gap-2 text-[#001d3d] font-bold">
            <BookOpen size={18} /> Mission packs
          </div>
          {missions.length === 0 ? (
            <p className="text-sm text-[#3e2723]/60">No missions assigned yet.</p>
          ) : (
            <div className="space-y-2">
              {missions.map((mission) => (
                <button
                  key={mission.id}
                  onClick={() => setActiveMissionId(mission.id)}
                  className={`w-full text-left rounded-xl border px-4 py-3 font-semibold transition-colors ${
                    activeMissionId === mission.id
                      ? "border-[#001d3d] bg-[#001d3d]/5 text-[#001d3d]"
                      : "border-[#3e2723]/10 text-[#3e2723] hover:bg-[#f0f2f5]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm truncate">{mission.title}</p>
                      <p className="text-xs text-[#3e2723]/60">
                        Due {mission.dueDate || "flexible"}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          handleEditMission(mission);
                        }}
                        className="p-1.5 rounded-md text-[#001d3d]/70 hover:text-[#001d3d] hover:bg-[#001d3d]/10"
                        aria-label="Edit mission"
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          setPendingDeleteMissionId(mission.id);
                        }}
                        className="p-1.5 rounded-md text-red-400 hover:text-red-600 hover:bg-red-50"
                        aria-label="Delete mission"
                        disabled={deletingMissionId === mission.id}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                  {pendingDeleteMissionId === mission.id && (
                    <div className="mt-3 flex flex-wrap items-center gap-2 text-xs font-semibold text-[#3e2723]/70">
                      <span className="rounded-full bg-red-50 text-red-600 px-2 py-1">
                        Confirm delete?
                      </span>
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          handleDeleteMission(mission.id);
                        }}
                        className="px-2.5 py-1 rounded-full bg-red-600 text-white hover:bg-red-700"
                        disabled={deletingMissionId === mission.id}
                      >
                        Delete
                      </button>
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          setPendingDeleteMissionId(null);
                        }}
                        className="px-2.5 py-1 rounded-full border border-[#3e2723]/20 text-[#3e2723] hover:bg-[#f0f2f5]"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-2 space-y-6">
          {editingMissionId && (
            <div className="bg-white rounded-3xl border border-[#3e2723]/10 shadow-sm p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="text-lg font-bold text-[#3e2723]">Edit mission</h4>
                <button
                  onClick={handleCancelEdit}
                  className="text-sm font-semibold text-[#3e2723]/60 hover:text-[#3e2723]"
                >
                  Cancel
                </button>
              </div>
              <div className="grid md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-[#3e2723] uppercase tracking-wide">
                    Mission name
                  </label>
                  <input
                    type="text"
                    value={editTitle}
                    onChange={(event) => setEditTitle(event.target.value)}
                    className="w-full rounded-xl border border-[#3e2723]/20 p-3 focus:outline-none focus:ring-2 focus:ring-[#001d3d]/40"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-[#3e2723] uppercase tracking-wide">
                    Mission deadline (optional)
                  </label>
                  <input
                    type="date"
                    value={editDueDate}
                    onChange={(event) => setEditDueDate(event.target.value)}
                    className="w-full rounded-xl border border-[#3e2723]/20 p-3 focus:outline-none focus:ring-2 focus:ring-[#001d3d]/40"
                  />
                </div>
              </div>
              {missionError && (
                <div className="rounded-xl bg-red-50 border border-red-100 text-red-700 text-sm font-semibold px-4 py-3">
                  {missionError}
                </div>
              )}
              <button
                onClick={handleSaveEdit}
                disabled={isSaving}
                className={`px-5 py-2 rounded-xl font-bold text-white transition-colors ${
                  isSaving ? "bg-[#3e2723]/40" : "bg-[#001d3d] hover:bg-[#002855]"
                }`}
              >
                {isSaving ? "Saving..." : "Save changes"}
              </button>
            </div>
          )}

          <div className="bg-white rounded-3xl border border-[#3e2723]/10 shadow-sm p-6">
            <div className="flex items-center gap-2 text-[#001d3d] font-bold mb-4">
              <BarChart3 size={18} /> Live pulse
            </div>
            {!activeMission ? (
              <p className="text-sm text-[#3e2723]/60">Select a mission to see analytics.</p>
            ) : (
              <div className="grid md:grid-cols-4 gap-4">
                <div className="bg-[#f0f9ff] rounded-2xl p-4">
                  <p className="text-xs font-bold text-[#001d3d]/60 uppercase">Completion</p>
                  <p className="text-3xl font-extrabold text-[#001d3d]">{completionRate}%</p>
                </div>
                <div className="bg-[#fef9c3] rounded-2xl p-4">
                  <p className="text-xs font-bold text-[#3e2723]/60 uppercase">Quiz average</p>
                  <p className="text-3xl font-extrabold text-[#3e2723]">{averageScore}%</p>
                </div>
                <div className="bg-[#ecfeff] rounded-2xl p-4">
                  <p className="text-xs font-bold text-[#0f766e]/60 uppercase">Activity average</p>
                  <p className="text-3xl font-extrabold text-[#0f766e]">{averageActivityScore}%</p>
                </div>
                <div className="bg-[#f0fdf4] rounded-2xl p-4">
                  <p className="text-xs font-bold text-[#166534]/60 uppercase">Submissions</p>
                  <p className="text-3xl font-extrabold text-[#166534]">
                    {pulse?.completionRate || 0}/{memberCount}
                  </p>
                </div>
              </div>
            )}
            {activeMission && (pulse?.completionRate || 0) === 0 && (
              <div className="mt-4 rounded-2xl border border-dashed border-[#3e2723]/15 bg-[#f8fafc] p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <div>
                  <p className="text-sm font-bold text-[#3e2723]">No data yet</p>
                  <p className="text-sm text-[#3e2723]/60">
                    Share the join code and ask students to complete the mission to unlock
                    analytics.
                  </p>
                </div>
                <button
                  onClick={() => navigate(`/teacher/class/${classroom.id}`)}
                  className="px-4 py-2 rounded-lg bg-[#001d3d] text-white font-bold text-sm hover:bg-[#002855]"
                >
                  View class details
                </button>
              </div>
            )}
          </div>

          {activeMission?.sourceFiles && activeMission.sourceFiles.length > 0 && (
            <div className="bg-white rounded-3xl border border-[#3e2723]/10 shadow-sm p-6">
              <h4 className="text-lg font-bold text-[#3e2723] mb-4">Source files</h4>
              <div className="space-y-2">
                {activeMission.sourceFiles.map((file) => (
                  <a
                    key={file.path}
                    href={file.url || undefined}
                    target={file.url ? "_blank" : undefined}
                    rel={file.url ? "noreferrer" : undefined}
                    className={`block text-sm font-semibold ${
                      file.url ? "text-[#001d3d] hover:underline" : "text-[#3e2723]/60"
                    }`}
                  >
                    {file.name}
                  </a>
                ))}
              </div>
            </div>
          )}

          <div className="bg-white rounded-3xl border border-[#3e2723]/10 shadow-sm p-6">
            <h4 className="text-lg font-bold text-[#3e2723] mb-4">Concept gaps</h4>
            {!pulse || pulse.conceptStats.length === 0 ? (
              <p className="text-sm text-[#3e2723]/60">No quiz data yet.</p>
            ) : (
              <div className="space-y-3">
                {pulse.conceptStats.map((stat) => (
                  <div key={stat.concept} className="space-y-1">
                    <div className="flex items-center justify-between text-sm font-semibold text-[#3e2723]">
                      <span>{stat.concept}</span>
                      <span>{Math.round(stat.accuracy * 100)}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-[#f0f2f5] overflow-hidden">
                      <div
                        className="h-2 bg-[#001d3d]"
                        style={{ width: `${Math.round(stat.accuracy * 100)}%` }}
                      ></div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};

export default ClassDetail;
