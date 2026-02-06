import React, { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ChevronLeft,
  Loader2,
  BarChart3,
  BookOpen,
  FileDown,
  MessageCircle,
  Share2,
  Target,
  TrendingUp,
} from "lucide-react";
import { jsPDF } from "jspdf";
import html2canvas from "html2canvas";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import { useAuth } from "../hooks/useAuth";
import { ActivitySubmission, Mission, MissionSubmission, StudentInterventions } from "../types";
import {
  getClassById,
  getStudentsForTeacher,
  getStudentsForParent,
  getStudentClasses,
  getStudentMissions,
  getStudentSubmissions,
  getStudentActivitySubmissions,
  getUserProfilesByIds,
  getParentsForStudent,
  getTeachersForStudent,
} from "../services/classroomService";
import { getOrCreateThread } from "../services/parentChatService";
import { generateStudentInterventions } from "../services/geminiService";

const StudentReportDetail: React.FC = () => {
  const { studentId } = useParams();
  const navigate = useNavigate();
  const { user, role } = useAuth();
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [profile, setProfile] = useState<{ name: string; email: string } | null>(null);
  const [studentClasses, setStudentClasses] = useState<{ classId: string; className: string }[]>(
    []
  );
  const [missions, setMissions] = useState<Mission[]>([]);
  const [submissions, setSubmissions] = useState<MissionSubmission[]>([]);
  const [activitySubmissions, setActivitySubmissions] = useState<ActivitySubmission[]>([]);
  const [interventions, setInterventions] = useState<StudentInterventions | null>(null);
  const [interventionsLoading, setInterventionsLoading] = useState(false);
  const [interventionsError, setInterventionsError] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [exportingPdf, setExportingPdf] = useState(false);
  const [shareMessage, setShareMessage] = useState("");
  const [chatCounterparties, setChatCounterparties] = useState<{ id: string; name: string }[]>([]);
  const [chatCounterpartiesLoading, setChatCounterpartiesLoading] = useState(false);
  const [openChatLoading, setOpenChatLoading] = useState(false);
  const reportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!user || !studentId) return;
    let isActive = true;
    const load = async () => {
      setAllowed(null);
      setIsLoading(true);
      setLoadError("");
      try {
        const allowedStudents =
          role === "PARENT"
            ? await getStudentsForParent(user.id)
            : await getStudentsForTeacher(user.id);
        const canView = allowedStudents.some((s) => s.userId === studentId);
        if (!isActive) return;
        setAllowed(canView);
        if (!canView) {
          setIsLoading(false);
          return;
        }
        const [profilesMap, classes, missionsData, subs, activitySubs] = await Promise.all([
          getUserProfilesByIds([studentId]),
          getStudentClasses(studentId),
          getStudentMissions(studentId),
          getStudentSubmissions(studentId),
          getStudentActivitySubmissions(studentId),
        ]);
        if (!isActive) return;
        const p = profilesMap.get(studentId);
        setProfile(p ? { name: p.name, email: p.email } : null);
        setStudentClasses(classes);
        setMissions(missionsData);
        setSubmissions(subs);
        setActivitySubmissions(activitySubs);
      } catch (error) {
        if (!isActive) return;
        const message =
          error instanceof Error
            ? error.message
            : typeof error === "object" && error && "message" in error
              ? String((error as { message?: string }).message)
              : "Could not load report.";
        setLoadError(message);
      } finally {
        if (isActive) setIsLoading(false);
      }
    };
    load();
    return () => {
      isActive = false;
    };
  }, [user, studentId, role]);

  useEffect(() => {
    if (!studentId || allowed !== true || !user) return;
    let isActive = true;
    setChatCounterpartiesLoading(true);
    const load = async () => {
      try {
        if (role === "TEACHER") {
          const parents = await getParentsForStudent(studentId);
          if (!isActive) return;
          setChatCounterparties(parents.map((p) => ({ id: p.parentId, name: p.name })));
        } else {
          const teachers = await getTeachersForStudent(studentId);
          if (!isActive) return;
          setChatCounterparties(teachers.map((t) => ({ id: t.teacherId, name: t.name })));
        }
      } catch {
        if (isActive) setChatCounterparties([]);
      } finally {
        if (isActive) setChatCounterpartiesLoading(false);
      }
    };
    load();
    return () => {
      isActive = false;
    };
  }, [studentId, allowed, user, role]);

  useEffect(() => {
    if (!studentId || !profile) return;
    let isActive = true;
    const run = async () => {
      setInterventionsLoading(true);
      setInterventionsError("");
      try {
        const firstClassId = studentClasses[0]?.classId ?? missions[0]?.classId;
        const firstClass = firstClassId ? await getClassById(firstClassId) : null;
        const summary = {
          student: { name: profile.name, email: profile.email },
          classes: studentClasses.map((c) => ({ classId: c.classId, name: c.className })),
          missions: missions.map((m) => ({
            id: m.id,
            title: m.title,
            classId: m.classId,
          })),
          quizSubmissions: submissions.map((s) => ({
            missionId: s.missionId,
            score: s.total ? Math.round((s.score / s.total) * 100) : 0,
            completedAt: s.completedAt,
            concepts: s.concepts,
          })),
          activitySubmissions: activitySubmissions.map((a) => ({
            missionId: a.missionId,
            activityIndex: a.activityIndex,
            score: a.score,
            feedback: a.feedback,
          })),
        };
        const result = await generateStudentInterventions({
          summary,
          grade: firstClass?.grade,
        });
        if (!isActive) return;
        setInterventions(result);
      } catch (error) {
        if (!isActive) return;
        setInterventionsError(
          error instanceof Error ? error.message : "Unable to generate intervention suggestions."
        );
      } finally {
        if (isActive) setInterventionsLoading(false);
      }
    };
    run();
    return () => {
      isActive = false;
    };
  }, [studentId, profile, missions, submissions, activitySubmissions, studentClasses]);

  const submissionsByMission = useMemo(() => {
    const map = new Map<string, MissionSubmission[]>();
    submissions.forEach((s) => {
      const list = map.get(s.missionId) ?? [];
      list.push(s);
      map.set(s.missionId, list);
    });
    map.forEach((list) => list.sort((a, b) => b.completedAt - a.completedAt));
    return map;
  }, [submissions]);

  const activityByMission = useMemo(() => {
    const map = new Map<string, ActivitySubmission[]>();
    activitySubmissions.forEach((a) => {
      const list = map.get(a.missionId) ?? [];
      list.push(a);
      map.set(a.missionId, list);
    });
    return map;
  }, [activitySubmissions]);

  const formatChartDate = (ts: number) =>
    new Date(ts).toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: "2-digit",
    });

  const quizChartData = useMemo(() => {
    const sorted = [...submissions].sort((a, b) => a.completedAt - b.completedAt);
    return sorted.map((s, i) => {
      const mission = missions.find((m) => m.id === s.missionId);
      const pct = s.total ? Math.round((s.score / s.total) * 100) : 0;
      return {
        index: i,
        timestamp: s.completedAt,
        label: mission?.title ?? `Quiz ${i + 1}`,
        date: formatChartDate(s.completedAt),
        score: Number(pct),
      };
    });
  }, [submissions, missions]);

  const activityChartData = useMemo(() => {
    const sorted = [...activitySubmissions].sort((a, b) => a.createdAt - b.createdAt);
    return sorted.map((a, i) => {
      const mission = missions.find((m) => m.id === a.missionId);
      const activityTitle =
        mission?.content?.activities?.[a.activityIndex]?.title ?? `Activity ${a.activityIndex + 1}`;
      const raw = Number(a.score);
      const score = Number.isFinite(raw) && raw <= 1 ? Math.round(raw * 100) : Math.round(raw);
      return {
        index: i,
        timestamp: a.createdAt,
        label: activityTitle,
        date: formatChartDate(a.createdAt),
        score: Number(score),
      };
    });
  }, [activitySubmissions, missions]);

  if (isLoading) {
    return (
      <div className="flex items-center gap-2 text-[#3e2723]/60">
        <Loader2 className="animate-spin" size={18} /> Loading report...
      </div>
    );
  }

  const reportsBackPath = role === "PARENT" ? "/parent/reports" : "/teacher/reports";

  if (allowed === false) {
    return (
      <div className="space-y-4">
        <button
          onClick={() => navigate(reportsBackPath)}
          className="flex items-center gap-2 text-[#001d3d] font-bold"
        >
          <ChevronLeft size={18} /> Back to Student reports
        </button>
        <p className="text-[#3e2723]/70">Student not found or you don’t have access.</p>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="space-y-4">
        <button
          onClick={() => navigate(reportsBackPath)}
          className="flex items-center gap-2 text-[#001d3d] font-bold"
        >
          <ChevronLeft size={18} /> Back to Student reports
        </button>
        <div className="rounded-xl bg-red-50 border border-red-100 text-red-700 text-sm font-semibold px-4 py-3">
          {loadError}
        </div>
      </div>
    );
  }

  const displayName = profile?.name ?? "Student";
  const displayEmail = profile?.email ?? "";

  const handleExportPdf = async () => {
    if (!reportRef.current) return;
    setExportingPdf(true);
    try {
      const canvas = await html2canvas(reportRef.current, {
        scale: 2,
        backgroundColor: "#ffffff",
        logging: false,
        useCORS: true,
      });
      const imgData = canvas.toDataURL("image/png");
      const orientation = canvas.width > canvas.height ? "l" : "p";
      const pdf = new jsPDF({
        orientation,
        unit: "px",
        format: [canvas.width, canvas.height],
      });
      pdf.addImage(imgData, "PNG", 0, 0, canvas.width, canvas.height);
      const safeName = displayName.replace(/[^a-zA-Z0-9-_]/g, "_").slice(0, 40);
      pdf.save(`Student_Report_${safeName}.pdf`);
    } catch (e) {
      console.error("PDF export error", e);
      setShareMessage("Could not generate PDF. Please try again.");
      setTimeout(() => setShareMessage(""), 4000);
    } finally {
      setExportingPdf(false);
    }
  };

  const firstChatCounterparty = chatCounterparties[0];
  const chatRoute = role === "PARENT" ? "/parent/chat" : "/teacher/chat";

  const handleOpenChat = async () => {
    if (!user || !studentId || !firstChatCounterparty) return;
    setOpenChatLoading(true);
    try {
      const thread = await getOrCreateThread({
        parentId: role === "PARENT" ? user.id : firstChatCounterparty.id,
        teacherId: role === "TEACHER" ? user.id : firstChatCounterparty.id,
        studentId,
      });
      navigate(`${chatRoute}?thread=${thread.id}`);
    } catch {
      setShareMessage("Could not open chat. Try again from Chat in the menu.");
      setTimeout(() => setShareMessage(""), 4000);
    } finally {
      setOpenChatLoading(false);
    }
  };

  const handleShare = async () => {
    const title = `Student report: ${displayName}`;
    const text = `Leko student report for ${displayName} (${displayEmail}).`;
    const url = window.location.href;
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({
          title,
          text,
          url,
        });
        setShareMessage("Link shared.");
        setTimeout(() => setShareMessage(""), 3000);
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          setShareMessage("Share failed. Copy link instead.");
          setTimeout(() => setShareMessage(""), 3000);
        }
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setShareMessage("Link copied to clipboard.");
      setTimeout(() => setShareMessage(""), 3000);
    } catch {
      setShareMessage("Could not copy link.");
      setTimeout(() => setShareMessage(""), 3000);
    }
  };

  return (
    <div className="space-y-8 pb-12">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <button
            onClick={() => navigate(reportsBackPath)}
            className="flex items-center gap-2 text-[#001d3d] font-bold mb-2"
          >
            <ChevronLeft size={18} /> Back to Student reports
          </button>
          <h2 className="text-3xl font-extrabold text-[#3e2723] font-display">{displayName}</h2>
          <p className="text-[#3e2723]/70 font-display">{displayEmail}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportPdf}
            disabled={exportingPdf}
            className="inline-flex items-center gap-2 rounded-xl border border-[#001d3d] text-[#001d3d] font-bold px-4 py-2 hover:bg-[#001d3d] hover:text-white transition-colors disabled:opacity-50"
          >
            {exportingPdf ? <Loader2 className="animate-spin" size={18} /> : <FileDown size={18} />}
            {exportingPdf ? "Exporting…" : "Export PDF"}
          </button>
          <button
            type="button"
            onClick={handleShare}
            className="inline-flex items-center gap-2 rounded-xl border border-[#001d3d] text-[#001d3d] font-bold px-4 py-2 hover:bg-[#001d3d] hover:text-white transition-colors"
          >
            <Share2 size={18} /> Share
          </button>
          {role === "TEACHER" && (
            <button
              type="button"
              onClick={handleOpenChat}
              disabled={
                chatCounterpartiesLoading || openChatLoading || chatCounterparties.length === 0
              }
              title={
                chatCounterparties.length === 0
                  ? "No parent linked to this student"
                  : firstChatCounterparty
                    ? `Chat with ${firstChatCounterparty.name} (re: ${displayName})`
                    : undefined
              }
              className="inline-flex items-center gap-2 rounded-xl border border-[#001d3d] text-[#001d3d] font-bold px-4 py-2 hover:bg-[#001d3d] hover:text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {openChatLoading ? (
                <Loader2 className="animate-spin" size={18} />
              ) : (
                <MessageCircle size={18} />
              )}
              {openChatLoading
                ? "Opening…"
                : chatCounterparties.length === 0
                  ? "No parent linked"
                  : chatCounterparties.length === 1
                    ? `Chat with ${firstChatCounterparty.name}`
                    : "Chat with parent"}
            </button>
          )}
          {role === "PARENT" && (
            <button
              type="button"
              onClick={handleOpenChat}
              disabled={
                chatCounterpartiesLoading || openChatLoading || chatCounterparties.length === 0
              }
              title={
                chatCounterparties.length === 0
                  ? "No teacher for this student"
                  : firstChatCounterparty
                    ? `Chat with ${firstChatCounterparty.name} (re: ${displayName})`
                    : undefined
              }
              className="inline-flex items-center gap-2 rounded-xl border border-[#001d3d] text-[#001d3d] font-bold px-4 py-2 hover:bg-[#001d3d] hover:text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {openChatLoading ? (
                <Loader2 className="animate-spin" size={18} />
              ) : (
                <MessageCircle size={18} />
              )}
              {openChatLoading
                ? "Opening…"
                : chatCounterparties.length === 0
                  ? "No teacher"
                  : chatCounterparties.length === 1
                    ? `Chat with ${firstChatCounterparty.name}`
                    : "Chat with teacher"}
            </button>
          )}
        </div>
      </div>
      {shareMessage && (
        <div className="rounded-xl bg-[#001d3d]/10 border border-[#001d3d]/20 text-[#001d3d] text-sm font-semibold px-4 py-3">
          {shareMessage}
        </div>
      )}
      <div ref={reportRef} className="space-y-8">
        <section className="bg-white rounded-3xl border border-[#3e2723]/10 shadow-sm p-6">
          <div className="flex items-center gap-2 text-[#001d3d] font-bold mb-4">
            <BookOpen size={18} /> Classes
          </div>
          {studentClasses.length === 0 ? (
            <p className="text-sm text-[#3e2723]/60">Not enrolled in any class.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {studentClasses.map((c) =>
                role === "TEACHER" ? (
                  <button
                    key={c.classId}
                    type="button"
                    onClick={() => navigate(`/teacher/class/${c.classId}`)}
                    className="px-4 py-2 rounded-xl border border-[#001d3d] text-[#001d3d] font-semibold hover:bg-[#001d3d] hover:text-white transition-colors"
                  >
                    {c.className}
                  </button>
                ) : (
                  <span
                    key={c.classId}
                    className="px-4 py-2 rounded-xl border border-[#3e2723]/20 text-[#3e2723] font-semibold bg-[#f8fafc]"
                  >
                    {c.className}
                  </span>
                )
              )}
            </div>
          )}
        </section>

        <section className="bg-white rounded-3xl border border-[#3e2723]/10 shadow-sm p-6">
          <div className="flex items-center gap-2 text-[#001d3d] font-bold mb-4">
            <BarChart3 size={18} /> Missions & results
          </div>
          {missions.length === 0 ? (
            <p className="text-sm text-[#3e2723]/60">No missions assigned yet.</p>
          ) : (
            <div className="space-y-6">
              {missions.map((mission) => {
                const missionSubs = submissionsByMission.get(mission.id) ?? [];
                const latestQuiz = missionSubs[0];
                const activities = activityByMission.get(mission.id) ?? [];
                return (
                  <div
                    key={mission.id}
                    className="rounded-2xl border border-[#3e2723]/10 p-4 space-y-3"
                  >
                    <p className="font-bold text-[#3e2723]">{mission.title}</p>
                    {latestQuiz ? (
                      <>
                        <p className="text-sm text-[#3e2723]/70">
                          Quiz:{" "}
                          {latestQuiz.total
                            ? Math.round((latestQuiz.score / latestQuiz.total) * 100)
                            : 0}
                          %{" · "}
                          {new Date(latestQuiz.completedAt).toLocaleDateString()}
                        </p>
                        {latestQuiz.concepts.length > 0 && (
                          <div className="text-xs space-y-1">
                            {latestQuiz.concepts.map((c) => (
                              <div key={c.concept} className="flex justify-between gap-2">
                                <span>{c.concept}</span>
                                <span>
                                  {c.total ? Math.round((c.correct / c.total) * 100) : 0}%
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </>
                    ) : (
                      <p className="text-sm text-[#3e2723]/60">No quiz submission yet.</p>
                    )}
                    {activities.length > 0 && (
                      <div className="pt-2 border-t border-[#3e2723]/10 space-y-1">
                        {activities.map((a) => (
                          <p key={`${a.activityIndex}-${a.createdAt}`} className="text-xs">
                            Activity {a.activityIndex + 1}: {a.score}% · {a.feedback}
                          </p>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="bg-white rounded-3xl border border-[#3e2723]/10 shadow-sm p-6">
          <div className="flex items-center gap-2 text-[#001d3d] font-bold mb-6">
            <TrendingUp size={18} /> Trend over time
          </div>

          <div className="space-y-8">
            <div>
              <h4 className="text-sm font-bold text-[#3e2723]/80 mb-3 uppercase tracking-wide">
                Quizzes (trend over time)
              </h4>
              {quizChartData.length === 0 ? (
                <p className="text-sm text-[#3e2723]/60">No quiz data yet.</p>
              ) : (
                <>
                  <div className="h-64 w-full mb-4">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart
                        data={quizChartData}
                        margin={{ top: 8, right: 8, left: 0, bottom: 8 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#3e2723/10" />
                        <XAxis
                          dataKey="index"
                          type="number"
                          domain={["dataMin", "dataMax"]}
                          allowDecimals={false}
                          tick={{ fontSize: 11, fill: "#3e2723" }}
                          tickFormatter={(val) => {
                            const idx = Math.max(
                              0,
                              Math.min(Math.round(val), quizChartData.length - 1)
                            );
                            const p = quizChartData[idx];
                            return p ? formatChartDate(p.timestamp) : "";
                          }}
                          stroke="#3e2723/30"
                        />
                        <YAxis
                          domain={[0, 100]}
                          tick={{ fontSize: 11, fill: "#3e2723" }}
                          stroke="#3e2723/30"
                          tickFormatter={(v) => `${v}%`}
                        />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: "#fff",
                            border: "1px solid #3e2723/20",
                            borderRadius: "12px",
                            fontSize: "12px",
                          }}
                          formatter={(value: number) => [
                            typeof value === "number" ? `${value}%` : value,
                            "Score",
                          ]}
                          labelFormatter={(_, payload) => {
                            const p = payload[0]?.payload;
                            return p ? `${p.date} · ${p.label}` : "";
                          }}
                        />
                        <Line
                          type="monotone"
                          dataKey="score"
                          stroke="#001d3d"
                          strokeWidth={2}
                          dot={{ fill: "#001d3d", r: 4 }}
                          activeDot={{ r: 6 }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="text-left text-[#3e2723]/60 border-b border-[#3e2723]/10">
                          <th className="py-2 pr-4">Mission</th>
                          <th className="py-2 pr-4">Date</th>
                          <th className="py-2">Score</th>
                        </tr>
                      </thead>
                      <tbody>
                        {[...submissions]
                          .sort((a, b) => a.completedAt - b.completedAt)
                          .map((s) => {
                            const mission = missions.find((m) => m.id === s.missionId);
                            const pct = s.total ? Math.round((s.score / s.total) * 100) : 0;
                            return (
                              <tr key={s.id} className="border-b border-[#3e2723]/5">
                                <td className="py-2 pr-4 font-medium text-[#3e2723]">
                                  {mission?.title ?? "—"}
                                </td>
                                <td className="py-2 pr-4 text-[#3e2723]/70">
                                  {new Date(s.completedAt).toLocaleDateString()}
                                </td>
                                <td className="py-2">{pct}%</td>
                              </tr>
                            );
                          })}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>

            <div>
              <h4 className="text-sm font-bold text-[#3e2723]/80 mb-3 uppercase tracking-wide">
                Activities (trend over time)
              </h4>
              {activityChartData.length === 0 ? (
                <p className="text-sm text-[#3e2723]/60">No activity data yet.</p>
              ) : (
                <>
                  <div className="h-64 w-full mb-4">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart
                        data={activityChartData}
                        margin={{ top: 8, right: 8, left: 0, bottom: 8 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#3e2723/10" />
                        <XAxis
                          dataKey="index"
                          type="number"
                          domain={["dataMin", "dataMax"]}
                          allowDecimals={false}
                          tick={{ fontSize: 11, fill: "#3e2723" }}
                          tickFormatter={(val) => {
                            const idx = Math.max(
                              0,
                              Math.min(Math.round(val), activityChartData.length - 1)
                            );
                            const p = activityChartData[idx];
                            return p ? formatChartDate(p.timestamp) : "";
                          }}
                          stroke="#3e2723/30"
                        />
                        <YAxis
                          domain={[0, 100]}
                          tick={{ fontSize: 11, fill: "#3e2723" }}
                          stroke="#3e2723/30"
                          tickFormatter={(v) => `${v}%`}
                        />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: "#fff",
                            border: "1px solid #3e2723/20",
                            borderRadius: "12px",
                            fontSize: "12px",
                          }}
                          formatter={(value: number) => [
                            typeof value === "number" ? `${value}%` : value,
                            "Score",
                          ]}
                          labelFormatter={(_, payload) => {
                            const p = payload[0]?.payload;
                            return p ? `${p.date} · ${p.label}` : "";
                          }}
                        />
                        <Line
                          type="monotone"
                          dataKey="score"
                          stroke="#0f766e"
                          strokeWidth={2}
                          dot={{ fill: "#0f766e", r: 4 }}
                          activeDot={{ r: 6 }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="text-left text-[#3e2723]/60 border-b border-[#3e2723]/10">
                          <th className="py-2 pr-4">Activity name</th>
                          <th className="py-2 pr-4">Date</th>
                          <th className="py-2">Score</th>
                        </tr>
                      </thead>
                      <tbody>
                        {[...activitySubmissions]
                          .sort((a, b) => a.createdAt - b.createdAt)
                          .map((a) => {
                            const mission = missions.find((m) => m.id === a.missionId);
                            const activityTitle =
                              mission?.content?.activities?.[a.activityIndex]?.title ??
                              `Activity ${a.activityIndex + 1}`;
                            const raw = a.score;
                            const score =
                              Number.isFinite(raw) && raw <= 1
                                ? Math.round(raw * 100)
                                : Math.round(raw);
                            return (
                              <tr key={a.id} className="border-b border-[#3e2723]/5">
                                <td className="py-2 pr-4 font-medium text-[#3e2723]">
                                  {activityTitle}
                                </td>
                                <td className="py-2 pr-4 text-[#3e2723]/70">
                                  {new Date(a.createdAt).toLocaleDateString()}
                                </td>
                                <td className="py-2">{score}%</td>
                              </tr>
                            );
                          })}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          </div>
        </section>

        <section className="bg-white rounded-3xl border border-[#3e2723]/10 shadow-sm p-6">
          <div className="flex items-center gap-2 text-[#001d3d] font-bold mb-4">
            <Target size={18} /> Personalized intervention suggestions
          </div>
          {interventionsLoading ? (
            <div className="flex items-center gap-2 text-[#3e2723]/60">
              <Loader2 className="animate-spin" size={18} /> Generating suggestions...
            </div>
          ) : interventionsError ? (
            <div className="rounded-xl bg-red-50 border border-red-100 text-red-700 text-sm font-semibold px-4 py-3">
              {interventionsError}
            </div>
          ) : !interventions ? (
            <p className="text-sm text-[#3e2723]/60">
              No intervention suggestions yet. Complete at least one mission to generate
              suggestions.
            </p>
          ) : (
            <div className="space-y-4 text-sm text-[#3e2723]/80">
              <p className="font-medium text-[#3e2723]">{interventions.trendSummary}</p>
              <ul className="space-y-2">
                {interventions.interventions.map((item, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="mt-1 h-1.5 w-1.5 rounded-full bg-[#001d3d]/70 flex-shrink-0" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

export default StudentReportDetail;
