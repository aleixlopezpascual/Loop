import React, { useState, useRef, useEffect, useContext } from "react";
import {
  Save,
  Mic,
  MicOff,
  Palette,
  Camera,
  Clock,
  X,
  Download,
  Eraser,
  Trash2,
  Plus,
  Users,
  PenTool,
  Search,
  BookOpen,
  Tag,
  Heart,
  RotateCw,
  LayoutGrid,
  Square,
  Maximize,
  Minimize,
  Maximize2,
  Menu,
  Upload,
  ExternalLink,
} from "lucide-react";
import { AppContext } from "../App";
import { Note } from "../types";
import { jsPDF } from "jspdf";

// Mock Community Data
const MOCK_POSTS = [
  {
    id: "1",
    title: "Biology - Cell Structure Notes",
    author: "Sarah J.",
    likes: 124,
    tags: ["Science", "Biology", "Grade 8"],
    description: "Detailed notes on animal vs plant cells with diagrams.",
  },
  {
    id: "2",
    title: "Calculus I - Limits Cheat Sheet",
    author: "Mike T.",
    likes: 89,
    tags: ["Math", "University", "Calculus"],
    description: "Quick reference for limits and continuity theorems.",
  },
  {
    id: "3",
    title: "Ancient Rome History",
    author: "Emma W.",
    likes: 210,
    tags: ["History", "Rome", "Grade 5"],
    description: "Fun facts about gladiators and emperors!",
  },
  {
    id: "4",
    title: "Python Programming Basics",
    author: "Dev A.",
    likes: 156,
    tags: ["CS", "Coding", "Beginner"],
    description: "Variables, loops, and functions explained simply.",
  },
];

const SmartNotebook: React.FC = () => {
  const { state, addNote, deleteNote } = useContext(AppContext);
  const { notebookHistory } = state;

  const [activeTab, setActiveTab] = useState<"PERSONAL" | "COMMUNITY">("PERSONAL");

  // --- PERSONAL NOTEBOOK STATE ---
  const [noteContent, setNoteContent] = useState("");
  const [title, setTitle] = useState("");
  const [attachments, setAttachments] = useState<string[]>([]);
  const [isListening, setIsListening] = useState(false);
  const [showCanvas, setShowCanvas] = useState(false);

  // Layout State
  const [isLargeView, setIsLargeView] = useState(false);
  const [isCanvasFullscreen, setIsCanvasFullscreen] = useState(false);
  const [viewingImage, setViewingImage] = useState<string | null>(null);
  const [showMobileHistory, setShowMobileHistory] = useState(false);

  // Community State
  const [communityPosts, setCommunityPosts] = useState(MOCK_POSTS);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [newPostTitle, setNewPostTitle] = useState("");
  const [newPostDesc, setNewPostDesc] = useState("");

  const cameraInputRef = useRef<HTMLInputElement>(null);
  type SpeechRecognitionResultLike = {
    isFinal: boolean;
    0?: { transcript?: string };
  };

  type SpeechRecognitionEventLike = {
    resultIndex: number;
    results: SpeechRecognitionResultLike[];
  };

  type SpeechRecognitionErrorEventLike = {
    error?: string;
  };

  type SpeechRecognitionInstance = {
    start: () => void;
    stop: () => void;
    continuous: boolean;
    interimResults: boolean;
    onresult: ((event: SpeechRecognitionEventLike) => void) | null;
    onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  };

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  // Canvas Refs
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [brushColor, setBrushColor] = useState("#000000");
  const [brushSize, setBrushSize] = useState(5);
  const [isDrawing, setIsDrawing] = useState(false);

  // Initialize Speech Recognition
  useEffect(() => {
    const SpeechRecognitionCtor =
      (
        window as Window & {
          SpeechRecognition?: new () => SpeechRecognitionInstance;
          webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
        }
      ).SpeechRecognition ||
      (
        window as Window & {
          SpeechRecognition?: new () => SpeechRecognitionInstance;
          webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
        }
      ).webkitSpeechRecognition;

    if (SpeechRecognitionCtor) {
      recognitionRef.current = new SpeechRecognitionCtor();
      recognitionRef.current.continuous = true;
      recognitionRef.current.interimResults = true;

      recognitionRef.current.onresult = (event) => {
        let interimTranscript = "";
        let finalTranscript = "";

        for (let i = event.resultIndex; i < event.results.length; ++i) {
          if (event.results[i].isFinal) {
            finalTranscript += event.results[i][0]?.transcript ?? "";
          } else {
            interimTranscript += event.results[i][0]?.transcript ?? "";
          }
        }
        if (finalTranscript) {
          setNoteContent((prev) => prev + " " + finalTranscript);
        }
      };

      recognitionRef.current.onerror = (event) => {
        console.error("Speech recognition error", event.error);
        setIsListening(false);
      };
    }
  }, []);

  const toggleListening = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
    } else {
      recognitionRef.current?.start();
      setIsListening(true);
    }
  };

  const handleCameraCapture = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const reader = new FileReader();
      reader.onload = () => {
        if (reader.result) {
          setAttachments((prev) => [...prev, reader.result as string]);
        }
      };
      reader.readAsDataURL(e.target.files[0]);
    }
  };

  const removeAttachment = (index: number) => {
    setAttachments((prev) => prev.filter((_, i) => i !== index));
  };

  // Permanently rotate image 90 deg and update state
  const rotateImage = (index: number) => {
    const src = attachments[index];
    const img = new Image();
    img.src = src;
    img.onload = () => {
      const canvas = document.createElement("canvas");
      // Swap dimensions
      canvas.width = img.height;
      canvas.height = img.width;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.translate(canvas.width / 2, canvas.height / 2);
        ctx.rotate((90 * Math.PI) / 180);
        ctx.drawImage(img, -img.width / 2, -img.height / 2);
        const newBase64 = canvas.toDataURL();
        const newAttachments = [...attachments];
        newAttachments[index] = newBase64;
        setAttachments(newAttachments);
      }
    };
  };

  const handleSave = () => {
    if (!title && !noteContent && attachments.length === 0) return;
    const newNote: Note = {
      id: Date.now().toString(),
      title: title || "Untitled Note",
      date: new Date().toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      content: noteContent,
      attachments: attachments,
    };
    addNote(newNote);
    // Clear form
    setTitle("");
    setNoteContent("");
    setAttachments([]);
  };

  const loadNote = (note: Note) => {
    setActiveTab("PERSONAL");
    setTitle(note.title);
    setNoteContent(note.content);
    setAttachments(note.attachments);
    setShowMobileHistory(false);
  };

  const handleDownloadPDF = () => {
    if (state.userProfile.email) {
      alert(`Sending a copy to ${state.userProfile.email} and downloading PDF...`);
    } else {
      alert(`Downloading PDF... (No email set in Settings)`);
    }

    const doc = new jsPDF();
    doc.setFontSize(22);
    doc.text(title || "Untitled Note", 10, 15);
    doc.setFontSize(10);
    doc.text(`Date: ${new Date().toLocaleDateString()}`, 10, 22);

    let yPos = 35;

    // 1. IMAGES FIRST (Matching UI Order)
    if (attachments.length > 0) {
      doc.setFontSize(14);
      doc.text("Attachments", 10, yPos);
      yPos += 10;

      attachments.forEach((imgData, index) => {
        // Add new page if not enough space (A4 height is ~297mm)
        if (yPos > 240) {
          doc.addPage();
          yPos = 20;
        }

        try {
          const imgProps = doc.getImageProperties(imgData);
          // Scale to fit width (max 190mm)
          const pdfWidth = 150;
          const pdfHeight = (imgProps.height * pdfWidth) / imgProps.width;

          // Check if image height fits
          if (yPos + pdfHeight > 280) {
            doc.addPage();
            yPos = 20;
          }

          doc.addImage(imgData, "JPEG", 10, yPos, pdfWidth, pdfHeight);
          yPos += pdfHeight + 10;
        } catch (e) {
          console.error("Error adding image to PDF", e);
          doc.text(`[Image ${index + 1} could not be loaded]`, 10, yPos);
          yPos += 10;
        }
      });

      yPos += 10; // Spacer after images
    }

    // 2. TEXT CONTENT
    if (noteContent) {
      doc.setFontSize(14);
      if (yPos > 270) {
        doc.addPage();
        yPos = 20;
      }
      doc.text("Notes", 10, yPos);
      yPos += 10;
      doc.setFontSize(12);

      const splitText = doc.splitTextToSize(noteContent, 180);

      splitText.forEach((line: string) => {
        if (yPos > 280) {
          doc.addPage();
          yPos = 20;
        }
        doc.text(line, 10, yPos);
        yPos += 7; // Line height
      });
    }

    doc.save(`${title || "Leko_Note"}.pdf`);
  };

  const handleShareNote = () => {
    if (!newPostTitle || !newPostDesc) return;

    const newPost = {
      id: Date.now().toString(),
      title: newPostTitle,
      author: state.userProfile.name || "Student",
      likes: 0,
      tags: ["Community", "Shared"],
      description: newPostDesc,
    };

    setCommunityPosts([newPost, ...communityPosts]);
    setShowUploadModal(false);
    setNewPostTitle("");
    setNewPostDesc("");
  };

  // --- CANVAS FUNCTIONS ---
  const initCanvas = () => {
    const canvas = canvasRef.current;
    if (canvas) {
      canvas.width = canvas.offsetWidth;
      canvas.height = canvas.offsetHeight;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
    }
  };

  useEffect(() => {
    if (showCanvas) {
      setTimeout(initCanvas, 100);
    }
  }, [showCanvas]);

  // Toggle canvas fullscreen but PRESERVE content
  const toggleCanvasFullscreen = () => {
    const canvas = canvasRef.current;
    let dataUrl: string | null = null;

    if (canvas) {
      dataUrl = canvas.toDataURL();
    }

    setIsCanvasFullscreen((prev) => !prev);

    // We must wait for the DOM layout change (absolute <-> fixed) to finish
    // so offsetWidth/Height are updated before we resize the canvas bitmap.
    setTimeout(() => {
      const newCanvas = canvasRef.current;
      if (newCanvas) {
        // Update canvas resolution to match new screen size
        newCanvas.width = newCanvas.offsetWidth;
        newCanvas.height = newCanvas.offsetHeight;

        const ctx = newCanvas.getContext("2d");
        if (ctx) {
          // Re-fill white background (resizing clears canvas)
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, newCanvas.width, newCanvas.height);

          // Draw back the saved image
          if (dataUrl) {
            const img = new Image();
            img.onload = () => {
              // Draw at 0,0 - Effectively "extending" the canvas if getting bigger
              ctx.drawImage(img, 0, 0);
            };
            img.src = dataUrl;
          }
        }
      }
    }, 100);
  };

  const closeCanvas = () => {
    setShowCanvas(false);
    setIsCanvasFullscreen(false);
  };

  const startDrawing = (
    e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>
  ) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    setIsDrawing(true);
    const { offsetX, offsetY } = getCoordinates(e, canvas);
    ctx.beginPath();
    ctx.moveTo(offsetX, offsetY);
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const { offsetX, offsetY } = getCoordinates(e, canvas);
    ctx.lineTo(offsetX, offsetY);
    ctx.strokeStyle = brushColor;
    ctx.lineWidth = brushSize;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.stroke();
  };

  const stopDrawing = () => setIsDrawing(false);

  const getCoordinates = (e: React.MouseEvent | React.TouchEvent, canvas: HTMLCanvasElement) => {
    if ("touches" in e) {
      const rect = canvas.getBoundingClientRect();
      return {
        offsetX: e.touches[0].clientX - rect.left,
        offsetY: e.touches[0].clientY - rect.top,
      };
    }
    return {
      offsetX: (e as React.MouseEvent).nativeEvent.offsetX,
      offsetY: (e as React.MouseEvent).nativeEvent.offsetY,
    };
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
    }
  };

  const insertDrawing = () => {
    const canvas = canvasRef.current;
    if (canvas) {
      const dataUrl = canvas.toDataURL();
      setAttachments((prev) => [...prev, dataUrl]);
      closeCanvas();
    }
  };

  const colors = [
    "#000000",
    "#ef4444",
    "#f97316",
    "#eab308",
    "#22c55e",
    "#3b82f6",
    "#a855f7",
    "#ffffff",
  ];

  // --- COMMUNITY LOGIC ---
  const filteredPosts = communityPosts;

  return (
    <div className="flex flex-col h-[calc(100vh-120px)] space-y-4">
      {/* Scrollbar hiding styles */}
      <style>{`
        .no-scrollbar::-webkit-scrollbar {
          display: none;
        }
        .no-scrollbar {
          -ms-overflow-style: none;
          scrollbar-width: none;
        }
      `}</style>

      {/* Top Navigation Tabs - No border */}
      <div className="flex items-center gap-4 bg-white p-2 rounded-2xl w-fit shadow-sm mx-auto md:mx-0">
        <button
          onClick={() => setActiveTab("PERSONAL")}
          className={`flex items-center gap-2 px-6 py-2 rounded-xl font-bold transition-all ${activeTab === "PERSONAL" ? "bg-blue-600 text-white shadow-md" : "text-[#3e2723]/60 hover:bg-slate-50"}`}
        >
          <PenTool size={18} /> My Notes
        </button>
        <button
          onClick={() => setActiveTab("COMMUNITY")}
          className={`flex items-center gap-2 px-6 py-2 rounded-xl font-bold transition-all ${activeTab === "COMMUNITY" ? "bg-blue-600 text-white shadow-md" : "text-[#3e2723]/60 hover:bg-slate-50"}`}
        >
          <Users size={18} /> Community
        </button>
      </div>

      <div className="flex flex-1 gap-6 p-4 rounded-3xl bg-white text-[#3e2723] overflow-hidden">
        {/* Desktop Sidebar (Only relevant for Personal Notebook history) */}
        {activeTab === "PERSONAL" && (
          <div className="hidden md:flex flex-col w-64 bg-[#f0f2f5] border border-[#3e2723]/10 rounded-2xl overflow-hidden flex-shrink-0">
            <div className="p-4 bg-[#001d3d]/5 border-b border-[#3e2723]/10 flex justify-between items-center">
              <h3 className="font-bold text-[#3e2723] font-display flex items-center gap-2">
                <Clock size={16} /> History
              </h3>
              <button
                onClick={() => {
                  setTitle("");
                  setNoteContent("");
                  setAttachments([]);
                }}
                className="p-1 hover:bg-[#3e2723]/10 rounded"
              >
                <Plus size={16} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-2 space-y-2">
              {notebookHistory.map((note) => (
                <div
                  key={note.id}
                  onClick={() => loadNote(note)}
                  className="p-3 hover:bg-white rounded-lg cursor-pointer group transition-colors flex justify-between items-center"
                >
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-[#3e2723] group-hover:text-[#001d3d] truncate">
                      {note.title}
                    </p>
                    <p className="text-xs text-[#3e2723]/60">{note.date}</p>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteNote(note.id);
                    }}
                    className="p-1.5 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-md opacity-0 group-hover:opacity-100 transition-all"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Mobile History Sidebar (Drawer) */}
        {showMobileHistory && activeTab === "PERSONAL" && (
          <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex justify-end md:hidden">
            <div className="w-80 h-full bg-white shadow-2xl p-4 animate-fade-in flex flex-col">
              <div className="flex justify-between items-center mb-6 border-b border-[#3e2723]/10 pb-4">
                <h3 className="font-bold text-lg font-display text-[#3e2723]">My Notes</h3>
                <button
                  onClick={() => setShowMobileHistory(false)}
                  className="p-2 hover:bg-slate-100 rounded-full"
                >
                  <X size={24} />
                </button>
              </div>
              <button
                onClick={() => {
                  setTitle("");
                  setNoteContent("");
                  setAttachments([]);
                  setShowMobileHistory(false);
                }}
                className="w-full py-3 bg-[#001d3d] text-white rounded-xl mb-4 font-bold flex items-center justify-center gap-2"
              >
                <Plus size={18} /> New Note
              </button>
              <div className="flex-1 overflow-y-auto space-y-2">
                {notebookHistory.map((note) => (
                  <div
                    key={note.id}
                    onClick={() => loadNote(note)}
                    className="p-3 bg-slate-50 rounded-lg cursor-pointer flex justify-between items-center"
                  >
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-[#3e2723] truncate">{note.title}</p>
                      <p className="text-xs text-[#3e2723]/60">{note.date}</p>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteNote(note.id);
                      }}
                      className="p-1.5 text-red-400"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Main Content Area */}
        <div className="flex-1 flex flex-col space-y-4 min-w-0 relative">
          {/* PERSONAL NOTEBOOK VIEW */}
          {activeTab === "PERSONAL" && (
            <>
              <div className="flex justify-between items-center">
                <div>
                  <div className="flex items-center gap-3">
                    <h1 className="text-3xl md:text-4xl font-extrabold text-[#3e2723] font-display">
                      Smart <span className="text-[#001d3d]">Notebook</span>
                    </h1>
                  </div>
                  <p className="text-[#3e2723]/60 font-display mt-1 text-sm md:text-base">
                    Write, draw, or speak your ideas.
                  </p>
                </div>

                <div className="flex gap-2">
                  {/* Mobile History Button */}
                  <button
                    onClick={() => setShowMobileHistory(true)}
                    className="md:hidden flex items-center justify-center bg-[#f0f2f5] text-[#3e2723] p-3 rounded-xl hover:bg-[#e5e7eb] transition-all"
                  >
                    <Menu size={20} />
                  </button>

                  <button
                    onClick={handleDownloadPDF}
                    className="flex items-center gap-2 bg-[#f0f2f5] text-[#3e2723] px-4 py-3 rounded-xl font-bold hover:bg-[#e5e7eb] transition-all"
                    title="Download PDF & Email"
                  >
                    <Download size={20} /> <span className="hidden lg:inline">PDF</span>
                  </button>
                  {/* Blue Save Button */}
                  <button
                    onClick={handleSave}
                    className="flex items-center gap-2 bg-blue-600 text-white px-6 py-3 rounded-xl font-bold shadow-lg hover:bg-blue-700 transition-all"
                  >
                    <Save size={20} /> <span className="hidden sm:inline">Save</span>
                  </button>
                </div>
              </div>

              {/* Notebook Interface - No Border - Reduced Shadow - Hidden Scrollbar */}
              <div className="flex-1 bg-white rounded-2xl shadow-sm overflow-hidden flex flex-col relative min-h-0">
                {/* Toolbar - No Border */}
                <div className="bg-[#f0f2f5] p-3 flex gap-2 pl-4 overflow-x-auto items-center no-scrollbar">
                  <button
                    onClick={toggleListening}
                    className={`p-2 rounded-lg transition-colors flex items-center gap-2 ${isListening ? "bg-red-100 text-red-600" : "hover:bg-white text-[#3e2723]"}`}
                  >
                    {isListening ? <MicOff size={20} /> : <Mic size={20} />}
                    {isListening && (
                      <span className="text-xs font-bold animate-pulse">Recording...</span>
                    )}
                  </button>

                  <div className="w-px bg-[#3e2723]/10 mx-2 h-6"></div>

                  <button
                    onClick={() => setShowCanvas(true)}
                    className={`p-2 rounded-lg transition-colors flex items-center gap-2 ${showCanvas ? "bg-[#001d3d] text-white" : "hover:bg-white text-[#3e2723]"}`}
                  >
                    <Palette size={20} /> <span className="inline text-xs font-bold">Draw</span>
                  </button>

                  <button
                    onClick={() => cameraInputRef.current?.click()}
                    className="p-2 hover:bg-white rounded-lg text-[#3e2723] transition-colors flex items-center gap-2"
                  >
                    <Camera size={20} />
                  </button>

                  <div className="flex-1"></div>

                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="hidden"
                    ref={cameraInputRef}
                    onChange={handleCameraCapture}
                  />
                </div>

                {/* Paper Area & Canvas Overlay */}
                <div className="flex-1 relative overflow-hidden">
                  {/* Added no-scrollbar class to main scrolling area */}
                  <div className="absolute inset-0 bg-[linear-gradient(#e5e7eb_1px,transparent_1px)] bg-[size:100%_2rem] p-8 overflow-y-auto no-scrollbar">
                    <input
                      type="text"
                      placeholder="Topic Title..."
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      className="w-full text-3xl font-bold bg-transparent border-none focus:ring-0 focus:outline-none appearance-none placeholder-[#3e2723]/30 text-[#3e2723] mb-4 font-display"
                    />

                    {/* Embedded Attachments (Drawings/Images) */}
                    {attachments.length > 0 && (
                      <div
                        className={`grid gap-4 mb-6 transition-all ${isLargeView ? "grid-cols-1" : "grid-cols-3 sm:grid-cols-4 md:grid-cols-6"}`}
                      >
                        {attachments.map((src, index) => (
                          <div
                            key={index}
                            className={`relative group bg-white rounded-lg overflow-hidden shadow-sm cursor-pointer ${isLargeView ? "w-full" : "aspect-square"}`}
                            onClick={() => setViewingImage(src)}
                          >
                            <img
                              src={src}
                              alt="Attachment"
                              className={`w-full object-contain ${isLargeView ? "" : "h-full object-cover"}`}
                            />

                            {/* Hover Overlay */}
                            <div className="absolute inset-0 flex items-center justify-center bg-black/10 opacity-0 group-hover:opacity-100 transition-opacity">
                              <Maximize2 className="text-white drop-shadow-md" size={24} />
                            </div>

                            <div className="absolute top-1 right-1 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  rotateImage(index);
                                }}
                                className="bg-white/80 hover:bg-white text-[#001d3d] rounded-full p-1.5 shadow-sm"
                                title="Rotate 90°"
                              >
                                <RotateCw size={14} />
                              </button>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  removeAttachment(index);
                                }}
                                className="bg-red-500 hover:bg-red-600 text-white rounded-full p-1.5 shadow-sm"
                              >
                                <X size={14} />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    <textarea
                      value={noteContent}
                      onChange={(e) => setNoteContent(e.target.value)}
                      placeholder="Start typing your notes here..."
                      className="w-full h-full min-h-[500px] bg-transparent border-none focus:ring-0 focus:outline-none appearance-none resize-none text-lg text-[#3e2723] leading-[2rem] font-medium font-serif"
                    />
                  </div>

                  {/* Fullscreen Image Viewer Modal */}
                  {viewingImage && (
                    <div
                      className="fixed inset-0 z-[100] bg-black/95 flex items-center justify-center animate-fade-in"
                      onClick={() => setViewingImage(null)}
                    >
                      <button
                        className="absolute top-4 right-4 text-white/70 hover:text-white z-10 p-2 rounded-full hover:bg-white/10 transition-colors"
                        onClick={() => setViewingImage(null)}
                      >
                        <X size={32} />
                      </button>
                      <img
                        src={viewingImage}
                        alt="Full View"
                        className="max-w-[100vw] max-h-[100vh] object-contain shadow-2xl"
                        onClick={(e) => e.stopPropagation()}
                      />
                    </div>
                  )}

                  {/* Drawing Canvas Overlay */}
                  {showCanvas && (
                    <div
                      className={`${isCanvasFullscreen ? "fixed inset-0 z-50" : "absolute inset-0 z-20"} bg-white/95 flex flex-col transition-all duration-200`}
                    >
                      <div className="p-3 bg-[#001d3d] flex justify-between items-center text-white shadow-md">
                        <span className="font-bold font-display flex items-center gap-2">
                          <Palette size={18} /> Draw & Insert
                        </span>
                        <div className="flex gap-2">
                          <button
                            onClick={() => {
                              setBrushColor("#ffffff");
                              setBrushSize(20);
                            }}
                            className="p-2 bg-white/20 rounded hover:bg-white/30"
                            title="Eraser"
                          >
                            <Eraser size={16} />
                          </button>
                          <button
                            onClick={clearCanvas}
                            className="p-2 bg-red-500/80 rounded hover:bg-red-500"
                            title="Clear All"
                          >
                            <Trash2 size={16} />
                          </button>

                          <div className="w-px bg-white/20 mx-1"></div>

                          <button
                            onClick={toggleCanvasFullscreen}
                            className="p-2 bg-white/20 rounded hover:bg-white/30"
                            title={isCanvasFullscreen ? "Exit Fullscreen" : "Fullscreen"}
                          >
                            {isCanvasFullscreen ? <Minimize size={16} /> : <Maximize size={16} />}
                          </button>

                          <div className="w-px bg-white/20 mx-1"></div>

                          <button
                            onClick={insertDrawing}
                            className="px-4 py-2 bg-[#fbbf24] text-[#3e2723] font-bold rounded-lg hover:bg-[#f59e0b] flex items-center gap-2 transform hover:scale-105 transition-transform"
                          >
                            <Download size={16} /> Insert to Note
                          </button>
                          <button onClick={closeCanvas} className="p-2 hover:bg-white/20 rounded">
                            <X size={20} />
                          </button>
                        </div>
                      </div>
                      <div className="flex flex-1 overflow-hidden">
                        <div className="w-16 bg-gray-50 border-r border-gray-200 p-2 flex flex-col items-center gap-4 overflow-y-auto">
                          <div className="space-y-2">
                            <p className="text-[10px] text-center font-bold text-gray-400 uppercase">
                              Color
                            </p>
                            {colors.map((c) => (
                              <button
                                key={c}
                                onClick={() => {
                                  setBrushColor(c);
                                  setBrushSize(5);
                                }}
                                className={`w-8 h-8 rounded-full border-2 transition-transform ${brushColor === c && brushSize !== 20 ? "border-[#001d3d] scale-110 shadow-sm" : "border-gray-300"}`}
                                style={{ backgroundColor: c }}
                              />
                            ))}
                          </div>
                          <div className="w-full h-px bg-gray-200"></div>
                          <div className="space-y-2 flex flex-col items-center">
                            <p className="text-[10px] text-center font-bold text-gray-400 uppercase">
                              Size
                            </p>
                            <button
                              onClick={() => setBrushSize(2)}
                              className={`p-2 rounded-lg ${brushSize === 2 ? "bg-[#3e2723]/10" : ""}`}
                            >
                              <div className="w-1 h-1 bg-[#3e2723] rounded-full"></div>
                            </button>
                            <button
                              onClick={() => setBrushSize(5)}
                              className={`p-2 rounded-lg ${brushSize === 5 ? "bg-[#3e2723]/10" : ""}`}
                            >
                              <div className="w-2 h-2 bg-[#3e2723] rounded-full"></div>
                            </button>
                            <button
                              onClick={() => setBrushSize(10)}
                              className={`p-2 rounded-lg ${brushSize === 10 ? "bg-[#3e2723]/10" : ""}`}
                            >
                              <div className="w-4 h-4 bg-[#3e2723] rounded-full"></div>
                            </button>
                          </div>
                        </div>
                        <div className="flex-1 relative cursor-crosshair touch-none bg-[url('https://www.transparenttextures.com/patterns/graphy.png')]">
                          <canvas
                            ref={canvasRef}
                            className="w-full h-full block"
                            onMouseDown={startDrawing}
                            onMouseMove={draw}
                            onMouseUp={stopDrawing}
                            onMouseLeave={stopDrawing}
                            onTouchStart={startDrawing}
                            onTouchMove={draw}
                            onTouchEnd={stopDrawing}
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </>
          )}

          {/* COMMUNITY VIEW */}
          {activeTab === "COMMUNITY" && (
            <div className="flex flex-col h-full overflow-hidden">
              <div className="flex flex-col gap-4 mb-4">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
                  <div>
                    <h1 className="text-4xl font-extrabold text-[#3e2723] font-display">
                      <span className="text-[#001d3d]">Community</span> Feed
                    </h1>
                    <p className="text-[#3e2723]/60">See what other students are sharing.</p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => setShowUploadModal(true)}
                      className="bg-[#001d3d] text-white px-4 py-2 rounded-xl font-bold font-display shadow-md hover:bg-[#002855] flex items-center gap-2"
                    >
                      <Upload size={18} /> Share Notes
                    </button>
                  </div>
                </div>

                {/* Search Bar - No focus ring */}
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Search className="text-[#3e2723]/40" size={20} />
                  </div>
                  <input
                    type="text"
                    placeholder="Search topics..."
                    className="w-full pl-10 pr-4 py-3 rounded-xl bg-[#f0f2f5] focus:bg-white focus:outline-none focus:ring-0 transition-all"
                  />
                </div>
              </div>

              <div className="flex-1 overflow-y-auto pr-2 no-scrollbar">
                {filteredPosts.length > 0 ? (
                  <div className="grid md:grid-cols-2 gap-4">
                    {filteredPosts.map((post) => (
                      <div
                        key={post.id}
                        className="bg-white rounded-2xl shadow-sm border border-[#3e2723]/10 p-6 hover:shadow-md transition-shadow cursor-pointer group"
                      >
                        <div className="flex justify-between items-start mb-4">
                          <div className="bg-[#001d3d]/5 p-3 rounded-xl text-[#001d3d] group-hover:scale-110 transition-transform">
                            <BookOpen size={24} />
                          </div>
                        </div>

                        <h3 className="text-xl font-bold text-[#3e2723] font-display mb-2">
                          {post.title}
                        </h3>
                        <p className="text-[#3e2723]/70 mb-4 line-clamp-2 text-sm">
                          {post.description}
                        </p>

                        <div className="flex flex-wrap gap-2 mb-6">
                          {post.tags.map((tag) => (
                            <span
                              key={tag}
                              className="flex items-center gap-1 text-xs font-bold text-[#001d3d] bg-[#001d3d]/10 px-2 py-1 rounded-md"
                            >
                              <Tag size={12} /> {tag}
                            </span>
                          ))}
                        </div>

                        <div className="flex items-center justify-between border-t border-[#3e2723]/10 pt-4">
                          <span className="text-sm font-medium text-[#3e2723]/60">
                            by {post.author}
                          </span>
                          <div className="flex items-center gap-1 text-red-500 font-bold text-sm">
                            <Heart size={16} className="fill-current" /> {post.likes}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-12 bg-gray-50 rounded-2xl border-2 border-dashed border-[#3e2723]/10">
                    <p className="text-[#3e2723]/60 font-display">No posts found yet.</p>
                  </div>
                )}
              </div>

              {/* Upload Modal */}
              {showUploadModal && (
                <div className="fixed inset-0 z-[60] bg-black/50 flex items-center justify-center p-4">
                  <div className="bg-white rounded-2xl p-6 w-full max-w-md shadow-2xl animate-fade-in">
                    <h3 className="text-2xl font-bold text-[#3e2723] mb-4 font-display">
                      Share Your Notes
                    </h3>
                    <div className="space-y-4">
                      <div>
                        <label className="block text-sm font-bold text-[#3e2723] mb-1">
                          Topic Title
                        </label>
                        <input
                          type="text"
                          className="w-full p-3 border rounded-xl"
                          placeholder="e.g. History Summary"
                          value={newPostTitle}
                          onChange={(e) => setNewPostTitle(e.target.value)}
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-bold text-[#3e2723] mb-1">
                          Description
                        </label>
                        <textarea
                          className="w-full p-3 border rounded-xl h-24 resize-none"
                          placeholder="Describe what's in your notes..."
                          value={newPostDesc}
                          onChange={(e) => setNewPostDesc(e.target.value)}
                        />
                      </div>
                      <div className="flex justify-end gap-2 mt-4">
                        <button
                          onClick={() => setShowUploadModal(false)}
                          className="px-4 py-2 text-[#3e2723] hover:bg-gray-100 rounded-lg font-bold"
                        >
                          Cancel
                        </button>
                        <button
                          onClick={handleShareNote}
                          className="px-6 py-2 bg-[#001d3d] text-white rounded-lg font-bold hover:bg-[#002855]"
                        >
                          Post
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default SmartNotebook;
