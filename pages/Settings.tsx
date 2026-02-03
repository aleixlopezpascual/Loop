import React, { useContext, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AppContext } from "../App";
import { Shield, UserPlus, Loader2 } from "lucide-react";
import { useAuth } from "../hooks/useAuth";
import { StudentReportProfile } from "../types";
import {
  getStudentsForParent,
  updateLinkedStudentName,
  updateLinkedStudentAuth,
} from "../services/classroomService";

const PARENT_DEMO_EMAILS = ["parent.demo@leko.ai"];
const TEACHER_DEMO_EMAILS = ["teacher.demo@leko.ai"];

const Settings: React.FC = () => {
  const navigate = useNavigate();
  const { state, setUserProfile } = useContext(AppContext);
  const { user, profile, role, updateProfile, updatePassword } = useAuth();

  // Shared: teacher/student profile handlers
  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setUserProfile({ ...state.userProfile, name: e.target.value });
  };
  const handleEmailChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setUserProfile({ ...state.userProfile, email: e.target.value });
  };

  // Parent-only state
  const [parentName, setParentName] = useState("");
  const [parentEmail, setParentEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [profileSuccess, setProfileSuccess] = useState(false);

  const [children, setChildren] = useState<StudentReportProfile[]>([]);
  const [childrenLoading, setChildrenLoading] = useState(false);
  const [childrenError, setChildrenError] = useState("");
  const [editingChildId, setEditingChildId] = useState<string | null>(null);
  const [editingChildName, setEditingChildName] = useState("");
  const [editingChildEmail, setEditingChildEmail] = useState("");
  const [editingChildPassword, setEditingChildPassword] = useState("");
  const [editingChildPasswordConfirm, setEditingChildPasswordConfirm] = useState("");
  const [childSaving, setChildSaving] = useState(false);
  const [childSaveError, setChildSaveError] = useState("");

  const isParent = role === "PARENT";
  const isParentDemo = isParent && profile && PARENT_DEMO_EMAILS.includes(profile.email);
  const isTeacherDemo =
    role === "TEACHER" && profile && TEACHER_DEMO_EMAILS.includes(profile.email);

  useEffect(() => {
    if (isParent && profile) {
      setParentName(profile.name);
      setParentEmail(profile.email);
    }
  }, [isParent, profile?.name, profile?.email]);

  useEffect(() => {
    if (!isParent && profile) {
      setUserProfile({ ...state.userProfile, name: profile.name, email: profile.email });
    }
  }, [profile?.name, profile?.email]);

  useEffect(() => {
    if (!isParent || !user) return;
    setChildrenLoading(true);
    setChildrenError("");
    getStudentsForParent(user.id)
      .then(setChildren)
      .catch((err) => {
        setChildrenError(err instanceof Error ? err.message : "Could not load children.");
      })
      .finally(() => setChildrenLoading(false));
  }, [isParent, user?.id]);

  const handleParentProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isParent || !profile) return;
    if (newPassword && newPassword !== confirmPassword) {
      setProfileError("New password and confirmation do not match.");
      return;
    }
    setProfileSaving(true);
    setProfileError("");
    setProfileSuccess(false);
    try {
      await updateProfile({ name: parentName, email: parentEmail });
      if (newPassword.trim()) {
        await updatePassword(newPassword);
        setNewPassword("");
        setConfirmPassword("");
      }
      setProfileSuccess(true);
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : "Failed to save profile.");
    } finally {
      setProfileSaving(false);
    }
  };

  const handleTeacherStudentProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isParent || !profile) return;
    if (newPassword && newPassword !== confirmPassword) {
      setProfileError("New password and confirmation do not match.");
      return;
    }
    setProfileSaving(true);
    setProfileError("");
    setProfileSuccess(false);
    try {
      await updateProfile({
        name: state.userProfile.name,
        email: state.userProfile.email,
      });
      if (newPassword.trim()) {
        await updatePassword(newPassword);
        setNewPassword("");
        setConfirmPassword("");
      }
      setProfileSuccess(true);
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : "Failed to save profile.");
    } finally {
      setProfileSaving(false);
    }
  };

  const startEditChild = (child: StudentReportProfile) => {
    setEditingChildId(child.userId);
    setEditingChildName(child.name);
    setEditingChildEmail(child.email);
    setEditingChildPassword("");
    setEditingChildPasswordConfirm("");
    setChildSaveError("");
  };

  const cancelEditChild = () => {
    setEditingChildId(null);
    setEditingChildName("");
    setEditingChildEmail("");
    setEditingChildPassword("");
    setEditingChildPasswordConfirm("");
    setChildSaveError("");
  };

  const saveChild = async (child: StudentReportProfile) => {
    if (!user) return;
    const studentId = child.userId;
    const name = editingChildName.trim();
    const email = editingChildEmail.trim();
    if (!name) {
      setChildSaveError("Name is required.");
      return;
    }
    if (editingChildPassword && editingChildPassword !== editingChildPasswordConfirm) {
      setChildSaveError("New password and confirmation do not match.");
      return;
    }
    setChildSaveError("");
    setChildSaving(true);
    try {
      if (name !== child.name) {
        await updateLinkedStudentName(user.id, studentId, name);
        setChildren((prev) => prev.map((c) => (c.userId === studentId ? { ...c, name } : c)));
      }
      const emailChanged = email !== child.email;
      const passwordFilled = editingChildPassword.trim() !== "";
      if (emailChanged || passwordFilled) {
        await updateLinkedStudentAuth(studentId, {
          ...(emailChanged && { email }),
          ...(passwordFilled && { password: editingChildPassword }),
        });
        setChildren((prev) =>
          prev.map((c) => (c.userId === studentId ? { ...c, name, email } : c))
        );
      }
      cancelEditChild();
    } catch (err) {
      setChildSaveError(err instanceof Error ? err.message : "Failed to update.");
    } finally {
      setChildSaving(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6 pb-10">
      <div className="text-center md:text-left border-b border-[#3e2723]/10 pb-4">
        <h2 className="text-3xl font-bold text-[#3e2723] font-display">Settings</h2>
        <p className="text-[#3e2723]/80 mt-1 font-display text-base">
          {isParent
            ? "Manage your profile and linked children."
            : "Manage your profile and learning preferences."}
        </p>
        {role && (
          <div className="mt-2 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-[#001d3d]">
            <Shield size={14} />{" "}
            {role === "TEACHER"
              ? "Teacher account"
              : role === "PARENT"
                ? "Parent account"
                : "Student account"}
          </div>
        )}
      </div>

      {/* 1. Profile Details */}
      <section className="bg-white rounded-xl shadow-sm border-2 border-[#3e2723] overflow-hidden">
        <div className="bg-[#efebe9] border-b border-[#3e2723]/10 p-4 flex items-center gap-3">
          <div className="w-6 h-6 rounded-full bg-[#001d3d] flex items-center justify-center text-white text-xs font-bold font-sans">
            1
          </div>
          <h3 className="text-lg font-semibold text-[#001d3d] font-display">Profile Details</h3>
        </div>

        <div className="p-6">
          {isParent ? (
            <form onSubmit={handleParentProfileSave} className="flex flex-col gap-4">
              <div>
                <label className="block text-xs font-bold text-[#3e2723] uppercase tracking-wide mb-1.5 font-sans">
                  Full Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={parentName}
                  onChange={(e) => setParentName(e.target.value)}
                  placeholder={profile?.name ?? "Enter your full name"}
                  className="w-full p-3 rounded-lg border border-[#3e2723]/20 focus:border-[#001d3d] focus:ring-1 focus:ring-[#001d3d] focus:outline-none bg-white text-[#3e2723] text-sm font-sans"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#3e2723] uppercase tracking-wide mb-1.5 font-sans">
                  Email Address <span className="text-red-500">*</span>
                </label>
                <input
                  type="email"
                  required
                  value={parentEmail}
                  onChange={(e) => setParentEmail(e.target.value)}
                  placeholder={profile?.email ?? "name@example.com"}
                  className="w-full p-3 rounded-lg border border-[#3e2723]/20 focus:border-[#001d3d] focus:ring-1 focus:ring-[#001d3d] focus:outline-none bg-white text-[#3e2723] text-sm font-sans"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#3e2723] uppercase tracking-wide mb-1.5 font-sans">
                  New password
                </label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Leave blank to keep current password"
                  className="w-full p-3 rounded-lg border border-[#3e2723]/20 focus:border-[#001d3d] focus:ring-1 focus:ring-[#001d3d] focus:outline-none bg-white text-[#3e2723] text-sm font-sans"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#3e2723] uppercase tracking-wide mb-1.5 font-sans">
                  Confirm new password
                </label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Confirm new password"
                  className="w-full p-3 rounded-lg border border-[#3e2723]/20 focus:border-[#001d3d] focus:ring-1 focus:ring-[#001d3d] focus:outline-none bg-white text-[#3e2723] text-sm font-sans"
                />
              </div>
              {profileError && <p className="text-sm text-red-600 font-sans">{profileError}</p>}
              {profileSuccess && <p className="text-sm text-green-600 font-sans">Profile saved.</p>}
              <div className="flex flex-col gap-1">
                <div
                  className="block w-full"
                  title={isParentDemo ? "Disabled for demo accounts" : "Save your profile changes"}
                >
                  <button
                    type="submit"
                    disabled={profileSaving || isParentDemo}
                    className="w-full px-6 py-2.5 rounded-lg bg-[#001d3d] text-white font-semibold text-sm font-sans hover:bg-[#001d3d]/90 disabled:opacity-60 flex items-center justify-center gap-2"
                  >
                    {profileSaving ? (
                      <>
                        <Loader2 size={18} className="animate-spin" /> Saving…
                      </>
                    ) : (
                      "Save profile"
                    )}
                  </button>
                </div>
                {isParentDemo && (
                  <p className="text-sm text-[#3e2723]/70 font-sans">Disabled for demo accounts</p>
                )}
              </div>
            </form>
          ) : (
            <form onSubmit={handleTeacherStudentProfileSave} className="flex flex-col gap-4">
              <div>
                <label className="block text-xs font-bold text-[#3e2723] uppercase tracking-wide mb-1.5 font-sans">
                  Full Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={state.userProfile.name}
                  onChange={handleNameChange}
                  placeholder={profile?.name ?? "Enter your full name"}
                  className="w-full p-3 rounded-lg border border-[#3e2723]/20 focus:border-[#001d3d] focus:ring-1 focus:ring-[#001d3d] focus:outline-none bg-white text-[#3e2723] text-sm font-sans"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#3e2723] uppercase tracking-wide mb-1.5 font-sans">
                  Email Address <span className="text-red-500">*</span>
                </label>
                <input
                  type="email"
                  required
                  value={state.userProfile.email}
                  onChange={handleEmailChange}
                  placeholder={profile?.email ?? "name@example.com"}
                  className="w-full p-3 rounded-lg border border-[#3e2723]/20 focus:border-[#001d3d] focus:ring-1 focus:ring-[#001d3d] focus:outline-none bg-white text-[#3e2723] text-sm font-sans"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#3e2723] uppercase tracking-wide mb-1.5 font-sans">
                  New password
                </label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Leave blank to keep current password"
                  className="w-full p-3 rounded-lg border border-[#3e2723]/20 focus:border-[#001d3d] focus:ring-1 focus:ring-[#001d3d] focus:outline-none bg-white text-[#3e2723] text-sm font-sans"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#3e2723] uppercase tracking-wide mb-1.5 font-sans">
                  Confirm new password
                </label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Confirm new password"
                  className="w-full p-3 rounded-lg border border-[#3e2723]/20 focus:border-[#001d3d] focus:ring-1 focus:ring-[#001d3d] focus:outline-none bg-white text-[#3e2723] text-sm font-sans"
                />
              </div>
              {profileError && <p className="text-sm text-red-600 font-sans">{profileError}</p>}
              {profileSuccess && <p className="text-sm text-green-600 font-sans">Profile saved.</p>}
              <div className="flex flex-col gap-1">
                <div
                  className="block w-full"
                  title={isTeacherDemo ? "Disabled for demo accounts" : "Save your profile changes"}
                >
                  <button
                    type="submit"
                    disabled={profileSaving || isTeacherDemo}
                    className="w-full px-6 py-2.5 rounded-lg bg-[#001d3d] text-white font-semibold text-sm font-sans hover:bg-[#001d3d]/90 disabled:opacity-60 flex items-center justify-center gap-2"
                  >
                    {profileSaving ? (
                      <>
                        <Loader2 size={18} className="animate-spin" /> Saving…
                      </>
                    ) : (
                      "Save profile"
                    )}
                  </button>
                </div>
                {isTeacherDemo && (
                  <p className="text-sm text-[#3e2723]/70 font-sans">Disabled for demo accounts</p>
                )}
              </div>
            </form>
          )}
        </div>
      </section>

      {/* 2. Children details (parent only) */}
      {isParent && (
        <section className="bg-white rounded-xl shadow-sm border-2 border-[#3e2723] overflow-hidden">
          <div className="bg-[#efebe9] border-b border-[#3e2723]/10 p-4 flex items-center gap-3">
            <div className="w-6 h-6 rounded-full bg-[#001d3d] flex items-center justify-center text-white text-xs font-bold font-sans">
              2
            </div>
            <h3 className="text-lg font-semibold text-[#001d3d] font-display">Children details</h3>
          </div>
          <div className="p-6">
            {childrenLoading ? (
              <div className="flex items-center gap-2 text-[#3e2723]/70 font-sans">
                <Loader2 size={18} className="animate-spin" /> Loading children…
              </div>
            ) : childrenError ? (
              <p className="text-sm text-red-600 font-sans">{childrenError}</p>
            ) : children.length === 0 ? (
              <div className="text-center py-4">
                <p className="text-sm text-[#3e2723]/70 font-sans mb-3">No children linked yet.</p>
                <button
                  type="button"
                  onClick={() => navigate("/parent")}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#001d3d] text-white text-sm font-semibold font-sans hover:bg-[#001d3d]/90"
                >
                  <UserPlus size={18} /> Add a child
                </button>
              </div>
            ) : (
              <ul className="space-y-4">
                {children.map((child) => (
                  <li
                    key={child.userId}
                    className="flex flex-col sm:flex-row sm:items-center gap-3 p-4 rounded-lg border border-[#3e2723]/10 bg-[#fafafa]"
                  >
                    <div className="flex-1 min-w-0">
                      {editingChildId === child.userId ? (
                        <div className="space-y-3">
                          <div>
                            <label className="block text-xs font-bold text-[#3e2723] uppercase tracking-wide mb-1 font-sans">
                              Name
                            </label>
                            <input
                              type="text"
                              value={editingChildName}
                              onChange={(e) => setEditingChildName(e.target.value)}
                              className="w-full p-2 rounded-lg border border-[#3e2723]/20 text-sm font-sans"
                              placeholder="Display name"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-[#3e2723] uppercase tracking-wide mb-1 font-sans">
                              Email
                            </label>
                            <input
                              type="email"
                              value={editingChildEmail}
                              onChange={(e) => setEditingChildEmail(e.target.value)}
                              className="w-full p-2 rounded-lg border border-[#3e2723]/20 text-sm font-sans"
                              placeholder="child@example.com"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-[#3e2723] uppercase tracking-wide mb-1 font-sans">
                              New password
                            </label>
                            <input
                              type="password"
                              value={editingChildPassword}
                              onChange={(e) => setEditingChildPassword(e.target.value)}
                              className="w-full p-2 rounded-lg border border-[#3e2723]/20 text-sm font-sans"
                              placeholder="Leave blank to keep current"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-[#3e2723] uppercase tracking-wide mb-1 font-sans">
                              Confirm new password
                            </label>
                            <input
                              type="password"
                              value={editingChildPasswordConfirm}
                              onChange={(e) => setEditingChildPasswordConfirm(e.target.value)}
                              className="w-full p-2 rounded-lg border border-[#3e2723]/20 text-sm font-sans"
                              placeholder="Confirm new password"
                            />
                          </div>
                          <div className="flex flex-col gap-1">
                            <div className="flex flex-wrap gap-2">
                              <span
                                className="inline-block"
                                title={isParentDemo ? "Disabled for demo accounts" : undefined}
                              >
                                <button
                                  type="button"
                                  onClick={() => saveChild(child)}
                                  disabled={childSaving || isParentDemo}
                                  className="px-3 py-1.5 rounded-lg bg-[#001d3d] text-white text-sm font-sans hover:bg-[#001d3d]/90 disabled:opacity-60 flex items-center gap-1"
                                >
                                  {childSaving ? (
                                    <Loader2 size={14} className="animate-spin" />
                                  ) : null}
                                  Save
                                </button>
                              </span>
                              <button
                                type="button"
                                onClick={cancelEditChild}
                                disabled={childSaving}
                                className="px-3 py-1.5 rounded-lg border border-[#3e2723]/20 text-sm font-sans hover:bg-[#3e2723]/5 disabled:opacity-60"
                              >
                                Cancel
                              </button>
                            </div>
                            {isParentDemo && (
                              <p className="text-sm text-[#3e2723]/70 font-sans">
                                Disabled for demo accounts
                              </p>
                            )}
                          </div>
                        </div>
                      ) : (
                        <>
                          <p className="font-semibold text-[#3e2723] font-sans">{child.name}</p>
                          <p className="text-sm text-[#3e2723]/70 font-sans">{child.email}</p>
                          <button
                            type="button"
                            onClick={() => startEditChild(child)}
                            className="mt-1 text-xs font-semibold text-[#001d3d] hover:underline font-sans"
                          >
                            Change name, email or password
                          </button>
                        </>
                      )}
                    </div>
                  </li>
                ))}
                {childSaveError && (
                  <p className="text-sm text-red-600 font-sans">{childSaveError}</p>
                )}
              </ul>
            )}
          </div>
        </section>
      )}
    </div>
  );
};

export default Settings;
