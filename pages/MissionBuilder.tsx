import React, { useContext, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Loader2,
  Upload,
  Link as LinkIcon,
  FileText,
  CheckCircle,
  Sparkles,
} from "lucide-react";
import { AppContext } from "../App";
import {
  generateStudyMaterial,
  reviseStudyMaterial,
  suggestMissionTitle,
  suggestEvaluationCriteria,
} from "../services/geminiService";
import { createMission, getClassById } from "../services/classroomService";
import { isSupabaseConfigured, supabase } from "../services/supabase";
import { useAuth } from "../hooks/useAuth";
import { LekoResponse } from "../types";

const MissionBuilder: React.FC = () => {
  const { classId } = useParams();
  const navigate = useNavigate();
  const { state } = useContext(AppContext);
  const { user } = useAuth();
  const [currentStep, setCurrentStep] = useState(1);
  const [textInput, setTextInput] = useState("");
  const [urlInput, setUrlInput] = useState("");
  const [conceptInput, setConceptInput] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [evaluationFile, setEvaluationFile] = useState<File | null>(null);
  const [evaluationPreviewUrl, setEvaluationPreviewUrl] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isRevising, setIsRevising] = useState(false);
  const [isAssigning, setIsAssigning] = useState(false);
  const [result, setResult] = useState<LekoResponse | null>(null);
  const [missionTitle, setMissionTitle] = useState("");
  const [evaluationCriteria, setEvaluationCriteria] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [revisionInput, setRevisionInput] = useState("");
  const [uploadWarning, setUploadWarning] = useState("");
  const [assignError, setAssignError] = useState("");
  const [stepError, setStepError] = useState("");
  const [classGrade, setClassGrade] = useState<string | undefined>(undefined);
  const [gradeError, setGradeError] = useState("");
  const [isSuggestingTitle, setIsSuggestingTitle] = useState(false);
  const [isSuggestingCriteria, setIsSuggestingCriteria] = useState(false);

  const steps = [
    { id: 1, label: "Add lesson materials" },
    { id: 2, label: "Define evaluation" },
    { id: 3, label: "Review & edit" },
    { id: 4, label: "Summary & assign" },
  ];

  const isStorageConfigured = isSupabaseConfigured;

  const fileInputRef = useRef<HTMLInputElement>(null);
  const evaluationFileInputRef = useRef<HTMLInputElement>(null);
  const reviewRef = useRef<HTMLDivElement>(null);
  const videoPreviewUrlRef = useRef<string | null>(null);

  const hasMaterial =
    Boolean(textInput.trim()) ||
    Boolean(urlInput.trim()) ||
    Boolean(conceptInput.trim()) ||
    Boolean(selectedFile);
  const canProceedToReview = Boolean(missionTitle.trim());

  const hasSuggestContext = Boolean(
    result || textInput.trim() || conceptInput.trim() || urlInput.trim()
  );

  const getSuggestTitleContext = () => {
    if (result) {
      return { summary: result.summary, title: result.title, topic: result.title };
    }
    const topic = [textInput.trim(), conceptInput.trim(), urlInput.trim()]
      .filter(Boolean)
      .join(" ");
    return { topic: topic || undefined };
  };

  const getSuggestCriteriaContext = () => {
    if (result) {
      return {
        summary: result.summary,
        activities: result.activities?.map((a) => ({
          title: a.title,
          expectedOutput: a.expectedOutput,
        })),
        topic: result.title,
      };
    }
    const topic = [textInput.trim(), conceptInput.trim(), urlInput.trim()]
      .filter(Boolean)
      .join(" ");
    return { topic: topic || undefined };
  };

  const handleSuggestTitle = async () => {
    if (!hasSuggestContext || isSuggestingTitle) return;
    setIsSuggestingTitle(true);
    setStepError("");
    try {
      const suggestion = await suggestMissionTitle(getSuggestTitleContext());
      if (suggestion) setMissionTitle(suggestion);
    } catch (error) {
      setStepError(
        error instanceof Error
          ? error.message
          : "Could not suggest a title. Please try again or type one yourself."
      );
    } finally {
      setIsSuggestingTitle(false);
    }
  };

  const handleSuggestCriteria = async () => {
    if (!hasSuggestContext || isSuggestingCriteria) return;
    setIsSuggestingCriteria(true);
    setStepError("");
    try {
      const suggestion = await suggestEvaluationCriteria(getSuggestCriteriaContext());
      if (suggestion) setEvaluationCriteria(suggestion);
    } catch (error) {
      setStepError(
        error instanceof Error
          ? error.message
          : "Could not suggest criteria. Please try again or type them yourself."
      );
    } finally {
      setIsSuggestingCriteria(false);
    }
  };

  const fileToBase64 = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => {
        const base64 = (reader.result as string).split(",")[1];
        resolve(base64);
      };
      reader.onerror = reject;
    });

  const withTimeout = async <T,>(promise: Promise<T>, ms: number, message: string): Promise<T> => {
    let timeoutId: number | undefined;
    const timeoutPromise = new Promise<T>((_, reject) => {
      timeoutId = window.setTimeout(() => reject(new Error(message)), ms);
    });
    const result = await Promise.race([promise, timeoutPromise]);
    if (timeoutId) window.clearTimeout(timeoutId);
    return result;
  };

  useEffect(() => {
    const loadClassGrade = async () => {
      if (!classId) return;
      try {
        const classData = await getClassById(classId);
        setClassGrade(classData?.grade);
        if (classData?.grade) {
          setGradeError("");
        }
      } catch (error) {
        console.error("Failed to load class details", error);
        setGradeError("We couldn't load the class grade. Please refresh and try again.");
      }
    };
    loadClassGrade();
  }, [classId]);

  useEffect(() => {
    if (!result || currentStep !== 3) return;
    const timer = window.setTimeout(() => {
      reviewRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 100);
    return () => window.clearTimeout(timer);
  }, [result, currentStep]);

  useEffect(() => {
    return () => {
      if (videoPreviewUrlRef.current) URL.revokeObjectURL(videoPreviewUrlRef.current);
    };
  }, []);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files && event.target.files[0]) {
      const file = event.target.files[0];
      setSelectedFile(file);
      if (file.type.startsWith("image/")) {
        if (videoPreviewUrlRef.current) {
          URL.revokeObjectURL(videoPreviewUrlRef.current);
          videoPreviewUrlRef.current = null;
        }
        const reader = new FileReader();
        reader.onloadend = () => setPreviewUrl(reader.result as string);
        reader.readAsDataURL(file);
      } else if (file.type.startsWith("video/")) {
        if (videoPreviewUrlRef.current) URL.revokeObjectURL(videoPreviewUrlRef.current);
        videoPreviewUrlRef.current = URL.createObjectURL(file);
        setPreviewUrl(videoPreviewUrlRef.current);
      } else {
        if (videoPreviewUrlRef.current) {
          URL.revokeObjectURL(videoPreviewUrlRef.current);
          videoPreviewUrlRef.current = null;
        }
        setPreviewUrl(null);
      }
    }
  };

  const handleEvaluationFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files && event.target.files[0]) {
      const file = event.target.files[0];
      setEvaluationFile(file);
      if (file.type.startsWith("image/")) {
        const reader = new FileReader();
        reader.onloadend = () => setEvaluationPreviewUrl(reader.result as string);
        reader.readAsDataURL(file);
      } else {
        setEvaluationPreviewUrl(null);
      }
    }
  };

  const handleGenerate = async () => {
    if (!hasMaterial) return;
    if (!classGrade) {
      setGradeError("Class grade is required before generating a mission pack.");
      return;
    }
    setIsGenerating(true);
    setUploadWarning("");
    setGradeError("");
    setAssignError("");
    try {
      let imageBase64: string | undefined;
      let videoBase64: string | undefined;
      let videoMimeType: string | undefined;
      if (selectedFile && selectedFile.type.startsWith("image/")) {
        imageBase64 = await fileToBase64(selectedFile);
      } else if (selectedFile && selectedFile.type.startsWith("video/")) {
        videoBase64 = await fileToBase64(selectedFile);
        videoMimeType = selectedFile.type || "video/mp4";
      }
      let evaluationAttachment: { mimeType: string; data: string } | undefined;
      if (evaluationFile) {
        const evaluationBase64 = await fileToBase64(evaluationFile);
        evaluationAttachment = {
          mimeType: evaluationFile.type || "application/pdf",
          data: evaluationBase64,
        };
      }
      let content = "";
      if (urlInput.trim()) content += `Source URL: ${urlInput.trim()}\n\n`;
      if (textInput.trim()) content += `Teacher Notes:\n${textInput.trim()}`;
      if (
        selectedFile &&
        !selectedFile.type.startsWith("image/") &&
        !selectedFile.type.startsWith("video/")
      ) {
        content += `${content ? "\n\n" : ""}Attached file: ${selectedFile.name}`;
      }
      if (!content && imageBase64) {
        content =
          "Analyze this image (which might be a photo of a textbook) and extract key educational concepts.";
      }
      if (!content && conceptInput.trim()) {
        content = "Use the provided concept to build a complete mission pack.";
      }
      const response = await generateStudyMaterial(
        content,
        classGrade,
        state.learningStyle,
        imageBase64,
        {
          concept: conceptInput.trim() || undefined,
          evaluationCriteria: evaluationCriteria.trim() || undefined,
          evaluationAttachmentName: evaluationFile?.name,
          attachments: evaluationAttachment ? [evaluationAttachment] : undefined,
          imageMimeType: selectedFile?.type?.startsWith("image/") ? selectedFile.type : undefined,
          videoBase64,
          videoMimeType,
          useThinking: true,
        }
      );
      setResult(response);
      if (!missionTitle.trim()) {
        setMissionTitle(response.title);
      }
    } catch (error) {
      alert(
        error instanceof Error ? error.message : "Mission pack generation failed. Please try again."
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleContinueToEvaluation = () => {
    if (!hasMaterial) return;
    setStepError("");
    setCurrentStep(2);
  };

  const handleContinueToReview = () => {
    if (!canProceedToReview) {
      setStepError("Mission name is required before reviewing the mission pack.");
      return;
    }
    setStepError("");
    setCurrentStep(3);
  };

  const handleApplyRevision = async () => {
    if (!result || !revisionInput.trim()) return;
    setIsRevising(true);
    setAssignError("");
    try {
      const revised = await reviseStudyMaterial(
        result,
        revisionInput.trim(),
        classGrade,
        state.learningStyle,
        evaluationCriteria.trim() || undefined
      );
      setResult(revised);
      setRevisionInput("");
    } catch (error) {
      alert(error instanceof Error ? error.message : "Revision failed. Please try again.");
    } finally {
      setIsRevising(false);
    }
  };

  const handleAcceptMaterials = () => {
    if (!result) return;
    setCurrentStep(4);
  };

  const handleAssign = async () => {
    if (!classId || !user || !result) return;
    setIsAssigning(true);
    setUploadWarning("");
    setAssignError("");
    try {
      const files: { path: string; name: string; url?: string }[] = [];
      const evaluationFiles: { path: string; name: string; url?: string; mimeType?: string }[] = [];
      if (selectedFile) {
        try {
          if (!supabase) {
            throw new Error("Supabase storage not configured");
          }
          const bucket = import.meta.env.VITE_SUPABASE_STORAGE_BUCKET as string;
          const path = `missions/${classId}/${Date.now()}_${selectedFile.name}`;
          const uploadResult = await withTimeout(
            supabase.storage.from(bucket).upload(path, selectedFile, {
              cacheControl: "3600",
              upsert: false,
            }),
            10000,
            "Upload timed out."
          );
          const { error } = uploadResult;
          if (error) {
            throw error;
          }
          const { data } = supabase.storage.from(bucket).getPublicUrl(path);
          files.push({ path, name: selectedFile.name, url: data.publicUrl });
        } catch (error) {
          setUploadWarning(
            "Storage is not available. The mission will be assigned, but the file won't be saved."
          );
        }
      }
      if (evaluationFile) {
        try {
          if (!supabase) {
            throw new Error("Supabase storage not configured");
          }
          const bucket = import.meta.env.VITE_SUPABASE_STORAGE_BUCKET as string;
          const path = `missions/${classId}/evaluation_${Date.now()}_${evaluationFile.name}`;
          const uploadResult = await withTimeout(
            supabase.storage.from(bucket).upload(path, evaluationFile, {
              cacheControl: "3600",
              upsert: false,
            }),
            10000,
            "Upload timed out."
          );
          const { error } = uploadResult;
          if (error) {
            throw error;
          }
          const { data } = supabase.storage.from(bucket).getPublicUrl(path);
          evaluationFiles.push({
            path,
            name: evaluationFile.name,
            url: data.publicUrl,
            mimeType: evaluationFile.type || undefined,
          });
        } catch (error) {
          setUploadWarning(
            "Storage is not available. The mission will be assigned, but the evaluation file won't be saved."
          );
        }
      }

      await withTimeout(
        createMission({
          classId,
          teacherId: user.id,
          title: missionTitle || result.title,
          evaluationCriteria: evaluationCriteria.trim() || undefined,
          evaluationFiles: evaluationFiles.length ? evaluationFiles : undefined,
          dueDate: dueDate || undefined,
          content: { ...result, id: Date.now().toString(), timestamp: Date.now() },
          sourceUrl: urlInput.trim() || undefined,
          sourceNotes: textInput.trim() || undefined,
          sourceFiles: files.length ? files : undefined,
        }),
        10000,
        "Mission creation timed out."
      );
      navigate(`/teacher/class/${classId}`);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : typeof error === "object" && error && "message" in error
            ? String((error as { message?: string }).message)
            : "Assigning mission failed. Please try again.";
      setAssignError(`${message} If this persists, check your Supabase RLS policies for missions.`);
    } finally {
      setIsAssigning(false);
    }
  };

  return (
    <div className="space-y-8 pb-12">
      <button
        onClick={() => navigate(`/teacher/class/${classId}`)}
        className="flex items-center gap-2 text-[#001d3d] font-bold"
      >
        <ArrowLeft size={18} /> Back to class
      </button>

      <div className="bg-white rounded-3xl border border-[#3e2723]/10 shadow-sm p-6 space-y-6">
        <h2 className="text-2xl font-extrabold text-[#3e2723] font-display">
          Build a mission pack
        </h2>
        <div className="flex flex-wrap gap-2">
          {steps.map((step) => {
            const isActive = step.id === currentStep;
            const isDone = step.id < currentStep;
            return (
              <div
                key={step.id}
                className={`flex items-center gap-2 px-3 py-2 rounded-full text-xs font-bold border ${
                  isActive
                    ? "border-[#001d3d] bg-[#001d3d]/5 text-[#001d3d]"
                    : isDone
                      ? "border-green-200 bg-green-50 text-green-700"
                      : "border-[#3e2723]/10 text-[#3e2723]/60"
                }`}
              >
                <span className="w-5 h-5 rounded-full border flex items-center justify-center text-[10px]">
                  {step.id}
                </span>
                <span>{step.label}</span>
              </div>
            );
          })}
        </div>
      </div>

      {currentStep === 1 && (
        <div className="bg-white rounded-3xl border border-[#3e2723]/10 shadow-sm p-6 space-y-6">
          <div className="flex items-center gap-2 text-[#001d3d] font-bold">
            <CheckCircle size={18} /> Step 1: Add lesson materials
          </div>
          <p className="text-sm text-[#3e2723]/60">
            Add a concept, links, notes, or files so Leko can build the mission pack.
          </p>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-[#3e2723] uppercase tracking-wide mb-1.5">
                Concept
              </label>
              <input
                type="text"
                value={conceptInput}
                onChange={(event) => setConceptInput(event.target.value)}
                className="w-full rounded-xl border border-[#3e2723]/20 p-3 focus:outline-none focus:ring-2 focus:ring-[#001d3d]/40"
                placeholder="Photosynthesis, Newton's Laws, Pythagorean Theorem..."
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#3e2723] uppercase tracking-wide mb-1.5">
                Paste URL (Article/Wiki)
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-3 flex items-center text-[#3e2723]/40">
                  <LinkIcon size={16} />
                </div>
                <input
                  type="url"
                  value={urlInput}
                  onChange={(event) => setUrlInput(event.target.value)}
                  className="w-full rounded-xl border border-[#3e2723]/20 p-3 pl-9 focus:outline-none focus:ring-2 focus:ring-[#001d3d]/40"
                  placeholder="https://en.wikipedia.org/wiki/Solar_System"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#3e2723] uppercase tracking-wide mb-1.5">
                Paste Text or Notes
              </label>
              <textarea
                value={textInput}
                onChange={(event) => setTextInput(event.target.value)}
                className="w-full rounded-xl border border-[#3e2723]/20 p-3 h-28 focus:outline-none focus:ring-2 focus:ring-[#001d3d]/40"
                placeholder="Paste lecture notes or key points..."
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#3e2723] uppercase tracking-wide mb-1.5">
                Upload a photo, PDF, or video
              </label>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full flex items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#3e2723]/20 bg-[#f8fafc] py-6 text-[#3e2723]/70 font-semibold"
              >
                <Upload size={18} /> Click to upload
              </button>
              <input
                type="file"
                ref={fileInputRef}
                accept="image/*,application/pdf,video/mp4,video/webm"
                className="hidden"
                onChange={handleFileChange}
              />
              {!isStorageConfigured && (
                <p className="mt-2 text-xs text-[#3e2723]/60">
                  Supabase Storage isn’t configured. Files won’t be saved to the class.
                </p>
              )}
              {previewUrl && selectedFile?.type.startsWith("video/") && (
                <div className="mt-3 rounded-xl border border-[#3e2723]/10 bg-white p-2">
                  <video
                    src={previewUrl}
                    controls
                    className="max-h-40 w-full rounded-lg object-contain"
                    preload="metadata"
                  />
                  <p className="mt-1 text-xs text-[#3e2723]/60">{selectedFile.name}</p>
                </div>
              )}
              {previewUrl && selectedFile?.type.startsWith("image/") && (
                <div className="mt-3 rounded-xl border border-[#3e2723]/10 bg-white p-2">
                  <img src={previewUrl} alt="Preview" className="max-h-40 w-full object-contain" />
                </div>
              )}
              {selectedFile && !previewUrl && (
                <div className="mt-3 rounded-xl border border-[#3e2723]/10 bg-white p-3">
                  <p className="text-sm font-semibold text-[#3e2723]">{selectedFile.name}</p>
                  <p className="text-xs text-[#3e2723]/60">
                    {selectedFile.type || "File attached"}
                  </p>
                </div>
              )}
            </div>

            <button
              onClick={handleContinueToEvaluation}
              disabled={!hasMaterial}
              className={`w-full py-3 rounded-xl font-bold text-white transition-colors ${
                hasMaterial ? "bg-[#001d3d] hover:bg-[#002855]" : "bg-[#3e2723]/40"
              }`}
            >
              Continue to evaluation (Step 2)
            </button>
          </div>
        </div>
      )}

      {currentStep === 2 && (
        <div className="bg-white rounded-3xl border border-[#3e2723]/10 shadow-sm p-6 space-y-6">
          <div className="flex items-center gap-2 text-[#001d3d] font-bold">
            <CheckCircle size={18} /> Step 2: Define evaluation
          </div>
          <p className="text-sm text-[#3e2723]/60">
            Add mission details and how performance should be evaluated.
          </p>
          {stepError && (
            <div className="rounded-xl bg-red-50 border border-red-100 text-red-700 text-sm font-semibold px-4 py-3">
              {stepError}
            </div>
          )}
          <div className="grid md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <label className="text-xs font-bold text-[#3e2723] uppercase tracking-wide">
                  Mission name
                </label>
                <button
                  type="button"
                  onClick={handleSuggestTitle}
                  disabled={!hasSuggestContext || isSuggestingTitle}
                  title={
                    hasSuggestContext
                      ? "Suggest with AI"
                      : "Add lesson materials in Step 1 to use suggestions"
                  }
                  aria-label="Suggest with AI"
                  className="flex items-center gap-1 shrink-0 px-1.5 py-0.5 rounded-md border border-[#3e2723]/20 bg-[#f8fafc] text-[10px] font-bold text-[#3e2723] uppercase tracking-wide hover:bg-[#e2e8f0] disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {isSuggestingTitle ? (
                    <Loader2 size={10} className="animate-spin" />
                  ) : (
                    <Sparkles size={10} />
                  )}
                  <span>Suggest</span>
                </button>
              </div>
              <input
                type="text"
                value={missionTitle}
                onChange={(event) => setMissionTitle(event.target.value)}
                className="w-full rounded-xl border border-[#3e2723]/20 p-3 focus:outline-none focus:ring-2 focus:ring-[#001d3d]/40"
                placeholder="Mission title"
              />
            </div>
            <div className="space-y-2">
              <label className="text-xs font-bold text-[#3e2723] uppercase tracking-wide">
                Mission deadline (optional)
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(event) => setDueDate(event.target.value)}
                className="w-full rounded-xl border border-[#3e2723]/20 p-3 focus:outline-none focus:ring-2 focus:ring-[#001d3d]/40"
              />
            </div>
          </div>
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <label className="text-xs font-bold text-[#3e2723] uppercase tracking-wide">
                Evaluation criteria
              </label>
              <button
                type="button"
                onClick={handleSuggestCriteria}
                disabled={!hasSuggestContext || isSuggestingCriteria}
                title={
                  hasSuggestContext
                    ? "Suggest with AI"
                    : "Add lesson materials in Step 1 to use suggestions"
                }
                aria-label="Suggest with AI"
                className="flex items-center gap-1 shrink-0 px-1.5 py-0.5 rounded-md border border-[#3e2723]/20 bg-[#f8fafc] text-[10px] font-bold text-[#3e2723] uppercase tracking-wide hover:bg-[#e2e8f0] disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {isSuggestingCriteria ? (
                  <Loader2 size={10} className="animate-spin" />
                ) : (
                  <Sparkles size={10} />
                )}
                <span>Suggest</span>
              </button>
            </div>
            <textarea
              value={evaluationCriteria}
              onChange={(event) => setEvaluationCriteria(event.target.value)}
              className="w-full rounded-xl border border-[#3e2723]/20 p-3 h-28 focus:outline-none focus:ring-2 focus:ring-[#001d3d]/40"
              placeholder="Explain how performance should be evaluated (skills, rubric, expectations)."
            />
            <p className="text-xs text-[#3e2723]/60">
              This criteria will be stored for automated evaluation later.
            </p>
          </div>
          <div className="space-y-2">
            <label className="text-xs font-bold text-[#3e2723] uppercase tracking-wide">
              Upload evaluation criteria (PDF or image)
            </label>
            <button
              type="button"
              onClick={() => evaluationFileInputRef.current?.click()}
              className="w-full flex items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#3e2723]/20 bg-[#f8fafc] py-6 text-[#3e2723]/70 font-semibold"
            >
              <Upload size={18} /> Upload evaluation document
            </button>
            <input
              type="file"
              ref={evaluationFileInputRef}
              accept="image/*,application/pdf"
              className="hidden"
              onChange={handleEvaluationFileChange}
            />
            <p className="text-xs text-[#3e2723]/60">
              Leko will read this document to understand how to evaluate the mission.
            </p>
            {evaluationPreviewUrl && (
              <div className="mt-3 rounded-xl border border-[#3e2723]/10 bg-white p-2">
                <img
                  src={evaluationPreviewUrl}
                  alt="Evaluation preview"
                  className="max-h-40 w-full object-contain"
                />
              </div>
            )}
            {evaluationFile && !evaluationPreviewUrl && (
              <div className="mt-3 rounded-xl border border-[#3e2723]/10 bg-white p-3">
                <p className="text-sm font-semibold text-[#3e2723]">{evaluationFile.name}</p>
                <p className="text-xs text-[#3e2723]/60">
                  {evaluationFile.type || "File attached"}
                </p>
              </div>
            )}
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              onClick={() => setCurrentStep(1)}
              className="px-4 py-2 rounded-lg border border-[#3e2723]/20 text-[#3e2723] font-bold hover:bg-[#f8fafc]"
            >
              Back to materials
            </button>
            <button
              onClick={handleContinueToReview}
              disabled={!canProceedToReview}
              className={`px-4 py-2 rounded-lg font-bold text-white ${
                canProceedToReview ? "bg-[#001d3d] hover:bg-[#002855]" : "bg-[#3e2723]/40"
              }`}
            >
              Continue to review (Step 3)
            </button>
          </div>
        </div>
      )}

      {currentStep === 3 && (
        <div
          ref={reviewRef}
          className="bg-white rounded-3xl border border-[#3e2723]/10 shadow-sm p-6 space-y-6"
        >
          <div className="flex items-center gap-2 text-[#001d3d] font-bold">
            <CheckCircle size={18} /> Step 3: Review mission learning content
          </div>
          {gradeError && (
            <div className="rounded-xl bg-red-50 border border-red-100 text-red-700 text-sm font-semibold px-4 py-3">
              {gradeError}
            </div>
          )}

          {!result && (
            <div className="space-y-4">
              <p className="text-sm text-[#3e2723]/60">
                Generate the mission pack to preview what students will see.
              </p>
              <button
                onClick={handleGenerate}
                disabled={isGenerating}
                className={`w-full py-3 rounded-xl font-bold text-white transition-colors ${
                  isGenerating ? "bg-[#3e2723]/40" : "bg-[#001d3d] hover:bg-[#002855]"
                }`}
              >
                {isGenerating ? (
                  <span className="flex items-center justify-center gap-2">
                    <Loader2 className="animate-spin" size={18} /> Generating mission pack...
                  </span>
                ) : (
                  <span className="flex items-center justify-center gap-2">
                    <FileText size={18} /> Generate mission pack
                  </span>
                )}
              </button>
              <button
                onClick={() => setCurrentStep(2)}
                className="px-4 py-2 rounded-lg border border-[#3e2723]/20 text-[#3e2723] font-bold hover:bg-[#f8fafc]"
              >
                Back to evaluation
              </button>
            </div>
          )}

          {result && (
            <>
              <div className="bg-[#f8fafc] rounded-2xl p-4 text-sm text-[#3e2723]/70 space-y-3">
                <div>
                  <p className="font-bold text-[#3e2723]">{result.title}</p>
                  <p className="mt-2">{result.summary}</p>
                </div>
                <div className="flex flex-wrap gap-2 text-xs font-semibold text-[#001d3d]">
                  <span className="bg-white px-2 py-1 rounded-full border border-[#3e2723]/10">
                    Outline points: {result.outline.length}
                  </span>
                  <span className="bg-white px-2 py-1 rounded-full border border-[#3e2723]/10">
                    Flashcards: {result.flashcards.length}
                  </span>
                  <span className="bg-white px-2 py-1 rounded-full border border-[#3e2723]/10">
                    Activities: {result.activities.length}
                  </span>
                  <span className="bg-white px-2 py-1 rounded-full border border-[#3e2723]/10">
                    Quiz: {result.quiz?.length ?? 0} questions
                  </span>
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-2xl border border-[#3e2723]/10 bg-white p-4 space-y-3">
                  <p className="text-xs font-bold uppercase tracking-wide text-[#3e2723]/60">
                    Outline points
                  </p>
                  {result.outline.length === 0 ? (
                    <p className="text-sm text-[#3e2723]/60">No outline points generated yet.</p>
                  ) : (
                    <div className="space-y-3">
                      {result.outline.map((item, index) => (
                        <div key={`${item.point}-${index}`} className="text-sm text-[#3e2723]">
                          <p className="font-semibold">
                            {index + 1}. {item.point}
                          </p>
                          {item.subpoints.length > 0 && (
                            <ul className="list-disc list-inside text-[#3e2723]/70 mt-1">
                              {item.subpoints.map((subpoint, subIndex) => (
                                <li key={`${item.point}-${subIndex}`}>{subpoint}</li>
                              ))}
                            </ul>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rounded-2xl border border-[#3e2723]/10 bg-white p-4 space-y-3">
                  <p className="text-xs font-bold uppercase tracking-wide text-[#3e2723]/60">
                    Flashcards
                  </p>
                  {result.flashcards.length === 0 ? (
                    <p className="text-sm text-[#3e2723]/60">No flashcards generated yet.</p>
                  ) : (
                    <div className="space-y-3">
                      {result.flashcards.map((card, index) => (
                        <div key={`${card.front}-${index}`} className="text-sm text-[#3e2723]">
                          <p className="font-semibold">Q: {card.front}</p>
                          <p className="text-[#3e2723]/70">A: {card.back}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rounded-2xl border border-[#3e2723]/10 bg-white p-4 space-y-3">
                  <p className="text-xs font-bold uppercase tracking-wide text-[#3e2723]/60">
                    Activities
                  </p>
                  {result.activities.length === 0 ? (
                    <p className="text-sm text-[#3e2723]/60">No activities generated yet.</p>
                  ) : (
                    <div className="space-y-3">
                      {result.activities.map((activity, index) => (
                        <div key={`${activity.title}-${index}`} className="text-sm text-[#3e2723]">
                          <p className="font-semibold">{activity.title}</p>
                          <p className="text-[#3e2723]/70">{activity.description}</p>
                          {activity.expectedOutput && (
                            <p className="text-xs text-[#3e2723]/60 mt-1">
                              Expected output: {activity.expectedOutput}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rounded-2xl border border-[#3e2723]/10 bg-white p-4 space-y-3">
                  <p className="text-xs font-bold uppercase tracking-wide text-[#3e2723]/60">
                    Quiz questions
                  </p>
                  {result.quiz && result.quiz.length > 0 ? (
                    <div className="space-y-3">
                      {result.quiz.map((question, index) => (
                        <div
                          key={`${question.question}-${index}`}
                          className="text-sm text-[#3e2723]"
                        >
                          <p className="font-semibold">
                            {index + 1}. {question.question}
                          </p>
                          <ul className="list-disc list-inside text-[#3e2723]/70 mt-1">
                            {question.options.map((option, optionIndex) => (
                              <li key={`${question.question}-${optionIndex}`}>{option}</li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-[#3e2723]/60">No quiz questions generated yet.</p>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-[#3e2723] uppercase tracking-wide">
                  Suggest changes to the material
                </label>
                <textarea
                  value={revisionInput}
                  onChange={(event) => setRevisionInput(event.target.value)}
                  className="w-full rounded-xl border border-[#3e2723]/20 p-3 h-24 focus:outline-none focus:ring-2 focus:ring-[#001d3d]/40"
                  placeholder="Make it shorter, add more quiz questions, simplify the summary..."
                />
                <button
                  onClick={handleApplyRevision}
                  disabled={!revisionInput.trim() || isRevising}
                  className={`px-4 py-2 rounded-lg font-bold text-white ${
                    revisionInput.trim() && !isRevising
                      ? "bg-[#001d3d] hover:bg-[#002855]"
                      : "bg-[#3e2723]/40"
                  }`}
                >
                  {isRevising ? "Updating..." : "Apply changes"}
                </button>
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  onClick={() => setCurrentStep(2)}
                  className="px-4 py-2 rounded-lg border border-[#3e2723]/20 text-[#3e2723] font-bold hover:bg-[#f8fafc]"
                >
                  Back to evaluation
                </button>
                <button
                  onClick={handleGenerate}
                  disabled={isGenerating}
                  className={`px-4 py-2 rounded-lg font-bold text-white ${
                    isGenerating ? "bg-[#3e2723]/40" : "bg-[#001d3d] hover:bg-[#002855]"
                  }`}
                >
                  {isGenerating ? "Regenerating..." : "Regenerate mission pack"}
                </button>
                <button
                  onClick={handleAcceptMaterials}
                  disabled={!result || isGenerating || isRevising}
                  className={`px-4 py-2 rounded-lg font-bold text-white ${
                    result && !isGenerating && !isRevising
                      ? "bg-green-600 hover:bg-green-700"
                      : "bg-[#3e2723]/40"
                  }`}
                >
                  Accept all material (Step 4)
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {currentStep === 4 && (
        <div className="bg-white rounded-3xl border border-[#3e2723]/10 shadow-sm p-6 space-y-6">
          <div className="flex items-center gap-2 text-[#001d3d] font-bold">
            <CheckCircle size={18} /> Step 4: Summary & assign
          </div>
          {uploadWarning && (
            <div className="rounded-xl bg-yellow-50 border border-yellow-200 px-4 py-3 text-sm text-[#3e2723]">
              {uploadWarning}
            </div>
          )}
          {assignError && (
            <div className="rounded-xl bg-red-50 border border-red-100 text-red-700 text-sm font-semibold px-4 py-3">
              {assignError}
            </div>
          )}
          <div className="rounded-2xl border border-[#3e2723]/10 bg-[#f8fafc] p-4 space-y-3">
            <div>
              <p className="text-xs font-bold text-[#3e2723]/60 uppercase tracking-wide">
                Mission name
              </p>
              <p className="text-[#3e2723] font-semibold">{missionTitle || result?.title}</p>
            </div>
            <div>
              <p className="text-xs font-bold text-[#3e2723]/60 uppercase tracking-wide">
                Deadline
              </p>
              <p className="text-[#3e2723]">{dueDate || "Flexible"}</p>
            </div>
            {evaluationCriteria.trim() && (
              <div>
                <p className="text-xs font-bold text-[#3e2723]/60 uppercase tracking-wide">
                  Evaluation criteria
                </p>
                <p className="text-[#3e2723]">{evaluationCriteria}</p>
              </div>
            )}
          </div>
          {result && (
            <div className="flex flex-wrap gap-2 text-xs font-semibold text-[#001d3d]">
              <span className="bg-[#f0f2f5] px-2 py-1 rounded-full">
                Outline points: {result.outline.length}
              </span>
              <span className="bg-[#f0f2f5] px-2 py-1 rounded-full">
                Flashcards: {result.flashcards.length}
              </span>
              <span className="bg-[#f0f2f5] px-2 py-1 rounded-full">
                Activities: {result.activities.length}
              </span>
              <span className="bg-[#f0f2f5] px-2 py-1 rounded-full">
                Quiz: {result.quiz?.length ?? 0} questions
              </span>
            </div>
          )}
          <div className="flex flex-wrap gap-3">
            <button
              onClick={() => setCurrentStep(3)}
              className="px-4 py-2 rounded-lg border border-[#3e2723]/20 text-[#3e2723] font-bold hover:bg-[#f8fafc]"
            >
              Back to review
            </button>
            <button
              onClick={handleAssign}
              disabled={isAssigning || !result}
              className={`px-4 py-2 rounded-lg font-bold text-white ${
                isAssigning || !result ? "bg-[#3e2723]/40" : "bg-[#001d3d] hover:bg-[#002855]"
              }`}
            >
              {isAssigning ? "Assigning..." : "Assign mission to class"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default MissionBuilder;
