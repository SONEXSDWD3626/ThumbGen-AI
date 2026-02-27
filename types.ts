export enum ThumbnailStyle {
  MR_BEAST = 'MrBeast',
  GAMING = 'Gaming',
  VLOG = 'Vlog',
  PODCAST = 'Podcast',
  MINIMALIST = 'Minimalist'
}

export interface GenerationRequest {
  title: string;
  prompt: string;
  style: ThumbnailStyle;
  referenceImage?: string; // Base64 string
  referenceImageMimeType?: string;
}

export interface GeneratedImage {
  id: string;
  url: string; // Base64 data URL
  promptUsed: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: 'user' | 'pro' | 'admin';
  subscriptionStatus: 'free' | 'pending' | 'active';
  createdAt: string;
  status?: 'active' | 'banned' | 'suspended';
  joined?: string;
  lastLogin?: string;
  ipHistory?: string[];
  subscriptionExpiresAt?: string;
  subscriptionStartedAt?: string;
}

export interface ReceiptAnalysis {
  isValid: boolean;
  confidence: number; // 0 to 100
  extractedAmount?: number;
  extractedDate?: string;
  extractedTransactionId?: string;
  reason?: string;
}

export interface PaymentRequest {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  walletNumber: string;
  transactionId: string;
  amount: number;
  receiptImage: string; // Base64
  status: 'pending' | 'approved' | 'rejected';
  date: string;
  rejectionReason?: string;
  aiAnalysis?: ReceiptAnalysis; // AI Verification Data
  paymentMethod?: 'vodafone_cash' | 'we_pay' | 'binance';
}

export interface SystemLog {
  id: string;
  action: string;
  details: string;
  timestamp: string;
  type: 'info' | 'warning' | 'error' | 'success';
  ip?: string;
  adminUser?: string;
}

export interface BanRecord {
  ip: string;
  reason: string;
  bannedAt: number; // Timestamp
  expiresAt: number | null; // Null means permanent
  bannedBy: string;
}

export interface IconProps {
  className?: string;
  size?: number;
}