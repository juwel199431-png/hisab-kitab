import React, { useState, useMemo } from 'react';
import { useFinance } from '../../context/FinanceContext';
import {
  HandCoins,
  Plus,
  Printer,
  Download,
  Trash2,
  Calendar,
  Search,
  CheckCircle2,
  Clock,
  AlertCircle,
  FileText,
  Edit2,
  X,
  User,
  ShieldCheck,
  Check,
  RotateCcw,
  Receipt,
  MinusCircle,
  PlusCircle,
  Phone,
  ChevronDown,
  ChevronUp,
  Wallet,
  ArrowDownLeft,
  ArrowUpRight,
  MessageCircle,
  Eye,
} from 'lucide-react';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { exportToCSV } from '../../utils/storage';
import { KuwaitReceivableBorrower, KuwaitReceivableTransaction } from '../../types/finance';
import { ReportAuditVoucherModal, AuditReportRow } from '../Reports/ReportAuditVoucherModal';
import { WhatsAppImageShareModal } from '../Common/WhatsAppImageShareModal';
import { VoucherData, StatementData } from '../../utils/voucherImageGenerator';
import { computeIndividualLoans } from '../../utils/loanTracking';

export const KuwaitLoanTracker: React.FC = () => {
  const {
    data,
    lang,
    t,
    getKuwaitReceivableTotals,
    getBorrowerBalance,
    getNextVoucherNo,
    addKuwaitReceivableBorrower,
    updateKuwaitReceivableBorrower,
    deleteKuwaitReceivableBorrower,
    addKuwaitReceivableTransaction,
    updateKuwaitReceivableTransaction,
    deleteKuwaitReceivableTransaction,
  } = useFinance();

  // Filters & Search
  const [selectedBorrowerFilter, setSelectedBorrowerFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | 'lend' | 'collect'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Modals State
  const [isLendModalOpen, setIsLendModalOpen] = useState(false);
  const [isCollectModalOpen, setIsCollectModalOpen] = useState(false);

  // Expanded Statement for Person Card
  const [expandedBorrowerId, setExpandedBorrowerId] = useState<string | null>(null);

  // Edit State
  const [editingTx, setEditingTx] = useState<KuwaitReceivableTransaction | null>(null);
  const [editingBorrower, setEditingBorrower] = useState<KuwaitReceivableBorrower | null>(null);
  const [selectedVoucherRow, setSelectedVoucherRow] = useState<AuditReportRow | null>(null);

  // WhatsApp Image Share Modal State
  const [sharingStatementData, setSharingStatementData] = useState<StatementData | null>(null);
  const [sharingTxVoucherData, setSharingTxVoucherData] = useState<VoucherData | null>(null);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);

  // Form State: New Lend
  const [lendBorrowerMode, setLendBorrowerMode] = useState<'existing' | 'new'>('existing');
  const [lendBorrowerId, setLendBorrowerId] = useState('');
  const [newBorrowerName, setNewBorrowerName] = useState('');
  const [newBorrowerPhone, setNewBorrowerPhone] = useState('');
  const [newBorrowerDueDate, setNewBorrowerDueDate] = useState('');
  const [lendAmount, setLendAmount] = useState('');
  const [lendDate, setLendDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [lendVoucher, setLendVoucher] = useState('');
  const [lendNote, setLendNote] = useState('');

  // Form State: Collect / Return
  const [collectBorrowerId, setCollectBorrowerId] = useState('');
  const [collectParentLoanId, setCollectParentLoanId] = useState('');
  const [collectAmount, setCollectAmount] = useState('');
  const [collectDate, setCollectDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [collectVoucher, setCollectVoucher] = useState('');
  const [collectNote, setCollectNote] = useState('');

  // Overall KPI Statistics
  const {
    totalLent,
    totalCollected,
    totalRemaining,
    activeBorrowersCount,
    totalBorrowersCount,
    transactionsCount,
  } = useMemo(() => {
    return getKuwaitReceivableTotals();
  }, [getKuwaitReceivableTotals, data.kuwaitReceivableTransactions, data.kuwaitReceivableBorrowers]);

  const borrowers = useMemo(() => {
    return (data.kuwaitReceivableBorrowers || []).slice().sort((a, b) => a.name.localeCompare(b.name));
  }, [data.kuwaitReceivableBorrowers]);

  const transactions = useMemo(() => {
    return (data.kuwaitReceivableTransactions || [])
      .slice()
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [data.kuwaitReceivableTransactions]);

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

  // Filtered transactions for the ledger table
  const filteredTransactions = useMemo(() => {
    return transactions.filter((tx) => {
      if (selectedBorrowerFilter !== 'all' && tx.borrowerId !== selectedBorrowerFilter) return false;
      if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const nameMatch = tx.borrowerName.toLowerCase().includes(q);
        const noteMatch = tx.note?.toLowerCase().includes(q);
        const voucherMatch = tx.voucherNo?.toLowerCase().includes(q);
        if (!nameMatch && !noteMatch && !voucherMatch) return false;
      }
      return true;
    });
  }, [transactions, selectedBorrowerFilter, typeFilter, searchQuery]);

  // Handle open lend modal
  const handleOpenLend = (borrowerId?: string) => {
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
    setLendAmount('');
    setLendDate(new Date().toISOString().split('T')[0]);
    setLendVoucher(getNextVoucherNo());
    setLendNote('');
    setIsLendModalOpen(true);
  };

  // Handle open collect modal
  const handleOpenCollect = (borrowerId?: string, parentLoanId?: string, prefillAmount?: string) => {
    const chosenBorrower = borrowerId || borrowers[0]?.id || '';
    if (!chosenBorrower) {
      alert(lang === 'bn' ? 'প্রথমে কাউকে লোন প্রদান এন্ট্রি করুন!' : 'No borrowers found. Please record a loan first.');
      return;
    }
    setCollectBorrowerId(chosenBorrower);
    const borrowerLoans = (individualLoansByBorrower.get(chosenBorrower) || []).filter(
      (l) => l.remaining > 0.0005
    );
    const matchedLoan = parentLoanId
      ? borrowerLoans.find((l) => l.origin.id === parentLoanId)
      : borrowerLoans.length === 1
      ? borrowerLoans[0]
      : undefined;
    setCollectParentLoanId(matchedLoan?.origin.id || '');
    setCollectAmount(prefillAmount ?? (matchedLoan ? matchedLoan.remaining.toFixed(3) : ''));
    setCollectDate(new Date().toISOString().split('T')[0]);
    setCollectVoucher(getNextVoucherNo());
    setCollectNote('');
    setIsCollectModalOpen(true);
  };

  // Submit New Lend
  const handleLendSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedAmount = parseFloat(lendAmount);
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      alert(lang === 'bn' ? 'সঠিক দিনার পরিমাণ দিন' : 'Enter valid amount');
      return;
    }

    let targetBorrowerId = lendBorrowerId;
    let targetBorrowerName = '';

    if (lendBorrowerMode === 'new') {
      if (!newBorrowerName.trim()) {
        alert(lang === 'bn' ? 'গ্রহীতার নাম লিখুন' : 'Enter borrower name');
        return;
      }
      const created = addKuwaitReceivableBorrower({
        name: newBorrowerName.trim(),
        phone: newBorrowerPhone.trim() || undefined,
        dueDate: newBorrowerDueDate.trim() || undefined,
      });
      targetBorrowerId = created.id;
      targetBorrowerName = created.name;
    } else {
      const found = borrowers.find((b) => b.id === targetBorrowerId);
      if (!found) {
        alert(lang === 'bn' ? 'গ্রহীতা নির্বাচন করুন' : 'Select a borrower');
        return;
      }
      targetBorrowerName = found.name;
    }

    addKuwaitReceivableTransaction({
      borrowerId: targetBorrowerId,
      borrowerName: targetBorrowerName,
      type: 'lend',
      amount: parsedAmount,
      currency: 'KWD',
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
  };

  // Submit Collect / Return
  const handleCollectSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedAmount = parseFloat(collectAmount);
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      alert(lang === 'bn' ? 'সঠিক দিনার পরিমাণ দিন' : 'Enter valid amount');
      return;
    }

    const found = borrowers.find((b) => b.id === collectBorrowerId);
    if (!found) {
      alert(lang === 'bn' ? 'গ্রহীতা নির্বাচন করুন' : 'Select a borrower');
      return;
    }

    const currentBal = getBorrowerBalance(found.id);
    if (parsedAmount > currentBal.remaining + 0.001) {
      const confirmOver = confirm(
        lang === 'bn'
          ? `সতর্কতা: অবশিষ্ট পাওনা ছিল ${currentBal.remaining.toFixed(3)} KD, কিন্তু আপনি ${parsedAmount.toFixed(3)} KD আদায় করছেন। চালিয়ে যেতে চান?`
          : `Notice: Current balance is ${currentBal.remaining.toFixed(3)} KD, but you entered ${parsedAmount.toFixed(3)} KD. Continue?`
      );
      if (!confirmOver) return;
    }

    const matchedLoan = collectParentLoanId
      ? (individualLoansByBorrower.get(found.id) || []).find((l) => l.origin.id === collectParentLoanId)
      : undefined;

    addKuwaitReceivableTransaction({
      borrowerId: found.id,
      borrowerName: found.name,
      type: 'collect',
      amount: parsedAmount,
      currency: 'KWD',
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
  };

  // WhatsApp Reminder Handler (Sends as high-res Image card)
  const handleSendWhatsAppReminder = (borrower: KuwaitReceivableBorrower) => {
    const bal = getBorrowerBalance(borrower.id);
    setSharingStatementData({
      borrowerName: borrower.name,
      phone: borrower.phone,
      date: new Date().toLocaleDateString('en-GB'),
      totalLent: bal.totalLent,
      totalCollected: bal.totalCollected,
      remainingDue: bal.remaining,
      currency: 'KWD',
      dueDate: borrower.dueDate,
    });
    setSharingTxVoucherData(null);
    setIsShareModalOpen(true);
  };

  // Submit Edit Transaction
  const handleEditTxSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTx) return;

    const parsedAmount = parseFloat(String(editingTx.amount));
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      alert(lang === 'bn' ? 'সঠিক দিনার পরিমাণ দিন' : 'Enter valid amount');
      return;
    }

    updateKuwaitReceivableTransaction(editingTx.id, {
      amount: parsedAmount,
      date: editingTx.date,
      type: editingTx.type,
      voucherNo: editingTx.voucherNo?.trim() || undefined,
      note: editingTx.note?.trim() || undefined,
    });

    setEditingTx(null);
  };

  // Submit Edit Borrower
  const handleEditBorrowerSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBorrower) return;

    if (!editingBorrower.name.trim()) {
      alert(lang === 'bn' ? 'নাম লিখুন' : 'Enter name');
      return;
    }

    updateKuwaitReceivableBorrower(editingBorrower.id, {
      name: editingBorrower.name.trim(),
      phone: editingBorrower.phone?.trim() || undefined,
      dueDate: editingBorrower.dueDate?.trim() || undefined,
      notes: editingBorrower.notes?.trim() || undefined,
    });

    setEditingBorrower(null);
  };

  // Print Handler
  const handlePrint = () => {
    window.print();
  };

  // Export CSV
  const handleExportCSV = () => {
    const headers = [
      lang === 'bn' ? 'তারিখ' : 'Date',
      lang === 'bn' ? 'গ্রহীতার অ্যাকাউন্ট' : 'Borrower Account',
      lang === 'bn' ? 'লেনদেনের ধরন' : 'Type',
      lang === 'bn' ? 'ভাউচার / স্লিপ নং' : 'Voucher No',
      lang === 'bn' ? 'পরিমাণ (KWD)' : 'Amount (KWD)',
      lang === 'bn' ? 'নোট ও বিবরণ' : 'Notes',
    ];

    const rows = filteredTransactions.map((tx) => [
      tx.date,
      tx.borrowerName,
      tx.type === 'lend'
        ? lang === 'bn'
          ? 'লোন প্রদান (Lend)'
          : 'Lend'
        : lang === 'bn'
        ? 'ফেরত আদায় (Collect)'
        : 'Collect',
      tx.voucherNo || '',
      tx.amount.toFixed(3),
      tx.note || '',
    ]);

    exportToCSV(`Kuwait_Personal_Receivable_Loan_${new Date().toISOString().split('T')[0]}`, [headers, ...rows]);
  };

  return (
    <div className="space-y-6">
      {/* Printable Report Header */}
      <div className="hidden print:block mb-6 p-4 border-b border-slate-300">
        <div className="text-center">
          <h2 className="text-xl font-bold uppercase tracking-wide">
            Kuwait Personal Receivable Loan Ledger (ব্যক্তিগত পাওনা লোন হিসাব)
          </h2>
          <p className="text-xs text-slate-600 mt-1">
            কাউকে দিনার লোন প্রদান এবং আংশিক/সম্পূর্ণ টাকা ফেরত আদায়ের হিসাব বিবরনী
          </p>
          <div className="flex justify-between text-xs text-slate-500 mt-3 pt-2 border-t border-slate-200">
            <span>Prepared: Juwel</span>
            <span>Currency: Kuwaiti Dinar (KWD / د.ك)</span>
            <span>Total Remaining Due: {totalRemaining.toFixed(3)} KD</span>
          </div>
        </div>
      </div>

      {/* 1. Header Banner & Actions */}
      <div className="bg-white dark:bg-slate-900 rounded-xl p-4 sm:p-5 border border-slate-200 dark:border-slate-800 shadow-2xs no-print">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800/60 flex items-center justify-center text-indigo-700 dark:text-indigo-400 shadow-2xs shrink-0">
              <HandCoins className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  {lang === 'bn' ? 'Personal Receivable Loan (ব্যক্তিগত পাওনা লোন)' : 'Personal Receivable Loan Tracker'}
                </h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-100 dark:bg-indigo-950/70 text-indigo-800 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/60">
                  KWD Currency
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {lang === 'bn'
                  ? 'কাউকে ব্যক্তিগত প্রয়োজনে দিনার লোন দেওয়া এবং আংশিক বা কিস্তিতে ফেরত আদায়ের ব্যক্তিভিত্তিক নিখুঁত খতিয়ান'
                  : 'Track dinar loans given to individuals with partial/full collection and running balance'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={() => handleOpenLend()}
              className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-2xs transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span>{lang === 'bn' ? '+ লোন প্রদান এন্ট্রি' : '+ Give Loan'}</span>
            </button>

            <button
              onClick={() => handleOpenCollect()}
              className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-2xs transition-colors cursor-pointer"
            >
              <Check className="w-3.5 h-3.5 shrink-0" />
              <span>{lang === 'bn' ? '✓ টাকা ফেরত গ্রহণ' : '✓ Collect / Repay'}</span>
            </button>

            <button
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 rounded-lg transition-colors shadow-2xs cursor-pointer"
              title={lang === 'bn' ? 'প্রিন্ট অথবা PDF সেভ করুন' : 'Print / PDF'}
            >
              <Printer className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300 shrink-0" />
              <span>{lang === 'bn' ? 'প্রিন্ট / PDF' : 'Print / PDF'}</span>
            </button>

            <button
              onClick={handleExportCSV}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 rounded-lg transition-colors shadow-2xs cursor-pointer"
              title="CSV Download"
            >
              <Download className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300 shrink-0" />
              <span>CSV</span>
            </button>
          </div>
        </div>

        {/* 2. Top KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 mt-5 pt-5 border-t border-slate-100 dark:border-slate-800">
          {/* Card 1: Total Lent */}
          <div className="bg-linear-to-br from-indigo-600 via-blue-600 to-indigo-800 text-white rounded-2xl p-4 border border-indigo-400/30 shadow-md shadow-indigo-500/15 hover:shadow-lg hover:-translate-y-0.5 transition-all duration-150 flex flex-col justify-between">
            <div>
              <span className="text-[11px] font-bold text-indigo-100 uppercase tracking-wider block">
                {lang === 'bn' ? 'মোট লোন প্রদান (Total Lent)' : 'Total Lent'}
              </span>
              <span className="font-mono tabular-nums text-xl font-bold text-white mt-1.5 block drop-shadow-xs">
                {totalLent.toFixed(3)} KD
              </span>
            </div>
            <span className="text-[10px] text-indigo-100/90 font-medium mt-2 block">
              {lang === 'bn' ? '💼 সর্বমোট ধার দেওয়া অর্থ' : '💼 Total money loaned out'}
            </span>
          </div>

          {/* Card 2: Total Collected */}
          <div className="bg-linear-to-br from-emerald-600 via-teal-600 to-emerald-800 text-white rounded-2xl p-4 border border-emerald-400/30 shadow-md shadow-emerald-500/15 hover:shadow-lg hover:-translate-y-0.5 transition-all duration-150 flex flex-col justify-between">
            <div>
              <span className="text-[11px] font-bold text-emerald-100 uppercase tracking-wider block">
                {lang === 'bn' ? 'মোট ফেরত আদায় (Collected)' : 'Total Collected'}
              </span>
              <span className="font-mono tabular-nums text-xl font-bold text-white mt-1.5 block drop-shadow-xs">
                {totalCollected.toFixed(3)} KD
              </span>
            </div>
            <span className="text-[10px] text-emerald-100/90 font-medium mt-2 block">
              {totalLent > 0
                ? `✓ ${((totalCollected / totalLent) * 100).toFixed(0)}% ${lang === 'bn' ? 'আদায় সম্পন্ন' : 'recovered'}`
                : '—'}
            </span>
          </div>

          {/* Card 3: Remaining Due */}
          <div className="bg-linear-to-br from-amber-500 via-orange-600 to-red-600 text-white rounded-2xl p-4 border border-amber-400/30 shadow-md shadow-orange-500/15 hover:shadow-lg hover:-translate-y-0.5 transition-all duration-150 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-amber-100 uppercase tracking-wider block">
                  {lang === 'bn' ? 'বর্তমান মোট পাওনা (Remaining Due)' : 'Remaining Due'}
                </span>
                {totalRemaining > 0 && (
                  <span className="w-2 h-2 rounded-full bg-white/90 shrink-0" />
                )}
              </div>
              <span className="font-mono tabular-nums text-xl font-bold text-white mt-1.5 block drop-shadow-xs">
                {totalRemaining.toFixed(3)} KD
              </span>
            </div>
            <span className="text-[10px] text-amber-100/90 font-medium mt-2 block">
              ⚡ {activeBorrowersCount} {lang === 'bn' ? 'জনের কাছে পাওনা বাকি' : 'active due borrowers'}
            </span>
          </div>

          {/* Card 4: Accounts Count */}
          <div className="bg-linear-to-br from-purple-600 via-violet-600 to-indigo-900 text-white rounded-2xl p-4 border border-purple-400/30 shadow-md shadow-purple-500/15 hover:shadow-lg hover:-translate-y-0.5 transition-all duration-150 flex flex-col justify-between">
            <div>
              <span className="text-[11px] font-bold text-purple-100 uppercase tracking-wider block">
                {lang === 'bn' ? 'গ্রহীতা অ্যাকাউন্ট সংখ্যা' : 'Borrower Accounts'}
              </span>
              <span className="font-mono tabular-nums text-xl font-bold text-white mt-1.5 block drop-shadow-xs">
                {totalBorrowersCount} {lang === 'bn' ? 'জন' : 'people'}
              </span>
            </div>
            <span className="text-[10px] text-purple-100/90 font-medium mt-2 block">
              👥 {transactionsCount} {lang === 'bn' ? 'টি মোট লেনদেন' : 'total transactions'}
            </span>
          </div>
        </div>
      </div>

      {/* 3. Individual Borrower Accounts Grid (ব্যক্তি অনুযায়ী আলাদা অ্যাকাউন্ট) */}
      <div className="space-y-3.5 no-print">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <User className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
              <span>{lang === 'bn' ? 'ব্যক্তিভিত্তিক পাওনা লোন অ্যাকাউন্ট' : 'Borrower Accounts Ledger'}</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {lang === 'bn'
                ? 'প্রতিটি ব্যক্তির নামে আলাদা কার্ড। টাকা ফেরত পেলে "ফেরত গ্রহণ" বাটনে ক্লিক করুন, সরাসরি ব্যালেন্স থেকে বিয়োগ হবে।'
                : 'Each person has their own card. Repayments directly subtract from their remaining balance.'}
            </p>
          </div>
        </div>

        {borrowers.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center">
            <User className="w-10 h-10 mx-auto text-slate-300 dark:text-slate-600 mb-2" />
            <p className="text-xs font-bold text-slate-600 dark:text-slate-300">
              {lang === 'bn' ? 'কোন ঋণগ্রহীতার অ্যাকাউন্ট নেই' : 'No borrower accounts yet'}
            </p>
            <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">
              {lang === 'bn'
                ? 'কাউকে লোন দিতে উপরের "+ লোন প্রদান এন্ট্রি" বাটনে ক্লিক করুন।'
                : 'Click "+ Give Loan" above to add your first loan record.'}
            </p>
            <button
              onClick={() => handleOpenLend()}
              className="mt-3 px-3 py-1.5 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-2xs cursor-pointer"
            >
              {lang === 'bn' ? '+ প্রথম লোন এন্ট্রি করুন' : '+ Add First Loan'}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {borrowers.map((borrower) => {
              const bal = getBorrowerBalance(borrower.id);
              const isCleared = bal.remaining <= 0.0001;
              const recoveryPercent = bal.totalLent > 0 ? (bal.totalCollected / bal.totalLent) * 100 : 0;
              const isExpanded = expandedBorrowerId === borrower.id;

              return (
                <div
                  key={borrower.id}
                  className={`bg-white dark:bg-slate-900 rounded-xl border transition-all duration-150 shadow-xs hover:shadow-md hover:-translate-y-0.5 ${
                    isCleared
                      ? 'border-emerald-200 dark:border-emerald-800/60'
                      : 'border-amber-300/80 dark:border-amber-700/60'
                  }`}
                >
                  {/* Card Header */}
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
                              <Phone className="w-3 h-3 text-slate-400 dark:text-slate-500 shrink-0" />
                              <span>{borrower.phone}</span>
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Status Badge */}
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap shrink-0 ${
                          isCleared
                            ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60'
                            : 'bg-amber-100 dark:bg-amber-950/70 text-amber-900 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60'
                        }`}
                      >
                        {isCleared
                          ? lang === 'bn' ? 'পরিশোধিত / হিসাব ক্লিয়ার' : 'Cleared'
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
                          {lang === 'bn' ? 'পরিশোধের তারিখ:' : 'Target Due:'}{' '}
                          <span className="font-mono font-bold text-slate-800 dark:text-slate-100">{borrower.dueDate}</span>
                        </span>
                        {!isCleared && new Date(borrower.dueDate) < new Date(new Date().toISOString().split('T')[0]) && (
                          <span className="ml-auto px-1.5 py-0.5 rounded text-[9px] font-bold bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60 uppercase">
                            {lang === 'bn' ? 'মেয়াদোত্তীর্ণ' : 'Overdue'}
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Card Financial Details */}
                  <div className="p-4 space-y-3">
                    <div className="flex justify-between items-baseline text-xs">
                      <span className="text-slate-500 dark:text-slate-400">{lang === 'bn' ? 'মোট লোন প্রদান:' : 'Total Lent:'}</span>
                      <span className="font-mono tabular-nums font-bold text-indigo-900 dark:text-indigo-300">
                        {bal.totalLent.toFixed(3)} KD
                      </span>
                    </div>

                    <div className="flex justify-between items-baseline text-xs">
                      <span className="text-slate-500 dark:text-slate-400">{lang === 'bn' ? 'ফেরত আদায় (Collected):' : 'Collected:'}</span>
                      <span className="font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400">
                        +{bal.totalCollected.toFixed(3)} KD
                      </span>
                    </div>

                    {/* Progress Bar */}
                    <div className="space-y-1">
                      <div className="flex justify-between text-[10px] text-slate-400 dark:text-slate-500">
                        <span>{lang === 'bn' ? 'আদায়ের অগ্রগতি' : 'Recovery progress'}</span>
                        <span className="font-mono tabular-nums font-bold text-slate-600 dark:text-slate-300">{recoveryPercent.toFixed(0)}%</span>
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

                    {/* Net Remaining Balance Banner */}
                    <div
                      className={`p-2.5 rounded-lg flex items-center justify-between text-xs ${
                        isCleared
                          ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800/60'
                          : 'bg-amber-50 dark:bg-amber-950/40 text-amber-950 dark:text-amber-200 border border-amber-200 dark:border-amber-800/60'
                      }`}
                    >
                      <span className="font-bold">
                        {lang === 'bn' ? 'মোট অবশিষ্ট পাওনা:' : 'Total Remaining:'}
                      </span>
                      <span className="font-mono tabular-nums text-sm font-bold">
                        {bal.remaining.toFixed(3)} KD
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
                                  <p className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                                    {loan.origin.date} • {loan.given.toFixed(3)} KD
                                    {loan.returned > 0.0005 && (
                                      <span className="text-emerald-700 dark:text-emerald-400">
                                        {' '}({lang === 'bn' ? 'ফেরত' : 'Paid'}: {loan.returned.toFixed(3)})
                                      </span>
                                    )}
                                  </p>
                                </div>
                                <div className="shrink-0 text-right">
                                  {hasDue ? (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleOpenCollect(borrower.id, loan.origin.id, loan.remaining.toFixed(3))
                                      }
                                      className="px-2 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[10px] font-mono cursor-pointer transition-colors"
                                      title={lang === 'bn' ? 'এই নির্দিষ্ট লোনে ফেরত নিন' : 'Collect this specific loan'}
                                    >
                                      {loan.remaining.toFixed(3)} ↙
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

                    {/* Quick Action Buttons on Card */}
                    <div className="grid grid-cols-3 gap-1.5 pt-1">
                      <button
                        onClick={() => handleOpenCollect(borrower.id)}
                        disabled={isCleared}
                        className={`py-1.5 px-1.5 text-[11px] font-bold rounded-lg transition-colors flex items-center justify-center gap-1 ${
                          isCleared
                            ? 'bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 cursor-not-allowed'
                            : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-2xs cursor-pointer'
                        }`}
                        title={lang === 'bn' ? 'টাকা ফেরত পেলে এন্ট্রি করুন' : 'Record collection'}
                      >
                        <Check className="w-3 h-3 shrink-0" />
                        <span>{lang === 'bn' ? 'ফেরত গ্রহণ' : 'Collect'}</span>
                      </button>

                      <button
                        onClick={() => handleOpenLend(borrower.id)}
                        className="py-1.5 px-1.5 text-[11px] font-bold rounded-lg bg-indigo-50 dark:bg-indigo-950/50 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/60 transition-colors flex items-center justify-center gap-1 cursor-pointer"
                        title={lang === 'bn' ? 'আরও লোন প্রদান করুন' : 'Lend more'}
                      >
                        <Plus className="w-3 h-3 shrink-0" />
                        <span>{lang === 'bn' ? 'লোন প্রদান' : 'Lend'}</span>
                      </button>

                      <button
                        onClick={() => handleSendWhatsAppReminder(borrower)}
                        className="py-1.5 px-1.5 text-[11px] font-bold rounded-lg bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800/60 transition-colors flex items-center justify-center gap-1 cursor-pointer"
                        title={lang === 'bn' ? 'হোয়াটসঅ্যাপে স্টেটমেন্ট রিমাইন্ডার পাঠান' : 'WhatsApp Statement Reminder'}
                      >
                        <MessageCircle className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <span>{lang === 'bn' ? 'রিমাইন্ডার' : 'WhatsApp'}</span>
                      </button>
                    </div>

                    {/* Expand/Collapse Statement Link */}
                    <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px]">
                      <button
                        onClick={() => setExpandedBorrowerId(isExpanded ? null : borrower.id)}
                        className="text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <span>
                          {isExpanded
                            ? lang === 'bn' ? 'লেজার বন্ধ করুন' : 'Hide Statement'
                            : lang === 'bn' ? `বিবরণী দেখুন (${bal.transactions.length})` : `Statement (${bal.transactions.length})`}
                        </span>
                        {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                      </button>

                      <div className="flex items-center gap-1.5 text-slate-400 dark:text-slate-500">
                        <button
                          onClick={() => setEditingBorrower(borrower)}
                          className="hover:text-indigo-600 dark:hover:text-indigo-400 p-0.5 cursor-pointer"
                          title={lang === 'bn' ? 'তথ্য এডিট' : 'Edit Borrower'}
                        >
                          <Edit2 className="w-3 h-3" />
                        </button>
                        <button
                          onClick={() => {
                            if (confirm(lang === 'bn' ? `"${borrower.name}" এর অ্যাকাউন্ট ও সকল লেনদেন মুছে ফেলবেন?` : `Delete "${borrower.name}" and all records?`)) {
                              deleteKuwaitReceivableBorrower(borrower.id);
                            }
                          }}
                          className="hover:text-rose-600 dark:hover:text-rose-400 p-0.5 cursor-pointer"
                          title={lang === 'bn' ? 'মুছে ফেলুন' : 'Delete'}
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>

                    {/* Expanded Individual Account Statement Ledger */}
                    {isExpanded && (
                      <div className="mt-3 pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2 text-xs">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                          {lang === 'bn' ? `${borrower.name} এর লেনদেন ইতিহাস:` : `${borrower.name}'s History:`}
                        </span>
                        {bal.transactions.length === 0 ? (
                          <p className="text-[11px] text-slate-400 dark:text-slate-500 italic">
                            {lang === 'bn' ? 'কোন লেনদেন নেই' : 'No transactions recorded'}
                          </p>
                        ) : (
                          <div className="max-h-52 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 pr-1">
                            {bal.transactions.map((tx) => (
                              <div key={tx.id} className="py-2 flex items-center justify-between gap-2">
                                <div>
                                  <div className="flex items-center gap-1.5">
                                    <span
                                      className={`px-1.5 py-0.2 rounded text-[9px] font-bold uppercase ${
                                        tx.type === 'lend'
                                          ? 'bg-indigo-100 dark:bg-indigo-950/70 text-indigo-800 dark:text-indigo-300'
                                          : 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300'
                                      }`}
                                    >
                                      {tx.type === 'lend' ? (lang === 'bn' ? 'প্রদান' : 'Lend') : (lang === 'bn' ? 'ফেরত' : 'Collect')}
                                    </span>
                                    <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400">{tx.date}</span>
                                    {tx.voucherNo && (
                                      <span className="text-[9px] text-indigo-600 dark:text-indigo-400 font-mono">#{tx.voucherNo}</span>
                                    )}
                                  </div>
                                  {tx.note && <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">{tx.note}</p>}
                                </div>

                                <div className="text-right shrink-0">
                                  <span
                                    className={`font-mono tabular-nums font-bold block ${
                                      tx.type === 'lend' ? 'text-indigo-900 dark:text-indigo-300' : 'text-emerald-700 dark:text-emerald-400'
                                    }`}
                                  >
                                    {tx.type === 'lend' ? '+' : '-'}{tx.amount.toFixed(3)} KD
                                  </span>
                                  <div className="flex items-center justify-end gap-1 mt-0.5">
                                    <button
                                      onClick={() => setEditingTx(tx)}
                                      className="text-slate-400 dark:text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-400 p-0.5 cursor-pointer"
                                    >
                                      <Edit2 className="w-2.5 h-2.5" />
                                    </button>
                                    <button
                                      onClick={() => {
                                        if (confirm(lang === 'bn' ? 'এই লেনদেনটি মুছে ফেলতে চান?' : 'Delete transaction?')) {
                                          deleteKuwaitReceivableTransaction(tx.id);
                                        }
                                      }}
                                      className="text-slate-400 dark:text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 p-0.5 cursor-pointer"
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

      {/* 4. Complete Audit Ledger Table with Filters */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs overflow-hidden no-print">
        {/* Table Filters & Search */}
        <div className="p-4 bg-slate-50/70 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Receipt className="w-4 h-4 text-slate-600 dark:text-slate-300 shrink-0" />
            <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wide">
              {lang === 'bn' ? 'পাওনা লোন অডিট খতিয়ান ও হিসাব লেনদেন' : 'Receivable Loans Audit Ledger'}
            </h3>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Filter by Borrower */}
            <select
              value={selectedBorrowerFilter}
              onChange={(e) => setSelectedBorrowerFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 font-medium text-slate-700 dark:text-slate-200"
            >
              <option value="all">{lang === 'bn' ? 'সকল গ্রহীতা (All)' : 'All Borrowers'}</option>
              {borrowers.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>

            {/* Filter by Type */}
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as any)}
              className="px-2.5 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 font-medium text-slate-700 dark:text-slate-200"
            >
              <option value="all">{lang === 'bn' ? 'সকল ধরন' : 'All Types'}</option>
              <option value="lend">{lang === 'bn' ? 'লোন প্রদান (Lend)' : 'Lend'}</option>
              <option value="collect">{lang === 'bn' ? 'ফেরত আদায় (Collect)' : 'Collect'}</option>
            </select>

            {/* Search */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute left-2.5 top-2" />
              <input
                type="text"
                placeholder={lang === 'bn' ? 'খুঁজুন...' : 'Search...'}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-7 pr-3 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 w-36 sm:w-44"
              />
            </div>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100/60 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 font-semibold uppercase text-[10px]">
                <th className="py-2.5 px-3.5 whitespace-nowrap">{lang === 'bn' ? 'তারিখ' : 'Date'}</th>
                <th className="py-2.5 px-3.5 whitespace-nowrap">{lang === 'bn' ? 'গ্রহীতার নাম' : 'Borrower'}</th>
                <th className="py-2.5 px-3.5 whitespace-nowrap">{lang === 'bn' ? 'ধরন' : 'Type'}</th>
                <th className="py-2.5 px-3.5 whitespace-nowrap">{lang === 'bn' ? 'ভাউচার / স্লিপ' : 'Voucher'}</th>
                <th className="py-2.5 px-3.5">{lang === 'bn' ? 'নোট ও বিবরণ' : 'Note'}</th>
                <th className="py-2.5 px-3.5 text-right whitespace-nowrap">{lang === 'bn' ? 'পরিমাণ (KWD)' : 'Amount'}</th>
                <th className="py-2.5 px-3.5 text-right whitespace-nowrap">{lang === 'bn' ? 'অ্যাকশন' : 'Action'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-800 dark:text-slate-200">
              {filteredTransactions.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400 dark:text-slate-500">
                    <p className="font-semibold">{lang === 'bn' ? 'কোন লেনদেনের তথ্য পাওয়া যায়নি' : 'No transactions found'}</p>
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
                            ? 'bg-indigo-100 dark:bg-indigo-950/70 text-indigo-900 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/60'
                            : 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-900 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60'
                        }`}
                      >
                        {tx.type === 'lend'
                          ? lang === 'bn' ? '+ লোন প্রদান' : '+ Lend'
                          : lang === 'bn' ? '- ফেরত আদায়' : '- Collect'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3.5 whitespace-nowrap font-mono text-[11px] text-slate-600 dark:text-slate-400">
                      {tx.voucherNo ? `#${tx.voucherNo}` : '—'}
                    </td>
                    <td className="py-2.5 px-3.5 text-slate-600 dark:text-slate-300 max-w-xs truncate">
                      {tx.note || '—'}
                    </td>
                    <td className="py-2.5 px-3.5 text-right font-mono tabular-nums font-bold whitespace-nowrap">
                      <span className={tx.type === 'lend' ? 'text-indigo-900 dark:text-indigo-300' : 'text-emerald-700 dark:text-emerald-400'}>
                        {tx.type === 'lend' ? '+' : '-'}{tx.amount.toFixed(3)} KD
                      </span>
                    </td>
                    <td className="py-2.5 px-3.5 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => {
                            setSelectedVoucherRow({
                              id: tx.id,
                              sourceType: 'kuwait-receivable',
                              date: tx.date,
                              section: 'kuwait-loan',
                              sectionNameBn: 'Personal Receivable Loan (ব্যক্তিগত পাওনা লোন)',
                              sectionNameEn: 'Personal Receivable Loan',
                              type: tx.type === 'lend' ? 'loan' : 'income',
                              categoryNameBn: tx.type === 'lend' ? `লোন প্রদান: ${tx.borrowerName}` : `কিস্তি আদায়: ${tx.borrowerName}`,
                              categoryNameEn: tx.type === 'lend' ? `Lend Loan: ${tx.borrowerName}` : `Collect: ${tx.borrowerName}`,
                              amount: tx.amount,
                              currency: tx.currency,
                              note: tx.note,
                              voucherNo: tx.voucherNo,
                              borrowerId: tx.borrowerId,
                              borrowerName: tx.borrowerName,
                            });
                          }}
                          className="p-1 text-slate-400 dark:text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 rounded transition-colors cursor-pointer"
                          title={lang === 'bn' ? 'অডিট স্লিপ দেখুন ও প্রিন্ট করুন' : 'View slip & print'}
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => {
                            const b = borrowers.find((x) => x.id === tx.borrowerId);
                            setSharingTxVoucherData({
                              id: tx.id,
                              date: formatDate(tx.date, lang),
                              currency: tx.currency,
                              amount: tx.amount,
                              type: tx.type === 'lend' ? 'loan' : 'income',
                              sectionNameBn: 'Personal Receivable Loan (ব্যক্তিগত পাওনা লোন)',
                              sectionNameEn: 'Personal Receivable Loan',
                              categoryNameBn: tx.type === 'lend' ? `লোন প্রদান: ${tx.borrowerName}` : `কিস্তি আদায়: ${tx.borrowerName}`,
                              categoryNameEn: tx.type === 'lend' ? `Lend: ${tx.borrowerName}` : `Collect: ${tx.borrowerName}`,
                              borrowerName: tx.borrowerName,
                              voucherNo: tx.voucherNo,
                              note: tx.note,
                              recipientPhone: b?.phone,
                            });
                            setSharingStatementData(null);
                            setIsShareModalOpen(true);
                          }}
                          className="p-1 text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 rounded transition-colors cursor-pointer"
                          title={lang === 'bn' ? 'হোয়াটসঅ্যাপে ছবি আকারে ভাউচার পাঠান' : 'Send Voucher Image to WhatsApp'}
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setEditingTx(tx)}
                          className="p-1 text-slate-400 dark:text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 rounded cursor-pointer"
                          title={lang === 'bn' ? 'সংশোধন / এডিট' : 'Edit'}
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => {
                            if (confirm(lang === 'bn' ? 'এই রেকর্ডটি মুছে ফেলতে চান?' : 'Delete record?')) {
                              deleteKuwaitReceivableTransaction(tx.id);
                            }
                          }}
                          className="p-1 text-slate-400 dark:text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded cursor-pointer"
                          title={lang === 'bn' ? 'মুছে ফেলুন' : 'Delete'}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            {/* Table Footer */}
            {filteredTransactions.length > 0 && (
              <tfoot>
                <tr className="bg-slate-50 dark:bg-slate-800/80 font-bold border-t border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 text-[11px]">
                  <td colSpan={5} className="py-2 px-3.5 text-right uppercase">
                    {lang === 'bn' ? 'মোট ফিল্টারকৃত অবশিষ্ট পাওনা:' : 'Filtered Remaining Due:'}
                  </td>
                  <td className="py-2 px-3.5 text-right font-mono tabular-nums text-amber-950 dark:text-amber-300 font-bold">
                    {totalRemaining.toFixed(3)} KD
                  </td>
                  <td></td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>

      {/* MODAL 1: Give Loan (+ লোন প্রদান) */}
      {isLendModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 dark:bg-black/75 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-xl shadow-xl w-full max-w-md border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-indigo-50 dark:bg-indigo-950/50">
              <h3 className="text-sm font-bold text-indigo-950 dark:text-indigo-200 flex items-center gap-2">
                <HandCoins className="w-4 h-4 text-indigo-700 dark:text-indigo-400 shrink-0" />
                <span>{lang === 'bn' ? '+ কাওকে দিনার লোন প্রদান এন্ট্রি' : '+ Give Dinar Loan'}</span>
              </h3>
              <button onClick={() => setIsLendModalOpen(false)} className="text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleLendSubmit} className="p-5 space-y-3.5 text-xs">
              {/* Borrower Mode: Existing vs New */}
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {lang === 'bn' ? 'লোন গ্রহীতা' : 'Borrower'} <span className="text-rose-500">*</span>
                </label>
                <div className="grid grid-cols-2 gap-2 mb-2">
                  <button
                    type="button"
                    onClick={() => setLendBorrowerMode('existing')}
                    disabled={borrowers.length === 0}
                    className={`py-1.5 px-3 rounded-lg border text-xs font-semibold cursor-pointer ${
                      lendBorrowerMode === 'existing'
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
                    }`}
                  >
                    {lang === 'bn' ? 'পূর্বের গ্রহীতা' : 'Existing Borrower'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setLendBorrowerMode('new')}
                    className={`py-1.5 px-3 rounded-lg border text-xs font-semibold cursor-pointer ${
                      lendBorrowerMode === 'new'
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
                    }`}
                  >
                    {lang === 'bn' ? '+ নতুন গ্রহীতা' : '+ New Borrower'}
                  </button>
                </div>

                {lendBorrowerMode === 'existing' && (
                  <select
                    value={lendBorrowerId}
                    onChange={(e) => setLendBorrowerId(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-md font-medium"
                  >
                    {borrowers.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name} {b.phone ? `(${b.phone})` : ''}
                      </option>
                    ))}
                  </select>
                )}

                {lendBorrowerMode === 'new' && (
                  <div className="space-y-2">
                    <input
                      type="text"
                      placeholder={lang === 'bn' ? 'গ্রহীতার পুরো নাম (যেমন: রফিক ভাই / মামুন)' : 'Borrower Name'}
                      value={newBorrowerName}
                      onChange={(e) => setNewBorrowerName(e.target.value)}
                      required
                      className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-md font-medium"
                    />
                    <input
                      type="text"
                      placeholder={lang === 'bn' ? 'মোবাইল নম্বর (ঐচ্ছিক)' : 'Phone (Optional)'}
                      value={newBorrowerPhone}
                      onChange={(e) => setNewBorrowerPhone(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-md font-mono"
                    />
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-0.5">
                        {lang === 'bn' ? 'সম্ভাব্য ফেরত/পরিশোধের তারিখ (ঐচ্ছিক)' : 'Target Due Date (Optional)'}
                      </label>
                      <input
                        type="date"
                        value={newBorrowerDueDate}
                        onChange={(e) => setNewBorrowerDueDate(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-md font-medium"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Amount & Date */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {lang === 'bn' ? 'লোনের পরিমাণ (KWD)' : 'Amount (KWD)'} <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    step="0.001"
                    placeholder="0.000"
                    value={lendAmount}
                    onChange={(e) => setLendAmount(e.target.value)}
                    required
                    className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-md font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {lang === 'bn' ? 'লোন দেওয়ার তারিখ' : 'Date'} <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    value={lendDate}
                    onChange={(e) => setLendDate(e.target.value)}
                    required
                    className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-md"
                  />
                </div>
              </div>

              {/* Voucher No */}
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {lang === 'bn' ? 'ভাউচার / স্লিপ নম্বর' : 'Voucher #'}
                </label>
                <input
                  type="text"
                  placeholder="LND-1001"
                  value={lendVoucher}
                  onChange={(e) => setLendVoucher(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-md font-mono"
                />
              </div>

              {/* Note */}
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {lang === 'bn' ? 'নোট ও বিবরণ' : 'Notes'}
                </label>
                <textarea
                  rows={2}
                  placeholder={lang === 'bn' ? 'ধার দেওয়ার কারণ বা ফেরত দেওয়ার সম্ভাব্য সময়...' : 'Reason or due details...'}
                  value={lendNote}
                  onChange={(e) => setLendNote(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-md"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsLendModalOpen(false)}
                  className="px-3 py-1.5 text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 rounded-md hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                >
                  {t('cancel')}
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-md shadow-xs cursor-pointer"
                >
                  {lang === 'bn' ? 'লোন সংরক্ষণ' : 'Save Loan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: Collect / Return (✓ টাকা ফেরত গ্রহণ) */}
      {isCollectModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 dark:bg-slate-950/75 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-xl shadow-xl w-full max-w-md border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-emerald-50 dark:bg-emerald-950/50">
              <h3 className="text-sm font-bold text-emerald-950 dark:text-emerald-200 flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                <span>{lang === 'bn' ? '✓ লোন ফেরত / টাকা আদায় এন্ট্রি' : 'Record Loan Collection'}</span>
              </h3>
              <button onClick={() => setIsCollectModalOpen(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCollectSubmit} className="p-5 space-y-3.5 text-xs">
              {/* Select Borrower */}
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {lang === 'bn' ? 'কার কাছ থেকে টাকা ফেরত নিচ্ছেন?' : 'Borrower Returning Money'} <span className="text-rose-500">*</span>
                </label>
                <select
                  value={collectBorrowerId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setCollectBorrowerId(nextId);
                    const nextLoans = (individualLoansByBorrower.get(nextId) || []).filter(
                      (l) => l.remaining > 0.0005
                    );
                    if (nextLoans.length === 1) {
                      setCollectParentLoanId(nextLoans[0].origin.id);
                      setCollectAmount(nextLoans[0].remaining.toFixed(3));
                    } else {
                      setCollectParentLoanId('');
                    }
                  }}
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-md font-medium focus:outline-hidden focus:ring-2 focus:ring-emerald-500/40"
                >
                  {borrowers.map((b) => {
                    const bal = getBorrowerBalance(b.id);
                    return (
                      <option key={b.id} value={b.id}>
                        {b.name} — [অবশিষ্ট পাওনা: {bal.remaining.toFixed(3)} KD]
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
                        const foundLoan = (individualLoansByBorrower.get(collectBorrowerId) || []).find(
                          (l) => l.origin.id === chosenLoanId
                        );
                        if (foundLoan) {
                          setCollectAmount(foundLoan.remaining.toFixed(3));
                        }
                      }}
                      className="w-full px-3 py-2 border border-emerald-300 dark:border-emerald-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-md font-semibold focus:outline-hidden focus:ring-2 focus:ring-emerald-500/40"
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
                              {reason} — {lang === 'bn' ? 'বাকি' : 'Due'}: {l.remaining.toFixed(3)} KD ({l.origin.date})
                            </option>
                          );
                        })}
                    </select>
                  </div>
                )}

                {collectBorrowerId && (
                  <div className="mt-2 p-2 bg-amber-50 dark:bg-amber-950/40 rounded border border-amber-200 dark:border-amber-800/50 text-amber-900 dark:text-amber-200 text-[11px] flex justify-between items-center">
                    <span>
                      {collectParentLoanId
                        ? lang === 'bn'
                          ? 'নির্বাচিত লোনের বাকি:'
                          : 'Selected Loan Due:'
                        : lang === 'bn'
                        ? 'উক্ত ব্যক্তির মোট বাকি পাওনা:'
                        : 'Total Remaining Due:'}
                    </span>
                    <span className="font-mono tabular-nums font-bold text-amber-950 dark:text-amber-100">
                      {(collectParentLoanId
                        ? (individualLoansByBorrower.get(collectBorrowerId) || []).find(
                            (l) => l.origin.id === collectParentLoanId
                          )?.remaining ?? 0
                        : getBorrowerBalance(collectBorrowerId).remaining
                      ).toFixed(3)}{' '}
                      KD
                    </span>
                  </div>
                )}
              </div>

              {/* Amount & Date */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {lang === 'bn' ? 'আদায়কৃত পরিমাণ (KWD)' : 'Collected Amount (KWD)'} <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    step="0.001"
                    placeholder="0.000"
                    value={collectAmount}
                    onChange={(e) => setCollectAmount(e.target.value)}
                    required
                    className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-md font-mono tabular-nums text-sm focus:outline-hidden focus:ring-2 focus:ring-emerald-500/40"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {lang === 'bn' ? 'ফেরত পাওয়ার তারিখ' : 'Date'} <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    value={collectDate}
                    onChange={(e) => setCollectDate(e.target.value)}
                    required
                    className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-md focus:outline-hidden focus:ring-2 focus:ring-emerald-500/40"
                  />
                </div>
              </div>

              {/* Voucher No */}
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {lang === 'bn' ? 'ভাউচার / মানি রসিদ নম্বর' : 'Receipt / Voucher #'}
                </label>
                <input
                  type="text"
                  placeholder="COL-1001"
                  value={collectVoucher}
                  onChange={(e) => setCollectVoucher(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-md font-mono focus:outline-hidden focus:ring-2 focus:ring-emerald-500/40"
                />
              </div>

              {/* Note */}
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {lang === 'bn' ? 'নোট ও বিবরণ' : 'Notes'}
                </label>
                <textarea
                  rows={2}
                  placeholder={lang === 'bn' ? 'আংশিক বা সম্পূর্ণ ফেরত পাওয়া গেলো...' : 'Partial or full return...'}
                  value={collectNote}
                  onChange={(e) => setCollectNote(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-md focus:outline-hidden focus:ring-2 focus:ring-emerald-500/40"
                />
              </div>

              <div className="p-2.5 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/70 dark:border-emerald-800/40 rounded-lg text-emerald-800 dark:text-emerald-300 text-[11px]">
                <p>
                  {lang === 'bn'
                    ? 'টাকা সেভ করার সাথে সাথে উক্ত ব্যক্তির পাওনা ব্যালেন্স থেকে স্বয়ংক্রিয়ভাবে মাইনাস হয়ে যাবে।'
                    : 'The entered amount will be deducted directly from this borrower\'s remaining due balance.'}
                </p>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsCollectModalOpen(false)}
                  className="px-3 py-1.5 text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 rounded-md hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                >
                  {t('cancel')}
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-md shadow-xs cursor-pointer"
                >
                  {lang === 'bn' ? 'আদায় সংরক্ষণ (মাইনাস করুন)' : 'Save Collection'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: Edit Single Transaction */}
      {editingTx && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 dark:bg-slate-950/75 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-xl shadow-xl w-full max-w-md border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-100 dark:bg-slate-800">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Edit2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                <span>{lang === 'bn' ? 'লেনদেন রেকর্ড এডিট' : 'Edit Transaction'}</span>
              </h3>
              <button onClick={() => setEditingTx(null)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleEditTxSubmit} className="p-5 space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {lang === 'bn' ? 'গ্রহীতা' : 'Borrower'}
                </label>
                <input
                  type="text"
                  disabled
                  value={editingTx.borrowerName}
                  className="w-full px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-md bg-slate-50 dark:bg-slate-800/70 text-slate-700 dark:text-slate-300 font-bold"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {lang === 'bn' ? 'ধরন' : 'Type'}
                </label>
                <select
                  value={editingTx.type}
                  onChange={(e) => setEditingTx({ ...editingTx, type: e.target.value as 'lend' | 'collect' })}
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-md font-bold focus:outline-hidden focus:ring-2 focus:ring-indigo-500/40"
                >
                  <option value="lend">{lang === 'bn' ? '+ লোন প্রদান (Lend)' : '+ Lend'}</option>
                  <option value="collect">{lang === 'bn' ? '- ফেরত আদায় (Collect)' : '- Collect'}</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {lang === 'bn' ? 'পরিমাণ (KWD)' : 'Amount (KWD)'}
                  </label>
                  <input
                    type="number"
                    step="0.001"
                    value={editingTx.amount}
                    onChange={(e) => setEditingTx({ ...editingTx, amount: parseFloat(e.target.value) || 0 })}
                    required
                    className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-md font-mono tabular-nums focus:outline-hidden focus:ring-2 focus:ring-indigo-500/40"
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
                    className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-md focus:outline-hidden focus:ring-2 focus:ring-indigo-500/40"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {lang === 'bn' ? 'ভাউচার / রসিদ #' : 'Voucher #'}
                </label>
                <input
                  type="text"
                  value={editingTx.voucherNo || ''}
                  onChange={(e) => setEditingTx({ ...editingTx, voucherNo: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-md font-mono focus:outline-hidden focus:ring-2 focus:ring-indigo-500/40"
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
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-md focus:outline-hidden focus:ring-2 focus:ring-indigo-500/40"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingTx(null)}
                  className="px-3 py-1.5 text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 rounded-md hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                >
                  {t('cancel')}
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-md shadow-xs cursor-pointer"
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
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 dark:bg-slate-950/75 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-xl shadow-xl w-full max-w-md border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-100 dark:bg-slate-800">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <User className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                <span>{lang === 'bn' ? 'গ্রহীতার তথ্য পরিবর্তন' : 'Edit Borrower'}</span>
              </h3>
              <button onClick={() => setEditingBorrower(null)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleEditBorrowerSubmit} className="p-5 space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {lang === 'bn' ? 'গ্রহীতার নাম' : 'Name'} <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={editingBorrower.name}
                  onChange={(e) => setEditingBorrower({ ...editingBorrower, name: e.target.value })}
                  required
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-md font-bold focus:outline-hidden focus:ring-2 focus:ring-indigo-500/40"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {lang === 'bn' ? 'মোবাইল নম্বর' : 'Phone'}
                </label>
                <input
                  type="text"
                  value={editingBorrower.phone || ''}
                  onChange={(e) => setEditingBorrower({ ...editingBorrower, phone: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-md font-mono focus:outline-hidden focus:ring-2 focus:ring-indigo-500/40"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {lang === 'bn' ? 'সম্ভাব্য ফেরত/পরিশোধের তারিখ' : 'Target Due Date'}
                </label>
                <input
                  type="date"
                  value={editingBorrower.dueDate || ''}
                  onChange={(e) => setEditingBorrower({ ...editingBorrower, dueDate: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-md font-medium focus:outline-hidden focus:ring-2 focus:ring-indigo-500/40"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {lang === 'bn' ? 'নোট' : 'Notes'}
                </label>
                <textarea
                  rows={2}
                  value={editingBorrower.notes || ''}
                  onChange={(e) => setEditingBorrower({ ...editingBorrower, notes: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-md focus:outline-hidden focus:ring-2 focus:ring-indigo-500/40"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingBorrower(null)}
                  className="px-3 py-1.5 text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 rounded-md hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                >
                  {t('cancel')}
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-md shadow-xs cursor-pointer"
                >
                  {lang === 'bn' ? 'সংরক্ষণ' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Voucher Slip Modal with WhatsApp Image Sharing */}
      <ReportAuditVoucherModal
        isOpen={!!selectedVoucherRow}
        onClose={() => setSelectedVoucherRow(null)}
        row={selectedVoucherRow}
        lang={lang}
      />

      {/* Dedicated WhatsApp Image Share Modal */}
      <WhatsAppImageShareModal
        isOpen={isShareModalOpen}
        onClose={() => setIsShareModalOpen(false)}
        lang={lang}
        voucherData={sharingTxVoucherData}
        statementData={sharingStatementData}
        defaultPhone={sharingStatementData?.phone || sharingTxVoucherData?.recipientPhone}
      />
    </div>
  );
};
