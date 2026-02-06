import React from "react";
import { Navigate } from "react-router-dom";

/**
 * Community feed lives in SmartNotebook at /notebook (Community tab for students,
 * or the only view for teachers/parents). This page redirects there so a future
 * /community route would send users to the correct place.
 */
const Community: React.FC = () => {
  return <Navigate to="/notebook" replace />;
};

export default Community;
