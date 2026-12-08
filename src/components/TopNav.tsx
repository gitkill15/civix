import type { User } from 'firebase/auth';
import { BookMarked, LogIn, LogOut } from 'lucide-react';
import { motion } from 'motion/react';
import type { AppView } from '../types/pyq';

interface TopNavProps {
  activeView: AppView;
  onSelectView: (view: AppView) => void;
  bookmarkCount: number;
  user: User | null;
  authReady: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  sessionActive: boolean;
}

const NAV_ITEMS: Array<{ id: AppView; label: string }> = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'daily', label: 'Daily Quiz' },
  { id: 'mock', label: 'Mock Test' },
  { id: 'bank', label: 'PYQ Bank' },
  { id: 'bookmarks', label: 'Bookmarks' },
];

export function TopNav({
  activeView,
  onSelectView,
  bookmarkCount,
  user,
  authReady,
  onSignIn,
  onSignOut,
  sessionActive,
}: TopNavProps) {
  return (
    <header className="sticky top-0 z-40 pt-safe border-b border-white/[0.08] bg-[#05070B]/80 backdrop-blur-xl">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-[52px] md:h-16 flex items-center justify-between gap-4 sm:gap-8">
        {/* Left Zone: Civix Brand Wordmark */}
        <motion.button
          type="button"
          whileTap={{ scale: 0.96 }}
          onClick={() => onSelectView('dashboard')}
          className="flex items-center gap-2.5 text-left shrink-0 cursor-pointer min-h-[44px] pr-2 group"
        >
          <svg
            width="26"
            height="26"
            viewBox="0 0 28 28"
            fill="none"
            aria-hidden="true"
            className="shrink-0 drop-shadow-[0_0_10px_rgba(34,211,238,0.45)]"
          >
            <defs>
              <linearGradient id="civixPrism" x1="2" y1="2" x2="26" y2="26" gradientUnits="userSpaceOnUse">
                <stop stopColor="#22D3EE" />
                <stop offset="1" stopColor="#8B5CF6" />
              </linearGradient>
            </defs>
            <path
              d="M14 2.5L24.5 8.5V19.5L14 25.5L3.5 19.5V8.5L14 2.5Z"
              stroke="url(#civixPrism)"
              strokeWidth="1.9"
              fill="rgba(34,211,238,0.08)"
            />
            <path
              d="M9.5 14.3L12.6 17.4L18.8 11"
              stroke="#67E8F9"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span className="font-display text-lg sm:text-xl font-bold tracking-tight text-[#F4F7FB] whitespace-nowrap">
            Civix
          </span>
        </motion.button>

        {/* Center Zone: Desktop Navigation */}
        <nav
          aria-label="Primary Navigation"
          className="hidden md:flex items-center gap-6 overflow-x-auto"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id && !sessionActive;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectView(item.id)}
                className={`relative min-h-[44px] py-2 text-sm font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  isActive
                    ? 'text-[#22D3EE]'
                    : 'text-[#94A3B8] hover:text-[#F4F7FB]'
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  {item.id === 'bookmarks' && <BookMarked className="w-3.5 h-3.5" />}
                  {item.label}
                  {item.id === 'bookmarks' && bookmarkCount > 0 && (
                    <span className="font-mono-tabular text-xs text-[#94A3B8]">
                      ({bookmarkCount})
                    </span>
                  )}
                </span>
                {isActive && (
                  <motion.span
                    layoutId="civixDesktopActive"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-x-0 -bottom-2 h-[2px] bg-gradient-to-r from-[#22D3EE] to-[#8B5CF6] shadow-[0_0_12px_rgba(34,211,238,0.75)]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Right Zone: Single Primary Account / Cloud Sync Control */}
        <div className="shrink-0 flex items-center">
          {!authReady ? (
            <span className="text-xs text-[#64748B] whitespace-nowrap">Initializing…</span>
          ) : user ? (
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={onSignOut}
              disabled={sessionActive}
              title={`Signed in as ${user.displayName || user.email || 'Learner'}. Tap to sign out.`}
              className="inline-flex items-center gap-2 min-h-[44px] px-3.5 text-xs sm:text-sm font-medium text-[#F4F7FB] bg-white/[0.05] border border-white/[0.12] rounded-xl hover:bg-white/[0.09] hover:border-[#22D3EE]/40 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-45"
            >
              <span className="max-w-[110px] sm:max-w-[140px] truncate">
                {user.displayName?.split(' ')[0] || 'Account'}
              </span>
              <LogOut className="w-3.5 h-3.5 text-[#94A3B8]" />
            </motion.button>
          ) : (
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={onSignIn}
              className="inline-flex items-center gap-2 min-h-[44px] px-3.5 sm:px-4 text-xs sm:text-sm font-semibold bg-gradient-to-r from-[#22D3EE]/20 to-[#8B5CF6]/20 text-[#67E8F9] border border-[#22D3EE]/45 rounded-xl hover:border-[#22D3EE] hover:shadow-[0_0_20px_-4px_rgba(34,211,238,0.45)] transition-all whitespace-nowrap cursor-pointer"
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
