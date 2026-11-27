import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DIcons } from "@/components/ui/dicons";
import { Eyebrow } from "@/components/home/editorial";
import GlassSpheres from "@/components/home/GlassSpheres";
import { contactInfo } from "@/lib/navigation";

const socials = [
  { label: "Email", href: `mailto:${contactInfo.email}`, icon: DIcons.Mail, external: false },
  { label: "WhatsApp", href: `https://wa.me/${contactInfo.whatsapp}`, icon: DIcons.WhatsApp, external: true },
  { label: "LinkedIn", href: contactInfo.social.linkedin, icon: DIcons.LinkedIn, external: true },
  { label: "Instagram", href: contactInfo.social.instagram, icon: DIcons.Instagram, external: true },
  { label: "Facebook", href: contactInfo.social.facebook, icon: DIcons.Facebook, external: true },
];

const links = [
  { name: "Services", href: "/services" },
  { name: "Portfolio", href: "/portfolio" },
  { name: "Pricing", href: "/pricing" },
  { name: "About", href: "/about" },
  { name: "Blog", href: "/blog" },
  { name: "Careers", href: "/careers" },
  { name: "Contact", href: "/contact" },
  { name: "Privacy", href: "/privacy" },
  { name: "Terms", href: "/terms" },
  { name: "Cookies", href: "/cookies" },
  { name: "Refunds", href: "/refund" },
  { name: "Compliance", href: "/compliance" },
];

/**
 * The closing frame on every public page: a lit poster panel with the call
 * to action and the glass spheres, a row of social links along its foot, the
 * wordmark set huge in the capitals, and a slim bottom bar with the copyright
 * and the site's links.
 */
export default function Footer() {
  return (
    <footer className="pt-16 md:pt-24">
      <div className="wrap">
        <div className="poster-panel rounded-[28px] px-7 pb-8 pt-12 [--glow-x:82%] [--glow-y:38%] md:rounded-[32px] md:px-16 md:pb-9 md:pt-16">
          <div className="grid items-center gap-12 lg:grid-cols-[1.05fr_1fr] lg:gap-16">
            <div>
              <Eyebrow>Goal → Growth</Eyebrow>
              <h2 className="display-lg mt-7 max-w-[620px] text-white">
                Got a growth goal <em>you want to bring to life?</em>
              </h2>
              <Link href="/contact" className="mt-9 inline-block">
                <Button size="lg">
                  Book a free strategy call
                  <ArrowRight className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
                </Button>
              </Link>
            </div>
            <div className="relative h-[260px] overflow-hidden rounded-[20px] ring-1 ring-white/10 md:h-[340px]">
              <GlassSpheres />
            </div>
          </div>

          <ul className="type-caps mt-14 grid grid-cols-2 gap-x-6 gap-y-5 border-t border-white/15 pt-7 text-[11px] sm:grid-cols-3 md:flex md:justify-between">
            {socials.map(({ label, href, icon: Icon, external }) => (
              <li key={label}>
                <a
                  href={href}
                  target={external ? "_blank" : undefined}
                  rel={external ? "noopener noreferrer" : undefined}
                  className="inline-flex items-center gap-2 text-white/75 transition-colors hover:text-white"
                >
                  {/* The brand icons carry their own colours; flattened to the footer's white. */}
                  <Icon className="h-3.5 w-3.5 [filter:grayscale(1)_brightness(1.5)]" />
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </div>

        {/* wordmark */}
        <div aria-hidden="true" className="select-none overflow-hidden pt-8 md:pt-10">
          <div className="bg-gradient-to-b from-azure-soft/70 via-azure/55 to-midnight bg-clip-text text-center font-heading text-[38vw] leading-[0.82] text-transparent md:text-[clamp(220px,31vw,460px)]">
            bitsol
          </div>
        </div>

        <div className="flex flex-col gap-5 border-t border-border py-7 text-[13px] text-muted-foreground md:flex-row md:items-center md:justify-between">
          <p>© {new Date().getFullYear()} BITSOL Marketing PVT LTD · Lahore, Pakistan</p>
          <nav aria-label="Footer">
            <ul className="flex flex-wrap gap-x-5 gap-y-2">
              {links.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="transition-colors hover:text-foreground">
                    {link.name}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </div>
    </footer>
  );
}
