import { MessageCircle as MessageCircleGlyph, RadioTower as RadioTowerGlyph } from "lucide-react";
import React, { useState, useEffect, useCallback, useMemo } from "react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Row, Col } from "@/components/ui/grid";
import { Modal, ModalHeader, ModalBody, ModalFooter } from "@/components/ui/dialog";
import { Form, FormGroup, Label } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Spinner, Alert } from "@/components/ui/feedback";
import { UncontrolledDropdown, DropdownToggle, DropdownMenu, DropdownItem } from "@/components/ui/dropdown-menu";
import { Nav, NavItem, NavLink } from "@/components/ui/navigation";
import {
  Code as FaCode,
  Plus as FaPlus,
  SquarePen as FaEdit,
  Trash as FaTrash,
  RefreshCw as FaSyncAlt,
  Search as FaSearch,
  Check as FaCheck,
  Copy as FaCopy,
  Play as FaPlay,
  Info as FaInfoCircle,
  ShieldCheck as FaShieldAlt,
  EllipsisVertical as FaEllipsisV,
  Network as FaNetworkWired,
  ExternalLink as FaExternalLinkAlt
} from "lucide-react";
import apiClient from "@apiService";
import { useToast, ToastContainer, wpSwal } from "@/utilities/WPToast";
import { PageLoader } from "@/components";

const API_CATEGORIES = [
  "TEMPLATES",
  "MESSAGING",
  "CAMPAIGNS",
  "MEDIA",
  "REPORTS",
  "ACCOUNT",
  "AUTH",
  "WEBHOOK",
  "OPTIN",
  "CATALOG",
  "GATEWAY_OTP",
  "GENERAL",
];

const HTTP_METHODS = ["GET", "POST", "PUT", "DELETE", "PATCH"];

const AUTH_TYPES = [
  "BEARER",
  "API_KEY_HEADER",
  "QUERY_PARAM",
  "BASIC",
  "BOT_TOKEN_PATH",
  "CUSTOM",
  "NONE",
];

const METHOD_COLOR_MAP = {
  GET: "primary",
  POST: "success",
  PUT: "warning",
  DELETE: "danger",
  PATCH: "info",
};

const CHANNEL_COLOR_MAP = {
  WHATSAPP: "#25D366",
  SMS: "#0ca678",
  RCS: "#7950f2",
  VOICE: "#fd7e14",
  EMAIL: "#228be6",
  TELEGRAM: "#0088cc",
  PUSH: "#e03131",
};

/* ── Date/Time Formatter for Table Displays ── */
const formatTableDateTime = (val) => {
  if (!val) return { date: "—", time: "" };
  try {
    const d = new Date(val);
    if (isNaN(d.getTime())) return { date: "—", time: "" };
    const date = d.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
    const time = d.toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: true,
    });
    return { date, time };
  } catch {
    return { date: "—", time: "" };
  }
};

const emptyApiForm = () => ({
  channelCode: "",
  providerCode: "",
  operation: "",
  name: "",
  category: "TEMPLATES",
  description: "",
  method: "POST",
  baseUrl: "",
  endpointPath: "",
  authType: "BEARER",
  authKeyField: "jwtAuth",
  headersTemplate: '{\n  "Content-Type": "application/json"\n}',
  requestMapping: "{}",
  responseMapping: "{}",
  samplePayload: "{}",
  sampleResponse: "{}",
  version: "v1",
  rateLimitPerSec: 50,
  isActive: true,
});

const unwrapData = (res) => {
  if (!res) return [];
  if (Array.isArray(res)) return res;
  if (Array.isArray(res.data)) return res.data;
  if (Array.isArray(res.data?.data)) return res.data.data;
  return [];
};

const ProviderApiCatalogManagement = () => {
  const { toasts, toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [metadataLoading, setMetadataLoading] = useState(true);
  const [apis, setApis] = useState([]);
  const [channels, setChannels] = useState([]);
  const [providers, setProviders] = useState([]);

  // Filters
  const [selectedChannel, setSelectedChannel] = useState("ALL");
  const [selectedProvider, setSelectedProvider] = useState(() => new URLSearchParams(window.location.search).get("provider") || "ALL");
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [selectedMethod, setSelectedMethod] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [search, setSearch] = useState("");

  // Role check: Only ADMIN and DEVOPS
  const currentUser = useMemo(() => {
    try {
      return JSON.parse(sessionStorage.getItem("userData") || localStorage.getItem("userData") || "{}");
    } catch {
      return {};
    }
  }, []);

  const isAdminOrDevops = ["ADMIN", "DEVOPS"].includes((currentUser?.role || "").toUpperCase());

  // Modals state
  const [modalOpen, setModalOpen] = useState(false);
  const [inspectModalOpen, setInspectModalOpen] = useState(false);
  const [inspectItem, setInspectItem] = useState(null);
  const [testModalOpen, setTestModalOpen] = useState(false);
  const [testItem, setTestItem] = useState(null);
  const [testPayload, setTestPayload] = useState("{}");
  const [testResult, setTestResult] = useState(null);
  const [testLoading, setTestLoading] = useState(false);

  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyApiForm);
  const [actionLoading, setActionLoading] = useState(false);
  const [modalTab, setModalTab] = useState("general");
  const [copiedKey, setCopiedKey] = useState(null);

  // Load Channels & Providers dynamically
  useEffect(() => {
    let active = true;
    const fetchMetadata = async () => {
      try {
        const [chRes, prRes] = await Promise.all([
          apiClient.get("/registry/channels"),
          apiClient.get("/registry/providers"),
        ]);

        if (!active) return;
        setChannels(unwrapData(chRes));
        setProviders(unwrapData(prRes));
      } catch (err) {
        if (!active) return;
        setChannels([]);
        setProviders([]);
        toast.error(err?.response?.data?.message || err?.message || "Failed to load channel and provider masters");
      } finally {
        if (active) setMetadataLoading(false);
      }
    };

    fetchMetadata();
    return () => {
      active = false;
    };
  }, [toast]);

  // Fetch API Catalog items
  const loadApis = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (selectedChannel && selectedChannel !== "ALL") params.set("channelCode", selectedChannel);
      if (selectedProvider && selectedProvider !== "ALL") params.set("providerCode", selectedProvider);
      if (selectedCategory && selectedCategory !== "ALL") params.set("category", selectedCategory);
      if (selectedMethod && selectedMethod !== "ALL") params.set("method", selectedMethod);
      if (statusFilter && statusFilter !== "ALL") params.set("isActive", statusFilter === "ACTIVE" ? "true" : "false");
      if (search.trim()) params.set("search", search.trim());

      const res = await apiClient.get(`/provider-api-catalogs?${params.toString()}`);
      const list = unwrapData(res) || [];
      setApis(Array.isArray(list) ? list : []);
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || "Failed to load provider API catalog");
      setApis([]);
    } finally {
      setLoading(false);
    }
  }, [selectedChannel, selectedProvider, selectedCategory, selectedMethod, statusFilter, search, toast]);

  useEffect(() => {
    loadApis();
  }, [loadApis]);

  // Providers filtered by currently selected channel in modal form
  const availableModalProviders = useMemo(() => {
    if (!form.channelCode) return providers;
    return providers.filter((p) => {
      if (!Array.isArray(p.channels) || p.channels.length === 0) return true;
      return p.channels.some((c) => String(c).toUpperCase() === form.channelCode.toUpperCase());
    });
  }, [form.channelCode, providers]);

  // Open Create Modal
  const openCreateModal = () => {
    if (metadataLoading || channels.length === 0 || providers.length === 0) {
      toast.error("Add active channels and providers to their master registries before registering API definitions.");
      return;
    }

    setEditingId(null);
    const channelCode =
      selectedChannel !== "ALL" && channels.some((channel) => channel.code === selectedChannel)
        ? selectedChannel
        : channels[0]?.code || "";
    const channelProviders = providers.filter((provider) => {
      if (!Array.isArray(provider.channels) || provider.channels.length === 0) return true;
      return provider.channels.some((channel) => String(channel).toUpperCase() === String(channelCode).toUpperCase());
    });
    const providerCode = channelProviders.some((provider) => provider.code === selectedProvider)
      ? selectedProvider
      : channelProviders[0]?.code || "";
    setForm({
      ...emptyApiForm(),
      channelCode,
      providerCode,
    });
    setModalTab("general");
    setModalOpen(true);
  };

  // Open Edit Modal
  const openEditModal = (item) => {
    setEditingId(item._id);
    setForm({
      channelCode: item.channelCode || item.channel || "",
      providerCode: item.providerCode || item.provider || "",
      operation: item.operation || "",
      name: item.name || "",
      category: item.category || "GENERAL",
      description: item.description || "",
      method: item.method || "POST",
      baseUrl: item.baseUrl || "",
      endpointPath: item.endpointPath || "",
      authType: item.authType || "BEARER",
      authKeyField: item.authKeyField || "apiKey",
      headersTemplate: typeof item.headersTemplate === "object" ? JSON.stringify(item.headersTemplate, null, 2) : (item.headersTemplate || "{}"),
      requestMapping: typeof item.requestMapping === "object" ? JSON.stringify(item.requestMapping, null, 2) : (item.requestMapping || "{}"),
      responseMapping: typeof item.responseMapping === "object" ? JSON.stringify(item.responseMapping, null, 2) : (item.responseMapping || "{}"),
      samplePayload: typeof item.samplePayload === "object" ? JSON.stringify(item.samplePayload, null, 2) : (item.samplePayload || "{}"),
      sampleResponse: typeof item.sampleResponse === "object" ? JSON.stringify(item.sampleResponse, null, 2) : (item.sampleResponse || "{}"),
      version: item.version || "v1",
      rateLimitPerSec: item.rateLimitPerSec || 50,
      isActive: item.isActive !== false,
    });
    setModalTab("general");
    setModalOpen(true);
  };

  // Open Inspect Modal
  const openInspectModal = (item) => {
    setInspectItem(item);
    setInspectModalOpen(true);
  };

  // Open Test Probe Modal
  const openTestModal = (item) => {
    setTestItem(item);
    setTestResult(null);
    setTestPayload(
      typeof item.samplePayload === "object" && item.samplePayload
        ? JSON.stringify(item.samplePayload, null, 2)
        : "{}"
    );
    setTestModalOpen(true);
  };

  // Handle Save (Create / Update)
  const handleSave = async (e) => {
    e.preventDefault();

    if (!form.channelCode.trim() || !form.providerCode.trim() || !form.operation.trim() || !form.name.trim() || !form.baseUrl.trim() || !form.endpointPath.trim()) {
      toast.warning("Please fill in all required fields (Channel, Provider, Operation, Name, Base URL, Endpoint)");
      return;
    }

    let parsedHeaders = {};
    let parsedReqMap = {};
    let parsedResMap = {};
    let parsedSample = null;
    let parsedSampleRes = null;

    try {
      if (form.headersTemplate?.trim()) parsedHeaders = JSON.parse(form.headersTemplate);
    } catch {
      toast.warning("Invalid JSON in Headers Template");
      return;
    }

    try {
      if (form.requestMapping?.trim()) parsedReqMap = JSON.parse(form.requestMapping);
    } catch {
      toast.warning("Invalid JSON in Request Mapping");
      return;
    }

    try {
      if (form.responseMapping?.trim()) parsedResMap = JSON.parse(form.responseMapping);
    } catch {
      toast.warning("Invalid JSON in Response Mapping");
      return;
    }

    try {
      if (form.samplePayload?.trim()) parsedSample = JSON.parse(form.samplePayload);
    } catch {
      toast.warning("Invalid JSON in Sample Payload");
      return;
    }

    try {
      if (form.sampleResponse?.trim()) parsedSampleRes = JSON.parse(form.sampleResponse);
    } catch {
      toast.warning("Invalid JSON in Sample Response");
      return;
    }

    const payload = {
      channelCode: form.channelCode.trim().toUpperCase(),
      channel: form.channelCode.trim().toUpperCase(),
      providerCode: form.providerCode.trim().toUpperCase(),
      provider: form.providerCode.trim().toUpperCase(),
      operation: form.operation.trim().toUpperCase(),
      name: form.name.trim(),
      category: form.category,
      description: form.description.trim(),
      method: form.method.toUpperCase(),
      baseUrl: form.baseUrl.trim().replace(/\/+$/, ""),
      endpointPath: form.endpointPath.trim().startsWith("/") ? form.endpointPath.trim() : `/${form.endpointPath.trim()}`,
      authType: form.authType,
      authKeyField: form.authKeyField.trim(),
      headersTemplate: parsedHeaders,
      requestMapping: parsedReqMap,
      responseMapping: parsedResMap,
      samplePayload: parsedSample,
      sampleResponse: parsedSampleRes,
      version: form.version.trim() || "v1",
      rateLimitPerSec: Number(form.rateLimitPerSec) || 50,
      isActive: form.isActive,
    };

    try {
      setActionLoading(true);
      if (editingId) {
        await apiClient.put(`/provider-api-catalogs/${editingId}`, payload);
        toast.success("Provider API definition updated successfully");
      } else {
        await apiClient.post("/provider-api-catalogs", payload);
        toast.success("Provider API registered into catalog successfully");
      }
      setModalOpen(false);
      loadApis();
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || "Failed to save Provider API");
    } finally {
      setActionLoading(false);
    }
  };

  // Toggle active status
  const handleToggle = async (item) => {
    try {
      await apiClient.patch(`/provider-api-catalogs/${item._id}/toggle`);
      toast.success(`${item.name} is now ${item.isActive ? "Inactive" : "Active"}`);
      loadApis();
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || "Failed to toggle status");
    }
  };

  // Delete API definition
  const handleDelete = async (item) => {
    const isConfirmed = await wpSwal.confirm(
      "Delete Provider API Definition?",
      `Are you sure you want to remove <strong>${item.name}</strong> (${item.providerCode} / ${item.operation})?`
    );
    if (!isConfirmed) return;

    try {
      await apiClient.delete(`/provider-api-catalogs/${item._id}`);
      toast.success("Provider API definition deleted successfully");
      loadApis();
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || "Failed to delete API definition");
    }
  };

  // Test Dispatch Probe
  const handleExecuteTest = async () => {
    if (!testItem) return;
    setTestLoading(true);
    setTestResult(null);

    let parsedData = {};
    try {
      if (testPayload.trim()) parsedData = JSON.parse(testPayload);
    } catch {
      toast.warning("Invalid JSON in Test Payload");
      setTestLoading(false);
      return;
    }

    try {
      const res = await apiClient.post("/provider-api-catalogs/dispatch-test", {
        channelCode: testItem.channelCode || testItem.channel,
        providerCode: testItem.providerCode || testItem.provider,
        operation: testItem.operation,
        data: parsedData,
      });
      if (res?.success === false || res?.result?.success === false) throw new Error("Provider rejected the request.");
      setTestResult({ success: true, data: res?.result || res });
      toast.success("Test dispatch executed!");
    } catch (err) {
      setTestResult({
        success: false,
        error: err?.response?.data || err?.message || "Dispatch error",
      });
      toast.error(err?.response?.data?.message || err?.message || "Test dispatch failed");
    } finally {
      setTestLoading(false);
    }
  };

  // Copy helper
  const handleCopy = (text, key) => {
    if (!text) return;
    navigator.clipboard.writeText(typeof text === "object" ? JSON.stringify(text, null, 2) : String(text));
    setCopiedKey(key);
    toast.info("Copied to clipboard!");
    setTimeout(() => setCopiedKey(null), 2000);
  };

  // Compute summary metrics
  const stats = useMemo(() => {
    const total = apis.length;
    const active = apis.filter((a) => a.isActive).length;
    const wa = apis.filter((a) => (a.channelCode || a.channel) === "WHATSAPP").length;
    const rcs = apis.filter((a) => (a.channelCode || a.channel) === "RCS").length;
    return { total, active, wa, rcs };
  }, [apis]);

  if (!isAdminOrDevops) {
    return (
      <div className="telecom-module-wrapper tw:p-6!">
        <Alert color="danger" className="tw:flex! tw:items-center! tw:gap-2!">
          <FaShieldAlt size={22} />
          <div>
            <strong>Access Denied:</strong> Provider API Catalog Management is restricted to DevOps and Platform Administrators only.
          </div>
        </Alert>
      </div>
    );
  }

  return (
    <div className="provider-api-catalog-page tw:p-4!">
      <ToastContainer toasts={toasts} />

      {/* ── Page Header (Matching Channel Category Master Style) ── */}
      <Card className="tw:shadow-sm! border-0 tw:mb-4! bg-gradient-primary text-white">
        <CardHeader className="bg-transparent border-0 tw:flex! tw:flex-wrap! tw:items-center! tw:justify-between! tw:p-4! tw:gap-2!">
          <div className="tw:flex! tw:items-center! tw:gap-4!">
            <div className="tw:rounded-full! tw:flex! tw:items-center! tw:justify-center! bg-white bg-opacity-20 tw:p-2.5!" style={{ width: 48, height: 48 }}>
              <FaCode size={22} className="text-white" />
            </div>
            <div>
              <h4 className="tw:mb-0! text-white tw:font-bold!">Provider API Catalog Master</h4>
              <p className="tw:mb-0! text-white-50 small">
                DevOps &amp; Admin registry of vendor endpoints, dynamic parameter mappings &amp; authentication schemes
              </p>
            </div>
          </div>
          <div className="tw:flex! tw:items-center! tw:gap-2!">
            <Button
              outline
              color="light"
              size="sm"
              onClick={loadApis}
              disabled={loading}
              className="tw:flex! tw:items-center! tw:gap-1! tw:shadow-sm!"
            >
              <FaSyncAlt className={loading ? "tw:motion-safe:animate-spin" : ""} /> Refresh
            </Button>
            <Button
              color="success"
              size="sm"
              onClick={openCreateModal}
              disabled={metadataLoading || channels.length === 0 || providers.length === 0}
              className="tw:flex! tw:items-center! tw:gap-1! tw:font-semibold! tw:shadow-sm!"
            >
              <FaPlus /> + Add Provider API
            </Button>
          </div>
        </CardHeader>
      </Card>

      {!metadataLoading && (channels.length === 0 || providers.length === 0) && (
        <Alert color="warning" className="tw:mb-4!">
          Add active channels and providers to their master registries before registering provider API definitions.
        </Alert>
      )}

      {/* ── Metrics Summary Cards ── */}
      <Row className="grid-space-4 tw:mb-4!">
        <Col xs={6} md={3}>
          <Card className="border-0 tw:shadow-sm! tw:h-full!">
            <CardBody className="tw:p-4! tw:flex! tw:items-center! tw:justify-between!">
              <div>
                <span className="text-muted small tw:uppercase! tw:font-semibold!">Total Catalog APIs</span>
                <h3 className="tw:mb-0! tw:font-bold! tw:mt-1! text-primary">{stats.total}</h3>
              </div>
              <div className="tw:rounded-full! tw:p-2! bg-primary bg-opacity-10 text-primary">
                <FaCode size={20} />
              </div>
            </CardBody>
          </Card>
        </Col>
        <Col xs={6} md={3}>
          <Card className="border-0 tw:shadow-sm! tw:h-full!">
            <CardBody className="tw:p-4! tw:flex! tw:items-center! tw:justify-between!">
              <div>
                <span className="text-muted small tw:uppercase! tw:font-semibold!">Active Endpoints</span>
                <h3 className="tw:mb-0! tw:font-bold! tw:mt-1! text-success">{stats.active}</h3>
              </div>
              <div className="tw:rounded-full! tw:p-2! bg-success bg-opacity-10 text-success">
                <FaCheck size={20} />
              </div>
            </CardBody>
          </Card>
        </Col>
        <Col xs={6} md={3}>
          <Card className="border-0 tw:shadow-sm! tw:h-full!">
            <CardBody className="tw:p-4! tw:flex! tw:items-center! tw:justify-between!">
              <div>
                <span className="text-muted small tw:uppercase! tw:font-semibold!">WhatsApp WBS APIs</span>
                <h3 className="tw:mb-0! tw:font-bold! tw:mt-1!" style={{ color: "#25D366" }}>{stats.wa}</h3>
              </div>
              <div className="tw:rounded-full! tw:p-2! text-white" style={{ backgroundColor: "#25D366" }}>
                <MessageCircleGlyph size="1em" />
              </div>
            </CardBody>
          </Card>
        </Col>
        <Col xs={6} md={3}>
          <Card className="border-0 tw:shadow-sm! tw:h-full!">
            <CardBody className="tw:p-4! tw:flex! tw:items-center! tw:justify-between!">
              <div>
                <span className="text-muted small tw:uppercase! tw:font-semibold!">RCS CX APIs</span>
                <h3 className="tw:mb-0! tw:font-bold! tw:mt-1! text-info">{stats.rcs}</h3>
              </div>
              <div className="tw:rounded-full! tw:p-2! bg-info bg-opacity-10 text-info">
                <RadioTowerGlyph size="1em" />
              </div>
            </CardBody>
          </Card>
        </Col>
      </Row>

      {/* ── Channel Filter Tabs & Search Controls ── */}
      <Card className="border-0 tw:shadow-sm! tw:mb-4!">
        <CardBody className="tw:p-4!">
          {/* Channel Pills */}
          <div className="tw:flex! tw:flex-wrap! tw:gap-1! tw:mb-4! tw:pb-2! border-bottom">
            <Button
              size="sm"
              color={selectedChannel === "ALL" ? "primary" : "light"}
              className="tw:font-semibold! tw:px-4! tw:rounded-full!"
              onClick={() => setSelectedChannel("ALL")}
            >
              All Channels ({apis.length})
            </Button>
            {channels.map((c) => {
              const code = (c.code || c.channelCode || "").toUpperCase();
              const isSel = selectedChannel === code;
              return (
                <Button
                  key={code}
                  size="sm"
                  color={isSel ? "dark" : "light"}
                  className="tw:font-semibold! tw:px-4! tw:rounded-full! tw:flex! tw:items-center! tw:gap-1!"
                  style={isSel ? { backgroundColor: CHANNEL_COLOR_MAP[code] || "#4f46e5", borderColor: CHANNEL_COLOR_MAP[code] || "#4f46e5" } : {}}
                  onClick={() => setSelectedChannel(code)}
                >
                  <span
                    className="tw:inline-block! tw:rounded-full!"
                    style={{ width: 8, height: 8, backgroundColor: CHANNEL_COLOR_MAP[code] || "#6c757d" }}
                  />
                  {c.name || code}
                </Button>
              );
            })}
          </div>

          {/* Filter Selects & Search Input */}
          <Row className="grid-space-2 tw:items-center!">
            <Col xs={12} md={3}>
              <div className="tw:relative!">
                <Input
                  size="sm"
                  placeholder="Search API name, path, operation..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="tw:ps-6!"
                />
                <FaSearch className="tw:absolute! text-muted" style={{ left: 10, top: 9 }} size={12} />
              </div>
            </Col>
            <Col xs={6} md={2}>
              <Input
                size="sm"
                type="select"
                value={selectedProvider}
                onChange={(e) => setSelectedProvider(e.target.value)}
              >
                <option value="ALL">All Providers</option>
                {providers.map((p) => (
                  <option key={p.code} value={p.code}>{p.name || p.code}</option>
                ))}
              </Input>
            </Col>
            <Col xs={6} md={2}>
              <Input
                size="sm"
                type="select"
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
              >
                <option value="ALL">All Categories</option>
                {API_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </Input>
            </Col>
            <Col xs={6} md={2}>
              <Input
                size="sm"
                type="select"
                value={selectedMethod}
                onChange={(e) => setSelectedMethod(e.target.value)}
              >
                <option value="ALL">All Methods</option>
                {HTTP_METHODS.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </Input>
            </Col>
            <Col xs={6} md={2}>
              <Input
                size="sm"
                type="select"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="ALL">All Statuses</option>
                <option value="ACTIVE">Active Only</option>
                <option value="INACTIVE">Inactive Only</option>
              </Input>
            </Col>
            <Col xs={12} md={1} className="tw:text-end!">
              <Button
                color="secondary"
                outline
                size="sm"
                className="tw:w-full!"
                onClick={() => {
                  setSelectedChannel("ALL");
                  setSelectedProvider("ALL");
                  setSelectedCategory("ALL");
                  setSelectedMethod("ALL");
                  setStatusFilter("ALL");
                  setSearch("");
                }}
              >
                Reset
              </Button>
            </Col>
          </Row>
        </CardBody>
      </Card>

      {/* ── Table Card ── */}
      <Card className="border-0 tw:shadow-sm!">
        <CardBody className="tw:p-0!">
          {loading ? (
            <div className="tw:py-12! tw:text-center!">
              <Spinner color="primary" />
              <p className="tw:mt-2! text-muted small">Loading Provider APIs...</p>
            </div>
          ) : apis.length === 0 ? (
            <div className="tw:py-12! tw:text-center! text-muted">
              <FaCode size={40} className="tw:mb-2! text-secondary tw:opacity-50!" />
              <h5>No Provider APIs found</h5>
              <p className="small tw:mb-4!">No matching API definitions in catalog for the selected filters.</p>
              <Button
                color="primary"
                size="sm"
                onClick={openCreateModal}
                disabled={metadataLoading || channels.length === 0 || providers.length === 0}
              >
                <FaPlus className="tw:me-1!" /> Add New API
              </Button>
            </div>
          ) : (
            <div className="table-responsive">
              <Table hover className="tw:align-middle! tw:mb-0!">
                <thead className="table-light">
                  <tr>
                    <th style={{ width: 140 }}>CHANNEL &amp; PROVIDER</th>
                    <th>OPERATION &amp; NAME</th>
                    <th>METHOD &amp; ENDPOINT</th>
                    <th>AUTH TYPE</th>
                    <th className="tw:text-center!" style={{ width: 90 }}>STATUS</th>
                    <th style={{ minWidth: 120 }}>CREATED AT</th>
                    <th style={{ minWidth: 120 }}>UPDATED AT</th>
                    <th className="tw:text-end!" style={{ width: 100 }}>ACTIONS</th>
                  </tr>
                </thead>
                <tbody>
                  {apis.map((item) => {
                    const ch = (item.channelCode || item.channel || "GENERAL").toUpperCase();
                    const pr = (item.providerCode || item.provider || "UNKNOWN").toUpperCase();
                    const fullUrl = `${item.baseUrl || ""}${item.endpointPath || ""}`;
                    const method = (item.method || "POST").toUpperCase();

                    return (
                      <tr key={item._id}>
                        {/* Channel & Provider */}
                        <td>
                          <div className="tw:flex! tw:flex-col! tw:gap-1!">
                            <span
                              className="badge tw:px-2! tw:py-1! text-white tw:font-semibold!"
                              style={{
                                backgroundColor: CHANNEL_COLOR_MAP[ch] || "#4f46e5",
                                width: "fit-content",
                                fontSize: "0.75rem",
                              }}
                            >
                              {ch}
                            </span>
                            <span className="tw:font-bold! small text-dark">{pr}</span>
                          </div>
                        </td>

                        {/* Operation & Name */}
                        <td>
                          <div>
                            <div className="tw:flex! tw:items-center! tw:gap-1.5! tw:flex-wrap!">
                              <Badge color="light" className="text-dark border tw:font-mono! tw:px-1.5! tw:py-1!">
                                {item.operation}
                              </Badge>
                              <Badge color="info" pill className="tw:uppercase!" style={{ fontSize: "0.68rem" }}>
                                {item.category || "GENERAL"}
                              </Badge>
                            </div>
                            <div className="tw:font-bold! tw:mt-1! text-primary" style={{ fontSize: "0.88rem" }}>
                              {item.name}
                            </div>
                            {item.description && (
                              <div className="text-muted small tw:truncate!" style={{ maxWidth: 350 }}>
                                {item.description}
                              </div>
                            )}
                          </div>
                        </td>

                        {/* Method & Endpoint */}
                        <td>
                          <div className="tw:flex! tw:items-center! tw:gap-2!">
                            <Badge color={METHOD_COLOR_MAP[method] || "secondary"} className="tw:font-bold! tw:px-2! tw:py-1!">
                              {method}
                            </Badge>
                            <span className="tw:font-mono! small tw:truncate!" style={{ maxWidth: 300 }} title={fullUrl}>
                              {item.endpointPath}
                            </span>
                          </div>
                          <div className="text-muted small tw:truncate!" style={{ maxWidth: 350 }}>
                            {item.baseUrl}
                          </div>
                        </td>

                        {/* Auth */}
                        <td>
                          <Badge color="secondary" outline className="tw:uppercase! tw:font-mono! tw:px-2! tw:py-1!">
                            {item.authType || "BEARER"}
                          </Badge>
                          {item.authKeyField && (
                            <div className="text-muted small tw:font-mono!">
                              key: {item.authKeyField}
                            </div>
                          )}
                        </td>

                        {/* Status */}
                        <td className="tw:text-center!">
                          <Button
                            color={item.isActive ? "success" : "secondary"}
                            size="sm"
                            className="tw:px-2! tw:py-0.5! tw:rounded-full! tw:font-semibold!"
                            style={{ fontSize: "0.75rem" }}
                            onClick={() => handleToggle(item)}
                          >
                            {item.isActive ? "Active" : "Inactive"}
                          </Button>
                        </td>

                        {/* Created At */}
                        <td>
                          {(() => {
                            const { date, time } = formatTableDateTime(item.createdAt);
                            return (
                              <div>
                                <div className="small tw:font-semibold! text-dark tw:whitespace-nowrap!">{date}</div>
                                {time && (
                                  <div className="text-muted tw:font-mono!" style={{ fontSize: "10.5px" }}>
                                    {time}
                                  </div>
                                )}
                              </div>
                            );
                          })()}
                        </td>

                        {/* Updated At */}
                        <td>
                          {(() => {
                            const { date, time } = formatTableDateTime(item.updatedAt || item.createdAt);
                            return (
                              <div>
                                <div className="small tw:font-semibold! text-dark tw:whitespace-nowrap!">{date}</div>
                                {time && (
                                  <div className="text-muted tw:font-mono!" style={{ fontSize: "10.5px" }}>
                                    {time}
                                  </div>
                                )}
                              </div>
                            );
                          })()}
                        </td>

                        {/* Actions */}
                        <td className="tw:text-end!">
                          <UncontrolledDropdown>
                            <DropdownToggle color="light" size="sm" className="btn-icon">
                              <FaEllipsisV />
                            </DropdownToggle>
                            <DropdownMenu end>
                              <DropdownItem onClick={() => openInspectModal(item)}>
                                <FaInfoCircle className="tw:me-2! text-info" /> Inspect Details &amp; Payload
                              </DropdownItem>
                              <DropdownItem onClick={() => openTestModal(item)}>
                                <FaPlay className="tw:me-2! text-success" /> Test Dispatch Probe
                              </DropdownItem>
                              <DropdownItem onClick={() => openEditModal(item)}>
                                <FaEdit className="tw:me-2! text-primary" /> Edit API Definition
                              </DropdownItem>
                              <DropdownItem onClick={() => handleToggle(item)}>
                                <span className={item.isActive ? "text-warning" : "text-success"}>
                                  {item.isActive ? "Deactivate API" : "Activate API"}
                                </span>
                              </DropdownItem>
                              <DropdownItem divider />
                              <DropdownItem onClick={() => handleDelete(item)} className="text-danger">
                                <FaTrash className="tw:me-2!" /> Delete API
                              </DropdownItem>
                            </DropdownMenu>
                          </UncontrolledDropdown>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </Table>
            </div>
          )}
        </CardBody>
      </Card>

      {/* ── Add / Edit Modal ── */}
      <Modal isOpen={modalOpen} toggle={() => setModalOpen(false)} size="lg" backdrop="static">
        <ModalHeader toggle={() => setModalOpen(false)} className="bg-light">
          <span className="tw:font-bold!">{editingId ? "Edit Provider API Definition" : "Register New Provider API"}</span>
        </ModalHeader>
        <Form onSubmit={handleSave}>
          <ModalBody className="tw:p-6!">
            {/* Modal Tabs */}
            <Nav tabs className="tw:mb-4!">
              <NavItem>
                <NavLink
                  className={modalTab === "general" ? "active tw:font-bold! text-primary" : "text-muted"}
                  onClick={() => setModalTab("general")}
                  style={{ cursor: "pointer" }}
                >
                  1. General &amp; Endpoint
                </NavLink>
              </NavItem>
              <NavItem>
                <NavLink
                  className={modalTab === "auth" ? "active tw:font-bold! text-primary" : "text-muted"}
                  onClick={() => setModalTab("auth")}
                  style={{ cursor: "pointer" }}
                >
                  2. Auth &amp; Headers
                </NavLink>
              </NavItem>
              <NavItem>
                <NavLink
                  className={modalTab === "mappings" ? "active tw:font-bold! text-primary" : "text-muted"}
                  onClick={() => setModalTab("mappings")}
                  style={{ cursor: "pointer" }}
                >
                  3. Payloads &amp; Mappings
                </NavLink>
              </NavItem>
            </Nav>

            {modalTab === "general" && (
              <Row className="grid-space-4">
                <Col md={6}>
                  <FormGroup>
                    <Label className="small tw:font-bold!">Channel Code <span className="text-danger">*</span></Label>
                    <Input
                      type="select"
                      value={form.channelCode}
                      onChange={(e) => {
                        const channelCode = e.target.value.toUpperCase();
                        const nextProviders = providers.filter((provider) => {
                          if (!Array.isArray(provider.channels) || provider.channels.length === 0) return true;
                          return provider.channels.some((channel) => String(channel).toUpperCase() === channelCode);
                        });
                        const currentProvider = nextProviders.find(
                          (provider) => String(provider.code).toUpperCase() === String(form.providerCode).toUpperCase()
                        );
                        setForm((prev) => ({
                          ...prev,
                          channelCode,
                          providerCode: currentProvider?.code || nextProviders[0]?.code || "",
                        }));
                      }}
                    >
                      {!form.channelCode && <option value="">Select a channel</option>}
                      {form.channelCode && !channels.some((channel) => String(channel.code).toUpperCase() === String(form.channelCode).toUpperCase()) && (
                        <option value={form.channelCode}>{form.channelCode} (not in channel master)</option>
                      )}
                      {channels.map((c) => (
                        <option key={c.code} value={c.code}>{c.name} ({c.code})</option>
                      ))}
                    </Input>
                  </FormGroup>
                </Col>
                <Col md={6}>
                  <FormGroup>
                    <Label className="small tw:font-bold!">Provider Code <span className="text-danger">*</span></Label>
                    <Input
                      type="select"
                      value={form.providerCode}
                      onChange={(e) => setForm({ ...form, providerCode: e.target.value.toUpperCase() })}
                    >
                      {!form.providerCode && <option value="">Select a provider</option>}
                      {form.providerCode && !availableModalProviders.some(
                        (provider) => String(provider.code).toUpperCase() === String(form.providerCode).toUpperCase()
                      ) && (
                        <option value={form.providerCode}>{form.providerCode} (not in provider master)</option>
                      )}
                      {availableModalProviders.map((p) => (
                        <option key={p.code} value={p.code}>{p.name} ({p.code})</option>
                      ))}
                    </Input>
                  </FormGroup>
                </Col>
                <Col md={6}>
                  <FormGroup>
                    <Label className="small tw:font-bold!">Operation Machine Key <span className="text-danger">*</span></Label>
                    <Input
                      type="text"
                      placeholder="e.g. CREATE_TEMPLATE, SEND_MESSAGE, LOGIN"
                      value={form.operation}
                      onChange={(e) => setForm({ ...form, operation: e.target.value.toUpperCase() })}
                      required
                    />
                  </FormGroup>
                </Col>
                <Col md={6}>
                  <FormGroup>
                    <Label className="small tw:font-bold!">Functional Category</Label>
                    <Input
                      type="select"
                      value={form.category}
                      onChange={(e) => setForm({ ...form, category: e.target.value })}
                    >
                      {API_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))}
                    </Input>
                  </FormGroup>
                </Col>
                <Col md={12}>
                  <FormGroup>
                    <Label className="small tw:font-bold!">API Name <span className="text-danger">*</span></Label>
                    <Input
                      type="text"
                      placeholder="e.g. Route Mobile WBS Template Submission API"
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      required
                    />
                  </FormGroup>
                </Col>
                <Col md={12}>
                  <FormGroup>
                    <Label className="small tw:font-bold!">Description</Label>
                    <Input
                      type="textarea"
                      rows={2}
                      placeholder="What this provider API does..."
                      value={form.description}
                      onChange={(e) => setForm({ ...form, description: e.target.value })}
                    />
                  </FormGroup>
                </Col>
                <Col md={3}>
                  <FormGroup>
                    <Label className="small tw:font-bold!">HTTP Method <span className="text-danger">*</span></Label>
                    <Input
                      type="select"
                      value={form.method}
                      onChange={(e) => setForm({ ...form, method: e.target.value })}
                    >
                      {HTTP_METHODS.map((m) => (
                        <option key={m} value={m}>{m}</option>
                      ))}
                    </Input>
                  </FormGroup>
                </Col>
                <Col md={5}>
                  <FormGroup>
                    <Label className="small tw:font-bold!">Base URL <span className="text-danger">*</span></Label>
                    <Input
                      type="text"
                      placeholder="https://apis.rmlconnect.net"
                      value={form.baseUrl}
                      onChange={(e) => setForm({ ...form, baseUrl: e.target.value })}
                      required
                    />
                  </FormGroup>
                </Col>
                <Col md={4}>
                  <FormGroup>
                    <Label className="small tw:font-bold!">Endpoint Path <span className="text-danger">*</span></Label>
                    <Input
                      type="text"
                      placeholder="/wba/templates"
                      value={form.endpointPath}
                      onChange={(e) => setForm({ ...form, endpointPath: e.target.value })}
                      required
                    />
                  </FormGroup>
                </Col>
              </Row>
            )}

            {modalTab === "auth" && (
              <Row className="grid-space-4">
                <Col md={6}>
                  <FormGroup>
                    <Label className="small tw:font-bold!">Authentication Type</Label>
                    <Input
                      type="select"
                      value={form.authType}
                      onChange={(e) => setForm({ ...form, authType: e.target.value })}
                    >
                      {AUTH_TYPES.map((a) => (
                        <option key={a} value={a}>{a}</option>
                      ))}
                    </Input>
                  </FormGroup>
                </Col>
                <Col md={6}>
                  <FormGroup>
                    <Label className="small tw:font-bold!">Auth Key Field (Credential Reference)</Label>
                    <Input
                      type="text"
                      placeholder="e.g. jwtAuth, apiKey, token, password"
                      value={form.authKeyField}
                      onChange={(e) => setForm({ ...form, authKeyField: e.target.value })}
                    />
                  </FormGroup>
                </Col>
                <Col md={12}>
                  <FormGroup>
                    <Label className="small tw:font-bold!">Headers Template (JSON format)</Label>
                    <Input
                      type="textarea"
                      rows={4}
                      className="tw:font-mono! small"
                      value={form.headersTemplate}
                      onChange={(e) => setForm({ ...form, headersTemplate: e.target.value })}
                    />
                    <small className="text-muted">Dynamic placeholders like <code>{`{jwtAuth}`}</code> or <code>{`Bearer {token}`}</code> will be injected at runtime.</small>
                  </FormGroup>
                </Col>
                <Col md={6}>
                  <FormGroup>
                    <Label className="small tw:font-bold!">Rate Limit (req/sec)</Label>
                    <Input
                      type="number"
                      value={form.rateLimitPerSec}
                      onChange={(e) => setForm({ ...form, rateLimitPerSec: e.target.value })}
                    />
                  </FormGroup>
                </Col>
                <Col md={6} className="tw:flex! tw:items-center! tw:pt-6!">
                  <FormGroup check>
                    <Input
                      type="checkbox"
                      id="apiActiveCheck"
                      checked={form.isActive}
                      onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                    />
                    <Label check for="apiActiveCheck" className="tw:font-semibold!">
                      API Endpoint is Active &amp; Ready for Transmission
                    </Label>
                  </FormGroup>
                </Col>
              </Row>
            )}

            {modalTab === "mappings" && (
              <Row className="grid-space-4">
                <Col md={6}>
                  <FormGroup>
                    <Label className="small tw:font-bold!">Request Parameter Mapping (JSON)</Label>
                    <Input
                      type="textarea"
                      rows={5}
                      className="tw:font-mono! small"
                      value={form.requestMapping}
                      onChange={(e) => setForm({ ...form, requestMapping: e.target.value })}
                    />
                    <small className="text-muted">Maps BeyondSend canonical payload keys to vendor payload keys.</small>
                  </FormGroup>
                </Col>
                <Col md={6}>
                  <FormGroup>
                    <Label className="small tw:font-bold!">Response Parameter Mapping (JSON)</Label>
                    <Input
                      type="textarea"
                      rows={5}
                      className="tw:font-mono! small"
                      value={form.responseMapping}
                      onChange={(e) => setForm({ ...form, responseMapping: e.target.value })}
                    />
                    <small className="text-muted">Extracts vendor response IDs, status codes, and error reasons.</small>
                  </FormGroup>
                </Col>
                <Col md={6}>
                  <FormGroup>
                    <Label className="small tw:font-bold!">Sample Payload (JSON)</Label>
                    <Input
                      type="textarea"
                      rows={5}
                      className="tw:font-mono! small"
                      value={form.samplePayload}
                      onChange={(e) => setForm({ ...form, samplePayload: e.target.value })}
                    />
                  </FormGroup>
                </Col>
                <Col md={6}>
                  <FormGroup>
                    <Label className="small tw:font-bold!">Sample Response (JSON)</Label>
                    <Input
                      type="textarea"
                      rows={5}
                      className="tw:font-mono! small"
                      value={form.sampleResponse}
                      onChange={(e) => setForm({ ...form, sampleResponse: e.target.value })}
                    />
                  </FormGroup>
                </Col>
              </Row>
            )}
          </ModalBody>
          <ModalFooter className="bg-light">
            <Button color="secondary" size="sm" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button
              color="primary"
              size="sm"
              type="submit"
              disabled={actionLoading || !form.channelCode || !form.providerCode}
            >
              {actionLoading ? <Spinner size="sm" className="tw:me-1!" /> : null}
              {editingId ? "Save Changes" : "Register API"}
            </Button>
          </ModalFooter>
        </Form>
      </Modal>

      {/* ── Inspect Details Modal ── */}
      <Modal isOpen={inspectModalOpen} toggle={() => setInspectModalOpen(false)} size="lg">
        <ModalHeader toggle={() => setInspectModalOpen(false)}>
          <span className="tw:font-bold!">{inspectItem?.name || "API Specification"}</span>
        </ModalHeader>
        <ModalBody className="tw:p-4!">
          {inspectItem && (
            <div>
              <div className="tw:p-2.5! tw:rounded-md! bg-light tw:mb-4! tw:flex! tw:items-center! tw:justify-between!">
                <div className="tw:flex! tw:items-center! tw:gap-2!">
                  <Badge color={METHOD_COLOR_MAP[inspectItem.method] || "primary"}>{inspectItem.method}</Badge>
                  <span className="tw:font-mono! small tw:font-bold!">{inspectItem.baseUrl}{inspectItem.endpointPath}</span>
                </div>
                <Button
                  size="sm"
                  color="light"
                  className="border"
                  onClick={() => handleCopy(`${inspectItem.baseUrl}${inspectItem.endpointPath}`, "url")}
                >
                  {copiedKey === "url" ? <FaCheck className="text-success" /> : <FaCopy />}
                </Button>
              </div>

              <Row className="grid-space-2 tw:mb-4!">
                <Col xs={4}>
                  <small className="text-muted tw:block!">Channel</small>
                  <span className="tw:font-bold!">{inspectItem.channelCode || inspectItem.channel}</span>
                </Col>
                <Col xs={4}>
                  <small className="text-muted tw:block!">Provider</small>
                  <span className="tw:font-bold!">{inspectItem.providerCode || inspectItem.provider}</span>
                </Col>
                <Col xs={4}>
                  <small className="text-muted tw:block!">Auth Scheme</small>
                  <span className="tw:font-bold!">{inspectItem.authType} ({inspectItem.authKeyField || "apiKey"})</span>
                </Col>
                <Col xs={6} className="tw:mt-2!">
                  <small className="text-muted tw:block!">Created At</small>
                  <span className="tw:font-semibold! text-dark tw:font-mono! small">
                    {formatTableDateTime(inspectItem.createdAt).date} {formatTableDateTime(inspectItem.createdAt).time}
                  </span>
                </Col>
                <Col xs={6} className="tw:mt-2!">
                  <small className="text-muted tw:block!">Last Updated</small>
                  <span className="tw:font-semibold! text-dark tw:font-mono! small">
                    {formatTableDateTime(inspectItem.updatedAt || inspectItem.createdAt).date} {formatTableDateTime(inspectItem.updatedAt || inspectItem.createdAt).time}
                  </span>
                </Col>
              </Row>

              <Label className="small tw:font-bold! tw:mt-2!">Headers Template</Label>
              <pre className="tw:p-2! bg-dark text-white tw:rounded-md! tw:font-mono! small" style={{ maxHeight: 150 }}>
                {JSON.stringify(inspectItem.headersTemplate || {}, null, 2)}
              </pre>

              {inspectItem.samplePayload && (
                <>
                  <Label className="small tw:font-bold! tw:mt-2!">Sample Request Payload</Label>
                  <pre className="tw:p-2! bg-dark text-white tw:rounded-md! tw:font-mono! small" style={{ maxHeight: 180 }}>
                    {JSON.stringify(inspectItem.samplePayload, null, 2)}
                  </pre>
                </>
              )}

              {inspectItem.sampleResponse && (
                <>
                  <Label className="small tw:font-bold! tw:mt-2!">Sample Response Format</Label>
                  <pre className="tw:p-2! bg-dark text-white tw:rounded-md! tw:font-mono! small" style={{ maxHeight: 180 }}>
                    {JSON.stringify(inspectItem.sampleResponse, null, 2)}
                  </pre>
                </>
              )}
            </div>
          )}
        </ModalBody>
        <ModalFooter>
          <Button color="secondary" size="sm" onClick={() => setInspectModalOpen(false)}>
            Close
          </Button>
        </ModalFooter>
      </Modal>

      {/* ── Test Probe Modal ── */}
      <Modal isOpen={testModalOpen} toggle={() => setTestModalOpen(false)} size="md">
        <ModalHeader toggle={() => setTestModalOpen(false)}>
          <span className="tw:font-bold!">Test Dispatch Probe: {testItem?.operation}</span>
        </ModalHeader>
        <ModalBody className="tw:p-4!">
          <p className="small text-muted tw:mb-2!">
            Simulate or dispatch a live request to <strong>{testItem?.name}</strong> using current account credentials.
          </p>
          <FormGroup>
            <Label className="small tw:font-bold!">Test Request Payload (JSON)</Label>
            <Input
              type="textarea"
              rows={6}
              className="tw:font-mono! small"
              value={testPayload}
              onChange={(e) => setTestPayload(e.target.value)}
            />
          </FormGroup>

          {testResult && (
            <div className="tw:mt-4!">
              <Label className="small tw:font-bold!">Dispatch Result</Label>
              <pre
                className={`tw:p-2! tw:rounded-md! tw:font-mono! small ${testResult.success ? "bg-success bg-opacity-10 text-success border border-success" : "bg-danger bg-opacity-10 text-danger border border-danger"}`}
                style={{ maxHeight: 200 }}
              >
                {JSON.stringify(testResult, null, 2)}
              </pre>
            </div>
          )}
        </ModalBody>
        <ModalFooter>
          <Button color="secondary" size="sm" onClick={() => setTestModalOpen(false)}>
            Close
          </Button>
          <Button color="success" size="sm" onClick={handleExecuteTest} disabled={testLoading}>
            {testLoading ? <Spinner size="sm" className="tw:me-1!" /> : <FaPlay className="tw:me-1!" />} Execute Probe
          </Button>
        </ModalFooter>
      </Modal>
    </div>
  );
};

export default ProviderApiCatalogManagement;
