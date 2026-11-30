import React from 'react';
import { useFinance } from '../../context/FinanceContext';
import {
  Building2,
  PiggyBank,
  ShieldCheck,
  Briefcase,
  Wallet,
  ArrowUpRight,
  CreditCard,
  History,
  TrendingUp,
  TrendingDown,
  ArrowRight,
  Plus,
} from 'lucide-react';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { DashboardCharts } from './DashboardCharts';
import { LiveGreetingClock } from '../Common/LiveGreetingClock';

export const DashboardView: React.FC = () => {
  const {
    data,
    lang,
    isPrivacyMode,
    getBankBalance,
    getSavingsBalance,
    getTotalBdBanksBalance,
    getTotalDpsSavings,
    getTotalInsuranceSavings,
    getBossSalaryTotals,
    setActiveSection,
    setIsQuickAddOpen,
    setIsWelcomeIntroOpen,
    themePrefs,
  } = useFinance();

  // Recent transactions across all sections
  const recentTransactions = React.useMemo(() => {
    return [...data.transactions]
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .slice(0, 10);
  }, [data.transactions]);

  // BD Banks Data
  const totalBdBanks = getTotalBdBanksBalance();

  // DPS & Insurance Data
  const dpsAccounts = data.savingsAccounts.filter((s) => s.type === 'dps');
  const insuranceAccounts = data.savingsAccounts.filter((s) => s.type === 'insurance');
  const totalDpsBalance = getTotalDpsSavings();
  const totalInsuranceBalance = getTotalInsuranceSavings();

  // Shaker Bhai Salary Cash in Hand Calculation (All-time net fund in KWD, including loans given '-' and returned '+')
  const bossAllTotals = getBossSalaryTotals();
  const totalBossDeposits = bossAllTotals.totalDeposited;
  const totalBossExpenses = bossAllTotals.totalExpenses;
  const bossCashInHand = bossAllTotals.remainingBalance;

  // Recent month for boss salary
  const currentMonthStr = (() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  })();

  const currentMonthBossTotals = getBossSalaryTotals(currentMonthStr);
  const currentMonthBossDeposits = currentMonthBossTotals.totalDeposited + currentMonthBossTotals.totalLoanReturned;
  const currentMonthBossExpenses = currentMonthBossTotals.totalExpenses;
  const currentMonthCashNet = currentMonthBossTotals.remainingBalance;

  // Custom bank card themes
  const bankCardThemes = [
    {
      gradient: 'from-emerald-600 via-teal-700 to-emerald-900',
      badgeBg: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/30',
      accentColor: 'text-emerald-300',
      iconBg: 'bg-emerald-500/30 text-emerald-100',
    },
    {
      gradient: 'from-blue-600 via-indigo-700 to-slate-900',
      badgeBg: 'bg-blue-500/20 text-blue-200 border-blue-400/30',
      accentColor: 'text-blue-300',
      iconBg: 'bg-blue-500/30 text-blue-100',
    },
    {
      gradient: 'from-amber-600 via-orange-700 to-stone-900',
      badgeBg: 'bg-amber-500/20 text-amber-200 border-amber-400/30',
      accentColor: 'text-amber-300',
      iconBg: 'bg-amber-500/30 text-amber-100',
    },
    {
      gradient: 'from-purple-600 via-violet-700 to-indigo-950',
      badgeBg: 'bg-purple-500/20 text-purple-200 border-purple-400/30',
      accentColor: 'text-purple-300',
      iconBg: 'bg-purple-500/30 text-purple-100',
    },
  ];

  return (
    <div className="space-y-6 pb-12 animate-fade-in">
      {/* Compact Personalized Greeting Bar (Mobile / Tablet View) */}
      <div className="flex lg:hidden items-center justify-between gap-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5 shadow-2xs">
        <LiveGreetingClock
          lang={lang}
          userName={themePrefs.userName}
          profileTitle={themePrefs.profileTitle}
          onReplayIntro={() => setIsWelcomeIntroOpen(true)}
          className="bg-transparent dark:bg-transparent border-0 px-0 py-0 hover:bg-transparent"
        />
        {themePrefs.profileTitle?.trim() && (
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate max-w-[140px]">
            {themePrefs.profileTitle}
          </span>
        )}
      </div>

      {/* SECTION 1: BD BANK ACCOUNTS */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 dark:border-slate-800 pb-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 flex items-center justify-center font-bold shadow-2xs">
              <Building2 className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                {lang === 'bn' ? 'বাংলাদেশ ব্যাংক কারেন্ট ব্যালেন্স' : 'Bangladesh Bank Balances'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {lang === 'bn'
                  ? 'প্রতিটি ব্যাংকের রিয়েল-টাইম হিসাবের স্থিতি ও বিবরণ'
                  : 'Current real-time ledger balance for each bank'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-xs font-mono font-bold text-emerald-800 dark:text-emerald-300">
              {lang === 'bn' ? 'মোট: ' : 'Total: '}
              {formatCurrency(totalBdBanks, 'BDT', lang, isPrivacyMode)}
            </span>
            <button
              onClick={() => setActiveSection('bd-bank')}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300 hover:text-emerald-800 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 border border-emerald-200 dark:border-emerald-800 px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
            >
              <span>{lang === 'bn' ? 'ব্যাংক হিসাব পরিচালনা' : 'Manage Banks'}</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Bank Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {data.banks.map((bank, index) => {
            const currentBal = getBankBalance(bank.id);
            const theme = bankCardThemes[index % bankCardThemes.length];

            return (
              <div
                key={bank.id}
                className={`relative overflow-hidden rounded-2xl bg-linear-to-br ${theme.gradient} text-white p-4 sm:p-5 shadow-md flex flex-col justify-between transition-all duration-150 hover:-translate-y-0.5 hover:shadow-xl`}
              >
                {/* Background Card Chip Graphic */}
                <div className="absolute -right-6 -bottom-6 w-32 h-32 bg-white/5 rounded-full pointer-events-none" />

                {/* Card Top */}
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="space-y-1 min-w-0">
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-white/20 backdrop-blur-md border border-white/25">
                      <Building2 className="w-3 h-3 text-emerald-200 shrink-0" />
                      <span>{lang === 'bn' ? 'সেভিংস অ্যাকাউন্ট' : 'Savings Account'}</span>
                    </div>
                    <h3 className="font-extrabold text-base text-white tracking-wide leading-snug truncate">
                      {bank.name}
                    </h3>
                    <p className="text-xs text-white/90 font-medium flex items-center gap-1.5">
                      <Building2 className="w-3 h-3 text-white/75 shrink-0" />
                      <span>{lang === 'bn' ? 'শাখা: লোকাল শাখা' : 'Branch: Local Branch'}</span>
                    </p>
                  </div>

                  <div className={`w-9 h-9 rounded-xl ${theme.iconBg} flex items-center justify-center backdrop-blur-sm border border-white/20 shrink-0 shadow-xs`}>
                    <CreditCard className="w-5 h-5 text-white" />
                  </div>
                </div>

                <div className="mb-3" />

                {/* Card Bottom: Current Balance */}
                <div className="pt-3 border-t border-white/15">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-white/70 block mb-0.5">
                    {lang === 'bn' ? 'কারেন্ট ব্যালেন্স (Current Balance)' : 'Current Balance'}
                  </span>
                  <div className="text-xl md:text-2xl font-black font-mono tabular-nums tracking-tight text-white">
                    {formatCurrency(currentBal, 'BDT', lang, isPrivacyMode)}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* SECTION 2: DPS & INSURANCE ACCOUNTS */}
      <section className="space-y-4 pt-2">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 dark:border-slate-800 pb-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-300 flex items-center justify-center font-bold shadow-2xs shrink-0">
              <PiggyBank className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                {lang === 'bn' ? 'ডিপিএস ও ইন্স্যুরেন্স সঞ্চয় স্থিতি' : 'DPS & Insurance Savings'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {lang === 'bn'
                  ? 'কারেন্ট ব্যালেন্স এবং মাসিক কিস্তির পরিমাণ'
                  : 'Current accumulated balance and monthly installment amount'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveSection('savings-portfolio')}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-700 dark:text-blue-300 hover:text-blue-800 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 border border-blue-200 dark:border-blue-800 px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
            >
              <span>{lang === 'bn' ? 'বিস্তারিত দেখুন' : 'View Full Details'}</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* DPS and Insurance Cards Grid - 3 Cards in One Single Row */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* DPS Accounts Block - Cute Vibrant Gradients */}
          {dpsAccounts.map((dps, idx) => {
            const currentBal = getSavingsBalance(dps.id);
            // Cute themes for DPS
            const dpsThemes = [
              {
                gradient: 'from-violet-600 via-purple-700 to-indigo-950',
                badge: 'bg-white/20 text-violet-100 border-white/25',
                installmentBg: 'bg-black/25 text-amber-300 border-white/20',
                chipBg: 'bg-white/10 text-white border-white/15',
                circleColor: 'bg-violet-400/20',
              },
              {
                gradient: 'from-fuchsia-600 via-pink-700 to-purple-950',
                badge: 'bg-white/20 text-pink-100 border-white/25',
                installmentBg: 'bg-black/25 text-yellow-300 border-white/20',
                chipBg: 'bg-white/10 text-white border-white/15',
                circleColor: 'bg-pink-400/20',
              },
            ];
            const theme = dpsThemes[idx % dpsThemes.length];

            return (
              <div
                key={dps.id}
                className={`relative overflow-hidden rounded-2xl bg-linear-to-br ${theme.gradient} text-white p-4 sm:p-5 shadow-lg flex flex-col justify-between h-full transition-all hover:translate-y-[-2px] hover:shadow-xl`}
              >
                {/* Cute Floating Glass Bubbles */}
                <div className={`absolute -right-6 -bottom-6 w-32 h-32 ${theme.circleColor} rounded-full blur-xl pointer-events-none`} />
                <div className="absolute top-0 right-1/3 w-20 h-20 bg-white/10 rounded-full blur-2xl pointer-events-none" />

                <div className="relative z-10 flex items-start justify-between gap-2.5 mb-4">
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${theme.badge} border backdrop-blur-md`}>
                      <PiggyBank className="w-3.5 h-3.5 text-pink-200 shrink-0" />
                      <span>{lang === 'bn' ? 'ব্যাংক ডিপিএস (DPS)' : 'Bank DPS'}</span>
                    </div>
                    <h3 className="font-extrabold text-sm sm:text-base text-white tracking-wide leading-snug">{dps.name}</h3>
                    <p className="text-xs text-white/80 font-mono">
                      A/C: {dps.accountNumber || 'N/A'}
                    </p>
                  </div>

                  {/* Monthly Installment Pill */}
                  <div className={`${theme.installmentBg} border backdrop-blur-md rounded-xl px-2.5 py-1.5 text-right shadow-2xs shrink-0`}>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-white/80 block">
                      {lang === 'bn' ? 'মাসিক কিস্তি' : 'Monthly'}
                    </span>
                    <span className="font-mono text-xs sm:text-sm font-black text-amber-300">
                      {formatCurrency(dps.monthlyAmount || 0, 'BDT', lang, isPrivacyMode)}
                    </span>
                  </div>
                </div>

                <div className={`relative z-10 p-3 ${theme.chipBg} border backdrop-blur-md rounded-xl flex items-center justify-between gap-2`}>
                  <div>
                    <span className="text-[10px] sm:text-[11px] font-semibold text-white/80 block mb-0.5">
                      {lang === 'bn' ? 'কারেন্ট ব্যালেন্স' : 'Current Balance'}
                    </span>
                    <span className="text-lg sm:text-xl font-black font-mono tracking-tight text-white">
                      {formatCurrency(currentBal, 'BDT', lang, isPrivacyMode)}
                    </span>
                  </div>

                  {dps.maturityDate && (
                    <div className="text-right shrink-0">
                      <span className="text-[10px] font-semibold text-white/70 block">
                        {lang === 'bn' ? 'মেয়াদপূর্তি' : 'Maturity'}
                      </span>
                      <span className="text-[11px] sm:text-xs font-bold text-white/95">
                        {formatDate(dps.maturityDate)}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {/* Insurance Accounts Block - Cute Teal & Emerald Gradient */}
          {insuranceAccounts.map((ins, idx) => {
            const currentBal = getSavingsBalance(ins.id);
            const insThemes = [
              {
                gradient: 'from-teal-600 via-cyan-700 to-slate-950',
                badge: 'bg-white/20 text-teal-100 border-white/25',
                installmentBg: 'bg-black/25 text-teal-300 border-white/20',
                chipBg: 'bg-white/10 text-white border-white/15',
                circleColor: 'bg-teal-400/20',
              },
              {
                gradient: 'from-emerald-600 via-teal-700 to-indigo-950',
                badge: 'bg-white/20 text-emerald-100 border-white/25',
                installmentBg: 'bg-black/25 text-emerald-300 border-white/20',
                chipBg: 'bg-white/10 text-white border-white/15',
                circleColor: 'bg-emerald-400/20',
              },
            ];
            const theme = insThemes[idx % insThemes.length];

            return (
              <div
                key={ins.id}
                className={`relative overflow-hidden rounded-2xl bg-linear-to-br ${theme.gradient} text-white p-4 sm:p-5 shadow-lg flex flex-col justify-between h-full transition-all hover:translate-y-[-2px] hover:shadow-xl`}
              >
                {/* Cute Floating Glass Bubbles */}
                <div className={`absolute -right-6 -bottom-6 w-32 h-32 ${theme.circleColor} rounded-full blur-xl pointer-events-none`} />
                <div className="absolute top-0 right-1/3 w-20 h-20 bg-white/10 rounded-full blur-2xl pointer-events-none" />

                <div className="relative z-10 flex items-start justify-between gap-2.5 mb-4">
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${theme.badge} border backdrop-blur-md`}>
                      <ShieldCheck className="w-3.5 h-3.5 text-cyan-200 shrink-0" />
                      <span>{lang === 'bn' ? 'ইন্স্যুরেন্স পলিসি' : 'Insurance Policy'}</span>
                    </div>
                    <h3 className="font-extrabold text-sm sm:text-base text-white tracking-wide leading-snug">{ins.name}</h3>
                    <p className="text-xs text-white/80 font-mono">
                      Policy #: {ins.accountNumber || 'N/A'}
                    </p>
                  </div>

                  {/* Monthly Premium Pill */}
                  <div className={`${theme.installmentBg} border backdrop-blur-md rounded-xl px-2.5 py-1.5 text-right shadow-2xs shrink-0`}>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-white/80 block">
                      {lang === 'bn' ? 'মাসিক কিস্তি' : 'Premium'}
                    </span>
                    <span className="font-mono text-xs sm:text-sm font-black text-cyan-300">
                      {formatCurrency(ins.monthlyAmount || 0, 'BDT', lang, isPrivacyMode)}
                    </span>
                  </div>
                </div>

                <div className={`relative z-10 p-3 ${theme.chipBg} border backdrop-blur-md rounded-xl flex items-center justify-between gap-2`}>
                  <div>
                    <span className="text-[10px] sm:text-[11px] font-semibold text-white/80 block mb-0.5">
                      {lang === 'bn' ? 'কারেন্ট ব্যালেন্স' : 'Current Balance'}
                    </span>
                    <span className="text-lg sm:text-xl font-black font-mono tracking-tight text-white">
                      {formatCurrency(currentBal, 'BDT', lang, isPrivacyMode)}
                    </span>
                  </div>

                  {ins.maturityDate && (
                    <div className="text-right shrink-0">
                      <span className="text-[10px] font-semibold text-white/70 block">
                        {lang === 'bn' ? 'মেয়াদপূর্তি' : 'Maturity'}
                      </span>
                      <span className="text-[11px] sm:text-xs font-bold text-white/95">
                        {formatDate(ins.maturityDate)}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* DPS & Insurance Summary Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
          <div className="bg-indigo-50/60 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800 rounded-xl p-3.5 flex items-center justify-between">
            <span className="text-xs font-bold text-indigo-900 dark:text-indigo-300">
              {lang === 'bn' ? 'মোট ডিপিএস জমার পরিমাণ:' : 'Total DPS Accumulated:'}
            </span>
            <span className="font-mono text-base font-extrabold text-indigo-700 dark:text-indigo-400">
              {formatCurrency(totalDpsBalance, 'BDT', lang, isPrivacyMode)}
            </span>
          </div>

          <div className="bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 rounded-xl p-3.5 flex items-center justify-between">
            <span className="text-xs font-bold text-emerald-900 dark:text-emerald-300">
              {lang === 'bn' ? 'মোট ইন্স্যুরেন্স জমার পরিমাণ:' : 'Total Insurance Accumulated:'}
            </span>
            <span className="font-mono text-base font-extrabold text-emerald-700 dark:text-emerald-400">
              {formatCurrency(totalInsuranceBalance, 'BDT', lang, isPrivacyMode)}
            </span>
          </div>
        </div>
      </section>

      {/* SECTION 3: SHAKER BHAI SALARY - CASH IN HAND */}
      <section className="space-y-4 pt-2">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 dark:border-slate-800 pb-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 flex items-center justify-center font-bold shadow-2xs shrink-0">
              <Briefcase className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                {lang === 'bn' ? 'শাকের ভাই এর বেতন হিসাব - ক্যাশ ইন হ্যান্ড' : 'Shaker Bhai Salary - Cash in Hand'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {lang === 'bn'
                  ? 'বসের থেকে প্রাপ্ত বেতন ফান্ড এবং খরচের পর হাতে অবশিষ্ট নগদ টাকা (KWD)'
                  : 'Total Boss Fund received minus expenses = Net Cash in Hand (KWD)'}
              </p>
            </div>
          </div>

          <button
            onClick={() => setActiveSection('boss-salary')}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-800 dark:text-amber-300 hover:text-amber-900 bg-amber-50 dark:bg-amber-950/60 hover:bg-amber-100 dark:hover:bg-amber-900/60 border border-amber-200 dark:border-amber-800 px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
          >
            <span>{lang === 'bn' ? 'বেতন ফান্ড বিবরণী' : 'Salary Ledger'}</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Master Cash in Hand Showcase Card */}
        <div className="relative overflow-hidden rounded-2xl bg-linear-to-br from-amber-500 via-orange-600 to-amber-700 text-white p-6 md:p-8 shadow-xl">
          <div className="absolute top-0 right-0 -mt-10 -mr-10 w-60 h-60 bg-yellow-300/20 rounded-full blur-2xl pointer-events-none" />

          <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            {/* Left High-Impact Cash In Hand Stat */}
            <div className="lg:col-span-7 space-y-3">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-black/20 backdrop-blur-sm border border-white/20 text-yellow-200 text-xs font-bold">
                <Wallet className="w-3.5 h-3.5" />
                <span>{lang === 'bn' ? 'হাতে থাকা অবশিষ্ট নগদ ক্যাশ' : 'Net Cash in Hand'}</span>
              </div>

              <div>
                <span className="text-xs uppercase tracking-wider text-amber-100 font-semibold block">
                  {lang === 'bn' ? 'বর্তমান ক্যাশ ইন হ্যান্ড (Current Cash in Hand)' : 'Current Cash in Hand'}
                </span>
                <div className="text-3xl md:text-5xl font-black font-mono tracking-tight text-white flex items-baseline gap-2">
                  <span>{isPrivacyMode ? '••••••' : bossCashInHand.toFixed(3)}</span>
                  <span className="text-xl md:text-2xl font-bold text-amber-200">KWD</span>
                </div>
              </div>

              <p className="text-xs md:text-sm text-amber-100/90 leading-relaxed max-w-xl">
                {lang === 'bn'
                  ? 'বসের দেওয়া মোট বেতন ও খরচ ফান্ড থেকে দৈনিক সকল খরচের হিসাব বাদ দিয়ে এই নগদ কুয়েতি দিনার বর্তমানে আপনার হাতে অবশিষ্ট রয়েছে।'
                  : 'Total received fund from boss minus all daily expenses equals this net cash remaining in hand.'}
              </p>
            </div>

            {/* Right Sub-metrics Grid */}
            <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Total Deposits Received (+ Loan Returns if any) */}
              <div className="bg-black/20 backdrop-blur-md border border-white/20 rounded-xl p-4">
                <span className="text-[10px] uppercase font-bold tracking-wider text-amber-200 block mb-1">
                  {lang === 'bn' ? 'মোট প্রাপ্ত বেতন ফান্ড' : 'Total Fund Received'}
                </span>
                <span className="font-mono text-xl font-bold text-white block">
                  {isPrivacyMode ? '•••••• KD' : `+${totalBossDeposits.toFixed(3)} KD`}
                </span>
                <span className="text-[10px] text-amber-200/80 mt-1 block">
                  {bossAllTotals.totalLoanReturned > 0
                    ? lang === 'bn'
                      ? `+লোন ফেরত: ${isPrivacyMode ? '•••' : bossAllTotals.totalLoanReturned.toFixed(3)} KD`
                      : `+Loan Return: ${isPrivacyMode ? '•••' : bossAllTotals.totalLoanReturned.toFixed(3)} KD`
                    : `${data.bossDeposits.length} ${lang === 'bn' ? 'টি কিস্তি/জমা' : 'deposits'}`}
                </span>
              </div>

              {/* Total Disbursed Expenses (+ Active Fund Loans Out) */}
              <div className="bg-black/20 backdrop-blur-md border border-white/20 rounded-xl p-4">
                <span className="text-[10px] uppercase font-bold tracking-wider text-rose-200 block mb-1">
                  {lang === 'bn' ? 'মোট সম্পন্ন খরচ ও লোন' : 'Total Spent & Loans'}
                </span>
                <span className="font-mono text-xl font-bold text-rose-100 block">
                  {isPrivacyMode ? '•••••• KD' : `-${totalBossExpenses.toFixed(3)} KD`}
                </span>
                <span className="text-[10px] text-rose-200/80 mt-1 block">
                  {bossAllTotals.netLoanOutstanding > 0
                    ? lang === 'bn'
                      ? `লোনে বকেয়া: ${isPrivacyMode ? '•••' : bossAllTotals.netLoanOutstanding.toFixed(3)} KD`
                      : `Active Loans: ${isPrivacyMode ? '•••' : bossAllTotals.netLoanOutstanding.toFixed(3)} KD`
                    : lang === 'bn'
                    ? 'দৈনিক খরচের ভাউচারসমূহ'
                    : 'Daily expense vouchers'}
                </span>
              </div>

              {/* Current Month Net */}
              <div className="bg-black/20 backdrop-blur-md border border-white/20 rounded-xl p-4 sm:col-span-2 flex items-center justify-between">
                <div>
                  <span className="text-[10px] uppercase font-bold tracking-wider text-amber-200 block mb-0.5">
                    {lang === 'bn' ? `চলতি মাস (${currentMonthStr}) নেট সারপ্লাস:` : `Current Month Net (${currentMonthStr}):`}
                  </span>
                  <span className="text-xs text-amber-100 font-medium">
                    {lang === 'bn' ? 'জমা ' : 'In: '}{isPrivacyMode ? '•••' : `+${currentMonthBossDeposits.toFixed(3)} KD`} | {lang === 'bn' ? 'খরচ ' : 'Out: '}{isPrivacyMode ? '•••' : `-${currentMonthBossExpenses.toFixed(3)} KD`}
                  </span>
                </div>
                <span className="font-mono text-base font-black text-yellow-300">
                  {isPrivacyMode
                    ? '•••••• KD'
                    : currentMonthCashNet >= 0
                    ? `+${currentMonthCashNet.toFixed(3)} KD`
                    : `${currentMonthCashNet.toFixed(3)} KD`}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 3.5: INTERACTIVE FINANCIAL ANALYTICS CHARTS */}
      <DashboardCharts />

      {/* SECTION 4: RECENT TRANSACTIONS LEDGER (সর্বশেষ লেনদেনসমূহ) */}
      <section className="space-y-3 pt-2">
        <div className="flex items-center justify-between border-b border-slate-200/80 dark:border-slate-800 pb-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-100 dark:bg-indigo-950 text-indigo-800 dark:text-indigo-300 flex items-center justify-center font-bold shadow-2xs">
              <History className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                {lang === 'bn' ? 'সর্বশেষ লেনদেনসমূহ (সাম্প্রতিক খতিয়ান)' : 'Recent Transactions'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {lang === 'bn'
                  ? `সকল ক্যাটাগরি থেকে সর্বশেষ ${recentTransactions.length}টি লেনদেন এক নজরে`
                  : `Latest ${recentTransactions.length} entries across all categories`}
              </p>
            </div>
          </div>

          <button
            onClick={() => setIsQuickAddOpen(true)}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800 dark:text-emerald-300 hover:text-emerald-900 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 border border-emerald-300 dark:border-emerald-700 px-3 py-1.5 rounded-lg transition-colors cursor-pointer shadow-2xs"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{lang === 'bn' ? 'নতুন এন্ট্রি' : 'New Entry'}</span>
          </button>
        </div>

        {/* Transactions Table / Card */}
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
          {recentTransactions.length === 0 ? (
            <div className="py-12 px-4 text-center">
              <History className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                {lang === 'bn' ? 'এখনো কোনো লেনদেন যুক্ত করা হয়নি' : 'No transactions recorded yet'}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto">
                {lang === 'bn'
                  ? 'উপরে "+ নতুন এন্ট্রি" বাটনে ক্লিক করে খরচ বা জমার হিসাব যুক্ত করুন।'
                  : 'Click "+ New Entry" button to record expenses or deposits.'}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-400 uppercase text-[10px] font-bold border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="py-3 px-4">{lang === 'bn' ? 'তারিখ' : 'Date'}</th>
                    <th className="py-3 px-3">{lang === 'bn' ? 'হিসাব খাত' : 'Section'}</th>
                    <th className="py-3 px-4">{lang === 'bn' ? 'ক্যাটাগরি ও বিবরণ' : 'Category & Note'}</th>
                    <th className="py-3 px-3 text-center">{lang === 'bn' ? 'ধরন' : 'Type'}</th>
                    <th className="py-3 px-4 text-right">{lang === 'bn' ? 'পরিমাণ' : 'Amount'}</th>
                    <th className="py-3 px-3 text-center">{lang === 'bn' ? 'বিভাগ' : 'Go'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-medium">
                  {recentTransactions.map((tx) => {
                    const isIncome = tx.type === 'income';
                    const isExpense = tx.type === 'expense';

                    const sectionBadge = (() => {
                      switch (tx.section) {
                        case 'kuwait-personal':
                          return {
                            labelBn: 'কুয়েত পার্সোনাল',
                            labelEn: 'Kuwait Personal',
                            color: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800',
                          };
                        case 'bd-bank':
                          return {
                            labelBn: 'বাংলাদেশ ব্যাংক',
                            labelEn: 'BD Bank',
                            color: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
                          };
                        case 'boss-salary':
                          return {
                            labelBn: 'শাকের ভাই বেতন',
                            labelEn: 'Boss Salary',
                            color: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
                          };
                        case 'emdad-expense':
                          return {
                            labelBn: 'ইমদাদ ভাই হিসাব',
                            labelEn: 'Emdad Bhai',
                            color: 'bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950/50 dark:text-orange-300 dark:border-orange-800',
                          };
                        case 'kuwait-extra-income':
                          return {
                            labelBn: 'কুয়েত অতিরিক্ত আয়',
                            labelEn: 'Extra Income',
                            color: 'bg-cyan-50 text-cyan-700 border-cyan-200 dark:bg-cyan-950/50 dark:text-cyan-300 dark:border-cyan-800',
                          };
                        default:
                          return {
                            labelBn: 'সঞ্চয় হিসাব',
                            labelEn: 'Savings',
                            color: 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/50 dark:text-purple-300 dark:border-purple-800',
                          };
                      }
                    })();

                    return (
                      <tr
                        key={tx.id}
                        className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-400 whitespace-nowrap">
                          {formatDate(tx.date, lang)}
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold border ${sectionBadge.color}`}
                          >
                            {lang === 'bn' ? sectionBadge.labelBn : sectionBadge.labelEn}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-semibold text-slate-900 dark:text-white">
                            {lang === 'bn' ? tx.categoryNameBn || tx.note || 'সাধারণ' : tx.categoryNameEn || tx.note || 'General'}
                            {tx.borrowerName ? ` (${tx.borrowerName})` : ''}
                          </div>
                          {tx.note && (
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-xs">
                              {tx.note}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-3 text-center whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              isIncome
                                ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300'
                                : isExpense
                                ? 'bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-300'
                                : 'bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-300'
                            }`}
                          >
                            {isIncome ? (
                              <TrendingUp className="w-2.5 h-2.5" />
                            ) : isExpense ? (
                              <TrendingDown className="w-2.5 h-2.5" />
                            ) : null}
                            <span>
                              {isIncome
                                ? lang === 'bn' ? 'জমা' : 'Income'
                                : isExpense
                                ? lang === 'bn' ? 'খরচ' : 'Expense'
                                : lang === 'bn' ? 'ট্রান্সফার' : 'Transfer'}
                            </span>
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold whitespace-nowrap">
                          <span
                            className={
                              isIncome
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : isExpense
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-blue-600 dark:text-blue-400'
                            }
                          >
                            {isIncome ? '+' : isExpense ? '-' : ''}
                            {formatCurrency(Number(tx.amount || 0), tx.currency, lang, isPrivacyMode)}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-center whitespace-nowrap">
                          <button
                            onClick={() => setActiveSection(tx.section as any)}
                            className="inline-flex items-center gap-1 p-1 px-2 rounded-md text-xs font-semibold text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                            title={lang === 'bn' ? 'এই বিভাগে যান' : 'Go to Section'}
                          >
                            <span className="hidden sm:inline">{lang === 'bn' ? 'দেখুন' : 'View'}</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
