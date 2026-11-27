import type { ReactNode } from "react";
import Link from "next/link";
import Sculpture, { type SculptureKind } from "@/components/home/Sculpture";
import "./page-hero.css";

export type Crumb = { name: string; href?: string };

/**
 * The opening frame of an inner page, in the homepage hero's language: a lit
 * midnight frame, the title set as a pair (capitals, with the script line
 * tucked under them) and one azure object where the hero has its portrait.
 * Each page passes its own object, so the frames belong to one family
 * without being the same picture.
 *
 * `title` and `script` together are the page's h1, in reading order. The
 * breadcrumb is the frame's only label. Children are the page's actions;
 * most pages have none here, because their action is the content below.
 *
 * Layout, layering and breakpoints are in page-hero.css. A plain component
 * (no hooks), so server and client pages can both render it.
 */
export default function PageHero({
  crumbs,
  title,
  script,
  lede,
  kind,
  children,
}: {
  crumbs: Crumb[];
  title: string;
  script?: string;
  lede?: ReactNode;
  kind: SculptureKind;
  children?: ReactNode;
}) {
  // The capitals are sized by how much there is to set: a short word fills
  // the frame, a long title steps down so it wraps into two balanced lines.
  const size = title.length <= 10 ? "xl" : title.length <= 16 ? "lg" : "md";

  return (
    <section className="mb-16 px-2 pt-2 md:mb-24">
      <div className="page-poster rounded-[28px] md:rounded-[32px]" data-size={size}>
        <div aria-hidden="true" className="poster-grain" />

        <div className="page-poster-stage">
          <div className="page-poster-copy">
            <nav aria-label="Breadcrumb" className="page-poster-crumbs hero-rise">
              <ol>
                {crumbs.map((crumb, i) => (
                  <li key={crumb.name} aria-current={i === crumbs.length - 1 ? "page" : undefined}>
                    {crumb.href ? <Link href={crumb.href}>{crumb.name}</Link> : crumb.name}
                  </li>
                ))}
              </ol>
            </nav>

            <h1 className="page-poster-title">
              <span className="page-poster-big hero-rise-soft [--rise-delay:0.05s]">{title}</span>
              {script && (
                <>
                  {" "}
                  <em className="page-poster-script hero-rise [--rise-delay:0.3s]">{script}</em>
                </>
              )}
            </h1>

            {lede && <p className="page-poster-lede hero-rise [--rise-delay:0.5s]">{lede}</p>}
            {children && <div className="page-poster-actions hero-rise [--rise-delay:0.65s]">{children}</div>}
          </div>

          {/* Three wrappers: the first places and scales the object, the
              second plays its entrance, the third its slow float. One
              element cannot do all three; they animate the same properties. */}
          <div aria-hidden="true" className="page-poster-object">
            <div className="hero-coin-in [--in-delay:0.15s] [--in-x:48px]">
              <div className="animate-coin">
                <Sculpture kind={kind} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
