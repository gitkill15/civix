import type { User } from 'firebase/auth';
import { LogIn, LogOut } from 'lucide-react';
import { motion } from 'motion/react';
import type { AppView } from '../types/pyq';

interface TopNavProps {
  logoUrl: string;
  activeView: AppView;
  onSelectView: (view: AppView) => void;
  user: User | null;
  authReady: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  sessionActive: boolean;
}

const NAV_ITEMS: Array<{ id: 'dashboard' | 'bank' | 'progress'; label: string }> = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'bank', label: 'PYQ Bank' },
  { id: 'progress', label: 'Progress' },
];

export function TopNav({
  logoUrl,
  activeView,
  onSelectView,
  user,
  authReady,
  onSignIn,
  onSignOut,
  sessionActive,
}: TopNavProps) {
  const effectiveTab: 'dashboard' | 'bank' | 'progress' =
    activeView === 'dashboard'
      ? 'dashboard'
      : activeView === 'bank'
        ? 'bank'
        : 'progress';

  return (
    <header className="sticky top-0 z-40 pt-safe border-b border-[#F5F2EB]/[0.08] bg-black/80 backdrop-blur-2xl">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 md:h-16 flex items-center justify-between gap-4 sm:gap-8">
        {/* Left Zone: Exact Civix Brand Logo + Wordmark */}
        <motion.button
          type="button"
          whileTap={{ scale: 0.96 }}
          onClick={() => onSelectView('dashboard')}
          className="flex items-center gap-2.5 text-left shrink-0 cursor-pointer min-h-[44px] pr-2"
        >
          <div className="w-8 h-8 rounded-lg overflow-hidden border border-[#DFB968]/30 shrink-0 shadow-[0_0_14px_-4px_rgba(223,185,104,0.45)] bg-[#F5F2EB]">
            <img
              src={logoUrl}
              alt="Civix"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <span className="font-display text-lg sm:text-xl font-bold tracking-tight text-[#F5F2EB] whitespace-nowrap">
            Civix
          </span>
        </motion.button>

        {/* Center Zone: Desktop 2-Tab Navigation */}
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
                    ? 'text-[#DFB968]'
                    : 'text-[#A49F96] hover:text-[#F5F2EB]'
                }`}
              >
                {item.label}
                {isActive && (
                  <motion.span
                    layoutId="civixDesktopActive"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-x-0 -bottom-2 h-[2px] bg-gradient-to-r from-[#DFB968] to-[#6EC8F5] shadow-[0_0_12px_rgba(223,185,104,0.65)]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Right Zone: Single Account Sync Action */}
        <div className="shrink-0 flex items-center">
          {!authReady ? (
            <span className="text-xs text-[#6D6961] whitespace-nowrap">Syncing…</span>
          ) : user ? (
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={onSignOut}
              disabled={sessionActive}
              title={`Signed in as ${user.displayName || user.email || 'Learner'}. Tap to sign out.`}
              className="inline-flex items-center gap-2 min-h-[44px] px-3.5 text-xs sm:text-sm font-medium text-[#F5F2EB] bg-[#F5F2EB]/[0.05] border border-[#F5F2EB]/[0.12] rounded-xl hover:bg-[#F5F2EB]/[0.09] hover:border-[#DFB968]/40 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45"
            >
              <span className="max-w-[110px] sm:max-w-[140px] truncate">
                {user.displayName?.split(' ')[0] || 'Account'}
              </span>
              <LogOut className="w-3.5 h-3.5 text-[#A49F96]" />
            </motion.button>
          ) : (
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={onSignIn}
              className="inline-flex items-center gap-2 min-h-[44px] px-3.5 text-xs sm:text-sm font-medium text-[#DFB968] bg-[#DFB968]/10 border border-[#DFB968]/30 rounded-xl hover:bg-[#DFB968]/18 hover:border-[#DFB968]/55 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              <span className="sm:hidden">Sync</span>
              <span className="hidden sm:inline">Sync with Google</span>
            </motion.button>
          )}
        </div>
      </div>
    </header>
  );
}
