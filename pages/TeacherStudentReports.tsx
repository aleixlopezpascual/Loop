import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FileText, Loader2, Search } from "lucide-react";
import { useAuth } from "../hooks/useAuth";
import { StudentReportProfile } from "../types";
import { getStudentsForTeacher } from "../services/classroomService";

const TeacherStudentReports: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [students, setStudents] = useState<StudentReportProfile[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [search, setSearch] = useState("");

  useEffect(() => {
    const load = async () => {
      if (!user) return;
      setIsLoading(true);
      setLoadError("");
      try {
        const data = await getStudentsForTeacher(user.id);
        setStudents(data);
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : typeof error === "object" && error && "message" in error
              ? String((error as { message?: string }).message)
              : "Could not load students.";
        setLoadError(message);
      } finally {
        setIsLoading(false);
      }
    };
    load();
  }, [user]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) => s.name.toLowerCase().includes(q) || s.email.toLowerCase().includes(q)
    );
  }, [students, search]);

  return (
    <div className="space-y-8 pb-10">
      <div>
        <h2 className="text-3xl font-extrabold text-[#3e2723] font-display">Student reports</h2>
        <p className="text-[#3e2723]/70 font-display mt-1">
          Search for a student to view their detailed report: classes, missions, results, and
          intervention suggestions.
        </p>
      </div>

      <section className="bg-white rounded-3xl border border-[#3e2723]/10 shadow-sm p-6 space-y-4">
        <div className="flex items-center gap-2 text-[#001d3d] font-bold">
          <FileText size={18} /> Search students
        </div>
        {loadError && (
          <div className="rounded-xl bg-red-50 border border-red-100 text-red-700 text-sm font-semibold px-4 py-3">
            {loadError}
          </div>
        )}
        {isLoading ? (
          <div className="flex items-center gap-2 text-[#3e2723]/60">
            <Loader2 className="animate-spin" size={18} /> Loading students...
          </div>
        ) : students.length === 0 ? (
          <p className="text-sm text-[#3e2723]/60">
            No students in your classes yet. Students join via your class join codes.
          </p>
        ) : (
          <>
            <div className="relative">
              <Search
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[#3e2723]/40"
                size={18}
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name or email..."
                className="w-full rounded-xl border border-[#3e2723]/20 pl-10 pr-4 py-3 focus:outline-none focus:ring-2 focus:ring-[#001d3d]/40"
              />
            </div>
            {filtered.length === 0 ? (
              <p className="text-sm text-[#3e2723]/60">No matches.</p>
            ) : (
              <div className="space-y-2">
                {filtered.map((student) => (
                  <button
                    key={student.userId}
                    type="button"
                    onClick={() => navigate(`/teacher/reports/student/${student.userId}`)}
                    className="w-full text-left rounded-xl border border-[#3e2723]/10 px-4 py-3 hover:bg-[#f0f2f5] transition-colors"
                  >
                    <p className="font-semibold text-[#3e2723]">{student.name}</p>
                    <p className="text-sm text-[#3e2723]/60">{student.email}</p>
                    {student.classIds.length > 0 && (
                      <p className="text-xs text-[#3e2723]/50 mt-1">
                        {student.classIds.length} class
                        {student.classIds.length !== 1 ? "es" : ""}
                      </p>
                    )}
                  </button>
                ))}
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
};

export default TeacherStudentReports;
