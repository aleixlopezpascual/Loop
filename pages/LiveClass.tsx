import React, { useCallback, useEffect, useRef, useState, useContext } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { GoogleGenAI, LiveServerMessage, Modality } from "@google/genai";
import { AppContext } from "../App";
import {
  Mic,
  MicOff,
  Clock,
  Calendar,
  MessageSquare,
  Send,
  Loader2,
  StopCircle,
  Trash2,
} from "lucide-react";
import loopLiveClassLogo from "../assets/Loop-live-class.png";
import loopLiveClassTalkingVideo from "../assets/loop_live_talking_2.mp4";
import { LiveSession } from "../types";
import { useAuth } from "../hooks/useAuth";
import {
  createLiveSession,
  deleteLiveSessionById,
  getLiveSessionsByUser,
} from "../services/classroomService";
import { summarizeLiveSession, askLekoText } from "../services/geminiService";

type SpeechRecognitionResultLike = {
  isFinal: boolean;
  0?: { transcript?: string };
};

type SpeechRecognitionEventLike = {
  resultIndex: number;
  results: SpeechRecognitionResultLike[];
};

type SpeechRecognitionInstance = {
  start: () => void;
  stop: () => void;
  abort: () => void;
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
};

const LiveClass: React.FC = () => {
  const { state } = useContext(AppContext);
  const { activeMission } = state;
  const location = useLocation();
  const navigate = useNavigate();
  const { sessionId: sessionIdParam } = useParams();
  const { user } = useAuth();
  const [isConnected, setIsConnected] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isTalking, setIsTalking] = useState(false);
  const [liveSessions, setLiveSessions] = useState<LiveSession[]>([]);
  const [isHistoryLoading, setIsHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState("");
  const [transcriptEntries, setTranscriptEntries] = useState<
    Array<{ role: "student" | "leko"; text: string }>
  >([]);
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const [confirmDeleteSessionId, setConfirmDeleteSessionId] = useState<string | null>(null);
  const [isDeletingSessionId, setIsDeletingSessionId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const [mode, setMode] = useState<"voice" | "text">("voice");
  const [textMessages, setTextMessages] = useState<Array<{ role: "user" | "model"; text: string }>>(
    []
  );
  const [textLoading, setTextLoading] = useState(false);
  const [textError, setTextError] = useState<string | null>(null);
  const [textInput, setTextInput] = useState("");
  const textListRef = useRef<HTMLDivElement | null>(null);
  const textChatStartedAtRef = useRef<number>(0);

  const missionState = (location.state || {}) as {
    missionId?: string;
    classId?: string;
    missionTitle?: string;
    missionSummary?: string;
  };
  const missionId = activeMission?.id ?? missionState.missionId ?? null;
  const classId = activeMission?.classId ?? missionState.classId ?? null;
  const missionTitle = activeMission?.title ?? missionState.missionTitle ?? "General Class";
  const missionSummary = activeMission?.content?.summary ?? missionState.missionSummary ?? "";
  const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY;
  const liveApiVersion = "v1alpha";
  const isApiKeyMissing = !apiKey || apiKey === "undefined";

  // Refs for audio handling
  const audioContextRef = useRef<AudioContext | null>(null);
  const inputAudioContextRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const outputGainRef = useRef<GainNode | null>(null);
  const playingSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const sessionRef = useRef<{ close: () => void } | null>(null);
  const talkingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const startTimeRef = useRef<number>(0);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const isRecognitionActiveRef = useRef(false);
  const connectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isConnectingRef = useRef(false);
  const isConnectedRef = useRef(false);
  const isClosingRef = useRef(false);
  const connectAttemptIdRef = useRef(0);
  const talkingVideoRef = useRef<HTMLVideoElement | null>(null);

  // Audio Processing Utils
  const createBlob = (data: Float32Array) => {
    const l = data.length;
    const int16 = new Int16Array(l);
    for (let i = 0; i < l; i++) {
      int16[i] = data[i] * 32768;
    }
    let binary = "";
    const bytes = new Uint8Array(int16.buffer);
    const len = bytes.byteLength;
    for (let i = 0; i < len; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return {
      data: btoa(binary),
      mimeType: "audio/pcm;rate=16000",
    };
  };

  const decodeAudioData = async (base64String: string, ctx: AudioContext): Promise<AudioBuffer> => {
    const binaryString = atob(base64String);
    const len = binaryString.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    const dataInt16 = new Int16Array(bytes.buffer);
    const numChannels = 1;
    const sampleRate = 24000;
    const frameCount = dataInt16.length / numChannels;
    const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);
    const channelData = buffer.getChannelData(0);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i] / 32768.0;
    }
    return buffer;
  };

  const getLiveModelCandidates = () => {
    const candidates = [
      process.env.GEMINI_LIVE_MODEL_ID,
      "gemini-2.5-flash-native-audio-preview-12-2025",
      "gemini-2.5-flash-native-audio-preview-09-2025",
      "gemini-live-2.5-flash-native-audio",
    ].filter(Boolean) as string[];
    return Array.from(new Set(candidates));
  };

  const appendTranscript = (role: "student" | "leko", text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setTranscriptEntries((prev) => [...prev, { role, text: trimmed }]);
  };

  const startSpeechRecognition = () => {
    if (typeof window === "undefined") return;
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
    if (!SpeechRecognitionCtor) return;
    if (!recognitionRef.current) {
      recognitionRef.current = new SpeechRecognitionCtor();
    }
    const recognition = recognitionRef.current;
    recognition.continuous = true;
    recognition.interimResults = false;
    recognition.lang = "en-US";
    recognition.onresult = (event) => {
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        if (result.isFinal) {
          const transcriptText = result[0]?.transcript || "";
          appendTranscript("student", transcriptText);
        }
      }
    };
    recognition.onerror = () => {
      if (!isRecognitionActiveRef.current) return;
      recognition.stop();
    };
    recognition.onend = () => {
      if (isRecognitionActiveRef.current && isConnected) {
        recognition.start();
      }
    };
    try {
      isRecognitionActiveRef.current = true;
      recognition.start();
    } catch (error) {
      console.error("Speech recognition failed", error);
    }
  };

  const stopSpeechRecognition = () => {
    isRecognitionActiveRef.current = false;
    if (recognitionRef.current) {
      recognitionRef.current.onresult = null;
      recognitionRef.current.onend = null;
      recognitionRef.current.onerror = null;
      recognitionRef.current.stop();
    }
  };

  const loadLiveSessions = useCallback(async () => {
    if (!user) return;
    setIsHistoryLoading(true);
    setHistoryError("");
    try {
      const sessions = await getLiveSessionsByUser({
        userId: user.id,
      });
      setLiveSessions(sessions);
    } catch (error) {
      console.error("Failed to load live sessions", error);
      setHistoryError("We couldn't load previous live classes.");
      setLiveSessions([]);
    } finally {
      setIsHistoryLoading(false);
    }
  }, [user]);

  const handleConnectionFailure = (message: string) => {
    setIsConnecting(false);
    isConnectingRef.current = false;
    startTimeRef.current = 0;
    isClosingRef.current = true;
    handleDisconnect();
  };

  const connectToLive = async () => {
    if (isConnecting || isConnected) return;
    setIsConnecting(true);
    isClosingRef.current = false;
    isConnectingRef.current = true;
    startTimeRef.current = Date.now();
    setTranscriptEntries([]);
    try {
      if (isApiKeyMissing) {
        handleConnectionFailure("Missing Gemini API key. Set GEMINI_API_KEY and restart.");
        return;
      }
      const ai = new GoogleGenAI({ apiKey: apiKey as string, apiVersion: liveApiVersion });
      const AudioContextCtor =
        window.AudioContext ||
        (
          window as Window & {
            webkitAudioContext?: new (opts?: AudioContextOptions) => AudioContext;
          }
        ).webkitAudioContext;
      inputAudioContextRef.current = new AudioContextCtor({ sampleRate: 16000 });
      audioContextRef.current = new AudioContextCtor({ sampleRate: 24000 });
      const playbackCtx = audioContextRef.current;
      const gainNode = playbackCtx.createGain();
      gainNode.gain.value = 1;
      gainNode.connect(playbackCtx.destination);
      outputGainRef.current = gainNode;

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const outlinePoints =
        activeMission?.content?.outline
          ?.map((point) => point.point)
          .slice(0, 5)
          .join(", ") || "";
      const missionInstruction = `This live class is focused on the mission "${missionTitle}". Stay within the mission context and avoid unrelated topics.`;
      const missionDetails = missionSummary
        ? `Mission summary: ${missionSummary}`
        : "Mission summary not provided.";
      const outlineInstruction = outlinePoints ? `Key outline points: ${outlinePoints}.` : "";

      const modelCandidates = getLiveModelCandidates();
      if (modelCandidates.length === 0) {
        handleConnectionFailure("Missing Live model configuration.");
        return;
      }

      const baseConfig = {
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: "Kore" } },
          },
          systemInstruction: `You are Leko, a friendly AI teacher. Be encouraging, clear, and fun. ${missionInstruction} ${missionDetails} ${outlineInstruction}`,
        },
      };

      const connectWithModel = (modelId: string, index: number) => {
        const attemptId = ++connectAttemptIdRef.current;
        let didRetry = false;

        if (connectTimeoutRef.current) {
          clearTimeout(connectTimeoutRef.current);
          connectTimeoutRef.current = null;
        }

        const retryIfPossible = (message: string) => {
          if (didRetry || attemptId !== connectAttemptIdRef.current) return;
          didRetry = true;
          if (index + 1 < modelCandidates.length) {
            if (sessionRef.current) {
              try {
                sessionRef.current.close();
              } catch (error) {
                console.error("Failed to close live session", error);
              }
              sessionRef.current = null;
            }
            connectWithModel(modelCandidates[index + 1], index + 1);
          } else {
            handleConnectionFailure(message);
          }
        };

        const sessionPromise = ai.live.connect({
          model: modelId,
          ...baseConfig,
          callbacks: {
            onopen: () => {
              if (attemptId !== connectAttemptIdRef.current) return;
              console.log("Connected to Gemini Live");
              setIsConnected(true);
              setIsConnecting(false);
              isConnectedRef.current = true;
              isConnectingRef.current = false;
              if (connectTimeoutRef.current) {
                clearTimeout(connectTimeoutRef.current);
                connectTimeoutRef.current = null;
              }
              startSpeechRecognition();
              sessionPromise.then((session) => {
                try {
                  session.sendRealtimeInput({
                    text: `Start the live class for the mission "${missionTitle}". Greet the student and stay on mission.`,
                  });
                } catch (error) {
                  console.error("Failed to send greeting prompt", error);
                }
              });
              if (inputAudioContextRef.current) {
                const source = inputAudioContextRef.current.createMediaStreamSource(stream);
                sourceRef.current = source;
                const processor = inputAudioContextRef.current.createScriptProcessor(4096, 1, 1);
                processorRef.current = processor;
                processor.onaudioprocess = (e) => {
                  const inputData = e.inputBuffer.getChannelData(0);
                  const pcmData = createBlob(inputData);
                  if (sessionRef.current) {
                    sessionRef.current.sendRealtimeInput({ audio: pcmData });
                  }
                };
                source.connect(processor);
                processor.connect(inputAudioContextRef.current.destination);
              }
            },
            onmessage: async (message: LiveServerMessage) => {
              if (message.serverContent?.interrupted) {
                if (outputGainRef.current) outputGainRef.current.gain.value = 0;
                playingSourcesRef.current.forEach((s) => {
                  try {
                    s.stop();
                  } catch (_) {
                    /* already stopped */
                  }
                });
                playingSourcesRef.current.clear();
                if (audioContextRef.current) {
                  nextStartTimeRef.current = audioContextRef.current.currentTime;
                }
                if (talkingTimeoutRef.current) {
                  clearTimeout(talkingTimeoutRef.current);
                  talkingTimeoutRef.current = null;
                }
                setIsTalking(false);
                return;
              }
              const parts = message.serverContent?.modelTurn?.parts as
                | Array<{ text?: string; inlineData?: { data?: string } }>
                | undefined;
              const base64Audio = parts?.find((part) => part.inlineData?.data)?.inlineData?.data;
              const textParts = parts
                ? parts
                    .map((part) => part.text)
                    .filter((text): text is string => Boolean(text))
                    .join(" ")
                : "";
              if (textParts) {
                appendTranscript("leko", textParts);
              }
              if (base64Audio && audioContextRef.current) {
                try {
                  if (outputGainRef.current) outputGainRef.current.gain.value = 1;
                  setIsTalking(true);
                  if (talkingTimeoutRef.current) clearTimeout(talkingTimeoutRef.current);

                  const audioCtx = audioContextRef.current;
                  // Ensure we schedule after previous chunk or now, whichever is later
                  nextStartTimeRef.current = Math.max(
                    nextStartTimeRef.current,
                    audioCtx.currentTime
                  );

                  const buffer = await decodeAudioData(base64Audio, audioCtx);
                  const source = audioCtx.createBufferSource();
                  source.buffer = buffer;
                  playingSourcesRef.current.add(source);
                  source.onended = () => {
                    playingSourcesRef.current.delete(source);
                  };
                  const output = outputGainRef.current ?? audioCtx.destination;
                  source.connect(output);
                  source.start(nextStartTimeRef.current);

                  // Update cursor to end of this buffer
                  nextStartTimeRef.current += buffer.duration;

                  // Calculate real remaining time until silence
                  // We must use the time difference between the *scheduled end* and *now*
                  const timeUntilEnd = (nextStartTimeRef.current - audioCtx.currentTime) * 1000;

                  talkingTimeoutRef.current = setTimeout(() => {
                    setIsTalking(false);
                  }, timeUntilEnd);
                } catch (e) {
                  console.error("Audio decode error", e);
                }
              }
            },
            onclose: () => {
              if (attemptId !== connectAttemptIdRef.current) return;
              if (isClosingRef.current) {
                isClosingRef.current = false;
                return;
              }
              if (!isConnectedRef.current || isConnectingRef.current) {
                retryIfPossible(
                  "Unable to connect to live class. Please check your API key and network."
                );
                return;
              }
              handleDisconnect();
            },
            onerror: (_err) => {
              if (attemptId !== connectAttemptIdRef.current) return;
              if (!isConnectedRef.current) {
                retryIfPossible("Connection failed. Please check your API key and permissions.");
                return;
              }
              handleConnectionFailure("Connection failed. Please check permissions.");
            },
          },
        });

        sessionPromise
          .then((session) => {
            if (attemptId !== connectAttemptIdRef.current) {
              try {
                session.close();
              } catch (error) {
                console.error("Failed to close stale live session", error);
              }
              return;
            }
            sessionRef.current = session;
          })
          .catch((error) => {
            console.error("Live connect failed", error);
            if (!isConnectedRef.current) {
              retryIfPossible("Unable to connect to live class.");
              return;
            }
            handleConnectionFailure("Unable to connect to live class.");
          });

        connectTimeoutRef.current = setTimeout(() => {
          if (attemptId !== connectAttemptIdRef.current) return;
          if (!isConnectedRef.current && isConnectingRef.current) {
            retryIfPossible("Connection timed out. Please try again.");
          }
        }, 12000);
      };

      connectWithModel(modelCandidates[0], 0);
    } catch (err) {
      console.error("Connection failed", err);
      const message =
        err instanceof Error && err.message.toLowerCase().includes("permission")
          ? "Microphone permission denied."
          : "Connection failed. Please try again.";
      handleConnectionFailure(message);
    }
  };

  const handleDisconnect = (_isManual = false) => {
    setIsConnected(false);
    setIsTalking(false);
    setIsConnecting(false);
    isConnectedRef.current = false;
    isConnectingRef.current = false;
    isClosingRef.current = true;
    connectAttemptIdRef.current += 1;
    stopSpeechRecognition();
    if (connectTimeoutRef.current) {
      clearTimeout(connectTimeoutRef.current);
      connectTimeoutRef.current = null;
    }

    // Save session to history if it lasted more than 10 seconds
    const durationMs = Date.now() - startTimeRef.current;
    if (durationMs > 10000 && startTimeRef.current > 0 && user) {
      const startedAt = startTimeRef.current;
      const endedAt = Date.now();
      const transcriptText = transcriptEntries.length
        ? transcriptEntries
            .map((entry) => `${entry.role === "student" ? "Student" : "Leko"}: ${entry.text}`)
            .join("\n")
        : "Transcript unavailable.";

      const saveSession = async () => {
        let summary: string | null = null;
        try {
          summary = await summarizeLiveSession({
            transcript: transcriptText,
            missionTitle: missionId ? missionTitle : undefined,
            missionSummary: missionId ? missionSummary : undefined,
          });
        } catch (_error) {
          summary = null;
        }
        try {
          const session = await createLiveSession({
            userId: user.id,
            classId,
            missionId,
            topic: missionTitle || "General Class",
            durationMs,
            startedAt,
            endedAt,
            transcript: transcriptText,
            summary,
          });
          setLiveSessions((prev) => [session, ...prev]);
        } catch (error) {
          console.error("Failed to save live session", error);
        }
      };
      void saveSession();
    }
    startTimeRef.current = 0;

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (sourceRef.current) {
      sourceRef.current.disconnect();
      sourceRef.current = null;
    }
    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current = null;
    }
    if (inputAudioContextRef.current) {
      inputAudioContextRef.current.close();
      inputAudioContextRef.current = null;
    }
    if (audioContextRef.current) {
      audioContextRef.current.close();
      audioContextRef.current = null;
    }
    outputGainRef.current = null;
    playingSourcesRef.current.clear();
    if (sessionRef.current) {
      try {
        sessionRef.current.close();
      } catch (error) {
        console.error("Failed to close live session", error);
      }
      sessionRef.current = null;
    }
    nextStartTimeRef.current = 0;
  };

  useEffect(() => {
    void loadLiveSessions();
  }, [loadLiveSessions]);

  useEffect(() => {
    isConnectingRef.current = isConnecting;
  }, [isConnecting]);

  useEffect(() => {
    isConnectedRef.current = isConnected;
  }, [isConnected]);

  useEffect(() => {
    if (sessionIdParam) {
      setSelectedSessionId(sessionIdParam);
      return;
    }
    if (!selectedSessionId && liveSessions.length > 0) {
      setSelectedSessionId(liveSessions[0].id);
      return;
    }
    if (selectedSessionId && !liveSessions.some((session) => session.id === selectedSessionId)) {
      setSelectedSessionId(liveSessions[0]?.id ?? null);
    }
  }, [liveSessions, selectedSessionId, sessionIdParam]);

  useEffect(() => {
    return () => {
      if (isConnected) handleDisconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- handleDisconnect is stable, isConnected is the trigger
  }, [isConnected]);

  useEffect(() => {
    const video = talkingVideoRef.current;
    if (!video) return;
    if (isTalking) {
      void video.play();
    } else {
      video.pause();
      video.currentTime = 0;
    }
  }, [isTalking]);

  const selectedSession = liveSessions.find((session) => session.id === selectedSessionId) ?? null;
  const isDetailView = Boolean(sessionIdParam);
  const sessionToConfirmDelete = liveSessions.find((s) => s.id === confirmDeleteSessionId) ?? null;

  const handleConfirmDelete = async () => {
    if (!confirmDeleteSessionId || isDeletingSessionId) return;
    setDeleteError(null);
    setIsDeletingSessionId(confirmDeleteSessionId);
    try {
      await deleteLiveSessionById(confirmDeleteSessionId);
      setLiveSessions((prev) => prev.filter((s) => s.id !== confirmDeleteSessionId));
      setConfirmDeleteSessionId(null);
      setSelectedSessionId(null);
      navigate("/live");
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : "Could not delete this class.");
    } finally {
      setIsDeletingSessionId(null);
    }
  };

  const handleCancelDelete = () => {
    setConfirmDeleteSessionId(null);
    setDeleteError(null);
  };

  const handleSendText = async () => {
    const trimmed = textInput.trim();
    if (!trimmed || textLoading) return;
    setTextError(null);
    if (textMessages.length === 0) {
      textChatStartedAtRef.current = Date.now();
    }
    const newMessages: Array<{ role: "user" | "model"; text: string }> = [
      ...textMessages,
      { role: "user", text: trimmed },
    ];
    setTextMessages(newMessages);
    setTextInput("");
    setTextLoading(true);
    try {
      const reply = await askLekoText({
        messages: newMessages,
        missionTitle: missionTitle !== "General Class" ? missionTitle : undefined,
        missionSummary: missionSummary || undefined,
      });
      setTextMessages((prev) => [...prev, { role: "model", text: reply }]);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Something went wrong. Please try again.";
      setTextError(message);
    } finally {
      setTextLoading(false);
    }
  };

  useEffect(() => {
    if (textListRef.current && mode === "text") {
      textListRef.current.scrollTop = textListRef.current.scrollHeight;
    }
  }, [textMessages, mode]);

  const handleEndTextChat = async () => {
    if (textMessages.length === 0 || !user) {
      setTextMessages([]);
      setTextInput("");
      setTextError(null);
      textChatStartedAtRef.current = 0;
      return;
    }
    const startedAt = textChatStartedAtRef.current || Date.now();
    const endedAt = Date.now();
    const durationMs = Math.max(0, endedAt - startedAt);
    const transcriptText = textMessages
      .map((m) => `${m.role === "user" ? "User" : "Leko"}: ${m.text}`)
      .join("\n");

    let summary: string | null = null;
    try {
      summary = await summarizeLiveSession({
        transcript: transcriptText,
        missionTitle: missionTitle !== "General Class" ? missionTitle : undefined,
        missionSummary: missionSummary || undefined,
      });
    } catch (_err) {
      summary = null;
    }
    try {
      const session = await createLiveSession({
        userId: user.id,
        classId,
        missionId,
        topic: missionTitle !== "General Class" ? `${missionTitle} (text)` : "Ask Leko (text)",
        durationMs,
        startedAt,
        endedAt,
        transcript: transcriptText,
        summary,
      });
      setLiveSessions((prev) => [session, ...prev]);
    } catch (err) {
      console.error("Failed to save text chat session", err);
    }
    setTextMessages([]);
    setTextInput("");
    setTextError(null);
    textChatStartedAtRef.current = 0;
  };

  const renderInlineMarkdown = (text: string) => {
    const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
    return parts.map((part, index) => {
      if (part.startsWith("**") && part.endsWith("**")) {
        return <strong key={`b-${index}`}>{part.slice(2, -2)}</strong>;
      }
      if (part.startsWith("*") && part.endsWith("*") && part.length > 1) {
        return <em key={`i-${index}`}>{part.slice(1, -1)}</em>;
      }
      return <span key={`t-${index}`}>{part}</span>;
    });
  };

  const renderMarkdownBlocks = (text: string) => {
    const lines = text.split("\n");
    const blocks: React.ReactNode[] = [];
    let listItems: string[] = [];

    const flushList = () => {
      if (listItems.length === 0) return;
      blocks.push(
        <ul key={`list-${blocks.length}`} className="list-disc pl-5 space-y-1">
          {listItems.map((item, index) => (
            <li key={`item-${index}`}>{renderInlineMarkdown(item)}</li>
          ))}
        </ul>
      );
      listItems = [];
    };

    lines.forEach((rawLine) => {
      const line = rawLine.trim();
      if (!line) {
        flushList();
        return;
      }
      if (line.startsWith("- ") || line.startsWith("* ")) {
        listItems.push(line.slice(2));
        return;
      }
      flushList();
      blocks.push(
        <p key={`p-${blocks.length}`} className="text-sm text-[#3e2723] whitespace-pre-wrap">
          {renderInlineMarkdown(rawLine)}
        </p>
      );
    });
    flushList();

    return <div className="space-y-2">{blocks}</div>;
  };

  return (
    <div className="flex h-[calc(100vh-120px)] gap-6 p-4 rounded-3xl bg-white overflow-hidden">
      {/* History Sidebar */}
      <div className="hidden md:flex flex-col w-64 bg-[#f0f2f5] border border-[#3e2723]/10 rounded-2xl overflow-hidden flex-shrink-0">
        <div className="p-4 bg-[#001d3d]/5 border-b border-[#3e2723]/10">
          <h3 className="font-bold text-[#3e2723] font-display flex items-center gap-2">
            <Clock size={16} /> Past Classes
          </h3>
        </div>
        <div className="flex-1 overflow-y-auto p-2 space-y-2">
          {isHistoryLoading && (
            <p className="text-xs text-center text-gray-400 mt-4">Loading sessions...</p>
          )}
          {!isHistoryLoading && historyError && (
            <p className="text-xs text-center text-red-500 mt-4">{historyError}</p>
          )}
          {!isHistoryLoading && !historyError && liveSessions.length === 0 && (
            <p className="text-xs text-center text-gray-400 mt-4">No previous classes.</p>
          )}
          {liveSessions.map((session) => (
            <div
              key={session.id}
              onClick={() => {
                setSelectedSessionId(session.id);
                navigate(`/live/${session.id}`);
              }}
              className={`p-3 bg-white border rounded-lg transition-all group flex justify-between items-center cursor-pointer ${
                selectedSessionId === session.id
                  ? "border-[#001d3d]/40 shadow-sm"
                  : "border-[#3e2723]/5 hover:border-[#001d3d]/20"
              }`}
            >
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-[#3e2723] truncate">{session.topic}</p>
                <div className="flex items-center gap-2 text-[10px] text-[#3e2723]/60">
                  <span className="flex items-center gap-1">
                    <Calendar size={10} /> {session.date}
                  </span>
                  <span className="flex items-center gap-1">
                    <Clock size={10} /> {session.duration}
                  </span>
                </div>
                {session.summary && (
                  <p className="text-[10px] text-[#3e2723]/50 mt-1 line-clamp-2">
                    {session.summary}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setConfirmDeleteSessionId(session.id);
                }}
                className="p-1.5 rounded-md text-red-500 hover:text-red-600 hover:bg-red-50 flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity"
                aria-label="Delete class"
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Main Live Class Area */}
      <div className="flex-1 bg-white rounded-2xl border border-[#3e2723]/10 relative px-6 py-8">
        {confirmDeleteSessionId ? (
          <div className="w-full min-w-0 max-w-3xl mx-auto flex flex-col gap-6 text-left">
            <p className="text-sm font-semibold text-[#3e2723]">
              Are you sure you want to delete this live class? This cannot be undone.
            </p>
            {sessionToConfirmDelete && (
              <p className="text-base font-bold text-[#3e2723] break-words">
                {sessionToConfirmDelete.topic}
              </p>
            )}
            {deleteError && (
              <p className="text-sm text-red-600" role="alert">
                {deleteError}
              </p>
            )}
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={!!isDeletingSessionId}
                className="px-4 py-2 rounded-xl font-bold text-sm bg-red-600 text-white hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
              >
                {isDeletingSessionId === confirmDeleteSessionId ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : null}
                Confirm delete
              </button>
              <button
                type="button"
                onClick={handleCancelDelete}
                disabled={!!isDeletingSessionId}
                className="px-4 py-2 rounded-xl font-bold text-sm border border-[#3e2723]/20 text-[#3e2723] hover:bg-[#f0f2f5] disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : isDetailView ? (
          <div className="w-full min-w-0 max-w-3xl mx-auto flex flex-col gap-6 text-left">
            <button
              onClick={() => navigate("/live")}
              className="text-sm font-semibold text-[#001d3d] hover:text-[#002855] w-fit"
            >
              ← Back to Ask Leko
            </button>
            {selectedSession ? (
              <div className="w-full min-w-0 text-left bg-[#f8fafc] border border-[#3e2723]/10 rounded-2xl p-5 space-y-4 overflow-hidden">
                <div className="flex flex-col gap-1 min-w-0">
                  <p className="text-[11px] uppercase tracking-wide text-[#3e2723]/60 font-bold">
                    Past Class Details
                  </p>
                  <p className="text-2xl font-bold text-[#3e2723] break-words">
                    {selectedSession.topic}
                  </p>
                  <div className="flex flex-wrap gap-3 text-xs text-[#3e2723]/60">
                    {selectedSession.date && (
                      <span className="flex items-center gap-1">
                        <Calendar size={12} /> {selectedSession.date}
                      </span>
                    )}
                    {selectedSession.duration && (
                      <span className="flex items-center gap-1">
                        <Clock size={12} /> {selectedSession.duration}
                      </span>
                    )}
                  </div>
                </div>
                <div className="min-w-0">
                  <p className="text-xs uppercase tracking-wide text-[#3e2723]/60 font-bold">
                    Summary
                  </p>
                  <div className="mt-2 text-sm text-[#3e2723] break-words overflow-hidden">
                    {renderMarkdownBlocks(
                      selectedSession.summary || "Summary not available for this session yet."
                    )}
                  </div>
                </div>
                <div className="min-w-0">
                  <p className="text-xs uppercase tracking-wide text-[#3e2723]/60 font-bold">
                    Transcript
                  </p>
                  <div className="mt-2 text-sm text-[#3e2723]/80 max-h-[420px] overflow-y-auto overflow-x-hidden pr-2 break-words">
                    {renderMarkdownBlocks(
                      selectedSession.transcript || "Transcript not available for this session yet."
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="bg-[#f8fafc] border border-[#3e2723]/10 rounded-2xl p-5 text-sm text-[#3e2723]/70">
                We couldn't find that past class. Try selecting another session.
              </div>
            )}
          </div>
        ) : (
          <div className="w-full max-w-3xl mx-auto flex flex-col gap-6">
            <h2 className="text-2xl md:text-3xl font-extrabold text-[#3e2723] font-display text-center">
              Ask Leko
            </h2>
            <p className="text-[#3e2723]/70 font-display text-sm text-center">
              Switch between voice and text to talk with Leko.
            </p>

            <div className="flex gap-2 p-1 bg-[#f0f2f5] rounded-xl w-fit mx-auto">
              <button
                type="button"
                onClick={() => setMode("voice")}
                className={`px-4 py-2 rounded-lg font-bold text-sm flex items-center gap-2 transition-all ${
                  mode === "voice"
                    ? "bg-white text-[#001d3d] shadow-sm"
                    : "text-[#3e2723]/70 hover:text-[#3e2723]"
                }`}
              >
                <Mic size={16} /> Voice
              </button>
              <button
                type="button"
                onClick={() => setMode("text")}
                className={`px-4 py-2 rounded-lg font-bold text-sm flex items-center gap-2 transition-all ${
                  mode === "text"
                    ? "bg-white text-[#001d3d] shadow-sm"
                    : "text-[#3e2723]/70 hover:text-[#3e2723]"
                }`}
              >
                <MessageSquare size={16} /> Text
              </button>
            </div>

            <div className="rounded-2xl bg-[#f8fafc] border border-[#3e2723]/10 p-4 w-full">
              <p className="text-[11px] uppercase tracking-wide text-[#3e2723]/60 font-bold">
                Mission
              </p>
              <p className="text-base font-semibold text-[#3e2723] mt-1">{missionTitle}</p>
              {missionSummary && (
                <p className="text-[#3e2723]/60 font-display text-sm mt-2 line-clamp-3">
                  {missionSummary}
                </p>
              )}
            </div>

            {mode === "text" ? (
              <div className="flex flex-col flex-1 min-h-0 border border-[#3e2723]/10 rounded-2xl bg-[#f8fafc] overflow-hidden">
                <div
                  ref={textListRef}
                  className="flex-1 overflow-y-auto p-4 space-y-4 min-h-[240px] max-h-[360px]"
                >
                  {textMessages.length === 0 && (
                    <p className="text-sm text-[#3e2723]/50 text-center py-6">
                      Type a question and press Send. Leko will answer using the mission context.
                    </p>
                  )}
                  {textMessages.map((msg, i) => (
                    <div
                      key={i}
                      className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                    >
                      <div
                        className={`min-w-0 max-w-[85%] rounded-2xl px-4 py-2.5 text-sm break-words ${
                          msg.role === "user"
                            ? "bg-[#001d3d] text-white"
                            : "bg-white border border-[#3e2723]/10 text-[#3e2723]"
                        }`}
                      >
                        <div className="whitespace-pre-wrap break-words overflow-hidden">
                          {msg.role === "model" ? renderMarkdownBlocks(msg.text) : msg.text}
                        </div>
                      </div>
                    </div>
                  ))}
                  {textLoading && (
                    <div className="flex justify-start min-w-0 max-w-[85%]">
                      <div className="bg-white border border-[#3e2723]/10 rounded-2xl px-4 py-2.5 text-sm text-[#3e2723]/60 flex items-center gap-2 break-words">
                        <Loader2 size={16} className="animate-spin flex-shrink-0" /> Leko is
                        thinking...
                      </div>
                    </div>
                  )}
                </div>
                {textError && (
                  <div className="px-4 py-2 bg-red-50 border-t border-red-100 text-red-700 text-sm">
                    {textError}
                  </div>
                )}
                {textMessages.length > 0 && (
                  <div className="px-4 pt-2 flex justify-start">
                    <button
                      type="button"
                      onClick={handleEndTextChat}
                      disabled={textLoading}
                      className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-bold text-[#3e2723]/80 hover:bg-[#3e2723]/10 hover:text-[#3e2723] disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <StopCircle size={16} /> End chat
                    </button>
                  </div>
                )}
                <div className="p-4 border-t border-[#3e2723]/10 flex gap-2">
                  <input
                    type="text"
                    value={textInput}
                    onChange={(e) => setTextInput(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && handleSendText()}
                    placeholder="Ask Leko..."
                    disabled={textLoading || isApiKeyMissing}
                    className="flex-1 rounded-xl border border-[#3e2723]/10 px-4 py-2.5 text-sm text-[#3e2723] placeholder:text-[#3e2723]/40 focus:outline-none focus:ring-2 focus:ring-[#001d3d]/20"
                  />
                  <button
                    type="button"
                    onClick={handleSendText}
                    disabled={!textInput.trim() || textLoading || isApiKeyMissing}
                    className="bg-[#001d3d] text-white rounded-xl px-4 py-2.5 font-bold text-sm flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-[#002855]"
                  >
                    <Send size={16} /> Send
                  </button>
                </div>
                {isApiKeyMissing && (
                  <p className="px-4 pb-3 text-sm text-red-600 font-semibold">
                    Missing Gemini API key. Set <span className="font-bold">GEMINI_API_KEY</span>{" "}
                    and restart the app.
                  </p>
                )}
              </div>
            ) : (
              <div className="flex flex-col items-center gap-6 text-center">
                <p className="text-[#3e2723]/70 font-display text-sm">
                  {isConnected
                    ? "Conversation active. Listening..."
                    : "Start a real-time voice conversation."}
                </p>
                {isApiKeyMissing && (
                  <p className="text-sm text-red-600 font-semibold">
                    Missing Gemini API key. Set <span className="font-bold">GEMINI_API_KEY</span>{" "}
                    and restart the app.
                  </p>
                )}
                <div className="relative group">
                  <div
                    className={`w-72 h-72 md:w-80 md:h-80 rounded-full flex items-center justify-center transition-all duration-300 bg-white shadow-xl overflow-hidden relative border-8 ${
                      isTalking
                        ? "border-[#3e2723] shadow-[#3e2723]/20"
                        : isConnected
                          ? "border-slate-200"
                          : "border-slate-100"
                    }`}
                  >
                    <img
                      src={loopLiveClassLogo}
                      alt="Live class"
                      className={`absolute inset-0 w-full h-full object-contain transition-all duration-500 ${isConnected ? "scale-100" : "scale-95"} ${isTalking ? "opacity-0 pointer-events-none" : "opacity-100"}`}
                    />
                    <video
                      ref={talkingVideoRef}
                      src={loopLiveClassTalkingVideo}
                      loop
                      muted
                      playsInline
                      className={`absolute inset-0 w-full h-full object-contain ${isTalking ? "opacity-100" : "opacity-0 pointer-events-none"}`}
                      aria-hidden={!isTalking}
                    />
                  </div>

                  {isTalking && (
                    <div className="absolute inset-0 rounded-full border-4 border-[#3e2723]/10 -z-10 scale-125 animate-ping opacity-20 pointer-events-none"></div>
                  )}
                </div>

                <div className="flex flex-col items-center gap-4 min-h-[100px]">
                  {isConnected ? (
                    <button
                      onClick={() => handleDisconnect(true)}
                      className="bg-red-500 text-white px-7 py-3 rounded-full text-lg font-bold font-display shadow-lg hover:bg-red-600 hover:scale-105 transition-all flex items-center gap-3"
                    >
                      <MicOff size={22} /> End voice
                    </button>
                  ) : (
                    <button
                      onClick={connectToLive}
                      disabled={isConnecting || isApiKeyMissing}
                      className={`px-7 py-3 rounded-full text-lg font-bold font-display shadow-lg transition-all flex items-center gap-3 ${
                        isConnecting || isApiKeyMissing
                          ? "bg-[#3e2723]/20 text-[#3e2723]/60 cursor-not-allowed"
                          : "bg-[#001d3d] text-white hover:bg-[#002855] hover:scale-105"
                      }`}
                    >
                      <Mic size={22} /> {isConnecting ? "Connecting..." : "Start voice"}
                    </button>
                  )}

                  {isConnected && isTalking && (
                    <p className="text-[#3e2723] font-bold bg-white/80 px-4 py-1 rounded-full text-sm">
                      Leko's talking
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default LiveClass;
