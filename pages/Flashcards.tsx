import React, { useContext, useState } from "react";
import { AppContext } from "../App";
import { AuthContext } from "../context/AuthContext";
import { deleteStudyGuide } from "../services/notebookService";
import { Navigate } from "react-router-dom";
import {
  ChevronLeft,
  ChevronRight,
  RotateCw,
  History,
  BrainCircuit,
  FileText,
  CheckSquare,
  Volume2,
  PauseCircle,
  Trash2,
} from "lucide-react";
import { LekoResponse } from "../types";

type ViewMode = "CARDS" | "MINDMAP" | "TEST" | "SUMMARY";

const Flashcards: React.FC = () => {
  const { user } = useContext(AuthContext);
  const { state, setResult, deleteFlashcardDeck, deleteAiResult } = useContext(AppContext);
  // We prioritize the currentResult, but also allow viewing history items if selected
  const { currentResult, aiHistory } = state;

  const [currentCardIndex, setCurrentCardIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>("CARDS");
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);

  // Local state to handle viewing a history item instead of currentResult
  const [activeItem, setActiveItem] = useState<LekoResponse | null>(currentResult);

  // If currentResult changes (new generation), switch to it
  React.useEffect(() => {
    if (currentResult) setActiveItem(currentResult);
  }, [currentResult]);

  if (!activeItem) {
    // If no active item and no history, redirect
    if (aiHistory.length === 0) return <Navigate to="/generator" replace />;
    // If history exists but nothing selected, select first
    if (aiHistory.length > 0 && !activeItem) {
      setActiveItem(aiHistory[0]);
      return null; // Rerender
    }
  }

  const cards = activeItem?.flashcards || [];

  const handleNext = () => {
    setIsFlipped(false);
    setTimeout(() => {
      setCurrentCardIndex((prev) => (prev + 1) % cards.length);
    }, 150);
  };

  const handlePrev = () => {
    setIsFlipped(false);
    setTimeout(() => {
      setCurrentCardIndex((prev) => (prev - 1 + cards.length) % cards.length);
    }, 150);
  };

  const toggleAudio = () => {
    if (isPlayingAudio) {
      window.speechSynthesis.cancel();
      setIsPlayingAudio(false);
    } else {
      if (!activeItem) return;
      const text = `${activeItem.title}. Summary. ${activeItem.summary}`;
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.onend = () => setIsPlayingAudio(false);
      window.speechSynthesis.speak(utterance);
      setIsPlayingAudio(true);
    }
  };

  return (
    <div className="flex h-[calc(100vh-120px)] gap-6 overflow-hidden">
      {/* History Sidebar */}
      <div className="hidden md:flex flex-col w-64 bg-white border border-[#3e2723]/10 rounded-2xl overflow-hidden flex-shrink-0 h-full">
        <div className="p-4 bg-[#f0f2f5] border-b border-[#3e2723]/10">
          <h3 className="font-bold text-[#3e2723] font-display flex items-center gap-2">
            <History size={16} /> Deck History
          </h3>
        </div>
        <div className="flex-1 overflow-y-auto p-2 space-y-2">
          {aiHistory.map((item) => (
            <div
              key={item.id}
              onClick={() => setActiveItem(item)}
              className={`p-3 rounded-lg cursor-pointer group transition-colors flex justify-between items-center ${activeItem?.id === item.id ? "bg-[#001d3d] text-white" : "hover:bg-[#f0f2f5] text-[#3e2723]"}`}
            >
              <div className="min-w-0">
                <p className="text-sm font-bold truncate">{item.title}</p>
                <p
                  className={`text-xs ${activeItem?.id === item.id ? "text-white/60" : "text-[#3e2723]/60"}`}
                >
                  {item.flashcards.length} cards
                </p>
              </div>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  if (user?.id) {
                    deleteStudyGuide(user.id, item.id).catch(console.error);
                  }
                  deleteAiResult(item.id);
                  if (activeItem?.id === item.id) setActiveItem(null);
                }}
                className={`p-1.5 rounded-md transition-all opacity-0 group-hover:opacity-100 ${activeItem?.id === item.id ? "text-red-300 hover:text-white hover:bg-red-500" : "text-red-400 hover:bg-red-100"}`}
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 bg-[#f8fafc] rounded-3xl border border-[#3e2723]/10 overflow-hidden">
        {!activeItem ? (
          <div className="flex items-center justify-center h-full text-[#3e2723]/40 font-display">
            Select a deck from history or generate a new one.
          </div>
        ) : (
          <>
            {/* Navigation Tabs */}
            <div className="bg-white border-b border-[#3e2723]/10 px-6 py-4 flex items-center gap-4 overflow-x-auto">
              <button
                onClick={() => setViewMode("CARDS")}
                className={`flex items-center gap-2 px-4 py-2 rounded-full font-bold transition-all whitespace-nowrap ${viewMode === "CARDS" ? "bg-[#001d3d] text-white shadow-md" : "text-[#3e2723]/60 hover:bg-gray-100"}`}
              >
                <RotateCw size={18} /> Flashcards
              </button>
              <button
                onClick={() => setViewMode("MINDMAP")}
                className={`flex items-center gap-2 px-4 py-2 rounded-full font-bold transition-all whitespace-nowrap ${viewMode === "MINDMAP" ? "bg-[#001d3d] text-white shadow-md" : "text-[#3e2723]/60 hover:bg-gray-100"}`}
              >
                <BrainCircuit size={18} /> Mind Map
              </button>
              <button
                onClick={() => setViewMode("TEST")}
                className={`flex items-center gap-2 px-4 py-2 rounded-full font-bold transition-all whitespace-nowrap ${viewMode === "TEST" ? "bg-[#001d3d] text-white shadow-md" : "text-[#3e2723]/60 hover:bg-gray-100"}`}
              >
                <CheckSquare size={18} /> Mini Test
              </button>
              <button
                onClick={() => setViewMode("SUMMARY")}
                className={`flex items-center gap-2 px-4 py-2 rounded-full font-bold transition-all whitespace-nowrap ${viewMode === "SUMMARY" ? "bg-[#001d3d] text-white shadow-md" : "text-[#3e2723]/60 hover:bg-gray-100"}`}
              >
                <FileText size={18} /> Resume & Audio
              </button>
            </div>

            {/* View Content */}
            <div className="flex-1 overflow-y-auto p-6 md:p-8">
              {/* 1. FLASHCARDS VIEW */}
              {viewMode === "CARDS" && (
                <div className="flex flex-col items-center justify-center h-full max-w-2xl mx-auto space-y-8">
                  <div
                    className="relative w-full h-96 perspective-1000 cursor-pointer group"
                    onClick={() => setIsFlipped(!isFlipped)}
                  >
                    <div
                      className={`relative w-full h-full transition-transform duration-500 transform-style-3d ${isFlipped ? "rotate-y-180" : ""}`}
                    >
                      <div className="absolute w-full h-full backface-hidden bg-white rounded-3xl shadow-xl border-2 border-slate-100 flex flex-col items-center justify-center p-8 text-center hover:border-[#001d3d]/30 transition-colors">
                        <div className="absolute top-6 right-6 text-xs font-bold text-[#001d3d]/40 uppercase tracking-widest">
                          Card {currentCardIndex + 1} / {cards.length}
                        </div>
                        <p className="text-3xl font-bold text-[#3e2723] font-display">
                          {cards[currentCardIndex]?.front}
                        </p>
                        <div className="absolute bottom-6 text-[#3e2723]/40 text-sm flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          <RotateCw size={14} /> Tap to flip
                        </div>
                      </div>
                      <div className="absolute w-full h-full backface-hidden rotate-y-180 bg-[#001d3d] rounded-3xl shadow-xl flex flex-col items-center justify-center p-8 text-center text-white">
                        <p className="text-2xl leading-relaxed font-display">
                          {cards[currentCardIndex]?.back}
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="flex justify-center items-center gap-6">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handlePrev();
                      }}
                      className="p-4 rounded-full bg-white shadow-md border border-[#3e2723]/10 hover:scale-105 transition-all text-[#3e2723]"
                    >
                      <ChevronLeft size={24} />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleNext();
                      }}
                      className="p-4 rounded-full bg-[#001d3d] shadow-lg shadow-blue-900/20 hover:scale-105 transition-all text-white"
                    >
                      <ChevronRight size={24} />
                    </button>
                  </div>
                </div>
              )}

              {/* 2. MIND MAP VIEW */}
              {viewMode === "MINDMAP" && (
                <div className="h-full flex items-center justify-center overflow-auto">
                  <div className="flex flex-col items-center gap-8 min-w-[600px]">
                    <div className="bg-[#001d3d] text-white px-8 py-4 rounded-2xl shadow-lg text-xl font-bold font-display border-4 border-white">
                      {activeItem.title}
                    </div>
                    <div className="h-8 w-1 bg-[#3e2723]/20"></div>
                    <div className="flex gap-8 items-start">
                      {activeItem.outline.slice(0, 3).map((point, idx) => (
                        <div key={idx} className="flex flex-col items-center gap-4 flex-1">
                          <div className="w-full h-1 bg-[#3e2723]/20 mb-[-1rem]"></div>
                          <div className="h-4 w-1 bg-[#3e2723]/20"></div>
                          <div className="bg-white border-2 border-[#001d3d] text-[#001d3d] px-6 py-3 rounded-xl shadow-md font-bold text-center font-display w-48">
                            {point.point}
                          </div>
                          <div className="h-4 w-1 bg-[#3e2723]/20"></div>
                          <div className="flex flex-col gap-2 w-full">
                            {point.subpoints.slice(0, 2).map((sub, sIdx) => (
                              <div
                                key={sIdx}
                                className="bg-yellow-50 border border-yellow-200 p-2 rounded-lg text-xs text-center text-[#3e2723]"
                              >
                                {sub}
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* 3. MINI TEST */}
              {viewMode === "TEST" && (
                <div className="max-w-2xl mx-auto bg-white p-8 rounded-2xl shadow-sm border border-[#3e2723]/10">
                  <h2 className="text-2xl font-bold text-[#3e2723] mb-6 font-display">
                    Quick Knowledge Check
                  </h2>
                  <div className="space-y-6">
                    {(activeItem.quiz || []).length > 0 ? (
                      activeItem.quiz?.slice(0, 3).map((q, idx) => (
                        <div
                          key={idx}
                          className="space-y-3 pb-6 border-b border-[#3e2723]/5 last:border-0"
                        >
                          <p className="font-bold text-[#001d3d]">
                            Q{idx + 1}: {q.question}
                          </p>
                          <div className="space-y-2">
                            {q.options.map((opt, oIdx) => (
                              <label
                                key={oIdx}
                                className="flex items-center gap-3 p-3 rounded-lg hover:bg-slate-50 cursor-pointer border border-transparent hover:border-[#3e2723]/10 transition-colors"
                              >
                                <input
                                  type="radio"
                                  name={`q-${idx}`}
                                  className="w-4 h-4 text-[#001d3d]"
                                />
                                <span className="text-sm text-[#3e2723]">{opt}</span>
                              </label>
                            ))}
                          </div>
                        </div>
                      ))
                    ) : (
                      <p>No quiz available.</p>
                    )}
                  </div>
                </div>
              )}

              {/* 4. SUMMARY */}
              {viewMode === "SUMMARY" && (
                <div className="max-w-3xl mx-auto space-y-6">
                  <div className="bg-white p-8 rounded-2xl shadow-sm border border-[#3e2723]/10">
                    <div className="flex justify-between items-center mb-6">
                      <h2 className="text-3xl font-bold text-[#3e2723] font-display">Resume</h2>
                      <button
                        onClick={toggleAudio}
                        className={`flex items-center gap-2 px-4 py-2 rounded-full font-bold transition-all ${isPlayingAudio ? "bg-red-100 text-red-600" : "bg-[#001d3d] text-white"}`}
                      >
                        {isPlayingAudio ? (
                          <>
                            <PauseCircle size={20} /> Stop
                          </>
                        ) : (
                          <>
                            <Volume2 size={20} /> Read Aloud
                          </>
                        )}
                      </button>
                    </div>
                    <div className="prose prose-lg text-[#3e2723]/80 leading-relaxed font-serif">
                      <p>{activeItem.summary}</p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </div>
      <style>{`
            .perspective-1000 { perspective: 1000px; }
            .transform-style-3d { transform-style: preserve-3d; }
            .backface-hidden { backface-visibility: hidden; }
            .rotate-y-180 { transform: rotateY(180deg); }
        `}</style>
    </div>
  );
};

export default Flashcards;
