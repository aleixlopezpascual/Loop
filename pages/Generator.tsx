import React, { useState, useContext, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { AppContext } from "../App";
import { AuthContext } from "../context/AuthContext";
import { generateStudyMaterial } from "../services/geminiService";
import { saveStudyGuide, deleteStudyGuide } from "../services/notebookService";
import { Upload, Loader2, FileText, Link as LinkIcon, Camera, History, Trash2 } from "lucide-react";

const Generator: React.FC = () => {
  const { user } = useContext(AuthContext);
  const { state, setResult, setIsGenerating, deleteAiResult } = useContext(AppContext);
  const { aiHistory } = state;
  const [textInput, setTextInput] = useState("");
  const [urlInput, setUrlInput] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const videoPreviewUrlRef = useRef<string | null>(null);

  const navigate = useNavigate();

  useEffect(() => {
    return () => {
      if (videoPreviewUrlRef.current) URL.revokeObjectURL(videoPreviewUrlRef.current);
    };
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      processFile(e.target.files[0]);
    }
  };

  const processFile = (file: File) => {
    setSelectedFile(file);
    if (file.type.startsWith("video/")) {
      if (videoPreviewUrlRef.current) URL.revokeObjectURL(videoPreviewUrlRef.current);
      videoPreviewUrlRef.current = URL.createObjectURL(file);
      setPreviewUrl(videoPreviewUrlRef.current);
    } else {
      if (videoPreviewUrlRef.current) {
        URL.revokeObjectURL(videoPreviewUrlRef.current);
        videoPreviewUrlRef.current = null;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        setPreviewUrl(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => {
        const result = reader.result as string;
        const base64 = result.split(",")[1];
        resolve(base64);
      };
      reader.onerror = (error) => reject(error);
    });
  };

  const handleSubmit = async () => {
    if (!textInput.trim() && !selectedFile && !urlInput.trim()) return;

    setIsGenerating(true);
    try {
      let imageBase64: string | undefined = undefined;
      let videoBase64: string | undefined = undefined;
      let videoMimeType: string | undefined = undefined;
      if (selectedFile) {
        if (selectedFile.type.startsWith("image/")) {
          imageBase64 = await fileToBase64(selectedFile);
        } else if (selectedFile.type.startsWith("video/")) {
          videoBase64 = await fileToBase64(selectedFile);
          videoMimeType = selectedFile.type || "video/mp4";
        }
      }

      let content = "";
      if (urlInput.trim()) content += `Source URL: ${urlInput.trim()}\n\n`;
      if (textInput.trim()) content += `User Notes:\n${textInput.trim()}`;

      if (!content && imageBase64)
        content =
          "Analyze this image (which might be a photo of a notebook page or textbook) and extract key educational concepts.";

      const result = await generateStudyMaterial(
        content,
        undefined,
        state.learningStyle,
        imageBase64,
        { videoBase64, videoMimeType }
      );

      // Assign an ID for history
      const resultWithId = { ...result, id: Date.now().toString(), timestamp: Date.now() };
      setResult(resultWithId);
      if (user) {
        saveStudyGuide(user.id, resultWithId).catch((err) =>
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

  return (
    <div className="flex gap-8 items-start min-h-[80vh]">
      {/* History Sidebar */}
      <div className="hidden lg:flex flex-col w-64 bg-white border border-[#3e2723]/10 rounded-2xl overflow-hidden flex-shrink-0 h-[600px]">
        <div className="p-4 bg-[#f0f2f5] border-b border-[#3e2723]/10">
          <h3 className="font-bold text-[#3e2723] font-display flex items-center gap-2">
            <History size={16} /> Generation History
          </h3>
        </div>
        <div className="flex-1 overflow-y-auto p-2 space-y-2">
          {aiHistory.length === 0 && (
            <p className="text-xs text-center text-gray-400 mt-4">No history yet.</p>
          )}
          {aiHistory.map((item) => (
            <div
              key={item.id}
              className="p-3 bg-white border border-[#3e2723]/5 rounded-lg hover:border-[#001d3d]/20 transition-all group flex justify-between items-center"
            >
              <div
                className="min-w-0 flex-1 cursor-pointer"
                onClick={() => {
                  setResult(item);
                  navigate("/toolkit");
                }}
              >
                <p className="text-sm font-bold text-[#3e2723] truncate">{item.title}</p>
                <p className="text-[10px] text-[#3e2723]/60">
                  {new Date(item.timestamp).toLocaleDateString()}
                </p>
              </div>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  if (user?.id) {
                    deleteStudyGuide(user.id, item.id).catch(console.error);
                  }
                  deleteAiResult(item.id);
                }}
                className="p-1.5 text-red-300 hover:text-red-500 hover:bg-red-50 rounded opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="flex-1 max-w-3xl mx-auto space-y-8 bg-white p-8 rounded-3xl border-2 border-[#3e2723]/10 shadow-sm">
        <div className="text-center">
          <h2 className="text-4xl font-extrabold text-[#3e2723] font-display">
            <span className="text-[#001d3d]">Create</span> New Outline
          </h2>
          <p className="text-[#3e2723]/60 mt-2 font-display text-lg">
            Paste notes, a URL, or scan your notebook.
          </p>
        </div>

        <div className="bg-[#f0f2f5] p-6 rounded-2xl border border-[#3e2723]/10 space-y-8">
          {/* URL Input */}
          <div>
            <label className="block text-lg font-bold text-[#3e2723] mb-2 font-display">
              Paste URL (Article/Wiki)
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <LinkIcon size={20} className="text-[#3e2723]/40" />
              </div>
              <input
                type="url"
                className="w-full pl-10 p-4 rounded-xl border border-[#3e2723]/20 focus:ring-2 focus:ring-[#001d3d] focus:border-transparent bg-white transition-all text-[#3e2723] placeholder-[#3e2723]/30 font-medium"
                placeholder="https://en.wikipedia.org/wiki/Volcano"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
              />
            </div>
          </div>

          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-[#3e2723]/10"></div>
            </div>
            <div className="relative flex justify-center text-sm">
              <span className="px-2 bg-[#f0f2f5] text-[#3e2723]/60 font-display font-bold">OR</span>
            </div>
          </div>

          {/* Text Area */}
          <div>
            <label className="block text-lg font-bold text-[#3e2723] mb-2 font-display">
              Paste Text or Notes
            </label>
            <textarea
              className="w-full h-32 p-4 rounded-xl border border-[#3e2723]/20 focus:ring-2 focus:ring-[#001d3d] focus:border-transparent resize-none bg-white transition-all text-[#3e2723] placeholder-[#3e2723]/30 font-medium"
              placeholder="Paste lecture notes, articles, or topics here..."
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
            />
          </div>

          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-[#3e2723]/10"></div>
            </div>
            <div className="relative flex justify-center text-sm">
              <span className="px-2 bg-[#f0f2f5] text-[#3e2723]/60 font-display font-bold">OR</span>
            </div>
          </div>

          {/* File Upload / Camera */}
          <div>
            <label className="block text-lg font-bold text-[#3e2723] mb-2 font-display">
              Upload or Scan Notebook
            </label>

            <div className="grid grid-cols-2 gap-4">
              {/* Upload File */}
              <div
                onClick={() => fileInputRef.current?.click()}
                className="bg-white border-2 border-dashed border-[#3e2723]/20 rounded-xl p-6 flex flex-col items-center justify-center cursor-pointer hover:border-[#001d3d] transition-colors group"
              >
                <div className="p-3 bg-[#001d3d]/5 rounded-full text-[#001d3d] mb-3 group-hover:scale-110 transition-transform">
                  <Upload size={24} />
                </div>
                <p className="text-[#3e2723] font-bold font-display text-sm">
                  Upload photo or video
                </p>
                <input
                  type="file"
                  accept="image/*,video/mp4,video/webm"
                  ref={fileInputRef}
                  className="hidden"
                  onChange={handleFileChange}
                />
              </div>

              {/* Camera Scan */}
              <div
                onClick={() => cameraInputRef.current?.click()}
                className="bg-white border-2 border-dashed border-[#3e2723]/20 rounded-xl p-6 flex flex-col items-center justify-center cursor-pointer hover:border-[#001d3d] transition-colors group"
              >
                <div className="p-3 bg-[#001d3d]/5 rounded-full text-[#001d3d] mb-3 group-hover:scale-110 transition-transform">
                  <Camera size={24} />
                </div>
                <p className="text-[#3e2723] font-bold font-display text-sm">Scan with Camera</p>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  ref={cameraInputRef}
                  className="hidden"
                  onChange={handleFileChange}
                />
              </div>
            </div>

            {previewUrl && selectedFile?.type.startsWith("video/") && (
              <div className="mt-4 relative w-full h-48 bg-white rounded-xl border border-[#3e2723]/10 p-2">
                <video
                  src={previewUrl}
                  controls
                  className="w-full h-full object-contain rounded-lg"
                  preload="metadata"
                />
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    if (videoPreviewUrlRef.current) URL.revokeObjectURL(videoPreviewUrlRef.current);
                    videoPreviewUrlRef.current = null;
                    setPreviewUrl(null);
                    setSelectedFile(null);
                  }}
                  className="absolute top-2 right-2 bg-red-500 text-white rounded-full p-1 hover:bg-red-600"
                >
                  <Loader2 className="opacity-0" size={4} /> X
                </button>
              </div>
            )}
            {previewUrl && selectedFile && !selectedFile.type.startsWith("video/") && (
              <div className="mt-4 relative w-full h-48 bg-white rounded-xl border border-[#3e2723]/10 p-2">
                <img
                  src={previewUrl}
                  alt="Preview"
                  className="w-full h-full object-contain rounded-lg"
                />
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setPreviewUrl(null);
                    setSelectedFile(null);
                  }}
                  className="absolute top-2 right-2 bg-red-500 text-white rounded-full p-1 hover:bg-red-600"
                >
                  <Loader2 className="opacity-0" size={4} /> X
                </button>
              </div>
            )}
          </div>

          {/* Action Button */}
          <button
            onClick={handleSubmit}
            disabled={state.isGenerating || (!textInput && !selectedFile && !urlInput)}
            className={`w-full py-4 rounded-xl font-bold text-lg flex items-center justify-center gap-2 transition-all font-display ${
              state.isGenerating || (!textInput && !selectedFile && !urlInput)
                ? "bg-[#3e2723]/10 text-[#3e2723]/50 cursor-not-allowed"
                : "bg-[#001d3d] hover:bg-[#002855] text-white shadow-lg hover:shadow-xl transform hover:-translate-y-1"
            }`}
          >
            {state.isGenerating ? (
              <>
                <Loader2 className="animate-spin" /> Leko is thinking...
              </>
            ) : (
              <>
                <FileText /> Generate Material
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default Generator;
