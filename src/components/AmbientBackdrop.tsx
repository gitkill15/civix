export function AmbientBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-black"
    >
      {/* Subtle architectural coordinate mesh */}
      <div
        className="absolute inset-0 opacity-30"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(245,242,235,0.03) 1px, transparent 1px), linear-gradient(to bottom, rgba(245,242,235,0.03) 1px, transparent 1px)',
          backgroundSize: '44px 44px',
          maskImage:
            'radial-gradient(ellipse 85% 70% at 50% 15%, black 15%, transparent 100%)',
          WebkitMaskImage:
            'radial-gradient(ellipse 85% 70% at 50% 15%, black 15%, transparent 100%)',
        }}
      />

      {/* Burnished 18k Champagne Gold Ambient Aura */}
      <div
        className="civix-aurora absolute -top-28 -left-24 w-[420px] h-[420px] rounded-full blur-[120px]"
        style={{
          background:
            'radial-gradient(circle, rgba(223, 185, 104, 0.15) 0%, rgba(223, 185, 104, 0) 70%)',
        }}
      />

      {/* Celestial Sapphire Secondary Ambient Aura */}
      <div
        className="civix-aurora-delayed absolute -bottom-32 -right-24 w-[440px] h-[440px] rounded-full blur-[125px]"
        style={{
          background:
            'radial-gradient(circle, rgba(110, 200, 245, 0.13) 0%, rgba(110, 200, 245, 0) 70%)',
        }}
      />
    </div>
  );
}
