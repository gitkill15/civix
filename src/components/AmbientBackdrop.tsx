export function AmbientBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      {/* Subtle architectural coordinate grid */}
      <div
        className="absolute inset-0 opacity-40"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(255,255,255,0.025) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.025) 1px, transparent 1px)',
          backgroundSize: '48px 48px',
          maskImage:
            'radial-gradient(ellipse 80% 70% at 50% 15%, black 20%, transparent 100%)',
          WebkitMaskImage:
            'radial-gradient(ellipse 80% 70% at 50% 15%, black 20%, transparent 100%)',
        }}
      />

      {/* Restrained Electric Cyan aurora orb (top-left) */}
      <div
        className="civix-aurora absolute -top-28 -left-24 w-[420px] h-[420px] rounded-full blur-[110px]"
        style={{
          background:
            'radial-gradient(circle, rgba(34, 211, 238, 0.16) 0%, rgba(34, 211, 238, 0) 70%)',
        }}
      />

      {/* Restrained Electric Violet aurora orb (bottom-right) */}
      <div
        className="civix-aurora-delayed absolute -bottom-32 -right-24 w-[460px] h-[460px] rounded-full blur-[120px]"
        style={{
          background:
            'radial-gradient(circle, rgba(139, 92, 246, 0.16) 0%, rgba(139, 92, 246, 0) 70%)',
        }}
      />
    </div>
  );
}
