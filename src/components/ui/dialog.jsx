import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { clsx } from "clsx";
export function Modal({
  isOpen,
  toggle,
  size = "md",
  backdrop,
  keyboard = true,
  className,
  contentClassName,
  modalClassName,
  "aria-label": label,
  "aria-labelledby": labelledBy,
  children,
  style,
  fullscreen,
}) {
  return (
    <Dialog.Root
      open={Boolean(isOpen)}
      onOpenChange={(open) => {
        if (!open) toggle?.();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="panel-overlay" />
        <Dialog.Content
          aria-describedby={undefined}
          {...(labelledBy ? { "aria-labelledby": labelledBy } : {})}
          {...(label ? { "aria-label": label, "aria-labelledby": undefined } : {})}
          className={clsx(
            "panel-dialog modal modal-dialog",
            modalClassName,
            "modal-" + size,
            fullscreen && "modal-fullscreen",
            className,
          )}
          style={style}
          onEscapeKeyDown={(e) => {
            if (!keyboard) e.preventDefault();
          }}
          onPointerDownOutside={(e) => {
            if (backdrop === "static" || backdrop === false) e.preventDefault();
          }}
        >
          <div className={clsx("modal-content", contentClassName)}>
            {children}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
export function ModalHeader({ toggle, close, className, children }) {
  return (
    <div className={clsx("modal-header", className)}>
      <Dialog.Title className="modal-title">{children}</Dialog.Title>
      {close ||
        (toggle && (
          <button
            type="button"
            className="btn-close"
            aria-label="Close"
            onClick={toggle}
          >
            <X size={18} />
          </button>
        ))}
    </div>
  );
}
export function ModalBody({ className, ...props }) {
  return <div className={clsx("modal-body", className)} {...props} />;
}
export function ModalFooter({ className, ...props }) {
  return <div className={clsx("modal-footer", className)} {...props} />;
}
