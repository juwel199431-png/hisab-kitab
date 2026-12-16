import React, { useState, useMemo, useEffect } from 'react';
import { useFinance } from '../../context/FinanceContext';
import {
  ShieldCheck,
  Plus,
  MinusCircle,
  RotateCcw,
  CheckCircle2,
  Search,
  Download,
  Edit2,
  Trash2,
  ChevronDown,
  ChevronUp,
  Phone,
  Image as ImageIcon,
  Copy,
  Check,
  Printer,
  X,
  UserPlus,
  Receipt,
  AlertTriangle,
  Wallet,
} from 'lucide-react';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { exportToCSV } from '../../utils/storage';
import { AmanatParty, AmanatTransaction, AmanatTransactionType } from '../../types/finance';
import {
  drawAmanatSlipCanvas,
  canvasToBlob,
  canvasToDataURL,
  copyBlobToClipboard,
  copyImagePromiseToClipboard,
  downloadBlobAsImage,
} from '../../utils/voucherImageGenerator';

type PartyStatusFilter = 'all' | 'held' | 'settled' | 'overspent';
type ViewTab = 'parties' | 'ledger';

export const KuwaitAmanatView: React.FC = () => {
  const {
    data,
    lang,
    isPrivacyMode,
    getNextVoucherNo,
    getAmanatTotals,
    getAmanatPartySummary,
    addAmanatParty,
    updateAmanatParty,
    deleteAmanatParty,
    addAmanatTransaction,
    updateAmanatTransaction,
    deleteAmanatTransaction,
  } = useFinance();

  // View & Filters
  const [viewTab, setViewTab] = useState<ViewTab>('parties');
  const [statusFilter, setStatusFilter] = useState<PartyStatusFilter>('all');
  const [ledgerPartyFilter, setLedgerPartyFilter] = useState<string>('all');
  const [ledgerTypeFilter, setLedgerTypeFilter] = useState<'all' | AmanatTransactionType>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedPartyId, setExpandedPartyId] = useState<string | null>(null);

  // Toast / Inline Notice
  const [notice, setNotice] = useState<{ text: string; isError?: boolean } | null>(null);

  // Entry Modal State (deposit | expense | collection | settlement)
  const [entryModalType, setEntryModalType] = useState<AmanatTransactionType | null>(null);
  const [partyMode, setPartyMode] = useState<'existing' | 'new'>('existing');
  const [selectedPartyId, setSelectedPartyId] = useState('');
  const [newPartyName, setNewPartyName] = useState('');
  const [newPartyPhone, setNewPartyPhone] = useState('');
  const [newPartyNotes, setNewPartyNotes] = useState('');
  const [txAmount, setTxAmount] = useState('');
  const [txDate, setTxDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [txVoucher, setTxVoucher] = useState('');
  const [txNote, setTxNote] = useState('');
  const [selectedExpenseIds, setSelectedExpenseIds] = useState<string[]>([]);
  const [formError, setFormError] = useState('');

  // Edit Party Modal
  const [editingParty, setEditingParty] = useState<AmanatParty | null>(null);
  const [editPartyName, setEditPartyName] = useState('');
  const [editPartyPhone, setEditPartyPhone] = useState('');
  const [editPartyNotes, setEditPartyNotes] = useState('');

  // Edit Transaction Modal
  const [editingTx, setEditingTx] = useState<AmanatTransaction | null>(null);
  const [editTxAmount, setEditTxAmount] = useState('');
  const [editTxDate, setEditTxDate] = useState('');
  const [editTxVoucher, setEditTxVoucher] = useState('');
  const [editTxNote, setEditTxNote] = useState('');
  const [editTxIsCollected, setEditTxIsCollected] = useState(false);

  // In-App Delete Confirmation Modal
  const [deleteConfirm, setDeleteConfirm] = useState<
    | { kind: 'party'; party: AmanatParty }
    | { kind: 'tx'; tx: AmanatTransaction }
    | null
  >(null);

  // PNG Slip Modal State
  const [slipPartyId, setSlipPartyId] = useState<string | null>(null);
  const [slipImageDataUrl, setSlipImageDataUrl] = useState<string | null>(null);
  const [slipImageBlob, setSlipImageBlob] = useState<Blob | null>(null);
  const [isSlipCopied, setIsSlipCopied] = useState(false);
  const [slipCopyMsg, setSlipCopyMsg] = useState<string | null>(null);
  const [slipCopyWarn, setSlipCopyWarn] = useState(false);

  const showNotice = (text: string, isError = false) => {
    setNotice({ text, isError });
    window.setTimeout(() => {
      setNotice((prev) => (prev?.text === text ? null : prev));
    }, 3500);
  };

  const totals = useMemo(() => getAmanatTotals(), [getAmanatTotals]);

  const parties = useMemo(() => {
    return (data.amanatParties || []).slice().sort((a, b) => a.name.localeCompare(b.name));
  }, [data.amanatParties]);

  const partySummaries = useMemo(() => {
    return parties.map((party) => ({
      party,
      summary: getAmanatPartySummary(party.id),
    }));
  }, [parties, getAmanatPartySummary]);

  const filteredPartySummaries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return partySummaries.filter(({ party, summary }) => {
      if (statusFilter === 'held' && summary.heldBalance <= 0.0005) return false;
      if (statusFilter === 'settled' && Math.abs(summary.heldBalance) > 0.0005) return false;
      if (statusFilter === 'overspent' && summary.heldBalance >= -0.0005) return false;

      if (q) {
        const nameMatch = party.name.toLowerCase().includes(q);
        const phoneMatch = party.phone?.toLowerCase().includes(q);
        const notesMatch = party.notes?.toLowerCase().includes(q);
        const txMatch = summary.transactions.some(
          (t) => t.note?.toLowerCase().includes(q) || t.voucherNo?.toLowerCase().includes(q)
        );
        if (!nameMatch && !phoneMatch && !notesMatch && !txMatch) return false;
      }
      return true;
    });
  }, [partySummaries, statusFilter, searchQuery]);

  const allTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return (data.amanatTransactions || [])
      .filter((tx) => {
        if (ledgerPartyFilter !== 'all' && tx.partyId !== ledgerPartyFilter) return false;
        if (ledgerTypeFilter !== 'all' && tx.type !== ledgerTypeFilter) return false;
        if (q) {
          const partyMatch = tx.partyName.toLowerCase().includes(q);
          const noteMatch = tx.note?.toLowerCase().includes(q);
          const voucherMatch = tx.voucherNo?.toLowerCase().includes(q);
          if (!partyMatch && !noteMatch && !voucherMatch) return false;
        }
        return true;
      })
      .slice()
      .sort(
        (a, b) =>
          new Date(b.date).getTime() - new Date(a.date).getTime() ||
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
  }, [data.amanatTransactions, ledgerPartyFilter, ledgerTypeFilter, searchQuery]);

  // Precompute uncollected expenses for selected party in collection modal
  const selectedPartySummaryForModal = useMemo(() => {
    if (!selectedPartyId) return null;
    return getAmanatPartySummary(selectedPartyId);
  }, [selectedPartyId, getAmanatPartySummary]);

  const openEntryModal = (type: AmanatTransactionType, partyId?: string) => {
    if (type !== 'deposit' && parties.length === 0) {
      showNotice(
        lang === 'bn'
          ? 'প্রথমে অন্তত একজন ব্যক্তির জমা এন্ট্রি করুন।'
          : 'Please record a client deposit first.',
        true
      );
      return;
    }

    setFormError('');
    setEntryModalType(type);
    setTxDate(new Date().toISOString().split('T')[0]);
    setTxVoucher(getNextVoucherNo());
    setTxNote('');
    setNewPartyName('');
    setNewPartyPhone('');
    setNewPartyNotes('');
    setSelectedExpenseIds([]);

    const targetId = partyId || parties[0]?.id || '';
    if (type === 'deposit' && (!targetId || parties.length === 0)) {
      setPartyMode('new');
      setSelectedPartyId('');
    } else {
      setPartyMode('existing');
      setSelectedPartyId(targetId);
    }

    if (type === 'settlement' && targetId) {
      const s = getAmanatPartySummary(targetId);
      setTxAmount(s.heldBalance > 0.0005 ? s.heldBalance.toFixed(3) : '');
    } else if (type === 'collection' && targetId) {
      const s = getAmanatPartySummary(targetId);
      if (s.uncollectedExpenses.length > 0) {
        const allIds = s.uncollectedExpenses.map((e) => e.id);
        setSelectedExpenseIds(allIds);
        setTxAmount(s.uncollectedExpenseTotal.toFixed(3));
      } else {
        setTxAmount('');
      }
    } else {
      setTxAmount('');
    }
  };

  // Update auto-filled amounts when switching selected party inside collection or settlement modal
  const handleChangeModalParty = (newId: string) => {
    setSelectedPartyId(newId);
    setFormError('');
    if (!newId) return;
    const s = getAmanatPartySummary(newId);
    if (entryModalType === 'settlement') {
      setTxAmount(s.heldBalance > 0.0005 ? s.heldBalance.toFixed(3) : '');
    } else if (entryModalType === 'collection') {
      if (s.uncollectedExpenses.length > 0) {
        setSelectedExpenseIds(s.uncollectedExpenses.map((e) => e.id));
        setTxAmount(s.uncollectedExpenseTotal.toFixed(3));
      } else {
        setSelectedExpenseIds([]);
        setTxAmount('');
      }
    }
  };

  const toggleExpenseCheckbox = (expense: AmanatTransaction) => {
    setSelectedExpenseIds((prev) => {
      const exists = prev.includes(expense.id);
      const next = exists ? prev.filter((id) => id !== expense.id) : [...prev, expense.id];
      if (selectedPartySummaryForModal) {
        const sum = selectedPartySummaryForModal.uncollectedExpenses
          .filter((e) => next.includes(e.id))
          .reduce((acc, e) => acc + Number(e.amount || 0), 0);
        setTxAmount(sum > 0 ? sum.toFixed(3) : '');
      }
      return next;
    });
  };

  const handleSaveEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!entryModalType) return;
    setFormError('');

    const amount = parseFloat(txAmount);
    if (isNaN(amount) || amount <= 0) {
      setFormError(lang === 'bn' ? 'সঠিক পরিমাণ (০ এর বেশি KWD) লিখুন।' : 'Enter a valid amount > 0.');
      return;
    }

    let partyId = selectedPartyId;
    let partyName = parties.find((p) => p.id === selectedPartyId)?.name || '';

    if (entryModalType === 'deposit' && partyMode === 'new') {
      if (!newPartyName.trim()) {
        setFormError(lang === 'bn' ? 'ব্যক্তির নাম লিখুন।' : 'Please enter client name.');
        return;
      }
      const created = addAmanatParty({
        name: newPartyName.trim(),
        phone: newPartyPhone.trim() || undefined,
        notes: newPartyNotes.trim() || undefined,
      });
      partyId = created.id;
      partyName = created.name;
    } else if (!partyId) {
      setFormError(lang === 'bn' ? 'একজন ব্যক্তি নির্বাচন করুন।' : 'Please select a client.');
      return;
    }

    const defaultNotes: Record<AmanatTransactionType, string> = {
      deposit: lang === 'bn' ? 'আমানত জমা গ্রহণ' : 'Client deposit received',
      expense: lang === 'bn' ? 'আমানত তহবিল থেকে খরচ' : 'Spent from held deposit',
      collection:
        selectedExpenseIds.length > 0
          ? lang === 'bn'
            ? `খরচ কালেকশন করে সমন্বয় (${selectedExpenseIds.length}টি খরচ)`
            : `Expense collection replenishment (${selectedExpenseIds.length} items)`
          : lang === 'bn'
          ? 'খরচ কালেকশন করে তহবিল বরাবর'
          : 'Expense collection replenishment',
      settlement: lang === 'bn' ? 'বাকি টাকা বুঝিয়ে দেওয়া (সেটেল)' : 'Final balance handed back',
    };

    addAmanatTransaction({
      partyId,
      partyName,
      type: entryModalType,
      amount,
      date: txDate,
      voucherNo: txVoucher.trim() || undefined,
      note: txNote.trim() || defaultNotes[entryModalType],
      isCollected: entryModalType === 'expense' ? false : undefined,
      linkedExpenseIds:
        entryModalType === 'collection' && selectedExpenseIds.length > 0
          ? selectedExpenseIds
          : undefined,
    });

    setExpandedPartyId(partyId);
    const savedType = entryModalType;
    setEntryModalType(null);
    showNotice(
      savedType === 'deposit'
        ? lang === 'bn'
          ? 'নতুন জমা সফলভাবে যুক্ত হয়েছে।'
          : 'Deposit recorded.'
        : savedType === 'expense'
        ? lang === 'bn'
          ? 'খরচ সফলভাবে হিসাবভুক্ত হয়েছে।'
          : 'Expense recorded.'
        : savedType === 'collection'
        ? lang === 'bn'
          ? 'খরচ কালেকশন করে তহবিল সমন্বয় করা হয়েছে।'
          : 'Collection replenishment recorded.'
        : lang === 'bn'
        ? 'বাকি টাকা বুঝিয়ে দেওয়ার হিসাব সংরক্ষিত হয়েছে।'
        : 'Settlement recorded.'
    );
  };

  // Edit Party handlers
  const openEditParty = (party: AmanatParty) => {
    setEditingParty(party);
    setEditPartyName(party.name);
    setEditPartyPhone(party.phone || '');
    setEditPartyNotes(party.notes || '');
  };

  const handleSaveEditParty = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingParty || !editPartyName.trim()) return;
    updateAmanatParty(editingParty.id, {
      name: editPartyName.trim(),
      phone: editPartyPhone.trim() || undefined,
      notes: editPartyNotes.trim() || undefined,
    });
    setEditingParty(null);
    showNotice(lang === 'bn' ? 'ব্যক্তির তথ্য আপডেট করা হয়েছে।' : 'Party updated.');
  };

  // Edit Transaction handlers
  const openEditTx = (tx: AmanatTransaction) => {
    setEditingTx(tx);
    setEditTxAmount(String(tx.amount));
    setEditTxDate(tx.date);
    setEditTxVoucher(tx.voucherNo || '');
    setEditTxNote(tx.note || '');
    setEditTxIsCollected(Boolean(tx.isCollected));
  };

  const handleSaveEditTx = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTx) return;
    const amt = parseFloat(editTxAmount);
    if (isNaN(amt) || amt <= 0) return;
    updateAmanatTransaction(editingTx.id, {
      amount: amt,
      date: editTxDate,
      voucherNo: editTxVoucher.trim() || undefined,
      note: editTxNote.trim() || undefined,
      isCollected: editingTx.type === 'expense' ? editTxIsCollected : editingTx.isCollected,
    });
    setEditingTx(null);
    showNotice(lang === 'bn' ? 'লেনদেন আপডেট করা হয়েছে।' : 'Transaction updated.');
  };

  const handleConfirmDelete = () => {
    if (!deleteConfirm) return;
    if (deleteConfirm.kind === 'party') {
      deleteAmanatParty(deleteConfirm.party.id);
      if (expandedPartyId === deleteConfirm.party.id) setExpandedPartyId(null);
      showNotice(lang === 'bn' ? 'ব্যক্তি ও তার সকল হিসাব মুছে ফেলা হয়েছে।' : 'Party deleted.');
    } else {
      deleteAmanatTransaction(deleteConfirm.tx.id);
      showNotice(lang === 'bn' ? 'লেনদেন মুছে ফেলা হয়েছে।' : 'Transaction deleted.');
    }
    setDeleteConfirm(null);
  };

  // PNG Slip Generation & Clipboard Copy
  const activeSlipParty = useMemo(() => {
    if (!slipPartyId) return null;
    const party = parties.find((p) => p.id === slipPartyId);
    if (!party) return null;
    const summary = getAmanatPartySummary(party.id);
    return { party, summary };
  }, [slipPartyId, parties, getAmanatPartySummary]);

  const buildSlipData = () => {
    if (!activeSlipParty) return null;
    const { party, summary } = activeSlipParty;
    return {
      lang,
      partyName: party.name,
      partyPhone: party.phone,
      printedDate: new Date().toLocaleDateString('en-GB'),
      totalDeposited: summary.totalDeposited,
      totalSpent: summary.totalSpent,
      totalCollected: summary.totalCollected,
      totalSettled: summary.totalSettled,
      heldBalance: summary.heldBalance,
      entries: summary.transactions.map((t) => ({
        date: t.date,
        type: t.type,
        note: t.note,
        voucherNo: t.voucherNo,
        amount: t.amount,
        isCollected: t.isCollected,
      })),
    };
  };

  useEffect(() => {
    if (!slipPartyId || !activeSlipParty) {
      setSlipImageBlob(null);
      setSlipImageDataUrl(null);
      setIsSlipCopied(false);
      setSlipCopyMsg(null);
      setSlipCopyWarn(false);
      return;
    }

    let cancelled = false;
    const renderCanvasToState = async () => {
      const slipData = buildSlipData();
      if (!slipData) return;
      try {
        const canvas = drawAmanatSlipCanvas(slipData);
        const url = canvasToDataURL(canvas);
        if (!cancelled) setSlipImageDataUrl(url);
        const blob = await canvasToBlob(canvas);
        if (!cancelled) setSlipImageBlob(blob);
      } catch (err) {
        console.error('Failed to render Amanat slip image:', err);
      }
    };

    const run = async () => {
      await renderCanvasToState();
      try {
        if (document.fonts && document.fonts.ready) {
          await Promise.race([
            document.fonts.ready,
            new Promise((resolve) => setTimeout(resolve, 600)),
          ]);
          if (!cancelled) await renderCanvasToState();
        }
      } catch {
        // Ignore
      }
    };

    run();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slipPartyId, activeSlipParty, lang]);

  const handleCopySlipImage = async () => {
    const slipData = buildSlipData();
    if (!slipData) return;
    let copied = false;
    let resolvedBlob = slipImageBlob;

    if (slipImageBlob) {
      copied = await copyBlobToClipboard(slipImageBlob);
    } else {
      const genPromise = (async () => {
        const canvas = drawAmanatSlipCanvas(slipData);
        setSlipImageDataUrl(canvasToDataURL(canvas));
        const b = await canvasToBlob(canvas);
        setSlipImageBlob(b);
        resolvedBlob = b;
        return b;
      })();
      copied = await copyImagePromiseToClipboard(genPromise);
      if (!resolvedBlob) {
        try {
          resolvedBlob = await genPromise;
        } catch {
          // ignore
        }
      }
    }

    if (copied) {
      setIsSlipCopied(true);
      setSlipCopyWarn(false);
      setSlipCopyMsg(
        lang === 'bn'
          ? 'ছবি কপি হয়েছে! এখন WhatsApp-এ গিয়ে Paste (Ctrl+V) করলেই ছবি আকারে যাবে।'
          : 'Slip image copied! Paste (Ctrl+V) directly into WhatsApp.'
      );
      setTimeout(() => setIsSlipCopied(false), 3000);
    } else {
      setSlipCopyWarn(true);
      if (resolvedBlob) {
        downloadBlobAsImage(
          resolvedBlob,
          `amanat-${slipData.partyName.replace(/[^a-zA-Z0-9_-]/g, '_')}.png`
        );
      }
      setSlipCopyMsg(
        lang === 'bn'
          ? 'ব্রাউজার সরাসরি ছবি কপি ব্লক করেছে — স্লিপটি PNG ছবি হিসেবে ডাউনলোড করা হয়েছে (অথবা উপরের ছবির উপর চেপে ধরে কপি করুন)।'
          : 'Browser blocked direct image clipboard — downloaded PNG image instead.'
      );
    }
  };

  const handleDownloadSlipPng = async () => {
    const slipData = buildSlipData();
    if (!slipData) return;
    const blob =
      slipImageBlob || (await canvasToBlob(drawAmanatSlipCanvas(slipData)));
    downloadBlobAsImage(
      blob,
      `amanat-${slipData.partyName.replace(/[^a-zA-Z0-9_-]/g, '_')}.png`
    );
  };

  const handleExportCsv = () => {
    const headers = [
      lang === 'bn' ? 'তারিখ' : 'Date',
      lang === 'bn' ? 'ব্যক্তির নাম' : 'Party Name',
      lang === 'bn' ? 'ধরন' : 'Type',
      lang === 'bn' ? 'পরিমাণ (KWD)' : 'Amount (KWD)',
      lang === 'bn' ? 'ভাউচার #' : 'Voucher #',
      lang === 'bn' ? 'অবস্থা' : 'Status',
      lang === 'bn' ? 'নোট' : 'Note',
    ];
    const typeLabels: Record<AmanatTransactionType, string> = {
      deposit: lang === 'bn' ? 'জমা গ্রহণ (+)' : 'Deposit (+)',
      expense: lang === 'bn' ? 'জমা থেকে খরচ (-)' : 'Expense (-)',
      collection: lang === 'bn' ? 'খরচ কালেকশন (+)' : 'Collection (+)',
      settlement: lang === 'bn' ? 'বাকি টাকা বুঝিয়ে দেয়া (-)' : 'Settlement (-)',
    };
    const rows = (data.amanatTransactions || []).map((t) => [
      t.date,
      t.partyName,
      typeLabels[t.type],
      t.amount.toFixed(3),
      t.voucherNo || '',
      t.type === 'expense' ? (t.isCollected ? 'Collected' : 'Uncollected') : '-',
      t.note || '',
    ]);
    const todayStr = new Date().toISOString().split('T')[0];
    exportToCSV(`Kuwait-Amanat-Ledger-${todayStr}`, [headers, ...rows]);
  };

  const getTypeBadge = (type: AmanatTransactionType, isCollected?: boolean) => {
    switch (type) {
      case 'deposit':
        return {
          label: lang === 'bn' ? 'জমা গ্রহণ (+)' : 'Deposit (+)',
          cls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300',
          amountCls: 'text-emerald-700 dark:text-emerald-400',
          sign: '+',
        };
      case 'expense':
        return {
          label: isCollected
            ? lang === 'bn'
              ? 'খরচ (- · কালেক্টেড ✓)'
              : 'Expense (- · Collected ✓)'
            : lang === 'bn'
            ? 'জমা থেকে খরচ (-)'
            : 'Expense (-)',
          cls: isCollected
            ? 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
            : 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300',
          amountCls: 'text-rose-700 dark:text-rose-400',
          sign: '-',
        };
      case 'collection':
        return {
          label: lang === 'bn' ? 'খরচ কালেকশন (+)' : 'Collection (+)',
          cls: 'bg-sky-100 text-sky-800 dark:bg-sky-950/70 dark:text-sky-300',
          amountCls: 'text-sky-700 dark:text-sky-400',
          sign: '+',
        };
      case 'settlement':
        return {
          label: lang === 'bn' ? 'বাকি বুঝিয়ে দেওয়া (-)' : 'Settled / Refund (-)',
          cls: 'bg-violet-100 text-violet-800 dark:bg-violet-950/70 dark:text-violet-300',
          amountCls: 'text-violet-700 dark:text-violet-400',
          sign: '-',
        };
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header Banner */}
      <div className="bg-white/75 dark:bg-slate-900/75 backdrop-blur-xl rounded-2xl border border-white/80 dark:border-slate-800 p-5 sm:p-6 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-sky-600/15 dark:bg-sky-500/20 border border-sky-500/25 flex items-center justify-center text-sky-700 dark:text-sky-300 shrink-0">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                {lang === 'bn' ? 'কুয়েত আমানত (জমা-খরচ ও সমন্বয়)' : 'Kuwait Amanat Funds (Held Deposits)'}
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-0.5 max-w-2xl">
                {lang === 'bn'
                  ? 'অন্যদের জমা রাখা দিনার থেকে খরচ, খরচ কালেকশন করে তহবিল বরাবর করা এবং বাকি টাকা বুঝিয়ে দেওয়ার আলাদা হিসাব (আপনার ব্যক্তিগত আয়-ব্যয়ের সাথে মিশবে না)।'
                  : 'Track client held deposits in KWD, expenses paid from them, expense collections to replenish balances, and final settlements separately from personal net worth.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => openEntryModal('deposit')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>{lang === 'bn' ? 'নতুন জমা (+)' : 'New Deposit (+)'}</span>
            </button>

            <button
              type="button"
              onClick={() => openEntryModal('expense')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <MinusCircle className="w-4 h-4" />
              <span>{lang === 'bn' ? 'জমা থেকে খরচ (-)' : 'Spend (-)'}</span>
            </button>

            <button
              type="button"
              onClick={() => openEntryModal('collection')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{lang === 'bn' ? 'খরচ কালেকশন (+)' : 'Collect (+)'}</span>
            </button>

            <button
              type="button"
              onClick={() => openEntryModal('settlement')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{lang === 'bn' ? 'বাকি বুঝিয়ে দিন (-)' : 'Settle (-)'}</span>
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'CSV' : 'CSV'}</span>
            </button>
          </div>
        </div>

        {/* Inline Notification Banner */}
        {notice && (
          <div
            className={`mt-4 px-3.5 py-2.5 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 ${
              notice.isError
                ? 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
                : 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
            }`}
          >
            <span>{notice.text}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="p-0.5 opacity-70 hover:opacity-100 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl rounded-2xl border border-indigo-200/80 dark:border-indigo-900/60 p-4 shadow-xs">
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block">
            {lang === 'bn' ? 'বর্তমান হাতে আমানত স্থিতি' : 'Total Held Balance'}
          </span>
          <div className="mt-1.5 text-2xl font-extrabold font-mono tabular-nums text-indigo-700 dark:text-indigo-300">
            {formatCurrency(totals.totalHeldBalance, 'KWD', lang, isPrivacyMode)}
          </div>
          <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
            {lang === 'bn'
              ? `${totals.activePartiesCount} জন সক্রিয় · ${totals.settledPartiesCount} জন হিসাব বরাবর`
              : `${totals.activePartiesCount} active · ${totals.settledPartiesCount} settled`}
          </p>
        </div>

        <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl rounded-2xl border border-emerald-200/80 dark:border-emerald-900/60 p-4 shadow-xs">
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block">
            {lang === 'bn' ? 'মোট জমা গ্রহণ (+)' : 'Total Deposited (+)'}
          </span>
          <div className="mt-1.5 text-2xl font-extrabold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
            {formatCurrency(totals.totalDeposited, 'KWD', lang, isPrivacyMode)}
          </div>
          <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
            {lang === 'bn'
              ? `মোট ${totals.totalPartiesCount} জন ব্যক্তির হিসাব`
              : `${totals.totalPartiesCount} registered parties`}
          </p>
        </div>

        <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl rounded-2xl border border-rose-200/80 dark:border-rose-900/60 p-4 shadow-xs">
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block">
            {lang === 'bn' ? 'জমা থেকে মোট খরচ (-)' : 'Total Spent (-)'}
          </span>
          <div className="mt-1.5 text-2xl font-extrabold font-mono tabular-nums text-rose-700 dark:text-rose-400">
            {formatCurrency(totals.totalSpent, 'KWD', lang, isPrivacyMode)}
          </div>
          <p className="mt-1.5 text-[11px] text-amber-700 dark:text-amber-400 font-medium">
            {lang === 'bn'
              ? `কালেকশন বাকি: ${formatCurrency(totals.totalUncollectedExpense, 'KWD', lang, isPrivacyMode)}`
              : `Uncollected: ${formatCurrency(totals.totalUncollectedExpense, 'KWD', lang, isPrivacyMode)}`}
          </p>
        </div>

        <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl rounded-2xl border border-sky-200/80 dark:border-sky-900/60 p-4 shadow-xs">
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block">
            {lang === 'bn' ? 'কালেকশন (+) ও বুঝিয়ে দেওয়া (-)' : 'Collected (+) & Settled (-)'}
          </span>
          <div className="mt-1.5 flex items-baseline gap-2 flex-wrap">
            <span className="text-lg font-extrabold font-mono tabular-nums text-sky-700 dark:text-sky-400">
              +{formatCurrency(totals.totalCollected, 'KWD', lang, isPrivacyMode)}
            </span>
            <span className="text-slate-300 dark:text-slate-700">/</span>
            <span className="text-lg font-extrabold font-mono tabular-nums text-violet-700 dark:text-violet-400">
              -{formatCurrency(totals.totalSettled, 'KWD', lang, isPrivacyMode)}
            </span>
          </div>
          <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
            {lang === 'bn'
              ? `সর্বমোট ${totals.transactionsCount}টি এন্ট্রি`
              : `${totals.transactionsCount} total entries`}
          </p>
        </div>
      </div>

      {/* View Switch & Filter Bar */}
      <div className="bg-white/75 dark:bg-slate-900/75 backdrop-blur-xl rounded-2xl border border-white/80 dark:border-slate-800 p-3.5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1 border border-slate-200/70 dark:border-slate-700">
            <button
              type="button"
              onClick={() => setViewTab('parties')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                viewTab === 'parties'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {lang === 'bn' ? 'ব্যক্তি-ভিত্তিক হিসাব' : 'By Person'}
            </button>
            <button
              type="button"
              onClick={() => setViewTab('ledger')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                viewTab === 'ledger'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {lang === 'bn' ? 'সকল লেনদেনের খাতা' : 'Full Ledger'}
            </button>
          </div>

          {viewTab === 'parties' ? (
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', bn: 'সকল', en: 'All' },
                  { id: 'held', bn: 'হাতে জমা আছে', en: 'Held > 0' },
                  { id: 'settled', bn: 'হিসাব বরাবর (0)', en: 'Settled (0)' },
                  { id: 'overspent', bn: 'অতিরিক্ত খরচ', en: 'Over-spent' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    statusFilter === tab.id
                      ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {lang === 'bn' ? tab.bn : tab.en}
                </button>
              ))}
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={ledgerPartyFilter}
                onChange={(e) => setLedgerPartyFilter(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200"
              >
                <option value="all">{lang === 'bn' ? 'সকল ব্যক্তি' : 'All Parties'}</option>
                {parties.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>

              <select
                value={ledgerTypeFilter}
                onChange={(e) => setLedgerTypeFilter(e.target.value as 'all' | AmanatTransactionType)}
                className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200"
              >
                <option value="all">{lang === 'bn' ? 'সকল ধরন' : 'All Types'}</option>
                <option value="deposit">{lang === 'bn' ? 'জমা গ্রহণ (+)' : 'Deposit (+)'}</option>
                <option value="expense">{lang === 'bn' ? 'জমা থেকে খরচ (-)' : 'Expense (-)'}</option>
                <option value="collection">{lang === 'bn' ? 'খরচ কালেকশন (+)' : 'Collection (+)'}</option>
                <option value="settlement">{lang === 'bn' ? 'বাকি বুঝিয়ে দেওয়া (-)' : 'Settlement (-)'}</option>
              </select>
            </div>
          )}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={lang === 'bn' ? 'নাম, ভাউচার বা নোট দিয়ে খুঁজুন...' : 'Search name, voucher, or note...'}
            className="w-full pl-9 pr-3 py-1.5 rounded-xl text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-sky-500/40"
          />
        </div>
      </div>

      {/* Main Content */}
      {viewTab === 'parties' ? (
        filteredPartySummaries.length === 0 ? (
          <div className="bg-white/75 dark:bg-slate-900/75 backdrop-blur-xl rounded-2xl border border-slate-200 dark:border-slate-800 p-10 text-center">
            <Wallet className="w-10 h-10 mx-auto text-slate-300 dark:text-slate-600 mb-3" />
            <h3 className="text-base font-bold text-slate-800 dark:text-slate-200">
              {parties.length === 0
                ? lang === 'bn'
                  ? 'এখনো কোনো ব্যক্তির আমানত হিসাব নেই'
                  : 'No client Amanat accounts yet'
                : lang === 'bn'
                ? 'ফিল্টার অনুযায়ী কোনো হিসাব পাওয়া যায়নি'
                : 'No matching accounts found'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
              {lang === 'bn'
                ? 'কুয়েতে কেউ আপনার কাছে টাকা জমা রাখলে উপরের "নতুন জমা (+)" বাটনে ক্লিক করে তার নাম ও দিনার পরিমাণ লিখে হিসাব শুরু করুন।'
                : 'Click "New Deposit (+)" above to add a person and start tracking their held KWD funds.'}
            </p>
            {parties.length === 0 && (
              <button
                type="button"
                onClick={() => openEntryModal('deposit')}
                className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                <span>{lang === 'bn' ? 'প্রথম ব্যক্তির জমা এন্ট্রি করুন' : 'Add First Client Deposit'}</span>
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {filteredPartySummaries.map(({ party, summary }) => {
              const isExpanded = expandedPartyId === party.id;
              const isSettled = Math.abs(summary.heldBalance) <= 0.0005;
              const isOverspent = summary.heldBalance < -0.0005;

              return (
                <div
                  key={party.id}
                  className="bg-white/85 dark:bg-slate-900/85 backdrop-blur-xl rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs overflow-hidden flex flex-col"
                >
                  {/* Party Card Header */}
                  <div className="p-4 sm:p-5 space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white truncate">
                            {party.name}
                          </h3>
                          <span
                            className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
                              isSettled
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                                : isOverspent
                                ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300'
                                : 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-300'
                            }`}
                          >
                            {isSettled
                              ? lang === 'bn'
                                ? '✓ হিসাব বরাবর'
                                : '✓ Settled'
                              : isOverspent
                              ? lang === 'bn'
                                ? 'অতিরিক্ত খরচ (পাবেন)'
                                : 'Over-spent'
                              : lang === 'bn'
                              ? 'হাতে জমা আছে'
                              : 'Held Balance'}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-xs text-slate-500 dark:text-slate-400">
                          {party.phone && (
                            <span className="inline-flex items-center gap-1 font-mono">
                              <Phone className="w-3 h-3" />
                              {party.phone}
                            </span>
                          )}
                          {party.notes && <span className="truncate max-w-xs">{party.notes}</span>}
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditParty(party)}
                          title={lang === 'bn' ? 'তথ্য এডিট' : 'Edit Party'}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteConfirm({ kind: 'party', party })}
                          title={lang === 'bn' ? 'অ্যাকাউন্ট ডিলিট' : 'Delete Party'}
                          className="p-1.5 rounded-lg text-rose-500 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Prominent Current Held Balance */}
                    <div
                      className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 ${
                        isSettled
                          ? 'bg-emerald-50/70 dark:bg-emerald-950/25 border-emerald-200/80 dark:border-emerald-900/50'
                          : isOverspent
                          ? 'bg-rose-50/70 dark:bg-rose-950/25 border-rose-200/80 dark:border-rose-900/50'
                          : 'bg-indigo-50/70 dark:bg-indigo-950/25 border-indigo-200/80 dark:border-indigo-900/50'
                      }`}
                    >
                      <div>
                        <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block">
                          {isOverspent
                            ? lang === 'bn'
                              ? 'জমার চেয়ে অতিরিক্ত খরচ (তার কাছে পাওনা)'
                              : 'Over-spent (Receivable)'
                            : lang === 'bn'
                            ? 'বর্তমান হাতে অবশিষ্ট জমা'
                            : 'Current Held Balance'}
                        </span>
                        {summary.uncollectedExpenseTotal > 0.0005 && (
                          <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                            {lang === 'bn'
                              ? `কালেকশন বাকি খরচ: ${formatCurrency(summary.uncollectedExpenseTotal, 'KWD', lang, isPrivacyMode)}`
                              : `Uncollected expenses: ${formatCurrency(summary.uncollectedExpenseTotal, 'KWD', lang, isPrivacyMode)}`}
                          </span>
                        )}
                      </div>
                      <span
                        className={`text-xl sm:text-2xl font-black font-mono tabular-nums ${
                          isSettled
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : isOverspent
                            ? 'text-rose-700 dark:text-rose-400'
                            : 'text-indigo-700 dark:text-indigo-300'
                        }`}
                      >
                        {formatCurrency(summary.heldBalance, 'KWD', lang, isPrivacyMode)}
                      </span>
                    </div>

                    {/* 4-Metric Mini Grid */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                      <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
                        <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 block">
                          {lang === 'bn' ? 'মোট জমা (+)' : 'Deposited'}
                        </span>
                        <span className="font-mono tabular-nums text-xs font-bold text-emerald-700 dark:text-emerald-400">
                          +{summary.totalDeposited.toFixed(3)}
                        </span>
                      </div>
                      <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
                        <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 block">
                          {lang === 'bn' ? 'মোট খরচ (-)' : 'Spent'}
                        </span>
                        <span className="font-mono tabular-nums text-xs font-bold text-rose-700 dark:text-rose-400">
                          -{summary.totalSpent.toFixed(3)}
                        </span>
                      </div>
                      <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
                        <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 block">
                          {lang === 'bn' ? 'কালেকশন (+)' : 'Collected'}
                        </span>
                        <span className="font-mono tabular-nums text-xs font-bold text-sky-700 dark:text-sky-400">
                          +{summary.totalCollected.toFixed(3)}
                        </span>
                      </div>
                      <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
                        <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 block">
                          {lang === 'bn' ? 'বুঝিয়ে দেয়া (-)' : 'Handed Back'}
                        </span>
                        <span className="font-mono tabular-nums text-xs font-bold text-violet-700 dark:text-violet-400">
                          -{summary.totalSettled.toFixed(3)}
                        </span>
                      </div>
                    </div>

                    {/* Party Action Strip */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEntryModal('deposit', party.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800 text-[11px] font-bold cursor-pointer whitespace-nowrap"
                        >
                          <Plus className="w-3 h-3" />
                          <span>{lang === 'bn' ? 'জমা' : 'Deposit'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => openEntryModal('expense', party.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/50 dark:hover:bg-rose-900/60 text-rose-700 dark:text-rose-300 border border-rose-200/80 dark:border-rose-800 text-[11px] font-bold cursor-pointer whitespace-nowrap"
                        >
                          <MinusCircle className="w-3 h-3" />
                          <span>{lang === 'bn' ? 'খরচ' : 'Expense'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => openEntryModal('collection', party.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 dark:bg-sky-950/50 dark:hover:bg-sky-900/60 text-sky-700 dark:text-sky-300 border border-sky-200/80 dark:border-sky-800 text-[11px] font-bold cursor-pointer whitespace-nowrap"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>
                            {lang === 'bn' ? 'কালেকশন' : 'Collect'}
                            {summary.uncollectedExpenses.length > 0
                              ? ` (${summary.uncollectedExpenses.length})`
                              : ''}
                          </span>
                        </button>

                        {summary.heldBalance > 0.0005 && (
                          <button
                            type="button"
                            onClick={() => openEntryModal('settlement', party.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-violet-50 hover:bg-violet-100 dark:bg-violet-950/50 dark:hover:bg-violet-900/60 text-violet-700 dark:text-violet-300 border border-violet-200/80 dark:border-violet-800 text-[11px] font-bold cursor-pointer whitespace-nowrap"
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            <span>{lang === 'bn' ? 'বুঝিয়ে দিন' : 'Settle'}</span>
                          </button>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSlipPartyId(party.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:opacity-90 text-[11px] font-bold cursor-pointer whitespace-nowrap"
                        >
                          <ImageIcon className="w-3 h-3" />
                          <span>{lang === 'bn' ? 'স্লিপ ছবি' : 'Slip PNG'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            setExpandedPartyId(isExpanded ? null : party.id)
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                        >
                          <span>
                            {lang === 'bn'
                              ? `লেনদেন (${summary.transactions.length})`
                              : `Entries (${summary.transactions.length})`}
                          </span>
                          {isExpanded ? (
                            <ChevronUp className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Expanded Party Transaction List */}
                  {isExpanded && (
                    <div className="border-t border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 divide-y divide-slate-200/70 dark:divide-slate-800/80 max-h-80 overflow-y-auto">
                      {summary.transactions.length === 0 ? (
                        <p className="p-4 text-center text-xs text-slate-400">
                          {lang === 'bn' ? 'কোনো লেনদেন নেই' : 'No transactions yet'}
                        </p>
                      ) : (
                        summary.transactions.map((tx) => {
                          const badge = getTypeBadge(tx.type, tx.isCollected);
                          return (
                            <div
                              key={tx.id}
                              className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs hover:bg-white/70 dark:hover:bg-slate-900/60"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${badge.cls}`}>
                                    {badge.label}
                                  </span>
                                  <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                                    {formatDate(tx.date, lang)}
                                  </span>
                                  {tx.voucherNo && (
                                    <span className="text-[10px] font-mono text-slate-400">
                                      #{tx.voucherNo}
                                    </span>
                                  )}
                                </div>
                                {tx.note && (
                                  <p className="text-xs text-slate-700 dark:text-slate-300 mt-1 truncate">
                                    {tx.note}
                                  </p>
                                )}
                              </div>

                              <div className="flex items-center gap-2 shrink-0">
                                <span
                                  className={`font-mono tabular-nums text-xs font-extrabold ${badge.amountCls}`}
                                >
                                  {badge.sign}
                                  {formatCurrency(tx.amount, 'KWD', lang, isPrivacyMode)}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => openEditTx(tx)}
                                  className="p-1 rounded text-slate-400 hover:text-slate-800 dark:hover:text-white cursor-pointer"
                                  title={lang === 'bn' ? 'এডিট' : 'Edit'}
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeleteConfirm({ kind: 'tx', tx })}
                                  className="p-1 rounded text-slate-400 hover:text-rose-600 cursor-pointer"
                                  title={lang === 'bn' ? 'ডিলিট' : 'Delete'}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )
      ) : (
        /* Full Ledger Table View */
        <div className="bg-white/85 dark:bg-slate-900/85 backdrop-blur-xl rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold text-slate-600 dark:text-slate-400">
                  <th className="py-3 px-4">{lang === 'bn' ? 'তারিখ' : 'Date'}</th>
                  <th className="py-3 px-4">{lang === 'bn' ? 'ব্যক্তি' : 'Party'}</th>
                  <th className="py-3 px-4">{lang === 'bn' ? 'ধরন' : 'Type'}</th>
                  <th className="py-3 px-4">{lang === 'bn' ? 'বিবরণ ও ভাউচার' : 'Note & Voucher'}</th>
                  <th className="py-3 px-4 text-right">{lang === 'bn' ? 'পরিমাণ (KWD)' : 'Amount'}</th>
                  <th className="py-3 px-4 text-right">{lang === 'bn' ? 'অ্যাকশন' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {allTransactions.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-400">
                      {lang === 'bn' ? 'কোনো লেনদেন পাওয়া যায়নি' : 'No matching transactions'}
                    </td>
                  </tr>
                ) : (
                  allTransactions.map((tx) => {
                    const badge = getTypeBadge(tx.type, tx.isCollected);
                    return (
                      <tr
                        key={tx.id}
                        className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {formatDate(tx.date, lang)}
                        </td>
                        <td className="py-3 px-4 font-bold text-slate-900 dark:text-white whitespace-nowrap">
                          {tx.partyName}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${badge.cls}`}>
                            {badge.label}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-slate-600 dark:text-slate-300 max-w-xs truncate">
                          {tx.note || '-'}{' '}
                          {tx.voucherNo && (
                            <span className="text-[10px] font-mono text-slate-400 ml-1">
                              #{tx.voucherNo}
                            </span>
                          )}
                        </td>
                        <td
                          className={`py-3 px-4 text-right font-mono tabular-nums font-extrabold whitespace-nowrap ${badge.amountCls}`}
                        >
                          {badge.sign}
                          {formatCurrency(tx.amount, 'KWD', lang, isPrivacyMode)}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditTx(tx)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteConfirm({ kind: 'tx', tx })}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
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
            </table>
          </div>
        </div>
      )}

      {/* Entry Modal (Deposit / Expense / Collection / Settlement) */}
      {entryModalType && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 dark:bg-black/75 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                  {entryModalType === 'deposit'
                    ? lang === 'bn'
                      ? 'আমানত জমা গ্রহণ (+)'
                      : 'Receive Client Deposit (+)'
                    : entryModalType === 'expense'
                    ? lang === 'bn'
                      ? 'জমা টাকা থেকে খরচ (-)'
                      : 'Record Expense from Held Deposit (-)'
                    : entryModalType === 'collection'
                    ? lang === 'bn'
                      ? 'খরচ কালেকশন / তহবিল বরাবর (+)'
                      : 'Collect Expense & Replenish (+)'
                    : lang === 'bn'
                    ? 'বাকি টাকা বুঝিয়ে দিন (সেটেল -)'
                    : 'Hand Back Remaining Balance (-)'}
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {entryModalType === 'collection'
                    ? lang === 'bn'
                      ? 'কালেকশন করা খরচগুলো টিক দিলে স্বয়ংক্রিয়ভাবে মোট পরিমাণ বসে যাবে এবং তহবিলে যোগ হবে।'
                      : 'Tick collected expenses to auto-calculate and replenish the held balance.'
                    : entryModalType === 'settlement'
                    ? lang === 'bn'
                      ? 'অবশিষ্ট টাকা ফেরত দিলে ব্যক্তির ব্যালেন্স ০.০০০ KD হয়ে হিসাব বরাবর হবে।'
                      : 'Handing back the remaining balance brings the account to 0.000 KD.'
                    : lang === 'bn'
                    ? 'কুয়েত আমানত তহবিল (KWD)'
                    : 'Kuwait Amanat Fund (KWD)'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEntryModalType(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEntry} className="p-5 space-y-4">
              {entryModalType === 'deposit' && (
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={parties.length === 0}
                    onClick={() => setPartyMode('existing')}
                    className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold border transition-colors cursor-pointer disabled:opacity-40 ${
                      partyMode === 'existing'
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {lang === 'bn' ? 'আগে থেকেই তালিকাভুক্ত ব্যক্তি' : 'Existing Person'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPartyMode('new')}
                    className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                      partyMode === 'new'
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {lang === 'bn' ? '+ নতুন ব্যক্তি যোগ' : '+ New Person'}
                  </button>
                </div>
              )}

              {entryModalType === 'deposit' && partyMode === 'new' ? (
                <div className="space-y-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      {lang === 'bn' ? 'ব্যক্তির নাম *' : 'Person Name *'}
                    </label>
                    <input
                      type="text"
                      required
                      value={newPartyName}
                      onChange={(e) => setNewPartyName(e.target.value)}
                      placeholder={lang === 'bn' ? 'যেমন: মোমিন ভাই / সোহেল' : 'e.g. Momin Bhai'}
                      className="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                        {lang === 'bn' ? 'মোবাইল / WhatsApp' : 'Phone / WhatsApp'}
                      </label>
                      <input
                        type="text"
                        value={newPartyPhone}
                        onChange={(e) => setNewPartyPhone(e.target.value)}
                        placeholder="+965 ..."
                        className="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                        {lang === 'bn' ? 'সংক্ষিপ্ত পরিচয় / নোট' : 'Notes (Optional)'}
                      </label>
                      <input
                        type="text"
                        value={newPartyNotes}
                        onChange={(e) => setNewPartyNotes(e.target.value)}
                        placeholder={lang === 'bn' ? 'যেমন: কোম্পানির কলিগ' : 'Optional note'}
                        className="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {lang === 'bn' ? 'ব্যক্তি নির্বাচন করুন *' : 'Select Person *'}
                  </label>
                  <select
                    value={selectedPartyId}
                    onChange={(e) => handleChangeModalParty(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl text-xs font-semibold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  >
                    {parties.map((p) => {
                      const s = getAmanatPartySummary(p.id);
                      return (
                        <option key={p.id} value={p.id}>
                          {p.name} ({lang === 'bn' ? 'হাতে জমা:' : 'Held:'}{' '}
                          {s.heldBalance.toFixed(3)} KD)
                        </option>
                      );
                    })}
                  </select>
                </div>
              )}

              {/* Uncollected Expenses Picker for Collection Mode */}
              {entryModalType === 'collection' &&
                selectedPartySummaryForModal &&
                selectedPartySummaryForModal.uncollectedExpenses.length > 0 && (
                  <div className="p-3 rounded-xl bg-sky-50/70 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-sky-900 dark:text-sky-200">
                        {lang === 'bn'
                          ? 'যে খরচগুলো কালেকশন করে বরাবর করবেন:'
                          : 'Select uncollected expenses to replenish:'}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const all = selectedPartySummaryForModal.uncollectedExpenses;
                          if (selectedExpenseIds.length === all.length) {
                            setSelectedExpenseIds([]);
                            setTxAmount('');
                          } else {
                            setSelectedExpenseIds(all.map((x) => x.id));
                            setTxAmount(selectedPartySummaryForModal.uncollectedExpenseTotal.toFixed(3));
                          }
                        }}
                        className="text-[11px] font-bold text-sky-700 dark:text-sky-300 hover:underline cursor-pointer"
                      >
                        {selectedExpenseIds.length ===
                        selectedPartySummaryForModal.uncollectedExpenses.length
                          ? lang === 'bn'
                            ? 'সব বাদ দিন'
                            : 'Unselect all'
                          : lang === 'bn'
                          ? 'সব সিলেক্ট'
                          : 'Select all'}
                      </button>
                    </div>
                    <div className="max-h-36 overflow-y-auto space-y-1.5">
                      {selectedPartySummaryForModal.uncollectedExpenses.map((exp) => {
                        const checked = selectedExpenseIds.includes(exp.id);
                        return (
                          <label
                            key={exp.id}
                            className="flex items-center justify-between gap-2 p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 cursor-pointer text-xs"
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleExpenseCheckbox(exp)}
                                className="rounded accent-sky-600"
                              />
                              <span className="truncate text-slate-700 dark:text-slate-200">
                                {formatDate(exp.date, lang)} — {exp.note || '-'}
                              </span>
                            </span>
                            <span className="font-mono font-bold text-rose-700 dark:text-rose-400 shrink-0">
                              {exp.amount.toFixed(3)} KD
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {lang === 'bn' ? 'পরিমাণ (KWD) *' : 'Amount (KWD) *'}
                  </label>
                  <input
                    type="number"
                    step="0.001"
                    min="0.001"
                    required
                    value={txAmount}
                    onChange={(e) => setTxAmount(e.target.value)}
                    placeholder="0.000"
                    className="w-full px-3 py-2 rounded-xl text-sm font-mono font-bold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {lang === 'bn' ? 'তারিখ *' : 'Date *'}
                  </label>
                  <input
                    type="date"
                    required
                    value={txDate}
                    onChange={(e) => setTxDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    {lang === 'bn' ? 'ভাউচার নং' : 'Voucher #'}
                  </label>
                  <input
                    type="text"
                    value={txVoucher}
                    onChange={(e) => setTxVoucher(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl text-xs font-mono bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    {lang === 'bn' ? 'বিবরণ / নোট' : 'Note / Description'}
                  </label>
                  <input
                    type="text"
                    value={txNote}
                    onChange={(e) => setTxNote(e.target.value)}
                    placeholder={
                      entryModalType === 'expense'
                        ? lang === 'bn'
                          ? 'কোন জায়গায় / কী বাবদ খরচ হলো'
                          : 'Where / what was spent'
                        : lang === 'bn'
                        ? 'অতিরিক্ত তথ্য বা বিবরণ...'
                        : 'Optional details...'
                    }
                    className="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              {formError && (
                <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                  {formError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEntryModalType(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 cursor-pointer"
                >
                  {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:opacity-90 cursor-pointer"
                >
                  {lang === 'bn' ? 'সংরক্ষণ করুন' : 'Save Entry'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Party Modal */}
      {editingParty && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 dark:bg-black/75 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl w-full max-w-md">
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                {lang === 'bn' ? 'ব্যক্তির তথ্য এডিট করুন' : 'Edit Party Info'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingParty(null)}
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveEditParty} className="p-4 space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  {lang === 'bn' ? 'নাম *' : 'Name *'}
                </label>
                <input
                  type="text"
                  required
                  value={editPartyName}
                  onChange={(e) => setEditPartyName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  {lang === 'bn' ? 'মোবাইল নম্বর' : 'Phone'}
                </label>
                <input
                  type="text"
                  value={editPartyPhone}
                  onChange={(e) => setEditPartyPhone(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  {lang === 'bn' ? 'নোট' : 'Notes'}
                </label>
                <input
                  type="text"
                  value={editPartyNotes}
                  onChange={(e) => setEditPartyNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingParty(null)}
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 cursor-pointer"
                >
                  {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-600 text-white cursor-pointer"
                >
                  {lang === 'bn' ? 'আপডেট' : 'Update'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Transaction Modal */}
      {editingTx && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 dark:bg-black/75 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl w-full max-w-md">
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                {lang === 'bn' ? 'লেনদেন সংশোধন করুন' : 'Edit Transaction'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingTx(null)}
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveEditTx} className="p-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {lang === 'bn' ? 'পরিমাণ (KWD) *' : 'Amount (KWD) *'}
                  </label>
                  <input
                    type="number"
                    step="0.001"
                    min="0.001"
                    required
                    value={editTxAmount}
                    onChange={(e) => setEditTxAmount(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl text-xs font-mono font-bold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {lang === 'bn' ? 'তারিখ *' : 'Date *'}
                  </label>
                  <input
                    type="date"
                    required
                    value={editTxDate}
                    onChange={(e) => setEditTxDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  {lang === 'bn' ? 'ভাউচার #' : 'Voucher #'}
                </label>
                <input
                  type="text"
                  value={editTxVoucher}
                  onChange={(e) => setEditTxVoucher(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl text-xs font-mono bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  {lang === 'bn' ? 'নোট / বিবরণ' : 'Note'}
                </label>
                <input
                  type="text"
                  value={editTxNote}
                  onChange={(e) => setEditTxNote(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>
              {editingTx.type === 'expense' && (
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={editTxIsCollected}
                    onChange={(e) => setEditTxIsCollected(e.target.checked)}
                    className="rounded accent-sky-600"
                  />
                  <span>
                    {lang === 'bn'
                      ? 'এই খরচটি কালেকশন/সমন্বয় হয়ে গেছে চিহ্নিত করুন'
                      : 'Mark this expense as collected/replenished'}
                  </span>
                </label>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingTx(null)}
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 cursor-pointer"
                >
                  {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-600 text-white cursor-pointer"
                >
                  {lang === 'bn' ? 'সেভ করুন' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* In-App Delete Confirmation Modal */}
      {deleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 dark:bg-black/75 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl w-full max-w-sm p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  {deleteConfirm.kind === 'party'
                    ? lang === 'bn'
                      ? 'ব্যক্তি ও হিসাব মুছবেন?'
                      : 'Delete Party?'
                    : lang === 'bn'
                    ? 'লেনদেন মুছে ফেলবেন?'
                    : 'Delete Entry?'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {deleteConfirm.kind === 'party'
                    ? lang === 'bn'
                      ? `"${deleteConfirm.party.name}" এবং তার সকল আমানত/খরচের এন্ট্রি স্থায়ীভাবে মুছে যাবে।`
                      : `Delete "${deleteConfirm.party.name}" and all related transactions?`
                    : lang === 'bn'
                    ? `${deleteConfirm.tx.partyName} - ${deleteConfirm.tx.amount.toFixed(3)} KD এন্ট্রিটি মুছে ফেলতে চান?`
                    : `Remove ${deleteConfirm.tx.partyName} (${deleteConfirm.tx.amount.toFixed(3)} KD)?`}
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteConfirm(null)}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 cursor-pointer"
              >
                {lang === 'bn' ? 'না, থাক' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-3.5 py-2 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white cursor-pointer"
              >
                {lang === 'bn' ? 'হ্যাঁ, মুছে ফেলুন' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PNG Image Slip Preview & Copy Modal */}
      {slipPartyId && activeSlipParty && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 dark:bg-black/80 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden">
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 no-print">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-sky-600 text-white flex items-center justify-center shrink-0">
                  <Receipt className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                    {lang === 'bn'
                      ? `${activeSlipParty.party.name} — আমানত হিসাব স্লিপ (ছবি)`
                      : `${activeSlipParty.party.name} — Statement Image`}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {lang === 'bn'
                      ? 'কপি বাটনে চাপলে সরাসরি ছবি কপি হবে — WhatsApp-এ Paste করলেই ছবি যাবে'
                      : 'Copies as a PNG image for instant WhatsApp paste'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSlipPartyId(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto flex-1 bg-slate-100/80 dark:bg-slate-950/60 flex flex-col items-center">
              {slipImageDataUrl ? (
                <img
                  src={slipImageDataUrl}
                  alt={activeSlipParty.party.name}
                  className="w-full max-w-[560px] rounded-xl shadow-md border border-slate-200 dark:border-slate-800 bg-white"
                />
              ) : (
                <div className="py-16 text-xs text-slate-500">
                  {lang === 'bn' ? 'স্লিপ ছবি তৈরি হচ্ছে...' : 'Rendering slip image...'}
                </div>
              )}

              {slipCopyMsg && (
                <div
                  className={`mt-3 w-full max-w-[560px] px-3.5 py-2.5 rounded-xl border text-xs font-semibold ${
                    slipCopyWarn
                      ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200'
                      : 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                  }`}
                >
                  {slipCopyMsg}
                </div>
              )}
            </div>

            <div className="p-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-slate-900 no-print">
              <button
                type="button"
                onClick={handleCopySlipImage}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs cursor-pointer whitespace-nowrap"
              >
                {isSlipCopied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>
                  {isSlipCopied
                    ? lang === 'bn'
                      ? 'ছবি কপি হয়েছে!'
                      : 'Image Copied!'
                    : lang === 'bn'
                    ? 'ছবি কপি করুন (WhatsApp)'
                    : 'Copy Slip Image'}
                </span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownloadSlipPng}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>PNG</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold cursor-pointer whitespace-nowrap"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'প্রিন্ট' : 'Print'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSlipPartyId(null)}
                  className="px-3.5 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold cursor-pointer"
                >
                  {lang === 'bn' ? 'বন্ধ করুন' : 'Close'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
