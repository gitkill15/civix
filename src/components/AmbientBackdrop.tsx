export function AmbientBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-black"
    >
      {/* Subtle deep-navy architectural coordinate mesh */}
      <div
        className="absolute inset-0 opacity-35"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(147,197,253,0.035) 1px, transparent 1px), linear-gradient(to bottom, rgba(147,197,253,0.035) 1px, transparent 1px)',
          backgroundSize: '44px 44px',
          maskImage:
            'radial-gradient(ellipse 85% 70% at 50% 15%, black 18%, transparent 100%)',
          WebkitMaskImage:
            'radial-gradient(ellipse 85% 70% at 50% 15%, black 18%, transparent 100%)',
        }}
      />

      {/* Deep Royal-Cobalt Primary Ambient Aura */}
      <div
        className="civix-aurora absolute -top-28 -left-24 w-[460px] h-[460px] rounded-full blur-[125px]"
        style={{
          background:
            'radial-gradient(circle, rgba(29, 78, 216, 0.24) 0%, rgba(30, 58, 138, 0.12) 45%, rgba(15, 23, 42, 0) 72%)',
        }}
      />

      {/* Deep Oceanic-Azure Secondary Ambient Aura */}
      <div
        className="civix-aurora-delayed absolute -bottom-32 -right-24 w-[460px] h-[460px] rounded-full blur-[130px]"
        style={{
          background:
            'radial-gradient(circle, rgba(14, 165, 233, 0.18) 0%, rgba(3, 105, 161, 0.1) 48%, rgba(2, 6, 23, 0) 74%)',
        }}
      />

      {/* Subtle Abyssal Indigo Horizon Depth */}
      <div
        className="absolute inset-x-0 top-1/3 h-[340px] blur-[140px] opacity-30"
        style={{
          background:
            'radial-gradient(ellipse 70% 50% at 50% 50%, rgba(30, 64, 175, 0.22) 0%, transparent 75%)',
        }}
      />
    </div>
  );
}
