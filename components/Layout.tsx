import React, { useContext, useEffect, useRef, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  Home,
  Calendar,
  Settings,
  Mic,
  PenTool,
  Play,
  Pause,
  CheckCircle,
  Clock,
  Briefcase,
  Users,
  LogOut,
  Compass,
  FileText,
  MessageCircle,
  Loader2,
  BookOpen,
} from "lucide-react";
import { AppContext } from "../App";
import loopLogo from "../assets/Loop_logo_3.png";
import { useAuth } from "../hooks/useAuth";
import { getStudyGuides } from "../services/notebookService";

interface LayoutProps {
  children: React.ReactNode;
}

const DEFAULT_POMODORO = {
  completedCount: 0,
  mode: "FOCUS" as const,
  isActive: false,
  timeLeft: 25 * 60,
};

const Layout: React.FC<LayoutProps> = ({ children }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const app = useContext(AppContext);
  const scrollRef = useRef<HTMLDivElement>(null);
  const { user, role, loading: authLoading, signOutUser } = useAuth();
  const [signOutError, setSignOutError] = useState("");

  const state = app?.state;
  const pomodoro = state?.pomodoro ?? DEFAULT_POMODORO;
  const togglePomodoro = app?.togglePomodoro ?? (() => {});
  const resetPomodoro = app?.resetPomodoro ?? (() => {});

  const lastLoadedUserIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!user?.id) {
      lastLoadedUserIdRef.current = null;
      return;
    }
    if (!app?.setAiHistory) return;
    if (lastLoadedUserIdRef.current === user.id) return;
    lastLoadedUserIdRef.current = user.id;
    getStudyGuides(user.id)
      .then((guides) => app.setAiHistory(guides))
      .catch(console.error);
  }, [user?.id, app?.setAiHistory]);

  // Define Nav Items (treat "still loading" as unauthenticated to avoid flash of wrong tabs on first load)
  const navItems = (() => {
    if (authLoading || !user) {
      return [
        { to: "/", icon: Home, label: "Home" },
        { to: "/auth", icon: Compass, label: "Sign in" },
      ];
    }
    if (role === "TEACHER") {
      return [
        { to: "/teacher", icon: Users, label: "Command Center" },
        { to: "/teacher/reports", icon: FileText, label: "Student reports" },
        { to: "/teacher/chat", icon: MessageCircle, label: "Chat with parents" },
        { to: "/notebook", icon: BookOpen, label: "Community" },
        { to: "/study-plan", icon: Calendar, label: "Planner" },
        { to: "/settings", icon: Settings, label: "Settings" },
      ];
    }
    if (role === "PARENT") {
      return [
        { to: "/parent", icon: Home, label: "My Children" },
        { to: "/parent/chat", icon: MessageCircle, label: "Chat with teachers" },
        { to: "/notebook", icon: BookOpen, label: "Community" },
        { to: "/study-plan", icon: Calendar, label: "Planner" },
        { to: "/settings", icon: Settings, label: "Settings" },
      ];
    }
    return [
      { to: "/student", icon: Users, label: "Mission Control" },
      { to: "/toolkit", icon: Briefcase, label: "Toolkit" },
      { to: "/live", icon: Mic, label: "Ask Loop" },
      { to: "/notebook", icon: PenTool, label: "Notebook" },
      { to: "/study-plan", icon: Calendar, label: "Planner" },
    ];
  })();

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  const handleSignOut = async () => {
    setSignOutError("");
    try {
      await signOutUser();
      navigate("/auth");
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : typeof error === "object" && error && "message" in error
            ? String((error as { message?: string }).message)
            : "Sign out failed.";
      setSignOutError(message);
    }
  };

  // Auto-scroll active item to center in mobile dock
  useEffect(() => {
    if (scrollRef.current) {
      const activeItem = scrollRef.current.querySelector(".active-nav-item");
      if (activeItem) {
        activeItem.scrollIntoView({
          behavior: "smooth",
          block: "nearest",
          inline: "center",
        });
      }
    }
  }, [location.pathname]);

  const isFullWidthRoute = location.pathname === "/" || location.pathname === "/auth";

  return (
    <div className="flex h-screen bg-white overflow-hidden flex-col md:flex-row">
      {/* MOBILE HEADER: Logo & Pomodoro Widget (Hidden on MD+) */}
      <div className="md:hidden flex flex-col flex-shrink-0 z-30 relative shadow-sm bg-white border-b border-ink/10">
        <div className="h-16 flex items-center justify-between px-4">
          <div className="flex items-center gap-2">
            <img src={loopLogo} alt="Loop" className="w-8 h-8 object-contain" />
            <span className="font-bold font-display text-lg bg-gradient-to-r from-primary via-accent-orange to-accent-pink bg-clip-text text-transparent">
              Loop
            </span>
          </div>

          {/* Mobile Pomodoro Display */}
          <div className="flex items-center gap-2 sm:gap-3 bg-violet-50 px-3 py-1.5 rounded-full border border-violet-200/50 max-w-[200px] sm:max-w-none">
            <div
              className="flex items-center gap-1 text-green-600 font-bold text-xs"
              title="Completed Pomodoros Today"
            >
              <CheckCircle size={14} /> {pomodoro.completedCount}
            </div>

            <div className="w-px h-4 bg-ink/10"></div>

            {/* Mode Indicator - Non Clickable */}
            <div className="text-[10px] font-bold text-ink/40 uppercase tracking-wide cursor-default hidden sm:block">
              {pomodoro.mode}
            </div>
            <div className="w-px h-4 bg-ink/10 hidden sm:block"></div>

            <div className="flex items-center gap-2">
              <button
                onClick={resetPomodoro}
                title="Click to Restart Timer"
                className={`font-mono font-bold text-sm w-10 text-center hover:bg-ink/5 rounded cursor-pointer ${pomodoro.isActive ? "text-teal-700" : "text-ink/60"}`}
              >
                {formatTime(pomodoro.timeLeft)}
              </button>
              <button
                onClick={togglePomodoro}
                title={pomodoro.isActive ? "Pause Timer" : "Start Timer"}
                className={`p-1.5 rounded-full transition-colors ${pomodoro.isActive ? "bg-teal-200 text-teal-800" : "bg-ink/10 text-ink"}`}
              >
                {pomodoro.isActive ? (
                  <Pause size={10} fill="currentColor" />
                ) : (
                  <Play size={10} fill="currentColor" />
                )}
              </button>
            </div>
          </div>
        </div>
        {authLoading && (
          <div className="px-4 py-2 flex items-center gap-2 text-ink/70 text-xs border-t border-ink/5">
            <Loader2 size={14} className="animate-spin flex-shrink-0" />
            <span>Restoring session…</span>
          </div>
        )}
      </div>

      {/* Sidebar (Visible on Tablet/Desktop MD+; hidden on Home and Auth) */}
      {!isFullWidthRoute && (
        <aside className="w-64 bg-blue-50/80 border-r border-ink/10 hidden md:flex flex-col flex-shrink-0 overflow-y-auto h-full">
          <div className="p-6 flex items-center gap-3">
            <img
              src={loopLogo}
              alt="Loop"
              className="w-20 h-20 object-contain hover:scale-105 transition-transform"
            />
            <span className="text-3xl font-bold tracking-tight font-display bg-gradient-to-r from-primary via-accent-orange to-accent-pink bg-clip-text text-transparent">
              Loop
            </span>
          </div>

          {authLoading && (
            <div className="px-4 pb-2 flex items-center gap-2 text-ink/70 text-sm">
              <Loader2 size={16} className="animate-spin flex-shrink-0" />
              <span>Restoring session…</span>
            </div>
          )}

          <nav className="flex-1 px-4 py-4 space-y-1">
            {navItems.map((item, idx) => {
              const isActive = location.pathname === item.to;
              const navColors = [
                "text-emerald-600 bg-emerald-50 border-emerald-200",
                "text-violet-600 bg-violet-50 border-violet-200",
                "text-amber-600 bg-amber-50 border-amber-200",
                "text-rose-500 bg-rose-50 border-rose-200",
                "text-teal-600 bg-teal-50 border-teal-200",
                "text-pink-600 bg-pink-50 border-pink-200",
              ];
              const c = navColors[idx % navColors.length];
              const activeBg = c.split(" ")[1];
              const activeText = c.split(" ")[0];

              return (
                <NavLink
                  key={item.label}
                  to={item.to}
                  className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 font-medium font-display ${
                    isActive
                      ? `bg-white shadow-sm ring-1 ${activeBg} ${activeText} ring-ink/5`
                      : "hover:bg-white/70 text-ink/80"
                  }`}
                >
                  <item.icon size={20} className={isActive ? activeText : "text-ink/70"} />
                  <span className={isActive ? activeText : "text-ink"}>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>

          {/* Pomodoro Widget */}
          <div className="p-4 border-t border-ink/10">
            <div className="bg-blue-100/45 rounded-xl p-4 border border-blue-200/70 shadow-sm relative overflow-hidden">
              <div className="flex items-center justify-between mb-2">
                {/* Mode Label - Not Clickable */}
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-blue-700/80 z-10 cursor-default">
                  <Clock size={12} /> {pomodoro.mode}
                </div>
                <div
                  className="flex items-center gap-1 text-xs font-semibold text-blue-600"
                  title="Completed Today"
                >
                  <CheckCircle size={12} /> {pomodoro.completedCount}
                </div>
              </div>

              <div className="flex items-end justify-between">
                <div
                  onClick={resetPomodoro}
                  title="Click to Restart Timer"
                  className="text-3xl font-bold font-mono tracking-wider cursor-pointer text-blue-800 hover:text-blue-900 transition-colors"
                >
                  {formatTime(pomodoro.timeLeft)}
                </div>
                <button
                  onClick={togglePomodoro}
                  title={pomodoro.isActive ? "Pause Timer" : "Start Timer"}
                  className="p-2 rounded-full bg-blue-200 text-blue-800 hover:bg-blue-300/80 transition-colors z-10"
                >
                  {pomodoro.isActive ? (
                    <Pause size={16} fill="currentColor" />
                  ) : (
                    <Play size={16} fill="currentColor" />
                  )}
                </button>
              </div>
            </div>
          </div>

          {!authLoading && user && (
            <div className="px-4 pb-6">
              <button
                onClick={handleSignOut}
                className="w-full flex items-center justify-center gap-2 rounded-xl border border-ink/10 bg-white px-4 py-2 text-sm font-bold text-ink hover:bg-red-50 hover:text-red-600 transition-colors"
              >
                <LogOut size={16} /> Sign out
              </button>
              {signOutError && (
                <div className="mt-3 rounded-xl bg-red-50 border border-red-100 text-red-700 text-xs font-semibold px-3 py-2">
                  {signOutError}
                </div>
              )}
            </div>
          )}
        </aside>
      )}

      {/* Mobile LIQUID GLASS DOCK (Hidden on MD+ and on Home/Auth) */}
      {!isFullWidthRoute && (
        <nav className="md:hidden fixed bottom-6 left-4 right-4 z-50 animate-fade-in-up">
          <div className="bg-gradient-to-r from-violet-500 via-purple-500 to-fuchsia-500 backdrop-blur-xl border border-white/20 text-white rounded-[2rem] shadow-2xl overflow-hidden h-20">
            <div
              ref={scrollRef}
              className="flex items-center overflow-x-auto snap-x snap-mandatory px-4 gap-2 no-scrollbar scroll-smooth h-full"
            >
              {navItems.map((item) => {
                const isActive = location.pathname === item.to;

                return (
                  <NavLink
                    key={item.label}
                    to={item.to}
                    className={({ isActive: linkActive }) => {
                      const active = isActive || linkActive;
                      // Clean look without heavy scaling/vibration effects
                      return `flex-shrink-0 flex items-center justify-center transition-all duration-300 snap-center ${
                        active
                          ? "w-14 h-14 text-white transform -translate-y-1 active-nav-item"
                          : "w-12 h-12 text-white/50 hover:text-white rounded-full"
                      }`;
                    }}
                  >
                    {({ isActive: linkActive }) => {
                      const active = isActive || linkActive;
                      return (
                        <div className="flex flex-col items-center justify-center">
                          <div
                            className={`transition-transform duration-300 ${active ? "mb-1" : ""}`}
                          >
                            <item.icon
                              size={active ? 24 : 20}
                              className={active ? "fill-white/10" : ""}
                            />
                          </div>
                          <span
                            className={`text-[8px] font-bold mt-0.5 uppercase ${active ? "text-white opacity-100" : "text-white/50 opacity-60"}`}
                          >
                            {item.label}
                          </span>
                        </div>
                      );
                    }}
                  </NavLink>
                );
              })}
            </div>
          </div>
        </nav>
      )}

      {/* Main Content */}
      <main
        className={`flex-1 min-w-0 overflow-x-hidden overflow-y-auto relative bg-white h-full scroll-smooth ${isFullWidthRoute ? "pb-0" : "pb-32 md:pb-0"}`}
      >
        <div className="w-full max-w-6xl mx-auto p-4 md:p-8 min-w-0 overflow-x-hidden">
          {children}
        </div>
      </main>

      <style>{`
        .no-scrollbar::-webkit-scrollbar {
          display: none;
        }
        .no-scrollbar {
          -ms-overflow-style: none;
          scrollbar-width: none;
        }
        .animate-fade-in-up {
            animation: fadeInUp 0.5s ease-out forwards;
        }
        .animate-fade-in {
            animation: fadeIn 0.3s ease-out forwards;
        }
        @keyframes fadeIn {
            from { opacity: 0; }
            to { opacity: 1; }
        }
        @keyframes fadeInUp {
            from { opacity: 0; transform: translateY(20px); }
            to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
};

export default Layout;
