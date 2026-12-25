import React, { useMemo } from "react";
import { Table } from "@/components/ui/table";
import { Button, ButtonGroup } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Plus as FaPlus,
  Minus as FaMinus,
  History as FaHistory,
  Tag as FaTag,
  UserRound as FaUserTie,
  User as FaUser
} from "lucide-react";
import { CHANNEL_CATEGORIES_BY_CHANNEL, getWalletCredit } from "../creditConstants";

const ResellersDirectoryTab = ({
  users = [],
  userSearch = "",
  setUserSearch,
  userRoleFilter = "ALL",
  setUserRoleFilter,
  selectedUserId = "",
  isAdminOrDevops = false,
  onOpenPlanModal,
  onOpenTopupModal,
  onSelectUserForHistory,
}) => {
  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      if (userRoleFilter !== "ALL" && u.role !== userRoleFilter) return false;
      if (!userSearch.trim()) return true;
      const q = userSearch.toLowerCase();
      return (
        (u.name || "").toLowerCase().includes(q) ||
        (u.email || "").toLowerCase().includes(q) ||
        (u.mobile || "").toLowerCase().includes(q)
      );
    });
  }, [users, userSearch, userRoleFilter]);

  const resellerCount = useMemo(
    () => users.filter((u) => u.role === "RESELLER").length,
    [users]
  );
  const clientCount = useMemo(
    () => users.filter((u) => u.role === "CLIENT").length,
    [users]
  );
  const managerCount = useMemo(
    () => users.filter((u) => u.role === "MANAGER").length,
    [users]
  );

  return (
    <>
      <div className="tw:flex! tw:flex-wrap! tw:justify-between! tw:items-center! tw:gap-2! tw:mb-4!">
        <div className="tw:flex! tw:items-center! tw:gap-2! tw:grow!" style={{ maxWidth: 540 }}>
          <Input
            size="sm"
            placeholder="Search accounts by name, email, mobile…"
            value={userSearch}
            onChange={(e) => setUserSearch(e.target.value)}
          />
          <ButtonGroup size="sm">
            <Button
              color={userRoleFilter === "ALL" ? "primary" : "light"}
              onClick={() => setUserRoleFilter("ALL")}
            >
              All ({users.length})
            </Button>
            <Button
              color={userRoleFilter === "RESELLER" ? "primary" : "light"}
              onClick={() => setUserRoleFilter("RESELLER")}
            >
              Resellers ({resellerCount})
            </Button>
            <Button
              color={userRoleFilter === "CLIENT" ? "primary" : "light"}
              onClick={() => setUserRoleFilter("CLIENT")}
            >
              Clients ({clientCount})
            </Button>
            <Button
              color={userRoleFilter === "MANAGER" ? "primary" : "light"}
              onClick={() => setUserRoleFilter("MANAGER")}
            >
              Managers ({managerCount})
            </Button>
          </ButtonGroup>
        </div>
        <div className="small text-muted">
          Showing {filteredUsers.length} accounts
        </div>
      </div>

      <div className="table-responsive">
        <Table hover bordered size="sm" className="tw:align-middle! small">
          <thead className="table-light tw:whitespace-nowrap!">
            <tr>
              <th>Account Name / Email</th>
              <th>Role</th>
              <th>Parent Client Details</th>
              <th>Pricing Plan</th>
              <th className="tw:text-end!">SMS ({CHANNEL_CATEGORIES_BY_CHANNEL.SMS.length})</th>
              <th className="tw:text-end!">WhatsApp ({CHANNEL_CATEGORIES_BY_CHANNEL.WHATSAPP.length})</th>
              <th className="tw:text-end!">RCS ({CHANNEL_CATEGORIES_BY_CHANNEL.RCS.length})</th>
              <th className="tw:text-end!">Voice ({CHANNEL_CATEGORIES_BY_CHANNEL.VOICE.length})</th>
              <th className="tw:text-end!">Email ({CHANNEL_CATEGORIES_BY_CHANNEL.EMAIL.length})</th>
              <th className="tw:text-end!">Push ({CHANNEL_CATEGORIES_BY_CHANNEL.PUSH.length})</th>
              <th className="tw:text-end!">Telegram ({CHANNEL_CATEGORIES_BY_CHANNEL.TELEGRAM.length})</th>
              <th className="tw:text-end! tw:font-bold!">Total Credits</th>
              <th className="tw:text-center!">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredUsers.length === 0 ? (
              <tr>
                <td colSpan={13} className="tw:text-center! text-muted tw:py-6!">
                  No accounts found matching your query.
                </td>
              </tr>
            ) : (
              filteredUsers.map((u) => {
                const w = u.creditWallet || u.myWallet || {};
                const sumChannel = (ch) =>
                  (CHANNEL_CATEGORIES_BY_CHANNEL[ch] || []).reduce(
                    (s, key) => s + getWalletCredit(w, key),
                    0
                  );
                const smsTotal = sumChannel("SMS");
                const waTotal = sumChannel("WHATSAPP");
                const rcsTotal = sumChannel("RCS");
                const voiceTotal = sumChannel("VOICE");
                const emailTotal = sumChannel("EMAIL");
                const pushTotal = sumChannel("PUSH");
                const tgTotal = sumChannel("TELEGRAM");
                const userTotal = smsTotal + waTotal + rcsTotal + voiceTotal + emailTotal + pushTotal + tgTotal;

                return (
                  <tr key={u._id} className={u._id === selectedUserId ? "table-active" : ""}>
                    <td>
                      <div className="tw:font-bold! text-dark tw:flex! tw:items-center! tw:gap-1!">
                        {u.role === "RESELLER" ? (
                          <FaUserTie className="text-primary" />
                        ) : (
                          <FaUser className="text-info" />
                        )}
                        {u.name || "Unnamed"}
                      </div>
                      <div className="text-muted small">
                        {u.email} {u.mobile ? `• ${u.mobile}` : ""}
                      </div>
                    </td>
                    <td>
                      <Badge
                        color={
                          u.role === "RESELLER"
                            ? "primary"
                            : u.role === "CLIENT"
                            ? "info"
                            : u.role === "ADMIN" || u.role === "DEVOPS"
                            ? "danger"
                            : "dark"
                        }
                      >
                        {u.role}
                      </Badge>
                    </td>
                    <td>
                      {u.parentClientId ? (
                        <div>
                          <div className="tw:font-semibold! text-dark small">
                            {u.parentClientName || "Parent Client"}
                          </div>
                          <div className="text-muted small" style={{ fontSize: "11px" }}>
                            ID: <code>{u.parentClientId}</code>
                          </div>
                        </div>
                      ) : (
                        <span className="text-muted">—</span>
                      )}
                    </td>
                    <td>
                      {u.myCreditPlan?.creditPlanId ? (
                        <div>
                          <Badge color="primary" className="tw:font-semibold! tw:px-2! tw:py-1!">
                            {u.myCreditPlan.creditPlanId.planName || "Custom Plan"}
                          </Badge>
                          <div className="tw:flex! tw:gap-1! tw:mt-1!">
                            <Badge
                              color={u.myCreditPlan.isActive ? "success" : "secondary"}
                              pill
                              style={{ fontSize: "9px" }}
                            >
                              {u.myCreditPlan.isActive ? "Active" : "Inactive"}
                            </Badge>
                            {u.myCreditPlan.isUse && (
                              <Badge color="info" pill style={{ fontSize: "9px" }}>
                                In-Use
                              </Badge>
                            )}
                          </div>
                        </div>
                      ) : (
                        <Badge color="light" className="text-muted border tw:font-normal! tw:px-2! tw:py-1!">
                          Base Master Rates
                        </Badge>
                      )}
                    </td>
                    <td className="tw:text-end! tw:font-semibold! text-success">{smsTotal.toLocaleString()}</td>
                    <td className="tw:text-end! tw:font-semibold! text-primary">{waTotal.toLocaleString()}</td>
                    <td className="tw:text-end! tw:font-semibold!" style={{ color: "#7950f2" }}>
                      {rcsTotal.toLocaleString()}
                    </td>
                    <td className="tw:text-end! tw:font-semibold! text-warning">{voiceTotal.toLocaleString()}</td>
                    <td className="tw:text-end! tw:font-semibold! text-info">{emailTotal.toLocaleString()}</td>
                    <td className="tw:text-end! tw:font-semibold!" style={{ color: "#f59f00" }}>
                      {pushTotal.toLocaleString()}
                    </td>
                    <td className="tw:text-end! tw:font-semibold!" style={{ color: "#0088cc" }}>
                      {tgTotal.toLocaleString()}
                    </td>
                    <td className="tw:text-end! tw:font-bold! text-dark">{userTotal.toLocaleString()}</td>
                    <td className="tw:text-center! tw:whitespace-nowrap!">
                      {isAdminOrDevops && (
                        <Button
                          color="info"
                          size="sm"
                          className="tw:py-0! tw:px-2! tw:me-1! text-white"
                          onClick={() => onOpenPlanModal(u)}
                          title="Assign or edit Pricing Plan for this user"
                        >
                          <FaTag size={10} className="tw:me-1!" /> Plan
                        </Button>
                      )}
                      <Button
                        color="success"
                        size="sm"
                        className="tw:py-0! tw:px-2! tw:me-1!"
                        onClick={() => onOpenTopupModal("topup", u)}
                        title="Topup Credits for this account"
                      >
                        <FaPlus /> Add
                      </Button>
                      <Button
                        color="danger"
                        size="sm"
                        className="tw:py-0! tw:px-2! tw:me-1!"
                        onClick={() => onOpenTopupModal("deduct", u)}
                        title="Deduct Credits from this account"
                      >
                        <FaMinus /> Deduct
                      </Button>
                      <Button
                        color="light"
                        size="sm"
                        className="tw:py-0! tw:px-2! border"
                        onClick={() => onSelectUserForHistory(u._id)}
                        title="View this account's transactions & deductions"
                      >
                        <FaHistory /> History
                      </Button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </Table>
      </div>
    </>
  );
};

export default ResellersDirectoryTab;
