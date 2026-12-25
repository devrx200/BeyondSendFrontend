import { useCallback, useEffect, useState } from "react";
import { Alert, Spinner } from "@/components/ui/feedback";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Col, Row } from "@/components/ui/grid";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/form";
import { Nav, NavItem, NavLink } from "@/components/ui/navigation";
import { Table } from "@/components/ui/table";
import {
  ChartColumn as FaChartBar,
  CircleCheck as FaCheckCircle,
  Download as FaDownload,
  FileText as FaFileAlt,
  FileSpreadsheet as FaFileCsv,
  Send as FaPaperPlane,
  Server as FaServer,
  RefreshCw as FaSyncAlt,
  UserCheck as FaUserCheck
} from "lucide-react";
import {
  WhatsappMark as FaWhatsapp
} from "@/components/common/BrandMarks";
import { Link } from "react-router-dom";
import apiClient, { getApiResponseData } from "@apiService";

const fmt = (n) => new Intl.NumberFormat("en-IN").format(Number(n) || 0);
const today = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
const daysAgo = (d) => {
  const dt = new Date(Date.now() + 330 * 60000);
  dt.setUTCDate(dt.getUTCDate() - d);
  return dt.toISOString().slice(0, 10);
};
const extractRows = (payload) => {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.result)) return payload.result;
  if (Array.isArray(payload?.data?.result)) return payload.data.result;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.reports)) return payload.reports;
  if (Array.isArray(payload?.templates)) return payload.templates;
  return [];
};
const statusTone = (st) => {
  const s = String(st || "").toUpperCase();
  if (["COMPLETED", "DELIVERED", "SUCCESS"].includes(s)) return "success";
  if (["READ", "SENT"].includes(s)) return "info";
  if (["PROCESSING", "QUEUED", "SCHEDULED", "PENDING"].includes(s)) return "warning";
  if (["FAILED", "UNDELIVERED", "ERROR"].includes(s)) return "danger";
  return "neutral";
};

const TABS = [
  { id: "overview", label: "Overview", icon: FaChartBar },
  { id: "campaigns", label: "Campaign Reports", icon: FaPaperPlane },
  { id: "generated", label: "Generated Reports", icon: FaFileCsv },
  { id: "templates", label: "Template Count", icon: FaFileAlt },
  { id: "optin", label: "Opt-In Reports", icon: FaUserCheck },
];

const WhatsappReports = () => {
  const [activeTab, setActiveTab] = useState("overview");
  const [startDate, setStartDate] = useState(() => daysAgo(29));
  const [endDate, setEndDate] = useState(() => today());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [overview, setOverview] = useState(null);
  const [campaignRows, setCampaignRows] = useState([]);
  const [reportRows, setReportRows] = useState([]);
  const [templateRows, setTemplateRows] = useState([]);
  const [optinResult, setOptinResult] = useState(null);

  const [campaignFilter, setCampaignFilter] = useState("");
  const [msisdnFilter, setMsisdnFilter] = useState("");
  const [optinChannel, setOptinChannel] = useState("");
  const [campaignGenForm, setCampaignGenForm] = useState({ campaign_id: "", campaign_name: "" });
  const [busyAction, setBusyAction] = useState("");

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await apiClient.get("/whatsapp/reports/overview", {
        params: { start_date: startDate, end_date: endDate },
      });
      setOverview(getApiResponseData(res) || null);
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || "Failed to load reports overview.");
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate]);

  const loadCampaignReports = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await apiClient.get("/whatsapp/reports/campaigns", {
        params: {
          start_date: startDate,
          end_date: endDate,
          page_number: 1,
          page_size: 50,
          ...(campaignFilter.trim() ? { campaign_name: campaignFilter.trim() } : {}),
        },
      });
      setCampaignRows(extractRows(getApiResponseData(res)));
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || "Failed to fetch provider campaign reports.");
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate, campaignFilter]);

  const loadGeneratedReports = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await apiClient.get("/whatsapp/reports/list", {
        params: {
          start_date: startDate,
          end_date: endDate,
          page_number: 1,
          page_size: 50,
          ...(msisdnFilter.trim() ? { msisdn: msisdnFilter.trim() } : {}),
        },
      });
      setReportRows(extractRows(getApiResponseData(res)));
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || "Failed to fetch generated reports.");
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate, msisdnFilter]);

  const loadTemplateCounts = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await apiClient.get("/whatsapp/reports/template-count", {
        params: { start_date: startDate, end_date: endDate },
      });
      const payload = getApiResponseData(res);
      setTemplateRows(extractRows(payload));
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || "Failed to fetch template-wise counts.");
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate]);

  useEffect(() => {
    setNotice("");
    if (activeTab === "overview") loadOverview();
    else if (activeTab === "campaigns") loadCampaignReports();
    else if (activeTab === "generated") loadGeneratedReports();
    else if (activeTab === "templates") loadTemplateCounts();
  }, [activeTab, loadOverview, loadCampaignReports, loadGeneratedReports, loadTemplateCounts]);

  const handleRefresh = () => {
    setNotice("");
    if (activeTab === "overview") loadOverview();
    else if (activeTab === "campaigns") loadCampaignReports();
    else if (activeTab === "generated") loadGeneratedReports();
    else if (activeTab === "templates") loadTemplateCounts();
  };

  const handleGenerateGeneralReport = async () => {
    setBusyAction("general");
    setError("");
    setNotice("");
    try {
      const res = await apiClient.post("/whatsapp/reports/generate", {
        start_date: startDate,
        end_date: endDate,
        is_masked: true,
      });
      setNotice(res?.data?.message || "Delivery report requested. Check Generated Reports shortly.");
      if (activeTab === "generated") loadGeneratedReports();
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || "Could not request delivery report.");
    } finally {
      setBusyAction("");
    }
  };

  const handleGenerateCampaignReport = async () => {
    if (!campaignGenForm.campaign_id.trim() || !campaignGenForm.campaign_name.trim()) {
      setError("Enter both Campaign ID and Campaign Name.");
      return;
    }
    setBusyAction("campaign");
    setError("");
    setNotice("");
    try {
      const res = await apiClient.post("/whatsapp/reports/generate-campaign", {
        ...campaignGenForm,
        start_date: startDate,
        end_date: endDate,
      });
      setNotice(res?.data?.message || "Campaign-specific report requested.");
      setCampaignGenForm({ campaign_id: "", campaign_name: "" });
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || "Could not request campaign report.");
    } finally {
      setBusyAction("");
    }
  };

  const handleDownloadReport = async (reportId) => {
    setBusyAction(`dl_${reportId}`);
    setError("");
    try {
      const res = await apiClient.get(`/whatsapp/reports/download/${encodeURIComponent(reportId)}`);
      const data = getApiResponseData(res) || {};
      if (data.report_url) {
        window.open(data.report_url, "_blank", "noopener,noreferrer");
        setNotice(`Report #${reportId} download link opened.`);
      } else {
        setNotice(`Report #${reportId} is still ${data.status || "processing"}. Try again in a moment.`);
      }
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || "Failed to fetch download URL.");
    } finally {
      setBusyAction("");
    }
  };

  const handleOptInAction = async (mode) => {
    setBusyAction(mode);
    setError("");
    setNotice("");
    try {
      const endpoint = mode === "request" ? "/whatsapp/reports/optin/request" : "/whatsapp/reports/optin/download";
      const res = await apiClient.get(endpoint, {
        params: {
          from_date: startDate,
          to_date: endDate,
          is_masked: true,
          ...(mode === "download" && optinChannel ? { optin_channel: optinChannel } : {}),
        },
      });
      const data = getApiResponseData(res) || {};
      setOptinResult(data);
      const url = data.report_url || data.url || data.download_url || data.data?.report_url;
      if (url && /^https:\/\//i.test(url)) {
        window.open(url, "_blank", "noopener,noreferrer");
      }
      setNotice(mode === "request" ? "Opt-in export requested successfully." : "Opt-in summary fetched.");
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || "Opt-in report request failed.");
    } finally {
      setBusyAction("");
    }
  };

  const summary = overview?.summary || {};
  const qHealth = overview?.queueHealth || {};
  const account = overview?.account || {};

  return (
    <div className="bs-page">
      <header className="bs-page-header">
        <div className="tw:flex! tw:items-center! tw:gap-2! tw:min-w-0!">
          <span
            className="tw:inline-flex! tw:items-center! tw:justify-center! tw:rounded-md! bg-success text-white tw:shrink-0!"
            style={{ width: 36, height: 36 }}
          >
            <FaWhatsapp size={18} />
          </span>
          <div className="tw:min-w-0!">
            <div className="tw:flex! tw:items-center! tw:gap-2! tw:flex-wrap!">
              <h1 className="bs-page-title">WhatsApp Reports</h1>
              {account.senderNumber && (
                <Badge color="none" className="badge-soft-success badge-sm">
                  +{String(account.senderNumber).replace(/^\+/, "")}
                </Badge>
              )}
              <Badge color="none" className={`badge-soft-${qHealth.redisConnected ? "info" : "neutral"} badge-sm`}>
                <FaServer size={10} /> {qHealth.mode === "REDIS_BULLMQ" ? "Redis / BullMQ" : "Streaming Queue"}
              </Badge>
            </div>
            <p className="bs-page-subtitle">
              Real-time delivery analytics, campaign summaries, template counts, and opt-in exports
            </p>
          </div>
        </div>

        <div className="tw:flex! tw:items-center! tw:flex-wrap! tw:gap-2!">
          <Input
            type="date"
            bsSize="sm"
            aria-label="Start date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            style={{ width: 140 }}
          />
          <span className="text-muted small">to</span>
          <Input
            type="date"
            bsSize="sm"
            aria-label="End date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            style={{ width: 140 }}
          />
          <Button color="light" size="sm" className="border" onClick={handleRefresh} disabled={loading}>
            {loading ? <Spinner size="sm" /> : <FaSyncAlt size={11} />} Refresh
          </Button>
          <Button tag={Link} to="/authorized/whatsapp/campaigns" color="success" size="sm">
            <FaPaperPlane size={11} /> Campaigns
          </Button>
        </div>
      </header>

      {error && <Alert fade={false} color="danger" className="tw:py-2! tw:px-4! tw:mb-0! small">{error}</Alert>}
      {notice && (
        <Alert fade={false} color="success" className="tw:py-2! tw:px-4! tw:mb-0! small tw:flex! tw:items-center! tw:gap-2!">
          <FaCheckCircle /> {notice}
        </Alert>
      )}

      <Nav tabs className="border-bottom tw:gap-1! tw:flex-nowrap! tw:overflow-auto!">
        {TABS.map(({ id, label, icon: Icon }) => (
          <NavItem key={id}>
            <NavLink
              active={activeTab === id}
              onClick={() => setActiveTab(id)}
              style={{ cursor: "pointer", whiteSpace: "nowrap" }}
              className="tw:inline-flex! tw:items-center! tw:gap-1! tw:py-2! tw:px-4! small tw:font-semibold!"
            >
              <Icon size={12} /> {label}
            </NavLink>
          </NavItem>
        ))}
      </Nav>

      {activeTab === "overview" && (
        <>
          <section className="bs-kpi-grid" aria-label="WhatsApp report metrics">
            {[
              { label: "Messages Sent", val: summary.sent, sub: `${fmt(summary.queued)} queued`, tone: "primary" },
              { label: "Delivered", val: summary.delivered, sub: `${summary.deliveryRate || 0}% delivery rate`, tone: "success" },
              { label: "Read", val: summary.read, sub: `${summary.readRate || 0}% read rate`, tone: "info" },
              { label: "Failed / Undelivered", val: summary.failed, sub: `${fmt(summary.campaigns)} campaigns`, tone: "danger" },
            ].map((k) => (
              <Card key={k.label} className="bs-card border">
                <CardBody className="tw:p-4!">
                  <div className="tw:flex! tw:items-center! tw:justify-between! tw:mb-1!">
                    <span className="small text-muted tw:font-semibold!">{k.label}</span>
                    <Badge color="none" className={`badge-soft-${k.tone} badge-sm`}>Live</Badge>
                  </div>
                  <div className="fs-4 tw:font-bold! bs-tabular text-dark">{fmt(k.val)}</div>
                  <small className="text-muted">{k.sub}</small>
                </CardBody>
              </Card>
            ))}
          </section>

          <Row className="grid-space-4">
            <Col lg={8}>
              <Card className="bs-card tw:h-full!">
                <CardHeader className="tw:flex! tw:items-center! tw:justify-between!">
                  <span className="tw:font-semibold! small">Recent Campaigns ({fmt(overview?.recentCampaigns?.length)})</span>
                  <Button color="primary" size="sm" onClick={handleGenerateGeneralReport} disabled={busyAction === "general"}>
                    {busyAction === "general" ? <Spinner size="sm" /> : <FaFileCsv size={11} />} Request Provider CSV
                  </Button>
                </CardHeader>
                <div className="table-responsive">
                  <Table hover size="sm" className="tw:mb-0! tw:align-middle!">
                    <thead className="table-light">
                      <tr>
                        <th>Campaign</th>
                        <th>Queue</th>
                        <th>Recipients</th>
                        <th>Sent</th>
                        <th>Delivered</th>
                        <th>Read</th>
                        <th>Failed</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {!(overview?.recentCampaigns || []).length ? (
                        <tr>
                          <td colSpan={8} className="tw:text-center! text-muted tw:py-6! small">
                            No WhatsApp campaigns found in this date range.
                          </td>
                        </tr>
                      ) : (
                        overview.recentCampaigns.map((c) => (
                          <tr key={c._id}>
                            <td className="tw:font-semibold! tw:truncate!" style={{ maxWidth: 180 }}>{c.name}</td>
                            <td><Badge color="none" className="badge-soft-neutral badge-sm">{c.queueMode || "DIRECT"}</Badge></td>
                            <td className="bs-tabular">{fmt(c.totalRecipients)}</td>
                            <td className="bs-tabular">{fmt(c.totalSent)}</td>
                            <td className="bs-tabular text-success">{fmt(c.delivered)}</td>
                            <td className="bs-tabular text-info">{fmt(c.read)}</td>
                            <td className="bs-tabular text-danger">{fmt(c.failed)}</td>
                            <td>
                              <Badge color="none" className={`badge-soft-${statusTone(c.status)} badge-sm`}>
                                {c.status}
                              </Badge>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </Table>
                </div>
              </Card>
            </Col>
            <Col lg={4}>
              <Card className="bs-card tw:h-full!">
                <CardHeader className="tw:font-semibold! small tw:flex! tw:items-center! tw:gap-2!">
                  <FaServer size={12} /> Dispatch & Queue Health
                </CardHeader>
                <CardBody className="tw:flex! tw:flex-col! tw:gap-2! small">
                  <div className="tw:flex! tw:justify-between!">
                    <span className="text-muted">Engine</span>
                    <strong>{qHealth.mode === "REDIS_BULLMQ" ? "Redis + BullMQ" : "In-Process Streaming"}</strong>
                  </div>
                  <div className="tw:flex! tw:justify-between!">
                    <span className="text-muted">Redis Connected</span>
                    <Badge color="none" className={`badge-soft-${qHealth.redisConnected ? "success" : "warning"} badge-sm`}>
                      {qHealth.redisConnected ? "Connected" : "Offline (Fallback)"}
                    </Badge>
                  </div>
                  <div className="tw:flex! tw:justify-between!">
                    <span className="text-muted">Active Workers</span>
                    <strong className="bs-tabular">{fmt(qHealth.workers)}</strong>
                  </div>
                  <div className="tw:flex! tw:justify-between!">
                    <span className="text-muted">Waiting / Active Jobs</span>
                    <strong className="bs-tabular">{fmt(qHealth.waiting)} / {fmt(qHealth.active)}</strong>
                  </div>
                  <div className="tw:flex! tw:justify-between!">
                    <span className="text-muted">Failed Jobs</span>
                    <strong className="bs-tabular text-danger">{fmt(qHealth.failed)}</strong>
                  </div>
                  <hr className="tw:my-1!" />
                  <p className="text-muted tw:mb-0!" style={{ fontSize: 12 }}>
                    Streaming chunk dispatch keeps server memory flat for large lists. Enable Redis + worker (<code>node workers/index.js</code>) for multi-server million-scale durability.
                  </p>
                </CardBody>
              </Card>
            </Col>
          </Row>
        </>
      )}

      {activeTab === "campaigns" && (
        <Card className="bs-card">
          <CardHeader className="tw:flex! tw:flex-wrap! tw:items-center! tw:justify-between! tw:gap-2!">
            <span className="tw:font-semibold! small">Provider Campaign Summary</span>
            <div className="tw:flex! tw:flex-wrap! tw:gap-2!">
              <Input
                bsSize="sm"
                placeholder="Filter campaign name..."
                value={campaignFilter}
                onChange={(e) => setCampaignFilter(e.target.value)}
                style={{ width: 180 }}
              />
              <Button color="primary" size="sm" onClick={loadCampaignReports} disabled={loading}>
                Search
              </Button>
            </div>
          </CardHeader>
          <CardBody className="border-bottom tw:py-2!">
            <Row className="grid-space-2 tw:items-end!">
              <Col sm={4}>
                <Label className="small text-muted tw:mb-1!">Campaign ID (for CSV)</Label>
                <Input
                  bsSize="sm"
                  placeholder="Provider campaign_id"
                  value={campaignGenForm.campaign_id}
                  onChange={(e) => setCampaignGenForm((f) => ({ ...f, campaign_id: e.target.value }))}
                />
              </Col>
              <Col sm={4}>
                <Label className="small text-muted tw:mb-1!">Campaign Name</Label>
                <Input
                  bsSize="sm"
                  placeholder="Campaign name"
                  value={campaignGenForm.campaign_name}
                  onChange={(e) => setCampaignGenForm((f) => ({ ...f, campaign_name: e.target.value }))}
                />
              </Col>
              <Col sm={4}>
                <Button
                  color="success"
                  size="sm"
                  onClick={handleGenerateCampaignReport}
                  disabled={busyAction === "campaign"}
                >
                  {busyAction === "campaign" ? <Spinner size="sm" /> : <FaFileCsv size={11} />} Generate Campaign Report
                </Button>
              </Col>
            </Row>
          </CardBody>
          <div className="table-responsive">
            <Table hover size="sm" className="tw:mb-0! tw:align-middle!">
              <thead className="table-light">
                <tr>
                  <th>ID</th>
                  <th>Campaign Name</th>
                  <th>Status</th>
                  <th>Total</th>
                  <th>Sent</th>
                  <th>Delivered</th>
                  <th>Read</th>
                  <th>Failed</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={8} className="tw:text-center! tw:py-6!"><Spinner size="sm" /></td></tr>
                ) : !campaignRows.length ? (
                  <tr><td colSpan={8} className="tw:text-center! text-muted tw:py-6! small">No provider campaign records for this period.</td></tr>
                ) : (
                  campaignRows.map((row, idx) => (
                    <tr key={row.campaign_id || row.id || idx}>
                      <td className="tw:font-mono! small">{row.campaign_id || row.id || "—"}</td>
                      <td className="tw:font-semibold!">{row.campaign_name || row.name || "—"}</td>
                      <td>
                        <Badge color="none" className={`badge-soft-${statusTone(row.campaign_status || row.status)} badge-sm`}>
                          {row.campaign_status || row.status || "—"}
                        </Badge>
                      </td>
                      <td className="bs-tabular">{fmt(row.total_records || row.total)}</td>
                      <td className="bs-tabular">{fmt(row.sent || row.submitted)}</td>
                      <td className="bs-tabular text-success">{fmt(row.delivered)}</td>
                      <td className="bs-tabular text-info">{fmt(row.read)}</td>
                      <td className="bs-tabular text-danger">{fmt(row.failed)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </Table>
          </div>
        </Card>
      )}

      {activeTab === "generated" && (
        <Card className="bs-card">
          <CardHeader className="tw:flex! tw:flex-wrap! tw:items-center! tw:justify-between! tw:gap-2!">
            <span className="tw:font-semibold! small">Generated Reports & Download URLs</span>
            <div className="tw:flex! tw:flex-wrap! tw:gap-2!">
              <Input
                bsSize="sm"
                placeholder="Optional MSISDN..."
                value={msisdnFilter}
                onChange={(e) => setMsisdnFilter(e.target.value)}
                style={{ width: 160 }}
              />
              <Button color="primary" size="sm" onClick={handleGenerateGeneralReport} disabled={busyAction === "general"}>
                {busyAction === "general" ? <Spinner size="sm" /> : <FaFileCsv size={11} />} Create Report
              </Button>
            </div>
          </CardHeader>
          <div className="table-responsive">
            <Table hover size="sm" className="tw:mb-0! tw:align-middle!">
              <thead className="table-light">
                <tr>
                  <th>Report ID</th>
                  <th>Type / Name</th>
                  <th>Status</th>
                  <th>Created</th>
                  <th className="tw:text-end!">Download</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={5} className="tw:text-center! tw:py-6!"><Spinner size="sm" /></td></tr>
                ) : !reportRows.length ? (
                  <tr><td colSpan={5} className="tw:text-center! text-muted tw:py-6! small">No generated reports found for this period.</td></tr>
                ) : (
                  reportRows.map((row, idx) => {
                    const id = row.id || row.report_id;
                    return (
                      <tr key={id || idx}>
                        <td className="tw:font-mono! small">{id || "—"}</td>
                        <td>{row.report_name || row.campaign_name || row.type || "Delivery report"}</td>
                        <td>
                          <Badge color="none" className={`badge-soft-${statusTone(row.status)} badge-sm`}>
                            {row.status || "—"}
                          </Badge>
                        </td>
                        <td className="small text-muted">{row.created_at || row.createdAt || "—"}</td>
                        <td className="tw:text-end!">
                          {id && (
                            <Button
                              color="light"
                              size="sm"
                              className="border"
                              disabled={busyAction === `dl_${id}`}
                              onClick={() => handleDownloadReport(id)}
                            >
                              {busyAction === `dl_${id}` ? <Spinner size="sm" /> : <FaDownload size={11} />} Download
                            </Button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </Table>
          </div>
        </Card>
      )}

      {activeTab === "templates" && (
        <Card className="bs-card">
          <CardHeader className="tw:font-semibold! small">Template-Wise Message Count</CardHeader>
          <div className="table-responsive">
            <Table hover size="sm" className="tw:mb-0! tw:align-middle!">
              <thead className="table-light">
                <tr>
                  <th>Template Name</th>
                  <th>Sent</th>
                  <th>Delivered</th>
                  <th>Read</th>
                  <th>Failed</th>
                  <th>Total</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={6} className="tw:text-center! tw:py-6!"><Spinner size="sm" /></td></tr>
                ) : !templateRows.length ? (
                  <tr><td colSpan={6} className="tw:text-center! text-muted tw:py-6! small">No template counts returned for this date range.</td></tr>
                ) : (
                  templateRows.map((row, idx) => (
                    <tr key={row.template_name || row.name || idx}>
                      <td className="tw:font-semibold!">{row.template_name || row.name || "—"}</td>
                      <td className="bs-tabular">{fmt(row.sent || row.sent_count)}</td>
                      <td className="bs-tabular text-success">{fmt(row.delivered || row.delivered_count)}</td>
                      <td className="bs-tabular text-info">{fmt(row.read || row.read_count)}</td>
                      <td className="bs-tabular text-danger">{fmt(row.failed || row.failed_count)}</td>
                      <td className="bs-tabular tw:font-semibold!">{fmt(row.total || row.count)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </Table>
          </div>
        </Card>
      )}

      {activeTab === "optin" && (
        <Card className="bs-card">
          <CardHeader className="tw:font-semibold! small">Opt-In Reports & Exports</CardHeader>
          <CardBody className="tw:flex! tw:flex-col! tw:gap-4!">
            <Row className="grid-space-2 tw:items-end!">
              <Col sm={4}>
                <Label className="small text-muted tw:mb-1!">Opt-In Channel (optional)</Label>
                <Input
                  bsSize="sm"
                  placeholder="e.g. web, app, sms, ivr"
                  value={optinChannel}
                  onChange={(e) => setOptinChannel(e.target.value)}
                />
              </Col>
              <Col sm={8} className="tw:flex! tw:flex-wrap! tw:gap-2!">
                <Button color="primary" size="sm" onClick={() => handleOptInAction("request")} disabled={busyAction === "request"}>
                  {busyAction === "request" ? <Spinner size="sm" /> : <FaFileCsv size={11} />} Request Opt-In Export
                </Button>
                <Button color="success" size="sm" onClick={() => handleOptInAction("download")} disabled={busyAction === "download"}>
                  {busyAction === "download" ? <Spinner size="sm" /> : <FaDownload size={11} />} Download Opt-In Summary
                </Button>
              </Col>
            </Row>
            {optinResult && (
              <pre className="bg-light border tw:rounded-md! tw:p-2! tw:mb-0! small" style={{ maxHeight: 240, overflow: "auto" }}>
                {JSON.stringify(optinResult, null, 2)}
              </pre>
            )}
          </CardBody>
        </Card>
      )}
    </div>
  );
};

export default WhatsappReports;
