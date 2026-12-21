import type { ReactNode } from "react";

// Decorative only: the control holding an icon must carry the label.
function Icon({ children }: { children: ReactNode }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="size-[18px] shrink-0"
    >
      {children}
    </svg>
  );
}

export const SystemIcon = () => (
  <Icon>
    <rect x="3" y="4" width="14" height="9.5" rx="1.5" />
    <path d="M7.5 17h5" />
  </Icon>
);

export const SunIcon = () => (
  <Icon>
    <circle cx="10" cy="10" r="3.2" />
    <path d="M10 2.5v2M10 15.5v2M2.5 10h2M15.5 10h2M4.7 4.7l1.4 1.4M13.9 13.9l1.4 1.4M4.7 15.3l1.4-1.4M13.9 6.1l1.4-1.4" />
  </Icon>
);

export const MoonIcon = () => (
  <Icon>
    <path d="M16 12.2A6.8 6.8 0 0 1 7.8 4a6.5 6.5 0 1 0 8.2 8.2z" />
  </Icon>
);

export const SidebarIcon = () => (
  <Icon>
    <rect x="3" y="4" width="14" height="12" rx="2" />
    <path d="M8 4v12" />
  </Icon>
);

export const PlusIcon = () => (
  <Icon>
    <path d="M10 4v12M4 10h12" />
  </Icon>
);

export const TrashIcon = () => (
  <Icon>
    <path d="M4 6h12M8 6V4h4v2M5.5 6l.8 10h7.4l.8-10" />
  </Icon>
);

export const CopyIcon = () => (
  <Icon>
    <rect x="7" y="7" width="9" height="10" rx="1.5" />
    <path d="M13 7V4.5A1.5 1.5 0 0 0 11.5 3h-6A1.5 1.5 0 0 0 4 4.5v7A1.5 1.5 0 0 0 5.5 13H7" />
  </Icon>
);

export const DownloadIcon = () => (
  <Icon>
    <path d="M10 3v10M6 9.5l4 4 4-4M4 17h12" />
  </Icon>
);

/** Six dots: drag here. */
export const GripIcon = () => (
  <svg
    aria-hidden="true"
    viewBox="0 0 12 18"
    fill="currentColor"
    className="h-[18px] w-3 shrink-0"
  >
    <circle cx="3" cy="4" r="1.4" />
    <circle cx="9" cy="4" r="1.4" />
    <circle cx="3" cy="9" r="1.4" />
    <circle cx="9" cy="9" r="1.4" />
    <circle cx="3" cy="14" r="1.4" />
    <circle cx="9" cy="14" r="1.4" />
  </svg>
);
