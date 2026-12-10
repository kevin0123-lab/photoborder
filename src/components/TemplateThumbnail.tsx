import type { TemplateId } from '../types';

interface TemplateThumbnailProps {
  id: TemplateId;
  active: boolean;
}

export function TemplateThumbnail({ id, active }: TemplateThumbnailProps) {
  const frameBg = active ? '#FFFFFF' : '#18181B';
  const borderCol = active ? '#D4D4D8' : '#3F3F46';
  const photoFill = active ? '#27272A' : '#52525B';
  const ink = active ? '#18181B' : '#E4E4E7';
  const muted = active ? '#71717A' : '#A1A1AA';

  switch (id) {
    case 'gallery-centered':
      return (
        <svg viewBox="0 0 36 44" className="w-8 h-10 shrink-0" aria-hidden="true">
          <rect x="0.5" y="0.5" width="35" height="43" rx="2.5" fill={frameBg} stroke={borderCol} />
          <rect x="4" y="4" width="28" height="25" rx="0.5" fill={photoFill} />
          <rect x="13" y="32" width="10" height="2" rx="1" fill={ink} />
          <rect x="8" y="36" width="20" height="1.5" rx="0.75" fill={muted} />
          <rect x="14" y="39" width="8" height="1.2" rx="0.6" fill={muted} opacity="0.7" />
        </svg>
      );

    case 'xiaomi-leica':
      return (
        <svg viewBox="0 0 36 44" className="w-8 h-10 shrink-0" aria-hidden="true">
          <rect x="0.5" y="0.5" width="35" height="43" rx="2.5" fill={frameBg} stroke={borderCol} />
          <rect x="1" y="1" width="34" height="32" rx="1.5" fill={photoFill} />
          <rect x="3" y="35.5" width="10" height="2" rx="0.8" fill={ink} />
          <rect x="3" y="39" width="7" height="1.3" rx="0.6" fill={muted} />
          <circle cx="19.5" cy="37.8" r="2.2" fill="#E20612" />
          <line x1="23.2" y1="35" x2="23.2" y2="40.5" stroke={muted} strokeWidth="0.7" />
          <rect x="25" y="35.5" width="8" height="1.8" rx="0.8" fill={ink} />
          <rect x="25" y="39" width="8" height="1.3" rx="0.6" fill={muted} />
        </svg>
      );

    case 'classic-split':
      return (
        <svg viewBox="0 0 36 44" className="w-8 h-10 shrink-0" aria-hidden="true">
          <rect x="0.5" y="0.5" width="35" height="43" rx="2.5" fill={frameBg} stroke={borderCol} />
          <rect x="3.5" y="3.5" width="29" height="27" rx="0.5" fill={photoFill} />
          <line x1="3.5" y1="32.8" x2="32.5" y2="32.8" stroke={muted} strokeWidth="0.6" opacity="0.6" />
          <rect x="3.5" y="35" width="1.6" height="5.5" rx="0.8" fill="#F56600" />
          <rect x="7" y="35.3" width="10" height="1.8" rx="0.8" fill={ink} />
          <rect x="7" y="38.8" width="8" height="1.3" rx="0.6" fill={muted} />
          <rect x="23" y="35.3" width="9.5" height="1.8" rx="0.8" fill={ink} />
          <rect x="21" y="38.8" width="11.5" height="1.3" rx="0.6" fill={muted} />
        </svg>
      );

    case 'checkin-clock':
      return (
        <svg viewBox="0 0 36 44" className="w-8 h-10 shrink-0" aria-hidden="true">
          <rect x="0.5" y="0.5" width="35" height="43" rx="2.5" fill={frameBg} stroke={borderCol} />
          <rect x="1" y="1" width="34" height="32" rx="1.5" fill={photoFill} />
          <rect x="3" y="35" width="11" height="5.5" rx="1" fill={ink} />
          <line x1="16" y1="35" x2="16" y2="40.5" stroke={muted} strokeWidth="0.8" />
          <rect x="18" y="35.5" width="9" height="1.7" rx="0.7" fill={ink} />
          <rect x="18" y="38.8" width="7" height="1.3" rx="0.6" fill={muted} />
          <circle cx="31.5" cy="37.8" r="1.8" fill={muted} />
        </svg>
      );

    case 'overlay-minimal':
      return (
        <svg viewBox="0 0 36 44" className="w-8 h-10 shrink-0" aria-hidden="true">
          <rect x="0.5" y="0.5" width="35" height="43" rx="2.5" fill={photoFill} stroke={borderCol} />
          <path d="M4 6 V4 H6 M30 4 H32 V6 M4 38 V40 H6 M30 40 H32 V38" stroke="#E4E4E7" strokeWidth="0.8" fill="none" opacity="0.6" />
          <rect x="4" y="34.5" width="10" height="1.8" rx="0.8" fill="#FFFFFF" />
          <rect x="4" y="37.5" width="7" height="1.2" rx="0.6" fill="#D4D4D8" />
          <rect x="22" y="34.5" width="10" height="1.8" rx="0.8" fill="#FFFFFF" />
          <rect x="24" y="37.5" width="8" height="1.2" rx="0.6" fill="#D4D4D8" />
        </svg>
      );

    case 'blur-frame':
      return (
        <svg viewBox="0 0 36 44" className="w-8 h-10 shrink-0" aria-hidden="true">
          <rect x="0.5" y="0.5" width="35" height="43" rx="2.5" fill="#2A333D" stroke={borderCol} />
          <rect x="5" y="5" width="26" height="25" rx="2.5" fill="#64748B" />
          <rect x="13" y="33.5" width="10" height="1.6" rx="0.8" fill="#F8FAFC" />
          <rect x="9" y="37" width="18" height="1.3" rx="0.6" fill="#CBD5E1" />
        </svg>
      );

    case 'color-palette':
      return (
        <svg viewBox="0 0 36 44" className="w-8 h-10 shrink-0" aria-hidden="true">
          <rect x="0.5" y="0.5" width="35" height="43" rx="2.5" fill={frameBg} stroke={borderCol} />
          <rect x="3.5" y="3.5" width="29" height="24.5" rx="0.5" fill={photoFill} />
          <rect x="3.5" y="30.5" width="5" height="3.2" rx="0.5" fill="#1F2937" />
          <rect x="9.5" y="30.5" width="5" height="3.2" rx="0.5" fill="#475569" />
          <rect x="15.5" y="30.5" width="5" height="3.2" rx="0.5" fill="#C26D2D" />
          <rect x="21.5" y="30.5" width="5" height="3.2" rx="0.5" fill="#D9A05B" />
          <rect x="27.5" y="30.5" width="5" height="3.2" rx="0.5" fill="#E5E7EB" />
          <line x1="3.5" y1="36.2" x2="32.5" y2="36.2" stroke={muted} strokeWidth="0.6" opacity="0.5" />
          <rect x="3.5" y="38.5" width="15" height="1.6" rx="0.7" fill={ink} />
          <rect x="25" y="38.5" width="7.5" height="1.6" rx="0.7" fill={muted} />
        </svg>
      );

    case 'color-wheel':
      return (
        <svg viewBox="0 0 36 44" className="w-8 h-10 shrink-0" aria-hidden="true">
          <rect x="0.5" y="0.5" width="35" height="43" rx="2.5" fill={frameBg} stroke={borderCol} />
          <rect x="4" y="4" width="28" height="23.5" rx="0.5" fill={photoFill} />
          <circle cx="9.6" cy="31.3" r="1.45" fill="#1F2937" />
          <circle cx="13.8" cy="31.3" r="1.45" fill="#475569" />
          <circle cx="18.0" cy="31.3" r="1.45" fill="#C26D2D" />
          <circle cx="22.2" cy="31.3" r="1.45" fill="#D9A05B" />
          <circle cx="26.4" cy="31.3" r="1.45" fill="#E5E7EB" />
          <line x1="8.2" y1="35.3" x2="27.8" y2="35.3" stroke={muted} strokeWidth="0.55" opacity="0.55" />
          <rect x="8.5" y="37.4" width="19" height="1.4" rx="0.7" fill={ink} />
          <rect x="13.5" y="40.0" width="9" height="1.1" rx="0.55" fill={muted} opacity="0.75" />
        </svg>
      );

    case 'exhibition-plaque':
      return (
        <svg viewBox="0 0 36 44" className="w-8 h-10 shrink-0" aria-hidden="true">
          <rect x="0.5" y="0.5" width="35" height="43" rx="2.5" fill={frameBg} stroke={borderCol} />
          <rect x="4" y="4" width="28" height="24" rx="0.5" fill={photoFill} />
          <line x1="4" y1="31.2" x2="32" y2="31.2" stroke={muted} strokeWidth="0.55" opacity="0.6" />
          <rect x="4" y="33.5" width="13.5" height="2.2" rx="0.8" fill={ink} />
          <rect x="4" y="37.4" width="11" height="1.3" rx="0.6" fill={muted} />
          <rect x="23" y="33.8" width="9" height="1.4" rx="0.6" fill={muted} />
          <rect x="20.5" y="37.4" width="11.5" height="1.3" rx="0.6" fill={ink} opacity="0.85" />
        </svg>
      );

    case 'postcard-stamp':
      return (
        <svg viewBox="0 0 36 44" className="w-8 h-10 shrink-0" aria-hidden="true">
          <rect x="0.5" y="0.5" width="35" height="43" rx="2.5" fill={active ? '#F7F4EE' : '#23201D'} stroke={borderCol} />
          <rect x="3.5" y="3.5" width="29" height="25.5" rx="0.5" fill={photoFill} />
          <rect x="3.5" y="32.5" width="12" height="1.9" rx="0.7" fill={ink} />
          <rect x="3.5" y="35.8" width="14" height="1.2" rx="0.6" fill={muted} />
          <rect x="3.5" y="38.4" width="10" height="1.1" rx="0.5" fill={muted} opacity="0.7" />
          <path d="M18.5 34.4 Q20 33.6 21.5 34.4 M18.5 36.2 Q20 35.4 21.5 36.2 M18.5 38 Q20 37.2 21.5 38" stroke={muted} strokeWidth="0.55" fill="none" opacity="0.55" />
          <circle cx="27.8" cy="36.2" r="4.1" fill="none" stroke={ink} strokeWidth="0.7" opacity="0.75" />
          <circle cx="27.8" cy="36.2" r="2.9" fill="none" stroke={ink} strokeWidth="0.45" opacity="0.55" />
          <line x1="24.2" y1="35.2" x2="31.4" y2="35.2" stroke={ink} strokeWidth="0.5" opacity="0.7" />
          <line x1="24.2" y1="37.2" x2="31.4" y2="37.2" stroke={ink} strokeWidth="0.5" opacity="0.7" />
        </svg>
      );

    case 'viewfinder-hud':
      return (
        <svg viewBox="0 0 36 44" className="w-8 h-10 shrink-0" aria-hidden="true">
          <rect x="0.5" y="0.5" width="35" height="43" rx="2.5" fill={frameBg} stroke={borderCol} />
          <rect x="4" y="4.5" width="28" height="25" rx="0.5" fill={photoFill} />
          <path d="M2.6 6.8 V3.2 H6.2 M29.8 3.2 H33.4 V6.8 M2.6 27.2 V30.8 H6.2 M29.8 30.8 H33.4 V27.2" stroke={muted} strokeWidth="0.75" fill="none" opacity="0.85" />
          <rect x="3.5" y="34.2" width="8" height="1.6" rx="0.6" fill={ink} />
          <rect x="3.5" y="37.2" width="6.5" height="1.1" rx="0.5" fill={muted} />
          {/* 居中曝光标尺 */}
          <line x1="14" y1="36.8" x2="22" y2="36.8" stroke={muted} strokeWidth="0.6" />
          <line x1="14" y1="35.4" x2="14" y2="36.8" stroke={muted} strokeWidth="0.6" />
          <line x1="18" y1="35.0" x2="18" y2="36.8" stroke={ink} strokeWidth="0.7" />
          <line x1="22" y1="35.4" x2="22" y2="36.8" stroke={muted} strokeWidth="0.6" />
          <polygon points="18,34.4 17.1,33.1 18.9,33.1" fill="#EB6A14" />
          <rect x="24.5" y="34.2" width="8" height="1.6" rx="0.6" fill={ink} />
          <rect x="25.5" y="37.2" width="7" height="1.1" rx="0.5" fill={muted} />
        </svg>
      );

    case 'polaroid':
      return (
        <svg viewBox="0 0 36 44" className="w-8 h-10 shrink-0" aria-hidden="true">
          <rect x="0.5" y="0.5" width="35" height="43" rx="2" fill={active ? '#F7F4EE' : '#272420'} stroke={borderCol} />
          <rect x="4" y="4" width="28" height="26" fill={photoFill} />
          <rect x="10" y="34" width="16" height="2" rx="1" fill={ink} />
          <rect x="12" y="38" width="12" height="1.3" rx="0.6" fill={muted} />
        </svg>
      );

    case 'film-strip':
      return (
        <svg viewBox="0 0 36 44" className="w-8 h-10 shrink-0" aria-hidden="true">
          <rect x="0.5" y="0.5" width="35" height="43" rx="2.5" fill="#0B0A09" stroke={borderCol} />
          <rect x="3" y="2.5" width="3.5" height="3.2" rx="0.6" fill="#EDE9E0" />
          <rect x="9.5" y="2.5" width="3.5" height="3.2" rx="0.6" fill="#EDE9E0" />
          <rect x="16" y="2.5" width="3.5" height="3.2" rx="0.6" fill="#EDE9E0" />
          <rect x="22.5" y="2.5" width="3.5" height="3.2" rx="0.6" fill="#EDE9E0" />
          <rect x="29" y="2.5" width="3.5" height="3.2" rx="0.6" fill="#EDE9E0" />
          <rect x="2" y="8" width="32" height="28" rx="0.8" fill="#52525B" />
          <rect x="3" y="38.3" width="3.5" height="3.2" rx="0.6" fill="#EDE9E0" />
          <rect x="9.5" y="38.3" width="3.5" height="3.2" rx="0.6" fill="#EDE9E0" />
          <rect x="16" y="38.3" width="3.5" height="3.2" rx="0.6" fill="#EDE9E0" />
          <rect x="22.5" y="38.3" width="3.5" height="3.2" rx="0.6" fill="#EDE9E0" />
          <rect x="29" y="38.3" width="3.5" height="3.2" rx="0.6" fill="#EDE9E0" />
          <rect x="3" y="6.4" width="12" height="1" rx="0.5" fill="#F2A23A" />
          <rect x="3" y="36.6" width="14" height="1" rx="0.5" fill="#F2A23A" />
        </svg>
      );

    case 'cinema-bar':
    default:
      return (
        <svg viewBox="0 0 36 44" className="w-8 h-10 shrink-0" aria-hidden="true">
          <rect x="0.5" y="0.5" width="35" height="43" rx="2.5" fill="#060607" stroke={borderCol} />
          <rect x="12" y="3.5" width="12" height="1.2" rx="0.6" fill="#A1A1AA" opacity="0.6" />
          <rect x="1" y="7" width="34" height="27" fill="#52525B" />
          <rect x="10" y="36.8" width="16" height="1.8" rx="0.8" fill="#F4EFE4" />
          <rect x="13" y="40" width="10" height="1.1" rx="0.5" fill="#A1A1AA" opacity="0.65" />
        </svg>
      );
  }
}
