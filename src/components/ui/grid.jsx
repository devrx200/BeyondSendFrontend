import { clsx } from "clsx";
export function Container({ fluid, className, ...props }) {
  return (
    <div
      className={clsx(fluid ? "tw:w-full tw:mx-auto tw:px-3" : "container", className)}
      {...props}
    />
  );
}
export function Row({ tag = "div", className, noGutters, ...props }) {
  const Tag = tag;
  return (
    <Tag
      className={clsx(
        "layout-grid tw:flex tw:flex-wrap",
        noGutters && "grid-space-0",
        className,
      )}
      {...props}
    />
  );
}
export function Col({
  tag = "div",
  className,
  xs,
  sm,
  md,
  lg,
  xl,
  xxl,
  ...props
}) {
  const Tag = tag;
  const spans = Object.entries({ xs, sm, md, lg, xl, xxl })
    .filter(([, span]) => span)
    .map(([key, span]) => {
      const prefix = key === "xs" ? "tw:" : "tw:panel-" + key + ":";
      if (span === true) return prefix + "flex-1!";
      return prefix + (span === "auto" ? "w-auto!" : "w-" + span + "/12!");
    });
  return (
    <Tag
      data-grid-cell=""
      data-fluid={!spans.length ? "" : undefined}
      className={clsx("tw:min-w-0", spans.length ? spans : "tw:flex-1!", className)}
      {...props}
    />
  );
}
