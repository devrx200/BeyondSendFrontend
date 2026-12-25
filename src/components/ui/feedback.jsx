import { LoaderCircle, X } from "lucide-react";
import { clsx } from "clsx";
export function Spinner({ size, color, className, children, style }) {
  return (
    <span
      role="status"
      style={style}
      className={clsx("tw:inline-flex", color && "text-" + color, className)}
    >
      <LoaderCircle
        className="tw:animate-spin"
        size={size === "sm" ? 15 : 24}
      />
      <span className="tw:sr-only">{children || "Loading"}</span>
    </span>
  );
}
export function Alert({
  color = "success",
  isOpen = true,
  toggle,
  className,
  children,
  style,
}) {
  return isOpen ? (
    <div
      role="alert"
      className={clsx("alert", "alert-" + color, className)}
      style={style}
    >
      {children}
      {toggle && (
        <button type="button" aria-label="Dismiss" onClick={toggle}>
          <X size={16} />
        </button>
      )}
    </div>
  ) : null;
}
export function Progress({
  value,
  max = 100,
  color = "primary",
  className,
  style,
  children,
}) {
  return (
    <div
      className={clsx("progress", className)}
      style={style}
      role="progressbar"
      aria-valuenow={value}
      aria-valuemax={max}
    >
      <div
        className={"progress-bar bg-" + color}
        style={{ width: Math.min(100, (100 * Number(value)) / max) + "%" }}
      >
        {children}
      </div>
    </div>
  );
}
