import React from "react";
import { Navigate } from "react-router-dom";
import { UserRole } from "../types";
import { useAuth } from "../hooks/useAuth";

type RequireRoleProps = {
  role: UserRole;
  children: React.ReactNode;
};

const RequireRole: React.FC<RequireRoleProps> = ({ role, children }) => {
  const { role: currentRole, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="animate-spin rounded-full h-10 w-10 border-4 border-[#001d3d]/20 border-t-[#001d3d]"></div>
      </div>
    );
  }

  if (!currentRole) {
    return <Navigate to="/auth" replace />;
  }

  if (currentRole !== role) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
};

export default RequireRole;
