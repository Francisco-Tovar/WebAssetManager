import { useState, useMemo, useEffect } from 'react';
import { Container } from './types';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, Filter, Image as ImageIcon, Music, Box, HelpCircle, Settings, LayoutGrid, List, EyeOff, Eye, ArrowDown, ArrowUp, Sun, Moon, Tag } from 'lucide-react';
import { SettingsModal } from './SettingsModal';
import { useTheme } from './ThemeContext';

type ViewMode = 'grid' | 'list';

interface Props {
  containers: Container[];
  onSelectContainer: (c: Container) => void;
  onOpenGallery: (c: Container) => void;
  selectedId: string | null;
}

export function LibraryView({ containers, onSelectContainer, onOpenGallery, selectedId }: Props) {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('All');
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [showHidden, setShowHidden] = useState(false);
  const [showTags, setShowTags] = useState(true);
  const [sortBy, setSortBy] = useState<'name' | 'date' | 'size'>('name');
  const [sortDesc, setSortDesc] = useState(false);
  const { theme, toggleTheme } = useTheme();

  const filtered = useMemo(() => {
    const result = containers.filter(c => {
      // If hiding is off and item is hidden, filter it out
      if (!showHidden && c.metadata.Hidden) return false;

      const matchSearch = c.name.toLowerCase().includes(search.toLowerCase()) ||
        c.metadata.Theme.toLowerCase().includes(search.toLowerCase());
      const matchType = typeFilter === 'All' || c.metadata.InferredType === typeFilter;
      return matchSearch && matchType;
    });

    return result.sort((a, b) => {
      let diff = 0;
      if (sortBy === 'name') {
        diff = a.name.localeCompare(b.name);
      } else if (sortBy === 'date') {
        diff = new Date(a.metadata.LastScannedDate).getTime() - new Date(b.metadata.LastScannedDate).getTime();
      } else if (sortBy === 'size') {
        diff = (a.metadata.SizeInBytes || 0) - (b.metadata.SizeInBytes || 0);
      }
      return sortDesc ? -diff : diff;
    });
  }, [containers, search, typeFilter, showHidden, sortBy, sortDesc]);

  return (
    <div className="flex-1 flex flex-col h-full bg-neutral-900/40 backdrop-blur-md border-r border-neutral-800/50">
      {/* Header / Filters */}
      <div className="p-6 border-b border-neutral-800/50 flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold tracking-tight">Game Assets Library</h2>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowHidden(!showHidden)}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors border ${showHidden
                  ? 'bg-blue-500/10 text-blue-400 border-blue-500/30'
                  : 'bg-neutral-800/50 text-neutral-400 border-transparent hover:border-neutral-700 hover:text-neutral-200'
                }`}
            >
              <EyeOff className="w-4 h-4" />
              {showHidden ? 'Showing Hidden' : 'Hidden Off'}
            </button>
            <button
              onClick={() => setShowTags(!showTags)}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors border ${!showTags
                  ? 'bg-neutral-800/80 text-neutral-400 border-neutral-700'
                  : 'bg-indigo-500/10 text-indigo-400 border-indigo-500/30'
                }`}
              title="Toggle Asset Type Badges"
            >
              <Tag className="w-4 h-4" />
              {showTags ? 'Labels On' : 'Labels Off'}
            </button>
            <button 
              onClick={toggleTheme}
              className="p-2 bg-neutral-800/50 hover:bg-neutral-800 rounded-lg text-neutral-400 hover:text-amber-400 transition-colors border border-transparent hover:border-neutral-700 focus:outline-none"
              title="Toggle Theme"
            >
              {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            </button>
            <button
              onClick={() => setIsSettingsOpen(true)}
              className="p-2 bg-neutral-800/50 hover:bg-neutral-800 rounded-lg text-neutral-400 hover:text-neutral-200 transition-colors border border-transparent hover:border-neutral-700 focus:outline-none"
              title="Settings"
            >
              <Settings className="w-5 h-5" />
            </button>
          </div>
        </div>
        <div className="flex gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-500" />
            <input
              type="text"
              placeholder="Search by name or theme..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full bg-neutral-950/50 border border-neutral-800 rounded-lg pl-10 pr-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all text-sm"
            />
          </div>
          <select
            className="bg-neutral-950/50 border border-neutral-800 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all text-sm cursor-pointer"
            value={typeFilter}
            onChange={e => setTypeFilter(e.target.value)}
          >
            <option value="All">All Types</option>
            <option value="2D Asset">2D Assets</option>
            <option value="3D Model">3D Models</option>
            <option value="Audio">Audio</option>
            <option value="Unknown">Unknown</option>
          </select>
          <div className="flex items-center gap-2">
            <select
              className="bg-neutral-950/50 border border-neutral-800 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all text-sm cursor-pointer"
              value={sortBy}
              onChange={e => setSortBy(e.target.value as any)}
            >
              <option value="name">Sort: Name</option>
              <option value="date">Sort: Date</option>
              <option value="size">Sort: Folder Weight</option>
            </select>
            <button
              onClick={() => setSortDesc(!sortDesc)}
              className="p-2 bg-neutral-950/50 border border-neutral-800 rounded-lg text-neutral-400 hover:text-neutral-200 transition-colors"
              title={sortDesc ? "Descending" : "Ascending"}
            >
              {sortDesc ? <ArrowDown className="w-4 h-4" /> : <ArrowUp className="w-4 h-4" />}
            </button>
          </div>
          <div className="flex items-center bg-neutral-950/50 border border-neutral-800 rounded-lg p-1">
            <button
              onClick={() => setViewMode('grid')}
              className={`p-1.5 rounded-md transition-colors ${viewMode === 'grid' ? 'bg-neutral-800 text-neutral-200' : 'text-neutral-500 hover:text-neutral-300'}`}
              title="Grid View"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`p-1.5 rounded-md transition-colors ${viewMode === 'list' ? 'bg-neutral-800 text-neutral-200' : 'text-neutral-500 hover:text-neutral-300'}`}
              title="List View"
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      <SettingsModal isOpen={isSettingsOpen} onClose={() => setIsSettingsOpen(false)} />

      {/* Main Content Area */}
      <div className="flex-1 overflow-y-auto p-6">
        <div className={viewMode === 'grid'
          ? "grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-6"
          : "flex flex-col gap-3"
        }>
          <AnimatePresence>
            {filtered.map(c => {
              const isSelected = selectedId === c.id;

              const toggleHidden = async (e: React.MouseEvent) => {
                e.stopPropagation();
                try {
                  await fetch(`http://localhost:3001/api/containers/${c.id}/metadata`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ Hidden: !c.metadata.Hidden })
                  });
                } catch (err) {
                  console.error(err);
                }
              };

              if (viewMode === 'grid') {
                return (
                  <motion.div
                    layout
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    transition={{ duration: 0.2 }}
                    key={c.id}
                    onClick={() => onSelectContainer(c)}
                    onDoubleClick={() => c.metadata.InferredType === '2D Asset' && onOpenGallery(c)}
                    className={`group cursor-pointer aspect-square rounded-2xl overflow-hidden relative border transition-all ${
                      isSelected 
                        ? 'border-blue-500/80 shadow-[0_0_20px_rgba(59,130,246,0.5)] ring-2 ring-blue-500/50 ring-offset-2 ring-offset-neutral-950' 
                        : 'border-neutral-800/50 hover:border-neutral-400 shadow-[0_8px_30px_rgba(255,255,255,0.15)] hover:shadow-[0_8px_30px_rgba(255,255,255,0.3)]'
                    }`}
                  >
                    {/* Background Preview Image if applicable */}
                    {(c.metadata.InferredType === '2D Asset' || c.metadata.InferredType === '3D Model') && (
                      <div className="absolute inset-0 z-0 opacity-60 group-hover:opacity-80 transition-opacity bg-neutral-900">
                        <PreviewBackground containerId={c.id} />
                      </div>
                    )}

                    {/* Dark gradient overlay so text remains readable */}
                    <div className="absolute inset-0 bg-gradient-to-b from-transparent via-neutral-950/40 to-neutral-950/90 z-0 pointer-events-none"></div>

                    <div className="relative z-10 w-full h-full flex flex-col p-4 justify-between">
                      <div className="flex items-start justify-between">
                        <button
                          onClick={toggleHidden}
                          className="p-1.5 rounded-lg bg-neutral-950/80 border border-neutral-700/50 text-neutral-400 hover:text-blue-400 backdrop-blur-md transition-colors"
                          title={c.metadata.Hidden ? "Unhide" : "Hide"}
                        >
                          {c.metadata.Hidden ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                        {showTags && <TypeBadge type={c.metadata.InferredType} />}
                      </div>

                      <div>
                        <h3 className="font-bold text-neutral-100 line-clamp-2 leading-tight drop-shadow-md mb-2" title={c.name}>{c.name}</h3>

                        <div className="flex gap-2 flex-wrap">
                          {c.metadata.Theme && (
                            <span className="text-[10px] px-2 py-0.5 rounded border border-neutral-600 bg-neutral-900/80 text-neutral-300 font-medium whitespace-nowrap backdrop-blur-sm">
                              {c.metadata.Theme}
                            </span>
                          )}
                          {c.metadata.UserTags.slice(0, 2).map(t => (
                            <span key={t} className="text-[10px] px-2 py-0.5 rounded border border-indigo-500/30 bg-indigo-500/20 text-indigo-200 font-medium whitespace-nowrap backdrop-blur-sm">
                              {t}
                            </span>
                          ))}
                          {c.metadata.UserTags.length > 2 && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded border border-neutral-700 bg-neutral-800/80 text-neutral-400 font-medium backdrop-blur-sm">
                              +{c.metadata.UserTags.length - 2}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </motion.div>
                );
              }

              // LIST VIEW
              return (
                <motion.div
                  layout
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  key={c.id}
                  onClick={() => onSelectContainer(c)}
                  onDoubleClick={() => c.metadata.InferredType === '2D Asset' && onOpenGallery(c)}
                  className={`group cursor-pointer rounded-xl p-3 border transition-all flex items-center gap-4 ${isSelected ? 'bg-blue-500/10 border-blue-500/50' : 'bg-neutral-950/30 border-neutral-800/50 hover:bg-neutral-800/40 hover:border-neutral-700'
                    }`}
                >
                  <button
                    onClick={toggleHidden}
                    className="p-2 rounded-lg bg-neutral-900 border border-neutral-800 shrink-0 text-neutral-400 hover:text-blue-400 transition-colors"
                    title={c.metadata.Hidden ? "Unhide" : "Hide"}
                  >
                    {c.metadata.Hidden ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>

                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-neutral-200 truncate" title={c.name}>{c.name}</h3>
                    <div className="flex gap-2 flex-wrap mt-1">
                      {c.metadata.Theme && (
                        <span className="text-xs text-neutral-400">{c.metadata.Theme}</span>
                      )}
                      {c.metadata.Theme && c.metadata.UserTags.length > 0 && <span className="text-neutral-700">•</span>}
                      {c.metadata.UserTags.slice(0, 4).map(t => (
                        <span key={t} className="text-xs text-indigo-400">{t}</span>
                      ))}
                    </div>
                  </div>

                  <div className="shrink-0 flex items-center gap-4">
                    <span className="text-xs text-neutral-500 whitespace-nowrap">
                      {new Date(c.metadata.LastScannedDate).toLocaleDateString()}
                    </span>
                    {showTags && <TypeBadge type={c.metadata.InferredType} />}
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>

          {filtered.length === 0 && (
            <div className="col-span-full flex flex-col items-center justify-center p-12 text-neutral-500">
              <Filter className="w-12 h-12 mb-4 opacity-20" />
              <p>No containers found matching your filters.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function TypeBadge({ type }: { type: string }) {
  const getIcon = () => {
    switch (type) {
      case '2D Asset': return <ImageIcon className="w-3 h-3 mr-1" />;
      case '3D Model': return <Box className="w-3 h-3 mr-1" />;
      case 'Audio': return <Music className="w-3 h-3 mr-1" />;
      default: return <HelpCircle className="w-3 h-3 mr-1" />;
    }
  };

  const getColor = () => {
    switch (type) {
      case '2D Asset': return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20';
      case '3D Model': return 'bg-amber-500/10 text-amber-400 border-amber-500/20';
      case 'Audio': return 'bg-purple-500/10 text-purple-400 border-purple-500/20';
      default: return 'bg-neutral-500/20 text-neutral-400 border-neutral-500/30 backdrop-blur-md';
    }
  };

  return (
    <span className={`flex items-center text-[10px] uppercase font-bold tracking-wider px-2 py-1 rounded-lg border shadow-sm ${getColor()}`}>
      {getIcon()}
      {type}
    </span>
  );
}

// Helper to load up to 4 background previews securely
function PreviewBackground({ containerId }: { containerId: string }) {
  const [bgImgs, setBgImgs] = useState<string[]>([]);

  // Fetch up to 4 images for a collage preview
  useEffect(() => {
    fetch(`http://localhost:3001/api/containers/${encodeURIComponent(containerId)}/images?limit=4`)
      .then(r => r.json())
      .then(d => {
        if (d.images && d.images.length > 0) {
          const fetchedUrls = d.images.map((img: string) => `http://localhost:3001/api/containers/${encodeURIComponent(containerId)}/thumbnail?path=${encodeURIComponent(img)}`);
          setBgImgs(fetchedUrls);
        }
      })
      .catch(() => { });
  }, [containerId]);

  if (bgImgs.length === 0) return null;

  if (bgImgs.length === 1) {
    return (
      <img
        src={bgImgs[0]}
        alt="Preview Background"
        className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700 ease-out"
        loading="lazy"
      />
    );
  }

  // If more than 1 image, render a 2x2 collage
  return (
    <div className="w-full h-full grid grid-cols-2 grid-rows-2 gap-[2px] bg-neutral-950">
      {bgImgs.map((imgUrl, idx) => (
        <div key={idx} className="w-full h-full overflow-hidden relative">
          <img
            src={imgUrl}
            alt={`Preview Background ${idx}`}
            className="absolute inset-0 w-full h-full object-cover group-hover:scale-110 transition-transform duration-700 ease-out"
            loading="lazy"
          />
        </div>
      ))}
    </div>
  );
}
