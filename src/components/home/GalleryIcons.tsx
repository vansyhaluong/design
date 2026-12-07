interface IconProps {
  className?: string;
}

export function HamburgerSoftIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M3 5.5H17M3 10H17M3 14.5H17"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function SearchSolidIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M8.75 3a5.75 5.75 0 1 0 3.56 10.27l3.21 3.21a1 1 0 0 0 1.42-1.42l-3.21-3.21A5.75 5.75 0 0 0 8.75 3ZM5 8.75a3.75 3.75 0 1 1 7.5 0 3.75 3.75 0 0 1-7.5 0Z"
      />
    </svg>
  );
}

export function BellSolidIcon({ className = "h-[18px] w-[18px]" }: IconProps) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path d="M10 2.25a.9.9 0 0 1 .9.9v.43a5.1 5.1 0 0 1 4.2 5.02v3.18l1.02 1.53a1.05 1.05 0 0 1-.87 1.64H4.75a1.05 1.05 0 0 1-.87-1.64l1.02-1.53V8.6a5.1 5.1 0 0 1 4.2-5.02v-.43a.9.9 0 0 1 .9-.9Z" />
      <path d="M8.1 16.1a1.95 1.95 0 0 0 3.8 0H8.1Z" />
    </svg>
  );
}

export function CaretDownSolidIcon({ className = "h-3 w-3" }: IconProps) {
  return (
    <svg
      viewBox="0 0 12 12"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path d="M3.1 4.5h5.8a.6.6 0 0 1 .46.98l-2.9 3.45a.6.6 0 0 1-.92 0l-2.9-3.45a.6.6 0 0 1 .46-.98Z" />
    </svg>
  );
}

export function PhotosSolidIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M4.5 3.5A2.5 2.5 0 0 0 2 6v8a2.5 2.5 0 0 0 2.5 2.5h11A2.5 2.5 0 0 0 18 14V6a2.5 2.5 0 0 0-2.5-2.5h-11ZM6.75 7.25a1.25 1.25 0 1 0 0 2.5 1.25 1.25 0 0 0 0-2.5Zm8.95 6.85-3.42-4.27a1 1 0 0 0-1.56 0l-2.25 2.81-1.22-1.36a1 1 0 0 0-1.49 0L4.3 14.1a.6.6 0 0 0 .45 1h10.5a.6.6 0 0 0 .45-1Z"
      />
    </svg>
  );
}

export function AlbumsSolidIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path d="M5.5 3.25A1.75 1.75 0 0 1 7.25 1.5h7.5A2.25 2.25 0 0 1 17 3.75v8.5a1.75 1.75 0 0 1-1.75 1.75h-.5V5.75A2.5 2.5 0 0 0 12.25 3.25H5.5Z" />
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M4.25 5A2.25 2.25 0 0 0 2 7.25v8.5A2.25 2.25 0 0 0 4.25 18h7.5A2.25 2.25 0 0 0 14 15.75v-8.5A2.25 2.25 0 0 0 11.75 5h-7.5Zm2.25 3.25a1 1 0 1 0 0 2 1 1 0 0 0 0-2Zm5.6 7.05-2.6-3.25a.85.85 0 0 0-1.33 0l-1.75 2.18-.95-1.05a.85.85 0 0 0-1.27 0L3.9 15.3a.5.5 0 0 0 .38.82h7.44a.5.5 0 0 0 .38-.82Z"
      />
    </svg>
  );
}

export function FoldersSolidIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path d="M2.25 5.25A2.25 2.25 0 0 1 4.5 3h3.22c.68 0 1.32.31 1.74.84l.66.84c.21.27.53.42.87.42H15.5A2.25 2.25 0 0 1 17.75 7.35v7.4A2.25 2.25 0 0 1 15.5 17h-11a2.25 2.25 0 0 1-2.25-2.25v-9.5Z" />
    </svg>
  );
}

export function MemoriesSolidIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M7.15 3.5c-.55 0-1.06.29-1.34.77l-.56.98H4.25A2.25 2.25 0 0 0 2 7.5v7A2.25 2.25 0 0 0 4.25 16.75h11.5A2.25 2.25 0 0 0 18 14.5v-7a2.25 2.25 0 0 0-2.25-2.25h-1l-.56-.98a1.55 1.55 0 0 0-1.34-.77h-5.7ZM10 7.5a3.25 3.25 0 1 0 0 6.5 3.25 3.25 0 0 0 0-6.5Z"
      />
    </svg>
  );
}

export function PeopleSolidIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path d="M7.5 9.75a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM13.75 9.25a2.25 2.25 0 1 0 0-4.5 2.25 2.25 0 0 0 0 4.5ZM2.5 15.4c0-2.3 2.24-3.9 5-3.9s5 1.6 5 3.9v.35a.75.75 0 0 1-.75.75h-8.5a.75.75 0 0 1-.75-.75v-.35ZM13.75 11.25c1.98 0 3.75 1.18 3.75 3.1v.4a.75.75 0 0 1-.75.75h-2.9a4.4 4.4 0 0 0-.45-3.68c-.28-.4-.64-.73-1.04-.99.43-.37.9-.58 1.39-.58Z" />
    </svg>
  );
}

export function LocationsSolidIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M10 2.25a5.75 5.75 0 0 0-5.75 5.75c0 3.92 4.35 8.43 5.21 9.27a.78.78 0 0 0 1.08 0c.86-.84 5.21-5.35 5.21-9.27A5.75 5.75 0 0 0 10 2.25Zm0 7.75a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z"
      />
    </svg>
  );
}

export function SettingsSolidIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M8.57 2.46a1.5 1.5 0 0 1 2.86 0l.25.8a1.5 1.5 0 0 0 2.13.88l.74-.38a1.5 1.5 0 0 1 2.02 2.02l-.38.74a1.5 1.5 0 0 0 .88 2.13l.8.25a1.5 1.5 0 0 1 0 2.86l-.8.25a1.5 1.5 0 0 0-.88 2.13l.38.74a1.5 1.5 0 0 1-2.02 2.02l-.74-.38a1.5 1.5 0 0 0-2.13.88l-.25.8a1.5 1.5 0 0 1-2.86 0l-.25-.8a1.5 1.5 0 0 0-2.13-.88l-.74.38a1.5 1.5 0 0 1-2.02-2.02l.38-.74a1.5 1.5 0 0 0-.88-2.13l-.8-.25a1.5 1.5 0 0 1 0-2.86l.8-.25a1.5 1.5 0 0 0 .88-2.13l-.38-.74a1.5 1.5 0 0 1 2.02-2.02l.74.38a1.5 1.5 0 0 0 2.13-.88l.25-.8ZM10 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z"
      />
    </svg>
  );
}

export function RankingSolidIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path d="M5.5 2.75a.75.75 0 0 0-.75.75v.75H3.25a.75.75 0 0 0-.75.75v1.5A3.75 3.75 0 0 0 5.66 10.2a4.52 4.52 0 0 0 3.59 2.51v2.04H7a.75.75 0 0 0 0 1.5h6a.75.75 0 0 0 0-1.5h-2.25v-2.04a4.52 4.52 0 0 0 3.59-2.51A3.75 3.75 0 0 0 17.5 6.5V5a.75.75 0 0 0-.75-.75h-1.5V3.5a.75.75 0 0 0-.75-.75h-9ZM4.75 5.75v2.77A2.25 2.25 0 0 1 4 6.5v-.75h.75Zm10.5 0h.75v.75a2.25 2.25 0 0 1-.75 2.02V5.75Z" />
    </svg>
  );
}
