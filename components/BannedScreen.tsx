import React from 'react';
import { ShieldBan, Lock } from 'lucide-react';

interface BannedScreenProps {
  reason: string;
  expiresAt: number | null;
  ip: string;
}

const BannedScreen: React.FC<BannedScreenProps> = ({ reason, expiresAt, ip }) => {
  const isPermanent = expiresAt === null;
  const dateStr = expiresAt ? new Date(expiresAt).toLocaleString() : 'Never';

  return (
    <div className="min-h-screen bg-black text-red-600 font-mono flex flex-col items-center justify-center p-4 text-center z-[9999] relative">
      <div className="border-4 border-red-600 p-8 md:p-12 rounded-xl bg-red-950/20 max-w-2xl w-full shadow-[0_0_50px_rgba(220,38,38,0.5)] animate-pulse">
        <ShieldBan size={80} className="mx-auto mb-6" />
        
        <h1 className="text-4xl md:text-6xl font-bold mb-4 tracking-tighter">ACCESS DENIED</h1>
        <h2 className="text-xl md:text-2xl text-white mb-8">YOUR IP ADDRESS HAS BEEN BANNED</h2>
        
        <div className="bg-black/50 border border-red-900/50 p-6 rounded-lg text-left space-y-3 mb-8">
            <div className="flex justify-between border-b border-red-900/30 pb-2">
                <span className="text-gray-400">Client IP:</span>
                <span className="text-white font-bold">{ip}</span>
            </div>
            <div className="flex justify-between border-b border-red-900/30 pb-2">
                <span className="text-gray-400">Reason:</span>
                <span className="text-white">{reason || "Suspicious Activity"}</span>
            </div>
            <div className="flex justify-between">
                <span className="text-gray-400">Ban Expires:</span>
                <span className="text-white font-bold">{isPermanent ? "PERMANENT" : dateStr}</span>
            </div>
        </div>

        <p className="text-xs text-red-800">
            Error Code: 403_FORBIDDEN_IP_BLOCK
            <br />
            Reference ID: {Math.random().toString(36).substring(7).toUpperCase()}
        </p>
      </div>
      <div className="mt-8 text-gray-600 text-xs">
         ThumbGen AI Security System v2.4.0
      </div>
    </div>
  );
};

export default BannedScreen;