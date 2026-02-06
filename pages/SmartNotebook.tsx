import React, { useState, useRef, useEffect, useContext } from "react";
import { useNavigate } from "react-router-dom";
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
  Loader2,
  Share2,
} from "lucide-react";
import { Rnd } from "react-rnd";
import { AppContext } from "../App";
import { AuthContext } from "../context/AuthContext";
import { Note, CommunityNote, AttachmentItem } from "../types";
import { generateStudyMaterial } from "../services/geminiService";
import { isSupabaseConfigured } from "../services/supabase";
import {
  getNotebooks,
  createNotebook,
  updateNotebook,
  deleteNotebook,
  saveStudyGuide,
  getStudyGuideByNotebookId,
} from "../services/notebookService";
import {
  getCommunityNotes,
  shareNotebookToCommunity,
  likeCommunityNote,
  unlikeCommunityNote,
  getNotebookByCommunityNoteId,
} from "../services/communityService";
import { useAuth } from "../hooks/useAuth";

/** Parse a data URL (e.g. from canvas or file) into mimeType and raw base64 data for Gemini. */
function dataUrlToAttachment(dataUrl: string): { mimeType: string; data: string } | null {
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) return null;
  return { mimeType: match[1], data: match[2] };
}

const SmartNotebook: React.FC = () => {
  const { user } = useContext(AuthContext);
  const { role } = useAuth();
  const { state, addNote, deleteNote, setNotebookHistory, setResult, setIsGenerating } =
    useContext(AppContext);
  const { notebookHistory, learningStyle, isGenerating } = state;
  const navigate = useNavigate();

  const isStudent = role === "STUDENT";
  const [activeTab, setActiveTab] = useState<"PERSONAL" | "COMMUNITY">("PERSONAL");

  // --- PERSONAL NOTEBOOK STATE ---
  const [noteContent, setNoteContent] = useState("");
  const [title, setTitle] = useState("");
  const [attachments, setAttachments] = useState<AttachmentItem[]>([]);
  const [currentNoteId, setCurrentNoteId] = useState<string | null>(null); // for auto-save when editing
  const [autoSaveStatus, setAutoSaveStatus] = useState<"idle" | "saving" | "saved">("idle");
  const [isListening, setIsListening] = useState(false);
  const [showCanvas, setShowCanvas] = useState(false);
  const [pendingDeleteNoteId, setPendingDeleteNoteId] = useState<string | null>(null);
  const [deletingNoteId, setDeletingNoteId] = useState<string | null>(null);

  // Load notebooks from DB when user and Supabase are available
  useEffect(() => {
    if (!user || !isSupabaseConfigured) return;
    getNotebooks(user.id)
      .then((notes) => setNotebookHistory(notes))
      .catch((err) => console.error("Failed to load notebooks", err));
  }, [user?.id, setNotebookHistory]);

  // Keep a ref to latest notebookHistory so auto-save can merge without stale closure
  const notebookHistoryRef = useRef(notebookHistory);
  notebookHistoryRef.current = notebookHistory;

  const hasContent = title.trim() || noteContent.trim() || attachments.length > 0;

  // Auto-save: create new note or update existing (debounced 2s). Only when user + Supabase.
  useEffect(() => {
    if (!user || !isSupabaseConfigured || !hasContent) return;

    const dateStr = new Date().toLocaleDateString("en-US", { month: "short", day: "numeric" });
    const existing = currentNoteId
      ? notebookHistoryRef.current.find((n) => n.id === currentNoteId)
      : null;
    const payload = {
      title: title || "Untitled Note",
      date: existing?.date ?? dateStr,
      content: noteContent,
      attachments,
    };

    const t = setTimeout(() => {
      setAutoSaveStatus("saving");
      const onSaved = () => {
        setAutoSaveStatus("saved");
        setTimeout(() => setAutoSaveStatus("idle"), 2000);
      };
      if (currentNoteId) {
        // Update existing note; if it doesn't exist in DB (e.g. old in-memory note), create instead
        updateNotebook(user.id, currentNoteId, payload)
          .then((updated) => {
            const next = notebookHistoryRef.current.map((n) =>
              n.id === currentNoteId ? updated : n
            );
            setNotebookHistory(next);
            onSaved();
          })
          .catch(() => {
            // Note may not exist in DB (e.g. from before persistence) — create as new and track it
            createNotebook(user.id, payload)
              .then((saved) => {
                addNote(saved);
                setCurrentNoteId(saved.id);
                onSaved();
              })
              .catch((err) => {
                console.error("Auto-save failed", err);
                setAutoSaveStatus("idle");
              });
          });
      } else {
        // Create new note and track it so future edits auto-update
        createNotebook(user.id, payload)
          .then((saved) => {
            addNote(saved);
            setCurrentNoteId(saved.id);
            onSaved();
          })
          .catch((err) => {
            console.error("Auto-save create failed", err);
            setAutoSaveStatus("idle");
          });
      }
    }, 2000);

    return () => clearTimeout(t);
    // Omit setNotebookHistory/addNote so the 2s timer isn't reset on every parent re-render (they get new refs each time)
  }, [currentNoteId, title, noteContent, attachments, user?.id, hasContent]);

  // Layout State
  const [isLargeView, setIsLargeView] = useState(false);
  const [isCanvasFullscreen, setIsCanvasFullscreen] = useState(false);
  const [viewingImage, setViewingImage] = useState<string | null>(null);
  const [showMobileHistory, setShowMobileHistory] = useState(false);

  // Community State (DB-backed)
  const [communityNotes, setCommunityNotes] = useState<CommunityNote[]>([]);
  const [communitySearch, setCommunitySearch] = useState("");
  const [communityLoading, setCommunityLoading] = useState(false);
  const [communityError, setCommunityError] = useState<string | null>(null);
  const [selectedCommunityNote, setSelectedCommunityNote] = useState<CommunityNote | null>(null);
  const [viewedNoteContent, setViewedNoteContent] = useState<Note | null>(null);
  const [loadingViewedNote, setLoadingViewedNote] = useState(false);
  const [generatingGuideFromViewed, setGeneratingGuideFromViewed] = useState(false);
  const [viewingCommunityImage, setViewingCommunityImage] = useState<string | null>(null);

  // Share to Community modal (My Notes)
  const [showShareModal, setShowShareModal] = useState(false);
  const [shareDescription, setShareDescription] = useState("");
  const [shareTags, setShareTags] = useState("");
  const [shareSubmitting, setShareSubmitting] = useState(false);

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

  const DEFAULT_ATTACHMENT_SIZE = 200;
  const DEFAULT_ATTACHMENT_GAP = 220;

  const getDefaultPosition = (index: number) => ({
    x: (index % 3) * DEFAULT_ATTACHMENT_GAP,
    y: Math.floor(index / 3) * DEFAULT_ATTACHMENT_GAP,
  });

  const handleCameraCapture = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const reader = new FileReader();
      reader.onload = () => {
        if (reader.result) {
          const src = reader.result as string;
          setAttachments((prev) => {
            const index = prev.length;
            const { x, y } = getDefaultPosition(index);
            return [
              ...prev,
              { src, width: DEFAULT_ATTACHMENT_SIZE, height: DEFAULT_ATTACHMENT_SIZE, x, y },
            ];
          });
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
    const item = attachments[index];
    if (!item) return;
    const img = new Image();
    img.src = item.src;
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = img.height;
      canvas.height = img.width;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.translate(canvas.width / 2, canvas.height / 2);
        ctx.rotate((90 * Math.PI) / 180);
        ctx.drawImage(img, -img.width / 2, -img.height / 2);
        const newSrc = canvas.toDataURL();
        setAttachments((prev) => prev.map((a, i) => (i === index ? { ...a, src: newSrc } : a)));
      }
    };
  };

  const handleSave = async () => {
    if (!title && !noteContent && attachments.length === 0) return;
    const dateStr = new Date().toLocaleDateString("en-US", { month: "short", day: "numeric" });
    if (user && isSupabaseConfigured) {
      try {
        const saved = await createNotebook(user.id, {
          title: title || "Untitled Note",
          date: dateStr,
          content: noteContent,
          attachments,
        });
        addNote(saved);
        setCurrentNoteId(null);
        setTitle("");
        setNoteContent("");
        setAttachments([]);
      } catch {
        alert("Failed to save note. Please try again.");
      }
    } else {
      const newNote: Note = {
        id: Date.now().toString(),
        title: title || "Untitled Note",
        date: dateStr,
        content: noteContent,
        attachments,
      };
      addNote(newNote);
      setCurrentNoteId(null);
      setTitle("");
      setNoteContent("");
      setAttachments([]);
    }
  };

  const loadNote = (note: Note) => {
    setActiveTab("PERSONAL");
    setCurrentNoteId(note.id);
    setTitle(note.title);
    setNoteContent(note.content);
    setAttachments(note.attachments);
    setShowMobileHistory(false);
  };

  const handleDeleteNote = async (note: Note) => {
    setPendingDeleteNoteId(null);
    setDeletingNoteId(note.id);
    try {
      if (user && isSupabaseConfigured) {
        try {
          await deleteNotebook(user.id, note.id);
          deleteNote(note.id);
        } catch {
          alert("Failed to delete note. Please try again.");
        }
      } else {
        deleteNote(note.id);
      }
      if (currentNoteId === note.id) {
        setCurrentNoteId(null);
        setTitle("");
        setNoteContent("");
        setAttachments([]);
        setShowMobileHistory(false);
      }
    } finally {
      setDeletingNoteId(null);
    }
  };

  const loadCommunityFeed = React.useCallback(() => {
    setCommunityLoading(true);
    setCommunityError(null);
    getCommunityNotes(user?.id ?? null)
      .then(setCommunityNotes)
      .catch((err) => {
        console.error("Failed to load community notes", err);
        setCommunityError("Failed to load community notes.");
      })
      .finally(() => setCommunityLoading(false));
  }, [user?.id]);

  useEffect(() => {
    if (activeTab === "COMMUNITY" || !isStudent) {
      loadCommunityFeed();
    }
  }, [activeTab, isStudent, loadCommunityFeed]);

  const handleShareToCommunity = async () => {
    const description = shareDescription.trim();
    if (!currentNoteId || !user || !description) return;
    setShareSubmitting(true);
    try {
      const tags = shareTags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);
      await shareNotebookToCommunity(user.id, currentNoteId, {
        title: title || "Untitled Note",
        description,
        tags,
      });
      setShowShareModal(false);
      setShareDescription("");
      setShareTags("");
      loadCommunityFeed();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to share to community.");
    } finally {
      setShareSubmitting(false);
    }
  };

  const handleLikeToggle = async (note: CommunityNote) => {
    if (!user) return;
    try {
      if (note.userLiked) {
        await unlikeCommunityNote(user.id, note.id);
      } else {
        await likeCommunityNote(user.id, note.id);
      }
      loadCommunityFeed();
    } catch {
      // ignore
    }
  };

  const openCommunityNoteViewer = (note: CommunityNote) => {
    setSelectedCommunityNote(note);
    setViewedNoteContent(null);
    setLoadingViewedNote(true);
  };

  const closeCommunityNoteViewer = () => {
    setSelectedCommunityNote(null);
    setViewedNoteContent(null);
    setLoadingViewedNote(false);
    setViewingCommunityImage(null);
  };

  useEffect(() => {
    if (!selectedCommunityNote) return;
    getNotebookByCommunityNoteId(selectedCommunityNote.id)
      .then((note) => setViewedNoteContent(note))
      .catch(() => setViewedNoteContent(null))
      .finally(() => setLoadingViewedNote(false));
  }, [selectedCommunityNote?.id]);

  const handleGenerateStudyGuideFromViewed = async () => {
    if (!viewedNoteContent) return;
    setGeneratingGuideFromViewed(true);
    try {
      if (user?.id) {
        const existing = await getStudyGuideByNotebookId(user.id, viewedNoteContent.id);
        if (existing) {
          setResult(existing);
          closeCommunityNoteViewer();
          navigate("/toolkit");
          return;
        }
      }
      let content = "";
      if (viewedNoteContent.title.trim()) content += `${viewedNoteContent.title.trim()}\n\n`;
      if (viewedNoteContent.content.trim()) content += viewedNoteContent.content.trim();
      if (!content.trim() && viewedNoteContent.attachments.length > 0) {
        content =
          "Analyze this image (which might be a photo of a notebook page or textbook) and extract key educational concepts.";
      }
      const attachmentParts = viewedNoteContent.attachments
        .map((a) => a.src)
        .map(dataUrlToAttachment)
        .filter((a): a is { mimeType: string; data: string } => a !== null);
      let imageBase64: string | undefined;
      let imageMimeType: string | undefined;
      const restAttachments: Array<{ mimeType: string; data: string }> = [];
      if (attachmentParts.length > 0) {
        imageBase64 = attachmentParts[0].data;
        imageMimeType = attachmentParts[0].mimeType;
        for (let i = 1; i < attachmentParts.length; i++) restAttachments.push(attachmentParts[i]);
      }
      const result = await generateStudyMaterial(content, undefined, learningStyle, imageBase64, {
        imageMimeType,
        attachments: restAttachments.length > 0 ? restAttachments : undefined,
      });
      const resultWithId = { ...result, id: Date.now().toString(), timestamp: Date.now() };
      setResult(resultWithId);
      if (user) {
        saveStudyGuide(user.id, resultWithId, viewedNoteContent.id).catch((err) =>
          console.error("Failed to save study guide", err)
        );
      }
      closeCommunityNoteViewer();
      navigate("/toolkit");
    } catch (error) {
      alert(
        error instanceof Error
          ? error.message
          : "Something went wrong generating the study guide. Please try again."
      );
    } finally {
      setGeneratingGuideFromViewed(false);
    }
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
      setAttachments((prev) => {
        const index = prev.length;
        const { x, y } = getDefaultPosition(index);
        return [
          ...prev,
          {
            src: dataUrl,
            width: DEFAULT_ATTACHMENT_SIZE,
            height: DEFAULT_ATTACHMENT_SIZE,
            x,
            y,
          },
        ];
      });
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

  const canTurnIntoStudyGuide =
    title.trim().length > 0 || noteContent.trim().length > 0 || attachments.length > 0;

  const handleTurnIntoStudyGuide = async () => {
    if (!canTurnIntoStudyGuide) return;

    setIsGenerating(true);
    try {
      // If this note already has a study guide in the DB, reuse it instead of regenerating
      if (user?.id && currentNoteId) {
        const existing = await getStudyGuideByNotebookId(user.id, currentNoteId);
        if (existing) {
          setResult(existing);
          navigate("/toolkit");
          return;
        }
      }

      let content = "";
      if (title.trim()) content += `${title.trim()}\n\n`;
      if (noteContent.trim()) content += noteContent.trim();

      if (!content.trim() && attachments.length > 0) {
        content =
          "Analyze this image (which might be a photo of a notebook page or textbook) and extract key educational concepts.";
      }

      const attachmentParts = attachments
        .map((a) => a.src)
        .map(dataUrlToAttachment)
        .filter((a): a is { mimeType: string; data: string } => a !== null);

      let imageBase64: string | undefined;
      let imageMimeType: string | undefined;
      const restAttachments: Array<{ mimeType: string; data: string }> = [];
      if (attachmentParts.length > 0) {
        imageBase64 = attachmentParts[0].data;
        imageMimeType = attachmentParts[0].mimeType;
        for (let i = 1; i < attachmentParts.length; i++) {
          restAttachments.push(attachmentParts[i]);
        }
      }

      const result = await generateStudyMaterial(content, undefined, learningStyle, imageBase64, {
        imageMimeType,
        attachments: restAttachments.length > 0 ? restAttachments : undefined,
      });
      const resultWithId = { ...result, id: Date.now().toString(), timestamp: Date.now() };
      setResult(resultWithId);
      if (user) {
        saveStudyGuide(user.id, resultWithId, currentNoteId ?? null).catch((err) =>
          console.error("Failed to save study guide", err)
        );
      }
      navigate("/toolkit");
    } catch (error) {
      alert(
        error instanceof Error ? error.message : "Something went wrong with Leko! Please try again."
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const searchLower = communitySearch.trim().toLowerCase();
  const filteredCommunityNotes = searchLower
    ? communityNotes.filter(
        (n) =>
          n.title.toLowerCase().includes(searchLower) ||
          n.description.toLowerCase().includes(searchLower) ||
          n.tags.some((t) => t.toLowerCase().includes(searchLower))
      )
    : communityNotes;

  const showPersonalView = isStudent && activeTab === "PERSONAL";
  const showCommunityView = !isStudent || activeTab === "COMMUNITY";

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

      {/* Top Navigation Tabs - Only for students */}
      {isStudent && (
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
      )}

      <div className="flex flex-1 gap-6 p-4 rounded-3xl bg-white text-[#3e2723] overflow-hidden">
        {/* Desktop Sidebar (Only for students, Personal tab) */}
        {showPersonalView && (
          <div className="hidden md:flex flex-col w-64 bg-[#f0f2f5] border border-[#3e2723]/10 rounded-2xl overflow-hidden flex-shrink-0">
            <div className="p-4 bg-[#001d3d]/5 border-b border-[#3e2723]/10 flex justify-between items-center">
              <h3 className="font-bold text-[#3e2723] font-display flex items-center gap-2">
                <Clock size={16} /> History
              </h3>
              <button
                onClick={() => {
                  setCurrentNoteId(null);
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
                  className="p-3 hover:bg-white rounded-lg cursor-pointer group transition-colors flex flex-col gap-2"
                >
                  <div className="flex justify-between items-center">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-[#3e2723] group-hover:text-[#001d3d] truncate">
                        {note.title}
                      </p>
                      <p className="text-xs text-[#3e2723]/60">{note.date}</p>
                    </div>
                    {pendingDeleteNoteId !== note.id ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setPendingDeleteNoteId(note.id);
                        }}
                        className="p-1.5 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-md opacity-0 group-hover:opacity-100 transition-all"
                        aria-label="Delete note"
                      >
                        <Trash2 size={14} />
                      </button>
                    ) : null}
                  </div>
                  {pendingDeleteNoteId === note.id && (
                    <div
                      className="flex flex-nowrap items-center gap-1.5 text-[11px] font-semibold text-[#3e2723]/70 mr-3"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <span className="shrink-0 rounded-full bg-red-50 text-red-600 px-1.5 py-0.5 whitespace-nowrap">
                        Confirm delete?
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteNote(note);
                        }}
                        className="shrink-0 px-1.5 py-0.5 rounded-full bg-red-600 text-white hover:bg-red-700 whitespace-nowrap text-[11px]"
                        disabled={deletingNoteId === note.id}
                      >
                        Delete
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setPendingDeleteNoteId(null);
                        }}
                        className="shrink-0 px-1.5 py-0.5 rounded-full border border-[#3e2723]/20 text-[#3e2723] hover:bg-[#f0f2f5] whitespace-nowrap text-[11px]"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Mobile History Sidebar (Drawer) */}
        {showMobileHistory && showPersonalView && (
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
                  setCurrentNoteId(null);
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
                    className="p-3 bg-slate-50 rounded-lg cursor-pointer flex flex-col gap-2"
                  >
                    <div className="flex justify-between items-center">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-bold text-[#3e2723] truncate">{note.title}</p>
                        <p className="text-xs text-[#3e2723]/60">{note.date}</p>
                      </div>
                      {pendingDeleteNoteId !== note.id ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setPendingDeleteNoteId(note.id);
                          }}
                          className="p-1.5 text-red-400 hover:text-red-600"
                          aria-label="Delete note"
                        >
                          <Trash2 size={14} />
                        </button>
                      ) : null}
                    </div>
                    {pendingDeleteNoteId === note.id && (
                      <div
                        className="flex flex-nowrap items-center gap-1.5 text-[11px] font-semibold text-[#3e2723]/70 mr-3"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <span className="shrink-0 rounded-full bg-red-50 text-red-600 px-1.5 py-0.5 whitespace-nowrap">
                          Confirm delete?
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteNote(note);
                          }}
                          className="shrink-0 px-1.5 py-0.5 rounded-full bg-red-600 text-white hover:bg-red-700 whitespace-nowrap text-[11px]"
                          disabled={deletingNoteId === note.id}
                        >
                          Delete
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setPendingDeleteNoteId(null);
                          }}
                          className="shrink-0 px-1.5 py-0.5 rounded-full border border-[#3e2723]/20 text-[#3e2723] hover:bg-[#f0f2f5] whitespace-nowrap text-[11px]"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Main Content Area */}
        <div className="flex-1 flex flex-col space-y-4 min-w-0 relative">
          {/* PERSONAL NOTEBOOK VIEW (students only) */}
          {showPersonalView && (
            <>
              <div className="flex flex-col gap-4 sm:gap-6">
                <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
                  <div>
                    <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight text-[#3e2723] font-display">
                      Smart <span className="text-[#001d3d]">Notebook</span>
                    </h1>
                    <p className="text-[#3e2723]/60 font-display mt-1.5 text-sm md:text-base">
                      Write, draw, or speak your ideas.
                    </p>
                  </div>

                  <div className="flex flex-nowrap items-center gap-2 shrink-0">
                    <button
                      onClick={() => setShowMobileHistory(true)}
                      className="md:hidden flex items-center justify-center w-9 h-9 rounded-lg bg-[#f0f2f5] text-[#3e2723] hover:bg-[#e5e7eb] transition-colors shrink-0"
                      aria-label="Open notes"
                    >
                      <Menu size={18} />
                    </button>
                    <button
                      onClick={handleTurnIntoStudyGuide}
                      disabled={!canTurnIntoStudyGuide || isGenerating}
                      title={
                        !canTurnIntoStudyGuide
                          ? "Add some notes or a picture first."
                          : "Turn into study guide"
                      }
                      className="flex items-center gap-1.5 h-9 px-3 rounded-lg font-bold text-sm bg-[#001d3d] text-white shadow-md hover:bg-[#002855] transition-all disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
                    >
                      {isGenerating ? (
                        <Loader2 size={18} className="animate-spin shrink-0" />
                      ) : (
                        <BookOpen size={18} className="shrink-0" />
                      )}
                      <span className="whitespace-nowrap">
                        {isGenerating ? "…" : "Study guide"}
                      </span>
                    </button>
                    <button
                      onClick={() => setShowShareModal(true)}
                      disabled={!currentNoteId || !hasContent}
                      title={
                        !currentNoteId ? "Save your note first to share." : "Share to Community"
                      }
                      className="flex items-center gap-1.5 h-9 px-3 rounded-lg font-bold text-sm border border-[#3e2723]/20 bg-white text-[#3e2723] hover:bg-[#f8f9fa] transition-all disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
                    >
                      <Share2 size={18} className="shrink-0" />
                      <span className="whitespace-nowrap">Share</span>
                    </button>
                    <button
                      onClick={handleSave}
                      title="Save note"
                      className="flex items-center gap-1.5 h-9 px-3 rounded-lg font-bold text-sm bg-blue-600 text-white shadow-md hover:bg-blue-700 transition-all shrink-0"
                    >
                      <Save size={18} className="shrink-0" />
                      <span className="whitespace-nowrap">
                        {autoSaveStatus === "saving"
                          ? "…"
                          : autoSaveStatus === "saved"
                            ? "Saved"
                            : "Save"}
                      </span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Notebook Interface */}
              <div className="flex-1 bg-[#fafafa] rounded-2xl border border-[#3e2723]/8 shadow-sm overflow-hidden flex flex-col relative min-h-0">
                {/* Toolbar */}
                <div className="bg-[#f0f2f5] px-4 py-3 flex gap-2 overflow-x-auto items-center no-scrollbar border-b border-[#3e2723]/8">
                  <button
                    onClick={toggleListening}
                    className={`flex items-center gap-2 px-3 py-2 rounded-lg transition-colors ${isListening ? "bg-red-100 text-red-600" : "text-[#3e2723] hover:bg-white"}`}
                  >
                    {isListening ? <MicOff size={18} /> : <Mic size={18} />}
                    {isListening && (
                      <span className="text-xs font-bold animate-pulse">Recording</span>
                    )}
                  </button>

                  <div className="w-px h-6 bg-[#3e2723]/15" aria-hidden />

                  <button
                    onClick={() => setShowCanvas(true)}
                    className={`flex items-center gap-2 px-3 py-2 rounded-lg transition-colors ${showCanvas ? "bg-[#001d3d] text-white" : "text-[#3e2723] hover:bg-white"}`}
                  >
                    <Palette size={18} />
                    <span className="text-xs font-bold">Draw</span>
                  </button>

                  <button
                    onClick={() => cameraInputRef.current?.click()}
                    className="flex items-center gap-2 px-3 py-2 rounded-lg text-[#3e2723] hover:bg-white transition-colors"
                    aria-label="Add photo"
                  >
                    <Camera size={18} />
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

                    {/* Embedded Attachments (Drawings/Images) – draggable and resizable */}
                    {attachments.length > 0 &&
                      (() => {
                        const positions = attachments.map((item, index) => {
                          const x = item.x ?? getDefaultPosition(index).x;
                          const y = item.y ?? getDefaultPosition(index).y;
                          const w = item.width ?? DEFAULT_ATTACHMENT_SIZE;
                          const h = item.height ?? DEFAULT_ATTACHMENT_SIZE;
                          return { x, y, w, h };
                        });
                        const contentHeight = Math.max(...positions.map((p) => p.y + p.h), 0);
                        const containerHeight = contentHeight + 16;
                        return (
                          <div
                            className="relative mb-4"
                            style={{ minWidth: "100%", height: containerHeight }}
                          >
                            {attachments.map((item, index) => {
                              const { x, y, w, h } = positions[index];
                              return (
                                <Rnd
                                  key={index}
                                  position={{ x, y }}
                                  size={{ width: w, height: h }}
                                  bounds="parent"
                                  minWidth={80}
                                  minHeight={80}
                                  maxWidth={600}
                                  maxHeight={400}
                                  onDragStop={(_e, d) => {
                                    setAttachments((prev) =>
                                      prev.map((a, i) =>
                                        i === index ? { ...a, x: d.x, y: d.y } : a
                                      )
                                    );
                                  }}
                                  onResizeStop={(_e, _dir, ref, _delta, position) => {
                                    setAttachments((prev) =>
                                      prev.map((a, i) =>
                                        i === index
                                          ? {
                                              ...a,
                                              width: ref.offsetWidth,
                                              height: ref.offsetHeight,
                                              x: position.x,
                                              y: position.y,
                                            }
                                          : a
                                      )
                                    );
                                  }}
                                  className="group bg-white rounded-lg overflow-hidden shadow-sm cursor-move border border-[#3e2723]/10"
                                  dragGrid={[10, 10]}
                                  resizeGrid={[10, 10]}
                                >
                                  <div
                                    className="w-full h-full flex items-center justify-center cursor-pointer"
                                    onClick={() => setViewingImage(item.src)}
                                  >
                                    <img
                                      src={item.src}
                                      alt="Attachment"
                                      className="max-w-full max-h-full w-auto h-auto object-contain pointer-events-none"
                                      draggable={false}
                                    />
                                  </div>
                                  <div className="absolute inset-0 flex items-center justify-center bg-black/10 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                                    <Maximize2 className="text-white drop-shadow-md" size={24} />
                                  </div>
                                  <div className="absolute top-1 right-1 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity z-10">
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
                                </Rnd>
                              );
                            })}
                          </div>
                        );
                      })()}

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

          {/* COMMUNITY VIEW (students on Community tab, or teachers/parents) */}
          {showCommunityView && (
            <div className="flex flex-col h-full overflow-hidden">
              <div className="flex flex-col gap-4 mb-4">
                <div>
                  <h1 className="text-4xl font-extrabold text-[#3e2723] font-display">
                    <span className="text-[#001d3d]">Community</span> Feed
                  </h1>
                  <p className="text-[#3e2723]/60">See what other students are sharing.</p>
                </div>

                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Search className="text-[#3e2723]/40" size={20} />
                  </div>
                  <input
                    type="text"
                    placeholder="Search topics..."
                    value={communitySearch}
                    onChange={(e) => setCommunitySearch(e.target.value)}
                    className="w-full pl-10 pr-4 py-3 rounded-xl bg-[#f0f2f5] focus:bg-white focus:outline-none focus:ring-0 transition-all"
                  />
                </div>
              </div>

              <div className="flex-1 overflow-y-auto pr-2 no-scrollbar">
                {communityError && (
                  <div className="mb-4 rounded-xl bg-red-50 border border-red-100 text-red-700 text-sm px-4 py-2">
                    {communityError}
                  </div>
                )}
                {communityLoading ? (
                  <div className="flex items-center justify-center py-12 gap-2 text-[#3e2723]/60">
                    <Loader2 size={24} className="animate-spin" /> Loading…
                  </div>
                ) : filteredCommunityNotes.length > 0 ? (
                  <div className="grid md:grid-cols-2 gap-4">
                    {filteredCommunityNotes.map((note) => (
                      <div
                        key={note.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => openCommunityNoteViewer(note)}
                        onKeyDown={(e) => e.key === "Enter" && openCommunityNoteViewer(note)}
                        className="bg-white rounded-2xl shadow-sm border border-[#3e2723]/10 p-6 hover:shadow-md transition-shadow group cursor-pointer flex flex-col min-h-[220px]"
                      >
                        <div className="flex-1 min-h-0">
                          <div className="flex justify-between items-start mb-4">
                            <div className="bg-[#001d3d]/5 p-3 rounded-xl text-[#001d3d] group-hover:scale-110 transition-transform">
                              <BookOpen size={24} />
                            </div>
                          </div>

                          <h3 className="text-xl font-bold text-[#3e2723] font-display mb-2">
                            {note.title}
                          </h3>
                          <p className="text-[#3e2723]/70 mb-4 line-clamp-2 text-sm">
                            {note.description}
                          </p>

                          <div className="flex flex-wrap gap-2">
                            {note.tags.map((tag) => (
                              <span
                                key={tag}
                                className="flex items-center gap-1 text-xs font-bold text-[#001d3d] bg-[#001d3d]/10 px-2 py-1 rounded-md"
                              >
                                <Tag size={12} /> {tag}
                              </span>
                            ))}
                          </div>
                        </div>

                        <div className="flex items-center justify-between border-t border-[#3e2723]/15 pt-4 mt-4 shrink-0">
                          <span className="text-sm font-medium text-[#3e2723]/60">
                            by {note.authorName}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleLikeToggle(note);
                            }}
                            disabled={!user}
                            className="flex items-center gap-1 text-red-500 font-bold text-sm hover:opacity-80 disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            <Heart size={16} className={note.userLiked ? "fill-current" : ""} />{" "}
                            {note.likeCount}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-12 bg-gray-50 rounded-2xl border-2 border-dashed border-[#3e2723]/10">
                    <p className="text-[#3e2723]/60 font-display">
                      {communitySearch.trim() ? "No matching notes." : "No posts found yet."}
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Share to Community modal (My Notes) */}
      {showShareModal && (
        <div className="fixed inset-0 z-[60] bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-md shadow-2xl animate-fade-in">
            <h3 className="text-2xl font-bold text-[#3e2723] mb-4 font-display">
              Share to Community
            </h3>
            <p className="text-sm text-[#3e2723]/70 mb-2">
              Title: <strong>{title || "Untitled Note"}</strong>
            </p>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-bold text-[#3e2723] mb-1">
                  Description (required)
                </label>
                <textarea
                  className="w-full p-3 border rounded-xl h-24 resize-none"
                  placeholder="Describe what's in your notes..."
                  value={shareDescription}
                  onChange={(e) => setShareDescription(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-sm font-bold text-[#3e2723] mb-1">
                  Tags (optional, comma-separated)
                </label>
                <input
                  type="text"
                  className="w-full p-3 border rounded-xl"
                  placeholder="e.g. Science, Grade 8"
                  value={shareTags}
                  onChange={(e) => setShareTags(e.target.value)}
                />
              </div>
              <div className="flex justify-end gap-2 mt-4">
                <button
                  onClick={() => {
                    setShowShareModal(false);
                    setShareDescription("");
                    setShareTags("");
                  }}
                  disabled={shareSubmitting}
                  className="px-4 py-2 text-[#3e2723] hover:bg-gray-100 rounded-lg font-bold"
                >
                  Cancel
                </button>
                <button
                  onClick={handleShareToCommunity}
                  disabled={!shareDescription.trim() || shareSubmitting}
                  className="px-6 py-2 bg-[#001d3d] text-white rounded-lg font-bold hover:bg-[#002855] disabled:opacity-50"
                >
                  {shareSubmitting ? "Sharing…" : "Share"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Community note viewer modal (read-only) */}
      {selectedCommunityNote && (
        <div
          className="fixed inset-0 z-[60] bg-black/50 flex items-center justify-center p-4"
          onClick={closeCommunityNoteViewer}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col animate-fade-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between p-4 border-b border-[#3e2723]/10 shrink-0">
              <h3 className="text-xl font-bold text-[#3e2723] font-display truncate pr-4">
                {selectedCommunityNote.title}
              </h3>
              <button
                type="button"
                onClick={closeCommunityNoteViewer}
                className="p-2 rounded-lg hover:bg-[#f0f2f5] text-[#3e2723]"
                aria-label="Close"
              >
                <X size={24} />
              </button>
            </div>
            <div className="p-4 overflow-y-auto flex-1 min-h-0">
              {loadingViewedNote ? (
                <div className="flex items-center justify-center py-12 gap-2 text-[#3e2723]/60">
                  <Loader2 size={24} className="animate-spin" /> Loading note…
                </div>
              ) : viewedNoteContent ? (
                <div className="space-y-4">
                  <p className="text-sm text-[#3e2723]/60">
                    by {selectedCommunityNote.authorName} · {viewedNoteContent.date}
                  </p>
                  {selectedCommunityNote.description && (
                    <p className="text-[#3e2723] text-base leading-relaxed">
                      {selectedCommunityNote.description}
                    </p>
                  )}
                  {viewedNoteContent.attachments.length > 0 && (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {viewedNoteContent.attachments.map((item, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() => setViewingCommunityImage(item.src)}
                          className="rounded-lg overflow-hidden w-full aspect-square bg-[#f0f2f5] p-0 border-0 cursor-pointer focus:ring-2 focus:ring-[#001d3d] focus:ring-offset-2"
                        >
                          <img src={item.src} alt="" className="w-full h-full object-cover" />
                        </button>
                      ))}
                    </div>
                  )}
                  {viewingCommunityImage && (
                    <div
                      className="fixed inset-0 z-[70] bg-black/95 flex items-center justify-center animate-fade-in"
                      onClick={() => setViewingCommunityImage(null)}
                    >
                      <button
                        type="button"
                        className="absolute top-4 right-4 text-white/70 hover:text-white z-10 p-2 rounded-full hover:bg-white/10 transition-colors"
                        onClick={() => setViewingCommunityImage(null)}
                        aria-label="Close"
                      >
                        <X size={32} />
                      </button>
                      <img
                        src={viewingCommunityImage}
                        alt="Expanded view"
                        className="max-w-[100vw] max-h-[100vh] object-contain shadow-2xl"
                        onClick={(e) => e.stopPropagation()}
                      />
                    </div>
                  )}
                  {viewedNoteContent.content ? (
                    <pre className="whitespace-pre-wrap font-sans text-[#3e2723] text-base leading-relaxed bg-[#f8f9fa] rounded-xl p-4">
                      {viewedNoteContent.content}
                    </pre>
                  ) : (
                    !viewedNoteContent.attachments.length && (
                      <p className="text-[#3e2723]/50 italic">No text content.</p>
                    )
                  )}
                  <div className="pt-4 border-t border-[#3e2723]/10">
                    <button
                      type="button"
                      onClick={handleGenerateStudyGuideFromViewed}
                      disabled={
                        generatingGuideFromViewed ||
                        (!viewedNoteContent.content.trim() &&
                          viewedNoteContent.attachments.length === 0)
                      }
                      className="flex items-center gap-2 w-full sm:w-auto justify-center bg-[#001d3d] text-white px-4 py-3 rounded-xl font-bold shadow-md hover:bg-[#002855] transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {generatingGuideFromViewed ? (
                        <>
                          <Loader2 size={20} className="animate-spin shrink-0" />
                          Generating study guide…
                        </>
                      ) : (
                        <>
                          <BookOpen size={20} className="shrink-0" />
                          Generate study guide from this note
                        </>
                      )}
                    </button>
                  </div>
                </div>
              ) : (
                <p className="text-[#3e2723]/60">Could not load this note.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SmartNotebook;
