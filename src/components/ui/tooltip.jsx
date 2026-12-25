import { useEffect, useId } from "react";
export function UncontrolledTooltip({ target, children }) {
  const id = useId();
  useEffect(() => {
    const node = document.getElementById(target);
    if (!node) return;
    const original = node.title;
    node.title = document.getElementById(id)?.textContent || original;
    node.setAttribute("aria-describedby", id);
    return () => {
      node.title = original;
      node.removeAttribute("aria-describedby");
    };
  }, [id, target, children]);
  return (
    <span className="tw:sr-only" id={id}>
      {children}
    </span>
  );
}
