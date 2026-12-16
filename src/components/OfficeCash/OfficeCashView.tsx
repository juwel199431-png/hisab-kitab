import React, { useState, useMemo, useEffect } from 'react';
import { useFinance } from '../../context/FinanceContext';
import {
  Banknote,
  Plus,
  Minus,
  Calendar,
  Download,
  Printer,
  MessageCircle,
  FileText,
  Search,
  Edit2,
  Trash2,
  X,
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Users,
  Receipt,
  Wallet,
  Copy,
  Check,
} from 'lucide-react';
import { OfficeCashEntry, OfficeCashLineItem } from '../../types/finance';
import { formatCurrency, formatDate, formatMonth } from '../../utils/formatters';
import { exportToCSV } from '../../utils/storage';
import { WhatsAppImageShareModal } from '../Common/WhatsAppImageShareModal';
import {
  VoucherData,
  drawDailyCashSlipCanvas,
  canvasToBlob,
  canvasToDataURL,
  copyBlobToClipboard,
  copyImagePromiseToClipboard,
  downloadBlobAsImage,
} from '../../utils/voucherImageGenerator';

type FilterMode = 'day' | 'month' | 'all';
type EntryFilterTab = 'all' | 'cash_in' | 'expense';

interface FormLineItem {
  id: string;
  label: string;
  amount: string;
}

const getTodayLocal = (): string => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const getCurrentMonthLocal = (): string => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

export const OfficeCashView: React.FC = () => {
  const {
    data,
    lang,
    t,
    isPrivacyMode,
    getNextVoucherNo,
    getOfficeCashSummary,
    addOfficeCashEntry,
    updateOfficeCashEntry,
    deleteOfficeCashEntry,
  } = useFinance();

  const todayKey = useMemo(() => getTodayLocal(), []);
  const currentMonthKey = useMemo(() => getCurrentMonthLocal(), []);

  // Period filter state (Defaults to Current Month with Running Cash Balance on every row)
  const [filterMode, setFilterMode] = useState<FilterMode>('month');
  const [selectedDate, setSelectedDate] = useState<string>(todayKey);
  const [selectedMonth, setSelectedMonth] = useState<string>(currentMonthKey);

  // Table & Party filter state
  const [entryTab, setEntryTab] = useState<EntryFilterTab>('all');
  const [selectedPartyFilter, setSelectedPartyFilter] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Modal states
  const [isOpeningModalOpen, setIsOpeningModalOpen] = useState(false);
  const [isCashInModalOpen, setIsCashInModalOpen] = useState(false);
  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
  const [isSlipOpen, setIsSlipOpen] = useState(false);
  const [isSlipCopied, setIsSlipCopied] = useState(false);
  const [slipImageBlob, setSlipImageBlob] = useState<Blob | null>(null);
  const [slipImageDataUrl, setSlipImageDataUrl] = useState<string | null>(null);
  const [slipCopyStatus, setSlipCopyStatus] = useState<string | null>(null);
  const [slipCopyIsWarning, setSlipCopyIsWarning] = useState(false);
  const [editingEntry, setEditingEntry] = useState<OfficeCashEntry | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<OfficeCashEntry | null>(null);
  const [shareVoucher, setShareVoucher] = useState<VoucherData | null>(null);

  // Opening Balance Form State
  const [openingDate, setOpeningDate] = useState<string>(todayKey);
  const [openingAmount, setOpeningAmount] = useState<string>('');
  const [openingNote, setOpeningNote] = useState<string>('');
  const [openingError, setOpeningError] = useState<string>('');

  // Cash-In Form State (Supports paper-style "কার বাবদ কত টাকা" breakdown)
  const [cashInDate, setCashInDate] = useState<string>(todayKey);
  const [cashInVoucher, setCashInVoucher] = useState<string>('');
  const [cashInNote, setCashInNote] = useState<string>('');
  const [cashInItems, setCashInItems] = useState<FormLineItem[]>([
    { id: 'row-1', label: '', amount: '' },
    { id: 'row-2', label: '', amount: '' },
  ]);
  const [cashInError, setCashInError] = useState<string>('');

  // Expense Form State
  const [expDate, setExpDate] = useState<string>(todayKey);
  const [expVoucher, setExpVoucher] = useState<string>('');
  const [expParty, setExpParty] = useState<string>('');
  const [expAmount, setExpAmount] = useState<string>('');
  const [expNote, setExpNote] = useState<string>('');
  const [expError, setExpError] = useState<string>('');

  const allEntries = data.officeCashEntries || [];

  // Available months (always includes current month)
  const availableMonths = useMemo(() => {
    const months = new Set<string>([currentMonthKey]);
    allEntries.forEach((e) => {
      if (e.date) months.add(e.date.slice(0, 7));
    });
    return Array.from(months).sort().reverse();
  }, [allEntries, currentMonthKey]);

  // Known parties / purposes for 1-tap datalist autocomplete
  const knownParties = useMemo(() => {
    const set = new Set<string>();
    allEntries.forEach((e) => {
      if (e.partyOrPurpose?.trim()) set.add(e.partyOrPurpose.trim());
      e.items?.forEach((item) => {
        if (item.label?.trim()) set.add(item.label.trim());
      });
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [allEntries]);

  // Period Summary (Opening -> Cash In -> Expense -> Closing)
  const activeFilterValue = filterMode === 'day' ? selectedDate : filterMode === 'month' ? selectedMonth : undefined;

  const periodSummary = useMemo(() => {
    return getOfficeCashSummary(filterMode, activeFilterValue);
  }, [getOfficeCashSummary, filterMode, activeFilterValue, allEntries]);

  // Overall live cash in hand across all time (used in modal live preview)
  const overallCashInHand = useMemo(() => {
    return getOfficeCashSummary('all').closingBalance;
  }, [getOfficeCashSummary, allEntries]);

  // Chronological entries inside selected period + running cash balance after each row
  const periodChronologicalRows = useMemo(() => {
    const inPeriod = allEntries
      .filter((entry) => {
        const d = (entry.date || '').slice(0, 10);
        if (filterMode === 'day') return d === selectedDate;
        if (filterMode === 'month') return d.slice(0, 7) === selectedMonth;
        return true;
      })
      .sort((a, b) => {
        const dateCmp = (a.date || '').localeCompare(b.date || '');
        if (dateCmp !== 0) return dateCmp;
        const rankA = a.type === 'opening' ? 0 : 1;
        const rankB = b.type === 'opening' ? 0 : 1;
        if (rankA !== rankB) return rankA - rankB;
        return (a.createdAt || '').localeCompare(b.createdAt || '');
      });

    let running = periodSummary.priorCarryForward;
    return inPeriod.map((entry) => {
      const amt = Number(entry.amount || 0);
      running = entry.type === 'expense' ? running - amt : running + amt;
      const cleanRunning = Math.abs(running) < 0.0005 ? 0 : running;
      return {
        entry,
        runningBalance: cleanRunning,
      };
    });
  }, [allEntries, filterMode, selectedDate, selectedMonth, periodSummary.priorCarryForward]);

  const hasOpeningInPeriod = useMemo(
    () => periodChronologicalRows.some((r) => r.entry.type === 'opening'),
    [periodChronologicalRows]
  );

  // Party / Purpose Breakdown for selected period (excludes opening cash entries)
  const partyBreakdown = useMemo(() => {
    const map = new Map<
      string,
      { name: string; cashIn: number; expense: number; net: number; count: number }
    >();

    const ensureParty = (rawName: string) => {
      const clean = rawName.trim() || (lang === 'bn' ? 'অফিস / সাধারণ ক্যাশ' : 'Office / General');
      const key = clean.toLowerCase();
      if (!map.has(key)) {
        map.set(key, { name: clean, cashIn: 0, expense: 0, net: 0, count: 0 });
      }
      return map.get(key)!;
    };

    periodChronologicalRows.forEach(({ entry }) => {
      if (entry.type === 'opening') return;

      if (entry.type === 'cash_in') {
        if (entry.items && entry.items.length > 0) {
          entry.items.forEach((item) => {
            const p = ensureParty(item.label);
            p.cashIn += Number(item.amount || 0);
            p.net = p.cashIn - p.expense;
            p.count += 1;
          });
        } else {
          const p = ensureParty(entry.partyOrPurpose || '');
          p.cashIn += Number(entry.amount || 0);
          p.net = p.cashIn - p.expense;
          p.count += 1;
        }
      } else {
        const p = ensureParty(entry.partyOrPurpose || '');
        p.expense += Number(entry.amount || 0);
        p.net = p.cashIn - p.expense;
        p.count += 1;
      }
    });

    return Array.from(map.values()).sort((a, b) => {
      const aHasIn = a.cashIn > 0;
      const bHasIn = b.cashIn > 0;
      if (aHasIn !== bHasIn) return aHasIn ? -1 : 1;
      if (aHasIn && bHasIn) return b.cashIn - a.cashIn;
      return b.expense - a.expense;
    });
  }, [periodChronologicalRows, lang]);

  const slipDepositItems = useMemo(
    () =>
      partyBreakdown
        .filter((p) => p.cashIn > 0)
        .sort((a, b) => b.cashIn - a.cashIn),
    [partyBreakdown]
  );

  const slipExpenseItems = useMemo(
    () =>
      partyBreakdown
        .filter((p) => p.expense > 0)
        .sort((a, b) => b.expense - a.expense),
    [partyBreakdown]
  );

  // Filtered ledger rows (respecting tab, party click filter, and search query)
  const displayedRows = useMemo(() => {
    const partyQ = selectedPartyFilter.trim().toLowerCase();
    const q = searchQuery.trim().toLowerCase();

    return periodChronologicalRows.filter(({ entry }) => {
      if (entryTab !== 'all' && entry.type !== entryTab) return false;

      if (partyQ) {
        const mainMatch = (entry.partyOrPurpose || (lang === 'bn' ? 'অফিস / সাধারণ ক্যাশ' : 'Office / General'))
          .toLowerCase()
          .includes(partyQ);
        const itemMatch = entry.items?.some((it) => it.label.toLowerCase().includes(partyQ));
        if (!mainMatch && !itemMatch) return false;
      }

      if (q) {
        const voucherMatch = entry.voucherNo?.toLowerCase().includes(q);
        const partyMatch = entry.partyOrPurpose?.toLowerCase().includes(q);
        const noteMatch = entry.note?.toLowerCase().includes(q);
        const itemMatch = entry.items?.some((it) => it.label.toLowerCase().includes(q));
        const amtMatch = String(entry.amount).includes(q);
        if (!voucherMatch && !partyMatch && !noteMatch && !itemMatch && !amtMatch) return false;
      }

      return true;
    });
  }, [periodChronologicalRows, entryTab, selectedPartyFilter, searchQuery, lang]);

  // Cash-In breakdown items inside period (for Handover Slip)
  const periodCashInEntries = useMemo(() => {
    return periodChronologicalRows.filter((r) => r.entry.type === 'cash_in').map((r) => r.entry);
  }, [periodChronologicalRows]);

  const periodExpenseEntries = useMemo(() => {
    return periodChronologicalRows.filter((r) => r.entry.type === 'expense').map((r) => r.entry);
  }, [periodChronologicalRows]);

  // Period display label
  const periodDisplayLabel = useMemo(() => {
    if (filterMode === 'day') return formatDate(selectedDate, lang);
    if (filterMode === 'month') return formatMonth(selectedMonth, lang);
    return lang === 'bn' ? 'সকল সময়ের হিসাব' : 'All Time';
  }, [filterMode, selectedDate, selectedMonth, lang]);

  // Helpers for Opening, Cash-In & Expense modals
  const openCreateOpeningModal = () => {
    setEditingEntry(null);
    setOpeningDate(filterMode === 'day' ? selectedDate : todayKey);
    setOpeningAmount('');
    setOpeningNote('');
    setOpeningError('');
    setIsOpeningModalOpen(true);
  };

  const openCreateCashInModal = () => {
    setEditingEntry(null);
    setCashInDate(filterMode === 'day' ? selectedDate : todayKey);
    setCashInVoucher(getNextVoucherNo());
    setCashInNote('');
    setCashInItems([
      { id: `r-${Date.now()}-1`, label: '', amount: '' },
      { id: `r-${Date.now()}-2`, label: '', amount: '' },
    ]);
    setCashInError('');
    setIsCashInModalOpen(true);
  };

  const openCreateExpenseModal = () => {
    setEditingEntry(null);
    setExpDate(filterMode === 'day' ? selectedDate : todayKey);
    setExpVoucher(getNextVoucherNo());
    setExpParty(selectedPartyFilter || '');
    setExpAmount('');
    setExpNote('');
    setExpError('');
    setIsExpenseModalOpen(true);
  };

  const openEditModal = (entry: OfficeCashEntry) => {
    setEditingEntry(entry);
    if (entry.type === 'opening') {
      setOpeningDate(entry.date);
      setOpeningAmount(String(entry.amount));
      setOpeningNote(entry.note || '');
      setOpeningError('');
      setIsOpeningModalOpen(true);
    } else if (entry.type === 'cash_in') {
      setCashInDate(entry.date);
      setCashInVoucher(entry.voucherNo || '');
      setCashInNote(entry.note || '');
      if (entry.items && entry.items.length > 0) {
        setCashInItems(
          entry.items.map((it) => ({
            id: it.id,
            label: it.label,
            amount: String(it.amount),
          }))
        );
      } else {
        setCashInItems([
          {
            id: `r-${Date.now()}`,
            label: entry.partyOrPurpose || (lang === 'bn' ? 'অ্যাকাউন্টস ক্যাশ' : 'Accounts Cash'),
            amount: String(entry.amount),
          },
        ]);
      }
      setCashInError('');
      setIsCashInModalOpen(true);
    } else {
      setExpDate(entry.date);
      setExpVoucher(entry.voucherNo || '');
      setExpParty(entry.partyOrPurpose || '');
      setExpAmount(String(entry.amount));
      setExpNote(entry.note || '');
      setExpError('');
      setIsExpenseModalOpen(true);
    }
  };

  const addCashInRow = () => {
    setCashInItems((prev) => [
      ...prev,
      { id: `r-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`, label: '', amount: '' },
    ]);
  };

  const updateCashInRow = (id: string, field: 'label' | 'amount', value: string) => {
    setCashInItems((prev) => prev.map((r) => (r.id === id ? { ...r, [field]: value } : r)));
  };

  const removeCashInRow = (id: string) => {
    setCashInItems((prev) => (prev.length > 1 ? prev.filter((r) => r.id !== id) : prev));
  };

  const cashInDraftTotal = useMemo(() => {
    return cashInItems.reduce((sum, r) => {
      const n = parseFloat(r.amount);
      return sum + (!isNaN(n) && n > 0 ? n : 0);
    }, 0);
  }, [cashInItems]);

  const handleSaveCashIn = (e: React.FormEvent) => {
    e.preventDefault();
    setCashInError('');

    const validItems: OfficeCashLineItem[] = [];
    for (const row of cashInItems) {
      const amt = parseFloat(row.amount);
      const hasText = row.label.trim().length > 0;
      const hasAmt = !isNaN(amt) && amt > 0;

      if (hasText && !hasAmt) {
        setCashInError(
          lang === 'bn'
            ? `"${row.label.trim()}" এর টাকার পরিমাণ লিখুন`
            : `Please enter amount for "${row.label.trim()}"`
        );
        return;
      }
      if (hasAmt) {
        validItems.push({
          id: row.id,
          label: row.label.trim() || (lang === 'bn' ? 'অ্যাকাউন্টস ক্যাশ' : 'Accounts Cash'),
          amount: amt,
        });
      }
    }

    if (validItems.length === 0) {
      setCashInError(
        lang === 'bn'
          ? 'কমপক্ষে একটি লাইনে কার বাবদ ও টাকার পরিমাণ লিখুন'
          : 'Add at least one purpose and valid KWD amount'
      );
      return;
    }

    const total = validItems.reduce((s, it) => s + it.amount, 0);
    const summaryParty = validItems.map((it) => it.label).join(', ');

    if (editingEntry && editingEntry.type === 'cash_in') {
      updateOfficeCashEntry(editingEntry.id, {
        date: cashInDate,
        amount: total,
        voucherNo: cashInVoucher.trim() || undefined,
        partyOrPurpose: summaryParty,
        items: validItems,
        note: cashInNote.trim() || undefined,
      });
    } else {
      addOfficeCashEntry({
        type: 'cash_in',
        date: cashInDate,
        amount: total,
        voucherNo: cashInVoucher.trim() || undefined,
        partyOrPurpose: summaryParty,
        items: validItems,
        note: cashInNote.trim() || undefined,
      });
    }

    setIsCashInModalOpen(false);
    setEditingEntry(null);
  };

  const handleSaveExpense = (e: React.FormEvent) => {
    e.preventDefault();
    setExpError('');

    const parsed = parseFloat(expAmount);
    if (!expParty.trim()) {
      setExpError(lang === 'bn' ? 'কার বা কোন বাবদে খরচ হয়েছে তা লিখুন' : 'Please enter party or purpose');
      return;
    }
    if (isNaN(parsed) || parsed <= 0) {
      setExpError(lang === 'bn' ? 'সঠিক পরিমাণ (০ এর বেশি) লিখুন' : 'Please enter a valid amount > 0');
      return;
    }

    if (editingEntry && editingEntry.type === 'expense') {
      updateOfficeCashEntry(editingEntry.id, {
        date: expDate,
        amount: parsed,
        voucherNo: expVoucher.trim() || undefined,
        partyOrPurpose: expParty.trim(),
        note: expNote.trim() || undefined,
      });
    } else {
      addOfficeCashEntry({
        type: 'expense',
        date: expDate,
        amount: parsed,
        voucherNo: expVoucher.trim() || undefined,
        partyOrPurpose: expParty.trim(),
        note: expNote.trim() || undefined,
      });
    }

    setIsExpenseModalOpen(false);
    setEditingEntry(null);
  };

  const handleSaveOpening = (e: React.FormEvent) => {
    e.preventDefault();
    setOpeningError('');

    const parsed = parseFloat(openingAmount);
    if (isNaN(parsed) || parsed <= 0) {
      setOpeningError(lang === 'bn' ? 'সঠিক পরিমাণ (০ এর বেশি) লিখুন' : 'Please enter a valid amount > 0');
      return;
    }

    const defaultLabel = lang === 'bn' ? 'প্রারম্ভিক জের (Opening Cash)' : 'Opening Cash Balance';

    if (editingEntry && editingEntry.type === 'opening') {
      updateOfficeCashEntry(editingEntry.id, {
        date: openingDate,
        amount: parsed,
        partyOrPurpose: defaultLabel,
        note: openingNote.trim() || undefined,
      });
    } else {
      addOfficeCashEntry({
        type: 'opening',
        date: openingDate,
        amount: parsed,
        partyOrPurpose: defaultLabel,
        note: openingNote.trim() || undefined,
      });
    }

    setIsOpeningModalOpen(false);
    setEditingEntry(null);
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    deleteOfficeCashEntry(deleteTarget.id);
    setDeleteTarget(null);
  };

  const buildSlipImageData = () => ({
    lang,
    periodLabel: periodDisplayLabel,
    printedDate: new Date().toLocaleDateString('en-GB'),
    showOpening: filterMode !== 'all',
    openingBalance: periodSummary.openingBalance,
    totalCashIn: periodSummary.totalCashIn,
    totalExpense: periodSummary.totalExpense,
    closingBalance: periodSummary.closingBalance,
    deposits: slipDepositItems.map((p) => ({ name: p.name, amount: p.cashIn })),
    expenses: slipExpenseItems.map((p) => ({ name: p.name, amount: p.expense })),
  });

  // Pre-render the Daily Cash Handover Slip PNG image & Blob as soon as the Slip modal opens
  useEffect(() => {
    if (!isSlipOpen) {
      setSlipImageBlob(null);
      setSlipImageDataUrl(null);
      setIsSlipCopied(false);
      setSlipCopyStatus(null);
      setSlipCopyIsWarning(false);
      return;
    }

    let cancelled = false;
    const renderCanvasToState = async () => {
      try {
        const canvas = drawDailyCashSlipCanvas(buildSlipImageData());
        const dataUrl = canvasToDataURL(canvas);
        if (!cancelled) {
          setSlipImageDataUrl(dataUrl);
        }
        const blob = await canvasToBlob(canvas);
        if (!cancelled) {
          setSlipImageBlob(blob);
        }
      } catch (err) {
        console.error('Failed to render slip image:', err);
      }
    };

    const renderSlip = async () => {
      // Render immediately so preview & copy button work right away
      await renderCanvasToState();
      // Then refresh once web fonts settle so Bengali typography is sharpest
      try {
        if (document.fonts && document.fonts.ready) {
          await Promise.race([
            document.fonts.ready,
            new Promise((resolve) => setTimeout(resolve, 600)),
          ]);
          if (!cancelled) {
            await renderCanvasToState();
          }
        }
      } catch {
        // Ignore font wait failure
      }
    };

    renderSlip();
    return () => {
      cancelled = true;
    };
  }, [
    isSlipOpen,
    lang,
    filterMode,
    periodDisplayLabel,
    periodSummary.openingBalance,
    periodSummary.totalCashIn,
    periodSummary.totalExpense,
    periodSummary.closingBalance,
    slipDepositItems,
    slipExpenseItems,
  ]);

  const slipPngFileName = `daily-cash-slip-${(activeFilterValue || 'all').replace(/[^a-zA-Z0-9_-]/g, '')}.png`;

  const handleCopySlipImage = async () => {
    let copied = false;
    let resolvedBlob = slipImageBlob;

    if (slipImageBlob) {
      copied = await copyBlobToClipboard(slipImageBlob);
    } else {
      const generatePromise = (async () => {
        const canvas = drawDailyCashSlipCanvas(buildSlipImageData());
        const dataUrl = canvasToDataURL(canvas);
        setSlipImageDataUrl(dataUrl);
        const b = await canvasToBlob(canvas);
        setSlipImageBlob(b);
        resolvedBlob = b;
        return b;
      })();
      copied = await copyImagePromiseToClipboard(generatePromise);
      if (!resolvedBlob) {
        try {
          resolvedBlob = await generatePromise;
        } catch {
          // handled below
        }
      }
    }

    if (copied) {
      setIsSlipCopied(true);
      setSlipCopyIsWarning(false);
      setSlipCopyStatus(
        lang === 'bn'
          ? '✓ স্লিপের ছবি কপি হয়েছে! এখন WhatsApp-এ গিয়ে Paste (Ctrl+V) করুন।'
          : '✓ Slip image copied! Paste (Ctrl+V) into WhatsApp chat.'
      );
      setTimeout(() => setIsSlipCopied(false), 3000);
    } else if (resolvedBlob) {
      downloadBlobAsImage(resolvedBlob, slipPngFileName);
      setSlipCopyIsWarning(true);
      setSlipCopyStatus(
        lang === 'bn'
          ? 'ব্রাউজার বাটন থেকে ক্লিপবোর্ড ব্লক থাকায় ছবিটি ডাউনলোড হয়েছে — উপরের ছবির উপর Right-Click করে "Copy Image" দিন, অথবা ডাউনলোড করা ছবি পাঠান।'
          : 'Browser blocked direct button copy; PNG downloaded. You can also right-click the slip image above and click "Copy image".'
      );
    } else {
      setSlipCopyIsWarning(true);
      setSlipCopyStatus(
        lang === 'bn' ? 'স্লিপের ছবি তৈরি করা যায়নি।' : 'Failed to generate slip image.'
      );
    }
  };

  const handleDownloadSlipImage = async () => {
    let blob = slipImageBlob;
    if (!blob) {
      const canvas = drawDailyCashSlipCanvas(buildSlipImageData());
      blob = await canvasToBlob(canvas);
      setSlipImageBlob(blob);
      setSlipImageDataUrl(canvasToDataURL(canvas));
    }
    downloadBlobAsImage(blob, slipPngFileName);
    setSlipCopyIsWarning(false);
    setSlipCopyStatus(lang === 'bn' ? '✓ স্লিপের ছবি ডাউনলোড হয়েছে!' : '✓ Slip PNG downloaded!');
  };

  const handleSendWhatsAppSummary = () => {
    setIsSlipOpen(true);
  };

  const handleExportCSV = () => {
    const headers = [
      lang === 'bn' ? 'তারিখ' : 'Date',
      lang === 'bn' ? 'স্লিপ / ভাউচার #' : 'Slip / Voucher #',
      lang === 'bn' ? 'ধরণ' : 'Type',
      lang === 'bn' ? 'কার বাবদ / খাত' : 'Party / Breakdown',
      lang === 'bn' ? 'বিবরণ' : 'Note',
      lang === 'bn' ? 'ক্যাশ গ্রহণ (+ KWD)' : 'Cash In (+ KWD)',
      lang === 'bn' ? 'ক্যাশ খরচ (- KWD)' : 'Expense (- KWD)',
      lang === 'bn' ? 'হাতে ব্যালেন্স (KWD)' : 'Running Balance (KWD)',
    ];

    const rows: (string | number)[][] = [];

    if (filterMode !== 'all' && periodSummary.priorCarryForward !== 0) {
      rows.push([
        activeFilterValue || '',
        '',
        'CARRY FORWARD',
        lang === 'bn' ? 'পূর্বের হিসাব থেকে আগত ব্যালেন্স' : 'Balance Brought Forward',
        '',
        '',
        '',
        periodSummary.priorCarryForward.toFixed(3),
      ]);
    }

    displayedRows.forEach(({ entry, runningBalance }) => {
      const breakdown =
        entry.type === 'opening'
          ? `${lang === 'bn' ? 'প্রারম্ভিক জের (Opening Cash)' : 'Opening Cash Balance'}: +${entry.amount.toFixed(3)} KD`
          : entry.type === 'cash_in' && entry.items && entry.items.length > 0
          ? entry.items.map((it) => `${it.label}: ${it.amount.toFixed(3)}`).join(' | ')
          : entry.partyOrPurpose || '';
      rows.push([
        entry.date,
        entry.voucherNo || '',
        entry.type === 'opening'
          ? 'Opening Balance'
          : entry.type === 'cash_in'
          ? 'Cash In (+)'
          : 'Expense (-)',
        breakdown,
        entry.note || '',
        entry.type === 'cash_in' ? entry.amount.toFixed(3) : '0.000',
        entry.type === 'expense' ? entry.amount.toFixed(3) : '0.000',
        runningBalance.toFixed(3),
      ]);
    });

    rows.push([
      'SUMMARY',
      '',
      periodDisplayLabel,
      `Opening: ${periodSummary.openingBalance.toFixed(3)} KD`,
      '',
      periodSummary.totalCashIn.toFixed(3),
      periodSummary.totalExpense.toFixed(3),
      periodSummary.closingBalance.toFixed(3),
    ]);

    exportToCSV(`Office-Daily-Cash-${activeFilterValue || 'all'}`, [headers, ...rows]);
  };

  const handlePrint = () => {
    window.print();
  };

  const formatAmt = (val: number) => (isPrivacyMode ? '••••• KD' : formatCurrency(val, 'KWD', lang));

  const parsedExpNum = parseFloat(expAmount);
  const validExpPreview = !isNaN(parsedExpNum) && parsedExpNum > 0 ? parsedExpNum : 0;

  const parsedOpeningNum = parseFloat(openingAmount);
  const validOpeningPreview = !isNaN(parsedOpeningNum) && parsedOpeningNum > 0 ? parsedOpeningNum : 0;

  return (
    <div className="space-y-6">
      {/* Official Print Header (Print / PDF only) */}
      <div className="hidden print:block p-6 border-b-2 border-slate-900 mb-6 bg-white text-slate-900">
        <div className="flex justify-between items-start">
          <div>
            <h1 className="text-2xl font-bold uppercase tracking-wider">
              {lang === 'bn' ? 'অফিস ডেইলি ক্যাশ হ্যান্ডওভার বিবরণী' : 'Office Daily Cash Handover Statement'}
            </h1>
            <p className="text-xs text-slate-600 font-semibold mt-1">
              {lang === 'bn' ? 'অ্যাকাউন্টস থেকে প্রাপ্ত ক্যাশ, বাবদ বিভাজন ও খরচ খতিয়ান' : 'Daily Opening, Accounts Cash In & Expenses'} —{' '}
              {periodDisplayLabel}
            </p>
          </div>
          <div className="text-right text-xs text-slate-700 font-mono">
            <p className="font-bold">CURRENCY: KWD</p>
            <p>Printed: {new Date().toLocaleDateString('en-GB')}</p>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-3 mt-5 p-3.5 bg-slate-50 border border-slate-300 rounded-lg text-center">
          <div className="border-r border-slate-300">
            <p className="text-[11px] text-slate-500 font-bold">Opening (পূর্বের জের)</p>
            <p className="text-sm font-bold font-mono mt-1">{periodSummary.openingBalance.toFixed(3)} KD</p>
          </div>
          <div className="border-r border-slate-300">
            <p className="text-[11px] text-slate-500 font-bold">Cash In (+)</p>
            <p className="text-sm font-bold font-mono mt-1 text-emerald-800">+{periodSummary.totalCashIn.toFixed(3)} KD</p>
          </div>
          <div className="border-r border-slate-300">
            <p className="text-[11px] text-slate-500 font-bold">Expense (-)</p>
            <p className="text-sm font-bold font-mono mt-1 text-rose-800">-{periodSummary.totalExpense.toFixed(3)} KD</p>
          </div>
          <div>
            <p className="text-[11px] text-slate-500 font-bold">Closing Cash</p>
            <p className="text-sm font-bold font-mono mt-1 text-slate-900">{periodSummary.closingBalance.toFixed(3)} KD</p>
          </div>
        </div>
      </div>

      {/* 1. Unified Single-Elevation Header, Toolbar & 4-Column Metric Strip */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden no-print transition-colors">
        {/* Top Header Row: Title + Period Mode Switcher */}
        <div className="px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200/80 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Banknote className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white tracking-tight truncate">
                {lang === 'bn' ? 'অফিস ডেইলি ক্যাশ' : 'Office Daily Cash'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                {lang === 'bn'
                  ? 'পূর্বের জের, অ্যাকাউন্টস থেকে কার বাবদ কত ক্যাশ গ্রহণ এবং খরচের সহজ হিসাব'
                  : 'Track daily opening cash, accounts cash handovers by party, and cash expenses'}
              </p>
            </div>
          </div>

          {/* Clean Period Selector: Date | Month | All */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="inline-flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-xl border border-slate-200/80 dark:border-slate-700 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setFilterMode('day')}
                className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  filterMode === 'day'
                    ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {lang === 'bn' ? 'তারিখ' : 'Daily'}
              </button>
              <button
                type="button"
                onClick={() => setFilterMode('month')}
                className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  filterMode === 'month'
                    ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {lang === 'bn' ? 'মাসিক' : 'Monthly'}
              </button>
              <button
                type="button"
                onClick={() => setFilterMode('all')}
                className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  filterMode === 'all'
                    ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {lang === 'bn' ? 'সব' : 'All'}
              </button>
            </div>

            {filterMode === 'day' && (
              <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800 px-3 h-9 rounded-xl border border-slate-200 dark:border-slate-700">
                <Calendar className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  aria-label={lang === 'bn' ? 'তারিখ নির্বাচন করুন' : 'Select Date'}
                  className="bg-transparent font-mono font-semibold text-xs text-slate-800 dark:text-slate-100 focus:outline-hidden cursor-pointer"
                />
              </div>
            )}

            {filterMode === 'month' && (
              <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800 px-3 h-9 rounded-xl border border-slate-200 dark:border-slate-700">
                <Calendar className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <select
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  aria-label={lang === 'bn' ? 'মাস নির্বাচন করুন' : 'Select Month'}
                  className="bg-transparent font-semibold text-xs text-slate-800 dark:text-slate-100 focus:outline-hidden cursor-pointer"
                >
                  {availableMonths.map((m) => (
                    <option key={m} value={m} className="dark:bg-slate-900">
                      {formatMonth(m, lang)}
                      {m === currentMonthKey ? (lang === 'bn' ? ' (চলতি মাস)' : ' (Current)') : ''}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </div>

        {/* Organized Action Toolbar Strip */}
        <div className="px-5 py-3 bg-slate-50/60 dark:bg-slate-900/60 border-b border-slate-100 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Left: Slip, WhatsApp, Print, CSV */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setIsSlipOpen(true)}
              className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <FileText className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
              <span>{lang === 'bn' ? 'ডেইলি স্লিপ' : 'Handover Slip'}</span>
            </button>

            <button
              type="button"
              onClick={handleSendWhatsAppSummary}
              className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-white dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
              title={lang === 'bn' ? 'হোয়াটসঅ্যাপে রিপোর্ট পাঠান' : 'Share to WhatsApp'}
            >
              <MessageCircle className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>{lang === 'bn' ? 'হোয়াটসঅ্যাপ' : 'WhatsApp'}</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Printer className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
              <span>{lang === 'bn' ? 'প্রিন্ট / PDF' : 'Print / PDF'}</span>
            </button>

            <button
              type="button"
              onClick={handleExportCSV}
              className="inline-flex items-center justify-center gap-1.5 h-9 px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
              <span>CSV</span>
            </button>
          </div>

          {/* Right: 2 Primary Actions */}
          <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={openCreateCashInModal}
              className="inline-flex items-center justify-center gap-1.5 h-9 px-4 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors shadow-2xs cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>{lang === 'bn' ? 'ক্যাশ গ্রহণ (+)' : 'Cash In (+)'}</span>
            </button>

            <button
              type="button"
              onClick={openCreateExpenseModal}
              className="inline-flex items-center justify-center gap-1.5 h-9 px-4 text-xs font-bold text-white bg-slate-900 dark:bg-indigo-600 hover:bg-slate-800 dark:hover:bg-indigo-700 rounded-lg transition-colors shadow-2xs cursor-pointer whitespace-nowrap shrink-0"
            >
              <Minus className="w-4 h-4 shrink-0" />
              <span>{lang === 'bn' ? 'ক্যাশ খরচ (-)' : 'Expense (-)'}</span>
            </button>
          </div>
        </div>

        {/* 4-Column Clean Metric Strip (No Nested Cards) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200/80 dark:divide-slate-800">
          {/* Col 1: Opening Cash Balance */}
          <div className="p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {filterMode === 'day'
                  ? lang === 'bn' ? 'পূর্বের / প্রারম্ভিক জের' : 'Opening Cash'
                  : filterMode === 'month'
                  ? lang === 'bn' ? 'পূর্বের / প্রারম্ভিক জের' : 'Opening Cash'
                  : lang === 'bn' ? 'প্রারম্ভিক জের' : 'Initial Balance'}
              </span>
              <button
                type="button"
                onClick={openCreateOpeningModal}
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-bold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/70 border border-indigo-200/80 dark:border-indigo-800/60 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                title={lang === 'bn' ? 'শুরুতে হাতে থাকা ক্যাশ (Opening Balance) যোগ করুন' : 'Enter Opening Balance'}
              >
                <Plus className="w-3 h-3" />
                <span>{lang === 'bn' ? 'জের এন্ট্রি' : 'Opening'}</span>
              </button>
            </div>
            <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-2">
              {formatAmt(periodSummary.openingBalance)}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {filterMode === 'all'
                ? lang === 'bn' ? 'শুরুতে হাতে থাকা প্রারম্ভিক ক্যাশ' : 'Recorded starting cash balance'
                : lang === 'bn'
                ? `${periodDisplayLabel} · আগের হিসাব থেকে আগত`
                : `${periodDisplayLabel} · Carried forward`}
            </p>
          </div>

          {/* Col 2: Cash Received from Accounts (+) */}
          <div className="p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                {lang === 'bn' ? 'অ্যাকাউন্টস ক্যাশ গ্রহণ (+)' : 'Cash Received (+)'}
              </span>
              <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                {periodSummary.cashInCount} {lang === 'bn' ? 'স্লিপ' : 'slips'}
              </span>
            </div>
            <p className="text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-2">
              {isPrivacyMode ? '••••• KD' : `+${periodSummary.totalCashIn.toFixed(3)} KD`}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {lang === 'bn' ? 'অ্যাকাউন্টস থেকে বুঝে পাওয়া নগদ' : 'Handed over by Accounts'}
            </p>
          </div>

          {/* Col 3: Expenses Paid from Cash (-) */}
          <div className="p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-rose-700 dark:text-rose-400">
                {lang === 'bn' ? 'ক্যাশ থেকে খরচ (-)' : 'Cash Expenses (-)'}
              </span>
              <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                {periodSummary.expenseCount} {lang === 'bn' ? 'ভাউচার' : 'vouchers'}
              </span>
            </div>
            <p className="text-2xl font-bold font-mono tabular-nums text-rose-700 dark:text-rose-400 mt-2">
              {isPrivacyMode ? '••••• KD' : `-${periodSummary.totalExpense.toFixed(3)} KD`}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {lang === 'bn' ? 'হাতের ক্যাশ থেকে পরিশোধিত খরচ' : 'Spent directly from cash in hand'}
            </p>
          </div>

          {/* Col 4: Closing Cash in Hand (Focal Anchor) */}
          <div className="p-5 bg-slate-50/80 dark:bg-slate-800/40">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-900 dark:text-white">
                {lang === 'bn' ? 'হাতে অবশিষ্ট ক্যাশ (Closing)' : 'Closing Cash in Hand'}
              </span>
              <span
                className={`text-[11px] font-mono font-bold ${
                  periodSummary.closingBalance >= 0
                    ? 'text-indigo-700 dark:text-indigo-400'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                {periodSummary.closingBalance >= 0
                  ? lang === 'bn' ? 'হাতে জমা' : 'IN HAND'
                  : lang === 'bn' ? 'ঘাটতি' : 'DEFICIT'}
              </span>
            </div>
            <p
              className={`text-2xl sm:text-3xl font-extrabold font-mono tabular-nums mt-2 tracking-tight ${
                periodSummary.closingBalance >= 0
                  ? 'text-indigo-700 dark:text-indigo-400'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {formatAmt(periodSummary.closingBalance)}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {lang === 'bn' ? 'পূর্বের জের + গ্রহণ − খরচ' : 'Opening + Cash In − Expenses'}
            </p>
          </div>
        </div>
      </div>

      {/* 2. Clean 1:3 Asymmetric Split: Party Breakdown & Chronological Cashbook */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Left: Party / Purpose Breakdown (Click to filter ledger) */}
        <div className="lg:col-span-1 no-print">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
            <div className="px-4 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                  {lang === 'bn' ? 'কার বাবদ কত হিসাব' : 'By Party / Purpose'}
                </h3>
              </div>
              {selectedPartyFilter && (
                <button
                  type="button"
                  onClick={() => setSelectedPartyFilter('')}
                  className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                >
                  {lang === 'bn' ? 'সব দেখুন' : 'Reset'}
                </button>
              )}
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {partyBreakdown.length === 0 ? (
                <p className="p-5 text-xs text-center text-slate-400 dark:text-slate-500">
                  {lang === 'bn'
                    ? 'এই সময়ে কোনো বাবদ বা ব্যক্তির হিসাব নেই'
                    : 'No party breakdown in this period'}
                </p>
              ) : (
                partyBreakdown.map((item) => {
                  const isSelected = selectedPartyFilter.toLowerCase() === item.name.toLowerCase();
                  return (
                    <button
                      key={item.name}
                      type="button"
                      onClick={() =>
                        setSelectedPartyFilter((prev) =>
                          prev.toLowerCase() === item.name.toLowerCase() ? '' : item.name
                        )
                      }
                      className={`w-full text-left px-4 py-3 transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-indigo-50/80 dark:bg-indigo-950/40'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span
                          className={`text-xs font-bold truncate ${
                            isSelected
                              ? 'text-indigo-700 dark:text-indigo-300'
                              : 'text-slate-800 dark:text-slate-200'
                          }`}
                        >
                          {item.name}
                        </span>
                        <span
                          className={`text-xs font-mono tabular-nums font-bold shrink-0 ${
                            item.net >= 0
                              ? 'text-slate-900 dark:text-white'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {isPrivacyMode ? '•••' : `${item.net.toFixed(3)} KD`}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 mt-1 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {item.cashIn > 0 && (
                          <span className="text-emerald-700 dark:text-emerald-400">
                            +{item.cashIn.toFixed(3)}
                          </span>
                        )}
                        {item.cashIn > 0 && item.expense > 0 && <span aria-hidden="true">·</span>}
                        {item.expense > 0 && (
                          <span className="text-rose-700 dark:text-rose-400">
                            -{item.expense.toFixed(3)}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Right: Clean Chronological Cashbook Ledger */}
        <div className="lg:col-span-3 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden print-shadow-none">
          {/* Table Filter Bar */}
          <div className="px-4 py-3.5 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print">
            <div className="flex items-center gap-2 text-xs">
              <span className="font-bold text-slate-900 dark:text-white">
                {lang === 'bn' ? 'দৈনিক ক্যাশ খতিয়ান' : 'Cash Handover & Expense Ledger'}
              </span>
              <span className="text-slate-400" aria-hidden="true">·</span>
              <span className="text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                {displayedRows.length} {lang === 'bn' ? 'টি এন্ট্রি' : 'entries'}
              </span>
              {selectedPartyFilter && (
                <>
                  <span className="text-slate-400" aria-hidden="true">·</span>
                  <span className="font-semibold text-indigo-600 dark:text-indigo-400 truncate max-w-[140px]">
                    {selectedPartyFilter}
                  </span>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg border border-slate-200/80 dark:border-slate-700 text-[11px] font-bold">
                {(
                  [
                    { id: 'all', bn: 'সব', en: 'All' },
                    { id: 'cash_in', bn: 'ক্যাশ গ্রহণ', en: 'Cash In' },
                    { id: 'expense', bn: 'খরচ', en: 'Expense' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setEntryTab(tab.id)}
                    className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      entryTab === tab.id
                        ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-2xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {lang === 'bn' ? tab.bn : tab.en}
                  </button>
                ))}
              </div>

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={lang === 'bn' ? 'বাবদ, স্লিপ বা নোট...' : 'Search party, slip...'}
                  className="pl-8 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-200 focus:bg-white dark:focus:bg-slate-800 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/30 w-40 sm:w-48"
                />
              </div>
            </div>
          </div>

          {/* Ledger Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50/90 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-semibold">
                  <th className="py-3 px-3.5 whitespace-nowrap">{lang === 'bn' ? 'তারিখ' : 'Date'}</th>
                  <th className="py-3 px-3.5 whitespace-nowrap">{lang === 'bn' ? 'স্লিপ #' : 'Slip #'}</th>
                  <th className="py-3 px-3.5">{lang === 'bn' ? 'ধরণ ও কার বাবদ বিবরণ' : 'Type & Party Breakdown'}</th>
                  <th className="py-3 px-3.5 text-right whitespace-nowrap">{lang === 'bn' ? 'গ্রহণ (+)' : 'In (+)'}</th>
                  <th className="py-3 px-3.5 text-right whitespace-nowrap">{lang === 'bn' ? 'খরচ (-)' : 'Out (-)'}</th>
                  <th className="py-3 px-3.5 text-right whitespace-nowrap">{lang === 'bn' ? 'হাতে ক্যাশ' : 'Balance'}</th>
                  <th className="py-3 px-3.5 text-center whitespace-nowrap w-24 no-print">{lang === 'bn' ? 'অ্যাকশন' : 'Action'}</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-slate-800 dark:text-slate-200">
                {/* Prior Carry-Forward Row (shown when viewing a Day/Month and prior net exists or no explicit opening entry is inside the period) */}
                {filterMode !== 'all' &&
                  !searchQuery.trim() &&
                  !selectedPartyFilter &&
                  entryTab === 'all' &&
                  (periodSummary.priorCarryForward !== 0 || !hasOpeningInPeriod) && (
                    <tr className="bg-slate-50/70 dark:bg-slate-800/30 text-slate-600 dark:text-slate-400">
                      <td className="py-2.5 px-3.5 font-mono text-[11px] whitespace-nowrap">
                        {periodDisplayLabel}
                      </td>
                      <td className="py-2.5 px-3.5 font-mono text-[11px]">—</td>
                      <td className="py-2.5 px-3.5 font-semibold text-slate-700 dark:text-slate-300">
                        {lang === 'bn'
                          ? 'পূর্বের হিসাব থেকে আগত ব্যালেন্স (Carried Forward)'
                          : 'Balance Brought Forward from Prior Dates'}
                      </td>
                      <td className="py-2.5 px-3.5 text-right font-mono tabular-nums">—</td>
                      <td className="py-2.5 px-3.5 text-right font-mono tabular-nums">—</td>
                      <td className="py-2.5 px-3.5 text-right font-mono tabular-nums font-bold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                        {isPrivacyMode ? '•••••' : `${periodSummary.priorCarryForward.toFixed(3)} KD`}
                      </td>
                      <td className="no-print"></td>
                    </tr>
                  )}

                {displayedRows.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="text-center py-12 px-4">
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {lang === 'bn'
                          ? 'এই সময়কালে এখনো কোনো ক্যাশ গ্রহণ বা খরচের এন্ট্রি নেই।'
                          : 'No office cash entries recorded for this period yet.'}
                      </p>
                      <div className="mt-3 flex flex-wrap items-center justify-center gap-2 no-print">
                        <button
                          type="button"
                          onClick={openCreateOpeningModal}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/70 border border-indigo-200 dark:border-indigo-800/70 rounded-lg cursor-pointer transition-colors"
                        >
                          <Wallet className="w-3.5 h-3.5" />
                          <span>{lang === 'bn' ? 'প্রারম্ভিক জের (Opening)' : 'Add Opening Balance'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={openCreateCashInModal}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg cursor-pointer transition-colors"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>{lang === 'bn' ? 'প্রথম ক্যাশ গ্রহণ যোগ করুন' : 'Log Cash Handover'}</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ) : (
                  displayedRows.map(({ entry, runningBalance }) => {
                    const isOpening = entry.type === 'opening';
                    const isCashIn = entry.type === 'cash_in';
                    const isExpense = entry.type === 'expense';
                    return (
                      <tr
                        key={entry.id}
                        className={`hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors align-top ${
                          isOpening ? 'bg-indigo-50/40 dark:bg-indigo-950/20' : ''
                        }`}
                      >
                        <td className="py-3 px-3.5 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedDate(entry.date);
                              setFilterMode('day');
                            }}
                            title={lang === 'bn' ? 'এই তারিখের দৈনিক হিসাব দেখুন' : 'View this date'}
                            className="font-mono tabular-nums text-[11px] font-medium text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:underline cursor-pointer"
                          >
                            {formatDate(entry.date, lang)}
                          </button>
                        </td>
                        <td className="py-3 px-3.5 whitespace-nowrap font-mono text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                          {entry.voucherNo || '—'}
                        </td>
                        <td className="py-3 px-3.5 min-w-[200px]">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {isOpening ? (
                              <Wallet className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
                            ) : isCashIn ? (
                              <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                            ) : (
                              <ArrowUpRight className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
                            )}
                            <span className="font-bold text-slate-900 dark:text-white">
                              {isOpening
                                ? lang === 'bn' ? 'প্রারম্ভিক জের (Opening Cash)' : 'Opening Cash Balance'
                                : isCashIn
                                ? lang === 'bn' ? 'অ্যাকাউন্টস ক্যাশ গ্রহণ' : 'Accounts Cash Received'
                                : entry.partyOrPurpose || (lang === 'bn' ? 'ক্যাশ খরচ' : 'Cash Expense')}
                            </span>
                            {isOpening && (
                              <span className="font-mono tabular-nums font-bold text-indigo-700 dark:text-indigo-300">
                                {isPrivacyMode ? '(•••••)' : `(+${entry.amount.toFixed(3)} KD)`}
                              </span>
                            )}
                          </div>

                          {/* Paper-like inline breakdown of "কার বাবদ কত টাকা" */}
                          {isCashIn && entry.items && entry.items.length > 0 && (
                            <div className="mt-1 pl-5 text-[11px] text-slate-600 dark:text-slate-300 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                              {entry.items.map((it, idx) => (
                                <React.Fragment key={it.id}>
                                  {idx > 0 && (
                                    <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">
                                      ·
                                    </span>
                                  )}
                                  <span>
                                    {it.label}:{' '}
                                    <strong className="font-mono tabular-nums text-slate-800 dark:text-slate-100">
                                      {isPrivacyMode ? '•••' : it.amount.toFixed(3)}
                                    </strong>
                                  </span>
                                </React.Fragment>
                              ))}
                            </div>
                          )}

                          {entry.note && (
                            <p className="mt-0.5 pl-5 text-[11px] text-slate-500 dark:text-slate-400">
                              {entry.note}
                            </p>
                          )}
                        </td>
                        <td className="py-3 px-3.5 text-right font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                          {isCashIn ? (isPrivacyMode ? '•••••' : `+${entry.amount.toFixed(3)}`) : '—'}
                        </td>
                        <td className="py-3 px-3.5 text-right font-mono tabular-nums font-bold text-rose-700 dark:text-rose-400 whitespace-nowrap">
                          {isExpense ? (isPrivacyMode ? '•••••' : `-${entry.amount.toFixed(3)}`) : '—'}
                        </td>
                        <td
                          className={`py-3 px-3.5 text-right font-mono tabular-nums font-extrabold whitespace-nowrap ${
                            runningBalance >= 0
                              ? 'text-slate-900 dark:text-white'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {isPrivacyMode ? '•••••' : `${runningBalance.toFixed(3)} KD`}
                        </td>
                        <td className="py-3 px-3.5 text-center whitespace-nowrap no-print">
                          <div className="flex items-center justify-center gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                setShareVoucher({
                                  id: entry.id,
                                  voucherNo: entry.voucherNo,
                                  date: entry.date,
                                  currency: 'KWD',
                                  amount: entry.amount,
                                  type: isExpense ? 'expense' : 'income',
                                  sectionNameBn: 'অফিস ডেইলি ক্যাশ',
                                  sectionNameEn: 'Office Daily Cash',
                                  categoryNameBn: isOpening
                                    ? 'প্রারম্ভিক জের (Opening Cash)'
                                    : isCashIn
                                    ? 'অ্যাকাউন্টস ক্যাশ গ্রহণ'
                                    : entry.partyOrPurpose || 'ক্যাশ খরচ',
                                  categoryNameEn: isOpening
                                    ? 'Opening Cash Balance'
                                    : isCashIn
                                    ? 'Accounts Cash Received'
                                    : entry.partyOrPurpose || 'Cash Expense',
                                  note:
                                    isCashIn && entry.items && entry.items.length > 0
                                      ? entry.items.map((it) => `${it.label}: ${it.amount.toFixed(3)} KD`).join(' | ')
                                      : entry.note,
                                })
                              }
                              className="p-1.5 text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/60 rounded-md transition-colors cursor-pointer"
                              title={lang === 'bn' ? 'ভাউচার ছবি হোয়াটসঅ্যাপে পাঠান' : 'Share to WhatsApp'}
                              aria-label={lang === 'bn' ? 'হোয়াটসঅ্যাপে পাঠান' : 'Share to WhatsApp'}
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditModal(entry)}
                              className="p-1.5 text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 rounded-md transition-colors cursor-pointer"
                              title={lang === 'bn' ? 'সংশোধন করুন' : 'Edit'}
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(entry)}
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

              {/* Clean Official Footer Totals */}
              <tfoot>
                <tr className="bg-slate-50 dark:bg-slate-800/70 border-t-2 border-slate-200 dark:border-slate-700 font-bold text-slate-900 dark:text-white">
                  <td colSpan={3} className="py-3 px-3.5 text-right text-xs">
                    {lang === 'bn' ? 'এই সময়ের মোট যোগফল ও হাতে ক্যাশ:' : 'Period Totals & Closing Cash:'}
                  </td>
                  <td className="py-3 px-3.5 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                    {isPrivacyMode ? '•••••' : `+${periodSummary.totalCashIn.toFixed(3)}`}
                  </td>
                  <td className="py-3 px-3.5 text-right font-mono tabular-nums text-rose-700 dark:text-rose-400 whitespace-nowrap">
                    {isPrivacyMode ? '•••••' : `-${periodSummary.totalExpense.toFixed(3)}`}
                  </td>
                  <td className="py-3 px-3.5 text-right font-mono tabular-nums text-sm font-extrabold text-indigo-700 dark:text-indigo-400 whitespace-nowrap">
                    {isPrivacyMode ? '•••••' : `${periodSummary.closingBalance.toFixed(3)} KD`}
                  </td>
                  <td className="no-print"></td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      </div>

      {/* MODAL 0: Opening Cash Balance Entry */}
      {isOpeningModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs no-print">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-md border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {editingEntry && editingEntry.type === 'opening'
                    ? lang === 'bn' ? 'প্রারম্ভিক জের সংশোধন করুন' : 'Edit Opening Balance'
                    : lang === 'bn' ? 'প্রারম্ভিক জের এন্ট্রি (Opening Balance)' : 'Enter Opening Cash Balance'}
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {lang === 'bn'
                    ? 'হিসাব শুরুর সময় আপনার হাতে আগে থেকে থাকা ক্যাশ দিন'
                    : 'Enter starting cash in hand for this date'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsOpeningModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveOpening} className="p-5 space-y-3.5 text-xs">
              {openingError && (
                <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 font-semibold">
                  {openingError}
                </div>
              )}

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {lang === 'bn' ? 'তারিখ (যে দিন থেকে হিসাব শুরু)' : 'Date'}
                </label>
                <input
                  type="date"
                  value={openingDate}
                  onChange={(e) => setOpeningDate(e.target.value)}
                  required
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-xl font-mono"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {lang === 'bn' ? 'প্রারম্ভিক জেরের পরিমাণ (KWD)' : 'Opening Cash Amount (KWD)'}
                </label>
                <input
                  type="number"
                  step="0.001"
                  min="0.001"
                  value={openingAmount}
                  onChange={(e) => setOpeningAmount(e.target.value)}
                  placeholder="0.000"
                  required
                  className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-xl font-mono tabular-nums font-bold text-base"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {lang === 'bn' ? 'নোট (ঐচ্ছিক)' : 'Note (Optional)'}
                </label>
                <input
                  type="text"
                  value={openingNote}
                  onChange={(e) => setOpeningNote(e.target.value)}
                  placeholder={lang === 'bn' ? 'যেমন: আগের খাতার ক্লোজিং ক্যাশ' : 'e.g. Brought forward from paper book'}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-xl"
                />
              </div>

              {!editingEntry && (
                <div className="p-3 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200/80 dark:border-indigo-800/60 flex items-center justify-between text-[11px]">
                  <span className="text-slate-700 dark:text-slate-300 font-medium">
                    {lang === 'bn' ? 'নতুন হাতে মোট ক্যাশ হবে:' : 'New total cash in hand:'}
                  </span>
                  <span className="font-mono font-bold text-indigo-700 dark:text-indigo-300">
                    {(overallCashInHand + validOpeningPreview).toFixed(3)} KD
                  </span>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsOpeningModalOpen(false)}
                  className="px-4 py-2 text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl font-semibold cursor-pointer"
                >
                  {t('cancel')}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-xs cursor-pointer"
                >
                  {editingEntry && editingEntry.type === 'opening'
                    ? lang === 'bn' ? 'আপডেট করুন' : 'Update'
                    : lang === 'bn' ? 'জের সেভ করুন' : 'Save Opening'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 1: Accounts Cash In (+) with "কার বাবদ কত টাকা" Multi-Row Breakdown */}
      {isCashInModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs no-print">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-lg border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {editingEntry
                    ? lang === 'bn' ? 'ক্যাশ গ্রহণ সংশোধন করুন' : 'Edit Cash Handover'
                    : lang === 'bn' ? 'অ্যাকাউন্টস থেকে ক্যাশ গ্রহণ (+)' : 'Receive Cash from Accounts (+)'}
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {lang === 'bn'
                    ? 'কাগজের হিসাব অনুযায়ী কার বাবদ কত দিনার পেলেন তা নিচে লিখে দিন'
                    : 'Enter party or purpose breakdown matching the handover paper'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsCashInModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveCashIn} className="p-5 space-y-4 overflow-y-auto text-xs">
              {cashInError && (
                <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 font-semibold">
                  {cashInError}
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {lang === 'bn' ? 'তারিখ' : 'Date'}
                  </label>
                  <input
                    type="date"
                    value={cashInDate}
                    onChange={(e) => setCashInDate(e.target.value)}
                    required
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {lang === 'bn' ? 'স্লিপ / মেমো নং' : 'Slip / Memo #'}
                  </label>
                  <input
                    type="text"
                    value={cashInVoucher}
                    onChange={(e) => setCashInVoucher(e.target.value)}
                    placeholder="e.g. 1024"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-xl font-mono font-bold"
                  />
                </div>
              </div>

              {/* Paper Handover Breakdown Rows */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="font-bold text-slate-800 dark:text-slate-200">
                    {lang === 'bn' ? 'কার বাবদ কত টাকা (তালিকা)' : 'Breakdown by Party / Purpose'}
                  </label>
                  <button
                    type="button"
                    onClick={addCashInRow}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{lang === 'bn' ? 'আরও লাইন যোগ' : 'Add Row'}</span>
                  </button>
                </div>

                <div className="space-y-2">
                  {cashInItems.map((row, idx) => (
                    <div key={row.id} className="flex items-center gap-2">
                      <input
                        type="text"
                        list="office-party-suggestions"
                        value={row.label}
                        onChange={(e) => updateCashInRow(row.id, 'label', e.target.value)}
                        placeholder={
                          lang === 'bn'
                            ? `${idx + 1}. কার বাবদ (যেমন: রফিক ভাই / সাইট খরচ)`
                            : `${idx + 1}. Party or Purpose`
                        }
                        className="flex-1 px-3 py-2 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-emerald-500/40"
                      />
                      <input
                        type="number"
                        step="0.001"
                        min="0"
                        value={row.amount}
                        onChange={(e) => updateCashInRow(row.id, 'amount', e.target.value)}
                        placeholder="0.000"
                        className="w-28 px-3 py-2 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-xl font-mono tabular-nums font-bold text-right focus:outline-hidden focus:ring-2 focus:ring-emerald-500/40"
                      />
                      {cashInItems.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeCashInRow(row.id)}
                          className="p-2 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-lg cursor-pointer"
                          title={lang === 'bn' ? 'লাইন মুছুন' : 'Remove row'}
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                <datalist id="office-party-suggestions">
                  {knownParties.map((p) => (
                    <option key={p} value={p} />
                  ))}
                </datalist>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {lang === 'bn' ? 'অতিরিক্ত নোট (ঐচ্ছিক)' : 'Note (Optional)'}
                </label>
                <input
                  type="text"
                  value={cashInNote}
                  onChange={(e) => setCashInNote(e.target.value)}
                  placeholder={lang === 'bn' ? 'যেমন: দুপুরের হিসাব ক্লোজিং ক্যাশ' : 'e.g. Daily closing handover'}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-xl"
                />
              </div>

              {/* Clean Live Total & New Cash Preview */}
              <div className="p-3.5 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/60 flex items-center justify-between gap-3">
                <div>
                  <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 block">
                    {lang === 'bn' ? 'মোট ক্যাশ গ্রহণ' : 'Total Cash Received'}
                  </span>
                  <span className="text-lg font-extrabold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                    +{cashInDraftTotal.toFixed(3)} KD
                  </span>
                </div>
                {!editingEntry && (
                  <div className="text-right">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                      {lang === 'bn' ? 'হাতে নতুন ব্যালেন্স হবে' : 'New Cash in Hand'}
                    </span>
                    <span className="text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                      {(overallCashInHand + cashInDraftTotal).toFixed(3)} KD
                    </span>
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsCashInModalOpen(false)}
                  className="px-4 py-2 text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl font-semibold cursor-pointer"
                >
                  {t('cancel')}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-xs cursor-pointer"
                >
                  {editingEntry
                    ? lang === 'bn' ? 'আপডেট করুন' : 'Update'
                    : lang === 'bn' ? 'ক্যাশ জমা রাখুন' : 'Save Cash In'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: Cash Expense (-) */}
      {isExpenseModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs no-print">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-md border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {editingEntry
                    ? lang === 'bn' ? 'খরচ সংশোধন করুন' : 'Edit Cash Expense'
                    : lang === 'bn' ? 'হাতের ক্যাশ থেকে খরচ (-)' : 'Log Expense from Cash (-)'}
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {lang === 'bn'
                    ? 'অফিসের হাতে থাকা ক্যাশ থেকে খরচ বিয়োগ হবে'
                    : 'Deducts directly from your Office Cash in hand'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsExpenseModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveExpense} className="p-5 space-y-3.5 text-xs">
              {expError && (
                <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 font-semibold">
                  {expError}
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {lang === 'bn' ? 'তারিখ' : 'Date'}
                  </label>
                  <input
                    type="date"
                    value={expDate}
                    onChange={(e) => setExpDate(e.target.value)}
                    required
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {lang === 'bn' ? 'ভাউচার #' : 'Voucher #'}
                  </label>
                  <input
                    type="text"
                    value={expVoucher}
                    onChange={(e) => setExpVoucher(e.target.value)}
                    placeholder="e.g. 1025"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-xl font-mono font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {lang === 'bn' ? 'কার বা কোন বাবদে খরচ' : 'Party / Purpose'}
                </label>
                <input
                  type="text"
                  list="office-party-suggestions"
                  value={expParty}
                  onChange={(e) => setExpParty(e.target.value)}
                  placeholder={lang === 'bn' ? 'যেমন: রফিক ভাই / সাইট মালামাল / পেট্রোল' : 'e.g. Rafiq / Fuel / Materials'}
                  required
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-xl"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {lang === 'bn' ? 'খরচের পরিমাণ (KWD)' : 'Amount (KWD)'}
                </label>
                <input
                  type="number"
                  step="0.001"
                  min="0.001"
                  value={expAmount}
                  onChange={(e) => setExpAmount(e.target.value)}
                  placeholder="0.000"
                  required
                  className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-xl font-mono tabular-nums font-bold text-base"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {lang === 'bn' ? 'বিবরণ / নোট (ঐচ্ছিক)' : 'Description (Optional)'}
                </label>
                <input
                  type="text"
                  value={expNote}
                  onChange={(e) => setExpNote(e.target.value)}
                  placeholder={lang === 'bn' ? 'কি কাজে খরচ হলো...' : 'Details...'}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-xl"
                />
              </div>

              {!editingEntry && (
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex items-center justify-between text-[11px]">
                  <span className="text-slate-600 dark:text-slate-300">
                    {lang === 'bn' ? 'খরচের পর হাতে ক্যাশ:' : 'Remaining after expense:'}
                  </span>
                  <span
                    className={`font-mono font-bold ${
                      overallCashInHand - validExpPreview >= 0
                        ? 'text-slate-900 dark:text-white'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {(overallCashInHand - validExpPreview).toFixed(3)} KD
                  </span>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsExpenseModalOpen(false)}
                  className="px-4 py-2 text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl font-semibold cursor-pointer"
                >
                  {t('cancel')}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 font-bold text-white bg-slate-900 dark:bg-indigo-600 hover:bg-slate-800 dark:hover:bg-indigo-700 rounded-xl shadow-xs cursor-pointer"
                >
                  {editingEntry
                    ? lang === 'bn' ? 'আপডেট করুন' : 'Update'
                    : lang === 'bn' ? 'খরচ সেভ করুন' : 'Save Expense'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: Daily Cash Handover Slip */}
      {isSlipOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs no-print">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-lg border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center">
                  <Receipt className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    {lang === 'bn' ? 'ডেইলি ক্যাশ হ্যান্ডওভার স্লিপ' : 'Daily Cash Handover Slip'}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                    {periodDisplayLabel}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsSlipOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-5 overflow-y-auto bg-slate-100/70 dark:bg-slate-950/60 text-xs">
              {/* Actual PNG Image Slip Preview on Screen (so copy/right-click always copies an IMAGE, never text) */}
              <div className="print:hidden flex flex-col items-center gap-2">
                {slipImageDataUrl ? (
                  <img
                    src={slipImageDataUrl}
                    alt="Daily Cash Handover Slip"
                    className="w-full h-auto rounded-xl shadow-md border border-slate-300 dark:border-slate-700 bg-white"
                  />
                ) : (
                  <div className="w-full py-16 flex flex-col items-center justify-center gap-2 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-500">
                    <div className="w-6 h-6 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
                    <span className="text-xs font-medium">
                      {lang === 'bn' ? 'স্লিপ ছবি তৈরি হচ্ছে...' : 'Generating slip image...'}
                    </span>
                  </div>
                )}
                <p className="text-[11px] text-slate-500 dark:text-slate-400 text-center">
                  {lang === 'bn'
                    ? 'নিচের "স্লিপ ছবি কপি করুন" বাটনে চাপুন অথবা ছবির উপর Right-Click করে Copy Image দিন'
                    : 'Click "Copy Slip Image" below or right-click the image to copy directly as PNG'}
                </p>
              </div>

              {/* Hidden HTML Slip only for crisp Vector Print */}
              <div className="hidden print:block bg-white text-slate-900 border border-slate-300 rounded-xl p-4 space-y-3 shadow-xs">
                <div className="text-center pb-3 border-b border-dashed border-slate-300">
                  <h4 className="text-sm font-black uppercase tracking-wider">DAILY CASH HANDOVER SLIP</h4>
                  <p className="text-[11px] text-slate-600 mt-0.5">
                    অফিস ডেইলি ক্যাশ ও বাবদ-ভিত্তিক হিসাব বিবরণী
                  </p>
                  <div className="flex justify-between text-[10px] text-slate-500 font-mono mt-2">
                    <span>Period: {periodDisplayLabel}</span>
                    <span>Printed: {new Date().toLocaleDateString('en-GB')}</span>
                  </div>
                </div>

                {/* Opening -> In -> Out -> Closing Summary */}
                <div className="bg-slate-50 border border-slate-200 rounded-lg overflow-hidden">
                  {filterMode !== 'all' && (
                    <div className="flex items-center justify-between px-3 py-2 bg-slate-100/80 border-b border-slate-200 text-[11px]">
                      <span className="font-semibold text-slate-700">পূর্বের জের (Opening Cash):</span>
                      <span className="font-mono font-bold text-slate-900">
                        {periodSummary.openingBalance.toFixed(3)} KD
                      </span>
                    </div>
                  )}
                  <div className="grid grid-cols-3 divide-x divide-slate-200 text-center py-2">
                    <div className="px-2">
                      <span className="text-[10px] text-slate-500 font-semibold block">ক্যাশ গ্রহণ (+)</span>
                      <span className="font-mono text-xs font-bold text-emerald-700 block mt-0.5">
                        +{periodSummary.totalCashIn.toFixed(3)} KD
                      </span>
                    </div>
                    <div className="px-2">
                      <span className="text-[10px] text-slate-500 font-semibold block">ক্যাশ খরচ (-)</span>
                      <span className="font-mono text-xs font-bold text-rose-700 block mt-0.5">
                        -{periodSummary.totalExpense.toFixed(3)} KD
                      </span>
                    </div>
                    <div className="px-2">
                      <span className="text-[10px] text-slate-500 font-semibold block">হাতে ক্যাশ</span>
                      <span className="font-mono text-xs font-extrabold text-indigo-700 block mt-0.5">
                        {periodSummary.closingBalance.toFixed(3)} KD
                      </span>
                    </div>
                  </div>
                </div>

                {/* Party Breakdown Table (Deposits First, Expenses After) */}
                <div className="space-y-1.5">
                  <span className="text-[11px] font-bold text-slate-700 block">
                    {lang === 'bn' ? 'কার বাবদ কত বিবরণী:' : 'Party / Purpose Summary:'}
                  </span>
                  <div className="border border-slate-200 rounded-lg divide-y divide-slate-200 text-[11px] overflow-hidden">
                    {slipDepositItems.length === 0 && slipExpenseItems.length === 0 ? (
                      <div className="p-3 text-center text-slate-400">কোনো এন্ট্রি নেই</div>
                    ) : (
                      <>
                        {slipDepositItems.length > 0 && (
                          <>
                            <div className="px-3 py-1.5 bg-emerald-50/80 text-[10px] font-bold text-emerald-800 flex items-center justify-between">
                              <span>{lang === 'bn' ? 'জমা সমূহ (ক্যাশ গ্রহণ)' : 'Cash Received (+)'}</span>
                              <span className="font-mono tabular-nums">+{periodSummary.totalCashIn.toFixed(3)} KD</span>
                            </div>
                            {slipDepositItems.map((p) => (
                              <div key={`in-${p.name}`} className="px-3 py-2 flex items-center justify-between gap-2 bg-white">
                                <span className="font-medium text-slate-800">{p.name}</span>
                                <span className="font-mono tabular-nums font-bold text-emerald-700">
                                  +{p.cashIn.toFixed(3)} KD
                                </span>
                              </div>
                            ))}
                          </>
                        )}

                        {slipExpenseItems.length > 0 && (
                          <>
                            <div className="px-3 py-1.5 bg-rose-50/80 text-[10px] font-bold text-rose-800 flex items-center justify-between">
                              <span>{lang === 'bn' ? 'খরচ সমূহ' : 'Expenses (-)'}</span>
                              <span className="font-mono tabular-nums">-{periodSummary.totalExpense.toFixed(3)} KD</span>
                            </div>
                            {slipExpenseItems.map((p) => (
                              <div key={`exp-${p.name}`} className="px-3 py-2 flex items-center justify-between gap-2 bg-white">
                                <span className="font-medium text-slate-800">{p.name}</span>
                                <span className="font-mono tabular-nums font-bold text-rose-700">
                                  -{p.expense.toFixed(3)} KD
                                </span>
                              </div>
                            ))}
                          </>
                        )}
                      </>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 pt-6 border-t border-dashed border-slate-300 text-center text-[10px] text-slate-600">
                  <div className="pt-2 border-t border-slate-400">হিসাব গ্রহণকারী (Cashier)</div>
                  <div className="pt-2 border-t border-slate-400">অ্যাকাউন্টস (Accounts Sign)</div>
                </div>
              </div>
            </div>

            {slipCopyStatus && (
              <div
                className={`px-5 py-2 border-t text-[11px] font-semibold ${
                  slipCopyIsWarning
                    ? 'bg-amber-50 dark:bg-amber-950/60 border-amber-200/80 dark:border-amber-800/60 text-amber-900 dark:text-amber-200'
                    : 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200/80 dark:border-emerald-800/60 text-emerald-800 dark:text-emerald-200'
                }`}
              >
                {slipCopyStatus}
              </div>
            )}

            <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleCopySlipImage}
                className={`px-4 py-2 text-xs font-bold text-white rounded-lg flex items-center gap-1.5 cursor-pointer transition-colors ${
                  isSlipCopied
                    ? 'bg-indigo-600 hover:bg-indigo-700'
                    : 'bg-emerald-600 hover:bg-emerald-700'
                }`}
              >
                {isSlipCopied ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>{lang === 'bn' ? 'ছবি কপি হয়েছে!' : 'Image Copied!'}</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>{lang === 'bn' ? 'স্লিপ ছবি কপি করুন' : 'Copy Slip Image'}</span>
                  </>
                )}
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownloadSlipImage}
                  className="px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg flex items-center gap-1 cursor-pointer"
                  title={lang === 'bn' ? 'স্লিপের ছবি (PNG) ডাউনলোড করুন' : 'Download Slip PNG'}
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>PNG</span>
                </button>
                <button
                  type="button"
                  onClick={handlePrint}
                  className="px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg flex items-center gap-1 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'প্রিন্ট' : 'Print'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsSlipOpen(false)}
                  className="px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-200 dark:bg-slate-700 rounded-lg cursor-pointer"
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
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-sm border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  {lang === 'bn' ? 'এন্ট্রিটি মুছে ফেলবেন?' : 'Delete this entry?'}
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                  {deleteTarget.partyOrPurpose || deleteTarget.date} ({deleteTarget.amount.toFixed(3)} KD)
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

      {/* WhatsApp HD Image Voucher Share Modal */}
      <WhatsAppImageShareModal
        isOpen={!!shareVoucher}
        onClose={() => setShareVoucher(null)}
        lang={lang}
        voucherData={shareVoucher}
      />
    </div>
  );
};
