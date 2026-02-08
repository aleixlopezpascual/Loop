import React from "react";
import { PetStage } from "../types";

interface PetProps {
  stage?: PetStage;
  mood?: "HAPPY" | "SLEEPING" | "TALKING";
  className?: string;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
}

const Pet: React.FC<PetProps> = ({ className = "", size = "md", mood = "HAPPY" }) => {
  const sizeClasses = {
    xs: "w-8 h-8",
    sm: "w-16 h-16",
    md: "w-32 h-32",
    lg: "w-48 h-48",
    xl: "w-72 h-72",
  };

  // Animation class for talking
  const beakAnimation = mood === "TALKING" ? "animate-beak" : "";

  return (
    <div className={`relative flex items-center justify-center ${sizeClasses[size]} ${className}`}>
      <svg viewBox="0 0 200 200" className="w-full h-full drop-shadow-lg overflow-visible">
        {/* Head Shape (Face Only focus) - primary blue */}
        <circle cx="100" cy="100" r="90" fill="#0ea5e9" stroke="#1e3a5f" strokeWidth="0" />

        {/* Face Mask / Eye Area - loop-50 */}
        <path
          d="M100 110 Q100 50 50 60 Q10 70 20 120 Q50 160 100 130 Q150 160 180 120 Q190 70 150 60 Q100 50 100 110"
          fill="#f0f9ff"
        />

        {/* Ears/Tufts - primary */}
        <path d="M40 35 L20 10 L60 25 Z" fill="#0ea5e9" />
        <path d="M160 35 L180 10 L140 25 Z" fill="#0ea5e9" />

        {/* Eyes - accent yellow + ink pupils */}
        <g>
          {/* Left Eye */}
          <circle cx="65" cy="90" r="25" fill="#fbbf24" stroke="#1e3a5f" strokeWidth="2" />
          <circle cx="65" cy="90" r="10" fill="#1e3a5f" />
          <circle cx="68" cy="87" r="4" fill="white" />

          {/* Right Eye */}
          <circle cx="135" cy="90" r="25" fill="#fbbf24" stroke="#1e3a5f" strokeWidth="2" />
          <circle cx="135" cy="90" r="10" fill="#1e3a5f" />
          <circle cx="138" cy="87" r="4" fill="white" />
        </g>

        {/* Beak - Animates if Talking */}
        <g className={beakAnimation} style={{ transformOrigin: "100px 120px" }}>
          <path d="M90 120 L110 120 L100 145 Z" fill="#eab308" stroke="#1e3a5f" strokeWidth="1" />
        </g>

        {/* Subtle feather details */}
        <path d="M50 20 Q70 30 90 20" stroke="#f0f9ff" strokeWidth="2" fill="none" opacity="0.3" />
        <path
          d="M110 20 Q130 30 150 20"
          stroke="#f0f9ff"
          strokeWidth="2"
          fill="none"
          opacity="0.3"
        />
      </svg>
      <style>{`
        @keyframes beakMove {
            0%, 100% { transform: scaleY(1); }
            50% { transform: scaleY(0.6); }
        }
        .animate-beak {
            animation: beakMove 0.2s infinite;
        }
      `}</style>
    </div>
  );
};

export default Pet;
