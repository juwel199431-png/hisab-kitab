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
} from 'lucide-react';
import { AccountSection } from '../../types/finance';

export interface NavSectionItem {
  id: AccountSection;
  labelBn: string;
  labelEn: string;
  icon: React.ElementType;
  iconColor: string;
}

export const NAV_SECTION_ITEMS: NavSectionItem[] = [
  {
    id: 'dashboard',
    labelBn: 'ড্যাশবোর্ড',
    labelEn: 'Dashboard',
    icon: LayoutDashboard,
    iconColor: 'text-indigo-600 dark:text-indigo-400',
  },
  {
    id: 'bd-bank',
    labelBn: 'বাংলাদেশের ব্যাংকের হিসাব বিবরনী',
    labelEn: 'BD Bank Accounts',
    icon: Landmark,
    iconColor: 'text-teal-600 dark:text-teal-400',
  },
  {
    id: 'boss-salary',
    labelBn: 'শাকের ভাই এর বেতন হিসাব',
    labelEn: 'Shaker Bhai Salary',
    icon: Briefcase,
    iconColor: 'text-amber-600 dark:text-amber-400',
  },
  {
    id: 'emdad-expense',
    labelBn: 'ইমদাদ ভাই এর হিসাব',
    labelEn: 'Emdad Bhai Expenses',
    icon: UserCheck,
    iconColor: 'text-orange-600 dark:text-orange-400',
  },
  {
    id: 'office-cash',
    labelBn: 'অফিস ডেইলি ক্যাশ',
    labelEn: 'Office Daily Cash',
    icon: Banknote,
    iconColor: 'text-emerald-600 dark:text-emerald-400',
  },
  {
    id: 'kuwait-personal',
    labelBn: 'কুয়েত এর পার্সোনাল হিসাব',
    labelEn: 'Kuwait Personal',
    icon: Coins,
    iconColor: 'text-rose-600 dark:text-rose-400',
  },
  {
    id: 'savings-portfolio',
    labelBn: 'ডিপিএস ও ইন্সুরেন্স',
    labelEn: 'DPS & Savings',
    icon: PiggyBank,
    iconColor: 'text-purple-600 dark:text-purple-400',
  },
  {
    id: 'reports',
    labelBn: 'মাসিক রিপোর্ট',
    labelEn: 'Reports',
    icon: BarChart3,
    iconColor: 'text-cyan-600 dark:text-cyan-400',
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
    <div className="flex flex-col h-full bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">
      {/* Top Brand Zone */}
      <div className="px-4 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl shadow-xs border border-emerald-500/30 overflow-hidden shrink-0 bg-white dark:bg-slate-800 p-0.5">
            <img
              src="/assets/aistudio/Hisabify_Personal_Finance_Logo_dcec8d4f.png"
              alt="Hisab Kitab Logo"
              className="w-full h-full object-contain rounded-lg"
            />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-base font-extrabold tracking-tight text-slate-900 dark:text-white leading-none truncate">
                {lang === 'bn' ? 'হিসাব কিতাব' : 'Hisab Kitab'}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium truncate mt-0.5">
              {customSubtitle || (lang === 'bn' ? 'বাংলাদেশ ও কুয়েত হিসাব' : 'Personal & Work Finance')}
            </p>
          </div>
        </div>

        {isMobile && (
          <button
            type="button"
            onClick={onClose}
            aria-label={lang === 'bn' ? 'মেনু বন্ধ করুন' : 'Close menu'}
            className="p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Navigation List */}
      <nav
        aria-label={lang === 'bn' ? 'প্রধান সেকশনসমূহ' : 'Main Navigation'}
        className="flex-1 overflow-y-auto px-3 py-4 space-y-1"
      >
        <p className="px-3 pb-1.5 text-[11px] font-semibold text-slate-400 dark:text-slate-500">
          {lang === 'bn' ? 'হিসাবের খাতসমূহ' : 'Accounts & Ledgers'}
        </p>

        {NAV_SECTION_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive =
            activeSection === item.id ||
            (item.id === 'kuwait-personal' && activeSection === 'kuwait-extra-income');

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectSection(item.id)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left text-[13px] font-semibold transition-all cursor-pointer select-none ${
                isActive
                  ? 'bg-slate-900 dark:bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100/90 dark:hover:bg-slate-800/80 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Icon
                className={`w-4 h-4 shrink-0 ${
                  isActive ? 'text-white' : item.iconColor
                }`}
              />
              <span className="truncate">{lang === 'bn' ? item.labelBn : item.labelEn}</span>
            </button>
          );
        })}
      </nav>

      {/* Bottom Quick Action & Search */}
      <div className="p-3 border-t border-slate-100 dark:border-slate-800 space-y-2 shrink-0">
        <button
          type="button"
          onClick={() => {
            onClose();
            setIsQuickAddOpen(true);
          }}
          className="w-full flex items-center justify-center gap-2 py-2.5 px-3 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-xs transition-colors cursor-pointer whitespace-nowrap"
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
          className="w-full flex items-center justify-between py-2 px-3 text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/70 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200/80 dark:border-slate-700/70 rounded-xl transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2 truncate">
            <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className="truncate">{lang === 'bn' ? 'সবকিছু খুঁজুন...' : 'Search ledger...'}</span>
          </span>
          <kbd className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-mono text-slate-400 bg-white dark:bg-slate-900 rounded border border-slate-200 dark:border-slate-700">
            Ctrl K
          </kbd>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Permanent Left Side Panel */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 no-print z-30">
        {renderSidebarInner(false)}
      </aside>

      {/* Mobile / Tablet Slide-Over Left Side Drawer */}
      {isMobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden no-print">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={onClose}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[85vw] h-full bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 shadow-2xl z-10">
            {renderSidebarInner(true)}
          </aside>
        </div>
      )}
    </>
  );
};
