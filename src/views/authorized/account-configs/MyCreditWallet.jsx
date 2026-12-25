import { X as XGlyph } from "lucide-react";
import React, { useState, useEffect, useCallback, useMemo } from "react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button, ButtonGroup } from "@/components/ui/button";
import { Table } from "@/components/ui/table";
import { Modal, ModalHeader, ModalBody, ModalFooter } from "@/components/ui/dialog";
import { Form, FormGroup, Label } from "@/components/ui/form";
import { Input, InputGroup } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Row, Col } from "@/components/ui/grid";
import { Nav, NavItem, NavLink } from "@/components/ui/navigation";
import { Spinner, Alert } from "@/components/ui/feedback";
import {
  Coins as FaCoins,
  Plus as FaPlus,
  Search as FaSearch,
  RefreshCw as FaSyncAlt,
  Wallet as FaWallet,
  History as FaHistory,
  ArrowLeftRight as FaExchangeAlt,
  ArrowUp as FaArrowUp,
  ArrowDown as FaArrowDown,
  CircleCheck as FaCheckCircle,
  CircleX as FaTimesCircle,
  Hourglass as FaHourglassHalf,
  IdCard as FaIdBadge,
  Send as FaPaperPlane,
  Filter as FaFilter,
  Calendar as FaCalendarAlt,
  Undo as FaUndo,
  Eye as FaEye,
  Receipt as FaReceipt
} from "lucide-react";
import apiClient from "@apiService";
import { useToast, ToastContainer } from "@/utilities/WPToast";
import { PageLoader } from "@/components";

import {
  CREDIT_KEYS,
  CHANNELS_LIST,
  CHANNEL_META,
  CHANNEL_CATEGORIES_BY_CHANNEL,
  getEmptyCreditForm,
  getWalletCredit,
} from "./creditConstants";

const PAYMENT_MODES = ["upi", "neft", "imps", "bank_transfer", "card", "cash", "other"];

const emptyRequestForm = {
  amount: "",
  paymentMode: "upi",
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

const MyCreditWallet = () => {
  const { toasts, toast } = useToast();

  // ── Tab State with Refresh Persistence ──
  const storedTab = useMemo(() => {
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const urlTab = urlParams.get("tab");
      if (urlTab && ["history", "requests"].includes(urlTab)) {
        return urlTab;
      }
      const saved = sessionStorage.getItem("myCreditWalletActiveTab");
      if (saved && ["history", "requests"].includes(saved)) {
        return saved;
      }
    } catch (e) {
      // fallback
    }
    return "history";
  }, []);

  const [tab, setTabState] = useState(storedTab);

  const setTab = useCallback((newTab) => {
    setTabState(newTab);
    try {
      sessionStorage.setItem("myCreditWalletActiveTab", newTab);
      const url = new URL(window.location.href);
      url.searchParams.set("tab", newTab);
      window.history.replaceState(null, "", url.toString());
    } catch (e) {
      // ignore
    }
  }, []);
  const [loading, setLoading] = useState(true);
  const [requestLoading, setRequestLoading] = useState(false);

  const [summary, setSummary] = useState(null);

  // ── Tab 1: History State ──
  const [history, setHistory] = useState([]);
  const [historyMeta, setHistoryMeta] = useState({ totalRecords: 0, page: 1, limit: 25, totalPages: 1 });
  const [historySearch, setHistorySearch] = useState("");
  const [historyCreditType, setHistoryCreditType] = useState("ALL");
  const [historyPaymentMode, setHistoryPaymentMode] = useState("ALL");
  const [historyFromDate, setHistoryFromDate] = useState("");
  const [historyToDate, setHistoryToDate] = useState("");
  const [historyLimit, setHistoryLimit] = useState(25);
  const [historyLoading, setHistoryLoading] = useState(false);

  // ── Tab 2: Requests State ──
  const [myRequests, setMyRequests] = useState([]);
  const [requestsMeta, setRequestsMeta] = useState({ totalRecords: 0, page: 1, limit: 25, totalPages: 1 });
  const [requestSearch, setRequestSearch] = useState("");
  const [requestStatus, setRequestStatus] = useState("ALL");
  const [requestPaymentMode, setRequestPaymentMode] = useState("ALL");
  const [requestFromDate, setRequestFromDate] = useState("");
  const [requestToDate, setRequestToDate] = useState("");
  const [requestLimit, setRequestLimit] = useState(25);
  const [requestsLoading, setRequestsLoading] = useState(false);

  const [activeChannelFilter, setActiveChannelFilter] = useState("ALL");
  const [requestModalChannel, setRequestModalChannel] = useState("ALL");

  const [requestModal, setRequestModal] = useState(false);
  const [form, setForm] = useState(emptyRequestForm);

  const currentUserData = useMemo(() => {
    try {
      return JSON.parse(sessionStorage.getItem("userData") || localStorage.getItem("userData") || "{}");
    } catch {
      return {};
    }
  }, []);

  const isManager = (currentUserData?.role || "").toUpperCase() === "MANAGER";
  const parentClientId = currentUserData?.owner || currentUserData?.createdBy || currentUserData?.reseller;

  const loadSummary = useCallback(async () => {
    try {
      const res = await apiClient.get("/credits/summary");
      return unwrapData(res) || null;
    } catch {
      return null;
    }
  }, []);

  const loadHistory = useCallback(async (page = 1) => {
    try {
      setHistoryLoading(true);
      const params = new URLSearchParams({
        page: String(page),
        limit: String(historyLimit || 25),
      });
      if (historyCreditType && historyCreditType !== "ALL") params.set("creditType", historyCreditType);
      if (historyPaymentMode && historyPaymentMode !== "ALL") params.set("paymentMode", historyPaymentMode);
      if (historySearch.trim()) params.set("search", historySearch.trim());
      if (historyFromDate) params.set("fromDate", historyFromDate);
      if (historyToDate) params.set("toDate", historyToDate);

      const res = await apiClient.get(`/credits/history?${params.toString()}`);
      const list = unwrapData(res);
      const total = res?.totalRecords ?? res?.data?.totalRecords ?? (Array.isArray(list) ? list.length : 0);
      const pageNum = res?.page ?? res?.data?.page ?? page;
      const totalP = res?.totalPages ?? res?.data?.totalPages ?? Math.max(1, Math.ceil(total / (Number(historyLimit) || 25)));

      setHistory(Array.isArray(list) ? list : []);
      setHistoryMeta({
        totalRecords: total,
        page: pageNum,
        limit: Number(historyLimit) || 25,
        totalPages: totalP,
      });
    } catch {
      setHistory([]);
    } finally {
      setHistoryLoading(false);
    }
  }, [historyCreditType, historyPaymentMode, historySearch, historyFromDate, historyToDate, historyLimit]);

  const loadMyRequests = useCallback(async (page = 1) => {
    try {
      setRequestsLoading(true);
      const params = new URLSearchParams({
        page: String(page),
        limit: String(requestLimit || 25),
      });
      if (requestStatus && requestStatus !== "ALL") params.set("status", requestStatus);
      if (requestPaymentMode && requestPaymentMode !== "ALL") params.set("paymentMode", requestPaymentMode);
      if (requestSearch.trim()) params.set("search", requestSearch.trim());
      if (requestFromDate) params.set("fromDate", requestFromDate);
      if (requestToDate) params.set("toDate", requestToDate);

      const res = await apiClient.get(`/credits/my-requests?${params.toString()}`);
      const list = unwrapData(res);
      const total = res?.totalRecords ?? res?.data?.totalRecords ?? (Array.isArray(list) ? list.length : 0);
      const pageNum = res?.page ?? res?.data?.page ?? page;
      const totalP = res?.totalPages ?? res?.data?.totalPages ?? Math.max(1, Math.ceil(total / (Number(requestLimit) || 25)));

      setMyRequests(Array.isArray(list) ? list : []);
      setRequestsMeta({
        totalRecords: total,
        page: pageNum,
        limit: Number(requestLimit) || 25,
        totalPages: totalP,
      });
    } catch {
      setMyRequests([]);
    } finally {
      setRequestsLoading(false);
    }
  }, [requestStatus, requestPaymentMode, requestSearch, requestFromDate, requestToDate, requestLimit]);

  const refreshAll = useCallback(async () => {
    setLoading(true);
    try {
      const [sumRes] = await Promise.all([
        loadSummary(),
        loadHistory(1),
        loadMyRequests(1),
      ]);
      setSummary(sumRes);
      window.dispatchEvent(new Event("wallet-updated"));
    } catch (err) {
      toast.error(err?.message || "Failed to load wallet data");
    } finally {
      setLoading(false);
    }
  }, [loadSummary, loadHistory, loadMyRequests, toast]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  // Debounced search & filter on history
  useEffect(() => {
    const t = setTimeout(() => {
      loadHistory(1);
    }, 300);
    return () => clearTimeout(t);
  }, [historyCreditType, historyPaymentMode, historySearch, historyFromDate, historyToDate, historyLimit, loadHistory]);

  // Debounced search & filter on requests
  useEffect(() => {
    const t = setTimeout(() => {
      loadMyRequests(1);
    }, 300);
    return () => clearTimeout(t);
  }, [requestStatus, requestPaymentMode, requestSearch, requestFromDate, requestToDate, requestLimit, loadMyRequests]);

  const resetHistoryFilters = () => {
    setHistorySearch("");
    setHistoryCreditType("ALL");
    setHistoryPaymentMode("ALL");
    setHistoryFromDate("");
    setHistoryToDate("");
    setHistoryLimit(25);
  };

  const resetRequestFilters = () => {
    setRequestSearch("");
    setRequestStatus("ALL");
    setRequestPaymentMode("ALL");
    setRequestFromDate("");
    setRequestToDate("");
    setRequestLimit(25);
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

  const [showPlanModal, setShowPlanModal] = useState(false);
  const [planModalFilter, setPlanModalFilter] = useState("ALL");
  const [planModalSearch, setPlanModalSearch] = useState("");

  const showPrice = Boolean(
    summary?.showCalculatedPrice ||
    summary?.isUse ||
    (summary?.myCreditPlan?.isActive === true && summary?.myCreditPlan?.isUse === true)
  );

  const calculatedTotalAmount = useMemo(() => {
    const rates = summary?.effectiveRates || {};
    const sum = CREDIT_KEYS.reduce((acc, k) => {
      const u = Number(form[k]) || 0;
      const rate = Number(rates[k]?.costPerUnit) || 1;
      return acc + (u * rate);
    }, 0);
    return Math.round(sum * 100) / 100;
  }, [form, summary?.effectiveRates]);

  useEffect(() => {
    if (showPrice && calculatedTotalAmount > 0) {
      setForm((prev) => ({
        ...prev,
        amount: String(calculatedTotalAmount),
      }));
    }
  }, [showPrice, calculatedTotalAmount]);

  const handleRequestSubmit = async (e) => {
    e.preventDefault();
    if (creditSum <= 0) {
      toast.warning("Please request at least one channel credit greater than 0");
      return;
    }

    try {
      setRequestLoading(true);
      const res = await apiClient.post("/credits/request", {
        ...form,
        amount: Number(form.amount) || calculatedTotalAmount || creditSum,
      });

      toast.success(
        res?.message || res?.data?.message || "Topup request submitted successfully! Awaiting admin approval."
      );
      setRequestModal(false);
      setForm(emptyRequestForm);
      setTab("requests");
      await Promise.all([loadMyRequests(), refreshAll()]);
      window.dispatchEvent(new Event("wallet-updated"));
    } catch (err) {
      toast.error(err?.message || err?.data?.message || "Failed to submit credit request");
    } finally {
      setRequestLoading(false);
    }
  };

  const balances = useMemo(() => {
    return summary?.myWallet || summary?.balances || {};
  }, [summary]);

  const totalCurrentBalance = useMemo(() => {
    return CREDIT_KEYS.reduce((sum, key) => sum + getWalletCredit(balances, key), 0);
  }, [balances]);

  const channelList = useMemo(
    () => CHANNELS_LIST.filter((c) => c.id !== "ALL"),
    []
  );

  const channelStats = useMemo(() => {
    const map = {};
    for (const ch of channelList) {
      const keys = (CHANNEL_CATEGORIES_BY_CHANNEL[ch.id] || []).map((c) =>
        typeof c === "string" ? c : (c?.creditKey || c?.key)
      );
      const total = keys.reduce((s, k) => s + getWalletCredit(balances, k), 0);
      const activeRoutes = keys.filter((k) => getWalletCredit(balances, k) > 0).length;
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

  const activeChannelObj = useMemo(
    () => (activeChannelFilter !== "ALL" ? channelStats[activeChannelFilter] || null : null),
    [activeChannelFilter, channelStats]
  );

  if (loading && !summary) return <PageLoader />;

  return (
    <div className="telecom-module-wrapper">
      <ToastContainer toasts={toasts} onRemove={toast.remove} />

      {/* ── UNIFIED COMMAND CARD HEADER ── */}
      <Card className="adm-card tw:mb-6!">
        <CardHeader className="adm-card-header tw:flex! tw:flex-wrap! tw:justify-between! tw:items-center! tw:gap-4!">
          <div className="tw:flex! tw:items-center! tw:gap-4!">
            <div className="tw:rounded-full! tw:flex! tw:items-center! tw:justify-center! bg-info bg-opacity-20 tw:shrink-0! adm-header-icon-box">
              <FaWallet size={20} className="text-white" />
            </div>
            <div>
              <h4 className="adm-page-title tw:mb-0! text-white">My Credit Wallet</h4>
              <p className="adm-page-subtitle tw:mb-0! text-white-50">
                Real-time channel balances, usage limits, deductions, and topup requests
              </p>
            </div>
          </div>
          <div className="tw:flex! tw:items-center! tw:gap-2! tw:flex-wrap!">
            <Button
              type="button"
              color="light"
              size="sm"
              className="tw:font-semibold! tw:inline-flex! tw:items-center! tw:gap-1.5! tw:px-4! tw:shadow-sm!"
              onClick={refreshAll}
              disabled={loading}
            >
              <FaSyncAlt size={12} className={loading ? "tw:animate-spin" : ""} />
              <span>Refresh</span>
            </Button>
            <Button
              type="button"
              color="primary"
              size="sm"
              className="tw:font-bold! tw:px-4! tw:inline-flex! tw:items-center! tw:gap-1.5! border-0 tw:shadow-sm!"
              style={{
                background: "var(--desk-accent)",
              }}
              onClick={() => setRequestModal(true)}
            >
              <FaPlus size={12} />
              <span>Request Credit Topup</span>
            </Button>
          </div>
        </CardHeader>
      </Card>

      {/* ── Manager Info Notice ── */}
      {isManager && (
        <Alert color="info" className="tw:flex! tw:items-center! tw:gap-2! tw:py-2! tw:mb-4! small">
          <FaIdBadge className="fs-5 text-primary" />
          <div>
            <strong>Manager Account:</strong> You are managing this workspace.
            {parentClientId && (
              <span className="tw:ms-1!">
                Associated Parent Client ID: <code>{parentClientId}</code>
              </span>
            )}
          </div>
        </Alert>
      )}

      {/* ── Active Pricing Plan Banner (Shown ONLY when BOTH isActive AND isShow are true) ── */}
      {summary?.pricingPlan &&
        summary?.myCreditPlan?.isActive === true &&
        summary?.myCreditPlan?.isShow === true && (
          <Card className="border-0 tw:shadow-sm! tw:mb-4! bg-white border-start border-4 border-success">
            <CardBody className="tw:py-2.5! tw:px-4! tw:flex! tw:items-center! tw:justify-between! tw:flex-wrap! tw:gap-2!">
              <div className="tw:flex! tw:items-center! tw:gap-2!">
                <span className="badge bg-success bg-opacity-10 text-success border border-success border-opacity-25 tw:font-bold! tw:px-2! tw:py-1!">
                  ACTIVE PRICING PLAN
                </span>
                <strong className="text-dark small">
                  {summary.pricingPlan.planName}
                </strong>
                {summary.pricingPlan.description && (
                  <span className="text-muted small tw:hidden! tw:min-[768px]:inline!">
                    — {summary.pricingPlan.description}
                  </span>
                )}
              </div>
              <div className="tw:flex! tw:items-center! tw:gap-2!">
                {summary?.myCreditPlan?.isUse === true ? (
                  <span className="badge bg-success bg-opacity-15 text-success border border-success border-opacity-30 small tw:px-2.5! tw:py-1.5! tw:inline-flex! tw:items-center! tw:gap-1!">
                    <FaCheckCircle size={11} /> Custom Rates Applied to Credit Requests
                  </span>
                ) : (
                  <span className="badge bg-secondary bg-opacity-10 text-secondary border small tw:px-2.5! tw:py-1.5!">
                    Standard Rates (Plan Assigned For Reference)
                  </span>
                )}
                <Button
                  color="primary"
                  size="sm"
                  className="tw:font-bold! tw:inline-flex! tw:items-center! tw:gap-1.5! tw:px-4! tw:py-1.5! text-white border-0 tw:shadow-sm!"
                  style={{
                    background: "var(--desk-accent)",
                    borderRadius: "8px",
                    boxShadow: "0 2px 8px rgba(37, 99, 235, 0.3)",
                  }}
                  onClick={() => setShowPlanModal(true)}
                >
                  <FaEye size={12} /> View Plan
                </Button>
              </div>
            </CardBody>
          </Card>
        )}

      {/* ── Categorized Channel Balances (Left List → Elaborated Sub-Categories) ── */}
      <div className="tw:mb-4!">
        <div className="tw:flex! tw:flex-wrap! tw:justify-between! tw:items-center! tw:gap-2! tw:mb-2!">
          <div className="tw:flex! tw:items-center! tw:gap-2!">
            <span className="badge bg-primary bg-opacity-10 text-primary border border-primary border-opacity-25 tw:font-semibold! tw:px-2! tw:py-1!">
              MY BALANCES
            </span>
            <span className="tw:font-bold! text-dark small">
              {channelList.length} Channels · {CREDIT_KEYS.length} Sub-Categories
            </span>
          </div>
          <span
            className="badge tw:rounded-full! tw:font-bold! tw:px-4! tw:py-1.5! tw:shadow-sm! tw:whitespace-nowrap!"
            style={{
              background: "var(--desk-active)",
              color: "var(--desk-ink)",
              fontSize: "12px",
            }}
          >
            Total Combined Credits: {totalCurrentBalance.toLocaleString()} units
          </span>
        </div>

        <Row className="grid-space-4">
          {/* LEFT: All Channels List */}
          <Col xs={12} lg={4} xl={3}>
            <div className="bg-white border tw:rounded-lg! tw:shadow-sm! tw:overflow-hidden! tw:h-full!">
              <div className="tw:px-4! tw:py-2! border-bottom bg-light tw:flex! tw:justify-between! tw:items-center!">
                <span className="tw:font-bold! text-dark tw:uppercase!" style={{ fontSize: "11px", letterSpacing: "0.4px" }}>
                  Channels ({channelList.length})
                </span>
                <span className="badge bg-dark tw:rounded-full!" style={{ fontSize: "10px" }}>
                  {CREDIT_KEYS.length} routes
                </span>
              </div>
              <div className="list-group list-group-flush">
                <button
                  type="button"
                  className={`list-group-item list-group-item-action tw:flex! tw:justify-between! tw:items-center! tw:py-2! tw:px-4! ${
                    activeChannelFilter === "ALL" ? "bg-dark text-white" : "text-dark"
                  }`}
                  style={{
                    borderLeft: activeChannelFilter === "ALL" ? "4px solid #38bdf8" : "4px solid transparent",
                  }}
                  onClick={() => setActiveChannelFilter("ALL")}
                >
                  <div className="tw:min-w-0! tw:text-start!">
                    <div className="tw:font-bold!" style={{ fontSize: "12.5px" }}>
                      All Channels Overview
                    </div>
                    <small
                      className={activeChannelFilter === "ALL" ? "text-white-50" : "text-muted"}
                      style={{ fontSize: "10.5px" }}
                    >
                      {channelList.length} channels · {CREDIT_KEYS.length} categories
                    </small>
                  </div>
                  <span
                    className={`badge tw:rounded-full! tw:font-bold! ${
                      activeChannelFilter === "ALL"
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
                  const isSelected = activeChannelFilter === ch.id;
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
                      onClick={() => setActiveChannelFilter(ch.id)}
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

          {/* RIGHT: Summary Cards OR Elaborated Sub-Categories */}
          <Col xs={12} lg={8} xl={9}>
            <div className="bg-white border tw:rounded-lg! tw:shadow-sm! tw:h-full! tw:overflow-hidden!">
              {activeChannelFilter === "ALL" ? (
                <>
                  <div className="tw:px-4! tw:py-2! border-bottom bg-light tw:flex! tw:flex-wrap! tw:justify-between! tw:items-center! tw:gap-2!">
                    <div>
                      <span className="tw:font-bold! text-dark" style={{ fontSize: "13px" }}>
                        Channel-Wise Balance Summary
                      </span>
                      <span className="text-muted small tw:ms-2!" style={{ fontSize: "11.5px" }}>
                        Click any channel to view its sub-categories
                      </span>
                    </div>
                    <span className="badge bg-primary bg-opacity-10 text-primary border border-primary border-opacity-25 tw:px-2.5! tw:py-1!" style={{ fontSize: "11px" }}>
                      {totalCurrentBalance.toLocaleString()} units ({CREDIT_KEYS.length} routes)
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
                              style={{ borderTop: `3.5px solid ${ch.color}`, cursor: "pointer" }}
                              onClick={() => setActiveChannelFilter(ch.id)}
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
                                  <div className={`tw:font-bold! tw:leading-none! ${stats.total > 0 ? "text-dark" : "text-muted"}`} style={{ fontSize: "20px" }}>
                                    {stats.total.toLocaleString()}
                                  </div>
                                  <small className="text-muted" style={{ fontSize: "10.5px" }}>
                                    units available
                                  </small>
                                </div>
                                <span className="tw:font-semibold!" style={{ fontSize: "11px", color: ch.color }}>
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
                        <div className="tw:font-bold! text-dark tw:flex! tw:items-center! tw:gap-2! tw:flex-wrap!" style={{ fontSize: "15px" }}>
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
                        onClick={() => setActiveChannelFilter("ALL")}
                      >
                        ← All Channels
                      </Button>
                    </div>
                  </div>
                  <div className="tw:p-4!">
                    <Row className="grid-space-3">
                      {activeChannelObj.keys.map((key) => {
                        const meta = CHANNEL_META[key] || { label: key, color: activeChannelObj.color, icon: "•", desc: "" };
                        const val = getWalletCredit(balances, key);
                        const pct =
                          activeChannelObj.total > 0
                            ? Math.round((val / activeChannelObj.total) * 100)
                            : 0;
                        return (
                          <Col key={key} xs={12} md={6}>
                            <div
                              className="tw:rounded-lg! bg-white border tw:p-4! tw:h-full! tw:flex! tw:flex-col! tw:justify-between!"
                              style={{ borderLeft: `4px solid ${meta.color || activeChannelObj.color}` }}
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
                                  <div className={`tw:font-bold! tw:leading-none! ${val > 0 ? "text-dark" : "text-muted"}`} style={{ fontSize: "18px" }}>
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

      {/* ── Main Tabbed Content (History & Requests) ── */}
      <Card className="tw:shadow-sm! border-0">
        <CardHeader
          className="tw:py-2.5! tw:px-4! border-bottom tw:flex! tw:items-center! tw:justify-between! tw:flex-wrap! tw:gap-2!"
        >
          {/* LEFT: Full High-Contrast Tab Buttons with Hover Effects */}
          <div className="tw:flex! tw:items-center! tw:flex-wrap! tw:gap-2!">
            <button
              type="button"
              className={`wallet-tab-btn tw:flex! tw:items-center! tw:gap-2! tw:px-4! tw:py-2! ${
                tab === "history" ? "active-history" : "inactive-tab"
              }`}
              onClick={() => setTab("history")}
            >
              <FaHistory className="tw:me-1!" />
              <span>Transaction History &amp; Deductions</span>
              <span
                className="badge tw:rounded-full! tw:font-bold!"
                style={{
                  backgroundColor: tab === "history" ? "#ffffff" : "rgba(255,255,255,0.22)",
                  color: tab === "history" ? "#1d4ed8" : "#ffffff",
                  fontSize: "11px",
                  padding: "3px 8px",
                  lineHeight: "1",
                }}
              >
                {Number(historyMeta?.totalRecords) || 0}
              </span>
            </button>

            <button
              type="button"
              className={`wallet-tab-btn tw:flex! tw:items-center! tw:gap-2! tw:px-4! tw:py-2! ${
                tab === "requests" ? "active-requests" : "inactive-tab"
              }`}
              onClick={() => setTab("requests")}
            >
              <FaHourglassHalf className="tw:me-1!" />
              <span>My Topup Requests</span>
              <span
                className="badge tw:rounded-full! tw:font-bold!"
                style={{
                  backgroundColor: tab === "requests" ? "#ffffff" : "rgba(255,255,255,0.22)",
                  color: tab === "requests" ? "#0f766e" : "#ffffff",
                  fontSize: "11px",
                  padding: "3px 8px",
                  lineHeight: "1",
                }}
              >
                {Number(requestsMeta?.totalRecords) || 0}
              </span>
            </button>
          </div>

          {/* RIGHT: Quick Action & Refresh Controls */}
          <div className="tw:flex! tw:items-center! tw:gap-2! tw:ms-auto!">
            <Button
              color="light"
              size="sm"
              className="tw:flex! tw:items-center! tw:gap-1.5! tw:px-2.5! tw:py-1.5! text-white tw:font-semibold! border-0"
              style={{ background: "rgba(255, 255, 255, 0.12)" }}
              onClick={refreshAll}
              disabled={loading || historyLoading || requestsLoading}
              title="Refresh wallet balances and transactions"
            >
              <FaSyncAlt size={11} className={loading || historyLoading || requestsLoading ? "tw:motion-safe:animate-spin" : ""} />
              <span className="tw:hidden! tw:min-[576px]:inline!">Refresh</span>
            </Button>

            <Button
              color="success"
              size="sm"
              className="tw:font-bold! tw:shadow-sm! tw:px-4! tw:py-1.5! tw:flex! tw:items-center! tw:gap-1.5! border-0 text-white"
              style={{ background: "#10b981" }}
              onClick={() => setRequestModal(true)}
            >
              <FaPlus size={11} />
              <span>Request Topup</span>
            </Button>
          </div>
        </CardHeader>

        <CardBody className="tw:p-4!">

          {/* ──── TAB 1: HISTORY & DEDUCTIONS ──── */}
          {tab === "history" && (
            <>
              {/* Filter Toolbar for History */}
              <div className="tw:p-2.5! tw:mb-4! bg-light tw:rounded-md! border">
                <Row className="grid-space-2 tw:items-end!">
                  <Col xs={12} md={4} lg={3}>
                    <span className="filter-input-label">Search Query</span>
                    <InputGroup size="sm">
                      <Input
                        placeholder="Reference, remarks, invoice..."
                        value={historySearch}
                        onChange={(e) => setHistorySearch(e.target.value)}
                      />
                      {historySearch && (
                        <Button color="secondary" outline onClick={() => setHistorySearch("")}>
                          <XGlyph size="1em" aria-label="Clear" role="img" />
                        </Button>
                      )}
                    </InputGroup>
                  </Col>

                  <Col xs={6} md={4} lg={2}>
                    <span className="filter-input-label">Credit Type</span>
                    <Input
                      type="select"
                      size="sm"
                      value={historyCreditType}
                      onChange={(e) => setHistoryCreditType(e.target.value)}
                    >
                      <option value="ALL">All Types</option>
                      <option value="topup">Topup (Added)</option>
                      <option value="deduct">Deduct (Debited)</option>
                      <option value="refund">Refund</option>
                      <option value="usage">Campaign Usage</option>
                    </Input>
                  </Col>

                  <Col xs={6} md={4} lg={2}>
                    <span className="filter-input-label">Payment Mode</span>
                    <Input
                      type="select"
                      size="sm"
                      value={historyPaymentMode}
                      onChange={(e) => setHistoryPaymentMode(e.target.value)}
                    >
                      <option value="ALL">All Modes</option>
                      {PAYMENT_MODES.map((m) => (
                        <option key={m} value={m}>{m.toUpperCase()}</option>
                      ))}
                    </Input>
                  </Col>

                  <Col xs={6} md={3} lg={2}>
                    <span className="filter-input-label">From Date</span>
                    <Input
                      type="date"
                      size="sm"
                      value={historyFromDate}
                      onChange={(e) => setHistoryFromDate(e.target.value)}
                    />
                  </Col>

                  <Col xs={6} md={3} lg={2}>
                    <span className="filter-input-label">To Date</span>
                    <Input
                      type="date"
                      size="sm"
                      value={historyToDate}
                      onChange={(e) => setHistoryToDate(e.target.value)}
                    />
                  </Col>

                  <Col xs={12} md={6} lg={1} className="tw:flex! tw:items-center! tw:gap-1!">
                    <Button
                      color="secondary"
                      size="sm"
                      outline
                      className="tw:w-full! tw:flex! tw:items-center! tw:justify-center! tw:gap-1!"
                      onClick={resetHistoryFilters}
                      title="Reset all filters"
                    >
                      <FaUndo size={10} />
                      <span>Reset</span>
                    </Button>
                  </Col>
                </Row>
              </div>

              {/* Transactions Table */}
              <div className="table-responsive">
                <Table hover bordered size="sm" className="tw:align-middle! small tw:mb-2!">
                  <thead className="table-light tw:whitespace-nowrap!">
                    <tr>
                      <th>Date &amp; Time</th>
                      <th>Type</th>
                      <th>Credits Delta</th>
                      <th className="tw:text-end!">Units</th>
                      <th className="tw:text-end!">Amount (₹)</th>
                      <th>Payment Mode</th>
                      <th>Reference / Remarks</th>
                      <th>Processed By</th>
                    </tr>
                  </thead>
                  <tbody>
                    {historyLoading ? (
                      <tr>
                        <td colSpan={8} className="tw:text-center! tw:py-6!">
                          <Spinner size="sm" color="primary" className="tw:me-2!" />
                          <span className="text-muted">Filtering transactions from server...</span>
                        </td>
                      </tr>
                    ) : history.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="tw:text-center! text-muted tw:py-6!">
                          No transactions or deductions found matching the selected criteria.
                        </td>
                      </tr>
                    ) : (
                      history.map((row) => {
                        const isPlus = ["topup", "refund", "bonus"].includes(row.creditType);
                        return (
                          <tr key={row._id}>
                            <td className="tw:whitespace-nowrap!">
                              {row.createdAt ? new Date(row.createdAt).toLocaleString() : "—"}
                            </td>
                            <td>
                              {row.creditType === "topup" && (
                                <Badge color="success" pill>
                                  <FaArrowUp className="tw:me-1!" /> Topup
                                </Badge>
                              )}
                              {row.creditType === "deduct" && (
                                <Badge color="danger" pill>
                                  <FaArrowDown className="tw:me-1!" /> Deduct
                                </Badge>
                              )}
                              {row.creditType === "refund" && (
                                <Badge color="info" pill>Refund</Badge>
                              )}
                              {row.creditType === "usage" && (
                                <Badge color="warning" pill>Usage</Badge>
                              )}
                              {!["topup", "deduct", "refund", "usage"].includes(row.creditType) && (
                                <Badge color="secondary" pill>{row.creditType}</Badge>
                              )}
                            </td>
                            <td>
                              <div className="tw:flex! tw:flex-wrap! tw:gap-1!">
                                {CREDIT_KEYS.map((k) => {
                                  const val = row[k] || row.creditsDelta?.[k];
                                  if (!val) return null;
                                  return (
                                    <Badge
                                      key={k}
                                      color="light"
                                      className="border text-dark"
                                      style={{ fontSize: "11px" }}
                                    >
                                      {CHANNEL_META[k].label}: {isPlus ? "+" : "-"}{Math.abs(val).toLocaleString()}
                                    </Badge>
                                  );
                                })}
                              </div>
                            </td>
                            <td className="tw:text-end! tw:font-bold!">
                              <span className={isPlus ? "text-success" : "text-danger"}>
                                {isPlus ? "+" : "-"}{(row.units || 0).toLocaleString()}
                              </span>
                            </td>
                            <td className="tw:text-end! tw:font-semibold!">
                              {row.amount ? `₹${Number(row.amount).toLocaleString()}` : "—"}
                            </td>
                            <td className="tw:uppercase!">{row.paymentMode || "—"}</td>
                            <td>
                              <div className="tw:truncate!" style={{ maxWidth: 220 }} title={row.description || row.remarks || row.paymentReference}>
                                {row.paymentReference && <span className="tw:font-semibold! tw:me-1!">[{row.paymentReference}]</span>}
                                {row.remarks || row.description || "—"}
                              </div>
                            </td>
                            <td className="text-muted">
                              {row.actor?.name || row.admin?.name || row.actor?.email || "System"}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </Table>
              </div>

              {/* Bottom Pagination Bar for History */}
              <div className="tw:flex! tw:flex-wrap! tw:justify-between! tw:items-center! tw:gap-2! tw:pt-2! border-top">
                <div className="tw:flex! tw:items-center! tw:gap-2!">
                  <span className="small text-muted">Rows per page:</span>
                  <Input
                    type="select"
                    size="sm"
                    style={{ width: "75px" }}
                    value={historyLimit}
                    onChange={(e) => setHistoryLimit(Number(e.target.value) || 25)}
                  >
                    <option value={10}>10</option>
                    <option value={25}>25</option>
                    <option value={50}>50</option>
                    <option value={100}>100</option>
                  </Input>
                  <span className="small text-muted tw:ms-2!">
                    Showing {history.length > 0 ? ((historyMeta.page - 1) * historyMeta.limit) + 1 : 0} to{" "}
                    {Math.min(historyMeta.page * historyMeta.limit, historyMeta.totalRecords)} of {historyMeta.totalRecords} records
                  </span>
                </div>

                <div className="tw:flex! tw:items-center! tw:gap-1!">
                  <Button
                    color="light"
                    size="sm"
                    className="border"
                    onClick={() => loadHistory(1)}
                    disabled={historyMeta.page <= 1 || historyLoading}
                  >
                    « First
                  </Button>
                  <Button
                    color="light"
                    size="sm"
                    className="border"
                    onClick={() => loadHistory(historyMeta.page - 1)}
                    disabled={historyMeta.page <= 1 || historyLoading}
                  >
                    ‹ Prev
                  </Button>
                  <span className="tw:px-2! small tw:font-semibold! text-dark">
                    Page {historyMeta.page} of {historyMeta.totalPages || 1}
                  </span>
                  <Button
                    color="light"
                    size="sm"
                    className="border"
                    onClick={() => loadHistory(historyMeta.page + 1)}
                    disabled={historyMeta.page >= historyMeta.totalPages || historyLoading}
                  >
                    Next ›
                  </Button>
                  <Button
                    color="light"
                    size="sm"
                    className="border"
                    onClick={() => loadHistory(historyMeta.totalPages)}
                    disabled={historyMeta.page >= historyMeta.totalPages || historyLoading}
                  >
                    Last »
                  </Button>
                </div>
              </div>
            </>
          )}

          {/* ──── TAB 2: MY TOPUP REQUESTS ──── */}
          {tab === "requests" && (
            <>
              {/* Filter Toolbar for Requests */}
              <div className="tw:p-2.5! tw:mb-4! bg-light tw:rounded-md! border">
                <Row className="grid-space-2 tw:items-end!">
                  <Col xs={12} md={4} lg={3}>
                    <span className="filter-input-label">Search Query</span>
                    <InputGroup size="sm">
                      <Input
                        placeholder="Reference, remarks, note, UTR..."
                        value={requestSearch}
                        onChange={(e) => setRequestSearch(e.target.value)}
                      />
                      {requestSearch && (
                        <Button color="secondary" outline onClick={() => setRequestSearch("")}>
                          <XGlyph size="1em" aria-label="Clear" role="img" />
                        </Button>
                      )}
                    </InputGroup>
                  </Col>

                  <Col xs={6} md={4} lg={2}>
                    <span className="filter-input-label">Status</span>
                    <Input
                      type="select"
                      size="sm"
                      value={requestStatus}
                      onChange={(e) => setRequestStatus(e.target.value)}
                    >
                      <option value="ALL">All Statuses</option>
                      <option value="PENDING">Pending Approval</option>
                      <option value="APPROVED">Approved &amp; Credited</option>
                      <option value="REJECTED">Rejected</option>
                    </Input>
                  </Col>

                  <Col xs={6} md={4} lg={2}>
                    <span className="filter-input-label">Payment Mode</span>
                    <Input
                      type="select"
                      size="sm"
                      value={requestPaymentMode}
                      onChange={(e) => setRequestPaymentMode(e.target.value)}
                    >
                      <option value="ALL">All Modes</option>
                      {PAYMENT_MODES.map((m) => (
                        <option key={m} value={m}>{m.toUpperCase()}</option>
                      ))}
                    </Input>
                  </Col>

                  <Col xs={6} md={3} lg={2}>
                    <span className="filter-input-label">From Date</span>
                    <Input
                      type="date"
                      size="sm"
                      value={requestFromDate}
                      onChange={(e) => setRequestFromDate(e.target.value)}
                    />
                  </Col>

                  <Col xs={6} md={3} lg={2}>
                    <span className="filter-input-label">To Date</span>
                    <Input
                      type="date"
                      size="sm"
                      value={requestToDate}
                      onChange={(e) => setRequestToDate(e.target.value)}
                    />
                  </Col>

                  <Col xs={12} md={6} lg={1} className="tw:flex! tw:items-center! tw:gap-1!">
                    <Button
                      color="secondary"
                      size="sm"
                      outline
                      className="tw:w-full! tw:flex! tw:items-center! tw:justify-center! tw:gap-1!"
                      onClick={resetRequestFilters}
                      title="Reset all filters"
                    >
                      <FaUndo size={10} />
                      <span>Reset</span>
                    </Button>
                  </Col>
                </Row>
              </div>

              {/* Topup Requests Table */}
              <div className="table-responsive">
                <Table hover bordered size="sm" className="tw:align-middle! small tw:mb-2!">
                  <thead className="table-light tw:whitespace-nowrap!">
                    <tr>
                      <th>Request Date</th>
                      <th>Credits Requested</th>
                      <th className="tw:text-end!">Total Units</th>
                      <th className="tw:text-end!">Amount (₹)</th>
                      <th>Payment Mode</th>
                      <th>Reference / UTR</th>
                      <th>Status</th>
                      <th>Admin Note</th>
                    </tr>
                  </thead>
                  <tbody>
                    {requestsLoading ? (
                      <tr>
                        <td colSpan={8} className="tw:text-center! tw:py-6!">
                          <Spinner size="sm" color="primary" className="tw:me-2!" />
                          <span className="text-muted">Filtering requests from server...</span>
                        </td>
                      </tr>
                    ) : myRequests.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="tw:text-center! text-muted tw:py-6!">
                          No credit topup requests found matching the selected criteria.
                        </td>
                      </tr>
                    ) : (
                      myRequests.map((req) => (
                        <tr key={req._id}>
                          <td className="tw:whitespace-nowrap!">
                            {req.createdAt ? new Date(req.createdAt).toLocaleString() : "—"}
                          </td>
                          <td>
                            <div className="tw:flex! tw:flex-wrap! tw:gap-1!">
                              {CREDIT_KEYS.map((k) => {
                                const val = req[k] || req.creditsDelta?.[k];
                                if (!val) return null;
                                return (
                                  <Badge key={k} color="light" className="border text-dark">
                                    {CHANNEL_META[k].label}: +{val.toLocaleString()}
                                  </Badge>
                                );
                              })}
                            </div>
                          </td>
                          <td className="tw:text-end! tw:font-bold!">{req.units?.toLocaleString()}</td>
                          <td className="tw:text-end! tw:font-semibold!">₹{Number(req.amount || 0).toLocaleString()}</td>
                          <td className="tw:uppercase!">{req.paymentMode}</td>
                          <td>{req.paymentReference || "—"}</td>
                          <td>
                            {req.status === "PENDING" && (
                              <Badge color="warning" pill className="tw:inline-flex! tw:items-center! tw:gap-1!">
                                <FaHourglassHalf /> Pending Approval
                              </Badge>
                            )}
                            {req.status === "APPROVED" && (
                              <Badge color="success" pill className="tw:inline-flex! tw:items-center! tw:gap-1!">
                                <FaCheckCircle /> Approved &amp; Credited
                              </Badge>
                            )}
                            {req.status === "REJECTED" && (
                              <Badge color="danger" pill className="tw:inline-flex! tw:items-center! tw:gap-1!">
                                <FaTimesCircle /> Rejected
                              </Badge>
                            )}
                          </td>
                          <td>
                            {req.rejectionReason ? (
                              <span className="text-danger">{req.rejectionReason}</span>
                            ) : req.approvedBy ? (
                              <span className="text-success small">Approved by {req.approvedBy.name}</span>
                            ) : (
                              <span className="text-muted">—</span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </Table>
              </div>

              {/* Bottom Pagination Bar for Requests */}
              <div className="tw:flex! tw:flex-wrap! tw:justify-between! tw:items-center! tw:gap-2! tw:pt-2! border-top">
                <div className="tw:flex! tw:items-center! tw:gap-2!">
                  <span className="small text-muted">Rows per page:</span>
                  <Input
                    type="select"
                    size="sm"
                    style={{ width: "75px" }}
                    value={requestLimit}
                    onChange={(e) => setRequestLimit(Number(e.target.value) || 25)}
                  >
                    <option value={10}>10</option>
                    <option value={25}>25</option>
                    <option value={50}>50</option>
                    <option value={100}>100</option>
                  </Input>
                  <span className="small text-muted tw:ms-2!">
                    Showing {myRequests.length > 0 ? ((requestsMeta.page - 1) * requestsMeta.limit) + 1 : 0} to{" "}
                    {Math.min(requestsMeta.page * requestsMeta.limit, requestsMeta.totalRecords)} of {requestsMeta.totalRecords} requests
                  </span>
                </div>

                <div className="tw:flex! tw:items-center! tw:gap-1!">
                  <Button
                    color="light"
                    size="sm"
                    className="border"
                    onClick={() => loadMyRequests(1)}
                    disabled={requestsMeta.page <= 1 || requestsLoading}
                  >
                    « First
                  </Button>
                  <Button
                    color="light"
                    size="sm"
                    className="border"
                    onClick={() => loadMyRequests(requestsMeta.page - 1)}
                    disabled={requestsMeta.page <= 1 || requestsLoading}
                  >
                    ‹ Prev
                  </Button>
                  <span className="tw:px-2! small tw:font-semibold! text-dark">
                    Page {requestsMeta.page} of {requestsMeta.totalPages || 1}
                  </span>
                  <Button
                    color="light"
                    size="sm"
                    className="border"
                    onClick={() => loadMyRequests(requestsMeta.page + 1)}
                    disabled={requestsMeta.page >= requestsMeta.totalPages || requestsLoading}
                  >
                    Next ›
                  </Button>
                  <Button
                    color="light"
                    size="sm"
                    className="border"
                    onClick={() => loadMyRequests(requestsMeta.totalPages)}
                    disabled={requestsMeta.page >= requestsMeta.totalPages || requestsLoading}
                  >
                    Last »
                  </Button>
                </div>
              </div>
            </>
          )}
        </CardBody>
      </Card>

      {/* ── Request Credit Topup Modal ── */}
      <Modal isOpen={requestModal} toggle={() => setRequestModal(false)} size="xl" centered backdrop="static">
        <Form onSubmit={handleRequestSubmit}>
          <ModalHeader toggle={() => setRequestModal(false)} className="tw:py-2.5! tw:px-4!">
            <div className="tw:flex! tw:items-center! tw:gap-2! text-white tw:font-bold!">
              <FaPaperPlane /> Request Credit Topup
            </div>
          </ModalHeader>
          <ModalBody className="tw:p-3!">
            <p className="text-muted small tw:mb-2!">
              Select the channels and credit units you need, enter payment reference details, and submit for instant admin verification.
            </p>

            <div className="tw:flex! tw:flex-wrap! tw:items-center! tw:justify-between! tw:gap-2! tw:mb-2!">
              <div className="tw:flex! tw:flex-wrap! tw:gap-1!">
                <Button
                  type="button"
                  size="sm"
                  color={requestModalChannel === "ALL" ? "dark" : "light"}
                  className="tw:py-0! tw:px-2! tw:font-semibold!"
                  onClick={() => setRequestModalChannel("ALL")}
                >
                  All Channels ({CREDIT_KEYS.length})
                </Button>
                {CHANNELS_LIST.filter((c) => c.id !== "ALL").map((c) => {
                  const count = (CHANNEL_CATEGORIES_BY_CHANNEL[c.id] || []).length;
                  return (
                    <Button
                      key={c.id}
                      type="button"
                      size="sm"
                      color={requestModalChannel === c.id ? "primary" : "light"}
                      className="tw:py-0! tw:px-2! tw:font-semibold!"
                      onClick={() => setRequestModalChannel(c.id)}
                    >
                      {c.icon} {c.name || c.label} ({count})
                    </Button>
                  );
                })}
              </div>
              <span className="text-muted small">Click +1k / +5k presets to increment</span>
            </div>

            <Row className="grid-space-2 tw:mb-2.5!">
              {(requestModalChannel === "ALL"
                ? CREDIT_KEYS
                : (CHANNEL_CATEGORIES_BY_CHANNEL[requestModalChannel] || []).map((c) => typeof c === "string" ? c : (c?.creditKey || c?.key))
              ).map((key) => {
                const meta = CHANNEL_META[key] || { label: key, color: "#333", icon: "•", desc: "" };
                const rateInfo = summary?.effectiveRates?.[key] || { costPerUnit: 1, isCustom: false };
                const rate = Number(rateInfo.costPerUnit) || 1;
                const units = Number(form[key]) || 0;
                const lineAmount = units * rate;

                return (
                  <Col key={key} xs={6} sm={6} md={3}>
                    <div className="border tw:rounded-lg! tw:p-2! bg-light tw:h-full! tw:flex! tw:flex-col! tw:justify-between!">
                      <div className="tw:flex! tw:justify-between! tw:items-center! tw:mb-1!">
                        <Label className="small tw:font-semibold! tw:mb-0! tw:truncate! tw:max-w-full!" style={{ color: meta.color }} title={meta.desc || meta.label}>
                          {meta.icon} {meta.label}
                        </Label>
                        <ButtonGroup size="sm">
                          <Button
                            type="button"
                            color="light"
                            size="sm"
                            className="tw:py-0! tw:px-1! border small"
                            onClick={() => addPreset(key, 1000)}
                          >
                            +1k
                          </Button>
                          <Button
                            type="button"
                            color="light"
                            size="sm"
                            className="tw:py-0! tw:px-1! border small"
                            onClick={() => addPreset(key, 5000)}
                          >
                            +5k
                          </Button>
                        </ButtonGroup>
                      </div>
                      <div className="tw:flex! tw:items-center! tw:justify-between! tw:mb-1!" style={{ fontSize: "10.5px" }}>
                        {showPrice ? (
                          <>
                            <span className="text-muted">
                              Rate: <strong className="text-dark">₹{rate.toFixed(2)}</strong>
                            </span>
                            {rateInfo.isCustom && (
                              <span className="badge bg-success bg-opacity-10 text-success border border-success border-opacity-25" style={{ fontSize: "9px" }}>
                                Plan
                              </span>
                            )}
                            {units > 0 && (
                              <span className="text-success tw:font-bold!">
                                ₹{lineAmount.toLocaleString()}
                              </span>
                            )}
                          </>
                        ) : (
                          <span className="text-muted" style={{ fontSize: "10px" }}>
                            {meta.shortName || meta.category || "Route"}
                          </span>
                        )}
                      </div>
                      <Input
                        type="number"
                        min="0"
                        size="sm"
                        className="tw:font-semibold!"
                        value={form[key]}
                        onChange={(e) => setField(key, e.target.value)}
                        placeholder="0"
                      />
                    </div>
                  </Col>
                );
              })}

              {/* Live Summary Card */}
              <Col xs={6} sm={6} md={3}>
                <div className="border border-primary border-opacity-25 tw:rounded-lg! tw:p-2! bg-primary bg-opacity-10 tw:h-full! tw:flex! tw:flex-col! tw:justify-center! tw:items-center! tw:text-center!">
                  <span className="small text-primary tw:font-bold! tw:uppercase!">
                    Total Requested
                  </span>
                  <span className="fs-5 tw:font-bold! text-primary tw:my-0! tw:leading-none!">
                    {creditSum.toLocaleString()} <span className="small fs-6 tw:font-normal!">units</span>
                  </span>
                  {showPrice ? (
                    <div className="border-top border-primary border-opacity-25 tw:w-full! tw:mt-2! tw:pt-1! tw:text-center!">
                      <span className="small text-secondary tw:font-semibold!">Calculated Cost:</span>
                      <div className="fs-5 tw:font-bold! text-success tw:leading-none! tw:mt-0.5!">
                        ₹{calculatedTotalAmount.toLocaleString()}
                      </div>
                      {summary?.isCustomPlanApplied && (
                        <span className="badge bg-success bg-opacity-25 text-success small tw:mt-1!">
                          Active Plan Rates Applied
                        </span>
                      )}
                    </div>
                  ) : (
                    <div className="border-top border-primary border-opacity-25 tw:w-full! tw:mt-2! tw:pt-1! tw:text-center!">
                      <span className="small text-muted">
                        Enter payment details below
                      </span>
                    </div>
                  )}
                </div>
              </Col>
            </Row>

            <Row className="grid-space-2">
              <Col xs={12} sm={6} md={3}>
                <FormGroup className="tw:mb-0!">
                  <Label className="small tw:font-semibold! tw:mb-1!">Amount Paid (₹)</Label>
                  <Input
                    type="number"
                    min="0"
                    size="sm"
                    value={form.amount}
                    onChange={(e) => setField("amount", e.target.value)}
                    placeholder={showPrice && calculatedTotalAmount > 0 ? `₹${calculatedTotalAmount}` : "e.g. 5000"}
                    required
                  />
                </FormGroup>
              </Col>
              <Col xs={12} sm={6} md={3}>
                <FormGroup className="tw:mb-0!">
                  <Label className="small tw:font-semibold! tw:mb-1!">Payment Mode</Label>
                  <Input
                    type="select"
                    size="sm"
                    value={form.paymentMode}
                    onChange={(e) => setField("paymentMode", e.target.value)}
                  >
                    {PAYMENT_MODES.map((m) => (
                      <option key={m} value={m}>
                        {m.replace("_", " ").toUpperCase()}
                      </option>
                    ))}
                  </Input>
                </FormGroup>
              </Col>
              <Col xs={12} sm={6} md={3}>
                <FormGroup className="tw:mb-0!">
                  <Label className="small tw:font-semibold! tw:mb-1!">UTR / Transaction Ref</Label>
                  <Input
                    size="sm"
                    value={form.paymentReference}
                    onChange={(e) => setField("paymentReference", e.target.value)}
                    placeholder="e.g. 12-digit UTR / Txn Ref No."
                    required
                  />
                </FormGroup>
              </Col>
              <Col xs={12} sm={6} md={3}>
                <FormGroup className="tw:mb-0!">
                  <Label className="small tw:font-semibold! tw:mb-1!">Remarks / Note</Label>
                  <Input
                    size="sm"
                    value={form.remarks}
                    onChange={(e) => setField("remarks", e.target.value)}
                    placeholder="e.g. Monthly topup or quota notes"
                  />
                </FormGroup>
              </Col>
            </Row>
          </ModalBody>
          <ModalFooter className="tw:py-2! tw:px-4!">
            <Button color="light" size="sm" onClick={() => setRequestModal(false)} disabled={requestLoading}>
              Cancel
            </Button>
            <Button color="primary" size="sm" type="submit" disabled={requestLoading || creditSum <= 0} className="tw:px-4! tw:font-semibold!">
              {requestLoading ? <Spinner size="sm" className="tw:me-1!" /> : <FaPaperPlane className="tw:me-1!" />}
              Submit Request
            </Button>
          </ModalFooter>
        </Form>
      </Modal>

      {/* ── Active Pricing Plan Details Modal ── */}
      <Modal isOpen={showPlanModal} toggle={() => setShowPlanModal(false)} size="lg" centered>
        <ModalHeader toggle={() => setShowPlanModal(false)} className="tw:py-2.5! tw:px-4! bg-light border-bottom">
          <div className="tw:flex! tw:items-center! tw:gap-2! text-dark tw:font-bold!">
            <FaReceipt className="text-primary" /> Pricing Plan Details: {summary?.pricingPlan?.planName}
          </div>
        </ModalHeader>
        <ModalBody className="tw:p-4!">
          {summary?.pricingPlan && (
            <>
              {/* Plan Metadata Overview */}
              <div className="tw:p-4! tw:rounded-lg! bg-light border tw:mb-4!">
                <Row className="grid-space-2 small">
                  <Col sm={4}>
                    <div className="text-muted">Plan Name:</div>
                    <div className="tw:font-bold! text-dark fs-6">{summary.pricingPlan.planName}</div>
                  </Col>
                  <Col sm={4}>
                    <div className="text-muted">Channel Scope:</div>
                    <span className="badge bg-primary bg-opacity-10 text-primary border border-primary border-opacity-25 tw:mt-0.5!">
                      {summary.pricingPlan.channel === "ALL" ? `All Channels (${CREDIT_KEYS.length} Routes)` : summary.pricingPlan.channel}
                    </span>
                  </Col>
                  <Col sm={4}>
                    <div className="text-muted">Billing Currency:</div>
                    <div className="tw:font-semibold! text-dark">{summary.pricingPlan.currency || "INR (₹)"}</div>
                  </Col>
                  {summary.pricingPlan.description && (
                    <Col xs={12} className="tw:mt-1! tw:pt-1! border-top">
                      <span className="text-muted">Description: </span>
                      <span className="text-dark">{summary.pricingPlan.description}</span>
                    </Col>
                  )}
                </Row>
              </div>

              {/* Filter bar */}
              <div className="tw:flex! tw:flex-wrap! tw:items-center! tw:justify-between! tw:gap-2! tw:mb-2!">
                <div className="tw:flex! tw:flex-wrap! tw:gap-1!">
                  <Button
                    size="sm"
                    color={planModalFilter === "ALL" ? "dark" : "light"}
                    className="tw:py-0! tw:px-2! tw:font-semibold!"
                    onClick={() => setPlanModalFilter("ALL")}
                  >
                    All Channels
                  </Button>
                  {CHANNELS_LIST.filter((c) => c.id !== "ALL").map((c) => (
                    <Button
                      key={c.id}
                      size="sm"
                      color={planModalFilter === c.id ? "primary" : "light"}
                      className="tw:py-0! tw:px-2! tw:font-semibold!"
                      onClick={() => setPlanModalFilter(c.id)}
                    >
                      {c.icon} {c.name || c.label}
                    </Button>
                  ))}
                </div>
                <div style={{ maxWidth: 220 }} className="tw:w-full!">
                  <Input
                    size="sm"
                    type="text"
                    placeholder="Search route or code..."
                    value={planModalSearch}
                    onChange={(e) => setPlanModalSearch(e.target.value)}
                  />
                </div>
              </div>

              {/* Rates Table */}
              <div className="table-responsive border tw:rounded-lg!" style={{ maxHeight: 380, overflowY: "auto" }}>
                <Table hover size="sm" className="tw:mb-0! tw:align-middle!">
                  <thead className="table-light small tw:uppercase! sticky-top">
                    <tr>
                      <th className="tw:py-2! tw:px-4!">Channel / Route</th>
                      <th className="tw:py-2! tw:px-2!">Category Code</th>
                      <th className="tw:py-2! tw:px-2! tw:text-end!">Plan Unit Rate (₹)</th>
                      <th className="tw:py-2! tw:px-2! tw:text-end!">Status</th>
                    </tr>
                  </thead>
                  <tbody className="small">
                    {(() => {
                      const ratesList = Array.isArray(summary.pricingPlan.rates) && summary.pricingPlan.rates.length > 0
                        ? summary.pricingPlan.rates
                        : Object.values(summary.effectiveRates || {}).filter(r => r.isCustom);

                      const displayList = ratesList.length > 0
                        ? ratesList
                        : Object.values(summary.effectiveRates || {});

                      const filtered = displayList.filter((r) => {
                        const channelMatch = planModalFilter === "ALL" || (r.channel || "").toUpperCase() === planModalFilter.toUpperCase();
                        const searchLower = planModalSearch.trim().toLowerCase();
                        const searchMatch = !searchLower ||
                          (r.creditKey || "").toLowerCase().includes(searchLower) ||
                          (r.code || "").toLowerCase().includes(searchLower) ||
                          (r.category || "").toLowerCase().includes(searchLower) ||
                          (r.channel || "").toLowerCase().includes(searchLower);
                        return channelMatch && searchMatch;
                      });

                      if (!filtered.length) {
                        return (
                          <tr>
                            <td colSpan="4" className="tw:text-center! text-muted tw:py-4!">
                              No route rates found matching current filter
                            </td>
                          </tr>
                        );
                      }

                      return filtered.map((r, idx) => {
                        const meta = CHANNEL_META[r.creditKey] || { label: r.category || r.creditKey, icon: "•", color: "#333" };
                        const cost = Number(r.costPerUnit) || 1;
                        return (
                          <tr key={r.creditKey || idx}>
                            <td className="tw:py-2! tw:px-4!">
                              <span className="tw:font-semibold! tw:me-1!" style={{ color: meta.color }}>
                                {meta.icon} {r.channel}
                              </span>
                              <span className="text-muted">— {meta.label || r.category}</span>
                            </td>
                            <td className="tw:py-2! tw:px-2! tw:font-mono! text-secondary">
                              <code>{r.code || r.creditKey}</code>
                            </td>
                            <td className="tw:py-2! tw:px-2! tw:text-end! tw:font-bold! text-success">
                              ₹{cost.toFixed(4)}
                            </td>
                            <td className="tw:py-2! tw:px-2! tw:text-end!">
                              <span className="badge bg-success bg-opacity-10 text-success border border-success border-opacity-25">
                                Active Rate
                              </span>
                            </td>
                          </tr>
                        );
                      });
                    })()}
                  </tbody>
                </Table>
              </div>
            </>
          )}
        </ModalBody>
        <ModalFooter className="tw:py-2! tw:px-4! bg-light border-top">
          <Button color="secondary" size="sm" onClick={() => setShowPlanModal(false)}>
            Close
          </Button>
        </ModalFooter>
      </Modal>
    </div>
  );
};

export default MyCreditWallet;
