import React from "react";
import { useNavigate, Navigate } from "react-router-dom";
import {
  ArrowRight,
  BookOpen,
  Mic,
  LayoutGrid,
  BarChart3,
  Users,
  GraduationCap,
  Heart,
  LogIn,
} from "lucide-react";
import { useAuth } from "../hooks/useAuth";
import Pet from "../components/Pet";
import lekoHero from "../assets/leko-hero.png";

const Home: React.FC = () => {
  const navigate = useNavigate();
  const { user, role } = useAuth();

  if (user && role === "TEACHER") return <Navigate to="/teacher" replace />;
  if (user && role === "STUDENT") return <Navigate to="/student" replace />;
  if (user && role === "PARENT") return <Navigate to="/parent" replace />;

  const handleGoToAuth = (signUp = false) => {
    navigate(signUp ? "/auth?signup=1" : "/auth");
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] md:min-h-screen">
      {/* Hero */}
      <section className="py-12 md:py-16 -m-4 md:-m-8 px-6 md:px-12 flex flex-col items-center justify-center text-center">
        <div className="max-w-4xl mx-auto flex flex-col items-center gap-8">
          <div className="flex flex-col sm:flex-row items-center gap-6 sm:gap-8">
            <div className="flex-shrink-0">
              <Pet size="md" />
            </div>
            <img
              src={lekoHero}
              alt="Leko study app showing missions and study tools"
              className="max-w-[200px] sm:max-w-[280px] rounded-2xl shadow-lg border border-[#3e2723]/10 object-cover hidden sm:block"
            />
          </div>
          <div className="space-y-4">
            <h1 className="text-4xl sm:text-5xl md:text-6xl font-extrabold text-[#3e2723] leading-tight font-display">
              Study <span className="text-[#001d3d]">smarter</span>, not harder
            </h1>
            <p className="text-lg md:text-xl text-[#3e2723]/90 leading-relaxed font-medium font-display max-w-2xl mx-auto">
              AI-powered study plans that adapt to every student. Missions, Toolkit, and a voice and
              text tutor—for teachers, students, and parents.
            </p>
          </div>
          <button
            onClick={() => handleGoToAuth(false)}
            className="inline-flex items-center gap-2 bg-[#001d3d] hover:bg-[#000814] text-white font-bold py-4 px-8 rounded-full text-lg shadow-lg hover:shadow-xl transition-all transform hover:-translate-y-1 font-display"
            aria-label="Get started with Leko"
          >
            Get started <ArrowRight size={20} />
          </button>
        </div>
      </section>

      {/* What Leko offers */}
      <section className="py-12 md:py-16 -m-4 md:-m-8 px-4 md:px-8 bg-[#f0f2f5]">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-[#3e2723] font-display text-center mb-10">
            What Leko offers
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
            <div className="bg-white rounded-2xl border border-[#3e2723]/10 p-6 shadow-sm flex flex-col gap-3">
              <div className="w-12 h-12 rounded-xl bg-[#001d3d]/10 flex items-center justify-center">
                <BookOpen className="w-6 h-6 text-[#001d3d]" aria-hidden />
              </div>
              <h3 className="font-bold text-[#3e2723] font-display text-lg">AI study plans</h3>
              <p className="text-sm text-[#3e2723]/80">
                Turn notes, links, and videos into grade-adapted outlines, flashcards, and quizzes.
              </p>
            </div>
            <div className="bg-white rounded-2xl border border-[#3e2723]/10 p-6 shadow-sm flex flex-col gap-3">
              <div className="w-12 h-12 rounded-xl bg-[#001d3d]/10 flex items-center justify-center">
                <Mic className="w-6 h-6 text-[#001d3d]" aria-hidden />
              </div>
              <h3 className="font-bold text-[#3e2723] font-display text-lg">Ask Leko</h3>
              <p className="text-sm text-[#3e2723]/80">
                Voice and text tutor that uses your mission content—ask out loud or type.
              </p>
            </div>
            <div className="bg-white rounded-2xl border border-[#3e2723]/10 p-6 shadow-sm flex flex-col gap-3">
              <div className="w-12 h-12 rounded-xl bg-[#001d3d]/10 flex items-center justify-center">
                <LayoutGrid className="w-6 h-6 text-[#001d3d]" aria-hidden />
              </div>
              <h3 className="font-bold text-[#3e2723] font-display text-lg">Toolkit</h3>
              <p className="text-sm text-[#3e2723]/80">
                Flashcards, mind maps, quizzes with explanations, and activities—all in one place.
              </p>
            </div>
            <div className="bg-white rounded-2xl border border-[#3e2723]/10 p-6 shadow-sm flex flex-col gap-3">
              <div className="w-12 h-12 rounded-xl bg-[#001d3d]/10 flex items-center justify-center">
                <BarChart3 className="w-6 h-6 text-[#001d3d]" aria-hidden />
              </div>
              <h3 className="font-bold text-[#3e2723] font-display text-lg">Reports & insights</h3>
              <p className="text-sm text-[#3e2723]/80">
                Teachers and parents get AI-powered insights and intervention suggestions.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* For Teachers / Students / Parents */}
      <section className="py-12 md:py-16 -m-4 md:-m-8 px-4 md:px-8">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-[#3e2723] font-display text-center mb-10">
            Built for everyone in the learning journey
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-8">
            <div className="rounded-2xl border border-[#3e2723]/10 bg-white p-6 shadow-sm flex flex-col">
              <div className="w-12 h-12 rounded-xl bg-[#001d3d]/10 flex items-center justify-center mb-4">
                <Users className="w-6 h-6 text-[#001d3d]" aria-hidden />
              </div>
              <h3 className="text-xl font-bold text-[#3e2723] font-display mb-3">For Teachers</h3>
              <ul className="text-sm text-[#3e2723]/80 space-y-2 flex-1">
                <li>Create classes and build missions from concepts, URLs, or video.</li>
                <li>
                  Assign missions; get outlines, flashcards, quizzes, and activities automatically.
                </li>
                <li>View class insights and student reports; chat with parents.</li>
              </ul>
            </div>
            <div className="rounded-2xl border border-[#3e2723]/10 bg-white p-6 shadow-sm flex flex-col">
              <div className="w-12 h-12 rounded-xl bg-[#001d3d]/10 flex items-center justify-center mb-4">
                <GraduationCap className="w-6 h-6 text-[#001d3d]" aria-hidden />
              </div>
              <h3 className="text-xl font-bold text-[#3e2723] font-display mb-3">For Students</h3>
              <ul className="text-sm text-[#3e2723]/80 space-y-2 flex-1">
                <li>Join classes by code and open missions in a guided, game-like flow.</li>
                <li>
                  Study with the Toolkit and Ask Leko (voice or text); use the Smart Notebook and
                  Planner.
                </li>
                <li>Track progress with Pomodoro and rewards.</li>
              </ul>
            </div>
            <div className="rounded-2xl border border-[#3e2723]/10 bg-white p-6 shadow-sm flex flex-col">
              <div className="w-12 h-12 rounded-xl bg-[#001d3d]/10 flex items-center justify-center mb-4">
                <Heart className="w-6 h-6 text-[#001d3d]" aria-hidden />
              </div>
              <h3 className="text-xl font-bold text-[#3e2723] font-display mb-3">For Parents</h3>
              <ul className="text-sm text-[#3e2723]/80 space-y-2 flex-1">
                <li>Link your children and see their reports in one place.</li>
                <li>Get AI-generated intervention suggestions to support learning at home.</li>
                <li>Message teachers directly from the app.</li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="py-12 md:py-16 -m-4 md:-m-8 px-4 md:px-8 bg-[#001d3d]">
        <div className="max-w-2xl mx-auto text-center">
          <h2 className="text-2xl md:text-3xl font-bold text-white font-display mb-4">
            Start learning with Leko today
          </h2>
          <p className="text-white/90 text-lg mb-8">
            Create a free account and choose your role—Teacher, Student, or Parent.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
            <button
              onClick={() => handleGoToAuth(true)}
              className="inline-flex items-center gap-2 bg-white text-[#001d3d] font-bold py-4 px-8 rounded-full text-lg shadow-lg hover:bg-[#f0f2f5] transition-all font-display"
              aria-label="Create account"
            >
              Create free account <ArrowRight size={20} />
            </button>
            <a
              href="#/auth"
              onClick={(e) => {
                e.preventDefault();
                handleGoToAuth(false);
              }}
              className="inline-flex items-center gap-2 text-white/90 hover:text-white font-medium"
            >
              <LogIn size={18} /> Already have an account? Sign in
            </a>
          </div>
        </div>
      </section>
    </div>
  );
};

export default Home;
