// ChatGPT / Claude-ийн лого бүхий мөр — брэнд тэмдэг (react-icons), өнгө токеноос.
import { BsOpenai } from "react-icons/bs";
import { SiClaude } from "react-icons/si";
import s from "./site.module.css";

export default function AiLogos({ label }: { label: string }) {
  return (
    <div className={s.aiLogos}>
      <span className={s.aiLogosLabel}>{label}</span>
      <span className={s.aiLogo}><BsOpenai aria-hidden="true" /> ChatGPT</span>
      <span className={s.aiLogo}><SiClaude aria-hidden="true" /> Claude</span>
    </div>
  );
}
