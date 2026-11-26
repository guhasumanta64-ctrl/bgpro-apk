import React, { useState, useEffect, useMemo, useRef, Component } from 'react';
import {
  LayoutDashboard,
  ShoppingBag,
  ShoppingCart,
  Package,
  Users,
  Wallet,
  Scale,
  BookOpen,
  FileSpreadsheet,
  FileText,
  RotateCcw,
  Trash2,
  Bell,
  ShieldCheck,
  Building2,
  UserCheck,
  LogOut,
  Plus,
  Search,
  Download,
  Printer,
  CheckCircle2,
  AlertTriangle,
  ArrowUpRight,
  ArrowDownRight,
  ArrowLeftRight,
  Edit3,
  X,
  Lock,
  Landmark,
  RefreshCw,
  Cloud,
  CloudOff,
  Smartphone,
  Activity,
  Menu,
  KeyRound
} from 'lucide-react';
import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously, signInWithCustomToken, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, doc, setDoc, onSnapshot } from 'firebase/firestore';

// ============================================================================
// 1. SAFE STORAGE & FIREBASE CLOUD INITIALIZATION (ZERO-CRASH GUARDED)
// ============================================================================

const memoryStorage = {};
const safeStorage = {
  getItem(key) {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        return window.localStorage.getItem(key);
      }
    } catch {
      // Fallback to in-memory storage if localStorage is blocked in sandboxed iframe
    }
    return Object.prototype.hasOwnProperty.call(memoryStorage, key) ? memoryStorage[key] : null;
  },
  setItem(key, value) {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(key, value);
        return;
      }
    } catch {
      // Fallback to in-memory storage
    }
    memoryStorage[key] = value;
  },
  removeItem(key) {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(key);
        return;
      }
    } catch {
      // Fallback to in-memory storage
    }
    delete memoryStorage[key];
  }
};

let firebaseApp = null;
let auth = null;
let db = null;
const appId = typeof __app_id !== 'undefined' && __app_id ? String(__app_id) : 'bgpro-erp-cloud';

try {
  if (typeof __firebase_config !== 'undefined' && __firebase_config) {
    const parsedConfig =
      typeof __firebase_config === 'string' ? JSON.parse(__firebase_config) : __firebase_config;
    if (parsedConfig && parsedConfig.apiKey) {
      firebaseApp = initializeApp(parsedConfig);
      auth = getAuth(firebaseApp);
      db = getFirestore(firebaseApp);
    }
  }
} catch {
  firebaseApp = null;
  auth = null;
  db = null;
}

const detectDeviceTag = () => {
  if (typeof window === 'undefined') return 'Web Terminal';
  const w = window.innerWidth;
  if (w < 640) return 'Mobile Device';
  if (w < 1024) return 'Tablet Device';
  return 'Desktop Terminal';
};

// ============================================================================
// 2. TOP-LEVEL ERROR BOUNDARY (PREVENTS BLANK SCREEN ON UNEXPECTED ERRORS)
// ============================================================================

class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMsg: '' };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, errorMsg: error?.message || 'Unexpected rendering error' };
  }

  handleReset = () => {
    try {
      [
        'bgpro_companies_v3',
        'bgpro_users_v3',
        'bgpro_coa_v3',
        'bgpro_bank_accounts_v3',
        'bgpro_parties_v3',
        'bgpro_items_v3',
        'bgpro_vouchers_v3',
        'bgpro_alerts_v3',
        'bgpro_session_cmp_v3',
        'bgpro_session_usr_v3'
      ].forEach((k) => safeStorage.removeItem(k));
    } catch {
      // Ignore
    }
    this.setState({ hasError: false, errorMsg: '' });
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-slate-900 border border-amber-500/30 rounded-2xl p-6 text-center space-y-4 shadow-2xl">
            <div className="w-12 h-12 rounded-xl bg-rose-500/20 text-rose-400 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h2 className="text-lg font-bold text-amber-300">BGpro Recovery Safeguard</h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              The workspace encountered an unexpected state ({this.state.errorMsg}). Click below to reset session cache and reload cleanly.
            </p>
            <button
              onClick={this.handleReset}
              className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs shadow-lg transition"
            >
              Reset &amp; Reload App
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

// ============================================================================
// 3. CONSTANTS, INDIAN STATES, GST SLABS & RBAC CONFIGURATION
// ============================================================================

const INDIAN_STATES = [
  { code: '19', name: 'West Bengal' },
  { code: '27', name: 'Maharashtra' },
  { code: '07', name: 'Delhi' },
  { code: '29', name: 'Karnataka' },
  { code: '33', name: 'Tamil Nadu' },
  { code: '24', name: 'Gujarat' },
  { code: '09', name: 'Uttar Pradesh' },
  { code: '36', name: 'Telangana' },
  { code: '08', name: 'Rajasthan' },
  { code: '21', name: 'Odisha' }
];

const GST_RATES = [0, 5, 12, 18, 28];

const ROLE_CONFIG = {
  CORE_ADMIN: {
    label: 'Core Admin',
    badge: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
    canEdit: true,
    canSoftDelete: true,
    canPurge: true,
    canDeleteAlerts: true,
    canManageUsers: true,
    isolated: false,
    modules: [
      'dashboard',
      'sales',
      'purchases',
      'returns',
      'proforma',
      'vouchers',
      'banking',
      'inventory',
      'parties',
      'coa',
      'reports',
      'users',
      'recycle'
    ]
  },
  CO_ADMIN: {
    label: 'Co-Admin',
    badge: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40',
    canEdit: true,
    canSoftDelete: true,
    canPurge: false,
    canDeleteAlerts: false,
    canManageUsers: true,
    isolated: false,
    modules: [
      'dashboard',
      'sales',
      'purchases',
      'returns',
      'proforma',
      'vouchers',
      'banking',
      'inventory',
      'parties',
      'coa',
      'reports',
      'users',
      'recycle'
    ]
  },
  ACCOUNTANT: {
    label: 'Accountant',
    badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
    canEdit: false,
    canSoftDelete: false,
    canPurge: false,
    canDeleteAlerts: false,
    canManageUsers: false,
    isolated: false,
    modules: [
      'dashboard',
      'sales',
      'purchases',
      'returns',
      'proforma',
      'vouchers',
      'banking',
      'inventory',
      'parties',
      'coa',
      'reports'
    ]
  },
  SALES_OP: {
    label: 'Sales Operator',
    badge: 'bg-sky-500/20 text-sky-300 border-sky-500/40',
    canEdit: false,
    canSoftDelete: false,
    canPurge: false,
    canDeleteAlerts: false,
    canManageUsers: false,
    isolated: true,
    modules: ['sales', 'proforma', 'returns', 'parties']
  },
  PURCHASE_OP: {
    label: 'Purchase Operator',
    badge: 'bg-purple-500/20 text-purple-300 border-purple-500/40',
    canEdit: false,
    canSoftDelete: false,
    canPurge: false,
    canDeleteAlerts: false,
    canManageUsers: false,
    isolated: true,
    modules: ['purchases', 'returns', 'parties']
  },
  STOCK_OP: {
    label: 'Stock Operator',
    badge: 'bg-teal-500/20 text-teal-300 border-teal-500/40',
    canEdit: false,
    canSoftDelete: false,
    canPurge: false,
    canDeleteAlerts: false,
    canManageUsers: false,
    isolated: true,
    modules: ['inventory']
  }
};

// ============================================================================
// 4. SEED DATA (MULTI-COMPANY INSTITUTIONAL DATASET)
// ============================================================================

const INITIAL_COMPANIES = [
  {
    id: 'CMP-101',
    password: '123',
    altPassword: '1234',
    name: 'Apex Traders & Co.',
    legalName: 'Apex Traders & Distributors Pvt. Ltd.',
    gstin: '19AABCA4821M1Z5',
    stateCode: '19',
    stateName: 'West Bengal',
    address: '42B, Brabourne Road, Dalhousie Square, Kolkata - 700001',
    phone: '+91 98300 41290',
    email: 'accounts@apextraders.in',
    fy: '2026-27',
    bankName: 'HDFC Bank Ltd. (Current A/c)',
    bankAc: '50200048192044',
    ifsc: 'HDFC0000014',
    openingCapital: 1340000,
    openingCash: 85000,
    openingBank: 465000
  },
  {
    id: 'CMP-102',
    password: '123',
    altPassword: '1234',
    name: 'Bengal Fresh Mart',
    legalName: 'Bengal Fresh Agro & Retail LLP',
    gstin: '19AAKFB9102R1Z8',
    stateCode: '19',
    stateName: 'West Bengal',
    address: 'Plot 18, Sector V, Salt Lake, Kolkata - 700091',
    phone: '+91 98311 77420',
    email: 'finance@bengalfresh.in',
    fy: '2026-27',
    bankName: 'ICICI Bank Ltd. (Current A/c)',
    bankAc: '000605031298',
    ifsc: 'ICIC0000006',
    openingCapital: 850000,
    openingCash: 60000,
    openingBank: 340000
  }
];

const INITIAL_USERS = [
  { companyId: 'CMP-101', id: 'ADM-01', password: '123', name: 'Primary Administrator', role: 'CORE_ADMIN', active: true },
  { companyId: 'CMP-102', id: 'ADM-01', password: '123', name: 'Primary Administrator', role: 'CORE_ADMIN', active: true }
];

const DEFAULT_COA = [
  { code: '1001', name: 'Cash-in-Hand', group: 'Current Assets', type: 'ASSET', normal: 'Dr', opening: 85000 },
  { code: '1002', name: 'HDFC Bank Current A/c', group: 'Bank Accounts', type: 'ASSET', normal: 'Dr', opening: 465000 },
  { code: '1100', name: 'Sundry Debtors (Receivables)', group: 'Current Assets', type: 'ASSET', normal: 'Dr', opening: 0 },
  { code: '1200', name: 'Closing Stock / Inventory', group: 'Current Assets', type: 'ASSET', normal: 'Dr', opening: 650000 },
  { code: '1300', name: 'Input CGST Receivable', group: 'Duties & Taxes (ITC)', type: 'ASSET', normal: 'Dr', opening: 0 },
  { code: '1301', name: 'Input SGST Receivable', group: 'Duties & Taxes (ITC)', type: 'ASSET', normal: 'Dr', opening: 0 },
  { code: '1302', name: 'Input IGST Receivable', group: 'Duties & Taxes (ITC)', type: 'ASSET', normal: 'Dr', opening: 0 },
  { code: '1500', name: 'Office Computers & ERP Hardware', group: 'Fixed Assets', type: 'ASSET', normal: 'Dr', opening: 140000 },
  { code: '2001', name: 'Sundry Creditors (Payables)', group: 'Current Liabilities', type: 'LIABILITY', normal: 'Cr', opening: 0 },
  { code: '2100', name: 'Output CGST Payable', group: 'Duties & Taxes', type: 'LIABILITY', normal: 'Cr', opening: 0 },
  { code: '2101', name: 'Output SGST Payable', group: 'Duties & Taxes', type: 'LIABILITY', normal: 'Cr', opening: 0 },
  { code: '2102', name: 'Output IGST Payable', group: 'Duties & Taxes', type: 'LIABILITY', normal: 'Cr', opening: 0 },
  { code: '2200', name: 'Salaries & Statutory Payable', group: 'Provisions', type: 'LIABILITY', normal: 'Cr', opening: 0 },
  { code: '3001', name: 'Proprietor / Share Capital', group: 'Capital Account', type: 'EQUITY', normal: 'Cr', opening: 1340000 },
  { code: '4001', name: 'Sales Revenue (Taxable & Exempt)', group: 'Direct Incomes', type: 'INCOME', normal: 'Cr', opening: 0 },
  { code: '4002', name: 'Sales Returns (Credit Note)', group: 'Direct Incomes', type: 'INCOME', normal: 'Dr', opening: 0 },
  { code: '4100', name: 'Discount Received & Misc Income', group: 'Indirect Incomes', type: 'INCOME', normal: 'Cr', opening: 0 },
  { code: '5001', name: 'Purchases Account', group: 'Direct Expenses', type: 'EXPENSE', normal: 'Dr', opening: 0 },
  { code: '5002', name: 'Purchase Returns (Debit Note)', group: 'Direct Expenses', type: 'EXPENSE', normal: 'Cr', opening: 0 },
  { code: '5003', name: 'Freight & Inward Logistics', group: 'Direct Expenses', type: 'EXPENSE', normal: 'Dr', opening: 0 },
  { code: '5101', name: 'Staff Salaries & Incentives', group: 'Indirect Expenses', type: 'EXPENSE', normal: 'Dr', opening: 0 },
  { code: '5102', name: 'Office Rent & Electricity', group: 'Indirect Expenses', type: 'EXPENSE', normal: 'Dr', opening: 0 },
  { code: '5103', name: 'Bank Charges & Gateway Fees', group: 'Indirect Expenses', type: 'EXPENSE', normal: 'Dr', opening: 0 },
  { code: '5104', name: 'Depreciation Expense', group: 'Indirect Expenses', type: 'EXPENSE', normal: 'Dr', opening: 0 }
];

const SEED_PARTIES = [];

const SEED_ITEMS = [];

const SEED_VOUCHERS = [];

const SEED_ALERTS = [];

// ============================================================================
// 5. UTILITY FUNCTIONS & DOUBLE-ENTRY BOOKKEEPING ENGINE
// ============================================================================

const formatINR = (num) => {
  const n = Number(num || 0);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2
  }).format(n);
};

const nowTimestamp = () => {
  const d = new Date();
  return (
    d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) +
    ', ' +
    d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
  );
};

const daysBetween = (dateStr) => {
  if (!dateStr) return 0;
  const d1 = new Date(dateStr);
  const d2 = new Date('2026-11-26');
  const diff = Math.floor((d2 - d1) / (1000 * 60 * 60 * 24));
  return Math.max(0, diff);
};

function buildDoubleEntryLedger(company, coaList, vouchers) {
  const postings = [];

  coaList.forEach((acc) => {
    let opAmt = Number(acc.opening || 0);
    if (company) {
      if (acc.code === '1001') opAmt = Number(company.openingCash ?? opAmt);
      if (acc.code === '1002') opAmt = Number(company.openingBank ?? opAmt);
      if (acc.code === '3001') opAmt = Number(company.openingCapital ?? opAmt);
    }
    if (opAmt > 0) {
      postings.push({
        id: `OP-${acc.code}`,
        date: '2026-04-01',
        voucherNo: 'OPENING',
        voucherType: 'OPENING',
        accountCode: acc.code,
        accountName: acc.name,
        particulars: 'Opening Balance b/f (FY 2026-27)',
        dr: acc.normal === 'Dr' ? opAmt : 0,
        cr: acc.normal === 'Cr' ? opAmt : 0,
        audit: { createdByName: 'System Seed', createdByRole: 'Core Engine', createdAt: '01 Apr 2026' }
      });
    }
  });

  const activeVouchers = vouchers.filter((v) => !v.deleted && v.type !== 'PROFORMA');

  activeVouchers.forEach((v) => {
    const pushEntry = (code, name, particulars, dr, cr) => {
      if (Number(dr) === 0 && Number(cr) === 0) return;
      postings.push({
        id: `${v.id}-${code}-${Math.random().toString(36).slice(2, 6)}`,
        voucherId: v.id,
        date: v.date,
        voucherNo: v.voucherNo,
        voucherType: v.type,
        accountCode: code,
        accountName: name,
        particulars,
        dr: Number(dr || 0),
        cr: Number(cr || 0),
        audit: v.audit
      });
    };

    if (v.type === 'SALES') {
      pushEntry('4001', 'Sales Revenue (Taxable & Exempt)', `Sales to ${v.partyName}`, 0, v.subTotal);
      if (v.gstApplicable) {
        pushEntry('2100', 'Output CGST Payable', `CGST on ${v.voucherNo}`, 0, v.cgstTotal);
        pushEntry('2101', 'Output SGST Payable', `SGST on ${v.voucherNo}`, 0, v.sgstTotal);
        pushEntry('2102', 'Output IGST Payable', `IGST on ${v.voucherNo}`, 0, v.igstTotal);
      }
      const paid = v.paymentMode === 'CASH' || v.paymentMode === 'BANK' ? v.grandTotal : Number(v.paidAmount || 0);
      const due = Math.max(0, v.grandTotal - paid);
      if (paid > 0) {
        if (v.paymentMode === 'CASH') {
          pushEntry('1001', 'Cash-in-Hand', `Cash received against ${v.voucherNo}`, paid, 0);
        } else {
          pushEntry('1002', 'HDFC Bank Current A/c', `Bank receipt against ${v.voucherNo}`, paid, 0);
        }
      }
      if (due > 0) {
        pushEntry('1100', 'Sundry Debtors (Receivables)', `Receivable from ${v.partyName}`, due, 0);
      }
    } else if (v.type === 'PURCHASE') {
      pushEntry('5001', 'Purchases Account', `Purchase from ${v.partyName}`, v.subTotal, 0);
      if (v.gstApplicable) {
        pushEntry('1300', 'Input CGST Receivable', `ITC CGST on ${v.voucherNo}`, v.cgstTotal, 0);
        pushEntry('1301', 'Input SGST Receivable', `ITC SGST on ${v.voucherNo}`, v.sgstTotal, 0);
        pushEntry('1302', 'Input IGST Receivable', `ITC IGST on ${v.voucherNo}`, v.igstTotal, 0);
      }
      const paid = v.paymentMode === 'CASH' || v.paymentMode === 'BANK' ? v.grandTotal : Number(v.paidAmount || 0);
      const due = Math.max(0, v.grandTotal - paid);
      if (paid > 0) {
        if (v.paymentMode === 'CASH') {
          pushEntry('1001', 'Cash-in-Hand', `Cash paid for ${v.voucherNo}`, 0, paid);
        } else {
          pushEntry('1002', 'HDFC Bank Current A/c', `Bank payment for ${v.voucherNo}`, 0, paid);
        }
      }
      if (due > 0) {
        pushEntry('2001', 'Sundry Creditors (Payables)', `Payable to ${v.partyName}`, 0, due);
      }
    } else if (v.type === 'SALES_RETURN') {
      pushEntry('4002', 'Sales Returns (Credit Note)', `Credit Note to ${v.partyName}`, v.subTotal, 0);
      if (v.gstApplicable) {
        pushEntry('2100', 'Output CGST Payable', `CGST reversal ${v.voucherNo}`, v.cgstTotal, 0);
        pushEntry('2101', 'Output SGST Payable', `SGST reversal ${v.voucherNo}`, v.sgstTotal, 0);
        pushEntry('2102', 'Output IGST Payable', `IGST reversal ${v.voucherNo}`, v.igstTotal, 0);
      }
      const targetAcc =
        v.paymentMode === 'CASH'
          ? ['1001', 'Cash-in-Hand']
          : v.paymentMode === 'BANK'
          ? ['1002', 'HDFC Bank Current A/c']
          : ['1100', 'Sundry Debtors (Receivables)'];
      pushEntry(targetAcc[0], targetAcc[1], `Credit Note adjustment ${v.voucherNo}`, 0, v.grandTotal);
    } else if (v.type === 'PURCHASE_RETURN') {
      pushEntry('5002', 'Purchase Returns (Debit Note)', `Debit Note to ${v.partyName}`, 0, v.subTotal);
      if (v.gstApplicable) {
        pushEntry('1300', 'Input CGST Receivable', `ITC CGST reversal ${v.voucherNo}`, 0, v.cgstTotal);
        pushEntry('1301', 'Input SGST Receivable', `ITC SGST reversal ${v.voucherNo}`, 0, v.sgstTotal);
        pushEntry('1302', 'Input IGST Receivable', `ITC IGST reversal ${v.voucherNo}`, 0, v.igstTotal);
      }
      const targetAcc =
        v.paymentMode === 'CASH'
          ? ['1001', 'Cash-in-Hand']
          : v.paymentMode === 'BANK'
          ? ['1002', 'HDFC Bank Current A/c']
          : ['2001', 'Sundry Creditors (Payables)'];
      pushEntry(targetAcc[0], targetAcc[1], `Debit Note adjustment ${v.voucherNo}`, v.grandTotal, 0);
    } else if (v.type === 'RECEIPT') {
      const cashOrBank = v.paymentMode === 'CASH' ? ['1001', 'Cash-in-Hand'] : ['1002', 'HDFC Bank Current A/c'];
      pushEntry(cashOrBank[0], cashOrBank[1], `Receipt from ${v.partyName} (${v.voucherNo})`, v.grandTotal, 0);
      pushEntry('1100', 'Sundry Debtors (Receivables)', `Cleared receivable ${v.partyName}`, 0, v.grandTotal);
    } else if (v.type === 'PAYMENT') {
      const cashOrBank = v.paymentMode === 'CASH' ? ['1001', 'Cash-in-Hand'] : ['1002', 'HDFC Bank Current A/c'];
      pushEntry('2001', 'Sundry Creditors (Payables)', `Paid to ${v.partyName} (${v.voucherNo})`, v.grandTotal, 0);
      pushEntry(cashOrBank[0], cashOrBank[1], `Payment to ${v.partyName}`, 0, v.grandTotal);
    } else if (v.type === 'CONTRA') {
      if (v.contraDirection === 'CASH_TO_BANK') {
        pushEntry('1002', 'HDFC Bank Current A/c', `Cash deposited to Bank (${v.voucherNo})`, v.grandTotal, 0);
        pushEntry('1001', 'Cash-in-Hand', `Cash deposited to Bank (${v.voucherNo})`, 0, v.grandTotal);
      } else {
        pushEntry('1001', 'Cash-in-Hand', `Cash withdrawn from Bank (${v.voucherNo})`, v.grandTotal, 0);
        pushEntry('1002', 'HDFC Bank Current A/c', `Cash withdrawn from Bank (${v.voucherNo})`, 0, v.grandTotal);
      }
    } else if (v.type === 'JOURNAL' && Array.isArray(v.journalLines)) {
      v.journalLines.forEach((line) => {
        pushEntry(line.accountCode, line.accountName, line.narration || v.notes || v.voucherNo, line.dr, line.cr);
      });
    }
  });

  return postings;
}

// ============================================================================
// 6. BRAND LOGO & AUDIT FOOTER COMPONENTS
// ============================================================================

const BGproLogo = ({ size = 'md', dark = true }) => {
  const dims = size === 'lg' ? 'w-12 h-12' : size === 'sm' ? 'w-8 h-8' : 'w-10 h-10';
  return (
    <div className="flex items-center gap-3 select-none">
      <div
        className={`relative ${dims} flex items-center justify-center rounded-xl bg-gradient-to-br from-slate-800 via-slate-900 to-black border border-amber-400/40 shadow-lg shadow-amber-500/10`}
      >
        <svg viewBox="0 0 64 64" className="w-4/5 h-4/5">
          <defs>
            <linearGradient id="bgGold" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FDE68A" />
              <stop offset="50%" stopColor="#F59E0B" />
              <stop offset="100%" stopColor="#B45309" />
            </linearGradient>
            <linearGradient id="bgSilver" x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#94A3B8" />
              <stop offset="50%" stopColor="#F8FAFC" />
              <stop offset="100%" stopColor="#CBD5E1" />
            </linearGradient>
          </defs>
          <polygon points="32,4 56,18 56,46 32,60 8,46 8,18" fill="none" stroke="url(#bgGold)" strokeWidth="2.8" />
          <text x="15" y="40" fontFamily="system-ui, sans-serif" fontWeight="900" fontSize="24" fill="url(#bgGold)">
            B
          </text>
          <text x="31" y="40" fontFamily="system-ui, sans-serif" fontWeight="900" fontSize="24" fill="url(#bgSilver)">
            G
          </text>
        </svg>
      </div>
      <div className="leading-tight">
        <div className="flex items-baseline gap-0.5">
          <span className="text-xl font-black tracking-tight bg-gradient-to-r from-amber-200 via-amber-400 to-yellow-500 bg-clip-text text-transparent">
            BG
          </span>
          <span
            className={`text-xl font-extrabold tracking-tight ${
              dark
                ? 'bg-gradient-to-r from-slate-100 via-slate-300 to-slate-400 bg-clip-text text-transparent'
                : 'text-slate-900'
            }`}
          >
            pro
          </span>
        </div>
        <div
          className={`text-[9px] font-bold tracking-[0.22em] uppercase ${
            dark ? 'text-amber-400/90' : 'text-slate-500'
          }`}
        >
          ACCOUNTING SOFTWARE
        </div>
      </div>
    </div>
  );
};

const EntryAuditFooter = ({ audit }) => {
  if (!audit) return null;
  return (
    <div className="mt-2.5 pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
      <div className="flex items-center gap-1.5">
        <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
        <span>
          Entered by: <strong className="text-slate-700">{audit.createdByName}</strong> ({audit.createdByRole})
          {audit.device ? <span className="text-indigo-600 font-medium"> via {audit.device}</span> : ''} •{' '}
          {audit.createdAt}
        </span>
      </div>
      {audit.editedByName && (
        <div className="flex items-center gap-1 text-amber-800 bg-amber-50 px-2 py-0.5 rounded">
          <Edit3 className="w-3 h-3" />
          <span>
            Edited by: <strong>{audit.editedByName}</strong> ({audit.editedByRole})
            {audit.editedDevice ? ` via ${audit.editedDevice}` : ''} • {audit.editedAt}
          </span>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// 7. MAIN WORKSPACE COMPONENT
// ============================================================================

function BGproWorkspace() {
  const deviceIdRef = useRef(`DEV-${Math.random().toString(36).substring(2, 7).toUpperCase()}`);
  const deviceLabel = useMemo(() => detectDeviceTag(), []);
  const isRemoteUpdateRef = useRef(false);

  const [fbUser, setFbUser] = useState(null);
  const [isOnline, setIsOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  const [syncStatus, setSyncStatus] = useState('SYNCED');
  const [pendingQueueCount, setPendingQueueCount] = useState(0);
  const [lastSyncedAt, setLastSyncedAt] = useState(() => nowTimestamp());
  const [showSyncDrawer, setShowSyncDrawer] = useState(false);
  const [activityFeed, setActivityFeed] = useState([
    {
      id: 'ACT-INIT',
      actor: 'Cloud Engine',
      device: 'Multi-Device Mesh',
      action: 'Real-time Cloud & Cross-Device Sync initialized',
      time: nowTimestamp()
    }
  ]);

  const loadJson = (key, fallback) => {
    try {
      const raw = safeStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  };

  const [companies, setCompanies] = useState(() => loadJson('bgpro_companies_v3', INITIAL_COMPANIES));
  const [users, setUsers] = useState(() => loadJson('bgpro_users_v3', INITIAL_USERS));
  const [coa, setCoa] = useState(() => loadJson('bgpro_coa_v3', DEFAULT_COA));
  const [bankAccounts, setBankAccounts] = useState(() => loadJson('bgpro_bank_accounts_v3', []));
  const [parties, setParties] = useState(() => loadJson('bgpro_parties_v3', SEED_PARTIES));
  const [items, setItems] = useState(() => loadJson('bgpro_items_v3', SEED_ITEMS));
  const [vouchers, setVouchers] = useState(() => loadJson('bgpro_vouchers_v3', SEED_VOUCHERS));
  const [alerts, setAlerts] = useState(() => loadJson('bgpro_alerts_v3', SEED_ALERTS));

  const [activeCompanyId, setActiveCompanyId] = useState(() => loadJson('bgpro_session_cmp_v3', null));
  const [activeUserId, setActiveUserId] = useState(() => loadJson('bgpro_session_usr_v3', null));

  const [authTab, setAuthTab] = useState('SELECT');
  const [cmpLoginId, setCmpLoginId] = useState('CMP-101');
  const [cmpLoginPass, setCmpLoginPass] = useState('1234');
  const [usrLoginId, setUsrLoginId] = useState('ADM-01');
  const [usrLoginPass, setUsrLoginPass] = useState('123');
  const [authError, setAuthError] = useState('');

  const [newCmp, setNewCmp] = useState({
    name: '',
    legalName: '',
    gstin: '',
    stateCode: '19',
    address: '',
    phone: '',
    email: '',
    password: '1234',
    adminName: '',
    adminPassword: '123',
    openingCash: 50000,
    openingBank: 250000
  });

  const [activeTab, setActiveTab] = useState('dashboard');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [toast, setToast] = useState(null);
  const [showAlertsDrawer, setShowAlertsDrawer] = useState(false);
  const [previewInvoice, setPreviewInvoice] = useState(null);

  const notify = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => {
      setToast((prev) => (prev && prev.msg === msg ? null : prev));
    }, 3600);
  };

  const currentCompany = useMemo(
    () => companies.find((c) => c.id === activeCompanyId) || null,
    [companies, activeCompanyId]
  );

  const currentUser = useMemo(
    () => users.find((u) => u.companyId === activeCompanyId && u.id === activeUserId) || null,
    [users, activeCompanyId, activeUserId]
  );

  const rolePerms = useMemo(
    () => (currentUser ? ROLE_CONFIG[currentUser.role] : null),
    [currentUser]
  );

  useEffect(() => {
    if (!auth) return;
    let unsub = () => {};
    const initAuth = async () => {
      try {
        if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
          await signInWithCustomToken(auth, __initial_auth_token);
        } else {
          await signInAnonymously(auth);
        }
      } catch {
        // Fallback smoothly
      }
    };
    initAuth();
    try {
      unsub = onAuthStateChanged(auth, (usr) => setFbUser(usr));
    } catch {
      // Ignore
    }
    return () => unsub();
  }, []);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      setSyncStatus('SYNCING');
      pushWorkspaceToCloud('Internet restored — syncing queued changes');
    };
    const handleOffline = () => {
      setIsOnline(false);
      setSyncStatus('OFFLINE_QUEUED');
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  });

  useEffect(() => {
    let bc = null;
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        bc = new BroadcastChannel('bgpro_realtime_mesh_v3');
        bc.onmessage = (event) => {
          const msg = event.data;
          if (!msg || msg.senderDeviceId === deviceIdRef.current) return;
          applyIncomingCloudPayload(msg.payload, msg.meta);
        };
      }
    } catch {
      // Ignore
    }

    if (!db || !fbUser) {
      return () => {
        if (bc) bc.close();
      };
    }

    let unsubSnapshot = () => {};
    try {
      const syncDocRef = doc(db, 'artifacts', appId, 'public', 'data', 'bgpro_cloud_sync', 'global_erp_state');
      unsubSnapshot = onSnapshot(
        syncDocRef,
        (snap) => {
          if (!snap.exists()) return;
          const data = snap.data();
          if (!data || !data.payload) return;
          if (data.senderDeviceId === deviceIdRef.current) {
            setSyncStatus('SYNCED');
            setPendingQueueCount(0);
            setLastSyncedAt(nowTimestamp());
            return;
          }
          applyIncomingCloudPayload(data.payload, data.meta);
        },
        () => {}
      );
    } catch {
      // Ignore
    }

    return () => {
      unsubSnapshot();
      if (bc) bc.close();
    };
  }, [fbUser]);

  const applyIncomingCloudPayload = (payload, meta) => {
    isRemoteUpdateRef.current = true;
    try {
      if (payload.companies) setCompanies(payload.companies);
      if (payload.users) setUsers(payload.users);
      if (payload.coa) setCoa(payload.coa);
      if (payload.bankAccounts) setBankAccounts(payload.bankAccounts);
      if (payload.parties) setParties(payload.parties);
      if (payload.items) setItems(payload.items);
      if (payload.vouchers) setVouchers(payload.vouchers);
      if (payload.alerts) setAlerts(payload.alerts);

      const stamp = nowTimestamp();
      setLastSyncedAt(stamp);
      setSyncStatus('SYNCED');
      setPendingQueueCount(0);

      if (meta) {
        setActivityFeed((prev) => [
          {
            id: `ACT-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            actor: meta.actor || 'Remote User',
            device: meta.device || 'Remote Device',
            action: meta.action || 'Synced live ledger update',
            time: stamp
          },
          ...prev.slice(0, 29)
        ]);
        notify(`Live Sync from ${meta.actor} (${meta.device}): ${meta.action}`);
      }
    } finally {
      setTimeout(() => {
        isRemoteUpdateRef.current = false;
      }, 150);
    }
  };

  const pushWorkspaceToCloud = async (actionDesc = 'Real-time state synchronized') => {
    const payload = { companies, users, coa, bankAccounts, parties, items, vouchers, alerts };
    const actorName = currentUser ? `${currentUser.name} (${currentUser.id})` : 'Vault Operator';
    const meta = {
      actor: actorName,
      device: `${deviceLabel} • ${deviceIdRef.current}`,
      action: actionDesc,
      timestamp: nowTimestamp()
    };

    setActivityFeed((prev) => [
      {
        id: `ACT-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        actor: actorName,
        device: `${deviceLabel} (This Device)`,
        action: actionDesc,
        time: meta.timestamp
      },
      ...prev.slice(0, 29)
    ]);

    try {
      if (typeof BroadcastChannel !== 'undefined') {
        const bc = new BroadcastChannel('bgpro_realtime_mesh_v3');
        bc.postMessage({ senderDeviceId: deviceIdRef.current, payload, meta });
        bc.close();
      }
    } catch {
      // Ignore
    }

    if (!isOnline) {
      setSyncStatus('OFFLINE_QUEUED');
      setPendingQueueCount((c) => c + 1);
      return;
    }

    setSyncStatus('SYNCING');
    if (db && fbUser) {
      try {
        const syncDocRef = doc(db, 'artifacts', appId, 'public', 'data', 'bgpro_cloud_sync', 'global_erp_state');
        await setDoc(syncDocRef, {
          senderDeviceId: deviceIdRef.current,
          updatedAt: Date.now(),
          meta,
          payload
        });
        setSyncStatus('SYNCED');
        setPendingQueueCount(0);
        setLastSyncedAt(nowTimestamp());
      } catch {
        setSyncStatus('OFFLINE_QUEUED');
        setPendingQueueCount((c) => c + 1);
      }
    } else {
      setTimeout(() => {
        setSyncStatus('SYNCED');
        setLastSyncedAt(nowTimestamp());
      }, 250);
    }
  };

  useEffect(() => {
    safeStorage.setItem('bgpro_companies_v3', JSON.stringify(companies));
    safeStorage.setItem('bgpro_users_v3', JSON.stringify(users));
    safeStorage.setItem('bgpro_coa_v3', JSON.stringify(coa));
    safeStorage.setItem('bgpro_bank_accounts_v3', JSON.stringify(bankAccounts));
    safeStorage.setItem('bgpro_parties_v3', JSON.stringify(parties));
    safeStorage.setItem('bgpro_items_v3', JSON.stringify(items));
    safeStorage.setItem('bgpro_vouchers_v3', JSON.stringify(vouchers));
    safeStorage.setItem('bgpro_alerts_v3', JSON.stringify(alerts));

    if (!isRemoteUpdateRef.current) {
      pushWorkspaceToCloud('Ledger & Master Data Sync');
    }
  }, [companies, users, coa, bankAccounts, parties, items, vouchers, alerts]);

  useEffect(() => {
    safeStorage.setItem('bgpro_session_cmp_v3', JSON.stringify(activeCompanyId));
    safeStorage.setItem('bgpro_session_usr_v3', JSON.stringify(activeUserId));
  }, [activeCompanyId, activeUserId]);

  useEffect(() => {
    if (rolePerms && !rolePerms.modules.includes(activeTab)) {
      setActiveTab(rolePerms.modules[0]);
    }
  }, [rolePerms, activeTab]);

  // ============================================================================
  // 8. AUTHENTICATION HANDLERS
  // ============================================================================

  const handleCompanyVerify = (e) => {
    e?.preventDefault();
    setAuthError('');
    const found = companies.find(
      (c) =>
        c.id.toUpperCase() === cmpLoginId.trim().toUpperCase() &&
        (c.password === cmpLoginPass || c.altPassword === cmpLoginPass)
    );
    if (!found) {
      setAuthError('Invalid Company ID or Security Password (Try CMP-101 / 1234).');
      return;
    }
    setActiveCompanyId(found.id);
    setUsrLoginId('ADM-01');
    setUsrLoginPass('123');
    notify(`Connected to ${found.name} (${found.id})`);
  };

  const handleRegisterCompany = (e) => {
    e.preventDefault();
    setAuthError('');
    if (!newCmp.name.trim() || !newCmp.adminName.trim()) {
      setAuthError('Company Name and Core Admin Name are required.');
      return;
    }
    const nextId = `CMP-${101 + companies.length}`;
    const st = INDIAN_STATES.find((s) => s.code === newCmp.stateCode) || INDIAN_STATES[0];
    const opCash = Number(newCmp.openingCash || 0);
    const opBank = Number(newCmp.openingBank || 0);

    const createdCmp = {
      id: nextId,
      password: newCmp.password || '1234',
      altPassword: '123',
      name: newCmp.name.trim(),
      legalName: newCmp.legalName.trim() || newCmp.name.trim(),
      gstin: newCmp.gstin.trim().toUpperCase() || 'URP',
      stateCode: st.code,
      stateName: st.name,
      address: newCmp.address.trim() || 'India',
      phone: newCmp.phone.trim() || '+91 90000 00000',
      email: newCmp.email.trim() || 'accounts@company.in',
      fy: '2026-27',
      bankName: 'Primary Current Bank A/c',
      bankAc: '50200099887766',
      ifsc: 'HDFC0000001',
      openingCapital: opCash + opBank + 650000 + 140000,
      openingCash: opCash,
      openingBank: opBank
    };

    const createdAdmin = {
      companyId: nextId,
      id: 'ADM-01',
      password: newCmp.adminPassword || '123',
      name: newCmp.adminName.trim(),
      role: 'CORE_ADMIN',
      active: true
    };

    setCompanies((prev) => [...prev, createdCmp]);
    setUsers((prev) => [...prev, createdAdmin]);
    setActiveCompanyId(nextId);
    setActiveUserId('ADM-01');
    notify(`Company ${createdCmp.name} (${nextId}) provisioned!`);
  };

  const handleStaffLogin = (e) => {
    e?.preventDefault();
    setAuthError('');
    const usr = users.find(
      (u) =>
        u.companyId === activeCompanyId &&
        u.id.toUpperCase() === usrLoginId.trim().toUpperCase() &&
        u.password === usrLoginPass
    );
    if (!usr) {
      setAuthError('Invalid Staff ID or Password (Default password: 123).');
      return;
    }
    if (!usr.active) {
      setAuthError('This staff account is suspended by Core Admin.');
      return;
    }
    setActiveUserId(usr.id);
    setActiveTab(ROLE_CONFIG[usr.role].modules[0]);
    notify(`Signed in as ${usr.name} (${ROLE_CONFIG[usr.role].label})`);
  };

  const handleSwitchStaff = () => {
    setActiveUserId(null);
    setAuthError('');
  };

  const handleFullLogout = () => {
    setActiveUserId(null);
    setActiveCompanyId(null);
    setAuthError('');
  };

  // ============================================================================
  // 9. COMPANY-SCOPED & ROLE-ISOLATED DATA SELECTORS
  // ============================================================================

  const companyVouchersAll = useMemo(
    () => vouchers.filter((v) => v.companyId === activeCompanyId),
    [vouchers, activeCompanyId]
  );

  const activeVouchers = useMemo(() => {
    const nonDeleted = companyVouchersAll.filter((v) => !v.deleted);
    if (rolePerms?.isolated && currentUser) {
      return nonDeleted.filter((v) => v.audit?.createdById === currentUser.id);
    }
    return nonDeleted;
  }, [companyVouchersAll, rolePerms, currentUser]);

  const deletedVouchers = useMemo(
    () => companyVouchersAll.filter((v) => v.deleted),
    [companyVouchersAll]
  );

  const companyParties = useMemo(
    () => parties.filter((p) => p.companyId === activeCompanyId),
    [parties, activeCompanyId]
  );

  const companyItems = useMemo(
    () => items.filter((i) => i.companyId === activeCompanyId),
    [items, activeCompanyId]
  );

  const companyAlerts = useMemo(
    () => alerts.filter((a) => a.companyId === activeCompanyId && !a.deleted),
    [alerts, activeCompanyId]
  );

  const deletedAlerts = useMemo(
    () => alerts.filter((a) => a.companyId === activeCompanyId && a.deleted),
    [alerts, activeCompanyId]
  );

  const ledgerPostings = useMemo(
    () => buildDoubleEntryLedger(currentCompany, coa, companyVouchersAll),
    [currentCompany, coa, companyVouchersAll]
  );

  const trialBalance = useMemo(() => {
    const map = {};
    coa.forEach((c) => {
      map[c.code] = { ...c, totalDr: 0, totalCr: 0, closingDr: 0, closingCr: 0, netBalance: 0 };
    });

    ledgerPostings.forEach((p) => {
      if (!map[p.accountCode]) {
        map[p.accountCode] = {
          code: p.accountCode,
          name: p.accountName,
          group: 'General',
          type: 'ASSET',
          normal: 'Dr',
          totalDr: 0,
          totalCr: 0,
          closingDr: 0,
          closingCr: 0,
          netBalance: 0
        };
      }
      map[p.accountCode].totalDr += Number(p.dr || 0);
      map[p.accountCode].totalCr += Number(p.cr || 0);
    });

    let grandDr = 0;
    let grandCr = 0;

    const rows = Object.values(map).map((r) => {
      const diff = r.totalDr - r.totalCr;
      const closingDr = diff > 0 ? diff : 0;
      const closingCr = diff < 0 ? Math.abs(diff) : 0;
      grandDr += closingDr;
      grandCr += closingCr;
      return { ...r, closingDr, closingCr, netBalance: diff };
    });

    return { rows, grandDr, grandCr };
  }, [coa, ledgerPostings]);

  // ============================================================================
  // 10. VOUCHER CRUD, PROFORMA CONVERSION & RECYCLE BIN ACTIONS
  // ============================================================================

  const saveVoucher = (voucherData, isEdit = false) => {
    const auditStamp = isEdit
      ? {
          ...voucherData.audit,
          editedById: currentUser.id,
          editedByName: currentUser.name,
          editedByRole: rolePerms.label,
          editedDevice: deviceLabel,
          editedAt: nowTimestamp()
        }
      : {
          createdById: currentUser.id,
          createdByName: currentUser.name,
          createdByRole: rolePerms.label,
          device: deviceLabel,
          createdAt: nowTimestamp()
        };

    const finalVoucher = {
      ...voucherData,
      companyId: activeCompanyId,
      deleted: false,
      audit: auditStamp
    };

    if (isEdit) {
      setVouchers((prev) => prev.map((v) => (v.id === finalVoucher.id ? finalVoucher : v)));
      notify(`Voucher ${finalVoucher.voucherNo} updated & logged.`);
    } else {
      setVouchers((prev) => [finalVoucher, ...prev]);

      if (['SALES', 'PURCHASE', 'SALES_RETURN', 'PURCHASE_RETURN'].includes(finalVoucher.type)) {
        setItems((prevItems) =>
          prevItems.map((itm) => {
            const line = (finalVoucher.items || []).find((l) => l.itemId === itm.id);
            if (!line) return itm;
            const qty = Number(line.qty || 0);
            let delta = 0;
            if (finalVoucher.type === 'SALES' || finalVoucher.type === 'PURCHASE_RETURN') delta = -qty;
            if (finalVoucher.type === 'PURCHASE') delta = qty;
            if (finalVoucher.type === 'SALES_RETURN') {
              delta = finalVoucher.stockCondition === 'DAMAGED' ? 0 : qty;
            }
            return { ...itm, stock: Math.max(0, Number(itm.stock) + delta) };
          })
        );
      }
      notify(`Voucher ${finalVoucher.voucherNo} posted to Double-Entry Ledger.`);
    }
  };

  const convertProformaToInvoice = (proforma) => {
    const salesCount = companyVouchersAll.filter((v) => v.type === 'SALES').length + 1;
    const invNo = `INV/26-27/${String(salesCount).padStart(3, '0')}`;
    const newInvoice = {
      ...proforma,
      id: `VCH-${Date.now()}`,
      voucherNo: invNo,
      type: 'SALES',
      date: '2026-11-26',
      dueDate: '2026-12-26',
      notes: `Converted from Proforma ${proforma.voucherNo}. ${proforma.notes || ''}`,
      audit: {
        createdById: currentUser.id,
        createdByName: currentUser.name,
        createdByRole: rolePerms.label,
        device: deviceLabel,
        createdAt: nowTimestamp()
      }
    };

    setVouchers((prev) => [
      newInvoice,
      ...prev.map((v) => (v.id === proforma.id ? { ...v, converted: true, convertedInvNo: invNo } : v))
    ]);

    setItems((prevItems) =>
      prevItems.map((itm) => {
        const line = (proforma.items || []).find((l) => l.itemId === itm.id);
        if (!line) return itm;
        return { ...itm, stock: Math.max(0, Number(itm.stock) - Number(line.qty || 0)) };
      })
    );

    notify(`Proforma ${proforma.voucherNo} converted to Tax Invoice ${invNo}!`);
  };

  const softDeleteVoucher = (voucher) => {
    if (!rolePerms?.canSoftDelete) {
      notify('Access Denied: Only Admins can delete vouchers.', 'error');
      return;
    }
    setVouchers((prev) =>
      prev.map((v) =>
        v.id === voucher.id
          ? {
              ...v,
              deleted: true,
              deletedBy: `${currentUser.name} (${rolePerms.label})`,
              deletedAt: nowTimestamp()
            }
          : v
      )
    );
    notify(`Moved ${voucher.voucherNo} to Recycle Bin.`);
  };

  const restoreVoucher = (voucherId) => {
    setVouchers((prev) => prev.map((v) => (v.id === voucherId ? { ...v, deleted: false } : v)));
    notify('Voucher restored from Recycle Bin.');
  };

  const purgeVoucher = (voucherId) => {
    if (!rolePerms?.canPurge) {
      notify('Only Core Admin can permanently purge records.', 'error');
      return;
    }
    setVouchers((prev) => prev.filter((v) => v.id !== voucherId));
    notify('Voucher permanently purged.');
  };

  const toggleBrsClearance = (voucherId) => {
    setVouchers((prev) =>
      prev.map((v) =>
        v.id === voucherId
          ? {
              ...v,
              brsCleared: !v.brsCleared,
              brsDate: !v.brsCleared ? '2026-11-26' : ''
            }
          : v
      )
    );
    notify('Bank Reconciliation status updated.');
  };

  // ============================================================================
  // 11. TWO-STEP AUTHENTICATION GATEWAY UI
  // ============================================================================

  if (!currentCompany || !currentUser) {
    const companyUsers = users.filter((u) => u.companyId === activeCompanyId);

    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-between p-4 sm:p-8">
        {toast && (
          <div className="fixed top-4 right-4 z-50 bg-slate-900 border border-amber-400/50 text-white px-4 py-3 rounded-xl shadow-2xl text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{toast.msg}</span>
          </div>
        )}

        <div className="max-w-5xl w-full mx-auto my-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-5 space-y-6">
            <BGproLogo size="lg" dark />
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white leading-snug">
              Institutional Double-Entry ERP &amp; GST Compliance Suite
            </h1>
            <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
              Multi-company statutory accounting with automated CGST/SGST/IGST ledgers, Bank Reconciliation (BRS), Party Ageing, and real-time multi-device cloud synchronization.
            </p>

            <div className="space-y-2.5 text-xs">
              <div className="flex items-center gap-2.5 text-slate-300 bg-slate-900/90 border border-slate-800 p-3 rounded-xl">
                <ShieldCheck className="w-4 h-4 text-amber-400 shrink-0" />
                <span>Two-Step Zero-Trust Company Vault &amp; RBAC Staff Gateway</span>
              </div>
              <div className="flex items-center gap-2.5 text-slate-300 bg-slate-900/90 border border-slate-800 p-3 rounded-xl">
                <Cloud className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Live Multi-Device Sync across Desktop, Tablet &amp; Mobile</span>
              </div>
              <div className="flex items-center gap-2.5 text-slate-300 bg-slate-900/90 border border-slate-800 p-3 rounded-xl">
                <Scale className="w-4 h-4 text-sky-400 shrink-0" />
                <span>Balanced Trial Balance, Trading &amp; P&amp;L, Balance Sheet &amp; GSTR-1/3B</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl">
            {!currentCompany ? (
              <div className="space-y-5">
                <div className="flex items-center justify-between border-b border-slate-800 pb-4">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-widest text-amber-400">
                      Step 1 of 2 • Company Vault
                    </span>
                    <h2 className="text-lg font-bold text-white mt-0.5">Select or Register Entity</h2>
                  </div>
                  <div className="flex bg-slate-950 p-1 rounded-xl border border-slate-800 text-xs font-bold">
                    <button
                      type="button"
                      onClick={() => {
                        setAuthTab('SELECT');
                        setAuthError('');
                      }}
                      className={`px-3 py-1.5 rounded-lg transition ${
                        authTab === 'SELECT' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Vault Login
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAuthTab('REGISTER');
                        setAuthError('');
                      }}
                      className={`px-3 py-1.5 rounded-lg transition ${
                        authTab === 'REGISTER' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      + New Company
                    </button>
                  </div>
                </div>

                {authError && (
                  <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-300 text-xs">
                    {authError}
                  </div>
                )}

                {authTab === 'SELECT' ? (
                  <form onSubmit={handleCompanyVerify} className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {companies.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            setCmpLoginId(c.id);
                            setCmpLoginPass('1234');
                            setAuthError('');
                          }}
                          className={`text-left p-3 rounded-xl border transition ${
                            cmpLoginId.toUpperCase() === c.id
                              ? 'bg-amber-500/10 border-amber-400/60'
                              : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-mono text-xs font-bold text-amber-400">{c.id}</span>
                            <span className="text-[10px] text-slate-400">FY {c.fy}</span>
                          </div>
                          <div className="text-xs font-bold text-white mt-1 truncate">{c.name}</div>
                          <div className="text-[10px] font-mono text-slate-400 mt-0.5">{c.gstin}</div>
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div>
                        <label className="block text-slate-400 font-semibold mb-1">Company Vault ID</label>
                        <input
                          type="text"
                          required
                          value={cmpLoginId}
                          onChange={(e) => setCmpLoginId(e.target.value)}
                          placeholder="CMP-101"
                          className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white font-mono uppercase focus:border-amber-400 outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-slate-400 font-semibold mb-1">Vault Password (1234)</label>
                        <input
                          type="password"
                          required
                          value={cmpLoginPass}
                          onChange={(e) => setCmpLoginPass(e.target.value)}
                          placeholder="••••"
                          className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white focus:border-amber-400 outline-none"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-extrabold text-xs tracking-wide shadow-lg transition flex items-center justify-center gap-2"
                    >
                      <Building2 className="w-4 h-4" /> Unlock Company Vault →
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleRegisterCompany} className="space-y-3 text-xs">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-slate-400 mb-1">Trade / Brand Name *</label>
                        <input
                          type="text"
                          required
                          value={newCmp.name}
                          onChange={(e) => setNewCmp({ ...newCmp, name: e.target.value })}
                          placeholder="e.g. Metro Pharma Ltd"
                          className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-slate-400 mb-1">GSTIN (15-Digit)</label>
                        <input
                          type="text"
                          maxLength={15}
                          value={newCmp.gstin}
                          onChange={(e) => setNewCmp({ ...newCmp, gstin: e.target.value })}
                          placeholder="19AABCM1234F1Z5"
                          className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white font-mono uppercase"
                        />
                      </div>
                      <div>
                        <label className="block text-slate-400 mb-1">Home State</label>
                        <select
                          value={newCmp.stateCode}
                          onChange={(e) => setNewCmp({ ...newCmp, stateCode: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
                        >
                          {INDIAN_STATES.map((s) => (
                            <option key={s.code} value={s.code}>
                              {s.name} ({s.code})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-slate-400 mb-1">Vault Password</label>
                        <input
                          type="text"
                          required
                          value={newCmp.password}
                          onChange={(e) => setNewCmp({ ...newCmp, password: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-slate-400 mb-1">Core Admin Full Name *</label>
                        <input
                          type="text"
                          required
                          value={newCmp.adminName}
                          onChange={(e) => setNewCmp({ ...newCmp, adminName: e.target.value })}
                          placeholder="Managing Partner Name"
                          className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-slate-400 mb-1">Core Admin Password</label>
                        <input
                          type="text"
                          required
                          value={newCmp.adminPassword}
                          onChange={(e) => setNewCmp({ ...newCmp, adminPassword: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
                        />
                      </div>
                    </div>
                    <button
                      type="submit"
                      className="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs shadow-lg"
                    >
                      Provision Company &amp; Launch ERP
                    </button>
                  </form>
                )}
              </div>
            ) : (
              <div className="space-y-5">
                <div className="flex items-center justify-between border-b border-slate-800 pb-4">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-widest text-emerald-400">
                      Step 2 of 2 • Connected to {currentCompany.name} ({currentCompany.id})
                    </span>
                    <h2 className="text-lg font-bold text-white mt-0.5">Staff &amp; Role Authentication</h2>
                  </div>
                  <button
                    type="button"
                    onClick={handleFullLogout}
                    className="text-xs text-slate-400 hover:text-amber-400 underline"
                  >
                    Switch Company
                  </button>
                </div>

                {authError && (
                  <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-300 text-xs">
                    {authError}
                  </div>
                )}

                <div>
                  <div className="text-[11px] font-semibold text-slate-400 mb-2">
                    1-Tap Role Credentials (Default Password: <span className="text-amber-400 font-mono">123</span>):
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1">
                    {companyUsers.map((u) => {
                      const rc = ROLE_CONFIG[u.role];
                      return (
                        <button
                          key={u.id}
                          type="button"
                          onClick={() => {
                            setUsrLoginId(u.id);
                            setUsrLoginPass('123');
                            setAuthError('');
                          }}
                          className={`p-2.5 rounded-xl border text-left transition flex items-center justify-between ${
                            usrLoginId.toUpperCase() === u.id
                              ? 'bg-amber-500/15 border-amber-400'
                              : 'bg-slate-950/70 border-slate-800 hover:border-slate-700'
                          }`}
                        >
                          <div>
                            <div className="text-xs font-bold text-white">{u.name}</div>
                            <div className="text-[10px] font-mono text-slate-400">{u.id}</div>
                          </div>
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${rc.badge}`}>
                            {rc.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <form onSubmit={handleStaffLogin} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div>
                      <label className="block text-slate-400 font-semibold mb-1">Staff User ID</label>
                      <input
                        type="text"
                        required
                        value={usrLoginId}
                        onChange={(e) => setUsrLoginId(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white font-mono uppercase focus:border-amber-400 outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-400 font-semibold mb-1">Staff PIN / Password</label>
                      <input
                        type="password"
                        required
                        value={usrLoginPass}
                        onChange={(e) => setUsrLoginPass(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white focus:border-amber-400 outline-none"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-extrabold text-xs tracking-wide shadow-lg transition flex items-center justify-center gap-2"
                  >
                    <UserCheck className="w-4 h-4" /> Enter BGpro ERP Workspace
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>

        <div className="text-center text-[11px] text-slate-500 pt-6">
          BGpro Accounting Software • Institutional Double-Entry Bookkeeping, GST Compliance &amp; Multi-Device Sync
        </div>
      </div>
    );
  }

  // ============================================================================
  // 12. AUTHENTICATED MAIN ERP SHELL
  // ============================================================================

  const NAV_ITEMS = [
    { id: 'dashboard', label: 'Executive Dashboard', icon: LayoutDashboard },
    { id: 'sales', label: 'Sales & Tax Invoices', icon: ShoppingBag },
    { id: 'purchases', label: 'Purchases & ITC Bills', icon: ShoppingCart },
    { id: 'proforma', label: 'Proforma / Quotations', icon: FileText },
    { id: 'returns', label: 'Credit & Debit Notes', icon: RotateCcw },
    { id: 'vouchers', label: 'Journal, Receipt & Contra', icon: ArrowLeftRight },
    { id: 'banking', label: 'Bank, Cash & BRS', icon: Landmark },
    { id: 'inventory', label: 'Goods Stock & HSN', icon: Package },
    { id: 'parties', label: 'Party Account & Ageing', icon: Users },
    { id: 'coa', label: 'Chart of Accounts & GL', icon: BookOpen },
    { id: 'reports', label: 'P&L, BS, TB & GSTR', icon: FileSpreadsheet },
    { id: 'users', label: 'Staff & RBAC Control', icon: ShieldCheck },
    { id: 'recycle', label: `Recycle Bin (${deletedVouchers.length + deletedAlerts.length})`, icon: Trash2 }
  ].filter((item) => rolePerms.modules.includes(item.id));

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 flex flex-col lg:flex-row">
      {toast && (
        <div
          className={`fixed bottom-4 right-4 z-50 px-4 py-3 rounded-xl shadow-2xl text-xs font-bold flex items-center gap-2 border ${
            toast.type === 'error'
              ? 'bg-rose-950 text-rose-200 border-rose-500/50'
              : 'bg-slate-900 text-amber-300 border-amber-400/50'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toast.msg}</span>
        </div>
      )}

      {mobileNavOpen && (
        <div
          onClick={() => setMobileNavOpen(false)}
          className="fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-xs lg:hidden"
        />
      )}

      <aside
        className={`fixed lg:sticky top-0 left-0 z-40 h-screen w-68 bg-slate-950 text-slate-200 flex flex-col border-r border-slate-800 transition-transform duration-200 ${
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="p-4 border-b border-slate-800 flex items-center justify-between">
          <BGproLogo size="sm" dark />
          <button
            onClick={() => setMobileNavOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3.5 mx-3 mt-3 rounded-2xl bg-slate-900 border border-slate-800 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono font-bold text-amber-400">{currentCompany.id}</span>
            <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${rolePerms.badge}`}>
              {rolePerms.label}
            </span>
          </div>
          <div className="text-xs font-extrabold text-white truncate">{currentCompany.name}</div>
          <div className="text-[11px] text-slate-400 truncate">
            {currentUser.name} ({currentUser.id})
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileNavOpen(false);
                }}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition ${
                  active
                    ? 'bg-gradient-to-r from-amber-400 to-amber-500 text-slate-950 font-extrabold shadow'
                    : 'text-slate-300 hover:bg-slate-900 hover:text-white'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-slate-950' : 'text-slate-400'}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-800 grid grid-cols-2 gap-2 text-[11px] font-bold">
          <button
            onClick={handleSwitchStaff}
            className="py-2 px-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-300 border border-slate-700 flex items-center justify-center gap-1"
          >
            <KeyRound className="w-3.5 h-3.5" /> Switch User
          </button>
          <button
            onClick={handleFullLogout}
            className="py-2 px-2.5 rounded-xl bg-rose-950/60 hover:bg-rose-900/70 text-rose-300 border border-rose-800/60 flex items-center justify-center gap-1"
          >
            <LogOut className="w-3.5 h-3.5" /> Exit Vault
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-xs border-b border-slate-200 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-slate-200 text-slate-700"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div>
              <h1 className="text-sm sm:text-base font-extrabold text-slate-900">
                {NAV_ITEMS.find((n) => n.id === activeTab)?.label || 'Workspace'}
              </h1>
              <p className="text-[11px] text-slate-500 hidden sm:block">
                GSTIN: <span className="font-mono font-semibold text-slate-700">{currentCompany.gstin}</span> • FY{' '}
                {currentCompany.fy} • {currentCompany.stateName} ({currentCompany.stateCode})
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              onClick={() => setShowSyncDrawer(true)}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-[11px] font-bold border transition ${
                syncStatus === 'OFFLINE_QUEUED'
                  ? 'bg-rose-50 text-rose-700 border-rose-200'
                  : syncStatus === 'SYNCING'
                  ? 'bg-amber-50 text-amber-800 border-amber-200'
                  : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
              }`}
              title="Multi-Device Cloud Sync Activity"
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  syncStatus === 'OFFLINE_QUEUED'
                    ? 'bg-rose-500'
                    : syncStatus === 'SYNCING'
                    ? 'bg-amber-500 animate-ping'
                    : 'bg-emerald-500 animate-pulse'
                }`}
              />
              {syncStatus === 'OFFLINE_QUEUED' ? (
                <>
                  <CloudOff className="w-3.5 h-3.5" />
                  <span>OFFLINE ({pendingQueueCount})</span>
                </>
              ) : syncStatus === 'SYNCING' ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>SYNCING...</span>
                </>
              ) : (
                <>
                  <Cloud className="w-3.5 h-3.5 text-emerald-600" />
                  <span className="hidden sm:inline">LIVE CLOUD SYNC</span>
                  <span className="sm:hidden">LIVE</span>
                </>
              )}
            </button>

            {rolePerms.isolated && (
              <span className="hidden xl:inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                <Lock className="w-3 h-3" /> Isolated Operator Scope
              </span>
            )}

            <button
              onClick={() => setShowAlertsDrawer(true)}
              className="relative p-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700"
              title="System & Statutory Reminders"
            >
              <Bell className="w-4 h-4" />
              {companyAlerts.length > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center">
                  {companyAlerts.length}
                </span>
              )}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
          {activeTab === 'dashboard' && (
            <DashboardModule
              company={currentCompany}
              vouchers={activeVouchers}
              items={companyItems}
              trialBalance={trialBalance}
              activityFeed={activityFeed}
              onNavigate={setActiveTab}
              onPreview={setPreviewInvoice}
            />
          )}

          {activeTab === 'sales' && (
            <VoucherBuilderAndRegister
              mode="SALES"
              company={currentCompany}
              vouchers={activeVouchers}
              parties={companyParties}
              items={companyItems}
              rolePerms={rolePerms}
              onSave={saveVoucher}
              onDelete={softDeleteVoucher}
              onPreview={setPreviewInvoice}
            />
          )}

          {activeTab === 'purchases' && (
            <VoucherBuilderAndRegister
              mode="PURCHASE"
              company={currentCompany}
              vouchers={activeVouchers}
              parties={companyParties}
              items={companyItems}
              rolePerms={rolePerms}
              onSave={saveVoucher}
              onDelete={softDeleteVoucher}
              onPreview={setPreviewInvoice}
            />
          )}

          {activeTab === 'proforma' && (
            <VoucherBuilderAndRegister
              mode="PROFORMA"
              company={currentCompany}
              vouchers={activeVouchers}
              parties={companyParties}
              items={companyItems}
              rolePerms={rolePerms}
              onSave={saveVoucher}
              onDelete={softDeleteVoucher}
              onPreview={setPreviewInvoice}
              onConvertProforma={convertProformaToInvoice}
            />
          )}

          {activeTab === 'returns' && (
            <ReturnsModule
              company={currentCompany}
              vouchers={activeVouchers}
              parties={companyParties}
              items={companyItems}
              rolePerms={rolePerms}
              onSave={saveVoucher}
              onDelete={softDeleteVoucher}
            />
          )}

          {activeTab === 'vouchers' && (
            <AccountingVouchersModule
              company={currentCompany}
              coa={coa}
              parties={companyParties}
              vouchers={activeVouchers}
              rolePerms={rolePerms}
              onSave={saveVoucher}
              onDelete={softDeleteVoucher}
            />
          )}

          {activeTab === 'banking' && (
            <BankingBrsModule
              company={currentCompany}
              bankAccounts={bankAccounts}
              setBankAccounts={setBankAccounts}
              coa={coa}
              setCoa={setCoa}
              vouchers={activeVouchers}
              trialBalance={trialBalance}
              currentUser={currentUser}
              rolePerms={rolePerms}
              deviceLabel={deviceLabel}
              onSaveVoucher={saveVoucher}
              onToggleBrs={toggleBrsClearance}
              notify={notify}
            />
          )}

          {activeTab === 'inventory' && (
            <InventoryModule
              companyId={activeCompanyId}
              items={companyItems}
              setItems={setItems}
              rolePerms={rolePerms}
              notify={notify}
            />
          )}

          {activeTab === 'parties' && (
            <PartyAccountModule
              company={currentCompany}
              parties={companyParties}
              setParties={setParties}
              vouchers={activeVouchers}
              notify={notify}
            />
          )}

          {activeTab === 'coa' && (
            <CoaLedgerModule
              coa={coa}
              setCoa={setCoa}
              postings={ledgerPostings}
              trialBalance={trialBalance}
              rolePerms={rolePerms}
              notify={notify}
            />
          )}

          {activeTab === 'reports' && (
            <FinancialReportsModule
              company={currentCompany}
              vouchers={activeVouchers}
              items={companyItems}
              trialBalance={trialBalance}
              notify={notify}
            />
          )}

          {activeTab === 'users' && rolePerms.canManageUsers && (
            <StaffRbacModule
              companyId={activeCompanyId}
              users={users}
              setUsers={setUsers}
              currentUser={currentUser}
              notify={notify}
            />
          )}

          {activeTab === 'recycle' && (
            <RecycleBinModule
              deletedVouchers={deletedVouchers}
              deletedAlerts={deletedAlerts}
              rolePerms={rolePerms}
              onRestoreVoucher={restoreVoucher}
              onPurgeVoucher={purgeVoucher}
              onRestoreAlert={(id) => {
                setAlerts((prev) => prev.map((a) => (a.id === id ? { ...a, deleted: false } : a)));
                notify('Alert restored.');
              }}
              onPurgeAlert={(id) => {
                setAlerts((prev) => prev.filter((a) => a.id !== id));
                notify('Alert permanently purged.');
              }}
            />
          )}
        </main>
      </div>

      {previewInvoice && (
        <TaxInvoicePreviewModal
          voucher={previewInvoice}
          company={currentCompany}
          onClose={() => setPreviewInvoice(null)}
        />
      )}

      {showAlertsDrawer && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex justify-end">
          <div className="w-full max-w-md bg-white h-full shadow-2xl flex flex-col">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-slate-900 text-white">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-amber-400" />
                <h3 className="font-bold text-sm">Statutory &amp; Stock Alerts ({companyAlerts.length})</h3>
              </div>
              <button onClick={() => setShowAlertsDrawer(false)} className="p-1 rounded hover:bg-slate-800">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {companyAlerts.length === 0 ? (
                <div className="text-center text-xs text-slate-400 py-10">No active alerts.</div>
              ) : (
                companyAlerts.map((a) => (
                  <div
                    key={a.id}
                    className={`p-3.5 rounded-xl border text-xs space-y-1.5 ${
                      a.severity === 'danger'
                        ? 'bg-rose-50 border-rose-200'
                        : a.severity === 'warning'
                        ? 'bg-amber-50 border-amber-200'
                        : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900">{a.title}</span>
                      {rolePerms.canDeleteAlerts && (
                        <button
                          onClick={() => {
                            setAlerts((prev) =>
                              prev.map((x) => (x.id === a.id ? { ...x, deleted: true } : x))
                            );
                            notify('Alert moved to Recycle Bin.');
                          }}
                          className="text-rose-600 hover:underline text-[11px] font-semibold"
                        >
                          Dismiss
                        </button>
                      )}
                    </div>
                    <p className="text-slate-700">{a.message}</p>
                    <div className="text-[10px] text-slate-400">{a.time}</div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {showSyncDrawer && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex justify-end">
          <div className="w-full max-w-md bg-white h-full shadow-2xl flex flex-col">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-slate-900 text-white">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-emerald-400" />
                <div>
                  <h3 className="font-bold text-sm">Multi-Device Real-Time Cloud Sync</h3>
                  <p className="text-[10px] text-slate-400">
                    This Terminal: {deviceLabel} ({deviceIdRef.current})
                  </p>
                </div>
              </div>
              <button onClick={() => setShowSyncDrawer(false)} className="p-1 rounded hover:bg-slate-800">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 bg-slate-50 border-b border-slate-200 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-600 font-medium">Connection &amp; Cloud Mesh:</span>
                <span
                  className={`font-bold px-2.5 py-0.5 rounded-full ${
                    isOnline ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                  }`}
                >
                  {isOnline ? 'Connected to Internet Cloud' : 'Offline Mode (Local Queue Active)'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600 font-medium">Last Real-Time Sync:</span>
                <span className="font-mono font-semibold text-slate-900">{lastSyncedAt}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600 font-medium">Active Company Vault:</span>
                <span className="font-bold text-indigo-700">
                  {currentCompany.name} ({currentCompany.id})
                </span>
              </div>

              <button
                onClick={() => {
                  pushWorkspaceToCloud('Manual Full Cloud Sync triggered');
                  notify('All ledgers, stock & invoices synced to cloud!');
                }}
                className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-400 font-bold flex items-center justify-center gap-2 shadow"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Force Sync Now Across All Devices
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                Live Cross-Device Activity Stream
              </div>
              {activityFeed.map((item) => (
                <div key={item.id} className="p-3 rounded-xl border border-slate-200 bg-white text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900">{item.actor}</span>
                    <span className="text-[10px] font-mono text-slate-400">{item.time}</span>
                  </div>
                  <div className="text-slate-700">{item.action}</div>
                  <div className="inline-flex items-center gap-1 text-[10px] font-semibold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded">
                    <Smartphone className="w-3 h-3" /> {item.device}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 13. MODULE 1: EXECUTIVE DASHBOARD
// ============================================================================

function DashboardModule({ company, vouchers, items, trialBalance, onNavigate, onPreview }) {
  const cashBal = trialBalance.rows.find((r) => r.code === '1001')?.closingDr || 0;
  const bankBal = trialBalance.rows.find((r) => r.code === '1002')?.closingDr || 0;
  const receivables = trialBalance.rows.find((r) => r.code === '1100')?.closingDr || 0;
  const payables = trialBalance.rows.find((r) => r.code === '2001')?.closingCr || 0;

  const salesTotal = vouchers
    .filter((v) => v.type === 'SALES')
    .reduce((s, v) => s + Number(v.grandTotal || 0), 0);
  const purchaseTotal = vouchers
    .filter((v) => v.type === 'PURCHASE')
    .reduce((s, v) => s + Number(v.grandTotal || 0), 0);
  const lowStockCount = items.filter((i) => Number(i.stock) <= Number(i.minStock)).length;

  const cashflowBars = [
    { month: 'Jul', sales: 145000, purchase: 98000 },
    { month: 'Aug', sales: 182000, purchase: 112000 },
    { month: 'Sep', sales: 164000, purchase: 125000 },
    { month: 'Oct', sales: 215000, purchase: 140000 },
    { month: 'Nov', sales: Math.max(salesTotal, 204060), purchase: Math.max(purchaseTotal, 168440) }
  ];
  const maxBar = Math.max(...cashflowBars.map((b) => Math.max(b.sales, b.purchase)), 1);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-slate-900 text-white p-5 rounded-2xl border border-slate-800 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
              Liquid Cash &amp; Bank
            </span>
            <Wallet className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-2xl font-extrabold mt-2">{formatINR(cashBal + bankBal)}</div>
          <div className="text-[11px] text-slate-400 mt-1">
            Bank: {formatINR(bankBal)} • Cash: {formatINR(cashBal)}
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
              Total Receivables (Dr)
            </span>
            <ArrowUpRight className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-2">{formatINR(receivables)}</div>
          <div className="text-[11px] text-slate-500 mt-1">Gross Sales: {formatINR(salesTotal)}</div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-rose-700">
              Total Payables (Cr)
            </span>
            <ArrowDownRight className="w-4 h-4 text-rose-600" />
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-2">{formatINR(payables)}</div>
          <div className="text-[11px] text-slate-500 mt-1">Gross Purchases: {formatINR(purchaseTotal)}</div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-700">
              Trial Balance Status
            </span>
            <Scale className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-xl font-extrabold text-emerald-700 mt-2">
            {Math.abs(trialBalance.grandDr - trialBalance.grandCr) < 0.01 ? '✓ 100% Tallied' : 'Variance Detected'}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Low Stock SKUs: <strong className="text-rose-600">{lowStockCount}</strong>
          </div>
        </div>
      </div>

      <div className="bg-white p-4 rounded-2xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <span className="text-xs font-bold text-slate-700">Quick Voucher &amp; Ledger Shortcuts:</span>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => onNavigate('sales')}
            className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-400 text-xs font-bold flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" /> New GST Sales Invoice
          </button>
          <button
            onClick={() => onNavigate('purchases')}
            className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" /> Record Purchase Bill
          </button>
          <button
            onClick={() => onNavigate('vouchers')}
            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5"
          >
            <ArrowLeftRight className="w-3.5 h-3.5" /> Journal / Receipt / Payment
          </button>
          <button
            onClick={() => onNavigate('reports')}
            className="px-3.5 py-2 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-bold"
          >
            P&amp;L &amp; Balance Sheet
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white p-5 rounded-2xl border border-slate-200 flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Monthly Revenue vs. Outflow</h3>
            <p className="text-xs text-slate-500">FY {company.fy} Comparative Cashflow Trend</p>
          </div>
          <div className="h-48 flex items-end justify-between gap-3 pt-6 pb-2 border-b border-slate-100">
            {cashflowBars.map((b) => (
              <div key={b.month} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                <div className="w-full flex items-end justify-center gap-1 h-36">
                  <div
                    style={{ height: `${Math.max(12, Math.round((b.sales / maxBar) * 100))}%` }}
                    className="w-3 sm:w-4 bg-emerald-500 rounded-t"
                    title={`Sales: ${formatINR(b.sales)}`}
                  />
                  <div
                    style={{ height: `${Math.max(12, Math.round((b.purchase / maxBar) * 100))}%` }}
                    className="w-3 sm:w-4 bg-slate-800 rounded-t"
                    title={`Purchases: ${formatINR(b.purchase)}`}
                  />
                </div>
                <span className="text-[11px] font-bold text-slate-600">{b.month}</span>
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between pt-3 text-[11px] text-slate-500">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500 inline-block" /> Sales Inflow
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-slate-800 inline-block" /> Purchase Outflow
            </span>
          </div>
        </div>

        <div className="lg:col-span-7 bg-white p-5 rounded-2xl border border-slate-200 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">Recent Double-Entry Vouchers</h3>
            <span className="text-[11px] text-slate-400">Live Synced Across Devices</span>
          </div>
          <div className="space-y-2.5">
            {vouchers.slice(0, 4).map((v) => (
              <div key={v.id} className="p-3 rounded-xl border border-slate-100 bg-slate-50/70">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-xs text-slate-900">{v.voucherNo}</span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-200 text-slate-800">
                        {v.type}
                      </span>
                    </div>
                    <div className="text-xs text-slate-600 mt-0.5">{v.partyName} • {v.date}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-extrabold font-mono text-slate-900">{formatINR(v.grandTotal)}</span>
                    {['SALES', 'PURCHASE', 'PROFORMA'].includes(v.type) && (
                      <button
                        onClick={() => onPreview(v)}
                        className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700"
                        title="Preview Invoice"
                      >
                        <Printer className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
                <EntryAuditFooter audit={v.audit} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 14. MODULE 2: SALES, PURCHASES & PROFORMA VOUCHER BUILDER + REGISTER
// ============================================================================

function VoucherBuilderAndRegister({
  mode,
  company,
  vouchers,
  parties,
  items,
  rolePerms,
  onSave,
  onDelete,
  onPreview,
  onConvertProforma
}) {
  const [showBuilder, setShowBuilder] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');

  const modeVouchers = useMemo(
    () => vouchers.filter((v) => v.type === mode),
    [vouchers, mode]
  );

  const filteredList = useMemo(() => {
    if (!searchTerm.trim()) return modeVouchers;
    const q = searchTerm.toLowerCase();
    return modeVouchers.filter(
      (v) =>
        v.voucherNo.toLowerCase().includes(q) ||
        (v.partyName || '').toLowerCase().includes(q) ||
        (v.partyGstin || '').toLowerCase().includes(q)
    );
  }, [modeVouchers, searchTerm]);

  const relevantParties = useMemo(() => {
    if (mode === 'PURCHASE') return parties.filter((p) => p.category === 'SUPPLIER' || p.category === 'DISTRIBUTOR');
    return parties.filter((p) => p.category === 'CUSTOMER' || p.category === 'DISTRIBUTOR');
  }, [parties, mode]);

  const makeEmptyForm = () => {
    const prefix = mode === 'SALES' ? 'INV' : mode === 'PURCHASE' ? 'PUR' : 'PRO';
    const nextNo = `${prefix}/26-27/${String(modeVouchers.length + 1).padStart(3, '0')}`;
    const firstParty = relevantParties[0];
    const firstItem = items[0];
    return {
      voucherNo: nextNo,
      date: '2026-11-26',
      dueDate: '2026-12-26',
      partyId: firstParty?.id || '',
      placeOfSupply: firstParty?.stateCode || company.stateCode,
      gstApplicable: true,
      ewayBill: '',
      irn: '',
      paymentMode: 'CREDIT',
      paidAmount: 0,
      notes: '',
      audit: null,
      lines: [
        {
          itemId: firstItem?.id || '',
          qty: 1,
          rate: mode === 'PURCHASE' ? firstItem?.purchasePrice || 0 : firstItem?.salePrice || 0,
          gstRate: firstItem?.gstRate ?? 18
        }
      ]
    };
  };

  const [form, setForm] = useState(() => makeEmptyForm());

  const openNewBuilder = () => {
    setEditingId(null);
    setForm(makeEmptyForm());
    setShowBuilder(true);
  };

  const openEditBuilder = (v) => {
    setEditingId(v.id);
    setForm({
      voucherNo: v.voucherNo,
      date: v.date,
      dueDate: v.dueDate || v.date,
      partyId: v.partyId,
      placeOfSupply: v.placeOfSupply || company.stateCode,
      gstApplicable: v.gstApplicable,
      ewayBill: v.ewayBill || '',
      irn: v.irn || '',
      paymentMode: v.paymentMode || 'CREDIT',
      paidAmount: v.paidAmount || 0,
      notes: v.notes || '',
      audit: v.audit,
      lines: v.items.map((l) => ({
        itemId: l.itemId,
        qty: l.qty,
        rate: l.rate,
        gstRate: l.gstRate
      }))
    });
    setShowBuilder(true);
  };

  const isInterState = form.placeOfSupply !== company.stateCode;

  const computed = useMemo(() => {
    let subTotal = 0;
    let cgstTotal = 0;
    let sgstTotal = 0;
    let igstTotal = 0;

    const enrichedLines = form.lines.map((l) => {
      const itm = items.find((i) => i.id === l.itemId) || { name: 'Item', hsn: '9999' };
      const qty = Number(l.qty || 0);
      const rate = Number(l.rate || 0);
      const taxable = qty * rate;
      const ratePct = form.gstApplicable ? Number(l.gstRate || 0) : 0;
      const gstAmt = (taxable * ratePct) / 100;

      const cgst = !isInterState ? gstAmt / 2 : 0;
      const sgst = !isInterState ? gstAmt / 2 : 0;
      const igst = isInterState ? gstAmt : 0;
      const total = taxable + gstAmt;

      subTotal += taxable;
      cgstTotal += cgst;
      sgstTotal += sgst;
      igstTotal += igst;

      return {
        itemId: l.itemId,
        name: itm.name,
        hsn: itm.hsn,
        qty,
        rate,
        gstRate: ratePct,
        taxable,
        cgst,
        sgst,
        igst,
        total
      };
    });

    const grandTotal = subTotal + cgstTotal + sgstTotal + igstTotal;
    return { enrichedLines, subTotal, cgstTotal, sgstTotal, igstTotal, grandTotal };
  }, [form, items, isInterState]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const party = parties.find((p) => p.id === form.partyId) || {
      name: 'Walk-in Cash Customer',
      gstin: 'URP',
      stateCode: company.stateCode
    };

    const payload = {
      id: editingId || `VCH-${Date.now()}`,
      voucherNo: form.voucherNo,
      type: mode,
      date: form.date,
      dueDate: form.dueDate,
      partyId: form.partyId,
      partyName: party.name,
      partyGstin: party.gstin || 'URP',
      placeOfSupply: form.placeOfSupply,
      gstApplicable: form.gstApplicable,
      ewayBill: form.ewayBill,
      irn: form.irn,
      paymentMode: form.paymentMode,
      paidAmount:
        form.paymentMode === 'CASH' || form.paymentMode === 'BANK'
          ? computed.grandTotal
          : Number(form.paidAmount || 0),
      items: computed.enrichedLines,
      subTotal: computed.subTotal,
      cgstTotal: computed.cgstTotal,
      sgstTotal: computed.sgstTotal,
      igstTotal: computed.igstTotal,
      grandTotal: computed.grandTotal,
      notes: form.notes,
      audit: form.audit
    };

    onSave(payload, Boolean(editingId));
    setShowBuilder(false);
    setEditingId(null);
  };

  const titleLabel =
    mode === 'SALES' ? 'Sales & Tax Invoices' : mode === 'PURCHASE' ? 'Purchase Bills & ITC' : 'Proforma Quotations';

  return (
    <div className="space-y-5">
      <div className="bg-white p-4 rounded-2xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={`Search ${titleLabel.toLowerCase()} by number, party or GSTIN...`}
            className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-xl"
          />
        </div>
        <button
          onClick={openNewBuilder}
          className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-400 text-xs font-bold flex items-center gap-1.5 shadow"
        >
          <Plus className="w-4 h-4" /> Create {mode === 'SALES' ? 'Tax Invoice' : mode === 'PURCHASE' ? 'Purchase Bill' : 'Proforma'}
        </button>
      </div>

      {showBuilder && (
        <div className="bg-white p-5 rounded-2xl border-2 border-slate-900 shadow-xl space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-base font-extrabold text-slate-900">
                {editingId ? `Edit ${form.voucherNo}` : `New ${titleLabel}`}
              </h3>
              <p className="text-xs text-slate-500">
                Automatic Intra-State (CGST+SGST) vs Inter-State (IGST) calculation &amp; stock posting.
              </p>
            </div>

            <div className="flex items-center gap-2 bg-slate-100 p-1 rounded-xl border border-slate-200">
              <span className="text-[11px] font-bold text-slate-600 pl-2">GST Applicable:</span>
              <button
                type="button"
                onClick={() => setForm({ ...form, gstApplicable: true })}
                className={`px-3.5 py-1 rounded-lg text-xs font-bold transition ${
                  form.gstApplicable ? 'bg-emerald-600 text-white shadow' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Yes (GST)
              </button>
              <button
                type="button"
                onClick={() => setForm({ ...form, gstApplicable: false })}
                className={`px-3.5 py-1 rounded-lg text-xs font-bold transition ${
                  !form.gstApplicable ? 'bg-slate-900 text-amber-400 shadow' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                No (Non-GST)
              </button>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Voucher Number</label>
                <input
                  type="text"
                  required
                  value={form.voucherNo}
                  onChange={(e) => setForm({ ...form, voucherNo: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono font-bold"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  {mode === 'PURCHASE' ? 'Supplier Party' : 'Customer Party'}
                </label>
                <select
                  value={form.partyId}
                  onChange={(e) => {
                    const p = parties.find((x) => x.id === e.target.value);
                    setForm({
                      ...form,
                      partyId: e.target.value,
                      placeOfSupply: p?.stateCode || company.stateCode
                    });
                  }}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                >
                  <option value="">Walk-in / Cash Party</option>
                  {relevantParties.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.stateName})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Place of Supply (State)</label>
                <select
                  value={form.placeOfSupply}
                  onChange={(e) => setForm({ ...form, placeOfSupply: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                >
                  {INDIAN_STATES.map((s) => (
                    <option key={s.code} value={s.code}>
                      {s.name} ({s.code}) {s.code === company.stateCode ? '• Intra-State' : '• Inter-State'}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Voucher Date</label>
                <input
                  type="date"
                  required
                  value={form.date}
                  onChange={(e) => setForm({ ...form, date: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs bg-slate-50 p-3 rounded-xl border border-slate-200">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Settlement Mode</label>
                <select
                  value={form.paymentMode}
                  onChange={(e) => setForm({ ...form, paymentMode: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                >
                  <option value="CREDIT">Credit Account (Dr/Cr)</option>
                  <option value="BANK">Bank Transfer / NEFT / UPI</option>
                  <option value="CASH">Cash Counter</option>
                </select>
              </div>
              {form.paymentMode === 'CREDIT' && (
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Advance / Part Paid (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={form.paidAmount}
                    onChange={(e) => setForm({ ...form, paidAmount: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                  />
                </div>
              )}
              {form.gstApplicable && (
                <>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">E-Way Bill No. (Optional)</label>
                    <input
                      type="text"
                      value={form.ewayBill}
                      onChange={(e) => setForm({ ...form, ewayBill: e.target.value })}
                      placeholder="EWB-3910..."
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">E-Invoice IRN Hash</label>
                    <input
                      type="text"
                      value={form.irn}
                      onChange={(e) => setForm({ ...form, irn: e.target.value })}
                      placeholder="64-char IRN..."
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-mono"
                    />
                  </div>
                </>
              )}
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-900 text-slate-200">
                  <tr>
                    <th className="p-2.5">SKU / Product</th>
                    <th className="p-2.5 w-20">Qty</th>
                    <th className="p-2.5 w-28">Rate (₹)</th>
                    {form.gstApplicable && <th className="p-2.5 w-24">GST %</th>}
                    <th className="p-2.5 text-right">Taxable</th>
                    {form.gstApplicable && (
                      <th className="p-2.5 text-right">{isInterState ? 'IGST' : 'CGST+SGST'}</th>
                    )}
                    <th className="p-2.5 text-right">Line Total</th>
                    <th className="p-2.5 w-10"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {form.lines.map((line, idx) => {
                    const enr = computed.enrichedLines[idx];
                    return (
                      <tr key={idx}>
                        <td className="p-2">
                          <select
                            value={line.itemId}
                            onChange={(e) => {
                              const sel = items.find((i) => i.id === e.target.value);
                              const updated = [...form.lines];
                              updated[idx] = {
                                ...line,
                                itemId: e.target.value,
                                rate: mode === 'PURCHASE' ? sel?.purchasePrice || 0 : sel?.salePrice || 0,
                                gstRate: sel?.gstRate ?? 18
                              };
                              setForm({ ...form, lines: updated });
                            }}
                            className="w-full p-1.5 border border-slate-300 rounded-lg bg-white"
                          >
                            {items.map((i) => (
                              <option key={i.id} value={i.id}>
                                {i.name} (HSN: {i.hsn} • Stock: {i.stock})
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="p-2">
                          <input
                            type="number"
                            min="1"
                            value={line.qty}
                            onChange={(e) => {
                              const updated = [...form.lines];
                              updated[idx].qty = e.target.value;
                              setForm({ ...form, lines: updated });
                            }}
                            className="w-full p-1.5 border border-slate-300 rounded-lg"
                          />
                        </td>
                        <td className="p-2">
                          <input
                            type="number"
                            min="0"
                            value={line.rate}
                            onChange={(e) => {
                              const updated = [...form.lines];
                              updated[idx].rate = e.target.value;
                              setForm({ ...form, lines: updated });
                            }}
                            className="w-full p-1.5 border border-slate-300 rounded-lg"
                          />
                        </td>
                        {form.gstApplicable && (
                          <td className="p-2">
                            <select
                              value={line.gstRate}
                              onChange={(e) => {
                                const updated = [...form.lines];
                                updated[idx].gstRate = Number(e.target.value);
                                setForm({ ...form, lines: updated });
                              }}
                              className="w-full p-1.5 border border-slate-300 rounded-lg bg-white"
                            >
                              {GST_RATES.map((r) => (
                                <option key={r} value={r}>
                                  {r}%
                                </option>
                              ))}
                            </select>
                          </td>
                        )}
                        <td className="p-2 text-right font-mono">{formatINR(enr?.taxable || 0)}</td>
                        {form.gstApplicable && (
                          <td className="p-2 text-right font-mono text-emerald-700">
                            {formatINR(isInterState ? enr?.igst : (enr?.cgst || 0) + (enr?.sgst || 0))}
                          </td>
                        )}
                        <td className="p-2 text-right font-bold font-mono">{formatINR(enr?.total || 0)}</td>
                        <td className="p-2 text-center">
                          {form.lines.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                setForm({ ...form, lines: form.lines.filter((_, i) => i !== idx) })
                              }
                              className="text-rose-500 hover:text-rose-700"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4">
              <button
                type="button"
                onClick={() => {
                  const itm0 = items[0];
                  setForm({
                    ...form,
                    lines: [
                      ...form.lines,
                      {
                        itemId: itm0?.id || '',
                        qty: 1,
                        rate: mode === 'PURCHASE' ? itm0?.purchasePrice || 0 : itm0?.salePrice || 0,
                        gstRate: itm0?.gstRate ?? 18
                      }
                    ]
                  });
                }}
                className="text-xs font-bold text-indigo-600 hover:text-indigo-800 flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Add Line Item
              </button>

              <div className="bg-slate-900 text-white p-4 rounded-xl min-w-[280px] text-xs space-y-1.5">
                <div className="flex justify-between text-slate-400">
                  <span>Taxable Value:</span>
                  <span className="font-mono">{formatINR(computed.subTotal)}</span>
                </div>
                {form.gstApplicable && !isInterState && (
                  <>
                    <div className="flex justify-between text-emerald-300">
                      <span>CGST (Intra-State):</span>
                      <span className="font-mono">{formatINR(computed.cgstTotal)}</span>
                    </div>
                    <div className="flex justify-between text-emerald-300">
                      <span>SGST (Intra-State):</span>
                      <span className="font-mono">{formatINR(computed.sgstTotal)}</span>
                    </div>
                  </>
                )}
                {form.gstApplicable && isInterState && (
                  <div className="flex justify-between text-amber-300">
                    <span>IGST (Inter-State):</span>
                    <span className="font-mono">{formatINR(computed.igstTotal)}</span>
                  </div>
                )}
                <div className="flex justify-between text-sm font-extrabold pt-1.5 border-t border-slate-700 text-amber-400">
                  <span>Grand Total:</span>
                  <span className="font-mono">{formatINR(computed.grandTotal)}</span>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowBuilder(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow"
              >
                {editingId ? 'Save & Log Audit' : 'Post Voucher to Ledger'}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="space-y-3">
        {filteredList.length === 0 ? (
          <div className="bg-white p-10 rounded-2xl border border-slate-200 text-center text-sm text-slate-500">
            No {titleLabel.toLowerCase()} recorded yet.
          </div>
        ) : (
          filteredList.map((v) => (
            <div key={v.id} className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-2xs">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-extrabold font-mono text-slate-900">{v.voucherNo}</span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                        v.gstApplicable ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {v.gstApplicable
                        ? v.igstTotal > 0
                          ? 'IGST Inter-State'
                          : 'CGST + SGST'
                        : 'Non-GST'}
                    </span>
                    {v.ewayBill && (
                      <span className="text-[10px] font-mono bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded">
                        {v.ewayBill}
                      </span>
                    )}
                    {mode === 'PROFORMA' && v.converted && (
                      <span className="text-[10px] font-bold bg-amber-100 text-amber-800 px-2 py-0.5 rounded">
                        Converted → {v.convertedInvNo}
                      </span>
                    )}
                  </div>
                  <div className="text-xs font-semibold text-slate-800 mt-1">
                    {v.partyName} {v.partyGstin && v.partyGstin !== 'URP' ? `(${v.partyGstin})` : ''}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Date: {v.date} • Items: {v.items.length} • Mode: {v.paymentMode}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="text-right mr-2">
                    <div className="text-base font-extrabold text-slate-900">{formatINR(v.grandTotal)}</div>
                    {v.gstApplicable && (
                      <div className="text-[10px] text-slate-500">
                        Tax: {formatINR(v.cgstTotal + v.sgstTotal + v.igstTotal)}
                      </div>
                    )}
                  </div>

                  {mode === 'PROFORMA' && !v.converted && onConvertProforma && (
                    <button
                      onClick={() => onConvertProforma(v)}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Convert to Invoice
                    </button>
                  )}

                  <button
                    onClick={() => onPreview(v)}
                    className="p-2 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700"
                    title="Print / Preview GST Invoice"
                  >
                    <Printer className="w-4 h-4" />
                  </button>

                  {rolePerms.canEdit && (
                    <button
                      onClick={() => openEditBuilder(v)}
                      className="p-2 rounded-lg border border-slate-200 hover:bg-amber-50 text-amber-700"
                      title="Edit Voucher"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                  )}

                  {rolePerms.canSoftDelete && (
                    <button
                      onClick={() => onDelete(v)}
                      className="p-2 rounded-lg border border-slate-200 hover:bg-rose-50 text-rose-600"
                      title="Move to Recycle Bin"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
              <EntryAuditFooter audit={v.audit} />
            </div>
          ))
        )}
      </div>
    </div>
  );
}

// ============================================================================
// 15. MODULE 3: CREDIT NOTES (SALES RETURN) & DEBIT NOTES (PURCHASE RETURN)
// ============================================================================

function ReturnsModule({ company, vouchers, parties, items, rolePerms, onSave, onDelete }) {
  const [returnType, setReturnType] = useState('SALES_RETURN');
  const [gstApplicable, setGstApplicable] = useState(true);
  const [stockCondition, setStockCondition] = useState('RESALABLE');
  const [partyId, setPartyId] = useState(parties[0]?.id || '');
  const [itemId, setItemId] = useState(items[0]?.id || '');
  const [qty, setQty] = useState(1);
  const [rate, setRate] = useState(items[0]?.salePrice || 1000);
  const [gstRate, setGstRate] = useState(18);
  const [paymentMode, setPaymentMode] = useState('CREDIT');
  const [notes, setNotes] = useState('');

  const returnVouchers = vouchers.filter((v) => v.type === 'SALES_RETURN' || v.type === 'PURCHASE_RETURN');

  const handleCreateReturn = (e) => {
    e.preventDefault();
    const party = parties.find((p) => p.id === partyId) || {
      name: 'Counter Party',
      stateCode: company.stateCode,
      gstin: 'URP'
    };
    const itm = items.find((i) => i.id === itemId) || { name: 'Returned Item', hsn: '9999' };
    const isInter = party.stateCode !== company.stateCode;
    const taxable = Number(qty) * Number(rate);
    const taxAmt = gstApplicable ? (taxable * Number(gstRate)) / 100 : 0;
    const cgst = !isInter ? taxAmt / 2 : 0;
    const sgst = !isInter ? taxAmt / 2 : 0;
    const igst = isInter ? taxAmt : 0;
    const grandTotal = taxable + taxAmt;
    const prefix = returnType === 'SALES_RETURN' ? 'CN' : 'DN';
    const voucherNo = `${prefix}/26-27/${String(returnVouchers.length + 1).padStart(3, '0')}`;

    onSave({
      id: `VCH-${Date.now()}`,
      voucherNo,
      type: returnType,
      stockCondition,
      date: '2026-11-26',
      dueDate: '2026-11-26',
      partyId,
      partyName: party.name,
      partyGstin: party.gstin || 'URP',
      placeOfSupply: party.stateCode || company.stateCode,
      gstApplicable,
      paymentMode,
      paidAmount: paymentMode === 'CREDIT' ? 0 : grandTotal,
      items: [
        {
          itemId,
          name: itm.name,
          hsn: itm.hsn,
          qty: Number(qty),
          rate: Number(rate),
          gstRate: gstApplicable ? Number(gstRate) : 0,
          taxable,
          cgst,
          sgst,
          igst,
          total: grandTotal
        }
      ],
      subTotal: taxable,
      cgstTotal: cgst,
      sgstTotal: sgst,
      igstTotal: igst,
      grandTotal,
      notes:
        notes ||
        `${returnType === 'SALES_RETURN' ? 'Sales Return Credit Note' : 'Purchase Return Debit Note'} (${stockCondition})`
    });
    setNotes('');
  };

  return (
    <div className="space-y-6">
      <div className="bg-white p-5 rounded-2xl border border-slate-200">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Issue Credit Note (Sales Return) / Debit Note (Purchase Return)
            </h2>
            <p className="text-xs text-slate-500">
              Automatically updates resalable stock, reverses GST liability/ITC, and adjusts Party Account.
            </p>
          </div>
          <div className="flex items-center gap-2 bg-slate-100 p-1 rounded-xl text-xs font-bold">
            <button
              type="button"
              onClick={() => setGstApplicable(true)}
              className={`px-3 py-1 rounded-lg ${gstApplicable ? 'bg-emerald-600 text-white' : 'text-slate-600'}`}
            >
              GST: Yes
            </button>
            <button
              type="button"
              onClick={() => setGstApplicable(false)}
              className={`px-3 py-1 rounded-lg ${!gstApplicable ? 'bg-slate-900 text-amber-400' : 'text-slate-600'}`}
            >
              GST: No
            </button>
          </div>
        </div>

        <form onSubmit={handleCreateReturn} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Note Type</label>
            <select
              value={returnType}
              onChange={(e) => setReturnType(e.target.value)}
              className="w-full p-2.5 border border-slate-300 rounded-xl bg-white font-semibold"
            >
              <option value="SALES_RETURN">Credit Note (Sales Return)</option>
              <option value="PURCHASE_RETURN">Debit Note (Purchase Return)</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Party Name</label>
            <select
              value={partyId}
              onChange={(e) => setPartyId(e.target.value)}
              className="w-full p-2.5 border border-slate-300 rounded-xl bg-white"
            >
              {parties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.category})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Returned SKU</label>
            <select
              value={itemId}
              onChange={(e) => {
                const it = items.find((x) => x.id === e.target.value);
                setItemId(e.target.value);
                setRate(returnType === 'SALES_RETURN' ? it?.salePrice || 0 : it?.purchasePrice || 0);
                setGstRate(it?.gstRate ?? 18);
              }}
              className="w-full p-2.5 border border-slate-300 rounded-xl bg-white"
            >
              {items.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name} (Stock: {i.stock})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Qty</label>
              <input
                type="number"
                min="1"
                value={qty}
                onChange={(e) => setQty(e.target.value)}
                className="w-full p-2.5 border border-slate-300 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Rate (₹)</label>
              <input
                type="number"
                min="0"
                value={rate}
                onChange={(e) => setRate(e.target.value)}
                className="w-full p-2.5 border border-slate-300 rounded-xl"
              />
            </div>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Stock Condition</label>
            <select
              value={stockCondition}
              onChange={(e) => setStockCondition(e.target.value)}
              className="w-full p-2.5 border border-slate-300 rounded-xl bg-white"
            >
              <option value="RESALABLE">Resalable (Return to Active Stock)</option>
              <option value="DAMAGED">Damaged / Scrap (Do Not Restock)</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Settlement Mode</label>
            <select
              value={paymentMode}
              onChange={(e) => setPaymentMode(e.target.value)}
              className="w-full p-2.5 border border-slate-300 rounded-xl bg-white"
            >
              <option value="CREDIT">Adjust in Party Ledger</option>
              <option value="BANK">Bank Refund</option>
              <option value="CASH">Cash Refund</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Reason / Narration</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Damaged transit unit"
              className="w-full p-2.5 border border-slate-300 rounded-xl"
            />
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-400 font-bold shadow"
            >
              Post Return Note
            </button>
          </div>
        </form>
      </div>

      <div className="space-y-3">
        {returnVouchers.map((v) => (
          <div key={v.id} className="bg-white p-4 rounded-2xl border border-slate-200">
            <div className="flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-sm">{v.voucherNo}</span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-800">
                    {v.type}
                  </span>
                </div>
                <div className="text-xs text-slate-600 mt-1">
                  {v.partyName} • {v.notes}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-sm font-extrabold">{formatINR(v.grandTotal)}</span>
                {rolePerms.canSoftDelete && (
                  <button onClick={() => onDelete(v)} className="text-rose-600 p-1.5 hover:bg-rose-50 rounded-lg">
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
            <EntryAuditFooter audit={v.audit} />
          </div>
        ))}
      </div>
    </div>
  );
}

// ============================================================================
// 16. MODULE 4: JOURNAL VOUCHERS (JV), RECEIPTS, PAYMENTS & BANK CONTRA
// ============================================================================

function AccountingVouchersModule({ company, coa, parties, vouchers, rolePerms, onSave, onDelete }) {
  const [subTab, setSubTab] = useState('JOURNAL');

  const [jvDate, setJvDate] = useState('2026-11-26');
  const [jvNotes, setJvNotes] = useState('');
  const [jvLines, setJvLines] = useState([
    { accountCode: '5103', dr: 1250, cr: 0, narration: 'Quarterly bank maintenance & NEFT charges' },
    { accountCode: '1002', dr: 0, cr: 1250, narration: 'Debited by HDFC Bank' }
  ]);

  const [simpleType, setSimpleType] = useState('RECEIPT');
  const [simplePartyId, setSimplePartyId] = useState(parties[0]?.id || '');
  const [simpleMode, setSimpleMode] = useState('BANK');
  const [contraDir, setContraDir] = useState('CASH_TO_BANK');
  const [simpleAmount, setSimpleAmount] = useState('');
  const [simpleNotes, setSimpleNotes] = useState('');

  const totalDr = jvLines.reduce((s, l) => s + Number(l.dr || 0), 0);
  const totalCr = jvLines.reduce((s, l) => s + Number(l.cr || 0), 0);
  const isBalanced = totalDr > 0 && Math.abs(totalDr - totalCr) < 0.01;

  const handlePostJv = (e) => {
    e.preventDefault();
    if (!isBalanced) return;
    const jvCount = vouchers.filter((v) => v.type === 'JOURNAL').length + 1;
    const enriched = jvLines.map((l) => {
      const acc = coa.find((c) => c.code === l.accountCode);
      return {
        accountCode: l.accountCode,
        accountName: acc?.name || 'Ledger Account',
        dr: Number(l.dr || 0),
        cr: Number(l.cr || 0),
        narration: l.narration
      };
    });

    onSave({
      id: `VCH-${Date.now()}`,
      voucherNo: `JV/26-27/${String(jvCount).padStart(3, '0')}`,
      type: 'JOURNAL',
      date: jvDate,
      dueDate: jvDate,
      partyName: 'Double-Entry Journal Voucher',
      gstApplicable: false,
      paymentMode: 'JOURNAL',
      journalLines: enriched,
      subTotal: totalDr,
      cgstTotal: 0,
      sgstTotal: 0,
      igstTotal: 0,
      grandTotal: totalDr,
      notes: jvNotes || 'Balanced Journal Entry'
    });
    setJvNotes('');
  };

  const handlePostSimple = (e) => {
    e.preventDefault();
    const amt = Number(simpleAmount || 0);
    if (amt <= 0) return;
    const party = parties.find((p) => p.id === simplePartyId);
    const count = vouchers.filter((v) => v.type === simpleType).length + 1;
    const prefix = simpleType === 'RECEIPT' ? 'RCT' : simpleType === 'PAYMENT' ? 'PMT' : 'CNT';

    onSave({
      id: `VCH-${Date.now()}`,
      voucherNo: `${prefix}/26-27/${String(count).padStart(3, '0')}`,
      type: simpleType,
      date: '2026-11-26',
      dueDate: '2026-11-26',
      partyId: simpleType === 'CONTRA' ? '' : simplePartyId,
      partyName:
        simpleType === 'CONTRA'
          ? contraDir === 'CASH_TO_BANK'
            ? 'Cash Deposited into Bank'
            : 'Cash Withdrawn from Bank'
          : party?.name || 'Party Account',
      gstApplicable: false,
      paymentMode: simpleMode,
      contraDirection: contraDir,
      subTotal: amt,
      cgstTotal: 0,
      sgstTotal: 0,
      igstTotal: 0,
      grandTotal: amt,
      notes: simpleNotes
    });
    setSimpleAmount('');
    setSimpleNotes('');
  };

  const accountingVouchers = vouchers.filter((v) =>
    ['JOURNAL', 'RECEIPT', 'PAYMENT', 'CONTRA'].includes(v.type)
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2 bg-white p-2 rounded-2xl border border-slate-200">
        <button
          onClick={() => setSubTab('JOURNAL')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
            subTab === 'JOURNAL' ? 'bg-slate-900 text-amber-400' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Journal Voucher (Multi-Line Dr = Cr)
        </button>
        <button
          onClick={() => setSubTab('RECEIPT_PAYMENT')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
            subTab === 'RECEIPT_PAYMENT' ? 'bg-slate-900 text-amber-400' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Receipt / Payment / Bank Contra
        </button>
      </div>

      {subTab === 'JOURNAL' ? (
        <form onSubmit={handlePostJv} className="bg-white p-5 rounded-2xl border border-slate-200 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-slate-900">Double-Entry Journal Voucher (JV)</h3>
              <p className="text-xs text-slate-500">
                Record Depreciation, Salary Accruals, Bank Charges, or Ledger Adjustments. Total Dr must equal Total Cr.
              </p>
            </div>
            <span
              className={`text-xs font-bold px-3 py-1.5 rounded-xl border ${
                isBalanced
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-rose-50 text-rose-700 border-rose-200'
              }`}
            >
              {isBalanced ? '✓ Balanced (Dr = Cr)' : `Diff: ${formatINR(Math.abs(totalDr - totalCr))}`}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Voucher Date</label>
              <input
                type="date"
                value={jvDate}
                onChange={(e) => setJvDate(e.target.value)}
                className="w-full p-2.5 border border-slate-300 rounded-xl"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">Overall Narration</label>
              <input
                type="text"
                value={jvNotes}
                onChange={(e) => setJvNotes(e.target.value)}
                placeholder="e.g. Monthly depreciation on office computers"
                className="w-full p-2.5 border border-slate-300 rounded-xl"
              />
            </div>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-900 text-slate-200">
                <tr>
                  <th className="p-2.5">Ledger Account (COA)</th>
                  <th className="p-2.5 w-32">Debit (Dr ₹)</th>
                  <th className="p-2.5 w-32">Credit (Cr ₹)</th>
                  <th className="p-2.5">Line Narration</th>
                  <th className="p-2.5 w-10"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {jvLines.map((line, i) => (
                  <tr key={i}>
                    <td className="p-2">
                      <select
                        value={line.accountCode}
                        onChange={(e) => {
                          const upd = [...jvLines];
                          upd[i].accountCode = e.target.value;
                          setJvLines(upd);
                        }}
                        className="w-full p-2 border border-slate-300 rounded-lg bg-white"
                      >
                        {coa.map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.code} — {c.name} ({c.type})
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="p-2">
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={line.dr}
                        onChange={(e) => {
                          const upd = [...jvLines];
                          upd[i].dr = e.target.value;
                          if (Number(e.target.value) > 0) upd[i].cr = 0;
                          setJvLines(upd);
                        }}
                        className="w-full p-2 border border-slate-300 rounded-lg font-mono"
                      />
                    </td>
                    <td className="p-2">
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={line.cr}
                        onChange={(e) => {
                          const upd = [...jvLines];
                          upd[i].cr = e.target.value;
                          if (Number(e.target.value) > 0) upd[i].dr = 0;
                          setJvLines(upd);
                        }}
                        className="w-full p-2 border border-slate-300 rounded-lg font-mono"
                      />
                    </td>
                    <td className="p-2">
                      <input
                        type="text"
                        value={line.narration}
                        onChange={(e) => {
                          const upd = [...jvLines];
                          upd[i].narration = e.target.value;
                          setJvLines(upd);
                        }}
                        className="w-full p-2 border border-slate-300 rounded-lg"
                      />
                    </td>
                    <td className="p-2 text-center">
                      {jvLines.length > 2 && (
                        <button
                          type="button"
                          onClick={() => setJvLines(jvLines.filter((_, idx) => idx !== i))}
                          className="text-rose-500"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-slate-50 font-bold text-slate-900">
                <tr>
                  <td className="p-2.5 text-right">Totals:</td>
                  <td className="p-2.5 font-mono text-emerald-700">{formatINR(totalDr)}</td>
                  <td className="p-2.5 font-mono text-indigo-700">{formatINR(totalCr)}</td>
                  <td colSpan={2}></td>
                </tr>
              </tfoot>
            </table>
          </div>

          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() =>
                setJvLines([...jvLines, { accountCode: '1001', dr: 0, cr: 0, narration: '' }])
              }
              className="text-xs font-bold text-indigo-600 flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> Add Journal Row
            </button>
            <button
              type="submit"
              disabled={!isBalanced}
              className={`px-5 py-2.5 rounded-xl text-xs font-bold shadow ${
                isBalanced
                  ? 'bg-slate-900 hover:bg-slate-800 text-amber-400'
                  : 'bg-slate-200 text-slate-400 cursor-not-allowed'
              }`}
            >
              Post Balanced Journal Voucher
            </button>
          </div>
        </form>
      ) : (
        <form onSubmit={handlePostSimple} className="bg-white p-5 rounded-2xl border border-slate-200 space-y-4">
          <h3 className="text-base font-bold text-slate-900">Receipt, Payment &amp; Bank Contra Entry</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Voucher Type</label>
              <select
                value={simpleType}
                onChange={(e) => setSimpleType(e.target.value)}
                className="w-full p-2.5 border border-slate-300 rounded-xl bg-white font-semibold"
              >
                <option value="RECEIPT">Receipt Voucher (From Customer)</option>
                <option value="PAYMENT">Payment Voucher (To Supplier)</option>
                <option value="CONTRA">Contra Voucher (Cash ↔ Bank)</option>
              </select>
            </div>

            {simpleType === 'CONTRA' ? (
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Contra Transfer Direction</label>
                <select
                  value={contraDir}
                  onChange={(e) => setContraDir(e.target.value)}
                  className="w-full p-2.5 border border-slate-300 rounded-xl bg-white"
                >
                  <option value="CASH_TO_BANK">Cash Deposit → Bank A/c</option>
                  <option value="BANK_TO_CASH">Bank Withdrawal → Cash-in-Hand</option>
                </select>
              </div>
            ) : (
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Party Account</label>
                <select
                  value={simplePartyId}
                  onChange={(e) => setSimplePartyId(e.target.value)}
                  className="w-full p-2.5 border border-slate-300 rounded-xl bg-white"
                >
                  {parties.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.category})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {simpleType !== 'CONTRA' && (
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Cash / Bank Account</label>
                <select
                  value={simpleMode}
                  onChange={(e) => setSimpleMode(e.target.value)}
                  className="w-full p-2.5 border border-slate-300 rounded-xl bg-white"
                >
                  <option value="BANK">{company.bankName}</option>
                  <option value="CASH">Cash-in-Hand</option>
                </select>
              </div>
            )}

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Amount (₹)</label>
              <input
                type="number"
                required
                min="1"
                value={simpleAmount}
                onChange={(e) => setSimpleAmount(e.target.value)}
                placeholder="0.00"
                className="w-full p-2.5 border border-slate-300 rounded-xl font-mono font-bold"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <input
              type="text"
              value={simpleNotes}
              onChange={(e) => setSimpleNotes(e.target.value)}
              placeholder="UTR / Cheque Number / Narration..."
              className="flex-1 min-w-[240px] p-2.5 text-xs border border-slate-300 rounded-xl"
            />
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow"
            >
              Post {simpleType} Voucher
            </button>
          </div>
        </form>
      )}

      <div className="space-y-3">
        {accountingVouchers.map((v) => (
          <div key={v.id} className="bg-white p-4 rounded-2xl border border-slate-200">
            <div className="flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-sm">{v.voucherNo}</span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-indigo-100 text-indigo-800">
                    {v.type}
                  </span>
                </div>
                <div className="text-xs text-slate-600 mt-0.5">
                  {v.partyName} • {v.date} • {v.notes}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-sm font-extrabold">{formatINR(v.grandTotal)}</span>
                {rolePerms.canSoftDelete && (
                  <button onClick={() => onDelete(v)} className="text-rose-600 p-1.5 hover:bg-rose-50 rounded-lg">
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
            <EntryAuditFooter audit={v.audit} />
          </div>
        ))}
      </div>
    </div>
  );
}

// ============================================================================
// 17. MODULE 5: BANK, CASH & BANK RECONCILIATION STATEMENT (BRS)
// ============================================================================

function BankingBrsModule({
  company,
  bankAccounts,
  setBankAccounts,
  coa,
  setCoa,
  vouchers,
  trialBalance,
  currentUser,
  rolePerms,
  deviceLabel,
  onSaveVoucher,
  onToggleBrs,
  notify
}) {
  const cashAcc = trialBalance.rows.find((r) => r.code === '1001');
  const bankAcc = trialBalance.rows.find((r) => r.code === '1002');
  const bookBankBalance = bankAcc?.closingDr || 0;

  const companyBankAccounts = useMemo(
    () => bankAccounts.filter((b) => b.companyId === company.id && !b.deleted),
    [bankAccounts, company.id]
  );

  const [showAddBankModal, setShowAddBankModal] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteReason, setDeleteReason] = useState('');
  const [bankForm, setBankForm] = useState({
    bankName: '',
    holderName: company.legalName || company.name,
    accountNumber: '',
    ifsc: '',
    accountType: 'Current',
    openingBalance: 0,
    openingSide: 'Dr',
    branch: ''
  });

  const canDeleteBank = Boolean(
    currentUser && (currentUser.role === 'CORE_ADMIN' || currentUser.role === 'CO_ADMIN' || rolePerms?.canSoftDelete)
  );

  const handleAddBankAccount = (e) => {
    e.preventDefault();
    if (!bankForm.bankName.trim() || !bankForm.accountNumber.trim()) {
      notify('Bank Name and Account Number are required.', 'error');
      return;
    }

    const opAmt = Number(bankForm.openingBalance || 0);
    const ledgerCode = `10${String(10 + companyBankAccounts.length).padStart(2, '0')}`;
    const ledgerName = `${bankForm.bankName.trim()} (${bankForm.accountType}) - ${bankForm.accountNumber.trim().slice(-4)}`;

    const createdAccount = {
      id: `BNK-${Date.now()}`,
      companyId: company.id,
      bankName: bankForm.bankName.trim(),
      holderName: bankForm.holderName.trim() || company.legalName,
      accountNumber: bankForm.accountNumber.trim(),
      ifsc: bankForm.ifsc.trim().toUpperCase(),
      accountType: bankForm.accountType,
      branch: bankForm.branch.trim() || 'Main Branch',
      openingBalance: opAmt,
      openingSide: bankForm.openingSide,
      ledgerCode,
      ledgerName,
      deleted: false,
      audit: {
        createdById: currentUser.id,
        createdByName: currentUser.name,
        createdByRole: rolePerms?.label || currentUser.role,
        device: deviceLabel,
        createdAt: nowTimestamp()
      }
    };

    if (!coa.some((c) => c.code === ledgerCode)) {
      setCoa((prev) => [
        ...prev,
        {
          code: ledgerCode,
          name: ledgerName,
          group: bankForm.accountType === 'Cash Drawer' ? 'Current Assets' : 'Bank Accounts',
          type: bankForm.openingSide === 'Cr' && bankForm.accountType === 'Overdraft' ? 'LIABILITY' : 'ASSET',
          normal: bankForm.openingSide,
          opening: opAmt
        }
      ]);
    }

    setBankAccounts((prev) => [createdAccount, ...prev]);

    if (opAmt > 0 && typeof onSaveVoucher === 'function') {
      const isDr = bankForm.openingSide === 'Dr';
      const offsetCode = isDr ? '3001' : '5103';
      const offsetName = isDr ? 'Proprietor / Share Capital' : 'Bank Charges & Gateway Fees';
      onSaveVoucher({
        id: `VCH-OPB-${Date.now()}`,
        voucherNo: `JV/OPB/${String(vouchers.length + 1).padStart(3, '0')}`,
        type: 'JOURNAL',
        date: '2026-11-26',
        dueDate: '2026-11-26',
        partyName: createdAccount.bankName,
        gstApplicable: false,
        paymentMode: 'JOURNAL',
        journalLines: [
          {
            accountCode: isDr ? ledgerCode : offsetCode,
            accountName: isDr ? ledgerName : offsetName,
            dr: opAmt,
            cr: 0,
            narration: `Opening balance (${bankForm.openingSide}) for ${createdAccount.bankName}`
          },
          {
            accountCode: isDr ? offsetCode : ledgerCode,
            accountName: isDr ? offsetName : ledgerName,
            dr: 0,
            cr: opAmt,
            narration: `Opening balance offset for ${createdAccount.bankName}`
          }
        ],
        subTotal: opAmt,
        cgstTotal: 0,
        sgstTotal: 0,
        igstTotal: 0,
        grandTotal: opAmt,
        notes: `Opening balance entry for ${createdAccount.bankName} (${createdAccount.accountNumber})`
      });
    }

    setShowAddBankModal(false);
    setBankForm({
      bankName: '',
      holderName: company.legalName || company.name,
      accountNumber: '',
      ifsc: '',
      accountType: 'Current',
      openingBalance: 0,
      openingSide: 'Dr',
      branch: ''
    });
    notify(`Bank Account "${createdAccount.bankName}" added & synced live.`);
  };

  const handleConfirmDeleteBank = () => {
    if (!deleteTarget) return;
    if (!canDeleteBank) {
      notify('Permission Denied: Only Core Admin / Admin can delete bank accounts.', 'error');
      setDeleteTarget(null);
      return;
    }

    const stamp = nowTimestamp();
    setBankAccounts((prev) =>
      prev.map((b) =>
        b.id === deleteTarget.id
          ? {
              ...b,
              deleted: true,
              deletedBy: `${currentUser.name} (${currentUser.id})`,
              deletedByRole: rolePerms?.label || currentUser.role,
              deletedDevice: deviceLabel,
              deletedAt: stamp,
              deleteReason: deleteReason.trim() || 'Removed by Administrator'
            }
          : b
      )
    );

    notify(`Bank account "${deleteTarget.bankName}" deleted & synced across devices.`);
    setDeleteTarget(null);
    setDeleteReason('');
  };

  const bankTxns = vouchers.filter((v) => {
    if (v.type === 'JOURNAL') {
      return (v.journalLines || []).some((l) => l.accountCode === '1002');
    }
    return v.paymentMode === 'BANK' || v.type === 'CONTRA' || Number(v.paidAmount || 0) > 0;
  });

  let unclearedNet = 0;
  bankTxns.forEach((t) => {
    if (t.brsCleared) return;
    if (t.type === 'SALES' || t.type === 'RECEIPT') {
      const amt = t.type === 'RECEIPT' ? t.grandTotal : Number(t.paidAmount || 0);
      unclearedNet += amt;
    } else if (t.type === 'PURCHASE' || t.type === 'PAYMENT') {
      const amt = t.type === 'PAYMENT' ? t.grandTotal : Number(t.paidAmount || 0);
      unclearedNet -= amt;
    } else if (t.type === 'JOURNAL') {
      (t.journalLines || []).forEach((l) => {
        if (l.accountCode === '1002') unclearedNet += Number(l.dr || 0) - Number(l.cr || 0);
      });
    }
  });

  const clearedBankStatementBalance = bookBankBalance - unclearedNet;

  return (
    <div className="space-y-6">
      <div className="bg-white p-4 rounded-2xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-extrabold text-slate-900">Bank Accounts, Cash Drawers &amp; BRS</h2>
          <p className="text-xs text-slate-500">
            Manage bank ledgers with automatic Chart of Accounts creation, opening balances &amp; live multi-device sync.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAddBankModal(true)}
          className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-400 text-xs font-bold flex items-center gap-1.5 shadow"
        >
          <Plus className="w-4 h-4" /> Add Bank Account
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        <div className="bg-white p-4 rounded-2xl border border-slate-200 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-indigo-50 text-indigo-700">
              Primary Current A/c
            </span>
            <span className="font-mono text-[11px] text-slate-500">COA 1002</span>
          </div>
          <div className="text-sm font-extrabold text-slate-900">{company.bankName}</div>
          <div className="text-xs text-slate-600 font-mono">
            A/c: {company.bankAc} • IFSC: {company.ifsc}
          </div>
          <div className="text-base font-extrabold text-slate-900 pt-1">{formatINR(bookBankBalance)}</div>
        </div>

        {companyBankAccounts.map((acc) => {
          const accLedger = trialBalance.rows.find((r) => r.code === acc.ledgerCode);
          const currentBal = accLedger
            ? acc.openingSide === 'Cr'
              ? accLedger.closingCr
              : accLedger.closingDr
            : acc.openingBalance;
          const hasLinkedVouchers = vouchers.some(
            (v) =>
              (v.partyName && v.partyName.toLowerCase().includes(acc.bankName.toLowerCase())) ||
              (v.journalLines || []).some((l) => l.accountCode === acc.ledgerCode)
          );

          return (
            <div key={acc.id} className="bg-white p-4 rounded-2xl border border-slate-200 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-amber-100 text-amber-900">
                  {acc.accountType} • {acc.openingSide}
                </span>
                {canDeleteBank ? (
                  <button
                    type="button"
                    onClick={() => {
                      setDeleteTarget({ ...acc, currentBal, hasLinkedVouchers });
                      setDeleteReason('');
                    }}
                    className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 border border-transparent hover:border-rose-200 transition"
                    title="Delete Bank Account"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <span className="text-[10px] text-slate-400 font-semibold">Admin Delete Only</span>
                )}
              </div>
              <div className="text-sm font-extrabold text-slate-900">{acc.bankName}</div>
              <div className="text-xs text-slate-600">
                Holder: <strong className="text-slate-800">{acc.holderName}</strong> • {acc.branch}
              </div>
              <div className="text-xs text-slate-500 font-mono">
                A/c: {acc.accountNumber} {acc.ifsc ? `• IFSC: ${acc.ifsc}` : ''}
              </div>
              <div className="flex items-center justify-between pt-1 border-t border-slate-100">
                <span className="text-[11px] text-slate-500">Ledger {acc.ledgerCode}</span>
                <span className="text-sm font-extrabold font-mono text-emerald-700">{formatINR(currentBal)}</span>
              </div>
              {acc.audit && (
                <div className="text-[10px] text-slate-400">
                  Entered by {acc.audit.createdByName} via {acc.audit.device} • {acc.audit.createdAt}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200">
          <div className="text-xs font-bold text-slate-500 uppercase">Book Bank Balance (Ledger 1002)</div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1">{formatINR(bookBankBalance)}</div>
          <div className="text-[11px] text-slate-500 mt-1">
            {company.bankName} • A/c {company.bankAc}
          </div>
        </div>

        <div className="bg-slate-900 text-white p-5 rounded-2xl border border-slate-800">
          <div className="text-xs font-bold text-amber-400 uppercase">Cleared Bank Statement Balance</div>
          <div className="text-2xl font-extrabold text-white mt-1">{formatINR(clearedBankStatementBalance)}</div>
          <div className="text-[11px] text-slate-400 mt-1">
            Uncleared / In-Transit Diff: <span className="text-amber-300 font-mono">{formatINR(unclearedNet)}</span>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200">
          <div className="text-xs font-bold text-slate-500 uppercase">Physical Cash-in-Hand (Ledger 1001)</div>
          <div className="text-2xl font-extrabold text-emerald-700 mt-1">{formatINR(cashAcc?.closingDr || 0)}</div>
          <div className="text-[11px] text-slate-500 mt-1">Petty &amp; Counter Cash Vault</div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="p-4 border-b border-slate-200">
          <h3 className="text-sm font-bold text-slate-900">Bank Reconciliation Statement (BRS)</h3>
          <p className="text-xs text-slate-500">
            Toggle status between Cleared (with Bank Date) and Uncleared / In-Transit.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="p-3">Voucher &amp; Date</th>
                <th className="p-3">Particulars / Counterparty</th>
                <th className="p-3">Type</th>
                <th className="p-3 text-right">Bank Impact</th>
                <th className="p-3">Clearance Date</th>
                <th className="p-3 text-right">BRS Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {bankTxns.map((t) => {
                let impact = 0;
                if (t.type === 'SALES' || t.type === 'RECEIPT')
                  impact = t.type === 'RECEIPT' ? t.grandTotal : Number(t.paidAmount || 0);
                else if (t.type === 'PURCHASE' || t.type === 'PAYMENT')
                  impact = -(t.type === 'PAYMENT' ? t.grandTotal : Number(t.paidAmount || 0));
                else if (t.type === 'CONTRA')
                  impact = t.contraDirection === 'CASH_TO_BANK' ? t.grandTotal : -t.grandTotal;
                else if (t.type === 'JOURNAL') {
                  (t.journalLines || []).forEach((l) => {
                    if (l.accountCode === '1002') impact += Number(l.dr || 0) - Number(l.cr || 0);
                  });
                }

                return (
                  <tr key={t.id} className="hover:bg-slate-50">
                    <td className="p-3">
                      <div className="font-mono font-bold text-slate-900">{t.voucherNo}</div>
                      <div className="text-[11px] text-slate-500">{t.date}</div>
                    </td>
                    <td className="p-3 font-medium text-slate-800">{t.partyName}</td>
                    <td className="p-3">
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold">{t.type}</span>
                    </td>
                    <td
                      className={`p-3 text-right font-mono font-bold ${
                        impact >= 0 ? 'text-emerald-700' : 'text-rose-600'
                      }`}
                    >
                      {impact >= 0 ? `+${formatINR(impact)}` : formatINR(impact)}
                    </td>
                    <td className="p-3 font-mono text-slate-600">
                      {t.brsCleared ? t.brsDate || '2026-11-26' : 'In-Transit'}
                    </td>
                    <td className="p-3 text-right">
                      <button
                        onClick={() => onToggleBrs(t.id)}
                        className={`px-3 py-1 rounded-lg text-[11px] font-bold transition ${
                          t.brsCleared
                            ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                            : 'bg-amber-100 text-amber-800 hover:bg-amber-200'
                        }`}
                      >
                        {t.brsCleared ? '✓ Cleared' : 'Mark Cleared'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {showAddBankModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">Add Bank / Cash Account</h3>
                <p className="text-xs text-slate-500">
                  Creates COA ledger &amp; posts opening balance entry with live cloud sync.
                </p>
              </div>
              <button onClick={() => setShowAddBankModal(false)} className="p-1 rounded-lg hover:bg-slate-100">
                <X className="w-4 h-4 text-slate-600" />
              </button>
            </div>

            <form onSubmit={handleAddBankAccount} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Bank Name *</label>
                  <input
                    type="text"
                    required
                    value={bankForm.bankName}
                    onChange={(e) => setBankForm({ ...bankForm, bankName: e.target.value })}
                    placeholder="e.g. State Bank of India"
                    className="w-full p-2.5 border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Account Holder Name *</label>
                  <input
                    type="text"
                    required
                    value={bankForm.holderName}
                    onChange={(e) => setBankForm({ ...bankForm, holderName: e.target.value })}
                    className="w-full p-2.5 border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Account Number *</label>
                  <input
                    type="text"
                    required
                    value={bankForm.accountNumber}
                    onChange={(e) => setBankForm({ ...bankForm, accountNumber: e.target.value })}
                    placeholder="e.g. 309812345678"
                    className="w-full p-2.5 border border-slate-300 rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">IFSC Code</label>
                  <input
                    type="text"
                    value={bankForm.ifsc}
                    onChange={(e) => setBankForm({ ...bankForm, ifsc: e.target.value })}
                    placeholder="e.g. SBIN0000001"
                    className="w-full p-2.5 border border-slate-300 rounded-xl font-mono uppercase"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Account Type</label>
                  <select
                    value={bankForm.accountType}
                    onChange={(e) =>
                      setBankForm({
                        ...bankForm,
                        accountType: e.target.value,
                        openingSide: e.target.value === 'Overdraft' ? 'Cr' : 'Dr'
                      })
                    }
                    className="w-full p-2.5 border border-slate-300 rounded-xl bg-white"
                  >
                    <option value="Current">Current Account</option>
                    <option value="Savings">Savings Account</option>
                    <option value="Cash Drawer">Cash Drawer</option>
                    <option value="Overdraft">Overdraft (OD)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Place / Branch</label>
                  <input
                    type="text"
                    value={bankForm.branch}
                    onChange={(e) => setBankForm({ ...bankForm, branch: e.target.value })}
                    placeholder="e.g. Park Street Branch"
                    className="w-full p-2.5 border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Opening Balance (₹)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={bankForm.openingBalance}
                    onChange={(e) => setBankForm({ ...bankForm, openingBalance: e.target.value })}
                    className="w-full p-2.5 border border-slate-300 rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Opening Balance Side</label>
                  <select
                    value={bankForm.openingSide}
                    onChange={(e) => setBankForm({ ...bankForm, openingSide: e.target.value })}
                    className="w-full p-2.5 border border-slate-300 rounded-xl bg-white font-bold"
                  >
                    <option value="Dr">Debit (Dr)</option>
                    <option value="Cr">Credit (Cr)</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddBankModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow"
                >
                  Save &amp; Sync Bank Account
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-rose-200">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-900">Delete Bank Account?</h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  <strong>{deleteTarget.bankName}</strong> (A/c: {deleteTarget.accountNumber})
                </p>
              </div>
            </div>

            {(Number(deleteTarget.currentBal || 0) !== 0 || deleteTarget.hasLinkedVouchers) && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-950 space-y-1">
                <div className="font-bold">Safety Warning:</div>
                {Number(deleteTarget.currentBal || 0) !== 0 && (
                  <div>• Current balance is {formatINR(deleteTarget.currentBal)} (non-zero).</div>
                )}
                {deleteTarget.hasLinkedVouchers && (
                  <div>• This account has associated ledger/voucher activity in the company books.</div>
                )}
              </div>
            )}

            <div className="text-xs">
              <label className="block font-semibold text-slate-700 mb-1">Deletion Audit Note (Optional)</label>
              <input
                type="text"
                value={deleteReason}
                onChange={(e) => setDeleteReason(e.target.value)}
                placeholder="e.g. Account closed at branch"
                className="w-full p-2.5 border border-slate-300 rounded-xl"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700"
              >
                Keep Account
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteBank}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 18. MODULE 6: GOODS STOCK & HSN INVENTORY MANAGEMENT
// ============================================================================

function InventoryModule({ companyId, items, setItems, rolePerms, notify }) {
  const [searchTerm, setSearchTerm] = useState('');
  const [showAddItem, setShowAddItem] = useState(false);
  const [newItem, setNewItem] = useState({
    sku: '',
    name: '',
    hsn: '',
    unit: 'PCS',
    purchasePrice: '',
    salePrice: '',
    gstRate: 18,
    stock: '',
    minStock: 10
  });

  const filteredItems = useMemo(() => {
    if (!searchTerm.trim()) return items;
    const q = searchTerm.toLowerCase();
    return items.filter(
      (i) =>
        i.name.toLowerCase().includes(q) ||
        i.sku.toLowerCase().includes(q) ||
        (i.hsn || '').toLowerCase().includes(q)
    );
  }, [items, searchTerm]);

  const totalStockValue = items.reduce((s, i) => s + Number(i.stock || 0) * Number(i.purchasePrice || 0), 0);
  const potentialRetailValue = items.reduce((s, i) => s + Number(i.stock || 0) * Number(i.salePrice || 0), 0);
  const lowStockItems = items.filter((i) => Number(i.stock || 0) <= Number(i.minStock || 0));

  const handleAddItem = (e) => {
    e.preventDefault();
    if (!newItem.name.trim() || !newItem.sku.trim()) return;
    const created = {
      id: `ITM-${Date.now()}`,
      companyId,
      sku: newItem.sku.trim().toUpperCase(),
      name: newItem.name.trim(),
      hsn: newItem.hsn.trim() || '8471',
      unit: newItem.unit,
      purchasePrice: Number(newItem.purchasePrice || 0),
      salePrice: Number(newItem.salePrice || 0),
      gstRate: Number(newItem.gstRate || 18),
      stock: Number(newItem.stock || 0),
      minStock: Number(newItem.minStock || 5)
    };
    setItems((prev) => [created, ...prev]);
    setNewItem({
      sku: '',
      name: '',
      hsn: '',
      unit: 'PCS',
      purchasePrice: '',
      salePrice: '',
      gstRate: 18,
      stock: '',
      minStock: 10
    });
    setShowAddItem(false);
    notify(`SKU "${created.name}" added to inventory master.`);
  };

  const adjustStock = (itemId, delta) => {
    setItems((prev) =>
      prev.map((it) => (it.id === itemId ? { ...it, stock: Math.max(0, Number(it.stock || 0) + delta) } : it))
    );
    notify('Physical stock quantity updated.');
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-slate-900 text-white p-5 rounded-2xl border border-slate-800">
          <div className="text-[11px] font-bold uppercase text-amber-400">Closing Stock Cost Valuation</div>
          <div className="text-2xl font-extrabold mt-1">{formatINR(totalStockValue)}</div>
          <div className="text-[11px] text-slate-400 mt-1">{items.length} Active SKUs in Warehouse</div>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-slate-200">
          <div className="text-[11px] font-bold uppercase text-emerald-700">Estimated Sale Realization</div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1">{formatINR(potentialRetailValue)}</div>
          <div className="text-[11px] text-slate-500 mt-1">
            Projected Gross Margin: {formatINR(potentialRetailValue - totalStockValue)}
          </div>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-slate-200">
          <div className="text-[11px] font-bold uppercase text-rose-700">Reorder / Low Stock Alerts</div>
          <div className="text-2xl font-extrabold text-rose-600 mt-1">{lowStockItems.length} SKUs</div>
          <div className="text-[11px] text-slate-500 mt-1">At or below minimum threshold</div>
        </div>
      </div>

      <div className="bg-white p-4 rounded-2xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Filter inventory by SKU, product name, or HSN code..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-xl"
          />
        </div>
        <button
          onClick={() => setShowAddItem((s) => !s)}
          className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-400 text-xs font-bold flex items-center gap-1.5 shadow"
        >
          <Plus className="w-4 h-4" /> Add New Goods SKU
        </button>
      </div>

      {showAddItem && (
        <form onSubmit={handleAddItem} className="bg-white p-5 rounded-2xl border-2 border-slate-900 space-y-3 text-xs">
          <h3 className="text-sm font-extrabold text-slate-900">Register New Stock Item &amp; HSN Tariff</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">SKU Code *</label>
              <input
                type="text"
                required
                placeholder="e.g. POS-505"
                value={newItem.sku}
                onChange={(e) => setNewItem({ ...newItem, sku: e.target.value })}
                className="w-full p-2.5 border border-slate-300 rounded-xl font-mono uppercase"
              />
            </div>
            <div className="lg:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">Goods / Item Description *</label>
              <input
                type="text"
                required
                placeholder="e.g. Wireless Handheld Billing Terminal"
                value={newItem.name}
                onChange={(e) => setNewItem({ ...newItem, name: e.target.value })}
                className="w-full p-2.5 border border-slate-300 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">HSN / SAC Code</label>
              <input
                type="text"
                placeholder="8471"
                value={newItem.hsn}
                onChange={(e) => setNewItem({ ...newItem, hsn: e.target.value })}
                className="w-full p-2.5 border border-slate-300 rounded-xl font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Purchase Rate (₹)</label>
              <input
                type="number"
                required
                min="0"
                value={newItem.purchasePrice}
                onChange={(e) => setNewItem({ ...newItem, purchasePrice: e.target.value })}
                className="w-full p-2.5 border border-slate-300 rounded-xl font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Selling Rate (₹)</label>
              <input
                type="number"
                required
                min="0"
                value={newItem.salePrice}
                onChange={(e) => setNewItem({ ...newItem, salePrice: e.target.value })}
                className="w-full p-2.5 border border-slate-300 rounded-xl font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">GST Slab (%)</label>
              <select
                value={newItem.gstRate}
                onChange={(e) => setNewItem({ ...newItem, gstRate: Number(e.target.value) })}
                className="w-full p-2.5 border border-slate-300 rounded-xl bg-white"
              >
                {GST_RATES.map((r) => (
                  <option key={r} value={r}>
                    {r}% GST
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Opening Qty</label>
                <input
                  type="number"
                  required
                  min="0"
                  value={newItem.stock}
                  onChange={(e) => setNewItem({ ...newItem, stock: e.target.value })}
                  className="w-full p-2.5 border border-slate-300 rounded-xl font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Unit</label>
                <select
                  value={newItem.unit}
                  onChange={(e) => setNewItem({ ...newItem, unit: e.target.value })}
                  className="w-full p-2.5 border border-slate-300 rounded-xl bg-white"
                >
                  <option value="PCS">PCS</option>
                  <option value="UNIT">UNIT</option>
                  <option value="BOX">BOX</option>
                  <option value="KG">KG</option>
                  <option value="BAG">BAG</option>
                </select>
              </div>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowAddItem(false)}
              className="px-4 py-2 rounded-xl border border-slate-300 font-semibold"
            >
              Cancel
            </button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-emerald-600 text-white font-bold">
              Save SKU to Warehouse
            </button>
          </div>
        </form>
      )}

      <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-900 text-slate-200">
            <tr>
              <th className="p-3">SKU &amp; Item Name</th>
              <th className="p-3">HSN</th>
              <th className="p-3 text-right">Purchase Rate</th>
              <th className="p-3 text-right">Sale Rate</th>
              <th className="p-3 text-center">GST</th>
              <th className="p-3 text-right">In-Hand Stock</th>
              <th className="p-3 text-right">Stock Value</th>
              <th className="p-3 text-right">Quick Adjust</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredItems.map((it) => {
              const isLow = Number(it.stock) <= Number(it.minStock);
              return (
                <tr key={it.id} className="hover:bg-slate-50">
                  <td className="p-3">
                    <div className="font-bold text-slate-900">{it.name}</div>
                    <div className="text-[11px] font-mono text-slate-500">{it.sku}</div>
                  </td>
                  <td className="p-3 font-mono text-slate-700">{it.hsn}</td>
                  <td className="p-3 text-right font-mono">{formatINR(it.purchasePrice)}</td>
                  <td className="p-3 text-right font-mono font-semibold text-slate-900">{formatINR(it.salePrice)}</td>
                  <td className="p-3 text-center">
                    <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 font-bold">{it.gstRate}%</span>
                  </td>
                  <td className="p-3 text-right">
                    <span
                      className={`px-2.5 py-1 rounded-lg font-mono font-bold ${
                        isLow ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {it.stock} {it.unit}
                    </span>
                  </td>
                  <td className="p-3 text-right font-mono font-bold text-slate-900">
                    {formatINR(Number(it.stock) * Number(it.purchasePrice))}
                  </td>
                  <td className="p-3 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        onClick={() => adjustStock(it.id, -1)}
                        className="px-2 py-1 rounded border border-slate-300 hover:bg-slate-100 font-bold"
                        title="Decrease Stock by 1"
                      >
                        -1
                      </button>
                      <button
                        onClick={() => adjustStock(it.id, 1)}
                        className="px-2 py-1 rounded border border-slate-300 hover:bg-slate-100 font-bold"
                        title="Increase Stock by 1"
                      >
                        +1
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ============================================================================
// 19. MODULE 7: PARTY ACCOUNT & RECEIVABLE/PAYABLE AGEING
// ============================================================================

function PartyAccountModule({ company, parties, setParties, vouchers, notify }) {
  const [selectedPartyId, setSelectedPartyId] = useState(null);
  const [showAddParty, setShowAddParty] = useState(false);
  const [newParty, setNewParty] = useState({
    name: '',
    category: 'CUSTOMER',
    gstin: '',
    stateCode: company.stateCode,
    phone: '',
    email: '',
    address: '',
    creditDays: 30
  });

  const partySummaries = useMemo(() => {
    return parties.map((p) => {
      const pVouchers = vouchers.filter((v) => v.partyId === p.id && v.type !== 'PROFORMA');
      let receivable = 0;
      let payable = 0;
      let maxOverdueDays = 0;

      pVouchers.forEach((v) => {
        if (v.type === 'SALES') {
          const paid = v.paymentMode === 'CASH' || v.paymentMode === 'BANK' ? v.grandTotal : Number(v.paidAmount || 0);
          const due = Math.max(0, v.grandTotal - paid);
          receivable += due;
          if (due > 0) maxOverdueDays = Math.max(maxOverdueDays, daysBetween(v.date));
        } else if (v.type === 'SALES_RETURN') {
          if (v.paymentMode === 'CREDIT') receivable -= v.grandTotal;
        } else if (v.type === 'RECEIPT') {
          receivable -= v.grandTotal;
        } else if (v.type === 'PURCHASE') {
          const paid = v.paymentMode === 'CASH' || v.paymentMode === 'BANK' ? v.grandTotal : Number(v.paidAmount || 0);
          const due = Math.max(0, v.grandTotal - paid);
          payable += due;
          if (due > 0) maxOverdueDays = Math.max(maxOverdueDays, daysBetween(v.date));
        } else if (v.type === 'PURCHASE_RETURN') {
          if (v.paymentMode === 'CREDIT') payable -= v.grandTotal;
        } else if (v.type === 'PAYMENT') {
          payable -= v.grandTotal;
        }
      });

      return {
        ...p,
        vouchers: pVouchers,
        receivable: Math.max(0, receivable),
        payable: Math.max(0, payable),
        maxOverdueDays
      };
    });
  }, [parties, vouchers]);

  const handleCreateParty = (e) => {
    e.preventDefault();
    if (!newParty.name.trim()) return;
    const st = INDIAN_STATES.find((s) => s.code === newParty.stateCode) || INDIAN_STATES[0];
    const created = {
      id: `PTY-${Date.now()}`,
      companyId: company.id,
      name: newParty.name.trim(),
      category: newParty.category,
      gstin: newParty.gstin.trim().toUpperCase() || 'URP',
      stateCode: st.code,
      stateName: st.name,
      phone: newParty.phone.trim(),
      email: newParty.email.trim(),
      address: newParty.address.trim() || st.name,
      creditDays: Number(newParty.creditDays || 30)
    };
    setParties((prev) => [created, ...prev]);
    setNewParty({
      name: '',
      category: 'CUSTOMER',
      gstin: '',
      stateCode: company.stateCode,
      phone: '',
      email: '',
      address: '',
      creditDays: 30
    });
    setShowAddParty(false);
    notify(`Party Account "${created.name}" created.`);
  };

  const inspectedParty = partySummaries.find((p) => p.id === selectedPartyId) || null;

  return (
    <div className="space-y-6">
      <div className="bg-white p-4 rounded-2xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-extrabold text-slate-900">Party Account Directory &amp; Credit Ageing</h2>
          <p className="text-xs text-slate-500">
            Track Sundry Debtors, Sundry Creditors, Distributors &amp; Staff Imprest ledgers.
          </p>
        </div>
        <button
          onClick={() => setShowAddParty((s) => !s)}
          className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-400 text-xs font-bold flex items-center gap-1.5 shadow"
        >
          <Plus className="w-4 h-4" /> Add Party Account
        </button>
      </div>

      {showAddParty && (
        <form onSubmit={handleCreateParty} className="bg-white p-5 rounded-2xl border-2 border-slate-900 space-y-3 text-xs">
          <h3 className="text-sm font-extrabold text-slate-900">Add New Party Account</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="lg:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">Party / Firm Name *</label>
              <input
                type="text"
                required
                value={newParty.name}
                onChange={(e) => setNewParty({ ...newParty, name: e.target.value })}
                placeholder="e.g. Zenith Retail Enterprises"
                className="w-full p-2.5 border border-slate-300 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Account Category</label>
              <select
                value={newParty.category}
                onChange={(e) => setNewParty({ ...newParty, category: e.target.value })}
                className="w-full p-2.5 border border-slate-300 rounded-xl bg-white"
              >
                <option value="CUSTOMER">Customer (Debtor)</option>
                <option value="SUPPLIER">Supplier (Creditor)</option>
                <option value="DISTRIBUTOR">Distributor</option>
                <option value="STAFF">Staff Imprest</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">GSTIN</label>
              <input
                type="text"
                maxLength={15}
                value={newParty.gstin}
                onChange={(e) => setNewParty({ ...newParty, gstin: e.target.value })}
                placeholder="19AABCZ1234K1Z1 or URP"
                className="w-full p-2.5 border border-slate-300 rounded-xl font-mono uppercase"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">State</label>
              <select
                value={newParty.stateCode}
                onChange={(e) => setNewParty({ ...newParty, stateCode: e.target.value })}
                className="w-full p-2.5 border border-slate-300 rounded-xl bg-white"
              >
                {INDIAN_STATES.map((s) => (
                  <option key={s.code} value={s.code}>
                    {s.name} ({s.code})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Phone</label>
              <input
                type="text"
                value={newParty.phone}
                onChange={(e) => setNewParty({ ...newParty, phone: e.target.value })}
                placeholder="98300..."
                className="w-full p-2.5 border border-slate-300 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Credit Period (Days)</label>
              <input
                type="number"
                min="0"
                value={newParty.creditDays}
                onChange={(e) => setNewParty({ ...newParty, creditDays: e.target.value })}
                className="w-full p-2.5 border border-slate-300 rounded-xl"
              />
            </div>
            <div className="flex items-end justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddParty(false)}
                className="px-4 py-2.5 rounded-xl border border-slate-300 font-semibold"
              >
                Cancel
              </button>
              <button type="submit" className="px-5 py-2.5 rounded-xl bg-emerald-600 text-white font-bold">
                Save Party
              </button>
            </div>
          </div>
        </form>
      )}

      <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-900 text-slate-200">
            <tr>
              <th className="p-3">Party Account Name</th>
              <th className="p-3">Category</th>
              <th className="p-3">GSTIN &amp; State</th>
              <th className="p-3 text-right">Receivable (Dr)</th>
              <th className="p-3 text-right">Payable (Cr)</th>
              <th className="p-3 text-center">Ageing Status</th>
              <th className="p-3 text-right">Statement</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {partySummaries.map((p) => {
              const isOverdue = p.maxOverdueDays > p.creditDays && (p.receivable > 0 || p.payable > 0);
              return (
                <tr key={p.id} className="hover:bg-slate-50">
                  <td className="p-3">
                    <div className="font-bold text-slate-900">{p.name}</div>
                    <div className="text-[11px] text-slate-500">{p.phone} • {p.address}</div>
                  </td>
                  <td className="p-3">
                    <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-800 font-bold">{p.category}</span>
                  </td>
                  <td className="p-3">
                    <div className="font-mono text-slate-800">{p.gstin}</div>
                    <div className="text-[11px] text-slate-500">{p.stateName}</div>
                  </td>
                  <td className="p-3 text-right font-mono font-bold text-emerald-700">
                    {p.receivable > 0 ? formatINR(p.receivable) : '—'}
                  </td>
                  <td className="p-3 text-right font-mono font-bold text-rose-600">
                    {p.payable > 0 ? formatINR(p.payable) : '—'}
                  </td>
                  <td className="p-3 text-center">
                    {p.receivable === 0 && p.payable === 0 ? (
                      <span className="text-[11px] text-slate-400">Settled</span>
                    ) : isOverdue ? (
                      <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-700 font-bold">
                        Overdue ({p.maxOverdueDays}d)
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-bold">
                        Within Terms ({p.maxOverdueDays}d)
                      </span>
                    )}
                  </td>
                  <td className="p-3 text-right">
                    <button
                      onClick={() => setSelectedPartyId(selectedPartyId === p.id ? null : p.id)}
                      className="px-3 py-1 rounded-lg border border-slate-300 hover:bg-slate-100 font-bold text-slate-800"
                    >
                      {selectedPartyId === p.id ? 'Hide Account' : 'View Account'}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {inspectedParty && (
        <div className="bg-white p-5 rounded-2xl border-2 border-slate-900 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">
                Party Account Statement: {inspectedParty.name}
              </h3>
              <p className="text-xs text-slate-500">
                GSTIN: {inspectedParty.gstin} • Credit Limit Terms: {inspectedParty.creditDays} Days
              </p>
            </div>
            <button onClick={() => setSelectedPartyId(null)} className="p-1.5 rounded-lg hover:bg-slate-100">
              <X className="w-4 h-4" />
            </button>
          </div>
          {inspectedParty.vouchers.length === 0 ? (
            <div className="text-xs text-slate-400 py-4 text-center">No transactions posted for this party yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-100 text-slate-700">
                  <tr>
                    <th className="p-2.5">Date</th>
                    <th className="p-2.5">Voucher No.</th>
                    <th className="p-2.5">Voucher Type</th>
                    <th className="p-2.5">Mode</th>
                    <th className="p-2.5 text-right">Amount (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {inspectedParty.vouchers.map((v) => (
                    <tr key={v.id}>
                      <td className="p-2.5 font-mono">{v.date}</td>
                      <td className="p-2.5 font-mono font-bold">{v.voucherNo}</td>
                      <td className="p-2.5">{v.type}</td>
                      <td className="p-2.5">{v.paymentMode}</td>
                      <td className="p-2.5 text-right font-mono font-bold">{formatINR(v.grandTotal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 20. MODULE 8: CHART OF ACCOUNTS (COA) & DOUBLE-ENTRY GENERAL LEDGER
// ============================================================================

function CoaLedgerModule({ coa, setCoa, postings, trialBalance, rolePerms, notify }) {
  const [selectedCode, setSelectedCode] = useState('ALL');
  const [newAcc, setNewAcc] = useState({
    code: '',
    name: '',
    group: 'Indirect Expenses',
    type: 'EXPENSE',
    normal: 'Dr'
  });

  const filteredPostings = useMemo(() => {
    if (selectedCode === 'ALL') return postings;
    return postings.filter((p) => p.accountCode === selectedCode);
  }, [postings, selectedCode]);

  const handleCreateLedger = (e) => {
    e.preventDefault();
    if (!newAcc.code.trim() || !newAcc.name.trim()) return;
    if (coa.some((c) => c.code === newAcc.code.trim())) {
      notify('Account code already exists.', 'error');
      return;
    }
    setCoa((prev) => [...prev, { ...newAcc, code: newAcc.code.trim(), opening: 0 }]);
    setNewAcc({ code: '', name: '', group: 'Indirect Expenses', type: 'EXPENSE', normal: 'Dr' });
    notify('New Ledger Account added to Chart of Accounts.');
  };

  return (
    <div className="space-y-6">
      {rolePerms.canEdit && (
        <form
          onSubmit={handleCreateLedger}
          className="bg-white p-4 rounded-2xl border border-slate-200 flex flex-wrap items-end gap-3 text-xs"
        >
          <div>
            <label className="block font-semibold text-slate-700 mb-1">A/c Code</label>
            <input
              type="text"
              required
              placeholder="e.g. 5108"
              value={newAcc.code}
              onChange={(e) => setNewAcc({ ...newAcc, code: e.target.value })}
              className="w-24 p-2 border border-slate-300 rounded-xl font-mono"
            />
          </div>
          <div className="flex-1 min-w-[180px]">
            <label className="block font-semibold text-slate-700 mb-1">Ledger Account Name</label>
            <input
              type="text"
              required
              placeholder="e.g. Telephone & Internet Expense"
              value={newAcc.name}
              onChange={(e) => setNewAcc({ ...newAcc, name: e.target.value })}
              className="w-full p-2 border border-slate-300 rounded-xl"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Account Class</label>
            <select
              value={newAcc.type}
              onChange={(e) => {
                const t = e.target.value;
                setNewAcc({
                  ...newAcc,
                  type: t,
                  normal: t === 'ASSET' || t === 'EXPENSE' ? 'Dr' : 'Cr'
                });
              }}
              className="p-2 border border-slate-300 rounded-xl bg-white"
            >
              <option value="ASSET">Asset (Dr)</option>
              <option value="LIABILITY">Liability (Cr)</option>
              <option value="EQUITY">Equity / Capital (Cr)</option>
              <option value="INCOME">Income (Cr)</option>
              <option value="EXPENSE">Expense (Dr)</option>
            </select>
          </div>
          <button type="submit" className="px-4 py-2 rounded-xl bg-slate-900 text-amber-400 font-bold">
            + Add Account
          </button>
        </form>
      )}

      <div className="bg-white p-4 rounded-2xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-indigo-600" />
          <span className="text-xs font-bold text-slate-800">Inspect General Ledger Account:</span>
        </div>
        <select
          value={selectedCode}
          onChange={(e) => setSelectedCode(e.target.value)}
          className="p-2 text-xs border border-slate-300 rounded-xl bg-white font-semibold min-w-[260px]"
        >
          <option value="ALL">All Double-Entry Journal Postings ({postings.length})</option>
          {trialBalance.rows.map((acc) => (
            <option key={acc.code} value={acc.code}>
              {acc.code} — {acc.name} ({formatINR(Math.abs(acc.netBalance))} {acc.netBalance >= 0 ? 'Dr' : 'Cr'})
            </option>
          ))}
        </select>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-900 text-slate-200">
              <tr>
                <th className="p-3">Date</th>
                <th className="p-3">Voucher</th>
                <th className="p-3">Ledger Account</th>
                <th className="p-3">Particulars &amp; Attribution</th>
                <th className="p-3 text-right">Debit (Dr ₹)</th>
                <th className="p-3 text-right">Credit (Cr ₹)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredPostings.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50">
                  <td className="p-3 font-mono text-slate-600">{p.date}</td>
                  <td className="p-3 font-mono font-bold text-slate-900">{p.voucherNo}</td>
                  <td className="p-3">
                    <span className="font-mono text-[11px] text-indigo-700 font-bold">{p.accountCode}</span>{' '}
                    <span className="font-semibold text-slate-800">{p.accountName}</span>
                  </td>
                  <td className="p-3">
                    <div className="text-slate-700">{p.particulars}</div>
                    {p.audit && (
                      <div className="text-[10px] text-slate-400">
                        By {p.audit.createdByName} ({p.audit.createdByRole})
                      </div>
                    )}
                  </td>
                  <td className="p-3 text-right font-mono font-semibold text-emerald-700">
                    {p.dr > 0 ? formatINR(p.dr) : '—'}
                  </td>
                  <td className="p-3 text-right font-mono font-semibold text-indigo-700">
                    {p.cr > 0 ? formatINR(p.cr) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 21. MODULE 9: COMPLETE FINANCIAL STATEMENTS & GST RETURNS HUB (P&L, BS, TB, GSTR)
// ============================================================================

function FinancialReportsModule({ company, vouchers, items, trialBalance, notify }) {
  const [reportTab, setReportTab] = useState('PNL');
  const [period, setPeriod] = useState('YEARLY');

  const periodFactor = period === 'MONTHLY' ? 0.35 : period === 'QUARTERLY' ? 0.65 : 1;

  const salesRev = (trialBalance.rows.find((r) => r.code === '4001')?.closingCr || 0) * periodFactor;
  const salesRet = (trialBalance.rows.find((r) => r.code === '4002')?.closingDr || 0) * periodFactor;
  const netSales = Math.max(0, salesRev - salesRet);

  const purchases = (trialBalance.rows.find((r) => r.code === '5001')?.closingDr || 0) * periodFactor;
  const purchaseRet = (trialBalance.rows.find((r) => r.code === '5002')?.closingCr || 0) * periodFactor;
  const netPurchases = Math.max(0, purchases - purchaseRet);

  const closingStockVal = items.reduce((s, i) => s + Number(i.stock) * Number(i.purchasePrice), 0);
  const openingStockVal = 650000;
  const cogs = Math.max(0, openingStockVal + netPurchases - closingStockVal);
  const grossProfit = netSales - cogs;

  const indirectExpenses = trialBalance.rows
    .filter((r) => r.type === 'EXPENSE' && !['5001', '5002'].includes(r.code))
    .map((r) => ({ ...r, amt: r.closingDr * periodFactor }))
    .filter((r) => r.amt > 0);

  const totalIndirectExp = indirectExpenses.reduce((s, e) => s + e.amt, 0);
  const netProfit = grossProfit - totalIndirectExp;

  const fullSales =
    (trialBalance.rows.find((r) => r.code === '4001')?.closingCr || 0) -
    (trialBalance.rows.find((r) => r.code === '4002')?.closingDr || 0);
  const fullPurch =
    (trialBalance.rows.find((r) => r.code === '5001')?.closingDr || 0) -
    (trialBalance.rows.find((r) => r.code === '5002')?.closingCr || 0);
  const fullIndirect = trialBalance.rows
    .filter((r) => r.type === 'EXPENSE' && !['5001', '5002'].includes(r.code))
    .reduce((s, r) => s + r.closingDr, 0);
  const cumulativeNetProfit = fullSales - fullPurch - fullIndirect;

  const bsAssets = trialBalance.rows.filter((r) => r.type === 'ASSET' && r.closingDr > 0);
  const totalAssets = bsAssets.reduce((s, a) => s + a.closingDr, 0);

  const bsLiabilities = trialBalance.rows.filter(
    (r) => (r.type === 'LIABILITY' || r.type === 'EQUITY') && r.closingCr > 0
  );
  const totalLiabAndCap = bsLiabilities.reduce((s, l) => s + l.closingCr, 0) + cumulativeNetProfit;

  const salesInvoices = vouchers.filter((v) => v.type === 'SALES' && v.gstApplicable);
  const purchaseInvoices = vouchers.filter((v) => v.type === 'PURCHASE' && v.gstApplicable);

  const b2bSales = salesInvoices.filter((v) => v.partyGstin && v.partyGstin !== 'URP');
  const b2cSales = salesInvoices.filter((v) => !v.partyGstin || v.partyGstin === 'URP');

  const outCgst = salesInvoices.reduce((s, v) => s + Number(v.cgstTotal || 0), 0);
  const outSgst = salesInvoices.reduce((s, v) => s + Number(v.sgstTotal || 0), 0);
  const outIgst = salesInvoices.reduce((s, v) => s + Number(v.igstTotal || 0), 0);

  const inCgst = purchaseInvoices.reduce((s, v) => s + Number(v.cgstTotal || 0), 0);
  const inSgst = purchaseInvoices.reduce((s, v) => s + Number(v.sgstTotal || 0), 0);
  const inIgst = purchaseInvoices.reduce((s, v) => s + Number(v.igstTotal || 0), 0);

  const exportGstCsv = () => {
    const headers = ['Return', 'VoucherNo', 'Date', 'PartyName', 'GSTIN', 'Taxable', 'CGST', 'SGST', 'IGST', 'Total'];
    const rows = [
      ...salesInvoices.map((v) => [
        'GSTR-1',
        v.voucherNo,
        v.date,
        `"${v.partyName}"`,
        v.partyGstin,
        v.subTotal,
        v.cgstTotal,
        v.sgstTotal,
        v.igstTotal,
        v.grandTotal
      ]),
      ...purchaseInvoices.map((v) => [
        'GSTR-2B/ITC',
        v.voucherNo,
        v.date,
        `"${v.partyName}"`,
        v.partyGstin,
        v.subTotal,
        v.cgstTotal,
        v.sgstTotal,
        v.igstTotal,
        v.grandTotal
      ])
    ];
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${company.id}_GSTR1_3B_Summary.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notify('GSTR-1 & GSTR-3B Return CSV exported.');
  };

  return (
    <div className="space-y-6">
      <div className="bg-white p-3 rounded-2xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'PNL', label: 'Profit & Loss (P&L)' },
            { id: 'BS', label: 'Balance Sheet' },
            { id: 'TB', label: 'Trial Balance' },
            { id: 'GST', label: 'GSTR-1 & GSTR-3B Hub' }
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setReportTab(t.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition ${
                reportTab === t.id ? 'bg-slate-900 text-amber-400 shadow' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {reportTab === 'PNL' && (
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl text-xs font-semibold">
            {['MONTHLY', 'QUARTERLY', 'YEARLY'].map((p) => (
              <button
                key={p}
                onClick={() => setPeriod(p)}
                className={`px-2.5 py-1 rounded-lg ${
                  period === p ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        )}

        {reportTab === 'GST' && (
          <button
            onClick={exportGstCsv}
            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> Export GSTR CSV
          </button>
        )}
      </div>

      {reportTab === 'PNL' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
          <div className="border-b border-slate-100 pb-3 flex justify-between items-center">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Trading &amp; Profit and Loss Statement ({period})
              </h3>
              <p className="text-xs text-slate-500">
                {company.legalName} • FY {company.fy}
              </p>
            </div>
            <span
              className={`px-3 py-1 rounded-full text-xs font-bold ${
                netProfit >= 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
              }`}
            >
              {netProfit >= 0 ? 'Net Profit' : 'Net Loss'}: {formatINR(netProfit)}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
            <div className="border border-slate-200 rounded-xl p-4 space-y-2.5">
              <div className="font-bold text-slate-900 uppercase tracking-wider border-b pb-2">Trading Account</div>
              <div className="flex justify-between">
                <span>Net Sales Revenue (Less Credit Notes)</span>
                <span className="font-mono font-bold text-emerald-700">{formatINR(netSales)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Opening Stock (01 Apr 2026)</span>
                <span className="font-mono">{formatINR(openingStockVal)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Add: Net Purchases (Less Debit Notes)</span>
                <span className="font-mono">{formatINR(netPurchases)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Less: Closing Stock Valuation</span>
                <span className="font-mono">({formatINR(closingStockVal)})</span>
              </div>
              <div className="flex justify-between font-semibold border-t pt-2">
                <span>Cost of Goods Sold (COGS)</span>
                <span className="font-mono">{formatINR(cogs)}</span>
              </div>
              <div className="flex justify-between font-extrabold text-sm bg-slate-50 p-2.5 rounded-lg text-slate-900">
                <span>Gross Profit c/d</span>
                <span className="font-mono text-emerald-700">{formatINR(grossProfit)}</span>
              </div>
            </div>

            <div className="border border-slate-200 rounded-xl p-4 space-y-2.5">
              <div className="font-bold text-slate-900 uppercase tracking-wider border-b pb-2">
                Indirect Expenses &amp; Net Earnings
              </div>
              <div className="flex justify-between font-semibold">
                <span>Gross Profit b/d</span>
                <span className="font-mono text-emerald-700">{formatINR(grossProfit)}</span>
              </div>
              {indirectExpenses.length === 0 ? (
                <div className="text-slate-400 py-2">No indirect expenses recorded in this window.</div>
              ) : (
                indirectExpenses.map((e) => (
                  <div key={e.code} className="flex justify-between text-slate-600">
                    <span>
                      {e.name} ({e.code})
                    </span>
                    <span className="font-mono text-rose-600">{formatINR(e.amt)}</span>
                  </div>
                ))
              )}
              <div className="flex justify-between font-semibold border-t pt-2">
                <span>Total Operating &amp; Indirect Expenses</span>
                <span className="font-mono text-rose-600">{formatINR(totalIndirectExp)}</span>
              </div>
              <div className="flex justify-between font-extrabold text-sm bg-slate-900 text-amber-400 p-2.5 rounded-lg">
                <span>Net Profit Transferred to Capital</span>
                <span className="font-mono">{formatINR(netProfit)}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {reportTab === 'BS' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <div className="border-b border-slate-100 pb-3 flex flex-wrap justify-between items-center gap-2">
            <div>
              <h3 className="text-base font-bold text-slate-900">Balance Sheet (Statement of Financial Position)</h3>
              <p className="text-xs text-slate-500">As at 26 Nov 2026 • Double-Entry Reconciled</p>
            </div>
            <span className="text-xs font-bold px-3 py-1 rounded-full bg-emerald-100 text-emerald-800">
              Assets = Liabilities + Equity
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
            <div className="border border-slate-200 rounded-xl p-4 space-y-2.5">
              <div className="font-bold text-slate-900 uppercase border-b pb-2">Capital &amp; Liabilities</div>
              {bsLiabilities.map((l) => (
                <div key={l.code} className="flex justify-between">
                  <span className="text-slate-700">
                    {l.name} <span className="text-slate-400 font-mono">({l.code})</span>
                  </span>
                  <span className="font-mono font-semibold">{formatINR(l.closingCr)}</span>
                </div>
              ))}
              <div className="flex justify-between text-emerald-700 font-semibold">
                <span>Current Period Net Surplus (P&amp;L)</span>
                <span className="font-mono">{formatINR(cumulativeNetProfit)}</span>
              </div>
              <div className="flex justify-between font-extrabold text-sm bg-slate-900 text-amber-400 p-2.5 rounded-lg mt-3">
                <span>Total Liabilities &amp; Equity</span>
                <span className="font-mono">{formatINR(totalLiabAndCap)}</span>
              </div>
            </div>

            <div className="border border-slate-200 rounded-xl p-4 space-y-2.5">
              <div className="font-bold text-slate-900 uppercase border-b pb-2">
                Properties &amp; Assets (Including ITC)
              </div>
              {bsAssets.map((a) => (
                <div key={a.code} className="flex justify-between">
                  <span className="text-slate-700">
                    {a.name} <span className="text-slate-400 font-mono">({a.code})</span>
                  </span>
                  <span className="font-mono font-semibold">{formatINR(a.closingDr)}</span>
                </div>
              ))}
              <div className="flex justify-between font-extrabold text-sm bg-slate-900 text-amber-400 p-2.5 rounded-lg mt-3">
                <span>Total Assets</span>
                <span className="font-mono">{formatINR(totalAssets)}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {reportTab === 'TB' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Trial Balance — Complete Chart of Accounts Summary
              </h3>
              <p className="text-xs text-slate-500">
                Verifies mathematical equality of all Debit and Credit ledger balances.
              </p>
            </div>
            <span
              className={`text-xs font-bold px-3 py-1 rounded-full ${
                Math.abs(trialBalance.grandDr - trialBalance.grandCr) < 0.01
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-rose-100 text-rose-800'
              }`}
            >
              {Math.abs(trialBalance.grandDr - trialBalance.grandCr) < 0.01
                ? '✓ Trial Balance Tallied (Dr = Cr)'
                : 'Out of Balance'}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-900 text-slate-200">
                <tr>
                  <th className="p-3">Code</th>
                  <th className="p-3">Ledger Account Name</th>
                  <th className="p-3">Group</th>
                  <th className="p-3 text-right">Closing Debit (Dr ₹)</th>
                  <th className="p-3 text-right">Closing Credit (Cr ₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {trialBalance.rows
                  .filter((r) => r.closingDr > 0 || r.closingCr > 0)
                  .map((r) => (
                    <tr key={r.code} className="hover:bg-slate-50">
                      <td className="p-3 font-mono font-bold text-indigo-700">{r.code}</td>
                      <td className="p-3 font-semibold text-slate-900">{r.name}</td>
                      <td className="p-3 text-slate-500">{r.group}</td>
                      <td className="p-3 text-right font-mono font-semibold text-emerald-700">
                        {r.closingDr > 0 ? formatINR(r.closingDr) : '—'}
                      </td>
                      <td className="p-3 text-right font-mono font-semibold text-indigo-700">
                        {r.closingCr > 0 ? formatINR(r.closingCr) : '—'}
                      </td>
                    </tr>
                  ))}
              </tbody>
              <tfoot className="bg-slate-900 text-amber-400 font-extrabold text-sm">
                <tr>
                  <td colSpan={3} className="p-3.5 text-right">
                    Grand Total (Trial Balance):
                  </td>
                  <td className="p-3.5 text-right font-mono">{formatINR(trialBalance.grandDr)}</td>
                  <td className="p-3.5 text-right font-mono">{formatINR(trialBalance.grandCr)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {reportTab === 'GST' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white p-5 rounded-2xl border border-slate-200 space-y-2 text-xs">
              <div className="flex items-center justify-between border-b pb-2">
                <span className="font-bold text-slate-900 text-sm">GSTR-1 Outward Supplies Summary</span>
                <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 font-bold">
                  {salesInvoices.length} Tax Invoices
                </span>
              </div>
              <div className="flex justify-between">
                <span>B2B Registered Invoices ({b2bSales.length}):</span>
                <span className="font-mono font-bold">
                  {formatINR(b2bSales.reduce((s, v) => s + v.subTotal, 0))}
                </span>
              </div>
              <div className="flex justify-between">
                <span>B2C Unregistered Invoices ({b2cSales.length}):</span>
                <span className="font-mono font-bold">
                  {formatINR(b2cSales.reduce((s, v) => s + v.subTotal, 0))}
                </span>
              </div>
              <div className="flex justify-between text-rose-600 font-semibold pt-1 border-t">
                <span>Total Output Tax Liability (CGST+SGST+IGST):</span>
                <span className="font-mono">{formatINR(outCgst + outSgst + outIgst)}</span>
              </div>
            </div>

            <div className="bg-slate-900 text-white p-5 rounded-2xl border border-slate-800 space-y-2 text-xs">
              <div className="flex items-center justify-between border-b border-slate-700 pb-2">
                <span className="font-bold text-amber-400 text-sm">GSTR-3B Net Tax Payable Computation</span>
                <span className="text-[11px] text-slate-400">Output Tax − Eligible ITC</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-300">Net CGST Payable (Out {formatINR(outCgst)} − ITC {formatINR(inCgst)}):</span>
                <span className="font-mono font-bold text-emerald-400">
                  {formatINR(Math.max(0, outCgst - inCgst))}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-300">Net SGST Payable (Out {formatINR(outSgst)} − ITC {formatINR(inSgst)}):</span>
                <span className="font-mono font-bold text-emerald-400">
                  {formatINR(Math.max(0, outSgst - inSgst))}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-300">Net IGST Payable (Out {formatINR(outIgst)} − ITC {formatINR(inIgst)}):</span>
                <span className="font-mono font-bold text-amber-300">
                  {formatINR(Math.max(0, outIgst - inIgst))}
                </span>
              </div>
              <div className="flex justify-between text-sm font-extrabold pt-2 border-t border-slate-700 text-amber-400">
                <span>Total Net Cash Challan Payable:</span>
                <span className="font-mono">
                  {formatINR(
                    Math.max(0, outCgst - inCgst) +
                      Math.max(0, outSgst - inSgst) +
                      Math.max(0, outIgst - inIgst)
                  )}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 22. MODULE 10: STAFF & RBAC SECURITY PROVISIONING
// ============================================================================

function StaffRbacModule({ companyId, users, setUsers, currentUser, notify }) {
  const companyUsers = users.filter((u) => u.companyId === companyId);
  const [newStaff, setNewStaff] = useState({
    id: '',
    name: '',
    role: 'SALES_OP',
    password: '123'
  });

  const handleAddUser = (e) => {
    e.preventDefault();
    if (!newStaff.id.trim() || !newStaff.name.trim()) return;
    const formattedId = newStaff.id.trim().toUpperCase();
    if (companyUsers.some((u) => u.id === formattedId)) {
      notify('Staff ID already exists in this company.', 'error');
      return;
    }
    setUsers((prev) => [
      ...prev,
      {
        companyId,
        id: formattedId,
        name: newStaff.name.trim(),
        role: newStaff.role,
        password: newStaff.password || '123',
        active: true
      }
    ]);
    setNewStaff({ id: '', name: '', role: 'SALES_OP', password: '123' });
    notify(`Staff account ${formattedId} provisioned.`);
  };

  const toggleActive = (usr) => {
    if (usr.id === currentUser.id) {
      notify('Cannot suspend your own active session.', 'error');
      return;
    }
    setUsers((prev) =>
      prev.map((u) => (u.companyId === companyId && u.id === usr.id ? { ...u, active: !u.active } : u))
    );
    notify(`Updated access status for ${usr.name}.`);
  };

  return (
    <div className="space-y-6">
      <form onSubmit={handleAddUser} className="bg-white p-5 rounded-2xl border border-slate-200 space-y-3 text-xs">
        <h3 className="text-sm font-bold text-slate-900">Provision New Staff / Operator Credentials</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Staff ID *</label>
            <input
              type="text"
              required
              placeholder="e.g. SLS-02"
              value={newStaff.id}
              onChange={(e) => setNewStaff({ ...newStaff, id: e.target.value })}
              className="w-full p-2.5 border border-slate-300 rounded-xl font-mono uppercase"
            />
          </div>
          <div className="lg:col-span-2">
            <label className="block font-semibold text-slate-700 mb-1">Full Name *</label>
            <input
              type="text"
              required
              placeholder="e.g. Tanmoy Mukherjee"
              value={newStaff.name}
              onChange={(e) => setNewStaff({ ...newStaff, name: e.target.value })}
              className="w-full p-2.5 border border-slate-300 rounded-xl"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">RBAC Role</label>
            <select
              value={newStaff.role}
              onChange={(e) => setNewStaff({ ...newStaff, role: e.target.value })}
              className="w-full p-2.5 border border-slate-300 rounded-xl bg-white"
            >
              {Object.entries(ROLE_CONFIG).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-end">
            <button type="submit" className="w-full py-2.5 rounded-xl bg-slate-900 text-amber-400 font-bold">
              + Create Staff ID
            </button>
          </div>
        </div>
      </form>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-900 text-slate-200">
            <tr>
              <th className="p-3">Staff ID</th>
              <th className="p-3">Name</th>
              <th className="p-3">Assigned Role</th>
              <th className="p-3">Data Isolation &amp; Permissions</th>
              <th className="p-3 text-right">Account Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {companyUsers.map((u) => {
              const rc = ROLE_CONFIG[u.role];
              return (
                <tr key={u.id} className="hover:bg-slate-50">
                  <td className="p-3 font-mono font-bold text-slate-900">{u.id}</td>
                  <td className="p-3 font-semibold text-slate-800">{u.name}</td>
                  <td className="p-3">
                    <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-800 font-bold">{rc.label}</span>
                  </td>
                  <td className="p-3 text-slate-600">
                    {rc.isolated
                      ? 'Isolated Scope (Sees own entries only)'
                      : rc.canPurge
                      ? 'Full Vault Control + Permanent Purge'
                      : rc.canEdit
                      ? 'Full Ledger Access + Edit & Soft Delete'
                      : 'Full Financial Viewing + Entry Posting'}
                  </td>
                  <td className="p-3 text-right">
                    <button
                      onClick={() => toggleActive(u)}
                      className={`px-3 py-1 rounded-lg font-bold ${
                        u.active ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-700'
                      }`}
                    >
                      {u.active ? 'Active' : 'Suspended'}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ============================================================================
// 23. MODULE 11: RECYCLE BIN & PERMANENT PURGE GOVERNANCE
// ============================================================================

function RecycleBinModule({
  deletedVouchers,
  deletedAlerts,
  rolePerms,
  onRestoreVoucher,
  onPurgeVoucher,
  onRestoreAlert,
  onPurgeAlert
}) {
  return (
    <div className="space-y-6">
      <div className="bg-white p-5 rounded-2xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">Soft-Deleted Vouchers &amp; Alerts Recycle Bin</h2>
          <p className="text-xs text-slate-500">
            Deleted items are excluded from Double-Entry Ledgers &amp; Financial Reports until restored.
          </p>
        </div>
        <span className="text-xs font-semibold px-3 py-1.5 rounded-xl bg-slate-100 text-slate-700">
          {rolePerms.canPurge ? 'Core Admin Purge Enabled' : 'Restore Only (Purge Restricted to Core Admin)'}
        </span>
      </div>

      <div className="space-y-3">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
          Deleted Vouchers ({deletedVouchers.length})
        </h3>
        {deletedVouchers.length === 0 ? (
          <div className="bg-white p-8 rounded-2xl border border-slate-200 text-center text-xs text-slate-400">
            Recycle bin is empty.
          </div>
        ) : (
          deletedVouchers.map((v) => (
            <div
              key={v.id}
              className="bg-white p-4 rounded-2xl border border-rose-200 flex flex-wrap items-center justify-between gap-3"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-sm text-slate-900">{v.voucherNo}</span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-rose-100 text-rose-800">{v.type}</span>
                </div>
                <div className="text-xs text-slate-600 mt-1">
                  {v.partyName} • {formatINR(v.grandTotal)} • Deleted by {v.deletedBy} at {v.deletedAt}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => onRestoreVoucher(v.id)}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                >
                  Restore to Books
                </button>
                {rolePerms.canPurge && (
                  <button
                    onClick={() => onPurgeVoucher(v.id)}
                    className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
                  >
                    Permanent Purge
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {deletedAlerts.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Dismissed Alerts ({deletedAlerts.length})
          </h3>
          {deletedAlerts.map((a) => (
            <div
              key={a.id}
              className="bg-white p-3.5 rounded-xl border border-slate-200 flex items-center justify-between text-xs"
            >
              <span>
                <strong>{a.title}</strong>: {a.message}
              </span>
              <div className="flex gap-2">
                <button onClick={() => onRestoreAlert(a.id)} className="text-emerald-700 font-bold hover:underline">
                  Restore
                </button>
                {rolePerms.canPurge && (
                  <button onClick={() => onPurgeAlert(a.id)} className="text-rose-600 font-bold hover:underline">
                    Purge
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 24. STATUTORY TAX INVOICE / PROFORMA PRINT PREVIEW MODAL
// ============================================================================

function TaxInvoicePreviewModal({ voucher, company, onClose }) {
  const isInter = voucher.placeOfSupply !== company.stateCode;
  const posState = INDIAN_STATES.find((s) => s.code === voucher.placeOfSupply)?.name || company.stateName;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white max-w-3xl w-full rounded-2xl shadow-2xl border border-slate-300 overflow-hidden my-auto">
        <div className="bg-slate-900 text-white px-5 py-3 flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-amber-400">
            Statutory Document Preview • {voucher.voucherNo}
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => window.print()}
              className="px-3 py-1.5 rounded-lg bg-amber-400 text-slate-950 text-xs font-extrabold flex items-center gap-1"
            >
              <Printer className="w-3.5 h-3.5" /> Print / Save PDF
            </button>
            <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-800">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-6 sm:p-8 space-y-5 text-xs text-slate-900">
          <div className="flex flex-wrap justify-between items-start gap-4 border-b-2 border-slate-900 pb-4">
            <div>
              <BGproLogo size="sm" dark={false} />
              <div className="font-extrabold text-base mt-2">{company.legalName}</div>
              <div className="text-slate-600">{company.address}</div>
              <div className="font-mono font-bold mt-1">
                GSTIN: {company.gstin} • State: {company.stateName} ({company.stateCode})
              </div>
            </div>
            <div className="text-right">
              <div className="text-lg font-black uppercase tracking-wide text-slate-900">
                {voucher.type === 'PROFORMA'
                  ? 'PROFORMA INVOICE'
                  : voucher.gstApplicable
                  ? 'TAX INVOICE'
                  : 'BILL OF SUPPLY'}
              </div>
              <div className="font-mono font-bold text-sm mt-1">No: {voucher.voucherNo}</div>
              <div>Date: {voucher.date}</div>
              <div>Place of Supply: {posState} ({voucher.placeOfSupply})</div>
              {voucher.ewayBill && <div className="font-mono text-[11px]">E-Way Bill: {voucher.ewayBill}</div>}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
            <div>
              <div className="text-[10px] font-bold uppercase text-slate-400">Billed To (Recipient)</div>
              <div className="font-bold text-sm text-slate-900 mt-0.5">{voucher.partyName}</div>
              <div className="font-mono text-slate-700">GSTIN: {voucher.partyGstin || 'URP'}</div>
            </div>
            <div className="sm:text-right">
              <div className="text-[10px] font-bold uppercase text-slate-400">Settlement &amp; Bank Details</div>
              <div className="font-semibold mt-0.5">{company.bankName}</div>
              <div className="font-mono text-slate-600">
                A/c: {company.bankAc} • IFSC: {company.ifsc}
              </div>
            </div>
          </div>

          <table className="w-full border-collapse border border-slate-300 text-xs">
            <thead>
              <tr className="bg-slate-900 text-white">
                <th className="border border-slate-300 p-2 text-left">#</th>
                <th className="border border-slate-300 p-2 text-left">Description of Goods</th>
                <th className="border border-slate-300 p-2 text-center">HSN</th>
                <th className="border border-slate-300 p-2 text-right">Qty</th>
                <th className="border border-slate-300 p-2 text-right">Rate</th>
                <th className="border border-slate-300 p-2 text-right">Taxable</th>
                {voucher.gstApplicable && (
                  <th className="border border-slate-300 p-2 text-right">{isInter ? 'IGST' : 'CGST+SGST'}</th>
                )}
                <th className="border border-slate-300 p-2 text-right">Total (₹)</th>
              </tr>
            </thead>
            <tbody>
              {(voucher.items || []).map((it, idx) => (
                <tr key={idx}>
                  <td className="border border-slate-300 p-2">{idx + 1}</td>
                  <td className="border border-slate-300 p-2 font-semibold">{it.name}</td>
                  <td className="border border-slate-300 p-2 text-center font-mono">{it.hsn}</td>
                  <td className="border border-slate-300 p-2 text-right">{it.qty}</td>
                  <td className="border border-slate-300 p-2 text-right font-mono">{formatINR(it.rate)}</td>
                  <td className="border border-slate-300 p-2 text-right font-mono">{formatINR(it.taxable)}</td>
                  {voucher.gstApplicable && (
                    <td className="border border-slate-300 p-2 text-right font-mono">
                      {formatINR(isInter ? it.igst : Number(it.cgst || 0) + Number(it.sgst || 0))} ({it.gstRate}%)
                    </td>
                  )}
                  <td className="border border-slate-300 p-2 text-right font-mono font-bold">{formatINR(it.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="flex flex-wrap justify-between items-end gap-4 pt-2">
            <div className="text-[11px] text-slate-500 max-w-sm">
              <div>
                <strong>Notes:</strong> {voucher.notes || 'Goods once sold will not be taken back without prior approval.'}
              </div>
              {voucher.irn && <div className="font-mono mt-1 break-all">IRN: {voucher.irn}</div>}
            </div>
            <div className="w-64 space-y-1.5 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
              <div className="flex justify-between">
                <span>Taxable Subtotal:</span>
                <span className="font-mono font-semibold">{formatINR(voucher.subTotal)}</span>
              </div>
              {voucher.gstApplicable && !isInter && (
                <>
                  <div className="flex justify-between">
                    <span>CGST Output:</span>
                    <span className="font-mono">{formatINR(voucher.cgstTotal)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>SGST Output:</span>
                    <span className="font-mono">{formatINR(voucher.sgstTotal)}</span>
                  </div>
                </>
              )}
              {voucher.gstApplicable && isInter && (
                <div className="flex justify-between">
                  <span>IGST Output:</span>
                  <span className="font-mono">{formatINR(voucher.igstTotal)}</span>
                </div>
              )}
              <div className="flex justify-between text-sm font-black border-t border-slate-300 pt-1.5">
                <span>Invoice Grand Total:</span>
                <span className="font-mono">{formatINR(voucher.grandTotal)}</span>
              </div>
            </div>
          </div>

          <EntryAuditFooter audit={voucher.audit} />
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 25. ROOT EXPORT WRAPPED IN ERROR BOUNDARY
// ============================================================================

export default function App() {
  return (
    <ErrorBoundary>
      <BGproWorkspace />
    </ErrorBoundary>
  );
}
