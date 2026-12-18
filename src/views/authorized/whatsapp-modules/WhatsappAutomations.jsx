import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  Col,
  FormGroup,
  Input,
  InputGroup,
  InputGroupText,
  Label,
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
  Nav,
  NavItem,
  NavLink,
  Row,
  Spinner,
  Table,
} from "reactstrap";
import Swal from "sweetalert2";
import {
  FaArrowLeft,
  FaArrowRight,
  FaCalendarAlt,
  FaCheck,
  FaCheckCircle,
  FaChevronRight,
  FaCode,
  FaCopy,
  FaDownload,
  FaEdit,
  FaExclamationTriangle,
  FaEye,
  FaFileAlt,
  FaList,
  FaMobileAlt,
  FaPaperPlane,
  FaPlay,
  FaPlus,
  FaRegCheckCircle,
  FaRegDotCircle,
  FaRocket,
  FaSearch,
  FaShareAlt,
  FaShieldAlt,
  FaSyncAlt,
  FaTrash,
  FaUserCheck,
  FaWhatsapp,
} from "react-icons/fa";
import apiClient, { getApiResponseData } from "@apiService";
import { isAdminOrDevOps } from "../../../utilities/authRole";

const CATEGORY_COLORS = {
  LEAD_GENERATION: "primary",
  SIGN_UP: "info",
  CUSTOMER_SUPPORT: "success",
  APPOINTMENT_BOOKING: "warning",
  SURVEY: "secondary",
  OTHER: "dark",
};

export default function WhatsappAutomations() {
  const [flows, setFlows] = useState([]);
  const [channelHealth, setChannelHealth] = useState(null);
  const [selectedFlow, setSelectedFlow] = useState(null);
  const [activeTab, setActiveTab] = useState("builder"); // 'builder' | 'json' | 'settings' | 'submissions'
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterCategory, setFilterCategory] = useState("ALL");
  const [filterStatus, setFilterStatus] = useState("ALL");

  // Simulator State
  const [simulatorScreenId, setSimulatorScreenId] = useState("");
  const [simulatorScreenHistory, setSimulatorScreenHistory] = useState([]);
  const [simulatorAnswers, setSimulatorAnswers] = useState({});
  const [simulatorSubmitted, setSimulatorSubmitted] = useState(false);
  const [simulatorSubmitting, setSimulatorSubmitting] = useState(false);

  // Send Test Flow Modal State
  const [sendModal, setSendModal] = useState(false);
  const [sendFlowTarget, setSendFlowTarget] = useState(null);
  const [sendRecipient, setSendRecipient] = useState("");
  const [sendLoading, setSendLoading] = useState(false);

  // Submissions Modal State
  const [submissionsModal, setSubmissionsModal] = useState(false);
  const [flowSubmissions, setFlowSubmissions] = useState([]);
  const [loadingSubmissions, setLoadingSubmissions] = useState(false);

  // Flow JSON Editor State
  const [jsonText, setJsonText] = useState("");
  const [jsonError, setJsonError] = useState("");

  // Create Flow Modal
  const [createModal, setCreateModal] = useState(false);
  const [newFlowForm, setNewFlowForm] = useState({
    name: "",
    description: "",
    category: "LEAD_GENERATION",
    template: "cs_mutual",
  });

  // Fetch all flows
  const loadFlows = useCallback(async () => {
    setLoading(true);
    try {
      const response = await apiClient.get("/whatsapp/flows");
      const data = getApiResponseData(response) || [];
      const flowList = Array.isArray(data) ? data : data?.data || [];
      setFlows(flowList);

      if (flowList.length && !selectedFlow) initSelectedFlow(flowList[0]);
    } catch (error) {
      console.error("Failed to load WhatsApp Flows:", error);
      Swal.fire({
        icon: "error",
        title: "Unable to load Flows",
        text: error?.response?.data?.message || error?.message || "Please check backend connection.",
      });
    } finally {
      setLoading(false);
    }
  }, [selectedFlow]);

  useEffect(() => {
    loadFlows();
    apiClient
      .get("/whatsapp/analytics/dashboard")
      .then((res) => {
        const d = getApiResponseData(res) || res?.data;
        if (d?.channelHealth) setChannelHealth(d.channelHealth);
      })
      .catch(() => null);
  }, []);

  const initSelectedFlow = (flowDoc) => {
    if (!flowDoc) return;
    setSelectedFlow(flowDoc);
    setJsonText(JSON.stringify(flowDoc.flowJson || {}, null, 2));
    setJsonError("");

    // Initialize Simulator to initial screen
    const firstScreen = flowDoc.screens?.[0]?.id || "APPLICANTS";
    setSimulatorScreenId(firstScreen);
    setSimulatorScreenHistory([firstScreen]);
    setSimulatorSubmitted(false);

    // Seed default simulator answers from screen default values
    const initAnswers = {};
    (flowDoc.screens || []).forEach((scr) => {
      (scr.layout?.children || []).forEach((c) => {
        if (c.name && c.default !== undefined) {
          initAnswers[c.name] = c.default;
        }
      });
    });
    setSimulatorAnswers(initAnswers);
  };

  // Sync / Re-fetch Flows
  const handleSyncFlows = async () => {
    try {
      setLoading(true);
      await loadFlows();
      Swal.fire({
        icon: "success",
        title: "Flows Synced",
        text: "Flow list refreshed.",
        timer: 1500,
        showConfirmButton: false,
      });
    } finally {
      setLoading(false);
    }
  };

  // Switch Simulator to another Screen
  const handleNavigateSimulator = (targetScreenId) => {
    if (!targetScreenId) return;
    setSimulatorScreenHistory((prev) => [...prev, targetScreenId]);
    setSimulatorScreenId(targetScreenId);
  };

  // Go Back in Simulator
  const handleSimulatorBack = () => {
    if (simulatorScreenHistory.length <= 1) return;
    const nextHistory = [...simulatorScreenHistory];
    nextHistory.pop();
    const prevScreen = nextHistory[nextHistory.length - 1];
    setSimulatorScreenHistory(nextHistory);
    setSimulatorScreenId(prevScreen);
    setSimulatorSubmitted(false);
  };

  // Update a field in Simulator
  const handleSimulatorFieldChange = (fieldName, val) => {
    setSimulatorAnswers((prev) => ({
      ...prev,
      [fieldName]: val,
    }));
  };

  // Final Submit in Simulator
  const handleSimulatorSubmit = async () => {
    if (!selectedFlow) return;
    setSimulatorSubmitting(true);
    try {
      await apiClient.post(`/whatsapp/flows/${selectedFlow._id || selectedFlow.flowId}/submit`, {
        senderNumber: sendRecipient,
        answers: simulatorAnswers,
        source: "test_simulator",
      });
      setSimulatorSubmitted(true);
    } catch (err) {
      console.warn("Simulator submit notice:", err);
      setSimulatorSubmitted(true);
    } finally {
      setSimulatorSubmitting(false);
    }
  };

  // Reset Simulator
  const handleResetSimulator = () => {
    if (!selectedFlow) return;
    const firstScreen = selectedFlow.screens?.[0]?.id || "APPLICANTS";
    setSimulatorScreenId(firstScreen);
    setSimulatorScreenHistory([firstScreen]);
    setSimulatorSubmitted(false);
  };

  // Open Send Test Modal
  const handleOpenSendModal = (flowToTest) => {
    const target = flowToTest || selectedFlow;
    if (!target) return;
    if (!target.providerFlowId || target.status !== "PUBLISHED") {
      Swal.fire({icon:"info",title:"Link a published flow first",text:"Choose Link published flow and enter your WhatsApp Flow ID."});
      return;
    }
    setSendFlowTarget(target);
    setSendModal(true);
  };

  // Send Flow to Mobile Phone via RouteMobile
  const handleDispatchFlowMessage = async () => {
    if (!sendFlowTarget) return;
    const phoneClean = sendRecipient.replace(/\D/g, "");
    if (phoneClean.length < 10) {
      Swal.fire({ icon: "warning", title: "Invalid Phone Number", text: "Please enter a valid 10-digit mobile number." });
      return;
    }

    setSendLoading(true);
    try {
      const response = await apiClient.post(
        `/whatsapp/flows/${sendFlowTarget._id || sendFlowTarget.flowId}/send`,
        {
          recipient: sendRecipient,
        }
      );
      const resData = getApiResponseData(response) || response.data;
      setSendModal(false);
      Swal.fire({
        icon: "success",
        title: "Flow accepted",
        text: response.message || "Delivery is pending.",
      });
    } catch (error) {
      const msg = error?.response?.data?.message || error?.message || "Failed to dispatch WhatsApp flow message.";
      Swal.fire({
        icon: "error",
        title: "Dispatch Notice",
        text: msg,
      });
    } finally {
      setSendLoading(false);
    }
  };

  // Publish Flow
  const handlePublishFlow = async (flowDoc) => {
    const target = flowDoc || selectedFlow;
    if (!target) return;

    const choice = await Swal.fire({
      title:"Link a published flow", input:"text",inputLabel:"WhatsApp Flow ID",
      text:"Use an existing published ID for your primary WhatsApp account.",
      inputValue:target.providerFlowId || "",showCancelButton:true,confirmButtonText:"Link flow",
      inputValidator:v=>/^\d{5,32}$/.test(v.trim()) ? undefined : "Enter the numeric Flow ID.",
    });
    if (!choice.isConfirmed) return;
    try {
      const response = await apiClient.post("/whatsapp/flows/" + (target._id || target.flowId) + "/publish",{providerFlowId:choice.value.trim()});
      Swal.fire({icon:"success",title:"Flow linked",text:response.message});
      if (selectedFlow?._id === target._id) setSelectedFlow(getApiResponseData(response));
      loadFlows();
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "Publish Failed",
        text: err?.response?.data?.message || err?.message || "Failed to publish Flow.",
      });
    }
  };

  // Save Flow JSON Changes
  const handleSaveJson = async () => {
    if (!selectedFlow) return;
    try {
      const parsed = JSON.parse(jsonText);
      setSaving(true);
      const response = await apiClient.put(`/whatsapp/flows/${selectedFlow._id || selectedFlow.flowId}`, {
        flowJson: parsed,
        screens: parsed.screens || selectedFlow.screens,
        routingModel: parsed.routing_model || selectedFlow.routingModel,
      });
      const updated = getApiResponseData(response) || response.data?.data;
      if (updated) setSelectedFlow(updated);
      setJsonError("");
      Swal.fire({
        icon: "success",
        title: "Flow Saved",
        text: "Flow JSON updated successfully.",
        timer: 1500,
        showConfirmButton: false,
      });
    } catch (err) {
      setJsonError(err.message);
      Swal.fire({
        icon: "error",
        title: "Invalid JSON",
        text: "Please verify JSON syntax before saving: " + err.message,
      });
    } finally {
      setSaving(false);
    }
  };

  // View Submissions
  const handleOpenSubmissions = async (flowDoc) => {
    const target = flowDoc || selectedFlow;
    if (!target) return;
    setSubmissionsModal(true);
    setLoadingSubmissions(true);
    try {
      const response = await apiClient.get(`/whatsapp/flows/${target._id || target.flowId}/responses`);
      const data = getApiResponseData(response) || response.data?.data || [];
      setFlowSubmissions(Array.isArray(data) ? data : data?.data || []);
    } catch (err) {
      console.warn("Failed to fetch submissions:", err);
      setFlowSubmissions([]);
    } finally {
      setLoadingSubmissions(false);
    }
  };

  // Create Flow from Modal
  const handleCreateFlow = async () => {
    if (!newFlowForm.name.trim()) {
      Swal.fire({ icon: "warning", title: "Required", text: "Please enter a Flow Name." });
      return;
    }
    setSaving(true);
    try {
      const response = await apiClient.post("/whatsapp/flows", {
        name: newFlowForm.name,
        description: newFlowForm.description,
        categories: [newFlowForm.category],
      });
      const created = getApiResponseData(response) || response.data?.data;
      setCreateModal(false);
      setNewFlowForm({ name: "", description: "", category: "LEAD_GENERATION", template: "cs_mutual" });
      await loadFlows();
      if (created) initSelectedFlow(created);
      Swal.fire({ icon: "success", title: "Flow Created", text: "New WhatsApp Flow created as DRAFT." });
    } catch (err) {
      Swal.fire({ icon: "error", title: "Creation Failed", text: err?.response?.data?.message || err?.message });
    } finally {
      setSaving(false);
    }
  };

  // Filtered Flows
  const filteredFlows = useMemo(() => {
    return flows.filter((f) => {
      const matchesSearch =
        !searchQuery ||
        f.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        f.description?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        f.flowId?.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesCat =
        filterCategory === "ALL" || (f.categories && f.categories.includes(filterCategory));
      const matchesStat = filterStatus === "ALL" || f.status === filterStatus;
      return matchesSearch && matchesCat && matchesStat;
    });
  }, [flows, searchQuery, filterCategory, filterStatus]);

  // Current Screen in Simulator
  const currentSimulatorScreen = useMemo(() => {
    if (!selectedFlow || !Array.isArray(selectedFlow.screens)) return null;
    return (
      selectedFlow.screens.find((s) => s.id === simulatorScreenId) ||
      selectedFlow.screens[0] ||
      null
    );
  }, [selectedFlow, simulatorScreenId]);

  return (
    <div className="telecom-module-wrapper pb-5">
      {/* ── HEADER BANNER ────────────────────────────────────────── */}
      <Card className="border-0 shadow-sm rounded-4 overflow-hidden mb-4 bg-success text-white">
        <CardBody className="p-4 d-flex flex-wrap justify-content-between align-items-center gap-3">
          <div className="d-flex align-items-center gap-3">
            <div className="p-2.5 bg-white bg-opacity-20 rounded-circle text-white shadow-sm">
              <FaWhatsapp size={36} />
            </div>
            <div>
              <div className="d-flex align-items-center gap-2">
                <h3 className="fw-bold text-white mb-0">WhatsApp Flows</h3>
                <Badge color="light" className="text-dark fw-bold px-2.5 py-1 shadow-xs" style={{ fontSize: "11px" }}>
                  Meta Spec v7.1
                </Badge>
              </div>
              <div className="small text-white opacity-85 mt-1">
                Interactive multi-screen native forms, quote calculators &amp; customer surveys on WhatsApp Business.
              </div>
            </div>
          </div>

          <div className="d-flex align-items-center gap-2 flex-wrap">
            <Badge color="light" className="text-dark fw-bold px-3 py-2 shadow-xs d-flex align-items-center gap-1.5" style={{ fontSize: "12px" }}>
              <FaCheckCircle className="text-success" size={13} />
              <span>
                {isAdminOrDevOps() && channelHealth?.provider
                  ? channelHealth.provider
                  : channelHealth?.verifiedName || "WhatsApp Business"}
                {channelHealth?.senderNumber ? ` · +${channelHealth.senderNumber}` : ""}
                {channelHealth?.status === "CONNECTED" ? " · Connected" : " · Not connected"}
              </span>
            </Badge>

            <Button
              color="light"
              className="fw-bold shadow-xs d-flex align-items-center gap-1 text-dark"
              onClick={handleSyncFlows}
              disabled={loading}
            >
              <FaSyncAlt size={12} className={loading ? "fa-spin" : ""} />
              <span>Sync with Meta</span>
            </Button>

            <Button
              color="dark"
              className="fw-bold shadow-sm d-flex align-items-center gap-1 text-white"
              onClick={() => setCreateModal(true)}
            >
              <FaPlus size={12} />
              <span>Create Flow</span>
            </Button>
          </div>
        </CardBody>
      </Card>

      {/* ── METRICS TILES ────────────────────────────────────────── */}
      <Row className="g-3 mb-4">
        <Col xs={6} md={3}>
          <Card className="border-0 shadow-sm rounded-3 h-100 bg-white">
            <CardBody className="p-3 d-flex align-items-center gap-3">
              <div className="p-2.5 rounded-3 bg-success-subtle text-success">
                <FaList size={22} />
              </div>
              <div>
                <div className="small text-muted fw-semibold">Total Flows</div>
                <h4 className="fw-bold mb-0 text-dark">{flows.length}</h4>
              </div>
            </CardBody>
          </Card>
        </Col>

        <Col xs={6} md={3}>
          <Card className="border-0 shadow-sm rounded-3 h-100 bg-white">
            <CardBody className="p-3 d-flex align-items-center gap-3">
              <div className="p-2.5 rounded-3 bg-primary-subtle text-primary">
                <FaCheckCircle size={22} />
              </div>
              <div>
                <div className="small text-muted fw-semibold">Linked flows</div>
                <h4 className="fw-bold mb-0 text-dark">
                  {flows.filter((f) => f.status === "PUBLISHED" && f.providerFlowId).length}
                </h4>
              </div>
            </CardBody>
          </Card>
        </Col>

        <Col xs={6} md={3}>
          <Card className="border-0 shadow-sm rounded-3 h-100 bg-white">
            <CardBody className="p-3 d-flex align-items-center gap-3">
              <div className="p-2.5 rounded-3 bg-info-subtle text-info">
                <FaMobileAlt size={22} />
              </div>
              <div>
                <div className="small text-muted fw-semibold">Screens Configured</div>
                <h4 className="fw-bold mb-0 text-dark">
                  {flows.reduce((sum, f) => sum + (f.screens?.length || 0), 0)}
                </h4>
              </div>
            </CardBody>
          </Card>
        </Col>

        <Col xs={6} md={3}>
          <Card className="border-0 shadow-sm rounded-3 h-100 bg-white">
            <CardBody className="p-3 d-flex align-items-center gap-3">
              <div className="p-2.5 rounded-3 bg-warning-subtle text-warning">
                <FaUserCheck size={22} />
              </div>
              <div>
                <div className="small text-muted fw-semibold">Submissions Captured</div>
                <h4 className="fw-bold mb-0 text-dark">
                  {flows.reduce((sum, f) => sum + (f.responsesCount || f.responses?.length || 0), 0)}
                </h4>
              </div>
            </CardBody>
          </Card>
        </Col>
      </Row>

      {/* ── MAIN STUDIO / GALLERY SECTION ────────────────────────── */}
      <Row className="g-4">
        {/* LEFT COLUMN: Flow Studio / Visual Editor (7 Cols) */}
        <Col xs={12} lg={7} xl={8}>
          {/* FLOW SELECTOR BAR */}
          <Card className="border-0 shadow-sm rounded-4 mb-3 bg-white">
            <CardBody className="p-3">
              <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                <div className="d-flex align-items-center gap-2 flex-grow-1" style={{ maxWidth: "420px" }}>
                  <InputGroup size="sm">
                    <InputGroupText className="bg-light border-end-0">
                      <FaSearch size={12} className="text-muted" />
                    </InputGroupText>
                    <Input
                      type="text"
                      bsSize="sm"
                      placeholder="Search flows..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="border-start-0 bg-light"
                    />
                  </InputGroup>
                </div>

                <div className="d-flex align-items-center gap-2">
                  <Input
                    type="select"
                    bsSize="sm"
                    value={filterCategory}
                    onChange={(e) => setFilterCategory(e.target.value)}
                    className="bg-light border-0 fw-semibold"
                    style={{ width: "160px" }}
                  >
                    <option value="ALL">All Categories</option>
                    <option value="LEAD_GENERATION">Lead Gen</option>
                    <option value="SIGN_UP">Sign Up</option>
                    <option value="SURVEY">Survey / CSAT</option>
                    <option value="APPOINTMENT_BOOKING">Booking</option>
                  </Input>
                </div>
              </div>

              {/* FLOW CARDS CAROUSEL / PILLS */}
              <div className="d-flex gap-2 overflow-auto pb-1" style={{ scrollbarWidth: "thin" }}>
                {filteredFlows.map((fl) => {
                  const isSel = selectedFlow && String(selectedFlow._id) === String(fl._id);
                  return (
                    <div
                      key={fl._id || fl.flowId}
                      onClick={() => initSelectedFlow(fl)}
                      className={`p-2.5 rounded-3 border flex-shrink-0 cursor-pointer transition-all ${
                        isSel
                          ? "border-success bg-success-subtle shadow-xs"
                          : "border-light bg-light hover-bg-white"
                      }`}
                      style={{ minWidth: "220px", maxWidth: "260px" }}
                    >
                      <div className="d-flex justify-content-between align-items-center mb-1">
                        <Badge
                          color={fl.status === "PUBLISHED" ? "success" : "warning"}
                          className="px-2 py-0.5 fw-semibold"
                          style={{ fontSize: "10px" }}
                        >
                          {fl.status}
                        </Badge>
                        <span className="small text-muted" style={{ fontSize: "11px" }}>
                          {fl.screens?.length || 0} screens
                        </span>
                      </div>
                      <div className="fw-bold text-dark text-truncate small" title={fl.name}>
                        {fl.name}
                      </div>
                      <div className="text-muted text-truncate" style={{ fontSize: "11px" }}>
                        CTA: "{fl.ctaText || "Get quote"}"
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardBody>
          </Card>

          {/* ACTIVE FLOW EDITOR CARD */}
          {selectedFlow ? (
            <Card className="border-0 shadow-sm rounded-4 overflow-hidden bg-white">
              <CardHeader className="bg-white border-bottom p-3 d-flex flex-wrap justify-content-between align-items-center gap-2">
                <div>
                  <div className="d-flex align-items-center gap-2">
                    <h5 className="fw-bold text-dark mb-0">{selectedFlow.name}</h5>
                    <Badge color={selectedFlow.status === "PUBLISHED" ? "success" : "warning"}>
                      {selectedFlow.status}
                    </Badge>
                  </div>
                  <div className="small text-muted mt-0.5">
                    ID: <code>{selectedFlow.flowId}</code> · {selectedFlow.screens?.length || 0} screens · {selectedFlow.categories?.[0] || "LEAD_GENERATION"}
                  </div>
                </div>

                <div className="d-flex align-items-center gap-2 flex-wrap">
                  <Button
                    color="primary"
                    size="sm"
                    className="fw-bold d-flex align-items-center gap-1 shadow-xs"
                    onClick={() => handleOpenSendModal(selectedFlow)}
                  >
                    <FaPaperPlane size={11} />
                    <span>Send to Phone</span>
                  </Button>

                  {(
                    <Button
                      color="success"
                      size="sm"
                      className="fw-bold d-flex align-items-center gap-1 text-white shadow-xs"
                      onClick={() => handlePublishFlow(selectedFlow)}
                    >
                      <FaRocket size={11} />
                      <span>{selectedFlow.providerFlowId ? "Relink flow" : "Link published flow"}</span>
                    </Button>
                  )}

                  <Button
                    color="light"
                    size="sm"
                    className="border text-dark d-flex align-items-center gap-1"
                    onClick={() => handleOpenSubmissions(selectedFlow)}
                  >
                    <FaUserCheck size={11} />
                    <span>Leads ({selectedFlow.responsesCount || selectedFlow.responses?.length || 0})</span>
                  </Button>
                </div>
              </CardHeader>

              {/* TABS HEADER */}
              <div className="border-bottom bg-light px-3 pt-2">
                <Nav tabs className="border-0">
                  <NavItem>
                    <NavLink
                      className={`cursor-pointer fw-semibold py-2 px-3 border-0 rounded-top ${
                        activeTab === "builder" ? "active bg-white text-success border-top border-success" : "text-muted"
                      }`}
                      onClick={() => setActiveTab("builder")}
                    >
                      <FaMobileAlt size={12} className="me-1" /> Visual Screens ({selectedFlow.screens?.length || 0})
                    </NavLink>
                  </NavItem>
                  <NavItem>
                    <NavLink
                      className={`cursor-pointer fw-semibold py-2 px-3 border-0 rounded-top ${
                        activeTab === "json" ? "active bg-white text-success border-top border-success" : "text-muted"
                      }`}
                      onClick={() => setActiveTab("json")}
                    >
                      <FaCode size={12} className="me-1" /> Meta Flow JSON
                    </NavLink>
                  </NavItem>
                  <NavItem>
                    <NavLink
                      className={`cursor-pointer fw-semibold py-2 px-3 border-0 rounded-top ${
                        activeTab === "settings" ? "active bg-white text-success border-top border-success" : "text-muted"
                      }`}
                      onClick={() => setActiveTab("settings")}
                    >
                      <FaFileAlt size={12} className="me-1" /> Message & CTA Settings
                    </NavLink>
                  </NavItem>
                </Nav>
              </div>

              <CardBody className="p-3">
                {/* ── TAB 1: VISUAL SCREENS BUILDER ── */}
                {activeTab === "builder" && (
                  <div>
                    {/* SCREEN TIMELINE PILLS */}
                    <Label className="fw-bold small text-muted text-uppercase mb-2">
                      Screen Sequence ({selectedFlow.screens?.length || 0} screens)
                    </Label>
                    <div className="d-flex align-items-center gap-2 overflow-auto pb-3 mb-3 border-bottom" style={{ scrollbarWidth: "thin" }}>
                      {(selectedFlow.screens || []).map((scr, idx) => {
                        const isScrActive = scr.id === simulatorScreenId;
                        return (
                          <div key={scr.id} className="d-flex align-items-center gap-1.5 flex-shrink-0">
                            <Button
                              color={isScrActive ? "success" : "light"}
                              size="sm"
                              className={`rounded-pill px-3 py-1.5 fw-semibold shadow-xs d-flex align-items-center gap-1.5 ${
                                isScrActive ? "text-white" : "text-dark border"
                              }`}
                              onClick={() => {
                                setSimulatorScreenId(scr.id);
                                setSimulatorScreenHistory([scr.id]);
                              }}
                            >
                              <span className="badge bg-white bg-opacity-25 rounded-circle me-0.5" style={{ fontSize: "10px" }}>
                                {idx + 1}
                              </span>
                              <span>{scr.title || scr.id}</span>
                              {scr.terminal && (
                                <Badge color="danger" pill style={{ fontSize: "9px" }}>
                                  End
                                </Badge>
                              )}
                            </Button>
                            {idx < (selectedFlow.screens || []).length - 1 && (
                              <FaChevronRight size={10} className="text-muted" />
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {/* ACTIVE SCREEN DETAILS & COMPONENTS */}
                    {currentSimulatorScreen && (
                      <Card className="border rounded-3 bg-light bg-opacity-50 mb-3">
                        <CardHeader className="bg-white py-2 px-3 d-flex justify-content-between align-items-center">
                          <div className="d-flex align-items-center gap-2">
                            <span className="fw-bold text-dark">{currentSimulatorScreen.title || currentSimulatorScreen.id}</span>
                            <code className="small text-muted">ID: {currentSimulatorScreen.id}</code>
                          </div>
                          {currentSimulatorScreen.terminal && (
                            <Badge color="danger" className="px-2 py-1">
                              Terminal Screen (Submits Flow)
                            </Badge>
                          )}
                        </CardHeader>
                        <CardBody className="p-3">
                          <Label className="fw-bold small text-muted text-uppercase mb-2">
                            Screen UI Components ({currentSimulatorScreen.layout?.children?.length || 0})
                          </Label>

                          <div className="d-flex flex-column gap-2">
                            {(currentSimulatorScreen.layout?.children || []).map((comp, cIdx) => (
                              <div
                                key={cIdx}
                                className="p-2.5 rounded-2 border bg-white d-flex align-items-start justify-content-between gap-3 shadow-2xs"
                              >
                                <div className="d-flex align-items-start gap-2.5 flex-grow-1">
                                  <Badge color="info" className="p-1 px-1.5 mt-0.5 fw-semibold" style={{ fontSize: "10px" }}>
                                    {comp.type}
                                  </Badge>
                                  <div>
                                    <div className="fw-semibold text-dark small">
                                      {comp.label || comp.text || comp.name || "Component"}
                                    </div>
                                    {comp["helper-text"] && (
                                      <div className="small text-muted" style={{ fontSize: "11px" }}>
                                        {comp["helper-text"]}
                                      </div>
                                    )}
                                    {Array.isArray(comp["data-source"]) && (
                                      <div className="d-flex flex-wrap gap-1 mt-1">
                                        {comp["data-source"].map((opt) => (
                                          <span
                                            key={opt.id}
                                            className="badge bg-light text-dark border px-2 py-0.5"
                                            style={{ fontSize: "10px" }}
                                          >
                                            {opt.title}
                                          </span>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                </div>

                                <div className="small text-muted flex-shrink-0">
                                  {comp.required && <Badge color="warning" className="me-1">Required</Badge>}
                                  {comp["on-click-action"]?.name && (
                                    <Badge color="success">
                                      {comp["on-click-action"].name === "navigate"
                                        ? `➔ ${comp["on-click-action"].next?.name}`
                                        : "✓ Complete"}
                                    </Badge>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        </CardBody>
                      </Card>
                    )}
                  </div>
                )}

                {/* ── TAB 2: META FLOW JSON SCHEMA EDITOR ── */}
                {activeTab === "json" && (
                  <div>
                    <div className="d-flex justify-content-between align-items-center mb-2">
                      <Label className="fw-bold small text-muted text-uppercase mb-0">
                        Meta WhatsApp Flow JSON (Schema v7.1)
                      </Label>
                      <div className="d-flex align-items-center gap-1.5">
                        <Button
                          size="sm"
                          color="light"
                          className="border px-2 py-1 text-dark small"
                          onClick={() => {
                            try {
                              const obj = JSON.parse(jsonText);
                              setJsonText(JSON.stringify(obj, null, 2));
                              setJsonError("");
                            } catch (e) {
                              setJsonError(e.message);
                            }
                          }}
                        >
                          <FaCheck size={10} className="me-1" /> Format
                        </Button>
                        <Button
                          size="sm"
                          color="light"
                          className="border px-2 py-1 text-dark small"
                          onClick={() => {
                            navigator.clipboard.writeText(jsonText);
                            Swal.fire({ icon: "success", title: "Copied!", timer: 1000, showConfirmButton: false });
                          }}
                        >
                          <FaCopy size={10} className="me-1" /> Copy
                        </Button>
                        <Button
                          size="sm"
                          color="success"
                          className="px-3 py-1 fw-bold text-white shadow-xs"
                          onClick={handleSaveJson}
                          disabled={saving}
                        >
                          {saving ? <Spinner size="sm" /> : "Save Flow JSON"}
                        </Button>
                      </div>
                    </div>

                    {jsonError && (
                      <div className="alert alert-danger py-1.5 px-3 small mb-2 d-flex align-items-center gap-2">
                        <FaExclamationTriangle />
                        <span>{jsonError}</span>
                      </div>
                    )}

                    <Input
                      type="textarea"
                      rows={18}
                      value={jsonText}
                      onChange={(e) => setJsonText(e.target.value)}
                      className="font-monospace small bg-dark text-light border-0 rounded-3 p-3 shadow-inner"
                      style={{ fontSize: "12px", lineHeight: "1.4" }}
                    />
                  </div>
                )}

                {/* ── TAB 3: MESSAGE & CTA SETTINGS ── */}
                {activeTab === "settings" && (
                  <Row className="g-3">
                    <Col xs={12} sm={6}>
                      <FormGroup>
                        <Label className="fw-bold small text-dark mb-1">WhatsApp Message Header</Label>
                        <Input
                          bsSize="sm"
                          value={selectedFlow.headerText || ""}
                          onChange={(e) => setSelectedFlow({ ...selectedFlow, headerText: e.target.value })}
                          placeholder="e.g. CS Mutual Health Insurance"
                        />
                      </FormGroup>
                    </Col>
                    <Col xs={12} sm={6}>
                      <FormGroup>
                        <Label className="fw-bold small text-dark mb-1">Flow CTA Button Label</Label>
                        <Input
                          bsSize="sm"
                          value={selectedFlow.ctaText || ""}
                          onChange={(e) => setSelectedFlow({ ...selectedFlow, ctaText: e.target.value })}
                          placeholder="e.g. Get quote"
                        />
                      </FormGroup>
                    </Col>
                    <Col xs={12}>
                      <FormGroup>
                        <Label className="fw-bold small text-dark mb-1">Message Body Text</Label>
                        <Input
                          type="textarea"
                          rows={2}
                          bsSize="sm"
                          value={selectedFlow.bodyText || ""}
                          onChange={(e) => setSelectedFlow({ ...selectedFlow, bodyText: e.target.value })}
                          placeholder="Message sent along with the Flow button"
                        />
                      </FormGroup>
                    </Col>
                    <Col xs={12} sm={6}>
                      <FormGroup>
                        <Label className="fw-bold small text-dark mb-1">Message Footer</Label>
                        <Input
                          bsSize="sm"
                          value={selectedFlow.footerText || ""}
                          onChange={(e) => setSelectedFlow({ ...selectedFlow, footerText: e.target.value })}
                          placeholder="e.g. Secured by BeyondSend"
                        />
                      </FormGroup>
                    </Col>
                    <Col xs={12} sm={6}>
                      <FormGroup>
                        <Label className="fw-bold small text-dark mb-1">Flow Data Exchange Endpoint URI</Label>
                        <Input
                          bsSize="sm"
                          value={selectedFlow.endpointUri || ""}
                          onChange={(e) => setSelectedFlow({ ...selectedFlow, endpointUri: e.target.value })}
                          placeholder="https://yourdomain.com/api/v0/whatsapp/flows/data-exchange"
                        />
                      </FormGroup>
                    </Col>
                    <Col xs={12} className="text-end">
                      <Button
                        color="success"
                        className="fw-bold px-4 text-white shadow-xs"
                        size="sm"
                        onClick={async () => {
                          await apiClient.put(`/whatsapp/flows/${selectedFlow._id || selectedFlow.flowId}`, {
                            headerText: selectedFlow.headerText,
                            bodyText: selectedFlow.bodyText,
                            footerText: selectedFlow.footerText,
                            ctaText: selectedFlow.ctaText,
                            endpointUri: selectedFlow.endpointUri,
                          });
                          Swal.fire({ icon: "success", title: "Saved!", timer: 1200, showConfirmButton: false });
                        }}
                      >
                        Save Settings
                      </Button>
                    </Col>
                  </Row>
                )}
              </CardBody>
            </Card>
          ) : (
            <Card className="border-0 shadow-sm rounded-4 p-5 text-center bg-white">
              <FaMobileAlt size={48} className="text-muted mb-3 mx-auto" />
              <h5 className="fw-bold text-dark">No Flow Selected</h5>
              <p className="text-muted small">Choose a flow from above or create a new one to start testing.</p>
            </Card>
          )}
        </Col>

        {/* RIGHT COLUMN: Interactive WhatsApp Phone Simulator (5 Cols) */}
        <Col xs={12} lg={5} xl={4}>
          <div className="sticky-top" style={{ top: "85px" }}>
            {/* SIMULATOR CONTAINER */}
            <div
              className="mx-auto rounded-5 overflow-hidden shadow-lg border border-3 border-dark bg-white"
              style={{
                width: "100%",
                maxWidth: "360px",
                height: "640px",
                display: "flex",
                flexDirection: "column",
              }}
            >
              {/* TOP STATUS BAR */}
              <div
                className="bg-dark text-white px-3 py-1 d-flex justify-content-between align-items-center"
                style={{ fontSize: "11px" }}
              >
                <span>11:59</span>
                <div className="d-flex align-items-center gap-1.5">
                  <FaWhatsapp size={10} className="text-success" />
                  <span>100%</span>
                </div>
              </div>

              {/* WHATSAPP APP BAR */}
              <div
                className="px-3 py-2 text-white d-flex align-items-center justify-content-between"
                style={{ backgroundColor: "#075e54" }}
              >
                <div className="d-flex align-items-center gap-2">
                  <button
                    type="button"
                    onClick={handleSimulatorBack}
                    className="btn btn-sm btn-link text-white p-0 text-decoration-none"
                    disabled={simulatorScreenHistory.length <= 1}
                    style={{ opacity: simulatorScreenHistory.length > 1 ? 1 : 0.4 }}
                  >
                    <FaArrowLeft size={13} />
                  </button>
                  <div
                    className="rounded-circle bg-white text-dark d-flex align-items-center justify-content-center fw-bold"
                    style={{ width: "30px", height: "30px", fontSize: "12px" }}
                  >
                    CS
                  </div>
                  <div>
                    <div className="fw-bold d-flex align-items-center gap-1" style={{ fontSize: "13px" }}>
                      <span>CS Mutual</span>
                      <FaCheckCircle className="text-info" size={11} title="Verified WhatsApp Business" />
                    </div>
                    <div style={{ fontSize: "10px", opacity: 0.85 }}>Business Account</div>
                  </div>
                </div>
                <div className="cursor-pointer" onClick={handleResetSimulator} title="Restart Flow Simulator">
                  <FaSyncAlt size={12} className="text-white opacity-75" />
                </div>
              </div>

              {/* SCREEN SUB-HEADER */}
              {currentSimulatorScreen && !simulatorSubmitted && (
                <div className="bg-light px-3 py-2 border-bottom d-flex align-items-center justify-content-between">
                  <div className="d-flex align-items-center gap-2">
                    {simulatorScreenHistory.length > 1 && (
                      <span
                        className="cursor-pointer text-dark"
                        onClick={handleSimulatorBack}
                        title="Back"
                      >
                        <FaArrowLeft size={11} />
                      </span>
                    )}
                    <span className="fw-bold text-dark small">
                      {currentSimulatorScreen.title || "Form Screen"}
                    </span>
                  </div>
                  <span className="text-muted" style={{ fontSize: "10px" }}>
                    {simulatorScreenHistory.length} of {selectedFlow?.screens?.length || 1}
                  </span>
                </div>
              )}

              {/* FLOW INTERACTIVE BODY */}
              <div
                className="flex-grow-1 p-3 overflow-auto"
                style={{
                  backgroundColor: "#f7f8fa",
                  scrollbarWidth: "none",
                }}
              >
                {simulatorSubmitted ? (
                  /* SUBMITTED SUCCESS SCREEN */
                  <div className="text-center py-5">
                    <div
                      className="mx-auto rounded-circle bg-success text-white d-flex align-items-center justify-content-center mb-3 shadow-sm"
                      style={{ width: "60px", height: "60px" }}
                    >
                      <FaCheck size={28} />
                    </div>
                    <h5 className="fw-bold text-dark mb-1">Application Submitted!</h5>
                    <p className="text-muted small px-3 mb-4">
                      Thank you! Your selections have been submitted to CS Mutual. Your policy document has been generated.
                    </p>
                    <Button
                      color="success"
                      size="sm"
                      className="fw-bold px-3 text-white"
                      onClick={handleResetSimulator}
                    >
                      Restart Flow
                    </Button>
                  </div>
                ) : currentSimulatorScreen ? (
                  /* ACTIVE SCREEN COMPONENTS */
                  <div className="d-flex flex-column gap-3">
                    {(currentSimulatorScreen.layout?.children || []).map((comp, cIdx) => {
                      if (comp.type === "TextHeading") {
                        return (
                          <h6 key={cIdx} className="fw-bold text-dark mb-0" style={{ fontSize: "15px" }}>
                            {comp.text}
                          </h6>
                        );
                      }
                      if (comp.type === "TextSubheading") {
                        return (
                          <div key={cIdx} className="fw-semibold text-secondary small">
                            {comp.text}
                          </div>
                        );
                      }
                      if (comp.type === "TextBody") {
                        return (
                          <div
                            key={cIdx}
                            className="text-dark small"
                            style={{ whiteSpace: "pre-line", fontSize: "12px", lineHeight: "1.4" }}
                          >
                            {comp.text}
                          </div>
                        );
                      }
                      if (comp.type === "TextCaption") {
                        return (
                          <div key={cIdx} className="text-muted" style={{ fontSize: "11px" }}>
                            {comp.text}
                          </div>
                        );
                      }

                      // RADIO BUTTONS GROUP
                      if (comp.type === "RadioButtonsGroup") {
                        const currentVal = simulatorAnswers[comp.name] ?? comp.default;
                        return (
                          <div key={cIdx} className="mb-1">
                            {comp.label && (
                              <Label className="fw-semibold small text-dark mb-1 d-block" style={{ fontSize: "12px" }}>
                                {comp.label} {comp.required && <span className="text-danger">*</span>}
                              </Label>
                            )}
                            <div className="d-flex flex-column gap-1.5">
                              {(comp["data-source"] || []).map((opt) => {
                                const isChecked = currentVal === opt.id;
                                return (
                                  <div
                                    key={opt.id}
                                    onClick={() => handleSimulatorFieldChange(comp.name, opt.id)}
                                    className={`p-2 rounded-2 border cursor-pointer transition-all d-flex align-items-start gap-2 ${
                                      isChecked
                                        ? "bg-success-subtle border-success"
                                        : "bg-white border-light hover-bg-light"
                                    }`}
                                  >
                                    <div className="pt-0.5 text-success">
                                      {isChecked ? <FaRegDotCircle size={14} /> : <FaRegCheckCircle size={14} className="text-muted" />}
                                    </div>
                                    <div className="flex-grow-1">
                                      <div className="fw-semibold text-dark small" style={{ fontSize: "12px" }}>
                                        {opt.title}
                                      </div>
                                      {opt.description && (
                                        <div className="text-muted" style={{ fontSize: "11px" }}>
                                          {opt.description}
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        );
                      }

                      // TEXT INPUT
                      if (comp.type === "TextInput") {
                        const val = simulatorAnswers[comp.name] ?? comp.default ?? "";
                        return (
                          <FormGroup key={cIdx} className="mb-1">
                            {comp.label && (
                              <Label className="fw-semibold small text-dark mb-1" style={{ fontSize: "12px" }}>
                                {comp.label} {comp.required && <span className="text-danger">*</span>}
                              </Label>
                            )}
                            <Input
                              type={comp["input-type"] === "number" ? "number" : "text"}
                              bsSize="sm"
                              value={val}
                              onChange={(e) => handleSimulatorFieldChange(comp.name, e.target.value)}
                              className="bg-white shadow-2xs"
                              style={{ fontSize: "12px" }}
                            />
                            {comp["helper-text"] && (
                              <div className="text-muted mt-0.5" style={{ fontSize: "10px" }}>
                                {comp["helper-text"]}
                              </div>
                            )}
                          </FormGroup>
                        );
                      }

                      // TEXT AREA
                      if (comp.type === "TextArea") {
                        const val = simulatorAnswers[comp.name] ?? comp.default ?? "";
                        return (
                          <FormGroup key={cIdx} className="mb-1">
                            {comp.label && (
                              <Label className="fw-semibold small text-dark mb-1" style={{ fontSize: "12px" }}>
                                {comp.label} {comp.required && <span className="text-danger">*</span>}
                              </Label>
                            )}
                            <Input
                              type="textarea"
                              rows={2}
                              bsSize="sm"
                              value={val}
                              onChange={(e) => handleSimulatorFieldChange(comp.name, e.target.value)}
                              className="bg-white shadow-2xs"
                              style={{ fontSize: "12px" }}
                            />
                            {comp["helper-text"] && (
                              <div className="text-muted mt-0.5" style={{ fontSize: "10px" }}>
                                {comp["helper-text"]}
                              </div>
                            )}
                          </FormGroup>
                        );
                      }

                      // DROPDOWN
                      if (comp.type === "Dropdown") {
                        const val = simulatorAnswers[comp.name] ?? comp.default ?? "";
                        return (
                          <FormGroup key={cIdx} className="mb-1">
                            {comp.label && (
                              <Label className="fw-semibold small text-dark mb-1" style={{ fontSize: "12px" }}>
                                {comp.label} {comp.required && <span className="text-danger">*</span>}
                              </Label>
                            )}
                            <Input
                              type="select"
                              bsSize="sm"
                              value={val}
                              onChange={(e) => handleSimulatorFieldChange(comp.name, e.target.value)}
                              className="bg-white shadow-2xs"
                              style={{ fontSize: "12px" }}
                            >
                              {(comp["data-source"] || []).map((opt) => (
                                <option key={opt.id} value={opt.id}>
                                  {opt.title}
                                </option>
                              ))}
                            </Input>
                            {comp["helper-text"] && (
                              <div className="text-muted mt-0.5" style={{ fontSize: "10px" }}>
                                {comp["helper-text"]}
                              </div>
                            )}
                          </FormGroup>
                        );
                      }

                      // DATE PICKER
                      if (comp.type === "DatePicker") {
                        const val = simulatorAnswers[comp.name] ?? comp.default ?? "2012-04-15";
                        return (
                          <FormGroup key={cIdx} className="mb-1">
                            {comp.label && (
                              <Label className="fw-semibold small text-dark mb-1" style={{ fontSize: "12px" }}>
                                {comp.label} {comp.required && <span className="text-danger">*</span>}
                              </Label>
                            )}
                            <Input
                              type="date"
                              bsSize="sm"
                              value={val}
                              onChange={(e) => handleSimulatorFieldChange(comp.name, e.target.value)}
                              className="bg-white shadow-2xs"
                              style={{ fontSize: "12px" }}
                            />
                          </FormGroup>
                        );
                      }

                      // FOOTER ACTION BUTTON
                      if (comp.type === "Footer") {
                        const action = comp["on-click-action"];
                        const isTerminal = action?.name === "complete" || currentSimulatorScreen.terminal;
                        return (
                          <div key={cIdx} className="mt-3 pt-2">
                            <Button
                              type="button"
                              className="w-100 fw-bold shadow-sm d-flex align-items-center justify-content-center gap-1.5 py-2 text-white"
                              style={{ backgroundColor: "#00a884", border: "none", fontSize: "13px" }}
                              disabled={simulatorSubmitting}
                              onClick={() => {
                                if (isTerminal) {
                                  handleSimulatorSubmit();
                                } else if (action?.name === "navigate" && action.next?.name) {
                                  handleNavigateSimulator(action.next.name);
                                }
                              }}
                            >
                              {simulatorSubmitting ? (
                                <Spinner size="sm" />
                              ) : (
                                <>
                                  <span>{comp.label || "Continue"}</span>
                                  {!isTerminal && <FaArrowRight size={11} />}
                                </>
                              )}
                            </Button>
                            <div className="text-center mt-2 text-muted" style={{ fontSize: "9px" }}>
                              🔒 Managed by {selectedFlow?.headerText || "Business"} · Verified WhatsApp Flow
                            </div>
                          </div>
                        );
                      }

                      return null;
                    })}
                  </div>
                ) : (
                  <div className="text-center py-5 text-muted small">Loading screen...</div>
                )}
              </div>

              {/* BOTTOM TEST BAR */}
              <div className="bg-light p-2 border-top text-center">
                <Button
                  color="success"
                  size="sm"
                  className="w-100 fw-bold text-white shadow-xs d-flex align-items-center justify-content-center gap-1"
                  style={{ fontSize: "12px" }}
                  onClick={() => handleOpenSendModal(selectedFlow)}
                >
                  <FaPaperPlane size={11} />
                  <span>Send Flow to Real WhatsApp</span>
                </Button>
              </div>
            </div>
          </div>
        </Col>
      </Row>

      {/* ── MODAL 1: SEND FLOW MESSAGE ──────────────── */}
      <Modal isOpen={sendModal} toggle={() => setSendModal(false)} centered size="md">
        <ModalHeader toggle={() => setSendModal(false)} className="bg-success text-white py-2.5 px-3">
          <div className="d-flex align-items-center gap-2">
            <FaWhatsapp size={18} />
            <span className="fw-bold">Send Flow to WhatsApp Number</span>
          </div>
        </ModalHeader>
        <ModalBody className="p-3">
          <div className="alert alert-light border small py-2 px-3 mb-3 d-flex align-items-center gap-2">
            <FaCheckCircle className="text-success flex-shrink-0" />
            <span>
              Dispatches the interactive Flow message via <strong>WhatsApp Business Gateway</strong>.
            </span>
          </div>

          <FormGroup className="mb-3">
            <Label className="fw-bold small text-dark mb-1">Target WhatsApp Mobile Number *</Label>
            <InputGroup size="sm">
              <InputGroupText className="bg-light fw-bold">+91</InputGroupText>
              <Input
                bsSize="sm"
                value={sendRecipient}
                onChange={(e) => setSendRecipient(e.target.value)}
                placeholder="e.g. 9977679866"
                required
              />
            </InputGroup>
            <div className="text-muted small mt-1">Recipient will receive an interactive WhatsApp message with the CTA button.</div>
          </FormGroup>

          {sendFlowTarget && (
            <Card className="border bg-light p-3 rounded-3 mb-2">
              <div className="small fw-bold text-dark">{sendFlowTarget.name}</div>
              <div className="small text-muted">{sendFlowTarget.bodyText}</div>
              <div className="mt-2 pt-2 border-top d-flex align-items-center justify-content-between">
                <span className="small text-muted">Flow CTA Button:</span>
                <Badge color="success" className="px-2.5 py-1">
                  {sendFlowTarget.ctaText || "Get quote"}
                </Badge>
              </div>
            </Card>
          )}
        </ModalBody>
        <ModalFooter className="py-2 px-3 bg-light">
          <Button color="secondary" size="sm" outline onClick={() => setSendModal(false)}>
            Cancel
          </Button>
          <Button
            color="success"
            size="sm"
            className="fw-bold px-3 text-white"
            onClick={handleDispatchFlowMessage}
            disabled={sendLoading}
          >
            {sendLoading ? <Spinner size="sm" /> : <><FaPaperPlane size={11} className="me-1" /> Send Now</>}
          </Button>
        </ModalFooter>
      </Modal>

      {/* ── MODAL 2: VIEW CAPTURED SUBMISSIONS (LEADS) ──────────────── */}
      <Modal isOpen={submissionsModal} toggle={() => setSubmissionsModal(false)} centered size="lg">
        <ModalHeader toggle={() => setSubmissionsModal(false)} className="bg-dark text-white py-2.5 px-3">
          <div className="d-flex align-items-center gap-2">
            <FaUserCheck size={16} />
            <span className="fw-bold">Captured Flow Submissions & Leads</span>
          </div>
        </ModalHeader>
        <ModalBody className="p-3">
          {loadingSubmissions ? (
            <div className="text-center py-4">
              <Spinner color="success" />
            </div>
          ) : flowSubmissions.length === 0 ? (
            <div className="text-center py-4 text-muted">
              <p className="mb-0">No submissions recorded yet for this Flow.</p>
              <div className="small mt-1">Submissions appear here when users submit via WhatsApp or the Simulator.</div>
            </div>
          ) : (
            <div className="table-responsive border rounded-3" style={{ maxHeight: "360px", overflowY: "auto" }}>
              <Table size="sm" hover className="mb-0 small align-middle">
                <thead className="table-light">
                  <tr>
                    <th>Date / Time</th>
                    <th>Sender Mobile</th>
                    <th>Source</th>
                    <th>Submitted Answers</th>
                  </tr>
                </thead>
                <tbody>
                  {flowSubmissions.map((sub, sIdx) => (
                    <tr key={sub.responseId || sIdx}>
                      <td className="text-nowrap">{new Date(sub.submittedAt || Date.now()).toLocaleString()}</td>
                      <td className="fw-semibold text-dark">{sub.senderNumber || "Not provided"}</td>
                      <td>
                        <Badge color={sub.source === "whatsapp_client" ? "success" : "info"} style={{ fontSize: "10px" }}>
                          {sub.source}
                        </Badge>
                      </td>
                      <td>
                        <pre className="mb-0 text-muted" style={{ fontSize: "11px", maxHeight: "80px", overflowY: "auto" }}>
                          {JSON.stringify(sub.answers || {}, null, 2)}
                        </pre>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </div>
          )}
        </ModalBody>
        <ModalFooter className="py-2 px-3 bg-light">
          <Button color="secondary" size="sm" onClick={() => setSubmissionsModal(false)}>
            Close
          </Button>
        </ModalFooter>
      </Modal>

      {/* ── MODAL 3: CREATE FLOW MODAL ─────────────────────────────── */}
      <Modal isOpen={createModal} toggle={() => setCreateModal(false)} centered size="md">
        <ModalHeader toggle={() => setCreateModal(false)} className="bg-success text-white py-2.5 px-3">
          <div className="d-flex align-items-center gap-2">
            <FaPlus size={14} />
            <span className="fw-bold">Create New WhatsApp Flow</span>
          </div>
        </ModalHeader>
        <ModalBody className="p-3">
          <FormGroup className="mb-2">
            <Label className="fw-bold small text-dark mb-1">Flow Name *</Label>
            <Input
              bsSize="sm"
              placeholder="e.g. Health Insurance Quote Flow"
              value={newFlowForm.name}
              onChange={(e) => setNewFlowForm({ ...newFlowForm, name: e.target.value })}
              required
            />
          </FormGroup>

          <FormGroup className="mb-2">
            <Label className="fw-bold small text-dark mb-1">Description</Label>
            <Input
              bsSize="sm"
              placeholder="Brief description of this interactive flow"
              value={newFlowForm.description}
              onChange={(e) => setNewFlowForm({ ...newFlowForm, description: e.target.value })}
            />
          </FormGroup>

          <FormGroup className="mb-3">
            <Label className="fw-bold small text-dark mb-1">Category</Label>
            <Input
              type="select"
              bsSize="sm"
              value={newFlowForm.category}
              onChange={(e) => setNewFlowForm({ ...newFlowForm, category: e.target.value })}
            >
              <option value="LEAD_GENERATION">Lead Generation</option>
              <option value="SIGN_UP">Sign Up / Registration</option>
              <option value="SURVEY">Customer Survey & CSAT</option>
              <option value="APPOINTMENT_BOOKING">Appointment Booking</option>
              <option value="CUSTOMER_SUPPORT">Customer Support</option>
              <option value="OTHER">Other</option>
            </Input>
          </FormGroup>
        </ModalBody>
        <ModalFooter className="py-2 px-3 bg-light">
          <Button color="secondary" size="sm" outline onClick={() => setCreateModal(false)}>
            Cancel
          </Button>
          <Button color="success" size="sm" className="fw-bold text-white px-3" onClick={handleCreateFlow} disabled={saving}>
            {saving ? <Spinner size="sm" /> : "Create Flow"}
          </Button>
        </ModalFooter>
      </Modal>
    </div>
  );
}
