import type { CategoryId } from "@/lib/registry";

/**
 * The Neon Arcade icon set — original stroke icons drawn for lousuper.dev.
 * One glyph per workshop, all on a 24x24 grid, 1.7 stroke, round caps,
 * currentColor so each workshop's neon color drives them. No emoji, no
 * stock, no icon font: these paths are the site's own.
 */

type IconProps = { className?: string };

function base(props: IconProps) {
  return {
    className: props.className,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.7,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
    focusable: false,
  };
}

export function DevelopersIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="m8.5 7-5 5 5 5" />
      <path d="m15.5 7 5 5-5 5" />
      <path d="m13.2 4-2.4 16" />
    </svg>
  );
}

export function ItAdminsIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <rect x="3" y="4" width="18" height="7" rx="1.5" />
      <rect x="3" y="13" width="18" height="7" rx="1.5" />
      <path d="M6.5 7.5h.01M6.5 16.5h.01" strokeWidth={2.6} />
      <path d="M10.5 7.5H17M10.5 16.5H17" />
    </svg>
  );
}

export function DevOpsIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M6.2 15.5c-1.9 0-3.2-1.4-3.2-3.5s1.3-3.5 3.2-3.5c3 0 5.6 7 8.6 7 1.9 0 3.2-1.4 3.2-3.5s-1.3-3.5-3.2-3.5c-3 0-5.6 7-8.6 7Z" />
    </svg>
  );
}

export function WebIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M3.5 12h17M12 3.5c2.4 2.3 3.6 5.2 3.6 8.5s-1.2 6.2-3.6 8.5c-2.4-2.3-3.6-5.2-3.6-8.5S9.6 5.8 12 3.5Z" />
    </svg>
  );
}

export function DesignLabIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M12 3.5 19 20l-7-2.4L5 20 12 3.5Z" />
      <circle cx="12" cy="13.5" r="1.6" />
    </svg>
  );
}

export function ServiceDesignIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <circle cx="5" cy="5.5" r="1.8" />
      <circle cx="19" cy="5.5" r="1.8" />
      <circle cx="12" cy="12" r="1.8" />
      <circle cx="5" cy="18.5" r="1.8" />
      <circle cx="19" cy="18.5" r="1.8" />
      <path d="M6.6 6.6 10.4 10.6M17.4 6.6l-3.8 4M6.6 17.4l3.8-3.4M17.4 17.4l-3.8-3.4" />
    </svg>
  );
}

export function LearningArcadeIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M7 8.5h10a5 5 0 0 1 5 5c0 2.8-2.2 5-4.6 5-1.5 0-2.6-.7-3.6-1.9H10.2c-1 1.2-2.1 1.9-3.6 1.9C4.2 18.5 2 16.3 2 13.5a5 5 0 0 1 5-5Z" transform="translate(0 -1)" />
      <path d="M7.5 10.5v4M5.5 12.5h4" />
      <path d="M16 11.5h.01M18 14h.01" strokeWidth={2.6} />
    </svg>
  );
}

export function DataIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <ellipse cx="12" cy="5.5" rx="7.5" ry="2.8" />
      <path d="M4.5 5.5v13c0 1.6 3.4 2.8 7.5 2.8s7.5-1.2 7.5-2.8v-13" />
      <path d="M4.5 12c0 1.6 3.4 2.8 7.5 2.8s7.5-1.2 7.5-2.8" />
    </svg>
  );
}

export function QaIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <rect x="5" y="4" width="14" height="17" rx="2" />
      <path d="M9 4.5V3h6v1.5" />
      <path d="m9 14.5 2.2 2.2L15.5 12" />
    </svg>
  );
}

export function SecurityIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M12 3 5 5.8v5.4c0 4.6 3 7.9 7 9.8 4-1.9 7-5.2 7-9.8V5.8L12 3Z" />
      <circle cx="12" cy="10.5" r="1.8" />
      <path d="M12 12.3v2.7" />
    </svg>
  );
}

export function AiMlIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <circle cx="5.5" cy="6" r="1.9" />
      <circle cx="5.5" cy="18" r="1.9" />
      <circle cx="12" cy="12" r="2.2" />
      <circle cx="18.5" cy="6" r="1.9" />
      <circle cx="18.5" cy="18" r="1.9" />
      <path d="M7.2 7.2 10.2 10M7.2 16.8 10.2 14M13.8 10l2.9-2.7M13.8 14l2.9 2.7" />
    </svg>
  );
}

export function MobileIotIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <rect x="7" y="2.5" width="10" height="19" rx="2" />
      <path d="M10.8 18.8h2.4" />
      <path d="M10.2 6.2a2.6 2.6 0 0 1 3.6 0M8.9 4a5.4 5.4 0 0 1 6.2 0" transform="translate(1.2 2.2) scale(0.82)" />
    </svg>
  );
}

export function CreatorsIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M19.5 4.5c-5 .8-9.7 3.4-12.3 8.2L4 19l1.2.6L11.5 17c4.9-2.4 7.6-7.2 8-12.5Z" />
      <path d="M6.5 17.5C9 13 12.5 9.4 17 6.6" />
    </svg>
  );
}

export function MusicIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M4 15v-2.5A8 8 0 0 1 20 12.5V15" />
      <rect x="3" y="14.5" width="4" height="7" rx="1.8" />
      <rect x="17" y="14.5" width="4" height="7" rx="1.8" />
      <path d="M20.5 21.5c-3 .5-5.5-.4-6.5-2.5" />
    </svg>
  );
}

export function EverydayIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="m4 11 8-7 8 7" />
      <path d="M6 9.5V20h12V9.5" />
      <path d="M12 16.8s-2.6-1.6-2.6-3.3c0-.9.7-1.5 1.4-1.5.5 0 1 .3 1.2.7.2-.4.7-.7 1.2-.7.7 0 1.4.6 1.4 1.5 0 1.7-2.6 3.3-2.6 3.3Z" />
    </svg>
  );
}

export function StudioIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M4 8.5h2.2l1.8-2.5h8l1.8 2.5H20a1.5 1.5 0 0 1 1.5 1.5v8A1.5 1.5 0 0 1 20 19.5H4A1.5 1.5 0 0 1 2.5 18v-8A1.5 1.5 0 0 1 4 8.5Z" />
      <circle cx="12" cy="13.8" r="3.4" />
      <path d="M17.8 10.8h.01" strokeWidth={2.6} />
    </svg>
  );
}

export function AfterDarkIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5Z" />
      <path d="m17.5 3.5.6 1.7 1.7.6-1.7.6-.6 1.7-.6-1.7-1.7-.6 1.7-.6.6-1.7Z" />
    </svg>
  );
}

export function CompressionLabIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M9 4 4 9M4 5.5V9h3.5M15 4l5 5M20 5.5V9h-3.5M9 20l-5-5M4 18.5V15h3.5M15 20l5-5M20 18.5V15h-3.5" />
    </svg>
  );
}

export function CodeLabIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M10 3h4M10.5 3v5.2L5 17.5A2.2 2.2 0 0 0 7 21h10a2.2 2.2 0 0 0 2-3.5L13.5 8.2V3" />
      <path d="M7.5 15h9" />
      <path d="M10.5 18h.01M14 17.4h.01" strokeWidth={2.6} />
    </svg>
  );
}

export function AccessShelfIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M2.5 12S6 5.8 12 5.8 21.5 12 21.5 12 18 18.2 12 18.2 2.5 12 2.5 12Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

export function CryptoIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M9.5 6.5v11M9.5 6.5h4.2a3 3 0 0 1 0 6H9.5m0 0h4.9a3 3 0 0 1 0 6H9.5M11 4.8v2M13.8 4.8v2M11 17.2v2M13.8 17.2v2" />
    </svg>
  );
}

export function RedTapeIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <circle cx="12" cy="4.8" r="2.1" />
      <path d="M12 6.9v2.6M9.8 9.5h4.4l1.6 4.5H8.2L9.8 9.5Z" />
      <path d="M5 17.8h14M6.8 17.8v2.7h10.4v-2.7" />
    </svg>
  );
}

export function SellersIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M3.5 3.5H11l9.5 9.5a2 2 0 0 1 0 2.8l-4.7 4.7a2 2 0 0 1-2.8 0L3.5 11V3.5Z" />
      <circle cx="8" cy="8" r="1.8" />
    </svg>
  );
}

export function ProductIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M12 3.5v17" />
      <path d="M12 4.5h7.2l-2.1 2.6 2.1 2.6H12" />
      <path d="M12 11.5H4.8l2.1 2.6-2.1 2.6H12" />
      <path d="M8 20.5h8" />
    </svg>
  );
}

export function JarIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M8 3.5h8M9 3.5v2c0 .6-.3 1-.7 1.4C6.9 8.2 6.5 9.3 6.5 11v7.5A2.5 2.5 0 0 0 9 21h6a2.5 2.5 0 0 0 2.5-2.5V11c0-1.7-.4-2.8-1.8-4.1-.4-.4-.7-.8-.7-1.4v-2" />
      <path d="M6.5 14.5h11" />
      <circle cx="10" cy="17.8" r="1.1" />
      <circle cx="14" cy="17.8" r="1.1" />
    </svg>
  );
}

export function ArcadeIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M12 13.5v-6" />
      <circle cx="12" cy="5.5" r="2.2" />
      <path d="M5.5 21a6.5 6.5 0 0 1 13 0Z" />
      <circle cx="9" cy="17" r="0.6" />
      <circle cx="15" cy="17" r="0.6" />
    </svg>
  );
}

export const CATEGORY_ICONS: Record<CategoryId, (props: IconProps) => React.ReactNode> = {
  developers: DevelopersIcon,
  "it-admins": ItAdminsIcon,
  devops: DevOpsIcon,
  web: WebIcon,
  "design-lab": DesignLabIcon,
  "service-design": ServiceDesignIcon,
  "learning-arcade": LearningArcadeIcon,
  data: DataIcon,
  qa: QaIcon,
  security: SecurityIcon,
  "ai-ml": AiMlIcon,
  "mobile-iot": MobileIotIcon,
  creators: CreatorsIcon,
  music: MusicIcon,
  everyday: EverydayIcon,
  studio: StudioIcon,
  "after-dark": AfterDarkIcon,
  "compression-lab": CompressionLabIcon,
  "code-lab": CodeLabIcon,
  "access-shelf": AccessShelfIcon,
  crypto: CryptoIcon,
  "red-tape": RedTapeIcon,
  sellers: SellersIcon,
  product: ProductIcon,
  "the-arcade": ArcadeIcon,
};

/** The workshop's glyph in its neon color, on a tinted tile. */
export function CategoryIconTile({
  categoryId,
  color,
  size = "md",
}: {
  categoryId: CategoryId;
  color: string;
  size?: "sm" | "md" | "lg";
}) {
  const Icon = CATEGORY_ICONS[categoryId];
  const box = size === "lg" ? "h-14 w-14 rounded-2xl" : size === "sm" ? "h-8 w-8 rounded-lg" : "h-11 w-11 rounded-xl";
  const glyph = size === "lg" ? "h-7 w-7" : size === "sm" ? "h-4.5 w-4.5" : "h-5.5 w-5.5";
  return (
    <span
      aria-hidden
      className={`inline-flex shrink-0 items-center justify-center ${box}`}
      style={{
        color,
        backgroundColor: `${color}1a`,
        boxShadow: `inset 0 0 0 1px ${color}55, 0 0 18px -8px ${color}`,
      }}
    >
      <Icon className={glyph} />
    </span>
  );
}
