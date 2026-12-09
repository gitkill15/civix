import { motion } from 'motion/react';

interface SplashScreenProps {
  logoUrl: string;
}

export function SplashScreen({ logoUrl }: SplashScreenProps) {
  return (
    <motion.div
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 1.04 }}
      transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
      className="fixed inset-0 z-50 bg-black flex flex-col items-center justify-center p-6 pt-safe pb-safe"
    >
      {/* Subtle radial halo behind exact logo */}
      <div
        aria-hidden="true"
        className="absolute w-72 h-72 rounded-full blur-[95px] opacity-40"
        style={{
          background:
            'radial-gradient(circle, rgba(223,185,104,0.45) 0%, rgba(110,200,245,0.2) 55%, transparent 75%)',
        }}
      />

      <motion.div
        initial={{ opacity: 0, scale: 0.88, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="relative flex flex-col items-center gap-5"
      >
        <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-3xl overflow-hidden border border-[#DFB968]/35 shadow-[0_0_48px_-8px_rgba(223,185,104,0.4)]">
          <img
            src={logoUrl}
            alt="Civix"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>

        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.18 }}
          className="text-center space-y-1.5"
        >
          <div className="font-display text-2xl font-bold tracking-tight text-[#F5F2EB]">
            Civix
          </div>
          <div className="text-[11px] font-mono-tabular uppercase tracking-[0.24em] text-[#DFB968]">
            UPSC Prelims Studio
          </div>
        </motion.div>
      </motion.div>
    </motion.div>
  );
}
