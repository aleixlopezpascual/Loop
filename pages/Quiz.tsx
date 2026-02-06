import React, { useContext, useEffect, useState } from "react";
import { AppContext } from "../App";
import { Navigate, useNavigate } from "react-router-dom";
import { ArrowLeft, CheckCircle, XCircle, RefreshCcw, Loader2 } from "lucide-react";
import { explainQuizResults } from "../services/geminiService";

const Quiz: React.FC = () => {
  const { state } = useContext(AppContext);
  const { currentResult } = state;
  const navigate = useNavigate();
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [showScore, setShowScore] = useState(false);
  const [userAnswers, setUserAnswers] = useState<(number | null)[]>([]);
  const [aiExplanations, setAiExplanations] = useState<string[] | null>(null);
  const [loadingExplanations, setLoadingExplanations] = useState(false);

  // Fetch AI explanations when quiz is completed (Gemini 3) — must run before any early return
  useEffect(() => {
    if (
      !showScore ||
      !currentResult?.quiz?.length ||
      userAnswers.length !== currentResult.quiz.length
    )
      return;
    setLoadingExplanations(true);
    explainQuizResults(currentResult.quiz, userAnswers)
      .then(setAiExplanations)
      .catch(() => setAiExplanations([]))
      .finally(() => setLoadingExplanations(false));
  }, [showScore, currentResult?.quiz, userAnswers.length]);

  if (!currentResult) {
    return <Navigate to="/generator" replace />;
  }

  // Fallback if no quiz exists (e.g. older generation or child mode)
  if (!currentResult.quiz || currentResult.quiz.length === 0) {
    return (
      <div className="text-center py-20">
        <h2 className="text-2xl font-bold text-[#3e2723]">No Quiz Generated</h2>
        <p className="text-[#3e2723]/60 mb-6">Quizzes are available for Teenagers and Adults.</p>
        <button onClick={() => navigate("/results")} className="text-[#001d3d] underline">
          Back to Results
        </button>
      </div>
    );
  }

  const handleOptionClick = (optionIdx: number) => {
    setSelectedOption(optionIdx);
  };

  const handleNext = () => {
    setUserAnswers((prev) => [...prev, selectedOption]);
    if (selectedOption === currentResult.quiz![currentQuestion].correctAnswer) {
      setScore(score + 1);
    }

    const nextQuestion = currentQuestion + 1;
    if (nextQuestion < currentResult.quiz!.length) {
      setCurrentQuestion(nextQuestion);
      setSelectedOption(null);
    } else {
      setShowScore(true);
    }
  };

  const resetQuiz = () => {
    setScore(0);
    setCurrentQuestion(0);
    setShowScore(false);
    setSelectedOption(null);
    setUserAnswers([]);
    setAiExplanations(null);
    setLoadingExplanations(false);
  };

  return (
    <div className="max-w-2xl mx-auto py-8">
      {/* Header */}
      <div className="flex items-center gap-4 mb-8">
        <button
          onClick={() => navigate("/results")}
          className="p-2 hover:bg-white/50 rounded-full transition-colors text-[#3e2723]"
        >
          <ArrowLeft size={24} />
        </button>
        <h1 className="text-3xl font-extrabold text-[#3e2723] font-display">Exam Prep Mode</h1>
      </div>

      {showScore ? (
        <>
          {/* Score View */}
          <div className="bg-white rounded-2xl shadow-lg border border-[#3e2723]/20 p-8 text-center space-y-6">
            <h2 className="text-2xl font-bold text-[#3e2723]">Quiz Complete!</h2>
            <div className="text-6xl font-black text-[#001d3d] font-display">
              {score} / {currentResult.quiz.length}
            </div>
            <p className="text-lg text-[#3e2723]/80">
              {score === currentResult.quiz.length
                ? "Perfect score! You're ready."
                : "Keep practicing!"}
            </p>
            <div className="flex justify-center gap-4">
              <button
                onClick={resetQuiz}
                className="px-6 py-3 bg-[#001d3d] text-white rounded-xl font-bold hover:bg-[#002855] transition-colors flex items-center gap-2"
              >
                <RefreshCcw size={20} /> Retry
              </button>
              <button
                onClick={() => navigate("/results")}
                className="px-6 py-3 bg-white border border-[#3e2723]/20 text-[#3e2723] rounded-xl font-bold hover:bg-slate-50 transition-colors"
              >
                Back to Study
              </button>
            </div>
          </div>

          {/* Review your answers — explanations from Gemini */}
          <div className="mt-8 bg-white rounded-2xl shadow-lg border border-[#3e2723]/20 overflow-hidden">
            <div className="bg-[#3e2723]/5 border-b border-[#3e2723]/10 px-6 py-4">
              <h3 className="text-xl font-extrabold text-[#3e2723] font-display">
                Review your answers
              </h3>
            </div>
            {loadingExplanations ? (
              <div className="p-8 flex items-center justify-center gap-3 text-[#3e2723]/70">
                <Loader2 className="w-6 h-6 animate-spin" />
                <span>Getting brief explanations for each answer...</span>
              </div>
            ) : (
              <div className="divide-y divide-[#3e2723]/10">
                {currentResult.quiz!.map((q, i) => {
                  const chosen = userAnswers[i] ?? null;
                  const isCorrect = chosen === q.correctAnswer;
                  const explanation =
                    aiExplanations?.[i] ?? q.explanation ?? "Review the material for this topic.";
                  return (
                    <div key={i} className="p-6 text-left">
                      <div className="flex items-start gap-3 mb-2">
                        {isCorrect ? (
                          <CheckCircle className="w-6 h-6 text-green-600 flex-shrink-0 mt-0.5" />
                        ) : (
                          <XCircle className="w-6 h-6 text-red-600 flex-shrink-0 mt-0.5" />
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="font-bold text-[#3e2723] mb-1">
                            Question {i + 1}: {q.question}
                          </p>
                          <p className="text-[#3e2723]/80 text-sm">
                            Correct answer: {q.options[q.correctAnswer]}
                          </p>
                          {chosen !== null && !isCorrect && (
                            <p className="text-red-600/90 text-sm mt-0.5">
                              Your answer: {q.options[chosen]}
                            </p>
                          )}
                          <p className="text-[#3e2723]/70 text-sm mt-2">{explanation}</p>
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
        // Question View
        <div className="bg-white rounded-2xl shadow-lg border border-[#3e2723]/20 overflow-hidden">
          <div className="bg-[#001d3d] p-6 text-white">
            <div className="flex justify-between items-center mb-4">
              <span className="font-bold opacity-70 uppercase tracking-wide text-xs">
                Question {currentQuestion + 1}/{currentResult.quiz.length}
              </span>
              <span className="font-bold bg-white/20 px-2 py-1 rounded-md text-xs">
                History / Science
              </span>
            </div>
            <h2 className="text-xl md:text-2xl font-bold font-display leading-tight">
              {currentResult.quiz[currentQuestion].question}
            </h2>
          </div>

          <div className="p-6 space-y-3">
            {currentResult.quiz[currentQuestion].options.map((option, idx) => (
              <button
                key={idx}
                onClick={() => handleOptionClick(idx)}
                className={`w-full text-left p-4 rounded-xl border-2 transition-all font-medium ${
                  selectedOption === idx
                    ? "border-[#001d3d] bg-[#001d3d]/5 text-[#001d3d]"
                    : "border-transparent bg-slate-50 text-[#3e2723] hover:bg-slate-100"
                }`}
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`w-6 h-6 rounded-full border-2 flex items-center justify-center ${
                      selectedOption === idx ? "border-[#001d3d]" : "border-[#3e2723]/30"
                    }`}
                  >
                    {selectedOption === idx && (
                      <div className="w-3 h-3 bg-[#001d3d] rounded-full"></div>
                    )}
                  </div>
                  {option}
                </div>
              </button>
            ))}
          </div>

          <div className="p-6 border-t border-[#3e2723]/10 flex justify-end">
            <button
              onClick={handleNext}
              disabled={selectedOption === null}
              className={`px-8 py-3 rounded-xl font-bold font-display transition-all ${
                selectedOption === null
                  ? "bg-slate-200 text-slate-400 cursor-not-allowed"
                  : "bg-[#001d3d] text-white hover:bg-[#002855]"
              }`}
            >
              {currentQuestion + 1 === currentResult.quiz.length ? "Finish Quiz" : "Next Question"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default Quiz;
