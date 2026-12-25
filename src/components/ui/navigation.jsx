import { createContext, useContext } from "react";
import { clsx } from "clsx";
const Tab = createContext(null);
export function TabContent({ activeTab, children, className }) {
  return (
    <Tab.Provider value={activeTab}>
      <div className={className}>{children}</div>
    </Tab.Provider>
  );
}
export function TabPane({ tabId, children, className }) {
  return (
    <div hidden={useContext(Tab) !== tabId} className={className}>
      {children}
    </div>
  );
}
export function Nav({
  tabs,
  pills,
  vertical,
  fill,
  justified,
  className,
  ...props
}) {
  return (
    <ul
      className={clsx(
        "nav",
        tabs && "nav-tabs",
        pills && "nav-pills",
        vertical && "tw:flex-col",
        (fill || justified) && "tw:justify-between",
        className,
      )}
      {...props}
    />
  );
}
export function NavItem({ active, className, ...props }) {
  return (
    <li
      className={clsx("nav-item", active && "active", className)}
      {...props}
    />
  );
}
export function NavLink({
  tag = "button",
  active,
  disabled,
  className,
  ...props
}) {
  const Tag = tag;
  return (
    <Tag
      type={Tag === "button" ? "button" : undefined}
      disabled={disabled}
      aria-pressed={Tag === "button" && active != null ? Boolean(active) : undefined}
      className={clsx(
        "nav-link",
        active && "active",
        disabled && "disabled",
        className,
      )}
      {...props}
    />
  );
}
export function Breadcrumb({ className, ...props }) {
  return (
    <nav aria-label="Breadcrumb">
      <ol className={clsx("breadcrumb", className)} {...props} />
    </nav>
  );
}
export function BreadcrumbItem({ active, className, ...props }) {
  return (
    <li
      className={clsx("breadcrumb-item", active && "active", className)}
      {...props}
    />
  );
}
export function Pagination({ size, className, ...props }) {
  return (
    <nav aria-label="Pagination">
      <ul
        className={clsx("pagination", size && "pagination-" + size, className)}
        {...props}
      />
    </nav>
  );
}
export function PaginationItem({ active, disabled, className, ...props }) {
  return (
    <li
      className={clsx(
        "page-item",
        active && "active",
        disabled && "disabled",
        className,
      )}
      {...props}
    />
  );
}
export function PaginationLink({
  first,
  last,
  previous,
  next,
  children,
  className,
  ...props
}) {
  return (
    <button type="button" className={clsx("page-link", className)} {...props}>
      {children ??
        (first ? "«" : previous ? "‹" : next ? "›" : last ? "»" : null)}
    </button>
  );
}
