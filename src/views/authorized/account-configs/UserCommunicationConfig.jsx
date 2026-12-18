import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  Card, CardBody, CardHeader, CardFooter, Button, Form, FormGroup,
  Label, Input, Row, Col, Spinner, Badge,
  TabContent, TabPane,
  InputGroup, InputGroupText, Table, Modal, ModalHeader, ModalBody, ModalFooter
} from "reactstrap";
import {
  FaArrowLeft, FaSave, FaEye, FaCogs,
  FaServer, FaComments, FaPhoneAlt, FaEnvelope,
  FaSearch, FaUserFriends, FaExchangeAlt,
  FaTimes, FaBroadcastTower, FaUserTag,
  FaCheckCircle, FaSlidersH, FaSignInAlt,
  FaTelegramPlane, FaPlug, FaStar,
  FaInfoCircle, FaWhatsapp, FaPlus, FaEdit, FaTrash
} from "react-icons/fa";
import apiClient from "@apiService";
import { handleImpersonateLogin } from "@/utilities/impersonate";
import { useToast, ToastContainer, wpSwal } from "@/utilities/WPToast";
import { PageLoader } from "@/components";
import { encryptUserId, decryptUserId } from "@/utilities/secureId";

const AVAILABLE_CHANNELS = [
  { key: "email", label: "Email", icon: <FaEnvelope />, color: "#228be6", desc: "Transactional & SMTP Relay" },
  { key: "sms", label: "SMS", icon: <FaPhoneAlt />, color: "#0ca678", desc: "DLT OTP, Promo & Transactional" },
  { key: "whatsapp", label: "WhatsApp", icon: <FaComments />, color: "#25D366", desc: "Meta Graph API & WBS" },
  { key: "rcs", label: "RCS", icon: <FaBroadcastTower />, color: "#7950f2", desc: "Google RBM & Verified Rich Cards" },
  { key: "voice", label: "Voice", icon: <FaPhoneAlt />, color: "#fd7e14", desc: "OBD IVR & Click2Call Pulse" },
  { key: "telegram", label: "Telegram", icon: <FaTelegramPlane />, color: "#0088cc", desc: "BotFather Token & Webhooks" },
  { key: "push", label: "Push", icon: <FaBroadcastTower />, color: "#e64980", desc: "Firebase Cloud Messaging & WebPush" },
];

const getRoutingEntry = (routingConfig, channel) =>
  routingConfig?.configurations?.find(
    (entry) => String(entry.channel || "").toLowerCase() === channel
  ) || routingConfig?.[channel] || {};

const createAccountConfigId = (channel, provider) => {
  const providerCode = String(provider || "custom").toLowerCase().replace(/[^a-z0-9_]/g, "_");
  const uniqueId = globalThis.crypto?.randomUUID?.() ||
    `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  return `cfg_${channel}_${providerCode}_${uniqueId}`;
};

const getProviderAccounts = (provider) =>
  Array.isArray(provider)
    ? provider
    : Array.isArray(provider?.configurations)
      ? provider.configurations
      : [];

const usable = account => account.isActive && account.status === "ACTIVE";
const tiers = ["primary", "secondary", "backup"];
const routingModes = {
  primary_failover: "Primary with failover", primary_only: "Primary only",
  PRIMARY: "Primary", SECONDARY: "Secondary", BACKUP: "Backup", AUTO: "Automatic",
  round_robin: "Round robin", priority_cost: "Priority and cost",
};

function accountRoute(accounts, route = {}) {
  const result = { defaultRouting: route.defaultRouting || "primary_failover" };
  const used = new Set();
  for (const tier of tiers) {
    const match = accounts.find(a => usable(a) && !used.has(a.configId) &&
      (tier === "primary" ? a.isPrimary : a.configId === route[tier + "ConfigId"]));
    if (match) used.add(match.configId);
    result[tier + "ConfigId"] = match?.configId || null;
    result[tier + "Vendor"] = match?.providerCode || null;
  }
  return result;
}

const settingsByChannel = {
  sms: ["senderId", "dltEntityId", "transactionalRouteKey", "promotionalRouteKey", "otpRouteKey", "implicitRouteKey", "explicitRouteKey"],
  whatsapp: ["brandMsisdn", "wabaId", "phoneNumberId"],
  rcs: ["agentId", "company"], voice: ["callerId"], email: ["host", "port", "fromEmail"],
  telegram: ["botId", "botName", "botUsername", "senderUsername", "webhookUrl", "callbackUrl"],
  push: ["projectId"],
};
const readable = key => key.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^./, c => c.toUpperCase());

function accountFields(provider, account) {
  const fields = new Map((provider?.credentialSchema || []).map(f => [f.name, f]));
  const fallback = account.providerCode === "telegram_bot" || account.providerCode === "telegram_gateway"
    ? ["token"] : account.authType === "basic" ? ["username", "password"] : [account.authType === "bearer" ? "token" : "apiKey"];
  const keys = Object.keys(account.credentials || {});
  if (!fields.size) {
    for (const key of (keys.length ? keys : fallback)) {
      fields.set(key, {name:key, label:readable(key), secret:true});
    }
  }
  if (["routemobile","routemobile_wa","wbs"].includes(account.providerCode) && fields.has("username")) {
    fields.delete("jwtAuth");
    fields.delete("baseUrl");
  }
  return [...fields.values()];
}

const UserCommunicationConfig = ({ userId: propUserId = null }) => {
  const { userId: routeUserId } = useParams();
  const navigate = useNavigate();
  const { toasts, toast } = useToast();

  // Decrypt URL parameter if provided
  const effectiveUserId = useMemo(() => {
    const raw = propUserId || routeUserId || "";
    if (!raw) return "";
    const dec = decryptUserId(raw);
    return dec || raw;
  }, [propUserId, routeUserId]);

  const [activeTab, setActiveTab] = useState("channels");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const requestId = useRef(0);
  const [targetUser, setTargetUser] = useState(null);
  const [enabledChannels, setEnabledChannels] = useState([]);
  const [providersByChannel, setProvidersByChannel] = useState({});
  const [routes, setRoutes] = useState({});
  const [configReady, setConfigReady] = useState(false);
  // Dynamic Multi-Provider Multi-Account Architecture for ALL channels (RCS, WhatsApp, SMS, Voice, Email, Telegram)
  const [channelAccounts, setChannelAccounts] = useState({
    rcs: [],
    whatsapp: [],
    sms: [],
    voice: [],
    email: [],
    telegram: [],
    push: [],
  });
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [accountModalChannel, setAccountModalChannel] = useState("whatsapp");
  const [editingAccountIdx, setEditingAccountIdx] = useState(null);
  const [accountFormData, setAccountFormData] = useState({ credentials: {}, settings: {} });
  const choices = providersByChannel[accountModalChannel.toUpperCase()] || [];
  const preset = choices.find(p => p.code === accountFormData.providerCode);
  const fields = accountFields(preset, accountFormData);
  const [directoryLoading, setDirectoryLoading] = useState(false);
  const [usersList, setUsersList] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [channelFilter, setChannelFilter] = useState("ALL");
  const [switchModal, setSwitchModal] = useState(false);
  const [switchSearch, setSwitchSearch] = useState("");

  // Live Provider Details Modal & Connect State
  const [rawConfig, setRawConfig] = useState(null);
  const [detailsModalOpen, setDetailsModalOpen] = useState(false);
  const [activeDetailsProvider, setActiveDetailsProvider] = useState(null);

  const loadDirectory = useCallback(async () => {
    setDirectoryLoading(true);
    try {
      const res = await apiClient.get("/user-config/directory");
      const users = Array.isArray(res?.data) ? res.data : [];
      setUsersList(users.map(u => ({ ...u, name: u.fullName || u.email?.split("@")[0] || "User" })));
    } catch (err) {
      console.error("Failed to load users directory", err);
      setUsersList([]);
    } finally {
      setDirectoryLoading(false);
    }
  }, []);

  // Load Configuration for selected target user
  const loadConfig = useCallback(async () => {
    if (!effectiveUserId && routeUserId) return;
    const id = ++requestId.current;
    setTargetUser(null);
    setLoading(true);
    setConfigReady(false);
    setAccountModalOpen(false);
    try {
      const endpoint = effectiveUserId ? `/user-config/${effectiveUserId}` : "/user-config";
      const res = await apiClient.get(endpoint);
      if (id !== requestId.current) return;
      const resData = (res && res.data && (res.data.user || res.data.config)) ? res.data : (res?.data?.data || res?.data || res || {});

      setRawConfig(resData.config || resData);

      if (resData.user) {
        setTargetUser(resData.user);
      }
      if (Array.isArray(resData.enabledChannels)) {
        setEnabledChannels(resData.enabledChannels);
      } else if (resData.config?.enabledChannels && typeof resData.config.enabledChannels === "object") {
        const obj = resData.config.enabledChannels;
        const keys = Object.keys(obj).filter((k) => obj[k]);
        setEnabledChannels(keys);
      }
      const cfg = resData.config || {};
      setProvidersByChannel(resData.providersByChannel || {});
      setChannelAccounts(cfg.channelAccounts || {});
      setRoutes(Object.fromEntries(AVAILABLE_CHANNELS.map(({key}) => [key, getRoutingEntry(cfg.routingConfig, key)])));
      setDirty(false);
      setConfigReady(true);
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || "Failed to load communication config");
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [effectiveUserId, routeUserId, toast]);

  // Load config on mount or whenever effectiveUserId/routeUserId changes
  useEffect(() => {
    if (effectiveUserId || routeUserId) {
      loadConfig();
    }
  }, [effectiveUserId, routeUserId, loadConfig]);

  useEffect(() => {
    loadDirectory();
  }, [loadDirectory]);

  const handleChannelToggle = (channelKey) => {
    setDirty(true);
    setEnabledChannels((prev) => {
      if (prev.includes(channelKey)) {
        return prev.filter((c) => c !== channelKey);
      } else {
        return [...prev, channelKey];
      }
    });
  };

  const handleOpenAccountModal = (channel, idx = null) => {
    const ch = String(channel || "whatsapp").toLowerCase();
    const chAccounts = channelAccounts[ch] || [];
    setAccountModalChannel(ch);

    if (idx !== null && chAccounts[idx]) {
      const cur = chAccounts[idx];
      setEditingAccountIdx(idx);
      setAccountFormData({
        ...cur,
        configId: cur.configId || "",
        providerCode: cur.providerCode || "",
        accountLabel: cur.accountLabel || cur.configName || "",
        isPrimary: Boolean(cur.isPrimary),
        isUseThis: cur.isUseThis === true,
        isActive: cur.isActive !== false,
        status: cur.status || "ACTIVE",
        authType: cur.authType || "api_key",
        credentials: { ...Object.fromEntries((providersByChannel[ch.toUpperCase()]?.find(p => p.code === cur.providerCode)?.credentialSchema || [])
          .filter(f => cur.settings?.[f.name] != null).map(f => [f.name, cur.settings[f.name]])), ...(cur.credentials || {}) },
        settings: { ...(cur.settings || {}) },
      });
    } else {
      const chKey = ch === "email" ? "EMAIL" : ch.toUpperCase();
      const pList = providersByChannel[chKey] || [];
      const first = pList[0];
      if (!first) return toast.error("Register a provider in Settings → Providers first.");
      setEditingAccountIdx(null);
      setAccountFormData(newAccount(ch, first));
    }

    setAccountModalOpen(true);
  };

  const newAccount = (ch, provider) => {
    const list = channelAccounts[ch] || [];
    let count = list.filter(a => a.providerCode === provider.code).length;
    while (list.some(a => a.accountLabel === provider.name + " " + (count + 1))) count++;
    return {
      configId: createAccountConfigId(ch, provider.code), providerCode: provider.code,
      accountLabel: provider.name + " " + (count + 1), priority: list.length + 1,
      isPrimary: !list.some(usable), isActive: true, status: "ACTIVE",
      authType: provider.authType || "api_key", credentials: {}, senderInfo: [],
      settings: { baseUrl: provider.baseUrl || "" },
    };
  };

  const handleSelectAccountPreset = code => {
    const provider = choices.find(p => p.code === code);
    if (provider) setAccountFormData(newAccount(accountModalChannel, provider));

  };
  const handleSaveAccount = () => {
    if (!accountFormData.accountLabel?.trim()) {
      toast.error("Account Label is required (e.g. Primary Account, OTP Route, etc.)");
      return;
    }
    if (!accountFormData.providerCode?.trim()) {
      toast.error("Provider is required");
      return;
    }

    const ch = accountModalChannel;
    const cleanCode = accountFormData.providerCode.toLowerCase().trim();
    const channelKey = ch === "email" ? "EMAIL" : ch.toUpperCase();
    const selectedProvider = (providersByChannel[channelKey] || []).find(
      (provider) => String(provider.code || "").toLowerCase() === cleanCode
    );
    const isRmlModalAccount =
      ch === "whatsapp" && ["routemobile", "routemobile_wa", "wbs"].includes(cleanCode);
    const syncedCredentials = { ...(accountFormData.credentials || {}) };
    if (isRmlModalAccount) {
      const resolvedModalSender =
        syncedCredentials.senderNumber ||
        syncedCredentials.senderMsisdn ||
        accountFormData.settings?.brandMsisdn ||
        "";
      if (resolvedModalSender) {
        syncedCredentials.senderNumber = resolvedModalSender;
        syncedCredentials.senderMsisdn = syncedCredentials.senderMsisdn || resolvedModalSender;
      }
    }

    if ((channelAccounts[ch] || []).some(a => a.configId !== accountFormData.configId && a.accountLabel.trim().toLowerCase() === accountFormData.accountLabel.trim().toLowerCase())) {
      return toast.error("Choose a unique account name for this channel.");
    }
    if (accountFormData.isActive && accountFormData.status === "ACTIVE") {
      const hasRmlUserPwd =
        isRmlModalAccount &&
        String(syncedCredentials.username || syncedCredentials.userId || "").trim() !== "" &&
        String(syncedCredentials.password || "").trim() !== "";
      const missingCredential = (selectedProvider?.credentialSchema || []).find(
        (field) => {
          if (!field.required) return false;
          if (field.name === "jwtAuth" && hasRmlUserPwd) return false;
          const val = syncedCredentials?.[field.name];
          return val === undefined || val === null || (typeof val === "string" && !val.trim());
        }
      );
      if (missingCredential) {
        toast.error(`${missingCredential.label || missingCredential.name} is required for this provider.`);
        return;
      }
    }
    if (accountFormData.isPrimary && (!accountFormData.isActive || accountFormData.status !== "ACTIVE")) {
      toast.error("Only an active, verified account can be selected as primary.");
      return;
    }
    const settings = { ...accountFormData.settings };
    for (const key of settingsByChannel[ch]) {
      const value = syncedCredentials[key];
      if (value !== undefined && !String(value).startsWith("•")) settings[key] = value;
    }
    const next = { ...accountFormData, accountLabel: accountFormData.accountLabel.trim(), credentials: syncedCredentials, settings };
    const list = [...(channelAccounts[ch] || [])];
    if (editingAccountIdx === null) list.push(next);
    else list[editingAccountIdx] = next;
    updateAccounts(ch, list, next.isPrimary ? next.configId : null);
    setAccountModalOpen(false);
    toast.success("Account staged. Save Configuration to apply changes.");
  };

  const handleDeleteAccount = async (channel, idx) => {
    const ch = String(channel).toLowerCase();
    const targetAcc = channelAccounts[ch]?.[idx];
    if (!targetAcc) return;

    const isConfirmed = await wpSwal.confirm(
      "Remove Provider Account?",
      `Are you sure you want to remove "${targetAcc.accountLabel || targetAcc.providerCode}" from ${ch.toUpperCase()}?`
    );
    if (!isConfirmed) return;

    updateAccounts(ch, channelAccounts[ch].filter((_, i) => i !== idx));
  };

  const updateAccounts = (ch, list, preferredId) => {
    const active = list.filter(usable);
    const primary = active.find(a => a.configId === preferredId) || active.find(a => a.isPrimary) || active[0];
    const updated = list.map(a => ({ ...a, isPrimary: a === primary,
      isUseThis: a === primary || (a.providerCode !== primary?.providerCode && usable(a) && a.isUseThis) }));
    setDirty(true);
    setChannelAccounts(prev => ({ ...prev, [ch]: updated }));
    setRoutes(prev => ({ ...prev, [ch]: accountRoute(updated, prev[ch]) }));
  };
  const handleSetPrimaryAccount = (ch, acc) => updateAccounts(ch, channelAccounts[ch], acc.configId);

  const handleOpenProviderDetails = async (channel, provider, configId = "") => {
    const uid = targetUser?._id || effectiveUserId;
    setActiveDetailsProvider({
      channel,
      provider,
      loading: true,
      catalogApis: [],
    });
    setDetailsModalOpen(true);

    try {
      const res = await apiClient.get(`/user-config/provider-details?channel=${channel}&provider=${provider}${configId ? `&configId=${encodeURIComponent(configId)}` : ""}${uid ? `&userId=${uid}` : ""}`);
      const data = res?.data || {};
      setActiveDetailsProvider({
        channel,
        provider,
        isPrimary: data.isPrimary,
        status: data.status,
        routing: data.routing || {},
        userData: data.userData,
        senderInfo: data.senderInfo || [],
        settings: data.settings || {},
        credentials: data.credentials || null,
        lastVerifiedAt: data.lastVerifiedAt,
        catalogApis: data.catalogApis || [],
        baseUrl: data.credentials?.baseUrl || "",
        loading: false,
      });
    } catch (err) {
      console.warn("Failed to fetch live provider details, falling back to local state:", err);
      const channelCfg = rawConfig?.[`${channel}Config`];
      let provCfg = null;
      if (channelCfg && channelCfg[provider]) {
        const configurations = getProviderAccounts(channelCfg[provider]);
        provCfg =
          configurations.find((configuration) => configuration.configId === configId) ||
          configurations.find((configuration) => configuration.isPrimary && configuration.isActive && configuration.status === "ACTIVE") ||
          configurations.find((configuration) => configuration.isActive && configuration.status === "ACTIVE") ||
          configurations[0] ||
          channelCfg[provider];
      }
      setActiveDetailsProvider({
        channel,
        provider,
        isPrimary: getRoutingEntry(rawConfig?.routingConfig, channel).primaryConfigId === configId,
        status: provCfg?.status || "CONFIGURED",
        routing: getRoutingEntry(rawConfig?.routingConfig, channel),
        userData: provCfg?.settings?.userData || null,
        senderInfo: provCfg?.senderInfo || [],
        settings: provCfg?.settings || {},
        credentials: provCfg?.credentials || null,
        lastVerifiedAt: provCfg?.lastVerifiedAt || null,
        catalogApis: [],
        baseUrl: provCfg?.credentials?.baseUrl || "",
        loading: false,
      });
    }
  };

  /* ════════════════════════════════════════════════════════════════════════════
     DYNAMIC FLEET TOOLBAR & MULTI-ACCOUNT CARDS RENDERERS (ALL CHANNELS)
  ════════════════════════════════════════════════════════════════════════════ */
  const renderRouting = ch => {
    const list = channelAccounts[ch] || [];
    const active = list.filter(usable);
    if (!active.length) return <small className="text-muted">Add an active account to configure routing.</small>;
    const route = accountRoute(list, routes[ch]);
    const setRoute = (key, value) => {
      setDirty(true);
      setRoutes(prev => ({ ...prev, [ch]: { ...route, [key]: value } }));
    };
    return (
      <Row className="g-2">
        {tiers.map(tier => (
          <Col xs={12} sm={6} key={tier}>
            <Label className="small fw-semibold mb-1">{readable(tier)}</Label>
            <Input type="select" bsSize="sm" aria-label={ch + " " + tier}
              value={route[tier + "ConfigId"] || ""}
              onChange={e => tier === "primary" ? updateAccounts(ch, list, e.target.value) : setRoute(tier + "ConfigId", e.target.value)}>
              {(!route.primaryConfigId || tier !== "primary") && <option value="">{tier === "primary" ? "Select account" : "None"}</option>}
              {active.map(a => <option key={a.configId} value={a.configId}
                disabled={tier !== "primary" && tiers.some(t => t !== tier && a.configId === route[t + "ConfigId"])}>
                {a.accountLabel} · {a.providerCode}
              </option>)}
            </Input>
          </Col>
        ))}
        <Col xs={12} sm={6}>
          <Label className="small fw-semibold mb-1">Routing policy</Label>
          <Input type="select" bsSize="sm" aria-label={ch + " routing policy"} value={route.defaultRouting}
            onChange={e => setRoute("defaultRouting", e.target.value)}>
            {Object.entries(routingModes).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </Input>
        </Col>
      </Row>
    );
  };

  const renderChannelFleetToolbar = (channel, channelTitle, IconComponent, badgeColor = "primary") => {
    const ch = String(channel).toLowerCase();

    return (
      <div
        className="p-3 mb-4 rounded-3 border d-flex flex-wrap align-items-center justify-content-between gap-3 shadow-xs"
        style={{ background: "linear-gradient(135deg, #f8fafc 0%, #ffffff 100%)", borderColor: "#e2e8f0" }}
      >
        <div className="d-flex align-items-center gap-3" style={{minWidth: 0}}>
          <div
            className={`p-2.5 rounded-circle bg-${badgeColor} text-white d-flex align-items-center justify-content-center shadow-xs`}
            style={{ width: "42px", height: "42px" }}
          >
            <IconComponent size={20} />
          </div>
          <div>
            <div className="d-flex flex-wrap align-items-center gap-2">
              <h5 className="fw-bold text-dark mb-0">{channelTitle} accounts</h5>
              <label className="form-check form-switch mb-0">
                <input className="form-check-input" aria-label={"Enable " + channelTitle} type="checkbox"
                  checked={enabledChannels.includes(ch)} onChange={() => handleChannelToggle(ch)} />
                <span className="small">{enabledChannels.includes(ch) ? "Enabled" : "Disabled"}</span>
              </label>
            </div>
          </div>
        </div>
        <div className="d-flex flex-wrap align-items-center gap-2">
          <Button
            color={badgeColor}
            className="d-flex align-items-center gap-2 fw-bold text-white shadow-xs px-3.5 py-2"
            onClick={() => handleOpenAccountModal(ch)}
            title={`Add new ${channelTitle} provider account`}
          >
            <FaPlus size={13} /> Add Account
          </Button>
        </div>
      </div>
    );
  };

  const renderChannelAccountCards = (channel, channelTitle, IconComponent) => {
    const ch = String(channel).toLowerCase();
    const chAccounts = channelAccounts[ch] || [];

    if (chAccounts.length === 0) {
      return (
        <div className="p-4 bg-white rounded-3 border text-center text-muted shadow-xs mb-4">
          <div className="d-flex align-items-center justify-content-center gap-2 mb-2">
            <IconComponent size={24} className="text-primary" />
            <span className="fw-bold text-dark fs-6">No {channelTitle} Accounts Configured</span>
          </div>
          <p className="small mb-0">Choose Add Account to connect a registered provider.</p>
        </div>
      );
    }

    return (
      <div className="d-flex flex-column gap-3 mb-4">
        {chAccounts.map((acc, aIdx) => {
          const isPrimary = Boolean(acc.isPrimary);
          const pList = providersByChannel[ch === "email" ? "EMAIL" : ch.toUpperCase()] || [];
          const provInfo = pList.find((p) => p.code.toLowerCase() === (acc.providerCode || "").toLowerCase()) || {};

          return (
            <div
              key={acc.configId || aIdx}
              className={`bg-white p-3.5 rounded-3 border shadow-xs transition-all ${
                isPrimary ? "border-success border-2 bg-success bg-opacity-10" : ""
              }`}
            >
              <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3 pb-2.5 border-bottom">
                <div className="d-flex flex-wrap align-items-center gap-2">
                  <span className="badge bg-dark text-white px-2.5 py-1 font-monospace text-uppercase" style={{ fontSize: "11px" }}>
                    {acc.providerCode}
                  </span>
                  <div>
                    <h6 className="fw-bold text-dark mb-0 d-flex flex-wrap align-items-center gap-2">
                      {acc.status && <Badge color={usable(acc) ? "success" : "secondary"}>{acc.status}</Badge>}
                      {(acc.accountLabel || acc.configName) && (acc.accountLabel || acc.configName)}
                      {["secondary", "backup"].map(tier => routes[ch]?.[tier + "ConfigId"] === acc.configId &&
                        <Badge key={tier} color="info">{readable(tier)}</Badge>)}
                    </h6>
                    <small className="text-muted">
                      Provider: <strong>{provInfo.name || acc.providerCode.toUpperCase()}</strong>
                      {acc.authType && <> &bull; Auth: {acc.authType}</>}
                    </small>
                  </div>
                </div>

                <div className="d-flex flex-wrap align-items-center gap-2">
                  {isPrimary ? (
                    <Badge color="success" pill className="px-3 py-1.5 fw-semibold d-flex align-items-center gap-1.5">
                      <FaCheckCircle size={12} /> Primary account
                    </Badge>
                  ) : (
                    <Button
                      color="light"
                      size="sm"
                      className="border fw-semibold py-1 px-2.5 d-flex align-items-center gap-1 text-dark"
                      onClick={() => handleSetPrimaryAccount(ch, acc)}
                      disabled={!usable(acc)}
                      title={`Set ${acc.accountLabel || acc.providerCode} as primary gateway for ${ch.toUpperCase()}`}
                    >
                      <FaStar className="text-warning" size={11} /> Set as Primary
                    </Button>
                  )}

                  <Button
                    color="info"
                    outline
                    size="sm"
                    className="d-flex align-items-center gap-1 fw-semibold shadow-xs py-1 px-2.5"
                    onClick={() => handleOpenProviderDetails(ch, acc.providerCode, acc.configId)}
                    title="View live carrier API details and endpoints"
                  >
                    <FaEye size={12} /> Details
                  </Button>

                  <Button
                    color="light"
                    size="sm"
                    className="border d-flex align-items-center gap-1 fw-semibold py-1 px-2.5"
                    onClick={() => handleOpenAccountModal(ch, aIdx)}
                    title="Edit account credentials and parameters"
                  >
                    <FaEdit size={12} /> Edit
                  </Button>

                  <Button
                    color="danger"
                    outline
                    size="sm"
                    className="d-flex align-items-center gap-1 py-1 px-2.5"
                    onClick={() => handleDeleteAccount(ch, aIdx)}
                    title="Delete this provider account"
                  >
                    <FaTrash size={11} />
                  </Button>
                </div>
              </div>

              {/* Account Parameters Summary Chips */}
              <Row className="g-2 small text-secondary">
                {acc.settings?.baseUrl && (
                  <Col md={6}>
                    <div className="p-2 rounded bg-light border text-truncate">
                      <span className="text-muted fw-semibold">Base URL: </span>
                      <code className="text-dark font-monospace">{acc.settings.baseUrl}</code>
                    </div>
                  </Col>
                )}
                {(acc.credentials?.username || acc.credentials?.userId || acc.credentials?.customerId) && (
                  <Col md={3}>
                    <div className="p-2 rounded bg-light border text-truncate">
                      <span className="text-muted fw-semibold">User: </span>
                      <strong className="text-dark">{acc.credentials.username || acc.credentials.userId || acc.credentials.customerId}</strong>
                    </div>
                  </Col>
                )}
                {acc.settings?.dltEntityId && (
                  <Col md={3}>
                    <div className="p-2 rounded bg-light border text-truncate">
                      <span className="text-muted fw-semibold">DLT ID: </span>
                      <strong className="text-dark font-monospace">{acc.settings.dltEntityId}</strong>
                    </div>
                  </Col>
                )}
                {(acc.settings?.brandMsisdn || acc.credentials?.senderMsisdn) && (
                  <Col md={3}>
                    <div className="p-2 rounded bg-light border text-truncate">
                      <span className="text-muted fw-semibold">Sender MSISDN: </span>
                      <strong className="text-dark">{acc.settings?.brandMsisdn || acc.credentials?.senderMsisdn}</strong>
                    </div>
                  </Col>
                )}
                {acc.settings?.wabaId && (
                  <Col md={3}>
                    <div className="p-2 rounded bg-light border text-truncate">
                      <span className="text-muted fw-semibold">WABA ID: </span>
                      <strong className="text-dark font-monospace">{acc.settings.wabaId}</strong>
                    </div>
                  </Col>
                )}
                {acc.settings?.agentId && (
                  <Col md={3}>
                    <div className="p-2 rounded bg-light border text-truncate">
                      <span className="text-muted fw-semibold">Agent ID: </span>
                      <strong className="text-dark font-monospace">{acc.settings.agentId}</strong>
                    </div>
                  </Col>
                )}
                {acc.settings?.company && (
                  <Col md={3}>
                    <div className="p-2 rounded bg-light border text-truncate">
                      <span className="text-muted fw-semibold">Brand: </span>
                      <strong className="text-dark">{acc.settings.company}</strong>
                    </div>
                  </Col>
                )}
                {acc.settings?.host && (
                  <Col md={4}>
                    <div className="p-2 rounded bg-light border text-truncate">
                      <span className="text-muted fw-semibold">SMTP Host: </span>
                      <strong className="text-dark">{acc.settings.host}:{acc.settings.port || 587}</strong>
                    </div>
                  </Col>
                )}
                {acc.settings?.botUsername && (
                  <Col md={3}>
                    <div className="p-2 rounded bg-light border text-truncate">
                      <span className="text-muted fw-semibold">Bot: </span>
                      <strong className="text-dark">@{acc.settings.botUsername}</strong>
                    </div>
                  </Col>
                )}
                {acc.settings?.senderUsername && (
                  <Col md={3}>
                    <div className="p-2 rounded bg-light border text-truncate">
                      <span className="text-muted fw-semibold">Sender: </span>
                      <strong className="text-dark">@{acc.settings.senderUsername}</strong>
                    </div>
                  </Col>
                )}
              </Row>
            </div>
          );
        })}
      </div>
    );
  };

  const handleSubmit = async (e) => {
    if (e) e.preventDefault();
    if (!configReady || saving || !dirty || !targetUser?._id) return;
    setSaving(true);
    try {
      const configurations = AVAILABLE_CHANNELS.map(({key}) => ({
        channel: key, ...accountRoute(channelAccounts[key] || [], routes[key])
      }));
      const payload = { userId: targetUser._id, expectedUpdatedAt: rawConfig?.updatedAt || null, enabledChannels, channelAccounts, routingConfig: { configurations } };

      const endpoint = effectiveUserId ? `/user-config/${effectiveUserId}` : "/user-config";
      const res = await apiClient.put(endpoint, payload);

      toast.success(res?.data?.message || res?.message || "Communication configuration saved successfully!");
      await loadConfig();
      loadDirectory();
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || "Failed to save configuration");
    } finally {
      setSaving(false);
    }
  };

  const handleSelectUser = (user) => {
    const encId = encryptUserId(user._id);
    navigate(`/authorized/config/communication/${encId}`);
    setSwitchModal(false);
  };

  const filteredUsers = useMemo(() => {
    let list = usersList;
    if (roleFilter !== "ALL") {
      list = list.filter((u) => u.role === roleFilter);
    }
    if (channelFilter !== "ALL") {
      list = list.filter((u) => (u.enabledChannels || []).includes(channelFilter));
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(
        (u) =>
          (u.name && u.name.toLowerCase().includes(q)) ||
          (u.fullName && u.fullName.toLowerCase().includes(q)) ||
          (u.email && u.email.toLowerCase().includes(q)) ||
          (u.mobile && u.mobile.includes(q))
      );
    }
    return list;
  }, [usersList, roleFilter, channelFilter, searchQuery]);

  // Quick switch filtered users
  const quickSwitchFiltered = useMemo(() => {
    const base = usersList;
    if (!switchSearch.trim()) return base;
    const q = switchSearch.toLowerCase().trim();
    return base.filter(
      (u) =>
        (u.name && u.name.toLowerCase().includes(q)) ||
        (u.fullName && u.fullName.toLowerCase().includes(q)) ||
        (u.email && u.email.toLowerCase().includes(q))
    );
  }, [usersList, switchSearch]);

  const handleDirectLogin = (user) => {
    if (user?.canLogin) return handleImpersonateLogin(user);
  };

  // ──────────────────────────────────────────────────────────────────────────
  // VIEW 1: DIRECTORY MODE (When on /authorized/config/communication with no :userId)
  // ──────────────────────────────────────────────────────────────────────────
  if (!routeUserId && !propUserId) {
    return (
      <div className="container-fluid py-3 px-md-4 comm-config-page">
        <ToastContainer toasts={toasts} onRemove={toast.remove} />

        {/* Hero Header */}
        <Card className="comm-hero-card mb-4 border-0">
          <CardBody className="p-2 p-md-3">
            <div className="d-flex flex-wrap align-items-center justify-content-between gap-3">
              <div className="d-flex align-items-center gap-3" style={{minWidth: 0}}>
                <span className="comm-hero-icon">
                  <FaCogs size={20} />
                </span>
                <div>
                  <h4 className="fw-bold mb-0 text-dark">Communication settings</h4>
                </div>
              </div>
              <div className="d-flex flex-wrap align-items-center gap-2">
                <Button
                  color="primary"
                  size="sm"
                  className="d-flex align-items-center gap-2 px-3 py-2 fw-semibold shadow-sm"
                  onClick={() => {
                    if (usersList.length > 0) {
                      const first = usersList.find((u) => u.role === "CLIENT" || u.role === "RESELLER");
                      if (first) handleSelectUser(first);
                    }
                  }}
                >
                  <FaSlidersH /> Quick Setup First Client
                </Button>
              </div>
            </div>

            {/* Quick Stats */}
            <Row className="g-2 mt-3 pt-3 border-top">
              <Col xs={6} sm={4} md={2}>
                <div className="comm-stat-card text-center" style={{ "--comm-stat-accent": "#334155" }}>
                  <span className="text-muted small d-block fw-semibold">Total Accounts</span>
                  <strong className="fs-4 text-dark">
                    {usersList.length}
                  </strong>
                </div>
              </Col>
              <Col xs={6} sm={4} md={2}>
                <div className="comm-stat-card text-center" style={{ "--comm-stat-accent": "#228be6" }}>
                  <span className="text-muted small d-block fw-semibold">Clients</span>
                  <strong className="fs-4 text-primary">
                    {usersList.filter((u) => u.role === "CLIENT").length}
                  </strong>
                </div>
              </Col>
              <Col xs={6} sm={4} md={2}>
                <div className="comm-stat-card text-center" style={{ "--comm-stat-accent": "#7950f2" }}>
                  <span className="text-muted small d-block fw-semibold">Resellers</span>
                  <strong className="fs-4" style={{ color: "#7950f2" }}>
                    {usersList.filter((u) => u.role === "RESELLER").length}
                  </strong>
                </div>
              </Col>
              <Col xs={6} sm={4} md={2}>
                <div className="comm-stat-card text-center" style={{ "--comm-stat-accent": "#10b981" }}>
                  <span className="text-muted small d-block fw-semibold">WhatsApp Active</span>
                  <strong className="fs-4 text-success">
                    {usersList.filter((u) => (u.enabledChannels || []).includes("whatsapp")).length}
                  </strong>
                </div>
              </Col>
              <Col xs={6} sm={4} md={2}>
                <div className="comm-stat-card text-center" style={{ "--comm-stat-accent": "#06b6d4" }}>
                  <span className="text-muted small d-block fw-semibold">RCS Active</span>
                  <strong className="fs-4 text-info">
                    {usersList.filter((u) => (u.enabledChannels || []).includes("rcs")).length}
                  </strong>
                </div>
              </Col>
              <Col xs={6} sm={4} md={2}>
                <div className="comm-stat-card text-center" style={{ "--comm-stat-accent": "#f59e0b" }}>
                  <span className="text-muted small d-block fw-semibold">SMS Active</span>
                  <strong className="fs-4 text-warning">
                    {usersList.filter((u) => (u.enabledChannels || []).includes("sms")).length}
                  </strong>
                </div>
              </Col>
            </Row>
          </CardBody>
        </Card>

        {/* Search & Filters */}
        <Card className="shadow-sm border mb-3">
          <CardBody className="py-2.5 px-3">
            <Row className="g-2 align-items-center">
              <Col md={5}>
                <InputGroup size="sm">
                  <InputGroupText className="bg-light border-end-0">
                    <FaSearch className="text-muted" />
                  </InputGroupText>
                  <Input
                    type="text"
                    placeholder="Search by client name, email, or mobile..."
                    className="border-start-0"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                  {searchQuery && (
                    <Button
                      color="light"
                      className="border"
                      onClick={() => setSearchQuery("")}
                    >
                      <FaTimes size={12} />
                    </Button>
                  )}
                </InputGroup>
              </Col>
              <Col md={5}>
                <div className="d-flex align-items-center gap-1 flex-wrap">
                  <span className="small text-muted fw-semibold me-1">Role:</span>
                  <Button
                    size="sm"
                    color={roleFilter === "ALL" ? "dark" : "light"}
                    className="py-1 px-2.5 small fw-semibold"
                    onClick={() => setRoleFilter("ALL")}
                  >
                    All
                  </Button>
                  {[...new Set(usersList.map(u => u.role))].sort().map(role => (
                    <Button key={role} size="sm" color={roleFilter === role ? "primary" : "light"}
                      onClick={() => setRoleFilter(role)}>{role}</Button>
                  ))}
                </div>
              </Col>
              <Col md={3}>
                <Input
                  type="select"
                  size="sm"
                  value={channelFilter}
                  onChange={(e) => setChannelFilter(e.target.value)}
                >
                  <option value="ALL">All Enabled Channels</option>
                  <option value="sms">SMS Gateway Active</option>
                  <option value="whatsapp">WhatsApp Cloud Active</option>
                  <option value="rcs">RCS Business Messaging Active</option>
                  <option value="voice">Voice / OBD Active</option>
                  <option value="email">Email Active</option>
                </Input>
              </Col>
            </Row>
          </CardBody>
        </Card>

        {/* Accounts Table */}
        <Card className="shadow-sm border">
          <CardHeader className="bg-white py-2.5 px-3 d-flex align-items-center justify-content-between border-bottom">
            <span className="fw-bold text-dark small text-uppercase">
              <FaUserFriends className="text-primary me-2" />
              Manageable Clients &amp; Resellers ({filteredUsers.length})
            </span>
            <span className="text-muted small">
              Click &quot;Configure&quot; to manage credentials &amp; gateways
            </span>
          </CardHeader>
          <CardBody className="p-0">
            {directoryLoading ? (
              <div className="text-center py-5">
                <Spinner color="primary" />
                <p className="text-muted small mt-2">Loading client accounts directory...</p>
              </div>
            ) : filteredUsers.length === 0 ? (
              <div className="text-center py-5">
                <FaSearch size={32} className="text-muted mb-2" />
                <h6 className="fw-bold text-dark">No accounts match your search</h6>
                <p className="text-muted small">Try adjusting your search criteria or role filters.</p>
              </div>
            ) : (
              <div className="table-responsive">
                <Table hover className="align-middle mb-0">
                  <thead className="bg-light text-muted small text-uppercase">
                    <tr>
                      <th className="py-2.5 px-3">Account / User</th>
                      <th className="py-2.5 px-3">Role</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3">Enabled Channels</th>
                      <th className="py-2.5 px-3 text-end">Setup Gateway</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredUsers.map((u) => {
                      const name = u.name || u.fullName || "Unnamed User";
                      const initial = name.charAt(0).toUpperCase();
                      const channels = Array.isArray(u.enabledChannels) ? u.enabledChannels : [];
                      const encId = encryptUserId(u._id);

                      return (
                        <tr key={u._id}>
                          <td className="py-2.5 px-3">
                            <div className="d-flex flex-wrap align-items-center gap-2">
                              <div
                                className="rounded-circle text-white fw-bold d-flex align-items-center justify-content-center flex-shrink-0"
                                style={{
                                  width: 36,
                                  height: 36,
                                  backgroundColor: u.role === "RESELLER" ? "#7950f2" : "#228be6",
                                  fontSize: "15px",
                                }}
                              >
                                {initial}
                              </div>
                              <div>
                                <div className="fw-bold text-dark">{name}</div>
                                <div className="text-muted small">
                                  {u.email} {u.mobile && <span className="ms-1">• {u.mobile}</span>}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="py-2.5 px-3">
                            <Badge
                              color={u.role === "RESELLER" ? "info" : "primary"}
                              pill
                              className="px-2.5 py-1"
                            >
                              {u.role}
                            </Badge>
                          </td>
                          <td className="py-2.5 px-3">
                            <Badge
                              color={u.status === "APPROVED" || u.isActive ? "success" : "secondary"}
                              pill
                            >
                              {u.status || "ACTIVE"}
                            </Badge>
                          </td>
                          <td className="py-2.5 px-3">
                            {channels.length === 0 ? (
                              <span className="text-muted small">No channels active</span>
                            ) : (
                              <div className="d-flex flex-wrap gap-1">
                                {channels.map((chKey) => {
                                  const meta = AVAILABLE_CHANNELS.find((c) => c.key === chKey);
                                  return (
                                    <span
                                      key={chKey}
                                      className="badge rounded-pill fw-semibold"
                                      style={{
                                        backgroundColor: `${meta?.color || "#333"}20`,
                                        color: meta?.color || "#333",
                                        border: `1px solid ${meta?.color || "#333"}40`,
                                        fontSize: "11px",
                                      }}
                                    >
                                      {meta?.label || chKey.toUpperCase()}
                                    </span>
                                  );
                                })}
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-end">
                            <div className="d-flex align-items-center justify-content-end gap-1.5">
                              {u.canLogin && <Button
                                color="light"
                                size="sm"
                                className="border fw-semibold px-2.5 py-1.5 shadow-sm d-inline-flex align-items-center gap-1 text-primary"
                                title={`Login directly as ${u.name || u.fullName || u.email}`}
                                onClick={() => handleDirectLogin(u)}
                              >
                                <FaSignInAlt size={11} /> Login
                              </Button>}
                              <Button
                                color="primary"
                                size="sm"
                                className="fw-semibold px-3 py-1.5 shadow-sm d-inline-flex align-items-center gap-1.5"
                                onClick={() => handleSelectUser(u)}
                              >
                                <FaSlidersH size={12} /> Configure
                              </Button>
                            </div>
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
      </div>
    );
  }

  // ──────────────────────────────────────────────────────────────────────────
  // VIEW 2: CONFIGURATION SETUP MODE (When an account is selected)
  // ──────────────────────────────────────────────────────────────────────────
  if (loading) return <PageLoader />;

  const matchedUser = usersList.find((u) => String(u._id) === String(effectiveUserId || targetUser?._id));
  const displayName = targetUser?.fullName || targetUser?.name || matchedUser?.fullName || matchedUser?.name || "Account Profile";
  const displayRole = targetUser?.role || matchedUser?.role || "CLIENT";
  const displayEmail = targetUser?.email || matchedUser?.email || "—";
  const displayMobile = targetUser?.mobile || matchedUser?.mobile || "—";
  const displayRegNo = targetUser?.uRegistrationNo || matchedUser?.uRegistrationNo || "";
  const displayInitial = displayName.charAt(0).toUpperCase();

  return (
    <div className="container-fluid py-3 px-md-4 comm-config-page">
      <ToastContainer toasts={toasts} onRemove={toast.remove} />

      {/* Top Header Navigation */}
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-3">
        <Button
          color="light"
          size="sm"
          className="d-flex align-items-center gap-2 px-3 py-1.5 border shadow-sm fw-semibold"
          onClick={() => navigate("/authorized/config/communication")}
        >
          <FaArrowLeft size={12} /> All Accounts Directory
        </Button>
        <div className="d-flex flex-wrap align-items-center gap-2">
          <Button
            color="primary"
            outline
            size="sm"
            className="d-flex align-items-center gap-1.5 px-3 py-1.5 fw-semibold shadow-sm"
            onClick={() => setSwitchModal(true)}
          >
            <FaExchangeAlt size={12} /> Switch user
          </Button>
        </div>
      </div>

      {/* Target User Profile Banner */}
      <Card className="comm-profile-banner mb-3">
        <CardBody className="py-3 px-4">
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-3">
            <div className="d-flex align-items-center gap-3" style={{minWidth: 0}}>
              <div
                className="rounded-circle text-white fw-bold d-flex align-items-center justify-content-center shadow-sm"
                style={{
                  width: 50,
                  height: 50,
                  background: displayRole === "RESELLER"
                    ? "linear-gradient(135deg, #7c3aed, #a855f7)"
                    : "linear-gradient(135deg, #2563eb, #38bdf8)",
                  fontSize: "20px",
                  border: "2px solid rgba(255,255,255,0.28)",
                }}
              >
                {displayInitial}
              </div>
              <div>
                <div className="d-flex align-items-center gap-2 flex-wrap">
                  <h5 className="fw-bold mb-0 text-white">{displayName}</h5>
                  {displayRegNo && (
                    <span
                      className="badge font-monospace fw-semibold"
                      style={{
                        fontSize: "11px",
                        backgroundColor: "rgba(255,255,255,0.14)",
                        color: "#e0e7ff",
                        border: "1px solid rgba(255,255,255,0.2)",
                      }}
                      title="Registration No."
                    >
                      {displayRegNo}
                    </span>
                  )}
                  <Badge color={displayRole === "RESELLER" ? "info" : "primary"} pill>
                    {displayRole}
                  </Badge>
                  <Badge color="success" pill>
                    {enabledChannels.length} Active Channel{enabledChannels.length === 1 ? "" : "s"}
                  </Badge>
                </div>
                <div className="small mt-1" style={{ color: "rgba(226, 232, 240, 0.85)" }}>
                  <span>{displayEmail}</span>
                  {displayMobile !== "—" && <span className="ms-2">• {displayMobile}</span>}
                </div>
              </div>
            </div>

            {matchedUser?.canLogin && <div className="d-flex flex-wrap align-items-center gap-2">
              <Button
                color="light"
                size="sm"
                className="d-flex align-items-center gap-2 px-3 py-2 shadow-sm fw-bold border-0 text-dark"
                onClick={() => handleDirectLogin(matchedUser)}
                title={`Direct single-click login as ${displayName} (${displayRole}) for Admin / DevOps`}
              >
                <FaSignInAlt size={13} className="text-primary" /> Login as {displayRole}
              </Button>
            </div>}
          </div>
        </CardBody>
      </Card>

      {/* Tabbed Pro Setup Form */}
      <Card className="comm-setup-card mb-4">
        <CardHeader className="bg-light adm-tab-card-header comm-tabs-header">
          <div className="comm-tabs-nav" role="tablist" aria-label="Communication Configuration Channels">
            {[
              { id: "channels", label: "Overview", icon: <FaSlidersH />, channelKey: null, color: "#4f46e5" },
              { id: "rcs", label: "RCS Messaging", icon: <FaBroadcastTower />, channelKey: "rcs", color: "#7950f2" },
              { id: "whatsapp", label: "WhatsApp", icon: <FaWhatsapp />, channelKey: "whatsapp", color: "#16a34a" },
              { id: "sms", label: "SMS & DLT", icon: <FaPhoneAlt />, channelKey: "sms", color: "#0ca678" },
              { id: "voice", label: "Voice & OBD", icon: <FaPhoneAlt />, channelKey: "voice", color: "#fd7e14" },
              { id: "smtp", label: "Email", icon: <FaEnvelope />, channelKey: "email", color: "#228be6" },
              { id: "telegram", label: "Telegram", icon: <FaTelegramPlane />, channelKey: "telegram", color: "#0088cc" },
              { id: "push", label: "Push Alerts", icon: <FaBroadcastTower />, channelKey: "push", color: "#e64980" },
            ].map((tab) => {
              const isTabActive = activeTab === tab.id;
              const isChannelEnabled = tab.channelKey && enabledChannels.includes(tab.channelKey);
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isTabActive}
                  className={`comm-tab-btn ${isTabActive ? "is-active" : ""}`}
                  onClick={() => setActiveTab(tab.id)}
                >
                  <span className="comm-tab-left">
                    <span style={{ color: isTabActive ? "#ffffff" : tab.color, display: "inline-flex" }}>
                      {tab.icon}
                    </span>
                    <span className="comm-tab-label">{tab.label}</span>
                  </span>
                  {isChannelEnabled && <span className="comm-tab-dot" title="Channel Enabled" />}
                </button>
              );
            })}
          </div>
        </CardHeader>

        <Form onSubmit={handleSubmit}>
          <CardBody className="p-3 p-md-4">
            <TabContent activeTab={activeTab}>
              {/* TAB 1: Channels & Vendor Selection */}
              <TabPane tabId="channels">
                <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
                  <h5 className="fw-bold mb-0">Channels</h5>
                  <Button color="primary" outline size="sm" onClick={() => navigate("/authorized/settings/providers")}>
                    <FaServer className="me-2" />Manage providers
                  </Button>
                </div>
                <div className="comm-channel-grid">
                  {AVAILABLE_CHANNELS.map(({key, label, color, icon}) => {
                    const accounts = channelAccounts[key] || [];
                    const primary = accounts.find(a => a.isPrimary);
                    const enabled = enabledChannels.includes(key);
                    return (
                      <section key={key} className="comm-channel-summary">
                        <div className="d-flex align-items-center gap-2">
                          <span className="comm-channel-symbol" style={{color}}>{icon}</span>
                          <strong>{label}</strong>
                          <label className="form-check form-switch ms-auto mb-0">
                            <input aria-label={"Enable " + label} className="form-check-input" type="checkbox"
                              checked={enabled} onChange={() => handleChannelToggle(key)} />
                            <span className="small">{enabled ? "On" : "Off"}</span>
                          </label>
                        </div>
                        {accounts.length > 0 && <div className="text-muted small mt-1 text-truncate" title={primary?.accountLabel}>
                          {primary ? "Primary · " + primary.accountLabel : "Select a primary account"}
                        </div>}
                        <div className="d-flex align-items-center justify-content-between border-top mt-2 pt-1">
                          <small>{accounts.length} {accounts.length === 1 ? "account" : "accounts"}</small>
                          <Button color="link" size="sm" className="p-0 fw-semibold text-decoration-none"
                            onClick={() => setActiveTab(key === "email" ? "smtp" : key)}>
                            {accounts.length ? "Manage" : "Set up"} →
                          </Button>
                        </div>
                      </section>
                    );
                  })}
                </div>
              </TabPane>

              {AVAILABLE_CHANNELS.map(({ key, label }) => (
                <TabPane key={key} tabId={key === "email" ? "smtp" : key}>
                  {renderChannelFleetToolbar(key, label, { whatsapp: FaWhatsapp, sms: FaComments, email: FaEnvelope, voice: FaPhoneAlt, telegram: FaTelegramPlane }[key] || FaBroadcastTower)}
                  {Boolean(channelAccounts[key]?.length) && <section className="comm-routing-panel mb-3">
                    <h6 className="fw-bold mb-2">Account routing</h6>
                    {renderRouting(key)}
                  </section>}
                  {renderChannelAccountCards(key, label, FaPlug)}
                </TabPane>
              ))}
            </TabContent>
          </CardBody>

          {/* Sticky Pro Action Toolbar */}
          <CardFooter className="comm-save-bar py-3 px-4 d-flex flex-wrap align-items-center justify-content-between gap-3">
            <div className="d-flex align-items-center gap-2 flex-wrap">
              <span className="small text-muted">{dirty ? "Unsaved changes for" : "Configuration for"}</span>
              <strong className="text-dark small">{displayName}</strong>
              <Badge color={displayRole === "RESELLER" ? "info" : "primary"} pill>
                {displayRole}
              </Badge>
              <Badge color="success" pill>
                {enabledChannels.length} Channels Enabled
              </Badge>
            </div>
            <div className="d-flex flex-wrap align-items-center gap-2">
              <Button
                type="submit"
                color="primary"
                disabled={saving || !configReady || !dirty}
                className="px-4 py-2 fw-semibold d-inline-flex align-items-center gap-2 shadow-sm"
              >
                {saving ? <Spinner size="sm" /> : <FaSave />} Save Configuration
              </Button>
            </div>
          </CardFooter>
        </Form>
      </Card>

      {/* Switch user Modal */}
      <Modal isOpen={switchModal} toggle={() => setSwitchModal(false)} size="lg" centered>
        <ModalHeader toggle={() => setSwitchModal(false)} className="py-2.5 px-3">
          <div className="d-flex align-items-center gap-2 fw-bold text-dark">
            <FaExchangeAlt className="text-primary" /> Select Client or Reseller Account
          </div>
        </ModalHeader>
        <ModalBody className="p-3">
          <InputGroup size="sm" className="mb-3">
            <InputGroupText className="bg-light">
              <FaSearch className="text-muted" />
            </InputGroupText>
            <Input
              type="text"
              placeholder="Search user by name, email, or mobile..."
              value={switchSearch}
              onChange={(e) => setSwitchSearch(e.target.value)}
              autoFocus
            />
            {switchSearch && (
              <Button color="light" className="border" onClick={() => setSwitchSearch("")}>
                <FaTimes size={12} />
              </Button>
            )}
          </InputGroup>

          <div style={{ maxHeight: "380px", overflowY: "auto" }}>
            <Table hover size="sm" className="align-middle mb-0">
              <thead className="bg-light text-muted small text-uppercase">
                <tr>
                  <th className="py-2 px-2.5">User</th>
                  <th className="py-2 px-2.5">Role</th>
                  <th className="py-2 px-2.5 text-end">Action</th>
                </tr>
              </thead>
              <tbody>
                {quickSwitchFiltered.length === 0 ? (
                  <tr>
                    <td colSpan="3" className="text-center py-4 text-muted small">
                      No accounts found matching &quot;{switchSearch}&quot;
                    </td>
                  </tr>
                ) : (
                  quickSwitchFiltered.map((u) => {
                    const uName = u.name || u.fullName || "User";
                    const isSelected = String(u._id) === String(targetUser?._id);
                    return (
                      <tr
                        key={u._id}
                        className={isSelected ? "table-primary" : ""}
                        style={{ cursor: "pointer" }}
                        onClick={() => handleSelectUser(u)}
                      >
                        <td className="py-2 px-2.5">
                          <div className="fw-semibold text-dark">{uName}</div>
                          <div className="text-muted small" style={{ fontSize: "11px" }}>
                            {u.email} {u.mobile && `• ${u.mobile}`}
                          </div>
                        </td>
                        <td className="py-2 px-2.5">
                          <Badge color={u.role === "RESELLER" ? "info" : "primary"} pill>
                            {u.role}
                          </Badge>
                        </td>
                        <td className="py-2 px-2.5 text-end">
                          <Button
                            color={isSelected ? "success" : "primary"}
                            size="sm"
                            className="py-0.5 px-2.5 small fw-semibold"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleSelectUser(u);
                            }}
                          >
                            {isSelected ? "Current" : "Select"}
                          </Button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </Table>
          </div>
        </ModalBody>
        <ModalFooter className="py-2 px-3 bg-light">
          <Button color="light" size="sm" onClick={() => setSwitchModal(false)}>
            Close
          </Button>
        </ModalFooter>
      </Modal>

      {/* DYNAMIC PROVIDER DETAILS MODAL (FROM MONGO LIVE CONFIG) */}
      <Modal isOpen={detailsModalOpen} toggle={() => setDetailsModalOpen(false)} size="lg" centered>
        <ModalHeader toggle={() => setDetailsModalOpen(false)} className="bg-light border-bottom">
          <div className="d-flex flex-wrap align-items-center gap-2">
            <Badge color="primary" pill className="text-uppercase px-2.5 py-1">
              {activeDetailsProvider?.channel || "CHANNEL"}
            </Badge>
            <span className="fw-bold text-dark">
              {activeDetailsProvider?.provider ? activeDetailsProvider.provider.toUpperCase() : "CARRIER"} Live Configuration Details
            </span>
          </div>
        </ModalHeader>
        <ModalBody className="p-3 p-md-4">
          {activeDetailsProvider?.loading ? (
            <div className="text-center py-5">
              <Spinner color="primary" />
              <div className="mt-2 text-muted small fw-semibold">Loading live provider configuration from database...</div>
            </div>
          ) : activeDetailsProvider ? (
            <div>
              {/* CARRIER STATUS & OVERVIEW */}
              <div className="p-3 bg-light rounded-3 border mb-3">
                <Row className="g-3 align-items-center">
                  <Col sm={6}>
                    <div className="small text-muted mb-0.5">Carrier Gateway Connection</div>
                    <Badge color={activeDetailsProvider.status === "ACTIVE" ? "success" : activeDetailsProvider.status === "PENDING" ? "warning" : "secondary"} pill className="px-2.5 py-1 fw-bold">
                      <FaCheckCircle className="me-1" />
                      {activeDetailsProvider.status || "CONFIGURED"}
                    </Badge>
                    {activeDetailsProvider.isPrimary && <Badge color="success" className="ms-2">Primary account</Badge>}
                  </Col>
                  <Col sm={6} className="text-sm-end">
                    <div className="small text-muted mb-0.5">Base Gateway URL</div>
                    <code className="text-primary fw-bold" style={{ fontSize: "12px" }}>
                      {activeDetailsProvider.baseUrl || activeDetailsProvider.credentials?.baseUrl || "Default Host"}
                    </code>
                  </Col>
                  <Col sm={6}>
                    <div className="small text-muted mb-0.5">Failover Routing Mode</div>
                    <span className="small fw-semibold text-dark">
                      {activeDetailsProvider.routing?.defaultRouting || "PRIMARY"}
                    </span>
                  </Col>
                  <Col sm={6} className="text-sm-end">
                    <div className="small text-muted mb-0.5">Last Verified</div>
                    <span className="small text-secondary">
                      {activeDetailsProvider.lastVerifiedAt ? new Date(activeDetailsProvider.lastVerifiedAt).toLocaleString() : "Never"}
                    </span>
                  </Col>
                </Row>
              </div>

              {/* LIVE ACCOUNT USER INFORMATION */}
              <div className="mb-4">
                <h6 className="fw-bold text-dark mb-2 pb-1 border-bottom d-flex align-items-center gap-1.5">
                  <FaUserTag className="text-primary" /> Live Carrier Account User Information (from Carrier DB)
                </h6>
                {activeDetailsProvider.userData ? (
                  <div className="table-responsive">
                    <Table size="sm" bordered hover className="mb-0 font-monospace small">
                      <tbody>
                        <tr>
                          <td className="fw-semibold text-muted bg-light" style={{ width: "220px" }}>Account Full Name</td>
                          <td className="fw-bold text-dark">
                            {`${activeDetailsProvider.userData.first_name || ""} ${activeDetailsProvider.userData.last_name && activeDetailsProvider.userData.last_name !== "-" ? activeDetailsProvider.userData.last_name : ""}`.trim() || "-"}
                          </td>
                        </tr>
                        <tr>
                          <td className="fw-semibold text-muted bg-light">Username / User ID</td>
                          <td className="text-dark fw-bold">{activeDetailsProvider.userData.username || "-"}</td>
                        </tr>
                        <tr>
                          <td className="fw-semibold text-muted bg-light">Registered Email</td>
                          <td className="text-dark">{activeDetailsProvider.userData.email || "-"}</td>
                        </tr>
                        <tr>
                          <td className="fw-semibold text-muted bg-light">Primary Phone Number</td>
                          <td className="text-dark">{activeDetailsProvider.userData.phone_number || "-"}</td>
                        </tr>
                        {Array.isArray(activeDetailsProvider.userData.additional_phone_numbers) && activeDetailsProvider.userData.additional_phone_numbers.length > 0 && (
                          <tr>
                            <td className="fw-semibold text-muted bg-light">Additional MSISDNs</td>
                            <td className="text-dark">{activeDetailsProvider.userData.additional_phone_numbers.join(", ")}</td>
                          </tr>
                        )}
                        <tr>
                          <td className="fw-semibold text-muted bg-light">Customer ID</td>
                          <td className="text-dark">{activeDetailsProvider.userData.customer_id || "-"}</td>
                        </tr>
                        <tr>
                          <td className="fw-semibold text-muted bg-light">Partner Role</td>
                          <td className="text-dark">
                            {activeDetailsProvider.userData.is_reseller ? (
                              <Badge color="info" pill>Reseller Partner</Badge>
                            ) : (
                              <Badge color="secondary" pill>Standard Client</Badge>
                            )}
                          </td>
                        </tr>
                        <tr>
                          <td className="fw-semibold text-muted bg-light">Authentication IP / Level</td>
                          <td className="text-dark">{activeDetailsProvider.userData.ip || "-"}</td>
                        </tr>
                      </tbody>
                    </Table>
                  </div>
                ) : (
                  <div className="p-3 bg-light rounded text-muted small d-flex align-items-center gap-1.5">
                    <FaInfoCircle className="text-primary flex-shrink-0" />
                    No live carrier account profile synced yet. Authenticate via &quot;Connect&quot; to fetch live account profile from carrier gateway.
                  </div>
                )}
              </div>

              {/* SENDER IDENTITY & WABA DETAILS */}
              <div className="mb-4">
                <h6 className="fw-bold text-dark mb-2 pb-1 border-bottom d-flex align-items-center gap-1.5">
                  <FaComments className="text-success" /> Registered Brand Senders &amp; Identities
                </h6>
                {activeDetailsProvider.senderInfo && activeDetailsProvider.senderInfo.length > 0 ? (
                  <div className="table-responsive">
                    <Table size="sm" bordered hover className="mb-0 font-monospace small">
                      <thead className="table-light">
                        <tr>
                          <th>Sender MSISDN</th>
                          <th>Display Name</th>
                          <th>WABA ID</th>
                          <th>Quality</th>
                          <th>Tier</th>
                          <th>Status</th>
                          <th>Default</th>
                        </tr>
                      </thead>
                      <tbody>
                        {activeDetailsProvider.senderInfo.map((s, sIdx) => (
                          <tr key={sIdx}>
                            <td className="fw-bold text-success">{s.phoneNumber || "-"}</td>
                            <td>{s.displayName || "-"}</td>
                            <td>{s.wabaId || "-"}</td>
                            <td>
                              <Badge color={s.qualityRating === "GREEN" ? "success" : s.qualityRating === "YELLOW" ? "warning" : "secondary"} pill>
                                {s.qualityRating || "GREEN"}
                              </Badge>
                            </td>
                            <td><Badge color="primary" pill>{s.messagingLimitTier || "-"}</Badge></td>
                            <td>
                              <Badge color="success" pill>
                                {s.status || "CONNECTED"}
                              </Badge>
                            </td>
                            <td>{s.isDefault ? "✓ DEFAULT" : "No"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </Table>
                  </div>
                ) : (
                  <div className="p-3 bg-light rounded text-muted small d-flex align-items-center gap-1.5">
                    <FaInfoCircle className="text-primary flex-shrink-0" />
                    No brand senders or phone identities registered for this provider in database yet.
                  </div>
                )}
              </div>

              {/* DYNAMIC API CATALOG ENDPOINTS */}
              <div className="mb-2">
                <h6 className="fw-bold text-dark mb-2 pb-1 border-bottom d-flex align-items-center gap-1.5">
                  <FaServer className="text-info" /> Dynamic Gateway API Catalog (Registered Endpoints from Database)
                </h6>
                {activeDetailsProvider.catalogApis && activeDetailsProvider.catalogApis.length > 0 ? (
                  <div className="table-responsive">
                    <Table size="sm" bordered hover className="mb-0 font-monospace" style={{ fontSize: "11.5px" }}>
                      <thead className="table-light">
                        <tr>
                          <th style={{ width: "80px" }}>Method</th>
                          <th>Operation</th>
                          <th>Category</th>
                          <th>Service Base URL</th>
                          <th>Endpoint Path</th>
                          <th>Auth Scheme</th>
                        </tr>
                      </thead>
                      <tbody>
                        {activeDetailsProvider.catalogApis.map((api, aIdx) => (
                          <tr key={aIdx}>
                            <td>
                              <Badge color={api.method === "GET" ? "success" : api.method === "POST" ? "primary" : api.method === "PATCH" ? "warning" : api.method === "DELETE" ? "danger" : "secondary"}>
                                {api.method}
                              </Badge>
                            </td>
                            <td className="fw-bold">{api.operation}</td>
                            <td>
                              <Badge color="light" className="text-dark border">
                                {api.category || "GENERAL"}
                              </Badge>
                            </td>
                            <td className="text-muted">{api.baseUrl}</td>
                            <td><code>{api.endpointPath}</code></td>
                            <td>{api.authType || "Bearer Token"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </Table>
                  </div>
                ) : (
                  <div className="p-3 bg-light rounded text-muted small d-flex align-items-center gap-1.5">
                    <FaInfoCircle className="text-info flex-shrink-0" />
                    No endpoints registered in API catalog for this provider in database.
                  </div>
                )}
              </div>
            </div>
          ) : null}
        </ModalBody>
        <ModalFooter className="bg-light border-top d-flex justify-content-between">
          <Button
            color="secondary"
            outline
            size="sm"
            onClick={() => setDetailsModalOpen(false)}
          >
            Close
          </Button>
        </ModalFooter>
      </Modal>
      {/* ── UNIVERSAL DYNAMIC PROVIDER ACCOUNT MODAL (ALL CHANNELS) ── */}
      <Modal
        isOpen={accountModalOpen}
        toggle={() => setAccountModalOpen(!accountModalOpen)}
        size="lg"
        centered
        backdrop="static"
      >
        <ModalHeader
          toggle={() => setAccountModalOpen(false)}
          className="bg-light border-bottom py-3 px-4"
        >
          <div className="d-flex flex-wrap align-items-center gap-2">
            <FaPlug className="text-primary" />
            <span className="fw-bold">
              {editingAccountIdx !== null ? "Edit" : "Add"}{" "}
              <span className="text-uppercase text-primary">{accountModalChannel}</span> Provider Account
            </span>
          </div>
        </ModalHeader>
        <ModalBody className="p-4 bg-light bg-opacity-50">
          <Row className="g-3">
            {/* Step 1: Provider */}
            <Col md={6}>
              <FormGroup className="mb-0">
                <Label className="small fw-semibold text-dark">Provider *</Label>
                <Input
                  type="select"
                  disabled={editingAccountIdx !== null} value={accountFormData.providerCode}
                  onChange={(e) => handleSelectAccountPreset(e.target.value)}
                  className="fw-semibold"
                >
                  {(providersByChannel[accountModalChannel === "email" ? "EMAIL" : accountModalChannel.toUpperCase()] || []).map((p) => (
                    <option key={p.code} value={p.code}>
                      {p.name} ({p.code.toUpperCase()})
                    </option>
                  ))}
                  {!preset && accountFormData.providerCode && <option disabled={editingAccountIdx !== null} value={accountFormData.providerCode}>{accountFormData.providerCode} (existing)</option>}
                </Input>
              </FormGroup>
            </Col>

            {/* Step 2: Account name */}
            <Col md={6}>
              <FormGroup className="mb-0">
                <Label className="small fw-semibold text-dark">Account name *</Label>
                <Input
                  placeholder="e.g. Primary Account, OTP Route, Marketing ID"
                  value={accountFormData.accountLabel}
                  onChange={(e) => setAccountFormData({ ...accountFormData, accountLabel: e.target.value })}
                  required
                />
              </FormGroup>
            </Col>

            {fields.map((field) => (
                <Col md={field.type === "textarea" ? 12 : 6} key={field.name}>
                  <FormGroup className="mb-0">
                    <Label className="small fw-semibold text-dark" for={`dynamic-credential-${field.name}`}>
                      {field.label || readable(field.name)}
                      {field.required ? " *" : ""}
                    </Label>
                    {field.type === "boolean" ? (
                      <Input
                        id={`dynamic-credential-${field.name}`}
                        type="checkbox"
                        checked={Boolean(accountFormData.credentials?.[field.name])}
                        onChange={(event) => setAccountFormData({
                          ...accountFormData,
                          credentials: {
                            ...accountFormData.credentials,
                            [field.name]: event.target.checked,
                          },
                        })}
                      />
                    ) : field.type === "select" ? (
                      <Input
                        id={`dynamic-credential-${field.name}`}
                        type="select"
                        required={field.required}
                        value={accountFormData.credentials?.[field.name] || ""}
                        onChange={(event) => setAccountFormData({
                          ...accountFormData,
                          credentials: {
                            ...accountFormData.credentials,
                            [field.name]: event.target.value,
                          },
                        })}
                      >
                        <option value="">Select {field.label || readable(field.name)}</option>
                        {(field.options || []).map((option) => (
                          <option key={option} value={option}>{option}</option>
                        ))}
                      </Input>
                    ) : (
                      <Input
                        id={`dynamic-credential-${field.name}`}
                        type={field.type === "textarea" ? "textarea" : field.secret || String(accountFormData.credentials?.[field.name]).startsWith("•") ? "password" : field.type || "text"}
                        required={field.required}
                        placeholder={field.placeholder || ""}
                        value={accountFormData.credentials?.[field.name] || ""}
                        onChange={(event) => setAccountFormData({
                          ...accountFormData,
                          credentials: {
                            ...accountFormData.credentials,
                            [field.name]: event.target.value,
                          },
                        })}
                      />
                    )}
                    {field.helpText && <small className="text-muted">{field.helpText}</small>}
                  </FormGroup>
                </Col>
              ))}

            <Col xs={12}>
              <details className="bg-white border rounded-3 p-3">
                <summary className="fw-semibold small">Advanced settings &amp; sender identities</summary>
                <Row className="g-2 mt-1">
                  {settingsByChannel[accountModalChannel].filter(key => !fields.some(f => f.name === key)).map(key => (
                    <Col sm={6} key={key}>
                      <Label className="small">{readable(key)}</Label>
                      <Input bsSize="sm" type={key === "port" ? "number" : "text"} value={accountFormData.settings?.[key] ?? ""}
                        onChange={e => setAccountFormData({ ...accountFormData, settings: { ...accountFormData.settings, [key]: key === "port" ? Number(e.target.value) : e.target.value } })} />
                    </Col>
                  ))}
                  <Col xs={12}>
                    <Label className="small">Sender identities</Label>
                    {(accountFormData.senderInfo || []).map((sender, i, all) => {
                      const key = accountModalChannel === "whatsapp" ? "phoneNumber" : "senderId";
                      const change = senderInfo => setAccountFormData({ ...accountFormData, senderInfo });
                      return <InputGroup className="mb-2" key={i}>
                        <Input placeholder={readable(key)} value={sender[key] || ""} onChange={e => change(all.map((s,j) => i === j ? {...s,[key]:e.target.value} : s))} />
                        <Button color={sender.isDefault ? "success" : "light"} onClick={() => change(all.map((s,j) => ({...s,isDefault:i === j})))}>Default</Button>
                        <Button outline color="danger" onClick={() => change(all.filter((_, j) => i !== j))}>Remove</Button>
                      </InputGroup>;
                    })}
                    <Button size="sm" color="light" onClick={() => setAccountFormData({ ...accountFormData, senderInfo: [...(accountFormData.senderInfo || []), { isDefault: !accountFormData.senderInfo?.length }] })}>+ Add sender</Button>
                  </Col>
                </Row>
              </details>
            </Col>
            <Col sm={6}>
              <Label className="small fw-semibold">Account status</Label>
              <Input type="select" value={accountFormData.status} onChange={e => setAccountFormData({ ...accountFormData, status: e.target.value, isActive: e.target.value === "ACTIVE", isPrimary: e.target.value === "ACTIVE" && accountFormData.isPrimary })}>
                {["ACTIVE","INACTIVE","PENDING","FAILED"].map(status => <option key={status}>{status}</option>)}
              </Input>
            </Col>
            <Col sm={6} className="align-self-end">
              <FormGroup check className="py-2 ps-5 mb-0 bg-white rounded border">
                <Input
                  type="checkbox"
                  id="accountPrimaryCheck"
                  checked={accountFormData.isPrimary}
                  disabled={accountFormData.isActive === false || accountFormData.status !== "ACTIVE"}
                  onChange={(e) => setAccountFormData({ ...accountFormData, isPrimary: e.target.checked })}
                />
                <Label check for="accountPrimaryCheck" className="small fw-bold text-dark mb-0">
                  Use as primary account
                </Label>
              </FormGroup>
            </Col>
          </Row>
        </ModalBody>
        <ModalFooter className="bg-white border-top py-2.5 px-4 d-flex justify-content-between">
          <Button color="light" size="sm" onClick={() => setAccountModalOpen(false)}>
            Cancel
          </Button>
          <Button color="primary" size="sm" className="fw-bold px-3 text-white" onClick={handleSaveAccount}>
            {editingAccountIdx !== null ? "Update Account" : "Save Provider Account"}
          </Button>
        </ModalFooter>
      </Modal>
    </div>
  );
};

export default UserCommunicationConfig;
