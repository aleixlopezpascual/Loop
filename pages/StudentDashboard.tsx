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
        <h2 className="text-3xl font-extrabold text-[#3e2723] font-display">Mission Control</h2>
        <p className="text-[#3e2723]/70 font-display">
          Hi {profile?.name || "Explorer"}! Join a class to unlock your missions.
        </p>
      </div>

      <section className="bg-white rounded-3xl border border-[#3e2723]/10 shadow-sm p-6 space-y-4">
        <div className="flex items-center gap-2 text-[#001d3d] font-bold">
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
            className="flex-1 rounded-xl border border-[#3e2723]/20 p-3 focus:outline-none focus:ring-2 focus:ring-[#001d3d]/40 uppercase tracking-widest"
          />
          <button
            onClick={handleJoinClass}
            disabled={isJoining || !joinCode.trim()}
            className={`px-6 py-3 rounded-xl font-bold text-white transition-colors ${
              isJoining || !joinCode.trim() ? "bg-[#3e2723]/40" : "bg-[#001d3d] hover:bg-[#002855]"
            }`}
          >
            {isJoining ? "Joining..." : "Join"}
          </button>
        </div>
        <p className="text-xs text-[#3e2723]/50">
          Ask your teacher for the 6-character class code.
        </p>
        {joinError && <p className="text-sm text-red-500 font-semibold">{joinError}</p>}
        {joinSuccess && <p className="text-sm text-green-600 font-semibold">{joinSuccess}</p>}
      </section>

      <section className="space-y-4">
        <h3 className="text-xl font-bold text-[#3e2723] font-display">Active missions</h3>
        {missionsError && <p className="text-sm text-red-500 font-semibold">{missionsError}</p>}
        {isLoading ? (
          <div className="flex items-center gap-2 text-[#3e2723]/60">
            <Loader2 className="animate-spin" size={18} /> Loading missions...
          </div>
        ) : missions.length === 0 ? (
          <div className="rounded-2xl bg-[#f8fafc] border border-dashed border-[#3e2723]/20 p-6 text-[#3e2723]/70">
            No missions yet. Join a class to get started.
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-4">
            {[...missions]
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
                return (
                  <div
                    key={mission.id}
                    className="relative bg-white border border-[#3e2723]/10 rounded-2xl p-5 shadow-sm space-y-3"
                  >
                    {completedMissionIds.has(mission.id) && (
                      <div className="absolute top-4 right-4 flex items-center gap-1 rounded-full bg-yellow-200 text-[#3e2723] px-3 py-1 text-xs font-bold shadow-sm">
                        <Star size={14} className="fill-current" /> Completed!
                      </div>
                    )}
                    <div>
                      <h4 className="text-lg font-bold text-[#3e2723]">{mission.title}</h4>
                      <p className="text-sm text-[#3e2723]/60">
                        {classMap[mission.classId]?.name || "Class"} · Due{" "}
                        {mission.dueDate || "flexible"}
                      </p>
                    </div>
                    <button
                      onClick={() => navigate(`/student/mission/${mission.id}`)}
                      className="w-full py-2 rounded-xl border border-[#001d3d] text-[#001d3d] font-bold hover:bg-[#001d3d] hover:text-white transition-colors"
                    >
                      Start mission
                    </button>
                    <div className="flex items-center gap-2 text-xs text-[#3e2723]/50">
                      <BookOpen size={14} /> Includes {flashcardsCount} flashcards · {quizCount}{" "}
                      quiz questions · {activitiesCount} activities
                    </div>
                  </div>
                );
              })}
          </div>
        )}
      </section>
    </div>
  );
};

export default StudentDashboard;
