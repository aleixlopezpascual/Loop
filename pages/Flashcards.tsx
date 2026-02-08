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
import { LoopResponse } from "../types";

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
  const [activeItem, setActiveItem] = useState<LoopResponse | null>(currentResult);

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
      <div className="hidden md:flex flex-col w-64 bg-white border border-ink/10 rounded-2xl overflow-hidden flex-shrink-0 h-full">
        <div className="p-4 bg-surface border-b border-ink/10">
          <h3 className="font-bold text-ink font-display flex items-center gap-2">
            <History size={16} /> Deck History
          </h3>
        </div>
        <div className="flex-1 overflow-y-auto p-2 space-y-2">
          {aiHistory.map((item) => (
            <div
              key={item.id}
              onClick={() => setActiveItem(item)}
              className={`p-3 rounded-lg cursor-pointer group transition-colors flex justify-between items-center ${activeItem?.id === item.id ? "bg-primary text-white" : "hover:bg-surface text-ink"}`}
            >
              <div className="min-w-0">
                <p className="text-sm font-bold truncate">{item.title}</p>
                <p
                  className={`text-xs ${activeItem?.id === item.id ? "text-white/60" : "text-ink/60"}`}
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
      <div className="flex-1 flex flex-col min-w-0 bg-surface rounded-3xl border border-ink/10 overflow-hidden">
        {!activeItem ? (
          <div className="flex items-center justify-center h-full text-ink/40 font-display">
            Select a deck from history or generate a new one.
          </div>
        ) : (
          <>
            {/* Navigation Tabs */}
            <div className="bg-white border-b border-ink/10 px-6 py-4 flex items-center gap-4 overflow-x-auto">
              <button
                onClick={() => setViewMode("CARDS")}
                className={`flex items-center gap-2 px-4 py-2 rounded-full font-bold transition-all whitespace-nowrap ${viewMode === "CARDS" ? "bg-primary text-white shadow-md" : "text-ink/60 hover:bg-surface"}`}
              >
                <RotateCw size={18} /> Flashcards
              </button>
              <button
                onClick={() => setViewMode("MINDMAP")}
                className={`flex items-center gap-2 px-4 py-2 rounded-full font-bold transition-all whitespace-nowrap ${viewMode === "MINDMAP" ? "bg-primary text-white shadow-md" : "text-ink/60 hover:bg-surface"}`}
              >
                <BrainCircuit size={18} /> Mind Map
              </button>
              <button
                onClick={() => setViewMode("TEST")}
                className={`flex items-center gap-2 px-4 py-2 rounded-full font-bold transition-all whitespace-nowrap ${viewMode === "TEST" ? "bg-primary text-white shadow-md" : "text-ink/60 hover:bg-surface"}`}
              >
                <CheckSquare size={18} /> Mini Test
              </button>
              <button
                onClick={() => setViewMode("SUMMARY")}
                className={`flex items-center gap-2 px-4 py-2 rounded-full font-bold transition-all whitespace-nowrap ${viewMode === "SUMMARY" ? "bg-primary text-white shadow-md" : "text-ink/60 hover:bg-surface"}`}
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
                      <div className="absolute w-full h-full backface-hidden bg-white rounded-3xl shadow-xl border-2 border-ink/10 flex flex-col items-center justify-center p-8 text-center hover:border-primary/30 transition-colors">
                        <div className="absolute top-6 right-6 text-xs font-bold text-primary/40 uppercase tracking-widest">
                          Card {currentCardIndex + 1} / {cards.length}
                        </div>
                        <p className="text-3xl font-bold text-ink font-display">
                          {cards[currentCardIndex]?.front}
                        </p>
                        <div className="absolute bottom-6 text-ink/40 text-sm flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          <RotateCw size={14} /> Tap to flip
                        </div>
                      </div>
                      <div className="absolute w-full h-full backface-hidden rotate-y-180 bg-primary rounded-3xl shadow-xl flex flex-col items-center justify-center p-8 text-center text-white">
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
                      className="p-4 rounded-full bg-white shadow-md border border-ink/10 hover:scale-105 transition-all text-ink"
                    >
                      <ChevronLeft size={24} />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleNext();
                      }}
                      className="p-4 rounded-full bg-primary shadow-lg shadow-blue-900/20 hover:scale-105 transition-all text-white"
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
                    <div className="bg-primary text-white px-10 py-5 rounded-2xl shadow-lg text-2xl font-semibold font-display border-2 border-white">
                      {activeItem.title}
                    </div>
                    <div className="h-8 w-1 bg-ink/40"></div>
                    <div className="flex gap-8 items-start">
                      {activeItem.outline.slice(0, 3).map((point, idx) => {
                        const branchBoxStyles = [
                          "bg-amber-100 border-2 border-amber-300",
                          "bg-violet-100 border-2 border-violet-300",
                          "bg-emerald-100 border-2 border-emerald-300",
                        ];
                        const branchStyles = [
                          "bg-amber-50 border-amber-200",
                          "bg-violet-50 border-violet-200",
                          "bg-emerald-50 border-emerald-200",
                        ];
                        const boxStyle = branchBoxStyles[idx % branchBoxStyles.length];
                        const cardStyle = branchStyles[idx % branchStyles.length];
                        return (
                          <div key={idx} className="flex flex-col items-center gap-4 flex-1">
                            <div className="w-full h-1 bg-ink/40 mb-[-1rem]"></div>
                            <div className="h-4 w-1 bg-ink/40"></div>
                            <div
                              className={`${boxStyle} px-6 py-4 rounded-xl shadow-md font-semibold text-base text-ink text-center font-display min-w-[10rem] max-w-[16rem]`}
                            >
                              {point.point}
                            </div>
                            <div className="h-4 w-1 bg-ink/40"></div>
                            <div className="flex flex-col gap-3 w-full">
                              {point.subpoints.slice(0, 2).map((sub, sIdx) => (
                                <div
                                  key={sIdx}
                                  className={`${cardStyle} p-3 rounded-lg text-sm leading-relaxed text-left font-display text-ink border`}
                                >
                                  {sub}
                                </div>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* 3. MINI TEST */}
              {viewMode === "TEST" && (
                <div className="max-w-2xl mx-auto bg-white p-8 rounded-2xl shadow-sm border border-ink/10">
                  <h2 className="text-2xl font-bold text-ink mb-6 font-display">
                    Quick Knowledge Check
                  </h2>
                  <div className="space-y-6">
                    {(activeItem.quiz || []).length > 0 ? (
                      activeItem.quiz?.slice(0, 3).map((q, idx) => (
                        <div
                          key={idx}
                          className="space-y-3 pb-6 border-b border-ink/5 last:border-0"
                        >
                          <p className="font-bold text-primary">
                            Q{idx + 1}: {q.question}
                          </p>
                          <div className="space-y-2">
                            {q.options.map((opt, oIdx) => (
                              <label
                                key={oIdx}
                                className="flex items-center gap-3 p-3 rounded-lg hover:bg-surface cursor-pointer border border-transparent hover:border-ink/10 transition-colors"
                              >
                                <input
                                  type="radio"
                                  name={`q-${idx}`}
                                  className="w-4 h-4 text-primary"
                                />
                                <span className="text-sm text-ink">{opt}</span>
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
                  <div className="bg-white p-8 rounded-2xl shadow-sm border border-ink/10">
                    <div className="flex justify-between items-center mb-6">
                      <h2 className="text-3xl font-bold text-ink font-display">Resume</h2>
                      <button
                        onClick={toggleAudio}
                        className={`flex items-center gap-2 px-4 py-2 rounded-full font-bold transition-all ${isPlayingAudio ? "bg-red-100 text-red-600" : "bg-primary text-white"}`}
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
                    <div className="prose prose-lg text-ink/80 leading-relaxed font-serif">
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
