/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { FinanceProvider, useFinance } from './context/FinanceContext';
import { Header } from './components/Header';
import { Sidebar } from './components/Layout/Sidebar';
import { BangladeshBankingView } from './components/BangladeshBanking/BangladeshBankingView';
import { DashboardView } from './components/Dashboard/DashboardView';
import { KuwaitPersonalView } from './components/KuwaitPersonal/KuwaitPersonalView';
import { BossSalaryView } from './components/BossSalary/BossSalaryView';
import { EmdadBhaiView } from './components/EmdadBhai/EmdadBhaiView';
import { OfficeCashView } from './components/OfficeCash/OfficeCashView';
import { KuwaitExtraIncomeView } from './components/KuwaitExtraIncome/KuwaitExtraIncomeView';
import { KuwaitAmanatView } from './components/Amanat/KuwaitAmanatView';
import { SavingsPortfolioView } from './components/SavingsPortfolio/SavingsPortfolioView';
import { ReportsView } from './components/Reports/ReportsView';
import { QuickAddModal } from './components/QuickAddModal';
import { BackupRestoreModal } from './components/BackupRestoreModal';
import { CategoryManagerModal } from './components/CategoryManagerModal';
import { CurrencyConverterModal } from './components/Common/CurrencyConverterModal';
import { SmartAlertsModal } from './components/Common/SmartAlertsModal';
import { OfflineIndicator } from './components/Common/OfflineIndicator';
import { UniversalSearchModal } from './components/Common/UniversalSearchModal';
import { PinLockScreen } from './components/Security/PinLockScreen';
import { SecurityPinModal } from './components/Security/SecurityPinModal';
import { WelcomeIntroScreen } from './components/Common/WelcomeIntroScreen';
import { ThemeCustomizer } from './components/Theme/ThemeCustomizer';
import { Plus, Tags, CloudUpload, Cloud, RefreshCw, AlertTriangle, X } from 'lucide-react';

const MainAppContent: React.FC = () => {
  const {
    activeSection,
    lang,
    setIsQuickAddOpen,
    setIsCategoryModalOpen,
    setIsBackupModalOpen,
    isUniversalSearchOpen,
    setIsUniversalSearchOpen,
    isPinEnabled,
    isAppLocked,
    isWelcomeIntroOpen,
    setIsWelcomeIntroOpen,
    setIsThemeModalOpen,
    isCloudAuthLoading,
    isCloudOwnerVerified,
    cloudSyncError,
    cloudSyncErrorDetail,
    isCloudSyncing,
    signInToCloud,
    syncWithCloudNow,
    setIsPinModalOpen,
  } = useFinance();

  const [isSyncBannerDismissed, setIsSyncBannerDismissed] = React.useState(false);
  const [isSigningInQuick, setIsSigningInQuick] = React.useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = React.useState(false);

  React.useEffect(() => {
    if (cloudSyncError) {
      setIsSyncBannerDismissed(false);
    }
  }, [cloudSyncError]);

  const handleQuickCloudSignIn = async () => {
    setIsSigningInQuick(true);
    try {
      await signInToCloud();
    } catch {
      setIsPinModalOpen(true);
    } finally {
      setIsSigningInQuick(false);
    }
  };

  return (
    <div className="relative min-h-screen w-full max-w-full overflow-x-clip bg-[#eef5fb] dark:bg-[#060b16] text-slate-900 dark:text-slate-100 flex font-sans transition-colors duration-200">
      {/* Soft Pastel Ambient Aura Layer (gives Liquid Glass panels authentic color refraction) */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0 no-print" aria-hidden="true">
        <div className="absolute -top-28 -left-24 w-[460px] h-[460px] rounded-full bg-emerald-200/60 dark:bg-emerald-500/15 blur-[100px]" />
        <div className="absolute top-[28%] left-12 w-[380px] h-[380px] rounded-full bg-sky-200/65 dark:bg-cyan-500/12 blur-[110px]" />
        <div className="absolute -bottom-24 -left-16 w-[440px] h-[440px] rounded-full bg-indigo-200/55 dark:bg-indigo-500/15 blur-[110px]" />
        <div className="absolute -top-20 right-[12%] w-[420px] h-[420px] rounded-full bg-teal-100/60 dark:bg-teal-500/10 blur-[120px]" />
        <div className="absolute bottom-[8%] right-[8%] w-[360px] h-[360px] rounded-full bg-rose-100/45 dark:bg-violet-500/10 blur-[120px]" />
      </div>

      {/* Security Fullscreen PIN Lock */}
      {isPinEnabled && isAppLocked && <PinLockScreen />}

      {/* Left Side Panel Navigation (Desktop Fixed + Mobile Drawer) */}
      <Sidebar
        isMobileOpen={isMobileSidebarOpen}
        onClose={() => setIsMobileSidebarOpen(false)}
      />

      {/* Right Content Shell */}
      <div className="relative z-10 flex-1 min-w-0 flex flex-col min-h-screen">
        {/* Top Utility Header */}
        <Header onOpenSidebar={() => setIsMobileSidebarOpen(true)} />

      {/* Live Cloud Sync Alert Strip (Alerts mobile/PC if signed out or sync error occurs) */}
      {!isCloudAuthLoading && (!isCloudOwnerVerified || cloudSyncError) && !isSyncBannerDismissed && (
        <div className="no-print border-b border-amber-200/80 dark:border-amber-800/60 bg-amber-50/90 dark:bg-amber-950/40 px-4 sm:px-6 py-2">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-amber-900 dark:text-amber-200 font-medium min-w-0">
              {cloudSyncError ? (
                <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
              ) : (
                <Cloud className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              )}
              <div className="min-w-0 space-y-0.5">
                <span className="block whitespace-normal break-words">
                  {cloudSyncError
                    ? cloudSyncError
                    : lang === 'bn'
                    ? 'মোবাইল ও পিসিতে রিয়েল-টাইমে একই হিসাব দেখতে আপনার Google অ্যাকাউন্ট দিয়ে সিঙ্ক চালু করুন।'
                    : 'Sign in with Google on this device to keep Mobile & PC balances synced in real time.'}
                </span>
                {cloudSyncError && cloudSyncErrorDetail && (
                  <span className="block font-mono text-[10px] text-rose-700/90 dark:text-rose-300/90 break-all select-all">
                    {cloudSyncErrorDetail}
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {!isCloudOwnerVerified ? (
                <button
                  type="button"
                  disabled={isSigningInQuick}
                  onClick={handleQuickCloudSignIn}
                  className="px-3 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white font-bold text-[11px] cursor-pointer transition-colors shadow-2xs"
                >
                  {isSigningInQuick
                    ? lang === 'bn'
                      ? 'সাইন-ইন হচ্ছে...'
                      : 'Signing in...'
                    : lang === 'bn'
                    ? 'সিঙ্ক চালু করুন'
                    : 'Enable Live Sync'}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={isCloudSyncing}
                  onClick={() => syncWithCloudNow(true)}
                  className="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white font-bold text-[11px] flex items-center gap-1 cursor-pointer transition-colors shadow-2xs"
                >
                  <RefreshCw className={`w-3 h-3 ${isCloudSyncing ? 'animate-spin' : ''}`} />
                  <span>{lang === 'bn' ? 'পুনরায় সিঙ্ক করুন' : 'Retry Sync'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsSyncBannerDismissed(true)}
                className="p-1 text-amber-700/70 dark:text-amber-300/70 hover:text-amber-900 dark:hover:text-white cursor-pointer"
                aria-label="Dismiss"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Viewport Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 pb-20 overflow-x-clip">
        {activeSection === 'dashboard' && <DashboardView />}
        {activeSection === 'bd-bank' && <BangladeshBankingView />}
        {activeSection === 'boss-salary' && <BossSalaryView />}
        {activeSection === 'emdad-expense' && <EmdadBhaiView />}
        {activeSection === 'office-cash' && <OfficeCashView />}
        {activeSection === 'kuwait-personal' && <KuwaitPersonalView />}
        {activeSection === 'kuwait-extra-income' && <KuwaitPersonalView initialTab="extra-income" />}
        {activeSection === 'kuwait-amanat' && <KuwaitAmanatView />}
        {activeSection === 'savings-portfolio' && <SavingsPortfolioView />}
        {activeSection === 'reports' && <ReportsView />}
      </main>

      {/* Floating Action Buttons for Rapid Mobile/Desktop Entry */}
      <div className="fixed bottom-5 right-5 z-30 flex flex-col items-end gap-2.5 no-print">
        <button
          onClick={() => setIsCategoryModalOpen(true)}
          className="w-10 h-10 rounded-full bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 shadow-md border border-slate-300 dark:border-slate-700 flex items-center justify-center transition-all hover:scale-105 cursor-pointer"
          title={lang === 'bn' ? 'ক্যাটাগরি ম্যানেজমেন্ট' : 'Manage Categories'}
        >
          <Tags className="w-4 h-4 text-slate-700 dark:text-slate-300" />
        </button>

        <button
          onClick={() => setIsQuickAddOpen(true)}
          className="flex items-center gap-2 px-4 py-3 rounded-full bg-emerald-700 hover:bg-emerald-800 text-white shadow-lg transition-all hover:scale-105 font-bold text-xs cursor-pointer"
          title={lang === 'bn' ? 'দ্রুত লেনদেন এন্ট্রি' : 'Quick Financial Entry'}
        >
          <Plus className="w-5 h-5" />
          <span className="hidden sm:inline">{lang === 'bn' ? 'নতুন এন্ট্রি' : 'Quick Add'}</span>
        </button>
      </div>

      {/* Modals & Offline Toast */}
      <QuickAddModal />
      <BackupRestoreModal />
      <CategoryManagerModal />
      <CurrencyConverterModal />
      <SmartAlertsModal />
      <UniversalSearchModal
        isOpen={isUniversalSearchOpen}
        onClose={() => setIsUniversalSearchOpen(false)}
      />
      <SecurityPinModal />
      <ThemeCustomizer />
      <OfflineIndicator lang={lang} />
      <WelcomeIntroScreen
        isOpen={isWelcomeIntroOpen}
        onClose={() => setIsWelcomeIntroOpen(false)}
        lang={lang}
      />

      {/* Quiet Liquid Glass Footer */}
      <footer className="bg-white/55 dark:bg-slate-900/50 backdrop-blur-xl border-t border-white/75 dark:border-white/10 py-6 mt-auto text-xs text-slate-600 dark:text-slate-400 no-print transition-colors duration-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg border border-emerald-500/30 overflow-hidden bg-white dark:bg-slate-800 p-0.5 shrink-0 shadow-2xs">
              <img
                src="/assets/aistudio/Hisabify_Personal_Finance_Logo_dcec8d4f.png"
                alt="Hisabify Logo"
                className="w-full h-full object-contain rounded-md"
              />
            </div>
            <div>
              <p className="font-semibold text-slate-700 dark:text-slate-200">
                {lang === 'bn' ? 'হিসাব কিতাব - ব্যক্তিগত ও কর্মক্ষেত্রের নির্ভুল হিসাবরক্ষক' : 'Hisab Kitab Finance Manager'}
              </p>
              <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5">
                {lang === 'bn'
                  ? 'অফলাইন ও স্বয়ংক্রিয় লোকাল সেভ। ডাটা স্থায়ীভাবে সুরক্ষিত রাখতে ড্রাইভ ব্যাকআপ নিন।'
                  : 'Offline-first personal financial manager with cloud backup.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 text-xs">
            <button
              onClick={() => setIsThemeModalOpen(true)}
              className="text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
            >
              {lang === 'bn' ? 'থিম ও ফন্ট' : 'Theme & Fonts'}
            </button>
            <span className="text-slate-300 dark:text-slate-700">·</span>
            <button
              onClick={() => setIsCategoryModalOpen(true)}
              className="text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
            >
              {lang === 'bn' ? 'ক্যাটাগরি কাস্টমাইজ' : 'Custom Categories'}
            </button>
            <span className="text-slate-300 dark:text-slate-700">·</span>
            <button
              onClick={() => setIsBackupModalOpen(true)}
              className="text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors flex items-center gap-1 cursor-pointer"
            >
              <CloudUpload className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>{lang === 'bn' ? 'ড্রাইভ ব্যাকআপ' : 'Drive Backup'}</span>
            </button>
          </div>
        </div>
      </footer>
      </div>
    </div>
  );
};

export default function App() {
  return (
    <FinanceProvider>
      <MainAppContent />
    </FinanceProvider>
  );
}
