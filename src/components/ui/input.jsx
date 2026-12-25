import { forwardRef } from "react";
import { clsx } from "clsx";
export const Input = forwardRef(function Input(
  {
    type = "text",
    tag,
    bsSize,
    invalid,
    valid,
    innerRef,
    plaintext,
    className,
    ...props
  },
  ref,
) {
  const Tag = tag || (["select", "textarea"].includes(type) ? type : "input");
  const base = ["checkbox", "radio"].includes(type)
    ? "form-check-input"
    : type === "select"
      ? "form-select"
      : plaintext
        ? "form-control-plaintext"
        : "form-control";
  return (
    <Tag
      ref={innerRef || ref}
      type={Tag === "input" ? type : undefined}
      aria-invalid={invalid || undefined}
      className={clsx(
        base,
        "tw:min-w-0 tw:disabled:opacity-60 tw:focus-visible:ring-2",
        bsSize && base + "-" + bsSize,
        invalid && "is-invalid",
        valid && "is-valid",
        className,
      )}
      {...props}
    />
  );
});
export function InputGroup({ size, className, ...props }) {
  return (
    <div
      className={clsx(
        "input-group tw:flex tw:items-stretch",
        size && "input-group-" + size,
        className,
      )}
      {...props}
    />
  );
}
export function InputGroupText({ className, ...props }) {
  return (
    <span
      className={clsx(
        "input-group-text tw:inline-flex tw:items-center",
        className,
      )}
      {...props}
    />
  );
}
