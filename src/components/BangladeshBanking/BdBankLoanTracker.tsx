import React, { useState, useMemo } from 'react';
import { useFinance } from '../../context/FinanceContext';
import {
  HandCoins,
  Plus,
  Download,
  Trash2,
  Calendar,
  Search,
  Edit2,
  X,
  User,
  Check,
  Receipt,
  Phone,
  ChevronDown,
  ChevronUp,
  Landmark,
  MessageCircle,
  AlertTriangle,
  ArrowUpRight,
  ArrowDownLeft,
} from 'lucide-react';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { exportToCSV } from '../../utils/storage';
import { BdReceivableBorrower, BdReceivableTransaction } from '../../types/finance';
import { WhatsAppImageShareModal } from '../Common/WhatsAppImageShareModal';
import { VoucherData, StatementData } from '../../utils/voucherImageGenerator';
import { computeIndividualLoans } from '../../utils/loanTracking';

interface BdBankLoanTrackerProps {
  externalLendBankId?: string;
  onConsumeExternalLendBank?: () => void;
}

export const BdBankLoanTracker: React.FC<BdBankLoanTrackerProps> = ({
  externalLendBankId,
  onConsumeExternalLendBank,
}) => {
  const {
    data,
    lang,
    t,
    isPrivacyMode,
    getBankBalance,
    getBdReceivableTotals,
    getBdBorrowerBalance,
    getNextVoucherNo,
    addBdReceivableBorrower,
    updateBdReceivableBorrower,
    deleteBdReceivableBorrower,
    addBdReceivableTransaction,
    updateBdReceivableTransaction,
    deleteBdReceivableTransaction,
  } = useFinance();

  // Filters & Search
  const [selectedBorrowerFilter, setSelectedBorrowerFilter] = useState<string>('all');
  const [selectedBankFilter, setSelectedBankFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | 'lend' | 'collect'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Modals State
  const [isLendModalOpen, setIsLendModalOpen] = useState(false);
  const [isCollectModalOpen, setIsCollectModalOpen] = useState(false);
  const [expandedBorrowerId, setExpandedBorrowerId] = useState<string | null>(null);

  // Edit & Delete State
  const [editingTx, setEditingTx] = useState<BdReceivableTransaction | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [editingBorrower, setEditingBorrower] = useState<BdReceivableBorrower | null>(null);
  const [deletingTx, setDeletingTx] = useState<BdReceivableTransaction | null>(null);
  const [deletingBorrower, setDeletingBorrower] = useState<BdReceivableBorrower | null>(null);

  // WhatsApp Image Share Modal State
  const [sharingStatementData, setSharingStatementData] = useState<StatementData | null>(null);
  const [sharingTxVoucherData, setSharingTxVoucherData] = useState<VoucherData | null>(null);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);

  // Lend Form State
  const [lendBorrowerMode, setLendBorrowerMode] = useState<'existing' | 'new'>('existing');
  const [lendBorrowerId, setLendBorrowerId] = useState('');
  const [newBorrowerName, setNewBorrowerName] = useState('');
  const [newBorrowerPhone, setNewBorrowerPhone] = useState('');
  const [newBorrowerDueDate, setNewBorrowerDueDate] = useState('');
  const [lendBankId, setLendBankId] = useState('');
  const [lendAmount, setLendAmount] = useState('');
  const [lendDate, setLendDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [lendVoucher, setLendVoucher] = useState('');
  const [lendNote, setLendNote] = useState('');
  const [lendError, setLendError] = useState<string | null>(null);
  const [confirmLowBalanceLend, setConfirmLowBalanceLend] = useState(false);

  // Collect Form State
  const [collectBorrowerId, setCollectBorrowerId] = useState('');
  const [collectParentLoanId, setCollectParentLoanId] = useState('');
  const [collectBankId, setCollectBankId] = useState('');
  const [collectAmount, setCollectAmount] = useState('');
  const [collectDate, setCollectDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [collectVoucher, setCollectVoucher] = useState('');
  const [collectNote, setCollectNote] = useState('');
  const [collectError, setCollectError] = useState<string | null>(null);
  const [confirmOverCollect, setConfirmOverCollect] = useState(false);

  const {
    totalLent,
    totalCollected,
    totalRemaining,
    activeBorrowersCount,
    totalBorrowersCount,
    transactionsCount,
  } = useMemo(() => {
    return getBdReceivableTotals();
  }, [getBdReceivableTotals, data.bdReceivableTransactions, data.bdReceivableBorrowers]);

  const borrowers = useMemo(() => {
    return (data.bdReceivableBorrowers || []).slice().sort((a, b) => a.name.localeCompare(b.name));
  }, [data.bdReceivableBorrowers]);

  const transactions = useMemo(() => {
    return (data.bdReceivableTransactions || [])
      .slice()
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [data.bdReceivableTransactions]);

  // Per-individual-loan computed breakdown (grouped by borrowerId for legacy FIFO compatibility)
  const individualLoansByBorrower = useMemo(() => {
    const origins = transactions
      .filter((tx) => tx.type === 'lend')
      .map((tx) => ({
        id: tx.id,
        groupKey: tx.borrowerId,
        date: tx.date,
        createdAt: tx.createdAt || tx.date,
        amount: Number(tx.amount || 0),
        tx,
      }));
    const repayments = transactions
      .filter((tx) => tx.type === 'collect')
      .map((tx) => ({
        id: tx.id,
        groupKey: tx.borrowerId,
        date: tx.date,
        createdAt: tx.createdAt || tx.date,
        amount: Number(tx.amount || 0),
        linkedLoanId: tx.parentLoanId,
        tx,
      }));

    const { loans } = computeIndividualLoans(origins, repayments);
    const map = new Map<string, typeof loans>();
    for (const loan of loans) {
      const list = map.get(loan.origin.groupKey) || [];
      list.push(loan);
      map.set(loan.origin.groupKey, list);
    }
    return map;
  }, [transactions]);

  const filteredTransactions = useMemo(() => {
    return transactions.filter((tx) => {
      if (selectedBorrowerFilter !== 'all' && tx.borrowerId !== selectedBorrowerFilter) return false;
      if (selectedBankFilter !== 'all' && tx.bankId !== selectedBankFilter) return false;
      if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const nameMatch = tx.borrowerName.toLowerCase().includes(q);
        const noteMatch = tx.note?.toLowerCase().includes(q);
        const voucherMatch = tx.voucherNo?.toLowerCase().includes(q);
        const bankName = data.banks.find((b) => b.id === tx.bankId)?.name?.toLowerCase() || '';
        if (!nameMatch && !noteMatch && !voucherMatch && !bankName.includes(q)) return false;
      }
      return true;
    });
  }, [transactions, selectedBorrowerFilter, selectedBankFilter, typeFilter, searchQuery, data.banks]);

  const getBankName = (bankId: string) => {
    return data.banks.find((b) => b.id === bankId)?.name || (lang === 'bn' ? 'অজানা ব্যাংক' : 'Unknown Bank');
  };

  const handleOpenLend = (borrowerId?: string, bankIdOverride?: string) => {
    setLendError(null);
    setConfirmLowBalanceLend(false);
    if (borrowerId) {
      setLendBorrowerMode('existing');
      setLendBorrowerId(borrowerId);
    } else if (borrowers.length > 0) {
      setLendBorrowerMode('existing');
      setLendBorrowerId(borrowers[0].id);
    } else {
      setLendBorrowerMode('new');
      setLendBorrowerId('');
    }
    setLendBankId(bankIdOverride || data.banks[0]?.id || '');
    setLendAmount('');
    setLendDate(new Date().toISOString().split('T')[0]);
    setLendVoucher(getNextVoucherNo());
    setLendNote('');
    setIsLendModalOpen(true);
  };

  // Trigger Lend modal if parent passed a specific bank shortcut
  React.useEffect(() => {
    if (externalLendBankId) {
      handleOpenLend(undefined, externalLendBankId);
      onConsumeExternalLendBank?.();
    }
  }, [externalLendBankId]);

  const handleOpenCollect = (borrowerId?: string, parentLoanId?: string, prefillAmount?: string) => {
    setCollectError(null);
    setConfirmOverCollect(false);
    const chosenBorrowerId = borrowerId || borrowers[0]?.id || '';
    setCollectBorrowerId(chosenBorrowerId);

    const borrowerLoans = (individualLoansByBorrower.get(chosenBorrowerId) || []).filter(
      (l) => l.remaining > 0.0005
    );
    const matchedLoan = parentLoanId
      ? borrowerLoans.find((l) => l.origin.id === parentLoanId)
      : borrowerLoans.length === 1
      ? borrowerLoans[0]
      : undefined;
    setCollectParentLoanId(matchedLoan?.origin.id || '');

    // Smart default: deposit back into the selected loan's originating bank, else last lend bank, else first BD bank
    const lastLendTx = transactions.find((t) => t.borrowerId === chosenBorrowerId && t.type === 'lend');
    setCollectBankId(matchedLoan?.origin.tx.bankId || lastLendTx?.bankId || data.banks[0]?.id || '');

    setCollectAmount(prefillAmount ?? (matchedLoan ? String(matchedLoan.remaining) : ''));
    setCollectDate(new Date().toISOString().split('T')[0]);
    setCollectVoucher(getNextVoucherNo());
    setCollectNote('');
    setIsCollectModalOpen(true);
  };

  const executeLend = (parsedAmount: number) => {
    let targetBorrowerId = lendBorrowerId;
    let targetBorrowerName = '';

    if (lendBorrowerMode === 'new') {
      const created = addBdReceivableBorrower({
        name: newBorrowerName.trim(),
        phone: newBorrowerPhone.trim() || undefined,
        dueDate: newBorrowerDueDate.trim() || undefined,
      });
      targetBorrowerId = created.id;
      targetBorrowerName = created.name;
    } else {
      const found = borrowers.find((b) => b.id === targetBorrowerId);
      if (!found) return;
      targetBorrowerName = found.name;
    }

    addBdReceivableTransaction({
      borrowerId: targetBorrowerId,
      borrowerName: targetBorrowerName,
      bankId: lendBankId,
      type: 'lend',
      amount: parsedAmount,
      date: lendDate,
      voucherNo: lendVoucher.trim() || undefined,
      note: lendNote.trim() || undefined,
    });

    setIsLendModalOpen(false);
    setNewBorrowerName('');
    setNewBorrowerPhone('');
    setNewBorrowerDueDate('');
    setLendAmount('');
    setLendNote('');
    setLendError(null);
    setConfirmLowBalanceLend(false);
  };

  const handleLendSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLendError(null);

    if (!lendBankId) {
      setLendError(lang === 'bn' ? 'কোন ব্যাংক থেকে লোন দিচ্ছেন তা নির্বাচন করুন' : 'Select source BD bank account');
      return;
    }

    if (lendBorrowerMode === 'new') {
      if (!newBorrowerName.trim()) {
        setLendError(lang === 'bn' ? 'লোন গ্রহীতার নাম লিখুন' : 'Enter borrower name');
        return;
      }
    } else if (!borrowers.some((b) => b.id === lendBorrowerId)) {
      setLendError(lang === 'bn' ? 'লোন গ্রহীতা নির্বাচন করুন' : 'Select a borrower');
      return;
    }

    const parsedAmount = parseFloat(lendAmount);
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      setLendError(lang === 'bn' ? 'সঠিক টাকার পরিমাণ দিন (০ এর বেশি)' : 'Enter a valid amount greater than 0');
      return;
    }

    const currentBankBal = getBankBalance(lendBankId);
    if (currentBankBal < parsedAmount && !confirmLowBalanceLend) {
      setConfirmLowBalanceLend(true);
      return;
    }

    executeLend(parsedAmount);
  };

  const executeCollect = (parsedAmount: number) => {
    const found = borrowers.find((b) => b.id === collectBorrowerId);
    if (!found) return;

    const matchedLoan = collectParentLoanId
      ? (individualLoansByBorrower.get(found.id) || []).find((l) => l.origin.id === collectParentLoanId)
      : undefined;

    addBdReceivableTransaction({
      borrowerId: found.id,
      borrowerName: found.name,
      bankId: collectBankId,
      type: 'collect',
      amount: parsedAmount,
      date: collectDate,
      voucherNo: collectVoucher.trim() || undefined,
      parentLoanId: collectParentLoanId || undefined,
      note:
        collectNote.trim() ||
        (matchedLoan?.origin.tx.note
          ? lang === 'bn'
            ? `${matchedLoan.origin.tx.note} — ফেরত`
            : `Return: ${matchedLoan.origin.tx.note}`
          : undefined),
    });

    setIsCollectModalOpen(false);
    setCollectParentLoanId('');
    setCollectAmount('');
    setCollectNote('');
    setCollectError(null);
    setConfirmOverCollect(false);
  };

  const handleCollectSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setCollectError(null);

    const found = borrowers.find((b) => b.id === collectBorrowerId);
    if (!found) {
      setCollectError(lang === 'bn' ? 'লোন গ্রহীতা নির্বাচন করুন' : 'Select a borrower');
      return;
    }

    if (!collectBankId) {
      setCollectError(lang === 'bn' ? 'কোন ব্যাংকে টাকা জমা হবে তা নির্বাচন করুন' : 'Select destination BD bank account');
      return;
    }

    const parsedAmount = parseFloat(collectAmount);
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      setCollectError(lang === 'bn' ? 'সঠিক টাকার পরিমাণ দিন' : 'Enter a valid amount');
      return;
    }

    const currentBal = getBdBorrowerBalance(found.id);
    if (parsedAmount > currentBal.remaining + 0.01 && !confirmOverCollect) {
      setConfirmOverCollect(true);
      return;
    }

    executeCollect(parsedAmount);
  };

  const handleSendWhatsAppReminder = (borrower: BdReceivableBorrower) => {
    const bal = getBdBorrowerBalance(borrower.id);
    setSharingStatementData({
      borrowerName: borrower.name,
      phone: borrower.phone,
      date: new Date().toLocaleDateString('en-GB'),
      totalLent: bal.totalLent,
      totalCollected: bal.totalCollected,
      remainingDue: bal.remaining,
      currency: 'BDT',
      dueDate: borrower.dueDate,
    });
    setSharingTxVoucherData(null);
    setIsShareModalOpen(true);
  };

  const handleEditTxSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTx) return;
    setEditError(null);

    const parsedAmount = parseFloat(String(editingTx.amount));
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      setEditError(lang === 'bn' ? 'সঠিক টাকার পরিমাণ দিন' : 'Enter a valid amount');
      return;
    }

    if (!editingTx.bankId) {
      setEditError(lang === 'bn' ? 'ব্যাংক অ্যাকাউন্ট নির্বাচন করুন' : 'Select a bank account');
      return;
    }

    updateBdReceivableTransaction(editingTx.id, {
      bankId: editingTx.bankId,
      amount: parsedAmount,
      date: editingTx.date,
      type: editingTx.type,
      voucherNo: editingTx.voucherNo?.trim() || undefined,
      note: editingTx.note?.trim() || undefined,
    });

    setEditingTx(null);
    setEditError(null);
  };

  const handleEditBorrowerSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBorrower || !editingBorrower.name.trim()) return;

    updateBdReceivableBorrower(editingBorrower.id, {
      name: editingBorrower.name.trim(),
      phone: editingBorrower.phone?.trim() || undefined,
      dueDate: editingBorrower.dueDate?.trim() || undefined,
      notes: editingBorrower.notes?.trim() || undefined,
    });

    setEditingBorrower(null);
  };

  const handleExportCSV = () => {
    const headers = [
      lang === 'bn' ? 'তারিখ' : 'Date',
      lang === 'bn' ? 'গ্রহীতার নাম' : 'Borrower',
      lang === 'bn' ? 'ধরণ' : 'Type',
      lang === 'bn' ? 'সংশ্লিষ্ট ব্যাংক' : 'BD Bank',
      lang === 'bn' ? 'ভাউচার / রেফারেন্স' : 'Voucher #',
      lang === 'bn' ? 'পরিমাণ (BDT)' : 'Amount (BDT)',
      lang === 'bn' ? 'নোট' : 'Notes',
    ];

    const rows = filteredTransactions.map((tx) => [
      tx.date,
      tx.borrowerName,
      tx.type === 'lend'
        ? lang === 'bn' ? 'লোন প্রদান (- ব্যাংক)' : 'Loan Given (- Bank)'
        : lang === 'bn' ? 'ফেরত আদায় (+ ব্যাংক)' : 'Loan Return (+ Bank)',
      getBankName(tx.bankId),
      tx.voucherNo || '',
      tx.amount,
      tx.note || '',
    ]);

    exportToCSV(`BD_Bank_Loans_Receivable_${new Date().toISOString().split('T')[0]}`, [headers, ...rows]);
  };

  return (
    <div className="space-y-6">
      {/* Header & Summary Strip */}
      <div className="bg-white dark:bg-slate-900 rounded-xl p-4 sm:p-5 border border-slate-200 dark:border-slate-800 shadow-2xs no-print">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800/60 flex items-center justify-center text-amber-700 dark:text-amber-400 shrink-0">
              <HandCoins className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {lang === 'bn' ? 'বাংলাদেশ ব্যাংক থেকে লোন প্রদান ও আদায় খতিয়ান' : 'BD Bank Lending & Loan Recovery Ledger'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {lang === 'bn'
                  ? 'ব্যাংক থেকে কাউকে লোন দিলে ব্যাংক ব্যালেন্স কমবে (-) এবং ফেরত নিলে নির্বাচিত ব্যাংকে যোগ (+) হবে'
                  : 'Lending deducts from a BD bank (-) and repayment credits back into any chosen BD bank (+)'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => handleOpenLend()}
              className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-2xs transition-colors cursor-pointer"
            >
              <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
              <span>{lang === 'bn' ? 'লোন দিন (- ব্যাংক)' : 'Give Loan (- Bank)'}</span>
            </button>

            <button
              type="button"
              onClick={() => handleOpenCollect()}
              disabled={borrowers.length === 0}
              className={`flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-lg shadow-2xs transition-colors ${
                borrowers.length === 0
                  ? 'bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-500 cursor-not-allowed'
                  : 'text-white bg-emerald-600 hover:bg-emerald-700 cursor-pointer'
              }`}
            >
              <ArrowDownLeft className="w-3.5 h-3.5 shrink-0" />
              <span>{lang === 'bn' ? 'ফেরত নিন (+ ব্যাংক)' : 'Collect (+ Bank)'}</span>
            </button>

            <button
              type="button"
              onClick={handleExportCSV}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 rounded-lg transition-colors shadow-2xs cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-slate-500" />
              <span>CSV</span>
            </button>
          </div>
        </div>

        {/* 4 KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 pt-5">
          <div className="bg-linear-to-br from-indigo-50 via-blue-50/70 to-indigo-100/50 dark:from-indigo-950/60 dark:via-slate-900 dark:to-indigo-950/30 rounded-xl p-4 border border-indigo-200 dark:border-indigo-800/70 shadow-2xs">
            <p className="text-[11px] font-bold text-indigo-900 dark:text-indigo-300 uppercase tracking-wider">
              {lang === 'bn' ? 'মোট লোন প্রদান (-)' : 'Total Lent (-)'}
            </p>
            <p className="text-xl sm:text-2xl font-black text-indigo-950 dark:text-white font-mono tabular-nums mt-1.5">
              {formatCurrency(totalLent, 'BDT', lang, isPrivacyMode)}
            </p>
            <p className="text-[11px] text-indigo-700 dark:text-indigo-400 font-medium mt-1">
              {lang === 'bn' ? 'ব্যাংক থেকে মোট প্রদত্ত লোন' : 'Total disbursed from banks'}
            </p>
          </div>

          <div className="bg-linear-to-br from-emerald-50 via-teal-50/70 to-emerald-100/50 dark:from-emerald-950/60 dark:via-slate-900 dark:to-emerald-950/30 rounded-xl p-4 border border-emerald-200 dark:border-emerald-800/70 shadow-2xs">
            <p className="text-[11px] font-bold text-emerald-900 dark:text-emerald-300 uppercase tracking-wider">
              {lang === 'bn' ? 'ব্যাংকে ফেরত আদায় (+)' : 'Recovered to Bank (+)'}
            </p>
            <p className="text-xl sm:text-2xl font-black text-emerald-950 dark:text-white font-mono tabular-nums mt-1.5">
              {formatCurrency(totalCollected, 'BDT', lang, isPrivacyMode)}
            </p>
            <p className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium mt-1">
              {totalLent > 0
                ? `${((totalCollected / totalLent) * 100).toFixed(0)}% ${lang === 'bn' ? 'ব্যাংকে ফেরত জমা হয়েছে' : 'recovered'}`
                : lang === 'bn' ? 'এখনো আদায় হয়নি' : 'No repayments yet'}
            </p>
          </div>

          <div className="bg-linear-to-br from-amber-50 via-orange-50/70 to-amber-100/50 dark:from-amber-950/60 dark:via-slate-900 dark:to-orange-950/30 rounded-xl p-4 border border-amber-200 dark:border-amber-800/70 shadow-2xs">
            <p className="text-[11px] font-bold text-amber-900 dark:text-amber-300 uppercase tracking-wider">
              {lang === 'bn' ? 'অবশিষ্ট পাওনা বাকি' : 'Remaining Due'}
            </p>
            <p className="text-xl sm:text-2xl font-black text-amber-950 dark:text-white font-mono tabular-nums mt-1.5">
              {formatCurrency(totalRemaining, 'BDT', lang, isPrivacyMode)}
            </p>
            <p className="text-[11px] text-amber-800 dark:text-amber-400 font-medium mt-1">
              {activeBorrowersCount} {lang === 'bn' ? 'জনের কাছে টাকা পাওনা বাকি' : 'borrowers have pending due'}
            </p>
          </div>

          <div className="bg-linear-to-br from-slate-50 via-slate-100/70 to-slate-200/40 dark:from-slate-800/70 dark:via-slate-900 dark:to-slate-800/40 rounded-xl p-4 border border-slate-200 dark:border-slate-700 shadow-2xs">
            <p className="text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
              {lang === 'bn' ? 'গ্রহীতা ও লেনদেন' : 'Borrowers & Entries'}
            </p>
            <p className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white font-mono tabular-nums mt-1.5">
              {totalBorrowersCount} {lang === 'bn' ? 'জন' : 'people'}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium mt-1">
              {transactionsCount} {lang === 'bn' ? 'টি লোন প্রদান ও আদায় এন্ট্রি' : 'total lend & collect entries'}
            </p>
          </div>
        </div>
      </div>

      {/* Borrower Cards Grid */}
      <div className="space-y-3.5 no-print">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <User className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
              <span>{lang === 'bn' ? 'ব্যক্তিভিত্তিক ব্যাংক লোন ও পাওনা অ্যাকাউন্ট' : 'Borrower-Wise Loan Accounts'}</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {lang === 'bn'
                ? 'প্রতিটি ব্যক্তির নামে আলাদা কার্ড — টাকা ফেরত নিলে “ফেরত নিন” এ ক্লিক করলেই ব্যাংকের ব্যালেন্স বেড়ে যাবে ও পাওনা কমবে।'
                : 'Individual cards with running balances. Collecting repayment adds directly to the selected BD bank.'}
            </p>
          </div>
        </div>

        {borrowers.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center">
            <HandCoins className="w-10 h-10 mx-auto text-slate-300 dark:text-slate-600 mb-2" />
            <p className="text-xs font-bold text-slate-600 dark:text-slate-300">
              {lang === 'bn' ? 'বাংলাদেশ ব্যাংক থেকে এখনো কোনো লোন এন্ট্রি করা হয়নি' : 'No BD bank loans recorded yet'}
            </p>
            <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">
              {lang === 'bn'
                ? 'উপরের “লোন দিন (- ব্যাংক)” বাটনে ক্লিক করে প্রথম হিসাব যুক্ত করুন।'
                : 'Click "Give Loan (- Bank)" above to record your first bank loan.'}
            </p>
            <button
              type="button"
              onClick={() => handleOpenLend()}
              className="mt-3 px-3.5 py-1.5 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-2xs cursor-pointer"
            >
              {lang === 'bn' ? '+ প্রথম ব্যাংক লোন এন্ট্রি করুন' : '+ Record First Loan'}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {borrowers.map((borrower) => {
              const bal = getBdBorrowerBalance(borrower.id);
              const isCleared = bal.remaining <= 0.01;
              const recoveryPercent = bal.totalLent > 0 ? (bal.totalCollected / bal.totalLent) * 100 : 0;
              const isExpanded = expandedBorrowerId === borrower.id;

              return (
                <div
                  key={borrower.id}
                  className={`bg-white dark:bg-slate-900 rounded-xl border transition-all duration-150 shadow-xs hover:shadow-md ${
                    isCleared
                      ? 'border-emerald-200 dark:border-emerald-800/60'
                      : 'border-amber-300/80 dark:border-amber-700/60'
                  }`}
                >
                  {/* Header */}
                  <div className="p-4 border-b border-slate-100 dark:border-slate-800">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`w-9 h-9 rounded-lg flex items-center justify-center font-bold text-sm shrink-0 ${
                            isCleared
                              ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300'
                              : 'bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300'
                          }`}
                        >
                          {borrower.name.charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <h4 className="text-sm font-bold text-slate-900 dark:text-white leading-tight truncate">
                            {borrower.name}
                          </h4>
                          {borrower.phone && (
                            <span className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1 mt-0.5 font-mono">
                              <Phone className="w-3 h-3 shrink-0" />
                              <span>{borrower.phone}</span>
                            </span>
                          )}
                        </div>
                      </div>

                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap shrink-0 ${
                          isCleared
                            ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60'
                            : 'bg-amber-100 dark:bg-amber-950/70 text-amber-900 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60'
                        }`}
                      >
                        {isCleared
                          ? lang === 'bn' ? 'পরিশোধিত' : 'Cleared'
                          : lang === 'bn' ? 'পাওনা বাকি' : 'Due'}
                      </span>
                    </div>

                    {borrower.notes && (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-2 bg-slate-50 dark:bg-slate-800/60 p-1.5 rounded border border-slate-100 dark:border-slate-800 italic">
                        {borrower.notes}
                      </p>
                    )}

                    {borrower.dueDate && (
                      <div className="flex items-center gap-1.5 mt-2 px-2 py-1 rounded bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                        <Calendar className="w-3 h-3 text-slate-500 dark:text-slate-400 shrink-0" />
                        <span className="text-[10px] font-medium text-slate-600 dark:text-slate-300">
                          {lang === 'bn' ? 'ফেরতের সম্ভাব্য তারিখ:' : 'Due Date:'}{' '}
                          <span className="font-mono font-bold text-slate-800 dark:text-slate-100">{borrower.dueDate}</span>
                        </span>
                        {!isCleared && borrower.dueDate < new Date().toISOString().split('T')[0] && (
                          <span className="ml-auto px-1.5 py-0.5 rounded text-[9px] font-bold bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60 uppercase">
                            {lang === 'bn' ? 'মেয়াদোত্তীর্ণ' : 'Overdue'}
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Body */}
                  <div className="p-4 space-y-3">
                    <div className="flex justify-between items-baseline text-xs">
                      <span className="text-slate-500 dark:text-slate-400">{lang === 'bn' ? 'মোট লোন প্রদান:' : 'Total Lent:'}</span>
                      <span className="font-mono tabular-nums font-bold text-indigo-900 dark:text-indigo-300">
                        {formatCurrency(bal.totalLent, 'BDT', lang, isPrivacyMode)}
                      </span>
                    </div>

                    <div className="flex justify-between items-baseline text-xs">
                      <span className="text-slate-500 dark:text-slate-400">{lang === 'bn' ? 'ব্যাংকে ফেরত:' : 'Recovered:'}</span>
                      <span className="font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400">
                        +{formatCurrency(bal.totalCollected, 'BDT', lang, isPrivacyMode)}
                      </span>
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-[10px] text-slate-400 dark:text-slate-500">
                        <span>{lang === 'bn' ? 'আদায়ের অগ্রগতি' : 'Recovery progress'}</span>
                        <span className="font-mono tabular-nums font-bold text-slate-600 dark:text-slate-300">
                          {recoveryPercent.toFixed(0)}%
                        </span>
                      </div>
                      <div className="w-full bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            isCleared ? 'bg-emerald-500' : 'bg-amber-500'
                          }`}
                          style={{ width: `${Math.min(100, recoveryPercent)}%` }}
                        />
                      </div>
                    </div>

                    <div
                      className={`p-2.5 rounded-lg flex items-center justify-between text-xs ${
                        isCleared
                          ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800/60'
                          : 'bg-amber-50 dark:bg-amber-950/40 text-amber-950 dark:text-amber-200 border border-amber-200 dark:border-amber-800/60'
                      }`}
                    >
                      <span className="font-bold">{lang === 'bn' ? 'মোট অবশিষ্ট পাওনা:' : 'Total Remaining:'}</span>
                      <span className="font-mono tabular-nums text-sm font-bold">
                        {formatCurrency(bal.remaining, 'BDT', lang, isPrivacyMode)}
                      </span>
                    </div>

                    {/* Individual Loans Breakdown (each loan shown separately) */}
                    {(individualLoansByBorrower.get(borrower.id) || []).length > 0 && (
                      <div className="space-y-1.5 pt-1">
                        <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 block">
                          {lang === 'bn'
                            ? `আলাদা লোনসমূহ (${(individualLoansByBorrower.get(borrower.id) || []).length}):`
                            : `Individual Loans (${(individualLoansByBorrower.get(borrower.id) || []).length}):`}
                        </span>
                        <div className="space-y-1.5 max-h-44 overflow-y-auto pr-0.5">
                          {(individualLoansByBorrower.get(borrower.id) || []).map((loan) => {
                            const hasDue = loan.remaining > 0.0005;
                            const reason =
                              loan.origin.tx.note?.trim() ||
                              (lang === 'bn' ? 'সাধারণ লোন' : 'General Loan');
                            const bankLabel = getBankName(loan.origin.tx.bankId);
                            return (
                              <div
                                key={loan.origin.id}
                                className={`p-2 rounded-lg border text-[11px] flex items-center justify-between gap-2 ${
                                  hasDue
                                    ? 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700'
                                    : 'bg-emerald-50/40 dark:bg-emerald-950/20 border-emerald-200/70 dark:border-emerald-800/50 opacity-80'
                                }`}
                              >
                                <div className="min-w-0">
                                  <p className="font-bold text-slate-800 dark:text-slate-100 truncate" title={reason}>
                                    {reason}
                                  </p>
                                  <p className="text-[10px] font-mono text-slate-500 dark:text-slate-400 truncate">
                                    {loan.origin.date} • {bankLabel}
                                    {loan.returned > 0.0005 && (
                                      <span className="text-emerald-700 dark:text-emerald-400">
                                        {' '}({lang === 'bn' ? 'ফেরত' : 'Paid'}: {formatCurrency(loan.returned, 'BDT', lang, isPrivacyMode)})
                                      </span>
                                    )}
                                  </p>
                                </div>
                                <div className="shrink-0 text-right">
                                  {hasDue ? (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleOpenCollect(borrower.id, loan.origin.id, String(loan.remaining))
                                      }
                                      className="px-2 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[10px] font-mono cursor-pointer transition-colors"
                                      title={lang === 'bn' ? 'এই নির্দিষ্ট লোনে ফেরত নিন' : 'Collect this specific loan'}
                                    >
                                      {formatCurrency(loan.remaining, 'BDT', lang, isPrivacyMode)} ↙
                                    </button>
                                  ) : (
                                    <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
                                      ✓ {lang === 'bn' ? 'পরিশোধ' : 'Paid'}
                                    </span>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Quick Actions */}
                    <div className="grid grid-cols-3 gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() => handleOpenCollect(borrower.id)}
                        disabled={isCleared}
                        className={`py-1.5 px-1.5 text-[11px] font-bold rounded-lg transition-colors flex items-center justify-center gap-1 ${
                          isCleared
                            ? 'bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 cursor-not-allowed'
                            : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-2xs cursor-pointer'
                        }`}
                      >
                        <Check className="w-3 h-3 shrink-0" />
                        <span>{lang === 'bn' ? 'ফেরত নিন' : 'Collect'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleOpenLend(borrower.id)}
                        className="py-1.5 px-1.5 text-[11px] font-bold rounded-lg bg-indigo-50 dark:bg-indigo-950/50 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/60 transition-colors flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3 h-3 shrink-0" />
                        <span>{lang === 'bn' ? 'আরও লোন' : 'Lend'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleSendWhatsAppReminder(borrower)}
                        className="py-1.5 px-1.5 text-[11px] font-bold rounded-lg bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800/60 transition-colors flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <MessageCircle className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <span>{lang === 'bn' ? 'স্লিপ/ছবি' : 'Share'}</span>
                      </button>
                    </div>

                    {/* Footer Expand + Edit/Delete */}
                    <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px]">
                      <button
                        type="button"
                        onClick={() => setExpandedBorrowerId(isExpanded ? null : borrower.id)}
                        className="text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <span>
                          {isExpanded
                            ? lang === 'bn' ? 'ইতিহাস বন্ধ করুন' : 'Hide History'
                            : lang === 'bn' ? `ব্যাংক হিসাব দেখুন (${bal.transactions.length})` : `History (${bal.transactions.length})`}
                        </span>
                        {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                      </button>

                      <div className="flex items-center gap-1.5 text-slate-400 dark:text-slate-500">
                        <button
                          type="button"
                          onClick={() => setEditingBorrower(borrower)}
                          className="hover:text-indigo-600 dark:hover:text-indigo-400 p-0.5 cursor-pointer"
                          title={lang === 'bn' ? 'ব্যক্তির তথ্য এডিট' : 'Edit Borrower'}
                        >
                          <Edit2 className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingBorrower(borrower)}
                          className="hover:text-rose-600 dark:hover:text-rose-400 p-0.5 cursor-pointer"
                          title={lang === 'bn' ? 'অ্যাকাউন্ট মুছুন' : 'Delete Borrower'}
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>

                    {/* Expanded History */}
                    {isExpanded && (
                      <div className="mt-3 pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2 text-xs">
                        {bal.transactions.length === 0 ? (
                          <p className="text-[11px] text-slate-400 italic">
                            {lang === 'bn' ? 'কোন লেনদেন নেই' : 'No transactions recorded'}
                          </p>
                        ) : (
                          <div className="max-h-56 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 pr-1">
                            {bal.transactions.map((tx) => (
                              <div key={tx.id} className="py-2 flex items-center justify-between gap-2">
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span
                                      className={`px-1.5 py-0.2 rounded text-[9px] font-bold uppercase ${
                                        tx.type === 'lend'
                                          ? 'bg-rose-100 dark:bg-rose-950/70 text-rose-800 dark:text-rose-300'
                                          : 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300'
                                      }`}
                                    >
                                      {tx.type === 'lend'
                                        ? lang === 'bn' ? 'লোন (- ব্যাংক)' : 'Lent (- Bank)'
                                        : lang === 'bn' ? 'ফেরত (+ ব্যাংক)' : 'Return (+ Bank)'}
                                    </span>
                                    <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400">{tx.date}</span>
                                    {tx.voucherNo && (
                                      <span className="text-[9px] text-indigo-600 dark:text-indigo-400 font-mono">#{tx.voucherNo}</span>
                                    )}
                                  </div>
                                  <p className="text-[10px] font-medium text-slate-600 dark:text-slate-300 truncate mt-0.5">
                                    {getBankName(tx.bankId)}
                                  </p>
                                  {tx.note && <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">{tx.note}</p>}
                                </div>

                                <div className="text-right shrink-0">
                                  <span
                                    className={`font-mono tabular-nums font-bold block ${
                                      tx.type === 'lend'
                                        ? 'text-rose-700 dark:text-rose-400'
                                        : 'text-emerald-700 dark:text-emerald-400'
                                    }`}
                                  >
                                    {tx.type === 'lend' ? '-' : '+'}
                                    {formatCurrency(tx.amount, 'BDT', lang, isPrivacyMode)}
                                  </span>
                                  <div className="flex items-center justify-end gap-1 mt-0.5">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditError(null);
                                        setEditingTx(tx);
                                      }}
                                      className="text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 p-0.5 cursor-pointer"
                                    >
                                      <Edit2 className="w-2.5 h-2.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setDeletingTx(tx)}
                                      className="text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 p-0.5 cursor-pointer"
                                    >
                                      <Trash2 className="w-2.5 h-2.5" />
                                    </button>
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Audit Ledger Table */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs overflow-hidden no-print">
        <div className="p-4 bg-slate-50/70 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Receipt className="w-4 h-4 text-slate-600 dark:text-slate-300 shrink-0" />
            <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wide">
              {lang === 'bn' ? 'ব্যাংক লোন ও ফেরত লেনদেন খতিয়ান' : 'BD Bank Loan & Recovery Ledger'}
            </h3>
          </div>

          <div className="flex items-center gap-2 flex-wrap text-xs">
            <select
              value={selectedBorrowerFilter}
              onChange={(e) => setSelectedBorrowerFilter(e.target.value)}
              className="px-2.5 py-1.5 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 font-medium text-slate-700 dark:text-slate-200"
            >
              <option value="all">{lang === 'bn' ? 'সকল গ্রহীতা' : 'All Borrowers'}</option>
              {borrowers.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>

            <select
              value={selectedBankFilter}
              onChange={(e) => setSelectedBankFilter(e.target.value)}
              className="px-2.5 py-1.5 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 font-medium text-slate-700 dark:text-slate-200"
            >
              <option value="all">{lang === 'bn' ? 'সকল ব্যাংক' : 'All Banks'}</option>
              {data.banks.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>

            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as 'all' | 'lend' | 'collect')}
              className="px-2.5 py-1.5 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 font-medium text-slate-700 dark:text-slate-200"
            >
              <option value="all">{lang === 'bn' ? 'সকল ধরন' : 'All Types'}</option>
              <option value="lend">{lang === 'bn' ? 'লোন প্রদান (- ব্যাংক)' : 'Loan Given (- Bank)'}</option>
              <option value="collect">{lang === 'bn' ? 'ফেরত আদায় (+ ব্যাংক)' : 'Collected (+ Bank)'}</option>
            </select>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
              <input
                type="text"
                placeholder={lang === 'bn' ? 'খুঁজুন...' : 'Search...'}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-7 pr-3 py-1.5 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white w-36 sm:w-44"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100/80 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 font-semibold uppercase text-[10px]">
                <th className="py-2.5 px-3.5 whitespace-nowrap">{lang === 'bn' ? 'তারিখ' : 'Date'}</th>
                <th className="py-2.5 px-3.5 whitespace-nowrap">{lang === 'bn' ? 'গ্রহীতার নাম' : 'Borrower'}</th>
                <th className="py-2.5 px-3.5 whitespace-nowrap">{lang === 'bn' ? 'ধরণ ও ব্যাংক প্রভাব' : 'Type & Bank Effect'}</th>
                <th className="py-2.5 px-3.5 whitespace-nowrap">{lang === 'bn' ? 'সংশ্লিষ্ট ব্যাংক' : 'Bank Account'}</th>
                <th className="py-2.5 px-3.5 whitespace-nowrap">{lang === 'bn' ? 'ভাউচার' : 'Voucher'}</th>
                <th className="py-2.5 px-3.5">{lang === 'bn' ? 'নোট' : 'Note'}</th>
                <th className="py-2.5 px-3.5 text-right whitespace-nowrap">{lang === 'bn' ? 'পরিমাণ (BDT)' : 'Amount'}</th>
                <th className="py-2.5 px-3.5 text-right whitespace-nowrap">{lang === 'bn' ? 'অ্যাকশন' : 'Action'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-800 dark:text-slate-200">
              {filteredTransactions.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400 dark:text-slate-500">
                    {lang === 'bn' ? 'কোনো ব্যাংক লোন লেনদেন পাওয়া যায়নি' : 'No bank loan transactions found'}
                  </td>
                </tr>
              ) : (
                filteredTransactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors">
                    <td className="py-2.5 px-3.5 whitespace-nowrap font-mono text-slate-600 dark:text-slate-400">
                      {formatDate(tx.date, lang)}
                    </td>
                    <td className="py-2.5 px-3.5 whitespace-nowrap font-bold text-slate-900 dark:text-white">
                      {tx.borrowerName}
                    </td>
                    <td className="py-2.5 px-3.5 whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          tx.type === 'lend'
                            ? 'bg-rose-100 dark:bg-rose-950/70 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60'
                            : 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60'
                        }`}
                      >
                        {tx.type === 'lend'
                          ? lang === 'bn' ? 'লোন প্রদান (- ব্যাংক)' : 'Lent (- Bank)'
                          : lang === 'bn' ? 'ফেরত জমা (+ ব্যাংক)' : 'Collected (+ Bank)'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3.5 max-w-[180px] truncate font-medium text-slate-700 dark:text-slate-300" title={getBankName(tx.bankId)}>
                      {getBankName(tx.bankId)}
                    </td>
                    <td className="py-2.5 px-3.5 whitespace-nowrap font-mono text-[11px] text-slate-500 dark:text-slate-400">
                      {tx.voucherNo ? `#${tx.voucherNo}` : '—'}
                    </td>
                    <td className="py-2.5 px-3.5 text-slate-600 dark:text-slate-300 max-w-xs truncate">
                      {tx.note || '—'}
                    </td>
                    <td className="py-2.5 px-3.5 text-right font-mono tabular-nums font-bold whitespace-nowrap">
                      <span className={tx.type === 'lend' ? 'text-rose-700 dark:text-rose-400' : 'text-emerald-700 dark:text-emerald-400'}>
                        {tx.type === 'lend' ? '-' : '+'}
                        {formatCurrency(tx.amount, 'BDT', lang, isPrivacyMode)}
                      </span>
                    </td>
                    <td className="py-2.5 px-3.5 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            const b = borrowers.find((x) => x.id === tx.borrowerId);
                            setSharingTxVoucherData({
                              id: tx.id,
                              date: formatDate(tx.date, lang),
                              currency: 'BDT',
                              amount: tx.amount,
                              type: tx.type === 'lend' ? 'loan' : 'income',
                              sectionNameBn: 'বাংলাদেশের ব্যাংক লোন ও পাওনা',
                              sectionNameEn: 'BD Bank Loan & Recovery',
                              categoryNameBn:
                                tx.type === 'lend'
                                  ? `ব্যাংক থেকে লোন প্রদান: ${tx.borrowerName}`
                                  : `ব্যাংকে লোন ফেরত জমা: ${tx.borrowerName}`,
                              categoryNameEn:
                                tx.type === 'lend'
                                  ? `Bank Loan Given: ${tx.borrowerName}`
                                  : `Loan Returned to Bank: ${tx.borrowerName}`,
                              borrowerName: tx.borrowerName,
                              bankName: getBankName(tx.bankId),
                              voucherNo: tx.voucherNo,
                              note: tx.note,
                              recipientPhone: b?.phone,
                            });
                            setSharingStatementData(null);
                            setIsShareModalOpen(true);
                          }}
                          className="p-1 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 rounded transition-colors cursor-pointer"
                          title={lang === 'bn' ? 'ভাউচার ছবি শেয়ার/কপি করুন' : 'Share Voucher Image'}
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditError(null);
                            setEditingTx(tx);
                          }}
                          className="p-1 text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 rounded cursor-pointer"
                          title={lang === 'bn' ? 'এডিট' : 'Edit'}
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingTx(tx)}
                          className="p-1 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded cursor-pointer"
                          title={lang === 'bn' ? 'মুছুন' : 'Delete'}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL 1: Give Loan (- BD Bank) */}
      {isLendModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 dark:bg-black/75 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-md border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-indigo-50 dark:bg-indigo-950/50">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center">
                  <ArrowUpRight className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-indigo-950 dark:text-indigo-200">
                    {lang === 'bn' ? 'ব্যাংক থেকে টাকা লোন দিন (-)' : 'Give Loan from BD Bank (-)'}
                  </h3>
                  <p className="text-[11px] text-indigo-700 dark:text-indigo-300">
                    {lang === 'bn' ? 'নির্বাচিত ব্যাংক থেকে বিয়োগ হবে ও পাওনা খাতায় যোগ হবে' : 'Deducts from selected bank & adds to borrower due'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsLendModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleLendSubmit} className="p-5 space-y-3.5 text-xs max-h-[80vh] overflow-y-auto">
              {lendError && (
                <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200 font-medium">
                  {lendError}
                </div>
              )}

              {confirmLowBalanceLend && (
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 space-y-2">
                  <p className="font-bold flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                    <span>
                      {lang === 'bn'
                        ? `সতর্কতা: নির্বাচিত ব্যাংকে বর্তমান ব্যালেন্স ${formatCurrency(getBankBalance(lendBankId), 'BDT', lang)}, যা লোনের চেয়ে কম।`
                        : `Warning: Selected bank balance (${formatCurrency(getBankBalance(lendBankId), 'BDT', lang)}) is less than loan amount.`}
                    </span>
                  </p>
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmLowBalanceLend(false)}
                      className="px-2.5 py-1 rounded-md bg-white dark:bg-slate-800 border border-amber-300 dark:border-amber-700 font-semibold cursor-pointer"
                    >
                      {lang === 'bn' ? 'ফিরে যান' : 'Back'}
                    </button>
                    <button
                      type="submit"
                      className="px-3 py-1 rounded-md bg-amber-600 hover:bg-amber-700 text-white font-bold cursor-pointer"
                    >
                      {lang === 'bn' ? 'তবুও সেভ করুন' : 'Proceed Anyway'}
                    </button>
                  </div>
                </div>
              )}

              {/* Source BD Bank */}
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {lang === 'bn' ? 'কোন ব্যাংক থেকে টাকা দিচ্ছেন? (-)' : 'Source BD Bank (-)'} <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <Landmark className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
                  <select
                    value={lendBankId}
                    onChange={(e) => {
                      setLendBankId(e.target.value);
                      setConfirmLowBalanceLend(false);
                    }}
                    required
                    className="w-full pl-8 pr-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-lg font-medium"
                  >
                    {data.banks.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name} (স্থিতি: {formatCurrency(getBankBalance(b.id), 'BDT', lang)})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Borrower Mode */}
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {lang === 'bn' ? 'লোন গ্রহীতা (কাকে দিচ্ছেন)' : 'Borrower'} <span className="text-rose-500">*</span>
                </label>
                <div className="grid grid-cols-2 gap-2 mb-2">
                  <button
                    type="button"
                    onClick={() => setLendBorrowerMode('existing')}
                    disabled={borrowers.length === 0}
                    className={`py-1.5 px-3 rounded-lg border text-xs font-semibold cursor-pointer ${
                      lendBorrowerMode === 'existing'
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {lang === 'bn' ? 'পূর্বের গ্রহীতা' : 'Existing'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setLendBorrowerMode('new')}
                    className={`py-1.5 px-3 rounded-lg border text-xs font-semibold cursor-pointer ${
                      lendBorrowerMode === 'new'
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {lang === 'bn' ? '+ নতুন গ্রহীতা' : '+ New Borrower'}
                  </button>
                </div>

                {lendBorrowerMode === 'existing' ? (
                  <select
                    value={lendBorrowerId}
                    onChange={(e) => setLendBorrowerId(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-lg font-medium"
                  >
                    {borrowers.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name} {b.phone ? `(${b.phone})` : ''}
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="space-y-2">
                    <input
                      type="text"
                      placeholder={lang === 'bn' ? 'গ্রহীতার নাম (যেমন: মামুন ভাই / করিম)' : 'Borrower Name'}
                      value={newBorrowerName}
                      onChange={(e) => setNewBorrowerName(e.target.value)}
                      required
                      className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-lg font-medium"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        placeholder={lang === 'bn' ? 'মোবাইল (ঐচ্ছিক)' : 'Phone (Optional)'}
                        value={newBorrowerPhone}
                        onChange={(e) => setNewBorrowerPhone(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-lg font-mono"
                      />
                      <input
                        type="date"
                        value={newBorrowerDueDate}
                        onChange={(e) => setNewBorrowerDueDate(e.target.value)}
                        title={lang === 'bn' ? 'ফেরতের সম্ভাব্য তারিখ (ঐচ্ছিক)' : 'Due Date (Optional)'}
                        className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-lg"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {lang === 'bn' ? 'পরিমাণ (BDT ৳)' : 'Amount (BDT ৳)'} <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    step="1"
                    placeholder="0"
                    value={lendAmount}
                    onChange={(e) => {
                      setLendAmount(e.target.value);
                      setConfirmLowBalanceLend(false);
                    }}
                    required
                    className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-lg font-mono font-bold text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {lang === 'bn' ? 'তারিখ' : 'Date'} <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    value={lendDate}
                    onChange={(e) => setLendDate(e.target.value)}
                    required
                    className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {lang === 'bn' ? 'ভাউচার / রেফারেন্স নং' : 'Voucher / Ref #'}
                </label>
                <input
                  type="text"
                  value={lendVoucher}
                  onChange={(e) => setLendVoucher(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-lg font-mono"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {lang === 'bn' ? 'নোট ও বিবরণ' : 'Note'}
                </label>
                <textarea
                  rows={2}
                  placeholder={lang === 'bn' ? 'যেমন: জরুরি প্রয়োজনে ব্যাংক ট্রান্সফার / চেক লোন...' : 'Loan reason or note...'}
                  value={lendNote}
                  onChange={(e) => setLendNote(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-lg"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsLendModalOpen(false)}
                  className="px-3.5 py-2 text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer font-medium"
                >
                  {t('cancel')}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-2xs cursor-pointer"
                >
                  {lang === 'bn' ? 'লোন সংরক্ষণ (- ব্যাংক)' : 'Save Loan (- Bank)'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: Collect Repayment (+ BD Bank) */}
      {isCollectModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 dark:bg-black/75 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-md border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-emerald-50 dark:bg-emerald-950/50">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center">
                  <ArrowDownLeft className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-emerald-950 dark:text-emerald-200">
                    {lang === 'bn' ? 'লোন ফেরত ব্যাংকে জমা নিন (+)' : 'Collect Loan Return to Bank (+)'}
                  </h3>
                  <p className="text-[11px] text-emerald-700 dark:text-emerald-300">
                    {lang === 'bn' ? 'নির্বাচিত ব্যাংকে টাকা যোগ হবে ও পাওনা কমবে' : 'Adds to selected bank & reduces borrower due'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsCollectModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCollectSubmit} className="p-5 space-y-3.5 text-xs max-h-[80vh] overflow-y-auto">
              {collectError && (
                <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200 font-medium">
                  {collectError}
                </div>
              )}

              {confirmOverCollect && collectBorrowerId && (
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 space-y-2">
                  <p className="font-bold flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                    <span>
                      {lang === 'bn'
                        ? `সতর্কতা: বাকি পাওনা ছিল ${formatCurrency(getBdBorrowerBalance(collectBorrowerId).remaining, 'BDT', lang)}, কিন্তু আপনি বেশি পরিমাণ এন্ট্রি করছেন।`
                        : `Notice: Entered amount exceeds remaining due (${formatCurrency(getBdBorrowerBalance(collectBorrowerId).remaining, 'BDT', lang)}).`}
                    </span>
                  </p>
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmOverCollect(false)}
                      className="px-2.5 py-1 rounded-md bg-white dark:bg-slate-800 border border-amber-300 dark:border-amber-700 font-semibold cursor-pointer"
                    >
                      {lang === 'bn' ? 'সংশোধন' : 'Edit'}
                    </button>
                    <button
                      type="submit"
                      className="px-3 py-1 rounded-md bg-amber-600 hover:bg-amber-700 text-white font-bold cursor-pointer"
                    >
                      {lang === 'bn' ? 'তবুও জমা নিন' : 'Save Anyway'}
                    </button>
                  </div>
                </div>
              )}

              {/* Borrower */}
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {lang === 'bn' ? 'কার কাছ থেকে ফেরত নিচ্ছেন?' : 'Borrower Returning Money'} <span className="text-rose-500">*</span>
                </label>
                <select
                  value={collectBorrowerId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setCollectBorrowerId(nextId);
                    setConfirmOverCollect(false);
                    const nextLoans = (individualLoansByBorrower.get(nextId) || []).filter(
                      (l) => l.remaining > 0.0005
                    );
                    if (nextLoans.length === 1) {
                      setCollectParentLoanId(nextLoans[0].origin.id);
                      setCollectBankId(nextLoans[0].origin.tx.bankId);
                      setCollectAmount(String(nextLoans[0].remaining));
                    } else {
                      setCollectParentLoanId('');
                    }
                  }}
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-lg font-medium"
                >
                  {borrowers.map((b) => {
                    const bal = getBdBorrowerBalance(b.id);
                    return (
                      <option key={b.id} value={b.id}>
                        {b.name} — [বাকি: {formatCurrency(bal.remaining, 'BDT', lang)}]
                      </option>
                    );
                  })}
                </select>

                {/* Specific Individual Loan Selector */}
                {collectBorrowerId && (individualLoansByBorrower.get(collectBorrowerId) || []).some((l) => l.remaining > 0.0005) && (
                  <div className="mt-2.5">
                    <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      {lang === 'bn'
                        ? 'কোন নির্দিষ্ট লোনটি ফেরত নিচ্ছেন?'
                        : 'Select Specific Loan:'}
                    </label>
                    <select
                      value={collectParentLoanId}
                      onChange={(e) => {
                        const chosenLoanId = e.target.value;
                        setCollectParentLoanId(chosenLoanId);
                        setConfirmOverCollect(false);
                        const foundLoan = (individualLoansByBorrower.get(collectBorrowerId) || []).find(
                          (l) => l.origin.id === chosenLoanId
                        );
                        if (foundLoan) {
                          setCollectBankId(foundLoan.origin.tx.bankId);
                          setCollectAmount(String(foundLoan.remaining));
                        }
                      }}
                      className="w-full px-3 py-2 border border-emerald-300 dark:border-emerald-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-lg font-semibold"
                    >
                      <option value="">
                        {lang === 'bn' ? '-- অটো (পুরাতন লোন আগে) --' : '-- Auto (Oldest loan first) --'}
                      </option>
                      {(individualLoansByBorrower.get(collectBorrowerId) || [])
                        .filter((l) => l.remaining > 0.0005)
                        .map((l) => {
                          const reason = l.origin.tx.note?.trim() || (lang === 'bn' ? 'সাধারণ লোন' : 'General');
                          return (
                            <option key={l.origin.id} value={l.origin.id}>
                              {reason} [{getBankName(l.origin.tx.bankId)}] — {lang === 'bn' ? 'বাকি' : 'Due'}: {formatCurrency(l.remaining, 'BDT', lang)} ({l.origin.date})
                            </option>
                          );
                        })}
                    </select>
                  </div>
                )}

                {collectBorrowerId && (() => {
                  const activeDue = collectParentLoanId
                    ? (individualLoansByBorrower.get(collectBorrowerId) || []).find(
                        (l) => l.origin.id === collectParentLoanId
                      )?.remaining ?? 0
                    : getBdBorrowerBalance(collectBorrowerId).remaining;
                  return (
                    <div className="mt-2 p-2 bg-amber-50 dark:bg-amber-950/40 rounded-lg border border-amber-200 dark:border-amber-800/50 text-amber-900 dark:text-amber-200 text-[11px] flex justify-between items-center">
                      <span>
                        {collectParentLoanId
                          ? lang === 'bn'
                            ? 'নির্বাচিত লোনের বাকি:'
                            : 'Selected Loan Due:'
                          : lang === 'bn'
                          ? 'বর্তমান মোট অবশিষ্ট পাওনা:'
                          : 'Total Current Due:'}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="font-mono tabular-nums font-bold">
                          {formatCurrency(activeDue, 'BDT', lang)}
                        </span>
                        {activeDue > 0 && (
                          <button
                            type="button"
                            onClick={() => setCollectAmount(String(activeDue))}
                            className="px-2 py-0.5 text-[10px] font-bold bg-amber-200/80 dark:bg-amber-800/70 text-amber-950 dark:text-amber-100 rounded cursor-pointer hover:bg-amber-300 dark:hover:bg-amber-700"
                          >
                            {lang === 'bn' ? 'পুরোটা বসাও' : 'Full Due'}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* Destination BD Bank */}
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {lang === 'bn' ? 'কোন ব্যাংকে টাকা জমা হবে? (+)' : 'Deposit to BD Bank (+)'} <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <Landmark className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
                  <select
                    value={collectBankId}
                    onChange={(e) => setCollectBankId(e.target.value)}
                    required
                    className="w-full pl-8 pr-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-lg font-medium"
                  >
                    {data.banks.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name} (স্থিতি: {formatCurrency(getBankBalance(b.id), 'BDT', lang)})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {lang === 'bn' ? 'ফেরত পরিমাণ (BDT ৳)' : 'Amount (BDT ৳)'} <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    step="1"
                    placeholder="0"
                    value={collectAmount}
                    onChange={(e) => {
                      setCollectAmount(e.target.value);
                      setConfirmOverCollect(false);
                    }}
                    required
                    className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-lg font-mono font-bold text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {lang === 'bn' ? 'জমার তারিখ' : 'Date'} <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    value={collectDate}
                    onChange={(e) => setCollectDate(e.target.value)}
                    required
                    className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {lang === 'bn' ? 'ভাউচার / রসিদ নং' : 'Voucher / Receipt #'}
                </label>
                <input
                  type="text"
                  value={collectVoucher}
                  onChange={(e) => setCollectVoucher(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-lg font-mono"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {lang === 'bn' ? 'নোট ও বিবরণ' : 'Notes'}
                </label>
                <textarea
                  rows={2}
                  placeholder={lang === 'bn' ? 'আংশিক বা সম্পূর্ণ টাকা ব্যাংকে ফেরত পাওয়া গেলো...' : 'Partial or full repayment...'}
                  value={collectNote}
                  onChange={(e) => setCollectNote(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-lg"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsCollectModalOpen(false)}
                  className="px-3.5 py-2 text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer font-medium"
                >
                  {t('cancel')}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-2xs cursor-pointer"
                >
                  {lang === 'bn' ? 'আদায় সেভ (+ ব্যাংকে যোগ)' : 'Save Collection (+ Bank)'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: Edit Loan Transaction */}
      {editingTx && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 dark:bg-black/75 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-md border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-100 dark:bg-slate-800">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Edit2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                <span>{lang === 'bn' ? 'ব্যাংক লোন লেনদেন সংশোধন' : 'Edit Bank Loan Entry'}</span>
              </h3>
              <button
                type="button"
                onClick={() => setEditingTx(null)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleEditTxSubmit} className="p-5 space-y-3.5 text-xs">
              {editError && (
                <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200 font-medium">
                  {editError}
                </div>
              )}

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {lang === 'bn' ? 'লেনদেনের ধরন' : 'Type'}
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingTx({ ...editingTx, type: 'lend' })}
                    className={`py-1.5 px-3 rounded-lg border text-xs font-bold cursor-pointer ${
                      editingTx.type === 'lend'
                        ? 'bg-rose-600 text-white border-rose-600'
                        : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700'
                    }`}
                  >
                    {lang === 'bn' ? 'লোন প্রদান (- ব্যাংক)' : 'Loan Given (- Bank)'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingTx({ ...editingTx, type: 'collect' })}
                    className={`py-1.5 px-3 rounded-lg border text-xs font-bold cursor-pointer ${
                      editingTx.type === 'collect'
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700'
                    }`}
                  >
                    {lang === 'bn' ? 'ফেরত আদায় (+ ব্যাংক)' : 'Collected (+ Bank)'}
                  </button>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {lang === 'bn' ? 'সংশ্লিষ্ট বাংলাদেশ ব্যাংক' : 'BD Bank Account'}
                </label>
                <select
                  value={editingTx.bankId}
                  onChange={(e) => setEditingTx({ ...editingTx, bankId: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-lg font-medium"
                >
                  {data.banks.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {lang === 'bn' ? 'পরিমাণ (BDT ৳)' : 'Amount (BDT)'}
                  </label>
                  <input
                    type="number"
                    step="1"
                    value={editingTx.amount}
                    onChange={(e) => setEditingTx({ ...editingTx, amount: parseFloat(e.target.value) || 0 })}
                    required
                    className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-lg font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {lang === 'bn' ? 'তারিখ' : 'Date'}
                  </label>
                  <input
                    type="date"
                    value={editingTx.date}
                    onChange={(e) => setEditingTx({ ...editingTx, date: e.target.value })}
                    required
                    className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {lang === 'bn' ? 'ভাউচার নং' : 'Voucher #'}
                </label>
                <input
                  type="text"
                  value={editingTx.voucherNo || ''}
                  onChange={(e) => setEditingTx({ ...editingTx, voucherNo: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-lg font-mono"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {lang === 'bn' ? 'নোট' : 'Note'}
                </label>
                <textarea
                  rows={2}
                  value={editingTx.note || ''}
                  onChange={(e) => setEditingTx({ ...editingTx, note: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-lg"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setEditingTx(null)}
                  className="px-3.5 py-2 text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                >
                  {t('cancel')}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg cursor-pointer"
                >
                  {lang === 'bn' ? 'আপডেট করুন' : 'Update'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 4: Edit Borrower Details */}
      {editingBorrower && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 dark:bg-black/75 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-md border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-100 dark:bg-slate-800">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {lang === 'bn' ? 'গ্রহীতার তথ্য সংশোধন' : 'Edit Borrower Info'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingBorrower(null)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleEditBorrowerSubmit} className="p-5 space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {lang === 'bn' ? 'নাম *' : 'Name *'}
                </label>
                <input
                  type="text"
                  value={editingBorrower.name}
                  onChange={(e) => setEditingBorrower({ ...editingBorrower, name: e.target.value })}
                  required
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-lg font-medium"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {lang === 'bn' ? 'মোবাইল নম্বর' : 'Phone'}
                  </label>
                  <input
                    type="text"
                    value={editingBorrower.phone || ''}
                    onChange={(e) => setEditingBorrower({ ...editingBorrower, phone: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {lang === 'bn' ? 'ফেরতের সম্ভাব্য তারিখ' : 'Due Date'}
                  </label>
                  <input
                    type="date"
                    value={editingBorrower.dueDate || ''}
                    onChange={(e) => setEditingBorrower({ ...editingBorrower, dueDate: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {lang === 'bn' ? 'নোট' : 'Notes'}
                </label>
                <textarea
                  rows={2}
                  value={editingBorrower.notes || ''}
                  onChange={(e) => setEditingBorrower({ ...editingBorrower, notes: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-lg"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setEditingBorrower(null)}
                  className="px-3.5 py-2 text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 rounded-lg cursor-pointer"
                >
                  {t('cancel')}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg cursor-pointer"
                >
                  {lang === 'bn' ? 'সংরক্ষণ করুন' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 5: Delete Single Loan Transaction Confirmation */}
      {deletingTx && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-md border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-rose-50/80 dark:bg-rose-950/50">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-rose-600 text-white flex items-center justify-center">
                  <Trash2 className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {lang === 'bn' ? 'লোন লেনদেন মুছে ফেলুন' : 'Delete Loan Transaction'}
                </h3>
              </div>
              <button type="button" onClick={() => setDeletingTx(null)} className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3.5 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-slate-500">{lang === 'bn' ? 'ব্যক্তি:' : 'Borrower:'}</span>
                  <span className="font-bold text-slate-900 dark:text-white">{deletingTx.borrowerName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">{lang === 'bn' ? 'ব্যাংক:' : 'Bank:'}</span>
                  <span className="font-medium text-slate-700 dark:text-slate-200">{getBankName(deletingTx.bankId)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">{lang === 'bn' ? 'পরিমাণ:' : 'Amount:'}</span>
                  <span className="font-mono font-bold text-rose-600 dark:text-rose-400">
                    {formatCurrency(deletingTx.amount, 'BDT', lang)}
                  </span>
                </div>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-400">
                {lang === 'bn'
                  ? 'মুছে ফেললে সংশ্লিষ্ট ব্যাংকের ব্যালেন্স ও এই ব্যক্তির পাওনা হিসাব অটোমেটিক সমন্বয় হবে।'
                  : 'Deleting this record will automatically recalculate both bank balance and borrower due.'}
              </p>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setDeletingTx(null)}
                  className="px-4 py-2 font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 rounded-lg cursor-pointer"
                >
                  {t('cancel')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    deleteBdReceivableTransaction(deletingTx.id);
                    setDeletingTx(null);
                  }}
                  className="px-4 py-2 font-bold bg-rose-600 hover:bg-rose-700 text-white rounded-lg cursor-pointer"
                >
                  {lang === 'bn' ? 'হ্যাঁ, মুছে ফেলুন' : 'Yes, Delete'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 6: Delete Borrower Account Confirmation */}
      {deletingBorrower && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-md border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-rose-50/80 dark:bg-rose-950/50">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-rose-600 text-white flex items-center justify-center">
                  <Trash2 className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {lang === 'bn' ? 'গ্রহীতার অ্যাকাউন্ট মুছে ফেলুন' : 'Delete Borrower Account'}
                </h3>
              </div>
              <button type="button" onClick={() => setDeletingBorrower(null)} className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3.5 text-xs">
              <p className="text-slate-700 dark:text-slate-200 leading-relaxed">
                {lang === 'bn'
                  ? `আপনি কি নিশ্চিত "${deletingBorrower.name}" এর অ্যাকাউন্ট ও এর সাথে যুক্ত সকল ব্যাংক লোন ও ফেরত এন্ট্রি মুছে ফেলতে চান? সংশ্লিষ্ট ব্যাংক ব্যালেন্স অটোমেটিক সমন্বয় হয়ে যাবে।`
                  : `Delete "${deletingBorrower.name}" and all linked bank loan/repayment entries? Affected bank balances will be recalculated.`}
              </p>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setDeletingBorrower(null)}
                  className="px-4 py-2 font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 rounded-lg cursor-pointer"
                >
                  {t('cancel')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    deleteBdReceivableBorrower(deletingBorrower.id);
                    setDeletingBorrower(null);
                  }}
                  className="px-4 py-2 font-bold bg-rose-600 hover:bg-rose-700 text-white rounded-lg cursor-pointer"
                >
                  {lang === 'bn' ? 'হ্যাঁ, মুছে ফেলুন' : 'Yes, Delete'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* WhatsApp / Copy Image Share Modal */}
      <WhatsAppImageShareModal
        isOpen={isShareModalOpen}
        onClose={() => {
          setIsShareModalOpen(false);
          setSharingStatementData(null);
          setSharingTxVoucherData(null);
        }}
        lang={lang}
        voucherData={sharingTxVoucherData}
        statementData={sharingStatementData}
      />
    </div>
  );
};
