
import React, { useState, useRef, useEffect } from 'react';
import Board from './components/Board';
import Toolbar from './components/Toolbar';
import { ToolType, DrawingSettings } from './types';
import { 
  X, Dices, Loader2, List, Hash, Trophy, Save, Keyboard, Command, 
  Feather, Box, MonitorUp, Globe, Link as LinkIcon, ExternalLink, 
  RotateCw, Search, BookOpen, Youtube, ArrowLeft, ArrowRight, Home,
  AlertCircle
} from 'lucide-react';
// @ts-ignore
import confetti from 'canvas-confetti';

interface SavedClass {
  name: string;
  students: string[];
}

function App() {
  const [currentTool, setCurrentTool] = useState<ToolType>('pen');
  const [settings, setSettings] = useState<DrawingSettings>({
    color: '#FFFFFF',
    width: 4,
    opacity: 1,
    fontSize: 32
  });
  const [clearTrigger, setClearTrigger] = useState(0);
  const [undoTrigger, setUndoTrigger] = useState(0);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [backgroundImage, setBackgroundImage] = useState<string | null>(null);
  const [boardColor, setBoardColor] = useState('#0f172a');
  const [showGrid, setShowGrid] = useState(false); 
  const [isPinned, setIsPinned] = useState(false);
  
  const [isLoading, setIsLoading] = useState(true);
  const [showRandomPicker, setShowRandomPicker] = useState(false);
  const [pickerMode, setPickerMode] = useState<'number' | 'list'>('list');
  const [showHelp, setShowHelp] = useState(false);
  const [showWebModal, setShowWebModal] = useState(false);
  const [activeWebUrl, setActiveWebUrl] = useState<string | null>(null);
  const [browserUrlInput, setBrowserUrlInput] = useState(''); 
  const [modalUrlInput, setModalUrlInput] = useState('');
  const [iframeKey, setIframeKey] = useState(0); 
  const [browserHistory, setBrowserHistory] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [classSize, setClassSize] = useState(40);
  const [rawListInput, setRawListInput] = useState('');
  const [studentList, setStudentList] = useState<string[]>([]);
  const [displayResult, setDisplayResult] = useState<string | number>('?');
  const [isSpinning, setIsSpinning] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const timer = setTimeout(() => { setIsLoading(false); }, 1500); 
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowRandomPicker(false);
        setShowHelp(false);
        setShowWebModal(false);
      }
      if (e.key.toLowerCase() === 'f') toggleFullscreen();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    if (rawListInput.trim()) {
      const list = rawListInput.split(/[\n,;]+/).map(s => s.trim()).filter(s => s.length > 0);
      setStudentList(list);
    } else {
      setStudentList([]);
    }
  }, [rawListInput]);

  const toggleScreenShare = () => {
    window.dispatchEvent(new Event('TOGGLE_SCREEN_SHARE'));
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen();
      setIsFullscreen(true);
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen();
        setIsFullscreen(false);
      }
    }
  };

  const handleClear = () => {
    setClearTrigger(prev => prev + 1);
    setBackgroundImage(null);
  };
  
  const handleUndo = () => {
    setUndoTrigger(prev => prev + 1);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        if (event.target?.result) setBackgroundImage(event.target.result as string);
      };
      reader.readAsDataURL(file);
    }
    e.target.value = '';
  };

  const navigateTo = (url: string) => {
    let processed = url.trim();
    if (!processed.startsWith('http')) processed = 'https://' + processed;
    const newHistory = browserHistory.slice(0, historyIndex + 1);
    newHistory.push(processed);
    setBrowserHistory(newHistory);
    setHistoryIndex(newHistory.length - 1);
    setActiveWebUrl(processed);
    setBrowserUrlInput(processed);
  };

  const handleRandomPick = () => {
    if (isSpinning) return;
    setIsSpinning(true);
    let duration = 3000;
    const fps = 20;
    let frame = 0;
    const interval = setInterval(() => {
      frame++;
      let currentVal = pickerMode === 'number' ? Math.floor(Math.random() * classSize) + 1 : studentList[Math.floor(Math.random() * studentList.length)];
      setDisplayResult(currentVal);
      if (frame >= (duration/1000)*fps) {
        clearInterval(interval);
        setIsSpinning(false);
        confetti({ origin: { y: 0.7 } });
      }
    }, 1000/fps);
  };

  return (
    <div className={`w-screen h-screen flex relative overflow-hidden transition-all duration-500 ${isPinned ? 'bg-black/80' : 'bg-slate-900'}`}>
      
      {/* Thông báo nhắc nhở khi bật Ghim mà chưa Share Screen */}
      {isPinned && !isScreenSharing && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-[100] bg-yellow-500 text-black px-4 py-2 rounded-full flex items-center gap-2 font-bold shadow-2xl animate-bounce">
          <AlertCircle size={20} />
          <span>Bật "Chia sẻ màn hình" để thấy ứng dụng phía sau!</span>
        </div>
      )}

      {/* Board Panel */}
      <div className={`relative h-full transition-all duration-500 flex flex-col ${activeWebUrl ? 'w-1/2 border-r border-white/20' : 'w-full'} ${isPinned ? 'pinned-mode' : 'p-0'}`}>
        <div className="flex-1 relative overflow-hidden">
          <Board 
            tool={currentTool} 
            settings={settings}
            clearTrigger={clearTrigger}
            undoTrigger={undoTrigger}
            onScreenShareReady={setIsScreenSharing}
            getCanvasRef={(ref) => canvasRef.current = ref}
            getVideoRef={(ref) => videoRef.current = ref}
            backgroundImage={backgroundImage}
            boardColor={boardColor}
            showGrid={showGrid}
            isPinned={isPinned}
          />
          
          <Toolbar 
            currentTool={currentTool}
            setTool={setCurrentTool}
            settings={settings}
            setSettings={setSettings}
            onClear={handleClear}
            onUndo={handleUndo}
            onScreenShare={toggleScreenShare}
            isScreenSharing={isScreenSharing}
            onRandomPick={() => setShowRandomPicker(true)}
            onToggleFullscreen={toggleFullscreen}
            isFullscreen={isFullscreen}
            onTriggerImageUpload={() => fileInputRef.current?.click()}
            onTriggerWebInsert={() => setShowWebModal(true)}
            boardColor={boardColor}
            setBoardColor={setBoardColor}
            showGrid={showGrid}
            setShowGrid={setShowGrid}
            onShowHelp={() => setShowHelp(true)}
            isPinned={isPinned}
            setIsPinned={setIsPinned}
          />
        </div>
      </div>

      {/* Browser Panel */}
      {activeWebUrl && !isPinned && (
        <div className="w-1/2 h-full bg-slate-100 relative flex flex-col">
           <div className="h-12 bg-gray-100 border-b border-gray-300 flex items-center px-2 gap-2 shrink-0 z-20">
              <input type="text" value={browserUrlInput} onChange={e => setBrowserUrlInput(e.target.value)} onKeyDown={e => e.key === 'Enter' && navigateTo(browserUrlInput)} className="flex-1 bg-white border border-gray-300 rounded-full py-1.5 px-4 text-sm text-gray-700 outline-none focus:border-blue-500"/>
              <button onClick={() => setActiveWebUrl(null)} className="p-2 hover:bg-red-100 text-gray-500"><X size={20} /></button>
           </div>
           <iframe key={iframeKey} src={activeWebUrl} className="flex-1 border-0" sandbox="allow-scripts allow-same-origin allow-forms allow-popups" title="Browser"/>
        </div>
      )}

      <input type="file" ref={fileInputRef} className="hidden" accept="image/*" onChange={handleImageUpload} />
      
      {/* Help Modal */}
      {showHelp && (
         <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-[200] flex items-center justify-center p-4">
           <div className="bg-slate-900 border border-white/20 rounded-2xl p-6 w-full max-w-2xl shadow-2xl relative">
             <button onClick={() => setShowHelp(false)} className="absolute top-4 right-4 text-gray-400 hover:text-white"><X size={24} /></button>
             <h2 className="text-2xl font-bold text-white mb-6">Cách nhìn xuyên thấu màn hình</h2>
             <div className="space-y-4 text-gray-300">
                <p>1. Nhấn nút <strong>Chia sẻ màn hình</strong> (biểu tượng màn hình có mũi tên).</p>
                <p>2. Chọn cửa sổ hoặc toàn bộ màn hình Desktop bạn muốn vẽ lên.</p>
                <p>3. Nhấn nút <strong>Ghim bảng</strong> (biểu tượng cây ghim) để làm trong suốt nền và thu nhỏ bảng vẽ 1cm.</p>
                <p>Lúc này bạn sẽ thấy ứng dụng của mình hiện ra bên dưới các nét vẽ.</p>
             </div>
             <div className="mt-8 text-center text-gray-500 text-[10px] uppercase tracking-widest">Thầy Vũ Tiến Lực - THPT Nguyễn Hữu Cảnh</div>
           </div>
         </div>
      )}

      {/* Web & Random Picker Modals omitted but logic is in state */}
    </div>
  );
}

export default App;
