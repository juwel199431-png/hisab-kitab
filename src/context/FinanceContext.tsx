import React, { createContext, useContext, useEffect, useMemo, useState, useCallback, useRef } from 'react';
import type { User } from 'firebase/auth';
import {
  AccountSection,
  AppData,
  BankAccount,
  BossSalaryDeposit,
  Category,
  DpsInsuranceAccount,
  LoanRecord,
  KuwaitPersonalLoan,
  KuwaitReceivableBorrower,
  KuwaitReceivableTransaction,
  KuwaitPayableLender,
  KuwaitPayableTransaction,
  OfficeCashEntry,
  BdReceivableBorrower,
  BdReceivableTransaction,
  AmanatParty,
  AmanatTransaction,
  SmartAlert,
  Transaction,
} from '../types/finance';
import { INITIAL_APP_DATA } from '../utils/initialData';
import {
  calculateBankBalance,
  calculateSavingsBalance,
  calculateLoanBalance,
  LANG_STORAGE_KEY,
  loadStoredData,
  saveData,
  validateAndSanitizeAppData,
  forceAutoSnapshot,
  getLedgerFingerprint,
  getPendingCloudSync,
  setPendingCloudSync,
  mergeAppData,
} from '../utils/storage';
import { formatCurrency, TRANSLATIONS, getNextVoucherNumber } from '../utils/formatters';
import {
  subscribeToCloudLedger,
  pushToCloudLedger,
  pushToCloudLedgerNow,
  pullCloudLedgerFromServer,
  cancelPendingCloudPush,
  subscribeToAuthChanges,
  signInCloudWithGoogle,
  signOutCloud,
  isAuthorizedCloudOwner,
  getReadableCloudErrorMessage,
  getCloudErrorDetail,
} from '../firebase';
import {
  loadPinSecurityState,
  migrateLegacyPinIfNeeded,
  createHashedPinState,
  clearHashedPinState,
  verifyHashedPin,
  hasLegacyPlaintextPin,
  PinVerifyResult,
} from '../utils/securityCrypto';
import {
  ThemePreferences,
  DEFAULT_THEME_PREFS,
  loadThemePreferences,
  saveThemePreferences,
  applyThemePreferences,
} from '../utils/themeEngine';

interface FinanceContextType {
  data: AppData;
  lang: 'bn' | 'en';
  setLang: (lang: 'bn' | 'en') => void;
  t: (key: keyof typeof TRANSLATIONS.bn) => string;
  activeSection: AccountSection;
  setActiveSection: (section: AccountSection) => void;

  // Auto-generated Sequential Voucher / Invoice Number
  getNextVoucherNo: () => string;
  
  // Privacy & Theme Customizer (Dark/Light, Primary Brand Color, Font Family)
  isPrivacyMode: boolean;
  togglePrivacyMode: () => void;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  themePrefs: ThemePreferences;
  updateThemePrefs: (updates: Partial<ThemePreferences>) => void;
  resetThemePrefs: () => void;
  isThemeModalOpen: boolean;
  setIsThemeModalOpen: (open: boolean) => void;
  formatAmount: (amount: number, currency: 'BDT' | 'KWD') => string;

  // Currency Converter & Net Worth
  kwdRate: number;
  setKwdRate: (rate: number) => void;
  isConverterOpen: boolean;
  setIsConverterOpen: (open: boolean) => void;
  getTotalNetWorthBdt: () => number;

  // Smart Due Dates & Alerts with Seen/Unread Tracking
  isAlertsOpen: boolean;
  setIsAlertsOpen: (open: boolean) => void;
  smartAlerts: SmartAlert[];
  totalAlertsCount: number;
  unreadAlertsCount: number;
  markAlertsAsSeen: () => void;
  markSingleAlertAsSeen: (id: string, isOverdue?: boolean) => void;
  isAlertSeen: (id: string, isOverdue?: boolean) => boolean;
  resetAllSeenAlerts: () => void;

  // Modals
  isQuickAddOpen: boolean;
  setIsQuickAddOpen: (open: boolean) => void;
  quickAddDefaultSection?: AccountSection;
  openQuickAddWithSection: (section: AccountSection) => void;
  isBackupModalOpen: boolean;
  setIsBackupModalOpen: (open: boolean) => void;
  isCategoryModalOpen: boolean;
  setIsCategoryModalOpen: (open: boolean) => void;
  isWelcomeIntroOpen: boolean;
  setIsWelcomeIntroOpen: (open: boolean) => void;

  // Calculators
  getBankBalance: (bankId: string) => number;
  getSavingsBalance: (savingsId: string) => number;
  getTotalBdBanksBalance: () => number;
  getTotalDpsSavings: () => number;
  getTotalInsuranceSavings: () => number;
  getKuwaitPersonalTotals: (monthFilter?: string) => { totalExpense: number; count: number };
  getBossSalaryTotals: (monthFilter?: string) => {
    totalDeposited: number;
    totalRegularExpenses: number;
    totalLoanGiven: number;
    totalLoanReturned: number;
    netLoanOutstanding: number;
    totalExpenses: number;
    remainingBalance: number;
  };
  getEmdadTotals: () => {
    totalSpent: number;
    totalPaid: number;
    totalUnpaid: number;
    count: number;
  };
  getKuwaitExtraIncomeTotal: (monthFilter?: string) => {
    totalIncome: number;
    count: number;
  };
  getKuwaitLoanTotals: () => {
    totalLoaned: number;
    totalPaid: number;
    totalUnpaid: number;
    unpaidCount: number;
    totalCount: number;
  };
  getLoanBalance: (loanId: string) => {
    basePaid: number;
    repaidFromBanks: number;
    totalPaid: number;
    remaining: number;
    progress: number;
    repaymentsCount: number;
  };
  getLoanRepayments: (loanId?: string) => Transaction[];

  // Actions
  addTransaction: (tx: Omit<Transaction, 'id' | 'createdAt'>) => void;
  updateTransaction: (id: string, updates: Partial<Transaction>) => void;
  deleteTransaction: (id: string) => void;
  togglePaymentStatus: (id: string) => void;
  addBossDeposit: (deposit: Omit<BossSalaryDeposit, 'id' | 'createdAt'>) => void;
  updateBossDeposit: (id: string, updates: Partial<BossSalaryDeposit>) => void;
  deleteBossDeposit: (id: string) => void;
  addCategory: (category: Omit<Category, 'id' | 'isCustom'>) => Category;
  deleteCategory: (id: string) => void;
  addBankAccount: (bank: Omit<BankAccount, 'id' | 'currency'>) => void;
  updateBankAccount: (id: string, updates: Partial<BankAccount>) => void;
  addSavingsAccount: (savings: Omit<DpsInsuranceAccount, 'id' | 'currency'>) => void;
  updateSavingsAccount: (id: string, updates: Partial<DpsInsuranceAccount>) => void;
  addLoan: (loan: Omit<LoanRecord, 'id' | 'currency'>) => void;
  updateLoan: (id: string, updates: Partial<LoanRecord>) => void;
  deleteLoan: (id: string) => void;
  // Loan Repayments & Invoices
  addLoanRepayment: (repayment: {
    loanId: string;
    fromBankId: string;
    amount: number;
    date: string;
    invoiceNo?: string;
    note?: string;
  }) => Transaction;
  updateLoanRepayment: (
    txId: string,
    updates: { fromBankId?: string; amount?: number; date?: string; invoiceNo?: string; note?: string }
  ) => void;
  deleteLoanRepayment: (txId: string) => void;
  // Kuwait Personal Loans Given (Legacy & New Person-wise system)
  addKuwaitLoan: (loan: Omit<KuwaitPersonalLoan, 'id' | 'currency' | 'createdAt'>) => void;
  updateKuwaitLoan: (id: string, updates: Partial<KuwaitPersonalLoan>) => void;
  deleteKuwaitLoan: (id: string) => void;
  toggleKuwaitLoanStatus: (id: string) => void;
  // Personal Receivable Loans (ব্যক্তিগত পাওনা / কাউকে লোন দেওয়া ও কিস্তিতে/আংশিক আদায়)
  getKuwaitReceivableTotals: () => {
    totalLent: number;
    totalCollected: number;
    totalRemaining: number;
    activeBorrowersCount: number;
    totalBorrowersCount: number;
    transactionsCount: number;
  };
  getBorrowerBalance: (borrowerId: string) => {
    totalLent: number;
    totalCollected: number;
    remaining: number;
    lendCount: number;
    collectCount: number;
    transactions: KuwaitReceivableTransaction[];
  };
  addKuwaitReceivableBorrower: (borrower: Omit<KuwaitReceivableBorrower, 'id' | 'createdAt'>) => KuwaitReceivableBorrower;
  updateKuwaitReceivableBorrower: (id: string, updates: Partial<KuwaitReceivableBorrower>) => void;
  deleteKuwaitReceivableBorrower: (id: string) => void;
  addKuwaitReceivableTransaction: (tx: Omit<KuwaitReceivableTransaction, 'id' | 'createdAt'>) => KuwaitReceivableTransaction;
  updateKuwaitReceivableTransaction: (id: string, updates: Partial<KuwaitReceivableTransaction>) => void;
  deleteKuwaitReceivableTransaction: (id: string) => void;
  // Kuwait Personal Payable Loans (ব্যক্তিগত দেনা / কারো কাছ থেকে লোন নেওয়া ও পরিশোধ)
  getKuwaitPayableTotals: () => {
    totalBorrowed: number;
    totalRepaid: number;
    totalRemaining: number;
    activeLendersCount: number;
    totalLendersCount: number;
    transactionsCount: number;
  };
  getLenderBalance: (lenderId: string) => {
    totalBorrowed: number;
    totalRepaid: number;
    remaining: number;
    borrowCount: number;
    repayCount: number;
    transactions: KuwaitPayableTransaction[];
  };
  addKuwaitPayableLender: (lender: Omit<KuwaitPayableLender, 'id' | 'createdAt'>) => KuwaitPayableLender;
  updateKuwaitPayableLender: (id: string, updates: Partial<KuwaitPayableLender>) => void;
  deleteKuwaitPayableLender: (id: string) => void;
  addKuwaitPayableTransaction: (tx: Omit<KuwaitPayableTransaction, 'id' | 'createdAt'>) => KuwaitPayableTransaction;
  updateKuwaitPayableTransaction: (id: string, updates: Partial<KuwaitPayableTransaction>) => void;
  deleteKuwaitPayableTransaction: (id: string) => void;
  // Office / Accounts Daily Cash Handover & Expense Ledger
  getOfficeCashSummary: (filterMode?: 'day' | 'month' | 'all', filterValue?: string) => {
    priorCarryForward: number;
    openingBalance: number;
    totalCashIn: number;
    totalExpense: number;
    closingBalance: number;
    cashInCount: number;
    expenseCount: number;
  };
  addOfficeCashEntry: (entry: Omit<OfficeCashEntry, 'id' | 'createdAt' | 'currency'>) => OfficeCashEntry;
  updateOfficeCashEntry: (id: string, updates: Partial<OfficeCashEntry>) => void;
  deleteOfficeCashEntry: (id: string) => void;
  // BD Bank Receivable Loans (বাংলাদেশের ব্যাংক থেকে কাউকে টাকা লোন দেওয়া ও ব্যাংকে ফেরত নেওয়া)
  getBdReceivableTotals: () => {
    totalLent: number;
    totalCollected: number;
    totalRemaining: number;
    activeBorrowersCount: number;
    totalBorrowersCount: number;
    transactionsCount: number;
  };
  getBdBorrowerBalance: (borrowerId: string) => {
    totalLent: number;
    totalCollected: number;
    remaining: number;
    lendCount: number;
    collectCount: number;
    transactions: BdReceivableTransaction[];
  };
  addBdReceivableBorrower: (borrower: Omit<BdReceivableBorrower, 'id' | 'createdAt'>) => BdReceivableBorrower;
  updateBdReceivableBorrower: (id: string, updates: Partial<BdReceivableBorrower>) => void;
  deleteBdReceivableBorrower: (id: string) => void;
  addBdReceivableTransaction: (tx: Omit<BdReceivableTransaction, 'id' | 'createdAt' | 'currency'>) => BdReceivableTransaction;
  updateBdReceivableTransaction: (id: string, updates: Partial<BdReceivableTransaction>) => void;
  deleteBdReceivableTransaction: (id: string) => void;
  // Kuwait Client Amanat / Held Deposit Fund (কুয়েতে কারো টাকা জমা রেখে খরচ, কালেকশন ও বুঝিয়ে দেওয়া)
  getAmanatTotals: () => {
    totalDeposited: number;
    totalSpent: number;
    totalCollected: number;
    totalSettled: number;
    totalHeldBalance: number;
    totalUncollectedExpense: number;
    activePartiesCount: number;
    settledPartiesCount: number;
    totalPartiesCount: number;
    transactionsCount: number;
  };
  getAmanatPartySummary: (partyId: string) => {
    totalDeposited: number;
    totalSpent: number;
    totalCollected: number;
    totalSettled: number;
    heldBalance: number;
    uncollectedExpenses: AmanatTransaction[];
    uncollectedExpenseTotal: number;
    transactions: AmanatTransaction[];
  };
  addAmanatParty: (party: Omit<AmanatParty, 'id' | 'createdAt'>) => AmanatParty;
  updateAmanatParty: (id: string, updates: Partial<AmanatParty>) => void;
  deleteAmanatParty: (id: string) => void;
  addAmanatTransaction: (tx: Omit<AmanatTransaction, 'id' | 'createdAt' | 'currency'>) => AmanatTransaction;
  updateAmanatTransaction: (id: string, updates: Partial<AmanatTransaction>) => void;
  deleteAmanatTransaction: (id: string) => void;
  restoreAllData: (newData: AppData) => void;
  resetToDemoData: () => void;

  // Universal Search
  isUniversalSearchOpen: boolean;
  setIsUniversalSearchOpen: (open: boolean) => void;

  // Advanced Operations
  bulkSettleEmdadExpenses: () => number;
  paySavingsInstallmentFromBank: (params: {
    savingsId: string;
    bankId: string;
    amount: number;
    date: string;
    voucherNo?: string;
    note?: string;
  }) => Transaction;
  transferBankFunds: (params: {
    fromBankId: string;
    toBankId: string;
    amount: number;
    date: string;
    voucherNo?: string;
    note?: string;
  }) => Transaction;

  // Security PIN Lock (PBKDF2-SHA256 + Lockout)
  isPinEnabled: boolean;
  isAppLocked: boolean;
  pinLength: 4 | 6;
  pinLockoutRemainingSec: number;
  setIsAppLocked: (locked: boolean) => void;
  isPinModalOpen: boolean;
  setIsPinModalOpen: (open: boolean) => void;
  setSecurityPin: (newPin: string) => Promise<void>;
  disableSecurityPin: () => void;
  verifySecurityPin: (enteredPin: string) => Promise<PinVerifyResult>;
  lockApp: () => void;

  // Real-time Cloud Synchronization & Owner Auth (Mobile <-> Computer)
  cloudUser: User | null;
  isCloudOwnerVerified: boolean;
  isCloudAuthLoading: boolean;
  cloudSyncError: string | null;
  cloudSyncErrorDetail: string | null;
  signInToCloud: () => Promise<void>;
  signOutFromCloud: () => Promise<void>;
  isCloudSynced: boolean;
  isCloudSyncing: boolean;
  hasPendingLocalSync: boolean;
  lastCloudSyncTime: Date | null;
  forcePushToCloud: () => void;
  syncWithCloudNow: (isManual?: boolean) => Promise<boolean>;
}

const FinanceContext = createContext<FinanceContextType | undefined>(undefined);

export const FinanceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [data, setData] = useState<AppData>(loadStoredData);
  const [lang, setLangState] = useState<'bn' | 'en'>(() => {
    return (localStorage.getItem(LANG_STORAGE_KEY) as 'bn' | 'en') || 'bn';
  });
  const [activeSection, setActiveSection] = useState<AccountSection>('dashboard');
  
  // Modals state
  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);
  const [quickAddDefaultSection, setQuickAddDefaultSection] = useState<AccountSection | undefined>();
  const [isBackupModalOpen, setIsBackupModalOpen] = useState(false);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [isUniversalSearchOpen, setIsUniversalSearchOpen] = useState(false);

  // Welcome Video / Slide Intro State (auto-plays on new session or manual trigger)
  const [isWelcomeIntroOpen, setIsWelcomeIntroOpenState] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem('hisabkitab_welcome_intro_shown') !== 'true';
    } catch {
      return true;
    }
  });

  const setIsWelcomeIntroOpen = (open: boolean) => {
    if (!open) {
      try {
        sessionStorage.setItem('hisabkitab_welcome_intro_shown', 'true');
      } catch {
        // Ignore storage errors
      }
    }
    setIsWelcomeIntroOpenState(open);
  };

  // Privacy & Dark Theme state
  const [isPrivacyMode, setIsPrivacyMode] = useState<boolean>(() => {
    return localStorage.getItem('hisab_kitab_privacy') === 'true';
  });

  const togglePrivacyMode = () => {
    setIsPrivacyMode((prev) => {
      const next = !prev;
      localStorage.setItem('hisab_kitab_privacy', String(next));
      return next;
    });
  };

  const [themePrefs, setThemePrefs] = useState<ThemePreferences>(() => {
    const initial = loadThemePreferences();
    applyThemePreferences(initial);
    return initial;
  });

  const [isThemeModalOpen, setIsThemeModalOpen] = useState(false);

  const theme = themePrefs.mode;

  useEffect(() => {
    applyThemePreferences(themePrefs);
    saveThemePreferences(themePrefs);
  }, [themePrefs]);

  const updateThemePrefs = (updates: Partial<ThemePreferences>) => {
    setThemePrefs((prev) => ({ ...prev, ...updates }));
  };

  const resetThemePrefs = () => {
    setThemePrefs({ ...DEFAULT_THEME_PREFS });
  };

  const toggleTheme = () => {
    setThemePrefs((prev) => ({
      ...prev,
      mode: prev.mode === 'light' ? 'dark' : 'light',
    }));
  };

  // Currency Converter & Rate (synced locally + across devices via AppData)
  const [kwdRate, setKwdRateState] = useState<number>(() => {
    if (data.kwdRate && Number.isFinite(data.kwdRate) && data.kwdRate > 0) {
      return data.kwdRate;
    }
    const saved = localStorage.getItem('hisab_kitab_kwd_rate');
    return saved ? Number(saved) || 405 : 405;
  });

  const setKwdRate = (rate: number) => {
    const validRate = Number(rate) > 0 ? Number(rate) : 405;
    setKwdRateState(validRate);
    localStorage.setItem('hisab_kitab_kwd_rate', String(validRate));
    setData((prev) => ({
      ...prev,
      kwdRate: validRate,
    }));
  };

  const [isConverterOpen, setIsConverterOpen] = useState(false);
  const [isAlertsOpen, setIsAlertsOpen] = useState(false);

  // Seen / Read Tracking for Smart Alerts
  const [seenAlertKeys, setSeenAlertKeys] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('hisab_kitab_seen_alerts_v2');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Security PIN Lock (Salted PBKDF2-SHA256 + 5-attempt lockout)
  const [isPinEnabled, setIsPinEnabled] = useState<boolean>(() => {
    const state = loadPinSecurityState();
    if (state && state.enabled && state.hash) return true;
    return hasLegacyPlaintextPin();
  });

  const [isAppLocked, setIsAppLocked] = useState<boolean>(() => {
    const state = loadPinSecurityState();
    if (state && state.enabled && state.hash) return true;
    return hasLegacyPlaintextPin();
  });

  const [pinLength, setPinLength] = useState<4 | 6>(() => {
    const state = loadPinSecurityState();
    return state?.pinLength === 6 ? 6 : 4;
  });

  const [pinLockoutRemainingSec, setPinLockoutRemainingSec] = useState<number>(() => {
    const state = loadPinSecurityState();
    if (state && state.lockedUntil > Date.now()) {
      return Math.ceil((state.lockedUntil - Date.now()) / 1000);
    }
    return 0;
  });

  const [isPinModalOpen, setIsPinModalOpen] = useState(false);

  // Migrate any legacy plaintext PIN into salted PBKDF2 hash on boot
  useEffect(() => {
    migrateLegacyPinIfNeeded().then((migrated) => {
      if (migrated && migrated.enabled && migrated.hash) {
        setIsPinEnabled(true);
        setPinLength(migrated.pinLength);
        if (migrated.lockedUntil > Date.now()) {
          setPinLockoutRemainingSec(Math.ceil((migrated.lockedUntil - Date.now()) / 1000));
        }
      }
    });
  }, []);

  // Countdown timer when brute-force lockout is active
  useEffect(() => {
    if (pinLockoutRemainingSec <= 0) return;
    const timer = setInterval(() => {
      const state = loadPinSecurityState();
      if (!state || state.lockedUntil <= Date.now()) {
        setPinLockoutRemainingSec(0);
      } else {
        setPinLockoutRemainingSec(Math.ceil((state.lockedUntil - Date.now()) / 1000));
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [pinLockoutRemainingSec]);

  const setSecurityPin = async (newPin: string): Promise<void> => {
    const state = await createHashedPinState(newPin);
    setPinLength(state.pinLength);
    setPinLockoutRemainingSec(0);
    setIsPinEnabled(true);
    setIsAppLocked(false);
  };

  const disableSecurityPin = () => {
    clearHashedPinState();
    setPinLockoutRemainingSec(0);
    setIsPinEnabled(false);
    setIsAppLocked(false);
  };

  const verifySecurityPin = async (enteredPin: string): Promise<PinVerifyResult> => {
    const result = await verifyHashedPin(enteredPin);
    if (result.ok) {
      setPinLockoutRemainingSec(0);
      setIsAppLocked(false);
    } else if (result.lockedRemainingSec > 0) {
      setPinLockoutRemainingSec(result.lockedRemainingSec);
    }
    return result;
  };

  const lockApp = () => {
    if (isPinEnabled) {
      setIsAppLocked(true);
    }
  };

  const formatAmount = (amount: number, currency: 'BDT' | 'KWD'): string => {
    return formatCurrency(amount, currency, lang, isPrivacyMode);
  };

  // Real-time Cloud Synchronization & Owner Auth (Mobile <-> Computer)
  const [cloudUser, setCloudUser] = useState<User | null>(null);
  const [isCloudAuthLoading, setIsCloudAuthLoading] = useState<boolean>(true);
  const [cloudSyncError, setCloudSyncError] = useState<string | null>(null);
  const [cloudSyncErrorDetail, setCloudSyncErrorDetail] = useState<string | null>(null);
  const [isCloudSynced, setIsCloudSynced] = useState(false);
  const [isCloudSyncing, setIsCloudSyncing] = useState(false);
  const [hasPendingLocalSync, setHasPendingLocalSync] = useState<boolean>(() => getPendingCloudSync());
  const [lastCloudSyncTime, setLastCloudSyncTime] = useState<Date | null>(null);

  const latestDataRef = useRef<AppData>(data);
  const cloudUserRef = useRef<User | null>(cloudUser);
  const langRef = useRef<'bn' | 'en'>(lang);
  const isFirstRenderRef = useRef<boolean>(true);
  const isApplyingRemoteRef = useRef<boolean>(false);
  const isInitialCloudReadyRef = useRef<boolean>(false);
  const syncInFlightRef = useRef<boolean>(false);
  const autoSyncFailedRef = useRef<boolean>(false);
  const lastAutoSyncTriggerMsRef = useRef<number>(0);

  useEffect(() => {
    latestDataRef.current = data;
  }, [data]);

  useEffect(() => {
    cloudUserRef.current = cloudUser;
  }, [cloudUser]);

  useEffect(() => {
    langRef.current = lang;
  }, [lang]);

  const isCloudOwnerVerified = isAuthorizedCloudOwner(cloudUser);

  const markLocalPending = useCallback((pending: boolean) => {
    setPendingCloudSync(pending);
    setHasPendingLocalSync(pending);
  }, []);

  const applyRemoteCloudData = useCallback(
    (cloudData: AppData, syncTime: Date) => {
      const currentFp = getLedgerFingerprint(latestDataRef.current);
      const remoteFp = getLedgerFingerprint(cloudData);

      if (currentFp !== remoteFp) {
        isApplyingRemoteRef.current = true;
        setData(cloudData);
        saveData(cloudData, { preserveLastUpdated: true });
      }

      if (cloudData.kwdRate && Number.isFinite(cloudData.kwdRate) && cloudData.kwdRate > 0) {
        setKwdRateState(cloudData.kwdRate);
        localStorage.setItem('hisab_kitab_kwd_rate', String(cloudData.kwdRate));
      }

      markLocalPending(false);
      setCloudSyncError(null);
      setCloudSyncErrorDetail(null);
      setIsCloudSynced(true);
      setLastCloudSyncTime(syncTime);
    },
    [markLocalPending]
  );

  const syncWithCloudNow = useCallback(
    async (isManual: boolean = false): Promise<boolean> => {
      if (!isAuthorizedCloudOwner(cloudUserRef.current)) {
        return false;
      }
      if (syncInFlightRef.current) {
        return false;
      }

      if (isManual) {
        autoSyncFailedRef.current = false;
      }

      syncInFlightRef.current = true;
      setIsCloudSyncing(true);
      setCloudSyncError(null);
      setCloudSyncErrorDetail(null);

      try {
        const hasPending = getPendingCloudSync();
        const serverState = await pullCloudLedgerFromServer();
        isInitialCloudReadyRef.current = true;

        if (hasPending) {
          const localData = latestDataRef.current;
          const targetData =
            serverState.exists &&
            serverState.data &&
            getLedgerFingerprint(serverState.data) !== getLedgerFingerprint(localData)
              ? mergeAppData(serverState.data, localData)
              : localData;
          const targetFp = getLedgerFingerprint(targetData);

          if (targetData !== localData) {
            isApplyingRemoteRef.current = true;
            latestDataRef.current = targetData;
            setData(targetData);
            saveData(targetData);
          }

          const uploadedAt = await pushToCloudLedgerNow(targetData, true);
          if (!uploadedAt) {
            throw new Error(
              langRef.current === 'bn'
                ? 'সার্ভারে ডাটা পাঠানো সম্ভব হয়নি। আবার চেষ্টা করুন।'
                : 'Could not upload ledger to server. Please retry.'
            );
          }
          if (getLedgerFingerprint(latestDataRef.current) === targetFp) {
            markLocalPending(false);
          }
          autoSyncFailedRef.current = false;
          setIsCloudSynced(true);
          setLastCloudSyncTime(uploadedAt);
          return true;
        } else if (serverState.exists && serverState.data) {
          applyRemoteCloudData(serverState.data, serverState.syncTime || new Date());
          autoSyncFailedRef.current = false;
          return true;
        } else if (!serverState.exists) {
          const uploadedAt = await pushToCloudLedgerNow(latestDataRef.current, true);
          if (!uploadedAt) {
            throw new Error(
              langRef.current === 'bn'
                ? 'সার্ভারে ডাটা পাঠানো সম্ভব হয়নি। আবার চেষ্টা করুন।'
                : 'Could not upload ledger to server. Please retry.'
            );
          }
          markLocalPending(false);
          autoSyncFailedRef.current = false;
          setIsCloudSynced(true);
          setLastCloudSyncTime(uploadedAt);
          return true;
        }
        return true;
      } catch (err: any) {
        autoSyncFailedRef.current = true;
        setCloudSyncError(getReadableCloudErrorMessage(err, langRef.current));
        setCloudSyncErrorDetail(getCloudErrorDetail(err));
        setIsCloudSynced(false);
        return false;
      } finally {
        syncInFlightRef.current = false;
        setIsCloudSyncing(false);
      }
    },
    [applyRemoteCloudData, markLocalPending]
  );

  // Hard UI watchdog so the Syncing spinner can never stay stuck indefinitely under any condition
  useEffect(() => {
    if (!isCloudSyncing) return;
    const watchdog = window.setTimeout(() => {
      syncInFlightRef.current = false;
      autoSyncFailedRef.current = true;
      setIsCloudSyncing(false);
      setIsCloudSynced(false);
      setCloudSyncError((prev) =>
        prev ||
        (langRef.current === 'bn'
          ? 'সিঙ্ক করতে সময় বেশি লাগছে। ইন্টারনেট সংযোগ দেখে আবার সিঙ্ক বাটনে চাপ দিন।'
          : 'Sync took too long. Check your connection and click Retry.')
      );
      setCloudSyncErrorDetail((prev) => prev || 'WATCHDOG: Sync exceeded 36s safety limit.');
    }, 36000);
    return () => window.clearTimeout(watchdog);
  }, [isCloudSyncing]);

  const handleIncomingCloudSnapshot = useCallback(
    (cloudData: AppData, syncTime: Date) => {
      isInitialCloudReadyRef.current = true;

      if (getPendingCloudSync()) {
        const localData = latestDataRef.current;
        if (getLedgerFingerprint(cloudData) === getLedgerFingerprint(localData)) {
          applyRemoteCloudData(cloudData, syncTime);
          autoSyncFailedRef.current = false;
          syncInFlightRef.current = false;
          setIsCloudSyncing(false);
          return;
        }
        // Only auto-attempt merge/push once; after any failure, wait for manual retry to avoid loops
        const now = Date.now();
        if (
          !syncInFlightRef.current &&
          !autoSyncFailedRef.current &&
          now - lastAutoSyncTriggerMsRef.current > 15000
        ) {
          lastAutoSyncTriggerMsRef.current = now;
          void syncWithCloudNow(false);
        }
        return;
      }

      applyRemoteCloudData(cloudData, syncTime);
      autoSyncFailedRef.current = false;
      syncInFlightRef.current = false;
      setIsCloudSyncing(false);
    },
    [applyRemoteCloudData, syncWithCloudNow]
  );

  useEffect(() => {
    const unsubAuth = subscribeToAuthChanges((user) => {
      cloudUserRef.current = user;
      setCloudUser(user);
      setIsCloudAuthLoading(false);
      if (!user) {
        isInitialCloudReadyRef.current = false;
        syncInFlightRef.current = false;
        setIsCloudSyncing(false);
        setIsCloudSynced(false);
      }
    });
    return () => unsubAuth();
  }, []);

  const cloudOwnerUid = isCloudOwnerVerified && cloudUser ? cloudUser.uid : null;

  // Subscribe to real-time updates + perform one-time guarded sync on sign-in & network reconnect
  useEffect(() => {
    if (!cloudOwnerUid) {
      isInitialCloudReadyRef.current = false;
      syncInFlightRef.current = false;
      setIsCloudSyncing(false);
      return;
    }

    isInitialCloudReadyRef.current = false;

    const unsubscribe = subscribeToCloudLedger(
      (cloudData, syncTime) => {
        handleIncomingCloudSnapshot(cloudData, syncTime);
      },
      async () => {
        // Cloud document verified missing on server: initialize with local ledger
        isInitialCloudReadyRef.current = true;
        try {
          const uploadedAt = await pushToCloudLedgerNow(latestDataRef.current, true);
          markLocalPending(false);
          autoSyncFailedRef.current = false;
          setCloudSyncError(null);
          setCloudSyncErrorDetail(null);
          setIsCloudSynced(true);
          setLastCloudSyncTime(uploadedAt || new Date());
        } catch (err: any) {
          autoSyncFailedRef.current = true;
          setCloudSyncError(getReadableCloudErrorMessage(err, langRef.current));
          setCloudSyncErrorDetail(getCloudErrorDetail(err));
        } finally {
          syncInFlightRef.current = false;
          setIsCloudSyncing(false);
        }
      },
      (err) => {
        autoSyncFailedRef.current = true;
        setCloudSyncError(getReadableCloudErrorMessage(err, langRef.current));
        setCloudSyncErrorDetail(getCloudErrorDetail(err));
        setIsCloudSynced(false);
        syncInFlightRef.current = false;
        setIsCloudSyncing(false);
      }
    );

    // Run one-time sync only if local changes are pending; otherwise onSnapshot delivers live data without double-fetching
    if (getPendingCloudSync() && !autoSyncFailedRef.current) {
      lastAutoSyncTriggerMsRef.current = Date.now();
      void syncWithCloudNow(false);
    }

    const triggerResyncIfNeeded = () => {
      if (!getPendingCloudSync()) return;
      const now = Date.now();
      if (now - lastAutoSyncTriggerMsRef.current < 15000) return;
      autoSyncFailedRef.current = false;
      lastAutoSyncTriggerMsRef.current = now;
      void syncWithCloudNow(false);
    };

    const handleOnline = () => {
      triggerResyncIfNeeded();
    };

    window.addEventListener('online', handleOnline);

    return () => {
      unsubscribe();
      cancelPendingCloudPush();
      window.removeEventListener('online', handleOnline);
    };
  }, [cloudOwnerUid, handleIncomingCloudSnapshot, markLocalPending, syncWithCloudNow]);

  // Persist local mutations & push ONLY genuine local edits (never echo cloud snapshots or initial boot)
  useEffect(() => {
    if (isFirstRenderRef.current) {
      isFirstRenderRef.current = false;
      saveData(data, { preserveLastUpdated: true });
      return;
    }

    if (isApplyingRemoteRef.current) {
      isApplyingRemoteRef.current = false;
      saveData(data, { preserveLastUpdated: true });
      return;
    }

    saveData(data);
    markLocalPending(true);

    if (isCloudOwnerVerified && isInitialCloudReadyRef.current) {
      const snapshotFingerprint = getLedgerFingerprint(data);
      pushToCloudLedger(
        data,
        false,
        (err) => {
          autoSyncFailedRef.current = true;
          setCloudSyncError(getReadableCloudErrorMessage(err, langRef.current));
          setCloudSyncErrorDetail(getCloudErrorDetail(err));
          setIsCloudSynced(false);
        },
        (syncTime) => {
          if (getLedgerFingerprint(latestDataRef.current) === snapshotFingerprint) {
            markLocalPending(false);
          }
          autoSyncFailedRef.current = false;
          setCloudSyncError(null);
          setCloudSyncErrorDetail(null);
          setIsCloudSynced(true);
          setLastCloudSyncTime(syncTime);
        }
      );
    }
  }, [data, isCloudOwnerVerified, markLocalPending]);

  const signInToCloud = async (): Promise<void> => {
    setCloudSyncError(null);
    setCloudSyncErrorDetail(null);
    try {
      await signInCloudWithGoogle();
    } catch (err: any) {
      const domain = typeof window !== 'undefined' ? window.location.hostname : '';
      const msg =
        err?.code === 'auth/unauthorized-domain'
          ? `এই ডোমেইন (${domain}) এখনো Firebase Auth-এ অনুমোদিত নয়। পেজটি একবার রিলোড দিয়ে চেষ্টা করুন, অথবা Firebase Console > Authentication > Settings > Authorized domains-এ "${domain}" যোগ করুন।`
          : err?.code === 'auth/popup-blocked'
          ? 'ব্রাউজারে পপ-আপ ব্লক করা হয়েছে। অনুগ্রহ করে পপ-আপ অনুমতি দিন অথবা ব্রাউজারের সাধারণ ট্যাবে খুলুন।'
          : err?.code === 'auth/popup-closed-by-user'
          ? 'সাইন-ইন বাতিল করা হয়েছে।'
          : err?.message || 'গুগল সাইন-ইন সম্পন্ন করা যায়নি।';
      setCloudSyncError(msg);
      setCloudSyncErrorDetail(err?.code ? `[${err.code}] ${err?.message || msg}` : msg);
      throw new Error(msg);
    }
  };

  const signOutFromCloud = async (): Promise<void> => {
    await signOutCloud();
    setCloudUser(null);
    isInitialCloudReadyRef.current = false;
    setIsCloudSynced(false);
    setCloudSyncError(null);
    setCloudSyncErrorDetail(null);
  };

  const forcePushToCloud = () => {
    if (!isCloudOwnerVerified) {
      setCloudSyncError('ক্লাউড সিঙ্ক করতে আপনার অনুমোদিত Google অ্যাকাউন্টে সাইন-ইন করুন।');
      return;
    }
    void syncWithCloudNow(true);
  };

  const setLang = (newLang: 'bn' | 'en') => {
    setLangState(newLang);
    localStorage.setItem(LANG_STORAGE_KEY, newLang);
  };

  const t = (key: keyof typeof TRANSLATIONS.bn): string => {
    return TRANSLATIONS[lang][key] || TRANSLATIONS.bn[key] || String(key);
  };

  const openQuickAddWithSection = (section: AccountSection) => {
    setQuickAddDefaultSection(section);
    setIsQuickAddOpen(true);
  };

  // Calculators
  const getBankBalance = (bankId: string): number => {
    const bank = data.banks.find((b) => b.id === bankId);
    if (!bank) return 0;
    return calculateBankBalance(bank, data.transactions, data.bdReceivableTransactions);
  };

  const getSavingsBalance = (savingsId: string): number => {
    const savings = data.savingsAccounts.find((s) => s.id === savingsId);
    if (!savings) return 0;
    return calculateSavingsBalance(savings, data.transactions);
  };

  const getTotalBdBanksBalance = (): number => {
    return data.banks.reduce(
      (acc, bank) => acc + calculateBankBalance(bank, data.transactions, data.bdReceivableTransactions),
      0
    );
  };

  const getTotalDpsSavings = (): number => {
    return data.savingsAccounts
      .filter((s) => s.type === 'dps')
      .reduce((acc, dps) => acc + calculateSavingsBalance(dps, data.transactions), 0);
  };

  const getTotalInsuranceSavings = (): number => {
    return data.savingsAccounts
      .filter((s) => s.type === 'insurance')
      .reduce((acc, ins) => acc + calculateSavingsBalance(ins, data.transactions), 0);
  };

  const getKuwaitPersonalTotals = (monthFilter?: string) => {
    const relevant = data.transactions.filter((tx) => {
      if (tx.section !== 'kuwait-personal') return false;
      if (monthFilter && !tx.date.startsWith(monthFilter)) return false;
      return true;
    });

    const totalExpense = relevant.reduce((acc, tx) => acc + Number(tx.amount || 0), 0);
    return {
      totalExpense,
      count: relevant.length,
    };
  };

  const getBossSalaryTotals = (monthFilter?: string) => {
    const deposits = data.bossDeposits.filter((d) => {
      if (monthFilter && d.month !== monthFilter) return false;
      return true;
    });

    const totalDeposited = deposits.reduce((acc, d) => acc + Number(d.amount || 0), 0);

    const bossCashTransactions = data.transactions.filter((tx) => {
      if (tx.section !== 'boss-salary') return false;
      if (monthFilter && !tx.date.startsWith(monthFilter)) return false;
      // Bank Card loans/returns are tracked separately and never affect Cash in Hand
      if (
        (tx.bossEntryKind === 'loan_given' || tx.bossEntryKind === 'loan_return') &&
        tx.bossLoanSource === 'bank_card'
      ) {
        return false;
      }
      return true;
    });

    const totalRegularExpenses = bossCashTransactions
      .filter((tx) => tx.type === 'expense' && tx.bossEntryKind !== 'loan_given')
      .reduce((acc, tx) => acc + Number(tx.amount || 0), 0);

    const totalLoanGiven = bossCashTransactions
      .filter((tx) => tx.type === 'expense' && tx.bossEntryKind === 'loan_given')
      .reduce((acc, tx) => acc + Number(tx.amount || 0), 0);

    const totalLoanReturned = bossCashTransactions
      .filter((tx) => tx.type === 'income')
      .reduce((acc, tx) => acc + Number(tx.amount || 0), 0);

    const netLoanOutstanding = totalLoanGiven - totalLoanReturned;
    const totalExpenses = totalRegularExpenses + totalLoanGiven;
    const remainingBalance = totalDeposited + totalLoanReturned - totalExpenses;

    return {
      totalDeposited,
      totalRegularExpenses,
      totalLoanGiven,
      totalLoanReturned,
      netLoanOutstanding,
      totalExpenses,
      remainingBalance,
    };
  };

  const getEmdadTotals = () => {
    const emdadExpenses = data.transactions.filter((tx) => tx.section === 'emdad-expense');
    const totalSpent = emdadExpenses.reduce((acc, tx) => acc + Number(tx.amount || 0), 0);
    const totalPaid = emdadExpenses
      .filter((tx) => tx.paymentStatus === 'paid')
      .reduce((acc, tx) => acc + Number(tx.amount || 0), 0);
    const totalUnpaid = emdadExpenses
      .filter((tx) => tx.paymentStatus !== 'paid')
      .reduce((acc, tx) => acc + Number(tx.amount || 0), 0);

    return {
      totalSpent,
      totalPaid,
      totalUnpaid,
      count: emdadExpenses.length,
    };
  };

  const getKuwaitExtraIncomeTotal = (monthFilter?: string) => {
    const extraIncomes = data.transactions.filter((tx) => {
      if (tx.section !== 'kuwait-extra-income') return false;
      if (monthFilter && !tx.date.startsWith(monthFilter)) return false;
      return true;
    });

    const totalIncome = extraIncomes.reduce((acc, tx) => acc + Number(tx.amount || 0), 0);

    return {
      totalIncome,
      count: extraIncomes.length,
    };
  };

  const getKuwaitLoanTotals = () => {
    const loans = data.kuwaitLoans || [];
    const totalLoaned = loans.reduce((acc, l) => acc + Number(l.amount || 0), 0);
    const totalPaid = loans
      .filter((l) => l.status === 'paid')
      .reduce((acc, l) => acc + Number(l.amount || 0), 0);
    const totalUnpaid = loans
      .filter((l) => l.status !== 'paid')
      .reduce((acc, l) => acc + Number(l.amount || 0), 0);
    const unpaidCount = loans.filter((l) => l.status !== 'paid').length;

    return {
      totalLoaned,
      totalPaid,
      totalUnpaid,
      unpaidCount,
      totalCount: loans.length,
    };
  };

  const getLoanBalance = (loanId: string) => {
    const loan = data.loans.find((l) => l.id === loanId);
    if (!loan) {
      return { basePaid: 0, repaidFromBanks: 0, totalPaid: 0, remaining: 0, progress: 0, repaymentsCount: 0 };
    }
    return calculateLoanBalance(loan, data.transactions);
  };

  const getLoanRepayments = (loanId?: string) => {
    return data.transactions
      .filter((tx) => {
        if (tx.type !== 'transfer' || tx.transferTargetType !== 'loan') return false;
        if (loanId && tx.targetLoanId !== loanId) return false;
        return true;
      })
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  };

  // Auto-generated Sequential Voucher / Invoice Number
  const getNextVoucherNo = () => {
    return getNextVoucherNumber(
      data.transactions,
      data.bossDeposits,
      data.kuwaitReceivableTransactions,
      data.kuwaitPayableTransactions,
      data.bdReceivableTransactions,
      data.amanatTransactions
    );
  };

  // Transaction Handlers
  const addTransaction = (tx: Omit<Transaction, 'id' | 'createdAt'>) => {
    const autoVoucher = tx.voucherNo && tx.voucherNo.trim() ? tx.voucherNo.trim() : getNextVoucherNo();
    const newTx: Transaction = {
      ...tx,
      voucherNo: autoVoucher,
      id: `tx-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      createdAt: new Date().toISOString(),
    };

    setData((prev) => ({
      ...prev,
      transactions: [newTx, ...prev.transactions],
    }));
  };

  const updateTransaction = (id: string, updates: Partial<Transaction>) => {
    setData((prev) => ({
      ...prev,
      transactions: prev.transactions.map((tx) => (tx.id === id ? { ...tx, ...updates } : tx)),
    }));
  };

  const deleteTransaction = (id: string) => {
    setData((prev) => ({
      ...prev,
      transactions: prev.transactions.filter((tx) => tx.id !== id),
    }));
  };

  const togglePaymentStatus = (id: string) => {
    setData((prev) => ({
      ...prev,
      transactions: prev.transactions.map((tx) => {
        if (tx.id === id) {
          const nextStatus = tx.paymentStatus === 'paid' ? 'unpaid' : 'paid';
          return { ...tx, paymentStatus: nextStatus };
        }
        return tx;
      }),
    }));
  };

  // Boss Deposits Handlers
  const addBossDeposit = (deposit: Omit<BossSalaryDeposit, 'id' | 'createdAt'>) => {
    const autoReceipt = deposit.receiptNumber && deposit.receiptNumber.trim() ? deposit.receiptNumber.trim() : getNextVoucherNo();
    const newDep: BossSalaryDeposit = {
      ...deposit,
      receiptNumber: autoReceipt,
      id: `bdep-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      createdAt: new Date().toISOString(),
    };
    setData((prev) => ({
      ...prev,
      bossDeposits: [newDep, ...prev.bossDeposits],
    }));
  };

  const updateBossDeposit = (id: string, updates: Partial<BossSalaryDeposit>) => {
    setData((prev) => ({
      ...prev,
      bossDeposits: prev.bossDeposits.map((d) => (d.id === id ? { ...d, ...updates } : d)),
    }));
  };

  const deleteBossDeposit = (id: string) => {
    setData((prev) => ({
      ...prev,
      bossDeposits: prev.bossDeposits.filter((d) => d.id !== id),
    }));
  };

  // Category Handlers
  const addCategory = (category: Omit<Category, 'id' | 'isCustom'>): Category => {
    const newCat: Category = {
      ...category,
      id: `cat-custom-${Date.now()}`,
      isCustom: true,
    };
    setData((prev) => ({
      ...prev,
      categories: [...prev.categories, newCat],
    }));
    return newCat;
  };

  const deleteCategory = (id: string) => {
    setData((prev) => ({
      ...prev,
      categories: prev.categories.filter((c) => c.id !== id),
    }));
  };

  // Bank Accounts Handlers
  const addBankAccount = (bank: Omit<BankAccount, 'id' | 'currency'>) => {
    const newBank: BankAccount = {
      ...bank,
      id: `bank-${Date.now()}`,
      currency: 'BDT',
    };
    setData((prev) => ({
      ...prev,
      banks: [...prev.banks, newBank],
    }));
  };

  const updateBankAccount = (id: string, updates: Partial<BankAccount>) => {
    setData((prev) => ({
      ...prev,
      banks: prev.banks.map((b) => (b.id === id ? { ...b, ...updates } : b)),
    }));
  };

  // Savings Accounts Handlers
  const addSavingsAccount = (savings: Omit<DpsInsuranceAccount, 'id' | 'currency'>) => {
    const newSavings: DpsInsuranceAccount = {
      ...savings,
      id: `${savings.type}-${Date.now()}`,
      currency: 'BDT',
    };
    setData((prev) => ({
      ...prev,
      savingsAccounts: [...prev.savingsAccounts, newSavings],
    }));
  };

  const updateSavingsAccount = (id: string, updates: Partial<DpsInsuranceAccount>) => {
    setData((prev) => ({
      ...prev,
      savingsAccounts: prev.savingsAccounts.map((s) => (s.id === id ? { ...s, ...updates } : s)),
    }));
  };

  const addLoan = (loan: Omit<LoanRecord, 'id' | 'currency'>) => {
    const newLoan: LoanRecord = {
      ...loan,
      id: `loan-${Date.now()}`,
      currency: 'BDT',
    };
    setData((prev) => ({
      ...prev,
      loans: [...prev.loans, newLoan],
    }));
  };

  const updateLoan = (id: string, updates: Partial<LoanRecord>) => {
    setData((prev) => ({
      ...prev,
      loans: prev.loans.map((l) => (l.id === id ? { ...l, ...updates } : l)),
    }));
  };

  const deleteLoan = (id: string) => {
    setData((prev) => ({
      ...prev,
      loans: prev.loans.filter((l) => l.id !== id),
      // Also clean up linked repayment transactions
      transactions: prev.transactions.filter(
        (tx) => !(tx.type === 'transfer' && tx.transferTargetType === 'loan' && tx.targetLoanId === id)
      ),
    }));
  };

  // BD Bank Loan Repayment & Invoice Handlers
  const addLoanRepayment = ({
    loanId,
    fromBankId,
    amount,
    date,
    invoiceNo,
    note,
  }: {
    loanId: string;
    fromBankId: string;
    amount: number;
    date: string;
    invoiceNo?: string;
    note?: string;
  }): Transaction => {
    const loan = data.loans.find((l) => l.id === loanId);
    const bank = data.banks.find((b) => b.id === fromBankId);
    const invNo = invoiceNo?.trim() || getNextVoucherNo();

    const newTx: Transaction = {
      id: `tx-loan-rep-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      section: 'bd-bank',
      type: 'transfer',
      transferTargetType: 'loan',
      targetLoanId: loanId,
      fromBankId,
      amount,
      currency: 'BDT',
      date,
      voucherNo: invNo,
      categoryNameBn: 'ব্যাংক লোন কিস্তি পরিশোধ',
      categoryNameEn: 'Loan Installment Repayment',
      note: note?.trim() || (loan ? `${loan.name} কিস্তি পরিশোধ (${bank?.name || ''})` : 'লোন কিস্তি পরিশোধ'),
      createdAt: new Date().toISOString(),
    };

    setData((prev) => ({
      ...prev,
      transactions: [newTx, ...prev.transactions],
    }));

    return newTx;
  };

  const updateLoanRepayment = (
    txId: string,
    updates: { fromBankId?: string; amount?: number; date?: string; invoiceNo?: string; note?: string }
  ) => {
    setData((prev) => ({
      ...prev,
      transactions: prev.transactions.map((tx) => {
        if (tx.id === txId) {
          return {
            ...tx,
            fromBankId: updates.fromBankId !== undefined ? updates.fromBankId : tx.fromBankId,
            amount: updates.amount !== undefined ? updates.amount : tx.amount,
            date: updates.date !== undefined ? updates.date : tx.date,
            voucherNo: updates.invoiceNo !== undefined ? updates.invoiceNo : tx.voucherNo,
            note: updates.note !== undefined ? updates.note : tx.note,
          };
        }
        return tx;
      }),
    }));
  };

  const deleteLoanRepayment = (txId: string) => {
    deleteTransaction(txId);
  };

  // Kuwait Personal Loans Given Handlers
  const addKuwaitLoan = (loan: Omit<KuwaitPersonalLoan, 'id' | 'currency' | 'createdAt'>) => {
    const newLoan: KuwaitPersonalLoan = {
      ...loan,
      id: `kloan-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      currency: 'KWD',
      createdAt: new Date().toISOString(),
    };
    setData((prev) => ({
      ...prev,
      kuwaitLoans: [newLoan, ...(prev.kuwaitLoans || [])],
    }));
  };

  const updateKuwaitLoan = (id: string, updates: Partial<KuwaitPersonalLoan>) => {
    setData((prev) => ({
      ...prev,
      kuwaitLoans: (prev.kuwaitLoans || []).map((l) => (l.id === id ? { ...l, ...updates } : l)),
    }));
  };

  const deleteKuwaitLoan = (id: string) => {
    setData((prev) => ({
      ...prev,
      kuwaitLoans: (prev.kuwaitLoans || []).filter((l) => l.id !== id),
    }));
  };

  const toggleKuwaitLoanStatus = (id: string) => {
    setData((prev) => ({
      ...prev,
      kuwaitLoans: (prev.kuwaitLoans || []).map((l) => {
        if (l.id === id) {
          const nextStatus = l.status === 'paid' ? 'unpaid' : 'paid';
          return {
            ...l,
            status: nextStatus,
            returnDate: nextStatus === 'paid' ? new Date().toISOString().split('T')[0] : undefined,
          };
        }
        return l;
      }),
    }));
  };

  // Personal Receivable Loans Handlers (ব্যক্তিগত পাওনা / লোন প্রদান ও কিস্তিতে আদায়)
  const getKuwaitReceivableTotals = () => {
    const borrowers = data.kuwaitReceivableBorrowers || [];
    const txs = data.kuwaitReceivableTransactions || [];

    const totalLent = txs
      .filter((t) => t.type === 'lend')
      .reduce((acc, t) => acc + Number(t.amount || 0), 0);

    const totalCollected = txs
      .filter((t) => t.type === 'collect')
      .reduce((acc, t) => acc + Number(t.amount || 0), 0);

    const totalRemaining = Math.max(0, totalLent - totalCollected);

    const activeBorrowersCount = borrowers.filter((borrower) => {
      const l = txs
        .filter((t) => t.borrowerId === borrower.id && t.type === 'lend')
        .reduce((acc, t) => acc + Number(t.amount || 0), 0);
      const c = txs
        .filter((t) => t.borrowerId === borrower.id && t.type === 'collect')
        .reduce((acc, t) => acc + Number(t.amount || 0), 0);
      return l - c > 0.0001;
    }).length;

    return {
      totalLent,
      totalCollected,
      totalRemaining,
      activeBorrowersCount,
      totalBorrowersCount: borrowers.length,
      transactionsCount: txs.length,
    };
  };

  const getBorrowerBalance = (borrowerId: string) => {
    const txs = (data.kuwaitReceivableTransactions || []).filter((t) => t.borrowerId === borrowerId);
    const totalLent = txs
      .filter((t) => t.type === 'lend')
      .reduce((acc, t) => acc + Number(t.amount || 0), 0);
    const totalCollected = txs
      .filter((t) => t.type === 'collect')
      .reduce((acc, t) => acc + Number(t.amount || 0), 0);
    const remaining = Math.max(0, totalLent - totalCollected);
    const lendCount = txs.filter((t) => t.type === 'lend').length;
    const collectCount = txs.filter((t) => t.type === 'collect').length;
    const sortedTxs = txs.slice().sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    return {
      totalLent,
      totalCollected,
      remaining,
      lendCount,
      collectCount,
      transactions: sortedTxs,
    };
  };

  const addKuwaitReceivableBorrower = (borrower: Omit<KuwaitReceivableBorrower, 'id' | 'createdAt'>): KuwaitReceivableBorrower => {
    const newBorrower: KuwaitReceivableBorrower = {
      ...borrower,
      id: `krb-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      createdAt: new Date().toISOString(),
    };
    setData((prev) => ({
      ...prev,
      kuwaitReceivableBorrowers: [...(prev.kuwaitReceivableBorrowers || []), newBorrower],
    }));
    return newBorrower;
  };

  const updateKuwaitReceivableBorrower = (id: string, updates: Partial<KuwaitReceivableBorrower>) => {
    setData((prev) => ({
      ...prev,
      kuwaitReceivableBorrowers: (prev.kuwaitReceivableBorrowers || []).map((b) => (b.id === id ? { ...b, ...updates } : b)),
      kuwaitReceivableTransactions: updates.name
        ? (prev.kuwaitReceivableTransactions || []).map((t) =>
            t.borrowerId === id ? { ...t, borrowerName: updates.name! } : t
          )
        : prev.kuwaitReceivableTransactions,
    }));
  };

  const deleteKuwaitReceivableBorrower = (id: string) => {
    setData((prev) => ({
      ...prev,
      kuwaitReceivableBorrowers: (prev.kuwaitReceivableBorrowers || []).filter((b) => b.id !== id),
      kuwaitReceivableTransactions: (prev.kuwaitReceivableTransactions || []).filter((t) => t.borrowerId !== id),
    }));
  };

  const addKuwaitReceivableTransaction = (tx: Omit<KuwaitReceivableTransaction, 'id' | 'createdAt'>): KuwaitReceivableTransaction => {
    const autoVoucher = tx.voucherNo && tx.voucherNo.trim() ? tx.voucherNo.trim() : getNextVoucherNo();
    const newTx: KuwaitReceivableTransaction = {
      ...tx,
      voucherNo: autoVoucher,
      id: `krt-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      currency: 'KWD',
      createdAt: new Date().toISOString(),
    };
    setData((prev) => ({
      ...prev,
      kuwaitReceivableTransactions: [newTx, ...(prev.kuwaitReceivableTransactions || [])],
    }));
    return newTx;
  };

  const updateKuwaitReceivableTransaction = (id: string, updates: Partial<KuwaitReceivableTransaction>) => {
    setData((prev) => ({
      ...prev,
      kuwaitReceivableTransactions: (prev.kuwaitReceivableTransactions || []).map((t) =>
        t.id === id ? { ...t, ...updates } : t
      ),
    }));
  };

  const deleteKuwaitReceivableTransaction = (id: string) => {
    setData((prev) => ({
      ...prev,
      kuwaitReceivableTransactions: (prev.kuwaitReceivableTransactions || []).filter((t) => t.id !== id),
    }));
  };

  // Kuwait Personal Payable Loans Handlers (ব্যক্তিগত দেনা / লোন গ্রহণ ও পরিশোধ)
  const getKuwaitPayableTotals = () => {
    const txs = data.kuwaitPayableTransactions || [];
    const lenders = data.kuwaitPayableLenders || [];

    const totalBorrowed = txs
      .filter((t) => t.type === 'borrow')
      .reduce((acc, t) => acc + Number(t.amount || 0), 0);

    const totalRepaid = txs
      .filter((t) => t.type === 'repay')
      .reduce((acc, t) => acc + Number(t.amount || 0), 0);

    const totalRemaining = Math.max(0, totalBorrowed - totalRepaid);

    const activeLendersCount = lenders.filter((lender) => {
      const b = txs
        .filter((t) => t.lenderId === lender.id && t.type === 'borrow')
        .reduce((acc, t) => acc + Number(t.amount || 0), 0);
      const r = txs
        .filter((t) => t.lenderId === lender.id && t.type === 'repay')
        .reduce((acc, t) => acc + Number(t.amount || 0), 0);
      return b - r > 0.0001;
    }).length;

    return {
      totalBorrowed,
      totalRepaid,
      totalRemaining,
      activeLendersCount,
      totalLendersCount: lenders.length,
      transactionsCount: txs.length,
    };
  };

  const getLenderBalance = (lenderId: string) => {
    const txs = (data.kuwaitPayableTransactions || []).filter((t) => t.lenderId === lenderId);
    const totalBorrowed = txs
      .filter((t) => t.type === 'borrow')
      .reduce((acc, t) => acc + Number(t.amount || 0), 0);
    const totalRepaid = txs
      .filter((t) => t.type === 'repay')
      .reduce((acc, t) => acc + Number(t.amount || 0), 0);
    const remaining = Math.max(0, totalBorrowed - totalRepaid);
    const borrowCount = txs.filter((t) => t.type === 'borrow').length;
    const repayCount = txs.filter((t) => t.type === 'repay').length;
    const sortedTxs = txs.slice().sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    return {
      totalBorrowed,
      totalRepaid,
      remaining,
      borrowCount,
      repayCount,
      transactions: sortedTxs,
    };
  };

  const addKuwaitPayableLender = (lender: Omit<KuwaitPayableLender, 'id' | 'createdAt'>): KuwaitPayableLender => {
    const newLender: KuwaitPayableLender = {
      ...lender,
      id: `kpl-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      createdAt: new Date().toISOString(),
    };
    setData((prev) => ({
      ...prev,
      kuwaitPayableLenders: [...(prev.kuwaitPayableLenders || []), newLender],
    }));
    return newLender;
  };

  const updateKuwaitPayableLender = (id: string, updates: Partial<KuwaitPayableLender>) => {
    setData((prev) => ({
      ...prev,
      kuwaitPayableLenders: (prev.kuwaitPayableLenders || []).map((l) => (l.id === id ? { ...l, ...updates } : l)),
      kuwaitPayableTransactions: updates.name
        ? (prev.kuwaitPayableTransactions || []).map((t) =>
            t.lenderId === id ? { ...t, lenderName: updates.name! } : t
          )
        : prev.kuwaitPayableTransactions,
    }));
  };

  const deleteKuwaitPayableLender = (id: string) => {
    setData((prev) => ({
      ...prev,
      kuwaitPayableLenders: (prev.kuwaitPayableLenders || []).filter((l) => l.id !== id),
      kuwaitPayableTransactions: (prev.kuwaitPayableTransactions || []).filter((t) => t.lenderId !== id),
    }));
  };

  const addKuwaitPayableTransaction = (tx: Omit<KuwaitPayableTransaction, 'id' | 'createdAt'>): KuwaitPayableTransaction => {
    const autoVoucher = tx.voucherNo && tx.voucherNo.trim() ? tx.voucherNo.trim() : getNextVoucherNo();
    const newTx: KuwaitPayableTransaction = {
      ...tx,
      voucherNo: autoVoucher,
      id: `kpt-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      currency: 'KWD',
      createdAt: new Date().toISOString(),
    };
    setData((prev) => ({
      ...prev,
      kuwaitPayableTransactions: [newTx, ...(prev.kuwaitPayableTransactions || [])],
    }));
    return newTx;
  };

  const updateKuwaitPayableTransaction = (id: string, updates: Partial<KuwaitPayableTransaction>) => {
    setData((prev) => ({
      ...prev,
      kuwaitPayableTransactions: (prev.kuwaitPayableTransactions || []).map((t) =>
        t.id === id ? { ...t, ...updates } : t
      ),
    }));
  };

  const deleteKuwaitPayableTransaction = (id: string) => {
    setData((prev) => ({
      ...prev,
      kuwaitPayableTransactions: (prev.kuwaitPayableTransactions || []).filter((t) => t.id !== id),
    }));
  };

  // Office / Accounts Daily Cash Handover & Expense Ledger
  const getOfficeCashSummary = (filterMode: 'day' | 'month' | 'all' = 'all', filterValue?: string) => {
    const entries = data.officeCashEntries || [];
    let priorCarryForward = 0;
    let periodOpening = 0;
    let totalCashIn = 0;
    let totalExpense = 0;
    let cashInCount = 0;
    let expenseCount = 0;

    for (const entry of entries) {
      const amt = Number(entry.amount || 0);
      const entryDate = (entry.date || '').slice(0, 10);
      const entryMonth = (entry.date || '').slice(0, 7);

      if (filterMode === 'day' && filterValue) {
        if (entryDate < filterValue) {
          priorCarryForward += entry.type === 'expense' ? -amt : amt;
          continue;
        }
        if (entryDate !== filterValue) continue;
      } else if (filterMode === 'month' && filterValue) {
        if (entryMonth < filterValue) {
          priorCarryForward += entry.type === 'expense' ? -amt : amt;
          continue;
        }
        if (entryMonth !== filterValue) continue;
      }

      if (entry.type === 'opening') {
        periodOpening += amt;
      } else if (entry.type === 'cash_in') {
        totalCashIn += amt;
        cashInCount += 1;
      } else {
        totalExpense += amt;
        expenseCount += 1;
      }
    }

    const normPrior = Math.abs(priorCarryForward) < 0.0005 ? 0 : priorCarryForward;
    const rawOpen = normPrior + periodOpening;
    const openingBalance = Math.abs(rawOpen) < 0.0005 ? 0 : rawOpen;
    const rawClose = openingBalance + totalCashIn - totalExpense;
    const closingBalance = Math.abs(rawClose) < 0.0005 ? 0 : rawClose;

    return {
      priorCarryForward: normPrior,
      openingBalance,
      totalCashIn,
      totalExpense,
      closingBalance,
      cashInCount,
      expenseCount,
    };
  };

  const addOfficeCashEntry = (entry: Omit<OfficeCashEntry, 'id' | 'createdAt' | 'currency'>): OfficeCashEntry => {
    const autoVoucher = entry.voucherNo && entry.voucherNo.trim() ? entry.voucherNo.trim() : getNextVoucherNo();
    const newEntry: OfficeCashEntry = {
      ...entry,
      voucherNo: autoVoucher,
      id: `oce-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      currency: 'KWD',
      createdAt: new Date().toISOString(),
    };
    setData((prev) => ({
      ...prev,
      officeCashEntries: [newEntry, ...(prev.officeCashEntries || [])],
    }));
    return newEntry;
  };

  const updateOfficeCashEntry = (id: string, updates: Partial<OfficeCashEntry>) => {
    setData((prev) => ({
      ...prev,
      officeCashEntries: (prev.officeCashEntries || []).map((e) =>
        e.id === id ? { ...e, ...updates } : e
      ),
    }));
  };

  const deleteOfficeCashEntry = (id: string) => {
    setData((prev) => ({
      ...prev,
      officeCashEntries: (prev.officeCashEntries || []).filter((e) => e.id !== id),
    }));
  };

  // BD Bank Receivable Loans Handlers (বাংলাদেশের ব্যাংক থেকে লোন প্রদান ও ফেরত নেওয়া)
  const getBdReceivableTotals = () => {
    const borrowers = data.bdReceivableBorrowers || [];
    const txs = data.bdReceivableTransactions || [];

    const totalLent = txs
      .filter((t) => t.type === 'lend')
      .reduce((acc, t) => acc + Number(t.amount || 0), 0);

    const totalCollected = txs
      .filter((t) => t.type === 'collect')
      .reduce((acc, t) => acc + Number(t.amount || 0), 0);

    const totalRemaining = Math.max(0, totalLent - totalCollected);

    const activeBorrowersCount = borrowers.filter((borrower) => {
      const l = txs
        .filter((t) => t.borrowerId === borrower.id && t.type === 'lend')
        .reduce((acc, t) => acc + Number(t.amount || 0), 0);
      const c = txs
        .filter((t) => t.borrowerId === borrower.id && t.type === 'collect')
        .reduce((acc, t) => acc + Number(t.amount || 0), 0);
      return l - c > 0.01;
    }).length;

    return {
      totalLent,
      totalCollected,
      totalRemaining,
      activeBorrowersCount,
      totalBorrowersCount: borrowers.length,
      transactionsCount: txs.length,
    };
  };

  const getBdBorrowerBalance = (borrowerId: string) => {
    const txs = (data.bdReceivableTransactions || []).filter((t) => t.borrowerId === borrowerId);
    const totalLent = txs
      .filter((t) => t.type === 'lend')
      .reduce((acc, t) => acc + Number(t.amount || 0), 0);
    const totalCollected = txs
      .filter((t) => t.type === 'collect')
      .reduce((acc, t) => acc + Number(t.amount || 0), 0);
    const remaining = Math.max(0, totalLent - totalCollected);
    const lendCount = txs.filter((t) => t.type === 'lend').length;
    const collectCount = txs.filter((t) => t.type === 'collect').length;
    const sortedTxs = txs.slice().sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    return {
      totalLent,
      totalCollected,
      remaining,
      lendCount,
      collectCount,
      transactions: sortedTxs,
    };
  };

  const addBdReceivableBorrower = (borrower: Omit<BdReceivableBorrower, 'id' | 'createdAt'>): BdReceivableBorrower => {
    const newBorrower: BdReceivableBorrower = {
      ...borrower,
      id: `brb-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      createdAt: new Date().toISOString(),
    };
    setData((prev) => ({
      ...prev,
      bdReceivableBorrowers: [...(prev.bdReceivableBorrowers || []), newBorrower],
    }));
    return newBorrower;
  };

  const updateBdReceivableBorrower = (id: string, updates: Partial<BdReceivableBorrower>) => {
    setData((prev) => ({
      ...prev,
      bdReceivableBorrowers: (prev.bdReceivableBorrowers || []).map((b) => (b.id === id ? { ...b, ...updates } : b)),
      bdReceivableTransactions: updates.name
        ? (prev.bdReceivableTransactions || []).map((t) =>
            t.borrowerId === id ? { ...t, borrowerName: updates.name! } : t
          )
        : prev.bdReceivableTransactions,
    }));
  };

  const deleteBdReceivableBorrower = (id: string) => {
    setData((prev) => ({
      ...prev,
      bdReceivableBorrowers: (prev.bdReceivableBorrowers || []).filter((b) => b.id !== id),
      bdReceivableTransactions: (prev.bdReceivableTransactions || []).filter((t) => t.borrowerId !== id),
    }));
  };

  const addBdReceivableTransaction = (
    tx: Omit<BdReceivableTransaction, 'id' | 'createdAt' | 'currency'>
  ): BdReceivableTransaction => {
    const autoVoucher = tx.voucherNo && tx.voucherNo.trim() ? tx.voucherNo.trim() : getNextVoucherNo();
    const newTx: BdReceivableTransaction = {
      ...tx,
      voucherNo: autoVoucher,
      id: `brt-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      currency: 'BDT',
      createdAt: new Date().toISOString(),
    };
    setData((prev) => ({
      ...prev,
      bdReceivableTransactions: [newTx, ...(prev.bdReceivableTransactions || [])],
    }));
    return newTx;
  };

  const updateBdReceivableTransaction = (id: string, updates: Partial<BdReceivableTransaction>) => {
    setData((prev) => ({
      ...prev,
      bdReceivableTransactions: (prev.bdReceivableTransactions || []).map((t) =>
        t.id === id ? { ...t, ...updates } : t
      ),
    }));
  };

  const deleteBdReceivableTransaction = (id: string) => {
    setData((prev) => ({
      ...prev,
      bdReceivableTransactions: (prev.bdReceivableTransactions || []).filter((t) => t.id !== id),
    }));
  };

  // Kuwait Client Amanat / Held Deposit Fund Handlers
  const getAmanatPartySummary = useCallback(
    (partyId: string) => {
      const txs = (data.amanatTransactions || []).filter((t) => t.partyId === partyId);
      const totalDeposited = txs
        .filter((t) => t.type === 'deposit')
        .reduce((acc, t) => acc + Number(t.amount || 0), 0);
      const totalSpent = txs
        .filter((t) => t.type === 'expense')
        .reduce((acc, t) => acc + Number(t.amount || 0), 0);
      const totalCollected = txs
        .filter((t) => t.type === 'collection')
        .reduce((acc, t) => acc + Number(t.amount || 0), 0);
      const totalSettled = txs
        .filter((t) => t.type === 'settlement')
        .reduce((acc, t) => acc + Number(t.amount || 0), 0);

      const rawHeld = totalDeposited + totalCollected - totalSpent - totalSettled;
      const heldBalance = Math.abs(rawHeld) < 0.0005 ? 0 : rawHeld;

      const sortedTxs = txs
        .slice()
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime() || new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

      const uncollectedExpenses = sortedTxs.filter(
        (t) => t.type === 'expense' && !t.isCollected
      );
      const uncollectedExpenseTotal = uncollectedExpenses.reduce(
        (acc, t) => acc + Number(t.amount || 0),
        0
      );

      return {
        totalDeposited,
        totalSpent,
        totalCollected,
        totalSettled,
        heldBalance,
        uncollectedExpenses,
        uncollectedExpenseTotal,
        transactions: sortedTxs,
      };
    },
    [data.amanatTransactions]
  );

  const getAmanatTotals = useCallback(() => {
    const parties = data.amanatParties || [];
    const txs = data.amanatTransactions || [];

    const totalDeposited = txs
      .filter((t) => t.type === 'deposit')
      .reduce((acc, t) => acc + Number(t.amount || 0), 0);
    const totalSpent = txs
      .filter((t) => t.type === 'expense')
      .reduce((acc, t) => acc + Number(t.amount || 0), 0);
    const totalCollected = txs
      .filter((t) => t.type === 'collection')
      .reduce((acc, t) => acc + Number(t.amount || 0), 0);
    const totalSettled = txs
      .filter((t) => t.type === 'settlement')
      .reduce((acc, t) => acc + Number(t.amount || 0), 0);

    const rawTotalHeld = totalDeposited + totalCollected - totalSpent - totalSettled;
    const totalHeldBalance = Math.abs(rawTotalHeld) < 0.0005 ? 0 : rawTotalHeld;

    const totalUncollectedExpense = txs
      .filter((t) => t.type === 'expense' && !t.isCollected)
      .reduce((acc, t) => acc + Number(t.amount || 0), 0);

    let activePartiesCount = 0;
    let settledPartiesCount = 0;
    parties.forEach((p) => {
      const summary = getAmanatPartySummary(p.id);
      if (Math.abs(summary.heldBalance) <= 0.0005) {
        settledPartiesCount += 1;
      } else {
        activePartiesCount += 1;
      }
    });

    return {
      totalDeposited,
      totalSpent,
      totalCollected,
      totalSettled,
      totalHeldBalance,
      totalUncollectedExpense,
      activePartiesCount,
      settledPartiesCount,
      totalPartiesCount: parties.length,
      transactionsCount: txs.length,
    };
  }, [data.amanatParties, data.amanatTransactions, getAmanatPartySummary]);

  const addAmanatParty = (party: Omit<AmanatParty, 'id' | 'createdAt'>): AmanatParty => {
    const newParty: AmanatParty = {
      ...party,
      id: `amp-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      createdAt: new Date().toISOString(),
    };
    setData((prev) => ({
      ...prev,
      amanatParties: [...(prev.amanatParties || []), newParty],
    }));
    return newParty;
  };

  const updateAmanatParty = (id: string, updates: Partial<AmanatParty>) => {
    setData((prev) => ({
      ...prev,
      amanatParties: (prev.amanatParties || []).map((p) => (p.id === id ? { ...p, ...updates } : p)),
      amanatTransactions: updates.name
        ? (prev.amanatTransactions || []).map((t) =>
            t.partyId === id ? { ...t, partyName: updates.name! } : t
          )
        : prev.amanatTransactions,
    }));
  };

  const deleteAmanatParty = (id: string) => {
    setData((prev) => ({
      ...prev,
      amanatParties: (prev.amanatParties || []).filter((p) => p.id !== id),
      amanatTransactions: (prev.amanatTransactions || []).filter((t) => t.partyId !== id),
    }));
  };

  const addAmanatTransaction = (
    tx: Omit<AmanatTransaction, 'id' | 'createdAt' | 'currency'>
  ): AmanatTransaction => {
    const autoVoucher = tx.voucherNo && tx.voucherNo.trim() ? tx.voucherNo.trim() : getNextVoucherNo();
    const newTx: AmanatTransaction = {
      ...tx,
      voucherNo: autoVoucher,
      id: `amt-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      currency: 'KWD',
      createdAt: new Date().toISOString(),
    };
    const linkedIds = new Set(tx.type === 'collection' ? tx.linkedExpenseIds || [] : []);
    setData((prev) => {
      const updatedExisting = (prev.amanatTransactions || []).map((item) => {
        if (linkedIds.size > 0 && linkedIds.has(item.id) && item.type === 'expense') {
          return { ...item, isCollected: true };
        }
        return item;
      });
      return {
        ...prev,
        amanatTransactions: [newTx, ...updatedExisting],
      };
    });
    return newTx;
  };

  const updateAmanatTransaction = (id: string, updates: Partial<AmanatTransaction>) => {
    setData((prev) => ({
      ...prev,
      amanatTransactions: (prev.amanatTransactions || []).map((t) =>
        t.id === id ? { ...t, ...updates } : t
      ),
    }));
  };

  const deleteAmanatTransaction = (id: string) => {
    setData((prev) => {
      const existing = prev.amanatTransactions || [];
      const target = existing.find((t) => t.id === id);
      const remaining = existing.filter((t) => t.id !== id);

      if (target && target.type === 'collection' && target.linkedExpenseIds?.length) {
        const stillLinked = new Set<string>();
        remaining.forEach((t) => {
          if (t.type === 'collection' && t.linkedExpenseIds) {
            t.linkedExpenseIds.forEach((eid) => stillLinked.add(eid));
          }
        });
        const freed = new Set(target.linkedExpenseIds.filter((eid) => !stillLinked.has(eid)));
        return {
          ...prev,
          amanatTransactions: remaining.map((t) =>
            freed.has(t.id) && t.type === 'expense' ? { ...t, isCollected: false } : t
          ),
        };
      }

      return {
        ...prev,
        amanatTransactions: remaining,
      };
    });
  };

  const restoreAllData = (newData: AppData) => {
    const validated = validateAndSanitizeAppData(newData);
    if (!validated) return;
    // Save emergency pre-restore snapshot so nothing is ever lost by mistake
    forceAutoSnapshot(data);
    setData(validated);
    if (isCloudOwnerVerified) {
      pushToCloudLedgerNow(validated, true)
        .then((syncTime) => {
          markLocalPending(false);
          setIsCloudSynced(true);
          setCloudSyncError(null);
          if (syncTime) setLastCloudSyncTime(syncTime);
        })
        .catch((err: any) => setCloudSyncError(err?.message || 'রিস্টোরকৃত ডাটা ক্লাউডে সিঙ্ক হয়নি।'));
    }
  };

  const resetToDemoData = () => {
    // Save emergency pre-reset snapshot before resetting
    forceAutoSnapshot(data);
    setData(INITIAL_APP_DATA);
    if (isCloudOwnerVerified) {
      pushToCloudLedgerNow(INITIAL_APP_DATA, true)
        .then((syncTime) => {
          markLocalPending(false);
          setIsCloudSynced(true);
          setCloudSyncError(null);
          if (syncTime) setLastCloudSyncTime(syncTime);
        })
        .catch((err: any) => setCloudSyncError(err?.message || 'রিসেট ডাটা ক্লাউডে সিঙ্ক হয়নি।'));
    }
  };

  // Bulk Settle Emdad Bhai Expenses
  const bulkSettleEmdadExpenses = (): number => {
    let count = 0;
    setData((prev) => {
      const updated = prev.transactions.map((tx) => {
        if (tx.section === 'emdad-expense' && tx.paymentStatus !== 'paid') {
          count++;
          return { ...tx, paymentStatus: 'paid' as const };
        }
        return tx;
      });
      return { ...prev, transactions: updated };
    });
    return count;
  };

  // Pay DPS or Insurance Installment from a BD Bank
  const paySavingsInstallmentFromBank = (params: {
    savingsId: string;
    bankId: string;
    amount: number;
    date: string;
    voucherNo?: string;
    note?: string;
  }): Transaction => {
    const savings = data.savingsAccounts.find((s) => s.id === params.savingsId);
    const bank = data.banks.find((b) => b.id === params.bankId);
    const autoVoucher = params.voucherNo?.trim() || getNextVoucherNo();

    const newTx: Transaction = {
      id: `tx-inst-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      section: 'bd-bank',
      type: 'transfer',
      transferTargetType: savings?.type || 'dps',
      fromBankId: params.bankId,
      targetSavingsId: params.savingsId,
      amount: params.amount,
      currency: 'BDT',
      date: params.date,
      voucherNo: autoVoucher,
      note: params.note?.trim() || `${savings?.name || 'DPS'} এর কিস্তি জমা (${bank?.name || 'Bank'} থেকে কর্তন)`,
      createdAt: new Date().toISOString(),
    };

    setData((prev) => ({
      ...prev,
      transactions: [newTx, ...prev.transactions],
    }));

    return newTx;
  };

  // Transfer Funds between two BD Banks
  const transferBankFunds = (params: {
    fromBankId: string;
    toBankId: string;
    amount: number;
    date: string;
    voucherNo?: string;
    note?: string;
  }): Transaction => {
    const fromBank = data.banks.find((b) => b.id === params.fromBankId);
    const toBank = data.banks.find((b) => b.id === params.toBankId);
    const autoVoucher = params.voucherNo?.trim() || getNextVoucherNo();

    const newTx: Transaction = {
      id: `tx-xfer-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      section: 'bd-bank',
      type: 'transfer',
      transferTargetType: 'bank',
      fromBankId: params.fromBankId,
      toBankId: params.toBankId,
      amount: params.amount,
      currency: 'BDT',
      date: params.date,
      voucherNo: autoVoucher,
      note: params.note?.trim() || `${fromBank?.name || 'Bank'} থেকে ${toBank?.name || 'Bank'} এ ফান্ড ট্রান্সফার`,
      createdAt: new Date().toISOString(),
    };

    setData((prev) => ({
      ...prev,
      transactions: [newTx, ...prev.transactions],
    }));

    return newTx;
  };

  const getTotalNetWorthBdt = (): number => {
    const banks = getTotalBdBanksBalance();
    const dps = getTotalDpsSavings();
    const insurance = getTotalInsuranceSavings();
    const bdReceivable = getBdReceivableTotals().totalRemaining;
    const boss = getBossSalaryTotals().remainingBalance;
    const receivable = getKuwaitReceivableTotals().totalRemaining;
    const payable = getKuwaitPayableTotals().totalRemaining;

    // Convert Kuwait dinar balances to BDT
    const kuwaitNetKwd = boss + receivable - payable;
    const kuwaitNetBdt = kuwaitNetKwd * kwdRate;

    return Math.round(banks + dps + insurance + bdReceivable + kuwaitNetBdt);
  };

  // Smart Due Dates & Alerts (Automated & Intelligent)
  const smartAlerts = useMemo<SmartAlert[]>(() => {
    const alerts: SmartAlert[] = [];
    const today = new Date().toISOString().split('T')[0];
    const currentYearMonth = today.substring(0, 7);

    // 1. Kuwait Receivable Loans Due
    const borrowers = data.kuwaitReceivableBorrowers || [];
    const rxTxs = data.kuwaitReceivableTransactions || [];
    borrowers.forEach((borrower) => {
      const lent = rxTxs
        .filter((t) => t.borrowerId === borrower.id && t.type === 'lend')
        .reduce((sum, t) => sum + Number(t.amount || 0), 0);
      const collected = rxTxs
        .filter((t) => t.borrowerId === borrower.id && t.type === 'collect')
        .reduce((sum, t) => sum + Number(t.amount || 0), 0);
      const remaining = lent - collected;

      if (remaining > 0.001) {
        const isOverdue = !!borrower.dueDate && borrower.dueDate < today;
        alerts.push({
          id: `alert-recv-${borrower.id}`,
          type: 'receivable_loan',
          titleBn: `${borrower.name} এর কাছে পাওনা লোন`,
          titleEn: `Receivable Loan from ${borrower.name}`,
          descriptionBn: isOverdue
            ? `পরিশোধের নির্ধারিত মেয়াদ উত্তীর্ণ হয়েছে (${borrower.dueDate})। বাকি পাওনা: ${remaining.toFixed(3)} KWD`
            : borrower.dueDate
            ? `পরিশোধের মেয়াদ: ${borrower.dueDate}। বাকি পাওনা: ${remaining.toFixed(3)} KWD`
            : `আংশিক/সম্পূর্ণ পাওনা বাকি আছে। অবশিষ্ট: ${remaining.toFixed(3)} KWD`,
          descriptionEn: `Outstanding loan: ${remaining.toFixed(3)} KWD${borrower.dueDate ? ` (Due: ${borrower.dueDate})` : ''}`,
          amount: remaining,
          currency: 'KWD',
          targetDate: borrower.dueDate,
          isOverdue,
          actionSection: 'kuwait-personal',
        });
      }
    });

    // 1b. BD Bank Receivable Loans Due
    const bdBorrowers = data.bdReceivableBorrowers || [];
    const bdRxTxs = data.bdReceivableTransactions || [];
    bdBorrowers.forEach((borrower) => {
      const lent = bdRxTxs
        .filter((t) => t.borrowerId === borrower.id && t.type === 'lend')
        .reduce((sum, t) => sum + Number(t.amount || 0), 0);
      const collected = bdRxTxs
        .filter((t) => t.borrowerId === borrower.id && t.type === 'collect')
        .reduce((sum, t) => sum + Number(t.amount || 0), 0);
      const remaining = lent - collected;

      if (remaining > 0.01) {
        const isOverdue = !!borrower.dueDate && borrower.dueDate < today;
        alerts.push({
          id: `alert-bd-recv-${borrower.id}`,
          type: 'bd_receivable_loan',
          titleBn: `${borrower.name} এর কাছে বিডি ব্যাংক লোন পাওনা`,
          titleEn: `BD Bank Loan Receivable from ${borrower.name}`,
          descriptionBn: isOverdue
            ? `পরিশোধের নির্ধারিত মেয়াদ উত্তীর্ণ (${borrower.dueDate})। বাকি পাওনা: ৳${remaining.toLocaleString('en-US')}`
            : borrower.dueDate
            ? `পরিশোধের মেয়াদ: ${borrower.dueDate}। বাকি পাওনা: ৳${remaining.toLocaleString('en-US')}`
            : `ব্যাংক থেকে প্রদত্ত লোন পাওনা বাকি। অবশিষ্ট: ৳${remaining.toLocaleString('en-US')}`,
          descriptionEn: `Outstanding BD Bank loan: ৳${remaining.toLocaleString('en-US')}${borrower.dueDate ? ` (Due: ${borrower.dueDate})` : ''}`,
          amount: remaining,
          currency: 'BDT',
          targetDate: borrower.dueDate,
          isOverdue,
          actionSection: 'bd-bank',
        });
      }
    });

    // 2. Unpaid Emdad Bhai Expenses
    const emdadUnpaid = (data.transactions || []).filter(
      (tx) => tx.section === 'emdad-expense' && tx.paymentStatus !== 'paid'
    );
    emdadUnpaid.forEach((tx) => {
      alerts.push({
        id: `alert-emdad-${tx.id}`,
        type: 'emdad_unpaid',
        titleBn: `ইমদাদ ভাই এর অপরিশোধিত খরচ`,
        titleEn: `Unpaid Expense for Emdad Bhai`,
        descriptionBn: `${tx.categoryNameBn || 'খরচ'} - ভাউচার নং: ${tx.voucherNo || 'N/A'}। টাকা পাওয়া বাকি আছে।`,
        descriptionEn: `${tx.categoryNameEn || 'Expense'} - Uncollected payment`,
        amount: Number(tx.amount || 0),
        currency: 'KWD',
        targetDate: tx.date,
        isOverdue: false,
        actionSection: 'emdad-expense',
      });
    });

    // 3. Monthly DPS & Insurance Installment Dues for Current Month
    const savingsAccounts = data.savingsAccounts || [];
    savingsAccounts.forEach((account) => {
      // Check if there is a deposit transaction in current month
      const hasPaidCurrentMonth = (data.transactions || []).some(
        (tx) =>
          tx.date.startsWith(currentYearMonth) &&
          (tx.targetSavingsId === account.id || tx.note?.includes(account.name))
      );

      if (!hasPaidCurrentMonth && account.monthlyAmount > 0) {
        alerts.push({
          id: `alert-savings-${account.id}-${currentYearMonth}`,
          type: 'savings_installment',
          titleBn: `${account.name} - চলতি মাসের কিস্তি`,
          titleEn: `${account.name} - Monthly Installment`,
          descriptionBn: `${account.type === 'dps' ? 'ডিপিএস' : 'ইন্সুরেন্স'} এর চলতি মাসের নির্ধারিত কিস্তি জমা দেওয়ার সময় হয়েছে।`,
          descriptionEn: `Monthly installment of ৳${account.monthlyAmount.toLocaleString()} is due this month.`,
          amount: account.monthlyAmount,
          currency: 'BDT',
          isOverdue: false,
          actionSection: 'savings-portfolio',
        });
      }
    });

    // 4. Kuwait Payable Loans Due (if borrower has specified due date)
    const lenders = data.kuwaitPayableLenders || [];
    const payTxs = data.kuwaitPayableTransactions || [];
    lenders.forEach((lender) => {
      const borrowed = payTxs
        .filter((t) => t.lenderId === lender.id && t.type === 'borrow')
        .reduce((sum, t) => sum + Number(t.amount || 0), 0);
      const repaid = payTxs
        .filter((t) => t.lenderId === lender.id && t.type === 'repay')
        .reduce((sum, t) => sum + Number(t.amount || 0), 0);
      const remaining = borrowed - repaid;

      if (remaining > 0.001 && lender.dueDate) {
        const isOverdue = lender.dueDate < today;
        alerts.push({
          id: `alert-pay-${lender.id}`,
          type: 'payable_loan',
          titleBn: `${lender.name} এর দেনা পরিশোধের তাগাদা`,
          titleEn: `Payable Loan to ${lender.name}`,
          descriptionBn: isOverdue
            ? `পরিশোধের তারিখ পার হয়ে গেছে (${lender.dueDate})। বাকি দেনা: ${remaining.toFixed(3)} KWD`
            : `পরিশোধের শেষ তারিখ: ${lender.dueDate}। বাকি দেনা: ${remaining.toFixed(3)} KWD`,
          descriptionEn: `Outstanding payable: ${remaining.toFixed(3)} KWD${lender.dueDate ? ` (Due: ${lender.dueDate})` : ''}`,
          amount: remaining,
          currency: 'KWD',
          targetDate: lender.dueDate,
          isOverdue,
          actionSection: 'kuwait-personal',
        });
      }
    });

    // Sort: overdue first, then by targetDate
    return alerts.sort((a, b) => {
      if (a.isOverdue && !b.isOverdue) return -1;
      if (!a.isOverdue && b.isOverdue) return 1;
      return (a.targetDate || '').localeCompare(b.targetDate || '');
    });
  }, [data]);

  // Clear any existing backlogged alerts on first load so user starts with 0 badge (as requested)
  useEffect(() => {
    const alreadyCleared = localStorage.getItem('hisab_kitab_initial_alerts_cleared_v1');
    if (!alreadyCleared && smartAlerts.length > 0) {
      const initialKeys = smartAlerts.map((a) => `${a.id}${a.isOverdue ? '-od' : ''}`);
      setSeenAlertKeys((prev) => {
        const merged = Array.from(new Set([...prev, ...initialKeys]));
        try {
          localStorage.setItem('hisab_kitab_seen_alerts_v2', JSON.stringify(merged));
        } catch (e) {
          console.error('Failed to save initial cleared alerts', e);
        }
        return merged;
      });
      localStorage.setItem('hisab_kitab_initial_alerts_cleared_v1', 'true');
    }
  }, [smartAlerts]);

  const isAlertSeen = useCallback(
    (id: string, isOverdue?: boolean): boolean => {
      const key = `${id}${isOverdue ? '-od' : ''}`;
      return seenAlertKeys.includes(key);
    },
    [seenAlertKeys]
  );

  const unreadAlertsCount = useMemo(() => {
    return smartAlerts.filter((a) => !seenAlertKeys.includes(`${a.id}${a.isOverdue ? '-od' : ''}`)).length;
  }, [smartAlerts, seenAlertKeys]);

  const markAlertsAsSeen = useCallback(() => {
    const currentKeys = smartAlerts.map((a) => `${a.id}${a.isOverdue ? '-od' : ''}`);
    setSeenAlertKeys((prev) => {
      const updated = Array.from(new Set([...prev, ...currentKeys]));
      try {
        localStorage.setItem('hisab_kitab_seen_alerts_v2', JSON.stringify(updated));
      } catch (e) {
        console.error('Failed to save seen alerts', e);
      }
      return updated;
    });
  }, [smartAlerts]);

  const markSingleAlertAsSeen = useCallback((id: string, isOverdue?: boolean) => {
    const key = `${id}${isOverdue ? '-od' : ''}`;
    setSeenAlertKeys((prev) => {
      if (prev.includes(key)) return prev;
      const updated = [...prev, key];
      try {
        localStorage.setItem('hisab_kitab_seen_alerts_v2', JSON.stringify(updated));
      } catch (e) {
        console.error('Failed to save seen alerts', e);
      }
      return updated;
    });
  }, []);

  const resetAllSeenAlerts = useCallback(() => {
    setSeenAlertKeys([]);
    try {
      localStorage.removeItem('hisab_kitab_seen_alerts_v2');
    } catch (e) {
      console.error('Failed to reset seen alerts', e);
    }
  }, []);

  const totalAlertsCount = smartAlerts.length;

  return (
    <FinanceContext.Provider
      value={{
        data,
        lang,
        setLang,
        t,
        activeSection,
        setActiveSection,
        getNextVoucherNo,
        isPrivacyMode,
        togglePrivacyMode,
        theme,
        toggleTheme,
        formatAmount,
        kwdRate,
        setKwdRate,
        isConverterOpen,
        setIsConverterOpen,
        getTotalNetWorthBdt,
        isAlertsOpen,
        setIsAlertsOpen,
        smartAlerts,
        totalAlertsCount,
        unreadAlertsCount,
        markAlertsAsSeen,
        markSingleAlertAsSeen,
        isAlertSeen,
        resetAllSeenAlerts,
        isQuickAddOpen,
        setIsQuickAddOpen,
        quickAddDefaultSection,
        openQuickAddWithSection,
        isBackupModalOpen,
        setIsBackupModalOpen,
        isCategoryModalOpen,
        setIsCategoryModalOpen,
        getBankBalance,
        getSavingsBalance,
        getTotalBdBanksBalance,
        getTotalDpsSavings,
        getTotalInsuranceSavings,
        getKuwaitPersonalTotals,
        getBossSalaryTotals,
        getEmdadTotals,
        getKuwaitExtraIncomeTotal,
        getKuwaitLoanTotals,
        getLoanBalance,
        getLoanRepayments,
        getKuwaitReceivableTotals,
        getBorrowerBalance,
        getKuwaitPayableTotals,
        getLenderBalance,
        addTransaction,
        updateTransaction,
        deleteTransaction,
        togglePaymentStatus,
        addBossDeposit,
        updateBossDeposit,
        deleteBossDeposit,
        addCategory,
        deleteCategory,
        addBankAccount,
        updateBankAccount,
        addSavingsAccount,
        updateSavingsAccount,
        addLoan,
        updateLoan,
        deleteLoan,
        addLoanRepayment,
        updateLoanRepayment,
        deleteLoanRepayment,
        addKuwaitLoan,
        updateKuwaitLoan,
        deleteKuwaitLoan,
        toggleKuwaitLoanStatus,
        addKuwaitReceivableBorrower,
        updateKuwaitReceivableBorrower,
        deleteKuwaitReceivableBorrower,
        addKuwaitReceivableTransaction,
        updateKuwaitReceivableTransaction,
        deleteKuwaitReceivableTransaction,
        addKuwaitPayableLender,
        updateKuwaitPayableLender,
        deleteKuwaitPayableLender,
        addKuwaitPayableTransaction,
        updateKuwaitPayableTransaction,
        deleteKuwaitPayableTransaction,
        getOfficeCashSummary,
        addOfficeCashEntry,
        updateOfficeCashEntry,
        deleteOfficeCashEntry,
        getBdReceivableTotals,
        getBdBorrowerBalance,
        addBdReceivableBorrower,
        updateBdReceivableBorrower,
        deleteBdReceivableBorrower,
        addBdReceivableTransaction,
        updateBdReceivableTransaction,
        deleteBdReceivableTransaction,
        getAmanatTotals,
        getAmanatPartySummary,
        addAmanatParty,
        updateAmanatParty,
        deleteAmanatParty,
        addAmanatTransaction,
        updateAmanatTransaction,
        deleteAmanatTransaction,
        restoreAllData,
        resetToDemoData,
        isUniversalSearchOpen,
        setIsUniversalSearchOpen,
        bulkSettleEmdadExpenses,
        paySavingsInstallmentFromBank,
        transferBankFunds,
        isPinEnabled,
        isAppLocked,
        pinLength,
        pinLockoutRemainingSec,
        setIsAppLocked,
        isPinModalOpen,
        setIsPinModalOpen,
        setSecurityPin,
        disableSecurityPin,
        verifySecurityPin,
        lockApp,
        cloudUser,
        isCloudOwnerVerified,
        isCloudAuthLoading,
        cloudSyncError,
        cloudSyncErrorDetail,
        signInToCloud,
        signOutFromCloud,
        isCloudSynced,
        isCloudSyncing,
        hasPendingLocalSync,
        lastCloudSyncTime,
        forcePushToCloud,
        syncWithCloudNow,
        isWelcomeIntroOpen,
        setIsWelcomeIntroOpen,
        themePrefs,
        updateThemePrefs,
        resetThemePrefs,
        isThemeModalOpen,
        setIsThemeModalOpen,
      }}
    >
      {children}
    </FinanceContext.Provider>
  );
};

export const useFinance = (): FinanceContextType => {
  const context = useContext(FinanceContext);
  if (!context) {
    throw new Error('useFinance must be used within a FinanceProvider');
  }
  return context;
};
