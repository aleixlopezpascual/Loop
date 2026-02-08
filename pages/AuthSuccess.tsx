import React, { useState } from "react";
import { useLocation, useNavigate, Navigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";

type LocationState = {
  childEmail?: string;
  parentEmail?: string;
};

const AuthSuccess: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { signOutUser } = useAuth();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const state = location.state as LocationState | null;
  const childEmail = state?.childEmail ?? "";
  const parentEmail = state?.parentEmail;

  if (!state?.childEmail) {
    return <Navigate to="/" replace />;
  }

  return (
    <div className="max-w-3xl mx-auto py-10">
      <div className="bg-white rounded-3xl border border-ink/10 shadow-sm p-8">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-extrabold text-ink font-display">
            Account created and linked
          </h1>
          <p className="text-ink/70 font-display mt-2">
            Account for <strong>{childEmail}</strong> is linked to
            {parentEmail ? (
              <>
                {" "}
                parent <strong>{parentEmail}</strong>.
              </>
            ) : (
              " your parent."
            )}
          </p>
          <p className="text-sm text-ink/60 font-display mt-2">
            You are currently logged in as the student. Sign in as parent to open the parent
            dashboard.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            disabled={isSigningOut}
            onClick={async () => {
              setIsSigningOut(true);
              try {
                await signOutUser();
                navigate("/auth", { replace: true });
              } finally {
                setIsSigningOut(false);
              }
            }}
            className="flex-1 rounded-xl py-3 font-bold text-white bg-primary hover:bg-primary-hover transition-colors disabled:opacity-50"
          >
            {isSigningOut ? "Signing out..." : "Sign in as parent to return to your dashboard"}
          </button>
          <button
            type="button"
            onClick={() => navigate("/student")}
            className="flex-1 rounded-xl py-3 font-bold text-ink border-2 border-ink/20 hover:bg-surface transition-colors"
          >
            Go to student dashboard
          </button>
        </div>
      </div>
    </div>
  );
};

export default AuthSuccess;
