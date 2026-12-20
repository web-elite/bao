import * as Select from "@radix-ui/react-select";
import { Check, ChevronDown, ChevronUp } from "lucide-react";

type Props = {
  label: string;
  options: [string, string, string?][];
  name?: string;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  dir?: "rtl" | "ltr";
  compact?: boolean;
};

export function Picker({
  label,
  options,
  name,
  value,
  defaultValue,
  onChange,
  dir,
  compact,
}: Props) {
  const direction =
    dir ?? (document.documentElement.dir === "ltr" ? "ltr" : "rtl");
  return (
    <Select.Root
      dir={direction}
      name={name}
      value={value}
      defaultValue={defaultValue}
      onValueChange={onChange}
    >
      <Select.Trigger
        aria-label={label}
        className={compact ? "bao-picker compact" : "bao-picker"}
        title={options.find(([id]) => id === value)?.[1]}
      >
        <Select.Value placeholder={label} />
        <Select.Icon asChild>
          <ChevronDown size={16} />
        </Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Content
          className="bao-options"
          position="popper"
          sideOffset={7}
          collisionPadding={12}
          align="start"
        >
          <Select.ScrollUpButton className="bao-scroll">
            <ChevronUp size={15} />
          </Select.ScrollUpButton>
          <Select.Viewport>
            {options.map(([id, text, badge]) => (
              <Select.Item key={id} value={id} className="bao-option">
                <Select.ItemText>
                  {badge ? (
                    <span className="model-label">
                      <bdi>{text}</bdi>
                      <small>{badge}</small>
                    </span>
                  ) : (
                    text
                  )}
                </Select.ItemText>
                <Select.ItemIndicator>
                  <Check size={17} />
                </Select.ItemIndicator>
              </Select.Item>
            ))}
          </Select.Viewport>
          <Select.ScrollDownButton className="bao-scroll">
            <ChevronDown size={15} />
          </Select.ScrollDownButton>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  );
}
