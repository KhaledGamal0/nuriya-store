// Nuriya script wordmark. The outline itself lives once per page in <LogoSymbol /> (app/layout.tsx).
type Props = { className?: string; title?: string; decorative?: boolean };

export function Logo({ className, title = "Nuriya", decorative = false }: Props) {
  return (
    <svg className={className} viewBox="0 0 1479 497" xmlns="http://www.w3.org/2000/svg" {...(decorative ? { "aria-hidden": true } : { role: "img", "aria-label": title })}>
      <use href="#nuriya-logo" />
    </svg>
  );
}
