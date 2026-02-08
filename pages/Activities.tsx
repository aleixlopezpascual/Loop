import React, { useContext } from "react";
import { AppContext } from "../App";
import { Navigate, useNavigate } from "react-router-dom";
import { ArrowLeft, Star, Trophy, Gamepad2 } from "lucide-react";

const Activities: React.FC = () => {
  const { state } = useContext(AppContext);
  const { currentResult } = state;
  const navigate = useNavigate();

  if (!currentResult) {
    return <Navigate to="/generator" replace />;
  }

  return (
    <div className="space-y-8 animate-fade-in pb-12">
      {/* Header */}
      <div className="flex items-center gap-4">
        <button
          onClick={() => navigate("/results")}
          className="p-3 bg-white/50 hover:bg-white rounded-full transition-colors text-ink"
        >
          <ArrowLeft size={24} />
        </button>
        <div>
          <h1 className="text-4xl font-extrabold text-ink font-display">Fun Activities! 🎮</h1>
          <p className="text-ink/80 font-display text-lg">Let's play and learn at the same time.</p>
        </div>
      </div>

      {/* Activity Cards */}
      <div className="grid md:grid-cols-2 gap-8">
        {currentResult.activities.map((act, idx) => (
          <div
            key={idx}
            className="bg-white rounded-3xl shadow-xl border-b-8 border-primary overflow-hidden transform hover:-translate-y-2 transition-transform duration-300"
          >
            <div className={`p-6 ${idx % 2 === 0 ? "bg-amber-50" : "bg-loop-100"}`}>
              <div className="flex items-center justify-between mb-4">
                <div className="p-3 bg-white rounded-xl shadow-sm">
                  {idx % 2 === 0 ? (
                    <Trophy className="text-orange-500" size={32} />
                  ) : (
                    <Gamepad2 className="text-blue-500" size={32} />
                  )}
                </div>
                <div className="bg-white/50 px-3 py-1 rounded-full text-xs font-bold text-ink/60 uppercase tracking-wide">
                  Activity #{idx + 1}
                </div>
              </div>
              <h3 className="text-2xl font-bold text-ink font-display leading-tight">
                {act.title}
              </h3>
            </div>

            <div className="p-8">
              <p className="text-lg text-ink font-medium leading-relaxed font-display">
                {act.description}
              </p>

              <div className="mt-8 pt-6 border-t border-ink/10 flex justify-between items-center">
                <span className="text-sm font-bold text-ink/40 uppercase">Challenge</span>
                <button className="px-6 py-2 bg-primary text-white rounded-full font-bold font-display hover:bg-primary-hover transition-colors flex items-center gap-2">
                  <Star size={18} className="fill-current" /> I did it!
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Empty State fallback */}
      {currentResult.activities.length === 0 && (
        <div className="text-center py-20 bg-white/30 rounded-3xl">
          <p className="text-xl text-ink font-display">
            No specific activities generated for this topic. Try creating a new one!
          </p>
        </div>
      )}
    </div>
  );
};

export default Activities;
