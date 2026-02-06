import React, { useContext, useState } from "react";
import { AppContext } from "../App";
import { Link, Navigate, useNavigate } from "react-router-dom";
import {
  Zap,
  Calendar,
  Activity as ActivityIcon,
  ArrowRight,
  PlusCircle,
  Volume2,
  Download,
  GraduationCap,
  Presentation as PresentationIcon,
  Languages,
  Share2,
  WifiOff,
  Loader2,
  BrainCircuit,
  CheckSquare,
  Link as LinkIcon,
} from "lucide-react";
import { translateStudyMaterial } from "../services/geminiService";

const Results: React.FC = () => {
  const { state, setResult } = useContext(AppContext);
  const { currentResult, userProfile } = state;
  const navigate = useNavigate();
  const [isTranslating, setIsTranslating] = useState(false);
  const [showTranslateMenu, setShowTranslateMenu] = useState(false);
  const [showShareToast, setShowShareToast] = useState(false);
  const [showSaveToast, setShowSaveToast] = useState(false);
  const [showTranslateToast, setShowTranslateToast] = useState(false);

  // List of available languages for translation
  const LANGUAGES = [
    "English",
    "Spanish",
    "French",
    "German",
    "Italian",
    "Portuguese",
    "Mandarin",
    "Japanese",
    "Korean",
    "Hindi",
    "Arabic",
    "Russian",
    "Turkish",
    "Dutch",
  ];

  if (!currentResult) {
    return <Navigate to="/generator" replace />;
  }

  // Age Checks
  const isChild = userProfile.age <= 10;
  const isTeenOrOlder = userProfile.age >= 15;
  const isYoungAdult = userProfile.age >= 18;

  const handleCreateNew = () => {
    navigate("/generator");
  };

  const handleReadAloud = () => {
    if ("speechSynthesis" in window) {
      const utterance = new SpeechSynthesisUtterance(
        `${currentResult.title}. ${currentResult.summary}`
      );
      utterance.rate = 0.9;
      utterance.pitch = isChild ? 1.1 : 1.0;
      window.speechSynthesis.speak(utterance);
    } else {
      alert("Sorry, your browser doesn't support reading aloud.");
    }
  };

  const handleExport = () => {
    const element = document.createElement("a");
    const file = new Blob([JSON.stringify(currentResult, null, 2)], { type: "text/plain" });
    element.href = URL.createObjectURL(file);
    element.download = `${currentResult.title.replace(/\s+/g, "_")}_StudyGuide.txt`;
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
  };

  const handleTranslation = async (lang: string) => {
    setShowTranslateMenu(false);
    if (isTranslating) return;
    setIsTranslating(true);
    try {
      const translated = await translateStudyMaterial(currentResult, lang);
      setResult(translated);
      setShowTranslateToast(true);
      setTimeout(() => setShowTranslateToast(false), 3000);
    } catch (e) {
      alert(e instanceof Error ? e.message : "Translation failed. Please try again.");
    } finally {
      setIsTranslating(false);
    }
  };

  const handleShare = () => {
    // Simulating sharing a link
    navigator.clipboard.writeText(`https://leko.app/share/${Date.now()}`);
    setShowShareToast(true);
    setTimeout(() => setShowShareToast(false), 3000);
  };

  const handleSaveOffline = () => {
    // Simulating saving to local storage for offline use
    localStorage.setItem(`leko_offline_${Date.now()}`, JSON.stringify(currentResult));
    setShowSaveToast(true);
    setTimeout(() => setShowSaveToast(false), 3000);
  };

  return (
    <div className="space-y-8 animate-fade-in pb-12 relative">
      {/* Toast Notifications - Mobile Optimized Position */}
      <div className="fixed top-24 left-1/2 -translate-x-1/2 md:top-4 md:right-4 md:left-auto md:translate-x-0 z-[100] flex flex-col gap-2 w-max max-w-[90vw] pointer-events-none">
        {showShareToast && (
          <div className="bg-[#001d3d] text-white px-6 py-3 rounded-xl shadow-xl animate-fade-in flex items-center gap-2 pointer-events-auto">
            <LinkIcon size={18} /> Link copied! Share it with friends.
          </div>
        )}
        {showSaveToast && (
          <div className="bg-green-600 text-white px-6 py-3 rounded-xl shadow-xl animate-fade-in flex items-center gap-2 pointer-events-auto">
            <WifiOff size={18} /> Saved for offline mode!
          </div>
        )}
        {showTranslateToast && (
          <div className="bg-blue-600 text-white px-6 py-3 rounded-xl shadow-xl animate-fade-in flex items-center gap-2 pointer-events-auto">
            <Languages size={18} /> Translated successfully!
          </div>
        )}
      </div>

      {/* Header */}
      <div className="bg-white/60 backdrop-blur-sm rounded-2xl p-8 shadow-sm border border-[#3e2723]/20 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-[#001d3d]/5 rounded-full -mr-16 -mt-16 pointer-events-none"></div>
        <div className="relative z-10">
          <div className="flex flex-col md:flex-row justify-between items-start gap-4 mb-4">
            <h1 className="text-3xl md:text-5xl font-extrabold text-[#3e2723] font-display leading-tight">
              {currentResult.title}
            </h1>

            <div className="flex flex-wrap gap-2">
              {/* Translate Button Group */}
              <div className="relative">
                <button
                  onClick={() => setShowTranslateMenu(!showTranslateMenu)}
                  className="flex items-center gap-2 px-3 py-2 bg-white text-[#3e2723] rounded-lg font-bold border border-[#3e2723]/20 hover:bg-[#3e2723]/5 transition-colors"
                >
                  {isTranslating ? (
                    <Loader2 size={20} className="animate-spin" />
                  ) : (
                    <Languages size={20} />
                  )}
                  <span className="hidden sm:inline">Translate</span>
                </button>

                {showTranslateMenu && (
                  <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 bg-white rounded-2xl shadow-2xl border border-[#3e2723]/10 z-50 overflow-hidden animate-fade-in md:absolute md:top-full md:left-auto md:right-0 md:translate-x-0 md:translate-y-0 md:w-56 md:rounded-xl md:shadow-xl md:mt-2 max-h-[60vh] md:max-h-96 flex flex-col">
                    <div className="md:hidden bg-[#f0f2f5] py-3 text-center border-b border-[#3e2723]/10 flex-shrink-0">
                      <span className="font-bold text-[#3e2723] text-sm">Translate to...</span>
                    </div>
                    <div className="overflow-y-auto">
                      {LANGUAGES.map((lang) => (
                        <button
                          key={lang}
                          onClick={() => handleTranslation(lang)}
                          className="block w-full text-center md:text-left px-4 py-3 hover:bg-[#f0f9ff] text-[#3e2723] border-b border-[#3e2723]/5 font-medium last:border-0"
                        >
                          {lang}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Backdrop to close menu */}
                {showTranslateMenu && (
                  <div
                    className="fixed inset-0 z-40 bg-black/20 backdrop-blur-sm md:bg-transparent md:backdrop-blur-none"
                    onClick={() => setShowTranslateMenu(false)}
                  ></div>
                )}
              </div>

              {/* Collaboration / Share */}
              <button
                onClick={handleShare}
                className="flex items-center gap-2 px-3 py-2 bg-white text-[#3e2723] rounded-lg font-bold border border-[#3e2723]/20 hover:bg-[#3e2723]/5 transition-colors"
                title="Share"
              >
                <Share2 size={20} />
                <span className="inline md:hidden lg:inline">Share</span>
              </button>

              {/* Offline Save */}
              <button
                onClick={handleSaveOffline}
                className="flex items-center gap-2 px-3 py-2 bg-white text-[#3e2723] rounded-lg font-bold border border-[#3e2723]/20 hover:bg-[#3e2723]/5 transition-colors"
                title="Save for Offline"
              >
                <WifiOff size={20} />
                <span className="inline md:hidden lg:inline">Offline</span>
              </button>

              {/* Child Feature: Read Aloud */}
              {isChild && (
                <button
                  onClick={handleReadAloud}
                  className="flex items-center gap-2 px-4 py-2 bg-[#fbbf24] text-[#3e2723] rounded-lg font-bold hover:bg-[#f59e0b] transition-colors shadow-sm"
                >
                  <Volume2 size={20} /> Read!
                </button>
              )}

              {/* YA Feature: Export */}
              {isYoungAdult && (
                <button
                  onClick={handleExport}
                  className="flex items-center gap-2 px-4 py-2 bg-white text-[#3e2723] rounded-lg font-bold border border-[#3e2723]/20 hover:bg-[#3e2723]/5 transition-colors"
                >
                  <Download size={20} /> Export
                </button>
              )}

              <button
                onClick={handleCreateNew}
                className="hidden md:flex items-center gap-2 px-4 py-2 bg-[#001d3d]/10 text-[#001d3d] rounded-lg font-bold hover:bg-[#001d3d]/20 transition-colors"
              >
                <PlusCircle size={20} /> New
              </button>
            </div>
          </div>

          <div className="prose prose-lg text-[#3e2723] max-w-none font-sans md:font-display">
            <p className={isChild ? "text-xl leading-relaxed" : ""}>{currentResult.summary}</p>
          </div>
        </div>
      </div>

      {/* Quick Links / Tools - Updated to link to Study Tools Hub */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {/* FLASHCARDS */}
        <div
          onClick={() => navigate("/toolkit", { state: { tab: "CARDS" } })}
          className="flex items-center gap-3 p-4 bg-white/60 backdrop-blur-sm rounded-xl shadow-sm border border-[#3e2723]/20 hover:border-[#001d3d] hover:shadow-md transition-all group cursor-pointer"
        >
          <div className="p-2 bg-[#001d3d]/10 text-[#001d3d] rounded-lg group-hover:scale-110 transition-transform">
            <Zap size={20} />
          </div>
          <span className="font-bold text-[#3e2723] font-display">Flashcards</span>
        </div>

        {/* MIND MAP - Added Option */}
        <div
          onClick={() => navigate("/toolkit", { state: { tab: "MINDMAP" } })}
          className="flex items-center gap-3 p-4 bg-white/60 backdrop-blur-sm rounded-xl shadow-sm border border-[#3e2723]/20 hover:border-[#001d3d] hover:shadow-md transition-all group cursor-pointer"
        >
          <div className="p-2 bg-[#001d3d]/10 text-[#001d3d] rounded-lg group-hover:scale-110 transition-transform">
            <BrainCircuit size={20} />
          </div>
          <span className="font-bold text-[#3e2723] font-display">Mind Map</span>
        </div>

        {/* TEST / QUIZ - Added Option */}
        <div
          onClick={() => navigate("/toolkit", { state: { tab: "TEST" } })}
          className="flex items-center gap-3 p-4 bg-white/60 backdrop-blur-sm rounded-xl shadow-sm border border-[#3e2723]/20 hover:border-[#001d3d] hover:shadow-md transition-all group cursor-pointer"
        >
          <div className="p-2 bg-[#001d3d]/10 text-[#001d3d] rounded-lg group-hover:scale-110 transition-transform">
            <CheckSquare size={20} />
          </div>
          <span className="font-bold text-[#3e2723] font-display">Take Test</span>
        </div>

        {/* ACTIVITIES */}
        <div
          onClick={() => navigate("/toolkit", { state: { tab: "ACTIVITIES" } })}
          className="flex items-center gap-3 p-4 bg-white/60 backdrop-blur-sm rounded-xl shadow-sm border border-[#3e2723]/20 hover:border-[#001d3d] hover:shadow-md transition-all group cursor-pointer"
        >
          <div className="p-2 bg-[#001d3d]/10 text-[#001d3d] rounded-lg group-hover:scale-110 transition-transform">
            <ActivityIcon size={20} />
          </div>
          <span className="font-bold text-[#3e2723] font-display">Activities</span>
        </div>
      </div>

      {/* Teen Feature: Presentation Mode Button */}
      {isTeenOrOlder && (
        <div
          onClick={() => navigate("/presentation")}
          className="bg-[#001d3d] text-white p-4 rounded-xl flex items-center justify-center gap-3 cursor-pointer hover:bg-[#002855] transition-colors shadow-md"
        >
          <PresentationIcon size={24} />
          <span className="font-bold font-display text-lg">View as Presentation</span>
        </div>
      )}

      {/* Outline Section */}
      {isChild ? (
        // VISUAL GRID FOR KIDS (Ages 5-10)
        <div className="space-y-6">
          <h2 className="text-3xl font-extrabold text-[#3e2723] font-display text-center md:text-left">
            Your Picture Notes 📸
          </h2>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {currentResult.outline.map((section, idx) => (
              <div
                key={idx}
                className="bg-white rounded-3xl overflow-hidden shadow-lg border-b-8 border-[#001d3d] transform hover:-translate-y-2 transition-all duration-300"
              >
                {/* Generated Image Placeholder */}
                <div className="h-48 bg-slate-200 relative overflow-hidden">
                  <img
                    src={`https://image.pollinations.ai/prompt/${encodeURIComponent(section.visualKeyword || section.point)} cartoon style?width=400&height=300&nologo=true`}
                    alt={section.point}
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent"></div>
                  <div className="absolute bottom-4 left-4 right-4">
                    <span className="bg-[#001d3d] text-white px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider">
                      Part {idx + 1}
                    </span>
                  </div>
                </div>

                <div className="p-6 space-y-3">
                  <h3 className="text-2xl font-black text-[#3e2723] font-display leading-tight">
                    {section.point}
                  </h3>
                  <div className="space-y-2">
                    {section.subpoints.map((sub, sIdx) => (
                      <p
                        key={sIdx}
                        className="text-[#3e2723]/80 font-display font-medium text-lg leading-snug"
                      >
                        {sub}
                      </p>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        // STANDARD LIST VIEW FOR TEENS/ADULTS (11+)
        <div className="bg-white/60 backdrop-blur-sm rounded-2xl shadow-sm border border-[#3e2723]/20 overflow-hidden">
          <div className="bg-[#3e2723]/5 border-b border-[#3e2723]/10 p-6 flex justify-between items-center">
            <h2 className="text-xl font-extrabold text-[#3e2723] font-display">Study Outline</h2>
            <span className="text-sm font-bold text-[#3e2723]/60 uppercase tracking-wider">
              {isYoungAdult ? "Professional Mode" : "Student Mode"}
            </span>
          </div>
          <div className="p-6 md:p-8 space-y-8">
            {currentResult.outline.map((section, idx) => (
              <div key={idx} className="relative pl-8 border-l-2 border-[#001d3d]/20">
                <div className="absolute -left-[9px] top-0 w-4 h-4 rounded-full bg-[#f0f9ff] border-2 border-[#001d3d]"></div>
                <h3 className="text-xl font-bold text-[#3e2723] mb-3 font-display">
                  {section.point}
                </h3>
                <ul className="space-y-2">
                  {section.subpoints.map((sub, sIdx) => (
                    <li
                      key={sIdx}
                      className="text-[#3e2723] leading-relaxed flex items-start gap-2 font-sans"
                    >
                      <span className="mt-2 w-1.5 h-1.5 rounded-full bg-[#3e2723]/60 flex-shrink-0"></span>
                      <span>{sub}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Button to explore activities if not already clicked */}
      <div className="bg-[#001d3d] rounded-2xl p-8 flex flex-col md:flex-row items-center justify-between gap-6 text-white">
        <div>
          <h3 className="text-2xl font-bold font-display">Go deeper with your Toolkit</h3>
          <p className="opacity-90 font-display">
            Access all your flashcards, mind maps, and tests in one place.
          </p>
        </div>
        <button
          onClick={() => navigate("/toolkit")}
          className="bg-white text-[#001d3d] px-8 py-3 rounded-full font-bold font-display hover:bg-gray-100 transition-colors flex items-center gap-2"
        >
          Open Toolkit <ArrowRight size={20} />
        </button>
      </div>
    </div>
  );
};

export default Results;
