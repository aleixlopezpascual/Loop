import React, { useContext, useState, useEffect } from "react";
import { AppContext } from "../App";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import {
  ChevronLeft,
  ChevronRight,
  RotateCw,
  BrainCircuit,
  FileText,
  CheckSquare,
  CheckCircle,
  XCircle,
  Loader2,
  Volume2,
  PauseCircle,
  Activity as ActivityIcon,
  Gamepad2,
  Trophy,
  Star,
  ArrowRight,
  Download,
  FileDown,
  Layers,
  Image as ImageIcon,
  Share2,
  Link as LinkIcon,
  Mic,
} from "lucide-react";
import { LoopResponse } from "../types";
import { jsPDF } from "jspdf";
import html2canvas from "html2canvas";
import { useAuth } from "../hooks/useAuth";
import {
  saveMissionProgress,
  submitActivityResponse,
  submitMission,
} from "../services/classroomService";
import { explainQuizResults, gradeActivityResponse } from "../services/geminiService";

type ViewMode = "CARDS" | "MINDMAP" | "TEST" | "SUMMARY" | "ACTIVITIES";

const Toolkit: React.FC = () => {
  const { state } = useContext(AppContext);
  const { currentResult, activeMission } = state;
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [currentCardIndex, setCurrentCardIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>("SUMMARY");
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [showDownloadMenu, setShowDownloadMenu] = useState(false);
  const [showShareToast, setShowShareToast] = useState(false);
  const [isOutlineAudioPlaying, setIsOutlineAudioPlaying] = useState(false);

  // Quiz State
  const [quizQuestionIdx, setQuizQuestionIdx] = useState(0);
  const [quizSelected, setQuizSelected] = useState<number | null>(null);
  const [quizScore, setQuizScore] = useState(0);
  const [showQuizScore, setShowQuizScore] = useState(false);
  const [quizConceptStats, setQuizConceptStats] = useState<
    Record<string, { correct: number; total: number }>
  >({});
  const [quizUserAnswers, setQuizUserAnswers] = useState<(number | null)[]>([]);
  const [quizAiExplanations, setQuizAiExplanations] = useState<string[] | null>(null);
  const [loadingQuizExplanations, setLoadingQuizExplanations] = useState(false);

  // Active Item for History
  const [activeItem, setActiveItem] = useState<LoopResponse | null>(currentResult);

  // Activity Completion State: { [resultId]: [index1, index2] }
  const [completedActivities, setCompletedActivities] = useState<Record<string, number[]>>({});
  const [activityResponses, setActivityResponses] = useState<
    Record<string, Record<number, string>>
  >({});
  const [activityGrades, setActivityGrades] = useState<
    Record<string, Record<number, { score: number; feedback: string }>>
  >({});
  const [gradingActivity, setGradingActivity] = useState<{
    resultId: string;
    index: number;
  } | null>(null);
  const [evaluationAttachments, setEvaluationAttachments] = useState<
    Record<string, Array<{ mimeType: string; data: string; name?: string }>>
  >({});

  // Check for tab param in navigation
  useEffect(() => {
    const navState = location.state as { tab?: ViewMode } | null;
    if (navState?.tab) {
      setViewMode(navState.tab);
    }
  }, [location.state]);

  useEffect(() => {
    if (currentResult) setActiveItem(currentResult);
  }, [currentResult]);

  // Reset quiz state when switching to a different topic
  useEffect(() => {
    setQuizQuestionIdx(0);
    setQuizScore(0);
    setShowQuizScore(false);
    setQuizUserAnswers([]);
    setQuizConceptStats({});
    setQuizAiExplanations(null);
    setLoadingQuizExplanations(false);
  }, [activeItem?.id]);

  // Fetch AI explanations when quiz is completed (Gemini 3)
  useEffect(() => {
    if (
      !showQuizScore ||
      !activeItem?.quiz?.length ||
      quizUserAnswers.length !== activeItem.quiz.length
    )
      return;
    setLoadingQuizExplanations(true);
    explainQuizResults(activeItem.quiz, quizUserAnswers)
      .then(setQuizAiExplanations)
      .catch(() => setQuizAiExplanations([]))
      .finally(() => setLoadingQuizExplanations(false));
  }, [showQuizScore, activeItem?.quiz, activeItem?.id, quizUserAnswers.length]);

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

  const toggleOutlineAudio = () => {
    if (isOutlineAudioPlaying) {
      window.speechSynthesis.cancel();
      setIsOutlineAudioPlaying(false);
      return;
    }
    if (!activeItem) return;
    if (!activeItem.outline.length) return;
    const outlineText = activeItem.outline
      .map((point, index) => {
        const subpoints = point.subpoints.length ? `Details: ${point.subpoints.join(". ")}.` : "";
        return `Point ${index + 1}: ${point.point}. ${subpoints}`;
      })
      .join(" ");
    const utterance = new SpeechSynthesisUtterance(outlineText);
    utterance.onend = () => setIsOutlineAudioPlaying(false);
    window.speechSynthesis.speak(utterance);
    setIsOutlineAudioPlaying(true);
  };

  // Quiz Logic
  const handleQuizNext = async () => {
    if (!activeItem?.quiz || quizSelected === null) return;
    setQuizUserAnswers((prev) => [...prev, quizSelected]);
    const question = activeItem.quiz[quizQuestionIdx];
    const isCorrect = quizSelected === question.correctAnswer;
    const newScore = isCorrect ? quizScore + 1 : quizScore;
    const concept = question.conceptTag || "General";
    const updatedConcepts = {
      ...quizConceptStats,
      [concept]: {
        correct: (quizConceptStats[concept]?.correct || 0) + (isCorrect ? 1 : 0),
        total: (quizConceptStats[concept]?.total || 0) + 1,
      },
    };

    setQuizScore(newScore);
    setQuizConceptStats(updatedConcepts);

    if (quizQuestionIdx < activeItem.quiz.length - 1) {
      setQuizQuestionIdx((p) => p + 1);
      setQuizSelected(null);
      return;
    }

    setShowQuizScore(true);
    if (activeMission && user) {
      const concepts = (
        Object.entries(updatedConcepts) as Array<[string, { correct: number; total: number }]>
      ).map(([concept, stats]) => ({
        concept,
        correct: stats.correct,
        total: stats.total,
      }));
      await submitMission({
        classId: activeMission.classId,
        missionId: activeMission.id,
        studentId: user.id,
        score: newScore,
        total: activeItem.quiz.length,
        concepts,
      });
    }
  };

  // Activity Logic
  const handleActivityResponseChange = (idx: number, value: string) => {
    if (!activeItem) return;
    setActivityResponses((prev) => ({
      ...prev,
      [activeItem.id]: {
        ...(prev[activeItem.id] || {}),
        [idx]: value,
      },
    }));
  };

  const blobToBase64 = (blob: Blob): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(blob);
      reader.onload = () => {
        const result = reader.result as string;
        const base64 = result.split(",")[1];
        resolve(base64);
      };
      reader.onerror = reject;
    });

  const loadEvaluationAttachments = async () => {
    if (!activeMission?.evaluationFiles?.length) return [];
    if (evaluationAttachments[activeMission.id]) {
      return evaluationAttachments[activeMission.id];
    }
    const fetched = await Promise.all(
      activeMission.evaluationFiles.map(async (file) => {
        if (!file.url) return null;
        const response = await fetch(file.url);
        const blob = await response.blob();
        const data = await blobToBase64(blob);
        return {
          mimeType: file.mimeType || blob.type || "application/pdf",
          data,
          name: file.name,
        };
      })
    );
    const attachments = fetched.filter(Boolean) as Array<{
      mimeType: string;
      data: string;
      name?: string;
    }>;
    setEvaluationAttachments((prev) => ({ ...prev, [activeMission.id]: attachments }));
    return attachments;
  };

  const handleGradeActivity = async (idx: number) => {
    if (!activeItem) return;
    const response = activityResponses[activeItem.id]?.[idx]?.trim();
    if (!response) return;
    setGradingActivity({ resultId: activeItem.id, index: idx });
    try {
      const activity = activeItem.activities[idx];
      const attachments = await loadEvaluationAttachments();
      const gradeResult = await gradeActivityResponse({
        activityTitle: activity.title,
        activityDescription: activity.description,
        expectedOutput: activity.expectedOutput,
        studentResponse: response,
        evaluationCriteria: activeMission?.evaluationCriteria,
        evaluationAttachments: attachments,
      });
      setActivityGrades((prev) => ({
        ...prev,
        [activeItem.id]: {
          ...(prev[activeItem.id] || {}),
          [idx]: gradeResult,
        },
      }));
      if (activeMission && user) {
        await submitActivityResponse({
          classId: activeMission.classId,
          missionId: activeMission.id,
          studentId: user.id,
          activityIndex: idx,
          response,
          score: gradeResult.score,
          feedback: gradeResult.feedback,
        });
        const current = completedActivities[activeItem.id] || [];
        if (!current.includes(idx)) {
          const updated = [...current, idx];
          setCompletedActivities((prev) => ({ ...prev, [activeItem.id]: updated }));
          await saveMissionProgress({
            classId: activeMission.classId,
            missionId: activeMission.id,
            studentId: user.id,
            completedActivities: updated,
          });
        }
      }
    } catch (error) {
      console.error("Activity grading failed", error);
      alert(
        error instanceof Error
          ? error.message
          : "We couldn't grade this response. Please try again."
      );
    } finally {
      setGradingActivity(null);
    }
  };

  // Share Functionality
  const handleShare = () => {
    if (!activeItem) return;
    // Mock sharing link
    const link = `https://loop.app/share/${activeItem.id}`;
    navigator.clipboard.writeText(link);
    setShowShareToast(true);
    setTimeout(() => setShowShareToast(false), 3000);
  };

  // --- SEPARATE DOWNLOAD FUNCTIONS ---
  const sendEmailAlert = (type: string) => {
    if (state.userProfile.email) {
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
      if (y > 270) {
        doc.addPage();
        y = 20;
      }
      doc.setFont("helvetica", "bold");
      doc.text(`Card ${i + 1} Question:`, 10, y);
      doc.setFont("helvetica", "normal");
      const q = doc.splitTextToSize(card.front, 170);
      doc.text(q, 15, y + 5);
      y += q.length * 5 + 10;

      doc.setFont("helvetica", "bold");
      doc.text(`Answer:`, 10, y);
      doc.setFont("helvetica", "normal");
      const a = doc.splitTextToSize(card.back, 170);
      doc.text(a, 15, y + 5);
      y += a.length * 5 + 15;

      doc.setLineWidth(0.1);
      doc.line(10, y - 5, 200, y - 5);
    });
    doc.save(`${activeItem.title}_Flashcards.pdf`);
    setShowDownloadMenu(false);
  };

  const handleDownloadQuiz = () => {
    if (!activeItem) return;

    if (!activeItem.quiz || activeItem.quiz.length === 0) {
      alert(
        "No quiz is available for this topic. Quizzes are typically generated for older students."
      );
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
      if (y > 250) {
        doc.addPage();
        y = 20;
      }
      const questionText = doc.splitTextToSize(`${i + 1}. ${q.question}`, 180);
      doc.text(questionText, 10, y);
      y += questionText.length * 7;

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
      doc.text(`${i + 1}. ${q.options[q.correctAnswer]}`, 10, y);
      y += 10;
    });

    doc.save(`${activeItem.title}_Quiz.pdf`);
    setShowDownloadMenu(false);
  };

  const handleDownloadMindmap = async () => {
    if (viewMode !== "MINDMAP") {
      alert("Please switch to the 'Mind Map' tab to download the map!");
      setShowDownloadMenu(false);
      setViewMode("MINDMAP");
      return;
    }

    const element = document.getElementById("mindmap-content");
    if (!element) {
      alert("Mind map content not found. Please try again.");
      return;
    }

    try {
      alert("Generating full Mind Map PDF... This might take a few seconds.");

      // Clone node to ensure we capture everything regardless of scroll
      const clone = element.cloneNode(true) as HTMLElement;
      clone.style.position = "fixed";
      clone.style.top = "-9999px";
      clone.style.left = "-9999px";
      clone.style.width = "max-content"; // Ensure full width
      clone.style.height = "auto";
      clone.style.transform = "none";
      document.body.appendChild(clone);

      const canvas = await html2canvas(clone, {
        scale: 2,
        backgroundColor: "surface",
        logging: false,
        useCORS: true,
      });

      document.body.removeChild(clone);

      const imgData = canvas.toDataURL("image/png");

      // Create PDF matched to image dimensions
      const orientation = canvas.width > canvas.height ? "l" : "p";
      const pdf = new jsPDF({
        orientation,
        unit: "px",
        format: [canvas.width, canvas.height],
      });

      pdf.addImage(imgData, "PNG", 0, 0, canvas.width, canvas.height);
      pdf.save(`${activeItem?.title || "Mindmap"}_Map.pdf`);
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
      if (y > 250) {
        doc.addPage();
        y = 20;
      }

      doc.setFillColor(240, 240, 240);
      doc.rect(10, y - 5, 190, 30, "F");

      doc.setFontSize(14);
      doc.setTextColor(0, 29, 61);
      doc.text(`Activity #${i + 1}: ${act.title}`, 15, y);
      y += 10;

      doc.setFontSize(12);
      doc.setTextColor(62, 39, 35);
      const desc = doc.splitTextToSize(act.description, 180);
      doc.text(desc, 15, y);
      y += desc.length * 7 + 15;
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
    doc.setTextColor(0, 29, 61); // primary
    doc.text(activeItem.title, 105, 100, { align: "center" });

    doc.setFontSize(16);
    doc.setTextColor(62, 39, 35); // ink
    doc.text("Complete Study Guide", 105, 115, { align: "center" });

    doc.setFontSize(10);
    doc.text(`Generated by Loop AI on ${new Date().toLocaleDateString()}`, 105, 280, {
      align: "center",
    });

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
      if (y > 260) {
        doc.addPage();
        y = 20;
      }

      doc.setFillColor(245, 245, 245);
      doc.rect(10, y - 5, 190, 20, "F");

      doc.setFont("helvetica", "bold");
      doc.text(`Q${i + 1}: ${card.front}`, 15, y);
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
        if (y > 240) {
          doc.addPage();
          y = 20;
        }

        doc.setFont("helvetica", "bold");
        const qText = doc.splitTextToSize(`${i + 1}. ${q.question}`, 180);
        doc.text(qText, 10, y);
        y += qText.length * 6 + 4;

        doc.setFont("helvetica", "normal");
        q.options.forEach((opt, oi) => {
          doc.text(`   [ ${oi === q.correctAnswer ? " " : " "} ] ${opt}`, 10, y);
          y += 6;
        });
        y += 10;
      });

      // Answers
      y += 10;
      if (y > 270) {
        doc.addPage();
        y = 20;
      } else {
        y += 10;
      }
      doc.setFontSize(12);
      doc.setFont("helvetica", "bold");
      doc.text("Answer Key:", 10, y);
      y += 8;
      doc.setFont("helvetica", "normal");

      activeItem.quiz.forEach((q, i) => {
        if (y > 280) {
          doc.addPage();
          y = 20;
        }
        doc.text(`${i + 1}: ${q.options[q.correctAnswer]}`, 10, y);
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
      const container = document.createElement("div");
      container.style.position = "fixed";
      container.style.top = "-9999px";
      container.style.left = "-9999px";
      container.style.width = "1200px";
      container.style.backgroundColor = "#ffffff";
      container.style.display = "flex";
      container.style.flexDirection = "column";
      container.style.alignItems = "center";
      container.style.gap = "32px";
      container.style.padding = "32px";

      const titleBox = document.createElement("div");
      titleBox.innerText = activeItem.title;
      titleBox.style.backgroundColor = "#0ea5e9";
      titleBox.style.color = "white";
      titleBox.style.padding = "20px 40px";
      titleBox.style.borderRadius = "16px";
      titleBox.style.fontSize = "26px";
      titleBox.style.fontWeight = "600";
      titleBox.style.border = "2px solid white";
      titleBox.style.boxShadow = "0 10px 15px -3px rgba(0, 0, 0, 0.1)";
      container.appendChild(titleBox);

      const connectorColor = "rgba(30, 58, 95, 0.35)";
      const mainStem = document.createElement("div");
      mainStem.style.height = "32px";
      mainStem.style.width = "4px";
      mainStem.style.backgroundColor = connectorColor;
      container.appendChild(mainStem);

      const branches = document.createElement("div");
      branches.style.display = "flex";
      branches.style.gap = "32px";
      branches.style.alignItems = "flex-start";
      branches.style.justifyContent = "center";
      branches.style.width = "100%";

      const branchBgBorder = [
        { bg: "#fffbeb", border: "#fde68a" },
        { bg: "#f5f3ff", border: "#c4b5fd" },
        { bg: "#ecfdf5", border: "#a7f3d0" },
      ];
      const branchBoxStyles = [
        { bg: "#fef3c7", border: "#fcd34d" },
        { bg: "#ede9fe", border: "#c4b5fd" },
        { bg: "#d1fae5", border: "#6ee7b7" },
      ];
      activeItem.outline.slice(0, 4).forEach((point, idx) => {
        const col = document.createElement("div");
        col.style.display = "flex";
        col.style.flexDirection = "column";
        col.style.alignItems = "center";
        col.style.gap = "16px";
        col.style.flex = "1";
        col.style.maxWidth = "250px";

        const topConn = document.createElement("div");
        topConn.style.width = "100%";
        topConn.style.height = "4px";
        topConn.style.backgroundColor = connectorColor;
        topConn.style.marginBottom = "-16px";
        col.appendChild(topConn);

        const stem = document.createElement("div");
        stem.style.height = "16px";
        stem.style.width = "4px";
        stem.style.backgroundColor = connectorColor;
        col.appendChild(stem);

        const boxStyle = branchBoxStyles[idx % branchBoxStyles.length];
        const box = document.createElement("div");
        box.innerText = point.point;
        box.style.backgroundColor = boxStyle.bg;
        box.style.border = `2px solid ${boxStyle.border}`;
        box.style.color = "#1e3a5f";
        box.style.padding = "14px 24px";
        box.style.borderRadius = "12px";
        box.style.fontWeight = "600";
        box.style.fontSize = "16px";
        box.style.textAlign = "center";
        box.style.width = "100%";
        col.appendChild(box);

        const bottomStem = document.createElement("div");
        bottomStem.style.height = "16px";
        bottomStem.style.width = "4px";
        bottomStem.style.backgroundColor = connectorColor;
        col.appendChild(bottomStem);

        const subList = document.createElement("div");
        subList.style.display = "flex";
        subList.style.flexDirection = "column";
        subList.style.gap = "12px";
        subList.style.width = "100%";

        const branchStyle = branchBgBorder[idx % branchBgBorder.length];
        point.subpoints.slice(0, 3).forEach((sub) => {
          const s = document.createElement("div");
          s.innerText = sub;
          s.style.backgroundColor = branchStyle.bg;
          s.style.border = `1px solid ${branchStyle.border}`;
          s.style.padding = "12px";
          s.style.borderRadius = "8px";
          s.style.fontSize = "14px";
          s.style.textAlign = "left";
          s.style.color = "#1e3a5f";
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
      const img = canvas.toDataURL("image/png");

      const props = doc.getImageProperties(img);
      const pdfWidth = 190;
      const pdfHeight = (props.height * pdfWidth) / props.width;

      doc.addImage(img, "PNG", 10, 30, pdfWidth, pdfHeight);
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
        if (y > 250) {
          doc.addPage();
          y = 20;
        }

        doc.setFillColor(240, 248, 255); // Light blue
        doc.rect(10, y - 5, 190, 30, "F");

        doc.setFont("helvetica", "bold");
        doc.setFontSize(12);
        doc.text(`Activity ${i + 1}: ${act.title}`, 15, y + 2);
        y += 10;

        doc.setFont("helvetica", "normal");
        doc.setFontSize(10);
        const desc = doc.splitTextToSize(act.description, 180);
        doc.text(desc, 15, y);
        y += desc.length * 5 + 15;
      });
    }

    doc.save(`${activeItem.title}_FullGuide.pdf`);
    setShowDownloadMenu(false);
  };

  return (
    <div className="flex h-full gap-6 overflow-hidden flex-col md:flex-row relative">
      {/* Toast Notification */}
      {showShareToast && (
        <div className="fixed top-4 right-4 bg-primary text-white px-6 py-3 rounded-xl shadow-xl z-[100] animate-fade-in flex items-center gap-2">
          <LinkIcon size={16} /> Link copied to clipboard!
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 bg-surface rounded-3xl border border-ink/10 overflow-hidden h-[calc(100vh-200px)] md:h-auto relative">
        {!hasContent ? (
          <div className="flex flex-col items-center justify-center h-full text-ink/60 font-display p-6 text-center space-y-4">
            <div className="p-6 bg-white rounded-full shadow-sm">
              <FileText size={48} className="text-ink/40" />
            </div>
            <h3 className="text-2xl font-bold text-ink">Select a mission to begin</h3>
            <p className="max-w-md">
              Head back to Mission Control and choose one of your active missions to load the
              toolkit.
            </p>
            <button
              onClick={() => navigate("/student")}
              className="mt-4 px-6 py-3 bg-teal-500 text-white rounded-full font-bold flex items-center gap-2 hover:bg-teal-600 transition-colors"
            >
              Go to Mission Control <ArrowRight size={18} />
            </button>
          </div>
        ) : (
          <>
            {/* Navigation Tabs: wrap so no horizontal scroll needed (keyboard/touch friendly) */}
            <div className="bg-white border-b border-ink/10 px-4 md:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
                <button
                  onClick={() => setViewMode("SUMMARY")}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-semibold transition-all whitespace-nowrap ${viewMode === "SUMMARY" ? "bg-teal-500 text-white shadow-md" : "text-ink/60 hover:bg-surface"}`}
                >
                  <FileText size={16} /> Summary
                </button>
                <button
                  onClick={() => setViewMode("MINDMAP")}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-semibold transition-all whitespace-nowrap ${viewMode === "MINDMAP" ? "bg-violet-500 text-white shadow-md" : "text-ink/60 hover:bg-surface"}`}
                >
                  <BrainCircuit size={16} /> Mind Map
                </button>
                <button
                  onClick={() => setViewMode("CARDS")}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-semibold transition-all whitespace-nowrap ${viewMode === "CARDS" ? "bg-emerald-500 text-white shadow-md" : "text-ink/60 hover:bg-surface"}`}
                >
                  <RotateCw size={16} /> Flashcards
                </button>
                <button
                  onClick={() => setViewMode("TEST")}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-semibold transition-all whitespace-nowrap ${viewMode === "TEST" ? "bg-amber-500 text-white shadow-md" : "text-ink/60 hover:bg-surface"}`}
                >
                  <CheckSquare size={16} /> Test
                </button>
                <button
                  onClick={() => setViewMode("ACTIVITIES")}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-semibold transition-all whitespace-nowrap ${viewMode === "ACTIVITIES" ? "bg-rose-500 text-white shadow-md" : "text-ink/60 hover:bg-surface"}`}
                >
                  <ActivityIcon size={16} /> Activities
                </button>
              </div>

              {/* Actions Group (Ask Loop, Share, Download) */}
              <div className="flex items-center gap-2 flex-shrink-0">
                <button
                  onClick={() => {
                    if (activeMission) {
                      navigate("/live", {
                        state: {
                          missionId: activeMission.id,
                          classId: activeMission.classId,
                          missionTitle: activeMission.title,
                          missionSummary: activeMission.content.summary,
                        },
                      });
                    } else if (activeItem) {
                      navigate("/live", {
                        state: {
                          missionTitle: activeItem.title,
                          missionSummary: activeItem.summary ?? "",
                        },
                      });
                    }
                  }}
                  disabled={!activeMission && !activeItem}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-semibold transition-all shadow-sm ${
                    activeMission || activeItem
                      ? "bg-ink text-white hover:bg-[#4a2f2a]"
                      : "bg-ink/10 text-ink/50 cursor-not-allowed"
                  }`}
                >
                  <Mic size={16} /> <span className="hidden sm:inline">Ask Loop</span>
                </button>
                <button
                  onClick={handleShare}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-white text-ink border border-ink/10 rounded-full text-sm font-semibold transition-all shadow-sm hover:bg-surface"
                  title="Copy Link"
                >
                  <Share2 size={16} /> <span className="hidden sm:inline">Share</span>
                </button>

                <div className="relative">
                  <button
                    onClick={() => setShowDownloadMenu(!showDownloadMenu)}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-500 text-white rounded-full text-sm font-semibold transition-all shadow-md hover:bg-amber-600"
                  >
                    <Download size={16} /> <span className="hidden sm:inline">Download</span>
                  </button>

                  {showDownloadMenu && (
                    <div className="absolute right-0 mt-2 w-48 bg-white rounded-xl shadow-xl border border-ink/10 overflow-hidden animate-fade-in z-50">
                      <button
                        onClick={handleDownloadSummary}
                        className="w-full text-left px-4 py-3 hover:bg-surface text-ink text-sm font-medium border-b border-ink/5 flex items-center gap-2"
                      >
                        <FileText size={14} /> Summary PDF
                      </button>
                      <button
                        onClick={handleDownloadFlashcards}
                        className="w-full text-left px-4 py-3 hover:bg-surface text-ink text-sm font-medium border-b border-ink/5 flex items-center gap-2"
                      >
                        <RotateCw size={14} /> Flashcards PDF
                      </button>
                      <button
                        onClick={handleDownloadQuiz}
                        className="w-full text-left px-4 py-3 hover:bg-surface text-ink text-sm font-medium border-b border-ink/5 flex items-center gap-2"
                      >
                        <CheckSquare size={14} /> Quiz PDF
                      </button>
                      <button
                        onClick={handleDownloadMindmap}
                        className="w-full text-left px-4 py-3 hover:bg-surface text-ink text-sm font-medium border-b border-ink/5 flex items-center gap-2"
                      >
                        <BrainCircuit size={14} /> Mind Map PDF
                      </button>
                      <button
                        onClick={handleDownloadActivities}
                        className="w-full text-left px-4 py-3 hover:bg-surface text-ink text-sm font-medium border-b border-ink/5 flex items-center gap-2"
                      >
                        <ActivityIcon size={14} /> Activities PDF
                      </button>
                      <button
                        onClick={handleDownloadAll}
                        className="w-full text-left px-4 py-3 hover:bg-surface text-ink text-sm font-bold bg-[#f0f9ff] flex items-center gap-2"
                      >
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
              {viewMode === "CARDS" && (
                <div className="flex flex-col items-center justify-center min-h-[50vh] max-w-2xl mx-auto space-y-8">
                  <div
                    className="relative w-full h-80 md:h-96 perspective-1000 cursor-pointer group"
                    onClick={() => setIsFlipped(!isFlipped)}
                  >
                    <div
                      className={`relative w-full h-full transition-transform duration-500 transform-style-3d ${isFlipped ? "rotate-y-180" : ""}`}
                    >
                      <div className="absolute w-full h-full backface-hidden bg-white rounded-3xl shadow-xl border-2 border-ink/10 flex flex-col items-center justify-center p-8 text-center hover:border-primary/30 transition-colors">
                        <div className="absolute top-6 right-6 text-xs font-bold text-primary/40 uppercase tracking-widest">
                          Card {currentCardIndex + 1} / {cards.length}
                        </div>
                        <p className="text-2xl md:text-3xl font-bold text-ink font-display">
                          {cards[currentCardIndex]?.front}
                        </p>
                        <div className="absolute bottom-6 text-ink/40 text-sm flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          <RotateCw size={14} /> Tap to flip
                        </div>
                      </div>
                      <div className="absolute w-full h-full backface-hidden rotate-y-180 bg-primary rounded-3xl shadow-xl flex flex-col items-center justify-center p-8 text-center text-white">
                        <p className="text-xl md:text-2xl leading-relaxed font-display">
                          {cards[currentCardIndex]?.back}
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="flex justify-center items-center gap-6">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handlePrevCard();
                      }}
                      className="p-4 rounded-full bg-white shadow-md border border-ink/10 hover:scale-105 transition-all text-ink"
                    >
                      <ChevronLeft size={24} />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleNextCard();
                      }}
                      className="p-4 rounded-full bg-primary shadow-lg shadow-blue-900/20 hover:scale-105 transition-all text-white"
                    >
                      <ChevronRight size={24} />
                    </button>
                  </div>
                </div>
              )}

              {/* 2. MIND MAP */}
              {viewMode === "MINDMAP" && (
                <div
                  id="mindmap-view"
                  className="h-full flex items-center justify-center overflow-auto"
                >
                  {/* Wrapper to identify content for full-size PDF capture */}
                  <div
                    id="mindmap-content"
                    className="flex flex-col items-center gap-8 min-w-[600px] p-4 bg-white/50 rounded-xl"
                  >
                    <div className="bg-primary text-white px-10 py-5 rounded-2xl shadow-lg text-2xl font-semibold font-display border-2 border-white">
                      {activeItem!.title}
                    </div>
                    <div className="h-8 w-1 bg-ink/40"></div>
                    <div className="flex gap-8 items-start">
                      {activeItem!.outline.slice(0, 3).map((point, idx) => {
                        const branchBoxStyles = [
                          "bg-amber-100 border-2 border-amber-300",
                          "bg-violet-100 border-2 border-violet-300",
                          "bg-emerald-100 border-2 border-emerald-300",
                        ];
                        const branchStyles = [
                          "bg-amber-50 border-amber-200",
                          "bg-violet-50 border-violet-200",
                          "bg-emerald-50 border-emerald-200",
                        ];
                        const boxStyle = branchBoxStyles[idx % branchBoxStyles.length];
                        const cardStyle = branchStyles[idx % branchStyles.length];
                        return (
                          <div key={idx} className="flex flex-col items-center gap-4 flex-1">
                            <div className="w-full h-1 bg-ink/40 mb-[-1rem]"></div>
                            <div className="h-4 w-1 bg-ink/40"></div>
                            <div
                              className={`${boxStyle} px-6 py-4 rounded-xl shadow-md font-semibold text-base text-ink text-center font-display min-w-[10rem] max-w-[16rem]`}
                            >
                              {point.point}
                            </div>
                            <div className="h-4 w-1 bg-ink/40"></div>
                            <div className="flex flex-col gap-3 w-full">
                              {point.subpoints.slice(0, 2).map((sub, sIdx) => (
                                <div
                                  key={sIdx}
                                  className={`${cardStyle} p-3 rounded-lg text-sm leading-relaxed text-left font-display text-ink border`}
                                >
                                  {sub}
                                </div>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* 3. TEST / QUIZ */}
              {viewMode === "TEST" && (
                <div
                  className={`max-w-2xl mx-auto w-full ${showQuizScore ? "overflow-auto py-8" : "h-full flex items-center"}`}
                >
                  {!activeItem!.quiz || activeItem!.quiz.length === 0 ? (
                    <div className="text-center w-full">
                      <p>No quiz generated for this topic.</p>
                    </div>
                  ) : showQuizScore ? (
                    <div className="max-w-2xl mx-auto w-full space-y-8">
                      <div className="bg-white rounded-2xl shadow-lg border border-ink/20 p-8 md:p-12 text-center space-y-6 w-full">
                        <h2 className="text-2xl font-bold text-ink">Test Complete!</h2>
                        <div className="text-6xl font-black text-primary font-display">
                          {quizScore} / {activeItem!.quiz.length}
                        </div>
                        <button
                          onClick={() => {
                            setShowQuizScore(false);
                            setQuizScore(0);
                            setQuizQuestionIdx(0);
                            setQuizConceptStats({});
                            setQuizUserAnswers([]);
                            setQuizAiExplanations(null);
                            setLoadingQuizExplanations(false);
                          }}
                          className="px-6 py-3 bg-primary text-white rounded-xl font-bold"
                        >
                          Retry
                        </button>
                      </div>
                      <div className="bg-white rounded-2xl shadow-lg border border-ink/20 overflow-hidden w-full">
                        <div className="bg-ink/5 border-b border-ink/10 px-6 py-4">
                          <h3 className="text-xl font-extrabold text-ink font-display">
                            Review your answers
                          </h3>
                        </div>
                        {loadingQuizExplanations ? (
                          <div className="p-8 flex items-center justify-center gap-3 text-ink/70">
                            <Loader2 className="w-6 h-6 animate-spin" />
                            <span>Getting brief explanations for each answer...</span>
                          </div>
                        ) : (
                          <div className="divide-y divide-ink/10">
                            {activeItem!.quiz.map((q, i) => {
                              const chosen = quizUserAnswers[i] ?? null;
                              const isCorrect = chosen === q.correctAnswer;
                              const explanation =
                                quizAiExplanations?.[i] ??
                                q.explanation ??
                                "Review the material for this topic.";
                              return (
                                <div key={i} className="p-6 text-left">
                                  <div className="flex items-start gap-3 mb-2">
                                    {isCorrect ? (
                                      <CheckCircle className="w-6 h-6 text-green-600 flex-shrink-0 mt-0.5" />
                                    ) : (
                                      <XCircle className="w-6 h-6 text-red-600 flex-shrink-0 mt-0.5" />
                                    )}
                                    <div className="min-w-0 flex-1">
                                      <p className="font-bold text-ink mb-1">
                                        Question {i + 1}: {q.question}
                                      </p>
                                      <p className="text-ink/80 text-sm">
                                        Correct answer: {q.options[q.correctAnswer]}
                                      </p>
                                      {chosen !== null && !isCorrect && (
                                        <p className="text-red-600/90 text-sm mt-0.5">
                                          Your answer: {q.options[chosen]}
                                        </p>
                                      )}
                                      <p className="text-ink/70 text-sm mt-2">{explanation}</p>
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="bg-white rounded-2xl shadow-lg border border-ink/20 overflow-hidden w-full">
                      <div className="bg-primary p-6 text-white flex justify-between">
                        <span className="font-bold">
                          Question {quizQuestionIdx + 1}/{activeItem!.quiz.length}
                        </span>
                        <span>Score: {quizScore}</span>
                      </div>
                      <div className="p-8">
                        <h3 className="text-xl font-bold mb-6">
                          {activeItem!.quiz[quizQuestionIdx].question}
                        </h3>
                        <div className="space-y-3">
                          {activeItem!.quiz[quizQuestionIdx].options.map((opt, i) => (
                            <button
                              key={i}
                              onClick={() => setQuizSelected(i)}
                              className={`w-full text-left p-4 rounded-xl border-2 font-medium ${quizSelected === i ? "border-primary bg-primary/5" : "border-transparent bg-surface"}`}
                            >
                              {opt}
                            </button>
                          ))}
                        </div>
                        <div className="mt-8 flex justify-end">
                          <button
                            onClick={handleQuizNext}
                            disabled={quizSelected === null}
                            className="px-8 py-3 bg-primary text-white rounded-xl font-bold disabled:opacity-50"
                          >
                            Next
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* 4. ACTIVITIES */}
              {viewMode === "ACTIVITIES" && (
                <div className="space-y-6">
                  {activeItem!.activities.map((act, idx) => {
                    const isCompleted = (completedActivities[activeItem!.id] || []).includes(idx);
                    const responseValue = activityResponses[activeItem!.id]?.[idx] || "";
                    const gradeResult = activityGrades[activeItem!.id]?.[idx];
                    const isGrading =
                      gradingActivity?.resultId === activeItem!.id && gradingActivity.index === idx;

                    return (
                      <div
                        key={idx}
                        className={`bg-white rounded-3xl shadow-xl border-b-8 overflow-hidden transition-all ${isCompleted ? "border-yellow-400" : "border-primary"}`}
                      >
                        <div className={`p-6 ${idx % 2 === 0 ? "bg-[#ffedd5]" : "bg-[#e0f2fe]"}`}>
                          <div className="flex items-center justify-between mb-4">
                            <div className="p-3 bg-white rounded-xl shadow-sm">
                              {idx % 2 === 0 ? (
                                <Trophy className="text-orange-500" size={32} />
                              ) : (
                                <Gamepad2 className="text-blue-500" size={32} />
                              )}
                            </div>
                            <div className="bg-white/50 px-3 py-1 rounded-full text-xs font-bold text-ink/60 uppercase tracking-wide">
                              Activity #{idx + 1}
                            </div>
                          </div>
                          <h3 className="text-2xl font-bold text-ink font-display leading-tight">
                            {act.title}
                          </h3>
                        </div>
                        <div className="p-8">
                          <p className="text-lg text-ink font-medium leading-relaxed font-display">
                            {act.description}
                          </p>
                          <div className="mt-6 space-y-3">
                            <label className="text-xs font-bold uppercase tracking-wide text-ink/60">
                              Your response
                            </label>
                            <textarea
                              value={responseValue}
                              onChange={(event) =>
                                handleActivityResponseChange(idx, event.target.value)
                              }
                              className="w-full rounded-xl border border-ink/20 p-3 h-28 focus:outline-none focus:ring-2 focus:ring-primary/40"
                              placeholder="Write your response here..."
                            />
                            <div className="flex flex-wrap items-center gap-3">
                              {!gradeResult && (
                                <button
                                  onClick={() => handleGradeActivity(idx)}
                                  disabled={!responseValue.trim() || isGrading}
                                  className={`px-6 py-2 rounded-full font-bold font-display transition-all flex items-center gap-2 shadow-sm ${
                                    responseValue.trim() && !isGrading
                                      ? "bg-amber-500 text-white hover:bg-amber-600"
                                      : "bg-ink/20 text-ink/50 cursor-not-allowed"
                                  }`}
                                >
                                  <Star size={18} className="fill-transparent" />
                                  {isGrading ? "Grading..." : "Submit for grading"}
                                </button>
                              )}
                              {gradeResult && (
                                <span className="text-xs font-semibold text-ink/60">
                                  Grading complete
                                </span>
                              )}
                              {isCompleted && (
                                <span className="text-xs font-semibold text-ink/60">
                                  Response submitted
                                </span>
                              )}
                            </div>
                            {gradeResult && (
                              <div className="rounded-xl border border-ink/10 bg-surface p-3 text-sm text-ink/70">
                                <p className="font-semibold text-ink">
                                  Score: {gradeResult.score}%
                                </p>
                                <p className="mt-1">{gradeResult.feedback}</p>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* 5. SUMMARY */}
              {viewMode === "SUMMARY" && (
                <div className="max-w-3xl mx-auto space-y-6">
                  <div className="bg-white p-8 rounded-2xl shadow-sm border border-ink/10">
                    <div className="flex justify-between items-center mb-6">
                      <h2 className="text-3xl font-bold text-ink font-display">Summary</h2>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={toggleAudio}
                          className={`flex items-center gap-2 px-4 py-2 rounded-full font-bold transition-all ${isPlayingAudio ? "bg-red-100 text-red-600" : "bg-primary text-white"}`}
                        >
                          {isPlayingAudio ? (
                            <>
                              <PauseCircle size={20} /> Stop
                            </>
                          ) : (
                            <>
                              <Volume2 size={20} /> Read Aloud
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                    <p className="text-base text-ink/80 leading-relaxed">{activeItem!.summary}</p>
                    <div className="mt-8">
                      <h3 className="text-xl font-bold text-ink font-display mb-3">
                        Outline points
                      </h3>
                      {activeItem!.outline.length === 0 ? (
                        <p className="text-sm text-ink/60">
                          No outline points available for this mission yet.
                        </p>
                      ) : (
                        <div className="space-y-4">
                          {activeItem!.outline.map((point, idx) => (
                            <div key={`${point.point}-${idx}`} className="space-y-1">
                              <p className="text-base font-semibold text-ink">
                                {idx + 1}. {point.point}
                              </p>
                              {point.subpoints.length > 0 && (
                                <ul className="list-disc list-inside text-ink/70">
                                  {point.subpoints.map((subpoint, subIdx) => (
                                    <li key={`${point.point}-${subIdx}`}>{subpoint}</li>
                                  ))}
                                </ul>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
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
