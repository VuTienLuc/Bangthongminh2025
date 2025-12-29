
import React, { useRef, useEffect, useState, useCallback } from 'react';
import { ToolType, DrawingSettings, Point } from '../types';
import { Check, X, Maximize2 } from 'lucide-react';

interface BoardProps {
  tool: ToolType;
  settings: DrawingSettings;
  clearTrigger: number;
  undoTrigger: number;
  onScreenShareReady: (isActive: boolean) => void;
  getCanvasRef: (ref: HTMLCanvasElement | null) => void;
  getVideoRef: (ref: HTMLVideoElement | null) => void;
  backgroundImage: string | null;
  boardColor: string;
  showGrid: boolean;
  isPinned: boolean;
}

interface PastedImageState {
  element: HTMLImageElement;
  x: number;
  y: number;
  width: number;
  height: number;
  aspectRatio: number;
}

interface InteractionState {
  mode: 'move' | 'resize' | null;
  startX: number;
  startY: number;
  initialX: number;
  initialY: number;
}

const Board: React.FC<BoardProps> = ({ 
  tool, 
  settings, 
  clearTrigger,
  undoTrigger,
  onScreenShareReady,
  getCanvasRef,
  getVideoRef,
  backgroundImage,
  boardColor,
  showGrid,
  isPinned
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null); 
  
  const [isDrawing, setIsDrawing] = useState(false);
  const [startPos, setStartPos] = useState<Point | null>(null);
  const lastPosRef = useRef<Point | null>(null);
  const lastTimeRef = useRef<number>(0);
  const lastWidthRef = useRef<number>(settings.width);

  const [snapshot, setSnapshot] = useState<ImageData | null>(null);
  const [history, setHistory] = useState<ImageData[]>([]);
  const [typingPos, setTypingPos] = useState<Point | null>(null);

  const [pastedImage, setPastedImage] = useState<PastedImageState | null>(null);
  const [interaction, setInteraction] = useState<InteractionState>({ 
    mode: null, startX: 0, startY: 0, initialX: 0, initialY: 0 
  });

  const confirmPaste = useCallback(() => {
    if (!pastedImage || !canvasRef.current) return;
    const ctx = canvasRef.current.getContext('2d');
    if (!ctx) return;
    const currentData = ctx.getImageData(0, 0, canvasRef.current.width, canvasRef.current.height);
    setHistory(prev => [...prev.slice(-19), currentData]);
    ctx.globalCompositeOperation = 'source-over';
    ctx.shadowBlur = 0;
    ctx.drawImage(pastedImage.element, pastedImage.x, pastedImage.y, pastedImage.width, pastedImage.height);
    setPastedImage(null);
  }, [pastedImage]);

  useEffect(() => {
    if (pastedImage) {
      confirmPaste();
    }
    setTypingPos(null);
  }, [tool, confirmPaste]);

  useEffect(() => {
    getCanvasRef(canvasRef.current);
    getVideoRef(videoRef.current);

    // Xử lý chia sẻ màn hình
    const handleToggleShare = async () => {
      if (videoRef.current && videoRef.current.srcObject) {
        const tracks = (videoRef.current.srcObject as MediaStream).getTracks();
        tracks.forEach(t => t.stop());
        videoRef.current.srcObject = null;
        onScreenShareReady(false);
      } else {
        try {
          const stream = await navigator.mediaDevices.getDisplayMedia({ video: true });
          if (videoRef.current) {
            videoRef.current.srcObject = stream;
            videoRef.current.play();
            onScreenShareReady(true);
            stream.getVideoTracks()[0].onended = () => onScreenShareReady(false);
          }
        } catch (err) {
          console.error("Screen share error:", err);
        }
      }
    };

    window.addEventListener('TOGGLE_SCREEN_SHARE', handleToggleShare);
    return () => window.removeEventListener('TOGGLE_SCREEN_SHARE', handleToggleShare);
  }, [getCanvasRef, getVideoRef, onScreenShareReady]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const resizeObserver = new ResizeObserver(() => {
      if (containerRef.current && canvasRef.current) {
        const { width, height } = containerRef.current.getBoundingClientRect();
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        if (canvas.width > 0 && canvas.height > 0 && ctx) {
           const tempCanvas = document.createElement('canvas');
           tempCanvas.width = canvas.width;
           tempCanvas.height = canvas.height;
           const tempCtx = tempCanvas.getContext('2d');
           tempCtx?.drawImage(canvas, 0, 0);
           canvas.width = width;
           canvas.height = height;
           ctx.drawImage(tempCanvas, 0, 0);
        } else {
           canvas.width = width;
           canvas.height = height;
        }
      }
    });
    resizeObserver.observe(container);
    return () => resizeObserver.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const currentData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    setHistory(prev => [...prev.slice(-19), currentData]);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setPastedImage(null);
  }, [clearTrigger]);

  useEffect(() => {
    if (history.length === 0 || !canvasRef.current) return;
    const ctx = canvasRef.current.getContext('2d');
    if (!ctx) return;
    const previousState = history[history.length - 1];
    ctx.putImageData(previousState, 0, 0);
    setHistory(prev => prev.slice(0, -1));
  }, [undoTrigger]);

  const getMousePos = (e: React.MouseEvent | React.TouchEvent): Point => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    let clientX, clientY;
    if ('touches' in e) { clientX = e.touches[0].clientX; clientY = e.touches[0].clientY; }
    else { clientX = (e as React.MouseEvent).clientX; clientY = (e as React.MouseEvent).clientY; }
    return { x: clientX - rect.left, y: clientY - rect.top };
  };

  const startDrawing = (e: React.MouseEvent | React.TouchEvent) => {
    if (pastedImage) return;
    const pos = getMousePos(e);
    if (tool === 'text') { setTimeout(() => setTypingPos(pos), 0); return; }

    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx || !canvasRef.current) return;
    const currentData = ctx.getImageData(0, 0, canvasRef.current.width, canvasRef.current.height);
    setHistory(prev => [...prev.slice(-19), currentData]);
    setIsDrawing(true);
    setStartPos(pos);
    lastPosRef.current = pos;
    lastTimeRef.current = Date.now();
    lastWidthRef.current = settings.width;
    setSnapshot(currentData);
    ctx.beginPath();
    ctx.moveTo(pos.x, pos.y);
    ctx.strokeStyle = settings.color;
    ctx.lineWidth = settings.width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.shadowBlur = 0.5;
    ctx.shadowColor = settings.color;
    ctx.setLineDash([]); 
    if (tool === 'eraser') { ctx.globalCompositeOperation = 'destination-out'; ctx.shadowBlur = 0; }
    else { ctx.globalCompositeOperation = 'source-over'; }
    if (tool === 'dashed') { ctx.setLineDash([settings.width * 3, settings.width * 2]); ctx.shadowBlur = 0; }
  };

  const draw = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isDrawing || !startPos) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const currentPos = getMousePos(e);

    if (tool === 'calligraphy') {
      if (lastPosRef.current) {
        const dist = Math.sqrt(Math.pow(currentPos.x - lastPosRef.current.x, 2) + Math.pow(currentPos.y - lastPosRef.current.y, 2));
        const velocity = dist / ((Date.now() - lastTimeRef.current) || 1);
        const width = lastWidthRef.current * 0.7 + (Math.max(settings.width * 0.5, Math.min(settings.width * 1.5, settings.width * 1.5 - (velocity * 2)))) * 0.3;
        ctx.beginPath(); ctx.lineWidth = width; ctx.strokeStyle = settings.color;
        const midPoint = { x: (lastPosRef.current.x + currentPos.x) / 2, y: (lastPosRef.current.y + currentPos.y) / 2 };
        ctx.moveTo(lastPosRef.current.x, lastPosRef.current.y); ctx.quadraticCurveTo(lastPosRef.current.x, lastPosRef.current.y, midPoint.x, midPoint.y); ctx.stroke();
        lastPosRef.current = midPoint; lastTimeRef.current = Date.now(); lastWidthRef.current = width;
      }
      return;
    }

    if (tool === 'pen' || tool === 'eraser') {
      if (lastPosRef.current) {
        const mid = { x: (lastPosRef.current.x + currentPos.x) / 2, y: (lastPosRef.current.y + currentPos.y) / 2 };
        ctx.quadraticCurveTo(lastPosRef.current.x, lastPosRef.current.y, mid.x, mid.y); ctx.stroke();
        lastPosRef.current = currentPos;
      }
    } else if (snapshot) {
      ctx.putImageData(snapshot, 0, 0);
      ctx.beginPath(); ctx.shadowBlur = 0; ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = settings.color; ctx.lineWidth = settings.width; ctx.setLineDash([]); 
      const w = currentPos.x - startPos.x; const h = currentPos.y - startPos.y;

      if (tool === 'line') { ctx.moveTo(startPos.x, startPos.y); ctx.lineTo(currentPos.x, currentPos.y); ctx.stroke(); }
      else if (tool === 'dashed') { ctx.setLineDash([settings.width * 3, settings.width * 2]); ctx.moveTo(startPos.x, startPos.y); ctx.lineTo(currentPos.x, currentPos.y); ctx.stroke(); }
      else if (tool === 'circle') { ctx.arc(startPos.x, startPos.y, Math.sqrt(w*w + h*h), 0, 2 * Math.PI); ctx.stroke(); }
      else if (tool === 'rect') { ctx.strokeRect(startPos.x, startPos.y, w, h); }
    }
  };

  const stopDrawing = (e: React.MouseEvent | React.TouchEvent) => {
    if (isDrawing) {
      const ctx = canvasRef.current?.getContext('2d');
      if ((tool === 'pen' || tool === 'eraser') && ctx && lastPosRef.current) { ctx.lineTo(lastPosRef.current.x, lastPosRef.current.y); ctx.stroke(); ctx.shadowBlur = 0; }
      setIsDrawing(false); setSnapshot(null); lastPosRef.current = null;
    }
  };

  const handleTextComplete = (e: React.FocusEvent<HTMLInputElement> | React.KeyboardEvent<HTMLInputElement>) => {
      const text = (e.target as HTMLInputElement).value;
      setTypingPos(null);
      if (!text.trim() || !typingPos || !canvasRef.current) return;
      const ctx = canvasRef.current.getContext('2d');
      if (ctx) {
          const currentData = ctx.getImageData(0, 0, canvasRef.current.width, canvasRef.current.height);
          setHistory(prev => [...prev.slice(-19), currentData]);
          ctx.font = `bold ${settings.fontSize}px sans-serif`; ctx.fillStyle = settings.color; ctx.textBaseline = 'top'; ctx.globalCompositeOperation = 'source-over'; ctx.shadowBlur = 0;
          ctx.fillText(text, typingPos.x, typingPos.y);
      }
  };

  return (
    <div ref={containerRef} className={`relative w-full h-full overflow-hidden select-none transition-all duration-300 ${isPinned ? 'rounded-2xl floating-shadow' : ''}`} style={{ backgroundColor: isPinned ? 'transparent' : boardColor }}>
      {/* Video layer: Đây chính là layer hiển thị ứng dụng phía sau qua Share Screen */}
      <video ref={videoRef} className="absolute top-0 left-0 w-full h-full object-contain pointer-events-none" style={{ zIndex: 0 }} />
      
      {backgroundImage && <img src={backgroundImage} alt="Board" className="absolute inset-0 w-full h-full object-contain pointer-events-none" style={{ zIndex: 5 }} />}
      
      {showGrid && <div className="absolute inset-0 pointer-events-none w-full h-full opacity-30" style={{ zIndex: 8, backgroundImage: `linear-gradient(to right, rgba(255,255,255,0.5) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.5) 1px, transparent 1px)`, backgroundSize: '40px 40px' }} />}
      
      <canvas ref={canvasRef} className={`absolute top-0 left-0 w-full h-full touch-none ${pastedImage ? 'cursor-default' : tool === 'text' ? 'cursor-text' : 'cursor-pen'}`} style={{ zIndex: 10 }} onMouseDown={startDrawing} onMouseMove={draw} onMouseUp={stopDrawing} onMouseLeave={stopDrawing} onTouchStart={startDrawing} onTouchMove={draw} onTouchEnd={stopDrawing} />
      
      {typingPos && (
        <input ref={inputRef} className="absolute bg-white/10 border border-white/30 rounded px-2 py-1 outline-none shadow-lg backdrop-blur-sm z-20" style={{ left: typingPos.x, top: typingPos.y, color: settings.color, font: `bold ${settings.fontSize}px sans-serif`, minWidth: '200px' }} placeholder="Nhập văn bản..." onBlur={handleTextComplete} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
      )}

      {pastedImage && (
        <div className="absolute group border-2 border-blue-500 border-dashed shadow-2xl" style={{ left: pastedImage.x, top: pastedImage.y, width: pastedImage.width, height: pastedImage.height, zIndex: 30, cursor: 'move' }} 
          onMouseDown={(e) => { 
            e.preventDefault(); 
            setInteraction({ mode: 'move', startX: e.clientX, startY: e.clientY, initialX: pastedImage.x, initialY: pastedImage.y }); 
          }}>
           <img src={pastedImage.element.src} className="w-full h-full object-contain pointer-events-none" alt="Pasted" />
           <div className="absolute -top-12 left-0 flex gap-2 bg-black/60 backdrop-blur rounded-lg p-1 opacity-0 group-hover:opacity-100 transition-opacity">
              <button onClick={confirmPaste} className="p-1 hover:bg-green-600 rounded text-white"><Check size={20} /></button>
              <button onClick={() => setPastedImage(null)} className="p-1 hover:bg-red-600 rounded text-white"><X size={20} /></button>
           </div>
           <div className="absolute -bottom-3 -right-3 bg-blue-600 rounded-full p-1.5 cursor-nwse-resize shadow-lg hover:scale-125 transition-transform" 
             onMouseDown={(e) => { 
               e.stopPropagation(); 
               setInteraction({ mode: 'resize', startX: e.clientX, startY: e.clientY, initialX: pastedImage.width, initialY: pastedImage.height }); 
             }}>
             <Maximize2 size={12} className="text-white" />
           </div>
        </div>
      )}
    </div>
  );
};

export default Board;
