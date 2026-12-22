import { FaGithub, FaLinkedin } from "react-icons/fa";
import { site } from "@/lib/data";

export function Footer() {
  return (
    <footer className="border-t border-line py-8">
      <div className="container flex flex-col items-center justify-between gap-4 text-sm text-muted sm:flex-row">
        <p>
          © {new Date().getFullYear()} {site.name}
          <span className="hidden md:inline"> · psst, there&apos;s a secret game: try ↑ ↑ ↓ ↓ ← → ← → B A</span>
          <span className="md:hidden"> · psst, tap the Hiro. logo 5× for a secret game</span>
        </p>
        <div className="flex items-center gap-4">
          <a href="#top" className="hover:text-ink">
            Back to top ↑
          </a>
          <a href={site.socials.github} target="_blank" rel="noopener noreferrer" aria-label="GitHub" className="hover:text-ink">
            <FaGithub className="h-[18px] w-[18px]" />
          </a>
          {site.socials.linkedin && (
            <a href={site.socials.linkedin} target="_blank" rel="noopener noreferrer" aria-label="LinkedIn" className="hover:text-ink">
              <FaLinkedin className="h-[18px] w-[18px]" />
            </a>
          )}
        </div>
      </div>
    </footer>
  );
}
