import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

const base = (props: IconProps) => ({
  width: props.size ?? 24,
  height: props.size ?? 24,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
});

export function LogoIcon(props: IconProps) {
  return (
    <svg {...base({ ...props, size: 28 })} strokeWidth={0} fill="currentColor">
      <path d="M9 18V5l12-2v13" />
      <circle cx="6" cy="18" r="3" />
      <circle cx="18" cy="16" r="3" />
    </svg>
  );
}

export function SpotifyIcon(props: IconProps) {
  return (
    <svg width={props.size ?? 24} height={props.size ?? 24} viewBox="0 0 24 24" aria-hidden>
      <circle cx="12" cy="12" r="12" fill="var(--brand-spotify)" />
      <g fill="var(--brand-lettering)">
        <path d="M6.2 9.3c3.5-1.1 7.8-.9 10.9.7.3.2.7-.1.5-.4-.9-2.3-3.4-3.4-6.2-3.4-2.7 0-5.4 1-7.1 2.5-.2.2-.1.6.2.7.5.1 1.1.1 1.7-.1Z" />
        <path d="M6.6 12.5c2.9-.9 6.4-.6 9 .7.2.1.5-.1.4-.4-.7-1.8-2.7-2.7-5-2.7-2.1 0-4.2.8-5.6 1.9-.2.2-.1.6.2.7.3 0 .6-.1 1-.2Z" />
        <path d="M7.1 15.4c2.4-.8 5.2-.5 7.3.5.2.1.4-.1.3-.3-.6-1.4-2.2-2.1-4.1-2.1-1.7 0-3.4.6-4.6 1.5-.2.2-.1.5.2.6.3 0 .5 0 .9-.2Z" />
        <circle cx="7" cy="16.6" r="0.4" />
        <circle cx="15.4" cy="15.9" r="0.4" />
      </g>
    </svg>
  );
}

export function AppleMusicIcon(props: IconProps) {
  return (
    <svg width={props.size ?? 24} height={props.size ?? 24} viewBox="0 0 24 24" aria-hidden>
      <rect width="24" height="24" rx="6" fill="var(--brand-apple)" />
      <g fill="var(--brand-lettering)">
        <path d="M15.9 5.9c.1-1.2-.4-2-1-2.6-.6-.6-1.6-.8-2.6-.6-.1 1.3.4 2 1 2.6.6.6 1.6.8 2.6.6Z" />
        <path d="M18 12.4c0-2.4-1.5-3.5-3-3.7-.7-.1-1.6 0-2.4.3-.4.1-.8.3-1.2.5-.3-.2-.7-.4-1.2-.5-.8-.3-1.7-.4-2.4-.3-1.5.2-3 1.3-3 3.7v1.5c0 3.4 1.2 4.6 2.3 5.6 1.1 1.1 2.5 1.3 3.2 1.5.7.1 1.2.1 1.7-.4l.5-.5.5.5c.5.5 1 .5 1.7.4.7-.2 2.1-.4 3.2-1.5 1.1-1 2.3-2.2 2.3-5.6v-1.5Z" />
      </g>
    </svg>
  );
}

export function YouTubeMusicIcon(props: IconProps) {
  return (
    <svg width={props.size ?? 24} height={props.size ?? 24} viewBox="0 0 24 24" aria-hidden>
      <rect width="24" height="24" rx="6" fill="var(--brand-youtube)" />
      <g fill="var(--brand-lettering)">
        <path d="M16.2 7H7.8A2.3 2.3 0 0 0 5.5 9.3v5.4A2.3 2.3 0 0 0 7.8 17h8.4a2.3 2.3 0 0 0 2.3-2.3V9.3A2.3 2.3 0 0 0 16.2 7Z" />
        <path d="M10.5 9.2 15 12l-4.5 2.8V9.2Z" fill="var(--brand-youtube)" />
      </g>
    </svg>
  );
}

export function YandexMusicIcon(props: IconProps) {
  return (
    <svg width={props.size ?? 24} height={props.size ?? 24} viewBox="0 0 24 24" aria-hidden>
      <rect width="24" height="24" rx="6" fill="var(--brand-yandex)" />
      <g fill="var(--brand-lettering)">
        <path d="M8 17V9.6c0-1.2 1-2.3 2.4-2.3 1.2 0 2.2.9 2.3 2V17h-2v-7.1c0-.4-.3-.7-.7-.7-.4 0-.7.3-.7.7V17H8Z" />
        <path d="M17 17v-2.1h-4V17h4Z" />
      </g>
    </svg>
  );
}

export function VkMusicIcon(props: IconProps) {
  return (
    <svg width={props.size ?? 24} height={props.size ?? 24} viewBox="0 0 24 24" aria-hidden>
      <rect width="24" height="24" rx="6" fill="var(--brand-vk)" />
      <path
        fill="var(--brand-lettering)"
        d="M12.6 17.5c-4.8 0-7.5-3.3-7.6-8.8h2.4c.1 4 1.9 5.7 3.3 6V8.7h2.3v3.4c1.4-.1 2.8-1.7 3.3-3.4h2.3c-.4 2.2-1.9 3.8-3 4.4 1.1.5 2.9 1.9 3.5 4.4h-2.5c-.5-1.6-1.8-2.9-3.6-3.1v3.1h-.4Z"
      />
    </svg>
  );
}

export function FileAudioIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
      <path d="M9 18v-6" />
      <path d="M16 18v-6" />
      <circle cx="9" cy="18" r="0.5" fill="currentColor" />
      <circle cx="16" cy="18" r="0.5" fill="currentColor" />
    </svg>
  );
}

export function UploadIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="17 8 12 3 7 8" />
      <line x1="12" y1="3" x2="12" y2="15" />
    </svg>
  );
}

export function RoyaltyIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <circle cx="12" cy="12" r="10" />
      <path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8" />
      <path d="M12 6v2m0 8v2" />
    </svg>
  );
}

export function AnalyticsIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <line x1="18" y1="20" x2="18" y2="10" />
      <line x1="12" y1="20" x2="12" y2="4" />
      <line x1="6" y1="20" x2="6" y2="14" />
      <line x1="2" y1="20" x2="22" y2="20" />
    </svg>
  );
}

export function GoogleIcon(props: IconProps) {
  return (
    <svg {...base({ ...props, stroke: "none" })} viewBox="0 0 24 24">
      <path
        fill="var(--brand-google-blue)"
        d="M23.5 12.27c0-.85-.08-1.66-.22-2.45H12v4.64h6.45a5.52 5.52 0 0 1-2.39 3.62v3.01h3.87c2.27-2.09 3.57-5.17 3.57-8.82Z"
      />
      <path
        fill="var(--brand-google-green)"
        d="M12 24c3.24 0 5.96-1.07 7.93-2.91l-3.87-3.01c-1.07.72-2.45 1.15-4.06 1.15-3.13 0-5.78-2.11-6.72-4.95H1.29v3.11A12 12 0 0 0 12 24Z"
      />
      <path
        fill="var(--brand-google-yellow)"
        d="M5.28 14.28A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.55.38-2.28V6.61H1.29a12 12 0 0 0 0 10.78l3.99-3.11Z"
      />
      <path
        fill="var(--brand-google-red)"
        d="M12 4.77c1.76 0 3.34.6 4.58 1.79l3.44-3.44A11.98 11.98 0 0 0 12 0 12 12 0 0 0 1.29 6.61l3.99 3.11C6.22 6.88 8.87 4.77 12 4.77Z"
      />
    </svg>
  );
}

export function AppleIcon(props: IconProps) {
  return (
    <svg width={props.size ?? 24} height={props.size ?? 24} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zm3.378-3.066c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.56-1.702z" />
    </svg>
  );
}

export function DashboardIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <rect x="3" y="3" width="7" height="9" rx="1" />
      <rect x="14" y="3" width="7" height="5" rx="1" />
      <rect x="14" y="12" width="7" height="9" rx="1" />
      <rect x="3" y="16" width="7" height="5" rx="1" />
    </svg>
  );
}

export function ListIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <line x1="8" y1="6" x2="21" y2="6" />
      <line x1="8" y1="12" x2="21" y2="12" />
      <line x1="8" y1="18" x2="21" y2="18" />
      <line x1="3" y1="6" x2="3.01" y2="6" />
      <line x1="3" y1="12" x2="3.01" y2="12" />
      <line x1="3" y1="18" x2="3.01" y2="18" />
    </svg>
  );
}

export function PlusIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

export function UserIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </svg>
  );
}

export function LogoutIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" y1="12" x2="9" y2="12" />
    </svg>
  );
}

export function SendIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M22 2 11 13" />
      <path d="M22 2 15 22l-4-9-9-4Z" />
    </svg>
  );
}

export function SupportIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5 8.4 8.4 0 0 1-3.5-.75L3 21l1.75-6A8.5 8.5 0 1 1 21 11.5Z" />
      <path d="M8.5 11.5h.01" />
      <path d="M12 11.5h.01" />
      <path d="M15.5 11.5h.01" />
    </svg>
  );
}