import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Col, Row } from "@/components/ui/grid";
import { FormGroup, Label } from "@/components/ui/form";
import { Input, InputGroup, InputGroupText } from "@/components/ui/input";
import { Nav, NavItem, NavLink } from "@/components/ui/navigation";
import { Spinner } from "@/components/ui/feedback";
import { Table } from "@/components/ui/table";
import Swal from "sweetalert2";
import { toast } from "@/utilities/WPToast";
import WhatsappFlowCanvas from "./WhatsappFlowCanvas";
import {
  ArrowLeft as FaArrowLeft,
  ArrowRight as FaArrowRight,
  Camera as FaCamera,
  Calendar as FaCalendarAlt,
  Check as FaCheck,
  CircleCheck as FaCheckCircle,
  ChevronRight as FaChevronRight,
  Code as FaCode,
  Copy as FaCopy,
  Download as FaDownload,
  SquarePen as FaEdit,
  TriangleAlert as FaExclamationTriangle,
  Eye as FaEye,
  FileText as FaFileAlt,
  GitBranch,
  List as FaList,
  Mic as FaMic,
  Smartphone as FaMobileAlt,
  Paperclip as FaPaperclip,
  Send as FaPaperPlane,
  Smile as FaSmile,
  Play as FaPlay,
  Plus as FaPlus,
  CircleCheck as FaRegCheckCircle,
  CircleDot as FaRegDotCircle,
  Rocket as FaRocket,
  Search as FaSearch,
  Share2 as FaShareAlt,
  ShieldCheck as FaShieldAlt,
  RefreshCw as FaSyncAlt,
  Trash as FaTrash,
  UserCheck as FaUserCheck
} from "lucide-react";
import {
  WhatsappMark as FaWhatsapp
} from "@/components/common/BrandMarks";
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

const isTriggerScreen = (screen) => {
  const children = screen?.layout?.children || [];
  return (
    screen?.meta?.kind === "trigger" ||
    (children.length > 0 && children.every((component) => component.meta?.preset === "trigger"))
  );
};

const getSimulatorScreens = (flow) =>
  (Array.isArray(flow?.screens) ? flow.screens : []).filter((screen) => !isTriggerScreen(screen));

const getSimulatorDefaultAnswers = (flow) =>
  (Array.isArray(flow?.screens) ? flow.screens : []).reduce((answers, screen) => {
    (screen.layout?.children || []).forEach((component) => {
      if (component.name && component.default !== undefined) answers[component.name] = component.default;
    });
    return answers;
  }, {});

const getMissingRequiredField = (screen, answers) =>
  (screen?.layout?.children || []).find((component) => {
    if (!component.required || !component.name) return false;
    const value = answers[component.name] ?? component.default;
    return value == null || value === "" || (Array.isArray(value) && value.length === 0);
  });

export default function WhatsappAutomations() {
  const [flows, setFlows] = useState([]);
  const [channelHealth, setChannelHealth] = useState(null);
  const [selectedFlow, setSelectedFlow] = useState(null);
  const [activeTab, setActiveTab] = useState("canvas"); // 'canvas' | 'builder' | 'json' | 'settings' | 'leads'
  const [showFlowList, setShowFlowList] = useState(true);
  const [showSimulator, setShowSimulator] = useState(false);
  const [canvasFullscreen, setCanvasFullscreen] = useState(false);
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
  const [simulatorSubmitError, setSimulatorSubmitError] = useState("");
  const [simulatorTime, setSimulatorTime] = useState(() => new Date());

  // Send Test Flow Modal State
  const [sendModal, setSendModal] = useState(false);
  const [sendFlowTarget, setSendFlowTarget] = useState(null);
  const [sendRecipient, setSendRecipient] = useState("");
  const [sendLoading, setSendLoading] = useState(false);

  // Submissions / Leads State (in-page Leads tab)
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
      toast.error(error?.response?.data?.message || error?.message || "Please check backend connection.", {
        title: "Unable to load flows",
        action: { label: "Retry", onClick: () => loadFlows() },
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

  useEffect(() => {
    const timerId = window.setInterval(() => setSimulatorTime(new Date()), 60_000);
    return () => window.clearInterval(timerId);
  }, []);

  const initSelectedFlow = (flowDoc) => {
    if (!flowDoc) return;
    setSelectedFlow(flowDoc);
    setFlowSubmissions([]);
    setJsonText(JSON.stringify(flowDoc.flowJson || {}, null, 2));
    setJsonError("");

    // Initialize Simulator to initial screen
    const firstScreen = getSimulatorScreens(flowDoc)[0]?.id || "";
    setSimulatorScreenId(firstScreen);
    setSimulatorScreenHistory(firstScreen ? [firstScreen] : []);
    setSimulatorSubmitted(false);
    setSimulatorSubmitError("");

    setSimulatorAnswers(getSimulatorDefaultAnswers(flowDoc));
  };

  // Sync / Re-fetch Flows
  const handleSyncFlows = async () => {
    try {
      setLoading(true);
      await loadFlows();
      toast.success("Flow list refreshed from server.", {
        title: "Flows Synced",
        action: { label: "View Canvas", onClick: () => setActiveTab("canvas") },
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
    setSimulatorSubmitError("");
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
    setSimulatorSubmitError("");
  };

  // Update a field in Simulator
  const handleSimulatorFieldChange = (fieldName, val) => {
    setSimulatorAnswers((prev) => ({
      ...prev,
      [fieldName]: val,
    }));
    setSimulatorSubmitError("");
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
      setSimulatorSubmitError(
        err?.response?.data?.message || err?.message || "The flow could not be submitted. Please try again."
      );
    } finally {
      setSimulatorSubmitting(false);
    }
  };

  // Reset Simulator
  const handleResetSimulator = () => {
    if (!selectedFlow) return;
    const firstScreen = getSimulatorScreens(selectedFlow)[0]?.id || "";
    setSimulatorScreenId(firstScreen);
    setSimulatorScreenHistory(firstScreen ? [firstScreen] : []);
    setSimulatorAnswers(getSimulatorDefaultAnswers(selectedFlow));
    setSimulatorSubmitted(false);
    setSimulatorSubmitError("");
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
      toast.success("Flow JSON updated successfully.", {
        title: "Flow Saved",
        action: { label: "View Canvas", onClick: () => setActiveTab("canvas") },
      });
    } catch (err) {
      setJsonError(err.message);
      toast.error("Please verify JSON syntax before saving: " + err.message, {
        title: "Invalid JSON",
      });
    } finally {
      setSaving(false);
    }
  };

  // View Submissions (in-page Leads tab — no modal)
  const handleOpenSubmissions = async (flowDoc) => {
    const target = flowDoc || selectedFlow;
    if (!target) return;
    setActiveTab("leads");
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

  // Sync updated screens & flowJson into local studio state
  const syncFlowScreens = useCallback((updater, extra = {}) => {
    setSelectedFlow((prev) => {
      if (!prev) return prev;
      const nextScreens = typeof updater === "function" ? updater(prev.screens || []) : updater;
      const nextFlowJson = {
        ...(prev.flowJson || { version: "7.1" }),
        screens: nextScreens,
      };
      setJsonText(JSON.stringify(nextFlowJson, null, 2));
      setJsonError("");
      return {
        ...prev,
        ...extra,
        screens: nextScreens,
        flowJson: nextFlowJson,
      };
    });
  }, []);

  const handleRenameFlow = (newName) => {
    setSelectedFlow((prev) => (prev ? { ...prev, name: newName } : prev));
  };

  const handleAddComponentToScreen = (screenId, component) => {
    syncFlowScreens((current) =>
      current.map((scr) => {
        if (scr.id !== screenId) return scr;
        const existing = Array.isArray(scr.layout?.children) ? scr.layout.children : [];
        return {
          ...scr,
          layout: {
            ...(scr.layout || { type: "SingleColumnLayout" }),
            children: [...existing, component],
          },
        };
      })
    );
    setSimulatorSubmitError("");
    setSimulatorScreenId(screenId);
    setSimulatorScreenHistory([screenId]);
    setSimulatorSubmitted(false);
  };

  const handleAddScreen = () => {
    const nextIdx = (selectedFlow?.screens?.length || 0) + 1;
    const newId = `SCREEN_${nextIdx}`;
    const newScreen = {
      id: newId,
      title: `Step ${nextIdx}`,
      terminal: false,
      layout: {
        type: "SingleColumnLayout",
        children: [
          { type: "TextHeading", text: `Step ${nextIdx}` },
          { type: "TextBody", text: "Add instructions or fields from the left component palette." },
        ],
      },
    };
    syncFlowScreens((current) => [...current, newScreen]);
    setSimulatorScreenId(newId);
    setSimulatorScreenHistory([newId]);
    setSimulatorSubmitted(false);
    setSimulatorSubmitError("");
  };

  const handleAddNodeFromDrop = ({ id, title, kind, component, sourceId }) => {
    const newScreen = {
      id,
      title,
      terminal: false,
      meta: { kind },
      layout: {
        type: "SingleColumnLayout",
        children: component ? [component] : [{ type: "TextBody", text: title }],
      },
    };
    setSelectedFlow((prev) => {
      if (!prev) return prev;
      const nextScreens = [...(prev.screens || []), newScreen];
      const nextRouting = { ...(prev.routingModel || prev.flowJson?.routing_model || {}) };
      if (sourceId && nextScreens.some((s) => s.id === sourceId)) {
        nextRouting[sourceId] = Array.from(new Set([...(nextRouting[sourceId] || []), id]));
      }
      const nextFlowJson = {
        ...(prev.flowJson || { version: "7.1" }),
        routing_model: nextRouting,
        screens: nextScreens,
      };
      setJsonText(JSON.stringify(nextFlowJson, null, 2));
      setJsonError("");
      return { ...prev, screens: nextScreens, routingModel: nextRouting, flowJson: nextFlowJson };
    });
    setSimulatorScreenId(id);
    setSimulatorScreenHistory([id]);
    setSimulatorSubmitted(false);
    setSimulatorSubmitError("");
    return id;
  };

  const handleDuplicateScreen = (screenId) => {
    const original = (selectedFlow?.screens || []).find((s) => s.id === screenId);
    if (!original) return;
    const copyId = `${screenId}_COPY_${Date.now().toString(36).slice(-3).toUpperCase()}`;
    const cloned = {
      ...JSON.parse(JSON.stringify(original)),
      id: copyId,
      title: `${original.title || original.id} (Copy)`,
    };
    syncFlowScreens((current) => [...current, cloned]);
    setSimulatorScreenId(copyId);
    setSimulatorScreenHistory([copyId]);
    setSimulatorSubmitted(false);
    setSimulatorSubmitError("");
    toast.success("Node duplicated on canvas.", { title: "Duplicated" });
  };

  const handleConnectScreens = (sourceId, targetId) => {
    if (!sourceId || !targetId || sourceId === targetId) return;
    setSelectedFlow((prev) => {
      if (!prev) return prev;
      const nextRouting = { ...(prev.routingModel || prev.flowJson?.routing_model || {}) };
      nextRouting[sourceId] = Array.from(new Set([...(nextRouting[sourceId] || []), targetId]));
      const nextFlowJson = { ...(prev.flowJson || { version: "7.1" }), routing_model: nextRouting };
      setJsonText(JSON.stringify(nextFlowJson, null, 2));
      return { ...prev, routingModel: nextRouting, flowJson: nextFlowJson };
    });
    toast.success(`Connected ${sourceId} → ${targetId}`, { title: "Edge Created" });
  };

  const handleDisconnectScreens = (sourceId, targetId) => {
    setSelectedFlow((prev) => {
      if (!prev) return prev;
      const nextRouting = { ...(prev.routingModel || prev.flowJson?.routing_model || {}) };
      if (Array.isArray(nextRouting[sourceId])) {
        nextRouting[sourceId] = nextRouting[sourceId].filter((t) => t !== targetId);
      }
      const nextScreens = (prev.screens || []).map((scr) => {
        if (scr.id !== sourceId) return scr;
        const children = (scr.layout?.children || []).map((comp) => {
          if (comp?.["on-click-action"]?.next?.name === targetId) {
            return { ...comp, "on-click-action": { ...comp["on-click-action"], next: undefined } };
          }
          return comp;
        });
        return { ...scr, layout: { ...(scr.layout || {}), children } };
      });
      const nextFlowJson = { ...(prev.flowJson || { version: "7.1" }), routing_model: nextRouting, screens: nextScreens };
      setJsonText(JSON.stringify(nextFlowJson, null, 2));
      return { ...prev, screens: nextScreens, routingModel: nextRouting, flowJson: nextFlowJson };
    });
  };

  const handleUpdateComponent = (screenId, compIdx, updatedComp) => {
    syncFlowScreens((current) =>
      current.map((scr) => {
        if (scr.id !== screenId) return scr;
        const nextChildren = [...(scr.layout?.children || [])];
        nextChildren[compIdx] = updatedComp;
        return { ...scr, layout: { ...(scr.layout || { type: "SingleColumnLayout" }), children: nextChildren } };
      })
    );
  };

  const handleDeleteScreen = (screenId) => {
    const current = selectedFlow?.screens || [];
    if (current.length <= 1) return;
    const remaining = current.filter((s) => s.id !== screenId);
    syncFlowScreens(remaining);
    if (simulatorScreenId === screenId && remaining[0]) {
      setSimulatorScreenId(remaining[0].id);
      setSimulatorScreenHistory([remaining[0].id]);
      setSimulatorSubmitError("");
    }
  };

  const handleSaveCurrentFlow = async () => {
    if (!selectedFlow) return;
    try {
      setSaving(true);
      const parsedJson = jsonText ? JSON.parse(jsonText) : selectedFlow.flowJson;
      const response = await apiClient.put(`/whatsapp/flows/${selectedFlow._id || selectedFlow.flowId}`, {
        name: selectedFlow.name,
        flowJson: { ...(parsedJson || {}), screens: selectedFlow.screens },
        screens: selectedFlow.screens,
        routingModel: parsedJson?.routing_model || selectedFlow.routingModel,
        headerText: selectedFlow.headerText,
        bodyText: selectedFlow.bodyText,
        footerText: selectedFlow.footerText,
        ctaText: selectedFlow.ctaText,
        endpointUri: selectedFlow.endpointUri,
      });
      const updated = getApiResponseData(response) || response.data?.data;
      if (updated) {
        setSelectedFlow(updated);
        setFlows((prev) => prev.map((f) => (String(f._id) === String(updated._id) ? updated : f)));
      }
      setJsonError("");
      toast.success("Canvas, screens, and settings saved.", {
        title: "Flow Saved",
        action: {
          label: "Preview Phone",
          onClick: () => {
            setShowSimulator(true);
            setActiveTab("builder");
          },
        },
      });
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || "Please verify your flow before saving.", {
        title: "Save Failed",
        action: { label: "Retry", onClick: () => handleSaveCurrentFlow() },
      });
    } finally {
      setSaving(false);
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
      toast.success("New WhatsApp Flow created as DRAFT.", {
        title: "Flow Created",
        action: { label: "Open Canvas", onClick: () => setActiveTab("canvas") },
      });
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || "Failed to create flow.", {
        title: "Creation Failed",
      });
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
  const simulatorScreens = useMemo(() => getSimulatorScreens(selectedFlow), [selectedFlow]);
  const currentSimulatorScreen = useMemo(() => {
    if (!simulatorScreens.length) return null;
    return (
      simulatorScreens.find((screen) => screen.id === simulatorScreenId) ||
      simulatorScreens[0]
    );
  }, [simulatorScreens, simulatorScreenId]);

  return (
    <div className="telecom-module-wrapper tw:pb-4!">
      {/* ── COMPACT UNIFIED HEADER BAR ────────────────────────────── */}
      <header className="bs-page-bar">
        <div className="bs-page-bar-left">
          <span className="bs-page-bar-icon" aria-hidden="true">
            <FaWhatsapp size={19} />
          </span>
          <div className="tw:min-w-0!">
            <div className="bs-page-bar-title-row">
              <h1 className="bs-page-bar-title">WhatsApp Flows</h1>
              <Badge color="light" className="border text-secondary tw:font-semibold!" style={{ fontSize: "10.5px" }}>
                Meta Spec v7.1
              </Badge>
            </div>
            <p className="bs-page-bar-sub">
              Interactive multi-screen native forms, quote calculators &amp; customer surveys on WhatsApp Business.
            </p>
          </div>
        </div>

        <div className="bs-page-bar-actions">
          <span className={`bs-conn-pill ${channelHealth?.status === "CONNECTED" ? "" : "is-offline"}`}>
            <FaCheckCircle size={12} />
            <span>
              {isAdminOrDevOps() && channelHealth?.provider
                ? channelHealth.provider
                : channelHealth?.verifiedName || "WhatsApp Business"}
              {channelHealth?.senderNumber ? ` · +${channelHealth.senderNumber}` : ""}
              {channelHealth?.status === "CONNECTED" ? " · Connected" : " · Not connected"}
            </span>
          </span>

          <Button
            color="light"
            size="sm"
            className="border"
            onClick={handleSyncFlows}
            disabled={loading}
          >
            <FaSyncAlt size={12} className={loading ? "tw:animate-spin" : ""} />
            <span>Sync with Meta</span>
          </Button>

          <Button
            color="success"
            size="sm"
            onClick={() => setCreateModal((open) => !open)}
          >
            <FaPlus size={12} />
            <span>{createModal ? "Close Form" : "Create Flow"}</span>
          </Button>
        </div>
      </header>

      {/* ── IN-PAGE CREATE FLOW FORM (No Modal) ─────────────────── */}
      {createModal && (
        <Card className="border tw:shadow-sm! tw:rounded-xl! tw:mb-3! bg-white">
          <CardHeader className="tw:py-2! tw:px-3.5! tw:flex! tw:justify-between! tw:items-center!">
            <div className="tw:flex! tw:items-center! tw:gap-2! tw:font-bold!">
              <FaPlus size={13} className="text-success" />
              <span>Create New WhatsApp Flow</span>
            </div>
            <Button color="light" size="sm" onClick={() => setCreateModal(false)}>Cancel</Button>
          </CardHeader>
          <CardBody className="tw:p-3!">
            <Row className="grid-space-2 tw:items-end!">
              <Col xs={12} md={4}>
                <FormGroup className="tw:mb-0!">
                  <Label className="tw:font-semibold! small tw:mb-1!">Flow Name *</Label>
                  <Input
                    bsSize="sm"
                    placeholder="e.g. Health Insurance Quote Flow"
                    value={newFlowForm.name}
                    onChange={(e) => setNewFlowForm({ ...newFlowForm, name: e.target.value })}
                    required
                  />
                </FormGroup>
              </Col>
              <Col xs={12} md={4}>
                <FormGroup className="tw:mb-0!">
                  <Label className="tw:font-semibold! small tw:mb-1!">Description</Label>
                  <Input
                    bsSize="sm"
                    placeholder="Brief description of this flow"
                    value={newFlowForm.description}
                    onChange={(e) => setNewFlowForm({ ...newFlowForm, description: e.target.value })}
                  />
                </FormGroup>
              </Col>
              <Col xs={12} sm={6} md={2}>
                <FormGroup className="tw:mb-0!">
                  <Label className="tw:font-semibold! small tw:mb-1!">Category</Label>
                  <Input
                    type="select"
                    bsSize="sm"
                    value={newFlowForm.category}
                    onChange={(e) => setNewFlowForm({ ...newFlowForm, category: e.target.value })}
                  >
                    <option value="LEAD_GENERATION">Lead Generation</option>
                    <option value="SIGN_UP">Sign Up</option>
                    <option value="SURVEY">Survey &amp; CSAT</option>
                    <option value="APPOINTMENT_BOOKING">Booking</option>
                    <option value="CUSTOMER_SUPPORT">Support</option>
                    <option value="OTHER">Other</option>
                  </Input>
                </FormGroup>
              </Col>
              <Col xs={12} sm={6} md={2}>
                <Button color="success" size="sm" className="tw:w-full! tw:font-bold! text-white" onClick={handleCreateFlow} disabled={saving}>
                  {saving ? <Spinner size="sm" /> : "Create Flow"}
                </Button>
              </Col>
            </Row>
          </CardBody>
        </Card>
      )}

      {/* ── IN-PAGE SEND FLOW PANEL (No Modal) ──────────────────── */}
      {sendModal && sendFlowTarget && (
        <Card className="border border-success border-opacity-50 tw:shadow-sm! tw:rounded-xl! tw:mb-3! bg-white">
          <CardHeader className="tw:py-2! tw:px-3.5! tw:flex! tw:justify-between! tw:items-center!">
            <div className="tw:flex! tw:items-center! tw:gap-2! tw:font-bold!">
              <FaWhatsapp size={16} className="text-success" />
              <span>Send &ldquo;{sendFlowTarget.name}&rdquo; to WhatsApp</span>
            </div>
            <Button color="light" size="sm" onClick={() => setSendModal(false)}>Close</Button>
          </CardHeader>
          <CardBody className="tw:p-3!">
            <Row className="grid-space-2 tw:items-end!">
              <Col xs={12} md={5}>
                <Label className="tw:font-semibold! small tw:mb-1!">Target WhatsApp Mobile Number *</Label>
                <InputGroup size="sm">
                  <InputGroupText className="tw:font-bold!">+91</InputGroupText>
                  <Input
                    bsSize="sm"
                    value={sendRecipient}
                    onChange={(e) => setSendRecipient(e.target.value)}
                    placeholder="e.g. 9977679866"
                    required
                  />
                </InputGroup>
              </Col>
              <Col xs={12} md={4}>
                <div className="small text-muted">
                  CTA: <Badge color="success">{sendFlowTarget.ctaText || "Get quote"}</Badge>
                  {" · "}Dispatches via WhatsApp Business Gateway.
                </div>
              </Col>
              <Col xs={12} md={3} className="tw:flex! tw:gap-2! tw:justify-end!">
                <Button color="light" size="sm" onClick={() => setSendModal(false)}>Cancel</Button>
                <Button
                  color="success"
                  size="sm"
                  className="tw:font-bold! tw:px-4! text-white"
                  onClick={handleDispatchFlowMessage}
                  disabled={sendLoading}
                >
                  {sendLoading ? <Spinner size="sm" /> : <><FaPaperPlane size={11} className="tw:me-1!" /> Send Now</>}
                </Button>
              </Col>
            </Row>
          </CardBody>
        </Card>
      )}

      {/* ── COMPACT METRICS STRIP ────────────────────────────────── */}
      <section className="bs-metric-strip" aria-label="Flow summary metrics">
        <div className="bs-metric-box">
          <div>
            <div className="bs-metric-box-label">Total Flows</div>
            <div className="bs-metric-box-value">{flows.length}</div>
          </div>
          <span className="bs-metric-box-icon" aria-hidden="true"><FaList size={16} /></span>
        </div>

        <div className="bs-metric-box">
          <div>
            <div className="bs-metric-box-label">Linked Flows</div>
            <div className="bs-metric-box-value">
              {flows.filter((f) => f.status === "PUBLISHED" && f.providerFlowId).length}
            </div>
          </div>
          <span className="bs-metric-box-icon" aria-hidden="true"><FaCheckCircle size={16} /></span>
        </div>

        <div className="bs-metric-box">
          <div>
            <div className="bs-metric-box-label">Screens Configured</div>
            <div className="bs-metric-box-value">
              {flows.reduce((sum, f) => sum + (f.screens?.length || 0), 0)}
            </div>
          </div>
          <span className="bs-metric-box-icon" aria-hidden="true"><FaMobileAlt size={16} /></span>
        </div>

        <div className="bs-metric-box">
          <div>
            <div className="bs-metric-box-label">Submissions Captured</div>
            <div className="bs-metric-box-value">
              {flows.reduce((sum, f) => sum + (f.responsesCount || f.responses?.length || 0), 0)}
            </div>
          </div>
          <span className="bs-metric-box-icon" aria-hidden="true"><FaUserCheck size={16} /></span>
        </div>
      </section>

      {/* ── MAIN STUDIO / GALLERY SECTION ────────────────────────── */}
      <Row className="grid-space-2">
        {/* LEFT COLUMN: Flow Studio / Visual Editor */}
        <Col xs={12} lg={showSimulator ? 8 : 12} xl={showSimulator ? 9 : 12}>
          {/* FLOW SELECTOR BAR */}
          {showFlowList && <Card className="border tw:shadow-xs! tw:rounded-xl! tw:mb-2! bg-white">
            <CardBody className="tw:p-2.5!">
              <div className="tw:flex! tw:flex-wrap! tw:justify-between! tw:items-center! tw:gap-2! tw:mb-2!">
                <div className="tw:flex! tw:items-center! tw:gap-2! tw:grow!" style={{ maxWidth: "420px" }}>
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

                <div className="tw:flex! tw:items-center! tw:gap-2!">
                  <Input
                    type="select"
                    bsSize="sm"
                    value={filterCategory}
                    onChange={(e) => setFilterCategory(e.target.value)}
                    className="bg-light border-0 tw:font-semibold!"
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
              <div className="tw:flex! tw:gap-2! tw:overflow-auto! tw:pb-1!" style={{ scrollbarWidth: "thin" }}>
                {filteredFlows.map((fl) => {
                  const isSel = selectedFlow && String(selectedFlow._id) === String(fl._id);
                  return (
                    <div
                      key={fl._id || fl.flowId}
                      onClick={() => initSelectedFlow(fl)}
                      className={`tw:p-2.5! tw:rounded-lg! border tw:shrink-0! tw:cursor-pointer! transition-all ${
                        isSel
                          ? "border-success bg-success-subtle tw:shadow-xs!"
                          : "border-light bg-light hover-bg-white"
                      }`}
                      style={{ minWidth: "220px", maxWidth: "260px" }}
                    >
                      <div className="tw:flex! tw:justify-between! tw:items-center! tw:mb-1!">
                        <Badge
                          color={fl.status === "PUBLISHED" ? "success" : "warning"}
                          className="tw:px-2! tw:py-0.5! tw:font-semibold!"
                          style={{ fontSize: "10px" }}
                        >
                          {fl.status}
                        </Badge>
                        <span className="small text-muted" style={{ fontSize: "11px" }}>
                          {fl.screens?.length || 0} screens
                        </span>
                      </div>
                      <div className="tw:font-bold! text-dark tw:truncate! small" title={fl.name}>
                        {fl.name}
                      </div>
                      <div className="text-muted tw:truncate!" style={{ fontSize: "11px" }}>
                        CTA: "{fl.ctaText || "Get quote"}"
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardBody>
          </Card>}

          {/* ACTIVE FLOW EDITOR CARD */}
          {selectedFlow ? (
            <Card className="border tw:shadow-xs! tw:rounded-xl! tw:overflow-hidden! bg-white">
              <CardHeader className="bg-white border-bottom tw:px-3! tw:py-2! tw:flex! tw:flex-wrap! tw:justify-between! tw:items-center! tw:gap-2!">
                <div className="tw:flex! tw:items-center! tw:gap-2! tw:flex-wrap! tw:min-w-0!">
                  <h5 className="tw:font-bold! text-dark tw:mb-0!" style={{ fontSize: "0.95rem" }}>{selectedFlow.name}</h5>
                  <Badge color={selectedFlow.status === "PUBLISHED" ? "success" : "warning"} style={{ fontSize: "10px" }}>
                    {selectedFlow.status}
                  </Badge>
                  <span className="small text-muted tw:truncate!" style={{ fontSize: "11.5px" }}>
                    <code>{selectedFlow.flowId}</code> · {selectedFlow.screens?.length || 0} screen(s) · {selectedFlow.categories?.[0] || "LEAD_GENERATION"}
                  </span>
                </div>

                <div className="tw:flex! tw:items-center! tw:gap-1.5! tw:flex-wrap!">
                  <Button
                    color="primary"
                    size="sm"
                    className="tw:font-semibold! tw:inline-flex! tw:items-center! tw:gap-1!"
                    onClick={() => handleOpenSendModal(selectedFlow)}
                  >
                    <FaPaperPlane size={11} />
                    <span>Send</span>
                  </Button>

                  <Button
                    color="success"
                    size="sm"
                    className="tw:font-semibold! tw:inline-flex! tw:items-center! tw:gap-1! text-white"
                    onClick={() => handlePublishFlow(selectedFlow)}
                  >
                    <FaRocket size={11} />
                    <span>{selectedFlow.providerFlowId ? "Relink Flow" : "Link Flow"}</span>
                  </Button>

                  <Button
                    color="light"
                    size="sm"
                    className="border text-dark tw:inline-flex! tw:items-center! tw:gap-1!"
                    onClick={() => setShowSimulator((s) => !s)}
                  >
                    <FaMobileAlt size={12} />
                    <span>{showSimulator ? "Hide Phone" : "Phone Preview"}</span>
                  </Button>
                </div>
              </CardHeader>

              {/* TABS HEADER */}
              <div className="border-bottom bg-light tw:px-3! tw:pt-1.5!">
                <Nav tabs className="border-0">
                  <NavItem>
                    <NavLink
                      className={`tw:cursor-pointer! tw:font-semibold! tw:py-1.5! tw:px-3! border-0 rounded-top ${
                        activeTab === "canvas" ? "active bg-white text-success border-top border-success" : "text-muted"
                      }`}
                      onClick={() => setActiveTab("canvas")}
                    >
                      <GitBranch size={12} className="tw:me-1!" /> Flow Canvas
                    </NavLink>
                  </NavItem>
                  <NavItem>
                    <NavLink
                      className={`tw:cursor-pointer! tw:font-semibold! tw:py-1.5! tw:px-3! border-0 rounded-top ${
                        activeTab === "builder" ? "active bg-white text-success border-top border-success" : "text-muted"
                      }`}
                      onClick={() => setActiveTab("builder")}
                    >
                      <FaMobileAlt size={12} className="tw:me-1!" /> Screens ({selectedFlow.screens?.length || 0})
                    </NavLink>
                  </NavItem>
                  <NavItem>
                    <NavLink
                      className={`tw:cursor-pointer! tw:font-semibold! tw:py-1.5! tw:px-3! border-0 rounded-top ${
                        activeTab === "json" ? "active bg-white text-success border-top border-success" : "text-muted"
                      }`}
                      onClick={() => setActiveTab("json")}
                    >
                      <FaCode size={12} className="tw:me-1!" /> Flow JSON
                    </NavLink>
                  </NavItem>
                  <NavItem>
                    <NavLink
                      className={`tw:cursor-pointer! tw:font-semibold! tw:py-1.5! tw:px-3! border-0 rounded-top ${
                        activeTab === "settings" ? "active bg-white text-success border-top border-success" : "text-muted"
                      }`}
                      onClick={() => setActiveTab("settings")}
                    >
                      <FaFileAlt size={12} className="tw:me-1!" /> Fallback &amp; CTA
                    </NavLink>
                  </NavItem>
                  <NavItem>
                    <NavLink
                      className={`tw:cursor-pointer! tw:font-semibold! tw:py-1.5! tw:px-3! border-0 rounded-top ${
                        activeTab === "leads" ? "active bg-white text-success border-top border-success" : "text-muted"
                      }`}
                      onClick={() => handleOpenSubmissions(selectedFlow)}
                    >
                      <FaUserCheck size={12} className="tw:me-1!" /> Leads ({selectedFlow.responsesCount || flowSubmissions.length || 0})
                    </NavLink>
                  </NavItem>
                </Nav>
              </div>

              <CardBody className={activeTab === "canvas" ? "tw:p-2!" : "tw:p-3!"}>
                {/* ── TAB 0: VISUAL DRAG-AND-DROP FLOW CANVAS ── */}
                {activeTab === "canvas" && (
                  <WhatsappFlowCanvas
                    flow={selectedFlow}
                    selectedScreenId={simulatorScreenId}
                    onSelectScreen={(scrId) => {
                      setSimulatorScreenId(scrId);
                      setSimulatorScreenHistory([scrId]);
                      setSimulatorSubmitted(false);
                      setSimulatorSubmitError("");
                    }}
                    onUpdateFlowName={handleRenameFlow}
                    onToggleActive={handlePublishFlow}
                    onOpenSettings={() => setActiveTab("settings")}
                    onSave={handleSaveCurrentFlow}
                    onAddComponentToScreen={handleAddComponentToScreen}
                    onAddScreen={handleAddScreen}
                    onAddNodeFromDrop={handleAddNodeFromDrop}
                    onDuplicateScreen={handleDuplicateScreen}
                    onDeleteScreen={handleDeleteScreen}
                    onConnectScreens={handleConnectScreens}
                    onDisconnectScreens={handleDisconnectScreens}
                    onUpdateComponent={handleUpdateComponent}
                    onBackToList={() => setShowFlowList((v) => !v)}
                    isFullscreen={canvasFullscreen}
                    onToggleFullscreen={(val) =>
                      setCanvasFullscreen((prev) => (typeof val === "boolean" ? val : !prev))
                    }
                    showPhonePreview={showSimulator}
                    onTogglePhonePreview={() => setShowSimulator((s) => !s)}
                    saving={saving}
                  />
                )}

                {/* ── TAB 4: IN-PAGE LEADS / SUBMISSIONS ── */}
                {activeTab === "leads" && (
                  <div>
                    <div className="tw:flex! tw:justify-between! tw:items-center! tw:mb-3!">
                      <div className="tw:font-bold! text-dark">Captured Flow Submissions &amp; Leads</div>
                      <Button size="sm" color="light" className="border" onClick={() => handleOpenSubmissions(selectedFlow)}>
                        <FaSyncAlt size={11} className={loadingSubmissions ? "tw:animate-spin tw:me-1!" : "tw:me-1!"} />
                        Refresh
                      </Button>
                    </div>
                    {loadingSubmissions ? (
                      <div className="tw:text-center! tw:py-6!"><Spinner color="success" /></div>
                    ) : flowSubmissions.length === 0 ? (
                      <div className="tw:text-center! tw:py-6! text-muted">
                        <p className="tw:mb-1! tw:font-semibold!">No submissions recorded yet for this Flow.</p>
                        <div className="small">Submissions appear here when users submit via WhatsApp or the Simulator.</div>
                      </div>
                    ) : (
                      <div className="table-responsive border tw:rounded-lg!" style={{ maxHeight: "420px", overflowY: "auto" }}>
                        <Table size="sm" hover className="tw:mb-0! small tw:align-middle!">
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
                                <td className="tw:whitespace-nowrap!">{new Date(sub.submittedAt || Date.now()).toLocaleString()}</td>
                                <td className="tw:font-semibold! text-dark">{sub.senderNumber || "Not provided"}</td>
                                <td>
                                  <Badge color={sub.source === "whatsapp_client" ? "success" : "info"} style={{ fontSize: "10px" }}>
                                    {sub.source}
                                  </Badge>
                                </td>
                                <td>
                                  <pre className="tw:mb-0! text-muted" style={{ fontSize: "11px", maxHeight: "80px", overflowY: "auto" }}>
                                    {JSON.stringify(sub.answers || {}, null, 2)}
                                  </pre>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </Table>
                      </div>
                    )}
                  </div>
                )}

                {/* ── TAB 1: VISUAL SCREENS BUILDER ── */}
                {activeTab === "builder" && (
                  <div>
                    {/* SCREEN TIMELINE PILLS */}
                    <Label className="tw:font-bold! small text-muted tw:uppercase! tw:mb-2!">
                      Screen Sequence ({selectedFlow.screens?.length || 0} screens)
                    </Label>
                    <div className="tw:flex! tw:items-center! tw:gap-2! tw:overflow-auto! tw:pb-4! tw:mb-4! border-bottom" style={{ scrollbarWidth: "thin" }}>
                      {(selectedFlow.screens || []).map((scr, idx) => {
                        const isScrActive = scr.id === simulatorScreenId;
                        return (
                          <div key={scr.id} className="tw:flex! tw:items-center! tw:gap-1.5! tw:shrink-0!">
                            <Button
                              color={isScrActive ? "success" : "light"}
                              size="sm"
                              className={`tw:rounded-full! tw:px-4! tw:py-1.5! tw:font-semibold! tw:shadow-xs! tw:flex! tw:items-center! tw:gap-1.5! ${
                                isScrActive ? "text-white" : "text-dark border"
                              }`}
                              onClick={() => {
                                setSimulatorScreenId(scr.id);
                                setSimulatorScreenHistory([scr.id]);
                                setSimulatorSubmitted(false);
                                setSimulatorSubmitError("");
                              }}
                            >
                              <span className="badge bg-white bg-opacity-25 tw:rounded-full! tw:me-0.5!" style={{ fontSize: "10px" }}>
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
                      <Card className="border tw:rounded-lg! bg-light bg-opacity-50 tw:mb-4!">
                        <CardHeader className="bg-white tw:py-2! tw:px-4! tw:flex! tw:justify-between! tw:items-center!">
                          <div className="tw:flex! tw:items-center! tw:gap-2!">
                            <span className="tw:font-bold! text-dark">{currentSimulatorScreen.title || currentSimulatorScreen.id}</span>
                            <code className="small text-muted">ID: {currentSimulatorScreen.id}</code>
                          </div>
                          {currentSimulatorScreen.terminal && (
                            <Badge color="danger" className="tw:px-2! tw:py-1!">
                              Terminal Screen (Submits Flow)
                            </Badge>
                          )}
                        </CardHeader>
                        <CardBody className="tw:p-4!">
                          <Label className="tw:font-bold! small text-muted tw:uppercase! tw:mb-2!">
                            Screen UI Components ({currentSimulatorScreen.layout?.children?.length || 0})
                          </Label>

                          <div className="tw:flex! tw:flex-col! tw:gap-2!">
                            {(currentSimulatorScreen.layout?.children || []).map((comp, cIdx) => (
                              <div
                                key={cIdx}
                                className="tw:p-2.5! tw:rounded-md! border bg-white tw:flex! tw:items-start! tw:justify-between! tw:gap-4! shadow-2xs"
                              >
                                <div className="tw:flex! tw:items-start! tw:gap-2.5! tw:grow!">
                                  <Badge color="info" className="tw:p-1! tw:px-1.5! tw:mt-0.5! tw:font-semibold!" style={{ fontSize: "10px" }}>
                                    {comp.type}
                                  </Badge>
                                  <div>
                                    <div className="tw:font-semibold! text-dark small">
                                      {comp.label || comp.text || comp.name || "Component"}
                                    </div>
                                    {comp["helper-text"] && (
                                      <div className="small text-muted" style={{ fontSize: "11px" }}>
                                        {comp["helper-text"]}
                                      </div>
                                    )}
                                    {Array.isArray(comp["data-source"]) && (
                                      <div className="tw:flex! tw:flex-wrap! tw:gap-1! tw:mt-1!">
                                        {comp["data-source"].map((opt) => (
                                          <span
                                            key={opt.id}
                                            className="badge bg-light text-dark border tw:px-2! tw:py-0.5!"
                                            style={{ fontSize: "10px" }}
                                          >
                                            {opt.title}
                                          </span>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                </div>

                                <div className="small text-muted tw:shrink-0!">
                                  {comp.required && <Badge color="warning" className="tw:me-1!">Required</Badge>}
                                  {comp["on-click-action"]?.name && (
                                    <Badge color="success">
                                      {comp["on-click-action"].name === "navigate"
                                        ? `${comp["on-click-action"].next?.name}`
                                        : "Complete"}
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
                    <div className="tw:flex! tw:justify-between! tw:items-center! tw:mb-2!">
                      <Label className="tw:font-bold! small text-muted tw:uppercase! tw:mb-0!">
                        Meta WhatsApp Flow JSON (Schema v7.1)
                      </Label>
                      <div className="tw:flex! tw:items-center! tw:gap-1.5!">
                        <Button
                          size="sm"
                          color="light"
                          className="border tw:px-2! tw:py-1! text-dark small"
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
                          <FaCheck size={10} className="tw:me-1!" /> Format
                        </Button>
                        <Button
                          size="sm"
                          color="light"
                          className="border tw:px-2! tw:py-1! text-dark small"
                          onClick={() => {
                            navigator.clipboard.writeText(jsonText);
                            toast.success("Flow JSON copied to clipboard.", { title: "Copied" });
                          }}
                        >
                          <FaCopy size={10} className="tw:me-1!" /> Copy
                        </Button>
                        <Button
                          size="sm"
                          color="success"
                          className="tw:px-4! tw:py-1! tw:font-bold! text-white tw:shadow-xs!"
                          onClick={handleSaveJson}
                          disabled={saving}
                        >
                          {saving ? <Spinner size="sm" /> : "Save Flow JSON"}
                        </Button>
                      </div>
                    </div>

                    {jsonError && (
                      <div className="alert alert-danger tw:py-1.5! tw:px-4! small tw:mb-2! tw:flex! tw:items-center! tw:gap-2!">
                        <FaExclamationTriangle />
                        <span>{jsonError}</span>
                      </div>
                    )}

                    <Input
                      type="textarea"
                      rows={18}
                      value={jsonText}
                      onChange={(e) => setJsonText(e.target.value)}
                      className="tw:font-mono! small bg-dark text-light border-0 tw:rounded-lg! tw:p-4! shadow-inner"
                      style={{ fontSize: "12px", lineHeight: "1.4" }}
                    />
                  </div>
                )}

                {/* ── TAB 3: MESSAGE & CTA SETTINGS ── */}
                {activeTab === "settings" && (
                  <Row className="grid-space-4">
                    <Col xs={12} sm={6}>
                      <FormGroup>
                        <Label className="tw:font-bold! small text-dark tw:mb-1!">WhatsApp Message Header</Label>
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
                        <Label className="tw:font-bold! small text-dark tw:mb-1!">Flow CTA Button Label</Label>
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
                        <Label className="tw:font-bold! small text-dark tw:mb-1!">Message Body Text</Label>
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
                        <Label className="tw:font-bold! small text-dark tw:mb-1!">Message Footer</Label>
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
                        <Label className="tw:font-bold! small text-dark tw:mb-1!">Flow Data Exchange Endpoint URI</Label>
                        <Input
                          bsSize="sm"
                          value={selectedFlow.endpointUri || ""}
                          onChange={(e) => setSelectedFlow({ ...selectedFlow, endpointUri: e.target.value })}
                          placeholder="https://yourdomain.com/api/v0/whatsapp/flows/data-exchange"
                        />
                      </FormGroup>
                    </Col>
                    <Col xs={12} className="tw:text-end!">
                      <Button
                        color="success"
                        className="tw:font-bold! tw:px-6! text-white tw:shadow-xs!"
                        size="sm"
                        disabled={saving}
                        onClick={async () => {
                          try {
                            setSaving(true);
                            const response = await apiClient.put(`/whatsapp/flows/${selectedFlow._id || selectedFlow.flowId}`, {
                              headerText: selectedFlow.headerText,
                              bodyText: selectedFlow.bodyText,
                              footerText: selectedFlow.footerText,
                              ctaText: selectedFlow.ctaText,
                              endpointUri: selectedFlow.endpointUri,
                            });
                            const updated = getApiResponseData(response) || response?.data?.data;
                            if (updated) {
                              setSelectedFlow(updated);
                              setFlows((prev) => prev.map((f) => (String(f._id) === String(updated._id) ? updated : f)));
                            }
                            toast.success("Message & CTA settings saved.", { title: "Settings Saved" });
                          } catch (err) {
                            toast.error(err?.response?.data?.message || err?.message || "Failed to save flow settings.", {
                              title: "Settings Not Saved",
                            });
                          } finally {
                            setSaving(false);
                          }
                        }}
                      >
                        {saving ? "Saving…" : "Save Settings"}
                      </Button>
                    </Col>
                  </Row>
                )}
              </CardBody>
            </Card>
          ) : (
            <Card className="border-0 tw:shadow-sm! tw:rounded-2xl! tw:p-12! tw:text-center! bg-white">
              <FaMobileAlt size={48} className="text-muted tw:mb-4! tw:mx-auto!" />
              <h5 className="tw:font-bold! text-dark">No Flow Selected</h5>
              <p className="text-muted small">Choose a flow from above or create a new one to start testing.</p>
            </Card>
          )}
        </Col>

        {/* RIGHT COLUMN: Interactive WhatsApp Phone Simulator */}
        {showSimulator && <Col xs={12} lg={canvasFullscreen ? 12 : 4} xl={canvasFullscreen ? 12 : 3}>
          <div className={canvasFullscreen ? "flow-phone-floating" : "flow-phone-sticky"}>
            <div className="flow-phone-simulator-wrap">
              {/* SIMULATOR CONTAINER */}
              <div className={`wa-phone-frame flow-phone-simulator ${canvasFullscreen ? "is-fullscreen" : ""}`} aria-label="WhatsApp Flow phone preview">
              <div className="flow-phone-top-chrome">
                {/* TOP STATUS BAR */}
                <div className="flow-phone-status">
                  <span>{simulatorTime.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false })}</span>
                  <div className="flow-phone-status-indicators">
                    <FaWhatsapp size={11} className="flow-phone-status-icon" />
                    <span>100%</span>
                  </div>
                </div>
                <div className="wa-phone-notch" aria-hidden="true">
                  <div className="wa-phone-notch-camera" />
                  <div className="wa-phone-notch-speaker" />
                </div>
                </div>

              {/* WHATSAPP APP BAR */}
              <div className="flow-phone-app-bar">
                <div className="flow-phone-app-identity">
                  <button
                    type="button"
                    onClick={handleSimulatorBack}
                    className="flow-phone-back"
                    aria-label="Previous flow screen"
                    disabled={simulatorScreenHistory.length <= 1}
                  >
                    <FaArrowLeft size={13} />
                  </button>
                  <div className="flow-phone-avatar">
                    {(selectedFlow?.headerText || channelHealth?.verifiedName || "BS").slice(0, 2).toUpperCase()}
                  </div>
                  <div className="flow-phone-business">
                    <div className="flow-phone-business-name">
                      <span>{selectedFlow?.headerText || channelHealth?.verifiedName || "BeyondSend"}</span>
                      <FaCheckCircle className="flow-phone-verified" size={11} title="Verified WhatsApp Business" />
                    </div>
                    <div className="flow-phone-business-label">Business Account</div>
                  </div>
                </div>
                <button type="button" className="flow-phone-restart" onClick={handleResetSimulator} title="Restart Flow Simulator" aria-label="Restart flow preview">
                  <FaSyncAlt size={12} />
                </button>
              </div>

              {/* FLOW INTERACTIVE BODY */}
              <div className="flow-phone-body wa-phone-chat-area">
                {simulatorSubmitError && (
                  <div className="flow-phone-error" role="alert">
                    {simulatorSubmitError}
                  </div>
                )}
                {simulatorSubmitted ? (
                  /* SUBMITTED SUCCESS SCREEN */
                  <div className="flow-phone-success">
                    <div className="flow-phone-success-icon">
                      <FaCheck size={28} />
                    </div>
                    <h5>Flow Submitted!</h5>
                    <p>
                      Thank you! Your responses have been recorded for {selectedFlow?.headerText || selectedFlow?.name || "this flow"}.
                    </p>
                    <Button
                      className="flow-phone-restart-flow"
                      onClick={handleResetSimulator}
                    >
                      Restart Flow
                    </Button>
                  </div>
                ) : currentSimulatorScreen ? (
                  /* ACTIVE SCREEN COMPONENTS */
                  <div className="flow-phone-message">
                    <div className="flow-phone-chat-date">Today</div>
                    <div className="flow-phone-content wa-phone-bubble">
                      <div className="wa-phone-bubble-tail" aria-hidden="true" />
                    {(currentSimulatorScreen.layout?.children || [])
                      .filter((component) => component.meta?.preset !== "trigger")
                      .map((comp, cIdx) => {
                      if (comp.type === "TextHeading") {
                        return (
                          <h6 key={cIdx} className="flow-phone-heading">
                            {comp.text}
                          </h6>
                        );
                      }
                      if (comp.type === "TextSubheading") {
                        return (
                          <div key={cIdx} className="flow-phone-subheading">
                            {comp.text}
                          </div>
                        );
                      }
                      if (comp.type === "TextBody") {
                        return (
                          <div key={cIdx} className="flow-phone-text-body">
                            {comp.text}
                          </div>
                        );
                      }
                      if (comp.type === "TextCaption") {
                        return (
                          <div key={cIdx} className="flow-phone-caption">
                            {comp.text}
                          </div>
                        );
                      }

                      // RADIO BUTTONS GROUP
                      if (comp.type === "RadioButtonsGroup") {
                        const currentVal = simulatorAnswers[comp.name] ?? comp.default;
                        return (
                          <div key={cIdx} className="flow-phone-field">
                            {comp.label && (
                              <Label className="flow-phone-field-label">
                                {comp.label} {comp.required && <span className="flow-phone-required">*</span>}
                              </Label>
                            )}
                            <div className="flow-phone-options">
                              {(comp["data-source"] || []).map((opt) => {
                                const isChecked = currentVal === opt.id;
                                return (
                                  <button
                                    type="button"
                                    key={opt.id}
                                    onClick={() => handleSimulatorFieldChange(comp.name, opt.id)}
                                    className={`flow-phone-option ${isChecked ? "is-selected" : ""}`}
                                    aria-pressed={isChecked}
                                  >
                                    {isChecked ? <FaRegDotCircle size={14} /> : <FaRegCheckCircle size={14} />}
                                    <div className="flow-phone-option-copy">
                                      <span className="flow-phone-option-title">{opt.title}</span>
                                      {opt.description && <span className="flow-phone-option-description">{opt.description}</span>}
                                    </div>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        );
                      }

                      // TEXT INPUT
                      if (comp.type === "TextInput") {
                        const val = simulatorAnswers[comp.name] ?? comp.default ?? "";
                        const requestedInputType = comp["input-type"] === "phone" ? "tel" : comp["input-type"];
                        const inputType = ["text", "email", "tel", "number", "password"].includes(requestedInputType)
                          ? requestedInputType
                          : "text";
                        return (
                          <FormGroup key={cIdx} className="flow-phone-field">
                            <Label className="flow-phone-field-label">
                              {comp.label || comp.name || "Answer"} {comp.required && <span className="flow-phone-required">*</span>}
                            </Label>
                            <Input
                              type={inputType}
                              value={val}
                              placeholder={comp.placeholder || "Type your answer"}
                              onChange={(e) => handleSimulatorFieldChange(comp.name, e.target.value)}
                              className="flow-phone-input"
                            />
                            {comp["helper-text"] && (
                              <div className="flow-phone-helper">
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
                          <FormGroup key={cIdx} className="flow-phone-field">
                            <Label className="flow-phone-field-label">
                              {comp.label || comp.name || "Answer"} {comp.required && <span className="flow-phone-required">*</span>}
                            </Label>
                            <Input
                              type="textarea"
                              rows={3}
                              value={val}
                              placeholder={comp.placeholder || "Type your answer"}
                              onChange={(e) => handleSimulatorFieldChange(comp.name, e.target.value)}
                              className="flow-phone-input"
                            />
                            {comp["helper-text"] && (
                              <div className="flow-phone-helper">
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
                          <FormGroup key={cIdx} className="flow-phone-field">
                            <Label className="flow-phone-field-label">
                              {comp.label || comp.name || "Choose an option"} {comp.required && <span className="flow-phone-required">*</span>}
                            </Label>
                            <Input
                              type="select"
                              value={val}
                              onChange={(e) => handleSimulatorFieldChange(comp.name, e.target.value)}
                              className="flow-phone-input"
                            >
                              <option value="" disabled>Select an option</option>
                              {(comp["data-source"] || []).map((opt) => (
                                <option key={opt.id} value={opt.id}>
                                  {opt.title}
                                </option>
                              ))}
                            </Input>
                            {comp["helper-text"] && (
                              <div className="flow-phone-helper">
                                {comp["helper-text"]}
                              </div>
                            )}
                          </FormGroup>
                        );
                      }

                      // DATE PICKER
                      if (comp.type === "DatePicker") {
                        const val = simulatorAnswers[comp.name] ?? comp.default ?? "";
                        return (
                          <FormGroup key={cIdx} className="flow-phone-field">
                            <Label className="flow-phone-field-label">
                              {comp.label || comp.name || "Select a date"} {comp.required && <span className="flow-phone-required">*</span>}
                            </Label>
                            <Input
                              type="date"
                              value={val}
                              onChange={(e) => handleSimulatorFieldChange(comp.name, e.target.value)}
                              className="flow-phone-input"
                            />
                          </FormGroup>
                        );
                      }

                      // FOOTER ACTION BUTTON
                      if (comp.type === "Footer") {
                        const action = comp["on-click-action"];
                        const isTerminal = action?.name === "complete" || currentSimulatorScreen.terminal;
                        const connectedScreensRaw =
                          selectedFlow?.routingModel?.[currentSimulatorScreen.id] ||
                          selectedFlow?.flowJson?.routing_model?.[currentSimulatorScreen.id] ||
                          [];
                        const connectedScreens = Array.isArray(connectedScreensRaw) ? connectedScreensRaw : [];
                        const nextScreenId =
                          action?.name === "navigate" && action.next?.name
                            ? action.next.name
                            : connectedScreens.length === 1
                              ? connectedScreens[0]
                              : "";
                        return (
                          <div key={cIdx} className="flow-phone-footer">
                            <Button
                              type="button"
                              className="flow-phone-continue"
                              disabled={simulatorSubmitting}
                              onClick={() => {
                                const missingField = getMissingRequiredField(currentSimulatorScreen, simulatorAnswers);
                                if (missingField) {
                                  setSimulatorSubmitError(`Please complete ${missingField.label || missingField.name} before continuing.`);
                                  return;
                                }
                                if (!isTerminal && nextScreenId && !simulatorScreens.some((screen) => screen.id === nextScreenId)) {
                                  setSimulatorSubmitError("The next step is not available in the customer preview.");
                                  return;
                                }
                                setSimulatorSubmitError("");
                                if (isTerminal) {
                                  handleSimulatorSubmit();
                                } else if (nextScreenId) {
                                  handleNavigateSimulator(nextScreenId);
                                } else {
                                  setSimulatorSubmitError("Connect this screen to a next step before continuing.");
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
                            <div className="flow-phone-managed-by">
                              Managed by {selectedFlow?.headerText || "Business"} · Verified WhatsApp Flow
                            </div>
                          </div>
                        );
                      }

                      return null;
                    })}
                      <div className="flow-phone-message-meta">
                        {simulatorTime.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                        <span className="flow-phone-read-ticks" aria-label="Delivered">
                          <FaCheck size={10} />
                          <FaCheck size={10} />
                        </span>
                      </div>
                    </div>
                  </div>
                ) : simulatorScreens.length === 0 ? (
                  <div className="flow-phone-empty">
                    <FaMobileAlt size={26} />
                    <strong>No customer screen to preview</strong>
                    <span>Add a form or message screen to see it here. Trigger steps run in the background and are not shown to customers.</span>
                  </div>
                ) : (
                  <div className="flow-phone-empty">Select a screen to preview.</div>
                )}
              </div>

              <div className="flow-phone-composer" aria-hidden="true">
                <div className="flow-phone-composer-field">
                  <FaSmile size={18} />
                  <span>Message</span>
                  <FaPaperclip size={16} />
                  <FaCamera size={16} />
                </div>
                <span className="flow-phone-mic">
                  <FaMic size={15} />
                </span>
              </div>

              <div className="flow-phone-home-indicator" aria-hidden="true">
                <span />
              </div>
            </div>
              <Button
                type="button"
                className="flow-phone-send-real"
                onClick={() => handleOpenSendModal(selectedFlow)}
              >
                <FaPaperPlane size={12} />
                <span>Send Flow to Real WhatsApp</span>
              </Button>
            </div>
          </div>
        </Col>}
      </Row>
    </div>
  );
}
