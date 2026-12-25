import { forwardRef } from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva } from "class-variance-authority";
import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

const variants = cva(
  "btn tw:inline-flex tw:items-center tw:justify-center tw:gap-1.5 tw:rounded-lg tw:font-medium tw:transition-colors tw:disabled:pointer-events-none tw:disabled:opacity-50 tw:focus-visible:ring-2",
  {
    variants: {
      size: { sm: "btn-sm", lg: "btn-lg" },
      block: { true: "tw:w-full" },
      active: { true: "active" },
    },
  },
);
export const Button = forwardRef(function Button(
  {
    tag,
    asChild,
    color = "secondary",
    outline,
    size,
    block,
    active,
    className,
    type,
    disabled,
    ...props
  },
  ref,
) {
  const Tag = asChild ? Slot : tag || (props.href ? "a" : "button");
  return (
    <Tag
      {...props}
      ref={ref}
      type={type ?? (Tag === "button" ? "button" : undefined)}
      disabled={disabled}
      aria-disabled={disabled || undefined}
      className={twMerge(
        clsx(
          variants({ size, block, active }),
          "btn-" + (outline ? "outline-" : "") + color,
          className,
        ),
      )}
    />
  );
});
export function ButtonGroup({ vertical, size, className, ...props }) {
  return (
    <div
      role="group"
      className={clsx(
        "btn-group tw:inline-flex",
        vertical && "tw:flex-col",
        size && "btn-group-" + size,
        className,
      )}
      {...props}
    />
  );
}
