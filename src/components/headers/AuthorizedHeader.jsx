import ProfileAvatar from "../common/ProfileAvatar";
import NoticeTicker from "../sections/NoticeTicker";
import { useEffect, useState } from "react";
import Swal from "sweetalert2";
import { Modal, ModalHeader, ModalBody } from "@/components/ui/dialog";
import { Dropdown, DropdownToggle, DropdownMenu, DropdownItem } from "@/components/ui/dropdown-menu";

import {
  Bell,
  Moon,
  Sun,
  Send,
  PanelLeft as FaBars,
  LogOut as FaSignOutAlt,
  Clock as FaClock,
  Languages as FaLanguage,
  CircleHelp as FaBookOpen,
  ChevronDown as FaChevronDown,
  CircleUser as FaUserCircle,
  Mail as FaEnvelope,
  PhoneCall as FaPhoneAlt,
  ShieldCheck as FaShieldAlt,
  CircleCheck as FaCheckCircle,
  Key as FaKey,
  Settings as FaCogs,
  Briefcase as FaBriefcase,
  IdCard as FaIdBadge,
  Wallet as FaWallet
} from "lucide-react";

import { useNavigate } from "react-router-dom";
import { useLanguage } from "@/contexts/LanguageContext";
import { useTheme } from "@/contexts/ThemeContext";
import { jwtDecode } from "jwt-decode";
import apiClient, { BASE_HOST } from "@apiService";
import { CREDIT_KEYS, getWalletCredit } from "@/views/authorized/account-configs/creditConstants";

const AuthorizedHeader = ({ toggleSidebar, teamInbox }) => {
  const [noticesOpen, setNoticesOpen] = useState(false);

  const navigate = useNavigate();
  const { toggleLanguage, isHindi } = useLanguage();
  const { isDark, toggleTheme } = useTheme();

  const [dateTime, setDateTime] = useState(new Date());
  const [profile, setProfile] = useState(null);
  const [profileModal, setProfileModal] = useState(false);
  const [profileDropdown, setProfileDropdown] = useState(false);
  const [walletTotal, setWalletTotal] = useState(null);

  /* ================= LIVE CLOCK ================= */

  useEffect(() => {
    const timer = setInterval(() => {
      setDateTime(new Date());
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  /* ================= LIVE WALLET BALANCE ================= */

  const fetchWalletSummary = async () => {
    try {
      const res = await apiClient.get("/credits/summary");
      const data = res?.data?.data || res?.data || res || {};
      const balances = data?.myWallet || data?.balances || data;
      if (balances && typeof balances === "object") {
        // Always sum canonical CREDIT_KEYS once — nested channel objects contain
        // duplicate alias keys (e.g. whatsapp_utility_credits + utility) which
        // previously caused exact 2x double-counting in the header balance.
        const sum = CREDIT_KEYS.reduce((acc, key) => acc + getWalletCredit(balances, key), 0);
        setWalletTotal(sum);
      }
    } catch {
      // Keep existing balance if request fails
    }
  };

  useEffect(() => {
    fetchWalletSummary();

    const onWalletUpdate = () => fetchWalletSummary();
    window.addEventListener("wallet-updated", onWalletUpdate);
    return () => window.removeEventListener("wallet-updated", onWalletUpdate);
  }, []);

  /* ================= LOAD PROFILE ================= */

  useEffect(() => {

    const token = sessionStorage.getItem("authToken");

    if (!token) return;

    let decoded;

    try {
      decoded = jwtDecode(token);
    } catch {
      return;
    }

    const userId =
      decoded.id ||
      decoded._id ||
      decoded.userId;

    const storedUser = sessionStorage.getItem('userData') || localStorage.getItem('userData');
    if (storedUser) {
      try {
        setProfile(JSON.parse(storedUser));
      } catch {}
    }

    const fetchProfile = async () => {
      try {
        const res = await apiClient.post('/auth/verify-token', { token });
        const user = res?.user || res?.data?.user;
        if (user) {
          setProfile(user);
          sessionStorage.setItem('userData', JSON.stringify(user));
        }
      } catch {}
    };
    fetchProfile();
  }, []);

  /* ================= LOGOUT ================= */

  const logout = async () => {
    const isImpersonating = !!(
      sessionStorage.getItem("impersonatorAdminToken") ||
      localStorage.getItem("impersonatorAdminToken")
    );

    let confirmTitle = "Confirm Logout";
    let confirmText = "Are you sure you want to logout?";

    if (isImpersonating) {
      confirmTitle = "Exit or Logout?";
      confirmText = "You are currently in Impersonation Mode. Exit to Admin session or log out completely?";
    }

    const result = await Swal.fire({
      title: confirmTitle,
      text: confirmText,
      icon: "warning",
      showCancelButton: true,
      showDenyButton: isImpersonating,
      confirmButtonText: isImpersonating ? "Log Out Completely" : "Yes Logout",
      denyButtonText: "Exit to Admin Session",
      cancelButtonText: "Cancel",
      confirmButtonColor: "var(--pub-danger)",
      denyButtonColor: "#3c0082",
      cancelButtonColor: "var(--pub-accent)",
      reverseButtons: false,
    });

    if (result.isDenied && isImpersonating) {
      exitImpersonation();
      return;
    }

    if (!result.isConfirmed) return;

    try {
      const token = sessionStorage.getItem("authToken");
      if (token) {
        await apiClient.post('/auth/logout', { token });
      }
    } catch (error) {
      console.log(error);
    }

    sessionStorage.clear();
    localStorage.removeItem("authToken");
    localStorage.removeItem("userData");
    localStorage.removeItem("userRole");
    localStorage.removeItem("impersonatorAdminToken");
    localStorage.removeItem("impersonatorAdminUser");
    localStorage.removeItem("impersonatorAdminRole");

    await Swal.fire({
      icon: "success",
      title: "Logged Out",
      text: "You Have Been Successfully Logged Out",
      timer: 1500,
      showConfirmButton: false
    });

    navigate("/auth/login", {
      replace: true
    });

  };

  /* ================= DATE TIME ================= */

  const formattedDate = dateTime.toLocaleDateString(isHindi ? "hi-IN" : "en-IN", {
    timeZone: "Asia/Kolkata",
    weekday: "short",
    day: "2-digit",
    month: "short"
  });

  const formattedTime = dateTime.toLocaleTimeString("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "numeric",
    minute: "2-digit",
    hour12: true
  });

  const impersonatorToken =
    sessionStorage.getItem("impersonatorAdminToken") ||
    localStorage.getItem("impersonatorAdminToken");

  const exitImpersonation = async () => {
    const currentImpersonateToken = sessionStorage.getItem("authToken");
    const origToken =
      sessionStorage.getItem("impersonatorAdminToken") ||
      localStorage.getItem("impersonatorAdminToken");
    const origUser =
      sessionStorage.getItem("impersonatorAdminUser") ||
      localStorage.getItem("impersonatorAdminUser");
    const origRole =
      sessionStorage.getItem("impersonatorAdminRole") ||
      localStorage.getItem("impersonatorAdminRole");

    // Cleanly terminate tw:shadow! session on backend without touching user's password sessions
    if (currentImpersonateToken) {
      try {
        await apiClient.post("/auth/logout", { token: currentImpersonateToken });
      } catch (e) {
        console.warn("Logout impersonation token warning:", e);
      }
    }

    if (origToken) {
      sessionStorage.setItem("authToken", origToken);
      localStorage.setItem("authToken", origToken);
    }
    if (origRole) {
      sessionStorage.setItem("userRole", origRole);
      localStorage.setItem("userRole", origRole);
    }
    if (origUser) {
      sessionStorage.setItem("userData", origUser);
      localStorage.setItem("userData", origUser);
    }

    sessionStorage.removeItem("impersonatorAdminToken");
    sessionStorage.removeItem("impersonatorAdminUser");
    sessionStorage.removeItem("impersonatorAdminRole");
    localStorage.removeItem("impersonatorAdminToken");
    localStorage.removeItem("impersonatorAdminUser");
    localStorage.removeItem("impersonatorAdminRole");

    // If opened as a secondary new tab with window.opener, allow closing tab
    if (window.opener && window.history.length <= 2) {
      const closeRes = await Swal.fire({
        icon: "info",
        title: "Session Terminated",
        text: "Impersonation ended safely. Close this tab and return to your Admin window?",
        showCancelButton: true,
        confirmButtonText: "Close This Tab",
        cancelButtonText: "Keep & Return to Admin Here",
      });
      if (closeRes.isConfirmed) {
        window.close();
        return;
      }
    }

    Swal.fire({
      icon: "info",
      title: "Exited Impersonation",
      text: "Returning to administrator session...",
      timer: 1000,
      showConfirmButton: false,
    });
    setTimeout(() => {
      window.location.href = "/authorized/users-management";
    }, 1000);
  };

  return (
    <>
      {/* ── PERSISTENT IMPERSONATION BANNER ── */}
      {impersonatorToken && (
        <div
          className="bg-warning text-dark tw:py-1.5! tw:px-4! tw:flex! tw:items-center! tw:justify-between! tw:flex-wrap! tw:gap-2! tw:shadow-sm! border-bottom border-dark border-opacity-25"
          style={{ position: "sticky", top: 0, zIndex: 1050 }}
        >
          <div className="tw:flex! tw:items-center! tw:gap-2! small">
            <span className="badge bg-dark text-white tw:px-2! tw:py-1!">Impersonation Mode</span>
            <span>
              You are currently managing: <strong>{profile?.name || profile?.fullName || "Account"}</strong> ({profile?.role})
            </span>
            <span className="text-muted tw:hidden! tw:min-[768px]:inline!">• Administrator session is securely preserved</span>
          </div>
          <button
            className="btn btn-sm btn-danger text-white tw:font-bold! tw:py-1! tw:px-4! tw:shadow-sm! tw:flex! tw:items-center! tw:gap-1!"
            onClick={exitImpersonation}
          >
            <span>Exit Impersonation &amp; Return to Admin</span>
          </button>
        </div>
      )}

      {/* ================= HEADER ================= */}

      <header className="adm-header">

        {/* LEFT: Sidebar Toggle + Brand Identity */}

        <div className="adm-header-left">

          <button
            type="button"
            className="adm-toggle-btn"
            onClick={toggleSidebar}
            title={isHindi ? "साइडबार टॉगल करें" : "Toggle Sidebar Navigation"}
            aria-label="Toggle Sidebar Navigation"
          >
            <FaBars size={16} strokeWidth={1.9} />
          </button>

          <div className="adm-header-title adm-header-brand">
            {teamInbox ? (
              <>
                <span className="adm-header-brand-mark" aria-hidden="true">
                  <Send size={14} strokeWidth={2.2} />
                </span>
                <span className="adm-header-brand-text">Team Inbox</span>
              </>
            ) : (
              <>
                <span className="adm-header-brand-mark" aria-hidden="true">
                  <Send size={14} strokeWidth={2.2} />
                </span>
                <span className="adm-header-brand-text">BeyondSend</span>
                <span className="adm-header-brand-sub tw:hidden! tw:min-[576px]:inline-flex!">Workspace</span>
              </>
            )}
          </div>

        </div>

        {/* CENTER: Live IST Clock & Status Pill (balances wide desktop header) */}

        {!teamInbox && (
          <div className="adm-header-center tw:hidden! tw:min-[1024px]:flex!">
            <div className="adm-header-clock" title={isHindi ? "वर्तमान समय (IST)" : "Current Time (IST)"}>
              <span className="adm-header-live-dot" aria-hidden="true" />
              <FaClock size={13} strokeWidth={2} />
              <span className="bs-tabular">{formattedDate} · {formattedTime}</span>
              <span className="adm-header-tz">IST</span>
            </div>
          </div>
        )}

        {/* RIGHT: Wallet → Utility Dock (Theme · Lang · Help) → Profile */}

        <div className="adm-header-right">

          <button
            type="button"
            className="adm-header-chip is-wallet"
            onClick={() => {
              const isAdmin = ["ADMIN", "DEVOPS"].includes((profile?.role || "").toUpperCase());
              navigate(isAdmin ? "/authorized/account/credits-topup-management" : "/authorized/account/my-wallet");
            }}
            title={
              ["ADMIN", "DEVOPS"].includes((profile?.role || "").toUpperCase())
                ? (isHindi ? "कुल क्रेडिट और टॉपअप प्रबंधन" : "Total Credits & Topup Management")
                : (isHindi ? "कुल वॉलेट क्रेडिट" : "Total Wallet Credits")
            }
            aria-label="Credit Wallet"
          >
            <FaWallet size={14} strokeWidth={2} />
            <span className="adm-wallet-num bs-tabular">
              {walletTotal !== null ? Number(walletTotal).toLocaleString() : "0"}
            </span>
            <span className="adm-wallet-unit tw:hidden! tw:min-[1200px]:inline!">credits</span>
          </button>

          <span className="adm-header-divider tw:hidden! tw:min-[640px]:inline-block!" aria-hidden="true" />

          <div className="adm-header-utility-dock" role="toolbar" aria-label="Workspace utilities">
            {teamInbox && (
              <button
                type="button"
                className="adm-header-chip adm-header-icon-btn"
                aria-label="Announcements"
                title="Announcements"
                onClick={() => setNoticesOpen(true)}
              >
                <Bell size={15} strokeWidth={1.9} />
              </button>
            )}

            <button
              type="button"
              className="adm-header-chip adm-header-icon-btn"
              onClick={toggleTheme}
              title={isDark ? (isHindi ? "लाइट मोड" : "Switch to Light Mode") : (isHindi ? "डार्क मोड" : "Switch to Dark Mode")}
              aria-label={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
              aria-pressed={isDark}
            >
              {isDark ? <Sun size={15} strokeWidth={1.9} /> : <Moon size={15} strokeWidth={1.9} />}
            </button>

            <button
              type="button"
              className="adm-header-chip is-lang"
              onClick={toggleLanguage}
              title={isHindi ? "Switch to English" : "हिंदी भाषा में बदलें"}
              aria-label="Change Language"
            >
              <FaLanguage size={15} strokeWidth={1.9} />
              <span className="tw:hidden! tw:min-[576px]:inline!">{isHindi ? "EN" : "हिंदी"}</span>
            </button>

            <button
              type="button"
              className="adm-header-chip is-help"
              onClick={() => navigate("/authorized/tutorials")}
              title={isHindi ? "सहायता और ट्यूटोरियल" : "Help Documentation & Tutorials"}
              aria-label="Help Documentation & Tutorials"
            >
              <FaBookOpen size={15} strokeWidth={1.9} />
              <span className="tw:hidden! tw:min-[768px]:inline!">{isHindi ? "सहायता" : "Help"}</span>
            </button>
          </div>

          <span className="adm-header-divider tw:hidden! tw:min-[640px]:inline-block!" aria-hidden="true" />

          {/* PROFILE DROPDOWN */}

          <Dropdown
            isOpen={profileDropdown}
            toggle={() => setProfileDropdown(!profileDropdown)}
            className="adm-profile-dropdown"
          >
            <DropdownToggle
              tag="button"
              type="button"
              className="adm-profile-toggle-btn border-0 bg-transparent tw:p-0! tw:shadow-none! outline-none"
              title={isHindi ? "उपयोगकर्ता सेटिंग्स" : "User Profile & Settings"}
              aria-label="User Profile & Settings"
            >
              <div className="adm-profile-pill">
                <div className="adm-profile-pill-avatar-wrap">
                  <ProfileAvatar
                    name={profile?.fullName || profile?.name || "Admin"}
                    src={profile?.profileImage ? BASE_HOST + profile.profileImage : null}
                    className="adm-profile-pill-avatar"
                  />
                  <span className="adm-profile-online-dot" aria-hidden="true" />
                </div>
                <div className="adm-profile-pill-info">
                  <div className="adm-profile-pill-name">
                    {profile?.fullName || profile?.name || "Administrator"}
                  </div>
                  <div className="adm-profile-pill-subtitle">
                    {profile?.userDeginations || profile?.role || "Administrator"}
                  </div>
                </div>
                <FaChevronDown
                  size={13}
                  strokeWidth={2.2}
                  className={`adm-profile-pill-chevron ${profileDropdown ? "rotate-180" : ""}`}
                />
              </div>
            </DropdownToggle>

            <DropdownMenu
              end
              className="adm-profile-menu-simple border-0 tw:shadow-lg! tw:mt-2!"
            >
              <div className="adm-profile-menu-header">
                <div className="adm-profile-menu-user-name">
                  {profile?.fullName || profile?.name || "Administrator"}
                </div>
                <div className="adm-profile-menu-user-role">
                  {profile?.userDeginations || profile?.role || "Admin"}
                </div>
              </div>

              <DropdownItem
                className="adm-profile-item is-primary"
                onClick={() => {
                  navigate("/authorized/account/profile-settings");
                  setProfileDropdown(false);
                }}
              >
                <FaUserCircle className="adm-item-icon" />
                <span>{isHindi ? "मेरी प्रोफ़ाइल" : "My Profile"}</span>
              </DropdownItem>

              {/* CREDITS / WALLET (SMART ROUTE FOR ADMIN VS CLIENT) */}
              <DropdownItem
                className="adm-profile-item is-wallet"
                onClick={() => {
                  const isAdmin = ["ADMIN", "DEVOPS"].includes((profile?.role || "").toUpperCase());
                  navigate(isAdmin ? "/authorized/account/credits-topup-management" : "/authorized/account/my-wallet");
                  setProfileDropdown(false);
                }}
              >
                <FaWallet className="adm-item-icon" />
                <span>
                  {["ADMIN", "DEVOPS"].includes((profile?.role || "").toUpperCase())
                    ? (isHindi ? "क्रेडिट और टॉपअप प्रबंधन" : "Credit & Topup Management")
                    : (isHindi ? "मेरा क्रेडिट वॉलेट" : "My Credit Wallet")}
                </span>
              </DropdownItem>

              <DropdownItem divider />

              {/* LOGOUT */}
              <DropdownItem
                className="adm-profile-item is-danger"
                onClick={logout}
              >
                <FaSignOutAlt className="adm-item-icon" />
                <span>Logout</span>
              </DropdownItem>
            </DropdownMenu>
          </Dropdown>

        </div>

      </header>
      {teamInbox && <Modal isOpen={noticesOpen} toggle={() => setNoticesOpen(false)} size="lg">
        <ModalHeader toggle={() => setNoticesOpen(false)}>Announcements</ModalHeader>
        <ModalBody><NoticeTicker /></ModalBody>
      </Modal>}

    </>
  );
};

export default AuthorizedHeader;