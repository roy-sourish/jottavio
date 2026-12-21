// Decorative: the name or the page around it says what it is.
// public/favicon.svg has its own copy of this J: change both together.
export default function Logo({ className }: { className: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="5 6 46 46"
      fill="currentColor"
      className={`shrink-0 text-ink ${className}`}
    >
      <path d="M18 14.5C23 8.5 34 6.5 46 8.5C40 9.6 37.6 10.6 37 13C36 21 35 31 31.8 39.5C28 49.5 17.5 53.5 11.5 48.5C7.5 45 9 39 14 38.8C17.5 38.7 19 42 17 44.2C20.5 46.5 25.5 42.5 27.7 35C29.7 28 30.2 20 30.6 12.5C26 11.8 21.5 12.5 18 14.5Z" />
      <circle cx="45" cy="46" r="3.2" className="fill-accent" />
    </svg>
  );
}
