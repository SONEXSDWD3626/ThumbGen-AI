import React from 'react';
import { Sparkles, Video, CreditCard, Home, Settings, LogIn, User as UserIcon, LogOut } from 'lucide-react';
import { User } from '../types';
import { auth } from '../lib/firebase';

interface HeaderProps {
  currentView: 'home' | 'pricing';
  user: User | null;
  hasPendingRequest: boolean;
  onNavigate: (view: 'home' | 'pricing') => void;
  onOpenSettings: () => void;
  onOpenAuth: () => void;
  onLogout: () => void;
}

const Header: React.FC<HeaderProps> = ({ currentView, user, hasPendingRequest, onNavigate, onOpenSettings, onOpenAuth, onLogout }) => {
  const handleLogout = async () => {
    try {
        await auth.signOut();
        onLogout();
    } catch (error) {
        console.error("Logout failed", error);
    }
  };

  const pricingLabel = (user?.role === 'pro' || hasPendingRequest) ? 'My Subscription' : 'Pricing';

  return (
    <header className="w-full py-6 px-4 border-b border-slate-800 bg-slate-900/50 backdrop-blur-md sticky top-0 z-50">
      <div className="max-w-7xl mx-auto flex items-center justify-between">
        <div 
          className="flex items-center gap-2 cursor-pointer group"
          onClick={() => onNavigate('home')}
        >
          <div className="p-2 bg-gradient-to-tr from-indigo-500 to-purple-600 rounded-lg group-hover:scale-105 transition-transform">
            <Video className="text-white" size={24} />
          </div>
          <div>
            <h1 className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-white to-slate-400">
              ThumbGen AI
            </h1>
            <p className="text-xs text-slate-400">Viral Thumbnails in Seconds</p>
          </div>
        </div>
        
        <div className="flex items-center gap-2 md:gap-4">
          <nav className="hidden md:flex items-center bg-slate-800/50 p-1 rounded-xl border border-slate-700/50">
            <button
              onClick={() => onNavigate('home')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all flex items-center gap-2 ${
                currentView === 'home' 
                  ? 'bg-indigo-500/20 text-indigo-300 shadow-sm' 
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Home size={16} />
              <span>Generator</span>
            </button>
            <button
              onClick={() => onNavigate('pricing')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all flex items-center gap-2 ${
                currentView === 'pricing' 
                  ? 'bg-indigo-500/20 text-indigo-300 shadow-sm' 
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <CreditCard size={16} />
              <span>{pricingLabel}</span>
            </button>
          </nav>

          <button
            onClick={onOpenSettings}
            className="p-2.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition-colors border border-transparent hover:border-slate-700"
            title="API Settings"
          >
            <Settings size={20} />
          </button>

          <div className="h-8 w-px bg-slate-800 hidden md:block"></div>

          {user ? (
            <div className="flex items-center gap-3">
               <div className="hidden md:flex flex-col items-end">
                  <span className="text-sm font-medium text-white">{user.name}</span>
                  <div className="flex flex-col items-end gap-0.5">
                    <span className={`text-[10px] uppercase font-bold px-1.5 py-0.5 rounded ${
                      user.role === 'admin' ? 'text-red-400 bg-red-500/10' : 
                      user.role === 'pro' ? 'text-amber-400 bg-amber-500/10' : 
                      'text-indigo-400 bg-indigo-500/10'
                    }`}>
                      {user.role === 'admin' ? 'Admin' : user.role === 'pro' ? 'Pro' : 'Free'}
                    </span>
                    {user.role === 'pro' && user.subscriptionExpiresAt && (
                      <div className="text-[9px] text-slate-500 flex flex-col items-end leading-tight">
                        <span>Started: {new Date(user.subscriptionStartedAt || user.createdAt).toLocaleDateString()}</span>
                        <span className="text-amber-500/80">Expires: {new Date(user.subscriptionExpiresAt).toLocaleDateString()}</span>
                      </div>
                    )}
                  </div>
               </div>
               <button 
                onClick={handleLogout}
                className="p-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl transition-colors"
                title="Log Out"
               >
                 <LogOut size={18} />
               </button>
            </div>
          ) : (
            <button
              onClick={onOpenAuth}
              className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-medium transition-all shadow-lg shadow-indigo-500/20"
            >
              <LogIn size={16} />
              <span className="hidden sm:inline">Sign In</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
};

export default Header;