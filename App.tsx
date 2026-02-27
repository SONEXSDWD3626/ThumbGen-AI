import React, { useState, useRef, ChangeEvent, useEffect } from 'react';
import { Upload, Wand2, Image as ImageIcon, X, Loader2, AlertTriangle, Settings, Crown, Lock, Sparkles } from 'lucide-react';
import Header from './components/Header';
import Button from './components/Button';
import Input from './components/Input';
import ThumbnailCard from './components/ThumbnailCard';
import Pricing from './components/Pricing';
import Checkout from './components/Checkout';
import AdminLogin from './components/AdminLogin';
import AdminDashboard from './components/AdminDashboard';
import SettingsModal from './components/SettingsModal';
import AuthModal from './components/AuthModal';
import FakeErrorPage from './components/FakeErrorPage';
import BannedScreen from './components/BannedScreen';
import VerifyEmail from './components/VerifyEmail';
import { generateThumbnails, enhancePrompt } from './services/gemini';
import { ThumbnailStyle, GenerationRequest, User, BanRecord } from './types';
import { auth, db, dbV9, isFirebaseConfigured } from './lib/firebase'; 
import { doc, onSnapshot, setDoc, getDoc, collection, query, where, limit, getDocs, updateDoc } from 'firebase/firestore';
import Support from './components/Support';

type ViewState = 'home' | 'pricing' | 'checkout' | 'admin-login' | 'admin-dashboard' | 'fake-error';

// 🔒 Styles that are exclusive to Pro users
const PRO_STYLES = [ThumbnailStyle.MR_BEAST, ThumbnailStyle.GAMING];
const DAILY_FREE_LIMIT = 5;

function App() {
  const [currentView, setCurrentView] = useState<ViewState>('home');
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isEmailVerified, setIsEmailVerified] = useState(false);
  
  const [isBanned, setIsBanned] = useState<BanRecord | null>(null);
  const [checkingSecurity, setCheckingSecurity] = useState(true);

  // Generator State
  const [title, setTitle] = useState('');
  const [prompt, setPrompt] = useState('');
  const [style, setStyle] = useState<ThumbnailStyle>(ThumbnailStyle.VLOG); // Default to a Free style
  const [loading, setLoading] = useState(false);
  const [enhancing, setEnhancing] = useState(false);
  const [results, setResults] = useState<string[]>([]);
  const [savedImages, setSavedImages] = useState<string[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dailyUsage, setDailyUsage] = useState(0);
  const [hasPendingRequest, setHasPendingRequest] = useState(false);
  
  // Image Upload
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [imageFile, setImageFile] = useState<{ base64: string, mimeType: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
      if (currentUser?.id) {
          const saved = localStorage.getItem(`saved_images_${currentUser.id}`);
          if (saved) {
              setSavedImages(JSON.parse(saved));
          } else {
              setSavedImages([]);
          }
      } else {
          setSavedImages([]);
      }
  }, [currentUser?.id]);

  const saveImage = (url: string) => {
      if (!currentUser?.id) return;
      const newSaved = [url, ...savedImages].slice(0, 5); // Reduced to 5 images to avoid quota issues
      setSavedImages(newSaved);
      try {
          localStorage.setItem(`saved_images_${currentUser.id}`, JSON.stringify(newSaved));
      } catch (e) {
          console.warn("History full: Quota exceeded");
      }
  };

  // 1. Listen for Firebase Auth Changes
  useEffect(() => {
    // 0. Check Firebase Config
    if (!isFirebaseConfigured()) {
        console.warn("Firebase API Key is missing in lib/firebase.ts");
    }

    const unsubscribeAuth = auth.onAuthStateChanged(async (firebaseUser) => {
      if (firebaseUser) {
        // Set initial user state from Auth, but preserve role if already known
        setCurrentUser(prev => {
            const existingRole = prev?.id === firebaseUser.uid ? prev.role : 'user';
            const existingStatus = prev?.id === firebaseUser.uid ? prev.subscriptionStatus : 'free';
            return {
                id: firebaseUser.uid,
                email: firebaseUser.email || '',
                name: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'User',
                role: existingRole,
                subscriptionStatus: existingStatus,
                createdAt: firebaseUser.metadata.creationTime || new Date().toISOString()
            };
        });
        setIsEmailVerified(firebaseUser.emailVerified);
        setIsAuthOpen(false);
      } else {
        setCurrentUser(null);
        setIsEmailVerified(false);
        setHasPendingRequest(false);
      }
    });

    return () => unsubscribeAuth();
  }, []);

  // 2. Listen for User Profile Changes
  useEffect(() => {
    if (!currentUser?.id) return;

    const userRef = doc(dbV9, 'users', currentUser.id);
    
    // Ensure user document exists
    getDoc(userRef).then(snap => {
        if (!snap.exists()) {
            setDoc(userRef, {
                email: currentUser.email,
                name: currentUser.name,
                role: 'user',
                subscriptionStatus: 'free',
                createdAt: new Date().toISOString()
            }, { merge: true });
        }
    }).catch(err => {
        console.warn("User doc fetch error:", err);
    });

    const unsubscribeProfile = onSnapshot(userRef, (doc) => {
      if (doc.exists()) {
        const data = doc.data();
        console.log("User document updated in real-time:", data);
        
        // Check for expiration
        let isExpired = false;
        if (data?.subscriptionExpiresAt) {
            const expiryDate = new Date(data.subscriptionExpiresAt);
            if (expiryDate < new Date() && data.role !== 'admin') {
                isExpired = true;
            }
        }

        if (isExpired && data.role !== 'user') {
            console.log("[SUBSCRIPTION] Subscription expired. Reverting to free...");
            updateDoc(userRef, {
                role: 'user',
                subscriptionStatus: 'free',
                expiredAt: new Date().toISOString()
            }).catch(e => console.error("Failed to revert expired subscription:", e));
        }

        setCurrentUser(prev => prev ? ({
          ...prev,
          role: isExpired ? 'user' : (data?.role || 'user'),
          subscriptionStatus: isExpired ? 'free' : (data?.subscriptionStatus || 'free'),
          subscriptionExpiresAt: data?.subscriptionExpiresAt,
          subscriptionStartedAt: data?.subscriptionStartedAt
        }) : null);
      }
    }, (err) => {
      if (err.code === 'permission-denied') {
        console.warn("User profile listener blocked by Firestore rules. Please check your security rules.");
      } else {
        console.error("User listener error:", err);
      }
    });

    // Check for pending payment requests
    const qPayments = query(
        collection(dbV9, 'payment_requests'), 
        where('userId', '==', currentUser.id), 
        where('status', '==', 'pending')
    );
    const unsubscribePayments = onSnapshot(qPayments, (snap) => {
        setHasPendingRequest(!snap.empty);
    }, (err) => {
        if (err.code === 'permission-denied') {
            console.warn("Payment requests listener blocked by Firestore rules.");
        } else {
            console.error("Payments listener error:", err);
        }
    });

    return () => {
      unsubscribeProfile();
      unsubscribePayments();
    };
  }, [currentUser?.id]);

  // 3. IP Ban Check
  useEffect(() => {
    const checkSecurity = async () => {
      const timeoutPromise = new Promise((_, reject) => 
        setTimeout(() => reject(new Error("Security check timeout")), 8000)
      );

      try {
        // Race the security check against a 8s timeout
        await Promise.race([
          (async () => {
            try {
              const ipRes = await fetch('https://api.ipify.org?format=json');
              if (!ipRes.ok) throw new Error("IP fetch failed");
              const { ip } = await ipRes.json();
              
              const q = query(collection(dbV9, 'banned_ips'), where('ip', '==', ip), limit(1));
              const snap = await getDocs(q);

              if (!snap.empty) {
                  setIsBanned({ id: snap.docs[0].id, ...snap.docs[0].data() } as any);
              }
            } catch (e: any) {
              if (e.message?.includes('offline') || e.code === 'unavailable' || e.code === 'permission-denied') {
                console.log("Security check skipped (offline or no permissions).");
              } else {
                console.warn("Internal security fetch failed", e);
              }
            }
          })(),
          timeoutPromise
        ]);
      } catch (e) {
        console.warn("Security check skipped/timed out", e);
      } finally {
        setCheckingSecurity(false);
      }
    };

    checkSecurity();
  }, []);

  useEffect(() => {
      if (currentUser) {
          const today = new Date().toISOString().split('T')[0];
          const usageKey = `usage_${currentUser.id}_${today}`;
          const usage = parseInt(localStorage.getItem(usageKey) || '0', 10);
          setDailyUsage(usage);
      } else {
          setDailyUsage(0);
      }
  }, [currentUser]);

  const refreshUser = async () => {
      if (!currentUser) return;
      
      // Refresh Profile
      try {
          const userRef = doc(dbV9, 'users', currentUser.id);
          const snap = await getDoc(userRef);
          if (snap.exists()) {
              const data = snap.data();
              setCurrentUser(prev => prev ? ({ 
                  ...prev, 
                  role: data?.role || 'user', 
                  subscriptionStatus: data?.subscriptionStatus || 'free',
                  subscriptionExpiresAt: data?.subscriptionExpiresAt 
              }) : null);
          }
      } catch (e: any) {
          if (e.message?.includes('offline') || e.code === 'unavailable') {
              console.log("Profile refresh skipped (offline).");
          } else {
              console.warn("Profile refresh failed", e);
          }
      }

      // Refresh Pending Requests
      try {
          const q = query(
              collection(dbV9, 'payment_requests'),
              where('userId', '==', currentUser.id),
              where('status', '==', 'pending'),
              limit(1)
          );
          const snap = await getDocs(q);
          setHasPendingRequest(!snap.empty);
      } catch (e: any) {
          if (e.message?.includes('offline') || e.code === 'unavailable') {
              console.log("Pending requests check skipped (offline).");
          } else {
              console.warn("Pending check failed", e);
          }
      }
  };

  const handleLogout = async () => {
    await auth.signOut();
    setCurrentUser(null);
    setCurrentView('home');
  };

  const handleImageUpload = (e: ChangeEvent<HTMLInputElement>) => {
    if (currentUser?.role !== 'pro') {
        setError("Reference Images are a Pro feature. Upgrade to unlock.");
        return;
    }

    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setError('Please upload a valid image file');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('Image is too large. Please upload an image under 5MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const result = event.target?.result as string;
      setPreviewUrl(result);
      setImageFile({
        base64: result,
        mimeType: file.type
      });
      setError(null);
    };
    reader.readAsDataURL(file);
  };

  const clearImage = () => {
    setPreviewUrl(null);
    setImageFile(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // Magic Prompt Enhancement (Pro Only)
  const handleEnhancePrompt = async () => {
    if (currentUser?.role !== 'pro') {
        setCurrentView('pricing');
        return;
    }
    
    const sourceText = prompt.trim() || title.trim();
    
    if (!sourceText) {
        setError("Please enter a video title or a basic prompt first.");
        return;
    }
    
    setEnhancing(true);
    try {
        const improved = await enhancePrompt(sourceText);
        setPrompt(improved);
    } catch (e) {
        setError("Could not enhance prompt.");
    } finally {
        setEnhancing(false);
    }
  };

  const handleStyleSelect = (s: ThumbnailStyle) => {
      const isLocked = PRO_STYLES.includes(s) && currentUser?.role !== 'pro';
      if (isLocked) {
          setCurrentView('pricing');
      } else {
          setStyle(s);
      }
  };

  const handleGenerate = async () => {
    if (!currentUser) {
        setIsAuthOpen(true);
        return;
    }

    if (currentUser.subscriptionStatus === 'free') {
        const today = new Date().toISOString().split('T')[0];
        const usageKey = `usage_${currentUser.id}_${today}`;
        const currentUsage = parseInt(localStorage.getItem(usageKey) || '0', 10);

        if (currentUsage >= DAILY_FREE_LIMIT) {
            setError(`Daily limit reached (${DAILY_FREE_LIMIT}/${DAILY_FREE_LIMIT}). Upgrade to Pro for unlimited generations.`);
            return;
        }
    }

    if (!title.trim()) {
      setError("Please enter a video title");
      return;
    }

    if (imageFile && currentUser.role !== 'pro') {
        setError("Reference images are only available for Pro users.");
        return;
    }

    setLoading(true);
    setError(null);
    setResults([]);

    try {
      const request: GenerationRequest = {
        title,
        prompt: prompt || title,
        style,
        referenceImage: imageFile?.base64,
        referenceImageMimeType: imageFile?.mimeType
      };

      const quantity = currentUser.role === 'pro' ? 3 : 1;

      const generatedImages = await generateThumbnails(request, quantity, currentUser.id, currentUser.role);
      setResults(generatedImages);
      
      // Auto-save generated images
      const newSaved = [...generatedImages, ...savedImages].slice(0, 5); // Reduced to 5 images
      setSavedImages(newSaved);
      try {
          if (currentUser?.id) {
              localStorage.setItem(`saved_images_${currentUser.id}`, JSON.stringify(newSaved));
          }
      } catch (e) {
          console.warn("Auto-save history full: Quota exceeded");
      }

      if (currentUser.role === 'user') {
          const today = new Date().toISOString().split('T')[0];
          const usageKey = `usage_${currentUser.id}_${today}`;
          const currentUsage = parseInt(localStorage.getItem(usageKey) || '0', 10);
          const newUsage = currentUsage + 1;
          localStorage.setItem(usageKey, newUsage.toString());
          setDailyUsage(newUsage);
      }
    } catch (err: any) {
      console.error(err);
      const msg = err.message || "";
      if (msg.includes("limit reached") || msg.includes("429")) {
        setError("Daily limit reached. Upgrade to PRO for more generations.");
      } else if (msg.includes("Safety filter")) {
        setError("The AI refused to generate this image due to safety filters. Try a different prompt.");
      } else {
        setError("Failed to generate. " + (msg || "Please try again."));
      }
    } finally {
      setLoading(false);
    }
  };

  if (checkingSecurity) {
    return (
      <div className="min-h-screen bg-[#050a14] flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
            <Loader2 className="animate-spin text-indigo-500" size={40} />
            <p className="text-slate-500 text-sm font-mono animate-pulse">CONNECTING TO SECURE SERVER...</p>
        </div>
      </div>
    );
  }

  if (isBanned) {
    return <BannedScreen reason={isBanned.reason} expiresAt={isBanned.expiresAt} ip={isBanned.ip} />;
  }

  if (currentUser && !isEmailVerified) {
      return <VerifyEmail user={currentUser} onLogout={handleLogout} />;
  }

  const renderContent = () => {
    switch (currentView) {
      case 'fake-error':
        return <FakeErrorPage onSecretTrigger={() => setCurrentView('admin-login')} />;
      case 'admin-login':
        return (
          <AdminLogin 
            onLogin={() => setCurrentView('admin-dashboard')} 
            onBack={() => setCurrentView('home')} 
          />
        );
      case 'admin-dashboard':
        return <AdminDashboard onLogout={() => setCurrentView('home')} currentUser={currentUser} />;
      case 'checkout':
        return (
          <Checkout 
            onBack={() => setCurrentView('pricing')} 
            onSuccess={() => {
                refreshUser();
                setCurrentView('home');
            }} 
          />
        );
      case 'pricing':
        return (
            <Pricing 
                onCheckout={() => setCurrentView('checkout')} 
                user={currentUser}
                hasPendingRequest={hasPendingRequest}
            />
        );
      case 'home':
      default:
        return (
          <main className="max-w-7xl mx-auto px-4 py-8 lg:py-12 animate-[fadeIn_0.5s_ease-out]">
            <div className="grid lg:grid-cols-12 gap-8 lg:gap-12">
              <div className="lg:col-span-4 space-y-8">
                <div className="bg-slate-900/50 rounded-2xl p-6 border border-slate-800 shadow-xl backdrop-blur-sm">
                  <h2 className="text-xl font-bold mb-6 flex items-center gap-2">
                    <span className="w-1 h-6 rounded-full bg-indigo-500 block"></span>
                    Configuration
                  </h2>
                  <div className="space-y-6">
                    <div className="space-y-1.5">
                      <div className="flex justify-between items-center px-1">
                        <label className="text-sm font-medium text-slate-300">Video Title</label>
                        {currentUser?.role === 'pro' && (
                          <button 
                            onClick={handleEnhancePrompt}
                            disabled={enhancing || !title.trim()}
                            className="flex items-center gap-1 text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-400 hover:bg-indigo-500/30 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            {enhancing ? <Loader2 size={10} className="animate-spin" /> : <Sparkles size={10} />}
                            Generate Prompt
                          </button>
                        )}
                      </div>
                      <Input 
                        placeholder="e.g. I Spent 24 Hours in a Bunker" 
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5 relative">
                      <label className="text-sm font-medium text-slate-300 ml-1 flex justify-between">
                         Additional Details (Optional)
                         <button 
                            onClick={handleEnhancePrompt}
                            disabled={enhancing}
                            className={`flex items-center gap-1 text-[10px] font-bold uppercase px-2 py-0.5 rounded transition-all ${
                                currentUser?.role === 'pro' 
                                ? 'bg-indigo-500/20 text-indigo-400 hover:bg-indigo-500/30'
                                : 'bg-slate-800 text-slate-500 hover:text-indigo-400'
                            }`}
                         >
                            {enhancing ? <Loader2 size={10} className="animate-spin" /> : <Sparkles size={10} />}
                            {currentUser?.role === 'pro' ? 'Magic Enhance' : 'Unlock Magic'}
                         </button>
                      </label>
                      <textarea
                        className="w-full bg-slate-800/50 border border-slate-700 text-white px-4 py-3 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500 transition-all placeholder:text-slate-500 resize-none h-24 custom-scrollbar"
                        placeholder="Describe specific elements, colors, or emotions..."
                        value={prompt}
                        onChange={(e) => setPrompt(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-sm font-medium text-slate-300 ml-1">Thumbnail Style</label>
                      <div className="grid grid-cols-2 gap-2">
                        {Object.values(ThumbnailStyle).map((s) => {
                          const isLocked = PRO_STYLES.includes(s) && currentUser?.role !== 'pro';
                          return (
                            <button
                                key={s}
                                onClick={() => handleStyleSelect(s)}
                                className={`px-4 py-3 rounded-xl text-sm font-medium transition-all border relative overflow-hidden ${
                                style === s
                                    ? 'bg-indigo-600/20 border-indigo-500 text-white shadow-[0_0_15px_rgba(99,102,241,0.3)]'
                                    : 'bg-slate-800 border-slate-700 text-slate-400 hover:border-slate-600 hover:text-slate-200'
                                }`}
                            >
                                {isLocked && (
                                    <div className="absolute inset-0 bg-slate-900/80 flex items-center justify-center backdrop-blur-[1px] z-10">
                                        <Lock size={14} className="text-amber-500" />
                                    </div>
                                )}
                                {s}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-sm font-medium text-slate-300 ml-1 flex justify-between">
                        <span className="flex items-center gap-1.5">
                            Face Reference
                            {currentUser?.role !== 'pro' && (
                                <span className="bg-gradient-to-r from-amber-500 to-orange-500 text-[10px] text-white px-1.5 py-0.5 rounded font-bold uppercase flex items-center gap-1">
                                    <Crown size={10} /> Pro
                                </span>
                            )}
                        </span>
                        <span className="text-xs text-slate-500 font-normal">Your face in the thumbnail</span>
                      </label>
                      
                      {!previewUrl ? (
                        <div 
                          onClick={() => {
                            if (currentUser?.role === 'pro') {
                                fileInputRef.current?.click();
                            } else {
                                setCurrentView('pricing'); 
                            }
                          }}
                          className={`border-2 border-dashed rounded-xl p-6 flex flex-col items-center justify-center gap-2 cursor-pointer transition-all group relative overflow-hidden ${
                            currentUser?.role === 'pro' 
                            ? 'border-slate-700 hover:border-indigo-500/50 hover:bg-slate-800/50' 
                            : 'border-slate-800 opacity-60 hover:opacity-100'
                          }`}
                        >
                          {currentUser?.role !== 'pro' && (
                             <div className="absolute inset-0 bg-slate-900/80 flex items-center justify-center z-10 backdrop-blur-[1px]">
                                <div className="text-xs font-bold text-white bg-slate-800 px-3 py-1.5 rounded-full border border-slate-700 flex items-center gap-1">
                                    <Lock size={12} /> Unlock with Pro
                                </div>
                             </div>
                          )}
                          <div className="p-3 bg-slate-800 rounded-full group-hover:bg-slate-700 transition-colors">
                            <Upload className="text-slate-400 group-hover:text-indigo-400 transition-colors" size={20} />
                          </div>
                          <p className="text-sm text-slate-400 group-hover:text-slate-300">Click to upload photo</p>
                        </div>
                      ) : (
                        <div className="relative rounded-xl overflow-hidden border border-slate-700 group">
                          <img src={previewUrl} alt="Preview" className="w-full h-48 object-cover opacity-80 group-hover:opacity-100 transition-opacity" />
                          <button 
                            onClick={clearImage}
                            className="absolute top-2 right-2 p-1.5 bg-black/60 text-white rounded-full hover:bg-red-500/80 transition-colors backdrop-blur-sm"
                          >
                            <X size={16} />
                          </button>
                        </div>
                      )}
                      <input 
                        type="file" 
                        ref={fileInputRef} 
                        className="hidden" 
                        accept="image/*"
                        onChange={handleImageUpload}
                        disabled={currentUser?.role !== 'pro'}
                      />
                    </div>
                    {error && (
                      <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-lg text-red-400 text-sm flex flex-col gap-2 animate-[fadeIn_0.3s_ease-out]">
                         <div className="flex items-start gap-2">
                            <div className="mt-0.5 shrink-0"><X size={14} /></div>
                            <span>{error}</span>
                         </div>
                         {(error.includes("API Key") || error.includes("Quota")) && (
                             <button 
                                onClick={() => setIsSettingsOpen(true)}
                                className="text-xs font-bold text-indigo-400 hover:text-indigo-300 flex items-center gap-1 mt-1 ml-6"
                             >
                                <Settings size={12} /> Open Settings
                             </button>
                         )}
                      </div>
                    )}
                    <div className="space-y-3">
                        <Button 
                        className="w-full py-4 text-lg" 
                        onClick={handleGenerate}
                        isLoading={loading}
                        icon={<Wand2 size={20} />}
                        >
                        {loading ? 'Generating...' : `Generate ${currentUser?.role === 'pro' ? '(3 Images)' : `(1 Image) ${dailyUsage}/${DAILY_FREE_LIMIT}`}`}
                        </Button>
                        {!currentUser && (
                            <p className="text-center text-xs text-slate-500">
                                You need to <button onClick={() => setIsAuthOpen(true)} className="text-indigo-400 hover:underline">Sign In</button> to generate
                            </p>
                        )}
                        {currentUser?.role !== 'pro' && (
                             <div 
                                onClick={() => setCurrentView('pricing')}
                                className="text-center text-xs text-slate-500 cursor-pointer hover:text-indigo-400 transition-colors"
                             >
                                Free Plan: 1 Image • <span className="underline">Upgrade for 3 + No Watermark</span>
                             </div>
                        )}
                    </div>
                  </div>
                </div>
              </div>
              <div className="lg:col-span-8">
                <div className="h-full flex flex-col">
                  <div className="flex items-center justify-between mb-6">
                    <h2 className="text-xl font-bold flex items-center gap-2">
                      <span className="w-1 h-6 rounded-full bg-indigo-500 block"></span>
                      {showHistory ? 'History' : 'Results'}
                    </h2>
                    <div className="flex gap-2 items-center">
                        {currentUser?.role === 'pro' && currentUser.subscriptionExpiresAt && (
                            <div className="text-xs text-indigo-400 bg-indigo-500/10 px-2 py-1 rounded border border-indigo-500/20">
                                Pro expires: {new Date(currentUser.subscriptionExpiresAt).toLocaleDateString()}
                            </div>
                        )}
                        <button 
                            onClick={() => setShowHistory(!showHistory)}
                            className={`text-xs px-3 py-1.5 rounded-lg transition-colors ${showHistory ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-400 hover:text-white'}`}
                        >
                            {showHistory ? 'Show Current' : 'Show History'}
                        </button>
                        {showHistory && savedImages.length > 0 && (
                            <button 
                                onClick={() => {
                                    if (confirm("Clear all saved history?")) {
                                        setSavedImages([]);
                                        if (currentUser?.id) {
                                            localStorage.removeItem(`saved_images_${currentUser.id}`);
                                        }
                                    }
                                }}
                                className="text-xs px-3 py-1.5 rounded-lg bg-red-900/20 text-red-400 hover:bg-red-900/40 transition-colors border border-red-900/30"
                            >
                                Clear All
                            </button>
                        )}
                    </div>
                  </div>

                  {showHistory ? (
                      savedImages.length === 0 ? (
                        <div className="flex-1 min-h-[400px] flex flex-col items-center justify-center text-slate-500">
                            <p>No saved history yet.</p>
                        </div>
                      ) : (
                        <div className="grid md:grid-cols-2 gap-6 animate-[fadeIn_0.5s_ease-out] overflow-y-auto max-h-[800px] custom-scrollbar pr-2">
                            {savedImages.map((url, index) => (
                                <ThumbnailCard 
                                    key={`hist-${index}`} 
                                    imageUrl={url} 
                                    index={index} 
                                    isPro={currentUser?.role === 'pro'} 
                                />
                            ))}
                        </div>
                      )
                  ) : (
                    results.length === 0 && !loading ? (
                    <div className="flex-1 min-h-[400px] flex flex-col items-center justify-center bg-slate-900/30 rounded-2xl border-2 border-dashed border-slate-800 text-slate-500">
                      <div className="w-16 h-16 bg-slate-800 rounded-full flex items-center justify-center mb-4">
                        <ImageIcon size={32} className="opacity-50" />
                      </div>
                      <p className="text-lg font-medium">No thumbnails yet</p>
                      <p className="text-sm opacity-60">Fill out the form and hit generate to start</p>
                    </div>
                  ) : loading ? (
                     <div className="flex-1 min-h-[400px] grid md:grid-cols-2 gap-6">
                        {[1, 2].map((i) => (
                          <div key={i} className="aspect-video bg-slate-800/50 rounded-xl animate-pulse border border-slate-700/50 flex items-center justify-center relative overflow-hidden">
                             <div className="absolute inset-0 bg-gradient-to-r from-transparent via-slate-700/10 to-transparent animate-[shimmer_2s_infinite] -translate-x-full" style={{ animationDelay: `${i * 0.2}s`}}></div>
                             <Loader2 className="animate-spin text-slate-600" />
                          </div>
                        ))}
                     </div>
                  ) : (
                    <div className="grid md:grid-cols-2 gap-6 animate-[fadeIn_0.5s_ease-out]">
                      {results.map((url, index) => (
                        <ThumbnailCard 
                            key={index} 
                            imageUrl={url} 
                            index={index} 
                            isPro={currentUser?.role === 'pro'} // Pass Pro status for watermark logic
                        />
                      ))}
                    </div>
                  )
                  )}
                </div>
              </div>
            </div>
          </main>
        );
    }
  };

  if (currentView === 'fake-error') {
      return renderContent();
  }

  if (currentView === 'admin-login' || currentView === 'admin-dashboard') {
    return renderContent();
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 selection:bg-indigo-500/30 flex flex-col">
      <Header 
        currentView={currentView === 'checkout' ? 'pricing' : (currentView as 'home' | 'pricing')} 
        user={currentUser}
        hasPendingRequest={hasPendingRequest}
        onNavigate={(view) => setCurrentView(view)} 
        onOpenSettings={() => setIsSettingsOpen(true)}
        onOpenAuth={() => setIsAuthOpen(true)}
        onLogout={handleLogout}
      />
      {renderContent()}
      <SettingsModal 
        isOpen={isSettingsOpen} 
        onClose={() => setIsSettingsOpen(false)} 
      />
      <AuthModal
        isOpen={isAuthOpen}
        onClose={() => setIsAuthOpen(false)}
        onLoginSuccess={(user) => setCurrentUser(user)}
      />
      <Support />
      <footer className="w-full py-8 border-t border-slate-900 mt-auto bg-slate-950">
        <div className="max-w-7xl mx-auto px-4 flex flex-col md:flex-row justify-between items-center text-slate-600 text-sm">
           <p>© 2024 ThumbGen AI. All rights reserved.</p>
           <div className="flex gap-4 items-center">
              <button onClick={() => setCurrentView('admin-login')} className="hover:text-slate-400 transition-colors">Admin</button>
              <span>Terms</span>
              <span>Privacy</span>
              <button 
                onClick={() => setCurrentView('fake-error')}
                className="opacity-50 hover:opacity-100 transition-opacity text-[10px] cursor-default"
              >
                AI
              </button>
           </div>
        </div>
      </footer>
    </div>
  );
}

export default App;