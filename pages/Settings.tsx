import React, { useContext, useRef } from 'react';
import { AppContext } from '../App';
import { AgeGroup } from '../types';
import { User, Wifi, Check, Shield } from 'lucide-react';

const Settings: React.FC = () => {
  const { state, setAgeGroup, setUserProfile } = useContext(AppContext);

  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setUserProfile({ ...state.userProfile, name: e.target.value });
  };

  const handleEmailChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setUserProfile({ ...state.userProfile, email: e.target.value });
  };

  const ageOptions = [
    { label: "5-10", group: AgeGroup.CHILD, age: 8, desc: "Playful, Story-based" },
    { label: "11-14", group: AgeGroup.PRETEEN, age: 13, desc: "Summaries, Mini-maps" },
    { label: "15-18", group: AgeGroup.TEEN, age: 16, desc: "Exam Prep, Quizzes" },
    { label: "18-25", group: AgeGroup.YOUNG_ADULT, age: 20, desc: "University, Projects" },
    { label: "ADULTS", group: AgeGroup.ADULT, age: 30, desc: "Professional, Concise" },
  ];

  const handleGroupSelect = (option: typeof ageOptions[0]) => {
    setUserProfile({ ...state.userProfile, age: option.age });
    setAgeGroup(option.group);
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6 pb-10">
      <div className="text-center md:text-left border-b border-[#3e2723]/10 pb-4">
        <h2 className="text-3xl font-bold text-[#3e2723] font-display">Settings</h2>
        <p className="text-[#3e2723]/80 mt-1 font-display text-base">Manage your profile and learning preferences.</p>
      </div>

      {/* 1. Create Profile */}
      <section className="bg-white rounded-xl shadow-sm border-2 border-[#3e2723] overflow-hidden">
        <div className="bg-[#efebe9] border-b border-[#3e2723]/10 p-4 flex items-center gap-3">
          <div className="w-6 h-6 rounded-full bg-[#001d3d] flex items-center justify-center text-white text-xs font-bold font-sans">1</div>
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
          </div>
        </div>
      </section>

      {/* 2. Choose Age (5 Options) */}
      <section className="bg-white rounded-xl shadow-sm border-2 border-[#3e2723] overflow-hidden">
        <div className="bg-[#efebe9] border-b border-[#3e2723]/10 p-4 flex items-center gap-3">
          <div className="w-6 h-6 rounded-full bg-[#001d3d] flex items-center justify-center text-white text-xs font-bold font-sans">2</div>
          <h3 className="text-lg font-semibold text-[#001d3d] font-display">Select Your Age Group</h3>
        </div>

        <div className="p-6">
           <p className="text-sm text-[#3e2723]/60 font-sans mb-6">
             Select your age range so Leko can adapt the learning material for you.
           </p>

           <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
             {ageOptions.map((option) => {
               const isSelected = state.ageGroup === option.group;
               return (
                 <button
                   key={option.label}
                   onClick={() => handleGroupSelect(option)}
                   className={`relative p-4 rounded-xl border-2 text-left transition-all duration-200 group flex flex-col justify-between min-h-[100px] ${
                     isSelected
                       ? 'border-[#001d3d] bg-[#001d3d]/5 shadow-md'
                       : 'border-[#3e2723]/10 hover:border-[#3e2723]/30 hover:bg-[#3e2723]/5'
                   }`}
                 >
                   <div>
                      <div className="flex justify-between items-start">
                        <span className={`text-xl font-bold font-display ${isSelected ? 'text-[#001d3d]' : 'text-[#3e2723]'}`}>
                          {option.label}
                        </span>
                        {isSelected && <div className="bg-[#001d3d] text-white p-1 rounded-full"><Check size={12}/></div>}
                      </div>
                      <p className={`text-xs mt-2 font-sans ${isSelected ? 'text-[#001d3d]/80' : 'text-[#3e2723]/60'}`}>
                        {option.desc}
                      </p>
                   </div>
                 </button>
               );
             })}
           </div>
        </div>
      </section>

      {/* 3. Preferences */}
      <section className="bg-white rounded-xl shadow-sm border-2 border-[#3e2723] overflow-hidden">
        <div className="bg-[#efebe9] border-b border-[#3e2723]/10 p-4 flex items-center gap-3">
          <div className="w-6 h-6 rounded-full bg-[#001d3d] flex items-center justify-center text-white text-xs font-bold font-sans">3</div>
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
                    <p className="text-xs text-[#3e2723]/60">Save study guides to this device automatically.</p>
                 </div>
              </div>
              <div className="relative inline-block w-12 mr-2 align-middle select-none transition duration-200 ease-in">
                  <input type="checkbox" name="toggle" id="toggle" className="toggle-checkbox absolute block w-6 h-6 rounded-full bg-white border-4 appearance-none cursor-pointer border-[#3e2723]/20 checked:right-0 checked:border-[#001d3d] checked:bg-[#001d3d]"/>
                  <label htmlFor="toggle" className="toggle-label block overflow-hidden h-6 rounded-full bg-gray-200 cursor-pointer"></label>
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