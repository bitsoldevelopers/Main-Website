import Image from "next/image";
import Link from "next/link";
import { Fraunces, League_Gothic } from "next/font/google";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import HeroClock from "@/components/home/HeroClock";
import HeroLayer from "@/components/home/HeroLayer";
import CopyEmail from "@/components/home/CopyEmail";
import { InGlyph, MetaGlyph, NoteGlyph, TriangleGlyph } from "@/components/home/Partners";
import { contactInfo } from "@/lib/navigation";
import portrait from "@/assets/home/hero-portrait.webp";
import "./poster-hero.css";

// Both faces are declared here rather than in the root layout, so they are
// only preloaded on the homepage. League Gothic's width axis lets the big
// words be set narrower than its default cut; Fraunces italic is a second
// instance of the site's heading family (the layout loads the upright only).
const posterDisplay = League_Gothic({
  variable: "--font-poster",
  subsets: ["latin"],
  weight: "variable",
  axes: ["wdth"],
  display: "swap",
});

const posterScript = Fraunces({
  variable: "--font-poster-script",
  subsets: ["latin"],
  style: "italic",
  weight: "variable",
  axes: ["opsz", "SOFT", "WONK"],
  display: "swap",
});

const services = [
  { label: "SEO & local search", href: "/services/seo-optimization" },
  { label: "Meta & Google Ads", href: "/services/digital-marketing" },
  { label: "Social & content", href: "/services/content-marketing" },
  { label: "Web development", href: "/services/web-development" },
  { label: "AI automation", href: "/services/ai-automation" },
];

const platforms = [
  { name: "Google Ads", glyph: TriangleGlyph },
  { name: "Meta Ads", glyph: MetaGlyph },
  { name: "LinkedIn", glyph: InGlyph },
  { name: "TikTok", glyph: NoteGlyph },
];

/**
 * Opening frame, poster style: a midnight panel lit azure from the centre,
 * a portrait in the middle, and two stacked word pairs either side of it
 * ("Growth systems" high on the left, "Built to scale" lower on the right).
 * The copy and the one coral action sit under the left pair, the services
 * under the right, and the platforms run along the foot with the studio time
 * and email in the corners.
 *
 * The layering and the breakpoints are documented in poster-hero.css. The
 * entrance is the CSS sequence from globals.css ("Hero entrance"); the only
 * JavaScript is `HeroLayer`, which leans the portrait away from the cursor
 * and parallaxes it as the page scrolls on. The navbar reads light over this
 * frame until the page scrolls (see `onDark` in Navbar.tsx).
 */
export default function PosterHero() {
  return (
    <section className={`${posterDisplay.variable} ${posterScript.variable} px-2 pt-2`}>
      <div className="poster-hero rounded-[28px] md:rounded-[32px]">
        <div aria-hidden="true" className="poster-grain" />

        <div className="poster-stage">
          <div className="poster-left">
            <h1 className="poster-title">
              <span className="poster-big hero-rise-soft [--rise-delay:0.05s]">Growth</span>
              <span className="poster-script hero-rise [--rise-delay:0.35s]">systems</span>
            </h1>
            <p className="poster-lede hero-rise [--rise-delay:0.7s]">
              SEO, paid ads, social, web development and AI automation, connected into one growth system.
            </p>
            <p className="poster-note hero-rise [--rise-delay:0.8s]">
              A digital marketing agency in Pakistan, working with brands worldwide.
            </p>
            <Link href="/contact" className="poster-cta hero-rise [--rise-delay:0.9s]">
              Book a free strategy call
              <ArrowRight className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
            </Link>
          </div>

          <HeroLayer className="poster-figure" drift={14} scrollShift={70} range={700}>
            <Image
              src={portrait}
              alt=""
              fill
              sizes="(min-width: 1024px) 60vw, 100vw"
              // Already cut to size and compressed (36 KB), so it is served
              // as the hashed static file rather than through the optimizer.
              unoptimized
              loading="eager"
              fetchPriority="high"
              className="hero-rise object-contain object-bottom [--rise-delay:0.15s]"
            />
          </HeroLayer>

          <div className="poster-right">
            <p className="poster-tagline">
              <span className="poster-big hero-rise-soft [--rise-delay:0.2s]">Built</span>
              <span className="poster-script hero-rise [--rise-delay:0.5s]">to scale</span>
            </p>
            <ul className="poster-list hero-rise [--rise-delay:0.95s]">
              {services.map((service) => (
                <li key={service.href}>
                  <Link href={service.href}>
                    {service.label}
                    <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Raised off the bottom edge: the site's floating dock sits there. */}
          <div className="poster-platforms hero-rise [--rise-delay:1.1s]">
            <div>
              <p className="poster-platforms-label">Platforms we work with</p>
              <ul className="poster-platforms-row">
                {platforms.map((platform) => (
                  <li key={platform.name}>
                    <span aria-hidden="true" className="flex h-5 w-5 items-center justify-center">
                      {platform.glyph}
                    </span>
                    {platform.name}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Bottom left only: the chat button owns the bottom-right corner. */}
          <div className="poster-meta hero-rise [--rise-delay:1.2s]">
            <HeroClock />
            <span aria-hidden="true" className="poster-meta-rule" />
            <CopyEmail email={contactInfo.email} />
          </div>
        </div>
      </div>
    </section>
  );
}
