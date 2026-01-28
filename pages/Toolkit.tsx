import React, { useContext, useState, useEffect } from 'react';
import { AppContext } from '../App';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight, RotateCw, History, BrainCircuit, FileText, CheckSquare, Volume2, PauseCircle, Trash2, Activity as ActivityIcon, Gamepad2, Trophy, Star, X, Menu, ArrowRight, Download, WifiOff, FileDown, Layers, Image as ImageIcon, Share2, Link as LinkIcon } from 'lucide-react';
import { LekoResponse } from '../types';
import { jsPDF } from "jspdf";
import html2canvas from 'html2canvas';

type ViewMode = 'CARDS' | 'MINDMAP' | 'TEST' | 'SUMMARY' | 'ACTIVITIES';

interface OfflineItem {
  key: string;
  doc: LekoResponse;
}

const Toolkit: React.FC = () => {
  const { state, deleteAiResult, setResult } = useContext(AppContext);
  const { currentResult, aiHistory } = state;
  const location = useLocation();
  const navigate = useNavigate();

  const [currentCardIndex, setCurrentCardIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>('CARDS');
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [showMobileHistory, setShowMobileHistory] = useState(false);
  const [showDownloadMenu, setShowDownloadMenu] = useState(false);
  const [showShareToast, setShowShareToast] = useState(false);
  
  // Quiz State
  const [quizQuestionIdx, setQuizQuestionIdx] = useState(0);
  const [quizSelected, setQuizSelected] = useState<number | null>(null);
  const [quizScore, setQuizScore] = useState(0);
  const [showQuizScore, setShowQuizScore] = useState(false);

  // Active Item for History
  const [activeItem, setActiveItem] = useState<LekoResponse | null>(currentResult);

  // Activity Completion State: { [resultId]: [index1, index2] }
  const [completedActivities, setCompletedActivities] = useState<Record<string, number[]>>({});

  // Offline Docs
  const [offlineDocs, setOfflineDocs] = useState<OfflineItem[]>([]);
  const [showOfflineSection, setShowOfflineSection] = useState(false);

  // Load Offline Docs
  useEffect(() => {
      const docs: OfflineItem[] = [];
      for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i);
          if (key && key.startsWith('leko_offline_')) {
              try {
                  const doc = JSON.parse(localStorage.getItem(key) || '{}');
                  if (doc.id && doc.title) docs.push({ key, doc });
              } catch (e) { console.error("Error loading offline doc", e); }
          }
      }
      // Sort by timestamp if available
      docs.sort((a, b) => b.doc.timestamp - a.doc.timestamp);
      setOfflineDocs(docs);
  }, []);

  // Check for tab param in navigation
  useEffect(() => {
    if (location.state && (location.state as any).tab) {
        setViewMode((location.state as any).tab);
    }
  }, [location.state]);

  useEffect(() => {
    if (currentResult) setActiveItem(currentResult);
  }, [currentResult]);

  // Effect to ensure we have an active item if one exists in history and none is selected
  useEffect(() => {
      if (!activeItem && aiHistory.length > 0) {
          setActiveItem(aiHistory[0]);
      }
  }, [aiHistory, activeItem]);

  // If no item and no history, we don't redirect anymore, we show placeholder.
  const hasContent = !!activeItem;

  const cards = activeItem?.flashcards || [];

  // Flashcard Logic
  const handleNextCard = () => {
    setIsFlipped(false);
    setTimeout(() => {
      setCurrentCardIndex((prev) => (prev + 1) % cards.length);
    }, 150);
  };

  const handlePrevCard = () => {
    setIsFlipped(false);
    setTimeout(() => {
      setCurrentCardIndex((prev) => (prev - 1 + cards.length) % cards.length);
    }, 150);
  };

  // Audio Logic
  const toggleAudio = () => {
    if (isPlayingAudio) {
        window.speechSynthesis.cancel();
        setIsPlayingAudio(false);
    } else {
        if (!activeItem) return;
        const text = `${activeItem.title}. Summary. ${activeItem.summary}`;
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.onend = () => setIsPlayingAudio(false);
        window.speechSynthesis.speak(utterance);
        setIsPlayingAudio(true);
    }
  };

  // Quiz Logic
  const handleQuizNext = () => {
    if (activeItem?.quiz && quizSelected === activeItem.quiz[quizQuestionIdx].correctAnswer) {
        setQuizScore(s => s + 1);
    }
    if (activeItem?.quiz && quizQuestionIdx < activeItem.quiz.length - 1) {
        setQuizQuestionIdx(p => p + 1);
        setQuizSelected(null);
    } else {
        setShowQuizScore(true);
    }
  };

  // Activity Logic
  const toggleActivity = (idx: number) => {
      if (!activeItem) return;
      setCompletedActivities(prev => {
          const current = prev[activeItem.id] || [];
          const isCompleted = current.includes(idx);
          const updated = isCompleted 
            ? current.filter(i => i !== idx)
            : [...current, idx];
          return { ...prev, [activeItem.id]: updated };
      });
  };

  // Delete Offline Doc
  const handleDeleteOffline = (key: string) => {
    localStorage.removeItem(key);
    setOfflineDocs(prev => prev.filter(i => i.key !== key));
    
    // Deselect if it was the active item
    const itemToDelete = offlineDocs.find(i => i.key === key);
    if (activeItem && itemToDelete && itemToDelete.doc.id === activeItem.id) {
       setActiveItem(null);
    }
  };

  // Share Functionality
  const handleShare = () => {
      if (!activeItem) return;
      // Mock sharing link
      const link = `https://leko.app/share/${activeItem.id}`;
      navigator.clipboard.writeText(link);
      setShowShareToast(true);
      setTimeout(() => setShowShareToast(false), 3000);
  };

  // --- SEPARATE DOWNLOAD FUNCTIONS ---
  const sendEmailAlert = (type: string) => {
      if(state.userProfile.email) {
          alert(`Sending ${type} to ${state.userProfile.email} and downloading PDF...`);
      } else {
          alert(`Downloading ${type} PDF... (No email set in Settings)`);
      }
  };

  const handleDownloadSummary = () => {
      if (!activeItem) return;
      sendEmailAlert("Summary");
      const doc = new jsPDF();
      doc.setFontSize(22);
      doc.text(activeItem.title, 10, 15);
      doc.setFontSize(16);
      doc.text("Summary Document", 10, 25);
      doc.setFontSize(12);
      const text = doc.splitTextToSize(activeItem.summary, 180);
      doc.text(text, 10, 40);
      doc.save(`${activeItem.title}_Summary.pdf`);
      setShowDownloadMenu(false);
  };

  const handleDownloadFlashcards = () => {
      if (!activeItem) return;
      sendEmailAlert("Flashcards");
      const doc = new jsPDF();
      doc.setFontSize(22);
      doc.text(activeItem.title, 10, 15);
      doc.setFontSize(16);
      doc.text("Flashcards", 10, 25);
      let y = 40;
      doc.setFontSize(12);
      activeItem.flashcards.forEach((card, i) => {
          if (y > 270) { doc.addPage(); y = 20; }
          doc.setFont("helvetica", "bold");
          doc.text(`Card ${i+1} Question:`, 10, y);
          doc.setFont("helvetica", "normal");
          const q = doc.splitTextToSize(card.front, 170);
          doc.text(q, 15, y + 5);
          y += (q.length * 5) + 10;
          
          doc.setFont("helvetica", "bold");
          doc.text(`Answer:`, 10, y);
          doc.setFont("helvetica", "normal");
          const a = doc.splitTextToSize(card.back, 170);
          doc.text(a, 15, y + 5);
          y += (a.length * 5) + 15;
          
          doc.setLineWidth(0.1);
          doc.line(10, y-5, 200, y-5);
      });
      doc.save(`${activeItem.title}_Flashcards.pdf`);
      setShowDownloadMenu(false);
  };

  const handleDownloadQuiz = () => {
      if (!activeItem) return;
      
      if (!activeItem.quiz || activeItem.quiz.length === 0) {
          alert("No quiz is available for this topic. Quizzes are typically generated for older students.");
          setShowDownloadMenu(false);
          return;
      }

      sendEmailAlert("Quiz");
      const doc = new jsPDF();
      doc.setFontSize(22);
      doc.text(activeItem.title, 10, 15);
      doc.setFontSize(16);
      doc.text("Quiz", 10, 25);
      let y = 40;
      doc.setFontSize(12);
      
      // Questions
      activeItem.quiz.forEach((q, i) => {
          if (y > 250) { doc.addPage(); y = 20; }
          const questionText = doc.splitTextToSize(`${i+1}. ${q.question}`, 180);
          doc.text(questionText, 10, y);
          y += (questionText.length * 7);
          
          q.options.forEach((opt, oi) => {
              doc.text(`   [ ] ${opt}`, 10, y);
              y += 7;
          });
          y += 10;
      });

      // Answer Key Page
      doc.addPage();
      doc.setFontSize(16);
      doc.text("Answer Key", 10, 20);
      y = 30;
      doc.setFontSize(12);
      activeItem.quiz.forEach((q, i) => {
          doc.text(`${i+1}. ${q.options[q.correctAnswer]}`, 10, y);
          y += 10;
      });

      doc.save(`${activeItem.title}_Quiz.pdf`);
      setShowDownloadMenu(false);
  };

  const handleDownloadMindmap = async () => {
      if (viewMode !== 'MINDMAP') {
          alert("Please switch to the 'Mind Map' tab to download the map!");
          setShowDownloadMenu(false);
          setViewMode('MINDMAP');
          return;
      }
      
      const element = document.getElementById('mindmap-content');
      if (!element) {
          alert("Mind map content not found. Please try again.");
          return;
      }

      try {
          alert("Generating full Mind Map PDF... This might take a few seconds.");
          
          // Clone node to ensure we capture everything regardless of scroll
          const clone = element.cloneNode(true) as HTMLElement;
          clone.style.position = 'fixed';
          clone.style.top = '-9999px';
          clone.style.left = '-9999px';
          clone.style.width = 'max-content'; // Ensure full width
          clone.style.height = 'auto';
          clone.style.transform = 'none';
          document.body.appendChild(clone);

          const canvas = await html2canvas(clone, {
              scale: 2,
              backgroundColor: "#f8fafc",
              logging: false,
              useCORS: true
          });
          
          document.body.removeChild(clone);

          const imgData = canvas.toDataURL('image/png');
          
          // Create PDF matched to image dimensions
          const orientation = canvas.width > canvas.height ? 'l' : 'p';
          const pdf = new jsPDF({
              orientation,
              unit: 'px',
              format: [canvas.width, canvas.height]
          });

          pdf.addImage(imgData, 'PNG', 0, 0, canvas.width, canvas.height);
          pdf.save(`${activeItem?.title || 'Mindmap'}_Map.pdf`);

      } catch (e) {
          console.error("Mindmap download error", e);
          alert("Could not generate PDF. Please try again.");
      }
      setShowDownloadMenu(false);
  };

  const handleDownloadActivities = () => {
      if (!activeItem) return;
      sendEmailAlert("Activities");
      const doc = new jsPDF();
      doc.setFontSize(22);
      doc.text(activeItem.title, 10, 15);
      doc.setFontSize(16);
      doc.text("Activities Guide", 10, 25);
      let y = 40;
      
      activeItem.activities.forEach((act, i) => {
          if (y > 250) { doc.addPage(); y = 20; }
          
          doc.setFillColor(240, 240, 240);
          doc.rect(10, y-5, 190, 30, 'F');
          
          doc.setFontSize(14);
          doc.setTextColor(0, 29, 61);
          doc.text(`Activity #${i+1}: ${act.title}`, 15, y);
          y += 10;
          
          doc.setFontSize(12);
          doc.setTextColor(62, 39, 35);
          const desc = doc.splitTextToSize(act.description, 180);
          doc.text(desc, 15, y);
          y += (desc.length * 7) + 15;
      });

      doc.save(`${activeItem.title}_Activities.pdf`);
      setShowDownloadMenu(false);
  };

  const handleDownloadAll = async () => {
      if (!activeItem) return;
      sendEmailAlert("Full Toolkit");
      const doc = new jsPDF();
      
      let y = 20;
      // Title Page
      doc.setFontSize(26);
      doc.setTextColor(0, 29, 61); // #001d3d
      doc.text(activeItem.title, 105, 100, { align: "center" });
      
      doc.setFontSize(16);
      doc.setTextColor(62, 39, 35); // #3e2723
      doc.text("Complete Study Guide", 105, 115, { align: "center" });
      
      doc.setFontSize(10);
      doc.text(`Generated by Leko AI on ${new Date().toLocaleDateString()}`, 105, 280, { align: "center" });

      // 1. Summary
      doc.addPage();
      doc.setTextColor(0, 29, 61);
      doc.setFontSize(18);
      doc.text("1. Executive Summary", 10, 20);
      
      doc.setTextColor(0, 0, 0);
      doc.setFontSize(12);
      const summaryText = doc.splitTextToSize(activeItem.summary, 180);
      doc.text(summaryText, 10, 35);
      
      // 2. Flashcards
      doc.addPage();
      doc.setTextColor(0, 29, 61);
      doc.setFontSize(18);
      doc.text("2. Flashcards", 10, 20);
      
      y = 35;
      doc.setFontSize(11);
      doc.setTextColor(0, 0, 0);
      
      activeItem.flashcards.forEach((card, i) => {
          if (y > 260) { doc.addPage(); y = 20; }
          
          doc.setFillColor(245, 245, 245);
          doc.rect(10, y-5, 190, 20, 'F');
          
          doc.setFont("helvetica", "bold");
          doc.text(`Q${i+1}: ${card.front}`, 15, y);
          y += 7;
          
          doc.setFont("helvetica", "normal");
          doc.text(`A: ${card.back}`, 15, y);
          y += 18;
      });

      // 3. Quiz
      if (activeItem.quiz && activeItem.quiz.length > 0) {
          doc.addPage();
          doc.setTextColor(0, 29, 61);
          doc.setFontSize(18);
          doc.text("3. Practice Quiz", 10, 20);
          
          y = 35;
          doc.setTextColor(0, 0, 0);
          doc.setFontSize(11);
          
          activeItem.quiz.forEach((q, i) => {
             if (y > 240) { doc.addPage(); y = 20; }
             
             doc.setFont("helvetica", "bold");
             const qText = doc.splitTextToSize(`${i+1}. ${q.question}`, 180);
             doc.text(qText, 10, y);
             y += (qText.length * 6) + 4;
             
             doc.setFont("helvetica", "normal");
             q.options.forEach((opt, oi) => {
                 doc.text(`   [ ${oi === q.correctAnswer ? ' ' : ' ' } ] ${opt}`, 10, y);
                 y += 6;
             });
             y += 10;
          });
          
          // Answers
          y += 10;
          if (y > 270) { doc.addPage(); y = 20; }
          else { y += 10; }
          doc.setFontSize(12);
          doc.setFont("helvetica", "bold");
          doc.text("Answer Key:", 10, y);
          y += 8;
          doc.setFont("helvetica", "normal");
          
          activeItem.quiz.forEach((q, i) => {
               if (y > 280) { doc.addPage(); y = 20; }
               doc.text(`${i+1}: ${q.options[q.correctAnswer]}`, 10, y);
               y += 6;
          });
      }

      // 4. Mind Map (NEW)
      doc.addPage();
      doc.setTextColor(0, 29, 61);
      doc.setFontSize(18);
      doc.text("4. Mind Map", 10, 20);
      
      // Helper to generate DOM
      const generateMindMapDOM = () => {
          const container = document.createElement('div');
          container.style.position = 'fixed'; 
          container.style.top = '-9999px';
          container.style.left = '-9999px';
          container.style.width = '1200px'; 
          container.style.backgroundColor = '#ffffff';
          container.style.display = 'flex';
          container.style.flexDirection = 'column';
          container.style.alignItems = 'center';
          container.style.gap = '32px';
          container.style.padding = '32px';
          
          const titleBox = document.createElement('div');
          titleBox.innerText = activeItem.title;
          titleBox.style.backgroundColor = '#001d3d';
          titleBox.style.color = 'white';
          titleBox.style.padding = '16px 32px';
          titleBox.style.borderRadius = '16px';
          titleBox.style.fontSize = '24px';
          titleBox.style.fontWeight = 'bold';
          titleBox.style.border = '4px solid white';
          titleBox.style.boxShadow = '0 10px 15px -3px rgba(0, 0, 0, 0.1)';
          container.appendChild(titleBox);

          const mainStem = document.createElement('div');
          mainStem.style.height = '32px';
          mainStem.style.width = '4px';
          mainStem.style.backgroundColor = 'rgba(62, 39, 35, 0.2)';
          container.appendChild(mainStem);

          const branches = document.createElement('div');
          branches.style.display = 'flex';
          branches.style.gap = '32px';
          branches.style.alignItems = 'flex-start';
          branches.style.justifyContent = 'center';
          branches.style.width = '100%';

          activeItem.outline.slice(0, 4).forEach(point => {
             const col = document.createElement('div');
             col.style.display = 'flex';
             col.style.flexDirection = 'column';
             col.style.alignItems = 'center';
             col.style.gap = '16px';
             col.style.flex = '1';
             col.style.maxWidth = '250px';

             // Top connector
             const topConn = document.createElement('div');
             topConn.style.width = '100%';
             topConn.style.height = '4px';
             topConn.style.backgroundColor = 'rgba(62, 39, 35, 0.2)';
             topConn.style.marginBottom = '-16px'; // Pull up
             col.appendChild(topConn);

             const stem = document.createElement('div');
             stem.style.height = '16px';
             stem.style.width = '4px';
             stem.style.backgroundColor = 'rgba(62, 39, 35, 0.2)';
             col.appendChild(stem);

             const box = document.createElement('div');
             box.innerText = point.point;
             box.style.backgroundColor = 'white';
             box.style.border = '2px solid #001d3d';
             box.style.color = '#001d3d';
             box.style.padding = '12px 24px';
             box.style.borderRadius = '12px';
             box.style.fontWeight = 'bold';
             box.style.textAlign = 'center';
             box.style.width = '100%';
             col.appendChild(box);
             
             const bottomStem = document.createElement('div');
             bottomStem.style.height = '16px';
             bottomStem.style.width = '4px';
             bottomStem.style.backgroundColor = 'rgba(62, 39, 35, 0.2)';
             col.appendChild(bottomStem);

             const subList = document.createElement('div');
             subList.style.display = 'flex';
             subList.style.flexDirection = 'column';
             subList.style.gap = '8px';
             subList.style.width = '100%';

             point.subpoints.slice(0, 3).forEach(sub => {
                 const s = document.createElement('div');
                 s.innerText = sub;
                 s.style.backgroundColor = '#fffbeb'; // yellow-50
                 s.style.border = '1px solid #fef08a'; // yellow-200
                 s.style.padding = '8px';
                 s.style.borderRadius = '8px';
                 s.style.fontSize = '12px';
                 s.style.textAlign = 'center';
                 s.style.color = '#3e2723';
                 subList.appendChild(s);
             });
             col.appendChild(subList);

             branches.appendChild(col);
          });
          container.appendChild(branches);
          return container;
      };

      try {
          const dom = generateMindMapDOM();
          document.body.appendChild(dom);
          const canvas = await html2canvas(dom, { scale: 2, backgroundColor: "#ffffff" });
          document.body.removeChild(dom);
          const img = canvas.toDataURL('image/png');
          
          const props = doc.getImageProperties(img);
          const pdfWidth = 190;
          const pdfHeight = (props.height * pdfWidth) / props.width;
          
          doc.addImage(img, 'PNG', 10, 30, pdfWidth, pdfHeight);
      } catch (e) {
          console.error(e);
          doc.text("Mind map image generation failed.", 10, 30);
      }

      // 5. Activities
      if (activeItem.activities && activeItem.activities.length > 0) {
          doc.addPage();
          doc.setTextColor(0, 29, 61);
          doc.setFontSize(18);
          doc.text("5. Activities", 10, 20);
          
          y = 35;
          doc.setTextColor(0, 0, 0);
          
          activeItem.activities.forEach((act, i) => {
              if (y > 250) { doc.addPage(); y = 20; }
              
              doc.setFillColor(240, 248, 255); // Light blue
              doc.rect(10, y-5, 190, 30, 'F');
              
              doc.setFont("helvetica", "bold");
              doc.setFontSize(12);
              doc.text(`Activity ${i+1}: ${act.title}`, 15, y+2);
              y += 10;
              
              doc.setFont("helvetica", "normal");
              doc.setFontSize(10);
              const desc = doc.splitTextToSize(act.description, 180);
              doc.text(desc, 15, y);
              y += (desc.length * 5) + 15;
          });
      }

      doc.save(`${activeItem.title}_FullGuide.pdf`);
      setShowDownloadMenu(false);
  };

  return (
    <div className="flex h-full gap-6 overflow-hidden flex-col md:flex-row relative">
        
        {/* Toast Notification */}
        {showShareToast && (
            <div className="fixed top-4 right-4 bg-[#001d3d] text-white px-6 py-3 rounded-xl shadow-xl z-[100] animate-fade-in flex items-center gap-2">
                <LinkIcon size={16} /> Link copied to clipboard!
            </div>
        )}

        {/* Mobile History Toggle Bar */}
        <div className="md:hidden flex items-center justify-between bg-white p-4 rounded-2xl border border-[#3e2723]/10 shadow-sm flex-shrink-0">
            <div className="flex flex-col">
                <span className="text-xs font-bold text-[#3e2723]/60 uppercase">Current Topic</span>
                <span className="font-bold text-[#3e2723] truncate max-w-[200px]">{activeItem?.title || "No Topic Selected"}</span>
            </div>
            <button 
                onClick={() => setShowMobileHistory(true)}
                className="flex items-center gap-2 bg-[#001d3d]/5 text-[#001d3d] px-4 py-2 rounded-xl font-bold text-sm"
            >
                <History size={16} /> History
            </button>
        </div>

        {/* Mobile History Drawer */}
        {showMobileHistory && (
             <div className="fixed inset-0 z-[60] bg-black/50 backdrop-blur-sm flex justify-end md:hidden">
                 <div className="w-80 h-full bg-white shadow-2xl p-4 animate-slide-in-right flex flex-col">
                    <div className="flex justify-between items-center mb-6 border-b border-[#3e2723]/10 pb-4">
                       <h3 className="font-bold text-lg font-display text-[#3e2723]">Study History</h3>
                       <button onClick={() => setShowMobileHistory(false)} className="p-2 hover:bg-slate-100 rounded-full"><X size={24}/></button>
                    </div>
                    <div className="flex-1 overflow-y-auto space-y-2">
                        {aiHistory.length === 0 && <p className="text-sm text-center text-gray-500 mt-10">No history available.</p>}
                        {aiHistory.map(item => (
                            <div 
                                key={item.id} 
                                onClick={() => { 
                                    setActiveItem(item); 
                                    setQuizQuestionIdx(0); 
                                    setQuizScore(0); 
                                    setShowQuizScore(false); 
                                    setShowMobileHistory(false);
                                }}
                                className={`p-3 rounded-lg cursor-pointer flex justify-between items-center ${activeItem?.id === item.id ? 'bg-[#001d3d] text-white' : 'bg-slate-50 text-[#3e2723]'}`}
                            >
                                <div className="min-w-0">
                                    <p className="text-sm font-bold truncate">{item.title}</p>
                                    <p className={`text-xs ${activeItem?.id === item.id ? 'text-white/60' : 'text-[#3e2723]/60'}`}>{new Date(item.timestamp).toLocaleDateString()}</p>
                                </div>
                                <button 
                                   onClick={(e) => { e.stopPropagation(); deleteAiResult(item.id); if(activeItem?.id === item.id) setActiveItem(null); }}
                                   className={`p-2 rounded-md ${activeItem?.id === item.id ? 'text-red-300' : 'text-red-400'}`}
                                >
                                   <Trash2 size={16} />
                                </button>
                            </div>
                        ))}
                    </div>
                 </div>
             </div>
        )}

        {/* Desktop Sidebar */}
        <div className="hidden md:flex flex-col w-64 bg-white border border-[#3e2723]/10 rounded-2xl overflow-hidden flex-shrink-0 h-full">
            <div className="flex border-b border-[#3e2723]/10">
                <button 
                  onClick={() => setShowOfflineSection(false)}
                  className={`flex-1 px-2 py-3 text-sm font-bold transition-colors whitespace-nowrap ${!showOfflineSection ? 'bg-[#f0f2f5] text-[#001d3d]' : 'text-[#3e2723]/60 hover:bg-slate-50'}`}
                >
                    Cloud History
                </button>
                <button 
                  onClick={() => setShowOfflineSection(true)}
                  className={`flex-1 px-2 py-3 text-sm font-bold transition-colors whitespace-nowrap ${showOfflineSection ? 'bg-[#f0f2f5] text-[#001d3d]' : 'text-[#3e2723]/60 hover:bg-slate-50'}`}
                >
                    Offline Docs
                </button>
            </div>
            
            <div className="flex-1 overflow-y-auto p-2 space-y-2">
                {!showOfflineSection ? (
                    <>
                    {aiHistory.length === 0 && <p className="text-xs text-center text-gray-400 mt-4">No study material yet.</p>}
                    {aiHistory.map(item => (
                        <div 
                            key={item.id} 
                            onClick={() => { setActiveItem(item); setQuizQuestionIdx(0); setQuizScore(0); setShowQuizScore(false); }}
                            className={`p-3 rounded-lg cursor-pointer group transition-colors flex justify-between items-center ${activeItem?.id === item.id ? 'bg-[#001d3d] text-white' : 'hover:bg-[#f0f2f5] text-[#3e2723]'}`}
                        >
                            <div className="min-w-0 flex-1">
                                <p className="text-sm font-bold truncate">{item.title}</p>
                                <p className={`text-xs ${activeItem?.id === item.id ? 'text-white/60' : 'text-[#3e2723]/60'}`}>{new Date(item.timestamp).toLocaleDateString()}</p>
                            </div>
                            <button 
                            onClick={(e) => { e.stopPropagation(); deleteAiResult(item.id); if(activeItem?.id === item.id) setActiveItem(null); }}
                            className={`p-1.5 rounded-md transition-all opacity-0 group-hover:opacity-100 flex-shrink-0 ${activeItem?.id === item.id ? 'text-red-300 hover:text-white hover:bg-red-500' : 'text-red-400 hover:bg-red-100'}`}
                            >
                            <Trash2 size={14} />
                            </button>
                        </div>
                    ))}
                    </>
                ) : (
                    <>
                    {offlineDocs.length === 0 && <p className="text-xs text-center text-gray-400 mt-4">No offline docs found.</p>}
                    {offlineDocs.map((item, idx) => (
                        <div 
                            key={item.key} 
                            onClick={() => { setActiveItem(item.doc); setQuizQuestionIdx(0); setQuizScore(0); setShowQuizScore(false); }}
                            className={`p-3 rounded-lg cursor-pointer group transition-colors flex justify-between items-center border border-dashed border-[#3e2723]/20 ${activeItem?.title === item.doc.title ? 'bg-[#f0fdf4] text-[#3e2723] border-green-500' : 'hover:bg-[#f0f2f5] text-[#3e2723]'}`}
                        >
                            <div className="w-full flex gap-2 items-start overflow-hidden">
                                <WifiOff size={16} className="text-green-600 mt-1 flex-shrink-0"/>
                                <div className="min-w-0 flex-1">
                                    <p className="text-sm font-bold truncate leading-tight">{item.doc.title}</p>
                                    <p className="text-xs text-[#3e2723]/60 mt-0.5">Offline Copy</p>
                                </div>
                            </div>
                            {/* Offline Delete Button */}
                            <button 
                                onClick={(e) => { e.stopPropagation(); handleDeleteOffline(item.key); }}
                                className="p-1.5 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-md opacity-0 group-hover:opacity-100 transition-all flex-shrink-0"
                                title="Delete from Offline"
                            >
                                <Trash2 size={14} />
                            </button>
                        </div>
                    ))}
                    </>
                )}
            </div>
        </div>

        {/* Main Content Area */}
        <div className="flex-1 flex flex-col min-w-0 bg-[#f8fafc] rounded-3xl border border-[#3e2723]/10 overflow-hidden h-[calc(100vh-200px)] md:h-auto relative">
             
            {!hasContent ? (
                <div className="flex flex-col items-center justify-center h-full text-[#3e2723]/60 font-display p-6 text-center space-y-4">
                    <div className="p-6 bg-white rounded-full shadow-sm">
                        <FileText size={48} className="text-[#3e2723]/40" />
                    </div>
                    <h3 className="text-2xl font-bold text-[#3e2723]">Your <span className="text-[#001d3d]">Toolkit</span> is Empty</h3>
                    <p className="max-w-md">Generate study guides, flashcards, and quizzes in the AI Studio to populate your toolkit.</p>
                    <button 
                        onClick={() => navigate('/generator')}
                        className="mt-4 px-6 py-3 bg-[#001d3d] text-white rounded-full font-bold flex items-center gap-2 hover:bg-[#002855] transition-colors"
                    >
                        Go to AI Studio <ArrowRight size={18} />
                    </button>
                </div>
            ) : (
             <>
             
            {/* Navigation Tabs with Download/Share Button Inline */}
            <div className="bg-white border-b border-[#3e2723]/10 px-4 md:px-6 py-4 flex items-center justify-between gap-4">
                <div className="flex items-center gap-4 overflow-x-auto no-scrollbar flex-1">
                    <button onClick={() => setViewMode('CARDS')} className={`flex items-center gap-2 px-4 py-2 rounded-full font-bold transition-all whitespace-nowrap flex-shrink-0 ${viewMode === 'CARDS' ? 'bg-[#001d3d] text-white shadow-md' : 'text-[#3e2723]/60 hover:bg-gray-100'}`}>
                        <RotateCw size={18} /> Flashcards
                    </button>
                    <button onClick={() => setViewMode('MINDMAP')} className={`flex items-center gap-2 px-4 py-2 rounded-full font-bold transition-all whitespace-nowrap flex-shrink-0 ${viewMode === 'MINDMAP' ? 'bg-[#001d3d] text-white shadow-md' : 'text-[#3e2723]/60 hover:bg-gray-100'}`}>
                        <BrainCircuit size={18} /> Mind Map
                    </button>
                    <button onClick={() => setViewMode('TEST')} className={`flex items-center gap-2 px-4 py-2 rounded-full font-bold transition-all whitespace-nowrap flex-shrink-0 ${viewMode === 'TEST' ? 'bg-[#001d3d] text-white shadow-md' : 'text-[#3e2723]/60 hover:bg-gray-100'}`}>
                        <CheckSquare size={18} /> Test
                    </button>
                    <button onClick={() => setViewMode('ACTIVITIES')} className={`flex items-center gap-2 px-4 py-2 rounded-full font-bold transition-all whitespace-nowrap flex-shrink-0 ${viewMode === 'ACTIVITIES' ? 'bg-[#001d3d] text-white shadow-md' : 'text-[#3e2723]/60 hover:bg-gray-100'}`}>
                        <ActivityIcon size={18} /> Activities
                    </button>
                    <button onClick={() => setViewMode('SUMMARY')} className={`flex items-center gap-2 px-4 py-2 rounded-full font-bold transition-all whitespace-nowrap flex-shrink-0 ${viewMode === 'SUMMARY' ? 'bg-[#001d3d] text-white shadow-md' : 'text-[#3e2723]/60 hover:bg-gray-100'}`}>
                        <FileText size={18} /> Resume
                    </button>
                </div>

                {/* Actions Group (Share & Download) */}
                <div className="flex items-center gap-2 flex-shrink-0">
                    <button 
                        onClick={handleShare}
                        className="flex items-center gap-2 px-4 py-2 bg-white text-[#3e2723] border border-[#3e2723]/10 rounded-full font-bold text-sm transition-all shadow-sm hover:bg-gray-50"
                        title="Copy Link"
                    >
                        <Share2 size={16} /> <span className="hidden sm:inline">Share</span>
                    </button>

                    <div className="relative">
                        <button 
                            onClick={() => setShowDownloadMenu(!showDownloadMenu)}
                            className="flex items-center gap-2 px-4 py-2 bg-[#001d3d] text-white rounded-full font-bold text-sm transition-all shadow-md hover:bg-[#002855]"
                        >
                            <Download size={16} /> <span className="hidden sm:inline">Download</span>
                        </button>
                        
                        {showDownloadMenu && (
                            <div className="absolute right-0 mt-2 w-48 bg-white rounded-xl shadow-xl border border-[#3e2723]/10 overflow-hidden animate-fade-in z-50">
                                <button onClick={handleDownloadSummary} className="w-full text-left px-4 py-3 hover:bg-[#f0f2f5] text-[#3e2723] text-sm font-medium border-b border-[#3e2723]/5 flex items-center gap-2">
                                    <FileText size={14} /> Summary PDF
                                </button>
                                <button onClick={handleDownloadFlashcards} className="w-full text-left px-4 py-3 hover:bg-[#f0f2f5] text-[#3e2723] text-sm font-medium border-b border-[#3e2723]/5 flex items-center gap-2">
                                    <RotateCw size={14} /> Flashcards PDF
                                </button>
                                <button onClick={handleDownloadQuiz} className="w-full text-left px-4 py-3 hover:bg-[#f0f2f5] text-[#3e2723] text-sm font-medium border-b border-[#3e2723]/5 flex items-center gap-2">
                                    <CheckSquare size={14} /> Quiz PDF
                                </button>
                                <button onClick={handleDownloadMindmap} className="w-full text-left px-4 py-3 hover:bg-[#f0f2f5] text-[#3e2723] text-sm font-medium border-b border-[#3e2723]/5 flex items-center gap-2">
                                    <BrainCircuit size={14} /> Mind Map PDF
                                </button>
                                <button onClick={handleDownloadActivities} className="w-full text-left px-4 py-3 hover:bg-[#f0f2f5] text-[#3e2723] text-sm font-medium border-b border-[#3e2723]/5 flex items-center gap-2">
                                    <ActivityIcon size={14} /> Activities PDF
                                </button>
                                <button onClick={handleDownloadAll} className="w-full text-left px-4 py-3 hover:bg-[#f0f2f5] text-[#3e2723] text-sm font-bold bg-[#f0f9ff] flex items-center gap-2">
                                    <Layers size={14} /> Full Guide PDF
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* View Content */}
            <div className="flex-1 overflow-y-auto p-4 md:p-8">
                
                {/* 1. FLASHCARDS */}
                {viewMode === 'CARDS' && (
                    <div className="flex flex-col items-center justify-center min-h-[50vh] max-w-2xl mx-auto space-y-8">
                        <div className="relative w-full h-80 md:h-96 perspective-1000 cursor-pointer group" onClick={() => setIsFlipped(!isFlipped)}>
                            <div className={`relative w-full h-full transition-transform duration-500 transform-style-3d ${isFlipped ? 'rotate-y-180' : ''}`}>
                                <div className="absolute w-full h-full backface-hidden bg-white rounded-3xl shadow-xl border-2 border-slate-100 flex flex-col items-center justify-center p-8 text-center hover:border-[#001d3d]/30 transition-colors">
                                    <div className="absolute top-6 right-6 text-xs font-bold text-[#001d3d]/40 uppercase tracking-widest">Card {currentCardIndex + 1} / {cards.length}</div>
                                    <p className="text-2xl md:text-3xl font-bold text-[#3e2723] font-display">{cards[currentCardIndex]?.front}</p>
                                    <div className="absolute bottom-6 text-[#3e2723]/40 text-sm flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity"><RotateCw size={14} /> Tap to flip</div>
                                </div>
                                <div className="absolute w-full h-full backface-hidden rotate-y-180 bg-[#001d3d] rounded-3xl shadow-xl flex flex-col items-center justify-center p-8 text-center text-white">
                                    <p className="text-xl md:text-2xl leading-relaxed font-display">{cards[currentCardIndex]?.back}</p>
                                </div>
                            </div>
                        </div>
                        <div className="flex justify-center items-center gap-6">
                            <button onClick={(e) => { e.stopPropagation(); handlePrevCard(); }} className="p-4 rounded-full bg-white shadow-md border border-[#3e2723]/10 hover:scale-105 transition-all text-[#3e2723]"><ChevronLeft size={24} /></button>
                            <button onClick={(e) => { e.stopPropagation(); handleNextCard(); }} className="p-4 rounded-full bg-[#001d3d] shadow-lg shadow-blue-900/20 hover:scale-105 transition-all text-white"><ChevronRight size={24} /></button>
                        </div>
                    </div>
                )}
                
                {/* 2. MIND MAP */}
                {viewMode === 'MINDMAP' && (
                    <div id="mindmap-view" className="h-full flex items-center justify-center overflow-auto">
                         {/* Wrapper to identify content for full-size PDF capture */}
                         <div id="mindmap-content" className="flex flex-col items-center gap-8 min-w-[600px] p-4 bg-white/50 rounded-xl">
                            <div className="bg-[#001d3d] text-white px-8 py-4 rounded-2xl shadow-lg text-xl font-bold font-display border-4 border-white">
                                {activeItem!.title}
                            </div>
                            <div className="h-8 w-1 bg-[#3e2723]/20"></div>
                            <div className="flex gap-8 items-start">
                                {activeItem!.outline.slice(0, 3).map((point, idx) => (
                                    <div key={idx} className="flex flex-col items-center gap-4 flex-1">
                                        <div className="w-full h-1 bg-[#3e2723]/20 mb-[-1rem]"></div>
                                        <div className="h-4 w-1 bg-[#3e2723]/20"></div>
                                        <div className="bg-white border-2 border-[#001d3d] text-[#001d3d] px-6 py-3 rounded-xl shadow-md font-bold text-center font-display w-48">
                                            {point.point}
                                        </div>
                                        <div className="h-4 w-1 bg-[#3e2723]/20"></div>
                                        <div className="flex flex-col gap-2 w-full">
                                            {point.subpoints.slice(0, 2).map((sub, sIdx) => (
                                                <div key={sIdx} className="bg-yellow-50 border border-yellow-200 p-2 rounded-lg text-xs text-center text-[#3e2723]">
                                                    {sub}
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                )}

                {/* 3. TEST / QUIZ */}
                {viewMode === 'TEST' && (
                    <div className="max-w-2xl mx-auto h-full flex items-center">
                        {(!activeItem!.quiz || activeItem!.quiz.length === 0) ? (
                            <div className="text-center w-full"><p>No quiz generated for this topic.</p></div>
                        ) : showQuizScore ? (
                             <div className="bg-white rounded-2xl shadow-lg border border-[#3e2723]/20 p-8 md:p-12 text-center space-y-6 w-full">
                                <h2 className="text-2xl font-bold text-[#3e2723]">Test Complete!</h2>
                                <div className="text-6xl font-black text-[#001d3d] font-display">{quizScore} / {activeItem!.quiz.length}</div>
                                <button onClick={() => { setShowQuizScore(false); setQuizScore(0); setQuizQuestionIdx(0); }} className="px-6 py-3 bg-[#001d3d] text-white rounded-xl font-bold">Retry</button>
                             </div>
                        ) : (
                            <div className="bg-white rounded-2xl shadow-lg border border-[#3e2723]/20 overflow-hidden w-full">
                                <div className="bg-[#001d3d] p-6 text-white flex justify-between">
                                    <span className="font-bold">Question {quizQuestionIdx + 1}/{activeItem!.quiz.length}</span>
                                    <span>Score: {quizScore}</span>
                                </div>
                                <div className="p-8">
                                    <h3 className="text-xl font-bold mb-6">{activeItem!.quiz[quizQuestionIdx].question}</h3>
                                    <div className="space-y-3">
                                        {activeItem!.quiz[quizQuestionIdx].options.map((opt, i) => (
                                            <button key={i} onClick={() => setQuizSelected(i)} className={`w-full text-left p-4 rounded-xl border-2 font-medium ${quizSelected === i ? 'border-[#001d3d] bg-[#001d3d]/5' : 'border-transparent bg-slate-50'}`}>
                                                {opt}
                                            </button>
                                        ))}
                                    </div>
                                    <div className="mt-8 flex justify-end">
                                        <button onClick={handleQuizNext} disabled={quizSelected === null} className="px-8 py-3 bg-[#001d3d] text-white rounded-xl font-bold disabled:opacity-50">Next</button>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {/* 4. ACTIVITIES */}
                {viewMode === 'ACTIVITIES' && (
                    <div className="grid md:grid-cols-2 gap-8">
                        {activeItem!.activities.map((act, idx) => {
                          const isCompleted = (completedActivities[activeItem!.id] || []).includes(idx);
                          
                          return (
                          <div key={idx} className={`bg-white rounded-3xl shadow-xl border-b-8 overflow-hidden transition-all ${isCompleted ? 'border-yellow-400' : 'border-[#001d3d]'}`}>
                            <div className={`p-6 ${idx % 2 === 0 ? 'bg-[#ffedd5]' : 'bg-[#e0f2fe]'}`}>
                              <div className="flex items-center justify-between mb-4">
                                <div className="p-3 bg-white rounded-xl shadow-sm">
                                  {idx % 2 === 0 ? <Trophy className="text-orange-500" size={32} /> : <Gamepad2 className="text-blue-500" size={32} />}
                                </div>
                                <div className="bg-white/50 px-3 py-1 rounded-full text-xs font-bold text-[#3e2723]/60 uppercase tracking-wide">Activity #{idx + 1}</div>
                              </div>
                              <h3 className="text-2xl font-bold text-[#3e2723] font-display leading-tight">{act.title}</h3>
                            </div>
                            <div className="p-8">
                              <p className="text-lg text-[#3e2723] font-medium leading-relaxed font-display">{act.description}</p>
                              <div className="mt-8 pt-6 border-t border-[#3e2723]/10 flex justify-between items-center">
                                <button 
                                  onClick={() => toggleActivity(idx)}
                                  className={`px-6 py-2 rounded-full font-bold font-display transition-all flex items-center gap-2 shadow-sm transform active:scale-95 ${
                                      isCompleted 
                                      ? 'bg-yellow-400 text-[#3e2723] hover:bg-yellow-500' 
                                      : 'bg-[#001d3d] text-white hover:bg-[#002855]'
                                  }`}
                                >
                                  {isCompleted ? (
                                     <> <Star size={18} className="fill-[#3e2723] text-[#3e2723]" /> Great Job! </>
                                  ) : (
                                     <> <Star size={18} className="fill-transparent" /> I did it! </>
                                  )}
                                </button>
                              </div>
                            </div>
                          </div>
                        )})}
                    </div>
                )}

                {/* 5. SUMMARY (RESUME) */}
                {viewMode === 'SUMMARY' && (
                    <div className="max-w-3xl mx-auto space-y-6">
                        <div className="bg-white p-8 rounded-2xl shadow-sm border border-[#3e2723]/10">
                             <div className="flex justify-between items-center mb-6">
                                 <h2 className="text-3xl font-bold text-[#3e2723] font-display">Resume</h2>
                                 <button onClick={toggleAudio} className={`flex items-center gap-2 px-4 py-2 rounded-full font-bold transition-all ${isPlayingAudio ? 'bg-red-100 text-red-600' : 'bg-[#001d3d] text-white'}`}>
                                    {isPlayingAudio ? <><PauseCircle size={20}/> Stop</> : <><Volume2 size={20}/> Read Aloud</>}
                                 </button>
                             </div>
                             <div className="prose prose-lg text-[#3e2723]/80 leading-relaxed font-serif">
                                <p>{activeItem!.summary}</p>
                             </div>
                        </div>
                    </div>
                )}
            </div>
            </>
            )}
        </div>
        <style>{`
            .perspective-1000 { perspective: 1000px; }
            .transform-style-3d { transform-style: preserve-3d; }
            .backface-hidden { backface-visibility: hidden; }
            .rotate-y-180 { transform: rotateY(180deg); }
            .no-scrollbar::-webkit-scrollbar { display: none; }
            .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
        `}</style>
    </div>
  );
};

export default Toolkit;