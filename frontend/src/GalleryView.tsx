import { useState, useEffect } from 'react';
import { Container } from './types';
import { X, ZoomIn, ZoomOut, Image as ImageIcon } from 'lucide-react';
import { motion } from 'framer-motion';

interface Props {
  container: Container;
  onClose: () => void;
}

export function GalleryView({ container, onClose }: Props) {
  const [images, setImages] = useState<string[]>([]);
  const [gridSize, setGridSize] = useState(100);
  const [loading, setLoading] = useState(true);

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

  // Handle escape to close
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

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
        <div className="flex items-center gap-3">
          <ImageIcon className="text-blue-400 w-5 h-5" />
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
              />
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
}

// Lazy Load Observer helper component using modern native 'loading="lazy"' logic
function LazyThumbnail({ containerId, imagePath, size }: { containerId: string, imagePath: string, size: number }) {
  // Using native lazy loading is highly performant since browsers optimize it natively.
  // IntersectionObserver could also be implemented here manually if more control is needed.
  return (
    <div 
      className="bg-neutral-900 rounded-xl overflow-hidden border border-neutral-800/80 hover:border-blue-500/50 transition-colors shadow-sm group relative"
      style={{ height: `${size}px` }}
    >
      <img 
        src={`http://localhost:3001/api/containers/${encodeURIComponent(containerId)}/thumbnail?path=${encodeURIComponent(imagePath)}`}
        alt={imagePath}
        loading="lazy"
        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
      />
      {/* Hover Overlay with Path */}
      <div className="absolute inset-0 bg-gradient-to-t from-neutral-950/90 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-end p-3 pointe-events-none">
        <p className="text-xs font-medium text-white break-words truncate" title={imagePath}>
          {imagePath.split('/').pop()}
        </p>
      </div>
    </div>
  );
}
