import React, { useEffect, useRef, useState, useContext } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality } from '@google/genai';
import { AppContext } from '../App';
import { Mic, MicOff, Loader2, Clock, Trash2, Calendar, Play } from 'lucide-react';
import Pet from '../components/Pet';
import { LiveSession } from '../types';

const LiveClass: React.FC = () => {
  const { state, addLiveSession, deleteLiveSession } = useContext(AppContext);
  const [isConnected, setIsConnected] = useState(false);
  const [isError, setIsError] = useState(false);
  const [isTalking, setIsTalking] = useState(false);
  
  // Refs for audio handling
  const audioContextRef = useRef<AudioContext | null>(null);
  const inputAudioContextRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const sessionRef = useRef<any>(null);
  const talkingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const startTimeRef = useRef<number>(0);

  // Audio Processing Utils
  const createBlob = (data: Float32Array) => {
    const l = data.length;
    const int16 = new Int16Array(l);
    for (let i = 0; i < l; i++) {
      int16[i] = data[i] * 32768;
    }
    let binary = '';
    const bytes = new Uint8Array(int16.buffer);
    const len = bytes.byteLength;
    for (let i = 0; i < len; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return {
      data: btoa(binary),
      mimeType: 'audio/pcm;rate=16000',
    };
  };

  const decodeAudioData = async (
    base64String: string,
    ctx: AudioContext
  ): Promise<AudioBuffer> => {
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

  const connectToLive = async () => {
    setIsError(false);
    startTimeRef.current = Date.now();
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      inputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const config = {
        model: 'gemini-2.5-flash-native-audio-preview-09-2025',
        config: {
            responseModalities: [Modality.AUDIO],
            speechConfig: {
              voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } },
            },
            systemInstruction: `You are Leko, a friendly AI teacher owl. The user is in the age group: ${state.ageGroup}. Be encouraging, simple, and fun.`,
        },
      };

      const sessionPromise = ai.live.connect({
        ...config,
        callbacks: {
          onopen: () => {
            console.log("Connected to Gemini Live");
            setIsConnected(true);
            if (inputAudioContextRef.current) {
                const source = inputAudioContextRef.current.createMediaStreamSource(stream);
                sourceRef.current = source;
                const processor = inputAudioContextRef.current.createScriptProcessor(4096, 1, 1);
                processorRef.current = processor;
                processor.onaudioprocess = (e) => {
                    const inputData = e.inputBuffer.getChannelData(0);
                    const pcmData = createBlob(inputData);
                    sessionPromise.then(session => {
                        session.sendRealtimeInput({ media: pcmData });
                    });
                };
                source.connect(processor);
                processor.connect(inputAudioContextRef.current.destination);
            }
          },
          onmessage: async (message: LiveServerMessage) => {
            const base64Audio = message.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
            if (base64Audio && audioContextRef.current) {
               try {
                   setIsTalking(true);
                   if (talkingTimeoutRef.current) clearTimeout(talkingTimeoutRef.current);
                   
                   const audioCtx = audioContextRef.current;
                   // Ensure we schedule after previous chunk or now, whichever is later
                   nextStartTimeRef.current = Math.max(nextStartTimeRef.current, audioCtx.currentTime);
                   
                   const buffer = await decodeAudioData(base64Audio, audioCtx);
                   const source = audioCtx.createBufferSource();
                   source.buffer = buffer;
                   source.connect(audioCtx.destination);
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
            handleDisconnect();
          },
          onerror: (err) => {
            setIsError(true);
            handleDisconnect();
          }
        }
      });
      sessionRef.current = sessionPromise;
    } catch (err) {
      console.error("Connection failed", err);
      setIsError(true);
    }
  };

  const handleDisconnect = () => {
    setIsConnected(false);
    setIsTalking(false);
    
    // Save session to history if it lasted more than 10 seconds
    const durationMs = Date.now() - startTimeRef.current;
    if (durationMs > 10000 && startTimeRef.current > 0) {
        const minutes = Math.floor(durationMs / 60000);
        const seconds = Math.floor((durationMs % 60000) / 1000);
        const newSession: LiveSession = {
            id: Date.now().toString(),
            date: new Date().toLocaleDateString(),
            duration: `${minutes}m ${seconds}s`,
            topic: 'General Class' // In a real app we'd ask user or AI for topic
        };
        addLiveSession(newSession);
    }
    startTimeRef.current = 0;

    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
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
    sessionRef.current = null;
    nextStartTimeRef.current = 0;
  };

  useEffect(() => {
    return () => {
        if(isConnected) handleDisconnect();
    };
  }, [isConnected]);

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
                 {state.liveHistory.length === 0 && (
                     <p className="text-xs text-center text-gray-400 mt-4">No previous classes.</p>
                 )}
                 {state.liveHistory.map(session => (
                     <div key={session.id} className="p-3 bg-white border border-[#3e2723]/5 rounded-lg hover:border-[#001d3d]/20 transition-all group flex justify-between items-center">
                         <div className="min-w-0">
                            <p className="text-sm font-bold text-[#3e2723] truncate">{session.topic}</p>
                            <div className="flex items-center gap-2 text-[10px] text-[#3e2723]/60">
                                <span className="flex items-center gap-1"><Calendar size={10} /> {session.date}</span>
                                <span className="flex items-center gap-1"><Clock size={10} /> {session.duration}</span>
                            </div>
                         </div>
                         <button 
                           onClick={() => deleteLiveSession(session.id)}
                           className="p-1.5 text-red-300 hover:text-red-500 hover:bg-red-50 rounded opacity-0 group-hover:opacity-100 transition-opacity"
                         >
                           <Trash2 size={14} />
                         </button>
                     </div>
                 ))}
             </div>
        </div>

        {/* Main Live Class Area */}
        <div className="flex-1 flex flex-col items-center justify-center space-y-8 bg-white rounded-2xl border border-[#3e2723]/10 relative">
          
          <div className="text-center space-y-2 z-10">
            <h2 className="text-3xl md:text-4xl font-extrabold text-[#3e2723] font-display">
                <span className="text-[#001d3d]">Live</span> Class with Leko
            </h2>
            <p className="text-[#3e2723]/70 font-display">
                {isConnected ? "Conversation active. Listening..." : "Start a real-time voice conversation."}
            </p>
          </div>

          {/* Avatar Frame - Button removed from here */}
          <div className="relative group">
            <div className={`w-80 h-80 rounded-full flex items-center justify-center transition-all duration-300 bg-white shadow-xl overflow-hidden relative border-8 ${
                isTalking ? "border-[#3e2723] shadow-[#3e2723]/20" : (isConnected ? "border-slate-200" : "border-slate-100")
            }`}>
                <Pet 
                    size="xl"
                    mood={'HAPPY'}
                    className={`transition-all duration-500 ${isConnected ? "scale-100" : "scale-95"}`}
                />
            </div>
            
            {/* Visual Ripple Ring when connected AND talking */}
            {isTalking && (
                <div className="absolute inset-0 rounded-full border-4 border-[#3e2723]/10 -z-10 scale-125 animate-ping opacity-20 pointer-events-none"></div>
            )}
          </div>

          <div className="flex flex-col items-center gap-4 min-h-[100px]">
            {isConnected ? (
                <button
                    onClick={handleDisconnect}
                    className="bg-red-500 text-white px-8 py-4 rounded-full text-xl font-bold font-display shadow-lg hover:bg-red-600 hover:scale-105 transition-all flex items-center gap-3"
                >
                    <MicOff size={24} /> End Class
                </button>
            ) : (
                <button
                    onClick={connectToLive}
                    className="bg-[#001d3d] text-white px-8 py-4 rounded-full text-xl font-bold font-display shadow-lg hover:bg-[#002855] hover:scale-105 transition-all flex items-center gap-3"
                >
                    <Mic size={24} /> Start Class
                </button>
            )}

            {isError && (
                 <p className="text-red-600 font-bold bg-red-100 px-4 py-2 rounded-lg text-sm">
                    Connection failed. Please check permissions.
                </p>
            )}
            
            {isConnected && isTalking && (
                <p className="text-[#3e2723] font-bold bg-white/80 px-4 py-1 rounded-full">Leko's talking</p>
            )}
          </div>
        </div>
    </div>
  );
};

export default LiveClass;