import React, { useEffect } from 'react';
import { useFinance } from '../../context/FinanceContext';
import {
  LayoutDashboard,
  Landmark,
  Briefcase,
  UserCheck,
  Banknote,
  Coins,
  PiggyBank,
  BarChart3,
  Plus,
  Search,
  X,
  ChevronRight,
  ShieldCheck,
} from 'lucide-react';
import { AccountSection } from '../../types/finance';

export interface NavSectionItem {
  id: AccountSection;
  labelBn: string;
  labelEn: string;
  icon: React.ElementType;
  iconColor: string;
  iconTintBg: string;
  activeGlow: string;
}

export const NAV_SECTION_ITEMS: NavSectionItem[] = [
  {
    id: 'dashboard',
    labelBn: 'ড্যাশবোর্ড',
    labelEn: 'Dashboard',
    icon: LayoutDashboard,
    iconColor: 'text-indigo-600 dark:text-indigo-400',
    iconTintBg: 'bg-indigo-500/10 dark:bg-indigo-400/15',
    activeGlow: 'from-indigo-500 to-violet-600 shadow-indigo-500/30',
  },
  {
    id: 'bd-bank',
    labelBn: 'বাংলাদেশের ব্যাংকের হিসাব বিবরনী',
    labelEn: 'BD Bank Accounts',
    icon: Landmark,
    iconColor: 'text-teal-600 dark:text-teal-400',
    iconTintBg: 'bg-teal-500/10 dark:bg-teal-400/15',
    activeGlow: 'from-teal-500 to-emerald-600 shadow-teal-500/30',
  },
  {
    id: 'boss-salary',
    labelBn: 'শাকের ভাই এর বেতন হিসাব',
    labelEn: 'Shaker Bhai Salary',
    icon: Briefcase,
    iconColor: 'text-amber-600 dark:text-amber-400',
    iconTintBg: 'bg-amber-500/10 dark:bg-amber-400/15',
    activeGlow: 'from-amber-500 to-orange-600 shadow-amber-500/30',
  },
  {
    id: 'emdad-expense',
    labelBn: 'ইমদাদ ভাই এর হিসাব',
    labelEn: 'Emdad Bhai Expenses',
    icon: UserCheck,
    iconColor: 'text-orange-600 dark:text-orange-400',
    iconTintBg: 'bg-orange-500/10 dark:bg-orange-400/15',
    activeGlow: 'from-orange-500 to-rose-500 shadow-orange-500/30',
  },
  {
    id: 'office-cash',
    labelBn: 'অফিস ডেইলি ক্যাশ',
    labelEn: 'Office Daily Cash',
    icon: Banknote,
    iconColor: 'text-emerald-600 dark:text-emerald-400',
    iconTintBg: 'bg-emerald-500/10 dark:bg-emerald-400/15',
    activeGlow: 'from-emerald-500 to-teal-600 shadow-emerald-500/30',
  },
  {
    id: 'kuwait-personal',
    labelBn: 'কুয়েত এর পার্সোনাল হিসাব',
    labelEn: 'Kuwait Personal',
    icon: Coins,
    iconColor: 'text-rose-600 dark:text-rose-400',
    iconTintBg: 'bg-rose-500/10 dark:bg-rose-400/15',
    activeGlow: 'from-rose-500 to-pink-600 shadow-rose-500/30',
  },
  {
    id: 'kuwait-amanat',
    labelBn: 'কুয়েত আমানত (জমা-খরচ)',
    labelEn: 'Kuwait Amanat Funds',
    icon: ShieldCheck,
    iconColor: 'text-sky-600 dark:text-sky-400',
    iconTintBg: 'bg-sky-500/10 dark:bg-sky-400/15',
    activeGlow: 'from-sky-500 to-indigo-600 shadow-sky-500/30',
  },
  {
    id: 'savings-portfolio',
    labelBn: 'ডিপিএস ও ইন্সুরেন্স',
    labelEn: 'DPS & Savings',
    icon: PiggyBank,
    iconColor: 'text-purple-600 dark:text-purple-400',
    iconTintBg: 'bg-purple-500/10 dark:bg-purple-400/15',
    activeGlow: 'from-purple-500 to-indigo-600 shadow-purple-500/30',
  },
  {
    id: 'reports',
    labelBn: 'মাসিক রিপোর্ট',
    labelEn: 'Reports',
    icon: BarChart3,
    iconColor: 'text-cyan-600 dark:text-cyan-400',
    iconTintBg: 'bg-cyan-500/10 dark:bg-cyan-400/15',
    activeGlow: 'from-cyan-500 to-sky-600 shadow-cyan-500/30',
  },
];

interface SidebarProps {
  isMobileOpen: boolean;
  onClose: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ isMobileOpen, onClose }) => {
  const {
    lang,
    activeSection,
    setActiveSection,
    setIsQuickAddOpen,
    setIsUniversalSearchOpen,
    themePrefs,
  } = useFinance();

  useEffect(() => {
    if (!isMobileOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [isMobileOpen, onClose]);

  const handleSelectSection = (id: AccountSection) => {
    setActiveSection(id);
    onClose();
  };

  const customSubtitle = themePrefs.profileTitle?.trim();

  const renderSidebarInner = (isMobile: boolean) => (
    <div className="relative flex flex-col h-full overflow-hidden text-slate-900 dark:text-slate-100">
      {/* Liquid Glass Specular Sheen & Subtle Internal Refraction */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <div className="absolute -top-20 -left-16 w-56 h-56 rounded-full bg-emerald-300/35 dark:bg-emerald-500/20 blur-3xl" />
        <div className="absolute top-[38%] -right-16 w-48 h-48 rounded-full bg-sky-300/35 dark:bg-cyan-500/15 blur-3xl" />
        <div className="absolute -bottom-16 -left-12 w-52 h-52 rounded-full bg-indigo-300/30 dark:bg-indigo-500/20 blur-3xl" />
        <div className="absolute inset-0 bg-gradient-to-br from-white/55 via-white/10 to-white/25 dark:from-white/[0.10] dark:via-transparent dark:to-white/[0.03]" />
        <div className="absolute inset-x-4 top-0 h-px bg-gradient-to-r from-transparent via-white/95 to-transparent dark:via-white/30" />
      </div>

      {/* Top Brand Zone */}
      <div className="relative z-10 px-4 pt-4 pb-3.5 border-b border-white/60 dark:border-white/10 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-2xl bg-white/80 dark:bg-slate-800/75 backdrop-blur-xl border border-white/90 dark:border-white/20 shadow-[0_6px_18px_-4px_rgba(15,23,42,0.12),inset_0_1px_1px_rgba(255,255,255,1)] dark:shadow-[0_6px_18px_-4px_rgba(0,0,0,0.5),inset_0_1px_1px_rgba(255,255,255,0.18)] overflow-hidden shrink-0 p-1">
            <img
              src="/assets/aistudio/Hisabify_Personal_Finance_Logo_dcec8d4f.png"
              alt="Hisab Kitab Logo"
              className="w-full h-full object-contain rounded-xl"
            />
          </div>
          <div className="min-w-0">
            <span className="block text-[15px] font-extrabold tracking-tight text-slate-900 dark:text-white leading-tight truncate">
              {lang === 'bn' ? 'হিসাব কিতাব' : 'Hisab Kitab'}
            </span>
            <p className="text-[11px] text-slate-600/90 dark:text-slate-300/80 font-medium truncate mt-0.5">
              {customSubtitle || (lang === 'bn' ? 'প্রতিদিনের হিসেব, প্রতিদিনের যত্ন' : 'Personal & Work Finance')}
            </p>
          </div>
        </div>

        {isMobile && (
          <button
            type="button"
            onClick={onClose}
            aria-label={lang === 'bn' ? 'মেনু বন্ধ করুন' : 'Close menu'}
            className="p-2 rounded-xl text-slate-700 dark:text-slate-200 bg-white/55 dark:bg-white/10 hover:bg-white/85 dark:hover:bg-white/20 border border-white/75 dark:border-white/15 backdrop-blur-md cursor-pointer shrink-0 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Navigation List */}
      <nav
        aria-label={lang === 'bn' ? 'প্রধান সেকশনসমূহ' : 'Main Navigation'}
        className="relative z-10 flex-1 overflow-y-auto px-3 py-3.5 space-y-1"
      >
        <p className="px-3 pb-1.5 text-[11px] font-semibold tracking-wide text-slate-600/80 dark:text-slate-400">
          {lang === 'bn' ? 'হিসাবের খাতসমূহ' : 'Accounts & Ledgers'}
        </p>

        {NAV_SECTION_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive =
            activeSection === item.id ||
            (item.id === 'kuwait-personal' && activeSection === 'kuwait-extra-income');
          const showDividerBefore = item.id === 'reports';

          return (
            <React.Fragment key={item.id}>
              {showDividerBefore && (
                <div className="my-2.5 mx-2 border-t border-white/60 dark:border-white/10" aria-hidden="true" />
              )}
              <button
                type="button"
                onClick={() => handleSelectSection(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`group w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-2xl text-left text-[13px] transition-all duration-150 cursor-pointer select-none border ${
                  isActive
                    ? 'font-bold bg-white/75 dark:bg-white/[0.16] text-slate-950 dark:text-white border-white/95 dark:border-white/30 backdrop-blur-xl shadow-[0_8px_24px_-6px_rgba(15,23,42,0.14),inset_0_1.5px_1px_rgba(255,255,255,1),inset_0_-1px_1px_rgba(255,255,255,0.45)] dark:shadow-[0_10px_28px_-8px_rgba(0,0,0,0.6),inset_0_1px_1px_rgba(255,255,255,0.28)]'
                    : 'font-semibold text-slate-700 dark:text-slate-200 border-transparent hover:bg-white/45 dark:hover:bg-white/[0.08] hover:border-white/75 dark:hover:border-white/15 hover:text-slate-950 dark:hover:text-white hover:shadow-[0_4px_14px_-6px_rgba(15,23,42,0.08),inset_0_1px_0_rgba(255,255,255,0.75)]'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0 flex-1">
                  <span
                    className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-105 ${
                      isActive
                        ? `bg-gradient-to-br ${item.activeGlow} text-white shadow-md ring-1 ring-white/40`
                        : `${item.iconTintBg} border border-white/80 dark:border-white/15 backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] dark:shadow-none`
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 ${isActive ? 'text-white' : item.iconColor}`}
                    />
                  </span>
                  <span className="truncate">{lang === 'bn' ? item.labelBn : item.labelEn}</span>
                </span>

                {isActive && (
                  <ChevronRight className="w-3.5 h-3.5 text-slate-500 dark:text-slate-300 shrink-0" />
                )}
              </button>
            </React.Fragment>
          );
        })}
      </nav>

      {/* Bottom Glass Action Dock */}
      <div className="relative z-10 p-3 border-t border-white/60 dark:border-white/10 bg-white/30 dark:bg-white/[0.03] backdrop-blur-md space-y-2 shrink-0">
        <button
          type="button"
          onClick={() => {
            onClose();
            setIsQuickAddOpen(true);
          }}
          className="w-full flex items-center justify-center gap-2 py-2.5 px-3.5 text-xs font-bold text-white bg-gradient-to-r from-emerald-600/95 to-teal-600/95 hover:from-emerald-500 hover:to-teal-500 rounded-2xl border border-white/40 dark:border-emerald-300/25 shadow-[0_10px_24px_-6px_rgba(5,150,105,0.45),inset_0_1px_1px_rgba(255,255,255,0.45)] transition-all duration-150 cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-4 h-4 shrink-0" />
          <span>{lang === 'bn' ? 'নতুন লেনদেন এন্ট্রি' : 'Quick Add Entry'}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onClose();
            setIsUniversalSearchOpen(true);
          }}
          className="w-full flex items-center justify-between py-2 px-3 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white/55 dark:bg-slate-800/45 hover:bg-white/85 dark:hover:bg-slate-800/75 border border-white/80 dark:border-white/15 rounded-2xl backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] dark:shadow-none transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2 truncate">
            <Search className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
            <span className="truncate">{lang === 'bn' ? 'সবকিছু খুঁজুন...' : 'Search ledger...'}</span>
          </span>
          <kbd className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-mono text-slate-500 dark:text-slate-300 bg-white/80 dark:bg-slate-900/70 rounded-md border border-white/90 dark:border-white/10">
            Ctrl K
          </kbd>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Floating Liquid Glass Left Side Panel */}
      <aside className="hidden lg:flex lg:flex-col lg:w-[272px] lg:shrink-0 lg:sticky lg:top-3 lg:h-[calc(100vh-1.5rem)] lg:ml-3 lg:my-3 lg:rounded-3xl bg-white/45 dark:bg-slate-900/45 backdrop-blur-2xl backdrop-saturate-150 border border-white/80 dark:border-white/15 shadow-[0_18px_48px_-14px_rgba(15,23,42,0.14),inset_0_1.5px_1px_rgba(255,255,255,0.95),inset_0_-1px_1px_rgba(255,255,255,0.4)] dark:shadow-[0_20px_54px_-14px_rgba(0,0,0,0.7),inset_0_1px_1px_rgba(255,255,255,0.2)] no-print z-30">
        {renderSidebarInner(false)}
      </aside>

      {/* Mobile / Tablet Slide-Over Liquid Glass Drawer */}
      {isMobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden no-print">
          <div
            className="fixed inset-0 bg-slate-950/40 backdrop-blur-sm"
            onClick={onClose}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[85vw] h-[calc(100%-1rem)] my-2 ml-2 rounded-3xl bg-white/60 dark:bg-slate-900/65 backdrop-blur-2xl backdrop-saturate-150 border border-white/85 dark:border-white/20 shadow-[0_24px_60px_-12px_rgba(15,23,42,0.28),inset_0_1.5px_1px_rgba(255,255,255,0.95)] dark:shadow-[0_24px_60px_-12px_rgba(0,0,0,0.75),inset_0_1px_1px_rgba(255,255,255,0.2)] z-10 overflow-hidden">
            {renderSidebarInner(true)}
          </aside>
        </div>
      )}
    </>
  );
};

