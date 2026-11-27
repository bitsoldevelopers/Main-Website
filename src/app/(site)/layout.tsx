import { Fraunces, League_Gothic } from "next/font/google";
import "@/components/navbar/navbar.css";
import SmoothScroll from "@/components/SmoothScroll";
import Navbar from "@/components/navbar/Navbar";
import Footer from "@/components/Footer";
import { ContactPopup, FloatingDock, ChatWidget } from "@/components/ClientDynamics";

// The two poster faces. Declared here, not in the root layout, so only the
// public site downloads them. League Gothic's width axis lets the capitals be
// set narrower than its default cut; Fraunces is loaded in italic only, for
// the script words beside them.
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

/**
 * Chrome shared by every public page: navbar, footer, smooth scrolling and
 * the floating contact/chat widgets. The admin panel lives outside this route
 * group so it gets none of it. `site-poster` is the scope of the public
 * theme in globals.css ("Poster theme"): the dark palette, the display type
 * and the two font variables above all hang off this element, so anything
 * portalled out of the page has to land inside it (see NavPortal).
 */
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`site-poster ${posterDisplay.variable} ${posterScript.variable} relative min-h-screen`}>
      <SmoothScroll>
        <div className="relative z-10 flex min-h-screen flex-col">
          <Navbar />
          <main className="flex-grow">{children}</main>
          <Footer />
        </div>
      </SmoothScroll>
      <ContactPopup />
      <FloatingDock />
      <ChatWidget />
    </div>
  );
}
