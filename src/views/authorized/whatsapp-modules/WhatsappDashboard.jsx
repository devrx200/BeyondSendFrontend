import { createElement, useCallback, useEffect, useState } from "react";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  Col,
  Row,
  Spinner,
  Table,
} from "reactstrap";
import {
  FaBullhorn,
  FaChartLine,
  FaArrowRight,
  FaClock,
  FaComments,
  FaFileAlt,
  FaInbox,
  FaSyncAlt,
  FaUsers,
  FaWhatsapp,
} from "react-icons/fa";
import { Link } from "react-router-dom";
import { io } from "socket.io-client";
import apiClient, { BASE_HOST, getApiResponseData } from "@apiService";
import "./WhatsappDashboard.scss";
import ChannelAccountsSwitcher from "../../../components/common/ChannelAccountsSwitcher";

const numberFormatter = new Intl.NumberFormat("en-IN");

const format = n => numberFormatter.format(n || 0);
const MetricCard = ({ title, value, detail, icon, color = "primary" }) => (
  <article className="wa-metric">
    <div className="d-flex align-items-center justify-content-between gap-2">
      <span>{title}</span>
      <span className={"wa-metric-icon text-" + color}>{createElement(icon,{size:15})}</span>
    </div>
    <strong>{format(value)}</strong><small>{detail}</small>
  </article>
);

const WhatsappDashboard = () => {
  const [dashboard, setDashboard] = useState(null);
  const [profileRevision, setProfileRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const requestDashboard = useCallback(async (syncProfile = false) => {
    const response = await apiClient.get("/whatsapp/analytics/dashboard", {
      params: syncProfile ? { sync: "1" } : undefined,
    });
    return getApiResponseData(response) || null;
  }, []);

  const fetchDashboard = useCallback(async (syncProfile = false) => {
    setLoading(true);
    setError("");
    try {
      setDashboard(await requestDashboard(syncProfile));
      if (syncProfile) setProfileRevision(n => n + 1);
    } catch (requestError) {
      setError(
        requestError?.response?.data?.message ||
          requestError?.message ||
          "Unable to load WhatsApp performance."
      );
    } finally {
      setLoading(false);
    }
  }, [requestDashboard]);

  useEffect(() => {
    let active = true;
    requestDashboard()
      .then((data) => {
        if (active) setDashboard(data);
      })
      .catch((requestError) => {
        if (active) {
          setError(
            requestError?.response?.data?.message ||
              requestError?.message ||
              "Unable to load WhatsApp performance."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [requestDashboard]);

  useEffect(() => {
    const token = sessionStorage.getItem("authToken") || localStorage.getItem("authToken");
    if (!token) return undefined;
    const socket = io(BASE_HOST, { auth: { token }, transports: ["websocket", "polling"] });
    let refreshTimer = null;
    const scheduleRefresh = () => {
      if (refreshTimer) return;
      refreshTimer = window.setTimeout(() => {
        refreshTimer = null;
        requestDashboard(false).then((data) => { if (data) setDashboard(data); }).catch(() => {});
      }, 1500);
    };
    socket.on("whatsapp:campaign", scheduleRefresh);
    socket.on("whatsapp:conversation", scheduleRefresh);
    return () => {
      if (refreshTimer) window.clearTimeout(refreshTimer);
      socket.disconnect();
    };
  }, [requestDashboard]);

  const growth = dashboard?.contacts?.growth || [];
  const maxGrowth = Math.max(1, ...growth.map((item) => item.count || 0));
  const messages = dashboard?.messages || {};
  const campaigns = dashboard?.campaigns?.recent || [];
  const health = dashboard?.channelHealth;

  const delivery = messages.sent ? Math.min(100,messages.delivered * 100 / messages.sent) : null;
  const read = messages.delivered ? Math.min(100,messages.read * 100 / messages.delivered) : null;
  return (
    <div className="telecom-module-wrapper wa-dashboard">
      <header className="wa-dash-header">
        <div className="d-flex align-items-center gap-3 min-w-0">
          <span className="wa-dash-icon" aria-hidden="true"><FaWhatsapp size={20}/></span>
          <div className="min-w-0">
            <div className="d-flex align-items-center gap-2 flex-wrap">
              <h1>WhatsApp Business</h1>
              {health?.status === "CONNECTED" && (
                <span className="wa-live-pill" aria-label="Account connected">
                  <span aria-hidden="true" /> Live
                </span>
              )}
              {health?.status === "RESTRICTED" && (
                <Badge color="danger" pill>Restricted</Badge>
              )}
            </div>
            <p className="wa-dash-subtitle">
              {health?.verifiedName || health?.accountName || "Manage primary account, templates, campaigns, and real-time performance"}
            </p>
          </div>
        </div>
        <div className="wa-shortcuts">
          <Button color="light" size="sm" title="Refresh primary account and performance" aria-label="Refresh dashboard"
            onClick={() => fetchDashboard(true)} disabled={loading}>
            {loading ? <Spinner size="sm"/> : <FaSyncAlt/>} Refresh
          </Button>
          <Button tag={Link} to="/authorized/whatsapp/templates" color="light" size="sm"><FaFileAlt/> Templates</Button>
          <Button tag={Link} to="/authorized/whatsapp/reports" color="light" size="sm"><FaChartLine/> Reports</Button>
          <Button tag={Link} to="/authorized/responses/whatsapp" color="light" size="sm"><FaInbox/> Inbox</Button>
          <Button tag={Link} to="/authorized/whatsapp/campaigns" color="success" size="sm"><FaBullhorn/> Campaigns <FaArrowRight size={10}/></Button>
        </div>
      </header>
      <ChannelAccountsSwitcher channel="whatsapp" title="Business accounts" revision={profileRevision}
        onPrimaryChanged={() => fetchDashboard(false)} />
      {error && <Alert fade={false} color="danger">{error}</Alert>}
      {health?.syncWarning && <Alert fade={false} color="warning">{health.syncWarning}</Alert>}
      <div className="wa-stats-heading">
        <h2>Performance</h2>
        <span>{health?.senderNumber ? `+${String(health.senderNumber).replace(/^\+/, "")}` : (health?.verifiedName || health?.accountName || "")}</span>
        <small>Last 30 days</small>
      </div>
      <section className="wa-metrics" aria-label="Key messaging metrics" aria-busy={loading}>
        <MetricCard title="Messages sent" value={messages.sent} detail={format(messages.failed) + " failed"} icon={FaBullhorn} color="primary"/>
        <MetricCard title="Delivered" value={messages.delivered} detail={delivery == null ? "No sends yet" : delivery.toFixed(1) + "% of sent"} icon={FaChartLine} color="success"/>
        <MetricCard title="Read" value={messages.read} detail={read == null ? "No deliveries yet" : read.toFixed(1) + "% of delivered"} icon={FaComments} color="info"/>
        <MetricCard title="Received" value={messages.received} detail={format(dashboard?.conversations?.active) + " open chats"} icon={FaInbox} color="primary"/>
      </section>
      <Row className="g-3">
        <Col lg="7">
          <Card className="h-100">
            <CardHeader className="d-flex align-items-center gap-2">
              <FaUsers className="text-success" aria-hidden="true" />
              <span>Contact growth</span>
              <span className="ms-auto text-muted small bs-tabular">{format(dashboard?.contacts?.total)} total contacts</span>
            </CardHeader>
            <CardBody>
              {growth.length ? (
                <div className="wa-growth-chart" role="img" aria-label="Daily WhatsApp contact growth over the last 30 days">
                  {growth.map((item) => (
                    <div
                      key={item._id}
                      className="wa-growth-bar-col"
                      title={`${item._id}: ${item.count} new contacts`}
                    >
                      <span className="small text-muted mb-1 bs-tabular">{item.count}</span>
                      <div
                        className="wa-growth-bar"
                        style={{ height: `${Math.max(4, (item.count / maxGrowth) * 124)}px` }}
                      />
                      <small className="text-muted mt-2" style={{ fontSize: 10 }}>
                        {item._id.slice(5)}
                      </small>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="bs-empty-state">No WhatsApp contacts were added in this period.</div>
              )}
            </CardBody>
          </Card>
        </Col>
        <Col lg="5">
          <Card className="h-100">
            <CardHeader className="d-flex align-items-center gap-2">
              <FaClock className="text-primary" aria-hidden="true" />
              <span>Conversation overview</span>
            </CardHeader>
            <CardBody className="d-flex flex-column gap-2">
              {[
                ["Open conversations", dashboard?.conversations?.active, "success"],
                ["Pending reply", dashboard?.conversations?.pending, "warning"],
                ["Resolved", dashboard?.conversations?.resolved, "secondary"],
              ].map(([label, count, color]) => (
                <div key={label} className="wa-conv-row">
                  <span>{label}</span>
                  <Badge color={color} pill className="bs-tabular">{numberFormatter.format(count || 0)}</Badge>
                </div>
              ))}
              <div className="mt-auto pt-2 d-flex flex-wrap gap-2">
                <Button tag={Link} to="/authorized/responses/whatsapp" color="light" size="sm" className="border">
                  <FaInbox className="me-1" /> Open inbox
                </Button>
                <Button tag={Link} to="/authorized/campaigns/lists" color="light" size="sm" className="border">
                  <FaUsers className="me-1" /> Contacts &amp; groups
                </Button>
              </div>
            </CardBody>
          </Card>
        </Col>
        <Col xs="12">
          <Card>
            <CardHeader className="d-flex flex-wrap justify-content-between align-items-center gap-2">
              <span className="d-flex align-items-center gap-2">
                <FaBullhorn className="text-primary" aria-hidden="true" /> Recent campaign performance
              </span>
              <div className="d-flex gap-2">
                <Button tag={Link} to="/authorized/whatsapp/templates" color="light" size="sm" className="border">
                  <FaFileAlt className="me-1" /> Templates
                </Button>
                <Button tag={Link} to="/authorized/whatsapp/campaigns" color="success" size="sm">
                  View all campaigns
                </Button>
              </div>
            </CardHeader>
            <CardBody className="p-0">
              <Table responsive hover className="mb-0 align-middle">
                <thead>
                  <tr>
                    <th>Campaign</th>
                    <th>Status</th>
                    <th className="text-end">Sent</th>
                    <th className="text-end">Delivered</th>
                    <th className="text-end">Read</th>
                    <th className="text-end">Failed</th>
                  </tr>
                </thead>
                <tbody>
                  {campaigns.length ? campaigns.map((campaign) => (
                    <tr key={campaign._id}>
                      <td>
                        <div className="fw-semibold">{campaign.name}</div>
                        <small className="text-muted">
                          {campaign.createdAt ? new Date(campaign.createdAt).toLocaleDateString("en-IN") : ""}
                        </small>
                      </td>
                      <td>
                        <Badge color={campaign.status === "COMPLETED" ? "success" : campaign.status === "FAILED" ? "danger" : campaign.status === "PROCESSING" || campaign.status === "QUEUED" ? "info" : "secondary"} pill>
                          {campaign.status}
                        </Badge>
                      </td>
                      <td className="text-end bs-tabular">{numberFormatter.format(campaign.totalSent || 0)}</td>
                      <td className="text-end bs-tabular">{numberFormatter.format(campaign.delivered || 0)}</td>
                      <td className="text-end bs-tabular">{numberFormatter.format(campaign.read || 0)}</td>
                      <td className="text-end bs-tabular">{numberFormatter.format(campaign.failed || 0)}</td>
                    </tr>
                  )) : (
                    <tr><td colSpan="6" className="bs-empty-state">No WhatsApp campaigns in this period.</td></tr>
                  )}
                </tbody>
              </Table>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </div>
  );
};

export default WhatsappDashboard;
