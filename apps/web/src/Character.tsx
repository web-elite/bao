import { useEffect, useState } from "react";
import type { Turn } from "./api";
import {
  CloudRain,
  Droplet,
  Snowflake,
  Diamond,
  Leaf,
  Sprout,
  MoonStar,
  Star,
  CodeXml,
  Terminal,
  Sunset,
  Cloud,
  Sparkle,
  Sun,
} from "lucide-react";
const poses = {
  welcome: "01-wave",
  idle: "02-calm",
  listening: "06-curious",
  thinking: "03-thinking",
  speaking: "07-present",
  acknowledging: "02-calm",
  success: "05-celebrate",
  concerned: "12-heart",
  surprised: "09-surprised",
  peaceful: "11-meditating",
  positive: "04-thumbs-up",
  error: "10-sorry",
  sleeping: "08-sleepy",
};
type Pose = keyof typeof poses;
export function Character({
  pose,
  large = false,
}: {
  pose: Pose;
  large?: boolean;
}) {
  const size = large ? 150 : 46;
  return (
    <img
      className={large ? "wave" : "avatar"}
      data-pose={pose}
      src={"/bao-assets/stickers/" + poses[pose] + ".webp"}
      width={size}
      height={size}
      alt=""
    />
  );
}

function WelcomeFilm() {
  const [enabled, setEnabled] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
    const sync = () => setEnabled(motion.matches);
    sync();
    motion.addEventListener("change", sync);
    return () => motion.removeEventListener("change", sync);
  }, []);
  if (!enabled || failed) return <Character large pose="welcome" />;
  return (
    <video
      className="wave"
      width={150}
      height={150}
      muted
      autoPlay
      playsInline
      loop
      src="/bao-assets/bao-wave.webm"
      onError={() => setFailed(true)}
    />
  );
}
const motifs = {
  gothic: [MoonStar, Star],
  programming: [Terminal, CodeXml],
  jungle: [Leaf, Sprout],
  frost: [Snowflake, Diamond],
  sunset: [Sunset, Cloud],
  rain: [CloudRain, Droplet],
  dark: [MoonStar, Sparkle],
  light: [Sun, Sparkle],
  system: [Sun, Sparkle],
};
export function Welcome({
  draft,
  theme,
  outfit,
}: {
  draft: string;
  theme: keyof typeof motifs;
  outfit: string;
}) {
  const [Leading, Trailing] = motifs[theme] || motifs.system;
  const [rest, sleep] = useState(false);
  useEffect(() => {
    if (draft) return;
    const wake = () => {
      sleep(false);
      clearTimeout(timer);
      timer = setTimeout(() => sleep(true), 120000);
    };
    let timer = setTimeout(() => sleep(true), 120000);
    window.addEventListener("pointerdown", wake);
    window.addEventListener("keydown", wake);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pointerdown", wake);
      window.removeEventListener("keydown", wake);
    };
  }, [!!draft]);
  return (
    <div className="mascot-stage" aria-hidden="true">
      <Leading className="motif motif-a" />
      <Trailing className="motif motif-b" />
      <Sparkle className="motif motif-c" />
      <Trailing className="motif motif-d" />
      {!draft && !rest && !outfit ? (
        <WelcomeFilm />
      ) : (
        <Character
          large
          pose={draft ? "listening" : rest ? "sleeping" : "welcome"}
        />
      )}
    </div>
  );
}
export function ReplyPose({
  message,
  pending,
}: {
  message: Turn;
  pending: boolean;
}) {
  const [thinking, wait] = useState(false);
  useEffect(() => {
    wait(false);
    if (!pending) return;
    const timer = setTimeout(() => wait(true), 460);
    return () => clearTimeout(timer);
  }, [pending]);
  // This affects decoration only. Policy enforcement lives on the server.
  if (
    /آسیب|مرگ|خودکشی|خطر|سوگ|abuse|suicid|harm|danger|grief/i.test(
      message.prompt,
    )
  )
    return <Character pose="concerned" />;
  if (!pending && message.answer) {
    if (/مدیتیشن|تمرین تنفس|آرامش/.test(message.prompt))
      return <Character pose="peaceful" />;
    if (/موفق شدم|قبول شدم|عالی بود/.test(message.prompt))
      return <Character pose="positive" />;
    if (/باورم نمی‌شه|باورم نمیشه|عجب/.test(message.prompt))
      return <Character pose="surprised" />;
  }
  const pose = pending
    ? message.answer
      ? "speaking"
      : thinking
        ? "thinking"
        : "acknowledging"
    : message.answer
      ? "idle"
      : "error";
  return <Character pose={pose} />;
}
