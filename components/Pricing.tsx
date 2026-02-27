import React from 'react';
import { Check, Sparkles, Zap, Shield, Crown, Clock, Calendar } from 'lucide-react';
import Button from './Button';
import { User } from '../types';

interface PricingProps {
  onCheckout: () => void;
  user: User | null;
  hasPendingRequest: boolean;
}

const Pricing: React.FC<PricingProps> = ({ onCheckout, user, hasPendingRequest }) => {
  
  if (hasPendingRequest) {
      return (
        <div className="w-full max-w-2xl mx-auto px-4 py-20 text-center animate-[fadeIn_0.5s_ease-out]">
            <div className="w-24 h-24 bg-yellow-500/10 rounded-full flex items-center justify-center mx-auto mb-6 text-yellow-500 shadow-[0_0_30px_rgba(234,179,8,0.2)]">
                <Clock size={48} className="animate-pulse" />
            </div>
            <h2 className="text-3xl font-bold text-white mb-4">Payment Verification in Progress</h2>
            <p className="text-slate-400 text-lg mb-8">
                We have received your payment request. Please allow 5-30 minutes for our team to verify the transaction. 
                Your account will be automatically upgraded to Pro once confirmed.
            </p>
            <div className="p-4 bg-slate-900/50 border border-slate-800 rounded-xl text-sm text-slate-500 mb-8">
                Status: <span className="text-yellow-500 font-bold uppercase">Pending Review</span>
            </div>
            <div className="flex flex-col gap-4 items-center">
                <button 
                    onClick={() => window.location.reload()}
                    className="px-8 py-3 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-500 transition-all shadow-lg shadow-indigo-600/20 flex items-center gap-2"
                >
                    <Zap size={18} />
                    Refresh Status Now
                </button>
                <p className="text-xs text-slate-600">
                    If you just made a payment, please wait a few minutes for manual verification.
                </p>
            </div>
        </div>
      );
  }

  if (user?.role === 'pro') {
      return (
        <div className="w-full max-w-3xl mx-auto px-4 py-20 animate-[fadeIn_0.5s_ease-out]">
            <div className="bg-slate-900/80 border border-indigo-500/50 rounded-3xl p-8 md:p-12 relative overflow-hidden shadow-2xl shadow-indigo-500/10">
                <div className="absolute top-0 right-0 p-4 opacity-10">
                    <Crown size={200} />
                </div>
                
                <div className="relative z-10">
                    <div className="flex items-center gap-3 mb-6">
                        <div className="p-3 bg-gradient-to-r from-indigo-500 to-purple-500 rounded-xl text-white shadow-lg">
                            <Crown size={32} />
                        </div>
                        <div>
                            <h2 className="text-2xl font-bold text-white">Pro Subscription Active</h2>
                            <p className="text-indigo-400 text-sm font-medium">Thank you for being a Pro member!</p>
                        </div>
                    </div>

                    <div className="grid md:grid-cols-2 gap-8 mb-8">
                        <div className="bg-slate-950/50 p-6 rounded-2xl border border-slate-800">
                            <p className="text-slate-500 text-xs uppercase font-bold mb-2">Plan Details</p>
                            <p className="text-white font-medium text-lg">Pro Creator</p>
                            <p className="text-slate-400 text-sm mt-1">Unlimited Generations</p>
                        </div>
                        <div className="bg-slate-950/50 p-6 rounded-2xl border border-slate-800">
                            <p className="text-slate-500 text-xs uppercase font-bold mb-2">Subscription Period</p>
                            <div className="space-y-2">
                                <div className="flex items-center gap-2 text-white font-medium text-sm">
                                    <Calendar size={14} className="text-indigo-400" />
                                    Started: {user.subscriptionStartedAt ? new Date(user.subscriptionStartedAt).toLocaleDateString() : new Date(user.createdAt).toLocaleDateString()}
                                </div>
                                <div className="flex items-center gap-2 text-white font-medium text-sm">
                                    <Clock size={14} className="text-amber-400" />
                                    Expires: {user.subscriptionExpiresAt ? new Date(user.subscriptionExpiresAt).toLocaleDateString() : 'N/A'}
                                </div>
                            </div>
                            <p className="text-slate-400 text-xs mt-3">
                                {user.subscriptionExpiresAt 
                                    ? `${Math.ceil((new Date(user.subscriptionExpiresAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24))} days remaining`
                                    : 'Monthly Subscription'
                                }
                            </p>
                        </div>
                    </div>

                    <div className="space-y-3">
                        <h3 className="text-white font-medium mb-4">Your Pro Benefits</h3>
                        <div className="grid md:grid-cols-2 gap-3">
                            <Feature text="Ultra-Realistic 8K Output" highlighted />
                            <Feature text="Unlimited Generations" highlighted />
                            <Feature text="Priority Support" highlighted />
                            <Feature text="No Watermarks" highlighted />
                        </div>
                    </div>
                </div>
            </div>
        </div>
      );
  }

  return (
    <div className="w-full max-w-7xl mx-auto px-4 py-12 animate-[fadeIn_0.5s_ease-out]">
      <div className="text-center mb-16 space-y-4">
        <h2 className="text-3xl md:text-5xl font-bold text-white">
          Simple, Transparent <span className="text-indigo-500">Pricing</span>
        </h2>
        <p className="text-slate-400 max-w-2xl mx-auto text-lg">
          Start generating viral thumbnails for free, or upgrade for professional API access and ultra-realistic output.
        </p>
      </div>

      <div className="grid md:grid-cols-2 gap-8 max-w-5xl mx-auto">
        {/* Free Plan */}
        <div className="bg-slate-900/50 border border-slate-800 rounded-3xl p-8 flex flex-col hover:border-slate-700 transition-all duration-300">
          <div className="mb-8">
            <h3 className="text-xl font-medium text-slate-300 mb-2">Starter</h3>
            <div className="flex items-baseline gap-1">
              <span className="text-4xl font-bold text-white">$0</span>
              <span className="text-slate-500">/month</span>
            </div>
            <p className="text-slate-400 mt-4 text-sm">Perfect for new creators just starting their journey.</p>
          </div>

          <div className="flex-1 space-y-4 mb-8">
            <Feature text="Standard Quality Thumbnails" />
            <Feature text="3 Daily Generations" />
            <Feature text="Basic Styles (Vlog, Gaming)" />
            <Feature text="Standard Support" />
            <Feature text="Community Access" />
          </div>

          <Button variant="secondary" className="w-full">
            Get Started Free
          </Button>
        </div>

        {/* Pro Plan */}
        <div className="relative bg-slate-900/80 border border-indigo-500/50 rounded-3xl p-8 flex flex-col shadow-2xl shadow-indigo-500/10 scale-105 z-10">
          <div className="absolute -top-4 left-1/2 -translate-x-1/2 bg-gradient-to-r from-indigo-500 to-purple-500 text-white px-4 py-1 rounded-full text-xs font-bold uppercase tracking-wide flex items-center gap-1">
            <Crown size={12} />
            Most Popular
          </div>
          
          <div className="mb-8">
            <h3 className="text-xl font-medium text-indigo-400 mb-2 flex items-center gap-2">
              Pro Creator <Sparkles size={16} />
            </h3>
            <div className="flex items-baseline gap-1">
              <span className="text-4xl font-bold text-white">$10</span>
              <span className="text-slate-500">/month</span>
            </div>
            <p className="text-slate-400 mt-4 text-sm">For professional YouTubers who need viral results.</p>
          </div>

          <div className="flex-1 space-y-4 mb-8">
            <Feature text="Ultra-Realistic 8K Output" highlighted />
            <Feature text="Unlimited Generations" highlighted />
            <Feature text="Full API Access" highlighted />
            <Feature text="All Premium Styles" />
            <Feature text="No Watermarks" />
            <Feature text="Priority 24/7 Support" />
          </div>

          <Button variant="primary" className="w-full" onClick={() => {
              if (!user) {
                  alert("Please login or create an account first to upgrade.");
                  return;
              }
              onCheckout();
          }}>
            Upgrade to Pro
          </Button>
        </div>
      </div>

      <div className="mt-20 grid md:grid-cols-3 gap-8 text-center">
        <div className="p-6 rounded-2xl bg-slate-900/30 border border-slate-800/50">
          <div className="w-12 h-12 bg-indigo-500/10 rounded-xl flex items-center justify-center mx-auto mb-4 text-indigo-400">
            <Zap size={24} />
          </div>
          <h4 className="text-white font-semibold mb-2">Fast Generation</h4>
          <p className="text-sm text-slate-400">Get your thumbnails in seconds, not minutes.</p>
        </div>
        <div className="p-6 rounded-2xl bg-slate-900/30 border border-slate-800/50">
          <div className="w-12 h-12 bg-indigo-500/10 rounded-xl flex items-center justify-center mx-auto mb-4 text-indigo-400">
            <Shield size={24} />
          </div>
          <h4 className="text-white font-semibold mb-2">Commercial Rights</h4>
          <p className="text-sm text-slate-400">Own 100% of every thumbnail you generate.</p>
        </div>
        <div className="p-6 rounded-2xl bg-slate-900/30 border border-slate-800/50">
          <div className="w-12 h-12 bg-indigo-500/10 rounded-xl flex items-center justify-center mx-auto mb-4 text-indigo-400">
            <Crown size={24} />
          </div>
          <h4 className="text-white font-semibold mb-2">Viral Styles</h4>
          <p className="text-sm text-slate-400">Trained on the best performing videos on YouTube.</p>
        </div>
      </div>
    </div>
  );
};

const Feature = ({ text, highlighted = false }: { text: string; highlighted?: boolean }) => (
  <div className="flex items-center gap-3">
    <div className={`p-1 rounded-full ${highlighted ? 'bg-indigo-500/20 text-indigo-400' : 'bg-slate-800 text-slate-400'}`}>
      <Check size={14} />
    </div>
    <span className={`text-sm ${highlighted ? 'text-white font-medium' : 'text-slate-300'}`}>{text}</span>
  </div>
);

export default Pricing;