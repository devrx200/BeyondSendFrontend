import React, { useState, useEffect, useCallback, useMemo } from "react";
import { useSearchParams, useLocation } from "react-router-dom";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Row, Col } from "@/components/ui/grid";
import { Input } from "@/components/ui/input";
import {
  Coins as FaCoins,
  Plus as FaPlus,
  Minus as FaMinus,
  RefreshCw as FaSyncAlt,
  History as FaHistory,
  ArrowLeftRight as FaExchangeAlt,
  X as FaTimes,
  Hourglass as FaHourglassHalf,
  ChartColumn as FaChartBar,
  ShieldCheck as FaShieldAlt
} from "lucide-react";
import apiClient from "@apiService";
import { useToast, ToastContainer, wpSwal } from "@/utilities/WPToast";
import { PageLoader } from "@/components";

import {
  CREDIT_KEYS,
  CHANNELS_LIST,
  CHANNEL_META,
  CHANNEL_CATEGORIES_BY_CHANNEL,
  getWalletCredit,
  getEmptyCreditForm,
} from "./creditConstants";

// Separated Modular Tab and Modal Components
import TopupRequestsTab from "./credit-topup/TopupRequestsTab";
import ResellersDirectoryTab from "./credit-topup/ResellersDirectoryTab";
import UsersHistoryTab from "./credit-topup/UsersHistoryTab";
import CreditReportsTab from "./credit-topup/CreditReportsTab";
import CarrierDlrSimulatorTab from "./credit-topup/CarrierDlrSimulatorTab";
import DirectCreditAdjustmentModal from "./credit-topup/DirectCreditAdjustmentModal";
import RejectTopupModal from "./credit-topup/RejectTopupModal";
import AssignPricingPlanModal from "./credit-topup/AssignPricingPlanModal";

export { CREDIT_KEYS, CHANNEL_META };

const emptyForm = {
  userId: "",
  amount: 0,
  paymentMode: "cash",
  paymentReference: "",
  remarks: "",
  ...getEmptyCreditForm(),
};

const unwrapData = (res) => {
  if (!res) return null;
  if (typeof res === "object") {
    if (res.data !== undefined && res.data !== null) {
      if (typeof res.data === "object" && res.data.data !== undefined) {
        return res.data.data;
      }
      return res.data;
    }
  }
  return res;
};

const CreditTopupManagement = ({ defaultTab = "accounts" }) => {
  const { toasts, toast } = useToast();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const urlUserId = searchParams.get("userId") || "";

  const activeTab = useMemo(() => {
    if (location.pathname.includes("/requests")) return "requests";
    if (location.pathname.includes("/history")) return "history";
    if (location.pathname.includes("/reports")) return "reports";
    if (location.pathname.includes("/dlr")) return "dlr";
    if (location.pathname.includes("/accounts")) return "accounts";
    return searchParams.get("tab") || defaultTab || "accounts";
  }, [location.pathname, searchParams, defaultTab]);

  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  // Data states
  const [users, setUsers] = useState([]);
  const [userSearch, setUserSearch] = useState("");
  const [userRoleFilter, setUserRoleFilter] = useState("ALL");

  const [requests, setRequests] = useState([]);
  const [requestStatusFilter, setRequestStatusFilter] = useState("ALL");

  const [summary, setSummary] = useState(null);
  const [totals, setTotals] = useState(null);
  const [history, setHistory] = useState([]);
  const [historyMeta, setHistoryMeta] = useState({ totalRecords: 0, page: 1, limit: 25, totalPages: 1 });

  const [selectedUserId, setSelectedUserId] = useState(urlUserId);
  const [historySearch, setHistorySearch] = useState("");
  const [creditTypeFilter, setCreditTypeFilter] = useState("ALL");

  // Topup / Deduct modal state
  const [modal, setModal] = useState(false);
  const [mode, setMode] = useState("topup"); // "topup" | "deduct"
  const [form, setForm] = useState(emptyForm);
  const [modalChannel, setModalChannel] = useState("ALL");
  const [modalTargetSearch, setModalTargetSearch] = useState("");
  const [modalRoleFilter, setModalRoleFilter] = useState("ALL");

  // Reject request modal state
  const [rejectModal, setRejectModal] = useState(false);
  const [activeRequest, setActiveRequest] = useState(null);
  const [rejectionReason, setRejectionReason] = useState("");

  // Pricing Plan Mapping Modal state
  const [planModal, setPlanModal] = useState(false);
  const [selectedUserForPlan, setSelectedUserForPlan] = useState(null);
  const [availablePlans, setAvailablePlans] = useState([]);
  const [planForm, setPlanForm] = useState({
    creditPlanId: "",
    isActive: true,
    isShow: true,
    isUse: true,
  });

  // DLR Webhook Simulator state
  const [dlrForm, setDlrForm] = useState({
    userId: "",
    channel: "SMS",
    category: "OTP",
    status: "DELIVERED",
    campaignId: "CAMP-SIM-" + Math.floor(100000 + Math.random() * 900000),
    units: 1,
  });
  const [dlrLoading, setDlrLoading] = useState(false);
  const [dlrResult, setDlrResult] = useState(null);

  // Overview small cards channel filter
  const [overviewChannelFilter, setOverviewChannelFilter] = useState("ALL");

  // Current user role check
  const currentUserData = useMemo(() => {
    try {
      return JSON.parse(sessionStorage.getItem("userData") || localStorage.getItem("userData") || "{}");
    } catch {
      return {};
    }
  }, []);

  const isAdminOrDevops = ["ADMIN", "DEVOPS"].includes((currentUserData?.role || "").toUpperCase());

  const headerMeta = useMemo(() => {
    switch (activeTab) {
      case "requests":
        return {
          title: "Topup Requests Approval Workflow",
          subtitle: "Review, approve, or reject user credit allocation requests",
          icon: <FaHourglassHalf size={20} className="text-white" />,
        };
      case "history":
        return {
          title: "Credit Transactions & Deductions History",
          subtitle: "Comprehensive audit ledger of all credit topups, deductions, refunds, and usage",
          icon: <FaHistory size={20} className="text-white" />,
        };
      case "reports":
        return {
          title: "Platform Credit Analytics & Reports",
          subtitle: "System-wide credit breakdown, inflows, and deductions overview",
          icon: <FaChartBar size={20} className="text-white" />,
        };
      case "dlr":
        return {
          title: "Carrier DLR Webhook Simulator",
          subtitle: "Simulate live carrier delivery receipts and verify automated wallet refunds",
          icon: <FaExchangeAlt size={20} className="text-white" />,
        };
      case "accounts":
      default:
        return {
          title: "Credit Wallets & Directory",
          subtitle: "Manage client and reseller wallets, allocate credits, and set pricing plans",
          icon: <FaCoins size={20} className="text-white" />,
        };
    }
  }, [activeTab]);

  const loadUsers = useCallback(async () => {
    try {
      const res = await apiClient.get("/credits/users");
      const list = unwrapData(res) || [];
      setUsers(Array.isArray(list) ? list : []);
    } catch {
      setUsers([]);
    }
  }, []);

  const loadRequests = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (requestStatusFilter && requestStatusFilter !== "ALL") {
        params.set("status", requestStatusFilter);
      }
      const res = await apiClient.get(`/credits/requests?${params.toString()}`);
      const list = unwrapData(res) || [];
      setRequests(Array.isArray(list) ? list : []);
    } catch {
      setRequests([]);
    }
  }, [requestStatusFilter]);

  const loadSummary = useCallback(async (userId) => {
    try {
      const url = userId ? `/credits/summary?userId=${userId}` : "/credits/summary";
      const res = await apiClient.get(url);
      return unwrapData(res) || null;
    } catch {
      return null;
    }
  }, []);

  const loadTotals = useCallback(async () => {
    try {
      const res = await apiClient.get("/credits/totals");
      setTotals(unwrapData(res) || null);
    } catch {
      setTotals(null);
    }
  }, []);

  const loadAvailablePlans = useCallback(async () => {
    try {
      const res = await apiClient.get("/credit-plans");
      const list = unwrapData(res) || [];
      setAvailablePlans(Array.isArray(list) ? list : []);
    } catch {
      setAvailablePlans([]);
    }
  }, []);

  const loadHistory = useCallback(async (userId, page = 1) => {
    try {
      const params = new URLSearchParams({ page: String(page), limit: "25" });
      if (userId && userId !== "ALL") params.set("userId", userId);
      if (creditTypeFilter && creditTypeFilter !== "ALL") params.set("creditType", creditTypeFilter);
      if (historySearch.trim()) params.set("search", historySearch.trim());

      const res = await apiClient.get(`/credits/history?${params.toString()}`);
      const list = unwrapData(res);
      const total = res?.totalRecords ?? res?.data?.totalRecords ?? (Array.isArray(list) ? list.length : 0);
      const pageNum = res?.page ?? res?.data?.page ?? page;
      const totalP = res?.totalPages ?? res?.data?.totalPages ?? Math.max(1, Math.ceil(total / 25));

      setHistory(Array.isArray(list) ? list : []);
      setHistoryMeta({
        totalRecords: total,
        page: pageNum,
        limit: 25,
        totalPages: totalP,
      });
    } catch {
      setHistory([]);
    }
  }, [creditTypeFilter, historySearch]);

  const refreshAll = useCallback(async () => {
    setLoading(true);
    try {
      const [sumRes] = await Promise.all([
        loadSummary(selectedUserId),
        loadHistory(selectedUserId, 1),
        loadRequests(),
        loadUsers(),
        loadTotals(),
        loadAvailablePlans(),
      ]);
      setSummary(sumRes);
      window.dispatchEvent(new Event("wallet-updated"));
    } catch (err) {
      toast.error(err?.message || "Failed to load management data");
    } finally {
      setLoading(false);
    }
  }, [selectedUserId, loadSummary, loadHistory, loadRequests, loadUsers, loadTotals, loadAvailablePlans, toast]);

  useEffect(() => {
    refreshAll();
  }, [selectedUserId, refreshAll]);

  useEffect(() => {
    if (urlUserId && urlUserId !== selectedUserId) {
      setSelectedUserId(urlUserId);
    }
  }, [urlUserId, selectedUserId]);

  useEffect(() => {
    loadRequests();
  }, [requestStatusFilter, loadRequests]);

  // Debounced search on history
  useEffect(() => {
    const t = setTimeout(() => {
      loadHistory(selectedUserId, 1);
    }, 300);
    return () => clearTimeout(t);
  }, [creditTypeFilter, historySearch, selectedUserId, loadHistory]);

  const handleUserFilterChange = (val) => {
    setSelectedUserId(val);
    if (val) {
      setSearchParams({ userId: val });
    } else {
      setSearchParams({});
    }
  };

  const openTopupModal = (openMode, targetUser = null) => {
    setMode(openMode);
    const targetId = targetUser?._id || selectedUserId || "";
    setForm({
      ...emptyForm,
      userId: targetId,
      paymentMode: "cash",
    });
    setModalTargetSearch("");
    setModalRoleFilter("ALL");
    setModalChannel("ALL");
    setModal(true);
  };

  const setField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const addPreset = (channelKey, amount) => {
    setForm((prev) => ({
      ...prev,
      [channelKey]: (Number(prev[channelKey]) || 0) + amount,
    }));
  };

  const creditSum = useMemo(
    () => CREDIT_KEYS.reduce((s, k) => s + (Number(form[k]) || 0), 0),
    [form]
  );

  const handleTopupSubmit = async (e) => {
    e.preventDefault();
    if (creditSum <= 0) {
      toast.warning("Enter at least one credit value greater than 0");
      return;
    }

    try {
      setActionLoading(true);
      const endpoint = mode === "topup" ? "/credits/topup" : "/credits/deduct";
      const res = await apiClient.post(endpoint, {
        ...form,
        amount: Number(form.amount) || creditSum,
      });

      toast.success(
        res?.message || res?.data?.message ||
          (mode === "topup" ? "Credits added successfully" : "Credits deducted successfully")
      );
      setModal(false);
      await refreshAll();
    } catch (err) {
      toast.error(err?.message || err?.data?.message || "Operation failed");
    } finally {
      setActionLoading(false);
    }
  };

  const handleApprove = async (reqId) => {
    const isConfirmed = await wpSwal.confirm(
      "Approve Topup Request?",
      "Are you sure you want to approve this request and credit the user's wallet?"
    );
    if (!isConfirmed) return;
    try {
      setActionLoading(true);
      const res = await apiClient.post(`/credits/requests/${reqId}/approve`);
      toast.success(res?.message || res?.data?.message || "Request approved and wallet credited successfully!");
      await refreshAll();
    } catch (err) {
      toast.error(err?.message || err?.data?.message || "Failed to approve request");
    } finally {
      setActionLoading(false);
    }
  };

  const handleRejectPrompt = (req) => {
    setActiveRequest(req);
    setRejectionReason("");
    setRejectModal(true);
  };

  const handleRejectSubmit = async (e) => {
    e.preventDefault();
    if (!activeRequest) return;
    try {
      setActionLoading(true);
      const res = await apiClient.post(`/credits/requests/${activeRequest._id}/reject`, {
        reason: rejectionReason || "Rejected by administrator",
      });
      toast.success(res?.message || res?.data?.message || "Credit request marked as rejected.");
      setRejectModal(false);
      setActiveRequest(null);
      await loadRequests();
    } catch (err) {
      toast.error(err?.message || err?.data?.message || "Failed to reject request");
    } finally {
      setActionLoading(false);
    }
  };

  const handleSimulateDlr = async (e) => {
    e.preventDefault();
    if (!dlrForm.userId) {
      toast.warning("Please select a target user for DLR webhook simulation");
      return;
    }
    try {
      setDlrLoading(true);
      setDlrResult(null);
      const res = await apiClient.post("/webhooks/delivery-report/simulate", dlrForm);
      const data = unwrapData(res) || res;
      setDlrResult(data);
      const isDelivered = ["DELIVERED", "SENT", "ANSWERED"].includes((dlrForm.status || "").toUpperCase());
      toast.success(
        isDelivered
          ? `Settled delivery unit for ${dlrForm.channel}/${dlrForm.category}`
          : `Processed carrier status (${dlrForm.status}) & auto-refunded credit back to user wallet!`
      );
      await refreshAll();
    } catch (err) {
      toast.error(err?.message || "Failed to simulate carrier webhook");
    } finally {
      setDlrLoading(false);
    }
  };

  const openPlanModal = (user) => {
    setSelectedUserForPlan(user);
    const existing = user.myCreditPlan || {};
    const hasExisting = Boolean(existing.creditPlanId);
    setPlanForm({
      creditPlanId: existing.creditPlanId?._id || existing.creditPlanId || "",
      isActive: hasExisting ? existing.isActive === true : false,
      isShow: hasExisting ? existing.isShow === true : false,
      isUse: hasExisting ? existing.isUse === true : false,
    });
    setPlanModal(true);
  };

  const handleAssignPlanSubmit = async (e) => {
    e.preventDefault();
    if (!selectedUserForPlan?._id) return;
    setActionLoading(true);
    try {
      const payload = {
        creditPlanId: planForm.creditPlanId || null,
        isActive: Boolean(planForm.creditPlanId && planForm.isActive),
        isShow: Boolean(planForm.creditPlanId && planForm.isShow),
        isUse: Boolean(planForm.creditPlanId && planForm.isUse),
      };
      const res = await apiClient.patch(`/credit-plans/user/${selectedUserForPlan._id}/assign`, payload);
      if (res?.data?.success !== false) {
        toast.success(`Credit Pricing Plan updated for ${selectedUserForPlan.name}`);
        setPlanModal(false);
        await loadUsers();
      } else {
        toast.error(res?.data?.message || "Failed to assign pricing plan");
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || err.message || "Failed to assign pricing plan");
    } finally {
      setActionLoading(false);
    }
  };

  const balances = useMemo(() => {
    if (selectedUserId) {
      const u = users.find((x) => x._id === selectedUserId);
      if (u) {
        const w = u.creditWallet || u.myWallet || u;
        return CREDIT_KEYS.reduce((acc, k) => {
          acc[k] = getWalletCredit(w, k);
          return acc;
        }, {});
      }
      const fallback = summary?.myWallet || summary?.balances || {};
      return CREDIT_KEYS.reduce((acc, k) => {
        acc[k] = getWalletCredit(fallback, k);
        return acc;
      }, {});
    }

    const targetAccounts = users.filter((u) => {
      if (["ADMIN", "DEVOPS"].includes((u.role || "").toUpperCase())) return false;
      if (userRoleFilter !== "ALL" && u.role !== userRoleFilter) return false;
      return true;
    });

    if (targetAccounts.length > 0) {
      return CREDIT_KEYS.reduce((acc, k) => {
        acc[k] = targetAccounts.reduce((sum, u) => {
          const w = u.creditWallet || u.myWallet || u;
          return sum + getWalletCredit(w, k);
        }, 0);
        return acc;
      }, {});
    }

    if (totals && typeof totals === "object") {
      return CREDIT_KEYS.reduce((acc, k) => {
        acc[k] = getWalletCredit(totals, k);
        return acc;
      }, {});
    }

    const fallback = summary?.myWallet || summary?.balances || {};
    return CREDIT_KEYS.reduce((acc, k) => {
      acc[k] = getWalletCredit(fallback, k);
      return acc;
    }, {});
  }, [selectedUserId, users, userRoleFilter, totals, summary]);

  const channelList = useMemo(
    () => CHANNELS_LIST.filter((c) => c.id !== "ALL"),
    []
  );

  const channelStats = useMemo(() => {
    const map = {};
    for (const ch of channelList) {
      const keys = CHANNEL_CATEGORIES_BY_CHANNEL[ch.id] || [];
      const total = keys.reduce((s, k) => s + (Number(balances[k]) || 0), 0);
      const activeRoutes = keys.filter((k) => (Number(balances[k]) || 0) > 0).length;
      map[ch.id] = {
        ...ch,
        keys,
        routeCount: keys.length,
        activeRoutes,
        total,
      };
    }
    return map;
  }, [channelList, balances]);

  const totalCurrentBalance = useMemo(() => {
    return CREDIT_KEYS.reduce((sum, key) => sum + (Number(balances[key]) || 0), 0);
  }, [balances]);

  const activeChannelObj = useMemo(
    () => (overviewChannelFilter !== "ALL" ? channelStats[overviewChannelFilter] || null : null),
    [overviewChannelFilter, channelStats]
  );

  const targetUsers = useMemo(() => {
    return users.filter((u) => ["RESELLER", "CLIENT"].includes(String(u.role || "").toUpperCase()));
  }, [users]);

  const selectedUserObj = useMemo(() => {
    return users.find((u) => u._id === selectedUserId) || null;
  }, [users, selectedUserId]);

  const pendingRequestsCount = useMemo(
    () => requests.filter((r) => r.status === "PENDING").length,
    [requests]
  );

  if (loading && !summary) return <PageLoader />;

  if (!isAdminOrDevops) {
    return (
      <div className="telecom-module-wrapper tw:p-6!">
        <ToastContainer toasts={toasts} onRemove={toast.remove} />
        <Card className="border-0 tw:shadow-sm!">
          <CardBody className="tw:p-12! tw:text-center!">
            <div className="tw:rounded-full! tw:inline-flex! tw:items-center! tw:justify-center! bg-danger bg-opacity-10 text-danger tw:p-4! tw:mb-4!">
              <FaShieldAlt size={40} />
            </div>
            <h4 className="tw:font-bold! text-dark">Access Denied: Admin Console Only</h4>
            <p className="text-muted tw:mx-auto! tw:mb-6!" style={{ maxWidth: 480 }}>
              The Credit &amp; Topup Management Console is strictly restricted to System Administrators and DevOps.
            </p>
            <Button color="primary" onClick={() => (window.location.href = "/authorized/account/my-wallet")}>
              Go to My Credit Wallet
            </Button>
          </CardBody>
        </Card>
      </div>
    );
  }

  return (
    <div className="telecom-module-wrapper">
      <ToastContainer toasts={toasts} onRemove={toast.remove} />

      {/* ── UNIFIED COMMAND CARD HEADER ── */}
      <Card className="adm-card tw:mb-6!">
        <CardHeader className="adm-card-header tw:flex! tw:flex-wrap! tw:justify-between! tw:items-center! tw:gap-4!">
          <div className="tw:flex! tw:items-center! tw:gap-4!">
            <div className="tw:rounded-full! tw:flex! tw:items-center! tw:justify-center! bg-info bg-opacity-20 tw:shrink-0! adm-header-icon-box">
              {headerMeta.icon}
            </div>
            <div>
              <h4 className="adm-page-title tw:mb-0! text-white">{headerMeta.title}</h4>
              <p className="adm-page-subtitle tw:mb-0! text-white-50">
                {headerMeta.subtitle}
              </p>
            </div>
          </div>
          <div className="tw:flex! tw:items-center! tw:gap-2!">
            <Button
              color="light"
              size="sm"
              className="tw:font-semibold! tw:flex! tw:items-center! tw:gap-1! bg-white bg-opacity-10 text-white border-0 tw:shadow-sm!"
              onClick={refreshAll}
              disabled={loading}
            >
              <FaSyncAlt size={11} className={loading ? "tw:animate-spin" : ""} /> Refresh
            </Button>
            <Button
              color="success"
              className="tw:font-bold! tw:shadow-sm! tw:px-4! tw:flex! tw:items-center! tw:gap-1.5!"
              onClick={() => openTopupModal("topup")}
            >
              <FaPlus size={11} /> Add Credits
            </Button>
            <Button
              color="danger"
              className="tw:font-bold! tw:shadow-sm! tw:px-4! tw:flex! tw:items-center! tw:gap-1.5!"
              onClick={() => openTopupModal("deduct")}
            >
              <FaMinus size={11} /> Deduct Credits
            </Button>
          </div>
        </CardHeader>
      </Card>

      {/* ── CLIENT WALLETS AVAILABLE BALANCE STRIP (Shown on accounts overview) ── */}
      {activeTab === "accounts" && (
        <div className="tw:mb-6!">
          <div className="tw:flex! tw:flex-wrap! tw:justify-between! tw:items-center! tw:gap-2! tw:mb-2.5!">
            <div className="tw:flex! tw:items-center! tw:gap-2!">
              <span className="badge bg-primary bg-opacity-10 text-primary border border-primary border-opacity-25 tw:font-semibold! tw:px-2! tw:py-1!">
                {selectedUserId ? "FILTERED ACCOUNT" : "ALL CLIENTS OVERVIEW"}
              </span>
              <span className="tw:font-bold! text-dark small">
                {selectedUserId
                  ? `${selectedUserObj?.name || "Selected Client"} (${selectedUserObj?.role || "CLIENT"}) — Available Credits`
                  : `Total Available Balance Across All ${targetUsers.length} Clients & Resellers`}
              </span>
            </div>

            <div className="tw:flex! tw:items-center! tw:gap-2!">
              <div className="tw:flex! tw:items-center! tw:gap-1.5!">
                <span className="text-muted small tw:font-semibold! tw:whitespace-nowrap! tw:hidden! tw:min-[576px]:inline!">Filter Account:</span>
                <Input
                  type="select"
                  bsSize="sm"
                  value={selectedUserId}
                  onChange={(e) => handleUserFilterChange(e.target.value)}
                  style={{ width: "auto", minWidth: 200, fontSize: "12px" }}
                  className="tw:py-1!"
                >
                  <option value="">All Client Accounts (Combined)</option>
                  {targetUsers.map((u) => (
                    <option key={u._id} value={u._id}>
                      {u.name || "Unnamed"} ({u.role}) — {u.email}
                    </option>
                  ))}
                </Input>
                {selectedUserId && (
                  <Button
                    color="light"
                    size="sm"
                    className="tw:py-1! tw:px-2! text-danger small tw:font-semibold! border"
                    onClick={() => handleUserFilterChange("")}
                    title="Clear filter"
                  >
                    <FaTimes size={10} className="tw:me-1!" /> All
                  </Button>
                )}
              </div>

              <span
                className="badge tw:rounded-full! tw:font-bold! tw:px-4! tw:py-1.5! tw:shadow-sm! tw:whitespace-nowrap!"
                style={{
                  background: "var(--desk-active)",
                  color: "var(--desk-ink)",
                  fontSize: "12px",
                  letterSpacing: "0.2px",
                }}
              >
                Combined Pool: {totalCurrentBalance.toLocaleString()} units
              </span>
            </div>
          </div>

          {/* Categorized Channel List (Left) -> Elaborated Sub-Categories (Right) */}
          <Row className="grid-space-4">
            {/* LEFT: All Channels with exact sub-category counts & unit totals */}
            <Col xs={12} lg={4} xl={3}>
              <div className="bg-white border tw:rounded-lg! tw:shadow-sm! tw:overflow-hidden! tw:h-full!">
                <div className="tw:px-4! tw:py-2! border-bottom bg-light tw:flex! tw:justify-between! tw:items-center!">
                  <span className="tw:font-bold! text-dark small tw:uppercase!" style={{ letterSpacing: "0.4px", fontSize: "11px" }}>
                    Channels ({channelList.length})
                  </span>
                  <span className="badge bg-dark tw:rounded-full!" style={{ fontSize: "10px" }}>
                    {CREDIT_KEYS.length} routes
                  </span>
                </div>

                <div className="list-group list-group-flush">
                  {/* All Channels Overview Row */}
                  <button
                    type="button"
                    className={`list-group-item list-group-item-action tw:flex! tw:justify-between! tw:items-center! tw:py-2! tw:px-4! ${
                      overviewChannelFilter === "ALL" ? "bg-dark text-white" : "text-dark"
                    }`}
                    style={{
                      borderLeft: overviewChannelFilter === "ALL" ? "4px solid #38bdf8" : "4px solid transparent",
                    }}
                    onClick={() => setOverviewChannelFilter("ALL")}
                  >
                    <div className="tw:min-w-0!">
                      <div className="tw:font-bold!" style={{ fontSize: "12.5px" }}>
                        All Channels Overview
                      </div>
                      <small
                        className={overviewChannelFilter === "ALL" ? "text-white-50" : "text-muted"}
                        style={{ fontSize: "10.5px" }}
                      >
                        {channelList.length} channels · {CREDIT_KEYS.length} sub-categories
                      </small>
                    </div>
                    <span
                      className={`badge tw:rounded-full! tw:font-bold! ${
                        overviewChannelFilter === "ALL"
                          ? "bg-info text-dark"
                          : totalCurrentBalance > 0
                            ? "bg-dark text-white"
                            : "bg-light text-muted border"
                      }`}
                      style={{ fontSize: "11px" }}
                    >
                      {totalCurrentBalance.toLocaleString()}
                    </span>
                  </button>

                  {channelList.map((ch) => {
                    const stats = channelStats[ch.id];
                    const isSelected = overviewChannelFilter === ch.id;
                    return (
                      <button
                        key={ch.id}
                        type="button"
                        className={`list-group-item list-group-item-action tw:flex! tw:justify-between! tw:items-center! tw:py-2! tw:px-4! ${
                          isSelected ? "bg-light" : "bg-white"
                        }`}
                        style={{
                          borderLeft: `4px solid ${isSelected ? ch.color : "transparent"}`,
                        }}
                        onClick={() => setOverviewChannelFilter(ch.id)}
                      >
                        <div className="tw:flex! tw:items-center! tw:gap-2! tw:min-w-0!">
                          <span
                            className="tw:rounded-full! tw:flex! tw:items-center! tw:justify-center! tw:shrink-0!"
                            style={{
                              width: 28,
                              height: 28,
                              background: `${ch.color}1A`,
                              color: ch.color,
                              fontSize: 13,
                            }}
                          >
                            {ch.icon}
                          </span>
                          <div className="tw:min-w-0! tw:text-start!">
                            <div className={`tw:font-bold! tw:truncate! ${isSelected ? "text-dark" : "text-secondary"}`} style={{ fontSize: "12.5px" }}>
                              {ch.name || ch.label}
                            </div>
                            <small className="text-muted" style={{ fontSize: "10.5px" }}>
                              {stats.routeCount} {stats.routeCount === 1 ? "category" : "categories"}
                              {stats.activeRoutes > 0 ? ` · ${stats.activeRoutes} funded` : ""}
                            </small>
                          </div>
                        </div>
                        <span
                          className="badge tw:rounded-full! tw:font-bold!"
                          style={{
                            fontSize: "11px",
                            background: stats.total > 0 ? `${ch.color}20` : "#f1f5f9",
                            color: stats.total > 0 ? ch.color : "#64748b",
                            border: `1px solid ${stats.total > 0 ? `${ch.color}40` : "#e2e8f0"}`,
                          }}
                        >
                          {stats.total.toLocaleString()}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </Col>

            {/* RIGHT: Channel Summary Cards (when All selected) OR Elaborated Sub-Categories (when Channel selected) */}
            <Col xs={12} lg={8} xl={9}>
              <div className="bg-white border tw:rounded-lg! tw:shadow-sm! tw:h-full! tw:overflow-hidden!">
                {overviewChannelFilter === "ALL" ? (
                  <>
                    <div className="tw:px-4! tw:py-2! border-bottom bg-light tw:flex! tw:flex-wrap! tw:justify-between! tw:items-center! tw:gap-2!">
                      <div>
                        <span className="tw:font-bold! text-dark" style={{ fontSize: "13px" }}>
                          Channel-Wise Balance Summary
                        </span>
                        <span className="text-muted small tw:ms-2!" style={{ fontSize: "11.5px" }}>
                          Click any channel to expand its sub-categories
                        </span>
                      </div>
                      <span className="badge bg-primary bg-opacity-10 text-primary border border-primary border-opacity-25 tw:px-2.5! tw:py-1!" style={{ fontSize: "11px" }}>
                        Total: {totalCurrentBalance.toLocaleString()} units ({CREDIT_KEYS.length} routes)
                      </span>
                    </div>

                    <div className="tw:p-4!">
                      <Row className="grid-space-3">
                        {channelList.map((ch) => {
                          const stats = channelStats[ch.id];
                          const sharePct =
                            totalCurrentBalance > 0
                              ? Math.round((stats.total / totalCurrentBalance) * 100)
                              : 0;
                          return (
                            <Col key={ch.id} xs={12} sm={6} md={4}>
                              <button
                                type="button"
                                className="tw:w-full! tw:text-start! bg-white border tw:rounded-lg! tw:p-4! tw:h-full! tw:shadow-xs!"
                                style={{
                                  borderTop: `3.5px solid ${ch.color}`,
                                  cursor: "pointer",
                                  transition: "transform 0.12s ease, box-shadow 0.12s ease",
                                }}
                                onClick={() => setOverviewChannelFilter(ch.id)}
                              >
                                <div className="tw:flex! tw:justify-between! tw:items-start! tw:gap-2! tw:mb-2!">
                                  <div className="tw:flex! tw:items-center! tw:gap-2! tw:min-w-0!">
                                    <span
                                      className="tw:rounded-lg! tw:flex! tw:items-center! tw:justify-center! tw:shrink-0!"
                                      style={{
                                        width: 34,
                                        height: 34,
                                        background: `${ch.color}18`,
                                        color: ch.color,
                                        fontSize: 16,
                                      }}
                                    >
                                      {ch.icon}
                                    </span>
                                    <div className="tw:min-w-0!">
                                      <div className="tw:font-bold! text-dark tw:truncate!" style={{ fontSize: "13.5px" }}>
                                        {ch.name || ch.label}
                                      </div>
                                      <small className="text-muted" style={{ fontSize: "11px" }}>
                                        {stats.routeCount} sub-{stats.routeCount === 1 ? "category" : "categories"}
                                      </small>
                                    </div>
                                  </div>
                                  <span className="badge bg-light text-secondary border" style={{ fontSize: "10px" }}>
                                    {sharePct}%
                                  </span>
                                </div>

                                <div className="tw:flex! tw:justify-between! tw:items-end!">
                                  <div>
                                    <div
                                      className={`tw:font-bold! tw:leading-none! ${stats.total > 0 ? "text-dark" : "text-muted"}`}
                                      style={{ fontSize: "20px" }}
                                    >
                                      {stats.total.toLocaleString()}
                                    </div>
                                    <small className="text-muted" style={{ fontSize: "10.5px" }}>
                                      units available
                                    </small>
                                  </div>
                                  <span
                                    className="tw:font-semibold!"
                                    style={{ fontSize: "11px", color: ch.color }}
                                  >
                                    View details →
                                  </span>
                                </div>
                              </button>
                            </Col>
                          );
                        })}
                      </Row>
                    </div>
                  </>
                ) : activeChannelObj ? (
                  <>
                    <div
                      className="tw:px-4! tw:py-2.5! border-bottom tw:flex! tw:flex-wrap! tw:justify-between! tw:items-center! tw:gap-2!"
                      style={{ background: `${activeChannelObj.color}10` }}
                    >
                      <div className="tw:flex! tw:items-center! tw:gap-2.5!">
                        <span
                          className="tw:rounded-lg! tw:flex! tw:items-center! tw:justify-center! tw:shrink-0!"
                          style={{
                            width: 38,
                            height: 38,
                            background: activeChannelObj.color,
                            color: "#ffffff",
                            fontSize: 18,
                          }}
                        >
                          {activeChannelObj.icon}
                        </span>
                        <div>
                          <div className="tw:font-bold! text-dark tw:flex! tw:items-center! tw:gap-2!" style={{ fontSize: "15px" }}>
                            <span>{activeChannelObj.label || activeChannelObj.name}</span>
                            <span className="badge bg-white text-dark border" style={{ fontSize: "10.5px" }}>
                              {activeChannelObj.routeCount} sub-{activeChannelObj.routeCount === 1 ? "category" : "categories"}
                            </span>
                          </div>
                          <small className="text-muted" style={{ fontSize: "11.5px" }}>
                            {activeChannelObj.activeRoutes} of {activeChannelObj.routeCount} routes currently have balance
                          </small>
                        </div>
                      </div>

                      <div className="tw:flex! tw:items-center! tw:gap-2!">
                        <div className="tw:text-end!">
                          <div className="tw:font-bold! tw:leading-none!" style={{ fontSize: "20px", color: activeChannelObj.color }}>
                            {activeChannelObj.total.toLocaleString()}
                          </div>
                          <small className="text-muted" style={{ fontSize: "10px" }}>
                            Channel Total Units
                          </small>
                        </div>
                        <Button
                          size="sm"
                          color="light"
                          className="border tw:font-semibold!"
                          style={{ fontSize: "11px" }}
                          onClick={() => setOverviewChannelFilter("ALL")}
                        >
                          ← All Channels
                        </Button>
                      </div>
                    </div>

                    <div className="tw:p-4!">
                      <Row className="grid-space-3">
                        {activeChannelObj.keys.map((key) => {
                          const meta = CHANNEL_META[key] || { label: key, color: activeChannelObj.color, icon: "•", desc: "" };
                          const val = Number(balances[key]) || 0;
                          const pct =
                            activeChannelObj.total > 0
                              ? Math.round((val / activeChannelObj.total) * 100)
                              : 0;
                          return (
                            <Col key={key} xs={12} md={6}>
                              <div
                                className="tw:rounded-lg! bg-white border tw:p-4! tw:h-full! tw:flex! tw:flex-col! tw:justify-between!"
                                style={{
                                  borderLeft: `4px solid ${meta.color || activeChannelObj.color}`,
                                }}
                              >
                                <div className="tw:flex! tw:justify-between! tw:items-start! tw:gap-2! tw:mb-2!">
                                  <div className="tw:flex! tw:items-start! tw:gap-2! tw:min-w-0!">
                                    <span
                                      className="tw:rounded-full! tw:flex! tw:items-center! tw:justify-center! tw:shrink-0! tw:mt-0.5!"
                                      style={{
                                        width: 30,
                                        height: 30,
                                        background: `${meta.color || activeChannelObj.color}1A`,
                                        color: meta.color || activeChannelObj.color,
                                        fontSize: 13,
                                      }}
                                    >
                                      {meta.icon}
                                    </span>
                                    <div className="tw:min-w-0!">
                                      <div className="tw:font-bold! text-dark" style={{ fontSize: "13px" }}>
                                        {meta.label || key}
                                      </div>
                                      <code className="text-muted" style={{ fontSize: "10px" }}>
                                        {meta.code || key}
                                      </code>
                                    </div>
                                  </div>
                                  <div className="tw:text-end! tw:shrink-0!">
                                    <div
                                      className={`tw:font-bold! tw:leading-none! ${val > 0 ? "text-dark" : "text-muted"}`}
                                      style={{ fontSize: "18px" }}
                                    >
                                      {val.toLocaleString()}
                                    </div>
                                    <small className="text-muted" style={{ fontSize: "10px" }}>
                                      {pct}% of channel
                                    </small>
                                  </div>
                                </div>

                                <div>
                                  <div className="text-muted tw:mb-1.5!" style={{ fontSize: "11px" }}>
                                    {meta.desc || "Dedicated route credit bucket"}
                                  </div>
                                  <div className="progress" style={{ height: "5px" }}>
                                    <div
                                      className="progress-bar"
                                      role="progressbar"
                                      style={{
                                        width: `${pct}%`,
                                        backgroundColor: meta.color || activeChannelObj.color,
                                      }}
                                    />
                                  </div>
                                </div>
                              </div>
                            </Col>
                          );
                        })}
                      </Row>
                    </div>
                  </>
                ) : null}
              </div>
            </Col>
          </Row>
        </div>
      )}

      {/* ── Direct Dedicated Content (No Wrapped Tab Bar) ── */}
      <Card className="tw:shadow-sm! border-0">
        <CardBody className="tw:p-4!">
          {activeTab === "requests" && (
            <TopupRequestsTab
              requests={requests}
              requestStatusFilter={requestStatusFilter}
              setRequestStatusFilter={setRequestStatusFilter}
              pendingRequestsCount={pendingRequestsCount}
              onApprove={handleApprove}
              onOpenRejectModal={handleRejectPrompt}
              actionLoading={actionLoading}
            />
          )}

          {activeTab === "accounts" && (
            <ResellersDirectoryTab
              users={users}
              userSearch={userSearch}
              setUserSearch={setUserSearch}
              userRoleFilter={userRoleFilter}
              setUserRoleFilter={setUserRoleFilter}
              selectedUserId={selectedUserId}
              isAdminOrDevops={isAdminOrDevops}
              onOpenPlanModal={openPlanModal}
              onOpenTopupModal={openTopupModal}
              onSelectUserForHistory={(uid) => {
                handleUserFilterChange(uid);
                window.location.href = `/authorized/credits/history?userId=${uid}`;
              }}
            />
          )}

          {activeTab === "history" && (
            <UsersHistoryTab
              history={history}
              historyMeta={historyMeta}
              historySearch={historySearch}
              setHistorySearch={setHistorySearch}
              creditTypeFilter={creditTypeFilter}
              setCreditTypeFilter={setCreditTypeFilter}
              selectedUserId={selectedUserId}
              onUserFilterChange={handleUserFilterChange}
              users={users}
              onPageChange={(p) => loadHistory(selectedUserId, p)}
            />
          )}

          {activeTab === "reports" && (
            <CreditReportsTab
              totals={totals}
              summary={summary}
            />
          )}

          {activeTab === "dlr" && (
            <CarrierDlrSimulatorTab
              users={users}
              dlrForm={dlrForm}
              setDlrForm={setDlrForm}
              dlrLoading={dlrLoading}
              dlrResult={dlrResult}
              setDlrResult={setDlrResult}
              onSimulateDlr={handleSimulateDlr}
            />
          )}
        </CardBody>
      </Card>

      {/* Topup / Deduct Modal */}
      <DirectCreditAdjustmentModal
        isOpen={modal}
        toggle={() => setModal(false)}
        mode={mode}
        form={form}
        setField={setField}
        addPreset={addPreset}
        creditSum={creditSum}
        users={users}
        modalTargetSearch={modalTargetSearch}
        setModalTargetSearch={setModalTargetSearch}
        modalRoleFilter={modalRoleFilter}
        setModalRoleFilter={setModalRoleFilter}
        modalChannel={modalChannel}
        setModalChannel={setModalChannel}
        onSubmit={handleTopupSubmit}
        actionLoading={actionLoading}
      />

      {/* Reject Request Modal */}
      <RejectTopupModal
        isOpen={rejectModal}
        toggle={() => setRejectModal(false)}
        activeRequest={activeRequest}
        rejectionReason={rejectionReason}
        setRejectionReason={setRejectionReason}
        onSubmit={handleRejectSubmit}
        actionLoading={actionLoading}
      />

      {/* Assign Pricing Plan Modal */}
      <AssignPricingPlanModal
        isOpen={planModal}
        toggle={() => setPlanModal(false)}
        selectedUser={selectedUserForPlan}
        availablePlans={availablePlans}
        planForm={planForm}
        setPlanForm={setPlanForm}
        onSubmit={handleAssignPlanSubmit}
        actionLoading={actionLoading}
      />
    </div>
  );
};

export default CreditTopupManagement;
