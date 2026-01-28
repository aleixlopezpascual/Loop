import React, { useContext, useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Heart, Tag, BookOpen, Filter } from 'lucide-react';
import { AgeGroup } from '../types';
import { AppContext } from '../App';

const MOCK_POSTS = [
  {
    id: '1',
    title: 'Biology - Cell Structure Notes',
    author: 'Sarah J.',
    likes: 124,
    tags: ['Science', 'Biology', 'Grade 8'],
    ageGroup: AgeGroup.PRETEEN,
    description: 'Detailed notes on animal vs plant cells with diagrams.'
  },
  {
    id: '2',
    title: 'Calculus I - Limits Cheat Sheet',
    author: 'Mike T.',
    likes: 89,
    tags: ['Math', 'University', 'Calculus'],
    ageGroup: AgeGroup.YOUNG_ADULT,
    description: 'Quick reference for limits and continuity theorems.'
  },
  {
    id: '3',
    title: 'Ancient Rome History',
    author: 'Emma W.',
    likes: 210,
    tags: ['History', 'Rome', 'Grade 5'],
    ageGroup: AgeGroup.CHILD,
    description: 'Fun facts about gladiators and emperors!'
  },
  {
    id: '4',
    title: 'Python Programming Basics',
    author: 'Dev A.',
    likes: 156,
    tags: ['CS', 'Coding', 'Beginner'],
    ageGroup: AgeGroup.TEEN,
    description: 'Variables, loops, and functions explained simply.'
  },
  {
    id: '5',
    title: 'Solar System Drawing',
    author: 'Timmy',
    likes: 45,
    tags: ['Space', 'Science'],
    ageGroup: AgeGroup.CHILD,
    description: 'Look at my drawing of Mars!'
  },
  {
    id: '6',
    title: 'Project Management Essentials',
    author: 'Lisa M.',
    likes: 302,
    tags: ['Business', 'PMP'],
    ageGroup: AgeGroup.ADULT,
    description: 'Key concepts for the PMP exam certification.'
  }
];

const Community: React.FC = () => {
  const navigate = useNavigate();
  const { state } = useContext(AppContext);
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Filter posts based on the user's selected age group
  const filteredPosts = MOCK_POSTS.filter(post => post.ageGroup === state.ageGroup);

  return (
    <div className="space-y-8 pb-12">
      <div className="text-center space-y-4">
        <h1 className="text-4xl md:text-5xl font-extrabold text-[#3e2723] font-display">Community Notebooks</h1>
        <p className="text-[#3e2723] text-lg font-display max-w-2xl mx-auto">
          Explore ideas and notes shared by other {state.ageGroup} students.
        </p>
      </div>

      {/* Search Bar */}
      <div className="max-w-2xl mx-auto relative">
        <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
          <Search className="text-[#3e2723]/40" size={20} />
        </div>
        <input 
          type="text" 
          placeholder={isMobile ? "Search" : `Search ${state.ageGroup} topics...`}
          className="w-full pl-12 pr-4 py-4 rounded-xl border border-[#3e2723]/10 bg-white/60 focus:bg-white focus:ring-2 focus:ring-[#001d3d] focus:outline-none transition-all shadow-sm text-[#3e2723]"
        />
        {/* Hide filter badge on mobile to keep search frame clean */}
        <div className="hidden md:flex absolute inset-y-0 right-4 items-center gap-2 text-[#3e2723]/40 text-xs font-bold uppercase">
           <Filter size={14} /> Filtered: {state.ageGroup}
        </div>
      </div>

      {/* Notebook Grid */}
      {filteredPosts.length > 0 ? (
        <div className="grid md:grid-cols-2 lg:grid-cols-2 gap-6">
          {filteredPosts.map((post) => (
            <div key={post.id} className="bg-white rounded-2xl shadow-sm border border-[#3e2723]/10 p-6 hover:shadow-md transition-shadow cursor-pointer group">
              <div className="flex justify-between items-start mb-4">
                <div className="bg-[#001d3d]/5 p-3 rounded-xl text-[#001d3d] group-hover:scale-110 transition-transform">
                  <BookOpen size={24} />
                </div>
                <span className="text-xs font-bold text-[#3e2723]/40 uppercase tracking-wide bg-[#3e2723]/5 px-2 py-1 rounded">
                  {post.ageGroup}
                </span>
              </div>
              
              <h3 className="text-xl font-bold text-[#3e2723] font-display mb-2">{post.title}</h3>
              <p className="text-[#3e2723]/70 mb-4 line-clamp-2">{post.description}</p>
              
              <div className="flex flex-wrap gap-2 mb-6">
                {post.tags.map(tag => (
                  <span key={tag} className="flex items-center gap-1 text-xs font-bold text-[#001d3d] bg-[#001d3d]/10 px-2 py-1 rounded-md">
                    <Tag size={12} /> {tag}
                  </span>
                ))}
              </div>

              <div className="flex items-center justify-between border-t border-[#3e2723]/10 pt-4">
                 <span className="text-sm font-medium text-[#3e2723]/60">by {post.author}</span>
                 <div className="flex items-center gap-1 text-red-500 font-bold text-sm">
                   <Heart size={16} className="fill-current" /> {post.likes}
                 </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="text-center py-12 bg-gray-50 rounded-2xl border-2 border-dashed border-[#3e2723]/10">
            <p className="text-[#3e2723]/60 font-display">No posts found for the {state.ageGroup} group yet. Be the first to share!</p>
        </div>
      )}
      
      <div className="bg-[#001d3d] rounded-2xl p-8 text-center text-white mt-12">
        <h3 className="text-2xl font-bold font-display mb-2">Have great notes?</h3>
        <p className="opacity-90 mb-6">Share your study guides with the community and help others learn.</p>
        <button className="bg-white text-[#001d3d] px-8 py-3 rounded-full font-bold font-display hover:bg-gray-100 transition-colors">
          Upload Your Notes
        </button>
      </div>
    </div>
  );
};

export default Community;