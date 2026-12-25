import * as Menu from "@radix-ui/react-dropdown-menu";
import { clsx } from "clsx";
export function Dropdown({ isOpen, toggle, className, children }) {
  return (
    <div className={clsx("dropdown", className)}>
      <Menu.Root open={isOpen} onOpenChange={toggle} modal={false}>
        {children}
      </Menu.Root>
    </div>
  );
}
export { Dropdown as UncontrolledDropdown };
export function DropdownToggle({
  tag = "button",
  color = "secondary",
  size,
  caret,
  className,
  ...props
}) {
  const Tag = tag;
  return (
    <Menu.Trigger asChild>
      <Tag
        type="button"
        className={clsx(
          "btn",
          "btn-" + color,
          size && "btn-" + size,
          caret && "dropdown-toggle",
          className,
        )}
        {...props}
      />
    </Menu.Trigger>
  );
}
export function DropdownMenu({ end, className, children, style }) {
  return (
    <Menu.Portal>
      <Menu.Content
        align={end ? "end" : "start"}
        sideOffset={6}
        collisionPadding={8}
        className={clsx("dropdown-menu show", className)}
        style={style}
      >
        {children}
      </Menu.Content>
    </Menu.Portal>
  );
}
export function DropdownItem({
  tag = "button",
  divider,
  header,
  disabled,
  className,
  children,
  ...props
}) {
  const Tag = tag;
  if (divider) return <Menu.Separator className="dropdown-divider" />;
  if (header) return <Menu.Label className={className}>{children}</Menu.Label>;
  return (
    <Menu.Item disabled={disabled} asChild>
      <Tag
        type={Tag === "button" ? "button" : undefined}
        className={clsx("dropdown-item", className)}
        {...props}
      >
        {children}
      </Tag>
    </Menu.Item>
  );
}
