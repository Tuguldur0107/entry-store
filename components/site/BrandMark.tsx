// Брэнд тэмдэг — entry.mn-тэй ижил (дөрвөлжин + 3 зураас), өнгө токеноос.
import s from "./site.module.css";

export default function BrandMark() {
  return (
    <svg className={s.brandMark} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <rect width="64" height="64" rx="15" fill="currentColor" />
      <rect x="17" y="19" width="30" height="5" rx="2.5" fill="var(--site-accent-ink)" />
      <rect x="17" y="30" width="21" height="5" rx="2.5" fill="var(--site-accent-ink)" />
      <rect x="17" y="41" width="30" height="5" rx="2.5" fill="var(--site-accent-ink)" />
    </svg>
  );
}
