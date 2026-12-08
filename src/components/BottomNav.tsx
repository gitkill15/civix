import { Bookmark, Layers, LayoutDashboard, Timer, Zap } from 'lucide-react';
import { motion } from 'motion/react';
import type { AppView } from '../types/pyq';

interface BottomNavProps {
  activeView: AppView;
  onSelectView: (view: AppView) => void;
  bookmarkCount: number;
}

const MOBILE_TABS: Array<{
  id: AppView;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'dashboard', label: 'Home', icon: LayoutDashboard },
  { id: 'daily', label: 'Daily', icon: Zap },
  { id: 'mock', label: 'Mock', icon: Timer },
  { id: 'bank', label: 'Bank', icon: Layers },
  { id: 'bookmarks', label: 'Saved', icon: Bookmark },
];

export function BottomNav({ activeView, onSelectView, bookmarkCount }: BottomNavProps) {
  return (
    <nav
      aria-label="Bottom Navigation"
      className="fixed bottom-0 left-0 right-0 z-40 md:hidden bg-[#080B12]/90 backdrop-blur-2xl border-t border-white/[0.1] pb-safe"
    >
      <div className="max-w-lg mx-auto grid grid-cols-5 items-center h-16 px-1">
        {MOBILE_TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeView === tab.id;
          return (
            <motion.button
              key={tab.id}
              type="button"
              whileTap={{ scale: 0.92 }}
              onClick={() => onSelectView(tab.id)}
              className={`relative flex flex-col items-center justify-center min-h-[48px] min-w-[44px] rounded-xl transition-colors cursor-pointer ${
                isActive ? 'text-[#22D3EE]' : 'text-[#94A3B8] hover:text-[#F4F7FB]'
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId="civixMobileNavGlow"
                  transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                  className="absolute inset-x-2 top-1 bottom-1 rounded-xl bg-[#22D3EE]/10 border border-[#22D3EE]/25 shadow-[0_0_16px_-4px_rgba(34,211,238,0.4)] -z-10"
                />
              )}
              <div className="relative">
                <Icon
                  className={`w-5 h-5 ${
                    isActive && tab.id === 'bookmarks' ? 'fill-[#22D3EE]/25' : ''
                  }`}
                />
                {tab.id === 'bookmarks' && bookmarkCount > 0 && (
                  <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-[#8B5CF6] text-[#F4F7FB] font-mono-tabular text-[9px] font-semibold flex items-center justify-center">
                    {bookmarkCount > 99 ? '99+' : bookmarkCount}
                  </span>
                )}
              </div>
              <span className="text-[11px] font-medium tracking-tight mt-0.5">
                {tab.label}
              </span>
            </motion.button>
          );
        })}
      </div>
    </nav>
  );
}
