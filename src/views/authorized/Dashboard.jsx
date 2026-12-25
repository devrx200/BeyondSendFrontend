import { Card, CardBody } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useNavigate } from "react-router-dom";
import ReportingOverview from "./ReportingOverview";
import {
  Megaphone as FaBullhorn, Menu as FaBars, Download as FaDownload,
  ListChecks as FaListAlt, Tags as FaTags, Contact as FaAddressBook,
  FolderOpen as FaFolderOpen, Bolt as FaBolt, ArrowRight as FaArrowRight,
  ShieldCheck as FaShieldAlt, Server as FaServer, Database as FaDatabase,
  Users as FaUsers,
} from "lucide-react";

const Dashboard = () => {
  const navigate = useNavigate();

  const storedUser = (() => {
    try {
      return JSON.parse(sessionStorage.getItem("userData") || "{}");
    } catch {
      return {};
    }
  })();
  // Never fall back to a privileged role: an unknown role resolves to "" so
  // privileged widgets stay hidden until the server-verified role is known.
  const userRole = String(
    storedUser?.role || sessionStorage.getItem("userRole") || window.userRole || ""
  )
    .trim()
    .toUpperCase();
  const accountRole = String(
    storedUser?.accountRole || sessionStorage.getItem("userAccountRole") || userRole
  )
    .trim()
    .toUpperCase();
  const effectiveRole = userRole === "MANAGER" ? accountRole : userRole;
  const userPerms = Array.isArray(storedUser?.permissions)
    ? storedUser.permissions.map((p) => String(p || "").toLowerCase())
    : [];

  const isDevOps = effectiveRole === "DEVOPS" && (userRole !== "MANAGER" || userPerms.includes("system_security"));
  const isAdmin =
    (effectiveRole === "ADMIN" || effectiveRole === "DEVOPS") &&
    (userRole !== "MANAGER" || userPerms.includes("cms_modules"));
  const canSeeUsersMgmt =
    ["DEVOPS", "ADMIN", "RESELLER", "CLIENT"].includes(effectiveRole) &&
    (userRole !== "MANAGER" || userPerms.includes("users_management"));

  /* ---------- QUICK ACTIONS CONFIG ---------- */
  const quickActions = [
    ...(isAdmin
      ? [
          { label: "Menu Setup", icon: FaBars, path: "/authorized/menu", color: "#10b981", tag: "Nav" },
          { label: "Quick Access", icon: FaBolt, path: "/authorized/quick-access", color: "#3b82f6", tag: "Home" },
          { label: "Header Mgmt", icon: FaBars, path: "/authorized/header-management", color: "#06b6d4", tag: "Header" },
          { label: "Footer Mgmt", icon: FaBars, path: "/authorized/footer-section-manager", color: "#64748b", tag: "Footer" },
          { label: "Footer Brands", icon: FaTags, path: "/authorized/brands", color: "#f97316", tag: "Partners" },
          { label: "Latest Updates", icon: FaBullhorn, path: "/authorized/new-updates", color: "#ef4444", tag: "Ticker" },
          { label: "Downloads", icon: FaDownload, path: "/authorized/download-management", color: "#10b981", tag: "Files" },
          { label: "Media Library", icon: FaFolderOpen, path: "/authorized/media-library", color: "#6366f1", tag: "Assets" },
        ]
      : []),
    ...(canSeeUsersMgmt
      ? [
          { label: "Users Mgmt", icon: FaAddressBook, path: "/authorized/users-management", color: "#1e293b", tag: "Accounts" }
        ]
      : []),
    ...(isDevOps
      ? [
          { label: "Activity Logs", icon: FaListAlt, path: "/authorized/activity-logs", color: "#0284c7", tag: "Audit" },
          { label: "User Sessions", icon: FaUsers, path: "/authorized/session-manager", color: "#8b5cf6", tag: "Security" },
          { label: "Database Backup", icon: FaDatabase, path: "/authorized/database-backup", color: "#0d9488", tag: "Storage" }
        ]
      : [])
  ];

  return (
    <div className="dashboard-container tw:grid tw:grid-cols-1 tw:gap-4 tw:pb-6!">
      <ReportingOverview />
      {quickActions.length > 0 && (
        <section aria-labelledby="quick-actions-heading">
          <Card className="pro-dash-card">
            <CardBody className="tw:p-3.5!">
              <div className="tw:flex! tw:items-center! tw:justify-between! tw:mb-2.5! tw:pb-2! border-bottom">
                <div className="tw:flex! tw:items-center! tw:gap-2!">
                  <div
                    className="tw:p-1! tw:rounded-md! tw:flex! tw:items-center! tw:justify-center! text-primary"
                    style={{ background: "rgba(59, 130, 246, 0.12)", width: 24, height: 24 }}
                  >
                    <FaBolt size={11} />
                  </div>
                  <h2 id="quick-actions-heading" className="tw:font-bold! tw:mb-0! text-dark" style={{ fontSize: "0.95rem" }}>
                    Quick Launch & Management Hub
                  </h2>
                </div>
                <Badge
                  color="light"
                  className="text-muted tw:font-semibold! border tw:px-2.5! tw:py-0.5! tw:rounded-full!"
                  style={{ fontSize: "11px", background: "#f8fafc" }}
                >
                  {quickActions.length} Shortcuts
                </Badge>
              </div>

              <div className="adm-quick-grid">
                {quickActions.map((action, idx) => {
                  const Icon = action.icon;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => navigate(action.path)}
                      className="adm-quick-tile"
                      style={{ "--tile-color": action.color }}
                      aria-label={`Open ${action.label}`}
                    >
                      <div className="adm-quick-tile-left">
                        <div className="adm-quick-icon">
                          <Icon />
                        </div>
                        <div>
                          <span className="adm-quick-label tw:block!">
                            {action.label}
                          </span>
                          {action.tag && (
                            <span className="badge tw:rounded-full! bg-light text-muted border tw:px-1.5! tw:py-0.5!" style={{ fontSize: "9px" }}>
                              {action.tag}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="adm-quick-arrow">
                        <FaArrowRight size={8.5} />
                      </div>
                    </button>
                  );
                })}
              </div>
            </CardBody>
          </Card>
        </section>
      )}
    </div>
  );
};

export default Dashboard;
