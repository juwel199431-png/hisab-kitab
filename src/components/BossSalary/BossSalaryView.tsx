import React, { useState, useMemo, useEffect } from 'react';
import { useFinance } from '../../context/FinanceContext';
import {
  Briefcase,
  Plus,
  Printer,
  Download,
  Trash2,
  Calendar,
  FileText,
  Search,
  CheckCircle2,
  TrendingDown,
  Receipt,
  X,
  Edit2,
  MessageCircle,
  HandCoins,
  ArrowDownLeft,
  ArrowUpRight,
  AlertTriangle,
  Users,
  CreditCard,
  Banknote,
} from 'lucide-react';
import { formatCurrency, formatDate, formatMonth } from '../../utils/formatters';
import { exportToCSV } from '../../utils/storage';
import {
  UniversalTransactionEditModal,
  UniversalEditTarget,
} from '../Common/UniversalTransactionEditModal';
import { WhatsAppImageShareModal } from '../Common/WhatsAppImageShareModal';
import { VoucherData, getWhatsAppUrl } from '../../utils/voucherImageGenerator';
import { computeIndividualLoans } from '../../utils/loanTracking';

type LedgerFilterTab = 'all' | 'expense' | 'loan_given' | 'loan_return';
type LoanModalMode = 'loan_given' | 'loan_return';
type LoanSource = 'cash' | 'bank_card';
type LoanTrackerFilter = 'all' | 'cash' | 'bank_card';

function isBossCardLoanTx(tx: {
  bossEntryKind?: string;
  bossLoanSource?: string;
}): boolean {
  return (
    (tx.bossEntryKind === 'loan_given' || tx.bossEntryKind === 'loan_return') &&
    tx.bossLoanSource === 'bank_card'
  );
}

export const BossSalaryView: React.FC = () => {
  const {
    data,
    lang,
    t,
    getNextVoucherNo,
    deleteTransaction,
    deleteBossDeposit,
    addBossDeposit,
    addTransaction,
    addCategory,
  } = useFinance();

  const currentMonthKey = useMemo(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  }, []);

  // Selected Month defaults to the current month (চলতি মাস)
  const [selectedMonth, setSelectedMonth] = useState<string>(currentMonthKey);
  const [ledgerTab, setLedgerTab] = useState<LedgerFilterTab>('all');

  // Available unique months from all Boss Salary deposits and transactions (always includes current month)
  const availableBossMonths = useMemo(() => {
    const months = new Set<string>([currentMonthKey]);
    data.bossDeposits.forEach((d) => {
      if (d.month) months.add(d.month);
    });
    data.transactions
      .filter((t) => t.section === 'boss-salary')
      .forEach((t) => {
        if (t.date) months.add(t.date.slice(0, 7));
      });
    return Array.from(months).sort().reverse();
  }, [data.bossDeposits, data.transactions, currentMonthKey]);

  const [searchQuery, setSearchQuery] = useState('');
  const [showAddDepositModal, setShowAddDepositModal] = useState(false);
  const [showAddExpenseModal, setShowAddExpenseModal] = useState(false);
  const [showLoanModal, setShowLoanModal] = useState(false);
  const [loanModalMode, setLoanModalMode] = useState<LoanModalMode>('loan_given');
  const [isStatementSlipOpen, setIsStatementSlipOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<UniversalEditTarget | null>(null);
  const [shareVoucher, setShareVoucher] = useState<VoucherData | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{
    id: string;
    kind: 'deposit' | 'transaction';
    label: string;
  } | null>(null);

  // New Deposit State
  const [depAmount, setDepAmount] = useState('');
  const [depDate, setDepDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [depMonth, setDepMonth] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  });
  const [depVoucher, setDepVoucher] = useState('');
  const [depNote, setDepNote] = useState('');

  // New Daily Expense State
  const [expAmount, setExpAmount] = useState('');
  const [expDate, setExpDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [expCatId, setExpCatId] = useState('');
  const [expVoucher, setExpVoucher] = useState('');
  const [expNote, setExpNote] = useState('');

  // Fund Loan State (Give '-' or Return '+') with Cash vs Bank Card source
  const [loanBorrower, setLoanBorrower] = useState('');
  const [loanAmount, setLoanAmount] = useState('');
  const [loanDate, setLoanDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [loanVoucher, setLoanVoucher] = useState('');
  const [loanNote, setLoanNote] = useState('');
  const [loanSource, setLoanSource] = useState<LoanSource>('cash');
  const [selectedLoanId, setSelectedLoanId] = useState<string>('');
  const [loanTrackerFilter, setLoanTrackerFilter] = useState<LoanTrackerFilter>('all');
  const [selectedPersonFilter, setSelectedPersonFilter] = useState<string>('all');
  const [loanError, setLoanError] = useState('');

  const handleOpenAddExpense = () => {
    setExpVoucher(getNextVoucherNo());
    setShowAddExpenseModal(true);
  };

  const handleOpenAddDeposit = () => {
    setDepVoucher(getNextVoucherNo());
    setShowAddDepositModal(true);
  };

  const handleOpenLoanModal = (
    mode: LoanModalMode = 'loan_given',
    prefillBorrower = '',
    prefillAmount = '',
    prefillSource: LoanSource = 'cash',
    prefillLoanId = ''
  ) => {
    setLoanModalMode(mode);
    setLoanBorrower(prefillBorrower);
    setLoanAmount(prefillAmount);
    setLoanSource(prefillSource);
    setSelectedLoanId(mode === 'loan_return' ? prefillLoanId : '');
    setLoanDate(new Date().toISOString().split('T')[0]);
    setLoanVoucher(getNextVoucherNo());
    setLoanNote('');
    setLoanError('');
    setShowLoanModal(true);
  };

  // Add custom category state inside Add Daily Expense
  const [showNewCategoryBox, setShowNewCategoryBox] = useState(false);
  const [newCatNameBn, setNewCatNameBn] = useState('');
  const [newCatNameEn, setNewCatNameEn] = useState('');

  const handleCreateCustomCategory = (e: React.MouseEvent | React.FormEvent) => {
    e.preventDefault();
    if (!newCatNameBn.trim()) return;
    const created = addCategory({
      nameBn: newCatNameBn.trim(),
      nameEn: newCatNameEn.trim() || newCatNameBn.trim(),
      type: 'expense',
      section: 'boss-salary',
      icon: 'tag',
    });
    setExpCatId(created.id);
    setNewCatNameBn('');
    setNewCatNameEn('');
    setShowNewCategoryBox(false);
  };

  // Boss categories
  const bossCategories = useMemo(() => {
    return data.categories.filter((c) => c.section === 'boss-salary');
  }, [data.categories]);

  // Set default expense category
  useEffect(() => {
    if (bossCategories.length > 0 && !expCatId) {
      setExpCatId(bossCategories[0].id);
    }
  }, [bossCategories, expCatId]);

  // Deposits for selected month
  const currentMonthDeposits = useMemo(() => {
    return data.bossDeposits.filter((d) => {
      if (selectedMonth !== 'all' && d.month !== selectedMonth) return false;
      return true;
    });
  }, [data.bossDeposits, selectedMonth]);

  const totalDeposited = useMemo(() => {
    return currentMonthDeposits.reduce((acc, d) => acc + Number(d.amount || 0), 0);
  }, [currentMonthDeposits]);

  // All boss transactions for selected month (unfiltered by search/tab for accurate KPI totals)
  const periodAllBossTransactions = useMemo(() => {
    return data.transactions
      .filter((tx) => {
        if (tx.section !== 'boss-salary') return false;
        if (selectedMonth !== 'all' && !tx.date.startsWith(selectedMonth)) return false;
        return true;
      })
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  }, [data.transactions, selectedMonth]);

  // Cash-only transactions for accurate Cash in Hand KPI totals (excludes Bank Card loans/returns)
  const periodCashBossTransactions = useMemo(() => {
    return periodAllBossTransactions.filter((tx) => !isBossCardLoanTx(tx));
  }, [periodAllBossTransactions]);

  // Accurate Period Cash Totals
  const totalRegularExpenses = useMemo(() => {
    return periodCashBossTransactions
      .filter((tx) => tx.type === 'expense' && tx.bossEntryKind !== 'loan_given')
      .reduce((acc, tx) => acc + Number(tx.amount || 0), 0);
  }, [periodCashBossTransactions]);

  const totalLoanGiven = useMemo(() => {
    return periodCashBossTransactions
      .filter((tx) => tx.type === 'expense' && tx.bossEntryKind === 'loan_given')
      .reduce((acc, tx) => acc + Number(tx.amount || 0), 0);
  }, [periodCashBossTransactions]);

  const totalLoanReturned = useMemo(() => {
    return periodCashBossTransactions
      .filter((tx) => tx.type === 'income')
      .reduce((acc, tx) => acc + Number(tx.amount || 0), 0);
  }, [periodCashBossTransactions]);

  // Separate Period Bank Card Loan Totals (Tracking only — zero impact on Cash in Hand)
  const periodCardLoanGiven = useMemo(() => {
    return periodAllBossTransactions
      .filter((tx) => isBossCardLoanTx(tx) && tx.bossEntryKind === 'loan_given')
      .reduce((acc, tx) => acc + Number(tx.amount || 0), 0);
  }, [periodAllBossTransactions]);

  const periodCardLoanReturned = useMemo(() => {
    return periodAllBossTransactions
      .filter((tx) => isBossCardLoanTx(tx) && tx.bossEntryKind === 'loan_return')
      .reduce((acc, tx) => acc + Number(tx.amount || 0), 0);
  }, [periodAllBossTransactions]);

  // Carry-forward Cash opening balance from all months prior to selectedMonth (excludes Bank Card loans)
  const previousOpeningBalance = useMemo(() => {
    if (selectedMonth === 'all') return 0;
    const prevDeposits = data.bossDeposits
      .filter((d) => {
        const m = (d.month || d.depositDate?.slice(0, 7) || '').trim();
        return m.length === 7 && m < selectedMonth;
      })
      .reduce((acc, d) => acc + Number(d.amount || 0), 0);

    const prevBossTx = data.transactions.filter((tx) => {
      if (tx.section !== 'boss-salary') return false;
      if (isBossCardLoanTx(tx)) return false;
      const m = (tx.date?.slice(0, 7) || '').trim();
      return m.length === 7 && m < selectedMonth;
    });

    const prevIn = prevBossTx
      .filter((tx) => tx.type === 'income')
      .reduce((acc, tx) => acc + Number(tx.amount || 0), 0);
    const prevOut = prevBossTx
      .filter((tx) => tx.type !== 'income')
      .reduce((acc, tx) => acc + Number(tx.amount || 0), 0);

    const net = prevDeposits + prevIn - prevOut;
    return Math.abs(net) < 0.0005 ? 0 : net;
  }, [data.bossDeposits, data.transactions, selectedMonth]);

  // Total outflow = regular expenses + cash loans given; Total inflow = opening + deposits + cash loan returns
  const totalExpensesAndLoansOut = totalRegularExpenses + totalLoanGiven;
  const rawRemainingBalance =
    previousOpeningBalance + totalDeposited + totalLoanReturned - totalExpensesAndLoansOut;
  const remainingBalance = Math.abs(rawRemainingBalance) < 0.0005 ? 0 : rawRemainingBalance;

  // All-time cash in hand (for modal live balance preview, strictly excludes Bank Card loans)
  const allTimeRemainingBalance = useMemo(() => {
    const allDeps = data.bossDeposits.reduce((acc, d) => acc + Number(d.amount || 0), 0);
    const allBossTx = data.transactions.filter(
      (tx) => tx.section === 'boss-salary' && !isBossCardLoanTx(tx)
    );
    const allIn = allBossTx
      .filter((tx) => tx.type === 'income')
      .reduce((acc, tx) => acc + Number(tx.amount || 0), 0);
    const allOut = allBossTx
      .filter((tx) => tx.type !== 'income')
      .reduce((acc, tx) => acc + Number(tx.amount || 0), 0);
    return allDeps + allIn - allOut;
  }, [data.bossDeposits, data.transactions]);

  // Individual Fund & Bank Card Loan Tracker (every single loan entry stays separate!)
  const bossLoanSummary = useMemo(() => {
    const loanTxs = data.transactions.filter(
      (tx) =>
        tx.section === 'boss-salary' &&
        (tx.bossEntryKind === 'loan_given' ||
          tx.bossEntryKind === 'loan_return' ||
          tx.type === 'income' ||
          Boolean(tx.borrowerName))
    );

    const origins = loanTxs
      .filter((tx) => !(tx.type === 'income' || tx.bossEntryKind === 'loan_return'))
      .map((tx) => {
        const name = (tx.borrowerName || '').trim() || (lang === 'bn' ? 'অজ্ঞাত ব্যক্তি' : 'Unknown');
        const source: LoanSource = isBossCardLoanTx(tx) ? 'bank_card' : 'cash';
        return {
          id: tx.id,
          groupKey: `${name.toLowerCase()}::${source}`,
          date: tx.date,
          createdAt: tx.createdAt || tx.date,
          amount: Number(tx.amount || 0),
          name,
          source,
          note: tx.note || '',
          voucherNo: tx.voucherNo || '',
        };
      });

    const repayments = loanTxs
      .filter((tx) => tx.type === 'income' || tx.bossEntryKind === 'loan_return')
      .map((tx) => {
        const name = (tx.borrowerName || '').trim() || (lang === 'bn' ? 'অজ্ঞাত ব্যক্তি' : 'Unknown');
        const source: LoanSource = isBossCardLoanTx(tx) ? 'bank_card' : 'cash';
        return {
          id: tx.id,
          groupKey: `${name.toLowerCase()}::${source}`,
          date: tx.date,
          createdAt: tx.createdAt || tx.date,
          amount: Number(tx.amount || 0),
          linkedLoanId: tx.relatedLoanId,
          name,
          source,
          note: tx.note || '',
          voucherNo: tx.voucherNo || '',
        };
      });

    const { loans: individualLoans } = computeIndividualLoans(origins, repayments);

    // Unique person names for convenient typing shortcut when giving a NEW loan
    const uniqueNamesMap = new Map<string, { name: string; preferredSource: LoanSource }>();
    for (const loan of individualLoans) {
      const key = loan.origin.name.toLowerCase();
      if (!uniqueNamesMap.has(key)) {
        uniqueNamesMap.set(key, { name: loan.origin.name, preferredSource: loan.origin.source });
      }
    }
    const uniquePersonNames = Array.from(uniqueNamesMap.values()).sort((a, b) =>
      a.name.localeCompare(b.name)
    );

    const totalAllGiven = origins.reduce((acc, o) => acc + o.amount, 0);
    const totalAllReturned = repayments.reduce((acc, r) => acc + r.amount, 0);
    const totalAllOutstanding = individualLoans.reduce((acc, l) => acc + Math.max(0, l.remaining), 0);

    const cardTotalGiven = origins
      .filter((o) => o.source === 'bank_card')
      .reduce((acc, o) => acc + o.amount, 0);
    const cardTotalReturned = repayments
      .filter((r) => r.source === 'bank_card')
      .reduce((acc, r) => acc + r.amount, 0);
    const cardTotalOutstanding = individualLoans
      .filter((l) => l.origin.source === 'bank_card')
      .reduce((acc, l) => acc + Math.max(0, l.remaining), 0);
    const hasAnyCardLoan = cardTotalGiven > 0 || cardTotalReturned > 0;

    return {
      individualLoans,
      uniquePersonNames,
      totalAllGiven,
      totalAllReturned,
      totalAllOutstanding,
      cardTotalGiven,
      cardTotalReturned,
      cardTotalOutstanding,
      hasAnyCardLoan,
    };
  }, [data.transactions, lang]);

  const sourceFilteredLoans = useMemo(() => {
    if (loanTrackerFilter === 'all') return bossLoanSummary.individualLoans;
    return bossLoanSummary.individualLoans.filter((l) => l.origin.source === loanTrackerFilter);
  }, [bossLoanSummary.individualLoans, loanTrackerFilter]);

  // Per-person total summary (e.g. Emdad Bhai total, Kazi Juwel total) respecting active source tab
  const personTotalSummary = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        name: string;
        count: number;
        totalGiven: number;
        totalReturned: number;
        totalRemaining: number;
        cashGiven: number;
        cardGiven: number;
        sourceKind: 'cash' | 'bank_card' | 'mixed';
      }
    >();

    for (const loan of sourceFilteredLoans) {
      const key = loan.origin.name.trim().toLowerCase();
      const entry = map.get(key) || {
        key,
        name: loan.origin.name.trim(),
        count: 0,
        totalGiven: 0,
        totalReturned: 0,
        totalRemaining: 0,
        cashGiven: 0,
        cardGiven: 0,
        sourceKind: 'cash' as const,
      };
      entry.count += 1;
      entry.totalGiven += loan.given;
      entry.totalReturned += loan.returned;
      entry.totalRemaining += loan.remaining;
      if (loan.origin.source === 'bank_card') entry.cardGiven += loan.given;
      else entry.cashGiven += loan.given;
      entry.sourceKind =
        entry.cashGiven > 0 && entry.cardGiven > 0
          ? 'mixed'
          : entry.cardGiven > 0
          ? 'bank_card'
          : 'cash';
      map.set(key, entry);
    }

    return Array.from(map.values()).sort((a, b) => {
      const aDue = a.totalRemaining > 0.0005 ? 1 : 0;
      const bDue = b.totalRemaining > 0.0005 ? 1 : 0;
      if (aDue !== bDue) return bDue - aDue;
      return b.totalRemaining - a.totalRemaining || b.totalGiven - a.totalGiven;
    });
  }, [sourceFilteredLoans]);

  const filteredIndividualLoans = useMemo(() => {
    if (selectedPersonFilter === 'all') return sourceFilteredLoans;
    return sourceFilteredLoans.filter(
      (l) => l.origin.name.trim().toLowerCase() === selectedPersonFilter
    );
  }, [sourceFilteredLoans, selectedPersonFilter]);

  const unpaidIndividualLoans = useMemo(() => {
    return bossLoanSummary.individualLoans.filter((l) => l.remaining > 0.0005);
  }, [bossLoanSummary.individualLoans]);

  // Filtered ledger rows (search + tab)
  const displayedTransactions = useMemo(() => {
    return periodAllBossTransactions.filter((tx) => {
      const kind: LedgerFilterTab =
        tx.type === 'income' || tx.bossEntryKind === 'loan_return'
          ? 'loan_return'
          : tx.bossEntryKind === 'loan_given'
          ? 'loan_given'
          : 'expense';

      if (ledgerTab !== 'all' && kind !== ledgerTab) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const noteMatch = tx.note?.toLowerCase().includes(q);
        const vchMatch = tx.voucherNo?.toLowerCase().includes(q);
        const catBnMatch = tx.categoryNameBn?.toLowerCase().includes(q);
        const catEnMatch = tx.categoryNameEn?.toLowerCase().includes(q);
        const borrowerMatch = tx.borrowerName?.toLowerCase().includes(q);
        if (!noteMatch && !vchMatch && !catBnMatch && !catEnMatch && !borrowerMatch) return false;
      }
      return true;
    });
  }, [periodAllBossTransactions, ledgerTab, searchQuery]);

  // Category expense breakdown for selected month (Cash only — excludes loan returns & Bank Card loans)
  const categoryExpenseBreakdown = useMemo(() => {
    const map: Record<string, { id: string; nameBn: string; nameEn: string; total: number }> = {};
    periodCashBossTransactions
      .filter((tx) => tx.type === 'expense')
      .forEach((tx) => {
        const key =
          tx.bossEntryKind === 'loan_given'
            ? 'boss-loan-given'
            : tx.categoryId || tx.categoryNameBn || 'other';
        if (!map[key]) {
          map[key] = {
            id: key,
            nameBn:
              tx.bossEntryKind === 'loan_given'
                ? 'ফান্ড থেকে লোন প্রদান'
                : tx.categoryNameBn || 'অন্যান্য',
            nameEn:
              tx.bossEntryKind === 'loan_given'
                ? 'Fund Loan Given'
                : tx.categoryNameEn || 'Other',
            total: 0,
          };
        }
        map[key].total += Number(tx.amount || 0);
      });
    return Object.values(map).sort((a, b) => b.total - a.total);
  }, [periodCashBossTransactions]);

  // WhatsApp Boss Statement Sender
  const handleSendWhatsAppBossStatement = () => {
    const monthName =
      selectedMonth === 'all'
        ? lang === 'bn'
          ? 'সকল মাস (সর্বমোট)'
          : 'All Months'
        : formatMonth(selectedMonth, lang);
    const lines = categoryExpenseBreakdown
      .map((c) => `• ${lang === 'bn' ? c.nameBn : c.nameEn}: ${c.total.toFixed(3)} KD`)
      .join('\n');

    const loanLineBn =
      totalLoanGiven > 0 || totalLoanReturned > 0
        ? `\n• ক্যাশ ফান্ড থেকে লোন প্রদান (-): ${totalLoanGiven.toFixed(3)} KD\n• ক্যাশে লোন ফেরত / আদায় (+): ${totalLoanReturned.toFixed(3)} KD`
        : '';
    const loanLineEn =
      totalLoanGiven > 0 || totalLoanReturned > 0
        ? `\n• Cash Loans Given (-): ${totalLoanGiven.toFixed(3)} KD\n• Cash Loans Returned (+): ${totalLoanReturned.toFixed(3)} KD`
        : '';

    const cardNoteBn =
      periodCardLoanGiven > 0 || periodCardLoanReturned > 0
        ? `\n\n[নোট - ব্যাংক কার্ড লোন (ক্যাশের বাইরে)]\n• কার্ড থেকে লোন প্রদান: ${periodCardLoanGiven.toFixed(3)} KD\n• কার্ডে লোন ফেরত: ${periodCardLoanReturned.toFixed(3)} KD`
        : '';
    const cardNoteEn =
      periodCardLoanGiven > 0 || periodCardLoanReturned > 0
        ? `\n\n[Note - Bank Card Loans (Outside Cash)]\n• Given from Card: ${periodCardLoanGiven.toFixed(3)} KD\n• Returned to Card: ${periodCardLoanReturned.toFixed(3)} KD`
        : '';

    const prevLineBn =
      selectedMonth !== 'all'
        ? `• আগের মাসের ব্যালেন্স (জের): ${previousOpeningBalance >= 0 ? '+' : ''}${previousOpeningBalance.toFixed(3)} KD\n`
        : '';
    const prevLineEn =
      selectedMonth !== 'all'
        ? `• Previous Balance (Opening): ${previousOpeningBalance >= 0 ? '+' : ''}${previousOpeningBalance.toFixed(3)} KD\n`
        : '';

    const message =
      lang === 'bn'
        ? `সালামু আলাইকুম শাকের ভাই।\n${monthName} হিসাব বিবরণী:\n\n${prevLineBn}• মোট বেতন জমা (+): ${totalDeposited.toFixed(3)} KD\n• দৈনিক খরচ (-): ${totalRegularExpenses.toFixed(3)} KD${loanLineBn}\n• বর্তমানে হাতে নগদ ব্যালেন্স: ${remainingBalance.toFixed(3)} KD\n\nখাতওয়ারী বিবরণ:\n${lines || 'কোনো খরচ লিপিবদ্ধ হয়নি'}${cardNoteBn}\n\nধন্যবাদ - জুয়েল`
        : `Assalamu Alaikum Shaker Bhai.\nStatement for ${monthName}:\n\n${prevLineEn}• Salary Received (+): ${totalDeposited.toFixed(3)} KD\n• Regular Expenses (-): ${totalRegularExpenses.toFixed(3)} KD${loanLineEn}\n• Net Cash in Hand: ${remainingBalance.toFixed(3)} KD\n\nBreakdown:\n${lines || 'No expenses logged'}${cardNoteEn}\n\nThank you - Juwel`;

    const url = getWhatsAppUrl(undefined, message);
    const a = document.createElement('a');
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  // Handle Add Deposit
  const handleDepositSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseFloat(depAmount);
    if (isNaN(parsed) || parsed <= 0) return;

    addBossDeposit({
      month: depMonth,
      depositDate: depDate,
      amount: parsed,
      currency: 'KWD',
      receiptNumber: depVoucher.trim() || undefined,
      note: depNote.trim() || undefined,
    });

    setDepAmount('');
    setDepVoucher('');
    setDepNote('');
    setShowAddDepositModal(false);
  };

  // Handle Add Daily Expense
  const handleExpenseSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseFloat(expAmount);
    if (isNaN(parsed) || parsed <= 0) return;

    const cat = data.categories.find((c) => c.id === expCatId);

    addTransaction({
      section: 'boss-salary',
      type: 'expense',
      bossEntryKind: 'expense',
      date: expDate,
      amount: parsed,
      currency: 'KWD',
      categoryId: cat?.id,
      categoryNameBn: cat?.nameBn,
      categoryNameEn: cat?.nameEn,
      voucherNo: expVoucher.trim() || undefined,
      note: expNote.trim() || undefined,
    });

    setExpAmount('');
    setExpVoucher('');
    setExpNote('');
    setShowAddExpenseModal(false);
  };

  // Handle Fund Loan Submit (Give '-' or Return '+')
  const handleLoanSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLoanError('');
    const parsed = parseFloat(loanAmount);
    if (!loanBorrower.trim()) {
      setLoanError(lang === 'bn' ? 'ব্যক্তির বা গ্রহীতার নাম লিখুন' : 'Please enter borrower name');
      return;
    }
    if (isNaN(parsed) || parsed <= 0) {
      setLoanError(lang === 'bn' ? 'সঠিক পরিমাণ (০ এর বেশি) লিখুন' : 'Enter a valid amount > 0');
      return;
    }

    const isReturn = loanModalMode === 'loan_return';
    const isCard = loanSource === 'bank_card';
    const matchedTargetLoan = isReturn && selectedLoanId
      ? bossLoanSummary.individualLoans.find((l) => l.origin.id === selectedLoanId)
      : undefined;

    addTransaction({
      section: 'boss-salary',
      type: isReturn ? 'income' : 'expense',
      bossEntryKind: isReturn ? 'loan_return' : 'loan_given',
      bossLoanSource: matchedTargetLoan ? matchedTargetLoan.origin.source : loanSource,
      borrowerName: matchedTargetLoan ? matchedTargetLoan.origin.name : loanBorrower.trim(),
      relatedLoanId: isReturn && selectedLoanId ? selectedLoanId : undefined,
      date: loanDate,
      amount: parsed,
      currency: 'KWD',
      categoryNameBn: isReturn
        ? isCard
          ? 'লোন ফেরত (ব্যাংক কার্ড)'
          : 'লোন ফেরত / আদায়'
        : isCard
        ? 'লোন প্রদান (ব্যাংক কার্ড)'
        : 'ফান্ড থেকে লোন প্রদান',
      categoryNameEn: isReturn
        ? isCard
          ? 'Loan Returned (Bank Card)'
          : 'Loan Returned / Collected'
        : isCard
        ? 'Loan Given (Bank Card)'
        : 'Fund Loan Given',
      voucherNo: loanVoucher.trim() || undefined,
      note:
        loanNote.trim() ||
        (matchedTargetLoan?.origin.note
          ? lang === 'bn'
            ? `${matchedTargetLoan.origin.note} — ফেরত`
            : `Return: ${matchedTargetLoan.origin.note}`
          : undefined),
    });

    setShowLoanModal(false);
    setLoanBorrower('');
    setLoanAmount('');
    setLoanNote('');
    setSelectedLoanId('');
    setLoanSource('cash');
  };

  // Confirm Deletion
  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    if (deleteTarget.kind === 'deposit') {
      deleteBossDeposit(deleteTarget.id);
    } else {
      deleteTransaction(deleteTarget.id);
    }
    setDeleteTarget(null);
  };

  // Export CSV
  const handleExportCSV = () => {
    const headers = [
      lang === 'bn' ? 'তারিখ' : 'Date',
      lang === 'bn' ? 'ভাউচার / মেমো #' : 'Voucher #',
      lang === 'bn' ? 'ধরণ / খাত' : 'Type / Category',
      lang === 'bn' ? 'ব্যক্তি (লোন)' : 'Person (Loan)',
      lang === 'bn' ? 'বিবরণ / মালামাল' : 'Description',
      lang === 'bn' ? 'জমা / ফেরত (+ KWD)' : 'Inflow (+ KWD)',
      lang === 'bn' ? 'খরচ / লোন প্রদান (- KWD)' : 'Outflow (- KWD)',
    ];

    const rows = displayedTransactions.map((tx) => {
      const isCard = isBossCardLoanTx(tx);
      const isInflow = tx.type === 'income';
      return [
        tx.date,
        tx.voucherNo || '',
        lang === 'bn' ? tx.categoryNameBn || '' : tx.categoryNameEn || tx.categoryNameBn || '',
        tx.borrowerName || '',
        `${isCard ? '[Bank Card - Outside Cash] ' : ''}${tx.note || ''}`.trim(),
        isCard ? '0.000' : isInflow ? tx.amount.toFixed(3) : '0.000',
        isCard ? '0.000' : !isInflow ? tx.amount.toFixed(3) : '0.000',
      ];
    });

    rows.push([
      'SUMMARY',
      selectedMonth !== 'all' ? `Prev Bal: ${previousOpeningBalance.toFixed(3)} KD` : '',
      `Salary: +${totalDeposited.toFixed(3)} KD`,
      `Cash Loan Rtn: +${totalLoanReturned.toFixed(3)} KD`,
      `Exp: -${totalRegularExpenses.toFixed(3)} | Cash Loan Out: -${totalLoanGiven.toFixed(3)}${
        periodCardLoanGiven > 0 || periodCardLoanReturned > 0
          ? ` | Card Loan (No Cash): Out ${periodCardLoanGiven.toFixed(3)} / Rtn ${periodCardLoanReturned.toFixed(3)}`
          : ''
      }`,
      (previousOpeningBalance + totalDeposited + totalLoanReturned).toFixed(3),
      `Bal: ${remainingBalance.toFixed(3)} KD`,
    ]);

    exportToCSV(`Shaker-Bhai-Salary-Statement-${selectedMonth}`, [headers, ...rows]);
  };

  const handlePrint = () => {
    window.print();
  };

  const parsedLoanAmountNum = parseFloat(loanAmount);
  const validLoanPreviewNum = !isNaN(parsedLoanAmountNum) && parsedLoanAmountNum > 0 ? parsedLoanAmountNum : 0;
  const projectedBalanceAfterLoan =
    loanModalMode === 'loan_return'
      ? allTimeRemainingBalance + validLoanPreviewNum
      : allTimeRemainingBalance - validLoanPreviewNum;

  return (
    <div className="space-y-6">
      {/* Official Print Statement Header (Visible only in print / PDF generation) */}
      <div className="hidden print:block p-6 border-b-2 border-slate-900 mb-6">
        <div className="flex justify-between items-start">
          <div>
            <h1 className="text-2xl font-bold uppercase tracking-wider text-slate-900">
              Shaker Bhai Salary & Expense Statement
            </h1>
            <p className="text-xs text-slate-600 font-semibold mt-1">
              শাকের ভাই এর মাসিক বেতন প্রাপ্তি, লোন ও খরচ বিবরণী — Period:{' '}
              {selectedMonth === 'all' ? 'All Months' : formatMonth(selectedMonth, lang)}
            </p>
          </div>
          <div className="text-right text-xs text-slate-700">
            <p className="font-bold">CURRENCY: KWD (Kuwaiti Dinar)</p>
            <p>Generated: {new Date().toLocaleDateString('en-GB')}</p>
          </div>
        </div>

        {/* Financial Summary Box for Shaker Bhai */}
        <div className="grid grid-cols-5 gap-3 mt-6 p-4 bg-slate-50 border border-slate-300 rounded-lg text-center">
          <div className="border-r border-slate-300">
            <p className="text-[11px] text-slate-500 font-bold uppercase">Prev. Balance</p>
            <p className="text-base font-bold font-mono mt-1 text-slate-800">
              {selectedMonth === 'all' ? '0.000 KD' : `${previousOpeningBalance >= 0 ? '+' : ''}${previousOpeningBalance.toFixed(3)} KD`}
            </p>
          </div>
          <div className="border-r border-slate-300">
            <p className="text-[11px] text-slate-500 font-bold uppercase">Salary Received (+)</p>
            <p className="text-base font-bold font-mono mt-1 text-slate-900">{totalDeposited.toFixed(3)} KD</p>
          </div>
          <div className="border-r border-slate-300">
            <p className="text-[11px] text-slate-500 font-bold uppercase">Regular Expenses (-)</p>
            <p className="text-base font-bold font-mono mt-1 text-rose-800">{totalRegularExpenses.toFixed(3)} KD</p>
          </div>
          <div className="border-r border-slate-300">
            <p className="text-[11px] text-slate-500 font-bold uppercase">Loans Out / Rtn (-/+)</p>
            <p className="text-xs font-bold font-mono mt-1 text-slate-800">
              -{totalLoanGiven.toFixed(3)} / +{totalLoanReturned.toFixed(3)} KD
            </p>
          </div>
          <div>
            <p className="text-[11px] text-slate-500 font-bold uppercase">Cash Remaining</p>
            <p className="text-base font-bold font-mono mt-1 text-emerald-800">{remainingBalance.toFixed(3)} KD</p>
          </div>
        </div>
      </div>

      {/* Top Banner & Control Zone */}
      <div className="bg-white dark:bg-slate-900 rounded-xl p-5 border border-slate-200 dark:border-slate-800 shadow-2xs no-print transition-colors">
        {/* Top Header Row: Title + Month Selector */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200/80 dark:border-indigo-800/60 text-indigo-700 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <Briefcase className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white tracking-tight truncate">
                {lang === 'bn' ? 'শাকের ভাই এর বেতন হিসাব' : 'Shaker Bhai Salary & Expense Ledger'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                {lang === 'bn'
                  ? 'মাসিক বেতন জমা, দৈনিক খরচ এবং অবশিষ্ট নগদ ব্যালেন্সের হিসাব ও স্টেটমেন্ট'
                  : 'Monthly salary received, daily expenses, and remaining cash balance'}
              </p>
            </div>
          </div>

          {/* Smart Month Filter Picker */}
          <div className="flex items-center gap-2 shrink-0 self-start sm:self-center">
            <div className="relative flex items-center gap-2 bg-slate-50 dark:bg-slate-800/90 hover:bg-slate-100 dark:hover:bg-slate-800 px-3 h-9 rounded-lg border border-slate-200 dark:border-slate-700 transition-colors">
              <Calendar className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0 pointer-events-none" />
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                aria-label={lang === 'bn' ? 'মাস নির্বাচন করুন' : 'Select Month'}
                className="bg-transparent font-semibold text-slate-800 dark:text-slate-100 focus:outline-hidden text-xs cursor-pointer pr-1"
              >
                {availableBossMonths.map((m) => (
                  <option key={m} value={m} className="dark:bg-slate-900">
                    {formatMonth(m, lang)}
                    {m === currentMonthKey ? (lang === 'bn' ? ' (চলতি মাস)' : ' (Current)') : ''}
                  </option>
                ))}
                <option value="all" className="dark:bg-slate-900">
                  {lang === 'bn' ? 'সকল মাসের হিসাব (সর্বমোট)' : 'All Months (Total)'}
                </option>
              </select>
            </div>
          </div>
        </div>

        {/* Organized Action & Report Toolbar */}
        <div className="pt-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Left Group: Statement, WhatsApp & Print/PDF */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setIsStatementSlipOpen(true)}
              className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300 bg-indigo-50/80 dark:bg-indigo-950/50 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 border border-indigo-200/80 dark:border-indigo-800/70 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
              title={lang === 'bn' ? 'শাকের ভাইয়ের জন্য মান্থলি স্টেটমেন্ট স্লিপ তৈরি করুন' : 'Boss Monthly Statement Slip'}
            >
              <FileText className="w-3.5 h-3.5 shrink-0" />
              <span>{lang === 'bn' ? 'বস মান্থলি স্লিপ' : 'Boss Monthly Slip'}</span>
            </button>

            <button
              type="button"
              onClick={handleSendWhatsAppBossStatement}
              className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors shadow-2xs cursor-pointer whitespace-nowrap shrink-0"
              title={lang === 'bn' ? 'পুরো মাসের হিসাব সরাসরি হোয়াটসঅ্যাপে পাঠান' : 'Send Full Statement to WhatsApp'}
            >
              <MessageCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{lang === 'bn' ? 'হোয়াটসঅ্যাপ' : 'WhatsApp'}</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
              title={lang === 'bn' ? 'সরাসরি প্রিন্ট বা PDF ফাইল সেভ করুন' : 'Print or Save PDF'}
            >
              <Printer className="w-3.5 h-3.5 text-slate-500 dark:text-slate-300 shrink-0" />
              <span>{lang === 'bn' ? 'প্রিন্ট / PDF' : 'Print / PDF'}</span>
            </button>
          </div>

          {/* Right Group: Primary Transaction Actions */}
          <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleOpenAddDeposit}
              className="inline-flex items-center justify-center gap-1.5 h-9 px-4 text-xs font-bold text-emerald-800 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 border border-emerald-300 dark:border-emerald-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span>{lang === 'bn' ? 'বেতন জমা (+)' : 'Salary Deposit (+)'}</span>
            </button>

            <button
              type="button"
              onClick={handleOpenAddExpense}
              className="inline-flex items-center justify-center gap-1.5 h-9 px-4 text-xs font-bold text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg transition-colors shadow-2xs cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>{lang === 'bn' ? 'দৈনিক খরচ (-)' : 'Daily Expense (-)'}</span>
            </button>
          </div>
        </div>

        {/* 4 Core Financial Balance KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 pt-5">
          {/* Card 1: Total Salary Deposited (+ Loan Returns) */}
          <div className="bg-linear-to-br from-emerald-600 via-teal-600 to-emerald-800 text-white rounded-2xl p-4.5 border border-emerald-400/30 shadow-md shadow-emerald-500/15 hover:shadow-lg hover:-translate-y-0.5 transition-all duration-150 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between text-emerald-100 text-[11px] font-bold uppercase tracking-wider">
                <span>{lang === 'bn' ? 'বেতন জমা প্রাপ্তি (+)' : 'Salary Deposited (+)'}</span>
                <span className="text-[10px] bg-white/20 text-white px-2 py-0.5 rounded-full font-mono backdrop-blur-xs">
                  {selectedMonth === 'all' ? (lang === 'bn' ? 'সর্বমোট' : 'ALL') : selectedMonth}
                </span>
              </div>
              <p className="text-2xl font-bold font-mono tabular-nums mt-2 text-white drop-shadow-xs">
                {formatCurrency(totalDeposited, 'KWD', lang)}
              </p>
            </div>
            <p className="text-[11px] text-emerald-100/90 mt-2 font-medium">
              {totalLoanReturned > 0
                ? lang === 'bn'
                  ? `✓ +লোন ফেরত আদায়: +${totalLoanReturned.toFixed(3)} KD`
                  : `✓ +Loan Returned: +${totalLoanReturned.toFixed(3)} KD`
                : currentMonthDeposits.length > 0
                ? lang === 'bn'
                  ? `✓ মোট ${currentMonthDeposits.length}টি জমা এন্ট্রি লিপিবদ্ধ`
                  : `✓ ${currentMonthDeposits.length} deposit records`
                : lang === 'bn'
                ? 'এই মাসে এখনো বেতন রেকর্ড যোগ হয়নি'
                : 'No deposit added for this month'}
            </p>
          </div>

          {/* Card 2: Total Regular Expenses (-) */}
          <div className="bg-linear-to-br from-rose-600 via-red-600 to-rose-800 text-white rounded-2xl p-4.5 border border-rose-400/30 shadow-md shadow-rose-500/15 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between text-rose-100 text-[11px] font-bold uppercase tracking-wider">
                <span>{lang === 'bn' ? 'দৈনিক সাইট খরচ (-)' : 'Regular Expenses (-)'}</span>
                <TrendingDown className="w-4 h-4 text-rose-200" />
              </div>
              <p className="text-2xl font-bold font-mono tabular-nums mt-2 text-white drop-shadow-xs">
                {formatCurrency(totalRegularExpenses, 'KWD', lang)}
              </p>
            </div>
            <p className="text-[11px] text-rose-100/90 mt-2 font-medium">
              {lang === 'bn'
                ? `⚡ মোট ${periodAllBossTransactions.filter((tx) => tx.type === 'expense' && tx.bossEntryKind !== 'loan_given').length}টি খরচের ভাউচার`
                : `⚡ ${periodAllBossTransactions.filter((tx) => tx.type === 'expense' && tx.bossEntryKind !== 'loan_given').length} expense vouchers`}
            </p>
          </div>

          {/* Card 3: Fund Loans Given (-) & Returned (+) */}
          <button
            type="button"
            onClick={() =>
              handleOpenLoanModal(bossLoanSummary.totalAllOutstanding > 0 ? 'loan_return' : 'loan_given')
            }
            className="text-left bg-linear-to-br from-amber-500 via-orange-600 to-amber-700 text-white rounded-2xl p-4.5 border border-amber-300/30 shadow-md shadow-amber-500/15 hover:shadow-lg hover:-translate-y-0.5 transition-all duration-150 flex flex-col justify-between cursor-pointer"
          >
            <div>
              <div className="flex items-center justify-between text-amber-100 text-[11px] font-bold uppercase tracking-wider">
                <span>{lang === 'bn' ? 'ফান্ড লোন পাওনা (বাকি)' : 'Active Fund Loans'}</span>
                <HandCoins className="w-4 h-4 text-amber-100" />
              </div>
              <p className="text-2xl font-bold font-mono tabular-nums mt-2 text-white drop-shadow-xs">
                {formatCurrency(bossLoanSummary.totalAllOutstanding, 'KWD', lang)}
              </p>
            </div>
            <p className="text-[11px] text-amber-100/95 mt-2 font-medium font-mono">
              {lang === 'bn'
                ? `প্রদান (-): ${totalLoanGiven.toFixed(3)} • ফেরত (+): ${totalLoanReturned.toFixed(3)}`
                : `Out (-): ${totalLoanGiven.toFixed(3)} • Rtn (+): ${totalLoanReturned.toFixed(3)}`}
            </p>
          </button>

          {/* Card 4: Exact Remaining Balance */}
          <div
            className={`rounded-2xl p-4.5 border shadow-md flex flex-col justify-between text-white ${
              remainingBalance >= 0
                ? 'bg-linear-to-br from-indigo-600 via-blue-600 to-indigo-800 border-indigo-400/30 shadow-indigo-500/15'
                : 'bg-linear-to-br from-amber-600 via-orange-600 to-red-700 border-amber-400/30 shadow-orange-500/15'
            }`}
          >
            <div>
              <div className="flex items-center justify-between opacity-90 text-[11px] font-bold uppercase tracking-wider">
                <span>{lang === 'bn' ? 'অবশিষ্ট ব্যালেন্স (হাতে ক্যাশ)' : 'Remaining Cash Balance'}</span>
                <CheckCircle2 className="w-4 h-4 text-white" />
              </div>
              <p className="text-2xl font-bold font-mono tabular-nums mt-2 text-white drop-shadow-xs">
                {formatCurrency(remainingBalance, 'KWD', lang)}
              </p>
            </div>
            <p className="text-[11px] text-white/90 mt-2 font-medium">
              {selectedMonth !== 'all'
                ? lang === 'bn'
                  ? `আগের জের: ${previousOpeningBalance >= 0 ? '+' : ''}${previousOpeningBalance.toFixed(3)} KD • জমা − খরচ`
                  : `Prev: ${previousOpeningBalance >= 0 ? '+' : ''}${previousOpeningBalance.toFixed(3)} KD • Net Cash`
                : remainingBalance >= 0
                ? lang === 'bn'
                  ? '💼 জমা + লোন ফেরত − খরচ − লোন'
                  : '💼 Deposit + Returns − Expenses − Loans'
                : lang === 'bn'
                ? '⚠️ সতর্কতা: ব্যালেন্স মাইনাস হয়েছে!'
                : '⚠️ Warning: Deficit balance'}
            </p>
          </div>
        </div>
      </div>

      {/* Shaker Bhai Fund Loans Tracker Section */}
      <div className="bg-white dark:bg-slate-900 rounded-xl p-4 sm:p-5 border border-amber-200/80 dark:border-amber-900/50 shadow-2xs no-print transition-colors">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-100 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
              <Users className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {lang === 'bn' ? 'শাকের ভাই ফান্ড ও ব্যাংক কার্ড লোন ট্র্যাকার' : 'Shaker Bhai Cash & Bank Card Loan Tracker'}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {lang === 'bn'
                  ? 'ক্যাশ লোন ক্যাশ ব্যালেন্সে যোগ/বিয়োগ হয়; ব্যাংক কার্ড লোন ক্যাশের বাইরে শুধু ট্র্যাক হয়'
                  : 'Cash loans affect Cash in Hand; Bank Card loans are tracking-only outside Cash'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Source Filter Tabs */}
            <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-bold">
              {(
                [
                  { id: 'all', bn: 'সব লোন', en: 'All' },
                  { id: 'cash', bn: 'ক্যাশ', en: 'Cash' },
                  { id: 'bank_card', bn: 'ব্যাংক কার্ড', en: 'Bank Card' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setLoanTrackerFilter(tab.id)}
                  className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                    loanTrackerFilter === tab.id
                      ? tab.id === 'bank_card'
                        ? 'bg-sky-600 text-white shadow-2xs'
                        : 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {lang === 'bn' ? tab.bn : tab.en}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => handleOpenLoanModal('loan_given', '', '', loanTrackerFilter === 'bank_card' ? 'bank_card' : 'cash')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 rounded-lg transition-colors shadow-2xs cursor-pointer"
            >
              <ArrowUpRight className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'লোন দিন' : 'Give Loan'}</span>
            </button>
            <button
              type="button"
              onClick={() => handleOpenLoanModal('loan_return', '', '', loanTrackerFilter === 'bank_card' ? 'bank_card' : 'cash')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors shadow-2xs cursor-pointer"
            >
              <ArrowDownLeft className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'লোন ফেরত' : 'Collect Return'}</span>
            </button>
          </div>
        </div>

        {/* Separate Bank Card Loan Summary Strip (Outside Cash in Hand) */}
        {bossLoanSummary.hasAnyCardLoan && (
          <div className="mt-3 px-3.5 py-2.5 rounded-xl bg-sky-50/80 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800/70 flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex items-center gap-2 font-bold text-sky-900 dark:text-sky-200">
              <CreditCard className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
              <span>
                {lang === 'bn'
                  ? 'ব্যাংক কার্ড লোন ট্র্যাকিং (ক্যাশের বাইরে):'
                  : 'Bank Card Loan Tracker (Outside Cash):'}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-3 font-mono font-bold">
              <span className="text-sky-800 dark:text-sky-300">
                {lang === 'bn' ? 'প্রদান' : 'Given'}: {bossLoanSummary.cardTotalGiven.toFixed(3)} KD
              </span>
              <span className="text-emerald-700 dark:text-emerald-400">
                {lang === 'bn' ? 'ফেরত' : 'Returned'}: {bossLoanSummary.cardTotalReturned.toFixed(3)} KD
              </span>
              <span className="text-rose-700 dark:text-rose-400">
                {lang === 'bn' ? 'বাকি' : 'Due'}: {bossLoanSummary.cardTotalOutstanding.toFixed(3)} KD
              </span>
            </div>
          </div>
        )}

        {/* Person-wise Total Loan Summary (e.g. Emdad Bhai total, Kazi Juwel total) */}
        {personTotalSummary.length > 0 && (
          <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                <span>
                  {lang === 'bn'
                    ? 'ব্যক্তি অনুযায়ী মোট লোন (টোটাল হিসাব)'
                    : 'Total Loan by Person'}
                </span>
              </h4>
              {selectedPersonFilter !== 'all' && (
                <button
                  type="button"
                  onClick={() => setSelectedPersonFilter('all')}
                  className="text-[11px] font-bold text-indigo-700 dark:text-indigo-400 hover:underline cursor-pointer"
                >
                  {lang === 'bn' ? 'সব ব্যক্তি দেখান ✕' : 'Show All People ✕'}
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {personTotalSummary.map((p) => {
                const isSelected = selectedPersonFilter === p.key;
                const hasDue = p.totalRemaining > 0.0005;
                return (
                  <button
                    key={p.key}
                    type="button"
                    onClick={() => setSelectedPersonFilter(isSelected ? 'all' : p.key)}
                    className={`text-left rounded-xl p-3 border transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-indigo-50 dark:bg-indigo-950/40 border-indigo-400 dark:border-indigo-600 ring-1 ring-indigo-400'
                        : 'bg-slate-50/80 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 hover:border-amber-400 dark:hover:border-amber-600'
                    }`}
                    title={
                      lang === 'bn'
                        ? 'ক্লিক করলে নিচে শুধু এই ব্যক্তির লোনগুলো দেখাবে'
                        : 'Click to filter individual loans below'
                    }
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {p.name}
                        </p>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 font-medium mt-0.5">
                          {p.count} {lang === 'bn' ? 'টি আলাদা লোন' : p.count === 1 ? 'loan' : 'loans'}
                          {p.sourceKind === 'bank_card' && (
                            <span className="ml-1 text-sky-700 dark:text-sky-400 font-bold">
                              • {lang === 'bn' ? 'কার্ড' : 'Card'}
                            </span>
                          )}
                          {p.sourceKind === 'mixed' && (
                            <span className="ml-1 text-indigo-700 dark:text-indigo-400 font-bold">
                              • {lang === 'bn' ? 'ক্যাশ+কার্ড' : 'Mixed'}
                            </span>
                          )}
                        </p>
                      </div>
                      <span
                        className={`text-[10px] font-mono font-black px-1.5 py-0.5 rounded border shrink-0 ${
                          hasDue
                            ? p.sourceKind === 'bank_card'
                              ? 'bg-sky-100 text-sky-800 border-sky-300 dark:bg-sky-900/60 dark:text-sky-200 dark:border-sky-700'
                              : 'bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-900/60 dark:text-amber-200 dark:border-amber-700'
                            : 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-900/60 dark:text-emerald-200 dark:border-emerald-700'
                        }`}
                      >
                        {hasDue ? `${p.totalRemaining.toFixed(3)}` : '✓ 0.000'}
                      </span>
                    </div>
                    <div className="mt-2 pt-1.5 border-t border-slate-200/70 dark:border-slate-700/70 flex items-center justify-between text-[10px] font-mono">
                      <span className="text-rose-700 dark:text-rose-400 font-bold">
                        {lang === 'bn' ? 'মোট নিয়েছে' : 'Given'}: {p.totalGiven.toFixed(3)}
                      </span>
                      <span className="text-emerald-700 dark:text-emerald-400 font-bold">
                        {lang === 'bn' ? 'ফেরত' : 'Paid'}: {p.totalReturned.toFixed(3)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Section label for Individual Loans below */}
        {filteredIndividualLoans.length > 0 && (
          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
            <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              {selectedPersonFilter !== 'all'
                ? lang === 'bn'
                  ? `${filteredIndividualLoans[0]?.origin.name} — আলাদা লোন তালিকা (${filteredIndividualLoans.length})`
                  : `${filteredIndividualLoans[0]?.origin.name} — Individual Loans (${filteredIndividualLoans.length})`
                : lang === 'bn'
                ? `আলাদা আলাদা লোন তালিকা (${filteredIndividualLoans.length})`
                : `Individual Loans List (${filteredIndividualLoans.length})`}
            </h4>
          </div>
        )}

        {filteredIndividualLoans.length === 0 ? (
          <div className="py-5 text-center text-xs text-slate-500 dark:text-slate-400">
            {loanTrackerFilter === 'bank_card'
              ? lang === 'bn'
                ? 'এখনো ব্যাংক কার্ড থেকে কোনো লোন এন্ট্রি নেই। "লোন দিন" বাটনে ক্লিক করে ড্রপডাউন থেকে ব্যাংক কার্ড সিলেক্ট করুন।'
                : 'No Bank Card loans recorded yet. Click "Give Loan" and choose Bank Card from the dropdown.'
              : lang === 'bn'
              ? 'এখনো এই অ্যাকাউন্ট থেকে কাউকে লোন দেওয়া হয়নি। উপরে "লোন দিন" বাটনে ক্লিক করে প্রথম লোন এন্ট্রি দিন।'
              : 'No fund loans recorded yet. Click "Give Loan" to record a loan from this account.'}
          </div>
        ) : (
          <div className="mt-2.5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredIndividualLoans.map((loan) => {
              const b = loan.origin;
              const hasDue = loan.remaining > 0.0005;
              const isOverReturned = loan.remaining < -0.0005;
              const isPartial = loan.status === 'partial';
              const isCardOnly = b.source === 'bank_card';
              const purposeLabel = b.note.trim() || (lang === 'bn' ? 'সাধারণ লোন (উদ্দেশ্য লেখা হয়নি)' : 'General Loan');

              return (
                <div
                  key={b.id}
                  className={`rounded-xl p-3.5 border transition-colors ${
                    isCardOnly && hasDue
                      ? 'bg-sky-50/60 dark:bg-sky-950/20 border-sky-200 dark:border-sky-800/70'
                      : hasDue
                      ? 'bg-amber-50/60 dark:bg-amber-950/20 border-amber-200 dark:border-amber-800/70'
                      : 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/60'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h4 className="text-xs font-bold text-slate-900 dark:text-white flex flex-wrap items-center gap-1.5">
                        <span>{b.name}</span>
                        {isCardOnly ? (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-bold bg-sky-100 text-sky-800 border border-sky-300 dark:bg-sky-900/60 dark:text-sky-200 dark:border-sky-700">
                            <CreditCard className="w-2.5 h-2.5" />
                            <span>{lang === 'bn' ? 'ব্যাংক কার্ড' : 'Bank Card'}</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-100/80 text-amber-800 border border-amber-300/80 dark:bg-amber-900/40 dark:text-amber-200 dark:border-amber-700/70">
                            <Banknote className="w-2.5 h-2.5" />
                            <span>{lang === 'bn' ? 'ক্যাশ' : 'Cash'}</span>
                          </span>
                        )}
                      </h4>
                      <p className="text-[11px] font-semibold text-indigo-800 dark:text-indigo-300 mt-1 truncate" title={purposeLabel}>
                        {purposeLabel}
                      </p>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 font-mono">
                        {formatDate(b.date, lang)}
                        {b.voucherNo ? ` • #${b.voucherNo}` : ''}
                      </p>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold border shrink-0 ${
                        hasDue
                          ? isPartial
                            ? 'bg-sky-100 text-sky-800 border-sky-300 dark:bg-sky-900/60 dark:text-sky-200 dark:border-sky-700'
                            : 'bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-900/60 dark:text-amber-200 dark:border-amber-700'
                          : 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-900/60 dark:text-emerald-200 dark:border-emerald-700'
                      }`}
                    >
                      {hasDue
                        ? isPartial
                          ? lang === 'bn'
                            ? 'আংশিক বাকি'
                            : 'Partial'
                          : lang === 'bn'
                          ? 'পাওনা বাকি'
                          : 'Due'
                        : isOverReturned
                        ? lang === 'bn'
                          ? 'অতিরিক্ত জমা'
                          : 'Overpaid'
                        : lang === 'bn'
                        ? '✓ পরিশোধিত'
                        : '✓ Settled'}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 mt-3 pt-2.5 border-t border-slate-200/70 dark:border-slate-700/70 text-[11px]">
                    <div>
                      <span className="text-slate-500 dark:text-slate-400 block text-[10px]">
                        {lang === 'bn' ? 'মূল লোন' : 'Amount'}
                      </span>
                      <span className="font-mono font-bold text-rose-700 dark:text-rose-400">
                        {loan.given.toFixed(3)}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 dark:text-slate-400 block text-[10px]">
                        {lang === 'bn' ? 'ফেরত' : 'Returned'}
                      </span>
                      <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
                        {loan.returned.toFixed(3)}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 dark:text-slate-400 block text-[10px]">
                        {lang === 'bn' ? 'বাকি' : 'Remaining'}
                      </span>
                      <span
                        className={`font-mono font-black ${
                          hasDue
                            ? isCardOnly
                              ? 'text-sky-800 dark:text-sky-300'
                              : 'text-amber-800 dark:text-amber-300'
                            : 'text-emerald-700 dark:text-emerald-400'
                        }`}
                      >
                        {loan.remaining.toFixed(3)}
                      </span>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center gap-2">
                    {hasDue ? (
                      <button
                        type="button"
                        onClick={() =>
                          handleOpenLoanModal(
                            'loan_return',
                            b.name,
                            loan.remaining.toFixed(3),
                            b.source,
                            b.id
                          )
                        }
                        className="flex-1 py-1.5 px-2.5 rounded-lg text-[11px] font-bold text-white bg-emerald-600 hover:bg-emerald-700 transition-colors flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <ArrowDownLeft className="w-3.5 h-3.5" />
                        <span>{lang === 'bn' ? 'এই লোনে ফেরত' : 'Return Loan'}</span>
                      </button>
                    ) : (
                      <span className="flex-1 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                        {lang === 'bn' ? 'সম্পূর্ণ পরিশোধ সম্পন্ন' : 'Fully settled'}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => handleOpenLoanModal('loan_given', b.name, '', b.source)}
                      className="py-1.5 px-2.5 rounded-lg text-[11px] font-bold text-amber-800 dark:text-amber-200 bg-white dark:bg-slate-800 border border-amber-300 dark:border-amber-700 hover:bg-amber-50 dark:hover:bg-amber-900/40 transition-colors cursor-pointer"
                      title={lang === 'bn' ? 'এই নামে নতুন আরেকটি আলাদা লোন দিন' : 'Give a new separate loan'}
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Monthly Deposits List */}
      {currentMonthDeposits.length > 0 && (
        <div className="bg-white dark:bg-slate-900 rounded-xl p-4 border border-slate-200 dark:border-slate-800 shadow-2xs no-print transition-colors">
          <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100 dark:border-slate-800">
            <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
              <Receipt className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>{lang === 'bn' ? 'বেতন জমার রেকর্ড' : 'Salary Deposit Entries'}</span>
            </h3>
            <span className="text-xs font-mono tabular-nums font-bold text-emerald-800 dark:text-emerald-400">
              {formatCurrency(totalDeposited, 'KWD', lang)}
            </span>
          </div>

          <div className="space-y-1.5">
            {currentMonthDeposits.map((dep) => (
              <div
                key={dep.id}
                className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 text-xs py-1.5 px-2.5 bg-slate-50 dark:bg-slate-800/60 rounded border border-slate-200 dark:border-slate-700"
              >
                <div className="flex items-center gap-3 flex-wrap">
                  <span className="font-semibold text-slate-600 dark:text-slate-400 font-mono tabular-nums">
                    {formatDate(dep.depositDate, lang)}
                  </span>
                  <span className="text-slate-900 dark:text-white font-medium">{dep.note || 'মাসিক বেতন জমা'}</span>
                  {dep.receiptNumber && (
                    <span className="text-[11px] font-mono text-slate-500 dark:text-slate-300 bg-slate-200/70 dark:bg-slate-700 px-1.5 rounded">
                      #{dep.receiptNumber}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5 ml-auto">
                  <span className="font-mono tabular-nums font-bold text-emerald-800 dark:text-emerald-400 mr-1">
                    +{dep.amount.toFixed(3)} KD
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setShareVoucher({
                        id: dep.id,
                        voucherNo: dep.receiptNumber || dep.id.slice(-4),
                        date: dep.depositDate,
                        currency: 'KWD',
                        amount: dep.amount,
                        type: 'income',
                        sectionNameBn: 'শাকের ভাই এর বেতন জমা',
                        sectionNameEn: 'Shaker Bhai Salary Deposit',
                        categoryNameBn: 'মাসিক বেতন ফান্ড',
                        categoryNameEn: 'Monthly Salary Deposit',
                        note: dep.note || 'মাসিক বেতন জমা',
                      })
                    }
                    className="p-1 text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 hover:bg-emerald-100 dark:hover:bg-emerald-950/60 rounded cursor-pointer transition-colors"
                    title={lang === 'bn' ? 'ভাউচার ছবি হোয়াটসঅ্যাপে পাঠান' : 'Send Voucher Image to WhatsApp'}
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditTarget({ id: dep.id, sourceType: 'boss-deposit' })}
                    className="p-1 text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 rounded cursor-pointer transition-colors"
                    title={lang === 'bn' ? 'সংশোধন / এডিট করুন' : 'Edit deposit'}
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setDeleteTarget({
                        id: dep.id,
                        kind: 'deposit',
                        label: `${dep.note || 'বেতন জমা'} (${dep.amount.toFixed(3)} KD)`,
                      })
                    }
                    className="p-1 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/60 rounded cursor-pointer transition-colors"
                    title={lang === 'bn' ? 'মুছে ফেলুন' : 'Delete'}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Daily Expenses & Loans Ledger Table */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs overflow-hidden print-shadow-none transition-colors">
        {/* Table Filter & Control Bar */}
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex flex-col lg:flex-row lg:items-center justify-between gap-3 no-print">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              {lang === 'bn' ? 'দৈনিক খরচ ও ফান্ড লোন লেনদেন বিবরণী' : 'Expenses & Fund Loans Statement'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {lang === 'bn'
                ? `বসের ফান্ড থেকে মোট ${displayedTransactions.length}টি লেনদেন প্রদর্শিত হচ্ছে`
                : `Showing ${displayedTransactions.length} fund entries`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Filter Tabs */}
            <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-200/70 dark:bg-slate-800 border border-slate-300/70 dark:border-slate-700 text-[11px] font-bold">
              {(
                [
                  { id: 'all', bn: 'সব', en: 'All' },
                  { id: 'expense', bn: 'খরচ (-)', en: 'Expense' },
                  { id: 'loan_given', bn: 'লোন প্রদান (-)', en: 'Loans Out' },
                  { id: 'loan_return', bn: 'লোন ফেরত (+)', en: 'Returns' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setLedgerTab(tab.id)}
                  className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                    ledgerTab === tab.id
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {lang === 'bn' ? tab.bn : tab.en}
                </button>
              ))}
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
              <input
                type="text"
                placeholder={lang === 'bn' ? 'নাম, ভাউচার বা নোট...' : 'Search name, voucher, note...'}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-8 pr-2.5 py-1.5 text-xs bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700 rounded-md focus:outline-hidden focus:ring-1 focus:ring-indigo-500"
              />
            </div>

            <button
              onClick={handleExportCSV}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 rounded-md shadow-2xs cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300" />
              <span>CSV</span>
            </button>
          </div>
        </div>

        {/* The Expense & Loan Ledger Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100/80 dark:bg-slate-800/80 border-b border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-bold">
                <th className="py-2.5 px-3.5 whitespace-nowrap">{lang === 'bn' ? 'তারিখ' : 'Date'}</th>
                <th className="py-2.5 px-3.5 whitespace-nowrap">{lang === 'bn' ? 'ভাউচার / মেমো #' : 'Voucher #'}</th>
                <th className="py-2.5 px-3.5 whitespace-nowrap">{lang === 'bn' ? 'খরচের খাত / লোন' : 'Category / Loan'}</th>
                <th className="py-2.5 px-3.5 whitespace-nowrap">{lang === 'bn' ? 'বিবরণ ও ব্যক্তি' : 'Description & Person'}</th>
                <th className="py-2.5 px-3.5 text-right whitespace-nowrap">{lang === 'bn' ? 'পরিমাণ (KWD)' : 'Amount (KWD)'}</th>
                <th className="py-2.5 px-3.5 text-center whitespace-nowrap w-24 no-print">{lang === 'bn' ? 'অ্যাকশন' : 'Action'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-800 dark:text-slate-200">
              {displayedTransactions.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-8 text-slate-400 dark:text-slate-500">
                    {lang === 'bn'
                      ? 'এই ফিল্টারে এখনো কোন এন্ট্রি নেই। "+ দৈনিক খরচ" অথবা "লোন প্রদান / ফেরত" বাটনে ক্লিক করে যুক্ত করুন।'
                      : 'No entries found for this selection.'}
                  </td>
                </tr>
              ) : (
                displayedTransactions.map((tx) => {
                  const isReturn = tx.type === 'income' || tx.bossEntryKind === 'loan_return';
                  const isLoanGiven = tx.bossEntryKind === 'loan_given';
                  const isCardLoan = isBossCardLoanTx(tx);
                  return (
                    <tr
                      key={tx.id}
                      className={`transition-colors ${
                        isCardLoan
                          ? 'bg-sky-50/40 dark:bg-sky-950/15 hover:bg-sky-50/80 dark:hover:bg-sky-950/25'
                          : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <td className="py-2.5 px-3.5 whitespace-nowrap font-medium text-slate-600 dark:text-slate-400 font-mono tabular-nums">
                        {formatDate(tx.date, lang)}
                      </td>
                      <td className="py-2.5 px-3.5 whitespace-nowrap font-mono text-slate-700 dark:text-slate-300 font-semibold">
                        {tx.voucherNo ? tx.voucherNo : '-'}
                      </td>
                      <td className="py-2.5 px-3.5 whitespace-nowrap">
                        {isCardLoan ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800">
                            <CreditCard className="w-3 h-3" />
                            <span>
                              {isReturn
                                ? lang === 'bn'
                                  ? 'কার্ড লোন ফেরত'
                                  : 'Card Return'
                                : lang === 'bn'
                                ? 'কার্ড লোন প্রদান'
                                : 'Card Loan Out'}
                            </span>
                          </span>
                        ) : isReturn ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                            <ArrowDownLeft className="w-3 h-3" />
                            <span>{lang === 'bn' ? 'লোন ফেরত (+)' : 'Loan Return (+)'}</span>
                          </span>
                        ) : isLoanGiven ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                            <ArrowUpRight className="w-3 h-3" />
                            <span>{lang === 'bn' ? 'লোন প্রদান (-)' : 'Loan Given (-)'}</span>
                          </span>
                        ) : (
                          <span className="font-semibold text-slate-900 dark:text-white">
                            {lang === 'bn' ? tx.categoryNameBn || '-' : tx.categoryNameEn || tx.categoryNameBn || '-'}
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3.5 text-slate-700 dark:text-slate-300 max-w-sm">
                        {tx.borrowerName && (
                          <span className="font-bold text-slate-900 dark:text-white mr-1.5">
                            {tx.borrowerName}
                            {tx.note ? ' —' : ''}
                          </span>
                        )}
                        <span>{tx.note || (!tx.borrowerName ? '-' : '')}</span>
                        {isCardLoan && (
                          <span className="ml-1.5 inline-block text-[10px] font-semibold text-sky-700 dark:text-sky-300">
                            ({lang === 'bn' ? 'ক্যাশের বাইরে' : 'Outside Cash'})
                          </span>
                        )}
                      </td>
                      <td
                        className={`py-2.5 px-3.5 text-right font-mono tabular-nums font-bold whitespace-nowrap ${
                          isCardLoan
                            ? 'text-sky-700 dark:text-sky-300'
                            : isReturn
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : isLoanGiven
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-rose-700 dark:text-rose-400'
                        }`}
                      >
                        {isCardLoan ? '' : isReturn ? '+' : '-'} {tx.amount.toFixed(3)} KD
                      </td>
                      <td className="py-2.5 px-3.5 text-center whitespace-nowrap no-print">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              setShareVoucher({
                                id: tx.id,
                                voucherNo: tx.voucherNo,
                                date: tx.date,
                                currency: 'KWD',
                                amount: tx.amount,
                                type: isReturn ? 'income' : 'expense',
                                sectionNameBn: 'শাকের ভাই এর বেতন হিসাব',
                                sectionNameEn: 'Shaker Bhai Salary & Expense',
                                categoryNameBn: `${tx.categoryNameBn || 'অন্যান্য'}${tx.borrowerName ? ` (${tx.borrowerName})` : ''}`,
                                categoryNameEn: `${tx.categoryNameEn || tx.categoryNameBn || 'Entry'}${tx.borrowerName ? ` (${tx.borrowerName})` : ''}`,
                                note: tx.note,
                              })
                            }
                            className="p-1.5 text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/60 rounded-md transition-colors cursor-pointer"
                            title={lang === 'bn' ? 'ইনভয়েস / ভাউচার ছবি হোয়াটসঅ্যাপে পাঠান' : 'Send Invoice Image to WhatsApp'}
                            aria-label={lang === 'bn' ? 'ইনভয়েস / ভাউচার ছবি হোয়াটসঅ্যাপে পাঠান' : 'Send Invoice Image to WhatsApp'}
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditTarget({ id: tx.id, sourceType: 'transaction' })}
                            className="p-1.5 text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 rounded-md transition-colors cursor-pointer"
                            title={lang === 'bn' ? 'সংশোধন / এডিট করুন' : 'Edit'}
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setDeleteTarget({
                                id: tx.id,
                                kind: 'transaction',
                                label: `${tx.borrowerName || tx.categoryNameBn || 'লেনদেন'} (${tx.amount.toFixed(3)} KD)`,
                              })
                            }
                            className="p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/60 rounded-md transition-colors cursor-pointer"
                            title={lang === 'bn' ? 'মুছে ফেলুন' : 'Delete'}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>

            {/* Official Accounting Footer with Running Balance */}
            <tfoot>
              <tr className="bg-slate-100/80 dark:bg-slate-800/80 border-t-2 border-slate-300 dark:border-slate-700 font-bold text-slate-900 dark:text-white">
                <td colSpan={4} className="py-2 px-3.5 text-right uppercase tracking-wider text-xs">
                  {lang === 'bn' ? 'মোট দৈনিক খরচ (-):' : 'Regular Expenses (-):'}
                </td>
                <td className="py-2 px-3.5 text-right font-mono tabular-nums text-xs text-rose-700 dark:text-rose-400">
                  -{totalRegularExpenses.toFixed(3)} KD
                </td>
                <td className="no-print"></td>
              </tr>
              {(totalLoanGiven > 0 || totalLoanReturned > 0) && (
                <>
                  <tr className="bg-amber-50/50 dark:bg-amber-950/20 border-t border-amber-200/70 dark:border-amber-900/50 font-bold text-amber-900 dark:text-amber-300">
                    <td colSpan={4} className="py-1.5 px-3.5 text-right uppercase tracking-wider text-xs">
                      {lang === 'bn' ? 'ফান্ড থেকে লোন প্রদান (-):' : 'Fund Loans Given (-):'}
                    </td>
                    <td className="py-1.5 px-3.5 text-right font-mono tabular-nums text-xs">
                      -{totalLoanGiven.toFixed(3)} KD
                    </td>
                    <td className="no-print"></td>
                  </tr>
                  <tr className="bg-emerald-50/50 dark:bg-emerald-950/20 border-t border-emerald-200/70 dark:border-emerald-900/50 font-bold text-emerald-900 dark:text-emerald-300">
                    <td colSpan={4} className="py-1.5 px-3.5 text-right uppercase tracking-wider text-xs">
                      {lang === 'bn' ? 'লোন ফেরত / আদায় (+):' : 'Loans Returned (+):'}
                    </td>
                    <td className="py-1.5 px-3.5 text-right font-mono tabular-nums text-xs">
                      +{totalLoanReturned.toFixed(3)} KD
                    </td>
                    <td className="no-print"></td>
                  </tr>
                </>
              )}
              {selectedMonth !== 'all' && (
                <>
                  <tr className="bg-slate-50 dark:bg-slate-800/50 border-t border-slate-200 dark:border-slate-700 font-semibold text-slate-700 dark:text-slate-300">
                    <td colSpan={4} className="py-1.5 px-3.5 text-right uppercase tracking-wider text-xs">
                      {lang === 'bn' ? 'আগের মাসের ব্যালেন্স (জের):' : 'Previous Month Balance (Opening):'}
                    </td>
                    <td
                      className={`py-1.5 px-3.5 text-right font-mono tabular-nums text-xs font-bold ${
                        previousOpeningBalance >= 0
                          ? 'text-indigo-700 dark:text-indigo-300'
                          : 'text-rose-700 dark:text-rose-400'
                      }`}
                    >
                      {previousOpeningBalance >= 0 ? '+' : ''}
                      {previousOpeningBalance.toFixed(3)} KD
                    </td>
                    <td className="no-print"></td>
                  </tr>
                  <tr className="bg-emerald-50/40 dark:bg-emerald-950/20 border-t border-emerald-200/60 dark:border-emerald-900/40 font-semibold text-emerald-900 dark:text-emerald-300">
                    <td colSpan={4} className="py-1.5 px-3.5 text-right uppercase tracking-wider text-xs">
                      {lang === 'bn' ? 'চলতি মাসের বেতন জমা (+):' : 'Current Month Salary Deposited (+):'}
                    </td>
                    <td className="py-1.5 px-3.5 text-right font-mono tabular-nums text-xs font-bold">
                      +{totalDeposited.toFixed(3)} KD
                    </td>
                    <td className="no-print"></td>
                  </tr>
                </>
              )}
              <tr className="bg-emerald-50/80 dark:bg-emerald-950/40 border-t border-emerald-200 dark:border-emerald-800 font-bold text-emerald-950 dark:text-emerald-200">
                <td colSpan={4} className="py-2.5 px-3.5 text-right uppercase tracking-wider text-xs">
                  {lang === 'bn' ? 'বেতন ফান্ড থেকে অবশিষ্ট নগদ ব্যালেন্স:' : 'Remaining Cash Balance:'}
                </td>
                <td className="py-2.5 px-3.5 text-right font-mono tabular-nums text-sm font-bold text-emerald-900 dark:text-emerald-300">
                  {remainingBalance.toFixed(3)} KD
                </td>
                <td className="no-print"></td>
              </tr>
              {(periodCardLoanGiven > 0 || periodCardLoanReturned > 0) && (
                <tr className="bg-sky-50/70 dark:bg-sky-950/30 border-t border-sky-200/80 dark:border-sky-800/60 text-sky-900 dark:text-sky-200 text-[11px] font-semibold">
                  <td colSpan={4} className="py-1.5 px-3.5 text-right">
                    {lang === 'bn'
                      ? 'ব্যাংক কার্ড লোন (ক্যাশের বাইরে — শুধু ট্র্যাকিং):'
                      : 'Bank Card Loans (Outside Cash — Tracking Only):'}
                  </td>
                  <td className="py-1.5 px-3.5 text-right font-mono tabular-nums whitespace-nowrap">
                    {periodCardLoanGiven.toFixed(3)} / {periodCardLoanReturned.toFixed(3)} KD
                  </td>
                  <td className="no-print"></td>
                </tr>
              )}
            </tfoot>
          </table>
        </div>

        {/* Printable Official Boss Signoff Section */}
        <div className="hidden print:flex justify-between items-center px-10 py-12 mt-8 border-t border-slate-300 text-xs">
          <div className="text-center">
            <div className="w-52 border-b border-slate-400 mb-2"></div>
            <p className="font-bold text-slate-800">{lang === 'bn' ? 'প্রস্তুতকারীর স্বাক্ষর' : 'Prepared By'}</p>
            <p className="text-[11px] text-slate-500">{lang === 'bn' ? 'তারিখ ও মোবাইল' : 'Date & Mobile'}</p>
          </div>

          <div className="text-center">
            <div className="w-52 border-b border-slate-400 mb-2"></div>
            <p className="font-bold text-slate-800">{lang === 'bn' ? 'শাকের ভাই এর অনুমোদন ও স্বাক্ষর' : 'Shaker Bhai Approval Signature'}</p>
            <p className="text-[11px] text-slate-500">{lang === 'bn' ? 'অনুমোদিত ব্যালেন্স নিশ্চিতকরণ' : 'Verified & Approved'}</p>
          </div>
        </div>
      </div>

      {/* Modal: Give Loan (-) or Collect Loan Return (+) */}
      {showLoanModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-xl shadow-2xl w-full max-w-md border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div
              className={`px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between ${
                loanModalMode === 'loan_return'
                  ? 'bg-emerald-50 dark:bg-emerald-950/50'
                  : 'bg-amber-50 dark:bg-amber-950/50'
              }`}
            >
              <h3
                className={`text-sm font-bold flex items-center gap-2 ${
                  loanModalMode === 'loan_return'
                    ? 'text-emerald-900 dark:text-emerald-200'
                    : 'text-amber-950 dark:text-amber-200'
                }`}
              >
                <HandCoins className="w-4 h-4" />
                <span>
                  {lang === 'bn'
                    ? 'শাকের ভাই ফান্ড থেকে লোন প্রদান / ফেরত'
                    : 'Shaker Bhai Fund Loan (- / +)'}
                </span>
              </h3>
              <button
                type="button"
                onClick={() => setShowLoanModal(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleLoanSubmit} className="p-5 space-y-3.5 text-xs">
              {/* Mode Toggle */}
              <div className="grid grid-cols-2 gap-2 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => setLoanModalMode('loan_given')}
                  className={`py-2 px-3 rounded-md font-bold transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
                    loanModalMode === 'loan_given'
                      ? 'bg-amber-600 text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-700'
                  }`}
                >
                  <ArrowUpRight className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'লোন প্রদান (- বিয়োগ)' : 'Give Loan (-)'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLoanModalMode('loan_return')}
                  className={`py-2 px-3 rounded-md font-bold transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
                    loanModalMode === 'loan_return'
                      ? 'bg-emerald-600 text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-700'
                  }`}
                >
                  <ArrowDownLeft className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'লোন ফেরত (+ যোগ)' : 'Collect Return (+)'}</span>
                </button>
              </div>

              {loanError && (
                <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200 font-semibold">
                  {loanError}
                </div>
              )}

              {/* Quick Pick: Individual Unpaid Loans (in Return mode) OR Person Name shortcut (in Give mode) */}
              {loanModalMode === 'loan_return' ? (
                unpaidIndividualLoans.length > 0 && (
                  <div className="space-y-2">
                    <label className="block font-semibold text-slate-700 dark:text-slate-300">
                      {lang === 'bn'
                        ? 'কোন নির্দিষ্ট লোনটি ফেরত পাচ্ছেন? (আলাদা আলাদা লোন)'
                        : 'Select Specific Loan to Return:'}{' '}
                      <span className="text-rose-500">*</span>
                    </label>
                    <select
                      value={selectedLoanId}
                      onChange={(e) => {
                        const chosenId = e.target.value;
                        setSelectedLoanId(chosenId);
                        const found = unpaidIndividualLoans.find((l) => l.origin.id === chosenId);
                        if (found) {
                          setLoanBorrower(found.origin.name);
                          setLoanSource(found.origin.source);
                          setLoanAmount(found.remaining.toFixed(3));
                        }
                      }}
                      className="w-full px-3 py-2 bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-emerald-300 dark:border-emerald-700 rounded-md font-semibold focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
                    >
                      <option value="">
                        {lang === 'bn' ? '-- নির্দিষ্ট লোন নির্বাচন করুন --' : '-- Select Specific Loan --'}
                      </option>
                      {unpaidIndividualLoans.map((l) => {
                        const reason = l.origin.note.trim() || (lang === 'bn' ? 'সাধারণ লোন' : 'General');
                        const srcTag = l.origin.source === 'bank_card' ? (lang === 'bn' ? 'কার্ড' : 'Card') : (lang === 'bn' ? 'ক্যাশ' : 'Cash');
                        return (
                          <option key={l.origin.id} value={l.origin.id}>
                            {l.origin.name} — {reason} [{srcTag}] ({l.remaining.toFixed(3)} KD • {l.origin.date})
                          </option>
                        );
                      })}
                    </select>
                    <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                      {unpaidIndividualLoans.map((l) => {
                        const reason = l.origin.note.trim() || (lang === 'bn' ? 'সাধারণ লোন' : 'General');
                        const isSelected = selectedLoanId === l.origin.id;
                        return (
                          <button
                            key={l.origin.id}
                            type="button"
                            onClick={() => {
                              setSelectedLoanId(l.origin.id);
                              setLoanBorrower(l.origin.name);
                              setLoanSource(l.origin.source);
                              setLoanAmount(l.remaining.toFixed(3));
                            }}
                            className={`px-2.5 py-1 rounded-md border text-[11px] font-semibold transition-colors cursor-pointer text-left ${
                              isSelected
                                ? 'bg-emerald-600 text-white border-emerald-600'
                                : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-emerald-400'
                            }`}
                          >
                            <span>{l.origin.name}</span>
                            <span className="ml-1 opacity-80">• {reason}</span>
                            {l.origin.source === 'bank_card' && (
                              <span className="ml-1 text-[9px] opacity-80">[{lang === 'bn' ? 'কার্ড' : 'Card'}]</span>
                            )}
                            <span className="ml-1 font-mono font-bold">({l.remaining.toFixed(3)})</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )
              ) : (
                bossLoanSummary.uniquePersonNames.length > 0 && (
                  <div>
                    <label className="block font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                      {lang === 'bn'
                        ? 'আগের ব্যক্তির নাম দ্রুত বসান (প্রতিটি লোন আলাদা হিসেবেই সেভ হবে):'
                        : 'Quick Fill Person Name (each loan is saved separately):'}
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {bossLoanSummary.uniquePersonNames.map((p) => (
                        <button
                          key={p.name}
                          type="button"
                          onClick={() => {
                            setLoanBorrower(p.name);
                            setLoanSource(p.preferredSource);
                            setSelectedLoanId('');
                          }}
                          className={`px-2.5 py-1 rounded-md border text-[11px] font-semibold transition-colors cursor-pointer ${
                            loanBorrower.trim().toLowerCase() === p.name.toLowerCase()
                              ? 'bg-indigo-600 text-white border-indigo-600'
                              : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-indigo-400'
                          }`}
                        >
                          {p.name}
                        </button>
                      ))}
                    </div>
                  </div>
                )
              )}

              {/* Source / Destination Dropdown (Cash in Hand vs Bank Card) */}
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {loanModalMode === 'loan_return'
                    ? lang === 'bn'
                      ? 'টাকা কোথায় রিসিভ হচ্ছে? (রিসিভ মাধ্যম)'
                      : 'Receive Into (Method)'
                    : lang === 'bn'
                    ? 'টাকা কোথা থেকে যাচ্ছে? (লোন উৎস)'
                    : 'Loan Source (Method)'}{' '}
                  <span className="text-rose-500">*</span>
                </label>
                <select
                  value={loanSource}
                  onChange={(e) => setLoanSource(e.target.value as LoanSource)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700 rounded-md font-semibold focus:outline-hidden focus:ring-2 focus:ring-sky-500"
                >
                  <option value="cash">
                    {loanModalMode === 'loan_return'
                      ? lang === 'bn'
                        ? '💵 ক্যাশ ইন হ্যান্ড (ক্যাশে যোগ হবে)'
                        : '💵 Cash in Hand (Adds to Cash)'
                      : lang === 'bn'
                      ? '💵 ক্যাশ ইন হ্যান্ড (ক্যাশ থেকে মাইনাস হবে)'
                      : '💵 Cash in Hand (Deducts from Cash)'}
                  </option>
                  <option value="bank_card">
                    {loanModalMode === 'loan_return'
                      ? lang === 'bn'
                        ? '💳 ব্যাংক কার্ড (ক্যাশে যোগ হবে না — শুধু ট্র্যাকিং)'
                        : '💳 Bank Card (Tracking only — no Cash impact)'
                      : lang === 'bn'
                      ? '💳 ব্যাংক কার্ড (ক্যাশ থেকে মাইনাস হবে না — শুধু ট্র্যাকিং)'
                      : '💳 Bank Card (Tracking only — no Cash impact)'}
                  </option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {lang === 'bn' ? 'ব্যক্তির / গ্রহীতার নাম' : 'Person / Borrower Name'}{' '}
                  <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder={lang === 'bn' ? 'যেমন: করিম ভাই / রফিক' : 'e.g. Karim Bhai'}
                  value={loanBorrower}
                  onChange={(e) => setLoanBorrower(e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700 rounded-md"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {lang === 'bn' ? 'পরিমাণ (KWD)' : 'Amount (KWD)'} <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    step="0.001"
                    required
                    placeholder="0.000"
                    value={loanAmount}
                    onChange={(e) => setLoanAmount(e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700 rounded-md font-mono font-bold text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {lang === 'bn' ? 'তারিখ' : 'Date'} <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={loanDate}
                    onChange={(e) => setLoanDate(e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700 rounded-md"
                  />
                </div>
              </div>

              {/* Live Cash Balance Impact Preview (or Tracking-Only Notice for Bank Card) */}
              {loanSource === 'bank_card' ? (
                <div className="p-3 rounded-lg border bg-sky-50/80 dark:bg-sky-950/30 border-sky-200 dark:border-sky-800/70 text-sky-900 dark:text-sky-200 flex items-start gap-2 text-[11px]">
                  <CreditCard className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold block">
                      {lang === 'bn'
                        ? 'ব্যাংক কার্ড লোন — ক্যাশের সাথে কোনো কানেকশন নেই'
                        : 'Bank Card Loan — No Cash in Hand impact'}
                    </span>
                    <span className="opacity-90">
                      {lang === 'bn'
                        ? `হাতে থাকা ক্যাশ ব্যালেন্স অপরিবর্তিত থাকবে (${allTimeRemainingBalance.toFixed(3)} KD)। শুধু লোনের হিসাব ও পরিশোধ ট্র্যাক হবে।`
                        : `Cash in Hand stays unchanged at ${allTimeRemainingBalance.toFixed(3)} KD. Only the loan & repayment status will be tracked.`}
                    </span>
                  </div>
                </div>
              ) : (
                <div
                  className={`p-3 rounded-lg border flex items-center justify-between text-[11px] ${
                    loanModalMode === 'loan_return'
                      ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/70 text-emerald-900 dark:text-emerald-200'
                      : 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800/70 text-amber-900 dark:text-amber-200'
                  }`}
                >
                  <div>
                    <span className="block font-semibold opacity-80">
                      {lang === 'bn' ? 'ক্যাশ ব্যালেন্স পরিবর্তন:' : 'Cash Balance Impact:'}
                    </span>
                    <span className="font-mono font-bold">
                      {allTimeRemainingBalance.toFixed(3)} KD{' '}
                      {loanModalMode === 'loan_return' ? '+' : '-'}{' '}
                      {validLoanPreviewNum.toFixed(3)} KD
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="block text-[10px] opacity-80">
                      {lang === 'bn' ? 'নতুন ক্যাশ ব্যালেন্স' : 'New Cash Balance'}
                    </span>
                    <span className="font-mono text-sm font-black">
                      {projectedBalanceAfterLoan.toFixed(3)} KD
                    </span>
                  </div>
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block font-semibold text-slate-700 dark:text-slate-300">
                    {lang === 'bn' ? 'ভাউচার / রসিদ নং' : 'Voucher / Receipt #'}
                  </label>
                  <span className="text-[10px] text-emerald-700 dark:text-emerald-400 font-bold bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded border border-emerald-200 dark:border-emerald-800">
                    ⚡ {lang === 'bn' ? 'অটো জেনারেটেড' : 'Auto Generated'}
                  </span>
                </div>
                <input
                  type="text"
                  value={loanVoucher}
                  onChange={(e) => setLoanVoucher(e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700 rounded-md font-mono font-bold"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {loanModalMode === 'loan_return'
                    ? lang === 'bn'
                      ? 'নোট / বিবরণ (ঐচ্ছিক)'
                      : 'Note / Remarks (Optional)'
                    : lang === 'bn'
                    ? 'উদ্দেশ্য / কারণ (আলাদা চেনার জন্য)'
                    : 'Purpose / Reason (identifies this loan)'}
                </label>
                <input
                  type="text"
                  placeholder={
                    loanModalMode === 'loan_return'
                      ? lang === 'bn'
                        ? 'যেমন: সম্পূর্ণ বা আংশিক লোন ফেরত'
                        : 'e.g. Partial or full loan return'
                      : lang === 'bn'
                      ? 'যেমন: গাড়ি মেরামত, ভিসা ফি, বাসা ভাড়া'
                      : 'e.g. Car repair, Visa fee, Room rent'
                  }
                  value={loanNote}
                  onChange={(e) => setLoanNote(e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700 rounded-md"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowLoanModal(false)}
                  className="px-3 py-1.5 text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 rounded-md hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                >
                  {t('cancel')}
                </button>
                <button
                  type="submit"
                  className={`px-4 py-1.5 font-bold text-white rounded-md shadow-xs cursor-pointer ${
                    loanSource === 'bank_card'
                      ? 'bg-sky-600 hover:bg-sky-700'
                      : loanModalMode === 'loan_return'
                      ? 'bg-emerald-600 hover:bg-emerald-700'
                      : 'bg-amber-600 hover:bg-amber-700'
                  }`}
                >
                  {loanSource === 'bank_card'
                    ? loanModalMode === 'loan_return'
                      ? lang === 'bn'
                        ? 'কার্ডে লোন ফেরত সংরক্ষণ'
                        : 'Save Card Loan Return'
                      : lang === 'bn'
                      ? 'কার্ড থেকে লোন সংরক্ষণ'
                      : 'Save Bank Card Loan'
                    : loanModalMode === 'loan_return'
                    ? lang === 'bn'
                      ? 'লোন ফেরত (+ যোগ) সংরক্ষণ'
                      : 'Save Loan Return (+)'
                    : lang === 'bn'
                    ? 'লোন প্রদান (- বিয়োগ) সংরক্ষণ'
                    : 'Save Loan Given (-)'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Add Salary Deposit */}
      {showAddDepositModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-xl shadow-xl w-full max-w-md border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-emerald-50 dark:bg-emerald-950/50">
              <h3 className="text-sm font-bold text-emerald-900 dark:text-emerald-300 flex items-center gap-2">
                <Receipt className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                <span>{lang === 'bn' ? 'শাকের ভাই এর বেতন জমা রেকর্ড' : 'Record Salary Deposit'}</span>
              </h3>
              <button
                onClick={() => setShowAddDepositModal(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleDepositSubmit} className="p-5 space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {lang === 'bn' ? 'কোন মাসের বেতন?' : 'Month'} <span className="text-rose-500">*</span>
                </label>
                <input
                  type="month"
                  value={depMonth}
                  onChange={(e) => setDepMonth(e.target.value)}
                  required
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700 rounded-md font-medium"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {lang === 'bn' ? 'প্রাপ্তির তারিখ' : 'Deposit Date'} <span className="text-rose-500">*</span>
                </label>
                <input
                  type="date"
                  value={depDate}
                  onChange={(e) => setDepDate(e.target.value)}
                  required
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700 rounded-md"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {lang === 'bn' ? 'বেতন জমার পরিমাণ (KWD দিনার)' : 'Amount (KWD)'} <span className="text-rose-500">*</span>
                </label>
                <input
                  type="number"
                  step="0.001"
                  placeholder="যেমন: 450.000"
                  value={depAmount}
                  onChange={(e) => setDepAmount(e.target.value)}
                  required
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700 rounded-md font-mono text-sm"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block font-semibold text-slate-700 dark:text-slate-300">
                    {lang === 'bn' ? 'রসিদ বা ভাউচার নম্বর' : 'Receipt / Voucher #'}
                  </label>
                  <span className="text-[10px] text-emerald-700 dark:text-emerald-400 font-bold bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded border border-emerald-200 dark:border-emerald-800">
                    ⚡ {lang === 'bn' ? 'অটো জেনারেটেড' : 'Auto Generated'}
                  </span>
                </div>
                <input
                  type="text"
                  placeholder="e.g. 1001"
                  value={depVoucher}
                  onChange={(e) => setDepVoucher(e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700 rounded-md font-mono font-bold"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {lang === 'bn' ? 'নোট / বিবরণ' : 'Note'}
                </label>
                <input
                  type="text"
                  placeholder={lang === 'bn' ? 'বসের নগদ ফান্ড হস্তান্তর' : 'Cash received from boss'}
                  value={depNote}
                  onChange={(e) => setDepNote(e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700 rounded-md"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddDepositModal(false)}
                  className="px-3 py-1.5 text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 rounded-md hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                >
                  {t('cancel')}
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 font-bold text-white bg-emerald-700 hover:bg-emerald-800 rounded-md shadow-xs cursor-pointer"
                >
                  {lang === 'bn' ? 'জমা সংরক্ষণ' : 'Save Deposit'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Add Daily Expense */}
      {showAddExpenseModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-xl shadow-xl w-full max-w-md border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-indigo-50 dark:bg-indigo-950/50">
              <h3 className="text-sm font-bold text-indigo-950 dark:text-indigo-200 flex items-center gap-2">
                <Briefcase className="w-4 h-4 text-indigo-700 dark:text-indigo-400" />
                <span>{lang === 'bn' ? 'বসের ফান্ড থেকে খরচ যোগ' : 'Add Expense from Boss Fund'}</span>
              </h3>
              <button
                onClick={() => setShowAddExpenseModal(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleExpenseSubmit} className="p-5 space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {lang === 'bn' ? 'খরচের পরিমাণ (KWD)' : 'Amount (KWD)'} <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    step="0.001"
                    placeholder="0.000"
                    value={expAmount}
                    onChange={(e) => setExpAmount(e.target.value)}
                    required
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700 rounded-md font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {lang === 'bn' ? 'তারিখ' : 'Date'} <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    value={expDate}
                    onChange={(e) => setExpDate(e.target.value)}
                    required
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700 rounded-md"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-semibold text-slate-700 dark:text-slate-300">
                    {lang === 'bn' ? 'খরচের খাত / ক্যাটাগরি' : 'Category'} <span className="text-rose-500">*</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowNewCategoryBox(!showNewCategoryBox)}
                    className="text-[11px] font-bold text-indigo-700 dark:text-indigo-400 hover:text-indigo-900 flex items-center gap-1 hover:underline cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    <span>{showNewCategoryBox ? (lang === 'bn' ? 'বন্ধ করুন' : 'Close') : (lang === 'bn' ? '+ নতুন ক্যাটাগরি এড' : '+ Add Category')}</span>
                  </button>
                </div>

                {showNewCategoryBox && (
                  <div className="mb-2.5 p-3 bg-indigo-50/80 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 rounded-lg space-y-2">
                    <p className="text-[11px] font-bold text-indigo-950 dark:text-indigo-200 flex items-center gap-1">
                      <Plus className="w-3.5 h-3.5 text-indigo-700 dark:text-indigo-400" />
                      <span>{lang === 'bn' ? 'নতুন খরচের ক্যাটাগরি তৈরি করুন:' : 'Add new expense category:'}</span>
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="text"
                        placeholder={lang === 'bn' ? 'ক্যাটাগরির নাম (যেমন: গাড়ি তেল)' : 'Category Name (Bangla)'}
                        value={newCatNameBn}
                        onChange={(e) => setNewCatNameBn(e.target.value)}
                        className="px-2.5 py-1.5 text-xs bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-indigo-200 dark:border-slate-700 rounded-md focus:outline-hidden focus:ring-1 focus:ring-indigo-500"
                      />
                      <input
                        type="text"
                        placeholder={lang === 'bn' ? 'ইংরেজি নাম (ঐচ্ছিক)' : 'English Name (Optional)'}
                        value={newCatNameEn}
                        onChange={(e) => setNewCatNameEn(e.target.value)}
                        className="px-2.5 py-1.5 text-xs bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-indigo-200 dark:border-slate-700 rounded-md focus:outline-hidden focus:ring-1 focus:ring-indigo-500"
                      />
                    </div>
                    <div className="flex justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setShowNewCategoryBox(false)}
                        className="px-2.5 py-1 text-[11px] text-slate-600 dark:text-slate-300 hover:text-slate-800 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md cursor-pointer"
                      >
                        {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                      </button>
                      <button
                        type="button"
                        onClick={handleCreateCustomCategory}
                        disabled={!newCatNameBn.trim()}
                        className="px-3 py-1 text-[11px] font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 rounded-md flex items-center gap-1 shadow-2xs cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                        <span>{lang === 'bn' ? 'ক্যাটাগরি যুক্ত ও সিলেক্ট' : 'Add & Select'}</span>
                      </button>
                    </div>
                  </div>
                )}

                <select
                  value={expCatId}
                  onChange={(e) => setExpCatId(e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700 rounded-md font-medium"
                >
                  {bossCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {lang === 'bn' ? c.nameBn : c.nameEn}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block font-semibold text-slate-700 dark:text-slate-300">
                    {lang === 'bn' ? 'ভাউচার / মেমো / ক্যাশ রসিদ নং' : 'Voucher / Bill #'}
                  </label>
                  <span className="text-[10px] text-emerald-700 dark:text-emerald-400 font-bold bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded border border-emerald-200 dark:border-emerald-800">
                    ⚡ {lang === 'bn' ? 'অটো জেনারেটেড' : 'Auto Generated'}
                  </span>
                </div>
                <input
                  type="text"
                  placeholder="e.g. 1001"
                  value={expVoucher}
                  onChange={(e) => setExpVoucher(e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700 rounded-md font-mono font-bold"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {lang === 'bn' ? 'মালামাল বা কাজের বিস্তারিত বিবরণ' : 'Description'}
                </label>
                <input
                  type="text"
                  placeholder={lang === 'bn' ? 'সাইটের তার ও বোর্ড ক্রয়' : 'Items purchased...'}
                  value={expNote}
                  onChange={(e) => setExpNote(e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700 rounded-md"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddExpenseModal(false)}
                  className="px-3 py-1.5 text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 rounded-md hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                >
                  {t('cancel')}
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 font-bold text-white bg-indigo-700 hover:bg-indigo-800 rounded-md shadow-xs cursor-pointer"
                >
                  {lang === 'bn' ? 'খরচ সংরক্ষণ' : 'Save Expense'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Boss Monthly Statement Slip */}
      {isStatementSlipOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs no-print">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-lg border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col max-h-[90vh]">
            {/* Modal Header */}
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-linear-to-r from-indigo-50 to-slate-50 dark:from-indigo-950/60 dark:to-slate-900">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center">
                  <Receipt className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    {lang === 'bn' ? 'বস মান্থলি স্টেটমেন্ট স্লিপ' : 'Boss Monthly Statement Slip'}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                    {selectedMonth === 'all' ? (lang === 'bn' ? 'সকল মাস' : 'All Months') : formatMonth(selectedMonth, lang)}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsStatementSlipOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Slip Content (Crisp Paper Voucher) */}
            <div className="p-5 overflow-y-auto space-y-4 text-xs font-sans bg-slate-100/70 dark:bg-slate-950/60">
              <div className="border border-slate-300 rounded-xl p-4 bg-white text-slate-900 space-y-3 shadow-xs">
                <div className="text-center pb-3 border-b border-dashed border-slate-300">
                  <h4 className="text-sm font-black uppercase tracking-wider text-slate-900">
                    MONTHLY EXPENSE & FUND SLIP
                  </h4>
                  <p className="text-[11px] text-slate-600 font-medium mt-0.5">
                    Account: Shaker Bhai (শাকের ভাই বেতন, লোন ও খরচ হিসাব)
                  </p>
                  <div className="flex justify-between items-center text-[10px] text-slate-500 mt-2 font-mono">
                    <span>Period: {selectedMonth === 'all' ? 'All Months' : formatMonth(selectedMonth, lang)}</span>
                    <span>Date: {new Date().toLocaleDateString('en-GB')}</span>
                  </div>
                </div>

                {/* Metrics */}
                <div className="bg-slate-50 rounded-lg border border-slate-200 overflow-hidden">
                  {selectedMonth !== 'all' && (
                    <div className="flex items-center justify-between px-3 py-2 bg-indigo-50/80 border-b border-slate-200 text-[11px]">
                      <span className="font-semibold text-slate-700">
                        {lang === 'bn' ? 'আগের মাসের ব্যালেন্স (জের):' : 'Previous Month Balance:'}
                      </span>
                      <span
                        className={`font-mono font-bold ${
                          previousOpeningBalance >= 0 ? 'text-indigo-700' : 'text-rose-700'
                        }`}
                      >
                        {previousOpeningBalance >= 0 ? '+' : ''}
                        {previousOpeningBalance.toFixed(3)} KD
                      </span>
                    </div>
                  )}

                  <div className="grid grid-cols-3 gap-2 text-center py-2">
                    <div className="p-2 border-r border-slate-200">
                      <span className="text-[10px] text-slate-500 font-semibold block uppercase">বেতন জমা (+)</span>
                      <span className="font-mono text-xs font-bold text-emerald-700 block mt-0.5">
                        +{totalDeposited.toFixed(3)} KD
                      </span>
                    </div>
                    <div className="p-2 border-r border-slate-200">
                      <span className="text-[10px] text-slate-500 font-semibold block uppercase">খরচ ও লোন (-)</span>
                      <span className="font-mono text-xs font-bold text-rose-700 block mt-0.5">
                        -{totalExpensesAndLoansOut.toFixed(3)} KD
                      </span>
                    </div>
                    <div className="p-2">
                      <span className="text-[10px] text-slate-500 font-semibold block uppercase">অবশিষ্ট ক্যাশ</span>
                      <span
                        className={`font-mono text-xs font-bold block mt-0.5 ${
                          remainingBalance >= 0 ? 'text-indigo-700' : 'text-rose-700'
                        }`}
                      >
                        {remainingBalance.toFixed(3)} KD
                      </span>
                    </div>
                  </div>
                </div>

                {(totalLoanGiven > 0 || totalLoanReturned > 0) && (
                  <div className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-[11px] font-mono">
                    <span className="text-amber-900">
                      ক্যাশ লোন প্রদান (-): <strong>{totalLoanGiven.toFixed(3)} KD</strong>
                    </span>
                    <span className="text-emerald-800">
                      ক্যাশে লোন ফেরত (+): <strong>{totalLoanReturned.toFixed(3)} KD</strong>
                    </span>
                  </div>
                )}

                {(periodCardLoanGiven > 0 || periodCardLoanReturned > 0) && (
                  <div className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-sky-50 border border-sky-200 text-[11px] font-mono">
                    <span className="text-sky-900">
                      ব্যাংক কার্ড লোন (ক্যাশের বাইরে): <strong>{periodCardLoanGiven.toFixed(3)} KD</strong>
                    </span>
                    <span className="text-emerald-800">
                      কার্ডে ফেরত: <strong>{periodCardLoanReturned.toFixed(3)} KD</strong>
                    </span>
                  </div>
                )}

                {/* Category breakdown table */}
                <div className="space-y-1.5 pt-1">
                  <span className="text-[11px] font-bold text-slate-700 block">
                    {lang === 'bn' ? 'খাত অনুযায়ী বিবরণী:' : 'Outflow Breakdown:'}
                  </span>
                  <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg overflow-hidden bg-white text-[11px]">
                    {categoryExpenseBreakdown.length === 0 ? (
                      <div className="p-3 text-center text-slate-400">কোনো খরচ রেকর্ড করা হয়নি</div>
                    ) : (
                      categoryExpenseBreakdown.map((cat) => (
                        <div key={cat.id} className="p-2 flex justify-between items-center">
                          <span className="font-medium text-slate-700">
                            {lang === 'bn' ? cat.nameBn : cat.nameEn}
                          </span>
                          <span className="font-mono font-bold text-slate-900">
                            {cat.total.toFixed(3)} KD
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Slip Signatures Footer */}
                <div className="grid grid-cols-2 gap-4 pt-6 border-t border-dashed border-slate-300 text-center text-[10px] text-slate-600">
                  <div className="pt-2 border-t border-slate-400">
                    <span>হিসাব প্রস্তুতকারী: জুয়েল (Juwel)</span>
                  </div>
                  <div className="pt-2 border-t border-slate-400">
                    <span>গ্রাহক / বস: শাকের ভাই</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Modal Actions */}
            <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => handleSendWhatsAppBossStatement()}
                className="px-3.5 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-2xs transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>{lang === 'bn' ? 'হোয়াটসঅ্যাপে পাঠান' : 'Share to WhatsApp'}</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handlePrint}
                  className="px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 rounded-lg flex items-center gap-1 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'প্রিন্ট' : 'Print'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsStatementSlipOpen(false)}
                  className="px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 rounded-lg cursor-pointer"
                >
                  {t('cancel')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* In-App Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-xs no-print">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-sm border border-slate-200 dark:border-slate-800 overflow-hidden p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  {lang === 'bn' ? 'রেকর্ডটি মুছে ফেলবেন?' : 'Delete this record?'}
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                  {deleteTarget.label}
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-3.5 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg cursor-pointer"
              >
                {t('cancel')}
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-3.5 py-1.5 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-lg cursor-pointer"
              >
                {lang === 'bn' ? 'হ্যাঁ, মুছে ফেলুন' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Universal Transaction Edit Modal */}
      <UniversalTransactionEditModal
        isOpen={!!editTarget}
        onClose={() => setEditTarget(null)}
        target={editTarget}
      />

      {/* WhatsApp HD Invoice / Voucher Image Share Modal */}
      <WhatsAppImageShareModal
        isOpen={!!shareVoucher}
        onClose={() => setShareVoucher(null)}
        lang={lang}
        voucherData={shareVoucher}
      />
    </div>
  );
};
