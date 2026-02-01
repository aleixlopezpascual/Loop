import React, { useState } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { UserRole } from "../types";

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
];

const Auth: React.FC = () => {
  const { user, role, signIn, signUp } = useAuth();
  const [isSignUp, setIsSignUp] = useState(false);
  const [selectedRole, setSelectedRole] = useState<UserRole>("TEACHER");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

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
    return <Navigate to="/student" replace />;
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
        await signUp({ name: name.trim(), email, password, role: selectedRole });
      } else {
        await signIn({ email, password });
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
          setError("An account with this email already exists. Please log in.");
          return;
        }
      }
      setError("Authentication failed. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto py-10">
      <div className="bg-white rounded-3xl border border-[#3e2723]/10 shadow-sm p-8">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-extrabold text-[#3e2723] font-display">Leko Classroom</h1>
          <p className="text-[#3e2723]/70 font-display mt-2">
            {isSignUp ? "Create your account" : "Welcome back"}
          </p>
        </div>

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

        <form onSubmit={handleSubmit} className="space-y-4">
          {isSignUp && (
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
                onClick={() => setSelectedRole("STUDENT")}
                className={`rounded-2xl border-2 px-4 py-3 text-left font-bold transition-colors ${
                  selectedRole === "STUDENT"
                    ? "border-[#001d3d] bg-[#001d3d]/5 text-[#001d3d]"
                    : "border-[#3e2723]/10 text-[#3e2723]"
                }`}
              >
                I am a Student
              </button>
            </div>
          )}

          {isSignUp && (
            <div className="rounded-2xl bg-[#f8fafc] border border-[#3e2723]/10 p-4 text-sm text-[#3e2723]/70 space-y-1">
              <p>
                <span className="font-bold text-[#001d3d]">Teachers</span> create classes and assign
                missions.
              </p>
              <p>
                <span className="font-bold text-[#001d3d]">Students</span> join with a class code to
                study.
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
              <div className="grid sm:grid-cols-2 gap-3">
                {DEMO_CREDENTIALS.map((credential) => (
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
                placeholder="Teacher or student name"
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
              onChange={(event) => setEmail(event.target.value)}
              className="w-full rounded-xl border border-[#3e2723]/20 p-3 focus:outline-none focus:ring-2 focus:ring-[#001d3d]/40"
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
            <div className="rounded-xl bg-red-50 text-red-600 text-sm font-semibold px-4 py-3">
              {error}
            </div>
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
