import React, { useContext, useState, useEffect } from "react";
import { AppContext } from "../App";
import { AuthContext } from "../context/AuthContext";
import { deleteStudyGuide } from "../services/notebookService";
import { Navigate, useLocation } from "react-router-dom";
import {
  ChevronLeft,
  ChevronRight,
  RotateCw,
  History,
  BrainCircuit,
  FileText,
  CheckSquare,
  CheckCircle,
  XCircle,
  Loader2,
  Volume2,
  PauseCircle,
  Trash2,
  Activity as ActivityIcon,
  Gamepad2,
  Trophy,
  Star,
} from "lucide-react";
import { LoopResponse } from "../types";
import { explainQuizResults } from "../services/geminiService";

type ViewMode = "CARDS" | "MINDMAP" | "TEST" | "SUMMARY" | "ACTIVITIES";

const StudyTools: React.FC = () => {
  const { user } = useContext(AuthContext);
  const { state, deleteAiResult } = useContext(AppContext);
  const { currentResult, aiHistory } = state;
  const location = useLocation();

  const [currentCardIndex, setCurrentCardIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>("CARDS");
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);

  // Quiz State
  const [quizQuestionIdx, setQuizQuestionIdx] = useState(0);
  const [quizSelected, setQuizSelected] = useState<number | null>(null);
  const [quizScore, setQuizScore] = useState(0);
  const [showQuizScore, setShowQuizScore] = useState(false);
  const [quizUserAnswers, setQuizUserAnswers] = useState<(number | null)[]>([]);
  const [quizAiExplanations, setQuizAiExplanations] = useState<string[] | null>(null);
  const [loadingQuizExplanations, setLoadingQuizExplanations] = useState(false);

  // Active Item for History
  const [activeItem, setActiveItem] = useState<LoopResponse | null>(currentResult);

  // Activity Completion State: { [resultId]: [index1, index2] }
  const [completedActivities, setCompletedActivities] = useState<Record<string, number[]>>({});

  // Check for tab param in navigation
  useEffect(() => {
    const state = location.state as { tab?: string } | null;
    if (state?.tab) setViewMode(state.tab);
  }, [location.state]);

  useEffect(() => {
    if (currentResult) setActiveItem(currentResult);
  }, [currentResult]);

  // Fetch AI explanations when quiz is completed (Gemini 3)
  useEffect(() => {
    if (
      !showQuizScore ||
      !activeItem?.quiz?.length ||
      quizUserAnswers.length !== activeItem.quiz.length
    )
      return;
    setLoadingQuizExplanations(true);
    explainQuizResults(activeItem.quiz, quizUserAnswers)
      .then(setQuizAiExplanations)
      .catch(() => setQuizAiExplanations([]))
      .finally(() => setLoadingQuizExplanations(false));
  }, [showQuizScore, activeItem?.quiz, activeItem?.id, quizUserAnswers.length]);

  if (!activeItem) {
    if (aiHistory.length === 0) return <Navigate to="/generator" replace />;
    if (aiHistory.length > 0 && !activeItem) {
      setActiveItem(aiHistory[0]);
      return null;
    }
  }

  const cards = activeItem?.flashcards || [];

  // Flashcard Logic
  const handleNextCard = () => {
    setIsFlipped(false);
    setTimeout(() => {
      setCurrentCardIndex((prev) => (prev + 1) % cards.length);
    }, 150);
  };

  const handlePrevCard = () => {
    setIsFlipped(false);
    setTimeout(() => {
      setCurrentCardIndex((prev) => (prev - 1 + cards.length) % cards.length);
    }, 150);
  };

  // Audio Logic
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

  // Quiz Logic
  const handleQuizNext = () => {
    if (!activeItem?.quiz || quizSelected === null) return;
    setQuizUserAnswers((prev) => [...prev, quizSelected]);
    if (quizSelected === activeItem.quiz[quizQuestionIdx].correctAnswer) {
      setQuizScore((s) => s + 1);
    }
    if (quizQuestionIdx < activeItem.quiz.length - 1) {
      setQuizQuestionIdx((p) => p + 1);
      setQuizSelected(null);
    } else {
      setShowQuizScore(true);
    }
  };

  // Activity Logic
  const toggleActivity = (idx: number) => {
    if (!activeItem) return;
    setCompletedActivities((prev) => {
      const current = prev[activeItem.id] || [];
      const isCompleted = current.includes(idx);
      const updated = isCompleted ? current.filter((i) => i !== idx) : [...current, idx];
      return { ...prev, [activeItem.id]: updated };
    });
  };

  return (
    <div className="flex h-[calc(100vh-120px)] gap-6 overflow-hidden">
      {/* History Sidebar */}
      <div className="hidden md:flex flex-col w-64 bg-white border border-ink/10 rounded-2xl overflow-hidden flex-shrink-0 h-full">
        <div className="p-4 bg-surface border-b border-ink/10">
          <h3 className="font-bold text-ink font-display flex items-center gap-2">
            <History size={16} /> Study History
          </h3>
        </div>
        <div className="flex-1 overflow-y-auto p-2 space-y-2">
          {aiHistory.map((item) => (
            <div
              key={item.id}
              onClick={() => {
                setActiveItem(item);
                setQuizQuestionIdx(0);
                setQuizScore(0);
                setShowQuizScore(false);
                setQuizUserAnswers([]);
                setQuizAiExplanations(null);
                setLoadingQuizExplanations(false);
              }}
              className={`p-3 rounded-lg cursor-pointer group transition-colors flex justify-between items-center ${activeItem?.id === item.id ? "bg-violet-500 text-white" : "hover:bg-surface text-ink"}`}
            >
              <div className="min-w-0">
                <p className="text-sm font-bold truncate">{item.title}</p>
                <p
                  className={`text-xs ${activeItem?.id === item.id ? "text-white/60" : "text-ink/60"}`}
                >
                  {new Date(item.timestamp).toLocaleDateString()}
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
      <div className="flex-1 flex flex-col min-w-0 bg-amber-50/50 rounded-3xl border border-amber-200/50 overflow-hidden">
        {!activeItem ? (
          <div className="flex items-center justify-center h-full text-ink/40 font-display">
            Select a topic from history or generate a new one.
          </div>
        ) : (
          <>
            {/* Navigation Tabs */}
            <div className="bg-white border-b border-ink/10 px-6 py-4 flex items-center gap-4 overflow-x-auto">
              <button
                onClick={() => setViewMode("CARDS")}
                className={`flex items-center gap-2 px-4 py-2 rounded-full font-bold transition-all whitespace-nowrap ${viewMode === "CARDS" ? "bg-emerald-500 text-white shadow-md" : "text-ink/60 hover:bg-surface"}`}
              >
                <RotateCw size={18} /> Flashcards
              </button>
              <button
                onClick={() => setViewMode("MINDMAP")}
                className={`flex items-center gap-2 px-4 py-2 rounded-full font-bold transition-all whitespace-nowrap ${viewMode === "MINDMAP" ? "bg-violet-500 text-white shadow-md" : "text-ink/60 hover:bg-surface"}`}
              >
                <BrainCircuit size={18} /> Mind Map
              </button>
              <button
                onClick={() => setViewMode("TEST")}
                className={`flex items-center gap-2 px-4 py-2 rounded-full font-bold transition-all whitespace-nowrap ${viewMode === "TEST" ? "bg-amber-500 text-white shadow-md" : "text-ink/60 hover:bg-surface"}`}
              >
                <CheckSquare size={18} /> Test
              </button>
              <button
                onClick={() => setViewMode("ACTIVITIES")}
                className={`flex items-center gap-2 px-4 py-2 rounded-full font-bold transition-all whitespace-nowrap ${viewMode === "ACTIVITIES" ? "bg-rose-500 text-white shadow-md" : "text-ink/60 hover:bg-surface"}`}
              >
                <ActivityIcon size={18} /> Activities
              </button>
              <button
                onClick={() => setViewMode("SUMMARY")}
                className={`flex items-center gap-2 px-4 py-2 rounded-full font-bold transition-all whitespace-nowrap ${viewMode === "SUMMARY" ? "bg-teal-500 text-white shadow-md" : "text-ink/60 hover:bg-surface"}`}
              >
                <FileText size={18} /> Summary
              </button>
            </div>

            {/* View Content */}
            <div className="flex-1 overflow-y-auto p-6 md:p-8">
              {/* 1. FLASHCARDS */}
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
                      <div className="absolute w-full h-full backface-hidden rotate-y-180 bg-emerald-600 rounded-3xl shadow-xl flex flex-col items-center justify-center p-8 text-center text-white">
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
                        handlePrevCard();
                      }}
                      className="p-4 rounded-full bg-white shadow-md border border-ink/10 hover:scale-105 transition-all text-ink"
                    >
                      <ChevronLeft size={24} />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleNextCard();
                      }}
                      className="p-4 rounded-full bg-primary shadow-lg shadow-blue-900/20 hover:scale-105 transition-all text-white"
                    >
                      <ChevronRight size={24} />
                    </button>
                  </div>
                </div>
              )}

              {/* 2. MIND MAP */}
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

              {/* 3. TEST / QUIZ */}
              {viewMode === "TEST" && (
                <div
                  className={`max-w-2xl mx-auto w-full ${showQuizScore ? "space-y-8" : "h-full flex items-center"}`}
                >
                  {!activeItem.quiz || activeItem.quiz.length === 0 ? (
                    <div className="text-center w-full">
                      <p>No quiz generated for this topic.</p>
                    </div>
                  ) : showQuizScore ? (
                    <>
                      <div className="bg-white rounded-2xl shadow-lg border border-ink/20 p-12 text-center space-y-6 w-full">
                        <h2 className="text-2xl font-bold text-ink">Test Complete!</h2>
                        <div className="text-6xl font-black text-primary font-display">
                          {quizScore} / {activeItem.quiz.length}
                        </div>
                        <button
                          onClick={() => {
                            setShowQuizScore(false);
                            setQuizScore(0);
                            setQuizQuestionIdx(0);
                            setQuizUserAnswers([]);
                            setQuizAiExplanations(null);
                            setLoadingQuizExplanations(false);
                          }}
                          className="px-6 py-3 bg-primary text-white rounded-xl font-bold"
                        >
                          Retry
                        </button>
                      </div>
                      <div className="bg-white rounded-2xl shadow-lg border border-ink/20 overflow-hidden w-full">
                        <div className="bg-ink/5 border-b border-ink/10 px-6 py-4">
                          <h3 className="text-xl font-extrabold text-ink font-display">
                            Review your answers
                          </h3>
                        </div>
                        {loadingQuizExplanations ? (
                          <div className="p-8 flex items-center justify-center gap-3 text-ink/70">
                            <Loader2 className="w-6 h-6 animate-spin" />
                            <span>Getting brief explanations for each answer...</span>
                          </div>
                        ) : (
                          <div className="divide-y divide-ink/10">
                            {activeItem.quiz.map((q, i) => {
                              const chosen = quizUserAnswers[i] ?? null;
                              const isCorrect = chosen === q.correctAnswer;
                              const explanation =
                                quizAiExplanations?.[i] ??
                                q.explanation ??
                                "Review the material for this topic.";
                              return (
                                <div key={i} className="p-6 text-left">
                                  <div className="flex items-start gap-3 mb-2">
                                    {isCorrect ? (
                                      <CheckCircle className="w-6 h-6 text-green-600 flex-shrink-0 mt-0.5" />
                                    ) : (
                                      <XCircle className="w-6 h-6 text-red-600 flex-shrink-0 mt-0.5" />
                                    )}
                                    <div className="min-w-0 flex-1">
                                      <p className="font-bold text-ink mb-1">
                                        Question {i + 1}: {q.question}
                                      </p>
                                      <p className="text-ink/80 text-sm">
                                        Correct answer: {q.options[q.correctAnswer]}
                                      </p>
                                      {chosen !== null && !isCorrect && (
                                        <p className="text-red-600/90 text-sm mt-0.5">
                                          Your answer: {q.options[chosen]}
                                        </p>
                                      )}
                                      <p className="text-ink/70 text-sm mt-2">{explanation}</p>
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </>
                  ) : (
                    <div className="bg-white rounded-2xl shadow-lg border border-ink/20 overflow-hidden w-full">
                      <div className="bg-primary p-6 text-white flex justify-between">
                        <span className="font-bold">
                          Question {quizQuestionIdx + 1}/{activeItem.quiz.length}
                        </span>
                        <span>Score: {quizScore}</span>
                      </div>
                      <div className="p-8">
                        <h3 className="text-xl font-bold mb-6">
                          {activeItem.quiz[quizQuestionIdx].question}
                        </h3>
                        <div className="space-y-3">
                          {activeItem.quiz[quizQuestionIdx].options.map((opt, i) => (
                            <button
                              key={i}
                              onClick={() => setQuizSelected(i)}
                              className={`w-full text-left p-4 rounded-xl border-2 font-medium ${quizSelected === i ? "border-primary bg-primary/5" : "border-transparent bg-surface"}`}
                            >
                              {opt}
                            </button>
                          ))}
                        </div>
                        <div className="mt-8 flex justify-end">
                          <button
                            onClick={handleQuizNext}
                            disabled={quizSelected === null}
                            className="px-8 py-3 bg-primary text-white rounded-xl font-bold disabled:opacity-50"
                          >
                            Next
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* 4. ACTIVITIES */}
              {viewMode === "ACTIVITIES" && (
                <div className="grid md:grid-cols-2 gap-8">
                  {activeItem.activities.map((act, idx) => {
                    const isCompleted = (completedActivities[activeItem.id] || []).includes(idx);

                    return (
                      <div
                        key={idx}
                        className={`bg-white rounded-3xl shadow-xl border-b-8 overflow-hidden transition-all ${isCompleted ? "border-yellow-400" : "border-primary"}`}
                      >
                        <div className={`p-6 ${idx % 2 === 0 ? "bg-[#ffedd5]" : "bg-[#e0f2fe]"}`}>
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
                            <button
                              onClick={() => toggleActivity(idx)}
                              className={`px-6 py-2 rounded-full font-bold font-display transition-all flex items-center gap-2 shadow-sm transform active:scale-95 ${
                                isCompleted
                                  ? "bg-yellow-400 text-ink hover:bg-yellow-500"
                                  : "bg-primary text-white hover:bg-primary-hover"
                              }`}
                            >
                              {isCompleted ? (
                                <>
                                  {" "}
                                  <Star size={18} className="fill-ink text-ink" /> Great Job!{" "}
                                </>
                              ) : (
                                <>
                                  {" "}
                                  <Star size={18} className="fill-transparent" /> I did it!{" "}
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* 5. SUMMARY */}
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

export default StudyTools;
