import { useEffect, useState } from "react";
export function Collapse({ isOpen, children, className }) {
  return (
    <div className={className} hidden={!isOpen}>
      {children}
    </div>
  );
}
export function UncontrolledCollapse({ toggler, children }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const trigger = document.querySelector(toggler);
    const toggle = () => setOpen((v) => !v);
    trigger?.addEventListener("click", toggle);
    return () => trigger?.removeEventListener("click", toggle);
  }, [toggler]);
  return <Collapse isOpen={open}>{children}</Collapse>;
}
