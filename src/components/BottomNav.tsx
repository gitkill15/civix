import { BarChart3, Layers, LayoutGrid } from 'lucide-react';
import { motion } from 'motion/react';
import type { AppView } from '../types/pyq';

interface BottomNavProps {
  activeView: AppView;
  onSelectView: (view: AppView) => void;
}

const TABS: Array<{
  id: 'dashboard' | 'bank' | 'progress';
  label: string;
  icon: typeof LayoutGrid;
}> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutGrid },
  { id: 'bank', label: 'PYQ Bank', icon: Layers },
  { id: 'progress', label: 'Progress', icon: BarChart3 },
];

export function BottomNav({ activeView, onSelectView }: BottomNavProps) {
  const effectiveTab: 'dashboard' | 'bank' | 'progress' =
    activeView === 'dashboard'
      ? 'dashboard'
      : activeView === 'bank'
        ? 'bank'
        : 'progress';

  return (
    <div
      className="fixed bottom-0 left-0 right-0 z-40 md:hidden pointer-events-none px-4"
      style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom, 0px))' }}
    >
      <nav
        aria-label="Bottom Navigation"
        className="pointer-events-auto max-w-[420px] mx-auto grid grid-cols-3 items-center p-1.5 rounded-2xl bg-[#050A18]/92 backdrop-blur-2xl border border-[#93C5FD]/[0.14] shadow-[0_18px_40px_-10px_rgba(0,0,0,0.92),inset_0_1px_0_rgba(186,230,253,0.1)]"
      >
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = effectiveTab === tab.id;
          return (
            <motion.button
              key={tab.id}
              type="button"
              whileTap={{ scale: 0.94 }}
              transition={{ type: 'spring', stiffness: 520, damping: 32 }}
              onClick={() => onSelectView(tab.id)}
              className={`relative flex items-center justify-center gap-1.5 min-h-[48px] px-2 rounded-xl transition-colors cursor-pointer whitespace-nowrap ${
                isActive ? 'text-[#93C5FD]' : 'text-[#94A3B8] hover:text-[#F1F5F9]'
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId="civixMobileDockIndicator"
                  transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                  className="absolute inset-0 rounded-xl bg-gradient-to-b from-[#2563EB]/32 via-[#1D4ED8]/22 to-[#0284C7]/14 border border-[#3B82F6]/50 shadow-[0_0_24px_-6px_rgba(37,99,235,0.55)] -z-10"
                />
              )}
              <Icon className="w-[17px] h-[17px] shrink-0" />
              <span className="font-display text-xs sm:text-sm font-semibold tracking-tight">
                {tab.label}
              </span>
            </motion.button>
          );
        })}
      </nav>
    </div>
  );
}
