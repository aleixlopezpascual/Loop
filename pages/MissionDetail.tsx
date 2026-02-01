import React, { useContext, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ChevronLeft, Loader2, Rocket } from "lucide-react";
import { AppContext } from "../App";
import { Mission } from "../types";
import { getMissionById } from "../services/classroomService";

const MissionDetail: React.FC = () => {
  const { missionId } = useParams();
  const navigate = useNavigate();
  const { setResult, setActiveMission } = useContext(AppContext);
  const [mission, setMission] = useState<Mission | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const loadMission = async () => {
      if (!missionId) return;
      setIsLoading(true);
      const data = await getMissionById(missionId);
      setMission(data);
      setIsLoading(false);
    };
    loadMission();
  }, [missionId]);

  if (isLoading) {
    return (
      <div className="flex items-center gap-2 text-[#3e2723]/60">
        <Loader2 className="animate-spin" size={18} /> Loading mission...
      </div>
    );
  }

  if (!mission) {
    return (
      <div className="space-y-4">
        <button
          onClick={() => navigate("/student")}
          className="flex items-center gap-2 text-[#001d3d] font-bold"
        >
          <ChevronLeft size={18} /> Back to missions
        </button>
        <p className="text-[#3e2723]/70">Mission not found.</p>
      </div>
    );
  }

  const handleOpenToolkit = (tab?: "CARDS" | "TEST") => {
    setActiveMission(mission);
    setResult(mission.content);
    if (tab) {
      navigate("/toolkit", { state: { tab } });
      return;
    }
    navigate("/toolkit");
  };

  const flashcardCount = mission.content.flashcards.length;
  const quizCount = mission.content.quiz?.length ?? 0;
  const activitiesCount = mission.content.activities.length;

  return (
    <div className="space-y-8 pb-12">
      <button
        onClick={() => navigate("/student")}
        className="flex items-center gap-2 text-[#001d3d] font-bold"
      >
        <ChevronLeft size={18} /> Back to missions
      </button>

      <div className="bg-white rounded-3xl border border-[#3e2723]/10 shadow-sm p-6 space-y-4">
        <h2 className="text-3xl font-extrabold text-[#3e2723] font-display">{mission.title}</h2>
        <p className="text-[#3e2723]/70 font-display">Due {mission.dueDate || "flexible"}</p>
        {mission.sourceFiles && mission.sourceFiles.length > 0 && (
          <div className="rounded-2xl border border-[#3e2723]/10 bg-white p-4 space-y-2">
            <p className="text-sm text-[#3e2723]/60 uppercase font-bold">Source files</p>
            <div className="space-y-2">
              {mission.sourceFiles.map((file) => (
                <a
                  key={file.path}
                  href={file.url || undefined}
                  target={file.url ? "_blank" : undefined}
                  rel={file.url ? "noreferrer" : undefined}
                  className={`block text-sm font-semibold ${
                    file.url ? "text-[#001d3d] hover:underline" : "text-[#3e2723]/60"
                  }`}
                >
                  {file.name}
                </a>
              ))}
            </div>
          </div>
        )}
        <div className="rounded-2xl border border-[#3e2723]/10 bg-white p-4 space-y-3">
          <div>
            <p className="text-sm text-[#3e2723]/60 uppercase font-bold mb-2">Mission summary</p>
            <p className="text-[#3e2723]">{mission.content.summary}</p>
          </div>
          <div className="flex flex-wrap gap-2 text-xs font-semibold text-[#001d3d]">
            <span className="bg-[#f0f2f5] px-2 py-1 rounded-full">
              Flashcards: {flashcardCount}
            </span>
            <span className="bg-[#f0f2f5] px-2 py-1 rounded-full">Quiz: {quizCount} questions</span>
            <span className="bg-[#f0f2f5] px-2 py-1 rounded-full">
              Activities: {activitiesCount}
            </span>
          </div>
        </div>
        <button
          onClick={() => handleOpenToolkit()}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#001d3d] text-white font-bold hover:bg-[#002855] transition-colors"
        >
          <Rocket size={18} /> Start mission
        </button>
      </div>
    </div>
  );
};

export default MissionDetail;
