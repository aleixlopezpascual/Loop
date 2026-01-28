import React, { useContext, useState } from 'react';
import { AppContext } from '../App';
import { Navigate, useNavigate } from 'react-router-dom';
import { ArrowLeft, ChevronLeft, ChevronRight, X } from 'lucide-react';

const Presentation: React.FC = () => {
  const { state } = useContext(AppContext);
  const { currentResult } = state;
  const navigate = useNavigate();
  const [slideIndex, setSlideIndex] = useState(0);

  if (!currentResult) {
    return <Navigate to="/generator" replace />;
  }

  const slides = currentResult.outline;

  const handleNext = () => {
    if (slideIndex < slides.length - 1) setSlideIndex(slideIndex + 1);
  };

  const handlePrev = () => {
    if (slideIndex > 0) setSlideIndex(slideIndex - 1);
  };

  return (
    <div className="fixed inset-0 bg-black z-50 flex flex-col text-white">
      {/* Controls Header */}
      <div className="p-4 flex justify-between items-center bg-black/50 backdrop-blur-sm fixed top-0 w-full z-10">
        <button 
          onClick={() => navigate('/results')}
          className="flex items-center gap-2 hover:bg-white/20 px-3 py-1 rounded-lg transition-colors"
        >
          <ArrowLeft size={20} /> Back to Outline
        </button>
        <span className="font-bold font-display opacity-80">
          Slide {slideIndex + 1} / {slides.length}
        </span>
        <button onClick={() => navigate('/results')} className="p-2 hover:bg-red-500/80 rounded-full transition-colors">
          <X size={20} />
        </button>
      </div>

      {/* Slide Content */}
      <div className="flex-1 flex items-center justify-center p-8 md:p-20 overflow-hidden">
         <div className="max-w-4xl w-full text-center space-y-8 animate-fade-in-up">
            <h2 className="text-4xl md:text-6xl font-extrabold font-display leading-tight text-[#fbbf24]">
              {slides[slideIndex].point}
            </h2>
            <div className="h-1 w-24 bg-white/20 mx-auto rounded-full"></div>
            <ul className="space-y-6 text-left inline-block max-w-2xl">
              {slides[slideIndex].subpoints.map((sub, idx) => (
                <li key={idx} className="text-xl md:text-2xl font-light leading-relaxed flex items-start gap-4">
                  <span className="mt-2.5 w-2 h-2 rounded-full bg-white flex-shrink-0"></span>
                  {sub}
                </li>
              ))}
            </ul>
         </div>
      </div>

      {/* Navigation Footer */}
      <div className="p-8 flex justify-center items-center gap-8">
        <button 
          onClick={handlePrev} 
          disabled={slideIndex === 0}
          className="p-4 rounded-full bg-white/10 hover:bg-white/20 disabled:opacity-30 disabled:cursor-not-allowed transition-all"
        >
          <ChevronLeft size={32} />
        </button>
        <button 
          onClick={handleNext} 
          disabled={slideIndex === slides.length - 1}
          className="p-4 rounded-full bg-white text-black hover:scale-110 disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:scale-100 transition-all shadow-[0_0_20px_rgba(255,255,255,0.3)]"
        >
          <ChevronRight size={32} />
        </button>
      </div>
    </div>
  );
};

export default Presentation;