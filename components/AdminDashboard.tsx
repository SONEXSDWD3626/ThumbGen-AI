import React, { useState, useEffect } from 'react';
import { 
  LayoutDashboard, Users, CreditCard, Ban, CheckCircle, XCircle, Search, 
  LogOut, AlertTriangle, Eye, Activity, DollarSign, 
  X, Shield, ShieldAlert
} from 'lucide-react';
import { User, PaymentRequest, SystemLog, BanRecord } from '../types';
import { dbV9, authV9 } from '../lib/firebase';
import { 
  collection, 
  doc, 
  updateDoc, 
  onSnapshot, 
  query, 
  orderBy, 
  setDoc, 
  addDoc, 
  getDocs,
  limit,
  where,
  Timestamp
} from 'firebase/firestore';
import { signInAnonymously } from 'firebase/auth';

interface AdminDashboardProps {
  onLogout: () => void;
  currentUser: User | null;
}

const AdminDashboard: React.FC<AdminDashboardProps> = ({ onLogout, currentUser }) => {
  const [activeTab, setActiveTab] = useState<'overview' | 'payments' | 'users' | 'security' | 'diagnostics'>('overview');
  const [requests, setRequests] = useState<PaymentRequest[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [logs, setLogs] = useState<SystemLog[]>([]);
  const [bans, setBans] = useState<BanRecord[]>([]);
  
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedReceipt, setSelectedReceipt] = useState<PaymentRequest | null>(null);
  const [loadingAction, setLoadingAction] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Real-time listeners
  useEffect(() => {
    if (!currentUser || currentUser.role !== 'admin') {
        setError("Access Denied: You do not have admin privileges.");
        setLoading(false);
        return;
    }

    setLoading(true);
    
    // Users Listener
    const qUsers = query(collection(dbV9, 'users'), orderBy('createdAt', 'desc'));
    const unsubscribeUsers = onSnapshot(qUsers, (snapshot) => {
      const usersData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as User[];
      setUsers(usersData);
      setLoading(false);
    }, (err) => {
      console.error("Users listener error:", err);
      if (err.code === 'permission-denied') {
          setError("Access Denied to Users: Check Firestore rules.");
      }
      setLoading(false);
    });

    // Payments Listener
    const qPayments = query(collection(dbV9, 'payment_requests'), orderBy('date', 'desc'));
    const unsubscribePayments = onSnapshot(qPayments, (snapshot) => {
      const paymentsData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as PaymentRequest[];
      setRequests(paymentsData);
    }, (err) => {
      console.error("Payments listener error:", err);
      if (err.code === 'permission-denied') {
          setError("Access Denied: You don't have permission to view 'payment_requests'. Check Firestore Rules.");
      }
    });

    // Logs Listener
    const qLogs = query(collection(dbV9, 'system_logs'), orderBy('timestamp', 'desc'), limit(50));
    const unsubscribeLogs = onSnapshot(qLogs, (snapshot) => {
      const logsData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as SystemLog[];
      setLogs(logsData);
    }, (err) => {
      console.error("Logs listener error:", err);
      if (err.code === 'permission-denied') {
          setError("Access Denied: You don't have permission to view 'system_logs'. Check Firestore Rules.");
      }
    });

    // Bans Listener
    const qBans = query(collection(dbV9, 'banned_ips'), orderBy('bannedAt', 'desc'));
    const unsubscribeBans = onSnapshot(qBans, (snapshot) => {
      const bansData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as any as BanRecord[];
      setBans(bansData);
    }, (err) => {
      console.error("Bans listener error:", err);
      if (err.code === 'permission-denied') {
          setError("Access Denied: You don't have permission to view 'banned_ips'. Check Firestore Rules.");
      }
    });

    return () => {
      unsubscribeUsers();
      unsubscribePayments();
      unsubscribeLogs();
      unsubscribeBans();
    };
  }, []);

  const handlePaymentAction = async (req: PaymentRequest, approved: boolean) => {
    if (loadingAction) return;
    
    if (currentUser?.role !== 'admin') {
        alert("PERMISSION DENIED: You must be an admin to perform this action.");
        return;
    }

    if (!req.id || !req.userId) {
        alert("CRITICAL ERROR: Request ID or User ID is missing.");
        return;
    }

    setLoadingAction(req.id);
    const newStatus = approved ? 'approved' : 'rejected';
    
    try {
        console.log(`[ADMIN] Processing ${newStatus} for request ${req.id}, user ${req.userId}`);

        // 1. Update Payment Request Status
        const requestRef = doc(dbV9, 'payment_requests', req.id);
        await updateDoc(requestRef, { 
            status: newStatus,
            processedAt: new Date().toISOString(),
            processedBy: 'Admin'
        });
        console.log(`[ADMIN] Payment request ${req.id} status updated to ${newStatus}`);

        if (approved) {
            // 2. Upgrade User in "users" collection
            const userRef = doc(dbV9, 'users', req.userId);
            
            console.log(`[ADMIN] Updating user ${req.userId} to PRO...`);
            // This will only succeed if the current user has role: 'admin' in Firestore
            const now = new Date();
            const expiresAt = new Date(now);
            expiresAt.setDate(expiresAt.getDate() + 30); // 30 days subscription

            await updateDoc(userRef, {
                role: 'pro',
                subscriptionStatus: 'active',
                updatedAt: now.toISOString(),
                subscriptionStartedAt: now.toISOString(),
                subscriptionExpiresAt: expiresAt.toISOString(),
                lastUpgradeReason: 'Payment Approved'
            });
            console.log(`[ADMIN] User ${req.userId} updated to PRO successfully`);

            await addDoc(collection(dbV9, 'system_logs'), {
                action: 'Payment Approved',
                details: `Approved ${req.amount} EGP for ${req.userName}. User upgraded to PRO.`,
                type: 'success',
                adminUser: 'Admin',
                timestamp: new Date().toISOString()
            });

            alert(`✅ SUCCESS: ${req.userName} is now PRO!`);
        } else {
            // Reject logic: set status to free and role to user
            const userRef = doc(dbV9, 'users', req.userId);
            console.log(`[ADMIN] Rejecting payment for user ${req.userId}. Setting status to free...`);
            await updateDoc(userRef, {
                subscriptionStatus: 'free',
                role: 'user'
            });
            console.log(`[ADMIN] User ${req.userId} status set to free successfully`);

            await addDoc(collection(dbV9, 'system_logs'), {
                action: 'Payment Rejected',
                details: `Rejected transaction ${req.transactionId} for ${req.userName}`,
                type: 'warning',
                adminUser: 'Admin',
                timestamp: new Date().toISOString()
            });
            alert(`❌ REJECTED: Payment rejected for ${req.userName}.`);
        }
    } catch (err: any) {
        console.error("[ADMIN] CRITICAL ERROR:", err);
        alert(`Action Failed: ${err.message}`);
    } finally {
        setLoadingAction(null);
        setSelectedReceipt(null);
    }
  };

  const handleForceUpgrade = async (userId: string, email: string) => {
      if (currentUser?.role !== 'admin') {
          alert("PERMISSION DENIED: Admin role required.");
          return;
      }
      if (!confirm(`Force upgrade ${email} to PRO?`)) return;
      
      setLoading(true);
      try {
          console.log(`[ADMIN] Force upgrading user ${userId} (${email})...`);
          const userRef = doc(dbV9, 'users', userId);
          await updateDoc(userRef, {
              role: 'pro',
              subscriptionStatus: 'active',
              updatedAt: new Date().toISOString()
          });
          console.log(`[ADMIN] Force upgrade successful for ${userId}`);

          await addDoc(collection(dbV9, 'system_logs'), {
              action: 'Manual Upgrade',
              details: `Manually upgraded ${email} to PRO`,
              type: 'success',
              adminUser: 'Admin',
              timestamp: new Date().toISOString()
          });

          alert(`✅ SUCCESS: ${email} upgraded to PRO!`);
      } catch (err: any) {
          alert(`❌ ERROR: ${err.message}`);
      } finally {
          setLoading(false);
      }
  };

  const handleDowngrade = async (userId: string, email: string) => {
      if (currentUser?.role !== 'admin') {
          alert("PERMISSION DENIED: Admin role required.");
          return;
      }
      if (!confirm(`Downgrade ${email} to FREE?`)) return;
      
      setLoading(true);
      try {
          console.log(`[ADMIN] Downgrading user ${userId} (${email})...`);
          const userRef = doc(dbV9, 'users', userId);
          await updateDoc(userRef, {
              role: 'user',
              subscriptionStatus: 'free',
              updatedAt: new Date().toISOString()
          });
          console.log(`[ADMIN] Downgrade successful for ${userId}`);

          await addDoc(collection(dbV9, 'system_logs'), {
              action: 'Manual Downgrade',
              details: `Manually downgraded ${email} to FREE`,
              type: 'info',
              adminUser: 'Admin',
              timestamp: new Date().toISOString()
          });

          alert(`✅ SUCCESS: ${email} downgraded to FREE.`);
      } catch (err: any) {
          alert(`❌ ERROR: ${err.message}`);
      } finally {
          setLoading(false);
      }
  };

  const revenue = requests.filter(r => r.status === 'approved').reduce((acc, curr) => acc + curr.amount, 0);
  const pendingRevenue = requests.filter(r => r.status === 'pending').reduce((acc, curr) => acc + curr.amount, 0);

  const filteredUsers = users.filter(u => 
    (u?.email?.toLowerCase().includes(searchTerm.toLowerCase()) || 
     u?.id?.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  const filteredRequests = requests.filter(r => 
    (r?.userName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
     r?.transactionId?.toLowerCase().includes(searchTerm.toLowerCase()) ||
     r?.userEmail?.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  return (
    <div className="min-h-screen bg-[#0f111a] flex text-slate-100 font-sans">
      <aside className="w-72 border-r border-slate-800 bg-[#0a0c14] flex flex-col fixed h-full z-20">
        <div className="p-6 border-b border-slate-800 flex items-center gap-3">
            <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center shadow-lg shadow-indigo-500/20">
                <Shield size={24} className="text-white" />
            </div>
            <div>
                <h2 className="font-bold text-white text-lg tracking-tight">Admin<span className="text-indigo-500">Panel</span></h2>
                <div className="flex items-center gap-2">
                    {loading && <span className="text-xs text-slate-500 animate-pulse">Syncing...</span>}
                </div>
            </div>
        </div>
        <nav className="flex-1 p-4 space-y-2 mt-4">
            <SidebarItem icon={<LayoutDashboard size={20} />} label="Overview" active={activeTab === 'overview'} onClick={() => setActiveTab('overview')} />
            <SidebarItem icon={<CreditCard size={20} />} label="Payments" active={activeTab === 'payments'} onClick={() => setActiveTab('payments')} badge={requests.filter(r=>r.status==='pending').length} />
            <SidebarItem icon={<Users size={20} />} label="Users" active={activeTab === 'users'} onClick={() => setActiveTab('users')} />
            <SidebarItem icon={<ShieldAlert size={20} />} label="Security" active={activeTab === 'security'} onClick={() => setActiveTab('security')} badge={bans.length} />
        </nav>
        <div className="p-4 mt-auto border-t border-slate-800 space-y-4">
            <div className="bg-black/20 rounded-xl p-3 border border-white/5">
                <p className="text-[10px] text-slate-500 uppercase font-bold mb-2 tracking-widest text-center">System Status</p>
                <div className="space-y-2">
                    <div className="flex justify-between text-[10px]">
                        <span className="text-slate-400">Auth Session:</span>
                        <span className={authV9.currentUser ? "text-emerald-500 font-bold" : "text-red-500 font-bold"}>
                            {authV9.currentUser ? "ACTIVE" : "MISSING"}
                        </span>
                    </div>
                    {!authV9.currentUser && (
                        <button 
                            onClick={() => signInAnonymously(authV9)}
                            className="w-full py-1.5 bg-indigo-600/20 text-indigo-400 text-[10px] rounded border border-indigo-500/30 hover:bg-indigo-600/40 transition-all font-bold"
                        >
                            FIX AUTH SESSION
                        </button>
                    )}
                </div>
            </div>
            <button onClick={onLogout} className="flex items-center gap-3 text-slate-400 hover:text-white w-full px-4 py-3 rounded-xl transition-all">
                <LogOut size={20} /> <span className="font-medium">Logout</span>
            </button>
        </div>
      </aside>

      <main className="flex-1 ml-72 p-8 overflow-y-auto">
        {currentUser?.role !== 'admin' && (
            <div className="mb-6 p-4 bg-red-900/20 border border-red-500/30 rounded-2xl flex items-center gap-4 text-red-400">
                <ShieldAlert size={24} />
                <div>
                    <p className="font-bold">PERMISSION RESTRICTED</p>
                    <p className="text-xs opacity-80">Your current account ({currentUser?.email || 'Guest'}) does not have the "admin" role in Firestore. You can view data, but write actions will be blocked.</p>
                </div>
            </div>
        )}
        <div className="mb-8 flex justify-between items-center">
            <h1 className="text-2xl font-bold text-white capitalize">{activeTab}</h1>
            <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={18} />
                <input 
                    type="text" 
                    placeholder="Search..." 
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="bg-[#161b22] border border-slate-800 rounded-xl pl-10 pr-4 py-2 text-sm text-white focus:outline-none focus:border-indigo-500 w-64"
                />
            </div>
        </div>

        {activeTab === 'overview' && (
            <div className="space-y-8">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                    <StatCard title="Total Revenue" value={`${revenue} EGP`} icon={<DollarSign className="text-emerald-500" />} />
                    <StatCard title="Pending Revenue" value={`${pendingRevenue} EGP`} icon={<CreditCard className="text-yellow-500" />} />
                    <StatCard title="Total Users" value={users.length} icon={<Users className="text-indigo-500" />} />
                    <StatCard title="Active Bans" value={bans.length} icon={<ShieldAlert className="text-red-500" />} />
                </div>
            </div>
        )}

        {activeTab === 'payments' && (
             <div className="grid grid-cols-1 gap-4">
                {filteredRequests.map(req => (
                    <div key={req.id} className="bg-[#161b22] border border-slate-800 rounded-xl p-5 flex justify-between items-center">
                        <div>
                            <div className="font-bold text-white">{req.userName}</div>
                            <div className="text-sm text-slate-400">{req.amount} EGP - {req.transactionId}</div>
                            <div className={`text-xs uppercase font-bold mt-1 ${req.status === 'approved' ? 'text-green-500' : req.status === 'rejected' ? 'text-red-500' : 'text-yellow-500'}`}>{req.status}</div>
                        </div>
                        <button onClick={() => setSelectedReceipt(req)} className="p-2 bg-slate-800 rounded text-slate-300 hover:bg-slate-700 transition-colors"><Eye size={18}/></button>
                    </div>
                ))}
             </div>
        )}

        {activeTab === 'users' && (
            <div className="grid grid-cols-1 gap-4">
                {filteredUsers.map((user) => (
                    <div key={user.id} className="bg-[#161b22] border border-slate-800 rounded-xl p-5 flex justify-between items-center">
                        <div>
                            <div className="font-bold text-white">{user.email}</div>
                            <div className="text-xs text-slate-500 font-mono mt-1">{user.id}</div>
                            <div className="flex items-center gap-2 mt-2">
                                <span className={`text-[10px] px-2 py-0.5 rounded font-bold uppercase ${user.role === 'pro' ? 'bg-indigo-500/20 text-indigo-400' : 'bg-slate-700 text-slate-400'}`}>
                                    {user.role}
                                </span>
                                <span className={`text-[10px] px-2 py-0.5 rounded font-bold uppercase ${user.subscriptionStatus === 'active' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-slate-700 text-slate-400'}`}>
                                    {user.subscriptionStatus}
                                </span>
                            </div>
                        </div>
                        <div className="flex gap-2">
                             {user.role !== 'pro' ? (
                                 <button 
                                     onClick={() => handleForceUpgrade(user.id, user.email)}
                                     className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-xs font-bold hover:bg-indigo-500 transition-all"
                                 >
                                     Upgrade to Pro
                                 </button>
                             ) : (
                                 <button 
                                     onClick={() => handleDowngrade(user.id, user.email)}
                                     className="px-4 py-2 bg-red-900/20 text-red-500 border border-red-900/50 rounded-lg text-xs font-bold hover:bg-red-900/40 transition-all"
                                 >
                                     Downgrade
                                 </button>
                             )}
                        </div>
                    </div>
                ))}
            </div>
        )}

        {activeTab === 'security' && (
            <div className="space-y-6">
                <div className="bg-[#161b22] border border-slate-800 rounded-xl p-6">
                    <h3 className="font-bold text-white mb-4 flex items-center gap-2"><Activity size={20} className="text-indigo-500"/> System Logs</h3>
                    <div className="space-y-2 max-h-[600px] overflow-y-auto custom-scrollbar">
                        {logs.map(log => (
                            <div key={log.id} className="text-sm p-3 border-b border-slate-800/50 last:border-0 bg-black/10 rounded-lg mb-2">
                                <div className="flex justify-between">
                                    <span className={`font-bold ${log.type === 'error' ? 'text-red-500' : log.type === 'warning' ? 'text-yellow-500' : 'text-green-500'}`}>{log.action}</span>
                                    <span className="text-slate-600 text-[10px]">{log.timestamp}</span>
                                </div>
                                <div className="text-slate-400 text-xs mt-1">{log.details}</div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        )}
      </main>
      
      {selectedReceipt && (
          <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 backdrop-blur-sm">
               <div className="bg-[#161b22] max-w-5xl w-full rounded-2xl overflow-hidden flex shadow-2xl border border-slate-800">
                   <div className="w-1/2 bg-black flex items-center justify-center">
                       <img src={selectedReceipt.receiptImage} className="max-w-full max-h-[80vh] object-contain" alt="Receipt" />
                   </div>
                   <div className="w-1/2 p-8 flex flex-col">
                       <div className="flex justify-between items-start mb-6">
                           <h2 className="text-2xl font-bold text-white">Review Payment</h2>
                           <button onClick={() => setSelectedReceipt(null)} className="p-2 hover:bg-slate-800 rounded-full transition-colors"><X size={20} /></button>
                       </div>
                       
                       <div className="space-y-6 flex-1">
                           <div className="bg-slate-900/50 p-4 rounded-xl border border-slate-800">
                               <p className="text-[10px] text-slate-500 uppercase font-bold mb-1">Customer</p>
                               <p className="text-white font-medium">{selectedReceipt.userName} ({selectedReceipt.userEmail})</p>
                           </div>
                           <div className="bg-slate-900/50 p-4 rounded-xl border border-slate-800">
                               <p className="text-[10px] text-slate-500 uppercase font-bold mb-1">Transaction</p>
                               <p className="text-indigo-400 font-bold">{selectedReceipt.amount} EGP • {selectedReceipt.transactionId}</p>
                           </div>
                       </div>

                       <div className="flex gap-4 mt-8">
                           <button 
                                onClick={() => handlePaymentAction(selectedReceipt, false)} 
                                disabled={!!loadingAction} 
                                className="flex-1 py-4 bg-red-900/20 text-red-500 border border-red-900/50 rounded-xl font-bold hover:bg-red-900/40 transition-all disabled:opacity-50"
                           >
                               Reject
                           </button>
                           <button 
                                onClick={() => handlePaymentAction(selectedReceipt, true)} 
                                disabled={!!loadingAction} 
                                className="flex-1 py-4 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-500 shadow-lg shadow-indigo-600/20 transition-all disabled:opacity-50"
                           >
                               Approve & Upgrade
                           </button>
                       </div>
                   </div>
               </div>
          </div>
      )}
    </div>
  );
};

const SidebarItem = ({ icon, label, active, onClick, badge }: any) => (
    <button onClick={onClick} className={`w-full flex items-center justify-between px-4 py-3 rounded-xl text-sm font-medium transition-all ${active ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20' : 'text-slate-400 hover:bg-slate-800'}`}>
        <div className="flex items-center gap-3">{icon} <span>{label}</span></div>
        {badge ? <span className="bg-indigo-800 text-white text-[10px] px-2 py-0.5 rounded-full">{badge}</span> : null}
    </button>
);

const StatCard = ({ title, value, icon }: any) => (
    <div className="bg-[#161b22] border border-slate-800 p-6 rounded-2xl flex items-center justify-between">
        <div>
            <p className="text-slate-500 text-xs font-bold uppercase tracking-wider">{title}</p>
            <h3 className="text-2xl font-bold text-white mt-1">{value}</h3>
        </div>
        {icon && <div className="p-3 bg-slate-900 rounded-xl border border-slate-800">{icon}</div>}
    </div>
);

export default AdminDashboard;
