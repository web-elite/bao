// Farsify ThemeSelector and SaveButton adapted for Bao. See LICENSE.md.
import { LoaderCircle, Save } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
export function ThemePreview({ id }: { id: string }) {
  return (
    <span aria-hidden="true" className={"theme-swatch miniature " + id}>
      <span />
      <span />
      <span />
    </span>
  );
}
export function SaveButton({
  busy,
  children,
}: {
  busy: boolean;
  children: string;
}) {
  const reduce = useReducedMotion();
  return (
    <button
      className="primary action-save"
      disabled={busy}
      aria-busy={busy}
      type="submit"
    >
      <AnimatePresence initial={false} mode="wait">
        <motion.span
          aria-hidden="true"
          key={String(busy)}
          initial={{ opacity: 0, scale: 0.75 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.75 }}
          transition={{ duration: reduce ? 0 : 0.1 }}
        >
          {busy ? <LoaderCircle size={17} /> : <Save size={17} />}
        </motion.span>
      </AnimatePresence>
      {children}
    </button>
  );
}
