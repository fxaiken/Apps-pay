import { go } from "./router";
export default function Link({ href, onClick, ...r }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  return <a href={`#${href.split("?")[0].slice(1) || "home"}`} onClick={(e) => { onClick?.(e); if (e.metaKey || e.ctrlKey) return; e.preventDefault(); go(href); }} {...r} />;
}
