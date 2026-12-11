import type { User } from 'firebase/auth';
import { LogIn, LogOut, RefreshCw } from 'lucide-react';
import { motion } from 'motion/react';
import type { AppView } from '../types/pyq';

interface TopNavProps {
  logoUrl: string;
  activeView: AppView;
  onSelectView: (view: AppView) => void;
  user: User | null;
  authReady: boolean;
  isSyncing: boolean;
  onSignIn: () => void;
  onManualSync: () => void;
  onSignOut: () => void;
  sessionActive: boolean;
}

const NAV_ITEMS: Array<{ id: 'dashboard' | 'bank' | 'articles' | 'progress'; label: string }> = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'bank', label: 'PYQ Bank' },
  { id: 'articles', label: 'Articles' },
  { id: 'progress', label: 'Progress' },
];

export function TopNav({
  logoUrl,
  activeView,
  onSelectView,
  user,
  authReady,
  isSyncing,
  onSignIn,
  onManualSync,
  onSignOut,
  sessionActive,
}: TopNavProps) {
  const effectiveTab: 'dashboard' | 'bank' | 'articles' | 'progress' =
    activeView === 'dashboard'
      ? 'dashboard'
      : activeView === 'bank'
        ? 'bank'
        : activeView === 'articles'
          ? 'articles'
          : 'progress';

  return (
    <header className="sticky top-0 z-40 pt-safe-header border-b border-[#93C5FD]/[0.1] bg-[#02050E]/85 backdrop-blur-2xl">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 md:h-16 flex items-center justify-between gap-4 sm:gap-8">
        {/* Left Zone: Exact Civix Brand Logo + Wordmark */}
        <motion.button
          type="button"
          whileTap={{ scale: 0.96 }}
          onClick={() => onSelectView('dashboard')}
          className="flex items-center gap-2.5 text-left shrink-0 cursor-pointer min-h-[44px] pr-2"
        >
          <div className="w-8 h-8 rounded-lg overflow-hidden border border-[#3B82F6]/45 shrink-0 shadow-[0_0_16px_-4px_rgba(37,99,235,0.55)] bg-[#F1F5F9]">
            <img
              src={logoUrl}
              alt="Civix"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <span className="font-display text-lg sm:text-xl font-bold tracking-tight text-[#F1F5F9] whitespace-nowrap">
            Civix
          </span>
        </motion.button>

        {/* Center Zone: Desktop 3-Tab Navigation */}
        <nav
          aria-label="Primary Navigation"
          className="hidden md:flex items-center gap-6"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = effectiveTab === item.id && !sessionActive;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectView(item.id)}
                className={`relative min-h-[44px] py-2 text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isActive
                    ? 'text-[#60A5FA]'
                    : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                }`}
              >
                {item.label}
                {isActive && (
                  <motion.span
                    layoutId="civixDesktopActive"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-x-0 -bottom-2 h-[2px] bg-gradient-to-r from-[#1D4ED8] via-[#3B82F6] to-[#38BDF8] shadow-[0_0_14px_rgba(59,130,246,0.75)]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Right Zone: Account Sync Controls */}
        <div className="shrink-0 flex items-center gap-2">
          {!authReady ? (
            <span className="text-xs text-[#64748B] whitespace-nowrap">Syncing…</span>
          ) : user ? (
            <>
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={onManualSync}
                disabled={isSyncing}
                aria-label="Sync progress now"
                title="Sync progress with cloud"
                className="inline-flex items-center gap-1.5 min-h-[44px] px-3 text-xs font-medium text-[#38BDF8] bg-gradient-to-r from-[#0C4A6E]/35 to-[#1E3A8A]/30 border border-[#38BDF8]/35 rounded-xl hover:border-[#38BDF8]/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">{isSyncing ? 'Syncing…' : 'Sync'}</span>
              </motion.button>

              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={onSignOut}
                disabled={sessionActive}
                title={`Signed in as ${user.displayName || user.email || 'Learner'}. Tap to sign out.`}
                className="inline-flex items-center gap-2 min-h-[44px] px-3.5 text-xs sm:text-sm font-medium text-[#F1F5F9] bg-[#F1F5F9]/[0.05] border border-[#93C5FD]/[0.16] rounded-xl hover:bg-[#F1F5F9]/[0.09] hover:border-[#3B82F6]/50 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45"
              >
                <span className="max-w-[96px] sm:max-w-[140px] truncate">
                  {user.displayName?.split(' ')[0] || 'Account'}
                </span>
                <LogOut className="w-3.5 h-3.5 text-[#94A3B8]" />
              </motion.button>
            </>
          ) : (
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={onSignIn}
              disabled={isSyncing}
              className="inline-flex items-center gap-2 min-h-[44px] px-3.5 text-xs sm:text-sm font-medium text-[#93C5FD] bg-gradient-to-r from-[#1E3A8A]/45 to-[#0C4A6E]/35 border border-[#3B82F6]/45 rounded-xl hover:from-[#1D4ED8]/50 hover:to-[#0284C7]/40 hover:border-[#60A5FA]/65 transition-all whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              <LogIn className="w-4 h-4" />
              <span className="sm:hidden">{isSyncing ? 'Syncing…' : 'Sync'}</span>
              <span className="hidden sm:inline">
                {isSyncing ? 'Connecting…' : 'Sync with Google'}
              </span>
            </motion.button>
          )}
        </div>
      </div>
    </header>
  );
}
