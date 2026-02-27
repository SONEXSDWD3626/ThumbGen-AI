import React, { useState, useEffect } from 'react';
import { Mail, RefreshCw, Send, CheckCircle2, LogOut, Loader2, AlertCircle } from 'lucide-react';
import { auth } from '../lib/firebase';
import Button from './Button';
import { User } from '../types';

interface VerifyEmailProps {
  user: User;
  onLogout: () => void;
}

const VerifyEmail: React.FC<VerifyEmailProps> = ({ user, onLogout }) => {
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [isChecking, setIsChecking] = useState(false);

  // 🔄 Auto-Detect Verification
  useEffect(() => {
    const interval = setInterval(async () => {
      try {
        if (auth.currentUser) {
          // Force reload user data from Firebase server
          await auth.currentUser.reload();
          
          // If verified, reload the page to enter the app
          if (auth.currentUser.emailVerified) {
            window.location.reload();
          }
        }
      } catch (e) {
        console.log("Auto-check pending...");
      }
    }, 3000); // Check every 3 seconds

    return () => clearInterval(interval);
  }, []);

  const handleResend = async () => {
    if (!auth.currentUser) return;
    setSending(true);
    setError('');
    
    try {
      // Use standard email verification without custom URL
      // This is the most reliable method and avoids domain whitelist errors
      await auth.currentUser.sendEmailVerification();
      setSent(true);
      // Reset sent state after 30 seconds to allow resend
      setTimeout(() => setSent(false), 30000);
    } catch (err: any) {
      console.error("Resend Error:", err);
      if (err.code === 'auth/too-many-requests') {
        setError('Too many requests. Please wait 2 minutes before trying again.');
      } else if (err.code === 'auth/network-request-failed') {
        setError('Network error. Check your connection.');
      } else {
        setError(`Failed to send: ${err.message}`);
      }
    } finally {
      setSending(false);
    }
  };

  const handleManualCheck = async () => {
    setIsChecking(true);
    setError('');
    try {
        if (auth.currentUser) {
            await auth.currentUser.reload();
            if (auth.currentUser.emailVerified) {
                window.location.reload();
            } else {
                setError("Email not verified yet. It may take a few minutes to arrive.");
            }
        }
    } catch (e) {
        setError("Network error. Please try again.");
    } finally {
        setIsChecking(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center shadow-2xl relative overflow-hidden">
        {/* Background Glow */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-32 h-32 bg-indigo-500/20 rounded-full blur-3xl"></div>

        <div className="relative z-10">
          <div className="w-20 h-20 bg-indigo-500/10 rounded-full flex items-center justify-center mx-auto mb-6 ring-1 ring-indigo-500/30">
            <Mail size={40} className="text-indigo-400" />
          </div>

          <h2 className="text-2xl font-bold text-white mb-2">Check your inbox</h2>
          <p className="text-slate-400 text-sm mb-6">
            We've sent a verification link to <span className="text-white font-medium">{user.email}</span>. 
            Click the link in the email to activate your account.
          </p>
          
          <div className="bg-yellow-900/20 border border-yellow-700/30 rounded-lg p-4 mb-6 text-sm text-yellow-200 text-left">
             <div className="flex gap-3">
                 <AlertCircle size={20} className="shrink-0 mt-0.5" />
                 <div className="flex flex-col gap-1">
                     <span className="font-bold">Email not arriving?</span>
                     <ul className="list-disc list-inside opacity-90 text-xs space-y-1">
                        <li>Check your <strong>Spam</strong> or <strong>Junk</strong> folder.</li>
                        <li>Wait 2-3 minutes, email delivery can be slow.</li>
                        <li>Ensure you didn't make a typo in the email address.</li>
                     </ul>
                 </div>
             </div>
          </div>

          <div className="flex flex-col items-center gap-2 mb-6 text-xs text-slate-500 animate-pulse">
             <Loader2 size={16} className="animate-spin" />
             Listening for verification...
          </div>

          <div className="space-y-3">
             <Button 
                onClick={handleManualCheck}
                variant="primary" 
                className="w-full"
                isLoading={isChecking}
                icon={<RefreshCw size={18} />}
             >
                I've Clicked the Link
             </Button>

             <Button 
                onClick={handleResend}
                variant="secondary" 
                className="w-full"
                isLoading={sending}
                disabled={sent}
                icon={sent ? <CheckCircle2 size={18} /> : <Send size={18} />}
             >
                {sent ? 'Email Sent! (Wait 30s)' : 'Resend Verification Email'}
             </Button>
          </div>

          {error && (
            <p className="mt-4 text-xs text-red-400 bg-red-950/30 p-2 rounded-lg border border-red-900/30">
                {error}
            </p>
          )}

          <div className="mt-8 pt-6 border-t border-slate-800">
             <button 
                onClick={onLogout}
                className="text-slate-500 hover:text-white text-xs flex items-center justify-center gap-2 w-full transition-colors"
             >
                <LogOut size={14} /> Incorrect email? Sign out
             </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default VerifyEmail;