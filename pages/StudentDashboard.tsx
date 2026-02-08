import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { BookOpen, Loader2, LogIn, Star } from "lucide-react";
import { useAuth } from "../hooks/useAuth";
import { Classroom, Mission } from "../types";
import {
  addClassMember,
  getClassByCode,
  getClassById,
  getStudentActivitySubmissions,
  getStudentMissions,
  getStudentSubmissions,
} from "../services/classroomService";

const JOIN_TIMEOUT_MS = 12000;

const withTimeout = async <T,>(
  promise: Promise<T>,
  timeoutMs: number,
  timeoutMessage: string
): Promise<T> => {
  let timeoutId: number | null = null;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timeoutId = window.setTimeout(() => reject(new Error(timeoutMessage)), timeoutMs);
  });

  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    if (timeoutId !== null) {
      window.clearTimeout(timeoutId);
    }
  }
};

const StudentDashboard: React.FC = () => {
  const navigate = useNavigate();
  const { user, profile } = useAuth();
  const [joinCode, setJoinCode] = useState("");
  const [joinError, setJoinError] = useState("");
  const [joinSuccess, setJoinSuccess] = useState("");
  const [isJoining, setIsJoining] = useState(false);
  const [missions, setMissions] = useState<Mission[]>([]);
  const [classMap, setClassMap] = useState<Record<string, Classroom>>({});
  const [completedMissionIds, setCompletedMissionIds] = useState<Set<string>>(new Set());
  const [isLoading, setIsLoading] = useState(true);
  const [missionsError, setMissionsError] = useState("");

  const loadMissions = async () => {
    if (!user) {
      setMissions([]);
      setClassMap({});
      setMissionsError("");
      setIsLoading(false);
      return false;
    }
    setIsLoading(true);
    setMissionsError("");
    try {
      const data = await withTimeout(
        getStudentMissions(user.id),
        JOIN_TIMEOUT_MS,
        "Loading missions timed out."
      );
      setMissions(data);
      try {
        const [submissions, activitySubmissions] = await Promise.all([
          withTimeout(
            getStudentSubmissions(user.id),
            JOIN_TIMEOUT_MS,
            "Loading submissions timed out."
          ),
          withTimeout(
            getStudentActivitySubmissions(user.id),
            JOIN_TIMEOUT_MS,
            "Loading activity submissions timed out."
          ),
        ]);
        const quizCompleted = new Set(submissions.map((submission) => submission.missionId));
        const activityCountMap = new Map<string, Set<number>>();
        activitySubmissions.forEach((submission) => {
          if (!activityCountMap.has(submission.missionId)) {
            activityCountMap.set(submission.missionId, new Set());
          }
          activityCountMap.get(submission.missionId)?.add(submission.activityIndex);
        });
        const completed = new Set<string>();
        data.forEach((mission) => {
          if (!quizCompleted.has(mission.id)) return;
          const requiredActivities = mission.content.activities.length;
          const completedActivities = activityCountMap.get(mission.id)?.size ?? 0;
          if (completedActivities >= requiredActivities) {
            completed.add(mission.id);
          }
        });
        setCompletedMissionIds(completed);
      } catch (error) {
        console.error("Failed to load submissions", error);
        setCompletedMissionIds(new Set());
      }
      const uniqueClassIds = Array.from(new Set(data.map((mission) => mission.classId)));
      const classEntries = await withTimeout(
        Promise.all(
          uniqueClassIds.map(async (id) => {
            const classData = await getClassById(id);
            return classData ? [id, classData] : null;
          })
        ),
        JOIN_TIMEOUT_MS,
        "Loading class details timed out."
      );
      const map: Record<string, Classroom> = {};
      classEntries.forEach((entry) => {
        if (entry) {
          const [id, data] = entry as [string, Classroom];
          map[id] = data;
        }
      });
      setClassMap(map);
      return true;
    } catch (error) {
      console.error("Failed to load missions", error);
      setMissions([]);
      setClassMap({});
      setMissionsError("We couldn't load your missions. Please refresh.");
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadMissions();
  }, [user]);

  const handleJoinClass = async () => {
    if (!user || !joinCode.trim()) return;
    setJoinError("");
    setJoinSuccess("");
    setIsJoining(true);
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setJoinError("You're offline. Check your connection and try again.");
      setIsJoining(false);
      return;
    }
    try {
      const classroom = await withTimeout(
        getClassByCode(joinCode.trim().toUpperCase()),
        JOIN_TIMEOUT_MS,
        "Class lookup timed out. Check your connection and Supabase URL."
      );
      if (!classroom) {
        setJoinError("We could not find a class with that code.");
        return;
      }
      await withTimeout(
        addClassMember({ classId: classroom.id, userId: user.id, role: "STUDENT" }),
        JOIN_TIMEOUT_MS,
        "Joining the class is taking too long. Check your connection and try again."
      );
      setJoinCode("");
      setJoinSuccess(`Joined ${classroom.name}. Missions will appear below.`);
      window.setTimeout(() => setJoinSuccess(""), 5000);
      void loadMissions();
    } catch (error) {
      if (error instanceof Error && error.message) {
        setJoinError(error.message);
      } else {
        setJoinError("Joining failed. Please try again.");
      }
    } finally {
      setIsJoining(false);
    }
  };

  return (
    <div className="space-y-8 pb-10">
      <div>
        <h2 className="text-3xl font-extrabold text-ink font-display">Mission Control</h2>
        <p className="text-ink/70 font-display">
          Hi {profile?.name || "Explorer"}! Join a class to unlock your missions.
        </p>
      </div>

      <section className="bg-loop-50 rounded-3xl border border-blue-200 shadow-sm p-6 space-y-4">
        <div className="flex items-center gap-2 text-loop-900 font-bold">
          <LogIn size={18} /> Join a class
        </div>
        <div className="flex flex-col md:flex-row gap-3">
          <input
            type="text"
            value={joinCode}
            onChange={(event) => {
              setJoinCode(event.target.value.toUpperCase());
              if (joinError) setJoinError("");
            }}
            placeholder="Enter 6-character code"
            className="flex-1 rounded-xl border border-blue-200 p-3 focus:outline-none focus:ring-2 focus:ring-primary uppercase tracking-widest"
          />
          <button
            onClick={handleJoinClass}
            disabled={isJoining || !joinCode.trim()}
            className={`px-6 py-3 rounded-xl font-bold text-white transition-colors ${
              isJoining || !joinCode.trim() ? "bg-ink/40" : "bg-primary hover:bg-primary-hover"
            }`}
          >
            {isJoining ? "Joining..." : "Join"}
          </button>
        </div>
        <p className="text-xs text-ink/50">Ask your teacher for the 6-character class code.</p>
        {joinError && <p className="text-sm text-red-500 font-semibold">{joinError}</p>}
        {joinSuccess && <p className="text-sm text-green-600 font-semibold">{joinSuccess}</p>}
      </section>

      <section className="space-y-4">
        <h3 className="text-xl font-bold text-ink font-display">Active missions</h3>
        {missionsError && <p className="text-sm text-red-500 font-semibold">{missionsError}</p>}
        {isLoading ? (
          <div className="flex items-center gap-2 text-ink/60">
            <Loader2 className="animate-spin" size={18} /> Loading missions...
          </div>
        ) : missions.length === 0 ? (
          <div className="rounded-2xl bg-amber-50 border border-dashed border-amber-200 p-6 text-ink/70">
            No missions yet. Join a class to get started.
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-4">
            {(() => {
              const cardAccents = [
                "border-l-4 border-l-emerald-500 bg-emerald-50/50",
                "border-l-4 border-l-violet-500 bg-violet-50/50",
                "border-l-4 border-l-amber-500 bg-amber-50/50",
                "border-l-4 border-l-rose-400 bg-rose-50/50",
                "border-l-4 border-l-teal-500 bg-teal-50/50",
                "border-l-4 border-l-pink-500 bg-pink-50/50",
              ];
              const buttonAccents = [
                "border-2 border-emerald-500 text-emerald-700 font-bold bg-emerald-50 hover:bg-emerald-500 hover:text-white",
                "border-2 border-violet-500 text-violet-700 font-bold bg-violet-50 hover:bg-violet-500 hover:text-white",
                "border-2 border-amber-500 text-amber-700 font-bold bg-amber-50 hover:bg-amber-500 hover:text-white",
                "border-2 border-rose-400 text-rose-700 font-bold bg-rose-50 hover:bg-rose-400 hover:text-white",
                "border-2 border-teal-500 text-teal-700 font-bold bg-teal-50 hover:bg-teal-500 hover:text-white",
                "border-2 border-pink-500 text-pink-700 font-bold bg-pink-50 hover:bg-pink-500 hover:text-white",
              ];
              const classIdsByOrder: string[] = Array.from(new Set(missions.map((m) => m.classId)));
              const classIdToColorIndex: Record<string, number> = {};
              classIdsByOrder.forEach((id: string, i: number) => {
                classIdToColorIndex[id] = i;
              });
              const colorIndex = (classId: string) => classIdToColorIndex[classId] ?? 0;
              return [...missions]
                .sort((a, b) => {
                  const aCompleted = completedMissionIds.has(a.id);
                  const bCompleted = completedMissionIds.has(b.id);
                  if (aCompleted === bCompleted) return 0;
                  return aCompleted ? 1 : -1;
                })
                .map((mission) => {
                  const flashcardsCount = mission.content.flashcards.length;
                  const quizCount = mission.content.quiz?.length ?? 0;
                  const activitiesCount = mission.content.activities.length;
                  const idx = colorIndex(mission.classId);
                  const accent = cardAccents[idx % cardAccents.length];
                  const buttonAccent = buttonAccents[idx % buttonAccents.length];
                  return (
                    <div
                      key={mission.id}
                      className={`relative border border-ink/10 rounded-2xl p-5 shadow-sm space-y-3 ${accent}`}
                    >
                      {completedMissionIds.has(mission.id) && (
                        <div className="absolute top-4 right-4 flex items-center gap-1 rounded-full bg-yellow-200 text-ink px-3 py-1 text-xs font-bold shadow-sm">
                          <Star size={14} className="fill-current" /> Completed!
                        </div>
                      )}
                      <div>
                        <h4 className="text-lg font-bold text-ink">{mission.title}</h4>
                        <p className="text-sm text-ink/60">
                          {classMap[mission.classId]?.name || "Class"} · Due{" "}
                          {mission.dueDate || "flexible"}
                        </p>
                      </div>
                      <button
                        onClick={() => navigate(`/student/mission/${mission.id}`)}
                        className={`w-full py-2 rounded-xl transition-colors ${buttonAccent}`}
                      >
                        Start mission
                      </button>
                      <div className="flex items-center gap-2 text-xs text-ink/50">
                        <BookOpen size={14} /> Includes {flashcardsCount} flashcards · {quizCount}{" "}
                        quiz questions · {activitiesCount} activities
                      </div>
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

export default StudentDashboard;
