import React, { useState } from 'react';
import { X, Mail, Lock, User as UserIcon, AlertCircle, LogIn, UserPlus, ArrowRight, Settings, AlertTriangle, ExternalLink } from 'lucide-react';
import Button from './Button';
import Input from './Input';
import { auth, db, dbV9 } from '../lib/firebase';
import { User } from '../types';
import { doc, setDoc, getDoc } from 'firebase/firestore';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLoginSuccess: (user: User) => void;
}

const AuthModal: React.FC<AuthModalProps> = ({ isOpen, onClose, onLoginSuccess }) => {
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [isConfigError, setIsConfigError] = useState(false);
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsConfigError(false);
    setLoading(true);

    // 1. Client-side Validation: Weak Password
    if (password.length < 6) {
        setError("Password should be at least 6 characters.");
        setLoading(false);
        return;
    }

    try {
      if (isSignUp) {
        // Sign Up in Firebase
        const userCredential = await auth.createUserWithEmailAndPassword(email, password);
        
        if (userCredential.user) {
            await userCredential.user.updateProfile({ displayName: name });
            
            // Sync with Firestore (Critical for Plan Management)
            try {
                const isAdmin = email.toLowerCase() === 'refem19649@bitoini.com';
                const userData = {
                    id: userCredential.user.uid,
                    email: email,
                    name: name,
                    role: isAdmin ? 'admin' : 'user',
                    subscriptionStatus: 'free',
                    createdAt: new Date().toISOString(),
                    lastLogin: new Date().toISOString()
                };
                console.log("Creating Firestore user document:", userData);
                const userRef = doc(dbV9, 'users', userCredential.user.uid);
                await setDoc(userRef, userData, { merge: true });
                console.log("Firestore user document created successfully");
            } catch (dbError: any) {
                console.error("Firestore user creation failed:", dbError);
            }

            // Send Verification Email
            await userCredential.user.sendEmailVerification();
        }
        
        // Construct Local User Object
        const isAdmin = email.toLowerCase() === 'refem19649@bitoini.com';
        const newUser: User = {
          id: userCredential.user?.uid || '',
          name: name,
          email: email,
          role: isAdmin ? 'admin' : 'user',
          subscriptionStatus: 'free',
          createdAt: new Date().toISOString()
        };
        
        onLoginSuccess(newUser);
        onClose();
      } else {
        // Sign In
        const userCredential = await auth.signInWithEmailAndPassword(email, password);
        
        // Fetch Plan from Firestore (Best effort)
        let userRole: 'user' | 'pro' | 'admin' = 'user';
        let subStatus: 'free' | 'pending' | 'active' = 'free';
        
        const isSpecialAdmin = email.toLowerCase() === 'refem19649@bitoini.com';

        try {
            const userRef = doc(dbV9, 'users', userCredential.user?.uid);
            const userSnap = await getDoc(userRef);
            
            if (userSnap.exists()) {
                const data = userSnap.data();
                if (data?.role) userRole = data.role;
                if (data?.subscriptionStatus) subStatus = data.subscriptionStatus;
                
                // Auto-promote if special email but not yet admin in DB
                if (isSpecialAdmin && userRole !== 'admin') {
                    console.log("[AUTH] Auto-promoting special email to admin...");
                    try {
                        await setDoc(userRef, { role: 'admin' }, { merge: true });
                    } catch (e) {
                        console.warn("Failed to save admin role to Firestore (Permissions?), applying locally.", e);
                    }
                    userRole = 'admin';
                }
            } else {
                // User exists in Auth but not in Users collection, let's create it
                const userData = {
                    id: userCredential.user?.uid,
                    email: email,
                    name: userCredential.user?.displayName || email.split('@')[0],
                    role: isSpecialAdmin ? 'admin' : 'user',
                    subscriptionStatus: 'free',
                    createdAt: new Date().toISOString()
                };
                await setDoc(userRef, userData, { merge: true });
                if (isSpecialAdmin) userRole = 'admin';
            }
        } catch (e: any) { 
            if (e.message?.includes('offline') || e.code === 'unavailable') {
                console.log("Firestore sync skipped (offline). Using default profile.");
                if (isSpecialAdmin) userRole = 'admin';
            } else {
                console.warn("Firestore sync failed during login", e);
            }
        }

        const loggedInUser: User = {
          id: userCredential.user?.uid || '',
          name: userCredential.user?.displayName || email.split('@')[0],
          email: email,
          role: userRole,
          subscriptionStatus: subStatus,
          createdAt: new Date().toISOString()
        };
        
        onLoginSuccess(loggedInUser);
        onClose();
      }
    } catch (err: any) {
      console.error("Firebase Auth Error:", err.code, err.message);
      
      let msg = "Authentication failed.";
      
      // Standardize error messages
      if (err.code === 'auth/email-already-in-use') msg = "That email is already in use.";
      if (err.code === 'auth/invalid-email') msg = "Invalid email address.";
      if (err.code === 'auth/weak-password') msg = "Password should be at least 6 characters.";
      
      // Handle Login Errors (User Not Found / Wrong Password / Invalid Credential)
      if (
          err.code === 'auth/user-not-found' || 
          err.code === 'auth/wrong-password' || 
          err.code === 'auth/invalid-credential' ||
          err.code === 'auth/user-disabled'
      ) {
          msg = "Invalid email or password. Please check your credentials and try again.";
          if (err.code === 'auth/user-disabled') msg = "This account has been disabled. Please contact support.";
          
          // Specific hint for the error reported by the user
          if (err.message && (err.message.includes('malformed') || err.message.includes('expired'))) {
              msg = "Your authentication session has expired or is invalid. Please refresh the page and try again.";
          }
      }
      
      // Handle Too Many Requests
      if (err.code === 'auth/too-many-requests') {
          msg = "Too many failed login attempts. Please try again later or reset your password.";
      }
      
      // 2. Handle Operation Not Allowed (Configuration Error)
      if (err.code === 'auth/operation-not-allowed') {
          msg = "Email/Password login is currently disabled in the backend configuration.";
          setIsConfigError(true);
      }

      // Generalize system error (API Key issues, etc)
      if (err.message && err.message.includes('api-key-not-valid')) msg = "System Error: Authentication service misconfigured. Please contact support.";
      
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  // Construct URL to specific project provider settings
  const projectId = auth.app.options['projectId'] || 'YOUR_PROJECT_ID';
  const consoleUrl = `https://console.firebase.google.com/project/${projectId}/authentication/providers`;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-[#050a14]/90 backdrop-blur-md animate-[fadeIn_0.2s_ease-out]">
      <div className="bg-[#0f111a] border border-slate-800 rounded-2xl w-full max-w-[400px] shadow-2xl overflow-hidden relative">
        <button onClick={onClose} className="absolute top-4 right-4 text-slate-500 hover:text-white transition-colors z-10">
            <X size={20} />
        </button>

        <div className="p-8">
            <div className="text-center mb-8">
                <div className="flex justify-center mb-4">
                     <div className="p-3 bg-indigo-500/10 rounded-xl text-indigo-400 border border-indigo-500/20 shadow-[0_0_15px_rgba(99,102,241,0.2)]">
                        {isSignUp ? <UserPlus size={32} /> : <LogIn size={32} />}
                     </div>
                </div>
                <h2 className="text-2xl font-bold text-white mb-2">
                  {isSignUp ? 'Create Account' : 'Welcome Back'}
                </h2>
                <p className="text-slate-500 text-sm">
                  {isSignUp 
                    ? 'Start creating viral thumbnails today' 
                    : 'Sign in to access your dashboard'}
                </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {isSignUp && (
                <Input 
                  label="Full Name"
                  placeholder="John Doe" 
                  icon={<UserIcon size={16} />}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required={isSignUp}
                />
              )}

              <Input 
                type="email" 
                label="Email Address"
                placeholder="name@company.com" 
                icon={<Mail size={16} />}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
              
              <Input 
                type="password" 
                label="Password"
                placeholder="••••••••" 
                icon={<Lock size={16} />}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />

              {!isSignUp && (
                <div className="flex justify-end">
                  <button 
                    type="button"
                    onClick={async () => {
                      if (!email) {
                        setError("Please enter your email address first.");
                        return;
                      }
                      try {
                        await auth.sendPasswordResetEmail(email);
                        alert("Password reset email sent! Please check your inbox.");
                      } catch (err: any) {
                        setError("Failed to send reset email: " + err.message);
                      }
                    }}
                    className="text-xs text-indigo-400 hover:text-white transition-colors"
                  >
                    Forgot Password?
                  </button>
                </div>
              )}
              
              {error && (
                <div className={`p-3 border rounded-lg text-xs flex gap-2 items-start animate-[fadeIn_0.3s_ease-out] ${
                    isConfigError ? 'bg-yellow-900/30 border-yellow-600/30 text-yellow-200' : 'bg-red-950/30 border-red-500/20 text-red-400'
                }`}>
                    {isConfigError ? <AlertTriangle size={16} className="shrink-0 mt-0.5" /> : <AlertCircle size={14} className="mt-0.5 shrink-0" />}
                    <div className="flex flex-col gap-2 w-full">
                        <span className="font-semibold">{error}</span>
                        {isConfigError && (
                            <a 
                                href={consoleUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex items-center gap-1 text-yellow-400 hover:text-yellow-300 underline underline-offset-2 transition-colors"
                            >
                                Enable in Firebase Console <ExternalLink size={10} />
                            </a>
                        )}
                    </div>
                </div>
              )}

              <Button 
                type="submit" 
                className="w-full"
                isLoading={loading}
              >
                {isSignUp ? 'Sign Up' : 'Sign In'} <ArrowRight size={16} className="ml-1" />
              </Button>
            </form>

            <div className="mt-6 pt-6 border-t border-slate-800 text-center">
              <p className="text-sm text-slate-400">
                {isSignUp ? "Already have an account?" : "Don't have an account?"}
                <button 
                  onClick={() => {
                    setIsSignUp(!isSignUp);
                    setError('');
                    setIsConfigError(false);
                  }}
                  className="ml-2 text-indigo-400 hover:text-white font-medium transition-colors"
                >
                  {isSignUp ? 'Sign In' : 'Sign Up'}
                </button>
              </p>
            </div>
        </div>
      </div>
    </div>
  );
};

export default AuthModal;