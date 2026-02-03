import React from "react";
import { useNavigate, Navigate } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { useAuth } from "../hooks/useAuth";

const Home: React.FC = () => {
  const navigate = useNavigate();
  const { user, role } = useAuth();

  if (user && role === "TEACHER") return <Navigate to="/teacher" replace />;
  if (user && role === "STUDENT") return <Navigate to="/student" replace />;
  if (user && role === "PARENT") return <Navigate to="/parent" replace />;

  return (
    <div className="space-y-12 py-12 -m-4 md:-m-8 p-6 md:p-12 min-h-[calc(100vh-4rem)] md:min-h-screen flex flex-col items-center justify-center">
      {/* Hero Section */}
      <div className="text-center space-y-6 max-w-3xl mx-auto">
        <h1 className="text-5xl md:text-6xl font-extrabold text-[#3e2723] leading-tight font-display">
          Study <span className="text-[#001d3d]">smarter</span>, not harder
        </h1>
        <p className="text-xl text-[#3e2723] leading-relaxed font-medium font-display">
          Leko Classroom lets teachers assign AI-powered missions and gives students a guided,
          game-like way to study and improve.
        </p>
        <button
          onClick={() => {
            if (user && role === "TEACHER") {
              navigate("/teacher");
              return;
            }
            if (user && role === "STUDENT") {
              navigate("/student");
              return;
            }
            if (user && role === "PARENT") {
              navigate("/parent");
              return;
            }
            navigate("/auth");
          }}
          className="inline-flex items-center gap-2 bg-[#001d3d] hover:bg-[#000814] text-white font-bold py-4 px-8 rounded-full text-lg shadow-lg hover:shadow-xl transition-all transform hover:-translate-y-1 font-display"
        >
          Enter Leko Classroom <ArrowRight size={20} />
        </button>
      </div>
    </div>
  );
};

export default Home;
