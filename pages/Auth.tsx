import React, { useEffect, useRef, useState } from "react";
import { Navigate, useSearchParams, useNavigate, Link } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { UserRole } from "../types";
import { getParentInviteByToken, linkParentAfterInvite } from "../services/classroomService";
import type { ParentInvite } from "../types";

// Placeholder demo credentials for judges; replace with real accounts.
const DEMO_CREDENTIALS = [
  {
    id: "teacher",
    label: "Teacher demo",
    email: "teacher.demo@leko.ai",
    password: "DemoTeacher123",
  },
  {
    id: "student",
    label: "Student demo",
    email: "student.demo@leko.ai",
    password: "DemoStudent123",
  },
  {
    id: "parent",
    label: "Parent demo",
    email: "parent.demo@leko.ai",
    password: "DemoParent123",
  },
];

// Student-only demos for invite (log in student account) flow.
const DEMO_STUDENT_CREDENTIALS = [
  {
    id: "student",
    label: "Student demo",
    email: "student.demo@leko.ai",
    password: "DemoStudent123",
  },
  {
    id: "student1",
    label: "Student demo 1",
    email: "student.demo1@leko.ai",
    password: "DemoStudent123",
  },
  {
    id: "student2",
    label: "Student demo 2",
    email: "student.demo2@leko.ai",
    password: "DemoStudent123",
  },
];

type SuccessState = { childEmail: string; parentEmail?: string };

const LinkingInviteView: React.FC<{
  inviteToken: string;
  successState: SuccessState;
  onClearPending: () => void;
  onNavigateToSuccess: (state: SuccessState) => void;
}> = ({ inviteToken, successState, onClearPending, onNavigateToSuccess }) => {
  const [error, setError] = useState<string | null>(null);
  const didRun = useRef(false);

  useEffect(() => {
    if (didRun.current) return;
    didRun.current = true;
    linkParentAfterInvite(inviteToken)
      .then(() => {
        onNavigateToSuccess(successState);
        onClearPending();
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : "Failed to link account");
      });
  }, [inviteToken, successState, onNavigateToSuccess, onClearPending]);

  if (error) {
    return (
      <div className="max-w-3xl mx-auto py-10">
        <div className="bg-white rounded-3xl border border-[#3e2723]/10 shadow-sm p-8 text-center">
          <p className="text-[#3e2723]/70 font-display mb-4">{error}</p>
          <button
            type="button"
            onClick={() => {
              onClearPending();
              window.location.hash = "#/student";
            }}
            className="rounded-xl py-3 font-bold text-[#001d3d] border-2 border-[#001d3d] hover:bg-[#001d3d]/5"
          >
            Go to Mission Control
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto py-10">
      <div className="bg-white rounded-3xl border border-[#3e2723]/10 shadow-sm p-8 text-center text-[#3e2723]/70">
        Linking your account to your parent…
      </div>
    </div>
  );
};

const PENDING_INVITE_SUCCESS_KEY = "leko_invite_success";

const Auth: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const inviteToken = searchParams.get("invite");
  const { user, role, signIn, signUp } = useAuth();
  const pendingInviteSuccessRef = useRef<{ childEmail: string; parentEmail?: string } | null>(null);
  const [isSignUp, setIsSignUp] = useState(false);
  const [selectedRole, setSelectedRole] = useState<UserRole>("TEACHER");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [invite, setInvite] = useState<ParentInvite | null>(null);
  const [inviteLoading, setInviteLoading] = useState(!!inviteToken);
  const [inviteError, setInviteError] = useState("");

  useEffect(() => {
    if (searchParams.get("signup") === "1") {
      setIsSignUp(true);
    }
  }, [searchParams]);

  useEffect(() => {
    if (!inviteToken) {
      setInviteLoading(false);
      return;
    }
    let cancelled = false;
    getParentInviteByToken(inviteToken)
      .then((data) => {
        if (!cancelled) {
          setInvite(data ?? null);
          if (data) {
            setEmail(data.childEmail);
            setName(data.childName ?? "");
            setIsSignUp(true);
            setSelectedRole("STUDENT");
          } else {
            setInviteError("This invite link is invalid or has expired.");
          }
        }
      })
      .catch(() => {
        if (!cancelled) setInviteError("Could not load invite.");
      })
      .finally(() => {
        if (!cancelled) setInviteLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [inviteToken]);

  const fillDemoCredentials = (emailValue: string, passwordValue: string) => {
    setIsSignUp(false);
    setEmail(emailValue);
    setPassword(passwordValue);
    setError("");
  };

  if (user && role === "TEACHER") {
    return <Navigate to="/teacher" replace />;
  }
  if (user && role === "STUDENT") {
    const pending =
      pendingInviteSuccessRef.current ??
      (() => {
        try {
          const raw = sessionStorage.getItem(PENDING_INVITE_SUCCESS_KEY);
          if (!raw) return null;
          const state = JSON.parse(raw) as { childEmail?: string; parentEmail?: string };
          return state?.childEmail ? state : null;
        } catch {
          return null;
        }
      })();
    if (inviteToken && pending?.childEmail) {
      return (
        <LinkingInviteView
          inviteToken={inviteToken}
          successState={pending}
          onClearPending={() => {
            pendingInviteSuccessRef.current = null;
            sessionStorage.removeItem(PENDING_INVITE_SUCCESS_KEY);
          }}
          onNavigateToSuccess={(state) => navigate("/auth/success", { state, replace: true })}
        />
      );
    }
    return <Navigate to="/student" replace />;
  }
  if (user && role === "PARENT" && !inviteToken) {
    return <Navigate to="/parent" replace />;
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");

    if (!email || !password) {
      setError("Please enter an email and password.");
      return;
    }
    if (isSignUp && !name.trim()) {
      setError("Please enter your full name.");
      return;
    }
    if (isSignUp && password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (isSignUp && password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    try {
      setIsSubmitting(true);
      if (isSignUp) {
        const roleToUse = invite ? "STUDENT" : selectedRole;
        const emailToUse = invite ? invite.childEmail : email;
        if (invite?.token) {
          const state = { childEmail: invite.childEmail, parentEmail: invite.parentEmail };
          pendingInviteSuccessRef.current = state;
          sessionStorage.setItem(PENDING_INVITE_SUCCESS_KEY, JSON.stringify(state));
        }
        await signUp({
          name: name.trim(),
          email: emailToUse,
          password,
          role: roleToUse,
        });
        if (invite?.token) {
          await linkParentAfterInvite(invite.token);
          navigate("/auth/success", {
            state: { childEmail: invite.childEmail, parentEmail: invite.parentEmail },
          });
        }
      } else {
        if (inviteToken) {
          const state = { childEmail: email, parentEmail: invite?.parentEmail };
          pendingInviteSuccessRef.current = state;
          sessionStorage.setItem(PENDING_INVITE_SUCCESS_KEY, JSON.stringify(state));
        }
        await signIn({ email, password });
        if (inviteToken) {
          await linkParentAfterInvite(inviteToken);
          navigate("/auth/success", {
            state: { childEmail: email, parentEmail: invite?.parentEmail },
          });
        }
      }
    } catch (err) {
      if (isSignUp && err instanceof Error) {
        const message = err.message.toLowerCase();
        if (message.includes("password") && message.includes("6")) {
          setError("Password must be at least 6 characters.");
          return;
        }
        if (
          message.includes("already") &&
          (message.includes("registered") || message.includes("exists"))
        ) {
          setError(
            "This email is already registered. Log in with the student's password below to link their account to you."
          );
          return;
        }
      }
      setError("Authentication failed. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (inviteLoading) {
    return (
      <div className="max-w-3xl mx-auto py-10">
        <Link
          to="/"
          className="inline-block text-[#001d3d] font-display font-medium hover:underline mb-6"
        >
          ← Back to Home
        </Link>
        <div className="bg-white rounded-3xl border border-[#3e2723]/10 shadow-sm p-8 text-center text-[#3e2723]/70">
          Loading invite...
        </div>
      </div>
    );
  }

  if (inviteToken && inviteError) {
    return (
      <div className="max-w-3xl mx-auto py-10">
        <Link
          to="/"
          className="inline-block text-[#001d3d] font-display font-medium hover:underline mb-6"
        >
          ← Back to Home
        </Link>
        <div className="bg-white rounded-3xl border border-[#3e2723]/10 shadow-sm p-8">
          <div className="text-center mb-4">
            <h1 className="text-3xl font-extrabold text-[#3e2723] font-display">Leko Classroom</h1>
            <p className="text-[#3e2723]/70 font-display mt-2">{inviteError}</p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link to="/auth" className="text-center font-bold text-[#001d3d] hover:underline">
              Back to sign in
            </Link>
            {user && role === "PARENT" && (
              <button
                type="button"
                onClick={() => navigate("/parent")}
                className="font-bold text-[#001d3d] hover:underline"
              >
                Back to my dashboard
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto py-10">
      <Link
        to="/"
        className="inline-block text-[#001d3d] font-display font-medium hover:underline mb-6"
      >
        ← Back to Home
      </Link>
      <div className="bg-white rounded-3xl border border-[#3e2723]/10 shadow-sm p-8">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-extrabold text-[#3e2723] font-display">Leko Classroom</h1>
          <p className="text-[#3e2723]/70 font-display mt-2">
            {invite ? "Create student account" : isSignUp ? "Create your account" : "Welcome back"}
          </p>
          {invite && user && role === "PARENT" && (
            <p className="text-sm text-[#3e2723]/60 font-display mt-2">
              You're creating an account for your child. After you submit, they will be logged in
              and linked to you; you can sign in again as parent from the sign in page.
            </p>
          )}
        </div>

        {!invite && (
          <div className="flex items-center justify-center gap-2 mb-6">
            <button
              type="button"
              onClick={() => setIsSignUp(false)}
              className={`px-4 py-2 rounded-full text-sm font-bold transition-colors ${
                !isSignUp ? "bg-[#001d3d] text-white" : "bg-[#f0f2f5] text-[#3e2723]"
              }`}
            >
              Log in
            </button>
            <button
              type="button"
              onClick={() => {
                setIsSignUp(true);
                setEmail("");
                setPassword("");
                setError("");
              }}
              className={`px-4 py-2 rounded-full text-sm font-bold transition-colors ${
                isSignUp ? "bg-[#001d3d] text-white" : "bg-[#f0f2f5] text-[#3e2723]"
              }`}
            >
              Sign up
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {isSignUp && !invite && (
            <div className="grid sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setSelectedRole("TEACHER")}
                className={`rounded-2xl border-2 px-4 py-3 text-left font-bold transition-colors ${
                  selectedRole === "TEACHER"
                    ? "border-[#001d3d] bg-[#001d3d]/5 text-[#001d3d]"
                    : "border-[#3e2723]/10 text-[#3e2723]"
                }`}
              >
                I am a Teacher
              </button>
              <button
                type="button"
                onClick={() => setSelectedRole("PARENT")}
                className={`rounded-2xl border-2 px-4 py-3 text-left font-bold transition-colors ${
                  selectedRole === "PARENT"
                    ? "border-[#001d3d] bg-[#001d3d]/5 text-[#001d3d]"
                    : "border-[#3e2723]/10 text-[#3e2723]"
                }`}
              >
                I am a Parent
              </button>
            </div>
          )}

          {isSignUp && !invite && (
            <div className="rounded-2xl bg-[#f8fafc] border border-[#3e2723]/10 p-4 text-sm text-[#3e2723]/70 space-y-1">
              <p>
                <span className="font-bold text-[#001d3d]">Teachers</span> create classes and assign
                missions.
              </p>
              <p>
                <span className="font-bold text-[#001d3d]">Parents</span> link to their children,
                view reports and chat with teachers.
              </p>
            </div>
          )}

          {!isSignUp && (
            <div className="rounded-2xl border border-[#3e2723]/10 bg-[#f8fafc] p-4 space-y-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-[#3e2723]">
                  Demo logins
                </p>
                <p className="text-sm text-[#3e2723]/70">
                  Use these credentials to explore quickly.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {(invite ? DEMO_STUDENT_CREDENTIALS : DEMO_CREDENTIALS).map((credential) => (
                  <div
                    key={credential.id}
                    className="rounded-xl border border-[#3e2723]/10 bg-white p-3 space-y-2"
                  >
                    <p className="text-sm font-bold text-[#001d3d]">{credential.label}</p>
                    <p className="text-xs text-[#3e2723]/70">
                      Email:{" "}
                      <span className="font-semibold text-[#3e2723]">{credential.email}</span>
                    </p>
                    <p className="text-xs text-[#3e2723]/70">
                      Password:{" "}
                      <span className="font-semibold text-[#3e2723]">{credential.password}</span>
                    </p>
                    <button
                      type="button"
                      onClick={() => fillDemoCredentials(credential.email, credential.password)}
                      className="text-xs font-bold uppercase tracking-wide text-[#001d3d] hover:text-[#002855]"
                    >
                      Use demo
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {isSignUp && (
            <div>
              <label className="block text-xs font-bold text-[#3e2723] uppercase tracking-wide mb-1.5">
                Full name
              </label>
              <input
                type="text"
                value={name}
                onChange={(event) => setName(event.target.value)}
                className="w-full rounded-xl border border-[#3e2723]/20 p-3 focus:outline-none focus:ring-2 focus:ring-[#001d3d]/40"
                placeholder="Teacher or parent name"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-[#3e2723] uppercase tracking-wide mb-1.5">
              Email
            </label>
            <input
              type="email"
              value={email}
              onChange={(event) => !invite && setEmail(event.target.value)}
              readOnly={!!invite}
              className="w-full rounded-xl border border-[#3e2723]/20 p-3 focus:outline-none focus:ring-2 focus:ring-[#001d3d]/40 disabled:bg-[#f0f2f5] disabled:cursor-not-allowed"
              placeholder="name@example.com"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#3e2723] uppercase tracking-wide mb-1.5">
              Password
            </label>
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="w-full rounded-xl border border-[#3e2723]/20 p-3 focus:outline-none focus:ring-2 focus:ring-[#001d3d]/40"
              placeholder="••••••••"
            />
            {isSignUp && (
              <p className="text-xs text-[#3e2723]/50 mt-1">Use at least 6 characters.</p>
            )}
          </div>

          {isSignUp && (
            <div>
              <label className="block text-xs font-bold text-[#3e2723] uppercase tracking-wide mb-1.5">
                Confirm password
              </label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                className="w-full rounded-xl border border-[#3e2723]/20 p-3 focus:outline-none focus:ring-2 focus:ring-[#001d3d]/40"
                placeholder="••••••••"
              />
            </div>
          )}

          {error && (
            <div className="space-y-2">
              <div className="rounded-xl bg-red-50 text-red-600 text-sm font-semibold px-4 py-3">
                {error}
              </div>
              {invite && error.includes("already registered") && isSignUp && (
                <button
                  type="button"
                  onClick={() => {
                    setIsSignUp(false);
                    setError("");
                  }}
                  className="w-full rounded-xl py-3 font-bold text-[#001d3d] border-2 border-[#001d3d] hover:bg-[#001d3d]/5 transition-colors"
                >
                  Log in to link account
                </button>
              )}
            </div>
          )}

          {invite && isSignUp && !error && (
            <p className="text-sm text-[#3e2723]/70 text-center">
              Already have a student account?{" "}
              <button
                type="button"
                onClick={() => setIsSignUp(false)}
                className="font-bold text-[#001d3d] hover:underline"
              >
                Log in to link it
              </button>
            </p>
          )}

          {invite && !isSignUp && (
            <p className="text-sm text-[#3e2723]/70 text-center">
              <button
                type="button"
                onClick={() => {
                  setIsSignUp(true);
                  setError("");
                }}
                className="font-bold text-[#001d3d] hover:underline"
              >
                Back to create account for student
              </button>
            </p>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className={`w-full rounded-xl py-3 font-bold text-white transition-colors ${
              isSubmitting ? "bg-[#3e2723]/40" : "bg-[#001d3d] hover:bg-[#002855]"
            }`}
          >
            {isSubmitting ? "Please wait..." : isSignUp ? "Create account" : "Log in"}
          </button>
        </form>
      </div>
    </div>
  );
};

export default Auth;
