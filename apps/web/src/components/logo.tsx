import { cn } from 'cn';

interface LogoProps {
  className?: string;
}

/** Symbol of the application: tiers of seats around a stage, partly lit. */
export function Logo({ className }: LogoProps) {
  return (
    <svg viewBox="4 8 56 45" fill="none" aria-hidden="true" className={className}>
      <path
        className="stroke-logo-lit"
        strokeWidth="8"
        d="M11.22 49.00A24 24 0 0 1 8.51 32.06M9.38 28.98A24 24 0 0 1 20.52 15.93M23.42 14.59A24 24 0 0 1 40.58 14.59"
      />
      <path
        className="stroke-logo-unlit"
        strokeWidth="8"
        d="M43.48 15.93A24 24 0 0 1 54.62 28.98M55.49 32.06A24 24 0 0 1 52.78 49.00"
      />
      <path
        className="stroke-logo-lit"
        strokeWidth="7"
        d="M20.57 43.60A13.2 13.2 0 0 1 22.00 28.39M24.36 26.24A13.2 13.2 0 0 1 39.64 26.24M42.00 28.39A13.2 13.2 0 0 1 43.43 43.60"
      />
      <circle className="fill-logo-stage" cx="32" cy="37" r="5.6" />
    </svg>
  );
}

/** Logo with the name of the application. */
export function Brand({ className }: LogoProps) {
  return (
    <span
      className={cn(
        'flex items-center gap-3 font-heading text-[1.1875rem] leading-none font-bold tracking-[-0.03em]',
        className,
      )}
    >
      <Logo className="h-10 shrink-0" />
      <span>
        <span className="font-normal">suivre mon</span>
        <br />
        intermittence
      </span>
    </span>
  );
}
