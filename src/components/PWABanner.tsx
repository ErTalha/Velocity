import React from 'react';
import { RefreshCw, WifiOff, X, Share } from 'lucide-react';

export const OfflineBadge: React.FC<{ offline: boolean }> = ({ offline }) => {
  if (!offline) return null;
  return (
    <div className="fixed top-2 left-1/2 -translate-x-1/2 z-50 pointer-events-none flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-950/90 border border-amber-400/50 text-amber-200 text-[10px] font-bold uppercase tracking-wider shadow-lg">
      <WifiOff className="w-3 h-3" />
      Offline Mode — Playing Locally
    </div>
  );
};

export const UpdateBanner: React.FC<{ visible: boolean; onUpdate: () => void; onDismiss: () => void }> = ({
  visible,
  onUpdate,
  onDismiss
}) => {
  if (!visible) return null;
  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 glass-panel rounded-2xl px-4 py-2.5 flex items-center gap-3 max-w-sm">
      <RefreshCw className="w-4 h-4 text-vel-cyan shrink-0" />
      <div className="text-xs">
        <div className="font-bold text-white">Update Ready</div>
        <div className="text-[10px] text-slate-400">Your saved progress stays intact.</div>
      </div>
      <button onClick={onUpdate} className="accent-btn px-3 py-1.5 rounded-xl text-[11px] font-black shrink-0">
        Update
      </button>
      <button onClick={onDismiss} className="text-slate-400 hover:text-white p-1">
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};

export const IosInstallModal: React.FC<{ visible: boolean; onClose: () => void }> = ({ visible, onClose }) => {
  if (!visible) return null;
  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="glass-panel rounded-3xl w-full max-w-sm p-5 space-y-3 text-center">
        <Share className="w-7 h-7 text-vel-cyan mx-auto" />
        <h3 className="font-black text-base uppercase">Install on iPhone / iPad</h3>
        <p className="text-xs text-slate-300 leading-relaxed">
          Tap the <strong>Share</strong> button in Safari, then choose <strong>Add to Home Screen</strong> to install VELOCITY as a full-screen offline game.
        </p>
        <button onClick={onClose} className="accent-btn w-full rounded-xl py-2.5 text-xs font-black">
          Got It
        </button>
      </div>
    </div>
  );
};
