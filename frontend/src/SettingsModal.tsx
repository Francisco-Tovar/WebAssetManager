import { useState, useEffect } from 'react';
import { X, Save, Folder } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export function SettingsModal({ isOpen, onClose }: Props) {
  const [libraryPath, setLibraryPath] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setLoading(true);
      setError('');
      setSuccess(false);
      fetch('http://localhost:3001/api/config')
        .then(res => res.json())
        .then(data => {
          setLibraryPath(data.libraryPath || '');
          setLoading(false);
        })
        .catch(err => {
          console.error(err);
          setError('Failed to fetch config');
          setLoading(false);
        });
    }
  }, [isOpen]);

  const handleSave = async () => {
    setSaving(true);
    setError('');
    setSuccess(false);
    
    try {
      const res = await fetch('http://localhost:3001/api/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ libraryPath })
      });
      
      if (!res.ok) {
        const text = await res.text();
        throw new Error(text || 'Failed to update library path');
      }
      
      setSuccess(true);
      setTimeout(() => {
        setSuccess(false);
        onClose();
      }, 1500);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleBrowse = async () => {
    try {
      const res = await fetch('http://localhost:3001/api/config/browse');
      if (res.status === 200) {
        const data = await res.json();
        setLibraryPath(data.selectedPath);
      }
    } catch (err: any) {
      setError("Failed to open native folder browser");
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center">
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={onClose}
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className="relative bg-neutral-900 border border-neutral-800 shadow-2xl rounded-2xl w-full max-w-md p-6 overflow-hidden"
          >
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-bold flex items-center gap-2">
                <Folder className="w-5 h-5 text-blue-400" />
                Library Configuration
              </h2>
              <button 
                onClick={onClose}
                className="p-1 hover:bg-neutral-800 rounded-lg text-neutral-400 hover:text-white transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {loading ? (
              <div className="flex justify-center py-8">
                <div className="w-6 h-6 border-2 border-blue-500/20 border-t-blue-500 rounded-full animate-spin" />
              </div>
            ) : (
              <div className="space-y-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium text-neutral-400">
                    Root Library Path (Absolute Directory)
                  </label>
                  <div className="flex gap-2">
                    <input 
                      type="text" 
                      value={libraryPath}
                      onChange={e => setLibraryPath(e.target.value)}
                      placeholder="e.g. C:\Users\name\Documents\Library"
                      className="flex-1 bg-neutral-950/50 border border-neutral-800 rounded-lg px-4 py-2 text-sm focus:outline-none focus:border-blue-500/50 transition-colors"
                    />
                    <button 
                      onClick={handleBrowse}
                      className="whitespace-nowrap bg-neutral-800 hover:bg-neutral-700 text-neutral-200 px-4 py-2 rounded-lg text-sm font-medium border border-neutral-700 transition-colors"
                    >
                      Browse...
                    </button>
                  </div>
                  <p className="text-xs text-neutral-500 mt-1">
                    Changing this will immediately clear the library view and rescan the new directory.
                  </p>
                </div>

                {error && (
                  <div className="bg-red-500/10 border border-red-500/20 text-red-400 text-sm px-3 py-2 rounded-lg">
                    {error}
                  </div>
                )}

                {success && (
                  <div className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-sm px-3 py-2 rounded-lg">
                    Library path updated successfully! Rescanning...
                  </div>
                )}

                <button 
                  onClick={handleSave}
                  disabled={saving || !libraryPath.trim()}
                  className="w-full flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-500 text-white py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-50 mt-4"
                >
                  <Save className="w-4 h-4" />
                  {saving ? 'Saving & Scanning...' : 'Save Settings'}
                </button>
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
