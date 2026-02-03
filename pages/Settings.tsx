import React, { useContext } from "react";
import { AppContext } from "../App";
import { Wifi, Shield } from "lucide-react";
import { useAuth } from "../hooks/useAuth";

const Settings: React.FC = () => {
  const { state, setUserProfile } = useContext(AppContext);
  const { profile, role } = useAuth();

  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setUserProfile({ ...state.userProfile, name: e.target.value });
  };

  const handleEmailChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setUserProfile({ ...state.userProfile, email: e.target.value });
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6 pb-10">
      <div className="text-center md:text-left border-b border-[#3e2723]/10 pb-4">
        <h2 className="text-3xl font-bold text-[#3e2723] font-display">Settings</h2>
        <p className="text-[#3e2723]/80 mt-1 font-display text-base">
          Manage your profile and learning preferences.
        </p>
        {role && (
          <div className="mt-2 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-[#001d3d]">
            <Shield size={14} />{" "}
            {role === "TEACHER"
              ? "Teacher account"
              : role === "PARENT"
                ? "Parent account"
                : "Student account"}
          </div>
        )}
      </div>

      {/* 1. Create Profile */}
      <section className="bg-white rounded-xl shadow-sm border-2 border-[#3e2723] overflow-hidden">
        <div className="bg-[#efebe9] border-b border-[#3e2723]/10 p-4 flex items-center gap-3">
          <div className="w-6 h-6 rounded-full bg-[#001d3d] flex items-center justify-center text-white text-xs font-bold font-sans">
            1
          </div>
          <h3 className="text-lg font-semibold text-[#001d3d] font-display">Profile Details</h3>
        </div>

        <div className="p-6">
          <div className="flex flex-col gap-4">
            <div>
              <label className="block text-xs font-bold text-[#3e2723] uppercase tracking-wide mb-1.5 font-sans">
                Full Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={state.userProfile.name}
                onChange={handleNameChange}
                placeholder="Enter your full name"
                className="w-full p-3 rounded-lg border border-[#3e2723]/20 focus:border-[#001d3d] focus:ring-1 focus:ring-[#001d3d] focus:outline-none bg-white text-[#3e2723] text-sm font-sans valid:border-green-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#3e2723] uppercase tracking-wide mb-1.5 font-sans">
                Email Address <span className="text-red-500">*</span>
              </label>
              <input
                type="email"
                required
                value={state.userProfile.email}
                onChange={handleEmailChange}
                placeholder="name@example.com"
                className="w-full p-3 rounded-lg border border-[#3e2723]/20 focus:border-[#001d3d] focus:ring-1 focus:ring-[#001d3d] focus:outline-none bg-white text-[#3e2723] text-sm font-sans valid:border-green-500"
              />
            </div>
            {profile?.email && (
              <p className="text-xs text-[#3e2723]/60 font-sans">Auth email: {profile.email}</p>
            )}
          </div>
        </div>
      </section>

      {/* Preferences */}
      <section className="bg-white rounded-xl shadow-sm border-2 border-[#3e2723] overflow-hidden">
        <div className="bg-[#efebe9] border-b border-[#3e2723]/10 p-4 flex items-center gap-3">
          <div className="w-6 h-6 rounded-full bg-[#001d3d] flex items-center justify-center text-white text-xs font-bold font-sans">
            2
          </div>
          <h3 className="text-lg font-semibold text-[#001d3d] font-display">Preferences</h3>
        </div>

        <div className="p-6 space-y-6">
          {/* Offline Mode */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-slate-100 rounded-lg">
                <Wifi size={20} className="text-[#3e2723]" />
              </div>
              <div>
                <h4 className="font-bold text-[#3e2723] text-sm font-sans">Offline Mode</h4>
                <p className="text-xs text-[#3e2723]/60">
                  Save study guides to this device automatically.
                </p>
              </div>
            </div>
            <div className="relative inline-block w-12 mr-2 align-middle select-none transition duration-200 ease-in">
              <input
                type="checkbox"
                name="toggle"
                id="toggle"
                className="toggle-checkbox absolute block w-6 h-6 rounded-full bg-white border-4 appearance-none cursor-pointer border-[#3e2723]/20 checked:right-0 checked:border-[#001d3d] checked:bg-[#001d3d]"
              />
              <label
                htmlFor="toggle"
                className="toggle-label block overflow-hidden h-6 rounded-full bg-gray-200 cursor-pointer"
              ></label>
            </div>
          </div>
        </div>
      </section>

      <style>{`
        .toggle-checkbox:checked {
            right: 0;
            border-color: #001d3d;
        }
        .toggle-checkbox:checked + .toggle-label {
            background-color: #a3b18a;
        }
      `}</style>
    </div>
  );
};

export default Settings;
