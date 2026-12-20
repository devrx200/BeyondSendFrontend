import { useState, useEffect, useCallback, useMemo, useRef, useId } from "react";
import {
  Badge,
  Button,
  Input,
  Label,
  Spinner,
  Table,
  Alert,
  Row,
  Col,
} from "reactstrap";
import {
  FaCheckCircle,
  FaExclamationTriangle,
  FaBan,
  FaSyncAlt,
  FaUserPlus,
  FaDownload,
  FaCopy,
  FaShieldAlt,
  FaChevronDown,
  FaChevronUp,
} from "react-icons/fa";
import apiClient, { getApiResponseData } from "@apiService";

const DEFAULT_OPTIN_CHANNELS = [
  "whatsapp-api",
  "third-party",
  "sms",
  "landing-page",
  "email",
  "voice",
  "missed-call",
  "physical-form",
];

const CHANNEL_LABELS = {
  "whatsapp-api": "WhatsApp Chat / API",
  "third-party": "Third-party / CRM Form",
  sms: "SMS Confirmation",
  "landing-page": "Website / Landing Page",
  email: "Email Confirmation",
  voice: "Voice / IVR Consent",
  "missed-call": "Missed Call Opt-in",
  "physical-form": "Physical / Store Form",
};

const BUCKET_META = [
  { key: "notOptedIn", label: "Not Registered", color: "warning" },
  { key: "optedIn", label: "Opted-in", color: "success" },
  { key: "suppressed", label: "Opted-out (Blocked)", color: "danger" },
  { key: "checkFailed", label: "Check Failed", color: "secondary" },
  { key: "invalid", label: "Invalid", color: "dark" },
  { key: "duplicates", label: "Duplicates", color: "info" },
];

/**
 * Reusable WhatsApp Opt-In Check, Pre-Send Report & Bulk Consent Registration Panel.
 *
 * mode="single": For Add/Edit Contact modal — auto-checks a single phone number.
 * mode="bulk":   For Bulk Import (CSV/Excel/JSON/Paste) & Campaigns (Group/Individual/CSV/JSON/Direct).
 */
const WhatsappOptInPanel = ({
  mode = "bulk",
  // Single mode props
  phone = "",
  contactName = "",
  // Bulk mode props (caller passes whichever matches the active mode)
  payload = null,
  hasInput = false,
  autoCheck = true,
  autoCheckKey = "",
  // Shared props
  configId = "",
  toast = null,
  onReportChange = null,
  compact = false,
}) => {
  const [checking, setChecking] = useState(false);
  const [registering, setRegistering] = useState(false);
  const [report, setReport] = useState(null);
  const [error, setError] = useState("");
  const [activeBucket, setActiveBucket] = useState("notOptedIn");
  const [showList, setShowList] = useState(false);
  const [showRegisterForm, setShowRegisterForm] = useState(false);
  const [optinChannel, setOptinChannel] = useState("whatsapp-api");
  const [consentReference, setConsentReference] = useState("");
  const [consentConfirmed, setConsentConfirmed] = useState(false);
  const requestSeqRef = useRef(0);
  const confirmCheckboxId = useId();

  const notify = useCallback(
    (type, msg) => {
      if (toast && typeof toast[type] === "function") toast[type](msg);
    },
    [toast]
  );

  const emitReport = useCallback(
    (nextReport) => {
      setReport(nextReport);
      if (typeof onReportChange === "function") {
        onReportChange(nextReport);
      }
    },
    [onReportChange]
  );

  const runCheck = useCallback(
    async ({ skipCache = false } = {}) => {
      const requestBody =
        mode === "single"
          ? {
              phones: [{ phone: String(phone || "").trim(), name: String(contactName || "").trim() }],
              configId: configId || undefined,
              skipCache,
            }
          : {
              ...(payload || {}),
              configId: configId || undefined,
              skipCache,
            };

      if (mode === "single") {
        const digits = String(phone || "").replace(/\D/g, "");
        if (digits.length < 8) {
          emitReport(null);
          setError("");
          return;
        }
      } else if (!hasInput) {
        emitReport(null);
        setError("");
        return;
      }

      const seq = ++requestSeqRef.current;
      setChecking(true);
      setError("");
      try {
        const res = await apiClient.post("/whatsapp/opt-in/check-bulk", requestBody, {
          timeout: 120000,
        });
        if (seq !== requestSeqRef.current) return;
        const data = getApiResponseData(res);
        emitReport(data);

        // Pick the most useful tab automatically
        if (mode === "bulk" && data?.summary) {
          if (data.summary.notOptedIn > 0) setActiveBucket("notOptedIn");
          else if (data.summary.suppressed > 0) setActiveBucket("suppressed");
          else if (data.summary.checkFailed > 0) setActiveBucket("checkFailed");
          else setActiveBucket("optedIn");
        }
      } catch (err) {
        if (seq !== requestSeqRef.current) return;
        const message =
          err?.response?.data?.message || err?.message || "Failed to check opt-in status.";
        setError(message);
        emitReport(null);
      } finally {
        if (seq === requestSeqRef.current) setChecking(false);
      }
    },
    [mode, phone, contactName, payload, hasInput, configId, emitReport]
  );

  // Debounced auto-check for single phone number
  useEffect(() => {
    if (mode !== "single" || !autoCheck) return undefined;
    const digits = String(phone || "").replace(/\D/g, "");
    if (digits.length < 10) {
      requestSeqRef.current += 1;
      emitReport(null);
      setError("");
      setShowRegisterForm(false);
      return undefined;
    }
    const timer = window.setTimeout(() => {
      runCheck({ skipCache: false });
    }, 550);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, autoCheck, phone]);

  // Debounced auto-check for bulk inputs when autoCheckKey changes
  useEffect(() => {
    if (mode !== "bulk" || !autoCheck) return undefined;
    if (!hasInput) {
      requestSeqRef.current += 1;
      emitReport(null);
      setError("");
      setShowRegisterForm(false);
      return undefined;
    }
    const timer = window.setTimeout(() => {
      runCheck({ skipCache: false });
    }, 500);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, autoCheck, hasInput, autoCheckKey]);

  const optinChannels = useMemo(
    () =>
      Array.isArray(report?.optinChannels) && report.optinChannels.length > 0
        ? report.optinChannels
        : DEFAULT_OPTIN_CHANNELS,
    [report]
  );

  const handleRegister = async (targetItems) => {
    if (!Array.isArray(targetItems) || targetItems.length === 0) {
      notify("warning", "No unregistered numbers to add.");
      return;
    }
    if (!consentConfirmed) {
      notify("warning", "Please tick the consent confirmation checkbox first.");
      return;
    }
    if (!consentReference.trim() || consentReference.trim().length < 3) {
      notify("warning", "Enter consent source/reference (e.g. Website form, WhatsApp reply).");
      return;
    }

    setRegistering(true);
    try {
      const res = await apiClient.post(
        "/whatsapp/opt-in/register-bulk",
        {
          phones: targetItems.map((item) => ({
            phone: item.phone,
            name: item.name || "",
          })),
          optinChannel,
          consentReference: consentReference.trim(),
          consentConfirmed: true,
          configId: configId || undefined,
        },
        { timeout: 120000 }
      );
      const message = res?.message || "Opt-in registration completed.";
      notify("success", message);
      setShowRegisterForm(false);
      setConsentConfirmed(false);
      // Re-check live with skipCache so report immediately reflects the updated state
      await runCheck({ skipCache: true });
    } catch (err) {
      notify(
        "error",
        err?.response?.data?.message || err?.message || "Opt-in registration failed."
      );
    } finally {
      setRegistering(false);
    }
  };

  const handleCopyBucket = () => {
    const rows = report?.[activeBucket] || [];
    const text = rows.map((r) => r.phone || r.raw || "").filter(Boolean).join("\n");
    if (!text) return;
    navigator.clipboard?.writeText(text);
    notify("info", `Copied ${rows.length} number(s).`);
  };

  const handleDownloadReportCsv = () => {
    if (!report) return;
    const header = "Category,Phone,Name,Details\n";
    const escape = (v) => `"${String(v || "").replace(/"/g, '""')}"`;
    const lines = [];
    for (const meta of BUCKET_META) {
      for (const item of report[meta.key] || []) {
        lines.push(
          [
            escape(meta.label),
            escape(item.phone || item.raw || ""),
            escape(item.name || ""),
            escape(item.details || item.reason || item.error || ""),
          ].join(",")
        );
      }
    }
    const blob = new Blob([header + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `whatsapp_optin_report_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // ═══════════════════════════════════════════════════════════
  // SINGLE CONTACT MODE (used inside Add/Edit Contact modal)
  // ═══════════════════════════════════════════════════════════
  if (mode === "single") {
    const digits = String(phone || "").replace(/\D/g, "");
    const status = report?.summary
      ? report.summary.suppressed > 0
        ? "SUPPRESSED"
        : report.summary.optedIn > 0
          ? "OPTED_IN"
          : report.summary.notOptedIn > 0
            ? "NOT_OPTED_IN"
            : report.summary.checkFailed > 0
              ? "CHECK_FAILED"
              : "INVALID"
      : "";
    const singleItem = report?.notOptedIn?.[0] || { phone, name: contactName };

    return (
      <div className="mt-1.5 p-2 rounded-2 border bg-white">
        <div className="d-flex align-items-center justify-content-between gap-2 flex-wrap">
          <div className="d-flex align-items-center gap-1.5 small">
            {checking ? (
              <>
                <Spinner size="sm" color="success" />
                <span className="text-muted">Checking WhatsApp opt-in status...</span>
              </>
            ) : status === "OPTED_IN" ? (
              <>
                <FaCheckCircle className="text-success" size={13} />
                <Badge color="success" pill style={{ fontSize: "10.5px" }}>
                  Opted-in
                </Badge>
                <span className="text-success fw-semibold" style={{ fontSize: "11px" }}>
                  Ready to receive WhatsApp campaigns
                </span>
              </>
            ) : status === "NOT_OPTED_IN" ? (
              <>
                <FaExclamationTriangle className="text-warning" size={13} />
                <Badge color="warning" className="text-dark" pill style={{ fontSize: "10.5px" }}>
                  Not Registered
                </Badge>
                <span className="text-muted" style={{ fontSize: "11px" }}>
                  Opt-in not recorded
                </span>
              </>
            ) : status === "SUPPRESSED" ? (
              <>
                <FaBan className="text-danger" size={13} />
                <Badge color="danger" pill style={{ fontSize: "10.5px" }}>
                  Opted-out / Blocked
                </Badge>
                <span className="text-danger" style={{ fontSize: "11px" }}>
                  Suppressed for account safety
                </span>
              </>
            ) : status === "CHECK_FAILED" ? (
              <span className="text-danger" style={{ fontSize: "11px" }}>
                Could not verify opt-in ({report?.checkFailed?.[0]?.error || "provider error"})
              </span>
            ) : error ? (
              <span className="text-danger" style={{ fontSize: "11px" }}>
                {error}
              </span>
            ) : (
              <span className="text-muted" style={{ fontSize: "11px" }}>
                <FaShieldAlt className="me-1 text-secondary" size={11} />
                Enter a 10+ digit WhatsApp number to auto-check opt-in
              </span>
            )}
          </div>

          <div className="d-flex gap-1 align-items-center">
            {status === "NOT_OPTED_IN" && (
              <Button
                type="button"
                size="sm"
                color="warning"
                className="py-0 px-2 fw-semibold text-dark"
                style={{ fontSize: "10.5px" }}
                onClick={() => setShowRegisterForm((p) => !p)}
              >
                <FaUserPlus size={10} className="me-1" />
                {showRegisterForm ? "Cancel" : "Register Opt-in"}
              </Button>
            )}
            <Button
              type="button"
              size="sm"
              color="light"
              className="border py-0 px-2"
              style={{ fontSize: "10.5px" }}
              disabled={checking || digits.length < 8}
              onClick={() => runCheck({ skipCache: true })}
            >
              <FaSyncAlt size={9} className="me-1" />
              Check
            </Button>
          </div>
        </div>

        {showRegisterForm && status === "NOT_OPTED_IN" && (
          <div className="mt-2 p-2 rounded border bg-warning bg-opacity-10">
            <Row className="g-2">
              <Col xs={12} sm={6}>
                <Label className="small fw-semibold mb-0.5" style={{ fontSize: "10.5px" }}>
                  Consent Channel *
                </Label>
                <Input
                  type="select"
                  bsSize="sm"
                  value={optinChannel}
                  onChange={(e) => setOptinChannel(e.target.value)}
                >
                  {optinChannels.map((ch) => (
                    <option key={ch} value={ch}>
                      {CHANNEL_LABELS[ch] || ch}
                    </option>
                  ))}
                </Input>
              </Col>
              <Col xs={12} sm={6}>
                <Label className="small fw-semibold mb-0.5" style={{ fontSize: "10.5px" }}>
                  Consent Proof / Source *
                </Label>
                <Input
                  bsSize="sm"
                  placeholder="e.g. Website form / WhatsApp Hi"
                  value={consentReference}
                  onChange={(e) => setConsentReference(e.target.value)}
                />
              </Col>
            </Row>
            <div className="form-check mt-2 mb-2">
              <Input
                type="checkbox"
                id={`${confirmCheckboxId}_single`}
                checked={consentConfirmed}
                onChange={(e) => setConsentConfirmed(e.target.checked)}
              />
              <Label
                for={`${confirmCheckboxId}_single`}
                className="form-check-label text-dark"
                style={{ fontSize: "10.5px" }}
              >
                I confirm this recipient gave explicit opt-in consent to receive WhatsApp messages.
              </Label>
            </div>
            <Button
              type="button"
              size="sm"
              color="success"
              className="fw-semibold px-3 py-0.5"
              style={{ fontSize: "11px" }}
              disabled={registering || !consentConfirmed || consentReference.trim().length < 3}
              onClick={() => handleRegister([singleItem])}
            >
              {registering ? <Spinner size="sm" /> : "Confirm & Register Opt-in"}
            </Button>
          </div>
        )}
      </div>
    );
  }

  // ═══════════════════════════════════════════════════════════
  // BULK REPORT MODE (CSV/Excel/JSON/Paste/Group/Individual/Direct)
  // ═══════════════════════════════════════════════════════════
  if (!hasInput && !report && !checking) return null;

  const summary = report?.summary || null;
  const activeRows = report?.[activeBucket] || [];

  return (
    <div className={`border rounded-2 bg-white shadow-xs ${compact ? "p-2 mt-2" : "p-2.5 mt-2"}`}>
      {/* Header row */}
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2">
        <div className="d-flex align-items-center gap-1.5">
          <FaShieldAlt className="text-success" size={13} />
          <strong className="text-dark" style={{ fontSize: "11.5px" }}>
            Opt-in & Account Safety Report
          </strong>
          {report?.providerMode && (
            <Badge
              color={report.providerMode === "ROUTEMOBILE" ? "success" : "secondary"}
              pill
              style={{ fontSize: "9.5px" }}
            >
              {report.providerMode === "ROUTEMOBILE" ? "Live Provider Check" : "Local Opt-in Check"}
            </Badge>
          )}
        </div>
        <div className="d-flex align-items-center gap-1">
          {report && (
            <Button
              type="button"
              size="sm"
              color="light"
              className="border py-0 px-2"
              style={{ fontSize: "10.5px" }}
              onClick={handleDownloadReportCsv}
            >
              <FaDownload size={9} className="me-1" /> CSV Report
            </Button>
          )}
          <Button
            type="button"
            size="sm"
            color="light"
            className="border py-0 px-2 fw-semibold"
            style={{ fontSize: "10.5px" }}
            disabled={checking || !hasInput}
            onClick={() => runCheck({ skipCache: true })}
          >
            {checking ? (
              <>
                <Spinner size="sm" style={{ width: "10px", height: "10px" }} className="me-1" />
                Checking...
              </>
            ) : (
              <>
                <FaSyncAlt size={9} className="me-1" /> Check Opt-in
              </>
            )}
          </Button>
        </div>
      </div>

      {report?.warning && (
        <Alert color="warning" className="py-1 px-2 mb-2" style={{ fontSize: "10.5px" }}>
          {report.warning}
        </Alert>
      )}
      {error && (
        <Alert color="danger" className="py-1 px-2 mb-2" style={{ fontSize: "11px" }}>
          {error}
        </Alert>
      )}

      {checking && !report && (
        <div className="text-center py-2 text-muted small">
          <Spinner size="sm" color="success" className="me-2" />
          Checking opt-in, opted-out, invalid & duplicate numbers...
        </div>
      )}

      {summary && (
        <>
          {/* Summary Metric Tiles */}
          <Row className="g-1 mb-2 text-center">
            {[
              { label: "Total", value: summary.submitted, cls: "text-dark", bg: "bg-light" },
              { label: "Opted-in (Send)", value: summary.willSend, cls: "text-success", bg: "bg-success bg-opacity-10" },
              { label: "Not Registered", value: summary.notOptedIn, cls: "text-warning", bg: "bg-warning bg-opacity-10" },
              { label: "Opted-out", value: summary.suppressed, cls: "text-danger", bg: "bg-danger bg-opacity-10" },
              { label: "Invalid / Dup", value: (summary.invalid || 0) + (summary.duplicates || 0), cls: "text-secondary", bg: "bg-light" },
            ].map((tile) => (
              <Col key={tile.label} xs={6} sm className="px-0.5">
                <div className={`rounded border py-1 px-1 ${tile.bg}`}>
                  <div className={`fw-bold ${tile.cls}`} style={{ fontSize: "14px", lineHeight: 1.1 }}>
                    {Number(tile.value || 0).toLocaleString()}
                  </div>
                  <div className="text-muted" style={{ fontSize: "9.5px" }}>
                    {tile.label}
                  </div>
                </div>
              </Col>
            ))}
          </Row>

          {/* Action bar: Register Not-Registered + Toggle Details */}
          <div className="d-flex justify-content-between align-items-center flex-wrap gap-1.5">
            <div className="d-flex align-items-center gap-1.5 flex-wrap">
              {summary.notOptedIn > 0 && (
                <Button
                  type="button"
                  size="sm"
                  color="warning"
                  className="py-0.5 px-2.5 fw-bold text-dark"
                  style={{ fontSize: "11px" }}
                  onClick={() => setShowRegisterForm((p) => !p)}
                >
                  <FaUserPlus size={10} className="me-1" />
                  {showRegisterForm
                    ? "Close Register Box"
                    : `Register ${summary.notOptedIn} Not-Registered`}
                </Button>
              )}
              {summary.suppressed > 0 && (
                <span className="text-danger fw-semibold" style={{ fontSize: "10.5px" }}>
                  <FaBan size={10} className="me-1" />
                  {summary.suppressed} opted-out blocked safely
                </span>
              )}
              {summary.checkFailed > 0 && (
                <span className="text-secondary fw-semibold" style={{ fontSize: "10.5px" }}>
                  {summary.checkFailed} check failed (retry)
                </span>
              )}
            </div>

            <Button
              type="button"
              size="sm"
              color="link"
              className="p-0 text-decoration-none fw-semibold"
              style={{ fontSize: "11px" }}
              onClick={() => setShowList((p) => !p)}
            >
              {showList ? (
                <>
                  Hide Number Details <FaChevronUp size={9} className="ms-1" />
                </>
              ) : (
                <>
                  View Which Numbers <FaChevronDown size={9} className="ms-1" />
                </>
              )}
            </Button>
          </div>

          {/* Inline Bulk Opt-in Registration Form (Explicit Consent Required) */}
          {showRegisterForm && summary.notOptedIn > 0 && (
            <div className="mt-2 p-2.5 rounded border border-warning bg-warning bg-opacity-10">
              <div className="fw-bold text-dark mb-1" style={{ fontSize: "11.5px" }}>
                Register {summary.notOptedIn} Unregistered Number(s) to Opt-in
              </div>
              <small className="text-muted d-block mb-2" style={{ fontSize: "10.5px" }}>
                Only register numbers that have actually consented. Opted-out / blocked numbers are
                automatically skipped to protect your WhatsApp quality rating.
              </small>
              <Row className="g-2">
                <Col xs={12} sm={6}>
                  <Label className="small fw-semibold mb-0.5" style={{ fontSize: "10.5px" }}>
                    Opt-in Channel *
                  </Label>
                  <Input
                    type="select"
                    bsSize="sm"
                    value={optinChannel}
                    onChange={(e) => setOptinChannel(e.target.value)}
                  >
                    {optinChannels.map((ch) => (
                      <option key={ch} value={ch}>
                        {CHANNEL_LABELS[ch] || ch}
                      </option>
                    ))}
                  </Input>
                </Col>
                <Col xs={12} sm={6}>
                  <Label className="small fw-semibold mb-0.5" style={{ fontSize: "10.5px" }}>
                    Consent Reference / Proof *
                  </Label>
                  <Input
                    bsSize="sm"
                    placeholder="e.g. Website signup / Store form Dec 2026"
                    value={consentReference}
                    onChange={(e) => setConsentReference(e.target.value)}
                  />
                </Col>
              </Row>
              <div className="form-check mt-2 mb-2">
                <Input
                  type="checkbox"
                  id={`${confirmCheckboxId}_bulk`}
                  checked={consentConfirmed}
                  onChange={(e) => setConsentConfirmed(e.target.checked)}
                />
                <Label
                  for={`${confirmCheckboxId}_bulk`}
                  className="form-check-label text-dark"
                  style={{ fontSize: "10.5px" }}
                >
                  I confirm all {summary.notOptedIn} recipient(s) explicitly opted in to receive
                  WhatsApp messages from this business.
                </Label>
              </div>
              <Button
                type="button"
                size="sm"
                color="success"
                className="fw-bold px-3"
                style={{ fontSize: "11px" }}
                disabled={
                  registering || !consentConfirmed || consentReference.trim().length < 3
                }
                onClick={() => handleRegister(report.notOptedIn)}
              >
                {registering ? (
                  <>
                    <Spinner size="sm" className="me-1" /> Registering...
                  </>
                ) : (
                  `Confirm & Register ${report.notOptedIn.length} Number(s)`
                )}
              </Button>
            </div>
          )}

          {/* Expandable Bucket Details Table */}
          {showList && (
            <div className="mt-2 pt-2 border-top">
              <div className="d-flex justify-content-between align-items-center flex-wrap gap-1 mb-1.5">
                <div className="d-flex gap-1 flex-wrap">
                  {BUCKET_META.map((meta) => {
                    const count = summary[meta.key] || 0;
                    const active = activeBucket === meta.key;
                    return (
                      <Button
                        key={meta.key}
                        type="button"
                        size="sm"
                        color={active ? meta.color : "light"}
                        className={`border py-0 px-2 fw-semibold ${
                          active ? (meta.color === "warning" ? "text-dark" : "text-white") : "text-muted"
                        }`}
                        style={{ fontSize: "10px" }}
                        onClick={() => setActiveBucket(meta.key)}
                      >
                        {meta.label} ({count})
                      </Button>
                    );
                  })}
                </div>
                {activeRows.length > 0 && (
                  <Button
                    type="button"
                    size="sm"
                    color="light"
                    className="border py-0 px-2"
                    style={{ fontSize: "10px" }}
                    onClick={handleCopyBucket}
                  >
                    <FaCopy size={9} className="me-1" /> Copy
                  </Button>
                )}
              </div>

              <div className="table-responsive border rounded" style={{ maxHeight: "155px", overflowY: "auto" }}>
                <Table size="sm" hover className="mb-0" style={{ fontSize: "11px" }}>
                  <thead className="table-light sticky-top">
                    <tr>
                      <th style={{ width: "34px" }}>#</th>
                      <th>Phone / Input</th>
                      <th>Name</th>
                      <th>Status / Reason</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeRows.length === 0 ? (
                      <tr>
                        <td colSpan="4" className="text-center text-muted py-2">
                          No numbers in this category.
                        </td>
                      </tr>
                    ) : (
                      activeRows.slice(0, 200).map((row, idx) => (
                        <tr key={`${activeBucket}_${idx}`}>
                          <td className="text-muted">{idx + 1}</td>
                          <td className="font-monospace fw-semibold">{row.phone || row.raw || "—"}</td>
                          <td>{row.name || "—"}</td>
                          <td className="text-muted">
                            {row.details || row.reason || row.error || "—"}
                          </td>
                        </tr>
                      ))
                    )}
                    {activeRows.length > 200 && (
                      <tr>
                        <td colSpan="4" className="text-center text-muted fst-italic py-1">
                          Showing first 200 of {activeRows.length}. Use CSV Report for full list.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </Table>
              </div>
              {report.truncated && (
                <small className="text-muted d-block mt-1" style={{ fontSize: "10px" }}>
                  Detailed list is capped at 2,000 items per category; summary totals are exact.
                </small>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default WhatsappOptInPanel;
