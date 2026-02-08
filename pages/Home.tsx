import React, { useRef } from "react";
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
  ChevronDown,
} from "lucide-react";
import { useAuth } from "../hooks/useAuth";
import loopLogo from "../assets/Loop_logo_3.png";
import loopDancing from "../assets/loop_dancing.mp4";

const Home: React.FC = () => {
  const navigate = useNavigate();
  const { user, role } = useAuth();
  const contentRef = useRef<HTMLElement>(null);

  if (user && role === "TEACHER") return <Navigate to="/teacher" replace />;
  if (user && role === "STUDENT") return <Navigate to="/student" replace />;
  if (user && role === "PARENT") return <Navigate to="/parent" replace />;

  const handleGoToAuth = (signUp = false) => {
    navigate(signUp ? "/auth?signup=1" : "/auth");
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] md:min-h-screen">
      {/* Hero */}
      <section className="py-12 md:py-16 -m-4 md:-m-8 px-6 md:px-12 flex flex-col items-center min-h-[calc(100vh-4rem)] md:min-h-screen">
        <div className="flex-1 flex flex-col justify-center w-full">
          <div className="w-full max-w-5xl mx-auto flex flex-col md:flex-row md:items-center md:justify-between md:gap-12 lg:gap-16">
            {/* Left: brand + message */}
            <div className="flex flex-col items-center md:items-start text-center md:text-left order-2 md:order-1">
              <div className="flex flex-row items-center gap-4 mb-6 md:mb-8 w-fit overflow-visible">
                <img
                  src={loopLogo}
                  alt=""
                  className="w-28 h-28 md:w-36 md:h-36 object-contain flex-shrink-0"
                  aria-hidden
                />
                <span
                  className="inline-block flex-shrink-0 text-5xl md:text-6xl font-bold tracking-tight font-display pb-2 pr-4 overflow-visible bg-gradient-to-r from-primary via-accent-orange to-accent-pink bg-clip-text text-transparent"
                  style={{ WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}
                >
                  Loop
                </span>
              </div>
              <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-extrabold text-ink leading-tight font-display max-w-xl">
                Your learning loop, <span className="text-primary">powered by AI</span>
              </h1>
              <p className="mt-4 text-base md:text-lg text-ink/90 leading-relaxed font-display max-w-lg">
                AI-powered study plans that adapt to every student. Missions, Toolkit, and a voice
                and text tutor—for teachers, students, and parents.
              </p>
              <button
                onClick={() => handleGoToAuth(false)}
                className="mt-8 inline-flex items-center gap-2 bg-primary hover:bg-primary-hover text-white font-bold py-4 px-8 rounded-full text-lg shadow-lg hover:shadow-xl transition-all transform hover:-translate-y-0.5 font-display"
                aria-label="Get started with Loop"
              >
                Get started <ArrowRight size={20} />
              </button>
            </div>
            {/* Right: video */}
            <div className="flex-shrink-0 order-1 md:order-2 mb-8 md:mb-0">
              <video
                src={loopDancing}
                autoPlay
                loop
                muted
                playsInline
                className="w-full max-w-[240px] sm:max-w-[320px] md:max-w-[360px] object-cover"
                aria-label="Loop dancing"
              />
            </div>
          </div>
        </div>
        <div className="w-full flex justify-center pb-8 md:pb-10 flex-shrink-0">
          <button
            type="button"
            onClick={() => contentRef.current?.scrollIntoView({ behavior: "smooth" })}
            className="inline-flex items-center gap-2 text-2xl font-bold text-ink/80 hover:text-ink hover:underline font-display transition-colors"
            aria-label="Scroll to how it works"
          >
            Learn more <ChevronDown size={26} strokeWidth={3} className="shrink-0" />
          </button>
        </div>
      </section>

      {/* What Loop offers */}
      <section
        id="how-it-works"
        ref={contentRef}
        className="py-12 md:py-16 -m-4 md:-m-8 px-4 md:px-8 bg-surface scroll-mt-20"
      >
        <div className="max-w-6xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-ink font-display text-center mb-10">
            What Loop offers
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
            <div className="bg-loop-50 rounded-2xl border border-ink/10 p-6 shadow-sm flex flex-col gap-3">
              <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center">
                <BookOpen className="w-6 h-6 text-primary" aria-hidden />
              </div>
              <h3 className="font-bold text-ink font-display text-lg">AI study plans</h3>
              <p className="text-sm text-ink/80">
                Turn notes, links, and videos into grade-adapted outlines, flashcards, and quizzes.
              </p>
            </div>
            <div className="bg-amber-50 rounded-2xl border border-ink/10 p-6 shadow-sm flex flex-col gap-3">
              <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center">
                <Mic className="w-6 h-6 text-primary" aria-hidden />
              </div>
              <h3 className="font-bold text-ink font-display text-lg">Ask Loop</h3>
              <p className="text-sm text-ink/80">
                Voice and text tutor that uses your mission content—ask out loud or type.
              </p>
            </div>
            <div className="bg-emerald-50 rounded-2xl border border-ink/10 p-6 shadow-sm flex flex-col gap-3">
              <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center">
                <LayoutGrid className="w-6 h-6 text-primary" aria-hidden />
              </div>
              <h3 className="font-bold text-ink font-display text-lg">Toolkit</h3>
              <p className="text-sm text-ink/80">
                Flashcards, mind maps, quizzes with explanations, and activities—all in one place.
              </p>
            </div>
            <div className="bg-violet-50 rounded-2xl border border-ink/10 p-6 shadow-sm flex flex-col gap-3">
              <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center">
                <BarChart3 className="w-6 h-6 text-primary" aria-hidden />
              </div>
              <h3 className="font-bold text-ink font-display text-lg">Reports & insights</h3>
              <p className="text-sm text-ink/80">
                Teachers and parents get AI-powered insights and intervention suggestions.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* For Teachers / Students / Parents */}
      <section className="py-12 md:py-16 -m-4 md:-m-8 px-4 md:px-8">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-ink font-display text-center mb-10">
            Built for everyone in the learning journey
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-8">
            <div className="rounded-2xl border border-ink/10 bg-white p-6 shadow-sm flex flex-col">
              <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center mb-4">
                <Users className="w-6 h-6 text-primary" aria-hidden />
              </div>
              <h3 className="text-xl font-bold text-ink font-display mb-3">For Teachers</h3>
              <ul className="text-sm text-ink/80 space-y-2 flex-1">
                <li>Create classes and build missions from concepts, URLs, or video.</li>
                <li>
                  Assign missions; get outlines, flashcards, quizzes, and activities automatically.
                </li>
                <li>View class insights and student reports; chat with parents.</li>
              </ul>
            </div>
            <div className="rounded-2xl border border-ink/10 bg-white p-6 shadow-sm flex flex-col">
              <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center mb-4">
                <GraduationCap className="w-6 h-6 text-primary" aria-hidden />
              </div>
              <h3 className="text-xl font-bold text-ink font-display mb-3">For Students</h3>
              <ul className="text-sm text-ink/80 space-y-2 flex-1">
                <li>Join classes by code and open missions in a guided, game-like flow.</li>
                <li>
                  Study with the Toolkit and Ask Loop (voice or text); use the Smart Notebook and
                  Planner.
                </li>
                <li>Track progress with Pomodoro and rewards.</li>
              </ul>
            </div>
            <div className="rounded-2xl border border-ink/10 bg-white p-6 shadow-sm flex flex-col">
              <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center mb-4">
                <Heart className="w-6 h-6 text-primary" aria-hidden />
              </div>
              <h3 className="text-xl font-bold text-ink font-display mb-3">For Parents</h3>
              <ul className="text-sm text-ink/80 space-y-2 flex-1">
                <li>Link your children and see their reports in one place.</li>
                <li>Get AI-generated intervention suggestions to support learning at home.</li>
                <li>Message teachers directly from the app.</li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="py-12 md:py-16 -m-4 md:-m-8 px-4 md:px-8 bg-primary">
        <div className="max-w-2xl mx-auto text-center">
          <h2 className="text-2xl md:text-3xl font-bold text-white font-display mb-4">
            Start learning with Loop today
          </h2>
          <p className="text-white/90 text-lg mb-8">
            Create a free account and choose your role—Teacher, Student, or Parent.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
            <button
              onClick={() => handleGoToAuth(true)}
              className="inline-flex items-center gap-2 bg-white text-primary font-bold py-4 px-8 rounded-full text-lg shadow-lg hover:bg-surface transition-all font-display"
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
