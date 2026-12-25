import { clsx } from "clsx";
export function Card({
  tag = "div",
  body,
  color,
  inverse,
  outline,
  className,
  ...props
}) {
  const Tag = tag;
  return (
    <Tag
      className={clsx(
        "card tw:flex tw:min-w-0 tw:flex-col tw:rounded-xl tw:bg-white tw:shadow-sm",
        body && "card-body",
        color && (outline ? "border-" : "bg-") + color,
        inverse && "text-white",
        className,
      )}
      {...props}
    />
  );
}
export function CardHeader({ tag = "div", className, ...props }) {
  const Tag = tag;
  return (
    <Tag
      className={clsx("card-header tw:px-5 tw:py-4", className)}
      {...props}
    />
  );
}
export function CardContent({ className, ...props }) {
  return (
    <div
      className={clsx("card-body tw:flex-auto tw:p-5", className)}
      {...props}
    />
  );
}
export { CardContent as CardBody };
export function CardFooter({ className, ...props }) {
  return (
    <div
      className={clsx("card-footer tw:px-5 tw:py-3", className)}
      {...props}
    />
  );
}
