import React from "react";
import { toast as rtToast, ToastContainer as RTToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import {
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Info,
  X,
} from "lucide-react";
import Swal from "sweetalert2";

// Attach Swal to window so any component calling Swal.fire() directly never throws ReferenceError
if (typeof window !== "undefined") {
  window.Swal = Swal;
}

export { Swal };

const VARIANT_META = {
  success: { Icon: CheckCircle2, defaultTitle: "Success", role: "status" },
  error: { Icon: AlertCircle, defaultTitle: "Something went wrong", role: "alert" },
  warning: { Icon: AlertTriangle, defaultTitle: "Notice", role: "alert" },
  info: { Icon: Info, defaultTitle: "Update", role: "status" },
  default: { Icon: Info, defaultTitle: "Notification", role: "status" },
};

const renderToastContent = (variant, message, options = {}) => {
  const { title, description, action, actions } = options;
  const meta = VARIANT_META[variant] || VARIANT_META.default;
  const Icon = options.iconComponent || meta.Icon;
  const actionList = Array.isArray(actions)
    ? actions
    : action?.label
    ? [action]
    : [];

  return ({ closeToast }) => (
    <div className={`bs-toast-card is-${variant}`} role={meta.role}>
      <span className="bs-toast-icon" aria-hidden="true">
        <Icon size={18} strokeWidth={2.2} />
      </span>

      <div className="bs-toast-body">
        {title && <div className="bs-toast-title">{title}</div>}
        <div className="bs-toast-message">{message}</div>
        {description && <div className="bs-toast-desc">{description}</div>}

        {actionList.length > 0 && (
          <div className="bs-toast-actions">
            {actionList.map((act, idx) => (
              <button
                key={`${act.label}-${idx}`}
                type="button"
                className={`bs-toast-action-btn ${act.secondary ? "is-secondary" : ""}`}
                onClick={(e) => {
                  e.stopPropagation();
                  act.onClick?.(closeToast);
                  if (!act.keepOpen) closeToast?.();
                }}
              >
                {act.label}
              </button>
            ))}
          </div>
        )}
      </div>

      <button
        type="button"
        className="bs-toast-close"
        aria-label="Close notification"
        onClick={(e) => {
          e.stopPropagation();
          closeToast?.();
        }}
      >
        <X size={15} />
      </button>
    </div>
  );
};

const buildToastOptions = (variant, options = {}) => {
  const {
    title,
    description,
    action,
    actions,
    iconComponent,
    className = "",
    ...rest
  } = options || {};

  const hasActions = Boolean(action?.label || (Array.isArray(actions) && actions.length));
  return {
    position: "bottom-right",
    autoClose: hasActions ? 6000 : variant === "error" ? 5000 : 3800,
    hideProgressBar: false,
    closeOnClick: !hasActions,
    pauseOnHover: true,
    draggable: true,
    icon: false,
    closeButton: false,
    theme: "light",
    className: `bs-toast-shell is-${variant} ${className}`.trim(),
    ...rest,
  };
};

const dispatch = (variant, message, options = {}) => {
  const content = renderToastContent(variant, message, options);
  const rtOpts = buildToastOptions(variant, options);
  if (variant === "success") return rtToast.success(content, rtOpts);
  if (variant === "error") return rtToast.error(content, rtOpts);
  if (variant === "warning") return rtToast.warning(content, rtOpts);
  if (variant === "info") return rtToast.info(content, rtOpts);
  return rtToast(content, rtOpts);
};

/**
 * Universal dynamic toast notification interface powered by react-toastify.
 * Supports plain messages plus rich SaaS options:
 *   toast.success("Saved!", { title: "Flow Updated", action: { label: "Preview", onClick: fn } })
 *   toast.error("Sync failed", { action: { label: "Retry", onClick: fn } })
 */
export const toast = Object.assign(
  (msg, options = {}) => dispatch(options.variant || "default", msg, options),
  {
    success: (msg, options = {}) => dispatch("success", msg, options),
    error: (msg, options = {}) => dispatch("error", msg, options),
    warning: (msg, options = {}) => dispatch("warning", msg, options),
    warn: (msg, options = {}) => dispatch("warning", msg, options),
    info: (msg, options = {}) => dispatch("info", msg, options),
    action: (msg, options = {}) =>
      dispatch(options.variant || "info", msg, {
        ...options,
        action:
          options.action ||
          (options.actionLabel
            ? { label: options.actionLabel, onClick: options.onAction }
            : undefined),
      }),
    dismiss: (id) => rtToast.dismiss(id),
    isActive: (id) => rtToast.isActive(id),
    update: (id, options) => rtToast.update(id, options),
    done: (id) => rtToast.done(id),
    promise: (promise, msgs, options = {}) =>
      rtToast.promise(promise, msgs, {
        position: "bottom-right",
        autoClose: 3800,
        hideProgressBar: false,
        pauseOnHover: true,
        draggable: true,
        ...options,
      }),
    remove: (id) => rtToast.dismiss(id),
  }
);

/**
 * Backward-compatible hook for components that destructure { toasts, toast } = useToast()
 */
export const useToast = () => ({
  toasts: [],
  toast,
});

/**
 * Singleton Guarded ToastContainer:
 * Ensures only ONE instance is ever rendered into the DOM.
 */
let isContainerMounted = false;

export const ToastContainer = (props) => {
  const [canRender, setCanRender] = React.useState(false);

  React.useEffect(() => {
    if (!isContainerMounted) {
      isContainerMounted = true;
      setCanRender(true);
      return () => {
        isContainerMounted = false;
      };
    }
  }, []);

  if (!canRender) return null;

  return (
    <RTToastContainer
      position="bottom-right"
      autoClose={3800}
      hideProgressBar={false}
      newestOnTop
      closeOnClick={false}
      rtl={false}
      pauseOnFocusLoss
      draggable
      pauseOnHover
      limit={4}
      className="bs-toast-container"
      style={{ zIndex: 9999999 }}
      {...props}
    />
  );
};

/* ── wpSwal helpers (Modern SaaS Pro dialogs for destructive/blocking actions) ── */
export const wpSwal = {
  confirm: async (title, text = "", confirmLabel = "Confirm", cancelLabel = "Cancel", actionType = "auto") => {
    let type = actionType;
    if (type === "auto") {
      const lower = `${title} ${text} ${confirmLabel}`.toLowerCase();
      if (
        lower.includes("delete") ||
        lower.includes("remove") ||
        lower.includes("reset") ||
        lower.includes("reject") ||
        lower.includes("revoke") ||
        lower.includes("destroy")
      ) {
        type = "danger";
      } else if (
        lower.includes("approve") ||
        lower.includes("restore") ||
        lower.includes("activate") ||
        lower.includes("unlock") ||
        lower.includes("success")
      ) {
        type = "success";
      } else {
        type = "primary";
      }
    }

    const confirmClass =
      type === "danger"
        ? "btn btn-danger tw:px-6! tw:py-2!"
        : type === "success"
        ? "btn btn-success tw:px-6! tw:py-2!"
        : "btn btn-primary tw:px-6! tw:py-2!";

    const iconType = type === "danger" ? "warning" : type === "success" ? "question" : "info";

    const r = await Swal.fire({
      customClass: {
        popup: "adm-swal-popup",
        title: "adm-swal-title",
        htmlContainer: "adm-swal-html",
        actions: "tw:gap-2!",
        confirmButton: confirmClass,
        cancelButton: "btn btn-secondary tw:px-6! tw:py-2!",
      },
      buttonsStyling: false,
      icon: iconType,
      title,
      html: text ? `<div style="font-size:13.5px;line-height:1.55;color:#475569;">${text}</div>` : undefined,
      showCancelButton: true,
      confirmButtonText: confirmLabel,
      cancelButtonText: cancelLabel,
      reverseButtons: true,
      focusCancel: true,
      backdrop: "rgba(15, 23, 42, 0.45)",
    });

    return r.isConfirmed;
  },

  alert: async (title, text = "", icon = "info") => {
    await Swal.fire({
      customClass: {
        popup: "adm-swal-popup",
        title: "adm-swal-title",
        htmlContainer: "adm-swal-html",
        actions: "tw:gap-2!",
        confirmButton: "btn btn-primary tw:px-6! tw:py-2!",
      },
      buttonsStyling: false,
      icon,
      title,
      html: text ? `<div style="font-size:13.5px;line-height:1.55;color:#475569;">${text}</div>` : undefined,
      confirmButtonText: "Okay",
      backdrop: "rgba(15, 23, 42, 0.45)",
    });
  },

  prompt: async (title, inputPlaceholder = "", initialValue = "", confirmLabel = "Save") => {
    const r = await Swal.fire({
      customClass: {
        popup: "adm-swal-popup",
        title: "adm-swal-title",
        htmlContainer: "adm-swal-html",
        actions: "tw:gap-2!",
        confirmButton: "btn btn-primary tw:px-6! tw:py-2!",
        cancelButton: "btn btn-secondary tw:px-6! tw:py-2!",
        input: "adm-swal-input",
      },
      buttonsStyling: false,
      title,
      input: "text",
      inputValue: initialValue,
      inputPlaceholder,
      showCancelButton: true,
      confirmButtonText: confirmLabel,
      cancelButtonText: "Cancel",
      reverseButtons: true,
      backdrop: "rgba(15, 23, 42, 0.45)",
    });

    return r.isConfirmed ? r.value : null;
  },

  fire: (...args) => Swal.fire(...args),
  showLoading: (...args) => Swal.showLoading(...args),
  close: (...args) => Swal.close(...args),
  isLoading: (...args) => Swal.isLoading(...args),
};

export default toast;
