import { clsx } from "clsx";
export function Badge({
  tag = "span",
  color = "secondary",
  pill,
  className,
  ...props
}) {
  const Tag = tag;
  return (
    <Tag
      className={clsx(
        "badge tw:inline-flex tw:items-center tw:gap-1 tw:font-medium",
        "bg-" + color,
        pill && "tw:rounded-full!",
        className,
      )}
      {...props}
    />
  );
}
