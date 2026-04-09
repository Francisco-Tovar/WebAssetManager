import { useState, useEffect } from 'react';
import { Container } from './types';
import { X, ZoomIn, ZoomOut, Image as ImageIcon, ChevronLeft, ChevronRight, Maximize2, Play, Pause, SkipBack, SkipForward, Grid3X3, Check, Type, Minus, Plus } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface Props {
  container: Container;
  onClose: () => void;
}

export function GalleryView({ container, onClose }: Props) {
  const [images, setImages] = useState<string[]>([]);
  const [gridSize, setGridSize] = useState(100);
  const [loading, setLoading] = useState(true);
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  
  const [selectedIndices, setSelectedIndices] = useState<Set<number>>(new Set());
  const [lastSelectedIndex, setLastSelectedIndex] = useState<number | null>(null);
  const [isAnimating, setIsAnimating] = useState(false);
  const [showFilenames, setShowFilenames] = useState(() => {
    return localStorage.getItem('wam_show_filenames') === 'true';
  });

  useEffect(() => {
    localStorage.setItem('wam_show_filenames', showFilenames.toString());
  }, [showFilenames]);

  // Debounce the resize to maintain 60FPS
  const [debouncedSize, setDebouncedSize] = useState(gridSize);
  
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSize(gridSize);
    }, 50); // 50ms debouncing for slider
    return () => clearTimeout(handler);
  }, [gridSize]);

  useEffect(() => {
    setLoading(true);
    // Use pagination logic or just fetch all logic for gallery
    fetch(`http://localhost:3001/api/containers/${encodeURIComponent(container.id)}/images?limit=5000`)
      .then(res => res.json())
      .then(data => {
        setImages(data.images || []);
        setLoading(false);
      })
      .catch((e) => {
        console.error(e);
        setLoading(false);
      });
  }, [container]);

  // Handle shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (viewerIndex !== null) {
        if (e.key === 'Escape') setViewerIndex(null);
        if (e.key === 'ArrowRight') nextImage();
        if (e.key === 'ArrowLeft') prevImage();
      } else {
        if (e.key === 'Escape') onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, viewerIndex, images.length]);

  const nextImage = () => {
    if (viewerIndex !== null && images.length > 0) {
      setViewerIndex((viewerIndex + 1) % images.length);
    }
  };

  const prevImage = () => {
    if (viewerIndex !== null && images.length > 0) {
      setViewerIndex((viewerIndex - 1 + images.length) % images.length);
    }
  };

  const toggleSelect = (index: number, multi: boolean, shift: boolean) => {
    const newSelected = new Set(selectedIndices);
    
    if (shift && lastSelectedIndex !== null) {
        const start = Math.min(index, lastSelectedIndex);
        const end = Math.max(index, lastSelectedIndex);
        for (let i = start; i <= end; i++) {
            newSelected.add(i);
        }
    } else if (multi) {
        if (newSelected.has(index)) newSelected.delete(index);
        else newSelected.add(index);
    } else {
        if (newSelected.size === 1 && newSelected.has(index)) {
            newSelected.clear();
        } else {
            newSelected.clear();
            newSelected.add(index);
        }
    }
    
    setSelectedIndices(newSelected);
    setLastSelectedIndex(index);
  };

  const selectionArray = Array.from(selectedIndices).sort((a, b) => a - b);

  return (
    <motion.div 
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={{ duration: 0.2 }}
      className="absolute inset-0 z-50 bg-neutral-950/95 backdrop-blur-3xl flex flex-col"
    >
      {/* Header */}
      <div className="h-16 border-b border-neutral-800/50 flex items-center justify-between px-6 shrink-0 bg-neutral-900/50">
        <div className="flex items-center gap-4">
            <AnimatePresence>
                {selectedIndices.size > 1 && (
                    <motion.button 
                        initial={{ scale: 0.8, opacity: 0, x: -20 }}
                        animate={{ scale: 1, opacity: 1, x: 0 }}
                        exit={{ scale: 0.8, opacity: 0, x: -20 }}
                        onClick={() => setIsAnimating(true)}
                        className="flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-full font-bold text-sm shadow-lg shadow-emerald-500/20 transition-all active:scale-95 z-20"
                    >
                        <Play className="w-4 h-4 fill-current" />
                        Play Animation ({selectedIndices.size} Frames)
                    </motion.button>
                )}
            </AnimatePresence>

            {selectedIndices.size > 0 && (
                <button 
                    onClick={() => setSelectedIndices(new Set())}
                    className="text-xs text-neutral-500 hover:text-neutral-300 transition-colors font-medium border-r border-neutral-800 pr-4"
                >
                    Clear Selection ({selectedIndices.size})
                </button>
            )}
            
            <button 
                onClick={() => setShowFilenames(!showFilenames)}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors border ${showFilenames 
                    ? 'bg-blue-500/10 text-blue-400 border-blue-500/30' 
                    : 'bg-neutral-800/50 text-neutral-400 border-transparent hover:border-neutral-700 hover:text-neutral-200'
                }`}
                title="Toggle Filenames"
            >
                <Type className="w-4 h-4" />
                {showFilenames ? 'Hide Names' : 'Show Names'}
            </button>

          <ImageIcon className="text-blue-400 w-5 h-5 ml-2" />
          <div>
            <h2 className="font-bold text-neutral-100">{container.name}</h2>
            <p className="text-xs text-neutral-400">{images.length} items</p>
          </div>
        </div>

        {/* Range Slider for Grid Size */}
        <div className="flex items-center gap-4 bg-neutral-950/50 px-4 py-2 rounded-full border border-neutral-800">
          <ZoomOut className="w-4 h-4 text-neutral-500" />
          <input 
            type="range" 
            min="64" 
            max="512" 
            value={gridSize}
            onChange={(e) => setGridSize(Number(e.target.value))}
            className="w-32 accent-blue-500 hover:accent-blue-400 cursor-pointer"
          />
          <ZoomIn className="w-4 h-4 text-neutral-500" />
        </div>

        <button 
          onClick={onClose}
          className="p-2 bg-neutral-800 hover:bg-neutral-700 rounded-full text-neutral-300 transition-colors border border-neutral-700 hover:border-neutral-600"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Grid Area */}
      <div className="flex-1 overflow-y-auto p-6 scroll-smooth">
        {loading ? (
          <div className="w-full h-full flex flex-col items-center justify-center text-blue-500">
            <div className="w-8 h-8 rounded-full border-2 border-blue-500/20 border-t-blue-500 animate-spin mb-4" />
            <p className="text-sm font-medium animate-pulse">Scanning contents...</p>
          </div>
        ) : (
          <div 
            className="grid gap-4 auto-rows-max"
            style={{ 
              gridTemplateColumns: `repeat(auto-fill, minmax(${debouncedSize}px, 1fr))` 
            }}
          >
            {images.map((img, i) => (
              <LazyThumbnail 
                key={i} 
                containerId={container.id} 
                imagePath={img} 
                size={debouncedSize} 
                onDoubleClick={() => setViewerIndex(i)}
                onSelect={(multi, shift) => toggleSelect(i, multi, shift)}
                selected={selectedIndices.has(i)}
                showName={showFilenames}
              />
            ))}
          </div>
        )}
      </div>

      <AnimatePresence>
        {viewerIndex !== null && (
          <ImageViewer 
            containerId={container.id}
            images={images}
            index={viewerIndex}
            onClose={() => setViewerIndex(null)}
            onNext={nextImage}
            onPrev={prevImage}
          />
        )}
        {isAnimating && selectedIndices.size > 1 && (
            <AnimationPlayer 
                containerId={container.id}
                images={images}
                indices={selectionArray}
                onClose={() => setIsAnimating(false)}
            />
        )}
      </AnimatePresence>
    </motion.div>
  );
}

// Lazy Load Observer helper component
function LazyThumbnail({ containerId, imagePath, size, onDoubleClick, onSelect, selected, showName }: { 
    containerId: string, 
    imagePath: string, 
    size: number, 
    onDoubleClick: () => void,
    onSelect: (multi: boolean, shift: boolean) => void,
    selected: boolean,
    showName: boolean
}) {
  return (
    <div 
      onClick={(e) => onSelect(e.ctrlKey || e.metaKey, e.shiftKey)}
      onDoubleClick={onDoubleClick}
      className={`flex flex-col gap-2 group cursor-pointer transition-all ${selected ? '-translate-y-1' : ''}`}
    >
        <div 
            className={`bg-neutral-900 rounded-xl overflow-hidden border transition-all shadow-sm relative ${
                selected ? 'border-blue-500 ring-4 ring-blue-500/30' : 'border-neutral-800/80 hover:border-blue-500/50'
            }`}
            style={{ height: `${size}px` }}
        >
            <img 
                src={`http://localhost:3001/api/containers/${encodeURIComponent(containerId)}/thumbnail?path=${encodeURIComponent(imagePath)}`}
                alt={imagePath}
                loading="lazy"
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
            
            {/* Selection Checkmark */}
            <AnimatePresence>
                {selected && (
                    <motion.div 
                        initial={{ scale: 0, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0, opacity: 0 }}
                        className="absolute top-2 right-2 z-20 w-5 h-5 bg-blue-500 rounded-full flex items-center justify-center shadow-lg"
                    >
                        <Check className="w-3 h-3 text-white stroke-[4]" />
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Hover Overlay with Path (Always exists for tooltips) */}
            <div className="absolute inset-0 bg-gradient-to-t from-neutral-950/90 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-end p-3 pointer-events-none">
                <p className="text-[10px] uppercase font-bold tracking-widest text-blue-400 mb-1">
                    {selected ? 'Selected' : 'Click to select / DB Click to view'}
                </p>
            </div>
        </div>
        
        {showName && (
            <p className="text-[10px] font-medium text-neutral-400 group-hover:text-neutral-200 truncate px-1 transition-colors text-center w-full" title={imagePath}>
                {imagePath.split('/').pop()}
            </p>
        )}
    </div>
  );
}

function AnimationPlayer({ containerId, images, indices, onClose }: { containerId: string, images: string[], indices: number[], onClose: () => void }) {
    const [currentIndex, setCurrentIndex] = useState(0);
    const [fps, setFps] = useState(() => Math.max(1, Math.min(60, indices.length * 2)));
    const [isPlaying, setIsPlaying] = useState(true);
    const [showGrid, setShowGrid] = useState(true);
    const [scale, setScale] = useState(1);

    useEffect(() => {
        if (!isPlaying) return;
        const interval = setInterval(() => {
            setCurrentIndex(prev => (prev + 1) % indices.length);
        }, 1000 / fps);
        return () => clearInterval(interval);
    }, [isPlaying, fps, indices.length]);

    const handleScrub = (e: React.ChangeEvent<HTMLInputElement>) => {
        setIsPlaying(false);
        setCurrentIndex(Number(e.target.value));
    };

    const activeImagePath = images[indices[currentIndex]];
    const fullUrl = `http://localhost:3001/api/containers/${encodeURIComponent(containerId)}/image?path=${encodeURIComponent(activeImagePath)}`;

    return (
        <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[70] bg-black/98 flex flex-col items-center justify-center p-8"
        >
            {/* Viewport & Central Area */}
            <div 
                onWheel={(e) => setScale(s => e.deltaY < 0 ? Math.min(8, s + 0.25) : Math.max(0.5, s - 0.25))}
                className={`relative w-full max-w-4xl flex-1 border border-neutral-800 rounded-[2rem] shadow-2xl flex items-center justify-center transition-all ${showGrid ? 'bg-[url("data:image/svg+xml,%3Csvg%20width%3D%2220%22%20height%3D%2220%22%20viewBox%3D%220%200%2020%2020%22%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%3E%3Crect%20x%3D%220%22%20y%3D%220%22%20width%3D%2210%22%20height%3D%2210%22%20fill%3D%22%23222%22%2F%3E%3Crect%20x%3D%2210%22%20y%3D%2210%22%20width%3D%2210%22%20height%3D%2210%22%20fill%3D%22%23222%22%2F%3E%3C%2Fsvg%3E")] bg-neutral-900' : 'bg-neutral-900 px-4 py-8'}`}
            >
                {/* Hidden Preloader Loop */}
                <div className="hidden">
                    {indices.map(idx => (
                        <img key={idx} src={`http://localhost:3001/api/containers/${encodeURIComponent(containerId)}/image?path=${encodeURIComponent(images[idx])}`} />
                    ))}
                </div>

                <motion.img 
                    src={fullUrl}
                    style={{ scale }}
                    className="max-w-[95%] max-h-[95%] object-contain drop-shadow-[0_0_30px_rgba(0,0,0,0.5)] pointer-events-none"
                    animate={{ scale }}
                    transition={{ duration: 0 }}
                />

                {/* Unified Control Dashboard */}
                <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex flex-col items-center gap-4 bg-neutral-900/90 backdrop-blur-3xl px-8 py-5 rounded-[2.5rem] border border-white/10 shadow-2xl min-w-[500px] z-50">
                    
                    {/* Scrubbing & Stepping Row */}
                    <div className="w-full flex items-center gap-4 px-2">
                        <div className="min-w-[40px] text-[10px] font-black text-blue-400 bg-blue-500/10 px-2 py-1 rounded-md text-center">
                            {currentIndex + 1}
                        </div>
                        
                        <div className="flex items-center gap-1">
                            <button 
                                onClick={() => { setIsPlaying(false); setCurrentIndex(p => (p - 1 + indices.length) % indices.length); }}
                                className="p-1 hover:bg-white/10 rounded text-neutral-400 hover:text-white transition-colors"
                                title="Previous Frame (-1)"
                            >
                                <Minus className="w-3 h-3" />
                            </button>
                            
                            <input 
                                type="range" min="0" max={indices.length - 1} value={currentIndex} onChange={handleScrub}
                                className="w-64 h-1.5 bg-neutral-800 rounded-lg appearance-none cursor-pointer accent-blue-500 hover:accent-blue-400 transition-colors"
                            />
                            
                            <button 
                                onClick={() => { setIsPlaying(false); setCurrentIndex(p => (p + 1) % indices.length); }}
                                className="p-1 hover:bg-white/10 rounded text-neutral-400 hover:text-white transition-colors"
                                title="Next Frame (+1)"
                            >
                                <Plus className="w-3 h-3" />
                            </button>
                        </div>

                        <div className="min-w-[40px] text-[10px] font-black text-neutral-500 bg-neutral-800 px-2 py-1 rounded-md text-center">
                            {indices.length}
                        </div>
                    </div>

                    {/* Main Actions Row */}
                    <div className="w-full h-px bg-white/5" />

                    <div className="flex items-center justify-between w-full gap-8">
                        {/* Speed Group */}
                        <div className="flex flex-col gap-1 items-center bg-neutral-950/40 p-2 rounded-2xl border border-white/5 min-w-[120px]">
                            <div className="flex items-center gap-1 w-full justify-center">
                                <button 
                                    onClick={() => setFps(f => Math.max(1, f - 1))}
                                    className="p-1 hover:bg-white/10 rounded-md text-emerald-500 transition-colors"
                                >
                                    <Minus className="w-3 h-3" />
                                </button>
                                <input 
                                    type="range" min="1" max="60" value={fps} 
                                    onChange={(e) => setFps(Number(e.target.value))}
                                    className="w-16 h-1 accent-emerald-500 bg-neutral-800 rounded-lg appearance-none cursor-pointer"
                                />
                                <button 
                                    onClick={() => setFps(f => Math.min(60, f + 1))}
                                    className="p-1 hover:bg-white/10 rounded-md text-emerald-500 transition-colors"
                                >
                                    <Plus className="w-3 h-3" />
                                </button>
                            </div>
                            <span className="text-[9px] font-bold text-emerald-500 tracking-tighter uppercase">{fps} FPS</span>
                        </div>

                        {/* Playback Controls */}
                        <div className="flex items-center gap-4">
                            <button onClick={() => { setIsPlaying(false); setCurrentIndex(p => (p - 1 + indices.length) % indices.length)}} className="text-neutral-400 hover:text-white transition-colors"><SkipBack className="w-5 h-5" /></button>
                            <button 
                                onClick={() => setIsPlaying(!isPlaying)} 
                                className={`w-14 h-14 flex items-center justify-center rounded-full text-white transition-all transform hover:scale-105 active:scale-90 shadow-lg ${isPlaying ? 'bg-red-500 shadow-red-500/20' : 'bg-emerald-500 shadow-emerald-500/20'}`}
                            >
                                {isPlaying ? <Pause className="fill-current w-6 h-6" /> : <Play className="fill-current w-6 h-6 ml-1" />}
                            </button>
                            <button onClick={() => { setIsPlaying(false); setCurrentIndex(p => (p + 1) % indices.length)}} className="text-neutral-400 hover:text-white transition-colors"><SkipForward className="w-5 h-5" /></button>
                        </div>

                        {/* Utility Controls */}
                        <div className="flex items-center gap-3">
                            {/* Zoom Controls */}
                            <div className="flex items-center gap-2 bg-neutral-800 p-1 px-2 rounded-xl border border-neutral-700">
                                <button onClick={() => setScale(s => Math.max(0.5, s - 0.25))} className="text-neutral-400 hover:text-white"><ZoomOut className="w-4 h-4" /></button>
                                <span className="text-[9px] font-black text-neutral-300 min-w-[30px] text-center" onClick={() => setScale(1)}>{Math.round(scale * 100)}%</span>
                                <button onClick={() => setScale(s => Math.min(8, s + 0.25))} className="text-neutral-400 hover:text-white"><ZoomIn className="w-4 h-4" /></button>
                            </div>

                            <button 
                                onClick={() => setShowGrid(!showGrid)} 
                                className={`p-2 rounded-xl transition-all border ${showGrid ? 'bg-blue-500/20 text-blue-400 border-blue-500/30' : 'bg-neutral-800 text-neutral-500 border-neutral-700 hover:text-neutral-300'}`}
                                title="Transparency Grid"
                            >
                                <Grid3X3 className="w-4 h-4" />
                            </button>

                            <button 
                                onClick={onClose}
                                className="p-2 bg-neutral-800 hover:bg-red-500 text-neutral-400 hover:text-white rounded-xl border border-neutral-700 transition-all shadow-lg"
                                title="Exit Player"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            {/* Frames Strip (Now more compact at bottom) */}
            <div className="mt-4 flex gap-2 max-w-[90%] overflow-x-auto p-4 scrollbar-hide">
                {indices.map((idx, i) => (
                    <div 
                        key={idx}
                        className={`w-12 h-12 rounded-lg border-2 shrink-0 overflow-hidden transition-all cursor-pointer ${i === currentIndex ? 'border-blue-500 scale-110 shadow-lg shadow-blue-500/30' : 'border-neutral-800 opacity-30 hover:opacity-100 hover:border-neutral-600'}`}
                        onClick={() => { setIsPlaying(false); setCurrentIndex(i); }}
                    >
                        <img 
                            src={`http://localhost:3001/api/containers/${encodeURIComponent(containerId)}/thumbnail?path=${encodeURIComponent(images[idx])}`}
                            className="w-full h-full object-cover"
                        />
                    </div>
                ))}
            </div>
        </motion.div>
    );
}

function ImageViewer({ containerId, images, index, onClose, onNext, onPrev }: { containerId: string, images: string[], index: number, onClose: () => void, onNext: () => void, onPrev: () => void }) {
  const [scale, setScale] = useState(1);
  const imagePath = images[index];
  const fullUrl = `http://localhost:3001/api/containers/${encodeURIComponent(containerId)}/image?path=${encodeURIComponent(imagePath)}`;

  // Reset scale on image change
  useEffect(() => {
    setScale(1);
  }, [index]);

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[60] bg-black/95 backdrop-blur-xl flex flex-col"
    >
      {/* Top Bar */}
      <div className="h-14 flex items-center justify-between px-6 bg-gradient-to-b from-black/80 to-transparent absolute top-0 left-0 right-0 z-10">
        <div className="flex items-center gap-4">
          <p className="text-white font-medium text-sm truncate max-w-md">{imagePath}</p>
          <span className="text-neutral-500 text-xs px-2 py-0.5 rounded-full bg-neutral-900 border border-neutral-800">
            {index + 1} / {images.length}
          </span>
        </div>
        
        <div className="flex items-center gap-2">
            <div className="flex items-center gap-3 bg-neutral-900/50 px-3 py-1.5 rounded-full border border-neutral-800 mr-4">
                <button onClick={() => setScale(Math.max(0.5, scale - 0.25))} className="text-neutral-400 hover:text-white transition-colors"><ZoomOut className="w-4 h-4" /></button>
                <span className="text-xs font-mono text-neutral-300 min-w-[3rem] text-center">{Math.round(scale * 100)}%</span>
                <button onClick={() => setScale(Math.min(4, scale + 0.25))} className="text-neutral-400 hover:text-white transition-colors"><ZoomIn className="w-4 h-4" /></button>
                <button onClick={() => setScale(1)} className="ml-2 text-neutral-500 hover:text-blue-400 transition-colors" title="Reset Zoom"><Maximize2 className="w-3 h-3" /></button>
            </div>
            <button 
                onClick={onClose}
                className="p-2 bg-neutral-800 hover:bg-neutral-700 rounded-full text-white transition-colors border border-neutral-700"
            >
                <X className="w-5 h-5" />
            </button>
        </div>
      </div>

      {/* Main Image Area */}
      <div className="flex-1 relative flex items-center justify-center overflow-hidden">
        {/* Navigation Buttons */}
        <button 
            onClick={(e) => { e.stopPropagation(); onPrev(); }}
            className="absolute left-6 z-20 p-4 bg-black/40 hover:bg-black/60 rounded-full text-white backdrop-blur-md border border-white/10 transition-all hover:scale-110 active:scale-95 group"
        >
            <ChevronLeft className="w-8 h-8 group-hover:-translate-x-1 transition-transform" />
        </button>
        
        <button 
            onClick={(e) => { e.stopPropagation(); onNext(); }}
            className="absolute right-6 z-20 p-4 bg-black/40 hover:bg-black/60 rounded-full text-white backdrop-blur-md border border-white/10 transition-all hover:scale-110 active:scale-95 group"
        >
            <ChevronRight className="w-8 h-8 group-hover:translate-x-1 transition-transform" />
        </button>

        {/* Content */}
        <div 
            className="w-full h-full flex items-center justify-center cursor-move"
            onWheel={(e) => {
                if (e.deltaY < 0) setScale(prev => Math.min(4, prev + 0.1));
                else setScale(prev => Math.max(0.5, prev - 0.1));
            }}
        >
            <motion.img 
                key={imagePath}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: scale }}
                transition={{ duration: 0.3, ease: 'easeOut' }}
                src={fullUrl}
                alt={imagePath}
                className="max-w-[90%] max-h-[90%] object-contain shadow-2xl pointer-events-none select-none"
            />
        </div>
      </div>

      {/* Bottom Thumbnails Strip (Minimalist) */}
      <div className="h-20 bg-gradient-to-t from-black/80 to-transparent flex items-center justify-center gap-2 p-4 absolute bottom-0 left-0 right-0 z-10 overflow-hidden">
         {/* Could implement a small strip here, but for now we'll keep it clean */}
      </div>
    </motion.div>
  );
}
