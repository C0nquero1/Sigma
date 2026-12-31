// Add new directories to BADGES below — the marquee auto-adjusts speed and
// stays mounted on one quiet row as the list grows.
const BADGES = [
  {
    name: "Fazier",
    href: "https://fazier.com/launches/1ntegr.app",
    imgSrc:
      "https://fazier.com/api/v1//public/badges/launch_badges.svg?badge_type=featured&theme=dark",
    alt: "Fazier badge",
    width: 250,
  },
  {
    name: "Findly.tools",
    href: "https://findly.tools/1ntegr?utm_source=1ntegr&utm_medium=badge",
    imgSrc: "https://findly.tools/badges/findly-tools-badge-dark.svg",
    alt: "Featured on Findly.tools",
    width: 175,
    height: 55,
  },
  {
    name: "Twelve Tools",
    href: "https://twelve.tools",
    imgSrc: "https://twelve.tools/badge2-dark.svg",
    alt: "Featured on Twelve Tools",
    width: 148,
    height: 40,
  },
  {
    name: "Uno Directory",
    href: "https://uno.directory",
    imgSrc: "https://uno.directory/uno-directory.svg",
    alt: "Listed on Uno Directory",
    width: 120,
    height: 30,
  },
  {
    name: "KnowWhatSell",
    href: "https://knowwhatsell.com/product/1ntegr/?ref=badge",
    imgSrc: "https://knowwhatsell.com/badge-dark.svg",
    alt: "Featured on KnowWhatSell",
    width: 200,
    height: 54,
  },
  {
    name: "Turbo0",
    href: "https://turbo0.com/item/theshazamofstreeteconomy",
    imgSrc: "https://img.turbo0.com/badge-listed-dark.svg",
    alt: "Listed on Turbo0",
  },
  {
    name: "PeerPush",
    href: "https://peerpush.com/p/1ntegr",
    imgSrc: "https://peerpush.com/p/1ntegr/badge.png",
    alt: "1ntegr on PeerPush",
    width: 230,
    height: 65,
  },
  {
    name: "neeed.directory",
    href: "https://neeed.directory",
    imgSrc: "https://neeed.directory/badges/neeed-badge-dark.svg",
    alt: "Featured on neeed.directory",
    width: 139,
  },
  {
    name: "Startup Fame",
    href: "https://startupfa.me/s/1ntegr?utm_source=www.1ntegr.app",
    imgSrc: "https://startupfa.me/badges/featured-badge-small.webp",
    alt: "1ntegr - Featured on Startup Fame",
    width: 224,
    height: 36,
  },
  {
    name: "StartupBase",
    href: "https://startupbase.io/products/1ntegr?utm_source=startupbase&utm_medium=badge&utm_campaign=launch-badge-dark",
    imgSrc: "https://statics.startupbase.io/site/badges/launched-on-sb-dark.svg",
    alt: "Launched on StartupBase",
    height: 55,
  },
  {
    name: "ShowMySites",
    href: "https://www.showmysites.com",
    imgSrc: "https://www.showmysites.com/static/backlink/blue_border.webp",
    alt: "ShowMySites Badge",
    width: 200,
    height: 60,
  },
  {
    name: "FrogDR",
    href: "https://frogdr.com/1ntegr.app?utm_source=1ntegr.app",
    imgSrc: "https://frogdr.com/1ntegr.app/badge-dark.svg",
    alt: "Monitor your Domain Rating with FrogDR",
    width: 250,
    height: 54,
  },
  {
    name: "VerifiedDR",
    href: "https://verifieddr.com/website/1ntegr-app",
    imgSrc: "https://verifieddr.com/badge/1ntegr-app-dark.svg?metric=truedr",
    alt: "1ntegr.app · Website score",
    width: 220,
    height: 68,
  },
  {
    name: "DailyPings",
    href: "https://dailypings.com/p/1ntegr-real",
    imgSrc: "https://dailypings.com/badge.svg",
    alt: "Featured on DailyPings",
    title: "Featured on DailyPings",
    width: 179,
    height: 32,
  },
  {
    name: "NewTool.site",
    href: "https://newtool.site/item/1ntegr?utm_source=1ntegr.app",
    imgSrc: "https://newtool.site/badges/newtool-dark.svg",
    alt: "Featured on NewTool.site",
  },
  {
    name: "ToolDirs",
    href: "https://tooldirs.com",
    imgSrc: "https://tooldirs.com/badge/badge_dark.svg",
    alt: "Featured on ToolDirs",
    width: 200,
    height: 54,
  },
  {
    name: "RealRank",
    href: "https://www.realrank.lol/listed/1ntegr.app",
    label: "Listed on RealRank →",
  },
];

function BadgeLink({ badge, isClone = false }) {
  return (
    <a
      href={badge.href}
      target="_blank"
      rel="noopener noreferrer"
      title={badge.title}
      tabIndex={isClone ? -1 : undefined}
      className="integr-badge-link"
    >
      {badge.imgSrc ? (
        <img
          src={badge.imgSrc}
          alt={isClone ? "" : badge.alt || badge.name}
          width={badge.width}
          height={badge.height}
          className="integr-badge-img"
        />
      ) : (
        <span className="integr-badge-pill">{badge.label}</span>
      )}
    </a>
  );
}

export default function FeaturedBadges() {
  const durationSeconds = Math.max(32, BADGES.length * 6);

  return (
    <section aria-label="Listed on directories" className="integr-marquee-wrap">
      <style>{`
        .integr-marquee-wrap {
          display: flex;
          align-items: center;
          gap: 14px;
          width: 100%;
          max-width: 1080px;
          margin: 28px auto 0;
          padding: 14px 0 4px;
          border-top: 1px solid rgba(255, 255, 255, 0.06);
        }
        .integr-marquee-label {
          flex-shrink: 0;
          font-family: 'JetBrains Mono', 'Geist Mono', ui-monospace, SFMono-Regular, monospace;
          font-size: 10px;
          letter-spacing: 0.14em;
          text-transform: uppercase;
          color: rgba(161, 161, 170, 0.5);
          user-select: none;
        }
        .integr-marquee-viewport {
          position: relative;
          overflow: hidden;
          flex: 1;
          min-width: 0;
          -webkit-mask-image: linear-gradient(to right, transparent, #000 7%, #000 93%, transparent);
          mask-image: linear-gradient(to right, transparent, #000 7%, #000 93%, transparent);
        }
        .integr-marquee-track {
          display: flex;
          width: max-content;
          animation: integr-marquee-scroll ${durationSeconds}s linear infinite;
          will-change: transform;
        }
        .integr-marquee-viewport:hover .integr-marquee-track,
        .integr-marquee-viewport:focus-within .integr-marquee-track {
          animation-play-state: paused;
        }
        .integr-marquee-group {
          display: flex;
          align-items: center;
          gap: 30px;
          padding-right: 30px;
        }
        .integr-badge-link {
          display: inline-flex;
          align-items: center;
          flex-shrink: 0;
          opacity: 0.34;
          filter: grayscale(100%);
          transition: opacity 200ms ease, filter 200ms ease;
          text-decoration: none;
        }
        .integr-badge-link:hover,
        .integr-badge-link:focus-visible {
          opacity: 0.95;
          filter: grayscale(0%);
          outline: none;
        }
        .integr-badge-img {
          height: 20px;
          width: auto;
          display: block;
          object-fit: contain;
        }
        .integr-badge-pill {
          font-family: 'JetBrains Mono', 'Geist Mono', ui-monospace, SFMono-Regular, monospace;
          font-size: 10px;
          line-height: 1;
          letter-spacing: 0.04em;
          color: #a1a1aa;
          border: 1px solid rgba(255, 255, 255, 0.14);
          border-radius: 999px;
          padding: 5px 10px;
          white-space: nowrap;
        }
        @keyframes integr-marquee-scroll {
          from { transform: translateX(0); }
          to { transform: translateX(-50%); }
        }
        @media (prefers-reduced-motion: reduce) {
          .integr-marquee-track { animation: none; }
          .integr-marquee-viewport {
            overflow-x: auto;
            -webkit-mask-image: none;
            mask-image: none;
          }
          .integr-marquee-clone { display: none; }
        }
      `}</style>

      <span className="integr-marquee-label">Listed on</span>

      <div className="integr-marquee-viewport">
        <div className="integr-marquee-track">
          <div className="integr-marquee-group">
            {BADGES.map((badge) => (
              <BadgeLink key={badge.name} badge={badge} />
            ))}
          </div>
          <div className="integr-marquee-group integr-marquee-clone" aria-hidden="true">
            {BADGES.map((badge) => (
              <BadgeLink key={`clone-${badge.name}`} badge={badge} isClone />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
