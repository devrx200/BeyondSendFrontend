import React, { useEffect, useState, useMemo } from "react";
import { Row, Col } from "@/components/ui/grid";
import { Card, CardBody } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageLoader } from "@/components";
import {
  Users as FaUsers,
  Handshake as FaHandshake,
  Building as FaBuilding,
  Megaphone as FaBullhorn,
  Menu as FaBars,
  Download as FaDownload,
  ListChecks as FaListAlt,
  Tags as FaTags,
  Contact as FaAddressBook,
  FolderOpen as FaFolderOpen,
  Bolt as FaBolt,
  ArrowRight as FaArrowRight,
  ArrowUp as FaArrowUp,
  RefreshCw as FaSyncAlt,
  CircleCheck as FaCheckCircle,
  Signal as FaSignal,
  MessageCircleMore as FaCommentDots,
  Mail as FaEnvelope,
  PhoneCall as FaPhoneAlt,
  ShieldCheck as FaShieldAlt,
  Server as FaServer,
  Send as FaPaperPlane,
  Database as FaDatabase
} from "lucide-react";
import {
  WhatsappMark as FaWhatsapp
} from "@/components/common/BrandMarks";
import { useNavigate } from "react-router-dom";
import apiClient from "@apiService";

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

  // Real-time state
  const [timeframe, setTimeframe] = useState("7d");
  const [activeChannel, setActiveChannel] = useState("all");
  const [refreshing, setRefreshing] = useState(false);
  const [hoveredPoint, setHoveredPoint] = useState(null);

  const [statsData, setStatsData] = useState(null);
  const [loading, setLoading] = useState(true);

  /* ---------- FETCH ROLE-SCOPED REAL TELECOM METRICS ---------- */
  const fetchStats = async () => {
    try {
      setRefreshing(true);
      const response = await apiClient.get("/dashboard/report", {
        params: { timeframe, channel: activeChannel }
      });
      setStatsData(response?.data?.data || response?.data || null);
    } catch (error) {
      console.error("Failed to fetch dashboard report", error);
      setStatsData(null);
    } finally {
      setLoading(false);
      setTimeout(() => setRefreshing(false), 500);
    }
  };

  useEffect(() => {
    fetchStats();
  }, [timeframe, activeChannel]);

  /* ---------- TELECOM METRICS CARDS WITH SPARKLINE DATA ---------- */
  const usersData = statsData?.users || {};
  const dispatchData = statsData?.dispatch || {};
  const formatDispatch = (value) => {
    const number = Number(value) || 0;
    if (number >= 1000000) return `${(number / 1000000).toFixed(2)}M`;
    if (number >= 1000) return `${(number / 1000).toFixed(1)}K`;
    return number.toLocaleString();
  };
  const stats = [
    {
      title: "Visible Accounts",
      icon: FaUsers,
      value: (usersData.total || 0).toLocaleString(),
      change: `${usersData.active || 0} active`,
      subtitle: "Within your login scope",
    },
    {
      title: "Total Resellers",
      icon: FaHandshake,
      value: (usersData.resellers || 0).toLocaleString(),
      change: "Current scope",
      subtitle: "Reseller hierarchy",
    },
    {
      title: "Total Clients",
      icon: FaBuilding,
      value: (usersData.clients || 0).toLocaleString(),
      change: "Current scope",
      subtitle: "Client organizations",
    },
    {
      title: "Dispatched Volume",
      icon: FaBullhorn,
      value: formatDispatch(dispatchData.totalSent),
      change: `${dispatchData.deliveryRate || 0}% delivery`,
      subtitle: `${dispatchData.campaignCount || 0} campaigns`,
    }
  ];

  /* ---------- OMNICHANNEL TRAFFIC CHART DATA (SVG AREA GRAPH) ---------- */
  const chartPoints = useMemo(() => {
    const raw = Array.isArray(statsData?.chart) ? statsData.chart : [];
    const maxVal = Math.max(...raw.map((point) => Number(point.sent) || 0), 1);
    return raw.map((point, idx) => {
      const x = raw.length > 1 ? (idx / (raw.length - 1)) * 560 + 20 : 300;
      const val = Number(point.sent) || 0;
      const y = 150 - (val / maxVal) * 130;
      return {
        time: point.time,
        val,
        label: point.label,
        success: `${point.success}%`
      , x, y };
    });
  }, [statsData]);

  const svgPathArea = useMemo(() => {
    if (!chartPoints.length) return "";
    let d = `M ${chartPoints[0].x} ${chartPoints[0].y}`;
    for (let i = 1; i < chartPoints.length; i++) {
      const prev = chartPoints[i - 1];
      const curr = chartPoints[i];
      const cpX = (prev.x + curr.x) / 2;
      d += ` C ${cpX} ${prev.y}, ${cpX} ${curr.y}, ${curr.x} ${curr.y}`;
    }
    const lastX = chartPoints[chartPoints.length - 1].x;
    const firstX = chartPoints[0].x;
    return `${d} L ${lastX} 160 L ${firstX} 160 Z`;
  }, [chartPoints]);

  const svgPathLine = useMemo(() => {
    if (!chartPoints.length) return "";
    let d = `M ${chartPoints[0].x} ${chartPoints[0].y}`;
    for (let i = 1; i < chartPoints.length; i++) {
      const prev = chartPoints[i - 1];
      const curr = chartPoints[i];
      const cpX = (prev.x + curr.x) / 2;
      d += ` C ${cpX} ${prev.y}, ${cpX} ${curr.y}, ${curr.x} ${curr.y}`;
    }
    return d;
  }, [chartPoints]);

  /* ---------- TELECOM CARRIER ROUTES & LATENCY MONITOR ---------- */
  const carrierRoutes = (statsData?.routes || []).map((route) => ({
    name: route.name,
    provider: route.channel,
    latency: "No live latency",
    deliveryRate: route.status,
    tps: route.provider,
    status: route.status === "ACTIVE" ? "Configured" : route.status,
    badgeColor: route.status === "ACTIVE" ? "success" : "secondary"
  }));

  /* ---------- RECENT CAMPAIGNS & LIVE BROADCAST STREAM ---------- */
  const recentCampaigns = (statsData?.recentCampaigns || []).map((campaign) => {
    const channel = String(campaign.channel || "UNKNOWN").toUpperCase();
    const channelMeta = {
      WHATSAPP: { icon: FaWhatsapp, color: "#25d366", label: "WhatsApp" },
      SMS: { icon: FaCommentDots, color: "#3b82f6", label: "SMS DLT" },
      RCS: { icon: FaCommentDots, color: "#7950f2", label: "RCS" },
      VOICE: { icon: FaPhoneAlt, color: "#f97316", label: "Voice OBD" },
      EMAIL: { icon: FaEnvelope, color: "#8b5cf6", label: "Email" },
      TELEGRAM: { icon: FaPaperPlane, color: "#0ea5e9", label: "Telegram" }
    }[channel] || { icon: FaBullhorn, color: "#64748b", label: channel };
    return {
      id: campaign.id,
      name: campaign.name,
      channel: channelMeta.label,
      channelIcon: channelMeta.icon,
      channelColor: channelMeta.color,
      recipients: Number(campaign.recipients || 0).toLocaleString(),
      delivered: Number(campaign.delivered || 0).toLocaleString(),
      rate: `${campaign.rate || 0}%`,
      status: campaign.status,
      badgeColor: ["COMPLETED", "ACTIVE"].includes(campaign.status) ? "success" : ["FAILED", "CANCELLED"].includes(campaign.status) ? "danger" : "primary",
      time: campaign.activityTime ? new Date(campaign.activityTime).toLocaleString("en-IN") : "No activity time"
    };
  });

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
    <main className="dashboard-container tw:pb-6!" aria-label="BeyondSend Telecom Command Center">
      {/* ================= PAGE HEADER & LIVE CONTROLS ================= */}
      <header className="tw:flex! tw:flex-wrap! tw:items-center! tw:justify-between! tw:gap-4! tw:mb-3.5! tw:pb-2.5! border-bottom">
        <div>
          <div className="tw:flex! tw:items-center! tw:gap-2! tw:mb-1!">
            <h1 className="tw:font-bold! tw:mb-0! text-dark" style={{ fontSize: "1.25rem", letterSpacing: "-0.3px" }}>
              Telecom & Omnichannel Command Center
            </h1>
            <span className="badge tw:rounded-full! bg-primary bg-opacity-10 text-primary border border-primary border-opacity-25 tw:px-2! tw:py-0.5!" style={{ fontSize: "11px" }}>
              v1.0 Pro
            </span>
          </div>
          <p className="text-muted tw:mb-0!" style={{ fontSize: "0.8rem" }}>
            Real-time multi-gateway delivery analytics, carrier route latency, and enterprise broadcast controls.
          </p>
        </div>

        {/* Action Toolbar */}
        <div className="tw:flex! tw:items-center! tw:flex-wrap! tw:gap-2!">
          {/* Live Network Status Indicator */}
          <div className="pro-pulse-container bg-white border tw:rounded-full! tw:px-4! tw:py-1! tw:shadow-xs!">
            <span className="pro-pulse-dot" />
            <span className="tw:font-semibold! text-dark" style={{ fontSize: "11.5px" }}>
              {(statsData?.routes?.length || 0)} Configured Gateway Accounts
            </span>
          </div>

          {/* Timeframe Filters */}
          <div className="tw:inline-flex! bg-white border tw:rounded-full! tw:p-0.5! tw:shadow-xs!">
            {["today", "7d", "30d", "quarter"].map((tf) => (
              <button
                key={tf}
                type="button"
                onClick={() => setTimeframe(tf)}
                className={`pro-filter-btn border-0 ${timeframe === tf ? "active" : ""}`}
                style={{ textTransform: "capitalize" }}
              >
                {tf === "today" ? "Today" : tf === "7d" ? "Last 7D" : tf === "30d" ? "Last 30D" : "Quarter"}
              </button>
            ))}
          </div>

          {/* Refresh Button */}
          <Button
            color="light"
            size="sm"
            onClick={fetchStats}
            disabled={refreshing}
            className="border tw:shadow-xs! tw:rounded-full! tw:px-4! tw:py-1! tw:inline-flex! tw:items-center! tw:gap-1.5! tw:font-semibold! text-secondary"
            style={{ fontSize: "12px" }}
          >
            <FaSyncAlt className={refreshing ? "tw:animate-spin text-primary" : ""} size={11} />
            {refreshing ? "Refreshing..." : "Refresh"}
          </Button>
        </div>
      </header>

      {/* ================= SECTION 1: PRO METRIC CARDS ================= */}
      <section aria-label="Enterprise Metrics" className="tw:mb-3.5!">
        <Row className="grid-space-4">
          {loading ? (
            <Col xs={12} className="tw:py-6! bg-white tw:rounded-lg! tw:shadow-xs! tw:text-center!">
              <PageLoader inline={true} />
            </Col>
          ) : (
            stats.map((item, i) => {
              const Icon = item.icon;
              return (
                <Col xl={3} lg={6} md={6} sm={6} xs={12} key={i}>
                  <article className="pro-stat-tile">
                    <div className="tw:flex tw:items-center tw:justify-between tw:gap-2">
                      <span>{item.title}</span>
                      <span className="metric-symbol"><Icon size={18} /></span>
                    </div>
                    <strong>{item.value}</strong>
                    <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-2">
                      <span className="metric-detail">{item.change}</span>
                      <small>{item.subtitle}</small>
                    </div>
                  </article>
                </Col>
              );
            })
          )}
        </Row>
      </section>

      {/* ================= SECTION 2: INTERACTIVE TRAFFIC & DISPATCH CHART ================= */}
      <section aria-label="Traffic Analytics" className="tw:mb-3.5!">
        <Card className="pro-dash-card">
          <CardBody className="tw:p-3.5!">
            {/* Header: Title + Channel Switcher */}
            <div className="tw:flex! tw:flex-wrap! tw:items-center! tw:justify-between! tw:gap-2! tw:mb-4! tw:pb-2.5! border-bottom">
              <div>
                <h2 className="tw:font-bold! text-dark tw:mb-0! tw:flex! tw:items-center! tw:gap-2!" style={{ fontSize: "0.95rem" }}>
                  <FaSignal className="text-primary" /> Multi-Channel Dispatch Volume & Throughput
                </h2>
                <small className="text-muted" style={{ fontSize: "0.75rem" }}>
                  Hourly aggregated delivery curves across SMS, WhatsApp, Voice, and Email streams
                </small>
              </div>

              {/* Channel Tabs */}
              <div className="tw:inline-flex! bg-light tw:p-1! tw:rounded-lg! border">
                {[
                  { id: "all", label: "All Channels" },
                  { id: "whatsapp", label: "WhatsApp", icon: FaWhatsapp },
                  { id: "sms", label: "SMS DLT", icon: FaCommentDots },
                  { id: "voice", label: "Voice OBD", icon: FaPhoneAlt },
                  { id: "email", label: "Email", icon: FaEnvelope }
                ].map((ch) => {
                  const Icon = ch.icon;
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => setActiveChannel(ch.id)}
                      className={`pro-channel-tab ${activeChannel === ch.id ? "active" : ""}`}
                    >
                      {Icon && <Icon size={11} />}
                      {ch.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Top KPI Stream Band */}
            <Row className="grid-space-2 tw:mb-4! tw:text-center!">
              <Col xs={6} md={3}>
                <div className="tw:p-2! tw:rounded-md! bg-light border">
                  <span className="text-muted tw:block! small" style={{ fontSize: "11px" }}>Peak Throughput</span>
                  <span className="tw:font-bold! text-dark fs-6">{formatDispatch(dispatchData.totalSent)} dispatched</span>
                </div>
              </Col>
              <Col xs={6} md={3}>
                <div className="tw:p-2! tw:rounded-md! bg-light border">
                  <span className="text-muted tw:block! small" style={{ fontSize: "11px" }}>Average Gateway Latency</span>
                  <span className="tw:font-bold! text-success fs-6">Not measured</span>
                </div>
              </Col>
              <Col xs={6} md={3}>
                <div className="tw:p-2! tw:rounded-md! bg-light border">
                  <span className="text-muted tw:block! small" style={{ fontSize: "11px" }}>Success Delivery Ratio</span>
                  <span className="tw:font-bold! text-primary fs-6">{dispatchData.deliveryRate || 0}%</span>
                </div>
              </Col>
              <Col xs={6} md={3}>
                <div className="tw:p-2! tw:rounded-md! bg-light border">
                  <span className="text-muted tw:block! small" style={{ fontSize: "11px" }}>DND / Filtered Rate</span>
                  <span className="tw:font-bold! text-secondary fs-6">{dispatchData.failureRate || 0}%</span>
                </div>
              </Col>
            </Row>

            {/* Interactive SVG Area Chart */}
            <div className="tw:relative!" style={{ width: "100%", height: "200px" }}>
              <svg
                viewBox="0 0 600 170"
                preserveAspectRatio="none"
                style={{ width: "100%", height: "100%", display: "block" }}
              >
                <defs>
                  <linearGradient id="areaGradient" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.35" />
                    <stop offset="60%" stopColor="#3b82f6" stopOpacity="0.08" />
                    <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.00" />
                  </linearGradient>
                </defs>

                {/* Horizontal Guide Grid Lines */}
                {[30, 70, 110, 150].map((gY, idx) => (
                  <line
                    key={idx}
                    x1="20"
                    y1={gY}
                    x2="580"
                    y2={gY}
                    stroke="#f1f5f9"
                    strokeWidth="1"
                    strokeDasharray="4 4"
                  />
                ))}

                {/* Shaded Area */}
                <path d={svgPathArea} fill="url(#areaGradient)" />

                {/* Line Path */}
                <path
                  d={svgPathLine}
                  fill="none"
                  stroke="#2563eb"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {/* Interactive Points */}
                {chartPoints.map((pt, i) => {
                  const isHovered = hoveredPoint?.time === pt.time;
                  return (
                    <g key={i}>
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={isHovered ? 6 : 4}
                        fill="#ffffff"
                        stroke="#2563eb"
                        strokeWidth={isHovered ? 3 : 2}
                        style={{ cursor: "pointer", transition: "all 0.15s ease" }}
                        onMouseEnter={() => setHoveredPoint(pt)}
                        onMouseLeave={() => setHoveredPoint(null)}
                      />
                      {/* X-Axis Time Label */}
                      <text
                        x={pt.x}
                        y="166"
                        textAnchor="middle"
                        fontSize="9.5"
                        fill="#94a3b8"
                        fontWeight="500"
                      >
                        {pt.time}
                      </text>
                    </g>
                  );
                })}
              </svg>

              {/* Floating Tooltip */}
              {hoveredPoint && (
                <div
                  className="tw:absolute! bg-dark text-white tw:rounded-md! tw:px-2.5! tw:py-1.5! tw:shadow-lg! border border-secondary"
                  style={{
                    left: `${(hoveredPoint.x / 600) * 100}%`,
                    top: `${(hoveredPoint.y / 170) * 100 - 30}%`,
                    transform: "translate(-50%, -100%)",
                    pointerEvents: "none",
                    zIndex: 10,
                    whiteSpace: "nowrap"
                  }}
                >
                  <div className="tw:font-bold!" style={{ fontSize: "11px" }}>{hoveredPoint.time} UTC</div>
                  <div className="text-warning small" style={{ fontSize: "10.5px" }}>
                    Dispatched: <strong>{hoveredPoint.label}</strong>
                  </div>
                  <div className="text-success small" style={{ fontSize: "10px" }}>
                    Success: <strong>{hoveredPoint.success}</strong>
                  </div>
                </div>
              )}
            </div>
          </CardBody>
        </Card>
      </section>

      {/* ================= SECTION 3: GATEWAY HEALTH & CHANNEL DISTRIBUTION ================= */}
      <section aria-label="Route Performance and Channels" className="tw:mb-3.5!">
        <Row className="grid-space-4">
          {/* Left: Telecom Carrier Gateway Health */}
          <Col lg={7} md={12}>
            <Card className="pro-dash-card tw:h-full!">
              <CardBody className="tw:p-3.5!">
                <div className="tw:flex! tw:items-center! tw:justify-between! tw:mb-4! tw:pb-2! border-bottom">
                  <div>
                    <h2 className="tw:font-bold! text-dark tw:mb-0! tw:flex! tw:items-center! tw:gap-2!" style={{ fontSize: "0.95rem" }}>
                      <FaServer className="text-primary" /> Telecom Gateway Latency & Route Health
                    </h2>
                    <small className="text-muted" style={{ fontSize: "0.75rem" }}>
                      Direct DLT operator interconnects, cloud WhatsApp graph, and fallback clusters
                    </small>
                  </div>
                  <span className="badge tw:rounded-full! bg-success bg-opacity-10 text-success border border-success border-opacity-25 tw:px-2! tw:py-1! small">
                    {(statsData?.routes?.length || 0)} Active Configurations
                  </span>
                </div>

                <div className="carrier-route-list">
                  {carrierRoutes.map((route, idx) => (
                    <div key={idx} className="pro-route-row">
                      <div className="tw:flex! tw:items-center! tw:gap-2.5!">
                        <div
                          className="tw:rounded-full! tw:flex! tw:items-center! tw:justify-center! text-primary"
                          style={{ width: 28, height: 28, background: "rgba(37, 99, 235, 0.08)" }}
                        >
                          <FaCheckCircle size={13} className="text-success" />
                        </div>
                        <div>
                          <div className="tw:font-bold! text-dark" style={{ fontSize: "12.5px" }}>
                            {route.name}
                          </div>
                          <div className="text-muted" style={{ fontSize: "11px" }}>
                            {route.provider} · <span className="tw:font-semibold! text-secondary">{route.tps}</span>
                          </div>
                        </div>
                      </div>

                      <div className="tw:flex! tw:items-center! tw:gap-4!">
                        <div className="tw:text-end!">
                          <span className="tw:font-bold! text-dark tw:block!" style={{ fontSize: "12px" }}>
                            {route.latency}
                          </span>
                          <span className="text-success small tw:font-semibold!" style={{ fontSize: "10.5px" }}>
                            {route.deliveryRate} Deliv.
                          </span>
                        </div>
                        <Badge color={route.badgeColor} pill className="tw:px-2.5! tw:py-1!" style={{ fontSize: "10.5px" }}>
                          {route.status}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              </CardBody>
            </Card>
          </Col>

          {/* Right: Omnichannel Distribution & Delivery Breakdown */}
          <Col lg={5} md={12}>
            <Card className="pro-dash-card tw:h-full!">
              <CardBody className="tw:p-3.5!">
                <div className="tw:flex! tw:items-center! tw:justify-between! tw:mb-4! tw:pb-2! border-bottom">
                  <div>
                    <h2 className="tw:font-bold! text-dark tw:mb-0! tw:flex! tw:items-center! tw:gap-2!" style={{ fontSize: "0.95rem" }}>
                      <FaPaperPlane className="text-primary" /> Channel Volume Share
                    </h2>
                    <small className="text-muted" style={{ fontSize: "0.75rem" }}>
                      Distribution by communication protocol
                    </small>
                  </div>
                  <span className="text-muted small">{formatDispatch(dispatchData.totalSent)} Total</span>
                </div>

                {/* Progress Distribution Bars */}
                <div className="tw:flex! tw:flex-col! tw:gap-4! tw:mb-4!">
                  {Object.entries(statsData?.channels || {}).map(([channel, metrics], idx) => {
                    const meta = {
                      WHATSAPP: { name: "WhatsApp", color: "#25d366", icon: FaWhatsapp },
                      SMS: { name: "SMS DLT", color: "#3b82f6", icon: FaCommentDots },
                      RCS: { name: "RCS", color: "#7950f2", icon: FaCommentDots },
                      VOICE: { name: "Voice OBD", color: "#f97316", icon: FaPhoneAlt },
                      EMAIL: { name: "Email", color: "#8b5cf6", icon: FaEnvelope },
                      TELEGRAM: { name: "Telegram", color: "#0ea5e9", icon: FaPaperPlane }
                    }[channel] || { name: channel, color: "#64748b", icon: FaBullhorn };
                    const sent = Number(metrics.sent) || 0;
                    const share = dispatchData.totalSent > 0 ? ((sent / dispatchData.totalSent) * 100).toFixed(1) : "0.0";
                    const ch = { ...meta, share: `${share}%`, count: sent.toLocaleString() };
                    const Icon = ch.icon;
                    return (
                      <div key={idx}>
                        <div className="tw:flex! tw:justify-between! tw:items-center! tw:mb-1!">
                          <span className="tw:font-semibold! text-dark tw:flex! tw:items-center! tw:gap-1.5!" style={{ fontSize: "12px" }}>
                            <Icon style={{ color: ch.color }} size={13} /> {ch.name}
                          </span>
                          <span className="text-muted small" style={{ fontSize: "11px" }}>
                            <strong className="text-dark">{ch.share}</strong> ({ch.count})
                          </span>
                        </div>
                        <div className="tw:w-full! bg-light tw:rounded-full! tw:overflow-hidden!" style={{ height: 6 }}>
                          <div
                            style={{
                              width: ch.share,
                              height: "100%",
                              background: ch.color,
                              borderRadius: "4px"
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Delivery Quality Mini Box */}
                <div className="tw:p-2.5! tw:rounded-lg! bg-light border tw:flex! tw:justify-around! tw:text-center! tw:mt-2!">
                  <div>
                    <span className="tw:block! text-success tw:font-bold!" style={{ fontSize: "14px" }}>{dispatchData.deliveryRate || 0}%</span>
                    <span className="text-muted small" style={{ fontSize: "10.5px" }}>Delivered</span>
                  </div>
                  <div style={{ width: 1, background: "#cbd5e1" }} />
                  <div>
                    <span className="tw:block! text-warning tw:font-bold!" style={{ fontSize: "14px" }}>{dispatchData.campaignCount || 0}</span>
                    <span className="text-muted small" style={{ fontSize: "10.5px" }}>Campaigns</span>
                  </div>
                  <div style={{ width: 1, background: "#cbd5e1" }} />
                  <div>
                    <span className="tw:block! text-danger tw:font-bold!" style={{ fontSize: "14px" }}>{dispatchData.failureRate || 0}%</span>
                    <span className="text-muted small" style={{ fontSize: "10.5px" }}>Failed</span>
                  </div>
                </div>
              </CardBody>
            </Card>
          </Col>
        </Row>
      </section>

      {/* ================= SECTION 4: RECENT CAMPAIGN LIVE STREAM ================= */}
      <section aria-label="Recent Campaigns" className="tw:mb-3.5!">
        <Card className="pro-dash-card">
          <CardBody className="tw:p-3.5!">
            <div className="tw:flex! tw:items-center! tw:justify-between! tw:mb-2.5! tw:pb-2! border-bottom">
              <div>
                <h2 className="tw:font-bold! text-dark tw:mb-0! tw:flex! tw:items-center! tw:gap-2!" style={{ fontSize: "0.95rem" }}>
                  <FaListAlt className="text-primary" /> Live Dispatch & Campaign Broadcast Stream
                </h2>
                <small className="text-muted" style={{ fontSize: "0.75rem" }}>
                  Real-time broadcast execution pipeline and recipient fulfillment rates
                </small>
              </div>
              <span className="badge tw:rounded-full! bg-light text-muted border tw:px-2.5! tw:py-1!">
                Real-time Monitor
              </span>
            </div>

            <div className="table-responsive">
              <table className="table pro-table-activity tw:align-middle! tw:mb-0!">
                <thead>
                  <tr>
                    <th>Campaign ID & Name</th>
                    <th>Protocol</th>
                    <th>Target Audience</th>
                    <th>Fulfillment</th>
                    <th>Delivery %</th>
                    <th>Status</th>
                    <th>Activity Time</th>
                  </tr>
                </thead>
                <tbody>
                  {recentCampaigns.map((cmp) => {
                    const Icon = cmp.channelIcon;
                    return (
                      <tr key={cmp.id}>
                        <td>
                          <div className="tw:font-bold! text-dark">{cmp.name}</div>
                          <small className="text-muted tw:font-mono!">{cmp.id}</small>
                        </td>
                        <td>
                          <span
                            className="badge tw:px-2! tw:py-1! tw:rounded-full! tw:inline-flex! tw:items-center! tw:gap-1!"
                            style={{
                              background: `${cmp.channelColor}15`,
                              color: cmp.channelColor,
                              border: `1px solid ${cmp.channelColor}40`,
                              fontSize: "11px"
                            }}
                          >
                            <Icon size={10} /> {cmp.channel}
                          </span>
                        </td>
                        <td>
                          <span className="tw:font-bold!">{cmp.recipients}</span>
                        </td>
                        <td>
                          <span className="text-muted">{cmp.delivered}</span>
                        </td>
                        <td>
                          <div className="tw:flex! tw:items-center! tw:gap-2!" style={{ minWidth: 100 }}>
                            <div className="tw:w-full! bg-light tw:rounded-full! tw:overflow-hidden!" style={{ height: 6 }}>
                              <div
                                style={{
                                  width: cmp.rate,
                                  height: "100%",
                                  background: cmp.rate === "100%" ? "#10b981" : "#3b82f6"
                                }}
                              />
                            </div>
                            <span className="tw:font-bold! text-dark small" style={{ fontSize: "11px" }}>{cmp.rate}</span>
                          </div>
                        </td>
                        <td>
                          <Badge color={cmp.badgeColor} pill className="tw:px-2! tw:py-1!" style={{ fontSize: "10px" }}>
                            {cmp.status}
                          </Badge>
                        </td>
                        <td className="text-muted small">
                          {cmp.time}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </CardBody>
        </Card>
      </section>

      {/* ================= SECTION 5: QUICK ACTIONS HUB ================= */}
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
    </main>
  );
};

export default Dashboard;
