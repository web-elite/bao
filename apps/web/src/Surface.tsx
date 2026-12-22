import { type ReactNode } from "react";
import {
  Crown,
  History,
  Target,
  Settings2,
  ShoppingBag,
  Shield,
} from "lucide-react";
import SpotlightCard from "./farsify/spotlight-card";
import SquishSwitch from "./farsify/squish-switch";
const symbols = {
  history: History,
  goals: Target,
  privacy: Shield,
  subscription: Crown,
  shop: ShoppingBag,
  settings: Settings2,
};
export function Panel({
  className,
  children,
}: {
  className: string;
  children: ReactNode;
}) {
  return (
    <SpotlightCard
      className={"surface " + className}
      spotlightColor="var(--accent)"
      intensity={0.09}
      grain={0}
      borderGlow={0.4}
    >
      {children}
    </SpotlightCard>
  );
}
export function PageTitle({
  kind,
  children,
}: {
  kind: keyof typeof symbols;
  children: ReactNode;
}) {
  const Icon = symbols[kind];
  return (
    <header className="page-title">
      <span>
        <Icon size={24} />
      </span>
      <h2>{children}</h2>
    </header>
  );
}
export function Toggle({
  label,
  checked,
  disabled = false,
  onChange,
}: {
  label: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <SquishSwitch
      label={label}
      ariaLabel={label}
      checked={checked}
      disabled={disabled}
      onChange={onChange}
      width={52}
      height={30}
      trackColor="var(--muted)"
      trackOnColor="var(--brand)"
      thumbColor="var(--paper)"
      thumbOnColor="var(--on-brand)"
    />
  );
}
