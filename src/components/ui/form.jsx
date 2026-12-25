import { forwardRef } from "react";
import { clsx } from "clsx";
export const Form = forwardRef(function Form(
  { innerRef, inline, className, ...props },
  ref,
) {
  return (
    <form
      ref={innerRef || ref}
      className={clsx(inline && "tw:flex", className)}
      {...props}
    />
  );
});
export function FormGroup({
  tag = "div",
  row,
  check,
  switch: isSwitch,
  inline,
  floating,
  className,
  ...props
}) {
  const Tag = tag;
  return (
    <Tag
      className={clsx(
        check ? "form-check" : "tw:mb-4!",
        row && "layout-grid tw:flex tw:flex-wrap",
        isSwitch && "form-switch",
        inline && "tw:inline-flex",
        floating && "form-floating",
        className,
      )}
      {...props}
    />
  );
}
export function Label({ for: id, check, hidden, className, ...props }) {
  return (
    <label
      htmlFor={id}
      className={clsx(
        check ? "form-check-label" : "form-label",
        hidden && "tw:sr-only",
        className,
      )}
      {...props}
    />
  );
}
export function FormFeedback({ valid, ...props }) {
  return (
    <div
      role="alert"
      className={valid ? "valid-feedback" : "invalid-feedback"}
      {...props}
    />
  );
}
