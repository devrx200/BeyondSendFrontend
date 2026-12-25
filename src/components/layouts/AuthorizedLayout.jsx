import { useEffect, useState, Suspense } from "react";
import { Outlet, useNavigate } from "react-router-dom";
import AuthorizedHeader from "../headers/AuthorizedHeader";
import AuthorizedSidebar from "../headers/AuthorizedSidebar";
import AuthorizedFooter from "../footers/AdminFooter";
import BreadcrumbBar from "../headers/AdminBreadcrumbBar";
import NoticeTicker from "../sections/NoticeTicker";
import PageLoader from "../common/PageLoader";
import { useToast, ToastContainer } from "@/utilities/WPToast";
import apiClient from "@apiService";
import "@/assets/css/WPStyleTheme.scss";

const AuthorizedLayout = () => {
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { toasts, toast } = useToast();

  useEffect(() => {
    const token = localStorage.getItem("authToken") || sessionStorage.getItem("authToken");
    if (!token) {
      navigate("/", { replace: true });
    }
  }, [navigate]);

  useEffect(() => {
    const syncLayoutState = () => {
      if (window.innerWidth > 991) {
        setMobileOpen(false);
      }
    };

    syncLayoutState();
    window.addEventListener("resize", syncLayoutState);

    return () => window.removeEventListener("resize", syncLayoutState);
  }, []);

  useEffect(() => {
    const bodyOverflow = document.body.style.overflow;
    const documentOverflow = document.documentElement.style.overflow;

    const syncScrollLock = () => {
      const shouldLockScroll = mobileOpen || window.innerWidth > 991;
      const overflow = shouldLockScroll ? "hidden" : "";
      document.body.style.overflow = overflow;
      document.documentElement.style.overflow = overflow;
      if (shouldLockScroll && window.scrollY > 0) {
        window.scrollTo({ top: 0, left: 0, behavior: "instant" });
      }
    };

    syncScrollLock();
    window.addEventListener("resize", syncScrollLock);

    return () => {
      window.removeEventListener("resize", syncScrollLock);
      document.body.style.overflow = bodyOverflow;
      document.documentElement.style.overflow = documentOverflow;
    };
  }, [mobileOpen]);

  const handleToggle = () => {
    if (window.innerWidth <= 991) {
      setMobileOpen((v) => !v);
    } else {
      setCollapsed((v) => !v);
    }
  };

  return (
    <div className="adm-shell">
      <ToastContainer toasts={toasts} onRemove={toast.remove} />
      <AuthorizedSidebar
        collapsed={collapsed && !mobileOpen}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div
        className={`adm-backdrop ${mobileOpen ? "is-visible" : ""}`}
        aria-hidden="true"
        onClick={() => setMobileOpen(false)}
      />

      <div className="adm-main" inert={mobileOpen ? "" : undefined}>
        <AuthorizedHeader toggleSidebar={handleToggle} />
        <NoticeTicker />
        <BreadcrumbBar />
        <main className="adm-content-scroll" id="main-content">
          <Suspense fallback={<PageLoader />}>
            <Outlet context={{ apiClient }} />
          </Suspense>
        </main>

        <AuthorizedFooter />
      </div>
    </div>
  );
};

export default AuthorizedLayout;
