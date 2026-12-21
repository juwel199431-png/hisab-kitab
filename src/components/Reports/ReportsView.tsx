import React, { useState, useMemo, useEffect, useRef, useLayoutEffect, useCallback } from 'react';
import { useFinance } from '../../context/FinanceContext';
import {
  BarChart3,
  Calendar,
  Printer,
  Download,
  TrendingUp,
  TrendingDown,
  PieChart,
  Landmark,
  Coins,
  Filter,
  RotateCcw,
  Search,
  HandCoins,
  CheckCircle2,
  Clock,
  ArrowRightLeft,
  ChevronDown,
  ChevronUp,
  Layers,
  Tag,
  Check,
  Eye,
  SlidersHorizontal,
  X,
  FileSpreadsheet,
  ArrowUpDown,
  Building,
  Edit2,
  Briefcase,
  UserCheck,
  PiggyBank,
  CreditCard,
  Sparkles,
  Wallet,
  Receipt,
  ShieldCheck,
  ShoppingBag,
  Banknote,
  Camera,
} from 'lucide-react';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { exportToCSV } from '../../utils/storage';
import { ReportAuditVoucherModal, AuditReportRow } from './ReportAuditVoucherModal';
import {
  UniversalTransactionEditModal,
  UniversalEditTarget,
} from '../Common/UniversalTransactionEditModal';
import {
  ReportPageSettingsPanel,
  ReportPageSettings,
  loadSavedPageSettingsForHead,
  savePageSettingsForHead,
  resetPageSettingsForHead,
  getCustomizedHeadIds,
  saveReportBrandingToStorage,
  computeNormalizedColWidths,
  HeadScopeMeta,
} from './ReportPageSettingsPanel';
import {
  ReportLetterhead,
  ReportWatermarkBackground,
  ReportOfficialFooter,
} from './ReportLetterhead';
import { ReportLogoModal, LogoSettings } from './ReportLogoModal';

type AccountFilter =
  | 'all'
  | 'bd-bank'
  | 'boss-salary'
  | 'emdad-expense'
  | 'kuwait-personal'
  | 'kuwait-extra-income'
  | 'kuwait-loan'
  | 'kuwait-payable'
  | 'savings-portfolio';

type TypeFilter = 'all' | 'income' | 'expense' | 'transfer' | 'loan';
type StatusFilter = 'all' | 'unpaid' | 'paid';
type ReportTab = 'all' | 'overview' | 'unpaid';
type SortField = 'date' | 'amount' | 'category';
type SortOrder = 'asc' | 'desc';

export const ReportsView: React.FC = () => {
  const {
    data,
    lang,
    t,
    themePrefs,
    getTotalBdBanksBalance,
    getTotalDpsSavings,
    getTotalInsuranceSavings,
    getKuwaitReceivableTotals,
    getBorrowerBalance,
    getKuwaitPayableTotals,
    getBossSalaryTotals,
    getEmdadTotals,
    getKuwaitPersonalTotals,
    getKuwaitExtraIncomeTotal,
    toggleKuwaitLoanStatus,
    togglePaymentStatus,
  } = useFinance();

  // Active View Tab
  const [activeTab, setActiveTab] = useState<ReportTab>('all');

  // Filter States
  const [accountFilter, setAccountFilter] = useState<AccountFilter>('all');
  const [selectedBankId, setSelectedBankId] = useState<string>('all');
  const [borrowerFilter, setBorrowerFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);

  // Sub Ledger View Mode ('sub-ledger' vs 'list')
  const [viewMode, setViewMode] = useState<'sub-ledger' | 'list'>('sub-ledger');

  // Sub Ledger is strictly enabled for heads with BOTH Income/Inflow and Expense/Outflow
  const isSubLedgerEligible = accountFilter === 'boss-salary' || accountFilter === 'bd-bank';

  // Sorting States
  const [sortField, setSortField] = useState<SortField>('date');
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');

  // Pagination State
  const [pageSize, setPageSize] = useState<number>(25);
  const [currentPage, setCurrentPage] = useState<number>(1);

  // Voucher Detail Modal
  const [selectedAuditRow, setSelectedAuditRow] = useState<AuditReportRow | null>(null);
  const [isVoucherModalOpen, setIsVoucherModalOpen] = useState(false);

  // Universal Transaction Edit Modal State
  const [editTarget, setEditTarget] = useState<UniversalEditTarget | null>(null);

  // Manual Page Margins, Orientation & Column Proportions State (Strictly Per-Head Persistent)
  const accountFilterRef = useRef<AccountFilter>(accountFilter);
  accountFilterRef.current = accountFilter;

  const [pageSettings, setPageSettings] = useState<ReportPageSettings>(() =>
    loadSavedPageSettingsForHead(accountFilter)
  );
  const [savedCustomHeads, setSavedCustomHeads] = useState<string[]>(() => getCustomizedHeadIds());
  const [isPageSettingsOpen, setIsPageSettingsOpen] = useState(false);
  const [isLivePaperPreview, setIsLivePaperPreview] = useState(false);
  const [previewViewerZoom, setPreviewViewerZoom] = useState<number>(80);
  const [isLogoModalOpen, setIsLogoModalOpen] = useState(false);

  // Sync pageSettings whenever the user switches to a different Account Head
  useEffect(() => {
    setPageSettings(loadSavedPageSettingsForHead(accountFilter));
    setSavedCustomHeads(getCustomizedHeadIds());
  }, [accountFilter]);

  // Logo settings update handler (shared branding across all heads)
  const handleSaveLogoSettings = useCallback((logoUpdates: LogoSettings) => {
    saveReportBrandingToStorage({
      logoType: logoUpdates.logoType,
      customLogoUrl: logoUpdates.customLogoUrl,
      companyName: logoUpdates.companyName,
      companyTagline: logoUpdates.companyTagline,
      companyBadge: logoUpdates.companyBadge,
    });
    setPageSettings((prev) => ({
      ...prev,
      logoType: logoUpdates.logoType,
      customLogoUrl: logoUpdates.customLogoUrl,
      companyName: logoUpdates.companyName,
      companyTagline: logoUpdates.companyTagline,
      companyBadge: logoUpdates.companyBadge,
    }));
  }, []);

  // Update page settings handler — saves ONLY for the currently active accountFilter head
  const handleUpdatePageSettings = useCallback((updates: Partial<ReportPageSettings>) => {
    const activeHead = accountFilterRef.current;
    setPageSettings((prev) => {
      const next = { ...prev, ...updates };
      savePageSettingsForHead(activeHead, next);
      return next;
    });
    setSavedCustomHeads(getCustomizedHeadIds());
  }, []);

  // Reset page settings ONLY for the currently active head
  const handleResetPageSettings = useCallback(() => {
    const activeHead = accountFilterRef.current;
    const resetNext = resetPageSettingsForHead(activeHead);
    setPageSettings(resetNext);
    setSavedCustomHeads(getCustomizedHeadIds());
  }, []);

  // Copy page settings from another already-customized head into the current head
  const handleCopySettingsFromHead = useCallback((sourceHeadId: string) => {
    const activeHead = accountFilterRef.current;
    const sourceSettings = loadSavedPageSettingsForHead(sourceHeadId);
    savePageSettingsForHead(activeHead, sourceSettings);
    setPageSettings(sourceSettings);
    setSavedCustomHeads(getCustomizedHeadIds());
  }, []);

  // Dynamic Column Width Proportions (strictly normalized to 100% for BOTH Sub Ledger and Standard Ledger)
  const dynamicColWidths = useMemo(() => {
    const n = computeNormalizedColWidths(pageSettings);
    const baseColSpanWidth = Number((n.debit + n.credit + n.balance).toFixed(1));

    return {
      sl: `${n.sl}%`,
      date: `${n.date}%`,
      account: `${n.account}%`,
      debit: `${n.debit}%`,
      credit: `${n.credit}%`,
      balance: `${n.balance}%`,
      remarks: `${n.remarks}%`,
      baseColSpan: `${baseColSpanWidth}%`,
    };
  }, [pageSettings]);

  const dynamicStdColWidths = useMemo(() => {
    const n = computeNormalizedColWidths(pageSettings);
    const rawSl = Math.max(4, n.sl);
    const rawDate = n.date;
    const rawAccount = n.account;
    const rawDetails = Math.max(18, n.remarks - 4);
    const rawType = 9;
    const rawAmount = Math.max(9, n.debit + 1);
    const rawBalance = Math.max(9, n.balance);
    const rawStatus = 7;
    const total = rawSl + rawDate + rawAccount + rawDetails + rawType + rawAmount + rawBalance + rawStatus;
    const k = 100 / total;
    const sl = Number((rawSl * k).toFixed(1));
    const date = Number((rawDate * k).toFixed(1));
    const account = Number((rawAccount * k).toFixed(1));
    const type = Number((rawType * k).toFixed(1));
    const amount = Number((rawAmount * k).toFixed(1));
    const balance = Number((rawBalance * k).toFixed(1));
    const status = Number((rawStatus * k).toFixed(1));
    const details = Number(Math.max(16, 100 - (sl + date + account + type + amount + balance + status)).toFixed(1));
    return {
      sl: `${sl}%`,
      date: `${date}%`,
      account: `${account}%`,
      details: `${details}%`,
      type: `${type}%`,
      amount: `${amount}%`,
      balance: `${balance}%`,
      status: `${status}%`,
    };
  }, [pageSettings]);

  // Exact CSS Font Family applied consistently across Measurer, Live Preview, and Printed PDF
  const reportFontFamilyCss = useMemo(() => {
    if (pageSettings.fontFamily === 'mono') {
      return '"JetBrains Mono", "Courier New", Courier, monospace';
    }
    if (pageSettings.fontFamily === 'serif') {
      return 'Georgia, Cambria, "Times New Roman", serif';
    }
    return 'var(--font-sans)';
  }, [pageSettings.fontFamily]);

  const reportCellPadClass = useMemo(() => {
    if (pageSettings.rowPadding === 'compact') return 'py-0.5';
    if (pageSettings.rowPadding === 'relaxed') return 'py-2.5';
    return 'py-1.5';
  }, [pageSettings.rowPadding]);

  const reportThPadClass = useMemo(() => {
    if (pageSettings.rowPadding === 'compact') return 'py-1';
    if (pageSettings.rowPadding === 'relaxed') return 'py-2.5';
    return 'py-1.5';
  }, [pageSettings.rowPadding]);

  // Computed A4 paper & printable sheet geometry in mm (honors exact user 0..25mm margins cleanly)
  const printGeometry = useMemo(() => {
    const paperWidthMm = pageSettings.orientation === 'portrait' ? 210 : 297;
    const paperHeightMm = pageSettings.orientation === 'portrait' ? 297 : 210;
    const marginTopMm = Math.max(0, Number(pageSettings.marginTop ?? 5));
    const marginBottomMm = Math.max(0, Number(pageSettings.marginBottom ?? 5));
    const marginLeftMm = Math.max(0, Number(pageSettings.marginLeft ?? 5));
    const marginRightMm = Math.max(0, Number(pageSettings.marginRight ?? 5));
    const printableWidthMm = paperWidthMm - marginLeftMm - marginRightMm;
    // Leave 1.5mm safety buffer inside @page content box so subpixel rounding never spills an extra blank page
    const sheetHeightMm = Math.max(120, paperHeightMm - marginTopMm - marginBottomMm - 1.5);
    return {
      paperWidthMm,
      paperHeightMm,
      marginTopMm,
      marginBottomMm,
      marginLeftMm,
      marginRightMm,
      printableWidthMm,
      sheetHeightMm,
    };
  }, [pageSettings.orientation, pageSettings.marginTop, pageSettings.marginBottom, pageSettings.marginLeft, pageSettings.marginRight]);

  // Inject dynamic print stylesheet enforcing user's exact margins, orientation, typography, and A4 sheet pinning
  useEffect(() => {
    const styleId = 'dynamic-custom-report-page-style';
    let styleEl = document.getElementById(styleId) as HTMLStyleElement | null;
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = styleId;
      document.head.appendChild(styleEl);
    }

    styleEl.innerHTML = `
      @media print {
        @page {
          size: A4 ${pageSettings.orientation} !important;
          margin-top: ${printGeometry.marginTopMm}mm !important;
          margin-bottom: ${printGeometry.marginBottomMm}mm !important;
          margin-left: ${printGeometry.marginLeftMm}mm !important;
          margin-right: ${printGeometry.marginRightMm}mm !important;
        }
        * {
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }
        body {
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
          background: #ffffff !important;
          margin: 0 !important;
          padding: 0 !important;
        }
        .printable-report-wrapper {
          position: relative !important;
          font-size: ${pageSettings.fontSizePt}pt !important;
          font-family: ${reportFontFamilyCss} !important;
          width: 100% !important;
          background: transparent !important;
        }
        .print-page-sheet {
          position: relative !important;
          width: 100% !important;
          height: ${printGeometry.sheetHeightMm}mm !important;
          min-height: ${printGeometry.sheetHeightMm}mm !important;
          max-height: ${printGeometry.sheetHeightMm}mm !important;
          display: flex !important;
          flex-direction: column !important;
          justify-content: space-between !important;
          overflow: hidden !important;
          background: #ffffff !important;
          break-inside: avoid !important;
          page-break-inside: avoid !important;
        }
        .print-page-sheet.has-page-break {
          break-after: page !important;
          page-break-after: always !important;
        }
        .print-page-sheet.is-last-page {
          break-after: auto !important;
          page-break-after: auto !important;
        }
        .report-watermark-layer,
        .report-background-image {
          background-size: cover !important;
          background-position: center !important;
          background-repeat: no-repeat !important;
        }
        .print-official-footer,
        .print-signature-block {
          break-inside: avoid !important;
          page-break-inside: avoid !important;
        }
        .print-report-content {
          position: relative !important;
          z-index: 10 !important;
          width: 100% !important;
          font-size: ${pageSettings.fontSizePt}pt !important;
          font-family: ${reportFontFamilyCss} !important;
          background: transparent !important;
        }
        .print-report-content table {
          background: transparent !important;
        }
        .print-report-content table tbody tr.bg-white {
          background-color: rgba(255, 255, 255, 0.84) !important;
        }
        .print-report-content table tbody tr:not(.bg-white) {
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }
      }
    `;
  }, [pageSettings, printGeometry, reportFontFamilyCss]);

  // Date Range Presets
  const [datePreset, setDatePreset] = useState<'all' | 'this-month' | 'last-month' | 'last-30' | 'custom'>('this-month');
  
  // Custom Date Range State
  const [startDate, setStartDate] = useState<string>(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
  });
  const [endDate, setEndDate] = useState<string>(() => {
    return new Date().toISOString().split('T')[0];
  });

  // Handle Preset Changes
  const handlePresetChange = (preset: 'all' | 'this-month' | 'last-month' | 'last-30' | 'custom') => {
    setDatePreset(preset);
    const now = new Date();

    if (preset === 'this-month') {
      const year = now.getFullYear();
      const month = String(now.getMonth() + 1).padStart(2, '0');
      setStartDate(`${year}-${month}-01`);
      const lastDay = new Date(year, now.getMonth() + 1, 0).getDate();
      setEndDate(`${year}-${month}-${String(lastDay).padStart(2, '0')}`);
    } else if (preset === 'last-month') {
      const lastMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const year = lastMonthDate.getFullYear();
      const month = String(lastMonthDate.getMonth() + 1).padStart(2, '0');
      const lastDay = new Date(year, lastMonthDate.getMonth() + 1, 0).getDate();
      setStartDate(`${year}-${month}-01`);
      setEndDate(`${year}-${month}-${String(lastDay).padStart(2, '0')}`);
    } else if (preset === 'last-30') {
      const past30 = new Date();
      past30.setDate(past30.getDate() - 30);
      setStartDate(past30.toISOString().split('T')[0]);
      setEndDate(now.toISOString().split('T')[0]);
    } else if (preset === 'all') {
      setStartDate('');
      setEndDate('');
    }
    setCurrentPage(1);
  };

  // Reset all filters
  const handleResetFilters = () => {
    setAccountFilter('all');
    setSelectedBankId('all');
    setBorrowerFilter('all');
    setCategoryFilter('all');
    setTypeFilter('all');
    setStatusFilter('all');
    setSearchQuery('');
    handlePresetChange('all');
    setViewMode('list');
    setCurrentPage(1);
  };

  // Select account filter and automatically enable Sub Ledger for dual-direction heads
  const handleSelectAccountFilter = (accId: AccountFilter) => {
    setAccountFilter(accId);
    setSelectedBankId('all');
    setBorrowerFilter('all');
    setCategoryFilter('all');
    setCurrentPage(1);
    if (accId === 'boss-salary' || accId === 'bd-bank') {
      setViewMode('sub-ledger');
    } else {
      setViewMode('list');
    }
  };

  // Build Unified Row Dataset
  const unifiedData = useMemo<AuditReportRow[]>(() => {
    const rows: AuditReportRow[] = [];

    // 1. Regular Transactions
    data.transactions.forEach((tx) => {
      let secNameBn = '';
      let secNameEn = '';

      if (tx.section === 'bd-bank') {
        secNameBn = 'বাংলাদেশের ব্যাংক';
        secNameEn = 'BD Banking';
      } else if (tx.section === 'boss-salary') {
        const isCardLoan =
          (tx.bossEntryKind === 'loan_given' || tx.bossEntryKind === 'loan_return') &&
          tx.bossLoanSource === 'bank_card';
        if (tx.bossEntryKind === 'loan_return') {
          secNameBn = isCardLoan
            ? 'শাকের ভাই (ব্যাংক কার্ড লোন ফেরত)'
            : 'শাকের ভাই ফান্ড (লোন ফেরত)';
          secNameEn = isCardLoan
            ? 'Shaker Bhai (Bank Card Loan Return)'
            : 'Shaker Bhai Fund (Loan Return)';
        } else if (tx.bossEntryKind === 'loan_given') {
          secNameBn = isCardLoan
            ? 'শাকের ভাই (ব্যাংক কার্ড লোন প্রদান)'
            : 'শাকের ভাই ফান্ড (লোন প্রদান)';
          secNameEn = isCardLoan
            ? 'Shaker Bhai (Bank Card Loan Given)'
            : 'Shaker Bhai Fund (Loan Given)';
        } else {
          secNameBn = 'শাকের ভাই খরচ';
          secNameEn = 'Shaker Bhai Expenses';
        }
      } else if (tx.section === 'emdad-expense') {
        secNameBn = 'ইমদাদ ভাই এর হিসাব';
        secNameEn = 'Emdad Bhai Expenses';
      } else if (tx.section === 'kuwait-personal') {
        secNameBn = 'কুয়েত দৈনিক খরচ';
        secNameEn = 'Kuwait Daily Expenses';
      } else if (tx.section === 'kuwait-extra-income') {
        secNameBn = 'কুয়েত অতিরিক্ত আয়';
        secNameEn = 'Kuwait Extra Income';
      }

      let catBn = tx.categoryNameBn || '';
      let catEn = tx.categoryNameEn || tx.categoryNameBn || '';
      if (!catBn) {
        if (tx.section === 'boss-salary' && tx.bossEntryKind === 'loan_return') {
          catBn = 'লোন ফেরত / আদায়';
          catEn = 'Loan Returned / Collected';
        } else if (tx.section === 'boss-salary' && tx.bossEntryKind === 'loan_given') {
          catBn = 'ফান্ড থেকে লোন প্রদান';
          catEn = 'Fund Loan Given';
        } else if (tx.section === 'emdad-expense') catBn = 'ইমদাদ ভাই খরচ';
        else if (tx.section === 'kuwait-extra-income') catBn = 'অতিরিক্ত আয়';
        else if (tx.type === 'transfer') catBn = 'তহবিল ট্রান্সফার';
        else catBn = 'সাধারণ লেনদেন';
      }

      const bank = data.banks.find((b) => b.id === (tx.bankId || tx.fromBankId));

      rows.push({
        id: tx.id,
        sourceType: 'transaction',
        date: tx.date,
        section: tx.section,
        sectionNameBn: secNameBn,
        sectionNameEn: secNameEn,
        type: tx.type,
        categoryNameBn: catBn,
        categoryNameEn: catEn,
        amount: Number(tx.amount || 0),
        currency: tx.currency,
        note: tx.note,
        status: tx.paymentStatus,
        bankName: bank?.name,
        borrowerName: tx.borrowerName,
        voucherNo: tx.voucherNo,
      });
    });

    // 2. Boss Salary Deposits
    data.bossDeposits.forEach((dep) => {
      rows.push({
        id: dep.id,
        sourceType: 'boss-deposit',
        date: dep.depositDate,
        section: 'boss-salary',
        sectionNameBn: 'শাকের ভাই বেতন ফান্ড',
        sectionNameEn: 'Shaker Bhai Salary Deposit',
        type: 'income',
        categoryNameBn: 'মাসিক বেতন প্রাপ্তি',
        categoryNameEn: 'Monthly Salary Deposit',
        amount: Number(dep.amount || 0),
        currency: dep.currency,
        note: dep.note || (dep.receiptNumber ? `রসিদ নং: ${dep.receiptNumber}` : undefined),
        voucherNo: dep.receiptNumber,
      });
    });

    // 3. Personal Receivable Loans (কাওকে লোন দেওয়া ও আদায়)
    (data.kuwaitLoans || []).forEach((loan) => {
      rows.push({
        id: loan.id,
        sourceType: 'kuwait-loan',
        date: loan.date,
        section: 'kuwait-loan',
        sectionNameBn: 'Personal Receivable Loan (ব্যক্তিগত পাওনা লোন)',
        sectionNameEn: 'Personal Receivable Loan',
        type: 'loan',
        categoryNameBn: `লোন প্রদান: ${loan.borrowerName}`,
        categoryNameEn: `Loan: ${loan.borrowerName}`,
        amount: Number(loan.amount || 0),
        currency: loan.currency,
        note: loan.note ? `${loan.note}${loan.dueDate ? ` (ফেরত: ${loan.dueDate})` : ''}` : loan.dueDate ? `ফেরত দেওয়ার তারিখ: ${loan.dueDate}` : undefined,
        status: loan.status,
        borrowerId: loan.id,
        borrowerName: loan.borrowerName,
      });
    });

    // 4. Personal Payable Loans (কারোর থেকে ধার নেওয়া ও পরিশোধ)
    (data.kuwaitPayableTransactions || []).forEach((tx) => {
      rows.push({
        id: tx.id,
        sourceType: 'kuwait-payable',
        date: tx.date,
        section: 'kuwait-payable',
        sectionNameBn: 'Personal Payable Loan (ব্যক্তিগত দেনা লোন)',
        sectionNameEn: 'Personal Payable Loan',
        type: tx.type === 'borrow' ? 'income' : 'expense',
        categoryNameBn: `${tx.type === 'borrow' ? 'লোন গ্রহণ' : 'লোন পরিশোধ'}: ${tx.lenderName}`,
        categoryNameEn: `${tx.type === 'borrow' ? 'Borrow Loan' : 'Repay Loan'}: ${tx.lenderName}`,
        amount: Number(tx.amount || 0),
        currency: tx.currency,
        note: tx.note,
        voucherNo: tx.voucherNo,
        borrowerId: tx.lenderId,
        borrowerName: tx.lenderName,
      });
    });

    // 5. Personal Receivable Loan Transactions (কাওকে দিনার লোন দেওয়া ও কিস্তি/আংশিক আদায়)
    (data.kuwaitReceivableTransactions || []).forEach((tx) => {
      rows.push({
        id: tx.id,
        sourceType: 'kuwait-receivable',
        date: tx.date,
        section: 'kuwait-loan',
        sectionNameBn: 'Personal Receivable Loan (ব্যক্তিগত পাওনা লোন)',
        sectionNameEn: 'Personal Receivable Loan',
        type: tx.type === 'lend' ? 'loan' : 'income',
        categoryNameBn: `${tx.type === 'lend' ? 'লোন প্রদান' : 'লোন আদায় / ফেরত'}: ${tx.borrowerName}`,
        categoryNameEn: `${tx.type === 'lend' ? 'Lend Loan' : 'Collect Loan'}: ${tx.borrowerName}`,
        amount: Number(tx.amount || 0),
        currency: tx.currency,
        note: tx.note,
        voucherNo: tx.voucherNo,
        borrowerId: tx.borrowerId,
        borrowerName: tx.borrowerName,
      });
    });

    // 6. BD Bank Receivable Loans (ব্যাংক থেকে লোন প্রদান ও ফেরত)
    (data.bdReceivableTransactions || []).forEach((tx) => {
      const bank = data.banks.find((b) => b.id === tx.bankId);
      rows.push({
        id: tx.id,
        sourceType: 'bd-receivable',
        date: tx.date,
        section: 'bd-bank',
        sectionNameBn: 'বাংলাদেশের ব্যাংক (লোন)',
        sectionNameEn: 'BD Bank (Loan)',
        type: tx.type === 'lend' ? 'expense' : 'income',
        categoryNameBn: `${tx.type === 'lend' ? 'লোন প্রদান (-)' : 'লোন ফেরত (+)'}: ${tx.borrowerName}`,
        categoryNameEn: `${tx.type === 'lend' ? 'Bank Loan Given (-)' : 'Bank Loan Returned (+)'}: ${tx.borrowerName}`,
        amount: Number(tx.amount || 0),
        currency: 'BDT',
        note: tx.note,
        bankName: bank?.name,
        borrowerId: tx.borrowerId,
        borrowerName: tx.borrowerName,
        voucherNo: tx.voucherNo,
      });
    });

    return rows;
  }, [data.transactions, data.bossDeposits, data.kuwaitLoans, data.kuwaitPayableTransactions, data.kuwaitReceivableTransactions, data.bdReceivableTransactions, data.banks]);

  // Categories available for current selection
  const availableCategories = useMemo(() => {
    const catMap = new Map<string, { id: string; nameBn: string; nameEn: string }>();

    data.categories.forEach((c) => {
      if (accountFilter === 'all') {
        catMap.set(c.id, { id: c.id, nameBn: c.nameBn, nameEn: c.nameEn });
      } else if (accountFilter === 'bd-bank' && c.section === 'bd-bank') {
        catMap.set(c.id, { id: c.id, nameBn: c.nameBn, nameEn: c.nameEn });
      } else if (accountFilter === 'boss-salary' && c.section === 'boss-salary') {
        catMap.set(c.id, { id: c.id, nameBn: c.nameBn, nameEn: c.nameEn });
      } else if (accountFilter === 'kuwait-personal' && c.section === 'kuwait-personal') {
        catMap.set(c.id, { id: c.id, nameBn: c.nameBn, nameEn: c.nameEn });
      }
    });

    return Array.from(catMap.values());
  }, [data.categories, accountFilter]);

  // Available Borrowers for Personal Receivable Loans
  const availableBorrowers = useMemo(() => {
    const map = new Map<string, string>(); // identifier -> name

    // 1. Registered borrower accounts
    (data.kuwaitReceivableBorrowers || []).forEach((b) => {
      if (b.id && b.name) {
        map.set(b.id, b.name);
      }
    });

    // 2. Transactions borrowers (in case borrower not in borrowers table or legacy)
    (data.kuwaitReceivableTransactions || []).forEach((tx) => {
      if (tx.borrowerName) {
        const id = tx.borrowerId || tx.borrowerName;
        if (!map.has(id)) {
          map.set(id, tx.borrowerName);
        }
      }
    });

    // 3. Legacy Kuwait loans
    (data.kuwaitLoans || []).forEach((l) => {
      if (l.borrowerName) {
        const existingEntry = Array.from(map.entries()).find(
          ([_, name]) => name.toLowerCase() === l.borrowerName.toLowerCase()
        );
        if (!existingEntry) {
          map.set(l.id || l.borrowerName, l.borrowerName);
        }
      }
    });

    return Array.from(map.entries())
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [data.kuwaitReceivableBorrowers, data.kuwaitReceivableTransactions, data.kuwaitLoans]);

  // Filtered Rows matching all chosen criteria
  const filteredRows = useMemo(() => {
    let rows = unifiedData.filter((row) => {
      // Tab filter
      if (activeTab === 'unpaid') {
        if (row.status !== 'unpaid') return false;
      }

      // 1. Account Filter
      if (accountFilter !== 'all') {
        if (accountFilter === 'savings-portfolio') {
          if (row.type !== 'transfer') return false;
        } else if (row.section !== accountFilter) {
          return false;
        }
      }

      // 2. Date Filter
      if (startDate && row.date < startDate) return false;
      if (endDate && row.date > endDate) return false;

      // 3. Borrower Filter (specifically for Personal Receivable Loans or any rows with borrower)
      if (borrowerFilter !== 'all') {
        const selectedBorrowerObj = availableBorrowers.find(
          (b) => b.id === borrowerFilter || b.name === borrowerFilter
        );
        const targetName = selectedBorrowerObj
          ? selectedBorrowerObj.name.toLowerCase()
          : borrowerFilter.toLowerCase();
        const targetId = selectedBorrowerObj ? selectedBorrowerObj.id : borrowerFilter;

        const matchesBorrower =
          (row.borrowerId && (row.borrowerId === targetId || row.borrowerId === borrowerFilter)) ||
          (row.borrowerName && row.borrowerName.toLowerCase() === targetName);

        if (!matchesBorrower) return false;
      }

      // 4. Category Filter
      if (categoryFilter !== 'all') {
        const cat = data.categories.find((c) => c.id === categoryFilter);
        if (cat) {
          if (row.categoryNameBn !== cat.nameBn && row.categoryNameEn !== cat.nameEn) {
            return false;
          }
        }
      }

      // 5. Type Filter
      if (typeFilter !== 'all' && row.type !== typeFilter) return false;

      // 6. Status Filter
      if (statusFilter !== 'all' && row.status !== statusFilter) return false;

      // 7. Search Query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const catMatch =
          row.categoryNameBn.toLowerCase().includes(q) ||
          row.categoryNameEn.toLowerCase().includes(q);
        const noteMatch = row.note?.toLowerCase().includes(q);
        const secMatch =
          row.sectionNameBn.toLowerCase().includes(q) ||
          row.sectionNameEn.toLowerCase().includes(q);
        const borrowerMatch = row.borrowerName?.toLowerCase().includes(q);
        const bankMatch = row.bankName?.toLowerCase().includes(q);
        const voucherMatch = row.voucherNo?.toLowerCase().includes(q);

        if (!catMatch && !noteMatch && !secMatch && !borrowerMatch && !bankMatch && !voucherMatch) {
          return false;
        }
      }

      return true;
    });

    // Sort Rows
    rows.sort((a, b) => {
      if (sortField === 'date') {
        const diff = new Date(b.date).getTime() - new Date(a.date).getTime();
        return sortOrder === 'desc' ? diff : -diff;
      } else if (sortField === 'amount') {
        const diff = b.amount - a.amount;
        return sortOrder === 'desc' ? diff : -diff;
      } else if (sortField === 'category') {
        const diff = a.categoryNameBn.localeCompare(b.categoryNameBn);
        return sortOrder === 'asc' ? diff : -diff;
      }
      return 0;
    });

    return rows;
  }, [
    unifiedData,
    activeTab,
    accountFilter,
    borrowerFilter,
    availableBorrowers,
    startDate,
    endDate,
    categoryFilter,
    typeFilter,
    statusFilter,
    searchQuery,
    sortField,
    sortOrder,
    data.categories,
  ]);

  // Aggregate Totals by Currency
  const totals = useMemo(() => {
    let bdtIncome = 0;
    let bdtExpense = 0;
    let bdtTransfer = 0;

    let kwdIncome = 0;
    let kwdExpense = 0;
    let kwdLoanTotal = 0;
    let kwdLoanPaid = 0;
    let kwdLoanUnpaid = 0;
    let pendingBillsCount = 0;

    filteredRows.forEach((row) => {
      if (row.status === 'unpaid') pendingBillsCount++;

      if (row.currency === 'BDT') {
        if (row.type === 'income') bdtIncome += row.amount;
        else if (row.type === 'expense') bdtExpense += row.amount;
        else if (row.type === 'transfer') bdtTransfer += row.amount;
      } else if (row.currency === 'KWD') {
        if (row.type === 'income') kwdIncome += row.amount;
        else if (row.type === 'expense') kwdExpense += row.amount;
        else if (row.type === 'loan') {
          kwdLoanTotal += row.amount;
          if (row.status === 'paid') kwdLoanPaid += row.amount;
          else kwdLoanUnpaid += row.amount;
        }
      }
    });

    return {
      bdtIncome,
      bdtExpense,
      bdtTransfer,
      bdtNet: bdtIncome - bdtExpense,
      kwdIncome,
      kwdExpense,
      kwdNet: kwdIncome - kwdExpense,
      kwdLoanTotal,
      kwdLoanPaid,
      kwdLoanUnpaid,
      pendingBillsCount,
      count: filteredRows.length,
    };
  }, [filteredRows]);

  // Chronological Running Balance Map for Standard Ledger & CSV Export (computed per currency)
  const stdRunningBalMap = useMemo(() => {
    const map = new Map<string, number>();
    const chrono = filteredRows
      .map((r, i) => ({ r, i }))
      .sort((a, b) => {
        const diff = new Date(a.r.date).getTime() - new Date(b.r.date).getTime();
        return diff !== 0 ? diff : a.i - b.i;
      });
    let runBdt = 0;
    let runKwd = 0;
    chrono.forEach(({ r }) => {
      const amt = Number(r.amount || 0);
      const delta = r.type === 'income' ? amt : r.type === 'expense' || r.type === 'loan' ? -amt : 0;
      if (r.currency === 'BDT') {
        runBdt += delta;
        map.set(`${r.sourceType}-${r.id}`, runBdt);
      } else {
        runKwd += delta;
        map.set(`${r.sourceType}-${r.id}`, runKwd);
      }
    });
    return map;
  }, [filteredRows]);

  const statementScopeLabel = useMemo(() => {
    if (accountFilter === 'all') return lang === 'bn' ? 'সকল আর্থিক হেড (All Accounts)' : 'All Accounts';
    if (accountFilter === 'bd-bank') {
      if (selectedBankId !== 'all') {
        const b = data.banks.find((x) => x.id === selectedBankId);
        return b ? `${b.name}${b.accountNumber ? ` (${b.accountNumber})` : ''}` : 'BD Banking';
      }
      return lang === 'bn' ? 'বাংলাদেশ ব্যাংকিং (সকল ব্যাংক)' : 'BD Banking (All Banks)';
    }
    const labels: Record<string, [string, string]> = {
      'boss-salary': ['শাকের ভাই এর বেতন ও খরচ', 'Shaker Bhai Salary & Expenses'],
      'kuwait-personal': ['কুয়েত পার্সোনাল দৈনন্দিন খরচ', 'Kuwait Living Expenses'],
      'kuwait-loan': ['ব্যক্তিগত পাওনা লোন (Receivable)', 'Personal Receivable Loans'],
      'kuwait-payable': ['ব্যক্তিগত দেনা লোন (Payable)', 'Personal Payable Loans'],
      'emdad-expense': ['ইমদাদ ভাই এর হিসাব', 'Emdad Bhai Expenses'],
      'kuwait-extra-income': ['কুয়েত অতিরিক্ত আয়', 'Kuwait Extra Income'],
      'savings-portfolio': ['ডিপিএস ও ইন্সুরেন্স সঞ্চয়', 'DPS & Insurance Portfolio'],
    };
    const pair = labels[accountFilter];
    return pair ? (lang === 'bn' ? pair[0] : pair[1]) : accountFilter;
  }, [accountFilter, selectedBankId, data.banks, lang]);

  // Category Breakdown
  const categoryBreakdown = useMemo(() => {
    const map: Record<string, { nameBn: string; nameEn: string; total: number; currency: 'BDT' | 'KWD'; type: string; count: number }> = {};

    filteredRows.forEach((row) => {
      if (row.type === 'transfer') return;
      const key = `${row.currency}-${row.type}-${row.categoryNameBn}`;
      if (!map[key]) {
        map[key] = {
          nameBn: row.categoryNameBn,
          nameEn: row.categoryNameEn,
          total: 0,
          currency: row.currency,
          type: row.type,
          count: 0,
        };
      }
      map[key].total += row.amount;
      map[key].count += 1;
    });

    return Object.values(map).sort((a, b) => b.total - a.total);
  }, [filteredRows]);

  // Active filters count
  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (accountFilter !== 'all') count++;
    if (selectedBankId !== 'all') count++;
    if (borrowerFilter !== 'all') count++;
    if (categoryFilter !== 'all') count++;
    if (typeFilter !== 'all') count++;
    if (statusFilter !== 'all') count++;
    if (searchQuery.trim()) count++;
    if (datePreset !== 'all') count++;
    return count;
  }, [accountFilter, selectedBankId, borrowerFilter, categoryFilter, typeFilter, statusFilter, searchQuery, datePreset]);

  // Format numbers specifically for the accounting Sub Ledger style
  const formatSubLedgerNumber = (num: number, curr: 'BDT' | 'KWD', isCredit: boolean = false): string => {
    const decimals = curr === 'KWD' ? 3 : 2;
    if (num === 0) return decimals === 3 ? '0.000' : '0.00';
    const absVal = Math.abs(num);
    const formatted = absVal.toLocaleString('en-US', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
    if (isCredit) {
      return `(${formatted})`;
    }
    return formatted;
  };

  // Sub Ledger Dataset (Specifically for boss-salary and bd-bank)
  const subLedgerData = useMemo(() => {
    if (!isSubLedgerEligible) return null;

    const curr: 'BDT' | 'KWD' = accountFilter === 'boss-salary' ? 'KWD' : 'BDT';

    // 1. Account Banner Title (Clean Account Head name without CASH prefix or CASH IN HAND)
    let accountBannerTitle = '';
    if (accountFilter === 'boss-salary') {
      accountBannerTitle =
        lang === 'bn'
          ? 'শাকের ভাই এর বেতন হিসাব'
          : 'Shaker Bhai Salary & Expense';
    } else if (accountFilter === 'bd-bank') {
      if (selectedBankId !== 'all') {
        const b = data.banks.find((x) => x.id === selectedBankId);
        const accNo = b?.accountNumber ? ` (${b.accountNumber})` : '';
        accountBannerTitle = `${b?.name || 'Bank'}${accNo}`;
      } else {
        accountBannerTitle =
          lang === 'bn'
            ? 'বাংলাদেশের ব্যাংকের হিসাব বিবরনী'
            : 'Bangladesh Bank Accounts';
      }
    }

    // 2. Opening Balance (transactions prior to startDate)
    let openingBal = 0;

    if (accountFilter === 'boss-salary') {
      const priorDeposits = data.bossDeposits
        .filter((d) => (startDate ? d.depositDate < startDate : false))
        .reduce((sum, d) => sum + Number(d.amount || 0), 0);

      const priorTx = data.transactions.filter(
        (t) =>
          t.section === 'boss-salary' &&
          (startDate ? t.date < startDate : false) &&
          !(
            (t.bossEntryKind === 'loan_given' || t.bossEntryKind === 'loan_return') &&
            t.bossLoanSource === 'bank_card'
          )
      );
      const priorLoanReturns = priorTx
        .filter((t) => t.type === 'income')
        .reduce((sum, t) => sum + Number(t.amount || 0), 0);
      const priorOutflows = priorTx
        .filter((t) => t.type !== 'income')
        .reduce((sum, t) => sum + Number(t.amount || 0), 0);

      openingBal = priorDeposits + priorLoanReturns - priorOutflows;
    } else if (accountFilter === 'bd-bank') {
      let baseOpening = 0;
      if (selectedBankId !== 'all') {
        const b = data.banks.find((x) => x.id === selectedBankId);
        baseOpening = Number(b?.openingBalance || 0);
      } else {
        baseOpening = data.banks.reduce((sum, b) => sum + Number(b.openingBalance || 0), 0);
      }

      let priorInflows = 0;
      let priorOutflows = 0;

      data.transactions.forEach((tx) => {
        if (tx.section !== 'bd-bank') return;
        if (startDate && tx.date >= startDate) return;

        const amt = Number(tx.amount || 0);

        if (selectedBankId !== 'all') {
          if (tx.type === 'income' && tx.bankId === selectedBankId) {
            priorInflows += amt;
          } else if (tx.type === 'expense' && tx.bankId === selectedBankId) {
            priorOutflows += amt;
          } else if (tx.type === 'transfer') {
            if (tx.toBankId === selectedBankId) priorInflows += amt;
            if (tx.fromBankId === selectedBankId) priorOutflows += amt;
          }
        } else {
          if (tx.type === 'income') {
            priorInflows += amt;
          } else if (tx.type === 'expense') {
            priorOutflows += amt;
          } else if (tx.type === 'transfer') {
            const isFromBd = data.banks.some((b) => b.id === tx.fromBankId);
            const isToBd = data.banks.some((b) => b.id === tx.toBankId);
            if (isFromBd && !isToBd) {
              priorOutflows += amt;
            } else if (!isFromBd && isToBd) {
              priorInflows += amt;
            }
          }
        }
      });

      (data.bdReceivableTransactions || []).forEach((tx) => {
        if (startDate && tx.date >= startDate) return;
        const amt = Number(tx.amount || 0);
        if (selectedBankId !== 'all') {
          if (tx.bankId !== selectedBankId) return;
        } else {
          if (!data.banks.some((b) => b.id === tx.bankId)) return;
        }
        if (tx.type === 'collect') priorInflows += amt;
        else priorOutflows += amt;
      });

      openingBal = baseOpening + priorInflows - priorOutflows;
    }

    // 3. Period Items (within date range)
    interface RawSubItem {
      id: string;
      sourceType: 'transaction' | 'boss-deposit' | 'bd-receivable';
      date: string;
      voucher: string;
      account: string;
      debit: number;
      credit: number;
      remarks: string;
      originalRow?: AuditReportRow;
    }

    const rawItems: RawSubItem[] = [];

    if (accountFilter === 'boss-salary') {
      // Inflow: Salary deposits
      data.bossDeposits.forEach((dep) => {
        if (startDate && dep.depositDate < startDate) return;
        if (endDate && dep.depositDate > endDate) return;

        const amt = Number(dep.amount || 0);
        const vch = dep.receiptNumber
          ? `Rct : ${dep.receiptNumber}`
          : `Rct : ${dep.id.slice(-4)}`;
        const acc = lang === 'bn' ? 'মাসিক বেতন প্রাপ্তি' : 'Monthly Salary Deposit';
        const origRow = unifiedData.find((u) => u.id === dep.id);

        rawItems.push({
          id: dep.id,
          sourceType: 'boss-deposit',
          date: dep.depositDate,
          voucher: vch,
          account: acc,
          debit: amt,
          credit: 0,
          remarks: dep.note || (lang === 'bn' ? 'বেতন জমা' : 'Monthly Salary Deposit'),
          originalRow: origRow,
        });
      });

      // Outflows (Expenses & Loans Given) and Inflows (Loan Returns)
      data.transactions.forEach((tx) => {
        if (tx.section !== 'boss-salary') return;
        if (
          (tx.bossEntryKind === 'loan_given' || tx.bossEntryKind === 'loan_return') &&
          tx.bossLoanSource === 'bank_card'
        ) {
          return;
        }
        if (startDate && tx.date < startDate) return;
        if (endDate && tx.date > endDate) return;

        if (categoryFilter !== 'all') {
          const cat = data.categories.find((c) => c.id === categoryFilter);
          if (cat && tx.categoryNameBn !== cat.nameBn && tx.categoryNameEn !== cat.nameEn) {
            return;
          }
        }

        if (typeFilter !== 'all' && tx.type !== typeFilter) return;
        if (statusFilter !== 'all' && tx.paymentStatus !== statusFilter) return;

        const amt = Number(tx.amount || 0);
        const isInflow = tx.type === 'income';
        const vch = tx.voucherNo
          ? `${isInflow ? 'Rct' : 'Pmt'} : ${tx.voucherNo}`
          : `${isInflow ? 'Rct' : 'Pmt'} : ${tx.id.slice(-4)}`;
        const baseAcc =
          (lang === 'bn' ? tx.categoryNameBn : (tx.categoryNameEn || tx.categoryNameBn)) ||
          (isInflow ? (lang === 'bn' ? 'লোন ফেরত' : 'Loan Returned') : (lang === 'bn' ? 'খরচ' : 'Expense'));
        const acc = tx.borrowerName ? `${baseAcc} (${tx.borrowerName})` : baseAcc;
        const origRow = unifiedData.find((u) => u.id === tx.id);

        rawItems.push({
          id: tx.id,
          sourceType: 'transaction',
          date: tx.date,
          voucher: vch,
          account: acc,
          debit: isInflow ? amt : 0,
          credit: isInflow ? 0 : amt,
          remarks: tx.note || '',
          originalRow: origRow,
        });
      });
    } else if (accountFilter === 'bd-bank') {
      data.transactions.forEach((tx) => {
        if (tx.section !== 'bd-bank') return;
        if (startDate && tx.date < startDate) return;
        if (endDate && tx.date > endDate) return;

        if (selectedBankId !== 'all') {
          const matchBank =
            tx.bankId === selectedBankId ||
            tx.fromBankId === selectedBankId ||
            tx.toBankId === selectedBankId;
          if (!matchBank) return;
        }

        if (categoryFilter !== 'all') {
          const cat = data.categories.find((c) => c.id === categoryFilter);
          if (cat && tx.categoryNameBn !== cat.nameBn && tx.categoryNameEn !== cat.nameEn) {
            return;
          }
        }

        if (typeFilter !== 'all' && tx.type !== typeFilter) return;
        if (statusFilter !== 'all' && tx.paymentStatus !== statusFilter) return;

        const amt = Number(tx.amount || 0);
        const origRow = unifiedData.find((u) => u.id === tx.id);
        const acc =
          (lang === 'bn' ? tx.categoryNameBn : (tx.categoryNameEn || tx.categoryNameBn)) ||
          'Bank Transaction';

        if (selectedBankId !== 'all') {
          if (tx.type === 'income' && tx.bankId === selectedBankId) {
            rawItems.push({
              id: tx.id,
              sourceType: 'transaction',
              date: tx.date,
              voucher: tx.voucherNo ? `Rct : ${tx.voucherNo}` : `Rct : ${tx.id.slice(-4)}`,
              account: acc,
              debit: amt,
              credit: 0,
              remarks: tx.note || '',
              originalRow: origRow,
            });
          } else if (tx.type === 'expense' && tx.bankId === selectedBankId) {
            rawItems.push({
              id: tx.id,
              sourceType: 'transaction',
              date: tx.date,
              voucher: tx.voucherNo ? `Pmt : ${tx.voucherNo}` : `Pmt : ${tx.id.slice(-4)}`,
              account: acc,
              debit: 0,
              credit: amt,
              remarks: tx.note || '',
              originalRow: origRow,
            });
          } else if (tx.type === 'transfer') {
            if (tx.toBankId === selectedBankId) {
              rawItems.push({
                id: `${tx.id}-in`,
                sourceType: 'transaction',
                date: tx.date,
                voucher: tx.voucherNo ? `Rct : ${tx.voucherNo}` : `Rct : ${tx.id.slice(-4)}`,
                account: `${acc} (Transfer In)`,
                debit: amt,
                credit: 0,
                remarks: tx.note || '',
                originalRow: origRow,
              });
            }
            if (tx.fromBankId === selectedBankId) {
              rawItems.push({
                id: `${tx.id}-out`,
                sourceType: 'transaction',
                date: tx.date,
                voucher: tx.voucherNo ? `Pmt : ${tx.voucherNo}` : `Pmt : ${tx.id.slice(-4)}`,
                account: `${acc} (Transfer Out)`,
                debit: 0,
                credit: amt,
                remarks: tx.note || '',
                originalRow: origRow,
              });
            }
          }
        } else {
          // All BD banks combined
          if (tx.type === 'income') {
            rawItems.push({
              id: tx.id,
              sourceType: 'transaction',
              date: tx.date,
              voucher: tx.voucherNo ? `Rct : ${tx.voucherNo}` : `Rct : ${tx.id.slice(-4)}`,
              account: acc,
              debit: amt,
              credit: 0,
              remarks: tx.note || '',
              originalRow: origRow,
            });
          } else if (tx.type === 'expense') {
            rawItems.push({
              id: tx.id,
              sourceType: 'transaction',
              date: tx.date,
              voucher: tx.voucherNo ? `Pmt : ${tx.voucherNo}` : `Pmt : ${tx.id.slice(-4)}`,
              account: acc,
              debit: 0,
              credit: amt,
              remarks: tx.note || '',
              originalRow: origRow,
            });
          } else if (tx.type === 'transfer') {
            const isFromBd = data.banks.some((b) => b.id === tx.fromBankId);
            const isToBd = data.banks.some((b) => b.id === tx.toBankId);
            if (isFromBd && !isToBd) {
              rawItems.push({
                id: tx.id,
                sourceType: 'transaction',
                date: tx.date,
                voucher: tx.voucherNo ? `Pmt : ${tx.voucherNo}` : `Pmt : ${tx.id.slice(-4)}`,
                account: `${acc} (DPS/Savings Transfer)`,
                debit: 0,
                credit: amt,
                remarks: tx.note || '',
                originalRow: origRow,
              });
            } else if (!isFromBd && isToBd) {
              rawItems.push({
                id: tx.id,
                sourceType: 'transaction',
                date: tx.date,
                voucher: tx.voucherNo ? `Rct : ${tx.voucherNo}` : `Rct : ${tx.id.slice(-4)}`,
                account: `${acc} (Transfer In)`,
                debit: amt,
                credit: 0,
                remarks: tx.note || '',
                originalRow: origRow,
              });
            }
          }
        }
      });

      // BD Bank Receivable Loan transactions (lend = outflow/credit, collect = inflow/debit)
      (data.bdReceivableTransactions || []).forEach((tx) => {
        if (startDate && tx.date < startDate) return;
        if (endDate && tx.date > endDate) return;
        if (selectedBankId !== 'all' && tx.bankId !== selectedBankId) return;
        if (categoryFilter !== 'all') return;
        if (statusFilter !== 'all') return;

        const mappedType = tx.type === 'collect' ? 'income' : 'expense';
        if (typeFilter !== 'all' && mappedType !== typeFilter) return;

        const amt = Number(tx.amount || 0);
        const origRow = unifiedData.find((u) => u.sourceType === 'bd-receivable' && u.id === tx.id);
        const bankLabel = data.banks.find((b) => b.id === tx.bankId)?.name;
        const accLabel =
          tx.type === 'lend'
            ? lang === 'bn'
              ? `লোন প্রদান (-): ${tx.borrowerName}`
              : `Bank Loan Given: ${tx.borrowerName}`
            : lang === 'bn'
            ? `লোন ফেরত (+): ${tx.borrowerName}`
            : `Bank Loan Returned: ${tx.borrowerName}`;

        rawItems.push({
          id: tx.id,
          sourceType: 'bd-receivable',
          date: tx.date,
          voucher: tx.voucherNo
            ? `${tx.type === 'collect' ? 'Rct' : 'Pmt'} : ${tx.voucherNo}`
            : `${tx.type === 'collect' ? 'Rct' : 'Pmt'} : ${tx.id.slice(-4)}`,
          account: selectedBankId === 'all' && bankLabel ? `${accLabel} (${bankLabel})` : accLabel,
          debit: tx.type === 'collect' ? amt : 0,
          credit: tx.type === 'lend' ? amt : 0,
          remarks: tx.note || '',
          originalRow: origRow,
        });
      });
    }

    // 4. Search Filter
    let filteredItems = rawItems;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      filteredItems = rawItems.filter((item) => {
        return (
          item.account.toLowerCase().includes(q) ||
          item.remarks.toLowerCase().includes(q) ||
          item.voucher.toLowerCase().includes(q) ||
          item.date.includes(q)
        );
      });
    }

    // 5. Sort chronologically ascending for proper running balance calculation
    filteredItems.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    // 6. Build progressive running balance
    let runningBalance = openingBal;
    const finalRows = filteredItems.map((item, idx) => {
      runningBalance = runningBalance + item.debit - item.credit;
      const dParts = item.date.split('-');
      const formattedDate =
        dParts.length === 3 ? `${dParts[2]}/${dParts[1]}/${dParts[0]}` : item.date;

      return {
        ...item,
        sl: idx + 3, // In Image 2: SL 1 is Account Banner, SL 2 is Opening Balance, SL 3+ are Transactions!
        formattedDate,
        balance: runningBalance,
      };
    });

    const totalDebit = filteredItems.reduce((acc, r) => acc + r.debit, 0);
    const totalCredit = filteredItems.reduce((acc, r) => acc + r.credit, 0);

    return {
      currency: curr,
      accountBannerTitle,
      openingBal,
      rows: finalRows,
      totalPeriodDebit: totalDebit,
      totalPeriodCredit: totalCredit,
      closingBalance: runningBalance,
    };
  }, [
    isSubLedgerEligible,
    accountFilter,
    selectedBankId,
    startDate,
    endDate,
    categoryFilter,
    typeFilter,
    statusFilter,
    searchQuery,
    data.banks,
    data.bossDeposits,
    data.transactions,
    data.bdReceivableTransactions,
    data.categories,
    lang,
    unifiedData,
  ]);

  // Pagination calculation
  const totalPages = Math.ceil(filteredRows.length / pageSize) || 1;
  const paginatedRows = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredRows.slice(start, start + pageSize);
  }, [filteredRows, currentPage, pageSize]);

  const handleExportFullCSV = () => {
    const accountHolder = themePrefs?.userName?.trim() || (lang === 'bn' ? 'ব্যক্তিগত হিসাব' : 'Account Holder');
    const orgTitle = themePrefs?.profileTitle?.trim() || pageSettings.companyName || 'Hisab Kitab';
    const periodText =
      startDate && endDate
        ? `${startDate} to ${endDate}`
        : lang === 'bn'
        ? 'সকল সময় (All Time)'
        : 'All Time';
    const generatedAt = `${new Date().toLocaleDateString('en-GB')} ${new Date().toLocaleTimeString('en-GB')}`;

    // If Sub Ledger is active, export bank-statement formatted Sub Ledger CSV with metadata header
    if (isSubLedgerEligible && subLedgerData) {
      const metaRows: (string | number)[][] = [
        ['STATEMENT OF ACCOUNT — SUB LEDGER EXPORT'],
        ['Account Holder', accountHolder, 'Organization / Profile', orgTitle],
        ['Account / Scope', subLedgerData.accountBannerTitle, 'Statement Period', periodText],
        ['Currency', subLedgerData.currency, 'Generated On', generatedAt],
        [],
      ];

      const headers = [
        '#',
        'Date',
        'Voucher / Ref',
        'Account',
        `Debit / Inflow (${subLedgerData.currency})`,
        `Credit / Outflow (${subLedgerData.currency})`,
        `Running Balance (${subLedgerData.currency})`,
        'Remarks',
      ];

      const csvRows = [
        ['1', '', '', subLedgerData.accountBannerTitle, '', '', '', ''],
        [
          '2',
          '',
          '',
          'Opening Balance',
          formatSubLedgerNumber(subLedgerData.openingBal, subLedgerData.currency, false),
          subLedgerData.currency === 'KWD' ? '0.000' : '0.00',
          formatSubLedgerNumber(subLedgerData.openingBal, subLedgerData.currency, false),
          '',
        ],
        ...subLedgerData.rows.map((r) => [
          r.sl,
          r.formattedDate,
          r.voucher,
          r.account,
          r.debit > 0
            ? formatSubLedgerNumber(r.debit, subLedgerData.currency, false)
            : subLedgerData.currency === 'KWD' ? '0.000' : '0.00',
          r.credit > 0
            ? formatSubLedgerNumber(r.credit, subLedgerData.currency, true)
            : subLedgerData.currency === 'KWD' ? '0.000' : '0.00',
          formatSubLedgerNumber(r.balance, subLedgerData.currency, false),
          r.remarks,
        ]),
        [
          'TOTAL',
          '',
          '',
          'Closing Balance',
          formatSubLedgerNumber(
            subLedgerData.openingBal + subLedgerData.totalPeriodDebit,
            subLedgerData.currency,
            false
          ),
          formatSubLedgerNumber(subLedgerData.totalPeriodCredit, subLedgerData.currency, true),
          formatSubLedgerNumber(subLedgerData.closingBalance, subLedgerData.currency, false),
          `${subLedgerData.rows.length} entries`,
        ],
      ];

      const filename = `Statement-${accountFilter}-${startDate || 'all'}-to-${endDate || 'now'}`;
      exportToCSV(filename, [...metaRows, headers, ...csvRows]);
      return;
    }

    const metaRows: (string | number)[][] = [
      ['FINANCIAL LEDGER & AUDIT STATEMENT'],
      ['Account Holder', accountHolder, 'Organization / Profile', orgTitle],
      ['Account Scope', statementScopeLabel, 'Statement Period', periodText],
      ['Total Records', filteredRows.length, 'Generated On', generatedAt],
      [],
    ];

    const headers = [
      'SL',
      lang === 'bn' ? 'তারিখ' : 'Date',
      lang === 'bn' ? 'ভাউচার / রেফ' : 'Voucher / Ref',
      lang === 'bn' ? 'অ্যাকাউন্ট / হেড' : 'Account/Head',
      lang === 'bn' ? 'ব্যাংক / ব্যক্তি' : 'Bank/Person',
      lang === 'bn' ? 'খাত / ক্যাটাগরি' : 'Category',
      lang === 'bn' ? 'ধরণ' : 'Type',
      lang === 'bn' ? 'মুদ্রা' : 'Currency',
      lang === 'bn' ? 'জমা / আয় (+)' : 'Credit / Inflow',
      lang === 'bn' ? 'খরচ / ব্যয় (-)' : 'Debit / Outflow',
      lang === 'bn' ? 'রানিং ব্যালেন্স' : 'Running Balance',
      lang === 'bn' ? 'অবস্থা' : 'Status',
      lang === 'bn' ? 'নোট / বিবরণ' : 'Note/Details',
    ];

    const rows = filteredRows.map((r, idx) => {
      const dec = r.currency === 'KWD' ? 3 : 2;
      const inflow = r.type === 'income' ? r.amount.toFixed(dec) : (0).toFixed(dec);
      const outflow = r.type === 'expense' || r.type === 'loan' ? r.amount.toFixed(dec) : (0).toFixed(dec);
      const runBal = stdRunningBalMap.get(`${r.sourceType}-${r.id}`) ?? 0;

      return [
        idx + 1,
        r.date,
        r.voucherNo || `#${r.id.slice(-4)}`,
        lang === 'bn' ? r.sectionNameBn : r.sectionNameEn,
        r.bankName || r.borrowerName || '',
        lang === 'bn' ? r.categoryNameBn : r.categoryNameEn,
        r.type.toUpperCase(),
        r.currency,
        inflow,
        outflow,
        runBal.toFixed(dec),
        r.status ? (r.status === 'paid' ? 'Paid' : 'Unpaid') : '',
        r.note || '',
      ];
    });

    const summaryRows: (string | number)[][] = [
      [],
      ['SUMMARY TOTALS', '', '', '', '', '', '', 'Currency', 'Total Inflow (+)', 'Total Outflow (-)', 'Net Balance', '', ''],
    ];
    if (totals.bdtIncome > 0 || totals.bdtExpense > 0) {
      summaryRows.push([
        '',
        '',
        '',
        'BDT Total',
        '',
        '',
        '',
        'BDT',
        totals.bdtIncome.toFixed(2),
        totals.bdtExpense.toFixed(2),
        totals.bdtNet.toFixed(2),
        '',
        '',
      ]);
    }
    if (totals.kwdIncome > 0 || totals.kwdExpense > 0) {
      summaryRows.push([
        '',
        '',
        '',
        'KWD Total',
        '',
        '',
        '',
        'KWD',
        totals.kwdIncome.toFixed(3),
        totals.kwdExpense.toFixed(3),
        totals.kwdNet.toFixed(3),
        '',
        '',
      ]);
    }

    const filename = `Financial-Statement-${startDate || 'all'}-to-${endDate || 'now'}`;
    exportToCSV(filename, [...metaRows, headers, ...rows, ...summaryRows]);
  };

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('desc');
    }
  };

  // Head-specific summary calculations for cute executive cards
  const bossTotals = getBossSalaryTotals();
  const recTotals = useMemo(() => {
    if (borrowerFilter !== 'all') {
      const selectedBorrowerObj = availableBorrowers.find(
        (b) => b.id === borrowerFilter || b.name === borrowerFilter
      );
      const targetId = selectedBorrowerObj ? selectedBorrowerObj.id : borrowerFilter;
      const targetName = selectedBorrowerObj ? selectedBorrowerObj.name.toLowerCase() : '';

      // If borrower exists in registered borrowers, get accurate balance
      if (targetId && data.kuwaitReceivableBorrowers?.some((b) => b.id === targetId)) {
        const bal = getBorrowerBalance(targetId);
        return {
          borrowerName: selectedBorrowerObj?.name || 'Selected Borrower',
          totalLent: bal.totalLent,
          totalCollected: bal.totalCollected,
          totalRemaining: bal.remaining,
        };
      }

      // Fallback: calculate from all kuwait-loan rows for this borrower
      const matchedRows = unifiedData.filter(
        (r) =>
          r.section === 'kuwait-loan' &&
          ((r.borrowerId && (r.borrowerId === targetId || r.borrowerId === borrowerFilter)) ||
            (r.borrowerName && r.borrowerName.toLowerCase() === targetName))
      );
      const lent = matchedRows
        .filter((r) => r.type === 'loan')
        .reduce((sum, r) => sum + r.amount, 0);
      const collected = matchedRows
        .filter((r) => r.type === 'income')
        .reduce((sum, r) => sum + r.amount, 0);
      return {
        borrowerName: selectedBorrowerObj?.name || 'Selected Borrower',
        totalLent: lent,
        totalCollected: collected,
        totalRemaining: Math.max(0, lent - collected),
      };
    }

    const gen = getKuwaitReceivableTotals();
    return {
      borrowerName: '',
      totalLent: gen.totalLent,
      totalCollected: gen.totalCollected,
      totalRemaining: gen.totalRemaining,
    };
  }, [borrowerFilter, availableBorrowers, data.kuwaitReceivableBorrowers, getBorrowerBalance, getKuwaitReceivableTotals, unifiedData]);
  const payTotals = getKuwaitPayableTotals();
  const emdadTotals = getEmdadTotals();
  const kwtPersonalTotals = getKuwaitPersonalTotals();
  const kwtExtraTotals = getKuwaitExtraIncomeTotal();
  const totalBdBanksBal = getTotalBdBanksBalance();
  const totalDpsBal = getTotalDpsSavings();
  const totalInsBal = getTotalInsuranceSavings();

  const getHeadBadgeConfig = (section: string) => {
    switch (section) {
      case 'bd-bank':
        return {
          bg: 'bg-emerald-50 dark:bg-emerald-950/50',
          text: 'text-emerald-800 dark:text-emerald-300',
          border: 'border-emerald-200 dark:border-emerald-800/70',
          icon: Landmark,
        };
      case 'boss-salary':
        return {
          bg: 'bg-amber-50 dark:bg-amber-950/50',
          text: 'text-amber-900 dark:text-amber-300',
          border: 'border-amber-200 dark:border-amber-800/70',
          icon: Briefcase,
        };
      case 'kuwait-personal':
        return {
          bg: 'bg-rose-50 dark:bg-rose-950/50',
          text: 'text-rose-800 dark:text-rose-300',
          border: 'border-rose-200 dark:border-rose-800/70',
          icon: Wallet,
        };
      case 'kuwait-loan':
        return {
          bg: 'bg-blue-50 dark:bg-blue-950/50',
          text: 'text-blue-800 dark:text-blue-300',
          border: 'border-blue-200 dark:border-blue-800/70',
          icon: HandCoins,
        };
      case 'kuwait-payable':
        return {
          bg: 'bg-purple-50 dark:bg-purple-950/50',
          text: 'text-purple-800 dark:text-purple-300',
          border: 'border-purple-200 dark:border-purple-800/70',
          icon: CreditCard,
        };
      case 'emdad-expense':
        return {
          bg: 'bg-orange-50 dark:bg-orange-950/50',
          text: 'text-orange-900 dark:text-orange-300',
          border: 'border-orange-200 dark:border-orange-800/70',
          icon: UserCheck,
        };
      case 'kuwait-extra-income':
        return {
          bg: 'bg-cyan-50 dark:bg-cyan-950/50',
          text: 'text-cyan-900 dark:text-cyan-300',
          border: 'border-cyan-200 dark:border-cyan-800/70',
          icon: TrendingUp,
        };
      case 'savings-portfolio':
        return {
          bg: 'bg-violet-50 dark:bg-violet-950/50',
          text: 'text-violet-900 dark:text-violet-300',
          border: 'border-violet-200 dark:border-violet-800/70',
          icon: PiggyBank,
        };
      default:
        return {
          bg: 'bg-slate-100 dark:bg-slate-800',
          text: 'text-slate-800 dark:text-slate-200',
          border: 'border-slate-200 dark:border-slate-700',
          icon: Layers,
        };
    }
  };

  const printMeasureRef = useRef<HTMLDivElement>(null);
  const [printPageChunks, setPrintPageChunks] = useState<Array<{ startIdx: number; endIdx: number; isFirst: boolean; isLast: boolean }>>([
    { startIdx: 0, endIdx: 0, isFirst: true, isLast: true },
  ]);

  const computePrintPages = useCallback(() => {
    const totalRowCount = isSubLedgerEligible && subLedgerData ? subLedgerData.rows.length : filteredRows.length;
    const container = printMeasureRef.current;

    if (!container) {
      setPrintPageChunks([{ startIdx: 0, endIdx: totalRowCount, isFirst: true, isLast: true }]);
      return;
    }

    const headerEl = container.querySelector('[data-pm="header"]') as HTMLElement | null;
    const footerEl = container.querySelector('[data-pm="footer"]') as HTMLElement | null;
    const summaryEl = container.querySelector('[data-pm="summary"]') as HTMLElement | null;
    const theadEl = container.querySelector('[data-pm="thead"]') as HTMLElement | null;
    const openingEl = container.querySelector('[data-pm="opening"]') as HTMLElement | null;
    const totalEl = container.querySelector('[data-pm="total"]') as HTMLElement | null;
    const sigEl = container.querySelector('[data-pm="signatures"]') as HTMLElement | null;
    const rowEls = Array.from(container.querySelectorAll('[data-pm="row"]')) as HTMLElement[];

    const PX_PER_MM = 96 / 25.4;
    const scaleFactor = Math.max(0.5, (pageSettings.scale || 100) / 100);
    const sheetPx = printGeometry.sheetHeightMm * PX_PER_MM;

    const headerH = headerEl ? headerEl.offsetHeight + 10 : 0;
    const footerH = footerEl ? footerEl.offsetHeight + 10 : 0;
    const summaryH = summaryEl ? summaryEl.offsetHeight + 8 : 0;
    const theadH = theadEl ? theadEl.offsetHeight : 36;
    const openingH = openingEl ? openingEl.offsetHeight : 0;
    const totalH = totalEl ? totalEl.offsetHeight : 36;
    const sigH = sigEl ? sigEl.offsetHeight + 8 : 90;

    // Available unzoomed body space per sheet between header and bottom-pinned footer
    const maxBodyPx = Math.max(180, (sheetPx - headerH - footerH - 18) / scaleFactor);

    if (totalRowCount === 0 || rowEls.length === 0) {
      setPrintPageChunks([{ startIdx: 0, endIdx: totalRowCount, isFirst: true, isLast: true }]);
      return;
    }

    const rowHeights = rowEls.map((el) => Math.max(18, el.offsetHeight));
    const chunks: Array<{ startIdx: number; endIdx: number; isFirst: boolean; isLast: boolean }> = [];

    let idx = 0;
    let pageNo = 0;

    while (idx < totalRowCount) {
      const overhead = theadH + (pageNo === 0 ? summaryH + openingH : 0) + 12;
      const cap = Math.max(70, maxBodyPx - overhead);
      const start = idx;
      let used = 0;

      while (idx < totalRowCount) {
        const rh = rowHeights[idx] ?? 28;
        if (idx > start && used + rh > cap) break;
        used += rh;
        idx++;
      }

      chunks.push({
        startIdx: start,
        endIdx: idx,
        isFirst: pageNo === 0,
        isLast: false,
      });
      pageNo++;
    }

    // Ensure Total row + Signature block fit cleanly above the footer on the last page
    const last = chunks[chunks.length - 1];
    const lastOverhead = theadH + (last.isFirst ? summaryH + openingH : 0) + 12;
    let lastRowsH = 0;
    for (let r = last.startIdx; r < last.endIdx; r++) {
      lastRowsH += rowHeights[r] ?? 28;
    }

    if (lastOverhead + lastRowsH + totalH + sigH <= maxBodyPx) {
      last.isLast = true;
    } else {
      // Spill onto a clean final page so signature area never collides with the footer
      if (last.endIdx - last.startIdx > 1) {
        const carryIdx = last.endIdx - 1;
        last.endIdx = carryIdx;
        chunks.push({
          startIdx: carryIdx,
          endIdx: totalRowCount,
          isFirst: false,
          isLast: true,
        });
      } else {
        chunks.push({
          startIdx: totalRowCount,
          endIdx: totalRowCount,
          isFirst: false,
          isLast: true,
        });
      }
    }

    setPrintPageChunks(chunks);
  }, [
    isSubLedgerEligible,
    subLedgerData,
    filteredRows.length,
    pageSettings.scale,
    pageSettings.fontSizePt,
    pageSettings.fontFamily,
    pageSettings.rowPadding,
    pageSettings.isBold,
    pageSettings.isItalic,
    pageSettings.showLetterhead,
    pageSettings.orientation,
    printGeometry.sheetHeightMm,
    printGeometry.printableWidthMm,
    dynamicColWidths,
    dynamicStdColWidths,
  ]);

  useLayoutEffect(() => {
    computePrintPages();
  }, [
    computePrintPages,
    filteredRows,
    subLedgerData,
    pageSettings,
    lang,
    totals,
  ]);

  useEffect(() => {
    let active = true;
    if (document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (active) computePrintPages();
      });
    }
    const handleBeforePrint = () => computePrintPages();
    window.addEventListener('beforeprint', handleBeforePrint);
    return () => {
      active = false;
      window.removeEventListener('beforeprint', handleBeforePrint);
    };
  }, [computePrintPages]);

  const HEAD_SCOPE_LIST = [
    {
      id: 'all' as AccountFilter,
      labelBn: 'সকল হেড (All)',
      labelEn: 'All Accounts',
      icon: Sparkles,
      iconColor: 'text-indigo-600 dark:text-indigo-400',
      activeGradient: 'from-slate-900 via-slate-850 to-indigo-950 text-white shadow-md shadow-slate-950/20 border-slate-700',
      count: unifiedData.length,
    },
    {
      id: 'bd-bank' as AccountFilter,
      labelBn: 'বাংলাদেশ ব্যাংকিং',
      labelEn: 'BD Banking',
      icon: Landmark,
      iconColor: 'text-emerald-600 dark:text-emerald-400',
      activeGradient: 'from-emerald-600 to-teal-800 text-white shadow-md shadow-emerald-700/25 border-emerald-600',
      count: unifiedData.filter((r) => r.section === 'bd-bank').length,
    },
    {
      id: 'boss-salary' as AccountFilter,
      labelBn: 'শাকের ভাই এর বেতন',
      labelEn: 'Shaker Bhai Salary',
      icon: Briefcase,
      iconColor: 'text-amber-600 dark:text-amber-400',
      activeGradient: 'from-amber-600 to-orange-700 text-white shadow-md shadow-amber-600/25 border-amber-600',
      count: unifiedData.filter((r) => r.section === 'boss-salary').length,
    },
    {
      id: 'kuwait-personal' as AccountFilter,
      labelBn: 'কুয়েত পার্সোনাল হিসাব',
      labelEn: 'Kuwait Daily Living',
      icon: Wallet,
      iconColor: 'text-rose-600 dark:text-rose-400',
      activeGradient: 'from-rose-600 to-pink-700 text-white shadow-md shadow-rose-600/25 border-rose-600',
      count: unifiedData.filter((r) => r.section === 'kuwait-personal').length,
    },
    {
      id: 'kuwait-loan' as AccountFilter,
      labelBn: 'ব্যক্তিগত পাওনা লোন',
      labelEn: 'Receivable Loan',
      icon: HandCoins,
      iconColor: 'text-blue-600 dark:text-blue-400',
      activeGradient: 'from-blue-600 to-indigo-700 text-white shadow-md shadow-blue-600/25 border-blue-600',
      count: unifiedData.filter((r) => r.section === 'kuwait-loan').length,
    },
    {
      id: 'kuwait-payable' as AccountFilter,
      labelBn: 'ব্যক্তিগত দেনা লোন',
      labelEn: 'Payable Loan',
      icon: CreditCard,
      iconColor: 'text-purple-600 dark:text-purple-400',
      activeGradient: 'from-purple-600 to-violet-800 text-white shadow-md shadow-purple-600/25 border-purple-600',
      count: unifiedData.filter((r) => r.section === 'kuwait-payable').length,
    },
    {
      id: 'emdad-expense' as AccountFilter,
      labelBn: 'ইমদাদ ভাই এর হিসাব',
      labelEn: 'Emdad Bhai',
      icon: UserCheck,
      iconColor: 'text-orange-600 dark:text-orange-400',
      activeGradient: 'from-orange-600 to-amber-700 text-white shadow-md shadow-orange-600/25 border-orange-600',
      count: unifiedData.filter((r) => r.section === 'emdad-expense').length,
    },
    {
      id: 'kuwait-extra-income' as AccountFilter,
      labelBn: 'কুয়েত অতিরিক্ত আয়',
      labelEn: 'Extra Income',
      icon: TrendingUp,
      iconColor: 'text-teal-600 dark:text-teal-400',
      activeGradient: 'from-teal-600 to-cyan-700 text-white shadow-md shadow-teal-600/25 border-teal-600',
      count: unifiedData.filter((r) => r.section === 'kuwait-extra-income').length,
    },
    {
      id: 'savings-portfolio' as AccountFilter,
      labelBn: 'ডিপিএস ও ইন্সুরেন্স',
      labelEn: 'DPS & Insurance',
      icon: PiggyBank,
      iconColor: 'text-violet-600 dark:text-violet-400',
      activeGradient: 'from-violet-600 to-purple-800 text-white shadow-md shadow-violet-600/25 border-violet-600',
      count: (data.savingsAccounts || []).length,
    },
  ];

  return (
    <div className="space-y-6">
      {/* 1. Header Toolbar */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 sm:p-6 border border-slate-200/90 dark:border-slate-800 shadow-xs no-print transition-colors">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
              {lang === 'bn' ? 'আর্থিক রিপোর্ট ও অডিট অ্যানালিটিক্স' : 'Financial Reports & Audit Analytics'}
            </h1>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mt-1">
              <span>
                {startDate && endDate
                  ? `${formatDate(startDate, lang)} — ${formatDate(endDate, lang)}`
                  : lang === 'bn' ? 'সম্পূর্ণ সময়কাল' : 'All Time'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-slate-700 dark:text-slate-200 font-mono tabular-nums">
                {filteredRows.length} {lang === 'bn' ? 'টি লেনদেন খতিয়ান' : 'ledger records'}
              </span>
              {activeFiltersCount > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-indigo-600 dark:text-indigo-400 font-medium">
                    {activeFiltersCount} {lang === 'bn' ? 'টি ফিল্টার সক্রিয়' : 'filters active'}
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Quick Actions */}
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setIsLogoModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl transition-all duration-150 shadow-2xs cursor-pointer border bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 hover:text-indigo-700 dark:hover:text-indigo-300"
              title={lang === 'bn' ? 'রিপোর্টের লোগো ও ব্র্যান্ডিং পরিবর্তন করুন' : 'Change Report Logo & Branding'}
            >
              <Camera className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
              <span>{lang === 'bn' ? 'লোগো পরিবর্তন' : 'Change Logo'}</span>
            </button>

            <button
              type="button"
              onClick={() => setIsPageSettingsOpen((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl transition-all duration-150 shadow-2xs cursor-pointer border ${
                isPageSettingsOpen
                  ? 'bg-indigo-600 text-white border-indigo-700 shadow-sm'
                  : 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
              }`}
              title={lang === 'bn' ? 'পেইজের মার্জিন, স্কেল ও কলামের মাপ কাস্টমাইজ করুন' : 'Page Dimensions & Margins Setup'}
            >
              <SlidersHorizontal className={`w-3.5 h-3.5 ${isPageSettingsOpen ? 'text-white' : 'text-indigo-600 dark:text-indigo-400'}`} />
              <span>{lang === 'bn' ? 'পেইজের মাপ ও মার্জিন' : 'Page Margins'}</span>
            </button>

            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-slate-900 dark:bg-indigo-600 hover:bg-slate-800 dark:hover:bg-indigo-500 rounded-xl transition-all duration-150 shadow-xs cursor-pointer"
              title={lang === 'bn' ? 'সরাসরি প্রিন্ট বা PDF সেভ করুন' : 'Print or Save as PDF'}
            >
              <Printer className="w-3.5 h-3.5 text-white" />
              <span>{lang === 'bn' ? 'প্রিন্ট / PDF' : 'Print / Save PDF'}</span>
            </button>

            <button
              onClick={handleExportFullCSV}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 rounded-xl transition-all duration-150 shadow-2xs cursor-pointer"
              title={lang === 'bn' ? 'এক ক্লিকে এক্সেল (.csv) স্টেটমেন্ট ডাউনলোড করুন' : '1-Click Excel (.csv) Statement Export'}
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>{lang === 'bn' ? 'এক্সেল (.csv) ডাউনলোড' : 'Export Excel (.csv)'}</span>
            </button>

            {activeFiltersCount > 0 && (
              <button
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 dark:hover:bg-rose-900/60 border border-rose-200 dark:border-rose-800 rounded-xl transition-all duration-150 cursor-pointer"
                title={lang === 'bn' ? 'সকল ফিল্টার রিসেট' : 'Reset filters'}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{lang === 'bn' ? 'রিসেট' : 'Reset'}</span>
              </button>
            )}
          </div>
        </div>

        {/* View Mode Segmented Controls */}
        <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/90 rounded-xl flex-wrap">
            <button
              onClick={() => setActiveTab('all')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                activeTab === 'all'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {lang === 'bn' ? 'সব রিপোর্ট ও খতিয়ান' : 'All Ledger Records'}
            </button>
            <button
              onClick={() => setActiveTab('overview')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                activeTab === 'overview'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {lang === 'bn' ? 'সার্বিক বিশ্লেষণ (Analytics)' : 'Visual Analytics'}
            </button>
            <button
              onClick={() => setActiveTab('unpaid')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'unpaid'
                  ? 'bg-white dark:bg-slate-900 text-amber-900 dark:text-amber-300 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Clock className="w-3 h-3 text-amber-600 dark:text-amber-400" />
              <span>{lang === 'bn' ? 'বকেয়া ও লোন পর্যবেক্ষণ' : 'Unpaid & Loans'}</span>
              {totals.pendingBillsCount > 0 && (
                <span className="font-mono text-[10px] bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 px-1.5 rounded-full font-bold">
                  {totals.pendingBillsCount}
                </span>
              )}
            </button>
          </div>

          {/* Search Bar */}
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              placeholder={lang === 'bn' ? 'খাত, নোট, ভাউচার দিয়ে খুঁজুন...' : 'Search records...'}
              className="w-full pl-8 pr-7 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-hidden focus:ring-2 focus:ring-slate-900/10 dark:focus:ring-indigo-500/30 focus:border-slate-400 dark:focus:border-indigo-500 font-medium"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 2. Interactive Page Settings & Margins Studio Panel */}
      {(() => {
        const activeHeadObj = HEAD_SCOPE_LIST.find((h) => h.id === accountFilter);
        const activeHeadLabel = activeHeadObj
          ? lang === 'bn'
            ? activeHeadObj.labelBn
            : activeHeadObj.labelEn
          : accountFilter;
        const customizedHeadMetas: HeadScopeMeta[] = savedCustomHeads
          .map((id): HeadScopeMeta | null => {
            const found = HEAD_SCOPE_LIST.find((h) => h.id === id);
            if (!found) return null;
            return {
              id: found.id,
              label: lang === 'bn' ? found.labelBn : found.labelEn,
            };
          })
          .filter((item): item is HeadScopeMeta => item !== null);

        return (
          <ReportPageSettingsPanel
            settings={pageSettings}
            onChange={handleUpdatePageSettings}
            onReset={handleResetPageSettings}
            onSave={() => {
              savePageSettingsForHead(accountFilter, pageSettings);
              setSavedCustomHeads(getCustomizedHeadIds());
            }}
            isOpen={isPageSettingsOpen}
            onToggle={() => setIsPageSettingsOpen((prev) => !prev)}
            isLivePreview={isLivePaperPreview}
            onToggleLivePreview={() => setIsLivePaperPreview((prev) => !prev)}
            onPrint={() => window.print()}
            lang={lang}
            onOpenLogoModal={() => setIsLogoModalOpen(true)}
            activeHeadId={accountFilter}
            activeHeadLabel={activeHeadLabel}
            hasCustomHeadSettings={savedCustomHeads.includes(accountFilter)}
            customizedHeads={customizedHeadMetas}
            onCopyFromHead={handleCopySettingsFromHead}
            pageCount={printPageChunks.length}
            recordCount={isSubLedgerEligible && subLedgerData ? subLedgerData.rows.length : filteredRows.length}
          />
        );
      })()}

      {/* Live Paper Preview Canvas (1:1 identical geometry & typography to PDF output) */}
      {isLivePaperPreview && (
        <div className="bg-slate-900/95 p-4 sm:p-6 rounded-2xl border border-slate-700 text-white shadow-2xl space-y-4 no-print animate-fade-in">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800">
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="px-2.5 py-1 rounded-lg bg-amber-400/20 text-amber-300 font-bold text-xs flex items-center gap-1.5 border border-amber-400/30">
                <span>📄</span>
                <span>{lang === 'bn' ? 'লাইভ পেজ প্রিভিউ (1:1 PDF মাপ)' : 'Live Paper Preview (1:1 PDF Match)'}</span>
              </span>
              <span className="text-xs text-slate-300">
                {lang === 'bn'
                  ? `A4 ${pageSettings.orientation === 'portrait' ? 'লম্বালম্বি' : 'আড়াআড়ি'} · মার্জিন ${printGeometry.marginTopMm}/${printGeometry.marginBottomMm}/${printGeometry.marginLeftMm}/${printGeometry.marginRightMm}mm · ${pageSettings.fontSizePt}pt · মোট ${printPageChunks.length} পাতা`
                  : `A4 ${pageSettings.orientation} · Margins ${printGeometry.marginTopMm}/${printGeometry.marginBottomMm}/${printGeometry.marginLeftMm}/${printGeometry.marginRightMm}mm · ${pageSettings.fontSizePt}pt · ${printPageChunks.length} pages`}
              </span>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {/* Preview Screen Viewer Scale */}
              <div className="inline-flex items-center rounded-lg bg-slate-800 p-0.5 border border-slate-700">
                {[65, 80, 100].map((vz) => (
                  <button
                    key={vz}
                    type="button"
                    onClick={() => setPreviewViewerZoom(vz)}
                    className={`px-2 py-1 text-[11px] font-mono font-bold rounded-md cursor-pointer transition-colors ${
                      previewViewerZoom === vz
                        ? 'bg-indigo-500 text-white'
                        : 'text-slate-300 hover:text-white'
                    }`}
                    title={lang === 'bn' ? 'স্ক্রিন ভিউ জুম' : 'Preview zoom'}
                  >
                    {vz}%
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => window.print()}
                className="px-3.5 py-1.5 text-xs font-bold bg-emerald-500 hover:bg-emerald-600 text-white rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 shadow-xs"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>{lang === 'bn' ? 'প্রিন্ট / PDF করুন' : 'Print / PDF'}</span>
              </button>
              <button
                type="button"
                onClick={() => setIsLivePaperPreview(false)}
                className="px-3 py-1.5 text-xs font-semibold bg-white/10 hover:bg-white/20 text-slate-200 rounded-lg transition-colors cursor-pointer"
              >
                {lang === 'bn' ? 'বন্ধ করুন' : 'Close'}
              </button>
            </div>
          </div>

          {/* Multi-Page A4 Paper Mockup Container matching printed letterhead output 1:1 */}
          <div className="overflow-x-auto py-6 flex flex-col items-center gap-6 bg-slate-950/70 rounded-xl p-4">
            {printPageChunks.map((chunk, pageIdx) => {
              const pageSubRows = isSubLedgerEligible && subLedgerData
                ? subLedgerData.rows.slice(chunk.startIdx, chunk.endIdx)
                : [];
              const pageStdRows = !(isSubLedgerEligible && subLedgerData)
                ? filteredRows.slice(chunk.startIdx, chunk.endIdx)
                : [];

              return (
                <div
                  key={`preview-sheet-${pageIdx}`}
                  className="bg-white text-slate-900 shadow-2xl rounded-xs transition-all origin-top border border-slate-300 overflow-hidden relative flex flex-col justify-between shrink-0"
                  style={{
                    width: `${printGeometry.paperWidthMm}mm`,
                    height: `${printGeometry.paperHeightMm}mm`,
                    paddingTop: `${printGeometry.marginTopMm}mm`,
                    paddingBottom: `${printGeometry.marginBottomMm}mm`,
                    paddingLeft: `${printGeometry.marginLeftMm}mm`,
                    paddingRight: `${printGeometry.marginRightMm}mm`,
                    fontSize: `${pageSettings.fontSizePt}pt`,
                    fontFamily: reportFontFamilyCss,
                    zoom: previewViewerZoom / 100,
                  }}
                >
                  {/* Security Watermark Background on each A4 page */}
                  {pageSettings.showWatermark && (
                    <ReportWatermarkBackground
                      opacity={pageSettings.watermarkOpacity}
                      showWatermark={pageSettings.showWatermark}
                    />
                  )}

                  {/* Top: Official Letterhead + Page Rows */}
                  <div className="relative z-10 flex-1 flex flex-col min-h-0">
                    {pageSettings.showLetterhead ? (
                      <div className="mb-2.5 shrink-0">
                        <ReportLetterhead
                          title={
                            isSubLedgerEligible && subLedgerData
                              ? lang === 'bn'
                                ? 'অফিসিয়াল সাব লেজার অডিট স্টেটমেন্ট'
                                : 'Official Sub Ledger Statement'
                              : lang === 'bn'
                              ? 'হিসাব কিতাব — অফিসিয়াল লেনদেন অডিট ও খতিয়ান রিপোর্ট'
                              : 'Financial Statement & Audit Ledger Report'
                          }
                          subtitle={
                            isSubLedgerEligible && subLedgerData
                              ? lang === 'bn'
                                ? 'সংশ্লিষ্ট অ্যাকাউন্টের বিস্তারিত ডেবিট, ক্রেডিট ও ক্লোজিং খতিয়ান'
                                : 'Detailed Debit, Credit & Closing Ledger Statement'
                              : lang === 'bn'
                              ? 'ব্যক্তিগত ও কর্মক্ষেত্রের সম্পূর্ণ সমন্বিত হিসাব বিবরণী'
                              : 'Official Financial & Audit Ledger Statement'
                          }
                          accountName={
                            isSubLedgerEligible && subLedgerData
                              ? subLedgerData.accountBannerTitle
                              : statementScopeLabel
                          }
                          startDate={startDate}
                          endDate={endDate}
                          currency={isSubLedgerEligible && subLedgerData ? subLedgerData.currency : accountFilter === 'bd-bank' ? 'BDT' : 'KWD'}
                          lang={lang}
                          logoType={pageSettings.logoType}
                          customLogoUrl={pageSettings.customLogoUrl}
                          companyName={pageSettings.companyName}
                          companyTagline={pageSettings.companyTagline}
                          companyBadge={pageSettings.companyBadge}
                          userName={themePrefs?.userName}
                          profileTitle={themePrefs?.profileTitle}
                          onOpenLogoModal={() => setIsLogoModalOpen(true)}
                        />
                      </div>
                    ) : (
                      chunk.isFirst && (
                        <div className="border-b-2 border-slate-900 pb-2 mb-2 flex justify-between items-start shrink-0">
                          <div>
                            <h2 className="text-[1.1em] font-bold uppercase tracking-tight text-slate-900">
                              {lang === 'bn' ? 'হিসাব কিতাব — অফিসিয়াল লেনদেন অডিট ও খতিয়ান রিপোর্ট' : 'Financial Statement & Audit Ledger Report'}
                            </h2>
                            <p className="text-[0.85em] text-slate-600">
                              {themePrefs?.userName ? `${themePrefs.userName} · ` : ''}{startDate && endDate ? `${formatDate(startDate, lang)} — ${formatDate(endDate, lang)}` : 'All Time'} · {filteredRows.length} Records
                            </p>
                          </div>
                          <span className="px-2 py-0.5 bg-slate-100 border border-slate-300 rounded font-bold uppercase text-[0.75em]">
                            Verified Audit
                          </span>
                        </div>
                      )
                    )}

                    {/* Scaled Content Area matching @media print .print-report-content 1:1 */}
                    <div
                      className="w-full"
                      style={{
                        zoom: pageSettings.scale / 100,
                        fontSize: `${pageSettings.fontSizePt}pt`,
                        fontFamily: reportFontFamilyCss,
                      }}
                    >
                      {isSubLedgerEligible && subLedgerData ? (
                        <div className="space-y-2 w-full">
                          {chunk.isFirst && (
                            <div className="border border-slate-300 rounded-xs bg-slate-50/90 overflow-hidden">
                              <div className="bg-[#1E536E] text-white px-2.5 py-1 flex items-center justify-between text-[0.85em] font-bold tracking-wider uppercase">
                                <span>{lang === 'bn' ? 'ব্যাংক-স্টেটমেন্ট স্টাইল সাব লেজার বিবরণী (STATEMENT OF ACCOUNT)' : 'STATEMENT OF ACCOUNT — SUB LEDGER'}</span>
                                <span className="font-mono font-normal text-[0.8em] text-slate-200">
                                  {new Date().toLocaleDateString('en-GB')} · {subLedgerData.currency}
                                </span>
                              </div>
                              <div className="grid grid-cols-4 divide-x divide-slate-300 text-[0.85em]">
                                <div className="px-2 py-1.5">
                                  <span className="text-[0.78em] uppercase text-slate-500 font-bold block">{lang === 'bn' ? 'হিসাবধারী' : 'Account Holder'}</span>
                                  <span className="font-bold text-slate-900 truncate block">{themePrefs?.userName?.trim() || (lang === 'bn' ? 'ব্যক্তিগত হিসাব' : 'Account Holder')}</span>
                                </div>
                                <div className="px-2 py-1.5">
                                  <span className="text-[0.78em] uppercase text-slate-500 font-bold block">{lang === 'bn' ? 'অ্যাকাউন্ট / হেড' : 'Account Scope'}</span>
                                  <span className="font-bold text-slate-900 truncate block">{subLedgerData.accountBannerTitle}</span>
                                </div>
                                <div className="px-2 py-1.5">
                                  <span className="text-[0.78em] uppercase text-slate-500 font-bold block">{lang === 'bn' ? 'সময়কাল' : 'Statement Period'}</span>
                                  <span className="font-mono font-semibold text-slate-900 block">
                                    {startDate ? startDate.replace(/-/g, '/') : 'All'} — {endDate ? endDate.replace(/-/g, '/') : 'Now'}
                                  </span>
                                </div>
                                <div className="px-2 py-1.5 text-right bg-slate-100/70">
                                  <span className="text-[0.78em] uppercase text-slate-500 font-bold block">{lang === 'bn' ? 'সমাপ্তি ব্যালেন্স' : 'Closing Balance'}</span>
                                  <span className="font-mono font-black text-slate-900 tabular-nums">
                                    {formatSubLedgerNumber(subLedgerData.closingBalance, subLedgerData.currency, false)} {subLedgerData.currency}
                                  </span>
                                </div>
                              </div>
                            </div>
                          )}

                          {(pageSubRows.length > 0 || chunk.isFirst || chunk.isLast) && (
                            <div className="border border-slate-400 rounded-xs w-full">
                              <table className="w-full text-left border-collapse text-[1em] table-fixed">
                                <colgroup>
                                  <col style={{ width: dynamicColWidths.sl }} />
                                  <col style={{ width: dynamicColWidths.date }} />
                                  <col style={{ width: dynamicColWidths.account }} />
                                  <col style={{ width: dynamicColWidths.debit }} />
                                  <col style={{ width: dynamicColWidths.credit }} />
                                  <col style={{ width: dynamicColWidths.balance }} />
                                  <col style={{ width: dynamicColWidths.remarks }} />
                                </colgroup>
                                <thead>
                                  <tr className="bg-[#2B6B88] text-white border-b border-slate-400 font-bold text-[0.9em]">
                                    <th rowSpan={2} style={{ width: dynamicColWidths.sl }} className={`${reportThPadClass} px-1 text-center border-r border-slate-400`}>#</th>
                                    <th rowSpan={2} style={{ width: dynamicColWidths.date }} className={`${reportThPadClass} px-1 text-center border-r border-slate-400 whitespace-nowrap`}>Date</th>
                                    <th rowSpan={2} style={{ width: dynamicColWidths.account }} className={`${reportThPadClass} px-2 border-r border-slate-400`}>Account</th>
                                    <th colSpan={3} style={{ width: dynamicColWidths.baseColSpan }} className={`${reportThPadClass} px-1 text-center border-r border-slate-400 border-b border-slate-400 uppercase tracking-wider text-[0.85em]`}>
                                      Base ({subLedgerData.currency})
                                    </th>
                                    <th rowSpan={2} style={{ width: dynamicColWidths.remarks }} className={`${reportThPadClass} px-2.5 text-left border-slate-400`}>Remarks</th>
                                  </tr>
                                  <tr className="bg-[#2B6B88] text-white border-b border-slate-400 font-bold text-[0.85em]">
                                    <th style={{ width: dynamicColWidths.debit }} className={`${reportThPadClass} px-1 text-right border-r border-slate-400`}>Debit</th>
                                    <th style={{ width: dynamicColWidths.credit }} className={`${reportThPadClass} px-1 text-right border-r border-slate-400`}>Credit</th>
                                    <th style={{ width: dynamicColWidths.balance }} className={`${reportThPadClass} px-1 text-right border-r border-slate-400`}>Balance</th>
                                  </tr>
                                </thead>
                                <tbody className={`divide-y divide-slate-300 text-slate-900 text-[0.95em] ${pageSettings.isBold ? 'font-bold' : ''} ${pageSettings.isItalic ? 'italic' : ''}`}>
                                  {chunk.isFirst && (
                                    <>
                                      <tr className="bg-[#D8EEF8] font-bold text-slate-900 border-b border-slate-300">
                                        <td style={{ width: dynamicColWidths.sl }} className={`${reportCellPadClass} px-1 text-center border-r border-slate-300 font-mono`}>1</td>
                                        <td colSpan={6} className={`${reportCellPadClass} px-2 text-center tracking-wide font-black text-[1.05em] text-slate-900 uppercase`}>
                                          {subLedgerData.accountBannerTitle}
                                        </td>
                                      </tr>
                                      <tr className="bg-white font-medium border-b border-slate-200">
                                        <td style={{ width: dynamicColWidths.sl }} className={`${reportCellPadClass} px-1 text-center border-r border-slate-200 font-mono text-slate-600`}>2</td>
                                        <td style={{ width: dynamicColWidths.date }} className={`${reportCellPadClass} px-1 border-r border-slate-200 text-center font-mono text-slate-400`}>—</td>
                                        <td style={{ width: dynamicColWidths.account }} className={`${reportCellPadClass} px-2 border-r border-slate-200 font-bold italic text-slate-900 whitespace-nowrap`}>
                                          Opening Balance
                                        </td>
                                        <td style={{ width: dynamicColWidths.debit }} className={`${reportCellPadClass} px-1 text-right border-r border-slate-200 font-mono font-bold text-slate-900 tabular-nums`}>
                                          {formatSubLedgerNumber(subLedgerData.openingBal, subLedgerData.currency, false)}
                                        </td>
                                        <td style={{ width: dynamicColWidths.credit }} className={`${reportCellPadClass} px-1 text-right border-r border-slate-200 font-mono text-slate-400 tabular-nums`}>
                                          {subLedgerData.currency === 'KWD' ? '0.000' : '0.00'}
                                        </td>
                                        <td style={{ width: dynamicColWidths.balance }} className={`${reportCellPadClass} px-1 text-right border-r border-slate-200 font-mono font-black text-slate-900 tabular-nums`}>
                                          {formatSubLedgerNumber(subLedgerData.openingBal, subLedgerData.currency, false)}
                                        </td>
                                        <td style={{ width: dynamicColWidths.remarks }} className={`${reportCellPadClass} px-2.5 text-slate-400 italic`}>—</td>
                                      </tr>
                                    </>
                                  )}
                                  {pageSubRows.map((row) => (
                                    <tr key={`prev-row-${pageIdx}-${row.id}`} className="border-b border-slate-200 bg-white/85">
                                      <td style={{ width: dynamicColWidths.sl }} className={`${reportCellPadClass} px-1 text-center border-r border-slate-200 font-mono text-slate-600`}>
                                        {row.sl}
                                      </td>
                                      <td style={{ width: dynamicColWidths.date }} className={`${reportCellPadClass} px-1 border-r border-slate-200 font-mono text-slate-700 whitespace-nowrap text-center text-[0.92em]`}>
                                        {row.formattedDate}
                                      </td>
                                      <td style={{ width: dynamicColWidths.account }} className={`${reportCellPadClass} px-2 border-r border-slate-200 ${pageSettings.isBold ? 'font-black' : 'font-semibold'} text-slate-900 leading-tight break-words`}>
                                        {row.account}
                                      </td>
                                      <td style={{ width: dynamicColWidths.debit }} className={`${reportCellPadClass} px-1 text-right border-r border-slate-200 font-mono tabular-nums font-bold text-slate-900`}>
                                        {row.debit > 0
                                          ? formatSubLedgerNumber(row.debit, subLedgerData.currency, false)
                                          : subLedgerData.currency === 'KWD' ? '0.000' : '0.00'}
                                      </td>
                                      <td style={{ width: dynamicColWidths.credit }} className={`${reportCellPadClass} px-1 text-right border-r border-slate-200 font-mono tabular-nums font-bold text-rose-800`}>
                                        {row.credit > 0
                                          ? formatSubLedgerNumber(row.credit, subLedgerData.currency, true)
                                          : subLedgerData.currency === 'KWD' ? '0.000' : '0.00'}
                                      </td>
                                      <td style={{ width: dynamicColWidths.balance }} className={`${reportCellPadClass} px-1 text-right border-r border-slate-200 font-mono font-black tabular-nums text-[1.03em] text-slate-900`}>
                                        {formatSubLedgerNumber(row.balance, subLedgerData.currency, false)}
                                      </td>
                                      <td style={{ width: dynamicColWidths.remarks }} className={`${reportCellPadClass} px-2.5 text-slate-800 leading-snug break-words`}>
                                        {row.remarks || <span className="text-slate-300 italic">—</span>}
                                      </td>
                                    </tr>
                                  ))}
                                  {chunk.isLast && (
                                    <tr className="bg-slate-100 font-bold text-slate-900 border-t-2 border-slate-400">
                                      <td style={{ width: dynamicColWidths.sl }} className={`${reportCellPadClass} px-1 text-center border-r border-slate-300 font-mono`}></td>
                                      <td style={{ width: dynamicColWidths.date }} className={`${reportCellPadClass} px-1 border-r border-slate-300`}></td>
                                      <td style={{ width: dynamicColWidths.account }} className={`${reportCellPadClass} px-2 border-r border-slate-300 font-black uppercase`}>
                                        {lang === 'bn' ? 'সর্বমোট সমাপ্তি হিসাব' : 'Total / Closing Balance'}
                                      </td>
                                      <td style={{ width: dynamicColWidths.debit }} className={`${reportCellPadClass} px-1 text-right border-r border-slate-300 font-mono font-bold text-emerald-900 tabular-nums text-[1.03em]`}>
                                        {formatSubLedgerNumber(
                                          subLedgerData.openingBal + subLedgerData.totalPeriodDebit,
                                          subLedgerData.currency,
                                          false
                                        )}
                                      </td>
                                      <td style={{ width: dynamicColWidths.credit }} className={`${reportCellPadClass} px-1 text-right border-r border-slate-300 font-mono font-bold text-rose-900 tabular-nums text-[1.03em]`}>
                                        {formatSubLedgerNumber(subLedgerData.totalPeriodCredit, subLedgerData.currency, true)}
                                      </td>
                                      <td style={{ width: dynamicColWidths.balance }} className={`${reportCellPadClass} px-1 text-right border-r border-slate-300 font-mono font-black text-slate-900 tabular-nums text-[1.08em]`}>
                                        {formatSubLedgerNumber(subLedgerData.closingBalance, subLedgerData.currency, false)}
                                      </td>
                                      <td style={{ width: dynamicColWidths.remarks }} className={`${reportCellPadClass} px-2.5 border-r border-slate-300`}></td>
                                    </tr>
                                  )}
                                </tbody>
                              </table>
                            </div>
                          )}

                          {chunk.isLast && (
                            <div className="pt-14 pb-3 px-6 flex justify-between items-end text-[0.95em] text-slate-700">
                              <div className="text-center">
                                <div className="border-t-[1.5px] border-slate-500 w-56 pt-1.5 font-bold text-slate-800">হিসাব প্রস্তুতকারকের স্বাক্ষর</div>
                                <p className="text-[0.85em] text-slate-500 mt-0.5 font-medium">
                                  {themePrefs?.userName?.trim() || 'Prepared By'}
                                </p>
                              </div>
                              <div className="text-center">
                                <div className="border-t-[1.5px] border-slate-500 w-56 pt-1.5 font-bold text-slate-800">অনুমোদনকারী / পরিচালক</div>
                                <p className="text-[0.85em] text-slate-500 mt-0.5 font-medium">Authorized Signatory</p>
                              </div>
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="space-y-2.5 w-full">
                          {chunk.isFirst && (
                            <>
                              {/* Bank-Statement Style Account Holder & Period Header Box */}
                              <div className="border border-slate-300 rounded-xs bg-slate-50/90 overflow-hidden">
                                <div className="bg-[#1E536E] text-white px-2.5 py-1 flex items-center justify-between text-[0.85em] font-bold tracking-wider uppercase">
                                  <span>{lang === 'bn' ? 'ব্যাংক-স্টেটমেন্ট স্টাইল হিসাব বিবরণী (STATEMENT OF ACCOUNT)' : 'STATEMENT OF ACCOUNT'}</span>
                                  <span className="font-mono font-normal text-[0.8em] text-slate-200">
                                    {new Date().toLocaleDateString('en-GB')}
                                  </span>
                                </div>
                                <div className="grid grid-cols-4 divide-x divide-slate-300 text-[0.85em]">
                                  <div className="px-2 py-1.5">
                                    <span className="text-[0.78em] uppercase text-slate-500 font-bold block">{lang === 'bn' ? 'হিসাবধারী' : 'Account Holder'}</span>
                                    <span className="font-bold text-slate-900 truncate block">{themePrefs?.userName?.trim() || (lang === 'bn' ? 'ব্যক্তিগত হিসাব' : 'Account Holder')}</span>
                                  </div>
                                  <div className="px-2 py-1.5">
                                    <span className="text-[0.78em] uppercase text-slate-500 font-bold block">{lang === 'bn' ? 'অ্যাকাউন্ট / হেড' : 'Account Scope'}</span>
                                    <span className="font-bold text-slate-900 truncate block">{statementScopeLabel}</span>
                                  </div>
                                  <div className="px-2 py-1.5">
                                    <span className="text-[0.78em] uppercase text-slate-500 font-bold block">{lang === 'bn' ? 'সময়কাল' : 'Statement Period'}</span>
                                    <span className="font-mono font-semibold text-slate-900 block">
                                      {startDate && endDate ? `${startDate} — ${endDate}` : (lang === 'bn' ? 'সকল সময়' : 'All Time')}
                                    </span>
                                  </div>
                                  <div className="px-2 py-1.5">
                                    <span className="text-[0.78em] uppercase text-slate-500 font-bold block">{lang === 'bn' ? 'প্রোফাইল / প্রতিষ্ঠান' : 'Organization'}</span>
                                    <span className="font-semibold text-slate-900 truncate block">{themePrefs?.profileTitle?.trim() || pageSettings.companyName}</span>
                                  </div>
                                </div>
                              </div>

                              {/* 4-Column Summary Strip */}
                              <div className="grid grid-cols-4 gap-2 p-2.5 bg-slate-50 border border-slate-300 rounded-xs text-center text-[0.95em]">
                                <div>
                                  <span className="text-[0.82em] text-slate-600 font-bold uppercase block">
                                    {lang === 'bn' ? 'মোট লেনদেন' : 'Period Entries'}
                                  </span>
                                  <span className="font-mono font-bold text-[1.15em] text-slate-900 mt-0.5 block tabular-nums">
                                    {filteredRows.length}
                                  </span>
                                </div>
                                <div>
                                  <span className="text-[0.82em] text-slate-600 font-bold uppercase block">
                                    {lang === 'bn' ? 'মোট প্রাপ্তি (Credit +)' : 'Total Credits (+)'}
                                  </span>
                                  <span className="font-mono font-bold text-[1.15em] text-emerald-800 mt-0.5 block tabular-nums">
                                    {totals.bdtIncome > 0 ? `+${totals.bdtIncome.toLocaleString('en-US')} ৳ ` : ''}
                                    {totals.kwdIncome > 0 ? `+${totals.kwdIncome.toFixed(3)} KD` : ''}
                                    {totals.bdtIncome === 0 && totals.kwdIncome === 0 ? '0.00' : ''}
                                  </span>
                                </div>
                                <div>
                                  <span className="text-[0.82em] text-slate-600 font-bold uppercase block">
                                    {lang === 'bn' ? 'মোট খরচ (Debit -)' : 'Total Debits (-)'}
                                  </span>
                                  <span className="font-mono font-bold text-[1.15em] text-rose-800 mt-0.5 block tabular-nums">
                                    {totals.bdtExpense > 0 ? `-${totals.bdtExpense.toLocaleString('en-US')} ৳ ` : ''}
                                    {totals.kwdExpense > 0 ? `-${totals.kwdExpense.toFixed(3)} KD` : ''}
                                    {totals.bdtExpense === 0 && totals.kwdExpense === 0 ? '0.00' : ''}
                                  </span>
                                </div>
                                <div>
                                  <span className="text-[0.82em] text-slate-600 font-bold uppercase block">
                                    {lang === 'bn' ? 'সমাপ্তি ব্যালেন্স (Net)' : 'Net / Closing'}
                                  </span>
                                  <span className="font-mono font-bold text-[1.15em] text-slate-900 mt-0.5 block tabular-nums">
                                    {totals.bdtNet !== 0 ? `${totals.bdtNet >= 0 ? '+' : ''}${totals.bdtNet.toLocaleString('en-US')} ৳ ` : ''}
                                    {totals.kwdNet !== 0 ? `${totals.kwdNet >= 0 ? '+' : ''}${totals.kwdNet.toFixed(3)} KD` : ''}
                                    {totals.bdtNet === 0 && totals.kwdNet === 0 ? '0.00' : ''}
                                  </span>
                                </div>
                              </div>
                            </>
                          )}

                          {(pageStdRows.length > 0 || chunk.isLast) && (
                            <div className="border border-slate-400 rounded-xs w-full">
                              <table className="w-full text-left border-collapse text-[1em] table-fixed">
                                <colgroup>
                                  <col style={{ width: dynamicStdColWidths.sl }} />
                                  <col style={{ width: dynamicStdColWidths.date }} />
                                  <col style={{ width: dynamicStdColWidths.account }} />
                                  <col style={{ width: dynamicStdColWidths.details }} />
                                  <col style={{ width: dynamicStdColWidths.type }} />
                                  <col style={{ width: dynamicStdColWidths.amount }} />
                                  <col style={{ width: dynamicStdColWidths.balance }} />
                                  <col style={{ width: dynamicStdColWidths.status }} />
                                </colgroup>
                                <thead>
                                  <tr className="bg-[#2B6B88] text-white border-b border-slate-400 font-bold uppercase text-[0.88em]">
                                    <th style={{ width: dynamicStdColWidths.sl }} className={`${reportThPadClass} px-1.5 border-r border-slate-400 text-center`}>SL</th>
                                    <th style={{ width: dynamicStdColWidths.date }} className={`${reportThPadClass} px-1.5 border-r border-slate-400 text-center`}>তারিখ</th>
                                    <th style={{ width: dynamicStdColWidths.account }} className={`${reportThPadClass} px-2 border-r border-slate-400`}>অ্যাকাউন্ট / হেড</th>
                                    <th style={{ width: dynamicStdColWidths.details }} className={`${reportThPadClass} px-2 border-r border-slate-400`}>খাত / বিবরণ</th>
                                    <th style={{ width: dynamicStdColWidths.type }} className={`${reportThPadClass} px-1.5 border-r border-slate-400 text-center`}>ধরণ</th>
                                    <th style={{ width: dynamicStdColWidths.amount }} className={`${reportThPadClass} px-2 border-r border-slate-400 text-right`}>পরিমাণ</th>
                                    <th style={{ width: dynamicStdColWidths.balance }} className={`${reportThPadClass} px-2 border-r border-slate-400 text-right`}>ব্যালেন্স</th>
                                    <th style={{ width: dynamicStdColWidths.status }} className={`${reportThPadClass} px-1.5 text-center`}>স্ট্যাটাস</th>
                                  </tr>
                                </thead>
                                <tbody className={`divide-y divide-slate-300 text-slate-800 text-[0.95em] ${pageSettings.isBold ? 'font-bold' : ''} ${pageSettings.isItalic ? 'italic' : ''}`}>
                                  {pageStdRows.map((row, idx) => {
                                    const runBal = stdRunningBalMap.get(`${row.sourceType}-${row.id}`) ?? 0;
                                    return (
                                      <tr key={`prev-std-${pageIdx}-${row.id}-${idx}`} className="bg-white/85">
                                        <td className={`${reportCellPadClass} px-1.5 font-mono text-center border-r border-slate-200`}>{chunk.startIdx + idx + 1}</td>
                                        <td className={`${reportCellPadClass} px-1.5 font-mono text-center border-r border-slate-200 whitespace-nowrap text-[0.92em]`}>{row.date}</td>
                                        <td className={`${reportCellPadClass} px-2 ${pageSettings.isBold ? 'font-black' : 'font-semibold'} border-r border-slate-200 break-words`}>
                                          {lang === 'bn' ? row.sectionNameBn : row.sectionNameEn}
                                          {row.bankName && <span className="block text-[0.82em] text-slate-500 font-normal">{row.bankName}</span>}
                                        </td>
                                        <td className={`${reportCellPadClass} px-2 border-r border-slate-200 break-words`}>
                                          <span className={pageSettings.isBold ? 'font-black' : 'font-bold'}>{lang === 'bn' ? row.categoryNameBn : row.categoryNameEn}</span>
                                          {row.borrowerName && <span className="block text-[0.88em] text-indigo-800">গ্রহীতা: {row.borrowerName}</span>}
                                          {row.note && <span className="block text-[0.88em] text-slate-500 italic">{row.note}</span>}
                                        </td>
                                        <td className={`${reportCellPadClass} px-1.5 text-center uppercase text-[0.85em] border-r border-slate-200`}>{row.type}</td>
                                        <td className={`${reportCellPadClass} px-2 text-right font-mono font-bold tabular-nums border-r border-slate-200 whitespace-nowrap`}>
                                          {row.currency === 'KWD' ? `${row.amount.toFixed(3)} KD` : `${row.amount.toLocaleString()} ৳`}
                                        </td>
                                        <td className={`${reportCellPadClass} px-2 text-right font-mono font-bold tabular-nums border-r border-slate-200 whitespace-nowrap text-slate-900`}>
                                          {row.currency === 'KWD' ? `${runBal.toFixed(3)} KD` : `${runBal.toLocaleString()} ৳`}
                                        </td>
                                        <td className={`${reportCellPadClass} px-1.5 text-center`}>{row.status || '—'}</td>
                                      </tr>
                                    );
                                  })}
                                  {chunk.isLast && (
                                    <tr className="bg-slate-100 font-bold text-slate-900 border-t-2 border-slate-400">
                                      <td className={`${reportCellPadClass} px-1.5 text-center border-r border-slate-300 font-mono`}></td>
                                      <td className={`${reportCellPadClass} px-1.5 border-r border-slate-300`}></td>
                                      <td colSpan={2} className={`${reportCellPadClass} px-2 border-r border-slate-300 font-black uppercase`}>
                                        {lang === 'bn' ? 'সর্বমোট সমাপ্তি হিসাব (Total / Net Balance)' : 'Total / Net Balance'}
                                      </td>
                                      <td className={`${reportCellPadClass} px-1.5 border-r border-slate-300 text-center font-bold text-[0.9em]`}>
                                        {filteredRows.length} {lang === 'bn' ? 'টি এন্ট্রি' : 'entries'}
                                      </td>
                                      <td className={`${reportCellPadClass} px-2 text-right font-mono font-bold tabular-nums border-r border-slate-300 text-slate-700 whitespace-nowrap`}>
                                        In / Out Net
                                      </td>
                                      <td className={`${reportCellPadClass} px-2 text-right font-mono font-black tabular-nums text-[1.05em] border-r border-slate-300 text-slate-900 whitespace-nowrap`}>
                                        {totals.bdtNet !== 0 ? `${totals.bdtNet >= 0 ? '+' : ''}${totals.bdtNet.toLocaleString('en-US')} ৳ ` : ''}
                                        {totals.kwdNet !== 0 ? `${totals.kwdNet >= 0 ? '+' : ''}${totals.kwdNet.toFixed(3)} KD` : ''}
                                        {totals.bdtNet === 0 && totals.kwdNet === 0 ? '0.00' : ''}
                                      </td>
                                      <td className={`${reportCellPadClass} px-1.5 text-center font-bold text-[0.9em] text-slate-600`}>
                                        Verified
                                      </td>
                                    </tr>
                                  )}
                                </tbody>
                              </table>
                            </div>
                          )}

                          {chunk.isLast && (
                            <div className="pt-14 pb-3 px-6 flex justify-between items-end text-[0.95em] text-slate-700">
                              <div className="text-center">
                                <div className="border-t-[1.5px] border-slate-500 w-56 pt-1.5 font-bold text-slate-800">হিসাব প্রস্তুতকারকের স্বাক্ষর</div>
                                <p className="text-[0.85em] text-slate-500 mt-0.5 font-medium">
                                  {themePrefs?.userName?.trim() || 'Prepared By'}
                                </p>
                              </div>
                              <div className="text-center">
                                <div className="border-t-[1.5px] border-slate-500 w-56 pt-1.5 font-bold text-slate-800">অনুমোদনকারী / পরিচালক</div>
                                <p className="text-[0.85em] text-slate-500 mt-0.5 font-medium">Authorized Signatory</p>
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Bottom: Official Footer pinned to the VERY bottom of each A4 page */}
                  {pageSettings.showLetterhead && (
                    <div className="relative z-10 mt-auto pt-2 shrink-0">
                      <div className="flex justify-end mb-1 px-1">
                        <span className="text-[9px] font-mono text-slate-400 font-semibold">
                          Page {pageIdx + 1} of {printPageChunks.length}
                        </span>
                      </div>
                      <ReportOfficialFooter className="rounded-b-xs overflow-hidden shadow-xs" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 3. Executive Filter & Command Deck (Structured, High-Contrast, Professional) */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs overflow-hidden no-print space-y-4 p-4 sm:p-5 transition-colors">
        {/* Top Deck: Header + Live Indicator + Integrated Period Segmented Control */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-linear-to-tr from-slate-900 to-indigo-900 text-white flex items-center justify-center shadow-xs shrink-0">
              <Filter className="w-4 h-4 text-indigo-200" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white tracking-tight">
                  {lang === 'bn' ? 'অ্যাকাউন্ট অডিট ও লেজার ফিল্টার' : 'Account Audit & Ledger Filters'}
                </h2>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/70 font-mono tabular-nums">
                  {lang === 'bn' ? `মোট ${filteredRows.length}টি রেকর্ড` : `${filteredRows.length} records`}
                </span>
                {activeFiltersCount > 0 && (
                  <span className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800/70 px-2 py-0.5 rounded-full">
                    {lang === 'bn' ? `${activeFiltersCount}টি ফিল্টার প্রয়োগিত` : `${activeFiltersCount} filters applied`}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {lang === 'bn'
                  ? 'যেকোনো খতিয়ান কার্ডে ক্লিক করে নির্দিষ্ট অ্যাকাউন্টের সম্পূর্ণ অডিট ও হিসাব দেখুন'
                  : 'Click any account card below to view detailed ledger audit and statements'}
              </p>
            </div>
          </div>

          {/* Integrated Modern Period Selector */}
          <div className="flex items-center gap-2 self-start lg:self-auto flex-wrap">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider hidden sm:inline-flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" />
              <span>{lang === 'bn' ? 'সময়কাল:' : 'Period:'}</span>
            </span>
            <div className="inline-flex p-1 bg-slate-100 dark:bg-slate-800 rounded-xl border border-slate-200/80 dark:border-slate-700 flex-wrap">
              {[
                { id: 'this-month', labelBn: 'চলতি মাস', labelEn: 'This Month' },
                { id: 'last-month', labelBn: 'গত মাস', labelEn: 'Last Month' },
                { id: 'last-30', labelBn: '৩০ দিন', labelEn: '30 Days' },
                { id: 'all', labelBn: 'সব সময়', labelEn: 'All Time' },
                { id: 'custom', labelBn: 'কাস্টম', labelEn: 'Custom' },
              ].map((p) => {
                const isSelected = datePreset === p.id;
                return (
                  <button
                    key={p.id}
                    onClick={() => handlePresetChange(p.id as any)}
                    className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-white dark:bg-slate-900 text-indigo-700 dark:text-indigo-300 shadow-xs border border-slate-200/60 dark:border-slate-700'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-slate-700/60'
                    }`}
                  >
                    {lang === 'bn' ? p.labelBn : p.labelEn}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Collapsible Custom Date Range Picker */}
        {datePreset === 'custom' && (
          <div className="p-3 bg-linear-to-r from-indigo-50/80 via-purple-50/50 to-indigo-50/80 dark:from-indigo-950/40 dark:via-purple-950/30 dark:to-indigo-950/40 rounded-xl border border-indigo-100 dark:border-indigo-800/60 flex flex-wrap items-center justify-between gap-3 animate-fade-in">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-indigo-100 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 flex items-center justify-center">
                <Calendar className="w-3.5 h-3.5" />
              </div>
              <div>
                <span className="text-xs font-bold text-indigo-950 dark:text-indigo-100 block">
                  {lang === 'bn' ? 'নির্দিষ্ট তারিখ পরিসীমা নির্বাচন' : 'Custom Date Range Selection'}
                </span>
                <span className="text-[11px] text-indigo-700/80 dark:text-indigo-300/80">
                  {lang === 'bn' ? 'শুরু ও শেষের তারিখ নির্ধারণ করে অডিট করুন' : 'Specify start and end dates for reporting'}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <div className="flex items-center gap-1.5 text-xs bg-white dark:bg-slate-900 px-2.5 py-1.5 rounded-lg border border-indigo-200 dark:border-indigo-800 shadow-2xs">
                <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">{lang === 'bn' ? 'শুরু:' : 'From:'}</span>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => {
                    setStartDate(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="text-xs font-semibold text-slate-800 dark:text-slate-100 bg-transparent focus:outline-hidden cursor-pointer"
                />
              </div>
              <span className="text-indigo-400 font-bold">—</span>
              <div className="flex items-center gap-1.5 text-xs bg-white dark:bg-slate-900 px-2.5 py-1.5 rounded-lg border border-indigo-200 dark:border-indigo-800 shadow-2xs">
                <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">{lang === 'bn' ? 'শেষ:' : 'To:'}</span>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => {
                    setEndDate(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="text-xs font-semibold text-slate-800 dark:text-slate-100 bg-transparent focus:outline-hidden cursor-pointer"
                />
              </div>
            </div>
          </div>
        )}

        {/* Account Scope Grid (9 Executive High-Contrast Cards) */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" />
              <span>{lang === 'bn' ? 'অ্যাকাউন্ট হেড নির্বাচন (Account Scope)' : 'Account Scope'}</span>
            </span>
            <span className="text-[11px] text-slate-400 dark:text-slate-500 font-medium">
              {lang === 'bn' ? 'মোট ৯টি মূল লেজার খাত' : '9 core ledger heads'}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 xl:grid-cols-9 gap-2">
            {HEAD_SCOPE_LIST.map((acc) => {
              const isActive = accountFilter === acc.id;
              const hasCustomLayout = savedCustomHeads.includes(acc.id);
              const Icon = acc.icon;
              return (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => handleSelectAccountFilter(acc.id)}
                  className={`group relative flex flex-col justify-between p-2.5 rounded-xl border transition-all duration-150 text-left cursor-pointer min-h-[76px] ${
                    isActive
                      ? `bg-linear-to-br ${acc.activeGradient} shadow-md ring-2 ring-indigo-500/20`
                      : 'bg-slate-50/90 dark:bg-slate-800/60 hover:bg-white dark:hover:bg-slate-800 border-slate-200/90 dark:border-slate-700/80 hover:border-slate-300 dark:hover:border-slate-600 hover:-translate-y-0.5 hover:shadow-2xs text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {/* Top Bar: Icon + Custom Layout Dot + Count Badge */}
                  <div className="flex items-center justify-between w-full mb-1">
                    <div
                      className={`w-6 h-6 rounded-lg flex items-center justify-center transition-transform group-hover:scale-105 ${
                        isActive
                          ? 'bg-white/20 text-white'
                          : `bg-white dark:bg-slate-900 shadow-2xs border border-slate-200/70 dark:border-slate-700 ${acc.iconColor}`
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </div>
                    <div className="flex items-center gap-1">
                      {hasCustomLayout && (
                        <span
                          className={`inline-flex items-center justify-center w-4 h-4 rounded-md ${
                            isActive
                              ? 'bg-emerald-400/25 text-emerald-200 border border-emerald-300/40'
                              : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800'
                          }`}
                          title={
                            lang === 'bn'
                              ? 'এই হেডের জন্য আলাদা পেইজ সেটিংস সেভ করা আছে'
                              : 'Custom page settings saved for this head'
                          }
                        >
                          <SlidersHorizontal className="w-2.5 h-2.5" />
                        </span>
                      )}
                      <span
                        className={`text-[10px] font-mono font-bold px-1.5 py-0.2 rounded-md tabular-nums ${
                          isActive
                            ? 'bg-white/25 text-white border border-white/30'
                            : 'bg-slate-200/80 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        {acc.count}
                      </span>
                    </div>
                  </div>

                  {/* Account Name Typography */}
                  <div className="space-y-0.5 min-w-0">
                    <div
                      className={`text-[11px] font-bold leading-tight line-clamp-1 ${
                        isActive ? 'text-white' : 'text-slate-800 dark:text-slate-100'
                      }`}
                      title={lang === 'bn' ? acc.labelBn : acc.labelEn}
                    >
                      {lang === 'bn' ? acc.labelBn : acc.labelEn}
                    </div>
                    <div
                      className={`text-[9.5px] leading-tight truncate ${
                        isActive ? 'text-white/80' : 'text-slate-400 dark:text-slate-400'
                      }`}
                    >
                      {lang === 'bn' ? acc.labelEn : acc.labelBn}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Bank Selection Filter specifically for BD Banking */}
        {accountFilter === 'bd-bank' && (
          <div className="p-3 bg-linear-to-r from-emerald-50/80 to-teal-50/80 dark:from-emerald-950/40 dark:to-teal-950/40 rounded-xl border border-emerald-200/80 dark:border-emerald-800/70 flex items-center flex-wrap gap-2 animate-fade-in">
            <div className="flex items-center gap-1.5 mr-1 text-emerald-950 dark:text-emerald-200 font-bold text-xs">
              <Landmark className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>{lang === 'bn' ? 'ব্যাংক হিসাব নির্বাচন:' : 'Select Bank Account:'}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setSelectedBankId('all');
                setCurrentPage(1);
              }}
              className={`px-3 py-1 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                selectedBankId === 'all'
                  ? 'bg-emerald-700 text-white shadow-2xs'
                  : 'bg-white dark:bg-slate-900 text-emerald-900 dark:text-emerald-200 hover:bg-emerald-100 dark:hover:bg-slate-800 border border-emerald-300/80 dark:border-emerald-800 shadow-2xs'
              }`}
            >
              {lang === 'bn' ? 'সকল ব্যাংক (All Banks)' : 'All Banks'}
            </button>
            {data.banks.map((b) => {
              const isSelected = selectedBankId === b.id;
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => {
                    setSelectedBankId(b.id);
                    setCurrentPage(1);
                  }}
                  className={`px-3 py-1 text-xs font-bold rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                    isSelected
                      ? 'bg-emerald-700 text-white shadow-2xs'
                      : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-slate-800 border border-emerald-200 dark:border-slate-700 shadow-2xs'
                  }`}
                >
                  <Building className="w-3 h-3 shrink-0" />
                  <span>{b.name}</span>
                  {b.accountNumber && (
                    <span
                      className={`text-[10px] font-mono px-1 rounded ${
                        isSelected ? 'bg-emerald-800 text-emerald-100' : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {b.accountNumber}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* Borrower Selection Filter specifically for Personal Receivable Loans */}
        {accountFilter === 'kuwait-loan' && (
          <div className="p-3 bg-linear-to-r from-blue-50/80 to-indigo-50/80 dark:from-blue-950/40 dark:to-indigo-950/40 rounded-xl border border-blue-200/80 dark:border-blue-800/70 flex items-center flex-wrap gap-2 animate-fade-in">
            <div className="flex items-center gap-1.5 mr-1 text-blue-950 dark:text-blue-200 font-bold text-xs">
              <HandCoins className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>{lang === 'bn' ? 'লোন গ্রহীতা ফিল্টার:' : 'Filter by Borrower:'}</span>
            </div>

            <select
              value={borrowerFilter}
              onChange={(e) => {
                setBorrowerFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="px-2.5 py-1 text-xs border border-blue-300 dark:border-blue-800 rounded-lg bg-white dark:bg-slate-900 font-bold text-blue-900 dark:text-blue-200 focus:outline-hidden focus:ring-2 focus:ring-blue-500 cursor-pointer shadow-2xs"
            >
              <option value="all">{lang === 'bn' ? 'সকল গ্রহীতা (All Borrowers)' : 'All Borrowers'}</option>
              {availableBorrowers.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1.5 flex-wrap ml-1">
              <button
                type="button"
                onClick={() => {
                  setBorrowerFilter('all');
                  setCurrentPage(1);
                }}
                className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                  borrowerFilter === 'all'
                    ? 'bg-blue-600 text-white shadow-2xs'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-slate-800 border border-blue-200 dark:border-slate-700 shadow-2xs'
                }`}
              >
                {lang === 'bn' ? 'সকল গ্রহীতা' : 'All Borrowers'}
              </button>
              {availableBorrowers.map((b) => {
                const isSelected = borrowerFilter === b.id;
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => {
                      setBorrowerFilter(b.id);
                      setCurrentPage(1);
                    }}
                    className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-all cursor-pointer flex items-center gap-1 ${
                      isSelected
                        ? 'bg-blue-600 text-white shadow-2xs'
                        : 'bg-white dark:bg-slate-900 text-blue-900 dark:text-blue-200 hover:bg-blue-50 dark:hover:bg-slate-800 border border-blue-200 dark:border-slate-700 shadow-2xs'
                    }`}
                  >
                    <UserCheck className="w-3 h-3 shrink-0" />
                    <span>{b.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Footer Bar: Detailed Field Filters Toggle + Reset Controls */}
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 px-3 py-1.5 rounded-lg border border-slate-200/80 dark:border-slate-700 transition-colors cursor-pointer shadow-2xs"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
            <span>{lang === 'bn' ? 'ক্যাটাগরি, ধরণ ও স্ট্যাটাস ফিল্টার' : 'Detailed Field Filters'}</span>
            {showAdvancedFilters ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>

          <div className="flex items-center gap-3">
            {activeFiltersCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  setCategoryFilter('all');
                  setTypeFilter('all');
                  setStatusFilter('all');
                  setBorrowerFilter('all');
                  setSelectedBankId('all');
                  setSearchQuery('');
                  setCurrentPage(1);
                }}
                className="text-xs font-bold text-rose-600 dark:text-rose-400 hover:text-rose-700 dark:hover:text-rose-300 cursor-pointer flex items-center gap-1 hover:underline"
              >
                <X className="w-3.5 h-3.5" />
                <span>{lang === 'bn' ? 'সব ফিল্টার রিসেট' : 'Reset All Filters'}</span>
              </button>
            )}
            <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium font-mono tabular-nums">
              {lang === 'bn' ? `${filteredRows.length}টি রেকর্ড প্রদর্শিত` : `${filteredRows.length} records shown`}
            </span>
          </div>
        </div>

          {showAdvancedFilters && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-3 mt-2 border-t border-slate-100 dark:border-slate-800">
              {/* Category */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  {lang === 'bn' ? 'খাত / ক্যাটাগরি' : 'Category'}
                </label>
                <select
                  value={categoryFilter}
                  onChange={(e) => {
                    setCategoryFilter(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="w-full px-3 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 font-medium text-slate-800 dark:text-slate-100 focus:outline-hidden focus:ring-1 focus:ring-slate-900 dark:focus:ring-indigo-500"
                >
                  <option value="all">{lang === 'bn' ? 'সকল খাত (All)' : 'All Categories'}</option>
                  {availableCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {lang === 'bn' ? c.nameBn : c.nameEn}
                    </option>
                  ))}
                </select>
              </div>

              {/* Borrower */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1 flex items-center justify-between">
                  <span>{lang === 'bn' ? 'গ্রহীতা (Borrower)' : 'Borrower'}</span>
                  {borrowerFilter !== 'all' && (
                    <button
                      type="button"
                      onClick={() => {
                        setBorrowerFilter('all');
                        setCurrentPage(1);
                      }}
                      className="text-[10px] text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 font-bold cursor-pointer"
                    >
                      {lang === 'bn' ? 'ক্লিয়ার' : 'Clear'}
                    </button>
                  )}
                </label>
                <select
                  value={borrowerFilter}
                  onChange={(e) => {
                    setBorrowerFilter(e.target.value);
                    setCurrentPage(1);
                  }}
                  className={`w-full px-3 py-1.5 text-xs border rounded-lg font-medium focus:outline-hidden focus:ring-1 focus:ring-slate-900 dark:focus:ring-indigo-500 cursor-pointer ${
                    borrowerFilter !== 'all'
                      ? 'border-blue-400 dark:border-blue-600 bg-blue-50/80 dark:bg-blue-950/60 text-blue-900 dark:text-blue-200 font-bold'
                      : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100'
                  }`}
                >
                  <option value="all">{lang === 'bn' ? 'সকল গ্রহীতা (All Borrowers)' : 'All Borrowers'}</option>
                  {availableBorrowers.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Type */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  {lang === 'bn' ? 'লেনদেনের ধরণ' : 'Transaction Type'}
                </label>
                <select
                  value={typeFilter}
                  onChange={(e) => {
                    setTypeFilter(e.target.value as TypeFilter);
                    setCurrentPage(1);
                  }}
                  className="w-full px-3 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 font-medium text-slate-800 dark:text-slate-100 focus:outline-hidden focus:ring-1 focus:ring-slate-900 dark:focus:ring-indigo-500"
                >
                  <option value="all">{lang === 'bn' ? 'সকল ধরণ (All)' : 'All Types'}</option>
                  <option value="income">{lang === 'bn' ? 'আয় / জমা' : 'Income'}</option>
                  <option value="expense">{lang === 'bn' ? 'ব্যয় / খরচ' : 'Expense'}</option>
                  <option value="transfer">{lang === 'bn' ? 'ফান্ড ট্রান্সফার' : 'Transfer'}</option>
                  <option value="loan">{lang === 'bn' ? 'দিনার লোন প্রদান' : 'Loan Given'}</option>
                </select>
              </div>

              {/* Status */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  {lang === 'bn' ? 'পরিশোধ স্ট্যাটাস' : 'Payment Status'}
                </label>
                <select
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value as StatusFilter);
                    setCurrentPage(1);
                  }}
                  className="w-full px-3 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 font-medium text-slate-800 dark:text-slate-100 focus:outline-hidden focus:ring-1 focus:ring-slate-900 dark:focus:ring-indigo-500"
                >
                  <option value="all">{lang === 'bn' ? 'সকল স্ট্যাটাস (All)' : 'All Status'}</option>
                  <option value="unpaid">{lang === 'bn' ? 'বাকি / অপরিশোধিত (Unpaid)' : 'Unpaid'}</option>
                  <option value="paid">{lang === 'bn' ? 'পরিশোধিত / আদায় সম্পন্ন (Paid)' : 'Paid'}</option>
                </select>
              </div>
            </div>
          )}
      </div>

      {/* 3. Dedicated Cute & Colorful Head Showcase Banner */}
      {accountFilter === 'bd-bank' && (
        <div className="relative overflow-hidden rounded-2xl bg-linear-to-r from-emerald-600 via-teal-700 to-emerald-900 text-white p-5 md:p-6 shadow-lg border border-emerald-500/30 animate-fade-in no-print">
          <div className="absolute top-0 right-0 -mt-8 -mr-8 w-44 h-44 bg-emerald-400/20 rounded-full blur-2xl pointer-events-none" />
          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/20 text-emerald-100 text-xs font-bold border border-white/20 backdrop-blur-md">
                <Landmark className="w-3.5 h-3.5" />
                <span>{lang === 'bn' ? 'বাংলাদেশ ব্যাংকিং হেড খতিয়ান' : 'BD Banking Head Ledger'}</span>
              </div>
              <h2 className="text-xl md:text-2xl font-black text-white tracking-tight">
                {lang === 'bn' ? 'বাংলাদেশি ব্যাংকসমূহের আয়-ব্যয় ও স্থিতি' : 'Bangladesh Bank Inflow & Outflow'}
              </h2>
              <p className="text-xs text-emerald-100/90 max-w-xl">
                {lang === 'bn'
                  ? 'ইসলামী ব্যাংক, ডাচ্-বাংলা ব্যাংক ও ব্র্যাক ব্যাংকের মোট রেমিট্যান্স জমা, পরিবারের খরচ উত্তোলন ও বর্তমান নেট ব্যালেন্স।'
                  : 'Total remittance inflow, family expense withdrawals, and total current balance.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <div className="bg-black/25 backdrop-blur-md border border-white/20 rounded-xl px-4 py-2.5 min-w-[130px]">
                <span className="text-[10px] uppercase font-bold tracking-wider text-emerald-200 block">
                  {lang === 'bn' ? 'মোট ব্যাংক জমা' : 'Total Inflow'}
                </span>
                <span className="font-mono text-base font-black text-emerald-300">
                  +{totals.bdtIncome.toLocaleString('en-US')} ৳
                </span>
              </div>
              <div className="bg-black/25 backdrop-blur-md border border-white/20 rounded-xl px-4 py-2.5 min-w-[130px]">
                <span className="text-[10px] uppercase font-bold tracking-wider text-rose-200 block">
                  {lang === 'bn' ? 'মোট ব্যাংক খরচ' : 'Total Outflow'}
                </span>
                <span className="font-mono text-base font-black text-rose-300">
                  -{totals.bdtExpense.toLocaleString('en-US')} ৳
                </span>
              </div>
              <div className="bg-white/20 backdrop-blur-md border border-white/30 rounded-xl px-4 py-2.5 min-w-[140px]">
                <span className="text-[10px] uppercase font-bold tracking-wider text-white/90 block">
                  {lang === 'bn' ? 'বর্তমান মোট ব্যালেন্স' : 'Current Net Balance'}
                </span>
                <span className="font-mono text-lg font-black text-white">
                  {formatCurrency(totalBdBanksBal, 'BDT')}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {accountFilter === 'boss-salary' && (
        <div className="relative overflow-hidden rounded-2xl bg-linear-to-r from-amber-500 via-orange-600 to-amber-700 text-white p-5 md:p-6 shadow-lg border border-amber-400/30 animate-fade-in no-print">
          <div className="absolute top-0 right-0 -mt-8 -mr-8 w-44 h-44 bg-yellow-300/20 rounded-full blur-2xl pointer-events-none" />
          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/20 text-yellow-100 text-xs font-bold border border-white/20 backdrop-blur-md">
                <Briefcase className="w-3.5 h-3.5" />
                <span>{lang === 'bn' ? 'শাকের ভাই এর বেতন ও খরচ হেড' : 'Shaker Bhai Salary & Expenses'}</span>
              </div>
              <h2 className="text-xl md:text-2xl font-black text-white tracking-tight">
                {lang === 'bn' ? 'বসের বেতন ফান্ড ও সাইট খরচের অডিট' : 'Boss Salary & Expense Audit'}
              </h2>
              <p className="text-xs text-amber-100/90 max-w-xl">
                {lang === 'bn'
                  ? 'বসের থেকে নগদ গৃহীত ফান্ড, সাইটের মালামাল ও দৈনিক খরচের ভাউচার এবং অবশিষ্ট হাতে থাকা নগদ ক্যাশ।'
                  : 'Total received salary fund, daily expenses, and net cash in hand.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <div className="bg-black/25 backdrop-blur-md border border-white/20 rounded-xl px-4 py-2.5 min-w-[130px]">
                <span className="text-[10px] uppercase font-bold tracking-wider text-amber-200 block">
                  {lang === 'bn' ? 'মোট প্রাপ্ত বেতন' : 'Received Fund'}
                </span>
                <span className="font-mono text-base font-black text-white">
                  +{(bossTotals.totalDeposited + bossTotals.totalLoanReturned).toFixed(3)} KD
                </span>
                {bossTotals.totalLoanReturned > 0 && (
                  <span className="text-[10px] text-emerald-200 block font-mono">
                    {lang === 'bn' ? 'লোন ফেরত' : 'Loan Rtn'}: +{bossTotals.totalLoanReturned.toFixed(3)}
                  </span>
                )}
              </div>
              <div className="bg-black/25 backdrop-blur-md border border-white/20 rounded-xl px-4 py-2.5 min-w-[130px]">
                <span className="text-[10px] uppercase font-bold tracking-wider text-rose-200 block">
                  {lang === 'bn' ? 'মোট খরচ ও লোন' : 'Spent & Loans'}
                </span>
                <span className="font-mono text-base font-black text-rose-200">
                  -{bossTotals.totalExpenses.toFixed(3)} KD
                </span>
                {bossTotals.netLoanOutstanding > 0 && (
                  <span className="text-[10px] text-amber-200 block font-mono">
                    {lang === 'bn' ? 'লোন বাকি' : 'Loan Out'}: {bossTotals.netLoanOutstanding.toFixed(3)}
                  </span>
                )}
              </div>
              <div className="bg-white/25 backdrop-blur-md border border-white/30 rounded-xl px-4 py-2.5 min-w-[140px]">
                <span className="text-[10px] uppercase font-bold tracking-wider text-yellow-100 block">
                  {lang === 'bn' ? 'নগদ ক্যাশ ইন হ্যান্ড' : 'Cash in Hand'}
                </span>
                <span className="font-mono text-xl font-black text-yellow-300">
                  {bossTotals.remainingBalance.toFixed(3)} KD
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {accountFilter === 'kuwait-personal' && (
        <div className="relative overflow-hidden rounded-2xl bg-linear-to-r from-rose-500 via-pink-600 to-rose-700 text-white p-5 md:p-6 shadow-lg border border-rose-400/30 animate-fade-in no-print">
          <div className="absolute top-0 right-0 -mt-8 -mr-8 w-44 h-44 bg-pink-300/20 rounded-full blur-2xl pointer-events-none" />
          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/20 text-pink-100 text-xs font-bold border border-white/20 backdrop-blur-md">
                <Wallet className="w-3.5 h-3.5" />
                <span>{lang === 'bn' ? 'কুয়েত পার্সোনাল হেড' : 'Kuwait Living Expenses'}</span>
              </div>
              <h2 className="text-xl md:text-2xl font-black text-white tracking-tight">
                {lang === 'bn' ? 'কুয়েতে দৈনন্দিন ব্যক্তিগত জীবনযাত্রার খরচ' : 'Daily Living Expenses (KWD)'}
              </h2>
              <p className="text-xs text-rose-100/90 max-w-xl">
                {lang === 'bn'
                  ? 'খাবার, মুদি বাজার, মোবাইল রিচার্জ, যাতায়াত ট্যাক্সি ও ব্যক্তিগত খরচের বিস্তারিত তালিকা।'
                  : 'Food, groceries, transport, mobile recharge, and personal expenses in Kuwait.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <div className="bg-black/25 backdrop-blur-md border border-white/20 rounded-xl px-4 py-2.5 min-w-[140px]">
                <span className="text-[10px] uppercase font-bold tracking-wider text-rose-200 block">
                  {lang === 'bn' ? 'ফিল্টারকৃত মোট খরচ' : 'Total Spent'}
                </span>
                <span className="font-mono text-xl font-black text-white">
                  -{totals.kwdExpense.toFixed(3)} KD
                </span>
              </div>
              <div className="bg-white/20 backdrop-blur-md border border-white/25 rounded-xl px-4 py-2.5 min-w-[120px]">
                <span className="text-[10px] uppercase font-bold tracking-wider text-pink-100 block">
                  {lang === 'bn' ? 'খরচের সংখ্যা' : 'Transactions'}
                </span>
                <span className="font-mono text-lg font-black text-white">
                  {filteredRows.length} {lang === 'bn' ? 'টি' : 'items'}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {accountFilter === 'kuwait-loan' && (
        <div className="relative overflow-hidden rounded-2xl bg-linear-to-r from-blue-600 via-indigo-700 to-blue-900 text-white p-5 md:p-6 shadow-lg border border-blue-400/30 animate-fade-in no-print">
          <div className="absolute top-0 right-0 -mt-8 -mr-8 w-44 h-44 bg-blue-400/20 rounded-full blur-2xl pointer-events-none" />
          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/20 text-blue-100 text-xs font-bold border border-white/20 backdrop-blur-md">
                  <HandCoins className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'Personal Receivable Loan হেড' : 'Personal Receivable Loan'}</span>
                </div>
                {borrowerFilter !== 'all' && (
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-400/30 text-amber-100 text-xs font-bold border border-amber-300/40 backdrop-blur-md animate-fade-in">
                    <span>👤 {recTotals.borrowerName}</span>
                    <button
                      type="button"
                      onClick={() => setBorrowerFilter('all')}
                      className="hover:text-white transition-colors cursor-pointer ml-0.5"
                      title={lang === 'bn' ? 'ফিল্টার মুছুন' : 'Clear filter'}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                )}
              </div>
              <h2 className="text-xl md:text-2xl font-black text-white tracking-tight">
                {borrowerFilter !== 'all'
                  ? `${recTotals.borrowerName} — ${lang === 'bn' ? 'ব্যক্তিগত পাওনা ও কিস্তি আদায় বিবরণী' : 'Receivable Statement'}`
                  : (lang === 'bn' ? 'ব্যক্তিগত পাওনা লোন ও কিস্তি আদায় খতিয়ান' : 'Receivable Loans & Collections')}
              </h2>
              <p className="text-xs text-blue-100/90 max-w-xl">
                {borrowerFilter !== 'all'
                  ? (lang === 'bn'
                      ? `${recTotals.borrowerName}-কে প্রদত্ত দিনার লোন, কিস্তি আদায় এবং অবশিষ্ট বকেয়া পাওনার হিসাব।`
                      : `Loans given to ${recTotals.borrowerName}, repayments collected, and outstanding due balance.`)
                  : (lang === 'bn'
                      ? 'ব্যক্তিগত প্রয়োজনে যাদের দিনার লোন দিয়েছেন, তাদের আংশিক ও মোট ফেরত আদায়ের সম্পূর্ণ স্টেটমেন্ট।'
                      : 'Borrowers you lent KWD to, partial/full repayments, and remaining outstanding amounts.')}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <div className="bg-black/25 backdrop-blur-md border border-white/20 rounded-xl px-4 py-2.5 min-w-[130px]">
                <span className="text-[10px] uppercase font-bold tracking-wider text-blue-200 block">
                  {lang === 'bn' ? 'মোট লোন প্রদান' : 'Total Lent'}
                </span>
                <span className="font-mono text-base font-black text-white">
                  {recTotals.totalLent.toFixed(3)} KD
                </span>
              </div>
              <div className="bg-black/25 backdrop-blur-md border border-white/20 rounded-xl px-4 py-2.5 min-w-[130px]">
                <span className="text-[10px] uppercase font-bold tracking-wider text-emerald-200 block">
                  {lang === 'bn' ? 'মোট আদায়কৃত ফেরত' : 'Total Collected'}
                </span>
                <span className="font-mono text-base font-black text-emerald-300">
                  +{recTotals.totalCollected.toFixed(3)} KD
                </span>
              </div>
              <div className="bg-white/25 backdrop-blur-md border border-white/30 rounded-xl px-4 py-2.5 min-w-[140px]">
                <span className="text-[10px] uppercase font-bold tracking-wider text-yellow-200 block">
                  {borrowerFilter !== 'all'
                    ? (lang === 'bn' ? 'ফিল্টারকৃত অবশিষ্ট পাওনা' : 'Filtered Remaining Due')
                    : (lang === 'bn' ? 'অবশিষ্ট বকেয়া পাওনা' : 'Remaining Due')}
                </span>
                <span className="font-mono text-lg font-black text-yellow-300">
                  {recTotals.totalRemaining.toFixed(3)} KD
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {accountFilter === 'kuwait-payable' && (
        <div className="relative overflow-hidden rounded-2xl bg-linear-to-r from-purple-600 via-pink-700 to-indigo-950 text-white p-5 md:p-6 shadow-lg border border-purple-400/30 animate-fade-in no-print">
          <div className="absolute top-0 right-0 -mt-8 -mr-8 w-44 h-44 bg-purple-400/20 rounded-full blur-2xl pointer-events-none" />
          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/20 text-purple-100 text-xs font-bold border border-white/20 backdrop-blur-md">
                <CreditCard className="w-3.5 h-3.5" />
                <span>{lang === 'bn' ? 'Personal Payable Loan হেড' : 'Personal Payable Loan'}</span>
              </div>
              <h2 className="text-xl md:text-2xl font-black text-white tracking-tight">
                {lang === 'bn' ? 'ব্যক্তিগত দেনা লোন ও পরিশোধ খতিয়ান' : 'Payable Loans & Repayments'}
              </h2>
              <p className="text-xs text-purple-100/90 max-w-xl">
                {lang === 'bn'
                  ? 'কারোর কাছ থেকে ব্যক্তিগত প্রয়োজনে দিনার ধার নেওয়া এবং পরিশোধের পর অবশিষ্ট দেনার হিসাব।'
                  : 'KWD loans borrowed from lenders, repayments made, and outstanding payable debts.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <div className="bg-black/25 backdrop-blur-md border border-white/20 rounded-xl px-4 py-2.5 min-w-[130px]">
                <span className="text-[10px] uppercase font-bold tracking-wider text-purple-200 block">
                  {lang === 'bn' ? 'মোট গৃহীত ঋণ' : 'Total Borrowed'}
                </span>
                <span className="font-mono text-base font-black text-white">
                  {payTotals.totalBorrowed.toFixed(3)} KD
                </span>
              </div>
              <div className="bg-black/25 backdrop-blur-md border border-white/20 rounded-xl px-4 py-2.5 min-w-[130px]">
                <span className="text-[10px] uppercase font-bold tracking-wider text-emerald-200 block">
                  {lang === 'bn' ? 'মোট পরিশোধিত' : 'Total Repaid'}
                </span>
                <span className="font-mono text-base font-black text-emerald-300">
                  -{payTotals.totalRepaid.toFixed(3)} KD
                </span>
              </div>
              <div className="bg-white/25 backdrop-blur-md border border-white/30 rounded-xl px-4 py-2.5 min-w-[140px]">
                <span className="text-[10px] uppercase font-bold tracking-wider text-pink-200 block">
                  {lang === 'bn' ? 'অবশিষ্ট পরিশোধযোগ্য দেনা' : 'Remaining Debt'}
                </span>
                <span className="font-mono text-lg font-black text-rose-200">
                  {payTotals.totalRemaining.toFixed(3)} KD
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {accountFilter === 'emdad-expense' && (
        <div className="relative overflow-hidden rounded-2xl bg-linear-to-r from-orange-500 via-amber-600 to-orange-700 text-white p-5 md:p-6 shadow-lg border border-orange-400/30 animate-fade-in no-print">
          <div className="absolute top-0 right-0 -mt-8 -mr-8 w-44 h-44 bg-orange-300/20 rounded-full blur-2xl pointer-events-none" />
          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/20 text-orange-100 text-xs font-bold border border-white/20 backdrop-blur-md">
                <UserCheck className="w-3.5 h-3.5" />
                <span>{lang === 'bn' ? 'ইমদাদ ভাই এর হিসাব হেড' : 'Emdad Bhai Ledger'}</span>
              </div>
              <h2 className="text-xl md:text-2xl font-black text-white tracking-tight">
                {lang === 'bn' ? 'ইমদাদ ভাই এর জন্য সম্পন্ন খরচের অডিট' : 'Emdad Bhai Expenses & Dues'}
              </h2>
              <p className="text-xs text-orange-100/90 max-w-xl">
                {lang === 'bn'
                  ? 'ইমদাদ ভাই এর জন্য কেনা মুদি সামগ্রী, চিকিৎসা, ওষুধ ও কাজের খরচের পরিশোধিত ও বাকি হিসাব।'
                  : 'Groceries, medicines, and living expenses for Emdad bhai with paid vs unpaid status.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <div className="bg-black/25 backdrop-blur-md border border-white/20 rounded-xl px-4 py-2.5 min-w-[130px]">
                <span className="text-[10px] uppercase font-bold tracking-wider text-orange-200 block">
                  {lang === 'bn' ? 'মোট সম্পন্ন খরচ' : 'Total Spent'}
                </span>
                <span className="font-mono text-base font-black text-white">
                  -{emdadTotals.totalSpent.toFixed(3)} KD
                </span>
              </div>
              <div className="bg-black/25 backdrop-blur-md border border-white/20 rounded-xl px-4 py-2.5 min-w-[130px]">
                <span className="text-[10px] uppercase font-bold tracking-wider text-emerald-200 block">
                  {lang === 'bn' ? 'পরিশোধিত বিল' : 'Paid Bills'}
                </span>
                <span className="font-mono text-base font-black text-emerald-300">
                  {emdadTotals.totalPaid.toFixed(3)} KD
                </span>
              </div>
              <div className="bg-white/25 backdrop-blur-md border border-white/30 rounded-xl px-4 py-2.5 min-w-[140px]">
                <span className="text-[10px] uppercase font-bold tracking-wider text-yellow-200 block">
                  {lang === 'bn' ? 'বকেয়া বিল (Unpaid)' : 'Unpaid Bills'}
                </span>
                <span className="font-mono text-lg font-black text-yellow-300">
                  {emdadTotals.totalUnpaid.toFixed(3)} KD
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {accountFilter === 'kuwait-extra-income' && (
        <div className="relative overflow-hidden rounded-2xl bg-linear-to-r from-cyan-600 via-sky-700 to-blue-800 text-white p-5 md:p-6 shadow-lg border border-cyan-400/30 animate-fade-in no-print">
          <div className="absolute top-0 right-0 -mt-8 -mr-8 w-44 h-44 bg-cyan-300/20 rounded-full blur-2xl pointer-events-none" />
          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/20 text-cyan-100 text-xs font-bold border border-white/20 backdrop-blur-md">
                <TrendingUp className="w-3.5 h-3.5" />
                <span>{lang === 'bn' ? 'কুয়েত অতিরিক্ত আয় হেড' : 'Extra Income Stream'}</span>
              </div>
              <h2 className="text-xl md:text-2xl font-black text-white tracking-tight">
                {lang === 'bn' ? 'কুয়েতে ব্যক্তিগত কাজের উপার্জিত অতিরিক্ত আয়' : 'Kuwait Extra Income Stream'}
              </h2>
              <p className="text-xs text-cyan-100/90 max-w-xl">
                {lang === 'bn'
                  ? 'ওভারটাইম, ছুটির দিনের টেকনিক্যাল কাজ ও ব্যক্তিগত সার্ভিস থেকে উপার্জিত দিনার।'
                  : 'Overtime, weekend works, and freelance technical earnings in Kuwait.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <div className="bg-black/25 backdrop-blur-md border border-white/20 rounded-xl px-4 py-2.5 min-w-[140px]">
                <span className="text-[10px] uppercase font-bold tracking-wider text-cyan-200 block">
                  {lang === 'bn' ? 'মোট অতিরিক্ত আয়' : 'Total Income'}
                </span>
                <span className="font-mono text-xl font-black text-white">
                  +{kwtExtraTotals.totalIncome.toFixed(3)} KD
                </span>
              </div>
              <div className="bg-white/20 backdrop-blur-md border border-white/25 rounded-xl px-4 py-2.5 min-w-[120px]">
                <span className="text-[10px] uppercase font-bold tracking-wider text-cyan-100 block">
                  {lang === 'bn' ? 'কাজের সংখ্যা' : 'Works Count'}
                </span>
                <span className="font-mono text-lg font-black text-white">
                  {kwtExtraTotals.count} {lang === 'bn' ? 'টি' : 'entries'}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {accountFilter === 'savings-portfolio' && (
        <div className="relative overflow-hidden rounded-2xl bg-linear-to-r from-violet-600 via-purple-700 to-indigo-900 text-white p-5 md:p-6 shadow-lg border border-violet-400/30 animate-fade-in no-print">
          <div className="absolute top-0 right-0 -mt-8 -mr-8 w-44 h-44 bg-violet-400/20 rounded-full blur-2xl pointer-events-none" />
          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/20 text-violet-100 text-xs font-bold border border-white/20 backdrop-blur-md">
                <PiggyBank className="w-3.5 h-3.5" />
                <span>{lang === 'bn' ? 'ডিপিএস ও ইন্সুরেন্স হেড' : 'DPS & Savings Portfolio'}</span>
              </div>
              <h2 className="text-xl md:text-2xl font-black text-white tracking-tight">
                {lang === 'bn' ? 'ডিপিএস ও লাইফ ইন্স্যুরেন্স সঞ্চয় পোর্টফোলিও' : 'DPS & Life Insurance Portfolio'}
              </h2>
              <p className="text-xs text-violet-100/90 max-w-xl">
                {lang === 'bn'
                  ? 'মার্কেন্টাইল ব্যাংক ডিপিএস ১ ও ২ এবং মেটলাইফ জীবন বীমার সঞ্চিত মোট ব্যালেন্স ও কিস্তির হিসাব।'
                  : 'Total accumulated balance across Mercantile Bank DPS 1 & 2 and MetLife life insurance.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <div className="bg-black/25 backdrop-blur-md border border-white/20 rounded-xl px-4 py-2.5 min-w-[130px]">
                <span className="text-[10px] uppercase font-bold tracking-wider text-violet-200 block">
                  {lang === 'bn' ? 'মোট ডিপিএস জমা' : 'Total DPS'}
                </span>
                <span className="font-mono text-base font-black text-white">
                  {formatCurrency(totalDpsBal, 'BDT')}
                </span>
              </div>
              <div className="bg-black/25 backdrop-blur-md border border-white/20 rounded-xl px-4 py-2.5 min-w-[130px]">
                <span className="text-[10px] uppercase font-bold tracking-wider text-pink-200 block">
                  {lang === 'bn' ? 'মোট ইন্সুরেন্স জমা' : 'Total Insurance'}
                </span>
                <span className="font-mono text-base font-black text-pink-200">
                  {formatCurrency(totalInsBal, 'BDT')}
                </span>
              </div>
              <div className="bg-white/25 backdrop-blur-md border border-white/30 rounded-xl px-4 py-2.5 min-w-[140px]">
                <span className="text-[10px] uppercase font-bold tracking-wider text-white block">
                  {lang === 'bn' ? 'সর্বমোট সঞ্চয়' : 'Total Savings'}
                </span>
                <span className="font-mono text-lg font-black text-yellow-300">
                  {formatCurrency(totalDpsBal + totalInsBal, 'BDT')}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {accountFilter === 'all' && (
        <div className="relative overflow-hidden rounded-2xl bg-linear-to-r from-slate-900 via-indigo-950 to-slate-900 text-white p-5 md:p-6 shadow-lg border border-slate-700/60 animate-fade-in no-print">
          <div className="absolute top-0 right-0 -mt-8 -mr-8 w-44 h-44 bg-indigo-500/15 rounded-full blur-2xl pointer-events-none" />
          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 text-xs font-bold border border-indigo-400/30">
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                <span>{lang === 'bn' ? 'সকল আর্থিক হেডের সার্বিক অডিট' : 'Master Multi-Head Audit'}</span>
              </div>
              <h2 className="text-xl md:text-2xl font-black text-white tracking-tight">
                {lang === 'bn' ? 'সমন্বিত লেজার ও ট্রানজেকশন খতিয়ান' : 'Consolidated Ledger Records'}
              </h2>
              <p className="text-xs text-slate-300 max-w-xl">
                {lang === 'bn'
                  ? 'বাংলাদেশ ব্যাংক, শাকের ভাই বেতন ফান্ড, কুয়েত ব্যক্তিগত খরচ, পাওনা ও দেনা লোনের সমন্বিত বিবরণী।'
                  : 'Combined audit view across all accounts, deposits, expenses, and loans.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <div className="bg-slate-800/80 backdrop-blur-md border border-slate-700 rounded-xl px-4 py-2.5 min-w-[140px]">
                <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 block">
                  {lang === 'bn' ? 'বিডি ব্যাংক নেট' : 'BD Banks Net'}
                </span>
                <span className={`font-mono text-base font-black ${totals.bdtNet >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {totals.bdtNet >= 0 ? '+' : ''}{totals.bdtNet.toLocaleString('en-US')} ৳
                </span>
              </div>
              <div className="bg-slate-800/80 backdrop-blur-md border border-slate-700 rounded-xl px-4 py-2.5 min-w-[140px]">
                <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 block">
                  {lang === 'bn' ? 'কুয়েত দিনার নেট' : 'Kuwait Dinar Net'}
                </span>
                <span className={`font-mono text-base font-black ${totals.kwdNet >= 0 ? 'text-emerald-400' : 'text-amber-400'}`}>
                  {totals.kwdNet >= 0 ? '+' : ''}{totals.kwdNet.toFixed(3)} KD
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Visual Analytics: Proportional Horizontal Distribution Bar (Only in Overview Mode) */}
      {activeTab === 'overview' && categoryBreakdown.length > 0 && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200/90 dark:border-slate-800 shadow-xs no-print space-y-4 transition-colors">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
                <PieChart className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                <span>{lang === 'bn' ? 'খাতভিত্তিক ব্যয়ের আনুপাতিক বিশ্লেষণ' : 'Expense & Inflow Distribution'}</span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {lang === 'bn'
                  ? 'কোন খাতে কত অর্থ ব্যয় হয়েছে তার পরিষ্কার তালিকা ও শতাংশ'
                  : 'Breakdown of fund flow across distinct financial categories'}
              </p>
            </div>
          </div>

          {/* Proportional Bars */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {categoryBreakdown.slice(0, 9).map((cat, idx) => {
              const maxTotal = categoryBreakdown[0]?.total || 1;
              const barPercent = Math.min(100, Math.max(12, (cat.total / maxTotal) * 100));

              return (
                <div
                  key={idx}
                  className="p-3 rounded-xl bg-slate-50/70 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/80 hover:border-slate-300 dark:hover:border-slate-600 hover:-translate-y-0.5 transition-all duration-150 space-y-2"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="font-bold text-slate-900 dark:text-white text-xs truncate max-w-[170px]" title={cat.nameBn}>
                        {lang === 'bn' ? cat.nameBn : cat.nameEn}
                      </p>
                      <div className="flex items-center gap-1.5 text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                        <span className={cat.type === 'income' ? 'text-emerald-700 dark:text-emerald-400 font-medium' : 'text-slate-600 dark:text-slate-300 font-medium'}>
                          {cat.type === 'income' ? (lang === 'bn' ? 'আয়' : 'Inflow') : (lang === 'bn' ? 'ব্যয়' : 'Outflow')}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{cat.count}টি এন্ট্রি</span>
                      </div>
                    </div>

                    <span
                      className={`font-mono tabular-nums font-bold text-xs ${
                        cat.type === 'income' ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {cat.currency === 'KWD' ? `${cat.total.toFixed(3)} KD` : `${cat.total.toLocaleString('en-US')} ৳`}
                    </span>
                  </div>

                  <div className="w-full bg-slate-200/60 dark:bg-slate-700 h-1.5 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        cat.type === 'income' ? 'bg-emerald-600 dark:bg-emerald-500' : 'bg-slate-700 dark:bg-indigo-400'
                      }`}
                      style={{ width: `${barPercent}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 5. Detailed Audit Ledger Table (Modern, Anti-Slop, High-Fidelity) */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs overflow-hidden no-print transition-colors">
        {/* Table Title and Pagination Header */}
        <div className="p-4 sm:p-5 border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            {accountFilter === 'kuwait-loan' ? (
              <div className="flex items-center gap-2">
                <Banknote className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white tracking-wide uppercase">
                  RECEIVABLE LOANS AUDIT LEDGER
                </h3>
              </div>
            ) : (
              <h3 className="text-sm font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                <span>
                  {isSubLedgerEligible && viewMode === 'sub-ledger'
                    ? (lang === 'bn' ? 'সাব লেজার খতিয়ান স্টেটমেন্ট' : 'Sub Ledger Account Statement')
                    : (lang === 'bn' ? 'ফিল্টারকৃত লেনদেন অডিট খতিয়ান' : 'Filtered Transaction Audit Ledger')}
                </span>
              </h3>
            )}
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {accountFilter === 'kuwait-loan'
                ? (borrowerFilter !== 'all'
                    ? (lang === 'bn'
                        ? `ফিল্টারকৃত গ্রহীতা: ${recTotals.borrowerName} — মোট পাওনা ও কিস্তি আদায়ের অডিট খতিয়ান`
                        : `Filtered Borrower: ${recTotals.borrowerName} — Complete lend & collection audit ledger`)
                    : (lang === 'bn'
                        ? 'সকল লোন গ্রহীতা, প্রদানকৃত অর্থ, কিস্তি আদায় এবং বর্তমান অবশিষ্ট পাওনার খতিয়ান'
                        : 'All loan recipients, disbursed amounts, collected installments, and outstanding dues'))
                : isSubLedgerEligible && viewMode === 'sub-ledger'
                ? (lang === 'bn'
                    ? 'রানিং ব্যালেন্সসহ সমন্বিত সাব লেজার খতিয়ান — প্রিন্ট ও অডিট রেডি'
                    : 'Dual-entry chronological sub ledger with exact running balances')
                : (lang === 'bn'
                    ? 'যেকোনো রো-তে ক্লিক করে বিস্তারিত অডিট স্লিপ দেখতে পারেন'
                    : 'Click any row to open the complete audit voucher')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 no-print">
            {accountFilter === 'kuwait-loan' ? (
              <>
                <select
                  value={borrowerFilter}
                  onChange={(e) => {
                    setBorrowerFilter(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="px-2.5 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 font-semibold text-slate-700 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-blue-500 shadow-2xs cursor-pointer"
                >
                  <option value="all">{lang === 'bn' ? 'সকল গ্রহীতা (All Borrowers)' : 'All Borrowers'}</option>
                  {availableBorrowers.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>

                <select
                  value={typeFilter}
                  onChange={(e) => {
                    setTypeFilter(e.target.value as any);
                    setCurrentPage(1);
                  }}
                  className="px-2.5 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 font-medium text-slate-700 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-blue-500 shadow-2xs cursor-pointer"
                >
                  <option value="all">{lang === 'bn' ? 'সকল ধরন' : 'All Types'}</option>
                  <option value="loan">{lang === 'bn' ? 'লোন প্রদান (Lend)' : 'Lend'}</option>
                  <option value="income">{lang === 'bn' ? 'ফেরত আদায় (Collect)' : 'Collect'}</option>
                </select>

                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute left-2.5 top-2" />
                  <input
                    type="text"
                    placeholder={lang === 'bn' ? 'খুঁজুন...' : 'Search...'}
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="pl-7 pr-3 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 w-32 sm:w-40 focus:outline-hidden focus:ring-2 focus:ring-blue-500 shadow-2xs"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-slate-900 dark:bg-indigo-600 hover:bg-slate-800 dark:hover:bg-indigo-500 rounded-lg transition-colors cursor-pointer shadow-xs"
                  title={lang === 'bn' ? 'প্রিন্ট বা PDF ডাউনলোড করুন' : 'Print / Save PDF'}
                >
                  <Printer className="w-3.5 h-3.5 text-white" />
                  <span>{lang === 'bn' ? 'প্রিন্ট' : 'Print'}</span>
                </button>
              </>
            ) : (
              <>
                {/* View Mode Switcher for Sub Ledger eligible heads */}
                {isSubLedgerEligible && (
                  <div className="flex items-center gap-1 bg-slate-200/80 dark:bg-slate-800 p-0.5 rounded-xl text-xs font-semibold">
                    <button
                      type="button"
                      onClick={() => setViewMode('sub-ledger')}
                      className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                        viewMode === 'sub-ledger'
                          ? 'bg-white dark:bg-slate-900 text-[#1E536E] dark:text-cyan-300 font-bold shadow-2xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {lang === 'bn' ? 'সাব লেজার ভিউ' : 'Sub Ledger'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode('list')}
                      className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                        viewMode === 'list'
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-bold shadow-2xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {lang === 'bn' ? 'সাধারণ অডিট তালিকা' : 'Standard List'}
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-slate-900 dark:bg-indigo-600 hover:bg-slate-800 dark:hover:bg-indigo-500 rounded-lg transition-colors cursor-pointer shadow-xs"
                  title={lang === 'bn' ? 'এই ফিল্টার করা খতিয়ানটি সরাসরি প্রিন্ট বা PDF ডাউনলোড করুন' : 'Print or Save PDF'}
                >
                  <Printer className="w-3.5 h-3.5 text-white" />
                  <span>{lang === 'bn' ? 'প্রিন্ট / PDF ডাউনলোড' : 'Print / Save PDF'}</span>
                </button>

                {(!isSubLedgerEligible || viewMode === 'list') && (
                  <>
                    <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                      {lang === 'bn'
                        ? `পৃষ্ঠা ${currentPage} / ${totalPages} (${filteredRows.length}টি এন্ট্রি)`
                        : `Page ${currentPage} of ${totalPages} (${filteredRows.length} entries)`}
                    </span>

                    <select
                      value={pageSize}
                      onChange={(e) => {
                        setPageSize(Number(e.target.value));
                        setCurrentPage(1);
                      }}
                      className="px-2.5 py-1 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 font-medium text-slate-700 dark:text-slate-100 cursor-pointer"
                    >
                      <option value={15}>15 {lang === 'bn' ? 'টি' : 'rows'}</option>
                      <option value={25}>25 {lang === 'bn' ? 'টি' : 'rows'}</option>
                      <option value={50}>50 {lang === 'bn' ? 'টি' : 'rows'}</option>
                      <option value={100}>100 {lang === 'bn' ? 'টি' : 'rows'}</option>
                    </select>
                  </>
                )}
              </>
            )}
          </div>
        </div>

        {/* Dynamic Display: Sub Ledger View vs Standard List View */}
        {isSubLedgerEligible && viewMode === 'sub-ledger' && subLedgerData ? (
          <div className="overflow-x-auto relative">
            {/* On-Screen Security Watermark */}
            {pageSettings.showWatermark && (
              <ReportWatermarkBackground
                opacity={pageSettings.watermarkOpacity}
                showWatermark={pageSettings.showWatermark}
              />
            )}

            {/* On-Screen Official Letterhead */}
            {pageSettings.showLetterhead && (
              <div className="p-4 sm:p-5 pb-2 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 relative z-10">
                <ReportLetterhead
                  title={lang === 'bn' ? 'অফিসিয়াল সাব লেজার অডিট স্টেটমেন্ট' : 'Official Sub Ledger Statement'}
                  subtitle={lang === 'bn' ? 'সংশ্লিষ্ট অ্যাকাউন্টের বিস্তারিত ডেবিট, ক্রেডিট ও ক্লোজিং খতিয়ান' : 'Detailed Debit, Credit & Closing Ledger Statement'}
                  accountName={subLedgerData.accountBannerTitle}
                  startDate={startDate}
                  endDate={endDate}
                  currency={subLedgerData.currency}
                  lang={lang}
                  logoType={pageSettings.logoType}
                  customLogoUrl={pageSettings.customLogoUrl}
                  companyName={pageSettings.companyName}
                  companyTagline={pageSettings.companyTagline}
                  companyBadge={pageSettings.companyBadge}
                  userName={themePrefs?.userName}
                  profileTitle={themePrefs?.profileTitle}
                  adaptiveDark={true}
                  onOpenLogoModal={() => setIsLogoModalOpen(true)}
                />
              </div>
            )}

            {/* Sub ledger Title Bar */}
            <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2 text-xs relative z-10">
              <div className="font-bold text-[#1E536E] dark:text-cyan-300 text-sm font-sans flex items-center gap-2">
                <span>Sub ledger</span>
                <span className="font-mono text-slate-700 dark:text-slate-200 font-semibold text-xs">
                  {startDate ? startDate.replace(/-/g, '/') : 'All Time'} to{' '}
                  {endDate ? endDate.replace(/-/g, '/') : new Date().toISOString().split('T')[0].replace(/-/g, '/')}
                </span>
                <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 font-normal">
                  [ {new Date().toLocaleDateString('en-GB')} {new Date().toLocaleTimeString('en-GB')} ]
                </span>
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                {subLedgerData.rows.length + 1} {lang === 'bn' ? 'টি এন্ট্রি (ওপেনিং ব্যালেন্স সহ)' : 'entries (including Opening)'}
              </div>
            </div>

            <table
              className="w-full text-left border-collapse border border-slate-300 dark:border-slate-700 table-fixed"
              style={{ fontSize: `${pageSettings.fontSizePt}pt`, fontFamily: reportFontFamilyCss }}
            >
              <colgroup>
                <col style={{ width: dynamicColWidths.sl }} />
                <col style={{ width: dynamicColWidths.date }} />
                <col style={{ width: dynamicColWidths.account }} />
                <col style={{ width: dynamicColWidths.debit }} />
                <col style={{ width: dynamicColWidths.credit }} />
                <col style={{ width: dynamicColWidths.balance }} />
                <col style={{ width: dynamicColWidths.remarks }} />
              </colgroup>
              <thead>
                {/* Sizing dummy row for strict column calculation */}
                <tr style={{ height: 0, lineHeight: 0, padding: 0, margin: 0, border: 'none' }}>
                  <th style={{ width: dynamicColWidths.sl, height: 0, padding: 0, margin: 0, border: 'none', visibility: 'hidden' }} />
                  <th style={{ width: dynamicColWidths.date, height: 0, padding: 0, margin: 0, border: 'none', visibility: 'hidden' }} />
                  <th style={{ width: dynamicColWidths.account, height: 0, padding: 0, margin: 0, border: 'none', visibility: 'hidden' }} />
                  <th style={{ width: dynamicColWidths.debit, height: 0, padding: 0, margin: 0, border: 'none', visibility: 'hidden' }} />
                  <th style={{ width: dynamicColWidths.credit, height: 0, padding: 0, margin: 0, border: 'none', visibility: 'hidden' }} />
                  <th style={{ width: dynamicColWidths.balance, height: 0, padding: 0, margin: 0, border: 'none', visibility: 'hidden' }} />
                  <th style={{ width: dynamicColWidths.remarks, height: 0, padding: 0, margin: 0, border: 'none', visibility: 'hidden' }} />
                </tr>
                <tr className="bg-[#2B6B88] dark:bg-slate-800 text-white border-b border-slate-400 dark:border-slate-700 font-bold text-[0.9em]">
                  <th rowSpan={2} style={{ width: dynamicColWidths.sl }} className="py-2 px-1 text-center border-r border-slate-400 dark:border-slate-700">#</th>
                  <th rowSpan={2} style={{ width: dynamicColWidths.date }} className="py-2 px-1.5 text-center border-r border-slate-400 dark:border-slate-700 whitespace-nowrap min-w-[80px]">Date</th>
                  <th rowSpan={2} style={{ width: dynamicColWidths.account }} className="py-2 px-2 border-r border-slate-400 dark:border-slate-700">Account</th>
                  <th colSpan={3} style={{ width: dynamicColWidths.baseColSpan }} className="py-1 px-1 text-center border-r border-slate-400 dark:border-slate-700 border-b border-slate-400 dark:border-slate-700 uppercase tracking-wider text-[0.85em]">
                    Base ({subLedgerData.currency})
                  </th>
                  <th rowSpan={2} style={{ width: dynamicColWidths.remarks }} className="py-2 px-3 text-left">Remarks</th>
                </tr>
                <tr className="bg-[#2B6B88] dark:bg-slate-800 text-white border-b border-slate-400 dark:border-slate-700 font-bold text-[0.85em]">
                  <th style={{ width: dynamicColWidths.debit }} className="py-1 px-1 text-right border-r border-slate-400 dark:border-slate-700">Debit</th>
                  <th style={{ width: dynamicColWidths.credit }} className="py-1 px-1 text-right border-r border-slate-400 dark:border-slate-700">Credit</th>
                  <th style={{ width: dynamicColWidths.balance }} className="py-1 px-1 text-right border-r border-slate-400 dark:border-slate-700">Balance</th>
                </tr>
              </thead>
              <tbody className={`divide-y divide-slate-200 dark:divide-slate-800 text-slate-800 dark:text-slate-200 ${pageSettings.isBold ? 'font-bold' : ''} ${pageSettings.isItalic ? 'italic' : ''}`}>
                {/* Row 1: Account Banner Row (SL: 1) */}
                <tr className="bg-[#D8EEF8] dark:bg-cyan-950/50 font-bold text-slate-900 dark:text-cyan-100 border-b border-slate-300 dark:border-slate-700">
                  <td style={{ width: dynamicColWidths.sl }} className={`px-1 text-center border-r border-slate-300 dark:border-slate-700 font-mono text-[0.95em] ${reportCellPadClass}`}>1</td>
                  <td colSpan={6} className={`px-3 text-center tracking-wide font-black text-[1.05em] text-slate-900 dark:text-cyan-100 uppercase ${reportCellPadClass}`}>
                    {subLedgerData.accountBannerTitle}
                  </td>
                </tr>

                {/* Row 2: Opening Balance Row (SL: 2) */}
                <tr className="bg-white dark:bg-slate-900 hover:bg-slate-50/80 dark:hover:bg-slate-800/60 font-medium border-b border-slate-200 dark:border-slate-800">
                  <td style={{ width: dynamicColWidths.sl }} className={`px-1 text-center border-r border-slate-200 dark:border-slate-800 font-mono text-slate-500 dark:text-slate-400 text-[0.95em] ${reportCellPadClass}`}>2</td>
                  <td style={{ width: dynamicColWidths.date }} className={`px-2 border-r border-slate-200 dark:border-slate-800 text-center font-mono text-slate-400 dark:text-slate-500 overflow-hidden min-w-[80px] ${reportCellPadClass}`}>—</td>
                  <td style={{ width: dynamicColWidths.account }} className={`px-2 border-r border-slate-200 dark:border-slate-800 italic text-slate-900 dark:text-white text-[0.95em] whitespace-nowrap ${pageSettings.isBold ? 'font-black' : 'font-bold'} ${reportCellPadClass}`}>
                    Opening Balance
                  </td>
                  <td style={{ width: dynamicColWidths.debit }} className={`px-1.5 text-right border-r border-slate-200 dark:border-slate-800 font-mono font-bold text-slate-900 dark:text-white tabular-nums text-[1em] ${reportCellPadClass}`}>
                    {formatSubLedgerNumber(subLedgerData.openingBal, subLedgerData.currency, false)}
                  </td>
                  <td style={{ width: dynamicColWidths.credit }} className={`px-1.5 text-right border-r border-slate-200 dark:border-slate-800 font-mono text-slate-400 dark:text-slate-500 tabular-nums text-[1em] font-semibold ${reportCellPadClass}`}>
                    {subLedgerData.currency === 'KWD' ? '0.000' : '0.00'}
                  </td>
                  <td style={{ width: dynamicColWidths.balance }} className={`px-1.5 text-right border-r border-slate-200 dark:border-slate-800 font-mono font-black text-slate-900 dark:text-white tabular-nums text-[1.05em] ${reportCellPadClass}`}>
                    {formatSubLedgerNumber(subLedgerData.openingBal, subLedgerData.currency, false)}
                  </td>
                  <td style={{ width: dynamicColWidths.remarks }} className={`px-3 text-slate-400 dark:text-slate-500 italic text-[0.95em] ${reportCellPadClass}`}>—</td>
                </tr>

                {/* Rows 3+: Dynamic In-Period Transactions */}
                {subLedgerData.rows.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-400 dark:text-slate-500 italic">
                      {lang === 'bn'
                        ? 'এই নির্দিষ্ট সময়কালের মধ্যে কোনো লেনদেন পাওয়া যায়নি'
                        : 'No transactions found in this period'}
                    </td>
                  </tr>
                ) : (
                  subLedgerData.rows.map((row) => (
                    <tr
                      key={row.id}
                      onClick={() => {
                        if (row.originalRow) {
                          setSelectedAuditRow(row.originalRow);
                          setIsVoucherModalOpen(true);
                        }
                      }}
                      className="hover:bg-cyan-50/40 dark:hover:bg-slate-800/70 transition-colors cursor-pointer border-b border-slate-100 dark:border-slate-800"
                    >
                      <td style={{ width: dynamicColWidths.sl }} className={`px-1 text-center border-r border-slate-200 dark:border-slate-800 font-mono text-slate-600 dark:text-slate-400 text-[0.95em] ${reportCellPadClass}`}>
                        {row.sl}
                      </td>
                      <td style={{ width: dynamicColWidths.date }} className={`px-2 border-r border-slate-200 dark:border-slate-800 font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap text-center text-[0.92em] overflow-hidden min-w-[85px] ${reportCellPadClass}`}>
                        {row.formattedDate}
                      </td>
                      <td style={{ width: dynamicColWidths.account }} className={`px-2 border-r border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 text-[0.95em] leading-snug break-words ${pageSettings.isBold ? 'font-black' : 'font-semibold'} ${reportCellPadClass}`}>
                        {row.account}
                      </td>
                      <td style={{ width: dynamicColWidths.debit }} className={`px-1.5 text-right border-r border-slate-200 dark:border-slate-800 font-mono tabular-nums text-[1em] ${pageSettings.isBold ? 'font-black' : 'font-bold'} text-slate-900 dark:text-emerald-300 ${reportCellPadClass}`}>
                        {row.debit > 0
                          ? formatSubLedgerNumber(row.debit, subLedgerData.currency, false)
                          : subLedgerData.currency === 'KWD' ? '0.000' : '0.00'}
                      </td>
                      <td style={{ width: dynamicColWidths.credit }} className={`px-1.5 text-right border-r border-slate-200 dark:border-slate-800 font-mono tabular-nums text-[1em] ${pageSettings.isBold ? 'font-black' : 'font-bold'} text-rose-700 dark:text-rose-400 ${reportCellPadClass}`}>
                        {row.credit > 0
                          ? formatSubLedgerNumber(row.credit, subLedgerData.currency, true)
                          : subLedgerData.currency === 'KWD' ? '0.000' : '0.00'}
                      </td>
                      <td style={{ width: dynamicColWidths.balance }} className={`px-1.5 text-right border-r border-slate-200 dark:border-slate-800 font-mono font-black tabular-nums text-[1.03em] text-slate-900 dark:text-white ${reportCellPadClass}`}>
                        {formatSubLedgerNumber(row.balance, subLedgerData.currency, false)}
                      </td>
                      <td style={{ width: dynamicColWidths.remarks }} className={`px-3 text-slate-700 dark:text-slate-300 text-[0.95em] leading-snug break-words ${reportCellPadClass}`} title={row.remarks}>
                        {row.remarks || <span className="text-slate-300 dark:text-slate-600 italic">—</span>}
                      </td>
                    </tr>
                  ))
                )}

                {/* Total Summary Footer Row */}
                <tr className="bg-slate-100 dark:bg-slate-800/90 font-bold text-slate-900 dark:text-white border-t-2 border-slate-400 dark:border-slate-700">
                  <td style={{ width: dynamicColWidths.sl }} className="py-2 px-1 text-center border-r border-slate-300 dark:border-slate-700 font-mono"></td>
                  <td style={{ width: dynamicColWidths.date }} className="py-2 px-1 border-r border-slate-300 dark:border-slate-700"></td>
                  <td style={{ width: dynamicColWidths.account }} className="py-2 px-2 border-r border-slate-300 dark:border-slate-700 font-black uppercase text-xs">
                    {lang === 'bn' ? 'সর্বমোট সমাপ্তি হিসাব (Total / Closing)' : 'Total / Closing Balance'}
                  </td>
                  <td style={{ width: dynamicColWidths.debit }} className="py-2 px-1 text-right border-r border-slate-300 dark:border-slate-700 font-mono font-bold text-emerald-900 dark:text-emerald-300 tabular-nums text-xs md:text-sm">
                    {formatSubLedgerNumber(
                      subLedgerData.openingBal + subLedgerData.totalPeriodDebit,
                      subLedgerData.currency,
                      false
                    )}
                  </td>
                  <td style={{ width: dynamicColWidths.credit }} className="py-2 px-1 text-right border-r border-slate-300 dark:border-slate-700 font-mono font-bold text-rose-900 dark:text-rose-300 tabular-nums text-xs md:text-sm">
                    {formatSubLedgerNumber(subLedgerData.totalPeriodCredit, subLedgerData.currency, true)}
                  </td>
                  <td style={{ width: dynamicColWidths.balance }} className="py-2 px-1 text-right border-r border-slate-300 dark:border-slate-700 font-mono font-black text-slate-900 dark:text-white tabular-nums text-sm md:text-base">
                    {formatSubLedgerNumber(subLedgerData.closingBalance, subLedgerData.currency, false)}
                  </td>
                  <td style={{ width: dynamicColWidths.remarks }} className="py-2 px-3 border-r border-slate-300 dark:border-slate-700"></td>
                </tr>
              </tbody>
            </table>

            {/* On-Screen Official Footer */}
            {pageSettings.showLetterhead && (
              <ReportOfficialFooter className="mt-0" />
            )}
          </div>
        ) : (
          /* Standard Audit Ledger Table */
          <div className="overflow-x-auto relative">
            {/* On-Screen Security Watermark */}
            {pageSettings.showWatermark && (
              <ReportWatermarkBackground
                opacity={pageSettings.watermarkOpacity}
                showWatermark={pageSettings.showWatermark}
              />
            )}

            {/* On-Screen Official Letterhead */}
            {pageSettings.showLetterhead && (
              <div className="p-4 sm:p-5 pb-2 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 relative z-10">
                <ReportLetterhead
                  title={lang === 'bn' ? 'হিসাব কিতাব — অফিসিয়াল লেনদেন অডিট ও খতিয়ান রিপোর্ট' : 'Financial Statement & Audit Ledger Report'}
                  subtitle={lang === 'bn' ? 'ব্যক্তিগত ও কর্মক্ষেত্রের সম্পূর্ণ সমন্বিত হিসাব বিবরণী' : 'Official Financial & Audit Ledger Statement'}
                  accountName={statementScopeLabel}
                  startDate={startDate}
                  endDate={endDate}
                  currency={accountFilter === 'bd-bank' ? 'BDT' : 'KWD'}
                  lang={lang}
                  logoType={pageSettings.logoType}
                  customLogoUrl={pageSettings.customLogoUrl}
                  companyName={pageSettings.companyName}
                  companyTagline={pageSettings.companyTagline}
                  companyBadge={pageSettings.companyBadge}
                  userName={themePrefs?.userName}
                  profileTitle={themePrefs?.profileTitle}
                  adaptiveDark={true}
                  onOpenLogoModal={() => setIsLogoModalOpen(true)}
                />
              </div>
            )}

            <table className="w-full text-left border-collapse border border-slate-300 dark:border-slate-700 text-xs relative z-10">
              <thead>
                <tr className="bg-[#2B6B88] dark:bg-slate-800 text-white border-b border-slate-400 dark:border-slate-700 font-bold text-[11px]">
                  <th
                    onClick={() => handleSort('date')}
                    className="py-2.5 px-3 border-r border-slate-400 dark:border-slate-700 cursor-pointer hover:bg-[#235870] dark:hover:bg-slate-700 whitespace-nowrap text-center w-28"
                  >
                    <div className="flex items-center justify-center gap-1">
                      <span>{lang === 'bn' ? 'তারিখ' : 'Date'}</span>
                      <ArrowUpDown className="w-3 h-3 text-teal-200" />
                    </div>
                  </th>
                  <th className="py-2.5 px-4 border-r border-slate-400 dark:border-slate-700 whitespace-nowrap min-w-44">
                    {lang === 'bn' ? 'অ্যাকাউন্ট / হেড' : 'Account/Head'}
                  </th>
                  <th
                    onClick={() => handleSort('category')}
                    className="py-2.5 px-4 border-r border-slate-400 dark:border-slate-700 cursor-pointer hover:bg-[#235870] dark:hover:bg-slate-700 whitespace-nowrap min-w-44"
                  >
                    <div className="flex items-center gap-1">
                      <span>{lang === 'bn' ? 'খাত / ক্যাটাগরি' : 'Category'}</span>
                      <ArrowUpDown className="w-3 h-3 text-teal-200" />
                    </div>
                  </th>
                  <th className="py-2.5 px-3 border-r border-slate-400 dark:border-slate-700 text-center whitespace-nowrap w-24">
                    {lang === 'bn' ? 'ধরণ' : 'Type'}
                  </th>
                  <th className="py-2.5 px-4 border-r border-slate-400 dark:border-slate-700 min-w-48">
                    {lang === 'bn' ? 'নোট / বিবরণ' : 'Note'}
                  </th>
                  <th
                    onClick={() => handleSort('amount')}
                    className="py-2.5 px-4 border-r border-slate-400 dark:border-slate-700 text-right cursor-pointer hover:bg-[#235870] dark:hover:bg-slate-700 whitespace-nowrap w-36"
                  >
                    <div className="flex items-center justify-end gap-1">
                      <span>{lang === 'bn' ? 'পরিমাণ' : 'Amount'}</span>
                      <ArrowUpDown className="w-3 h-3 text-teal-200" />
                    </div>
                  </th>
                  <th className="py-2.5 px-3 border-r border-slate-400 dark:border-slate-700 text-center whitespace-nowrap w-24">
                    {lang === 'bn' ? 'স্ট্যাটাস' : 'Status'}
                  </th>
                  <th className="py-2.5 px-3 text-right no-print whitespace-nowrap w-24">
                    {lang === 'bn' ? 'অ্যাকশন' : 'Action'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-slate-800 dark:text-slate-200">
                {paginatedRows.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="text-center py-16 text-slate-400 dark:text-slate-500">
                      <Filter className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-600 mb-2" />
                      <p className="font-semibold text-sm text-slate-600 dark:text-slate-300">
                        {lang === 'bn' ? 'নির্বাচিত ফিল্টারে কোনো তথ্য পাওয়া যায়নি' : 'No records match your filters'}
                      </p>
                      <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
                        {lang === 'bn' ? 'তারিখের রেঞ্জ অথবা অ্যাকাউন্ট ফিল্টার পরিবর্তন করে দেখুন' : 'Try adjusting your date range or filters'}
                      </p>
                      <button
                        onClick={handleResetFilters}
                        className="mt-3 px-3 py-1.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 rounded-lg transition-colors cursor-pointer"
                      >
                        {lang === 'bn' ? 'সকল ফিল্টার রিসেট করুন' : 'Reset all filters'}
                      </button>
                    </td>
                  </tr>
                ) : (
                  paginatedRows.map((row) => {
                    const isIncome = row.type === 'income';
                    const isExpense = row.type === 'expense';
                    const isLoan = row.type === 'loan';
                    const isTransfer = row.type === 'transfer';

                    return (
                      <tr
                        key={`${row.sourceType}-${row.id}`}
                        className="hover:bg-slate-50/80 dark:hover:bg-slate-800/70 transition-colors group cursor-pointer"
                        onClick={() => {
                          setSelectedAuditRow(row);
                          setIsVoucherModalOpen(true);
                        }}
                      >
                        {/* Date */}
                        <td className="py-2.5 px-3 whitespace-nowrap font-mono text-slate-700 dark:text-slate-300 text-center border-r border-slate-200 dark:border-slate-800 text-xs">
                          {formatDate(row.date, lang)}
                        </td>

                        {/* Account / Head */}
                        <td className="py-2.5 px-4 whitespace-nowrap border-r border-slate-200 dark:border-slate-800">
                          {(() => {
                            const badge = getHeadBadgeConfig(row.section);
                            const BadgeIcon = badge.icon;
                            return (
                              <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold border shadow-2xs ${badge.bg} ${badge.text} ${badge.border}`}>
                                <BadgeIcon className="w-3.5 h-3.5 shrink-0" />
                                <span>{lang === 'bn' ? row.sectionNameBn : row.sectionNameEn}</span>
                              </span>
                            );
                          })()}
                          {row.bankName && (
                            <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono block mt-1">
                              {row.bankName}
                            </span>
                          )}
                        </td>

                        {/* Category */}
                        <td className="py-2.5 px-4 border-r border-slate-200 dark:border-slate-800">
                          <span className="font-bold text-slate-900 dark:text-white block text-xs">
                            {lang === 'bn' ? row.categoryNameBn : row.categoryNameEn}
                          </span>
                          {row.borrowerName && (
                            <span className="text-[10px] text-indigo-700 dark:text-indigo-300 font-semibold inline-block mt-0.5 px-1.5 py-0.2 bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800/70 rounded-md">
                              {lang === 'bn' ? 'ব্যক্তি:' : 'Person:'} {row.borrowerName}
                            </span>
                          )}
                        </td>

                        {/* Type */}
                        <td className="py-2.5 px-3 border-r border-slate-200 dark:border-slate-800 text-center whitespace-nowrap">
                          <div className="flex items-center justify-center gap-1 text-xs font-bold">
                            {isIncome && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/70">
                                <TrendingUp className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                                <span>{lang === 'bn' ? 'আয় / জমা' : 'Income'}</span>
                              </span>
                            )}
                            {isExpense && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-50 dark:bg-rose-950/50 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-800/70">
                                <TrendingDown className="w-3 h-3 text-rose-600 dark:text-rose-400" />
                                <span>{lang === 'bn' ? 'ব্যয় / খরচ' : 'Expense'}</span>
                              </span>
                            )}
                            {isLoan && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/50 text-indigo-800 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/70">
                                <HandCoins className="w-3 h-3 text-indigo-600 dark:text-indigo-400" />
                                <span>{lang === 'bn' ? 'দিনার লোন' : 'Loan'}</span>
                              </span>
                            )}
                            {isTransfer && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/50 text-blue-800 dark:text-blue-300 border border-blue-200 dark:border-blue-800/70">
                                <ArrowRightLeft className="w-3 h-3 text-blue-600 dark:text-blue-400" />
                                <span>{lang === 'bn' ? 'ট্রান্সফার' : 'Transfer'}</span>
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Note */}
                        <td className="py-2.5 px-4 border-r border-slate-200 dark:border-slate-800 max-w-xs text-slate-600 dark:text-slate-300 text-xs truncate" title={row.note}>
                          {row.note || <span className="text-slate-300 dark:text-slate-600 italic">—</span>}
                        </td>

                        {/* Amount */}
                        <td className="py-2.5 px-4 border-r border-slate-200 dark:border-slate-800 text-right whitespace-nowrap font-mono tabular-nums font-bold text-sm">
                          <span
                            className={`inline-block px-2.5 py-1 rounded-lg text-xs font-black font-mono border shadow-2xs ${
                              isIncome
                                ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800'
                                : isExpense
                                ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border-rose-300 dark:border-rose-800'
                                : isLoan
                                ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-900 dark:text-indigo-300 border-indigo-300 dark:border-indigo-800'
                                : 'bg-blue-50 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 border-blue-300 dark:border-blue-800'
                            }`}
                          >
                            {isIncome ? '+' : isExpense ? '-' : ''}
                            {row.currency === 'KWD'
                              ? `${row.amount.toFixed(3)} KD`
                              : `${row.amount.toLocaleString('en-US')} ৳`}
                          </span>
                        </td>

                        {/* Status */}
                        <td className="py-2.5 px-3 border-r border-slate-200 dark:border-slate-800 text-center whitespace-nowrap text-xs">
                          {row.status ? (
                            <div className="inline-flex items-center gap-1.5 font-semibold">
                              {row.status === 'paid' ? (
                                <>
                                  <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" />
                                  <span className="text-emerald-800 dark:text-emerald-300">{lang === 'bn' ? 'Paid' : 'Paid'}</span>
                                </>
                              ) : (
                                <>
                                  <span className="w-2 h-2 rounded-full bg-amber-500 inline-block" />
                                  <span className="text-amber-800 dark:text-amber-300">{lang === 'bn' ? 'Unpaid' : 'Unpaid'}</span>
                                </>
                              )}
                            </div>
                          ) : (
                            <span className="text-slate-300 dark:text-slate-600">—</span>
                          )}
                        </td>

                        {/* Action */}
                        <td
                          className="py-2.5 px-3 text-right whitespace-nowrap no-print"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex items-center justify-end gap-1.5">
                            {row.sourceType === 'kuwait-loan' && (
                              <button
                                type="button"
                                onClick={() => toggleKuwaitLoanStatus(row.id)}
                                className={`px-2.5 py-1 text-xs font-semibold rounded-lg border transition-all cursor-pointer ${
                                  row.status === 'paid'
                                    ? 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                                    : 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600 shadow-2xs'
                                }`}
                              >
                                {row.status === 'paid'
                                  ? lang === 'bn' ? 'Unpaid করুন' : 'Mark Unpaid'
                                  : lang === 'bn' ? 'Paid করুন' : 'Mark Paid'}
                              </button>
                            )}

                            {row.sourceType === 'transaction' && row.section === 'emdad-expense' && (
                              <button
                                type="button"
                                onClick={() => togglePaymentStatus(row.id)}
                                className={`px-2.5 py-1 text-xs font-semibold rounded-lg border transition-all cursor-pointer ${
                                  row.status === 'paid'
                                    ? 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                                    : 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600 shadow-2xs'
                                }`}
                              >
                                {row.status === 'paid'
                                  ? lang === 'bn' ? 'Unpaid করুন' : 'Mark Unpaid'
                                  : lang === 'bn' ? 'Paid করুন' : 'Mark Paid'}
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => {
                                setSelectedAuditRow(row);
                                setIsVoucherModalOpen(true);
                              }}
                              className="p-1.5 text-indigo-700 dark:text-indigo-300 hover:text-indigo-900 dark:hover:text-white bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 border border-indigo-200 dark:border-indigo-800 rounded-lg transition-colors cursor-pointer shadow-2xs"
                              title={lang === 'bn' ? 'অডিট স্লিপ দেখুন ও প্রিন্ট করুন' : 'View slip'}
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>

                            <button
                              type="button"
                              onClick={() => setEditTarget({ id: row.id, sourceType: row.sourceType })}
                              className="p-1.5 text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 rounded-lg transition-colors cursor-pointer shadow-2xs"
                              title={lang === 'bn' ? 'সংশোধন / এডিট করুন' : 'Edit transaction'}
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}

                {/* Integrated Summary Footer Row */}
                {filteredRows.length > 0 && (
                  <tr className="bg-slate-100 dark:bg-slate-800/90 font-bold text-slate-900 dark:text-white border-t-2 border-slate-400 dark:border-slate-700">
                    <td className="py-3 px-3 border-r border-slate-300 dark:border-slate-700 text-center font-mono"></td>
                    <td colSpan={2} className="py-3 px-4 border-r border-slate-300 dark:border-slate-700 font-black uppercase text-xs">
                      {lang === 'bn' ? 'সর্বমোট সমাপ্তি হিসাব (Total Summary)' : 'Total Summary'}
                    </td>
                    <td className="py-3 px-3 border-r border-slate-300 dark:border-slate-700 text-center text-xs font-semibold text-slate-600 dark:text-slate-300">
                      {filteredRows.length} {lang === 'bn' ? 'টি' : 'txns'}
                    </td>
                    <td className="py-3 px-4 border-r border-slate-300 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300">
                      {lang === 'bn' ? 'সম্পূর্ণ সময়কালের সমন্বিত হিসাব' : 'Filtered Period Total'}
                    </td>
                    <td className="py-3 px-4 border-r border-slate-300 dark:border-slate-700 text-right font-mono font-black tabular-nums text-sm md:text-base text-slate-900 dark:text-white">
                      <div className="space-y-0.5">
                        {totals.bdtNet !== 0 && (
                          <div className={totals.bdtNet >= 0 ? 'text-emerald-800 dark:text-emerald-300' : 'text-rose-800 dark:text-rose-300'}>
                            {totals.bdtNet >= 0 ? '+' : ''}{totals.bdtNet.toLocaleString('en-US')} ৳
                          </div>
                        )}
                        {totals.kwdNet !== 0 && (
                          <div className={totals.kwdNet >= 0 ? 'text-emerald-800 dark:text-emerald-300' : 'text-rose-800 dark:text-rose-300'}>
                            {totals.kwdNet >= 0 ? '+' : ''}{totals.kwdNet.toFixed(3)} KD
                          </div>
                        )}
                        {totals.bdtNet === 0 && totals.kwdNet === 0 && (
                          <div className="text-slate-800 dark:text-slate-200">0.00</div>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-3 border-r border-slate-300 dark:border-slate-700 text-center text-[11px] text-slate-500 dark:text-slate-400 font-normal italic">
                      Verified
                    </td>
                    <td className="py-3 px-3 text-right no-print"></td>
                  </tr>
                )}
              </tbody>
            </table>

            {/* On-Screen Official Footer */}
            {pageSettings.showLetterhead && (
              <ReportOfficialFooter className="mt-0" />
            )}
          </div>
        )}

        {/* Pagination Footer (Only for Standard List View) */}
        {(!isSubLedgerEligible || viewMode === 'list') && totalPages > 1 && (
          <div className="p-4 border-t border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/80 flex items-center justify-between no-print">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {lang === 'bn'
                ? `দেখানো হচ্ছে: ${(currentPage - 1) * pageSize + 1} থেকে ${Math.min(currentPage * pageSize, filteredRows.length)} (মোট ${filteredRows.length}টি)`
                : `Showing ${(currentPage - 1) * pageSize + 1} to ${Math.min(currentPage * pageSize, filteredRows.length)} of ${filteredRows.length}`}
            </span>

            <div className="flex items-center gap-1.5">
              <button
                disabled={currentPage === 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1.5 text-xs font-semibold border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
              >
                {lang === 'bn' ? 'পূর্ববর্তী' : 'Previous'}
              </button>
              <span className="px-2 text-xs font-mono font-bold text-slate-700 dark:text-slate-200">
                {currentPage} / {totalPages}
              </span>
              <button
                disabled={currentPage === totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="px-3 py-1.5 text-xs font-semibold border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
              >
                {lang === 'bn' ? 'পরবর্তী' : 'Next'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 6a. Hidden DOM Height Measurer for Exact A4 Company-Letterhead Pagination */}
      <div
        ref={printMeasureRef}
        aria-hidden="true"
        className="no-print fixed top-0 -left-[99999px] opacity-0 pointer-events-none select-none bg-white text-slate-900"
        style={{
          width: `${printGeometry.printableWidthMm}mm`,
          fontSize: `${pageSettings.fontSizePt}pt`,
          fontFamily: reportFontFamilyCss,
        }}
      >
        {pageSettings.showLetterhead && (
          <div data-pm="header" className="pb-2">
            <ReportLetterhead
              accountName={
                isSubLedgerEligible && subLedgerData
                  ? subLedgerData.accountBannerTitle
                  : statementScopeLabel
              }
              startDate={startDate}
              endDate={endDate}
              currency={isSubLedgerEligible && subLedgerData ? subLedgerData.currency : accountFilter === 'bd-bank' ? 'BDT' : 'KWD'}
              logoType={pageSettings.logoType}
              customLogoUrl={pageSettings.customLogoUrl}
              companyName={pageSettings.companyName}
              companyTagline={pageSettings.companyTagline}
              companyBadge={pageSettings.companyBadge}
              userName={themePrefs?.userName}
              profileTitle={themePrefs?.profileTitle}
              lang={lang}
            />
          </div>
        )}

        <div
          style={{
            zoom: pageSettings.scale / 100,
            fontSize: `${pageSettings.fontSizePt}pt`,
            fontFamily: reportFontFamilyCss,
          }}
        >
          {isSubLedgerEligible && subLedgerData ? (
            <div className="space-y-2 w-full">
              <div data-pm="summary" className="border border-slate-300 rounded-xs bg-slate-50/90 overflow-hidden">
                <div className="bg-[#1E536E] text-white px-2.5 py-1 flex items-center justify-between text-[0.85em] font-bold tracking-wider uppercase">
                  <span>STATEMENT OF ACCOUNT — SUB LEDGER</span>
                  <span className="font-mono font-normal text-[0.8em]">{subLedgerData.currency}</span>
                </div>
                <div className="grid grid-cols-4 divide-x divide-slate-300 text-[0.85em]">
                  <div className="px-2 py-1.5">
                    <span className="text-[0.78em] uppercase text-slate-500 font-bold block">Account Holder</span>
                    <span className="font-bold text-slate-900 truncate block">{themePrefs?.userName?.trim() || 'Account Holder'}</span>
                  </div>
                  <div className="px-2 py-1.5">
                    <span className="text-[0.78em] uppercase text-slate-500 font-bold block">Account Scope</span>
                    <span className="font-bold text-slate-900 truncate block">{subLedgerData.accountBannerTitle}</span>
                  </div>
                  <div className="px-2 py-1.5">
                    <span className="text-[0.78em] uppercase text-slate-500 font-bold block">Statement Period</span>
                    <span className="font-mono font-semibold text-slate-900 block">
                      {startDate ? startDate.replace(/-/g, '/') : 'All'} — {endDate ? endDate.replace(/-/g, '/') : 'Now'}
                    </span>
                  </div>
                  <div className="px-2 py-1.5 text-right bg-slate-100/70">
                    <span className="text-[0.78em] uppercase text-slate-500 font-bold block">Closing Balance</span>
                    <span className="font-mono font-black text-slate-900">0.000</span>
                  </div>
                </div>
              </div>

              <div className="border border-slate-400 rounded-xs w-full">
                <table className="w-full text-left border-collapse text-[1em] table-fixed">
                  <colgroup>
                    <col style={{ width: dynamicColWidths.sl }} />
                    <col style={{ width: dynamicColWidths.date }} />
                    <col style={{ width: dynamicColWidths.account }} />
                    <col style={{ width: dynamicColWidths.debit }} />
                    <col style={{ width: dynamicColWidths.credit }} />
                    <col style={{ width: dynamicColWidths.balance }} />
                    <col style={{ width: dynamicColWidths.remarks }} />
                  </colgroup>
                  <thead data-pm="thead">
                    <tr className="bg-[#2B6B88] text-white border-b border-slate-400 font-bold text-[0.9em]">
                      <th rowSpan={2} style={{ width: dynamicColWidths.sl }} className={`${reportThPadClass} px-1 text-center border-r border-slate-400`}>#</th>
                      <th rowSpan={2} style={{ width: dynamicColWidths.date }} className={`${reportThPadClass} px-1 text-center border-r border-slate-400 whitespace-nowrap`}>Date</th>
                      <th rowSpan={2} style={{ width: dynamicColWidths.account }} className={`${reportThPadClass} px-2 border-r border-slate-400`}>Account</th>
                      <th colSpan={3} style={{ width: dynamicColWidths.baseColSpan }} className={`${reportThPadClass} px-1 text-center border-r border-slate-400 border-b border-slate-400 uppercase tracking-wider text-[0.85em]`}>
                        Base ({subLedgerData.currency})
                      </th>
                      <th rowSpan={2} style={{ width: dynamicColWidths.remarks }} className={`${reportThPadClass} px-2.5 text-left border-slate-400`}>Remarks</th>
                    </tr>
                    <tr className="bg-[#2B6B88] text-white border-b border-slate-400 font-bold text-[0.85em]">
                      <th style={{ width: dynamicColWidths.debit }} className={`${reportThPadClass} px-1 text-right border-r border-slate-400`}>Debit</th>
                      <th style={{ width: dynamicColWidths.credit }} className={`${reportThPadClass} px-1 text-right border-r border-slate-400`}>Credit</th>
                      <th style={{ width: dynamicColWidths.balance }} className={`${reportThPadClass} px-1 text-right border-r border-slate-400`}>Balance</th>
                    </tr>
                  </thead>
                  <tbody data-pm="opening" className={`text-[0.95em] ${pageSettings.isBold ? 'font-bold' : ''} ${pageSettings.isItalic ? 'italic' : ''}`}>
                    <tr className="bg-[#D8EEF8] font-bold text-slate-900 border-b border-slate-300">
                      <td style={{ width: dynamicColWidths.sl }} className={`${reportCellPadClass} px-1 text-center border-r border-slate-300 font-mono`}>1</td>
                      <td colSpan={6} className={`${reportCellPadClass} px-2 text-center tracking-wide font-black text-[1.05em] text-slate-900 uppercase`}>
                        {subLedgerData.accountBannerTitle}
                      </td>
                    </tr>
                    <tr className="bg-white font-medium border-b border-slate-200">
                      <td style={{ width: dynamicColWidths.sl }} className={`${reportCellPadClass} px-1 text-center border-r border-slate-200 font-mono text-slate-600`}>2</td>
                      <td style={{ width: dynamicColWidths.date }} className={`${reportCellPadClass} px-1 border-r border-slate-200 text-center font-mono text-slate-400`}>—</td>
                      <td style={{ width: dynamicColWidths.account }} className={`${reportCellPadClass} px-2 border-r border-slate-200 font-bold italic text-slate-900 whitespace-nowrap`}>
                        Opening Balance
                      </td>
                      <td style={{ width: dynamicColWidths.debit }} className={`${reportCellPadClass} px-1 text-right border-r border-slate-200 font-mono font-bold text-slate-900 tabular-nums`}>
                        {formatSubLedgerNumber(subLedgerData.openingBal, subLedgerData.currency, false)}
                      </td>
                      <td style={{ width: dynamicColWidths.credit }} className={`${reportCellPadClass} px-1 text-right border-r border-slate-200 font-mono text-slate-400 tabular-nums`}>
                        {subLedgerData.currency === 'KWD' ? '0.000' : '0.00'}
                      </td>
                      <td style={{ width: dynamicColWidths.balance }} className={`${reportCellPadClass} px-1 text-right border-r border-slate-200 font-mono font-black text-slate-900 tabular-nums`}>
                        {formatSubLedgerNumber(subLedgerData.openingBal, subLedgerData.currency, false)}
                      </td>
                      <td style={{ width: dynamicColWidths.remarks }} className={`${reportCellPadClass} px-2.5 text-slate-400 italic`}>—</td>
                    </tr>
                  </tbody>
                  <tbody className={`text-[0.95em] ${pageSettings.isBold ? 'font-bold' : ''} ${pageSettings.isItalic ? 'italic' : ''}`}>
                    {subLedgerData.rows.map((row) => (
                      <tr key={`m-sub-${row.id}`} data-pm="row" className="border-b border-slate-200">
                        <td style={{ width: dynamicColWidths.sl }} className={`${reportCellPadClass} px-1 text-center border-r border-slate-200 font-mono text-slate-600`}>{row.sl}</td>
                        <td style={{ width: dynamicColWidths.date }} className={`${reportCellPadClass} px-1 border-r border-slate-200 font-mono text-slate-700 whitespace-nowrap text-center text-[0.92em]`}>{row.formattedDate}</td>
                        <td style={{ width: dynamicColWidths.account }} className={`${reportCellPadClass} px-2 border-r border-slate-200 text-slate-900 leading-tight break-words ${pageSettings.isBold ? 'font-black' : 'font-semibold'}`}>{row.account}</td>
                        <td style={{ width: dynamicColWidths.debit }} className={`${reportCellPadClass} px-1 text-right border-r border-slate-200 font-mono tabular-nums`}>0.000</td>
                        <td style={{ width: dynamicColWidths.credit }} className={`${reportCellPadClass} px-1 text-right border-r border-slate-200 font-mono tabular-nums`}>0.000</td>
                        <td style={{ width: dynamicColWidths.balance }} className={`${reportCellPadClass} px-1 text-right border-r border-slate-200 font-mono font-black tabular-nums text-[1.03em]`}>0.000</td>
                        <td style={{ width: dynamicColWidths.remarks }} className={`${reportCellPadClass} px-2.5 text-slate-800 leading-snug break-words`}>{row.remarks || '—'}</td>
                      </tr>
                    ))}
                    <tr data-pm="total" className="bg-slate-100 font-bold text-slate-900 border-t-2 border-slate-400">
                      <td className={`${reportCellPadClass} px-1`}></td>
                      <td className={`${reportCellPadClass} px-1`}></td>
                      <td className={`${reportCellPadClass} px-2 font-black uppercase`}>Total / Closing Balance</td>
                      <td className={`${reportCellPadClass} px-1`}>0.000</td>
                      <td className={`${reportCellPadClass} px-1`}>0.000</td>
                      <td className={`${reportCellPadClass} px-1`}>0.000</td>
                      <td className={`${reportCellPadClass} px-2.5`}></td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div data-pm="signatures" className="pt-14 pb-3 px-6 flex justify-between items-end text-[0.95em] text-slate-700">
                <div className="text-center">
                  <div className="border-t-[1.5px] border-slate-500 w-56 pt-1.5 font-bold">হিসাব প্রস্তুতকারকের স্বাক্ষর</div>
                  <p className="text-[0.85em] mt-0.5">{themePrefs?.userName?.trim() || 'Prepared By'}</p>
                </div>
                <div className="text-center">
                  <div className="border-t-[1.5px] border-slate-500 w-56 pt-1.5 font-bold">অনুমোদনকারী / পরিচালক</div>
                  <p className="text-[0.85em] mt-0.5">Authorized Signatory</p>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-2.5 w-full">
              <div data-pm="summary" className="space-y-2">
                <div className="border border-slate-300 rounded-xs bg-slate-50/90 overflow-hidden">
                  <div className="bg-[#1E536E] text-white px-2.5 py-1 flex items-center justify-between text-[0.85em] font-bold tracking-wider uppercase">
                    <span>STATEMENT OF ACCOUNT</span>
                    <span className="font-mono font-normal text-[0.8em]">{new Date().toLocaleDateString('en-GB')}</span>
                  </div>
                  <div className="grid grid-cols-4 divide-x divide-slate-300 text-[0.85em]">
                    <div className="px-2 py-1.5">
                      <span className="text-[0.78em] uppercase text-slate-500 font-bold block">Account Holder</span>
                      <span className="font-bold text-slate-900 truncate block">{themePrefs?.userName?.trim() || 'Account Holder'}</span>
                    </div>
                    <div className="px-2 py-1.5">
                      <span className="text-[0.78em] uppercase text-slate-500 font-bold block">Account Scope</span>
                      <span className="font-bold text-slate-900 truncate block">{statementScopeLabel}</span>
                    </div>
                    <div className="px-2 py-1.5">
                      <span className="text-[0.78em] uppercase text-slate-500 font-bold block">Statement Period</span>
                      <span className="font-mono font-semibold text-slate-900 block">
                        {startDate && endDate ? `${startDate} — ${endDate}` : 'All Time'}
                      </span>
                    </div>
                    <div className="px-2 py-1.5">
                      <span className="text-[0.78em] uppercase text-slate-500 font-bold block">Organization</span>
                      <span className="font-semibold text-slate-900 truncate block">{themePrefs?.profileTitle?.trim() || pageSettings.companyName}</span>
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-4 gap-2 p-2.5 bg-slate-50 border border-slate-300 rounded-xs text-center text-[0.95em]">
                  <div>
                    <span className="text-[0.82em] font-bold uppercase block">Period Entries</span>
                    <span className="font-mono font-bold text-[1.15em] mt-0.5 block">0</span>
                  </div>
                  <div>
                    <span className="text-[0.82em] font-bold uppercase block">Total Credits (+)</span>
                    <span className="font-mono font-bold text-[1.15em] mt-0.5 block">0.00</span>
                  </div>
                  <div>
                    <span className="text-[0.82em] font-bold uppercase block">Total Debits (-)</span>
                    <span className="font-mono font-bold text-[1.15em] mt-0.5 block">0.00</span>
                  </div>
                  <div>
                    <span className="text-[0.82em] font-bold uppercase block">Net Balance</span>
                    <span className="font-mono font-bold text-[1.15em] mt-0.5 block">0.00</span>
                  </div>
                </div>
              </div>

              <div className="border border-slate-400 rounded-xs w-full">
                <table className="w-full text-left border-collapse text-[1em] table-fixed">
                  <colgroup>
                    <col style={{ width: dynamicStdColWidths.sl }} />
                    <col style={{ width: dynamicStdColWidths.date }} />
                    <col style={{ width: dynamicStdColWidths.account }} />
                    <col style={{ width: dynamicStdColWidths.details }} />
                    <col style={{ width: dynamicStdColWidths.type }} />
                    <col style={{ width: dynamicStdColWidths.amount }} />
                    <col style={{ width: dynamicStdColWidths.balance }} />
                    <col style={{ width: dynamicStdColWidths.status }} />
                  </colgroup>
                  <thead data-pm="thead">
                    <tr className="bg-[#2B6B88] text-white border-b border-slate-400 font-bold uppercase tracking-wider text-[0.88em]">
                      <th style={{ width: dynamicStdColWidths.sl }} className={`${reportThPadClass} px-1.5 border-r border-slate-400 text-center`}>SL</th>
                      <th style={{ width: dynamicStdColWidths.date }} className={`${reportThPadClass} px-1.5 border-r border-slate-400 whitespace-nowrap text-center`}>তারিখ</th>
                      <th style={{ width: dynamicStdColWidths.account }} className={`${reportThPadClass} px-2 border-r border-slate-400`}>অ্যাকাউন্ট / হেড</th>
                      <th style={{ width: dynamicStdColWidths.details }} className={`${reportThPadClass} px-2 border-r border-slate-400`}>খাত / বিবরণ</th>
                      <th style={{ width: dynamicStdColWidths.type }} className={`${reportThPadClass} px-1.5 border-r border-slate-400 text-center whitespace-nowrap`}>ধরণ</th>
                      <th style={{ width: dynamicStdColWidths.amount }} className={`${reportThPadClass} px-2 border-r border-slate-400 text-right whitespace-nowrap`}>পরিমাণ</th>
                      <th style={{ width: dynamicStdColWidths.balance }} className={`${reportThPadClass} px-2 border-r border-slate-400 text-right whitespace-nowrap`}>ব্যালেন্স</th>
                      <th style={{ width: dynamicStdColWidths.status }} className={`${reportThPadClass} px-1.5 text-center whitespace-nowrap`}>স্ট্যাটাস</th>
                    </tr>
                  </thead>
                  <tbody className={`divide-y divide-slate-300 text-slate-800 text-[0.95em] ${pageSettings.isBold ? 'font-bold' : ''} ${pageSettings.isItalic ? 'italic' : ''}`}>
                    {filteredRows.map((row, idx) => (
                      <tr key={`m-std-${row.id}-${idx}`} data-pm="row">
                        <td className={`${reportCellPadClass} px-1.5 font-mono text-center`}>{idx + 1}</td>
                        <td className={`${reportCellPadClass} px-1.5 font-mono whitespace-nowrap text-center text-[0.92em]`}>{row.date}</td>
                        <td className={`${reportCellPadClass} px-2 font-semibold break-words`}>
                          {lang === 'bn' ? row.sectionNameBn : row.sectionNameEn}
                          {row.bankName && <span className="block text-[0.82em]">{row.bankName}</span>}
                        </td>
                        <td className={`${reportCellPadClass} px-2 break-words`}>
                          <span className="font-bold">{lang === 'bn' ? row.categoryNameBn : row.categoryNameEn}</span>
                          {row.borrowerName && <span className="block text-[0.88em]">গ্রহীতা: {row.borrowerName}</span>}
                          {row.note && <span className="block text-[0.88em] italic">{row.note}</span>}
                        </td>
                        <td className={`${reportCellPadClass} px-1.5 text-center whitespace-nowrap text-[0.85em]`}>ধরণ</td>
                        <td className={`${reportCellPadClass} px-2 text-right font-mono whitespace-nowrap`}>0.00</td>
                        <td className={`${reportCellPadClass} px-2 text-right font-mono whitespace-nowrap`}>0.00</td>
                        <td className={`${reportCellPadClass} px-1.5 text-center whitespace-nowrap`}>Paid</td>
                      </tr>
                    ))}
                    <tr data-pm="total" className="bg-slate-100 font-bold border-t-2 border-slate-400">
                      <td className={`${reportCellPadClass} px-1.5`}></td>
                      <td className={`${reportCellPadClass} px-1.5`}></td>
                      <td colSpan={2} className={`${reportCellPadClass} px-2 font-black uppercase`}>Total / Net Balance</td>
                      <td className={`${reportCellPadClass} px-1.5 text-center text-[0.9em]`}>0 entries</td>
                      <td className={`${reportCellPadClass} px-2 text-right font-mono`}>In / Out</td>
                      <td className={`${reportCellPadClass} px-2 text-right font-mono`}>0.00</td>
                      <td className={`${reportCellPadClass} px-1.5 text-center text-[0.9em]`}>Verified</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div data-pm="signatures" className="pt-14 pb-3 px-6 flex justify-between items-end text-[0.95em] text-slate-700">
                <div className="text-center">
                  <div className="border-t-[1.5px] border-slate-500 w-56 pt-1.5 font-bold">হিসাব প্রস্তুতকারকের স্বাক্ষর</div>
                  <p className="text-[0.85em] mt-0.5">{themePrefs?.userName?.trim() || 'Prepared By'}</p>
                </div>
                <div className="text-center">
                  <div className="border-t-[1.5px] border-slate-500 w-56 pt-1.5 font-bold">অনুমোদনকারী / পরিচালক</div>
                  <p className="text-[0.85em] mt-0.5">Authorized Signatory</p>
                </div>
              </div>
            </div>
          )}
        </div>

        {pageSettings.showLetterhead && (
          <div data-pm="footer" className="pt-2">
            <ReportOfficialFooter />
          </div>
        )}
      </div>

      {/* 6. Official Printable Document (Paginated Company-Letterhead A4 Sheets: Header at Top, Footer Pinned to Bottom of EVERY Page) */}
      <div className="hidden print:block text-slate-900 bg-white p-0 w-full printable-report-wrapper relative">
        {printPageChunks.map((chunk, pageIdx) => {
          const pageSubRows = isSubLedgerEligible && subLedgerData
            ? subLedgerData.rows.slice(chunk.startIdx, chunk.endIdx)
            : [];
          const pageStdRows = !(isSubLedgerEligible && subLedgerData)
            ? filteredRows.slice(chunk.startIdx, chunk.endIdx)
            : [];
          const hasNextPage = pageIdx < printPageChunks.length - 1;

          return (
            <div
              key={`print-sheet-${pageIdx}`}
              className={`print-page-sheet relative bg-white text-slate-900 flex flex-col justify-between overflow-hidden ${
                hasNextPage ? 'has-page-break' : 'is-last-page'
              }`}
              style={{
                width: '100%',
                height: `${printGeometry.sheetHeightMm}mm`,
                fontFamily: reportFontFamilyCss,
              }}
            >
              {/* Page-scoped Security Watermark Background behind full letterhead sheet */}
              {pageSettings.showWatermark && (
                <ReportWatermarkBackground
                  opacity={pageSettings.watermarkOpacity}
                  showWatermark={pageSettings.showWatermark}
                />
              )}

              {/* Top Section: Official Letterhead + Report Body for this Page */}
              <div className="relative z-10 flex-1 flex flex-col min-h-0">
                {pageSettings.showLetterhead ? (
                  <div className="pb-2.5 shrink-0">
                    <ReportLetterhead
                      accountName={
                        isSubLedgerEligible && subLedgerData
                          ? subLedgerData.accountBannerTitle
                          : statementScopeLabel
                      }
                      startDate={startDate}
                      endDate={endDate}
                      currency={isSubLedgerEligible && subLedgerData ? subLedgerData.currency : accountFilter === 'bd-bank' ? 'BDT' : 'KWD'}
                      logoType={pageSettings.logoType}
                      customLogoUrl={pageSettings.customLogoUrl}
                      companyName={pageSettings.companyName}
                      companyTagline={pageSettings.companyTagline}
                      companyBadge={pageSettings.companyBadge}
                      userName={themePrefs?.userName}
                      profileTitle={themePrefs?.profileTitle}
                      lang={lang}
                    />
                  </div>
                ) : (
                  chunk.isFirst && (
                    <div className="border-b-2 border-slate-900 pb-4 mb-3 flex justify-between items-start shrink-0">
                      <div>
                        <div className="flex items-center gap-2.5">
                          <div className="w-9 h-9 rounded-xl bg-slate-900 text-white font-bold flex items-center justify-center text-lg">
                            ৳
                          </div>
                          <div>
                            <h1 className="text-xl font-bold uppercase tracking-tight text-slate-900">
                              {lang === 'bn' ? 'হিসাব কিতাব — অফিসিয়াল লেনদেন অডিট ও খতিয়ান রিপোর্ট' : 'Financial Statement & Audit Ledger Report'}
                            </h1>
                            <p className="text-xs text-slate-600 font-medium">
                              {themePrefs?.profileTitle?.trim() || (lang === 'bn' ? 'ব্যক্তিগত ও কর্মক্ষেত্রের সম্পূর্ণ সমন্বিত হিসাব বিবরণী' : 'Official Financial & Audit Ledger Statement')}
                            </p>
                          </div>
                        </div>

                        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-700">
                          {themePrefs?.userName?.trim() && (
                            <>
                              <span><strong>{lang === 'bn' ? 'হিসাবধারী:' : 'Account Holder:'}</strong> {themePrefs.userName}</span>
                              <span aria-hidden="true">·</span>
                            </>
                          )}
                          <span><strong>{lang === 'bn' ? 'অ্যাকাউন্ট / হেড:' : 'Account:'}</strong> {statementScopeLabel}</span>
                          <span aria-hidden="true">·</span>
                          <span><strong>{lang === 'bn' ? 'সময়কাল:' : 'Period:'}</strong> {startDate && endDate ? `${formatDate(startDate, lang)} — ${formatDate(endDate, lang)}` : (lang === 'bn' ? 'সম্পূর্ণ সময়কাল' : 'All Time')}</span>
                          <span aria-hidden="true">·</span>
                          <span><strong>{lang === 'bn' ? 'মোট লেনদেন সংখ্যা:' : 'Total Records:'}</strong> {filteredRows.length} {lang === 'bn' ? 'টি' : ''}</span>
                        </div>
                      </div>

                      <div className="text-right text-xs text-slate-700">
                        <span className="inline-block px-3 py-1 bg-slate-100 border border-slate-300 rounded font-bold uppercase tracking-wider text-[10px] mb-1">
                          Verified Audit Statement
                        </span>
                        <p className="font-mono text-[11px]">প্রিন্ট তারিখ: {new Date().toLocaleDateString('en-GB')}</p>
                        <p className="font-mono text-[10px] text-slate-500">সময়: {new Date().toLocaleTimeString('en-US')}</p>
                      </div>
                    </div>
                  )
                )}

                <div
                  className="print-report-content w-full"
                  style={{
                    zoom: pageSettings.scale / 100,
                    fontSize: `${pageSettings.fontSizePt}pt`,
                    fontFamily: reportFontFamilyCss,
                  }}
                >
                  {isSubLedgerEligible && subLedgerData ? (
                    /* ========================================================================= */
                    /* SUB LEDGER PRINT DOCUMENT                                                 */
                    /* ========================================================================= */
                    <div className="space-y-2 w-full">
                      {chunk.isFirst && (
                        <div className="border border-slate-300 rounded-xs bg-slate-50/90 overflow-hidden">
                          <div className="bg-[#1E536E] text-white px-2.5 py-1 flex items-center justify-between text-[0.85em] font-bold tracking-wider uppercase">
                            <span>{lang === 'bn' ? 'ব্যাংক-স্টেটমেন্ট স্টাইল সাব লেজার বিবরণী (STATEMENT OF ACCOUNT)' : 'STATEMENT OF ACCOUNT — SUB LEDGER'}</span>
                            <span className="font-mono font-normal text-[0.8em] text-slate-200">
                              {new Date().toLocaleDateString('en-GB')} · {subLedgerData.currency}
                            </span>
                          </div>
                          <div className="grid grid-cols-4 divide-x divide-slate-300 text-[0.85em]">
                            <div className="px-2 py-1.5">
                              <span className="text-[0.78em] uppercase text-slate-500 font-bold block">{lang === 'bn' ? 'হিসাবধারী' : 'Account Holder'}</span>
                              <span className="font-bold text-slate-900 truncate block">{themePrefs?.userName?.trim() || (lang === 'bn' ? 'ব্যক্তিগত হিসাব' : 'Account Holder')}</span>
                            </div>
                            <div className="px-2 py-1.5">
                              <span className="text-[0.78em] uppercase text-slate-500 font-bold block">{lang === 'bn' ? 'অ্যাকাউন্ট / হেড' : 'Account Scope'}</span>
                              <span className="font-bold text-slate-900 truncate block">{subLedgerData.accountBannerTitle}</span>
                            </div>
                            <div className="px-2 py-1.5">
                              <span className="text-[0.78em] uppercase text-slate-500 font-bold block">{lang === 'bn' ? 'সময়কাল' : 'Statement Period'}</span>
                              <span className="font-mono font-semibold text-slate-900 block">
                                {startDate ? startDate.replace(/-/g, '/') : 'All'} — {endDate ? endDate.replace(/-/g, '/') : 'Now'}
                              </span>
                            </div>
                            <div className="px-2 py-1.5 text-right bg-slate-100/70">
                              <span className="text-[0.78em] uppercase text-slate-500 font-bold block">{lang === 'bn' ? 'সমাপ্তি ব্যালেন্স' : 'Closing Balance'}</span>
                              <span className="font-mono font-black text-slate-900 tabular-nums">
                                {formatSubLedgerNumber(subLedgerData.closingBalance, subLedgerData.currency, false)} {subLedgerData.currency}
                              </span>
                            </div>
                          </div>
                        </div>
                      )}

                      {(pageSubRows.length > 0 || chunk.isFirst || chunk.isLast) && (
                        <div className="overflow-visible border border-slate-400 rounded-xs w-full">
                          <table className="w-full text-left border-collapse text-[1em] table-fixed">
                            <colgroup>
                              <col style={{ width: dynamicColWidths.sl }} />
                              <col style={{ width: dynamicColWidths.date }} />
                              <col style={{ width: dynamicColWidths.account }} />
                              <col style={{ width: dynamicColWidths.debit }} />
                              <col style={{ width: dynamicColWidths.credit }} />
                              <col style={{ width: dynamicColWidths.balance }} />
                              <col style={{ width: dynamicColWidths.remarks }} />
                            </colgroup>
                            <thead>
                              <tr style={{ height: 0, lineHeight: 0, padding: 0, margin: 0, border: 'none' }}>
                                <th style={{ width: dynamicColWidths.sl, height: 0, padding: 0, margin: 0, border: 'none', visibility: 'hidden' }} />
                                <th style={{ width: dynamicColWidths.date, height: 0, padding: 0, margin: 0, border: 'none', visibility: 'hidden' }} />
                                <th style={{ width: dynamicColWidths.account, height: 0, padding: 0, margin: 0, border: 'none', visibility: 'hidden' }} />
                                <th style={{ width: dynamicColWidths.debit, height: 0, padding: 0, margin: 0, border: 'none', visibility: 'hidden' }} />
                                <th style={{ width: dynamicColWidths.credit, height: 0, padding: 0, margin: 0, border: 'none', visibility: 'hidden' }} />
                                <th style={{ width: dynamicColWidths.balance, height: 0, padding: 0, margin: 0, border: 'none', visibility: 'hidden' }} />
                                <th style={{ width: dynamicColWidths.remarks, height: 0, padding: 0, margin: 0, border: 'none', visibility: 'hidden' }} />
                              </tr>
                              <tr className="bg-[#2B6B88] text-white border-b border-slate-400 font-bold text-[0.9em]">
                                <th rowSpan={2} style={{ width: dynamicColWidths.sl }} className={`${reportThPadClass} px-1 text-center border-r border-slate-400`}>#</th>
                                <th rowSpan={2} style={{ width: dynamicColWidths.date }} className={`${reportThPadClass} px-1 text-center border-r border-slate-400 whitespace-nowrap`}>Date</th>
                                <th rowSpan={2} style={{ width: dynamicColWidths.account }} className={`${reportThPadClass} px-2 border-r border-slate-400`}>Account</th>
                                <th colSpan={3} style={{ width: dynamicColWidths.baseColSpan }} className={`${reportThPadClass} px-1 text-center border-r border-slate-400 border-b border-slate-400 uppercase tracking-wider text-[0.85em]`}>
                                  Base ({subLedgerData.currency})
                                </th>
                                <th rowSpan={2} style={{ width: dynamicColWidths.remarks }} className={`${reportThPadClass} px-2.5 text-left border-slate-400`}>Remarks</th>
                              </tr>
                              <tr className="bg-[#2B6B88] text-white border-b border-slate-400 font-bold text-[0.85em]">
                                <th style={{ width: dynamicColWidths.debit }} className={`${reportThPadClass} px-1 text-right border-r border-slate-400`}>Debit</th>
                                <th style={{ width: dynamicColWidths.credit }} className={`${reportThPadClass} px-1 text-right border-r border-slate-400`}>Credit</th>
                                <th style={{ width: dynamicColWidths.balance }} className={`${reportThPadClass} px-1 text-right border-r border-slate-400`}>Balance</th>
                              </tr>
                            </thead>
                            <tbody className={`divide-y divide-slate-300 text-slate-900 text-[0.95em] ${pageSettings.isBold ? 'font-bold' : ''} ${pageSettings.isItalic ? 'italic' : ''}`}>
                              {chunk.isFirst && (
                                <>
                                  <tr className="bg-[#D8EEF8] font-bold text-slate-900 border-b border-slate-300 break-inside-avoid">
                                    <td style={{ width: dynamicColWidths.sl }} className={`${reportCellPadClass} px-1 text-center border-r border-slate-300 font-mono`}>1</td>
                                    <td colSpan={6} className={`${reportCellPadClass} px-2 text-center tracking-wide font-black text-[1.05em] text-slate-900 uppercase`}>
                                      {subLedgerData.accountBannerTitle}
                                    </td>
                                  </tr>
                                  <tr className="bg-white font-medium border-b border-slate-200 break-inside-avoid">
                                    <td style={{ width: dynamicColWidths.sl }} className={`${reportCellPadClass} px-1 text-center border-r border-slate-200 font-mono text-slate-600`}>2</td>
                                    <td style={{ width: dynamicColWidths.date }} className={`${reportCellPadClass} px-1 border-r border-slate-200 text-center font-mono text-slate-400`}>—</td>
                                    <td style={{ width: dynamicColWidths.account }} className={`${reportCellPadClass} px-2 border-r border-slate-200 font-bold italic text-slate-900 whitespace-nowrap`}>
                                      Opening Balance
                                    </td>
                                    <td style={{ width: dynamicColWidths.debit }} className={`${reportCellPadClass} px-1 text-right border-r border-slate-200 font-mono font-bold text-slate-900 tabular-nums`}>
                                      {formatSubLedgerNumber(subLedgerData.openingBal, subLedgerData.currency, false)}
                                    </td>
                                    <td style={{ width: dynamicColWidths.credit }} className={`${reportCellPadClass} px-1 text-right border-r border-slate-200 font-mono text-slate-400 tabular-nums`}>
                                      {subLedgerData.currency === 'KWD' ? '0.000' : '0.00'}
                                    </td>
                                    <td style={{ width: dynamicColWidths.balance }} className={`${reportCellPadClass} px-1 text-right border-r border-slate-200 font-mono font-black text-slate-900 tabular-nums`}>
                                      {formatSubLedgerNumber(subLedgerData.openingBal, subLedgerData.currency, false)}
                                    </td>
                                    <td style={{ width: dynamicColWidths.remarks }} className={`${reportCellPadClass} px-2.5 text-slate-400 italic`}>—</td>
                                  </tr>
                                </>
                              )}

                              {pageSubRows.map((row) => (
                                <tr key={`print-sub-${pageIdx}-${row.id}`} className="border-b border-slate-200 break-inside-avoid bg-white">
                                  <td style={{ width: dynamicColWidths.sl }} className={`${reportCellPadClass} px-1 text-center border-r border-slate-200 font-mono text-slate-600`}>
                                    {row.sl}
                                  </td>
                                  <td style={{ width: dynamicColWidths.date }} className={`${reportCellPadClass} px-1 border-r border-slate-200 font-mono text-slate-700 whitespace-nowrap text-center text-[0.92em]`}>
                                    {row.formattedDate}
                                  </td>
                                  <td style={{ width: dynamicColWidths.account }} className={`${reportCellPadClass} px-2 border-r border-slate-200 text-slate-900 leading-tight break-words ${pageSettings.isBold ? 'font-black' : 'font-semibold'}`}>
                                    {row.account}
                                  </td>
                                  <td style={{ width: dynamicColWidths.debit }} className={`${reportCellPadClass} px-1 text-right border-r border-slate-200 font-mono tabular-nums font-bold text-slate-900`}>
                                    {row.debit > 0
                                      ? formatSubLedgerNumber(row.debit, subLedgerData.currency, false)
                                      : subLedgerData.currency === 'KWD' ? '0.000' : '0.00'}
                                  </td>
                                  <td style={{ width: dynamicColWidths.credit }} className={`${reportCellPadClass} px-1 text-right border-r border-slate-200 font-mono tabular-nums font-bold text-rose-800`}>
                                    {row.credit > 0
                                      ? formatSubLedgerNumber(row.credit, subLedgerData.currency, true)
                                      : subLedgerData.currency === 'KWD' ? '0.000' : '0.00'}
                                  </td>
                                  <td style={{ width: dynamicColWidths.balance }} className={`${reportCellPadClass} px-1 text-right border-r border-slate-200 font-mono font-black tabular-nums text-[1.03em] text-slate-900`}>
                                    {formatSubLedgerNumber(row.balance, subLedgerData.currency, false)}
                                  </td>
                                  <td style={{ width: dynamicColWidths.remarks }} className={`${reportCellPadClass} px-2.5 text-slate-800 leading-snug break-words`}>
                                    {row.remarks || <span className="text-slate-300 italic">—</span>}
                                  </td>
                                </tr>
                              ))}

                              {chunk.isLast && (
                                <tr className="bg-slate-100 font-bold text-slate-900 border-t-2 border-slate-400 break-inside-avoid">
                                  <td style={{ width: dynamicColWidths.sl }} className={`${reportCellPadClass} px-1 text-center border-r border-slate-300 font-mono`}></td>
                                  <td style={{ width: dynamicColWidths.date }} className={`${reportCellPadClass} px-1 border-r border-slate-300`}></td>
                                  <td style={{ width: dynamicColWidths.account }} className={`${reportCellPadClass} px-2 border-r border-slate-300 font-black uppercase`}>
                                    {lang === 'bn' ? 'সর্বমোট সমাপ্তি হিসাব (Total / Closing)' : 'Total / Closing Balance'}
                                  </td>
                                  <td style={{ width: dynamicColWidths.debit }} className={`${reportCellPadClass} px-1 text-right border-r border-slate-300 font-mono font-bold text-emerald-900 tabular-nums text-[1.03em]`}>
                                    {formatSubLedgerNumber(
                                      subLedgerData.openingBal + subLedgerData.totalPeriodDebit,
                                      subLedgerData.currency,
                                      false
                                    )}
                                  </td>
                                  <td style={{ width: dynamicColWidths.credit }} className={`${reportCellPadClass} px-1 text-right border-r border-slate-300 font-mono font-bold text-rose-900 tabular-nums text-[1.03em]`}>
                                    {formatSubLedgerNumber(subLedgerData.totalPeriodCredit, subLedgerData.currency, true)}
                                  </td>
                                  <td style={{ width: dynamicColWidths.balance }} className={`${reportCellPadClass} px-1 text-right border-r border-slate-300 font-mono font-black text-slate-900 tabular-nums text-[1.08em]`}>
                                    {formatSubLedgerNumber(subLedgerData.closingBalance, subLedgerData.currency, false)}
                                  </td>
                                  <td style={{ width: dynamicColWidths.remarks }} className={`${reportCellPadClass} px-2.5 border-r border-slate-300`}></td>
                                </tr>
                              )}
                            </tbody>
                          </table>
                        </div>
                      )}

                      {chunk.isLast && (
                        <div className="pt-14 pb-3 px-6 flex justify-between items-end text-[0.95em] text-slate-700 break-inside-avoid print-signature-block">
                          <div className="text-center">
                            <div className="border-t-[1.5px] border-slate-500 w-56 pt-1.5 font-bold text-slate-800">হিসাব প্রস্তুতকারকের স্বাক্ষর</div>
                            <p className="text-[0.85em] text-slate-500 mt-0.5 font-medium">
                              {themePrefs?.userName?.trim() || 'Prepared By'}
                            </p>
                          </div>
                          <div className="text-center">
                            <div className="border-t-[1.5px] border-slate-500 w-56 pt-1.5 font-bold text-slate-800">অনুমোদনকারী / পরিচালক</div>
                            <p className="text-[0.85em] text-slate-500 mt-0.5 font-medium">Authorized Signatory</p>
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    /* ========================================================================= */
                    /* STANDARD FINANCIAL REPORT                                                 */
                    /* ========================================================================= */
                    <div className="space-y-2.5 w-full">
                      {chunk.isFirst && (
                        <>
                          {/* Bank-Statement Style Account Holder & Period Header Box */}
                          <div className="border border-slate-300 rounded-xs bg-slate-50/90 overflow-hidden">
                            <div className="bg-[#1E536E] text-white px-2.5 py-1 flex items-center justify-between text-[0.85em] font-bold tracking-wider uppercase">
                              <span>{lang === 'bn' ? 'ব্যাংক-স্টেটমেন্ট স্টাইল হিসাব বিবরণী (STATEMENT OF ACCOUNT)' : 'STATEMENT OF ACCOUNT'}</span>
                              <span className="font-mono font-normal text-[0.8em] text-slate-200">
                                {new Date().toLocaleDateString('en-GB')}
                              </span>
                            </div>
                            <div className="grid grid-cols-4 divide-x divide-slate-300 text-[0.85em]">
                              <div className="px-2 py-1.5">
                                <span className="text-[0.78em] uppercase text-slate-500 font-bold block">{lang === 'bn' ? 'হিসাবধারী' : 'Account Holder'}</span>
                                <span className="font-bold text-slate-900 truncate block">{themePrefs?.userName?.trim() || (lang === 'bn' ? 'ব্যক্তিগত হিসাব' : 'Account Holder')}</span>
                              </div>
                              <div className="px-2 py-1.5">
                                <span className="text-[0.78em] uppercase text-slate-500 font-bold block">{lang === 'bn' ? 'অ্যাকাউন্ট / হেড' : 'Account Scope'}</span>
                                <span className="font-bold text-slate-900 truncate block">{statementScopeLabel}</span>
                              </div>
                              <div className="px-2 py-1.5">
                                <span className="text-[0.78em] uppercase text-slate-500 font-bold block">{lang === 'bn' ? 'সময়কাল' : 'Statement Period'}</span>
                                <span className="font-mono font-semibold text-slate-900 block">
                                  {startDate && endDate ? `${startDate} — ${endDate}` : (lang === 'bn' ? 'সকল সময়' : 'All Time')}
                                </span>
                              </div>
                              <div className="px-2 py-1.5">
                                <span className="text-[0.78em] uppercase text-slate-500 font-bold block">{lang === 'bn' ? 'প্রোফাইল / প্রতিষ্ঠান' : 'Organization'}</span>
                                <span className="font-semibold text-slate-900 truncate block">{themePrefs?.profileTitle?.trim() || pageSettings.companyName}</span>
                              </div>
                            </div>
                          </div>

                          {/* 4-Column Bank Statement Summary Strip */}
                          <div className="grid grid-cols-4 gap-2 p-2.5 bg-slate-50 border border-slate-300 rounded-xs text-center text-[0.95em]">
                            <div>
                              <span className="text-[0.82em] text-slate-600 font-bold uppercase block">
                                {lang === 'bn' ? 'মোট লেনদেন' : 'Period Entries'}
                              </span>
                              <span className="font-mono font-bold text-[1.15em] text-slate-900 mt-0.5 block tabular-nums">
                                {filteredRows.length}
                              </span>
                            </div>
                            <div>
                              <span className="text-[0.82em] text-slate-600 font-bold uppercase block">
                                {lang === 'bn' ? 'মোট প্রাপ্তি (Credit +)' : 'Total Credits (+)'}
                              </span>
                              <span className="font-mono font-bold text-[1.15em] text-emerald-800 mt-0.5 block tabular-nums">
                                {totals.bdtIncome > 0 ? `+${totals.bdtIncome.toLocaleString('en-US')} ৳ ` : ''}
                                {totals.kwdIncome > 0 ? `+${totals.kwdIncome.toFixed(3)} KD` : ''}
                                {totals.bdtIncome === 0 && totals.kwdIncome === 0 ? '0.00' : ''}
                              </span>
                            </div>

                            <div>
                              <span className="text-[0.82em] text-slate-600 font-bold uppercase block">
                                {lang === 'bn' ? 'মোট খরচ (Debit -)' : 'Total Debits (-)'}
                              </span>
                              <span className="font-mono font-bold text-[1.15em] text-rose-800 mt-0.5 block tabular-nums">
                                {totals.bdtExpense > 0 ? `-${totals.bdtExpense.toLocaleString('en-US')} ৳ ` : ''}
                                {totals.kwdExpense > 0 ? `-${totals.kwdExpense.toFixed(3)} KD` : ''}
                                {totals.bdtExpense === 0 && totals.kwdExpense === 0 ? '0.00' : ''}
                              </span>
                            </div>

                            <div>
                              <span className="text-[0.82em] text-slate-600 font-bold uppercase block">
                                {lang === 'bn' ? 'সমাপ্তি ব্যালেন্স (Net)' : 'Net / Closing Balance'}
                              </span>
                              <span className="font-mono font-bold text-[1.15em] text-slate-900 mt-0.5 block tabular-nums">
                                {totals.bdtNet !== 0 ? `${totals.bdtNet >= 0 ? '+' : ''}${totals.bdtNet.toLocaleString('en-US')} ৳ ` : ''}
                                {totals.kwdNet !== 0 ? `${totals.kwdNet >= 0 ? '+' : ''}${totals.kwdNet.toFixed(3)} KD` : ''}
                                {totals.bdtNet === 0 && totals.kwdNet === 0 ? '0.00' : ''}
                              </span>
                            </div>
                          </div>
                        </>
                      )}

                      {(pageStdRows.length > 0 || chunk.isLast) && (
                        <div className="overflow-visible border border-slate-400 rounded-xs w-full">
                          <table className="w-full text-left border-collapse text-[1em] table-fixed">
                            <colgroup>
                              <col style={{ width: dynamicStdColWidths.sl }} />
                              <col style={{ width: dynamicStdColWidths.date }} />
                              <col style={{ width: dynamicStdColWidths.account }} />
                              <col style={{ width: dynamicStdColWidths.details }} />
                              <col style={{ width: dynamicStdColWidths.type }} />
                              <col style={{ width: dynamicStdColWidths.amount }} />
                              <col style={{ width: dynamicStdColWidths.balance }} />
                              <col style={{ width: dynamicStdColWidths.status }} />
                            </colgroup>
                            <thead>
                              <tr className="bg-[#2B6B88] text-white border-b border-slate-400 font-bold uppercase tracking-wider text-[0.88em]">
                                <th style={{ width: dynamicStdColWidths.sl }} className={`${reportThPadClass} px-1.5 border-r border-slate-400 text-center`}>SL</th>
                                <th style={{ width: dynamicStdColWidths.date }} className={`${reportThPadClass} px-1.5 border-r border-slate-400 whitespace-nowrap text-center`}>তারিখ</th>
                                <th style={{ width: dynamicStdColWidths.account }} className={`${reportThPadClass} px-2 border-r border-slate-400`}>অ্যাকাউন্ট / হেড</th>
                                <th style={{ width: dynamicStdColWidths.details }} className={`${reportThPadClass} px-2 border-r border-slate-400`}>খাত / বিবরণ</th>
                                <th style={{ width: dynamicStdColWidths.type }} className={`${reportThPadClass} px-1.5 border-r border-slate-400 text-center whitespace-nowrap`}>ধরণ</th>
                                <th style={{ width: dynamicStdColWidths.amount }} className={`${reportThPadClass} px-2 border-r border-slate-400 text-right whitespace-nowrap`}>পরিমাণ</th>
                                <th style={{ width: dynamicStdColWidths.balance }} className={`${reportThPadClass} px-2 border-r border-slate-400 text-right whitespace-nowrap`}>ব্যালেন্স</th>
                                <th style={{ width: dynamicStdColWidths.status }} className={`${reportThPadClass} px-1.5 text-center whitespace-nowrap`}>স্ট্যাটাস</th>
                              </tr>
                            </thead>
                            <tbody className={`divide-y divide-slate-300 text-slate-800 text-[0.95em] ${pageSettings.isBold ? 'font-bold' : ''} ${pageSettings.isItalic ? 'italic' : ''}`}>
                              {pageStdRows.map((row, idx) => {
                                const runBal = stdRunningBalMap.get(`${row.sourceType}-${row.id}`) ?? 0;
                                return (
                                  <tr key={`print-row-${pageIdx}-${row.id}-${idx}`} className="break-inside-avoid bg-white">
                                    <td className={`${reportCellPadClass} px-1.5 font-mono text-slate-500 border-r border-slate-200 text-center`}>{chunk.startIdx + idx + 1}</td>
                                    <td className={`${reportCellPadClass} px-1.5 font-mono text-slate-700 border-r border-slate-200 whitespace-nowrap text-center text-[0.92em]`}>{row.date}</td>
                                    <td className={`${reportCellPadClass} px-2 ${pageSettings.isBold ? 'font-black' : 'font-semibold'} text-slate-900 border-r border-slate-200 break-words`}>
                                      {lang === 'bn' ? row.sectionNameBn : row.sectionNameEn}
                                      {row.bankName && <span className="block text-[0.82em] text-slate-500 font-normal">{row.bankName}</span>}
                                    </td>
                                    <td className={`${reportCellPadClass} px-2 border-r border-slate-200 break-words`}>
                                      <span className={`${pageSettings.isBold ? 'font-black' : 'font-bold'} text-slate-900`}>{lang === 'bn' ? row.categoryNameBn : row.categoryNameEn}</span>
                                      {row.borrowerName && <span className="block text-[0.88em] text-indigo-800">গ্রহীতা: {row.borrowerName}</span>}
                                      {row.note && <span className="block text-[0.88em] text-slate-500 italic">{row.note}</span>}
                                    </td>
                                    <td className={`${reportCellPadClass} px-1.5 border-r border-slate-200 font-bold uppercase text-[0.85em] text-center whitespace-nowrap`}>
                                      {row.type === 'income' ? 'আয় / জমা' : row.type === 'expense' ? 'ব্যয় / খরচ' : row.type === 'loan' ? 'দিনার লোন' : 'ট্রান্সফার'}
                                    </td>
                                    <td className={`${reportCellPadClass} px-2 text-right font-mono font-bold tabular-nums text-slate-900 border-r border-slate-200 whitespace-nowrap text-[1.03em]`}>
                                      {row.type === 'income' ? '+' : row.type === 'expense' ? '-' : ''}
                                      {row.currency === 'KWD' ? `${row.amount.toFixed(3)} KD` : `${row.amount.toLocaleString('en-US')} ৳`}
                                    </td>
                                    <td className={`${reportCellPadClass} px-2 text-right font-mono font-bold tabular-nums text-slate-900 border-r border-slate-200 whitespace-nowrap text-[1.03em]`}>
                                      {row.currency === 'KWD' ? `${runBal.toFixed(3)} KD` : `${runBal.toLocaleString('en-US')} ৳`}
                                    </td>
                                    <td className={`${reportCellPadClass} px-1.5 text-center font-bold text-[0.88em] whitespace-nowrap`}>
                                      {row.status ? (
                                        <span className={row.status === 'paid' ? 'text-emerald-700' : 'text-amber-700'}>
                                          {row.status === 'paid' ? 'Paid' : 'Unpaid'}
                                        </span>
                                      ) : (
                                        '—'
                                      )}
                                    </td>
                                  </tr>
                                );
                              })}

                              {chunk.isLast && (
                                <tr className="bg-slate-100 font-bold text-slate-900 border-t-2 border-slate-400 break-inside-avoid">
                                  <td className={`${reportCellPadClass} px-1.5 text-center border-r border-slate-300 font-mono`}></td>
                                  <td className={`${reportCellPadClass} px-1.5 border-r border-slate-300`}></td>
                                  <td colSpan={2} className={`${reportCellPadClass} px-2 border-r border-slate-300 font-black uppercase`}>
                                    {lang === 'bn' ? 'সর্বমোট সমাপ্তি হিসাব (Total / Net Balance)' : 'Total / Net Balance'}
                                  </td>
                                  <td className={`${reportCellPadClass} px-1.5 border-r border-slate-300 text-center font-bold text-[0.9em]`}>
                                    {filteredRows.length} {lang === 'bn' ? 'টি এন্ট্রি' : 'entries'}
                                  </td>
                                  <td className={`${reportCellPadClass} px-2 text-right font-mono font-bold tabular-nums border-r border-slate-300 text-slate-700 whitespace-nowrap`}>
                                    In / Out Net
                                  </td>
                                  <td className={`${reportCellPadClass} px-2 text-right font-mono font-black tabular-nums text-[1.05em] border-r border-slate-300 text-slate-900 whitespace-nowrap`}>
                                    {totals.bdtNet !== 0 ? `${totals.bdtNet >= 0 ? '+' : ''}${totals.bdtNet.toLocaleString('en-US')} ৳ ` : ''}
                                    {totals.kwdNet !== 0 ? `${totals.kwdNet >= 0 ? '+' : ''}${totals.kwdNet.toFixed(3)} KD` : ''}
                                    {totals.bdtNet === 0 && totals.kwdNet === 0 ? '0.00' : ''}
                                  </td>
                                  <td className={`${reportCellPadClass} px-1.5 text-center font-bold text-[0.9em] text-slate-600`}>
                                    Verified
                                  </td>
                                </tr>
                              )}
                            </tbody>
                          </table>
                        </div>
                      )}

                      {chunk.isLast && (
                        <div className="pt-14 pb-3 px-6 flex justify-between items-end text-[0.95em] text-slate-700 break-inside-avoid print-signature-block">
                          <div className="text-center">
                            <div className="border-t-[1.5px] border-slate-500 w-56 pt-1.5 font-bold text-slate-800">হিসাব প্রস্তুতকারকের স্বাক্ষর</div>
                            <p className="text-[0.85em] text-slate-500 mt-0.5 font-medium">
                              {themePrefs?.userName?.trim() || 'Prepared By'}
                            </p>
                          </div>
                          <div className="text-center">
                            <div className="border-t-[1.5px] border-slate-500 w-56 pt-1.5 font-bold text-slate-800">অনুমোদনকারী / পরিচালক</div>
                            <p className="text-[0.85em] text-slate-500 mt-0.5 font-medium">Authorized Signatory</p>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Bottom Section: Official Letterhead Footer PINNED to the very bottom of EVERY A4 Page */}
              {pageSettings.showLetterhead && (
                <div className="relative z-10 mt-auto pt-2 shrink-0">
                  <div className="flex justify-end mb-1 px-1">
                    <span className="text-[9px] font-mono text-slate-400 font-semibold">
                      Page {pageIdx + 1} of {printPageChunks.length}
                    </span>
                  </div>
                  <ReportOfficialFooter />
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* 7. Transaction Audit Voucher Slip Modal */}
      <ReportAuditVoucherModal
        isOpen={isVoucherModalOpen}
        onClose={() => setIsVoucherModalOpen(false)}
        row={selectedAuditRow}
        lang={lang}
        onEdit={(r) => setEditTarget({ id: r.id, sourceType: r.sourceType })}
      />

      {/* 8. Universal Transaction Edit Modal */}
      <UniversalTransactionEditModal
        isOpen={!!editTarget}
        onClose={() => setEditTarget(null)}
        target={editTarget}
      />

      {/* 9. Report Logo & Branding Customization Modal */}
      <ReportLogoModal
        isOpen={isLogoModalOpen}
        onClose={() => setIsLogoModalOpen(false)}
        lang={lang}
        currentSettings={{
          logoType: pageSettings.logoType || 'default',
          customLogoUrl: pageSettings.customLogoUrl,
          companyName: pageSettings.companyName,
          companyTagline: pageSettings.companyTagline,
          companyBadge: pageSettings.companyBadge,
        }}
        onSave={handleSaveLogoSettings}
      />
    </div>
  );
};
