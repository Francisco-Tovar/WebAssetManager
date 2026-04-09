import { useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { Container } from './types';
import { LibraryView } from './LibraryView';
import { PropertiesPanel } from './PropertiesPanel';
import { GalleryView } from './GalleryView';
import { AnimatePresence, motion } from 'framer-motion';

const socket = io('http://localhost:3001');

function App() {
  const [connected, setConnected] = useState(false);
  const [containers, setContainers] = useState<Container[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [galleryOpenId, setGalleryOpenId] = useState<string | null>(null);

  const [panelWidth, setPanelWidth] = useState(384);
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    if (!isDragging) return;
    const handleMouseMove = (e: MouseEvent) => {
       const newWidth = document.body.clientWidth - e.clientX;
       if (newWidth > 250 && newWidth < 800) {
          setPanelWidth(newWidth);
       }
    };
    const handleMouseUp = () => setIsDragging(false);
    
    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
    
    // Set a cursor overlay on body so the cursor doesn't flicker while dragging
    document.body.style.cursor = 'col-resize';
    
    return () => {
       document.removeEventListener('mousemove', handleMouseMove);
       document.removeEventListener('mouseup', handleMouseUp);
       document.body.style.cursor = '';
    }
  }, [isDragging]);

  useEffect(() => {
    // 1. Fetch initial state via REST to avoid missing early scanning results
    fetch('http://localhost:3001/api/containers')
      .then(r => r.json())
      .then(data => setContainers(data))
      .catch(err => console.error('Failed to fetch containers', err));

    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));

    socket.on('container-added', (c: Container) => {
      setContainers(prev => {
        if (prev.find(p => p.id === c.id)) return prev;
        return [...prev, c];
      });
    });

    socket.on('container-updated', (c: Container) => {
      setContainers(prev => prev.map(p => p.id === c.id ? c : p));
    });

    socket.on('container-removed', (id: string) => {
      setContainers(prev => prev.filter(p => p.id !== id));
      if (selectedId === id) setSelectedId(null);
    });

    return () => {
      socket.off('connect');
      socket.off('disconnect');
      socket.off('container-added');
      socket.off('container-updated');
      socket.off('container-removed');
    };
  }, [selectedId]);

  const selectedContainer = containers.find(c => c.id === selectedId);

  return (
    <div className="w-screen h-screen flex bg-neutral-950 overflow-hidden font-sans">
      {/* Background Noise Texture */}
      <div className="absolute inset-0 z-0 pointer-events-none opacity-[0.03]" style={{ backgroundImage: "url('data:image/svg+xml,%3Csvg viewBox=%220 0 200 200%22 xmlns=%22http://www.w3.org/2000/svg%22%3E%3Cfilter id=%22noiseFilter%22%3E%3CfeTurbulence type=%22fractalNoise%22 baseFrequency=%220.65%22 numOctaves=%223%22 stitchTiles=%22stitch%22/%3E%3C/filter%3E%3Crect width=%22100%25%22 height=%22100%25%22 filter=%22url(%23noiseFilter)%22/%3E%3C/svg%3E')" }}></div>
      
      <div className="relative z-10 flex w-full h-full">
        {/* Main Library Area */}
        <LibraryView 
          containers={containers} 
          onSelectContainer={c => setSelectedId(c.id)} 
          onOpenGallery={c => setGalleryOpenId(c.id)}
          selectedId={selectedId} 
        />

        {/* Properties Side Panel Placeholder */}
        <AnimatePresence>
          {selectedContainer && (
            <>
              {/* Drag Handle */}
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="w-1.5 cursor-col-resize bg-transparent hover:bg-blue-500/50 active:bg-blue-500 z-30 transition-colors"
                onMouseDown={() => setIsDragging(true)}
                title="Drag to resize panel"
              />
              <motion.div
                initial={{ x: panelWidth, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                exit={{ x: panelWidth, opacity: 0 }}
                transition={{ type: 'spring', damping: 25, stiffness: 200 }}
                style={{ width: `${panelWidth}px` }}
                className="bg-neutral-900 border-l border-neutral-800 shadow-2xl z-20 flex flex-col shrink-0"
              >
                <PropertiesPanel 
                    container={selectedContainer} 
                    onClose={() => setSelectedId(null)} 
                    onOpenGallery={() => setGalleryOpenId(selectedContainer.id)} 
                    onRenamed={(newId) => setSelectedId(newId)}
                />
              </motion.div>
            </>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {galleryOpenId && (
            <GalleryView 
              container={containers.find(c => c.id === galleryOpenId)!} 
              onClose={() => setGalleryOpenId(null)} 
            />
          )}
        </AnimatePresence>
      </div>

      {/* Global Status Pill */}
      <div className="absolute bottom-4 left-4 z-50 flex items-center gap-2 bg-neutral-900/80 backdrop-blur-md px-3 py-1.5 rounded-full border border-neutral-800">
        <div className={`w-2 h-2 rounded-full ${connected ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.8)]' : 'bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.8)]'}`} />
        <span className="text-xs font-medium text-neutral-300">
          {connected ? 'Live Sync Active' : 'Connecting...'}
        </span>
      </div>
    </div>
  )
}

export default App;
