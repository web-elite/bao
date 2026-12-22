"use client";

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
} from "react";
import { AnimatePresence, motion } from "motion/react";
import "./budget-donut.css";

const FA_DIGITS = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];

function toFaDigits(input: string | number) {
  return String(input).replace(/\d/g, (digit) => FA_DIGITS[Number(digit)]);
}

function groupNumber(value: number, decimals = 0) {
  return value.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function formatFa(value: number, decimals = 0) {
  return toFaDigits(
    groupNumber(value, decimals).replace(/,/g, "٬").replace(/\./g, "٫"),
  );
}

export type BudgetDonutItem = {
  name: string;
  amount: number;
  color?: string;
};

export type BudgetDonutTone = "color" | "mono";

export type BudgetDonutView = "3d" | "flat";

export type BudgetDonutProps = {
  items: BudgetDonutItem[];
  title?: string;
  unit?: string;
  tone?: BudgetDonutTone;
  depth?: number;
  hole?: number;
  defaultView?: BudgetDonutView;
  value?: number | null;
  defaultValue?: number | null;
  onChange?: (index: number | null) => void;
  ariaLabel?: string;
  className?: string;
  autoPreview?: boolean;
};

const FALLBACK_COLOURS = [
  "#3d7bff",
  "#c86ff0",
  "#ffb224",
  "#34c759",
  "#38bdf8",
];
const MONO = [100, 72, 54, 38, 24];

const PLOT = 320;
const H = 204;
const CX = PLOT / 2;
const CY = H / 2;
const BIG = [92, 130] as const;
const TILT = [1, 0.6] as const;
const ROUND = [8, 10] as const;
const GAP = 5;
const SWELL = 7;
const LIFT_OUT = 16;
const LIFT_UP = 12;
const DROP = 46;
const mix = (p: readonly [number, number], t: number) =>
  p[0] + (p[1] - p[0]) * t;

const VIEWS: { value: BudgetDonutView; label: string }[] = [
  { value: "3d", label: "سه‌بعدی" },
  { value: "flat", label: "مسطح" },
];

const rad = (a: number) => ((a - 90) * Math.PI) / 180;
type Pt = [number, number];

function outline(
  a0: number,
  a1: number,
  ri: number,
  ro: number,
  c: number,
): Pt[] {
  const off = GAP / 2 + c;
  const out: Pt[] = [];
  const bend = (
    x: number,
    y: number,
    rr: number,
    from: number,
    to: number,
    n: number,
  ) => {
    for (let k = 0; k <= n; k++) {
      const t = from + ((to - from) * k) / n;
      out.push([x + rr * Math.cos(t), y + rr * Math.sin(t)]);
    }
  };
  const A = rad(a0);
  const B = rad(a1);
  const Q = Math.PI / 2;
  const go = Math.asin(off / (ro - c));
  const gi = Math.asin(off / (ri + c));
  const at = (t: number, rr: number): Pt => [rr * Math.cos(t), rr * Math.sin(t)];
  bend(...at(A + go, ro - c), c, A - Q, A + go, 6);
  bend(0, 0, ro, A + go, B - go, Math.ceil((a1 - a0) / 3));
  bend(...at(B - go, ro - c), c, B - go, B + Q, 6);
  bend(...at(B - gi, ri + c), c, B + Q, B - gi + Math.PI, 6);
  bend(0, 0, ri, B - gi, A + gi, Math.ceil((a1 - a0) / 3));
  bend(...at(A + gi, ri + c), c, A + gi - Math.PI, A - Q, 6);
  return out.filter((p, k) => {
    const q = out[(k + 1) % out.length];
    return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-4;
  });
}

function facing(pts: Pt[]): Pt[][] {
  const n = pts.length;
  const runs: Pt[][] = [];
  const near = pts.map((p, k) => pts[(k + 1) % n][0] < p[0] - 1e-6);
  const start = near.findIndex((v, k) => v && !near[(k + n - 1) % n]);
  for (let k = 0; k < n && start >= 0; k++) {
    const j = (start + k) % n;
    if (!near[j]) continue;
    if (!near[(j + n - 1) % n]) runs.push([pts[j]]);
    runs[runs.length - 1].push(pts[(j + 1) % n]);
  }
  return runs;
}

const line = (pts: Pt[]) =>
  pts.map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`).join(" L ");

type Spring = { x: number; v: number; to: number };

const settle = (s: Spring) =>
  Math.abs(s.x - s.to) < 0.001 && Math.abs(s.v) < 0.001;

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);

  return reduced;
}

function Figure({
  v,
  up,
  reduced,
}: {
  v: string;
  up: boolean;
  reduced: boolean;
}) {
  if (reduced) {
    return (
      <span className="bdg-roll" aria-hidden="true">
        {v.split("").map((c, i) => (
          <span key={i} className="bdg-wheel">
            <span className="bdg-digit">{c}</span>
          </span>
        ))}
      </span>
    );
  }

  return (
    <span className="bdg-roll" aria-hidden="true">
      {v.split("").map((c, i) => (
        <span key={`${v.length - i}`} className="bdg-wheel">
          <AnimatePresence initial={false} mode="popLayout">
            <motion.span
              key={c}
              className="bdg-digit"
              initial={{
                y: up ? "0.3em" : "-0.3em",
                opacity: 0,
                filter: "blur(3px)",
              }}
              animate={{ y: "0em", opacity: 1, filter: "blur(0px)" }}
              exit={{
                opacity: 0,
                filter: "blur(3px)",
                transition: { duration: 0.14 },
              }}
              transition={{
                duration: 0.45,
                ease: [0.34, 1.45, 0.64, 1],
                delay: i * 0.03,
              }}
            >
              {c}
            </motion.span>
          </AnimatePresence>
        </span>
      ))}
    </span>
  );
}

export function BudgetDonut({
  items,
  title = "بودجه",
  unit = "هزار تومان",
  tone = "color",
  depth = 24,
  hole = 68,
  defaultView = "3d",
  value,
  defaultValue = null,
  onChange,
  ariaLabel,
  className,
  autoPreview = false,
}: BudgetDonutProps) {
  const root = useRef<HTMLDivElement>(null);
  const initialSel = value !== undefined ? value : defaultValue;
  const initialValid =
    initialSel !== null && initialSel >= 0 && initialSel < items.length
      ? initialSel
      : null;
  const [inner, setInner] = useState<number | null>(defaultValue);
  const sel = value !== undefined ? value : inner;
  const [hot, setHot] = useState<number | null>(null);
  const [, setFrame] = useState(0);
  const top = useRef<number | null>(initialValid);
  const lift = useRef<Spring[]>(
    items.map((_, i) => {
      const on = i === initialValid ? 1 : 0;
      return { x: on, v: 0, to: on };
    }),
  );
  const hov = useRef<Spring[]>(items.map(() => ({ x: 0, v: 0, to: 0 })));
  const drop = useRef<Spring[]>(items.map(() => ({ x: 1, v: 0, to: 1 })));
  const uid = useId();
  const [view, setView] = useState<BudgetDonutView>(defaultView);
  const solid = view === "3d";
  const reduced = usePrefersReducedMotion();
  const tip = useRef<Spring>({ x: solid ? 1 : 0, v: 0, to: solid ? 1 : 0 });
  const rise = useRef<Spring[]>(
    items.map(() => ({ x: solid ? 1 : 0, v: 0, to: solid ? 1 : 0 })),
  );
  const raf = useRef(0);
  const seen = useRef(false);
  const prevSel = useRef<number | null>(initialValid);
  const segRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const keyRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const syncSprings = (list: Spring[], make: () => Spring) => {
    while (list.length < items.length) list.push(make());
    if (list.length > items.length) list.length = items.length;
  };
  syncSprings(lift.current, () => ({ x: 0, v: 0, to: 0 }));
  syncSprings(hov.current, () => ({ x: 0, v: 0, to: 0 }));
  syncSprings(drop.current, () => {
    const value = seen.current ? 0 : 1;
    return { x: value, v: 0, to: value };
  });
  syncSprings(rise.current, () => {
    const value = solid ? 1 : 0;
    return { x: value, v: 0, to: value };
  });

  useEffect(() => {
    setView(defaultView);
  }, [defaultView]);

  useEffect(() => {
    if (value === undefined) setInner(defaultValue);
  }, [defaultValue, value]);

  const total = useMemo(
    () => items.reduce((sum, item) => sum + item.amount, 0),
    [items],
  );
  const spans = useMemo(() => {
    let angle = 0;
    return items.map((item) => {
      const start = angle;
      angle += total > 0 ? (item.amount / total) * 360 : 0;
      return [start, angle] as const;
    });
  }, [items, total]);

  const pct = (amount: number) =>
    total > 0 ? Math.round((amount / total) * 100) : 0;
  const fmt = (amount: number) => formatFa(amount);

  const kick = () => {
    if (raf.current) return;
    let last = performance.now();
    const step = (now: number) => {
      const dt = Math.min(1 / 30, (now - last) / 1000);
      last = now;
      let moving = false;
      const run = (s: Spring, k: number, c: number) => {
        for (let n = 0; n < 2; n++) {
          const a = -k * (s.x - s.to) - c * s.v;
          s.v += a * (dt / 2);
          s.x += s.v * (dt / 2);
        }
        if (settle(s)) {
          s.x = s.to;
          s.v = 0;
        } else {
          moving = true;
        }
      };
      lift.current.forEach((s) => run(s, 320, 22));
      hov.current.forEach((s) => run(s, 500, 40));
      drop.current.forEach((s) => run(s, 260, 20));
      run(tip.current, 40, 12.6);
      rise.current.forEach((s) => run(s, 190, 17));
      setFrame((f) => f + 1);
      raf.current = moving ? requestAnimationFrame(step) : 0;
    };
    raf.current = requestAnimationFrame(step);
  };

  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  useEffect(() => {
    if (reduced) {
      drop.current.forEach((spring) => {
        spring.x = 0;
        spring.v = 0;
        spring.to = 0;
      });
      setFrame((f) => f + 1);
      return;
    }
    if (seen.current) return;
    const el = root.current;
    if (!el) return;
    const timers: number[] = [];
    const io = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting) || seen.current) {
        return;
      }
      seen.current = true;
      items.forEach((_, i) => {
        timers.push(
          window.setTimeout(() => {
            if (drop.current[i]) drop.current[i].to = 0;
            kick();
          }, 120 + i * 90),
        );
      });
    });
    io.observe(el);
    return () => {
      io.disconnect();
      timers.forEach(clearTimeout);
    };
  }, [items, reduced]);

  const was = useRef(solid);
  useEffect(() => {
    if (was.current === solid) return;
    was.current = solid;
    const to = solid ? 1 : 0;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      [tip.current, ...rise.current].forEach((spring) => {
        spring.x = to;
        spring.to = to;
        spring.v = 0;
      });
      setFrame((f) => f + 1);
      return;
    }
    const timers = items.map((_, i) =>
      window.setTimeout(
        () => {
          rise.current[i].to = to;
          kick();
        },
        solid ? 340 + i * 80 : i * 30,
      ),
    );
    timers.push(
      window.setTimeout(
        () => {
          tip.current.to = to;
          kick();
        },
        solid ? 0 : 120,
      ),
    );
    return () => timers.forEach(clearTimeout);
  }, [solid, items]);

  useEffect(() => {
    lift.current.forEach((spring, k) => {
      spring.to = k === sel ? 1 : 0;
    });
    if (sel !== null && sel >= 0 && sel < items.length) top.current = sel;
    const moving = lift.current.some(
      (spring) => spring.x !== spring.to || spring.v !== 0,
    );
    if (reduced) {
      lift.current.forEach((spring) => {
        spring.x = spring.to;
        spring.v = 0;
      });
      setFrame((f) => f + 1);
      return;
    }
    if (moving) kick();
  }, [items.length, reduced, sel]);

  useEffect(() => {
    if (!autoPreview || value !== undefined || items.length === 0) return;
    let alive = true;
    const pending: number[] = [];
    const at = (ms: number, fn: () => void) => {
      pending.push(
        window.setTimeout(() => {
          if (alive) fn();
        }, ms),
      );
    };
    let index = -1;
    let viewNow: BudgetDonutView = defaultView;
    const step = () => {
      if (index + 1 >= items.length) {
        index = 0;
        viewNow = viewNow === "3d" ? "flat" : "3d";
        setView(viewNow);
      } else {
        index += 1;
      }
      setInner(index);
      at(850, step);
    };
    at(500, step);
    return () => {
      alive = false;
      pending.forEach((timer) => window.clearTimeout(timer));
      setInner(defaultValue);
      setView(defaultView);
    };
  }, [
    autoPreview,
    defaultValue,
    defaultView,
    items.length,
    value,
  ]);

  const select = (i: number | null) => {
    if (i === sel) return;
    prevSel.current = sel;
    if (value === undefined) setInner(i);
    onChange?.(i);
  };

  const pick = (i: number | null) => {
    select(i === sel ? null : i);
  };

  const onViewKeyDown = (
    event: ReactKeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
    const forward = rtl ? "ArrowLeft" : "ArrowRight";
    const backward = rtl ? "ArrowRight" : "ArrowLeft";
    const last = VIEWS.length - 1;
    let next: number | null = null;
    if (event.key === forward || event.key === "ArrowDown") {
      next = index === last ? 0 : index + 1;
    } else if (event.key === backward || event.key === "ArrowUp") {
      next = index === 0 ? last : index - 1;
    } else if (event.key === "Home") {
      next = 0;
    } else if (event.key === "End") {
      next = last;
    }
    if (next === null) return;
    event.preventDefault();
    setView(VIEWS[next].value);
    segRefs.current[next]?.focus();
  };

  const onCategoryKeyDown = (
    event: ReactKeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    const count = items.length;
    if (!count) return;
    const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
    const forward = rtl ? "ArrowLeft" : "ArrowRight";
    const backward = rtl ? "ArrowRight" : "ArrowLeft";
    let next: number | null = null;
    if (event.key === forward || event.key === "ArrowDown") {
      next = (index + 1) % count;
    } else if (event.key === backward || event.key === "ArrowUp") {
      next = (index - 1 + count) % count;
    } else if (event.key === "Home") {
      next = 0;
    } else if (event.key === "End") {
      next = count - 1;
    }
    if (next === null) return;
    event.preventDefault();
    select(next);
    keyRefs.current[next]?.focus();
  };

  const point = (i: number | null) => {
    if (i === hot) return;
    hov.current.forEach((spring, k) => {
      spring.to = k === i ? 1 : 0;
    });
    setHot(i);
    if (reduced) {
      hov.current.forEach((spring) => {
        spring.x = spring.to;
        spring.v = 0;
      });
      setFrame((f) => f + 1);
      return;
    }
    kick();
  };

  if (!items.length) return null;

  const active =
    sel !== null && sel >= 0 && sel < items.length ? sel : null;
  const t = tip.current.x;
  const tilt = mix(TILT, t);
  const big = mix(BIG, t);
  const safeDepth = Math.max(0, depth);
  const safeHole = Math.max(30, Math.min(90, hole));
  const table = CY + (safeDepth / 2) * t;

  const slice = (i: number) => {
    const [s0, s1] = spans[i];
    const turn = 360 * t;
    const m = rad((s0 + s1) / 2 + turn);
    const springLift = lift.current[i];
    const springHov = hov.current[i];
    const springDrop = drop.current[i];
    const L = springLift.x;
    const up = springHov.x * (1 - Math.min(1, Math.max(0, L)));
    const d = springDrop.x;
    const ro = big + (L * SWELL + up * 2 - d * 14) * (1 - t);
    const pts = outline(
      s0 + turn,
      s1 + turn,
      (big * safeHole) / 100 - d * 14 * (1 - t),
      ro,
      mix(ROUND, t),
    );
    const tall = Math.max(0, safeDepth * rise.current[i].x);
    const ox = CX + Math.cos(m) * L * LIFT_OUT * t;
    const oy =
      table +
      Math.sin(m) * L * LIFT_OUT * t * tilt -
      (L * LIFT_UP * (1 - Math.max(0, Math.sin(m))) + up * 3 + d * DROP) *
        t;
    const at =
      (z: number) =>
      ([x, y]: Pt): Pt => [ox + x, oy + y * tilt - z];
    return {
      top: `M ${line(pts.map(at(tall)))} Z`,
      walls:
        tall < 0.3
          ? []
          : facing(pts).map((run) => ({
              d: `M ${line(run.map(at(tall + 0.5)))} L ${line(
                [...run].reverse().map(at(0)),
              )} Z`,
              y: run.reduce((sum, p) => sum + p[1], 0) / run.length,
            })),
    };
  };

  const colour = (i: number) =>
    tone === "mono"
      ? `color-mix(in srgb, var(--bdg-on) ${MONO[i % MONO.length]}%, var(--bdg-sl))`
      : (items[i].color ?? FALLBACK_COLOURS[i % FALLBACK_COLOURS.length]);

  const all = items.map((_, i) => slice(i));
  const last =
    top.current !== null &&
    top.current < items.length &&
    (lift.current[top.current]?.x ?? 0) > 0.08
      ? top.current
      : null;
  const rest = items.map((_, i) => i).filter((i) => i !== last);
  const walls = rest
    .flatMap((i) => all[i].walls.map((wall, k) => ({ ...wall, i, k })))
    .sort((a, b) => a.y - b.y);

  const sliceProps = (i: number) => ({
    style: {
      "--bdg-c": colour(i),
      opacity: Math.min(1, Math.max(0, 1 - drop.current[i].x) ** 2),
    } as CSSProperties,
    "data-dim": (active !== null && active !== i) || undefined,
    onPointerEnter: () => point(i),
    onClick: (event: ReactMouseEvent<SVGPathElement>) => {
      event.stopPropagation();
      pick(i);
    },
  });

  const shown = active === null ? total : items[active].amount;
  const up = active === null ? prevSel.current !== null : true;
  const unitSuffix = unit ? ` ${unit}` : "";

  return (
    <div
      ref={root}
      role="group"
      aria-label={ariaLabel ?? title}
      className={`bdg${className ? ` ${className}` : ""}`}
      data-tone={tone}
    >
      <div className="bdg-head">
        <h3 className="bdg-title">{title}</h3>
        <div className="bdg-seg" role="radiogroup" aria-label="حالت نمایش">
          {VIEWS.map((option, index) => (
            <button
              key={option.value}
              ref={(el) => {
                segRefs.current[index] = el;
              }}
              type="button"
              role="radio"
              aria-checked={view === option.value}
              tabIndex={view === option.value ? 0 : -1}
              className="bdg-seg-opt"
              onClick={() => setView(option.value)}
              onKeyDown={(event) => onViewKeyDown(event, index)}
            >
              {view === option.value && (
                <motion.span
                  layoutId={`${uid}-thumb`}
                  className="bdg-seg-thumb"
                  transition={
                    reduced
                      ? { duration: 0 }
                      : { type: "spring", stiffness: 380, damping: 39 }
                  }
                />
              )}
              <span className="bdg-seg-text">{option.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div
        className="bdg-plot"
        onPointerLeave={() => point(null)}
        onClick={() => active !== null && pick(null)}
      >
        <svg viewBox={`0 0 ${PLOT} ${H}`} aria-hidden="true">
          {walls.map(({ i, k, d }) => (
            <path
              key={`w${i}-${k}`}
              className="bdg-wall"
              d={d}
              {...sliceProps(i)}
            />
          ))}
          {rest.map((i) => (
            <path
              key={`t${i}`}
              className="bdg-top"
              d={all[i].top}
              {...sliceProps(i)}
            />
          ))}
          {last !== null && (
            <g>
              {all[last].walls.map((w, k) => (
                <path
                  key={k}
                  className="bdg-wall"
                  d={w.d}
                  {...sliceProps(last)}
                />
              ))}
              <path
                className="bdg-top"
                d={all[last].top}
                {...sliceProps(last)}
              />
            </g>
          )}
        </svg>

        <div className="bdg-mid">
          <span
            className="bdg-fig"
            role="img"
            aria-label={
              active === null
                ? `مجموع ${fmt(shown)}${unitSuffix}`
                : `${items[active].name} ${fmt(shown)}${unitSuffix}`
            }
          >
            <Figure v={fmt(shown)} up={up} reduced={reduced} />
          </span>
          {unit ? (
            <span className="bdg-unit" aria-hidden="true">
              {unit}
            </span>
          ) : null}
        </div>
      </div>

      <div className="bdg-keys" role="radiogroup" aria-label="مدل‌ها">
        {items.map((item, i) => (
          <button
            key={`${item.name}-${i}`}
            ref={(el) => {
              keyRefs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={active === i}
            tabIndex={active === i || (active === null && i === 0) ? 0 : -1}
            className="bdg-key"
            data-dim={(active !== null && active !== i) || undefined}
            style={{ "--bdg-c": colour(i) } as CSSProperties}
            onClick={() => pick(i)}
            onKeyDown={(event) => onCategoryKeyDown(event, i)}
            onPointerEnter={() => point(i)}
            onPointerLeave={() => point(null)}
          >
            <span className="bdg-dot" />
            <span className="bdg-key-name">{item.name}</span>
            <span className="bdg-key-pct">{formatFa(pct(item.amount))}٪</span>
          </button>
        ))}
      </div>
    </div>
  );
}

export default BudgetDonut;
