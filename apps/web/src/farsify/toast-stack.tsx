"use client";

import { type CSSProperties, useEffect, useLayoutEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { CircleCheck, CircleX, Info, TriangleAlert, X, type LucideIcon } from "lucide-react";

import "./toast-stack.css";

const useIsomorphicLayoutEffect =
  typeof window === "undefined" ? useEffect : useLayoutEffect;

type Kind = "success" | "info" | "error" | "warning";
type Toast = { id: number; kind: Kind; title: string; body: string; action?: string };

export type ToastType = Kind;

export interface ToastItem {
  id?: string | number;
  type: ToastType;
  title: string;
  body?: string;
  actionLabel?: string;
}

const ICON: Record<Kind, LucideIcon> = {
  success: CircleCheck,
  info: Info,
  error: CircleX,
  warning: TriangleAlert,
};

const POOL: Omit<Toast, "id">[] = [
  { kind: "error", title: "پرداخت انجام نشد", body: "با یک کارت دیگه امتحان کن.", action: "دوباره" },
  { kind: "info", title: "رها به تیمت اضافه شد", body: "می‌تونه کامنت بذاره و کپی کنه." },
  { kind: "success", title: "brand-kit.zip آپلود شد", body: "توی «هفته لانچ» ذخیره شد." },
  { kind: "warning", title: "حجم ذخیره‌سازی ۹۲٪ پره", body: "بالای سقف، خروجی گرفتن متوقف می‌شه." },
  { kind: "success", title: "بلوک ذخیره شد", body: "دسته سواپ رفت توی موردعلاقه‌ها." },
];

const W = 300;
const H = 64;
const SHOWN = 3;
const SPRING = { type: "spring", stiffness: 380, damping: 34, mass: 1 } as const;

export interface ToastStackProps {
  peek?: number;
  gap?: number;
  corner?: number;
  surfaceColor?: string;
  textColor?: string;
  bodyColor?: string;
  successColor?: string;
  infoColor?: string;
  warningColor?: string;
  errorColor?: string;
  ariaLabel?: string;
  className?: string;
  width?: number;
  autoPreview?: boolean;
  toasts?: ToastItem[];
  maxVisible?: number;
  dismissLabel?: string;
  onDismiss?: (toast: ToastItem) => void;
  actionDoneTitle?: string;
  actionDoneBody?: string;
  onAction?: (toast: ToastItem) => void;
}

export function ToastStack({
  peek = 14,
  gap = 10,
  corner = 20,
  surfaceColor = "#232323",
  textColor = "#fafafa",
  bodyColor = "#a3a3a7",
  successColor = "#22c55e",
  infoColor = "#7aa7ff",
  warningColor = "#f5b544",
  errorColor = "#e5484d",
  ariaLabel = "اعلان‌ها",
  className,
  width = W,
  autoPreview = false,
  toasts,
  maxVisible = SHOWN,
  dismissLabel = "بستن اعلان",
  onDismiss,
  actionDoneTitle = "پرداخت انجام شد",
  actionDoneBody = "مبلغ از کارتت کم شد.",
  onAction,
}: ToastStackProps) {
  const source: Omit<Toast, "id">[] = toasts
    ? toasts.map((t) => ({
        kind: t.type,
        title: t.title,
        body: t.body ?? "",
        action: t.actionLabel,
      }))
    : POOL;
  const shown = Math.max(0, Math.min(maxVisible, source.length));
  const sourceKey = source
    .map((t) => [t.kind, t.title, t.body, t.action ?? ""].join("\u0000"))
    .join("\u0001");
  const sourceRef = useRef(source);
  sourceRef.current = source;

  const next = useRef(shown);
  const shownRef = useRef(shown);
  shownRef.current = shown;
  const [stack, setStack] = useState<Toast[]>(() =>
    source.slice(0, shown).map((t, i) => ({ ...t, id: i })),
  );
  const stackRef = useRef(stack);
  stackRef.current = stack;

  const lastKey = useRef(sourceKey);
  useIsomorphicLayoutEffect(() => {
    const current = stackRef.current;
    const changed = lastKey.current !== sourceKey;
    lastKey.current = sourceKey;
    let target: Toast[] | null = null;
    if (changed) {
      target = sourceRef.current
        .slice(0, shown)
        .map((t) => ({ ...t, id: next.current++ }));
    } else if (current.length > shown) {
      target = current.slice(0, shown);
    } else if (current.length < shown) {
      const pool = sourceRef.current;
      if (pool.length > 0) {
        const extra: Toast[] = [];
        for (let i = current.length; i < shown; i += 1) {
          const id = next.current++;
          extra.push({ ...pool[id % pool.length], id });
        }
        target = [...current, ...extra];
      }
    }
    if (!target) return;
    stackRef.current = target;
    setStack(target);
  }, [shown, sourceKey]);
  const [leaving, setLeaving] = useState<number | null>(null);
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement | null>(null);
  const reduce = useReducedMotion();

  const listH = shown * H + Math.max(0, shown - 1) * gap;
  const stackH = H + Math.max(0, shown - 1) * peek;
  const FH = listH;

  const place = (k: number) => {
    if (open) {
      const top = (FH - listH) / 2;
      return { y: top + (shown - 1 - k) * (H + gap), scale: 1 };
    }
    const top = (FH - stackH) / 2;
    const d = Math.min(k, Math.max(0, shown - 1));
    return { y: top + (shown - 1 - d) * peek, scale: 1 - d * 0.05 };
  };

  const dismiss = (id: number) => {
    if (leaving !== null) return;
    const target = stackRef.current.find((t) => t.id === id);
    if (target && onDismiss)
      onDismiss({
        id: target.id,
        type: target.kind,
        title: target.title,
        body: target.body,
        actionLabel: target.action,
      });
    setLeaving(id);
    window.setTimeout(() => {
      setStack((s) => {
        const rest = s.filter((t) => t.id !== id);
        const n = next.current++;
        const pool = sourceRef.current;
        if (pool.length === 0) return rest;
        const fresh = { ...pool[n % pool.length], id: n };
        return [fresh, ...rest].slice(0, shownRef.current);
      });
      setLeaving(null);
    }, 220);
  };

  const act = (toast: Toast) => {
    if (onAction) {
      onAction({
        id: toast.id,
        type: toast.kind,
        title: toast.title,
        body: toast.body,
        actionLabel: toast.action,
      });
      return;
    }
    setStack((s) =>
      s.map((t) =>
        t.id === toast.id
          ? {
              ...t,
              kind: "success",
              title: actionDoneTitle,
              body: actionDoneBody,
              action: undefined,
            }
          : t,
      ),
    );
  };

  const call = useRef({ dismiss, front: stack[0]?.id });
  call.current = { dismiss, front: stack[0]?.id };
  useEffect(() => {
    if (!autoPreview) return undefined;
    let alive = true;
    let timer = 0;
    const at = (ms: number, fn: () => void) => {
      timer = window.setTimeout(() => {
        if (alive) fn();
      }, ms);
    };
    const cycle = () => {
      setOpen(true);
      at(1500, () => {
        const id = call.current.front;
        if (id !== undefined) call.current.dismiss(id);
      });
      at(3400, () => setOpen(false));
      at(4400, cycle);
    };
    at(600, cycle);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoPreview]);

  return (
    <div
      ref={root}
      className={className ? `tst ${className}` : "tst"}
      role="region"
      aria-label={ariaLabel}
      data-open={open || undefined}
      style={
        {
          width,
          height: FH,
          "--tst-r": `${corner}px`,
          "--tst-surface": surfaceColor,
          "--tst-ink": textColor,
          "--tst-body": bodyColor,
          "--tst-success": successColor,
          "--tst-info": infoColor,
          "--tst-warning": warningColor,
          "--tst-error": errorColor,
        } as CSSProperties
      }
      onPointerOver={() => setOpen(true)}
      onPointerOut={(e) => {
        const to = e.relatedTarget as Node | null;
        if (!to || !root.current?.contains(to)) setOpen(false);
      }}
      onFocus={() => setOpen(true)}
      onBlur={(e) => {
        if (!root.current?.contains(e.relatedTarget as Node | null)) setOpen(false);
      }}
    >
      <div
        className="sr-only"
        role="status"
        aria-live={autoPreview ? "off" : "polite"}
        aria-atomic="true"
      >
        {stack[0] ? `${stack[0].title}: ${stack[0].body}` : ""}
      </div>
      {stack.map((t, k) => {
        const Icon = ICON[t.kind];
        const out = leaving === t.id;
        const p = place(k);
        const front = k === 0;
        return (
          <motion.div
            key={t.id}
            className="tst-toast"
            data-kind={t.kind}
            data-front={front || undefined}
            style={{ height: H, zIndex: shown - k }}
            initial={{ y: place(0).y + 24, scale: 1, opacity: 0, x: 0 }}
            animate={
              out
                ? { y: p.y, scale: p.scale, opacity: 0, x: -60 }
                : { y: p.y, scale: p.scale, opacity: 1, x: 0 }
            }
            transition={
              reduce
                ? { duration: 0 }
                : out
                  ? { duration: 0.22, ease: [0.4, 0, 1, 1] }
                  : SPRING
            }
            aria-hidden={!open && !front ? true : undefined}
          >
            <span className="tst-icon">
              <Icon size={18} strokeWidth={2} aria-hidden="true" />
            </span>
            <span className="tst-text">
              <b>{t.title}</b>
              <span>{t.body}</span>
            </span>
            {t.action && (
              <button
                type="button"
                className="tst-act"
                tabIndex={open || front ? 0 : -1}
                onClick={() => act(t)}
              >
                {t.action}
              </button>
            )}
            <button
              type="button"
              className="tst-x"
              aria-label={`${dismissLabel} ${t.title}`}
              tabIndex={open || front ? 0 : -1}
              onClick={() => dismiss(t.id)}
            >
              <X size={16} strokeWidth={2} aria-hidden="true" />
            </button>
          </motion.div>
        );
      })}
    </div>
  );
}

export default ToastStack;
