import React, { useRef, useState, useEffect } from "react";
import { Palette, Eraser, Download, Trash2, Undo, Image as ImageIcon } from "lucide-react";

const MOCK_GALLERY = [
  { id: 1, title: "My Map", date: "Oct 22" },
  { id: 2, title: "Biology Sketch", date: "Oct 15" },
];

const Creative: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [color, setColor] = useState("#000000");
  const [brushSize, setBrushSize] = useState(5);
  const [isDrawing, setIsDrawing] = useState(false);

  useEffect(() => {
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
  }, []);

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
    ctx.strokeStyle = color;
    ctx.lineWidth = brushSize;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.stroke();
  };

  const stopDrawing = () => {
    setIsDrawing(false);
  };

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

  const downloadDrawing = () => {
    const canvas = canvasRef.current;
    if (canvas) {
      const link = document.createElement("a");
      link.download = "my-art.png";
      link.href = canvas.toDataURL();
      link.click();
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
    "#ec4899",
    "#ffffff",
  ];

  return (
    <div className="h-full flex flex-col space-y-4 p-4 rounded-3xl bg-primary text-white">
      <div className="flex justify-between items-center">
        <h1 className="text-4xl font-extrabold text-white font-display">Creative Studio</h1>
        <div className="flex gap-2">
          <button
            onClick={() => {
              setColor("#ffffff");
              setBrushSize(20);
            }}
            className="p-2 bg-white/20 text-white rounded-lg hover:bg-white/30"
            title="Eraser"
          >
            <Eraser size={20} />
          </button>
          <button
            onClick={clearCanvas}
            className="p-2 bg-red-500/80 text-white rounded-lg hover:bg-red-500"
            title="Clear"
          >
            <Trash2 size={20} />
          </button>
          <button
            onClick={downloadDrawing}
            className="p-2 bg-[#fbbf24] text-ink rounded-lg hover:bg-[#f59e0b]"
            title="Save"
          >
            <Download size={20} />
          </button>
        </div>
      </div>

      <div className="flex-1 flex flex-col md:flex-row gap-4 min-h-0">
        {/* Saved Art Gallery (History) */}
        <div className="w-full md:w-48 bg-white/10 border border-white/20 rounded-2xl overflow-hidden flex-shrink-0 flex flex-col">
          <div className="p-3 bg-white/5 border-b border-white/10">
            <h3 className="font-bold text-white font-display text-sm flex items-center gap-2">
              <ImageIcon size={16} /> My Art Gallery
            </h3>
          </div>
          <div className="flex-1 overflow-y-auto p-3 space-y-3">
            {MOCK_GALLERY.map((art) => (
              <div
                key={art.id}
                className="bg-white/5 p-2 rounded-lg border border-white/10 cursor-pointer hover:bg-white/10 transition-colors"
              >
                <div className="w-full h-24 bg-white/10 rounded border border-dashed border-white/20 mb-2 flex items-center justify-center text-white/40">
                  <Palette size={20} />
                </div>
                <p className="text-xs font-bold text-white">{art.title}</p>
                <p className="text-[10px] text-white/60">{art.date}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Tools Sidebar */}
        <div className="w-full md:w-20 bg-white border border-ink/10 rounded-2xl p-4 flex flex-row md:flex-col gap-4 items-center justify-between md:justify-start shadow-sm">
          <div className="flex flex-row md:flex-col gap-2">
            {colors.map((c) => (
              <button
                key={c}
                onClick={() => setColor(c)}
                className={`w-8 h-8 rounded-full border-2 ${color === c ? "border-ink scale-110" : "border-ink/10"}`}
                style={{ backgroundColor: c === "#ffffff" ? "#fff" : c }}
              />
            ))}
          </div>
          <div className="h-px w-full bg-ink/10 hidden md:block"></div>
          <div className="flex flex-row md:flex-col gap-2 items-center">
            <button
              onClick={() => setBrushSize(2)}
              className={`p-2 rounded-lg ${brushSize === 2 ? "bg-ink/10" : ""}`}
            >
              <div className="w-1 h-1 bg-ink rounded-full"></div>
            </button>
            <button
              onClick={() => setBrushSize(5)}
              className={`p-2 rounded-lg ${brushSize === 5 ? "bg-ink/10" : ""}`}
            >
              <div className="w-2 h-2 bg-ink rounded-full"></div>
            </button>
            <button
              onClick={() => setBrushSize(10)}
              className={`p-2 rounded-lg ${brushSize === 10 ? "bg-ink/10" : ""}`}
            >
              <div className="w-4 h-4 bg-ink rounded-full"></div>
            </button>
            <button
              onClick={() => setBrushSize(20)}
              className={`p-2 rounded-lg ${brushSize === 20 ? "bg-ink/10" : ""}`}
            >
              <div className="w-6 h-6 bg-ink rounded-full"></div>
            </button>
          </div>
        </div>

        {/* Canvas */}
        <div className="flex-1 bg-white rounded-2xl shadow-md border border-ink/10 overflow-hidden relative cursor-crosshair touch-none">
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
  );
};

export default Creative;
