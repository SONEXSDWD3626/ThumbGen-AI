import React from 'react';
import { X, Server, Sparkles } from 'lucide-react';
import Button from './Button';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SettingsModal: React.FC<SettingsModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-[fadeIn_0.2s_ease-out]">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden animate-[scaleIn_0.3s_ease-out]">
        <div className="flex items-center justify-between p-6 border-b border-slate-800 bg-slate-950/50 sticky top-0 z-10">
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <Server className="text-indigo-500" size={20} />
            Settings
          </h2>
          <button 
            onClick={onClose}
            className="text-slate-400 hover:text-white transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        <div className="p-6 space-y-8">
          
          {/* Section: AI */}
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider flex items-center gap-2">
                <Server size={14} /> AI Generation System
            </h3>
            <div className="bg-slate-800/50 rounded-xl p-4 border border-slate-700 space-y-3">
                <p className="text-sm text-slate-300">
                    The app uses a professional multi-API generation system with automatic fallback.
                </p>
                <ul className="text-xs text-slate-400 space-y-2">
                    <li className="flex items-center gap-2">
                        <div className="w-1.5 h-1.5 bg-indigo-500 rounded-full" />
                        Primary: Google Gemini 2.5 Flash
                    </li>
                    <li className="flex items-center gap-2">
                        <div className="w-1.5 h-1.5 bg-indigo-500 rounded-full" />
                        Fallback 1: Hugging Face (SDXL)
                    </li>
                    <li className="flex items-center gap-2">
                        <div className="w-1.5 h-1.5 bg-indigo-500 rounded-full" />
                        Fallback 2: Replicate
                    </li>
                </ul>
                <p className="text-[10px] text-slate-500 italic">
                    All keys are stored securely on the server.
                </p>
                
                <div className="pt-2 flex flex-col gap-2">
                    <button 
                        onClick={async () => {
                            if ((window as any).aistudio?.openSelectKey) {
                                await (window as any).aistudio.openSelectKey();
                            } else {
                                alert("API Key selection is only available in the AI Studio preview environment.");
                            }
                        }}
                        className="text-xs font-bold text-indigo-400 hover:text-indigo-300 flex items-center gap-1"
                    >
                        <Server size={12} /> Update / Select API Key
                    </button>
                    
                    <button 
                        onClick={async (e) => {
                            const btn = e.currentTarget;
                            const originalText = btn.innerText;
                            btn.innerText = "Testing...";
                            btn.disabled = true;
                            try {
                                const res = await fetch('/api/test-key');
                                const data = await res.json();
                                if (data.status === 'ok') {
                                    alert("Success! " + data.message);
                                } else {
                                    alert("Error: " + (data.error || "Unknown error"));
                                }
                            } catch (err) {
                                alert("Failed to connect to server.");
                            } finally {
                                btn.innerText = originalText;
                                btn.disabled = false;
                            }
                        }}
                        className="text-xs font-bold text-emerald-400 hover:text-emerald-300 flex items-center gap-1 disabled:opacity-50"
                    >
                        <Sparkles size={12} /> Test Connection
                    </button>

                    <p className="text-[10px] text-slate-500 mt-1">
                        Note: Ensure your Google Cloud project has the "Generative Language API" enabled.
                    </p>
                </div>
            </div>
          </div>

          <Button 
            onClick={onClose} 
            className="w-full"
          >
            Close
          </Button>
        </div>
      </div>
    </div>
  );
};

export default SettingsModal;