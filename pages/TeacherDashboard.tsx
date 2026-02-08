import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Users, Copy, Loader2, Pencil, Trash2 } from "lucide-react";
import { useAuth } from "../hooks/useAuth";
import { Classroom } from "../types";
import {
  createClassroom,
  deleteClassroom,
  getTeacherClasses,
  updateClassroom,
} from "../services/classroomService";

const TeacherDashboard: React.FC = () => {
  const navigate = useNavigate();
  const { user, profile } = useAuth();
  const [classes, setClasses] = useState<Classroom[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [recentClass, setRecentClass] = useState<Classroom | null>(null);
  const [showCreatedBanner, setShowCreatedBanner] = useState(false);
  const [createError, setCreateError] = useState("");
  const [editingClassId, setEditingClassId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editGrade, setEditGrade] = useState("");
  const [editSubject, setEditSubject] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [pendingDeleteClassId, setPendingDeleteClassId] = useState<string | null>(null);
  const [deletingClassId, setDeletingClassId] = useState<string | null>(null);
  const [classError, setClassError] = useState("");
  const [name, setName] = useState("");
  const [grade, setGrade] = useState("");
  const [subject, setSubject] = useState("");

  useEffect(() => {
    const loadClasses = async () => {
      if (!user) return;
      setIsLoading(true);
      setLoadError("");
      try {
        const data = await getTeacherClasses(user.id);
        setClasses(data);
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : typeof error === "object" && error && "message" in error
              ? String((error as { message?: string }).message)
              : "Could not load classes.";
        setLoadError(message);
      } finally {
        setIsLoading(false);
      }
    };
    loadClasses();
  }, [user]);

  useEffect(() => {
    if (!showCreatedBanner) return;
    const timer = window.setTimeout(() => {
      setShowCreatedBanner(false);
      setRecentClass(null);
    }, 10000);
    return () => window.clearTimeout(timer);
  }, [showCreatedBanner]);

  const handleCreateClass = async () => {
    if (!user || !name.trim()) return;
    if (!grade.trim()) {
      setCreateError("Grade is required so learning materials can adapt to the class.");
      return;
    }
    setIsCreating(true);
    setCreateError("");
    try {
      const newClass = await createClassroom({
        name: name.trim(),
        grade: grade.trim(),
        subject: subject.trim() || undefined,
        teacherId: user.id,
      });
      setClasses((prev) => [newClass, ...prev]);
      setRecentClass(newClass);
      setShowCreatedBanner(true);
      setName("");
      setGrade("");
      setSubject("");
    } catch (error) {
      const fallback = "Could not create class.";
      const message =
        error instanceof Error
          ? error.message
          : typeof error === "object" && error && "message" in error
            ? String((error as { message?: string }).message)
            : fallback;
      setCreateError(
        `${message} If this is your first class, confirm the Supabase schema + RLS are applied.`
      );
    } finally {
      setIsCreating(false);
    }
  };

  const handleCopyCode = async (joinCode: string) => {
    await navigator.clipboard.writeText(joinCode);
  };

  const handleEditClass = (classroom: Classroom) => {
    setEditingClassId(classroom.id);
    setEditName(classroom.name);
    setEditGrade(classroom.grade ?? "");
    setEditSubject(classroom.subject ?? "");
    setClassError("");
  };

  const handleCancelEdit = () => {
    setEditingClassId(null);
    setEditName("");
    setEditGrade("");
    setEditSubject("");
    setClassError("");
  };

  const handleSaveClass = async () => {
    if (!editingClassId) return;
    if (!editGrade.trim()) {
      setClassError("Grade is required so learning materials can adapt to the class.");
      return;
    }
    setIsSaving(true);
    setClassError("");
    try {
      const updated = await updateClassroom(editingClassId, {
        name: editName.trim() || "Untitled class",
        grade: editGrade.trim(),
        subject: editSubject.trim() || undefined,
      });
      setClasses((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      handleCancelEdit();
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : typeof error === "object" && error && "message" in error
            ? String((error as { message?: string }).message)
            : "Could not update class.";
      setClassError(message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteClass = async (classId: string) => {
    setPendingDeleteClassId(null);
    setDeletingClassId(classId);
    setClassError("");
    try {
      await deleteClassroom(classId);
      setClasses((prev) => prev.filter((item) => item.id !== classId));
      if (editingClassId === classId) {
        handleCancelEdit();
      }
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : typeof error === "object" && error && "message" in error
            ? String((error as { message?: string }).message)
            : "Could not delete class.";
      setClassError(message);
    } finally {
      setDeletingClassId(null);
    }
  };

  const handleDismissBanner = () => {
    setShowCreatedBanner(false);
    setRecentClass(null);
  };

  return (
    <div className="space-y-8 pb-10">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h2 className="text-3xl font-extrabold text-ink font-display">Command Center</h2>
          <p className="text-ink/70 font-display">
            Welcome {profile?.name || "Teacher"}! Create classes and assign AI missions.
          </p>
        </div>
      </div>

      <section
        id="class-create"
        className="bg-loop-50 rounded-3xl border border-blue-200 shadow-sm p-6 space-y-4"
      >
        <div className="flex items-center gap-2 text-loop-900 font-bold">
          <Users size={18} /> Create a class
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          <input
            type="text"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Class name (e.g. Grade 5 Science)"
            className="rounded-xl border border-blue-200 p-3 focus:outline-none focus:ring-2 focus:ring-primary"
          />
          <input
            type="text"
            value={grade}
            onChange={(event) => setGrade(event.target.value)}
            placeholder="Grade (required, e.g. 5th, Year 3)"
            className="rounded-xl border border-blue-200 p-3 focus:outline-none focus:ring-2 focus:ring-primary"
          />
          <input
            type="text"
            value={subject}
            onChange={(event) => setSubject(event.target.value)}
            placeholder="Subject (e.g. Math)"
            className="rounded-xl border border-blue-200 p-3 focus:outline-none focus:ring-2 focus:ring-primary"
          />
        </div>
        <button
          onClick={handleCreateClass}
          disabled={isCreating || !name.trim()}
          className={`w-full md:w-auto px-6 py-3 rounded-xl font-bold text-white transition-colors ${
            isCreating || !name.trim() ? "bg-ink/40" : "bg-primary hover:bg-primary-hover"
          }`}
        >
          {isCreating ? "Creating..." : "Create class"}
        </button>
        {createError && (
          <div className="rounded-xl bg-red-50 border border-red-100 text-red-700 text-sm font-semibold px-4 py-3">
            {createError}
          </div>
        )}
      </section>

      {showCreatedBanner && recentClass && (
        <section className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <p className="text-sm font-bold text-emerald-700">Class created</p>
            <p className="text-sm text-ink/70">
              {recentClass.name} · Join code {recentClass.joinCode}
            </p>
            <p className="text-xs text-ink/60 mt-1">
              All learning material for this class will be adapted for Grade{" "}
              {recentClass.grade || "this"} students.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => handleCopyCode(recentClass.joinCode)}
              className="px-3 py-2 rounded-lg bg-white text-emerald-700 font-bold text-sm border border-emerald-200 hover:bg-emerald-50"
            >
              Copy code
            </button>
            <button
              onClick={() => navigate(`/teacher/class/${recentClass.id}`)}
              className="px-3 py-2 rounded-lg bg-emerald-500 text-white font-bold text-sm hover:bg-emerald-600"
            >
              Open class
            </button>
            <button
              onClick={handleDismissBanner}
              className="px-3 py-2 rounded-lg text-ink/60 text-sm font-semibold hover:text-ink"
            >
              Dismiss
            </button>
          </div>
        </section>
      )}

      <section className="space-y-4">
        <h3 className="text-xl font-bold text-ink font-display">Your classes</h3>
        {loadError && (
          <div className="rounded-xl bg-red-50 border border-red-100 text-red-700 text-sm font-semibold px-4 py-3">
            {loadError}
          </div>
        )}
        {editingClassId && (
          <div className="bg-white rounded-3xl border border-ink/10 shadow-sm p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-lg font-bold text-ink">Edit class</h4>
              <button
                onClick={handleCancelEdit}
                className="text-sm font-semibold text-ink/60 hover:text-ink"
              >
                Cancel
              </button>
            </div>
            <div className="grid gap-4 md:grid-cols-3">
              <div className="space-y-2">
                <label className="text-xs font-bold text-ink uppercase tracking-wide">
                  Class name
                </label>
                <input
                  type="text"
                  value={editName}
                  onChange={(event) => setEditName(event.target.value)}
                  className="w-full rounded-xl border border-ink/20 p-3 focus:outline-none focus:ring-2 focus:ring-primary/40"
                />
              </div>
              <div className="space-y-2">
                <label className="text-xs font-bold text-ink uppercase tracking-wide">
                  Grade (required)
                </label>
                <input
                  type="text"
                  value={editGrade}
                  onChange={(event) => setEditGrade(event.target.value)}
                  className="w-full rounded-xl border border-ink/20 p-3 focus:outline-none focus:ring-2 focus:ring-primary/40"
                />
              </div>
              <div className="space-y-2">
                <label className="text-xs font-bold text-ink uppercase tracking-wide">
                  Subject
                </label>
                <input
                  type="text"
                  value={editSubject}
                  onChange={(event) => setEditSubject(event.target.value)}
                  className="w-full rounded-xl border border-ink/20 p-3 focus:outline-none focus:ring-2 focus:ring-primary/40"
                />
              </div>
            </div>
            {classError && (
              <div className="rounded-xl bg-red-50 border border-red-100 text-red-700 text-sm font-semibold px-4 py-3">
                {classError}
              </div>
            )}
            <button
              onClick={handleSaveClass}
              disabled={isSaving}
              className={`px-5 py-2 rounded-xl font-bold text-white transition-colors ${
                isSaving ? "bg-ink/40" : "bg-primary hover:bg-primary-hover"
              }`}
            >
              {isSaving ? "Saving..." : "Save changes"}
            </button>
          </div>
        )}
        {isLoading ? (
          <div className="flex items-center gap-2 text-ink/60">
            <Loader2 className="animate-spin" size={18} /> Loading classes...
          </div>
        ) : classes.length === 0 ? (
          <div className="rounded-2xl bg-amber-50 border border-dashed border-amber-200 p-6 text-ink/70">
            No classes yet. Create your first class to get started.
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-4">
            {(() => {
              const cardColors = [
                "border-l-4 border-l-violet-500 bg-violet-50/40",
                "border-l-4 border-l-amber-500 bg-amber-50/40",
                "border-l-4 border-l-rose-400 bg-rose-50/40",
                "border-l-4 border-l-teal-500 bg-teal-50/40",
              ];
              const accents = [
                {
                  joinCode: "text-violet-700",
                  copy: "text-violet-600 hover:text-violet-800",
                  edit: "text-violet-600 hover:text-violet-800 hover:bg-violet-100",
                  button:
                    "border-violet-500 text-violet-700 bg-violet-50 hover:bg-violet-500 hover:text-white",
                },
                {
                  joinCode: "text-amber-700",
                  copy: "text-amber-600 hover:text-amber-800",
                  edit: "text-amber-600 hover:text-amber-800 hover:bg-amber-100",
                  button:
                    "border-amber-500 text-amber-700 bg-amber-50 hover:bg-amber-500 hover:text-white",
                },
                {
                  joinCode: "text-rose-700",
                  copy: "text-rose-600 hover:text-rose-800",
                  edit: "text-rose-600 hover:text-rose-800 hover:bg-rose-100",
                  button:
                    "border-rose-500 text-rose-700 bg-rose-50 hover:bg-rose-500 hover:text-white",
                },
                {
                  joinCode: "text-teal-700",
                  copy: "text-teal-600 hover:text-teal-800",
                  edit: "text-teal-600 hover:text-teal-800 hover:bg-teal-100",
                  button:
                    "border-teal-500 text-teal-700 bg-teal-50 hover:bg-teal-500 hover:text-white",
                },
              ];
              const subjectKey = (c: Classroom) => (c.subject && c.subject.trim()) || "";
              const uniqueSubjects = (
                Array.from(new Set(classes.map((c) => subjectKey(c)))) as string[]
              ).sort((a, b) => (a === "" ? 1 : b === "" ? -1 : a.localeCompare(b)));
              const subjectToColorIndex: Record<string, number> = {};
              uniqueSubjects.forEach((s: string, i: number) => {
                subjectToColorIndex[s] = i;
              });
              const colorIndex = (c: Classroom) => subjectToColorIndex[subjectKey(c)] ?? 0;
              return classes.map((classroom) => {
                const idx = colorIndex(classroom);
                const cardStyle = cardColors[idx % cardColors.length];
                const accent = accents[idx % accents.length];
                return (
                  <div
                    key={classroom.id}
                    className={`border border-ink/10 rounded-2xl p-5 shadow-sm space-y-3 ${cardStyle}`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h4 className="text-lg font-bold text-ink truncate">{classroom.name}</h4>
                        <p className="text-sm text-ink/60">
                          {classroom.grade || "Grade"} · {classroom.subject || "Subject"}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleEditClass(classroom)}
                          className={`p-1.5 rounded-md ${accent.edit}`}
                          aria-label="Edit class"
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingDeleteClassId(classroom.id)}
                          className="p-1.5 rounded-md text-red-400 hover:text-red-600 hover:bg-red-50"
                          aria-label="Delete class"
                          disabled={deletingClassId === classroom.id}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                    {pendingDeleteClassId === classroom.id && (
                      <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-ink/70">
                        <span className="rounded-full bg-red-50 text-red-600 px-2 py-1">
                          Confirm delete?
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDeleteClass(classroom.id)}
                          className="px-2.5 py-1 rounded-full bg-red-600 text-white hover:bg-red-700"
                          disabled={deletingClassId === classroom.id}
                        >
                          Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingDeleteClassId(null)}
                          className="px-2.5 py-1 rounded-full border border-ink/20 text-ink hover:bg-surface"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                    <div className="flex items-center justify-between bg-white/80 rounded-xl px-3 py-2">
                      <span className={`text-sm font-bold ${accent.joinCode}`}>
                        Join code: {classroom.joinCode}
                      </span>
                      <button
                        onClick={() => handleCopyCode(classroom.joinCode)}
                        className={`flex items-center gap-1 text-xs font-bold ${accent.copy}`}
                      >
                        <Copy size={12} /> Copy
                      </button>
                    </div>
                    <button
                      onClick={() => navigate(`/teacher/class/${classroom.id}`)}
                      className={`w-full py-2 rounded-xl border-2 font-bold transition-colors ${accent.button}`}
                    >
                      Open class
                    </button>
                  </div>
                );
              });
            })()}
          </div>
        )}
      </section>
    </div>
  );
};

export default TeacherDashboard;
