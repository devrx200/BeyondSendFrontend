import { useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Container } from "@/components/ui/grid";
import {
  Phone as FaPhone,
  Mail as FaEnvelope,
  Accessibility as FaUniversalAccess,
  ChevronUp as FaChevronUp,
  Network as FaSitemap,
  ChevronDown as FaChevronDown,
  ChevronRight as FaChevronRight,
  Menu as FaBars,
  X as FaTimes,
  MessageCircleMore as FaCommentDots
} from "lucide-react";
import {
  WhatsappMark as FaWhatsapp
} from "@/components/common/BrandMarks";
import {
  House as FaHouse
} from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import { useAccessibility } from "@/contexts/AccessibilityContext";
import Swal from "sweetalert2";
import apiClient, { BASE_HOST } from "@apiService";

const BASE_URL = import.meta.env.BASE_URL || "/";

const getImageUrl = (path) => {
  if (!path) return `${BASE_URL}beyondsend-logo.svg`;
  if (path.startsWith("http://") || path.startsWith("https://")) return path;
  const clean = path.replace(/\\/g, "/");
  return `${BASE_HOST}/${clean.replace(/^\/+/, '')}`;
};

/* ── Desktop Dropdown ── */
const DesktopDropdown = ({ menu, isHindi, navigate, openExternalLink, depth = 0 }) => {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const label = isHindi ? menu.titleHi : menu.titleEng;
  const hasChildren = menu.submenu?.length > 0;

  useEffect(() => {
    const h = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);

  if (!hasChildren) {
    return (
      <button className="dd-item" onClick={() => {
        menu.isExternal ? openExternalLink(menu.path, menu.openInNewTab) : navigate(menu.path);
      }}>
        {label}
      </button>
    );
  }

  return (
    <div ref={ref} className="dd-wrap" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <button
        className={depth === 0 ? "nav-link-btn" : "dd-item tw:flex! tw:justify-between! tw:w-full!"}
        onClick={() => setOpen(true)} aria-expanded={open}
      >
        {label}
        {depth === 0
          ? <FaChevronDown style={{ fontSize: ".65rem" }} className="tw:ms-1!" />
          : <FaChevronRight style={{ fontSize: ".65rem" }} />}
      </button>
      {open && (
        <div className={`dd-menu${depth > 0 ? " sub-right" : ""}`}>
          {menu.submenu.map(sub => (
            <DesktopDropdown
              key={sub._id} menu={sub} isHindi={isHindi}
              navigate={navigate} openExternalLink={openExternalLink}
              depth={depth + 1}
            />
          ))}
        </div>
      )}
    </div>
  );
};

/* ── Mobile Menu Item ── */
const MobileMenuItem = ({ menu, isHindi, navigate, openExternalLink, onClose }) => {
  const [open, setOpen] = useState(false);
  const hasChildren = menu.submenu?.length > 0;
  const label = isHindi ? menu.titleHi : menu.titleEng;

  const handleClick = () => {
    if (hasChildren) setOpen(v => !v);
    else if (menu.isExternal) { onClose(); openExternalLink(menu.path, menu.openInNewTab); }
    else { onClose(); navigate(menu.path); }
  };

  return (
    <div className="mob-item">
      <button
        className="mob-btn"
        onClick={handleClick}
        aria-expanded={hasChildren ? open : undefined}
        aria-controls={hasChildren ? `mobile-submenu-${menu._id}` : undefined}
      >
        <span>{label}</span>
        {hasChildren && <span className={`chevron${open ? " open" : ""}`} aria-hidden="true">
          {open ? <FaChevronUp /> : <FaChevronRight />}
        </span>}
      </button>
      {hasChildren && open && (
        <div className="mob-sub" id={`mobile-submenu-${menu._id}`}>
          {menu.submenu.map(sub => (
            <MobileMenuItem
              key={sub._id} menu={sub} isHindi={isHindi}
              navigate={navigate} openExternalLink={openExternalLink}
              onClose={onClose}
            />
          ))}
        </div>
      )}
    </div>
  );
};

/* ══ Main Header ══ */
const Header = () => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuItems, setMenuItems]   = useState([]);
  const [loading,   setLoading]     = useState(true);
  const [headerData, setHeaderData] = useState(null);

  const navigate = useNavigate();
  const { t, isHindi } = useLanguage();
  const { increaseFontSize, decreaseFontSize, resetFontSize } = useAccessibility();

  const openExternalLink = (url, newTab = true) => {
    Swal.fire({
      title: isHindi ? "बाहरी वेबसाइट" : "External Website",
      html: `<b>${isHindi ? "आप इस वेबसाइट को छोड़ने वाले हैं।" : "You are about to leave this website."}</b>`,
      icon: "info", showCancelButton: true,
      confirmButtonText: isHindi ? "जारी रखें" : "Continue",
      cancelButtonText: isHindi ? "रद्द करें" : "Cancel",
    }).then(result => {
      if (result.isConfirmed)
        newTab ? window.open(url, "_blank", "noopener,noreferrer") : (window.location.href = url);
    });
  };

  useEffect(() => {
    Promise.all([
      apiClient.get('/header/active').then(r => setHeaderData(r?.data || r || null)).catch(console.error),
      apiClient.get('/menu/list').then(r => setMenuItems(r?.data || r || [])).catch(console.error),
    ]).finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!mobileOpen) return undefined;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKeyDown = event => {
      if (event.key === "Escape") setMobileOpen(false);
    };
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [mobileOpen]);

  const visibleMenus = menuItems.slice(0, 10);
  const extraMenus   = menuItems.slice(10);
  const whatsappPhone = (headerData?.phone || "+91 90368 80158").replace(/\D/g, "");
  const whatsappUrl = `https://wa.me/${whatsappPhone}`;

  if (loading) return null;

  return (
    <>
      {/* ── TOP BAR: slim contact + tools strip ── */}
      <div className="corp-top-bar" role="banner">
        <Container>
          <div className="corp-top-inner">
            {/* Left: contact */}
            <div className="corp-top-left">
              {headerData?.phone && (
                <a href={`tel:${headerData.phone}`} className="corp-top-link" aria-label={`Call ${headerData.phone}`}>
                  <FaPhone size={10} aria-hidden="true" />
                  <span>{headerData.phone}</span>
                </a>
              )}
              {headerData?.phone && headerData?.email && (
                <span className="corp-top-sep" aria-hidden="true">|</span>
              )}
              {headerData?.email && (
                <a href={`mailto:${headerData.email}`} className="corp-top-link" aria-label={`Email ${headerData.email}`}>
                  <FaEnvelope size={10} aria-hidden="true" />
                  <span>{headerData.email}</span>
                </a>
              )}
            </div>

            {/* Right: tools */}
            <div className="corp-top-right">
              <div className="tw:hidden! tw:min-[768px]:flex! tw:items-center! tw:gap-1!">
                <button className="corp-font-btn" onClick={decreaseFontSize} title="Decrease font size" aria-label="Decrease font size">A-</button>
                <button className="corp-font-btn" onClick={resetFontSize}    title="Reset font size"    aria-label="Reset font size">A</button>
                <button className="corp-font-btn" onClick={increaseFontSize} title="Increase font size" aria-label="Increase font size">A+</button>
              </div>
              <Link to="/accessibility-statement" className="corp-top-link tw:hidden! tw:min-[992px]:inline-flex!">
                <FaUniversalAccess aria-hidden="true" />
                {t("Accessibility", "अभिगम्यता")}
              </Link>
              <Link to="/sitemap" className="corp-top-link tw:hidden! tw:min-[992px]:inline-flex!">
                <FaSitemap aria-hidden="true" />
                {t("Sitemap", "साइट मानचित्र")}
              </Link>
            </div>
          </div>
        </Container>
      </div>

      {/* ── LOGO BAR: clean corporate brand strip ── */}
      <div className="corp-logo-bar">
        <Container>
          <div className="tw:flex! tw:items-center! tw:justify-between!">
            <div
              className="corp-brand"
              style={{ cursor: "pointer" }}
              onClick={() => navigate("/")}
              role="link"
              aria-label="Go to home"
            >
              <img
                src={getImageUrl(headerData?.logo)}
                alt="BeyondSend Logo"
                className="corp-brand-logo"
                onError={e => (e.target.src = `${BASE_URL}beyondsend-logo.svg`)}
              />
              <div className="corp-brand-text">
                <div className="corp-brand-name">
                  {isHindi
                    ? (headerData?.titleHin || "बियॉन्डसेंड")
                    : (headerData?.titleEng || "BeyondSend")}
                </div>
                <div className="corp-brand-tagline">
                  {isHindi
                    ? (headerData?.subtitleHin || "कस्टमर कम्युनिकेशन प्लेटफॉर्म")
                    : (headerData?.subtitleEng || "Customer Communication Platform")}
                </div>
              </div>
            </div>

            {/* Right Action: Request a Demo pill button on Main Logo Header Top */}
            <div className="tw:flex! tw:items-center! tw:gap-2!">
              <Link
                to="/contact-us"
                className="home-pill-btn"
                id="main-logo-request-demo-btn"
              >
                {isHindi ? "डेमो का अनुरोध करें" : "Request a Demo"}
              </Link>
            </div>
          </div>
        </Container>
      </div>

      {/* ── MAIN NAV ── */}
      <nav className="site-navbar tw:shadow-sm!" aria-label="Main navigation">
        <Container className="tw:flex! tw:items-center! tw:justify-between!" style={{ flexWrap: "nowrap" }}>
          {/* Mobile brand */}
          <div
            className="corp-mob-brand tw:flex! tw:items-center! tw:gap-2! tw:min-[992px]:hidden! tw:py-1!"
            style={{ cursor: "pointer" }}
            onClick={() => navigate("/")}
          >
            <img
              src={getImageUrl(headerData?.logo)}
              alt="BeyondSend Logo"
              className="corp-mob-logo"
              onError={e => (e.target.src = `${BASE_URL}beyondsend-logo.svg`)}
            />
          </div>

          {/* Desktop nav links */}
          <div className="desk-nav tw:hidden! tw:min-[992px]:flex! tw:items-center!">
            <Link to="/" className="nav-link-plain">
              <FaHouse className="tw:me-1!" aria-hidden="true" />{t("Home", "मुख्य पृष्ठ")}
            </Link>
            {visibleMenus.map(menu => {
              if (menu.submenu?.length)
                return <DesktopDropdown key={menu._id} menu={menu} isHindi={isHindi} navigate={navigate} openExternalLink={openExternalLink} />;
              if (menu.isExternal)
                return (
                  <button key={menu._id} className="nav-link-btn" onClick={() => openExternalLink(menu.path, menu.openInNewTab)}>
                    {isHindi ? menu.titleHi : menu.titleEng}
                  </button>
                );
              return (
                <Link key={menu._id} to={menu.path} className="nav-link-plain">
                  {isHindi ? menu.titleHi : menu.titleEng}
                </Link>
              );
            })}
            {extraMenus.length > 0 && (
              <DesktopDropdown
                menu={{ _id: "__extra__", titleHi: "अन्य लिंक", titleEng: "Other Links", submenu: extraMenus }}
                isHindi={isHindi} navigate={navigate} openExternalLink={openExternalLink}
              />
            )}
          </div>

          <div className="corp-nav-actions tw:hidden! tw:min-[992px]:flex!" aria-label={t("Contact options", "संपर्क विकल्प")}>
            <a
              href={whatsappUrl}
              className="btn btn-success tw:rounded-full! corp-whatsapp-btn"
              target="_blank"
              rel="noopener noreferrer"
              aria-label={t("Contact us on WhatsApp", "व्हाट्सऐप पर संपर्क करें")}
            >
              <FaWhatsapp aria-hidden="true" />
              {t("Contact on WhatsApp", "व्हाट्सऐप पर संपर्क करें")}
            </a>
          </div>

          <Link
            to="/contact-us"
            className="home-pill-btn corp-mobile-demo-btn tw:hidden! tw:min-[576px]:inline-flex! tw:min-[992px]:hidden!"
          >
            {isHindi ? "डेमो अनुरोध" : "Request Demo"}
          </Link>

          {/* Hamburger */}
          <button
            className="ham-btn btn btn-sm tw:ms-auto! tw:py-1! tw:px-2! tw:shrink-0! tw:min-[992px]:hidden!"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation menu"
            aria-expanded={mobileOpen}
          >
            <FaBars />
          </button>
        </Container>
      </nav>

      {/* ── MOBILE DRAWER ── */}
      <div
        className={`mob-overlay${mobileOpen ? " open" : ""}`}
        onClick={() => setMobileOpen(false)}
        aria-hidden="true"
      />
      <div
        className={`mob-drawer${mobileOpen ? " open" : ""}`}
        role="dialog"
        aria-label="Mobile navigation"
        aria-modal={mobileOpen}
        aria-hidden={!mobileOpen}
      >
        <div className="mob-drawer-hdr">
          <img
            src="/beyondsend-logo.svg"
            alt="BeyondSend"
            style={{ height: 32, width: "auto", objectFit: "contain" }}
          />
          <button className="mob-close-btn" onClick={() => setMobileOpen(false)} aria-label="Close menu">
            <FaTimes />
          </button>
        </div>
        <div className="mob-item">
          <button className="mob-btn" onClick={() => { setMobileOpen(false); navigate("/"); }}>
            <span><FaHouse className="tw:me-2!" aria-hidden="true" />{t("Home", "मुख्य पृष्ठ")}</span>
          </button>
        </div>
        {menuItems.map(menu => (
          <MobileMenuItem
            key={menu._id} menu={menu} isHindi={isHindi}
            navigate={navigate} openExternalLink={openExternalLink}
            onClose={() => setMobileOpen(false)}
          />
        ))}
        <div className="tw:p-4! border-top tw:mt-4!">
          <Link
            to="/contact-us"
            className="home-pill-btn tw:w-full! tw:justify-center!"
            onClick={() => setMobileOpen(false)}
          >
            {isHindi ? "डेमो का अनुरोध करें" : "Request a Demo"}
          </Link>
          <Link
            to="/feedback"
            className="corp-mobile-action"
            onClick={() => setMobileOpen(false)}
          >
            <FaCommentDots aria-hidden="true" />
            {t("Feedback", "प्रतिक्रिया")}
          </Link>
          <a
            href={whatsappUrl}
            className="btn btn-success corp-mobile-action corp-mobile-whatsapp"
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setMobileOpen(false)}
          >
            <FaWhatsapp aria-hidden="true" />
            {t("Contact on WhatsApp", "व्हाट्सऐप पर संपर्क करें")}
          </a>
        </div>
      </div>
    </>
  );
};

export default Header;