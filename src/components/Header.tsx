import React, { useState, useRef, useEffect } from 'react';
import { useFinance } from '../context/FinanceContext';
import {
  CloudUpload,
  Globe2,
  Eye,
  EyeOff,
  Sun,
  Moon,
  Bell,
  Lock,
  ShieldCheck,
  Palette,
  SlidersHorizontal,
  Play,
  RefreshCw,
  Menu,
  Search,
  AlertTriangle,
  Copy,
  Check,
  LogOut,
} from 'lucide-react';
import { LiveGreetingClock } from './Common/LiveGreetingClock';
import { NAV_SECTION_ITEMS } from './Layout/Sidebar';

interface HeaderProps {
  onOpenSidebar?: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onOpenSidebar }) => {
  const {
    lang,
    setLang,
    activeSection,
    setIsBackupModalOpen,
    isPrivacyMode,
    togglePrivacyMode,
    theme,
    toggleTheme,
    setIsAlertsOpen,
    unreadAlertsCount,
    markAlertsAsSeen,
    isAlertSeen,
    smartAlerts,
    setIsUniversalSearchOpen,
    isPinEnabled,
    setIsPinModalOpen,
    isCloudOwnerVerified,
    isCloudAuthLoading,
    cloudSyncError,
    cloudSyncErrorDetail,
    isCloudSynced,
    isCloudSyncing,
    hasPendingLocalSync,
    lastCloudSyncTime,
    syncWithCloudNow,
    signOutFromCloud,
    setIsWelcomeIntroOpen,
    setIsThemeModalOpen,
    themePrefs,
  } = useFinance();

  const [justSynced, setJustSynced] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isSyncErrOpen, setIsSyncErrOpen] = useState(false);
  const [copiedErr, setCopiedErr] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const syncErrRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setIsMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [isMenuOpen]);

  useEffect(() => {
    if (!isSyncErrOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (syncErrRef.current && !syncErrRef.current.contains(e.target as Node)) {
        setIsSyncErrOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsSyncErrOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [isSyncErrOpen]);

  useEffect(() => {
    if (!cloudSyncError && isSyncErrOpen) {
      setIsSyncErrOpen(false);
    }
  }, [cloudSyncError, isSyncErrOpen]);

  const handleSyncClick = async () => {
    if (!isCloudOwnerVerified) {
      setIsPinModalOpen(true);
      return;
    }
    if (cloudSyncError) {
      setIsSyncErrOpen((prev) => !prev);
      return;
    }
    if (isCloudSyncing) return;
    const ok = await syncWithCloudNow(true);
    if (ok) {
      setJustSynced(true);
      setTimeout(() => setJustSynced(false), 2000);
    }
  };

  const handleCopySyncError = async () => {
    const text = [cloudSyncError, cloudSyncErrorDetail].filter(Boolean).join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedErr(true);
      setTimeout(() => setCopiedErr(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const hasUnreadOverdueAlerts = smartAlerts.some((a) => a.isOverdue && !isAlertSeen(a.id, true));

  const currentNav =
    NAV_SECTION_ITEMS.find(
      (item) =>
        item.id === activeSection ||
        (item.id === 'kuwait-personal' && activeSection === 'kuwait-extra-income')
    ) || NAV_SECTION_ITEMS[0];
  const ActiveIcon = currentNav.icon;

  return (
    <header className="sticky top-0 lg:top-3 lg:mx-6 lg:mt-3 lg:rounded-2xl z-30 bg-white/50 dark:bg-slate-900/45 backdrop-blur-2xl backdrop-saturate-150 border-b lg:border border-white/80 dark:border-white/15 shadow-[0_10px_30px_-10px_rgba(15,23,42,0.10),inset_0_1px_0_rgba(255,255,255,0.9)] dark:shadow-[0_12px_32px_-12px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.15)] no-print transition-colors duration-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-5 py-2.5 flex items-center justify-between gap-4">
        {/* Left Zone: Mobile Drawer Trigger + Brand OR Desktop Active Section Context */}
        <div className="flex items-center gap-3 min-w-0">
          {/* Mobile Hamburger Trigger */}
          <button
            type="button"
            onClick={onOpenSidebar}
            aria-label={lang === 'bn' ? 'মেনু খুলুন' : 'Open menu'}
            className="lg:hidden w-10 h-10 rounded-xl flex items-center justify-center text-slate-700 dark:text-slate-200 bg-slate-100/90 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200/80 dark:border-slate-700 cursor-pointer shrink-0 transition-colors"
          >
            <Menu className="w-5 h-5" />
          </button>

          {/* Mobile Compact Brand */}
          <div className="flex lg:hidden items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-lg border border-emerald-500/30 overflow-hidden shrink-0 bg-white dark:bg-slate-800 p-0.5">
              <img
                src="/assets/aistudio/Hisabify_Personal_Finance_Logo_dcec8d4f.png"
                alt="Hisab Kitab Logo"
                className="w-full h-full object-contain rounded-md"
              />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm font-extrabold tracking-tight text-slate-900 dark:text-white leading-tight truncate">
                {lang === 'bn' ? 'হিসাব কিতাব' : 'Hisab Kitab'}
              </h1>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium truncate">
                {lang === 'bn' ? currentNav.labelBn : currentNav.labelEn}
              </p>
            </div>
          </div>

          {/* Desktop Active Section Header */}
          <div className="hidden lg:flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80 flex items-center justify-center shrink-0">
              <ActiveIcon className={`w-4 h-4 ${currentNav.iconColor}`} />
            </div>
            <h1 className="text-base font-bold tracking-tight text-slate-900 dark:text-white truncate">
              {lang === 'bn' ? currentNav.labelBn : currentNav.labelEn}
            </h1>
          </div>
        </div>

        {/* Center Zone: Minimal Live Greeting (Desktop XL Only) */}
        <div className="hidden xl:flex items-center justify-center">
          <LiveGreetingClock
            lang={lang}
            userName={themePrefs.userName}
            profileTitle={themePrefs.profileTitle}
            onReplayIntro={() => setIsWelcomeIntroOpen(true)}
          />
        </div>

        {/* Right Zone: Cloud Sync + Utility Controls */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Live Sync Button + Error Popover */}
          <div className="relative" ref={syncErrRef}>
            <button
              onClick={handleSyncClick}
              disabled={isCloudSyncing}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-bold rounded-full transition-all border whitespace-nowrap cursor-pointer ${
              isCloudAuthLoading
                ? 'text-slate-500 dark:text-slate-400 bg-slate-100/80 dark:bg-slate-800/80 border-slate-200/80 dark:border-slate-700/80'
                : !isCloudOwnerVerified
                ? 'text-amber-700 dark:text-amber-300 bg-amber-50/80 dark:bg-amber-950/50 hover:bg-amber-100/80 border-amber-200/80 dark:border-amber-800/70'
                : cloudSyncError
                ? 'text-rose-700 dark:text-rose-300 bg-rose-50/80 dark:bg-rose-950/50 border-rose-200/80 dark:border-rose-800/70'
                : hasPendingLocalSync
                ? 'text-amber-700 dark:text-amber-300 bg-amber-50/80 dark:bg-amber-950/50 border-amber-200/80 dark:border-amber-800/70'
                : justSynced && isCloudSynced
                ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                : 'text-slate-700 dark:text-slate-200 bg-slate-100/80 dark:bg-slate-800/80 hover:bg-slate-200/70 dark:hover:bg-slate-700/80 border-slate-200/80 dark:border-slate-700/80'
            }`}
            title={
              !isCloudOwnerVerified
                ? lang === 'bn'
                  ? 'মোবাইল ও পিসিতে সিঙ্ক করতে Google অ্যাকাউন্টে সাইন-ইন করুন'
                  : 'Sign in with Google to sync mobile & PC'
                : cloudSyncError
                ? cloudSyncError
                : hasPendingLocalSync
                ? lang === 'bn'
                  ? 'লোকাল পরিবর্তন ক্লাউডে সিঙ্ক বাকি (ক্লিক করে সিঙ্ক করুন)'
                  : 'Pending local changes (Click to sync)'
                : lang === 'bn'
                ? `ক্লাউড সিঙ্ক সক্রিয়${lastCloudSyncTime ? ` (${lastCloudSyncTime.toLocaleTimeString()})` : ''} — ক্লিক করে এখনই রিফ্রেশ করুন`
                : `Cloud Sync Active${lastCloudSyncTime ? ` (${lastCloudSyncTime.toLocaleTimeString()})` : ''} — Click to refresh`
            }
          >
            {isCloudAuthLoading ? (
              <span>...</span>
            ) : !isCloudOwnerVerified ? (
              <>
                <Lock className="w-3 h-3 shrink-0" />
                <span>{lang === 'bn' ? 'সাইন-ইন' : 'Login'}</span>
              </>
            ) : isCloudSyncing ? (
              <>
                <RefreshCw className="w-3 h-3 shrink-0 animate-spin text-emerald-600 dark:text-emerald-400" />
                <span>{lang === 'bn' ? 'সিঙ্ক হচ্ছে...' : 'Syncing...'}</span>
              </>
            ) : (
              <>
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    justSynced && isCloudSynced
                      ? 'bg-white'
                      : cloudSyncError
                      ? 'bg-rose-500'
                      : hasPendingLocalSync
                      ? 'bg-amber-500'
                      : 'bg-emerald-500'
                  }`}
                />
                <span>
                  {cloudSyncError
                    ? lang === 'bn'
                      ? 'সিঙ্ক ত্রুটি'
                      : 'Sync Err'
                    : hasPendingLocalSync
                    ? lang === 'bn'
                      ? 'সিঙ্ক বাকি'
                      : 'Pending'
                    : justSynced && isCloudSynced
                    ? lang === 'bn'
                      ? 'সিঙ্কড!'
                      : 'Synced!'
                    : lang === 'bn'
                    ? 'সিঙ্কড'
                    : 'Synced'}
                </span>
              </>
            )}
            </button>

            {isSyncErrOpen && cloudSyncError && (
              <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-rose-200 dark:border-rose-800/80 p-3.5 z-50 text-left space-y-2.5">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                  <div className="min-w-0 space-y-1">
                    <p className="text-xs font-bold text-rose-700 dark:text-rose-300">
                      {lang === 'bn' ? 'ক্লাউড সিঙ্ক ত্রুটি' : 'Cloud Sync Error'}
                    </p>
                    <p className="text-[11px] leading-relaxed text-slate-700 dark:text-slate-200 break-words">
                      {cloudSyncError}
                    </p>
                  </div>
                </div>

                {cloudSyncErrorDetail && (
                  <div className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-[10px] text-slate-700 dark:text-slate-300 break-all select-all">
                    {cloudSyncErrorDetail}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  <button
                    type="button"
                    disabled={isCloudSyncing}
                    onClick={async () => {
                      const ok = await syncWithCloudNow(true);
                      if (ok) {
                        setIsSyncErrOpen(false);
                        setJustSynced(true);
                        setTimeout(() => setJustSynced(false), 2000);
                      }
                    }}
                    className="flex-1 px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <RefreshCw className={`w-3 h-3 ${isCloudSyncing ? 'animate-spin' : ''}`} />
                    <span>{lang === 'bn' ? 'আবার চেষ্টা করুন' : 'Retry'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleCopySyncError}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-semibold flex items-center gap-1 cursor-pointer border border-slate-200 dark:border-slate-700"
                  >
                    {copiedErr ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedErr ? (lang === 'bn' ? 'কপি হয়েছে' : 'Copied') : (lang === 'bn' ? 'কপি' : 'Copy')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={async () => {
                      setIsSyncErrOpen(false);
                      await signOutFromCloud();
                      setIsPinModalOpen(true);
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/50 hover:bg-amber-100 dark:hover:bg-amber-900/50 text-amber-800 dark:text-amber-300 text-[11px] font-semibold flex items-center gap-1 cursor-pointer border border-amber-200 dark:border-amber-800/70"
                    title={lang === 'bn' ? 'সাইন-আউট করে আবার লগইন করুন' : 'Sign out and login again'}
                  >
                    <LogOut className="w-3 h-3" />
                    <span>{lang === 'bn' ? 'লগইন' : 'Re-login'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Action Utility Cluster */}
          <div className="relative" ref={menuRef}>
            <div className="flex items-center gap-0.5 bg-slate-100/85 dark:bg-slate-800/85 p-1 rounded-full border border-slate-200/80 dark:border-slate-700/70">
              {/* Mobile Quick Search */}
              <button
                onClick={() => setIsUniversalSearchOpen(true)}
                className="lg:hidden p-1.5 rounded-full text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white dark:hover:bg-slate-700 transition-all cursor-pointer"
                title={lang === 'bn' ? 'খুঁজুন' : 'Search'}
              >
                <Search className="w-3.5 h-3.5" />
              </button>

              {/* Privacy Toggle */}
              <button
                onClick={togglePrivacyMode}
                className={`p-1.5 rounded-full transition-all cursor-pointer ${
                  isPrivacyMode
                    ? 'bg-amber-500 text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white dark:hover:bg-slate-700'
                }`}
                title={
                  isPrivacyMode
                    ? lang === 'bn' ? 'ব্যালেন্স দেখুন' : 'Show balances'
                    : lang === 'bn' ? 'ব্যালেন্স লুকান' : 'Hide balances'
                }
              >
                {isPrivacyMode ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </button>

              {/* Alerts Bell */}
              <button
                onClick={() => {
                  markAlertsAsSeen();
                  setIsAlertsOpen(true);
                }}
                className="relative p-1.5 rounded-full text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white dark:hover:bg-slate-700 transition-all cursor-pointer"
                title={lang === 'bn' ? 'স্মার্ট অ্যালার্ট' : 'Smart Alerts'}
              >
                <Bell className={`w-3.5 h-3.5 ${unreadAlertsCount > 0 ? 'text-amber-600 dark:text-amber-400' : ''}`} />
                {unreadAlertsCount > 0 && (
                  <span
                    className={`absolute top-0.5 right-0.5 w-2 h-2 rounded-full ring-2 ring-white dark:ring-slate-800 ${
                      hasUnreadOverdueAlerts ? 'bg-rose-600' : 'bg-amber-500'
                    }`}
                  />
                )}
              </button>

              {/* Cloud Backup */}
              <button
                onClick={() => setIsBackupModalOpen(true)}
                className="p-1.5 rounded-full text-slate-600 dark:text-slate-300 hover:text-emerald-700 dark:hover:text-emerald-400 hover:bg-white dark:hover:bg-slate-700 transition-all cursor-pointer"
                title={lang === 'bn' ? 'ব্যাকআপ ও রিস্টোর' : 'Backup & Restore'}
              >
                <CloudUpload className="w-3.5 h-3.5" />
              </button>

              {/* Settings Popover Trigger */}
              <button
                onClick={() => setIsMenuOpen((prev) => !prev)}
                className={`relative p-1.5 rounded-full transition-all cursor-pointer ${
                  isMenuOpen
                    ? 'bg-emerald-700 text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white dark:hover:bg-slate-700'
                }`}
                title={lang === 'bn' ? 'সেটিংস ও ডিজাইন' : 'Settings & Appearance'}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                {!isPinEnabled && !isMenuOpen && (
                  <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-amber-500" />
                )}
              </button>
            </div>

            {/* Minimal Floating Settings & Appearance Dropdown */}
            {isMenuOpen && (
              <div className="absolute right-0 mt-2 w-60 bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200/90 dark:border-slate-700/80 p-1.5 z-50 animate-fade-in">
                <button
                  onClick={() => {
                    setIsMenuOpen(false);
                    setIsThemeModalOpen(true);
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    <Palette className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span>{lang === 'bn' ? 'প্রোফাইল, থিম ও ফন্ট' : 'Profile, Theme & Font'}</span>
                  </span>
                </button>

                <button
                  onClick={() => {
                    toggleTheme();
                    setIsMenuOpen(false);
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    {theme === 'dark' ? (
                      <Sun className="w-4 h-4 text-amber-500" />
                    ) : (
                      <Moon className="w-4 h-4 text-indigo-500" />
                    )}
                    <span>
                      {theme === 'dark'
                        ? lang === 'bn'
                          ? 'লাইট মোড চালু করুন'
                          : 'Switch to Light Mode'
                        : lang === 'bn'
                        ? 'ডার্ক মোড চালু করুন'
                        : 'Switch to Dark Mode'}
                    </span>
                  </span>
                </button>

                <button
                  onClick={() => {
                    setIsMenuOpen(false);
                    setIsPinModalOpen(true);
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    {isPinEnabled ? (
                      <Lock className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <ShieldCheck className="w-4 h-4 text-amber-500" />
                    )}
                    <span>{lang === 'bn' ? 'সিকিউরিটি ও পিন লক' : 'Security & PIN Lock'}</span>
                  </span>
                  <span
                    className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md ${
                      isPinEnabled
                        ? 'bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300'
                        : 'bg-amber-50 dark:bg-amber-950 text-amber-700 dark:text-amber-300'
                    }`}
                  >
                    {isPinEnabled ? 'ON' : 'OFF'}
                  </span>
                </button>

                <button
                  onClick={() => {
                    setLang(lang === 'bn' ? 'en' : 'bn');
                    setIsMenuOpen(false);
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    <Globe2 className="w-4 h-4 text-slate-500" />
                    <span>{lang === 'bn' ? 'ভাষা পরিবর্তন' : 'Language'}</span>
                  </span>
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                    {lang === 'bn' ? 'বাংলা → ENG' : 'ENG → বাংলা'}
                  </span>
                </button>

                <div className="my-1 border-t border-slate-100 dark:border-slate-800" />

                <button
                  onClick={() => {
                    setIsMenuOpen(false);
                    setIsWelcomeIntroOpen(true);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-slate-200 transition-colors cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'ওয়েলকাম স্লাইড দেখুন' : 'Replay Welcome Intro'}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
