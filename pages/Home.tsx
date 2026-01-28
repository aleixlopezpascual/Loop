import React, { useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { AppContext } from '../App';

const Home: React.FC = () => {
  const navigate = useNavigate();
  const { state } = useContext(AppContext);

  return (
    <div className="space-y-12 py-12 -m-4 md:-m-8 p-6 md:p-12 min-h-full flex flex-col items-center justify-center">
      {/* Hero Section */}
      <div className="text-center space-y-6 max-w-3xl mx-auto">
        <h1 className="text-5xl md:text-6xl font-extrabold text-[#3e2723] leading-tight font-display">
          Study <span className="text-[#001d3d]">smarter</span>, not harder
        </h1>
        <p className="text-xl text-[#3e2723] leading-relaxed font-medium font-display">
          Leko transforms your messy notes, photos, and textbooks into organized study plans and clear, simple explanations
        </p>
        <button
          onClick={() => navigate('/generator')}
          className="inline-flex items-center gap-2 bg-[#001d3d] hover:bg-[#000814] text-white font-bold py-4 px-8 rounded-full text-lg shadow-lg hover:shadow-xl transition-all transform hover:-translate-y-1 font-display"
        >
          Start Learning Now <ArrowRight size={20} />
        </button>
      </div>
    </div>
  );
};

export default Home;