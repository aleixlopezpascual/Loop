import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FileText, Loader2, UserPlus } from "lucide-react";
import { useAuth } from "../hooks/useAuth";
import { StudentReportProfile } from "../types";
import { createChildInvite, getStudentsForParent } from "../services/classroomService";

const ParentDashboard: React.FC = () => {
  const navigate = useNavigate();
  const { user, profile } = useAuth();
  const [students, setStudents] = useState<StudentReportProfile[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [showAddChild, setShowAddChild] = useState(false);
  const [childEmail, setChildEmail] = useState("");
  const [childName, setChildName] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [inviteError, setInviteError] = useState("");
  const [inviteSuccess, setInviteSuccess] = useState<{ email: string; link: string } | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    const load = async () => {
      if (!user) return;
      setIsLoading(true);
      setLoadError("");
      try {
        const data = await getStudentsForParent(user.id);
        setStudents(data);
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : typeof error === "object" && error && "message" in error
              ? String((error as { message?: string }).message)
              : "Could not load children.";
        setLoadError(message);
      } finally {
        setIsLoading(false);
      }
    };
    load();
  }, [user]);

  const handleAddChild = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !childEmail.trim()) return;
    setIsSending(true);
    setInviteError("");
    setInviteSuccess(null);
    try {
      const invite = await createChildInvite({
        parentId: user.id,
        childEmail: childEmail.trim().toLowerCase(),
        childName: childName.trim() || undefined,
      });
      const base = window.location.origin + window.location.pathname + "#";
      const link = `${base}/auth?invite=${invite.token}`;
      setInviteSuccess({ email: invite.childEmail, link });
      setChildEmail("");
      setChildName("");
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : typeof error === "object" && error && "message" in error
            ? String((error as { message?: string }).message)
            : "Failed to create invite.";
      setInviteError(message);
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="space-y-8 pb-10">
      <div>
        <h2 className="text-3xl font-extrabold text-[#3e2723] font-display">
          {profile?.name ? `${profile.name}'s dashboard` : "Parent dashboard"}
        </h2>
        <p className="text-[#3e2723]/70 font-display mt-1">
          View your children&apos;s reports and chat with their teachers.
        </p>
      </div>

      <section className="bg-white rounded-3xl border border-[#3e2723]/10 shadow-sm p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-[#001d3d] font-bold">
            <FileText size={18} /> My children
          </div>
          <button
            type="button"
            onClick={() => setShowAddChild(!showAddChild)}
            className="flex items-center gap-2 rounded-xl bg-[#001d3d] text-white px-4 py-2 text-sm font-bold hover:bg-[#002855] transition-colors"
          >
            <UserPlus size={18} /> Add a child
          </button>
        </div>
        {loadError && (
          <div className="rounded-xl bg-red-50 border border-red-100 text-red-700 text-sm font-semibold px-4 py-3">
            {loadError}
          </div>
        )}
        {isLoading ? (
          <div className="flex items-center gap-2 text-[#3e2723]/60">
            <Loader2 className="animate-spin" size={18} /> Loading...
          </div>
        ) : students.length === 0 && !showAddChild ? (
          <p className="text-sm text-[#3e2723]/60">
            No children linked yet. Add a child to send them an invite link to join Leko.
          </p>
        ) : (
          <div className="space-y-2">
            {students.map((student) => (
              <button
                key={student.userId}
                type="button"
                onClick={() => navigate(`/parent/reports/student/${student.userId}`)}
                className="w-full text-left rounded-xl border border-[#3e2723]/10 px-4 py-3 hover:bg-[#f0f2f5] transition-colors"
              >
                <p className="font-semibold text-[#3e2723]">{student.name}</p>
                <p className="text-sm text-[#3e2723]/60">{student.email}</p>
                {student.classIds.length > 0 && (
                  <p className="text-xs text-[#3e2723]/50 mt-1">
                    {student.classIds.length} class
                    {student.classIds.length !== 1 ? "es" : ""} · View report
                  </p>
                )}
              </button>
            ))}
          </div>
        )}

        {showAddChild && (
          <form
            onSubmit={handleAddChild}
            className="mt-6 pt-6 border-t border-[#3e2723]/10 space-y-4"
          >
            <p className="text-sm font-bold text-[#3e2723]">Send an invite to your child</p>
            <div>
              <label className="block text-xs font-bold text-[#3e2723] uppercase tracking-wide mb-1">
                Child&apos;s email
              </label>
              <input
                type="email"
                value={childEmail}
                onChange={(e) => setChildEmail(e.target.value)}
                placeholder="child@example.com"
                className="w-full rounded-xl border border-[#3e2723]/20 p-3 focus:outline-none focus:ring-2 focus:ring-[#001d3d]/40"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#3e2723] uppercase tracking-wide mb-1">
                Child&apos;s name (optional)
              </label>
              <input
                type="text"
                value={childName}
                onChange={(e) => setChildName(e.target.value)}
                placeholder="First name"
                className="w-full rounded-xl border border-[#3e2723]/20 p-3 focus:outline-none focus:ring-2 focus:ring-[#001d3d]/40"
              />
            </div>
            {inviteError && (
              <div className="rounded-xl bg-red-50 border border-red-100 text-red-700 text-sm px-4 py-3">
                {inviteError}
              </div>
            )}
            {inviteSuccess && (
              <div className="rounded-xl bg-green-50 border border-green-200 text-green-800 text-sm p-4 space-y-3">
                <p className="font-semibold">Invite created for {inviteSuccess.email}</p>
                <p className="text-xs">
                  Share this link with your child so they can create their account and link to you:
                </p>
                <div className="flex gap-2">
                  <code className="flex-1 text-xs bg-white p-2 rounded border break-all min-w-0">
                    {inviteSuccess.link}
                  </code>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(inviteSuccess.link).then(() => {
                        setCopiedLink(true);
                        setTimeout(() => setCopiedLink(false), 2000);
                      });
                    }}
                    className="shrink-0 rounded-xl px-3 py-2 text-xs font-bold bg-[#001d3d] text-white hover:bg-[#002855] whitespace-nowrap"
                  >
                    {copiedLink ? "Copied!" : "Copy link"}
                  </button>
                </div>
              </div>
            )}
            <button
              type="submit"
              disabled={isSending}
              className="rounded-xl bg-[#001d3d] text-white px-4 py-2 font-bold hover:bg-[#002855] disabled:opacity-50"
            >
              {isSending ? "Creating invite..." : "Create invite link"}
            </button>
          </form>
        )}
      </section>
    </div>
  );
};

export default ParentDashboard;
