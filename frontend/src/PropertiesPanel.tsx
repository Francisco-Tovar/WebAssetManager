import React, { useState, useEffect } from 'react';
import { Container } from './types';
import { X, Save, Maximize2, FolderOpen } from 'lucide-react';

interface Props {
  container: Container;
  onClose: () => void;
  onOpenGallery: () => void;
  onRenamed: (newId: string) => void;
}

export function PropertiesPanel({ container, onClose, onOpenGallery, onRenamed }: Props) {
  const [theme, setTheme] = useState(container.metadata.Theme || '');
  const [tags, setTags] = useState(container.metadata.UserTags || []);
  const [tagInput, setTagInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [previewImages, setPreviewImages] = useState<string[]>([]);

  const [isRenaming, setIsRenaming] = useState(false);
  const [renameInput, setRenameInput] = useState(container.name);

  useEffect(() => {
    setTheme(container.metadata.Theme || '');
    setTags(container.metadata.UserTags || []);
    setRenameInput(container.name);

    if (container.metadata.InferredType === '2D Asset') {
      fetch(`http://localhost:3001/api/containers/${encodeURIComponent(container.id)}/images?limit=50`)
        .then(res => res.json())
        .then(data => setPreviewImages(data.images || []))
        .catch(console.error);
    } else {
      setPreviewImages([]);
    }
  }, [container]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await fetch(`http://localhost:3001/api/containers/${encodeURIComponent(container.id)}/metadata`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ Theme: theme, UserTags: tags })
      });
    } catch (e) {
      console.error(e);
    } finally {
      setSaving(false);
    }
  };

  const submitRename = async () => {
    if (!renameInput.trim() || renameInput === container.name) {
      setIsRenaming(false);
      return;
    }
    
    setSaving(true);
    try {
      const res = await fetch(`http://localhost:3001/api/containers/${encodeURIComponent(container.id)}/rename`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ newName: renameInput.trim() })
      });
      const data = await res.json();
      if (data.success && data.newPath) {
        // Calculate new base64 ID exactly as backend does
        const newId = btoa(data.newPath);
        onRenamed(newId);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setSaving(false);
      setIsRenaming(false);
    }
  };

  const handleOpenExplorer = async () => {
    try {
      await fetch(`http://localhost:3001/api/containers/${encodeURIComponent(container.id)}/explore`, {
        method: 'POST'
      });
    } catch (e) {
      console.error('Failed to open explorer:', e);
    }
  };

  const addTag = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && tagInput.trim()) {
      if (!tags.includes(tagInput.trim())) {
        setTags([...tags, tagInput.trim()]);
      }
      setTagInput('');
    }
  };

  const removeTag = (t: string) => {
    setTags(tags.filter(tag => tag !== t));
  };

  const is2DAsset = container.metadata.InferredType === '2D Asset';

  return (
    <div className="h-full flex flex-col bg-neutral-900 border-l border-neutral-800 shadow-2xl overflow-y-auto">
      <div className="p-4 border-b border-neutral-800 flex items-start justify-between bg-neutral-900/50 sticky top-0 z-10 backdrop-blur-md">
        <div className="flex-1 min-w-0 pr-4">
          {isRenaming ? (
            <input 
              autoFocus
              className="w-full bg-neutral-950/80 border border-blue-500 rounded px-2 py-1 text-sm text-white focus:outline-none"
              value={renameInput}
              onChange={e => setRenameInput(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && submitRename()}
              onBlur={submitRename}
            />
          ) : (
            <h3 
              className="font-bold text-lg text-neutral-100 truncate cursor-pointer hover:text-blue-400 transition-colors" 
              title="Click to rename"
              onClick={() => setIsRenaming(true)}
            >
              {container.name}
            </h3>
          )}
          <p className="text-xs text-neutral-400 mt-1">{container.metadata.InferredType}</p>
        </div>
        <button onClick={onClose} className="p-1 hover:bg-neutral-800 rounded-lg text-neutral-400 hover:text-white transition-colors shrink-0">
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="p-6 flex-1 flex flex-col gap-6">
        {/* Metadata Controls */}
        <div className="space-y-4">
          <div className="space-y-2">
            <label className="text-sm font-medium text-neutral-400">Theme Category</label>
            <input 
              type="text" 
              value={theme}
              onChange={e => setTheme(e.target.value)}
              className="w-full bg-neutral-950/50 border border-neutral-800 rounded-lg px-4 py-2 text-sm focus:outline-none focus:border-blue-500/50 transition-colors"
              placeholder="e.g. Fantasy, Sci-Fi..."
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-neutral-400">User Tags</label>
            <div className="bg-neutral-950/50 border border-neutral-800 rounded-lg p-2 flex flex-wrap gap-2">
              {tags.map(t => (
                <span key={t} className="flex items-center gap-1 bg-indigo-500/10 text-indigo-300 border border-indigo-500/20 px-2 py-1 rounded-md text-xs">
                  {t}
                  <button onClick={() => removeTag(t)} className="text-indigo-400 hover:text-indigo-200 ml-1">
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
              <input 
                type="text"
                value={tagInput}
                onChange={e => setTagInput(e.target.value)}
                onKeyDown={addTag}
                placeholder={tags.length === 0 ? "Add tags (press Enter)..." : ""}
                className="flex-1 bg-transparent border-none text-sm min-w-[120px] outline-none text-neutral-200 placeholder-neutral-600"
              />
            </div>
          </div>

          <div className="flex gap-2">
            <button 
              onClick={handleOpenExplorer}
              className="flex-1 flex items-center justify-center gap-2 bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 text-neutral-200 py-2 rounded-lg text-sm font-medium transition-colors"
              title="Open location in Windows Explorer"
            >
              <FolderOpen className="w-4 h-4" />
              Open Folder
            </button>
            <button 
              onClick={handleSave}
              disabled={saving}
              className="flex-1 flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-500 text-white py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </div>

        {/* Inline Preview */}
        {is2DAsset && (
          <div className="mt-4 border-t border-neutral-800 pt-6">
            <div className="flex items-center justify-between mb-4">
              <h4 className="text-sm font-medium text-neutral-400">Preview Gallery</h4>
              <button 
                onClick={onOpenGallery}
                className="text-xs flex items-center gap-1 text-blue-400 hover:text-blue-300 bg-blue-500/10 px-2 py-1 rounded-md"
              >
                <Maximize2 className="w-3 h-3" /> Fullscreen
              </button>
            </div>
            
            <div className="grid grid-cols-[repeat(auto-fill,minmax(80px,1fr))] gap-2">
              {previewImages.slice(0, 11).map((img, i) => (
                <div key={i} className="aspect-square bg-neutral-950 rounded-lg overflow-hidden border border-neutral-800 relative group">
                  <img 
                    src={`http://localhost:3001/api/containers/${encodeURIComponent(container.id)}/thumbnail?path=${encodeURIComponent(img)}`}
                    alt="preview"
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                    loading="lazy"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end p-2">
                    <span className="text-[10px] text-white truncate w-full">{img}</span>
                  </div>
                </div>
              ))}
              {previewImages.length > 11 && (
                <div 
                  onClick={onOpenGallery}
                  className="aspect-square bg-neutral-950 rounded-lg border border-neutral-800 flex flex-col items-center justify-center cursor-pointer hover:bg-neutral-800 transition-colors"
                >
                  <span className="text-lg font-bold text-neutral-400">+{previewImages.length - 11}</span>
                  <span className="text-[10px] text-neutral-500 font-medium">More Items</span>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
