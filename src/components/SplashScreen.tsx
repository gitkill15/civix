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
      {/* Subtle deep-blue radial halo behind exact logo */}
      <div
        aria-hidden="true"
        className="absolute w-80 h-80 rounded-full blur-[100px] opacity-55"
        style={{
          background:
            'radial-gradient(circle, rgba(37,99,235,0.45) 0%, rgba(14,165,233,0.22) 48%, transparent 75%)',
        }}
      />

      <motion.div
        initial={{ opacity: 0, scale: 0.88, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="relative flex flex-col items-center gap-5"
      >
        <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-3xl overflow-hidden border border-[#3B82F6]/45 shadow-[0_0_52px_-8px_rgba(37,99,235,0.5)]">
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
          <div className="font-display text-2xl font-bold tracking-tight text-[#F1F5F9]">
            Civix
          </div>
          <div className="text-[11px] font-mono-tabular uppercase tracking-[0.24em] text-[#60A5FA]">
            UPSC Prelims Studio
          </div>
        </motion.div>
      </motion.div>
    </motion.div>
  );
}
