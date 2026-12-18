import { useState, useEffect, useCallback, useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  Card, CardBody, CardHeader, CardFooter, Button, Form, FormGroup,
  Label, Input, Row, Col, Spinner, Alert, Badge,
  Nav, NavItem, NavLink, TabContent, TabPane,
  InputGroup, InputGroupText, Table, Modal, ModalHeader, ModalBody, ModalFooter,
  UncontrolledDropdown, DropdownToggle, DropdownMenu, DropdownItem
} from "reactstrap";
import {
  FaArrowLeft, FaSave, FaEye, FaEyeSlash, FaCheck, FaCogs,
  FaServer, FaComments, FaPhoneAlt, FaEnvelope,
  FaShieldAlt, FaSearch, FaUserFriends, FaExchangeAlt,
  FaFilter, FaTimes, FaUndo, FaBroadcastTower, FaUserTag,
  FaCheckCircle, FaSlidersH, FaSignInAlt,
  FaTelegramPlane, FaRobot, FaPaperPlane, FaPlug, FaStar, FaGlobe, FaEllipsisV,
  FaInfoCircle, FaWhatsapp, FaPlus, FaEdit, FaTrash
} from "react-icons/fa";
import apiClient from "@apiService";
import ChannelAccountsSwitcher from "@/components/common/ChannelAccountsSwitcher";
import { useToast, ToastContainer, wpSwal, Swal } from "@/utilities/WPToast";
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
const ROUTING_CHANNELS = ["sms", "whatsapp", "rcs", "voice", "email", "telegram", "push"];

const createInitialRoutingRules = () =>
  Object.fromEntries(
    ROUTING_CHANNELS.map((channel) => [
      channel,
      {
        primaryVendor: "",
        primaryConfigId: "",
        secondaryVendor: "",
        secondaryConfigId: "",
        backupVendor: "",
        backupConfigId: "",
        defaultRouting: "PRIMARY",
      },
    ])
  );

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

const FALLBACK_CREDENTIAL_SCHEMAS = {
  routemobile: [
    { name: "username", label: "WBS User ID / Username", type: "text", required: true, secret: false },
    { name: "password", label: "WBS Password", type: "password", required: true, secret: true },
    { name: "senderNumber", label: "Registered Sender MSISDN", type: "text", required: true, secret: false },
  ],
  meta_cloud: [
    { name: "accessToken", label: "Permanent Access Token", type: "password", required: true, secret: true },
    { name: "wabaId", label: "WhatsApp Business Account ID (WABA)", type: "text", required: true, secret: false },
    { name: "phoneNumberId", label: "Phone Number ID", type: "text", required: true, secret: false },
  ],
  meta: [
    { name: "accessToken", label: "Permanent Access Token", type: "password", required: true, secret: true },
    { name: "wabaId", label: "WhatsApp Business Account ID (WABA)", type: "text", required: true, secret: false },
    { name: "phoneNumberId", label: "Phone Number ID", type: "text", required: true, secret: false },
  ],
};

const getVendorAccent = (code) => {
  const c = String(code || "").toLowerCase();
  if (c.includes("routemobile") || c === "wbs") return { bg: "#1d4ed8", light: "#eff6ff", border: "#bfdbfe", label: "Route Mobile" };
  if (c.includes("meta")) return { bg: "#15803d", light: "#f0fdf4", border: "#bbf7d0", label: "Meta Cloud" };
  if (c.includes("jio")) return { bg: "#b91c1c", light: "#fef2f2", border: "#fecaca", label: "Jio Enterprise" };
  if (c.includes("airtel")) return { bg: "#dc2626", light: "#fef2f2", border: "#fecaca", label: "Airtel IQ" };
  if (c.includes("mobiglitz")) return { bg: "#0f766e", light: "#f0fdfa", border: "#99f6e4", label: "Mobiglitz" };
  if (c.includes("twilio")) return { bg: "#be123c", light: "#fff1f2", border: "#fecdd3", label: "Twilio" };
  if (c.includes("sendgrid") || c.includes("smtp") || c === "ses" || c.includes("mailgun")) return { bg: "#0284c7", light: "#f0f9ff", border: "#bae6fd", label: c.toUpperCase() };
  if (c.includes("telegram")) return { bg: "#0088cc", light: "#f0f9ff", border: "#bae6fd", label: "Telegram" };
  if (c.includes("fcm")) return { bg: "#c2410c", light: "#fff7ed", border: "#fed7aa", label: "Firebase FCM" };
  return { bg: "#334155", light: "#f8fafc", border: "#cbd5e1", label: c ? c.toUpperCase() : "Custom" };
};

const isMaskedCredentialValue = (val) =>
  typeof val === "string" && /^[•*]+.{0,4}$/.test(val.trim());

const createEmptyAccountForm = (providerObj = null) => {
  const code = String(providerObj?.code || "custom").toLowerCase();
  return {
    configId: "",
    providerCode: code,
    accountLabel: "",
    isPrimary: false,
    isUseThis: false,
    isActive: false,
    status: "PENDING",
    authType: providerObj?.authType || "api_key",
    credentials: {
      baseUrl: providerObj?.baseUrl || "",
    },
    settings: {
      baseUrl: providerObj?.baseUrl || "",
    },
  };
};

const initialConfigState = {
  // Dynamic CPaaS Routing & Aggregator Failover
  smsPrimaryVendor: "",
  smsSecondaryVendor: "",
  smsBackupVendor: "",
  smsDefaultRouting: "PRIMARY",

  whatsappPrimaryVendor: "",
  whatsappSecondaryVendor: "",
  whatsappBackupVendor: "",
  whatsappDefaultRouting: "PRIMARY",

  rcsPrimaryVendor: "",
  rcsSecondaryVendor: "",
  rcsBackupVendor: "",
  rcsDefaultRouting: "PRIMARY",

  voicePrimaryVendor: "",
  voiceSecondaryVendor: "",
  voiceBackupVendor: "",
  voiceDefaultRouting: "PRIMARY",

  emailPrimaryVendor: "",
  emailSecondaryVendor: "",
  emailBackupVendor: "",
  emailDefaultRouting: "PRIMARY",

  telegramPrimaryVendor: "",
  telegramSecondaryVendor: "",
  telegramBackupVendor: "",
  telegramDefaultRouting: "PRIMARY",

  // RCS
  rcsVendor: "",
  rcsVendorCompany: "",
  rcsUserId: "",
  rcsPassword: "",
  rcsApiToken: "",
  jioRcsAgentId: "",
  jioRcsApiKey: "",

  // WhatsApp
  whatsappVendor: "",
  wbsUserId: "",
  wbsPassword: "",
  wbsJwtAuth: "",
  routemobileUsername: "",
  routemobilePassword: "",
  routemobileJwtAuth: "",
  whatsappBrandMsisdn: "",
  phoneNumberId: "",
  wabaId: "",
  metaToken: "",

  // SMS
  smsVendor: "",
  mobiglitzSmsUsername: "",
  mobiglitzSmsPassword: "",
  mglitzSmsTransactionalRouteKey: "",
  mglitzSmsPromotionalRouteKey: "",
  mglitzSmsOtpRouteKey: "",
  mglitzSmsImplicitRouteKey: "",
  mglitzSmsExplicitRouteKey: "",
  smsDltEntityId: "",
  airtelSmsCustomerId: "",
  airtelSmsCookie: "",
  airtelSmsAuthCode: "",

  // Voice
  mglitzVoiceApiUsername: "",
  mglitzVoiceApiPassword: "",
  buzzdialCallApiKey: "",

  // SMTP Email
  emailSmtpEndpoint: "",
  emailSmtpPort: "",
  emailSmtpUsername: "",
  emailSmtpPassword: "",

  // Telegram
  telegramBotToken: "",
  telegramBotName: "",
  telegramUsername: "",
  telegramBotId: "",
  telegramGatewayToken: "",
  telegramGatewaySenderUsername: "",
  telegramGatewayCallbackUrl: "",
};

const UserCommunicationConfig = ({ userId: propUserId = null }) => {
  const { userId: routeUserId } = useParams();
  const navigate = useNavigate();
  const { toasts, toast } = useToast();
  const storedRole = (sessionStorage.getItem("userRole") || "").toUpperCase();
  const storedAccountRole = (sessionStorage.getItem("userAccountRole") || storedRole).toUpperCase();
  const viewerAccountRole = storedRole === "MANAGER" ? storedAccountRole : storedRole;
  const isConfigurationAdmin = ["DEVOPS", "ADMIN"].includes(storedRole);

  // Decrypt URL parameter if provided
  const effectiveUserId = useMemo(() => {
    const raw = propUserId || routeUserId || "";
    if (!raw) return "";
    const dec = decryptUserId(raw);
    return dec || raw;
  }, [propUserId, routeUserId]);

  const [profileConfigId, setProfileConfigId] = useState("");
  const [activeTab, setActiveTab] = useState("channels");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [targetUser, setTargetUser] = useState(null);
  const [enabledChannels, setEnabledChannels] = useState([]);
  const [routingRules, setRoutingRules] = useState(createInitialRoutingRules);
  const [providersByChannel, setProvidersByChannel] = useState({});
  const [formData, setFormData] = useState(initialConfigState);
  const [showSecrets, setShowSecrets] = useState({});

  // Dynamic Multi-Provider Multi-Account Architecture (Inline Collapsible Add/Edit + Cards)
  const [channelAccounts, setChannelAccounts] = useState({
    rcs: [],
    whatsapp: [],
    sms: [],
    voice: [],
    email: [],
    telegram: [],
    push: [],
  });
  const [inlineAccountOpenChannel, setInlineAccountOpenChannel] = useState(null);
  const [editingAccountIdx, setEditingAccountIdx] = useState(null);
  const [accountFormData, setAccountFormData] = useState(() => createEmptyAccountForm());
  const [savingInlineAccount, setSavingInlineAccount] = useState(false);
  const [connectionError, setConnectionError] = useState("");
  const [routeMobileOptInConfigId, setRouteMobileOptInConfigId] = useState("");
  const [routeMobileOptInMsisdn, setRouteMobileOptInMsisdn] = useState("");
  const [routeMobileOptInChannel, setRouteMobileOptInChannel] = useState("");
  const [routeMobileConsentReference, setRouteMobileConsentReference] = useState("");
  const [routeMobileConsentConfirmed, setRouteMobileConsentConfirmed] = useState(false);
  const [routeMobileOptInResult, setRouteMobileOptInResult] = useState(null);
  const [routeMobileOptInBusy, setRouteMobileOptInBusy] = useState(false);

  // Directory State (Clients & Resellers list)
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
  const [connectingProvider, setConnectingProvider] = useState(false);

  const toggleSecret = (fieldKey) => {
    setShowSecrets((prev) => ({
      ...prev,
      [fieldKey]: !prev[fieldKey],
    }));
  };

  // Configuration access and direct login have separate scopes.
  const loadDirectory = useCallback(async () => {
    if (!isConfigurationAdmin) return;
    setDirectoryLoading(true);
    try {
      const res = await apiClient.get("/user-config/directory");
      const resData = res?.data || res;
      let rawList = [];
      if (Array.isArray(resData?.users)) {
        rawList = resData.users;
      } else if (Array.isArray(resData?.data)) {
        rawList = resData.data;
      } else if (Array.isArray(resData)) {
        rawList = resData;
      }

      // Flatten hierarchy tree so all accounts are present in directory
      const flatten = (items) => {
        let result = [];
        items.forEach((item) => {
          result.push(item);
          if (Array.isArray(item.children) && item.children.length > 0) {
            result = result.concat(flatten(item.children));
          }
        });
        return result;
      };

      const flatUsers = flatten(rawList);
      // Ensure name and fullName are always non-empty
      const normalized = flatUsers.map((u) => ({
        ...u,
        name: u.name || u.fullName || u.email?.split("@")[0] || "User",
        fullName: u.fullName || u.name || u.email?.split("@")[0] || "User",
        enabledChannels: Array.isArray(u.enabledChannels) ? u.enabledChannels : [],
      }));

      setUsersList(normalized);
    } catch (err) {
      console.error("Failed to load users directory", err);
      setUsersList([]);
    } finally {
      setDirectoryLoading(false);
    }
  }, [isConfigurationAdmin]);

  // Load Configuration for selected target user
  const loadConfig = useCallback(async () => {
    if (!effectiveUserId && routeUserId) return;
    setLoading(true);
    try {
      if (!isConfigurationAdmin) {
        const response = await apiClient.get("/user-config/my-accounts");
        const payload = response?.data || response || {};
        const accounts = Array.isArray(payload) ? payload : Array.isArray(payload.data) ? payload.data : [];
        const nextChannelAccounts = Object.fromEntries(
          AVAILABLE_CHANNELS.map(({ key }) => [key, []])
        );
        accounts.forEach((account) => {
          if (!nextChannelAccounts[account.channel] || !account.configId) return;
          nextChannelAccounts[account.channel].push({
            ...account,
            providerCode: "",
            accountLabel: account.accountLabel || account.displayName || "",
            credentials: {},
            settings: {
              wabaId: account.wabaId || "",
              phoneNumberId: account.phoneNumberId || "",
            },
            senderInfo: account.senderNumber
              ? [{ phoneNumber: account.senderNumber, verifiedName: account.verifiedName || "" }]
              : [],
          });
        });
        setChannelAccounts(nextChannelAccounts);
        setEnabledChannels([
          ...new Set(
            accounts.filter((account) => account.isActive === true).map((account) => account.channel)
          ),
        ]);
        setProvidersByChannel({});
        setRawConfig(null);
        try {
          setTargetUser(JSON.parse(sessionStorage.getItem("userData") || "{}"));
        } catch {
          setTargetUser(null);
        }
        return;
      }

      const endpoint = effectiveUserId ? `/user-config/${effectiveUserId}` : "/user-config";
      const res = await apiClient.get(endpoint);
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
      if (resData.providersByChannel) {
        setProvidersByChannel(resData.providersByChannel);
      } else {
        setProvidersByChannel({});
      }

      const cfg = resData.config || {};
      if (cfg.channelAccounts && typeof cfg.channelAccounts === "object") {
        const nextChannelAccounts = {
          sms: [],
          whatsapp: [],
          rcs: [],
          voice: [],
          email: [],
          telegram: [],
          push: [],
          ...cfg.channelAccounts,
        };
        const whatsappAccounts = Array.isArray(nextChannelAccounts.whatsapp)
          ? [...nextChannelAccounts.whatsapp]
          : [];
        const legacyWhatsappAccounts = Array.isArray(cfg.customWhatsappProviders)
          ? cfg.customWhatsappProviders
              .filter((provider) => {
                const hasCredentials = [
                  provider?.apiKey,
                  provider?.jwtAuth,
                  provider?.password,
                  provider?.username,
                ].some((value) => value !== undefined && value !== null && String(value).trim());
                return provider?.providerCode && hasCredentials;
              })
              .map((provider) => {
                const providerCode = String(provider.providerCode).toLowerCase().trim();
                const senderNumber = provider.senderMsisdn || "";
                return {
                  configId: `cfg_wa_${providerCode}`,
                  providerCode,
                  accountLabel: provider.providerName || `${providerCode.toUpperCase()} Gateway`,
                  isPrimary: provider.isPrimary === true,
                  isUseThis: provider.isUseThis === true,
                  isActive: provider.status !== "DISABLED",
                  status: provider.status || "ACTIVE",
                  authType: provider.authType || "api_key",
                  credentials: {
                    apiKey: provider.apiKey || "",
                    token: provider.jwtAuth || provider.apiKey || "",
                    jwtAuth: provider.jwtAuth || "",
                    username: provider.username || "",
                    password: provider.password || "",
                    baseUrl: provider.baseUrl || "",
                    senderNumber,
                  },
                  settings: {
                    baseUrl: provider.baseUrl || "",
                    brandMsisdn: senderNumber,
                    source: senderNumber,
                    wabaId: provider.wabaId || "",
                  },
                  senderInfo: [],
                };
              })
          : [];
        const knownProviderCodes = new Set(
          whatsappAccounts.map((account) => String(account.providerCode || "").toLowerCase())
        );
        nextChannelAccounts.whatsapp = [
          ...whatsappAccounts,
          ...legacyWhatsappAccounts.filter(
            (account) => !knownProviderCodes.has(String(account.providerCode || "").toLowerCase())
          ),
        ];
        setChannelAccounts(nextChannelAccounts);
      } else {
        setChannelAccounts({
          sms: [],
          whatsapp: [],
          rcs: [],
          voice: [],
          email: [],
          telegram: [],
          push: [],
        });
      }
      const routing = cfg.routingConfig || {};
      setRoutingRules(
        Object.fromEntries(
          ROUTING_CHANNELS.map((channel) => {
            const route = getRoutingEntry(routing, channel);
            return [
              channel,
              {
                primaryVendor: route.primaryVendor || "",
                primaryConfigId: route.primaryConfigId || "",
                secondaryVendor: route.secondaryVendor || "",
                secondaryConfigId: route.secondaryConfigId || "",
                backupVendor: route.backupVendor || "",
                backupConfigId: route.backupConfigId || "",
                defaultRouting: route.defaultRouting || "PRIMARY",
              },
            ];
          })
        )
      );
      setFormData((prev) => {
        const next = { ...prev };
        Object.keys(initialConfigState).forEach((key) => {
          if (cfg[key] !== undefined && cfg[key] !== null) {
            next[key] = cfg[key];
          }
        });
        ROUTING_CHANNELS.forEach((channel) => {
          const route = getRoutingEntry(routing, channel);
          if (route.primaryVendor) next[`${channel}PrimaryVendor`] = route.primaryVendor;
          if (route.secondaryVendor) next[`${channel}SecondaryVendor`] = route.secondaryVendor;
          if (route.backupVendor) next[`${channel}BackupVendor`] = route.backupVendor;
          if (route.defaultRouting) next[`${channel}DefaultRouting`] = route.defaultRouting;
        });
        return next;
      });
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || "Failed to load communication config");
    } finally {
      setLoading(false);
    }
  }, [effectiveUserId, isConfigurationAdmin, routeUserId, toast]);

  // Load config on mount or whenever effectiveUserId/routeUserId changes
  useEffect(() => {
    if (!isConfigurationAdmin || effectiveUserId || routeUserId) {
      loadConfig();
    }
  }, [effectiveUserId, isConfigurationAdmin, routeUserId, loadConfig]);

  useEffect(() => {
    if (isConfigurationAdmin) loadDirectory();
  }, [isConfigurationAdmin, loadDirectory]);

  const handleInputChange = (field, value) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleChannelToggle = (channelKey) => {
    if (!isConfigurationAdmin) return;
    setEnabledChannels((prev) => {
      if (prev.includes(channelKey)) {
        return prev.filter((c) => c !== channelKey);
      } else {
        return [...prev, channelKey];
      }
    });
  };

  /* ════════════════════════════════════════════════════════════════════════════
     DYNAMIC INLINE ADD / EDIT ENGINE & MULTI-ACCOUNT HANDLERS (ALL CHANNELS)
  ════════════════════════════════════════════════════════════════════════════ */
  const getProvidersForChannel = (channel) => {
    const chKey = String(channel).toLowerCase() === "email" ? "EMAIL" : String(channel).toUpperCase();
    return providersByChannel[chKey] || [];
  };

  const getEffectiveSchema = (channel, providerCode) => {
    const pList = getProvidersForChannel(channel);
    const cleanCode = String(providerCode || "").toLowerCase().trim();
    const matched = pList.find((p) => String(p.code || "").toLowerCase() === cleanCode);
    let schema = [];
    if (Array.isArray(matched?.credentialSchema) && matched.credentialSchema.length > 0) {
      schema = matched.credentialSchema;
    } else if (FALLBACK_CREDENTIAL_SCHEMAS[cleanCode]) {
      schema = FALLBACK_CREDENTIAL_SCHEMAS[cleanCode];
    }
    const isRouteMobileWhatsApp =
      String(channel).toLowerCase() === "whatsapp" &&
      ["routemobile", "routemobile_wa", "wbs"].includes(cleanCode);
    return isRouteMobileWhatsApp
      ? [
          { name: "username", label: "User ID", type: "text", required: true, secret: false },
          { name: "password", label: "Password", type: "password", required: true, secret: true },
          { name: "senderNumber", label: "Sender number", type: "text", required: true, secret: false },
        ]
      : schema;
  };

  const handleCloseInlineForm = () => {
    setConnectionError("");
    setInlineAccountOpenChannel(null);
    setEditingAccountIdx(null);
    setAccountFormData(createEmptyAccountForm());
  };

  const handleOpenInlineForm = (channel, idx = null, presetProviderCode = null) => {
    setConnectionError("");
    if (!isConfigurationAdmin) {
      toast.error("Only administrators can add or edit provider configurations.");
      return;
    }
    const ch = String(channel || "whatsapp").toLowerCase();
    const chAccounts = channelAccounts[ch] || [];

    if (idx !== null && chAccounts[idx]) {
      const cur = chAccounts[idx];
      const normalizedCreds = {
        ...(cur.credentials || {}),
      };
      // Mirror settings values into credentials form fields where schemas store them cleanly
      const settingFallbacks = [
        "baseUrl", "wabaId", "phoneNumberId", "host", "port", "secure", "fromEmail",
        "region", "domain", "agentId", "company", "dltEntityId", "senderId",
        "transactionalRouteKey", "promotionalRouteKey", "otpRouteKey",
        "botUsername", "webhookUrl", "senderUsername", "callbackUrl", "projectId",
      ];
      settingFallbacks.forEach((k) => {
        if ((normalizedCreds[k] === undefined || normalizedCreds[k] === "") && cur.settings?.[k] !== undefined && cur.settings?.[k] !== "") {
          normalizedCreds[k] = cur.settings[k];
        }
      });
      if (!normalizedCreds.username && normalizedCreds.userId) {
        normalizedCreds.username = normalizedCreds.userId;
      }
      if (!normalizedCreds.senderNumber) {
        normalizedCreds.senderNumber =
          cur.credentials?.senderMsisdn ||
          cur.settings?.brandMsisdn ||
          cur.settings?.clientMsisdn ||
          cur.senderInfo?.[0]?.phoneNumber ||
          "";
      }
      if (!normalizedCreds.accessToken && cur.credentials?.token) {
        normalizedCreds.accessToken = cur.credentials.token;
      }

      setEditingAccountIdx(idx);
      setAccountFormData({
        configId: cur.configId || "",
        providerCode: String(cur.providerCode || "").toLowerCase(),
        accountLabel: cur.accountLabel || cur.configName || "",
        isPrimary: Boolean(cur.isPrimary),
        isUseThis: cur.isUseThis === true,
        isActive: cur.isActive !== false,
        status: cur.status || "ACTIVE",
        authType: cur.authType || "api_key",
        credentials: normalizedCreds,
        settings: { ...(cur.settings || {}) },
        senderInfo: Array.isArray(cur.senderInfo) ? cur.senderInfo : [],
      });
    } else {
      const pList = getProvidersForChannel(ch);
      const requestedMatch = presetProviderCode
        ? pList.find((p) => String(p.code || "").toLowerCase() === String(presetProviderCode).toLowerCase())
        : null;
      if (presetProviderCode && !requestedMatch) {
        toast.error("This provider is not active in Provider Master for this channel.");
        return;
      }
      if (pList.length === 0) {
        toast.error("No active providers are available in Provider Master for this channel.");
        return;
      }
      const defaultP = requestedMatch || pList[0];
      setEditingAccountIdx(null);
      setAccountFormData(createEmptyAccountForm(defaultP));
    }
    setInlineAccountOpenChannel(ch);
  };

  const handleSelectInlineProvider = (channel, presetCode) => {
    const pList = getProvidersForChannel(channel);
    const p = pList.find((item) => String(item.code || "").toLowerCase() === String(presetCode).toLowerCase());

    if (!p) {
      setAccountFormData((prev) => ({
        ...prev,
        providerCode: presetCode,
        accountLabel: editingAccountIdx !== null ? prev.accountLabel : "",
      }));
      return;
    }

    setAccountFormData((prev) => ({
      ...prev,
      providerCode: p.code,
      authType: p.authType || "api_key",
      accountLabel:
        editingAccountIdx !== null
          ? prev.accountLabel
          : "",
      credentials: {
        ...(editingAccountIdx !== null ? prev.credentials : {}),
        baseUrl: p.baseUrl || prev.credentials?.baseUrl || "",
      },
      settings: {
        ...(editingAccountIdx !== null ? prev.settings : {}),
        baseUrl: p.baseUrl || prev.settings?.baseUrl || "",
      },
    }));
  };

  const buildRoutingConfig = () => ({
    configurations: ROUTING_CHANNELS.map((channel) => ({
      channel,
      ...(routingRules[channel] || {}),
    })),
  });

  const handleRoutingTierChange = (channel, tier, configId) => {
    const ch = String(channel).toLowerCase();
    const account = (channelAccounts[ch] || []).find((entry) => entry.configId === configId);
    const providerCode = account?.providerCode || "";
    setRoutingRules(previous => {
      const next = {...previous[ch], [tier+"ConfigId"]:configId, [tier+"Vendor"]:providerCode};
      for (const other of ["secondary","backup"]) {
        if (configId && other !== tier && next[other+"ConfigId"] === configId) {
          next[other+"ConfigId"] = "";
          next[other+"Vendor"] = "";
        }
      }
      return {...previous,[ch]:next};
    });
    handleInputChange(`${ch}${tier[0].toUpperCase()}${tier.slice(1)}Vendor`, providerCode);
  };

  const renderChannelRoutingRules = (channel, channelTitle) => {
    if (!isConfigurationAdmin) return null;
    const ch = String(channel).toLowerCase();
    const rule = routingRules[ch] || {};
    const activeAccounts = (channelAccounts[ch] || []).filter(
      (account) => account.isActive === true && account.status === "ACTIVE" &&
        ![account.settings?.numberStatus,account.settings?.wabaStatus].includes("BANNED")
    );
    if (!activeAccounts.length) return null;
    const primary = activeAccounts.find(a => a.configId === rule.primaryConfigId);
    const failover = rule.defaultRouting === "primary_failover";
    const saveRouting = async () => {
      if (!primary || saving) return;
      setSaving(true);
      try {
        const routing = {
          defaultRouting:failover ? "primary_failover" : "PRIMARY",
          secondaryConfigId:failover ? rule.secondaryConfigId : null,
          backupConfigId:failover ? rule.backupConfigId : null,
        };
        await apiClient.post("/user-config/set-primary-provider", {
          userId:targetUser?._id || effectiveUserId,channel:ch,provider:primary.providerCode,
          configId:primary.configId,routing,
        });
        await loadConfig();
        toast.success(channelTitle + " routing saved.");
      } catch (error) {
        toast.error(error?.response?.data?.message || error.message || "Could not save routing.");
      } finally { setSaving(false); }
    };
    const renderTier = (tier, title, excludedIds = []) => (
      <Col sm={6} md={3} key={tier}>
        <Label className="small fw-semibold mb-1" for={`route_${ch}_${tier}`}>{title}</Label>
        <Input
          id={`route_${ch}_${tier}`}
          type="select"
          bsSize="sm"
          value={rule[`${tier}ConfigId`] || ""}
          disabled={saving || (tier !== "primary" && (!failover || activeAccounts.length <= excludedIds.length))}
          onChange={event => handleRoutingTierChange(ch, tier, event.target.value)}
        >
          <option value="">{tier === "primary" ? "Select primary account" : "None"}</option>
          {activeAccounts
            .filter((account) => !excludedIds.includes(account.configId) || account.configId === rule[`${tier}ConfigId`])
            .map((account) => (
              <option key={account.configId} value={account.configId}>
                {[account.accountLabel || account.providerCode, account.senderInfo?.[0]?.phoneNumber || account.credentials?.senderNumber]
                  .filter(Boolean)
                  .join(" · ")}
              </option>
            ))}
        </Input>
      </Col>
    );

    return (
      <Card className="comm-routing-card mt-2 border">
        <CardBody className="p-2">
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
            <h6 className="fw-bold text-dark mb-0 small">{channelTitle} routing rules</h6>
            <Button
              type="button"
              size="sm"
              color="primary"
              outline
              disabled={saving || !primary || (failover && !rule.secondaryConfigId)}
              onClick={saveRouting}
            >
              {saving ? <Spinner size="sm" /> : <FaSave className="me-1" />}Save routing
            </Button>
          </div>
          <Row className="g-2 align-items-end">
            {renderTier("primary", "Primary account")}
            {renderTier("secondary", "Secondary", [rule.primaryConfigId].filter(Boolean))}
            {renderTier("backup", "Backup", [rule.primaryConfigId, rule.secondaryConfigId].filter(Boolean))}
            <Col sm={6} md={3}>
              <Label className="small fw-semibold mb-1" for={`route_${ch}_mode`}>Routing mode</Label>
              <Input
                id={`route_${ch}_mode`}
                type="select"
                bsSize="sm"
                value={failover ? "primary_failover" : "PRIMARY"}
                onChange={(event) => {
                  setRoutingRules((previous) => ({
                    ...previous,
                    [ch]: { ...previous[ch], defaultRouting: event.target.value },
                  }));
                  handleInputChange(`${ch}DefaultRouting`, event.target.value);
                }}
              >
                <option value="PRIMARY">Primary only</option>
                <option value="primary_failover" disabled={activeAccounts.length < 2}>Primary with failover</option>
              </Input>
            </Col>
          </Row>
        </CardBody>
      </Card>
    );
  };

  const persistChannelAccounts = async (nextChannelAccounts, ensureEnabledChannel = null) => {
    const nextEnabled =
      ensureEnabledChannel && !enabledChannels.includes(ensureEnabledChannel)
        ? [...enabledChannels, ensureEnabledChannel]
        : enabledChannels;

    const payload = {
      userId: effectiveUserId || undefined,
      enabledChannels: nextEnabled,
      ...formData,
      channelAccounts: nextChannelAccounts,
      routingConfig: buildRoutingConfig(),
    };

    const endpoint = effectiveUserId ? `/user-config/${effectiveUserId}` : "/user-config";
    const res = await apiClient.put(endpoint, payload);
    const resPayload = (res && res.data && (res.data.config || res.data.user)) ? res.data : (res?.data || res);
    const updatedCfg = resPayload?.config || resPayload?.data?.config;
    if (updatedCfg?.channelAccounts) {
      setChannelAccounts((prev) => ({ ...prev, ...updatedCfg.channelAccounts }));
    }
    if (Array.isArray(resPayload?.enabledChannels || resPayload?.data?.enabledChannels)) {
      setEnabledChannels(resPayload?.enabledChannels || resPayload?.data?.enabledChannels);
    } else if (ensureEnabledChannel && !enabledChannels.includes(ensureEnabledChannel)) {
      setEnabledChannels(nextEnabled);
    }
    await loadConfig();
    loadDirectory();
    return res;
  };

  const handleSaveInlineAccount = async (channel) => {
    if (!isConfigurationAdmin) {
      toast.error("Only administrators can add or edit provider configurations.");
      return;
    }
    const ch = String(channel || inlineAccountOpenChannel || "whatsapp").toLowerCase();
    const cleanCode = String(accountFormData.providerCode || "").toLowerCase().trim();
    if (!cleanCode) {
      toast.error("Please select a gateway provider.");
      return;
    }

    const pList = getProvidersForChannel(ch);
    const selectedProvider = pList.find((p) => String(p.code || "").toLowerCase() === cleanCode);
    const schema = getEffectiveSchema(ch, cleanCode);
    if (!selectedProvider) {
      toast.error("Select an active provider from Provider Master for this channel.");
      return;
    }
    if (schema.length === 0) {
      toast.error("This provider has no credential schema configured in Provider Master.");
      return;
    }

    const syncedCredentials = { ...(accountFormData.credentials || {}) };
    const syncedSettings = {
      ...(accountFormData.settings || {}),
      baseUrl: syncedCredentials.baseUrl || accountFormData.settings?.baseUrl || selectedProvider?.baseUrl || "",
    };

    const isRmlWa = ch === "whatsapp" && ["routemobile", "routemobile_wa", "wbs"].includes(cleanCode);
    const isTelegramBot = ch === "telegram" && cleanCode === "telegram_bot";
    if (isRmlWa) {
      const username = String(syncedCredentials.username || syncedCredentials.userId || "").trim();
      if (username) {
        syncedCredentials.username = username;
        syncedCredentials.userId = username;
      }
      const msisdn = String(syncedCredentials.senderNumber || syncedCredentials.senderMsisdn || syncedSettings.brandMsisdn || "").trim();
      if (msisdn) {
        syncedCredentials.senderNumber = msisdn;
        syncedCredentials.senderMsisdn = msisdn;
        syncedSettings.brandMsisdn = msisdn;
        syncedSettings.source = msisdn;
        syncedSettings.clientMsisdn = msisdn;
      }
      if (syncedCredentials.username) {
        syncedCredentials.userId = String(syncedCredentials.username).trim();
        syncedCredentials.username = String(syncedCredentials.username).trim();
      }
      if (syncedCredentials.wabaId) {
        syncedSettings.wabaId = String(syncedCredentials.wabaId).trim();
      }
    }

    const missingField = schema.find((field) => {
      if (!field.required) return false;
      const val = syncedCredentials[field.name];
      return val === undefined || val === null || (typeof val === "string" && !val.trim());
    });
    if (missingField) {
      toast.error(`${missingField.label || missingField.name} is required for ${selectedProvider.name || cleanCode.toUpperCase()}.`);
      return;
    }

    const chList = channelAccounts[ch] || [];
    const accData = {
      ...accountFormData,
      configId: accountFormData.configId || createAccountConfigId(ch, cleanCode),
      providerCode: cleanCode,
      accountLabel:
        String(accountFormData.accountLabel || "").trim() ||
        [selectedProvider.name || cleanCode, syncedCredentials.senderNumber || syncedCredentials.username || syncedCredentials.userId]
          .filter(Boolean)
          .join(" "),
      authType: accountFormData.authType || selectedProvider?.authType || "api_key",
      credentials: syncedCredentials,
      settings: syncedSettings,
    };

    setConnectionError("");
    setSavingInlineAccount(true);
    try {
      if (isRmlWa || isTelegramBot) {
        await apiClient.post("/user-config/connect-provider", {
          userId: effectiveUserId || targetUser?._id,
          channel: ch,
          provider: cleanCode,
          configId: accData.configId,
          configName: accData.accountLabel,
          credentials: syncedCredentials,
          settings: syncedSettings,
        });
        await loadConfig();
        toast.success(`${selectedProvider.name} authenticated and saved.`);
      } else {
        const pendingAccount = {
          ...accData,
          status: "PENDING",
          isActive: false,
          isPrimary: false,
          isUseThis: false,
          lastVerifiedAt: null,
        };
        const updatedList = editingAccountIdx !== null
          ? chList.map((item, i) => (i === editingAccountIdx ? pendingAccount : item))
          : [...chList, pendingAccount];
        await persistChannelAccounts({
          ...channelAccounts,
          [ch]: updatedList,
        });
        toast.success(
          "Configuration saved as pending. This provider has no verified connection adapter, so it remains inactive."
        );
      }
      handleCloseInlineForm(ch);
    } catch (err) {
      const failure = err?.response?.data || err?.data;
      setConnectionError(isRmlWa && (Number(failure?.providerStatus) === 406 || err?.status === 406 || /\b406\b/.test(failure?.message || err?.message || ""))
        ? "Route Mobile rejected this login. Check the user ID and password, and confirm the account is active in the Route Mobile portal."
        : failure?.message || err?.message || "Failed to save provider account");
    } finally {
      setSavingInlineAccount(false);
    }
  };

  const handleDeleteAccount = async (channel, idx) => {
    if (!isConfigurationAdmin) {
      toast.error("Only administrators can remove provider configurations.");
      return;
    }
    const ch = String(channel).toLowerCase();
    const targetAcc = channelAccounts[ch]?.[idx];
    if (!targetAcc) return;

    const isConfirmed = await wpSwal.confirm(
      "Remove Provider Account?",
      `Are you sure you want to remove "${targetAcc.accountLabel || targetAcc.providerCode}" from ${ch.toUpperCase()}?`
    );
    if (!isConfirmed) return;

    if (inlineAccountOpenChannel === ch && editingAccountIdx === idx) {
      handleCloseInlineForm(ch);
    }

    setSavingInlineAccount(true);
    try {
      await apiClient.delete(`/user-config/my-account/${encodeURIComponent(targetAcc.configId)}`, {
        params: {
          channel: ch,
          userId: effectiveUserId || targetUser?._id,
        },
      });
      await loadConfig();
      toast.success("Account removed from database.");
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || "Failed to delete provider account");
    } finally {
      setSavingInlineAccount(false);
    }
  };

  const handleToggleActive = async (channel, acc) => {
    if (!isConfigurationAdmin) return;
    const ch = String(channel).toLowerCase();
    const nextActive = !( acc.isActive !== false && acc.status === "ACTIVE");
    const label = acc.accountLabel || acc.providerCode;
    if (!nextActive) {
      const confirmed = await wpSwal.confirm(
        "Deactivate account?",
        `Deactivating "${label}" blocks all dispatch from this account. Historical records are preserved. Continue?`
      );
      if (!confirmed) return;
    }
    setSavingInlineAccount(true);
    try {
      const uid = targetUser?._id || effectiveUserId;
      await apiClient.patch("/user-config/account/toggle-active", {
        userId: uid,
        channel: ch,
        configId: acc.configId,
        isActive: nextActive,
      });
      toast.success(nextActive ? `${label} activated.` : `${label} deactivated — dispatch blocked.`);
      await loadConfig();
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || "Failed to update account status.");
    } finally {
      setSavingInlineAccount(false);
    }
  };

  const handleSetPrimaryAccount = async (channel, account) => {
    if (!account) return;
    const ch = String(channel).toLowerCase();
    if (account.isActive === false || account.status !== "ACTIVE") {
      toast.error("Only an active account can be selected as primary.");
      return;
    }
    try {
      const uid = targetUser?._id || effectiveUserId;
      const res = isConfigurationAdmin
        ? await apiClient.post("/user-config/set-primary-provider", {
            userId: uid,
            channel: ch,
            provider: account.providerCode,
            configId: account.configId,
          })
        : await apiClient.post("/user-config/set-primary-account", {
            channel: ch,
            configId: account.configId,
          });

      toast.success(
        res?.data?.message ||
        `Primary gateway for ${ch.toUpperCase()} set to ${account.accountLabel || account.providerCode.toUpperCase()}`
      );
      handleInputChange(`${ch}PrimaryVendor`, account.providerCode);
      await loadConfig();
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || `Failed to set primary provider`);
    }
  };

  const handleRouteMobileOptInRequest = async (action) => {
    const accounts = (channelAccounts.whatsapp || []).filter(
      (account) =>
        ["routemobile", "routemobile_wa", "wbs"].includes(
          String(account.providerCode || "").toLowerCase()
        ) &&
        account.isActive !== false &&
        account.status === "ACTIVE"
    );
    const selectedAccount =
      accounts.find((account) => account.configId === routeMobileOptInConfigId) ||
      accounts.find((account) => account.isPrimary) ||
      accounts[0];
    const msisdn = routeMobileOptInMsisdn.trim();
    if (!selectedAccount || !msisdn) {
      toast.error("Choose an active Route Mobile account and enter the recipient's E.164 number.");
      return;
    }

    setRouteMobileOptInBusy(true);
    setRouteMobileOptInResult(null);
    try {
      const payload = {
        userId: targetUser?._id || effectiveUserId,
        configId: selectedAccount.configId,
        msisdn,
      };
      const endpoint =
        action === "register"
          ? "/user-config/whatsapp/opt-in/register"
          : "/user-config/whatsapp/opt-in/check";
      const response = await apiClient.post(endpoint, {
        ...payload,
        ...(action === "register"
          ? {
              consentConfirmed: routeMobileConsentConfirmed,
              consentReference: routeMobileConsentReference.trim(),
              optinChannel: routeMobileOptInChannel,
            }
          : {}),
      });
      const result = response?.data?.data || response?.data || response;
      setRouteMobileOptInResult(result);
      if (result?.optedIn) {
        toast.success(
          action === "register"
            ? "Route Mobile opt-in registered and confirmed."
            : "Route Mobile confirms this recipient is opted in."
        );
      } else {
        toast.error("Route Mobile has not confirmed this recipient's opt-in. Do not send messages.");
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || "Route Mobile opt-in request failed.");
    } finally {
      setRouteMobileOptInBusy(false);
    }
  };

  const renderRouteMobileOptIn = () => {
    const accounts = (channelAccounts.whatsapp || []).filter(
      (account) =>
        ["routemobile", "routemobile_wa", "wbs"].includes(
          String(account.providerCode || "").toLowerCase()
        ) &&
        account.isActive !== false &&
        account.status === "ACTIVE"
    );
    if (accounts.length === 0) return null;

    const selectedAccount =
      accounts.find((account) => account.configId === routeMobileOptInConfigId) ||
      accounts.find((account) => account.isPrimary) ||
      accounts[0];
    const userId = targetUser?._id || effectiveUserId;

    return (
      <Card className="mb-4 border">
        <CardHeader className="bg-light py-2">
          <div className="fw-bold">Route Mobile recipient opt-in</div>
          <small className="text-muted">
            Checks or registers consent only; this does not send a WhatsApp message or use campaign credits.
          </small>
        </CardHeader>
        <CardBody className="py-3">
          <Row className="g-3 align-items-end">
            <Col md={4}>
              <FormGroup className="mb-0">
                <Label className="small fw-semibold">Route Mobile account</Label>
                <Input
                  type="select"
                  bsSize="sm"
                  value={selectedAccount?.configId || ""}
                  onChange={(event) => {
                    setRouteMobileOptInConfigId(event.target.value);
                    setRouteMobileOptInResult(null);
                  }}
                  disabled={routeMobileOptInBusy}
                >
                  {accounts.map((account) => (
                    <option key={account.configId} value={account.configId}>
                      {account.accountLabel || account.providerCode}
                    </option>
                  ))}
                </Input>
              </FormGroup>
            </Col>
            <Col md={4}>
              <FormGroup className="mb-0">
                <Label className="small fw-semibold">Recipient number (E.164)</Label>
                <Input
                  type="tel"
                  bsSize="sm"
                  placeholder="+919XXXXXXXXX"
                  value={routeMobileOptInMsisdn}
                  onChange={(event) => {
                    setRouteMobileOptInMsisdn(event.target.value);
                    setRouteMobileOptInResult(null);
                  }}
                  disabled={routeMobileOptInBusy}
                />
              </FormGroup>
            </Col>
            <Col md={4}>
              <FormGroup className="mb-0">
                <Label className="small fw-semibold">Documented consent channel</Label>
                <Input
                  type="select"
                  bsSize="sm"
                  aria-label="Select actual consent source"
                  value={routeMobileOptInChannel}
                  onChange={(event) => {
                    setRouteMobileOptInChannel(event.target.value);
                    setRouteMobileOptInResult(null);
                  }}
                  disabled={routeMobileOptInBusy}
                >
                  <option value="">Select actual consent source</option>
                  {["whatsapp-api", "third-party", "sms", "landing-page", "email", "voice", "missed-call", "physical-form"].map(
                    (channelValue) => (
                      <option key={channelValue} value={channelValue}>
                        {channelValue}
                      </option>
                    )
                  )}
                </Input>
              </FormGroup>
            </Col>
            <Col xs={12} className="d-flex gap-2">
              <Button
                type="button"
                color="primary"
                outline
                size="sm"
                disabled={!userId || !routeMobileOptInMsisdn.trim() || routeMobileOptInBusy}
                onClick={() => handleRouteMobileOptInRequest("check")}
              >
                {routeMobileOptInBusy ? <Spinner size="sm" /> : "Check opt-in"}
              </Button>
              <Button
                type="button"
                color="success"
                size="sm"
                disabled={
                  !userId ||
                  !routeMobileOptInMsisdn.trim() ||
                  !routeMobileOptInChannel ||
                  !routeMobileConsentConfirmed ||
                  !routeMobileConsentReference.trim() ||
                  routeMobileOptInBusy
                }
                onClick={() => handleRouteMobileOptInRequest("register")}
              >
                Register opt-in
              </Button>
            </Col>
            <Col md={7}>
              <FormGroup className="mb-0">
                <Label className="small fw-semibold">Consent record reference</Label>
                <Input
                  type="text"
                  bsSize="sm"
                  value={routeMobileConsentReference}
                  onChange={(event) => setRouteMobileConsentReference(event.target.value)}
                  placeholder="Reference to the documented consent"
                  disabled={routeMobileOptInBusy}
                />
              </FormGroup>
            </Col>
            <Col md={5}>
              <FormGroup check className="mb-0 pt-2">
                <Input
                  id="routeMobileConsentConfirmed"
                  type="checkbox"
                  checked={routeMobileConsentConfirmed}
                  onChange={(event) => setRouteMobileConsentConfirmed(event.target.checked)}
                  disabled={routeMobileOptInBusy}
                />
                <Label for="routeMobileConsentConfirmed" check className="small">
                  I confirm explicit recipient consent is documented.
                </Label>
              </FormGroup>
            </Col>
          </Row>
          {routeMobileOptInResult && (
            <Alert
              color={routeMobileOptInResult.optedIn ? "success" : "warning"}
              className="mt-3 mb-0 py-2"
            >
              {routeMobileOptInResult.optedIn
                ? "Recipient is opted in according to Route Mobile."
                : "Opt-in is not confirmed. Do not send messages to this recipient."}
            </Alert>
          )}
        </CardBody>
      </Card>
    );
  };

  const handleSetPrimary = async (channel, provider, configId = "") => {
    try {
      const uid = targetUser?._id || effectiveUserId;
      const res = await apiClient.post("/user-config/set-primary-provider", {
        userId: uid,
        channel,
        provider,
        ...(configId ? { configId } : {}),
      });

      toast.success(res?.data?.message || res?.message || `Primary provider set to ${provider}`);
      handleInputChange(`${channel}PrimaryVendor`, provider);
      await loadConfig();
      return true;
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || `Failed to set primary provider`);
      return false;
    }
  };

  const handleOpenProviderDetails = async (channel, provider, configId = "") => {
    const uid = targetUser?._id || effectiveUserId;
    if (!isConfigurationAdmin) {
      const account = (channelAccounts[String(channel).toLowerCase()] || []).find(
        (entry) => entry.configId === configId
      );
      if (!account) {
        toast.error("This configuration is no longer available. Reload the page and try again.");
        return;
      }
      setActiveDetailsProvider({
        ...account,
        channel,
        provider: account.accountLabel || account.displayName || "Configured provider",
        settings: {
          wabaId: account.wabaId || "",
          phoneNumberId: account.phoneNumberId || "",
          quality: account.quality || "",
          messagingLimit: account.messagingLimit || "",
        },
        loading: false,
        catalogApis: [],
        credentials: null,
      });
      setDetailsModalOpen(true);
      return;
    }
    setActiveDetailsProvider({
      channel,
      provider,
      configId,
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
        configId: data.configId || configId,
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
        isPrimary: String(formData[`${channel}PrimaryVendor`] || "").toLowerCase() === provider.toLowerCase(),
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

  const handleConnectAccountCard = async (channel, acc) => {
    if (!acc) return;
    const ch = String(channel || "whatsapp").toLowerCase();
    setConnectingProvider(true);
    try {
      const uid = targetUser?._id || effectiveUserId;
      const providerCode = String(acc.providerCode || "").toLowerCase();
      const supportedProvider = ["routemobile", "routemobile_wa", "wbs", "meta", "meta_cloud"].includes(providerCode);
      if (ch !== "whatsapp" || (isConfigurationAdmin && !supportedProvider) || (!isConfigurationAdmin && !acc.supportsReconnect)) {
        throw new Error("This provider has no verified reconnect adapter configured.");
      }
      const response = await apiClient.post("/user-config/reconnect-my-account", {
        configId: acc.configId,
        ...(isConfigurationAdmin && uid ? { userId: uid } : {}),
      });
      await loadConfig();
      toast.success(response?.data?.message || "WhatsApp account reconnected.");
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || `Failed to connect ${acc.accountLabel || acc.providerCode}`);
    } finally {
      setConnectingProvider(false);
    }
  };

  /* ════════════════════════════════════════════════════════════════════════════
     DYNAMIC FLEET TOOLBAR, INLINE ADD/EDIT FORM & ACCOUNT LIST RENDERERS
  ════════════════════════════════════════════════════════════════════════════ */
  const renderChannelFleetToolbar = (channel, channelTitle, IconComponent, badgeColor = "primary") => {
    const ch = String(channel).toLowerCase();
    const formOpen = inlineAccountOpenChannel === ch;
    const chAccounts = (channelAccounts[ch] || []).filter((account) => Boolean(account.configId));
    const activeAccounts = chAccounts.filter(
      (account) => account.isActive === true && account.status === "ACTIVE"
    );

    return (
      <div
        className="comm-channel-config-header d-flex flex-wrap align-items-center justify-content-between gap-3 p-3 mb-3 rounded-3 border"
      >
        <div className="d-flex align-items-center gap-3">
          <div
            className={`rounded-circle bg-${badgeColor} text-white d-flex align-items-center justify-content-center`}
            style={{ width: "40px", height: "40px", flex: "0 0 40px" }}
          >
            <IconComponent size={18} />
          </div>
          <div>
            <div className="d-flex flex-wrap align-items-center gap-2">
              <h5 className="fw-bold text-dark mb-0">{channelTitle}</h5>
              <Badge color="light" className="text-secondary border">
                {chAccounts.length} configured
              </Badge>
              <Badge color="success" pill>{activeAccounts.length} active</Badge>
            </div>
          </div>
        </div>
        {isConfigurationAdmin && (
          <Button
            type="button"
            color={formOpen ? "secondary" : badgeColor}
            className="d-flex align-items-center gap-2 fw-bold shadow-sm px-3"
            disabled={savingInlineAccount || (!formOpen && getProvidersForChannel(ch).length === 0)}
            onClick={() => {
              if (formOpen) handleCloseInlineForm(ch);
              else handleOpenInlineForm(ch);
            }}
            title={formOpen ? `Close ${channelTitle} configuration form` : `Add a ${channelTitle} provider configuration`}
          >
            {formOpen ? <FaTimes size={12} /> : <FaPlus size={12} />}
            {formOpen ? "Cancel" : "Add Configuration"}
          </Button>
        )}
      </div>
    );
  };

  const renderChannelInlineForm = (channel, channelTitle) => {
    const ch = String(channel).toLowerCase();
    if (inlineAccountOpenChannel !== ch) return null;

    const pList = getProvidersForChannel(ch);
    const cleanCode = String(accountFormData.providerCode || "").toLowerCase().trim();
    const selectedProvider = pList.find((p) => String(p.code || "").toLowerCase() === cleanCode);
    const schema = getEffectiveSchema(ch, cleanCode);
    const accent = getVendorAccent(cleanCode);
    const isRmlWa = ch === "whatsapp" && ["routemobile", "routemobile_wa", "wbs"].includes(cleanCode);

    return (
      <div
        className="comm-inline-form mb-2 rounded-3 border bg-white overflow-hidden"
        style={{ borderColor: accent.border }}
      >
        <div className="px-3 py-2 d-flex align-items-center justify-content-between gap-2 border-bottom bg-light">
          <h6 className="fw-bold text-dark mb-0">
            {editingAccountIdx !== null ? "Edit" : "Connect"} {channelTitle}
          </h6>
          <div>
            <Button
              type="button"
              color="light"
              size="sm"
              className="border py-1 px-2"
              onClick={() => handleCloseInlineForm(ch)}
              aria-label="Close configuration form"
            >
              <FaTimes size={12} />
            </Button>
          </div>
        </div>

        <div className="p-2" onChange={() => setConnectionError("")}>
          <Row className="g-2">
            <Col md={isRmlWa ? 3 : 6}>
              <FormGroup className="mb-0">
                <Label className="small fw-semibold text-dark mb-1">Provider</Label>
                <Input
                  type="select"
                  bsSize="sm"
                  value={cleanCode}
                  onChange={(e) => handleSelectInlineProvider(ch, e.target.value)}
                  disabled={pList.length < 2}
                >
                  {pList.map((p) => (
                    <option key={p.code} value={p.code}>{p.name}</option>
                  ))}
                </Input>
              </FormGroup>
            </Col>
            {/* Dynamic Provider-Specific Credential Fields */}
            {schema.map((field) => {
              const fieldVal = accountFormData.credentials?.[field.name] ?? "";
              const secretKey = `inline_${ch}_${cleanCode}_${field.name}`;
              const isRevealed = Boolean(showSecrets[secretKey]);
              const isSavedMasked = Boolean(field.secret && isMaskedCredentialValue(fieldVal));
              const isJwtField = field.name === "jwtAuth";
              const colMd = field.type === "textarea" || isJwtField ? 12 : isRmlWa ? 3 : schema.length <= 3 ? 4 : 6;

              if (field.type === "boolean") {
                return (
                  <Col md={colMd} key={field.name} className="d-flex align-items-end">
                    <FormGroup check className="p-2.5 bg-light rounded border w-100 mb-0">
                      <Input
                        id={secretKey}
                        type="checkbox"
                        checked={Boolean(fieldVal)}
                        onChange={(e) =>
                          setAccountFormData((prev) => ({
                            ...prev,
                            credentials: { ...prev.credentials, [field.name]: e.target.checked },
                          }))
                        }
                      />
                      <Label check for={secretKey} className="small fw-semibold text-dark mb-0">
                        {field.label || field.name}
                      </Label>
                    </FormGroup>
                  </Col>
                );
              }

              if (field.type === "select") {
                return (
                  <Col md={colMd} key={field.name}>
                    <FormGroup className="mb-0">
                      <Label className="small fw-semibold text-dark" for={secretKey}>
                        {field.label || field.name}{field.required ? " *" : ""}
                      </Label>
                      <Input
                        id={secretKey}
                        type="select"
                        value={fieldVal}
                        onChange={(e) =>
                          setAccountFormData((prev) => ({
                            ...prev,
                            credentials: { ...prev.credentials, [field.name]: e.target.value },
                          }))
                        }
                      >
                        <option value="">Select {field.label || field.name}</option>
                        {(field.options || []).map((opt) => (
                          <option key={opt} value={opt}>{opt}</option>
                        ))}
                      </Input>
                    </FormGroup>
                  </Col>
                );
              }

              const inputType =
                field.type === "textarea"
                  ? isSavedMasked && !isRevealed ? "text" : "textarea"
                  : field.secret
                    ? isRevealed ? "text" : "password"
                    : field.type || "text";

              return (
                <Col md={colMd} key={field.name}>
                  <FormGroup className="mb-0">
                    <div className="d-flex align-items-center justify-content-between mb-1">
                    <Label className="small fw-semibold text-dark mb-0" for={secretKey}>
                        {field.label || field.name}
                        {field.required && !(isJwtField && isRmlWa) ? " *" : ""}
                      </Label>
                    {isSavedMasked && <Badge color="light" className="text-secondary border">Saved</Badge>}
                    </div>

                    {field.secret ? (
                      <InputGroup>
                        <Input
                          id={secretKey}
                          type={inputType}
                          rows={field.type === "textarea" ? 2 : undefined}
                          placeholder={field.placeholder || `Enter ${field.label || field.name}`}
                          value={fieldVal}
                          onChange={(e) =>
                            setAccountFormData((prev) => ({
                              ...prev,
                              credentials: { ...prev.credentials, [field.name]: e.target.value },
                            }))
                          }
                          className={isJwtField ? "font-monospace small" : ""}
                        />
                        <Button
                          type="button"
                          color="light"
                          className="border"
                          onClick={() => toggleSecret(secretKey)}
                          title={isRevealed ? "Hide" : "Show"}
                        >
                          {isRevealed ? <FaEyeSlash /> : <FaEye />}
                        </Button>
                      </InputGroup>
                    ) : (
                      <Input
                        id={secretKey}
                        type={inputType}
                        rows={field.type === "textarea" ? 2 : undefined}
                        placeholder={field.placeholder || `Enter ${field.label || field.name}`}
                        value={fieldVal}
                        onChange={(e) =>
                          setAccountFormData((prev) => ({
                            ...prev,
                            credentials: { ...prev.credentials, [field.name]: e.target.value },
                          }))
                        }
                      />
                    )}
                  </FormGroup>
                </Col>
              );
            })}
          </Row>

          {connectionError && <div role="alert" className="alert alert-danger small py-2 px-3 mt-2 mb-0">{connectionError}</div>}
          <div className="d-flex justify-content-end gap-2 mt-2 pt-2 border-top">
            <Button
              type="button"
              color="light"
              size="sm"
              className="border"
              onClick={() => handleCloseInlineForm(ch)}
              disabled={savingInlineAccount}
            >
              Cancel
            </Button>
            <Button
              type="button"
              color="primary"
              size="sm"
              onClick={() => handleSaveInlineAccount(ch)}
              disabled={savingInlineAccount || !selectedProvider}
            >
              {savingInlineAccount ? <Spinner size="sm" /> : <FaPlug className="me-1" />}
              {editingAccountIdx !== null ? "Update" : "Connect"}
            </Button>
          </div>
        </div>
      </div>
    );
  };

  const renderChannelAccountCards = (channel, channelTitle) => {
    const ch = String(channel).toLowerCase();
    const chAccounts = (channelAccounts[ch] || [])
      .map((account, index) => ({ account, index }))
      .filter(({ account }) => Boolean(account.configId));

    if (chAccounts.length === 0) {
      return (
        <div className="comm-config-empty-state border rounded-3 px-3 py-4 text-center text-muted">
          <p className="small mb-0">No {channelTitle} configurations are saved for this account.</p>
        </div>
      );
    }

    return (
      <div className="table-responsive comm-config-table-wrap">
        <table className="table table-sm table-hover align-middle mb-0 comm-config-table">
          <thead className="table-light">
            <tr>
              <th>Provider</th>
              <th>Sender / ID</th>
              <th>Account ID</th>
              <th>Connection</th>
              <th>Active</th>
              <th>Primary</th>
              <th>Last connected</th>
              <th className="text-end">Actions</th>
            </tr>
          </thead>
          <tbody>
            {chAccounts.map(({ account: acc, index: aIdx }) => {
              const isPrimary = Boolean(acc.isPrimary);
              const isActiveAcc = acc.isActive === true && acc.status === "ACTIVE";
              const accent = getVendorAccent(acc.providerCode);
              const providerRecord = getProvidersForChannel(ch).find(
                (provider) => String(provider.code || "").toLowerCase() === String(acc.providerCode || "").toLowerCase()
              );
              const providerLabel = isConfigurationAdmin
                ? (providerRecord?.name || acc.providerCode || acc.accountLabel || "Configured provider")
                : (acc.accountLabel || acc.displayName || `${channelTitle} account`);
              const isVerified = Boolean(acc.lastVerifiedAt) && acc.status === "ACTIVE";
              const connectionStatus = isVerified
                ? "Connected"
                : acc.status === "ACTIVE"
                  ? "Active · unverified"
                  : acc.status || "PENDING";
              const connectionColor = isVerified
                ? "success"
                : acc.status === "FAILED"
                  ? "danger"
                  : acc.status === "PENDING"
                    ? "warning"
                    : "secondary";
              const senderDisplay =
                acc.senderInfo?.[0]?.phoneNumber ||
                acc.senderNumber ||
                acc.credentials?.senderNumber ||
                acc.settings?.brandMsisdn ||
                acc.userId ||
                "";
              const canReconnect =
                ch === "whatsapp" &&
                (isConfigurationAdmin
                  ? ["routemobile", "routemobile_wa", "wbs", "meta", "meta_cloud"].includes(String(acc.providerCode || "").toLowerCase())
                  : acc.supportsReconnect === true);
              const lastConnected = acc.lastVerifiedAt
                ? new Date(acc.lastVerifiedAt).toLocaleString()
                : "—";

              return (
                <tr key={acc.configId} className={isPrimary ? "comm-config-primary-row" : ""}>
                  <td>
                    <div className="d-flex align-items-center gap-2">
                      <span
                        className="badge text-white px-2 py-1 font-monospace text-uppercase"
                        style={{ backgroundColor: accent.bg, fontSize: "10px" }}
                      >
                        {isConfigurationAdmin ? (acc.providerCode || "provider") : "account"}
                      </span>
                      <span className="fw-semibold text-dark">{providerLabel}</span>
                    </div>
                  </td>
                  <td>
                    <span className="text-muted font-monospace">
                      {senderDisplay
                        ? String(senderDisplay).replace(/^\+/, "")
                        : <span className="text-muted fst-italic">—</span>}
                    </span>
                  </td>
                  <td><code className="comm-config-id">{acc.configId}</code></td>
                  <td>
                    <Badge color={connectionColor} pill>
                      {connectionStatus}
                    </Badge>
                  </td>
                  <td>
                    {isConfigurationAdmin ? (
                      <div className="d-flex align-items-center gap-2">
                        <div className="form-check form-switch mb-0">
                          <Input
                            type="checkbox"
                            role="switch"
                            className="form-check-input"
                            checked={isActiveAcc}
                            disabled={savingInlineAccount || (!isActiveAcc && !acc.lastVerifiedAt)}
                            onChange={() => handleToggleActive(ch, acc)}
                            aria-label={`${isActiveAcc ? "Deactivate" : "Activate"} ${providerLabel}`}
                          />
                        </div>
                        <span className={`small fw-semibold ${isActiveAcc ? "text-success" : "text-muted"}`}>
                          {isActiveAcc ? "On" : "Off"}
                        </span>
                      </div>
                    ) : (
                      <Badge color={isActiveAcc ? "success" : "light"} className={isActiveAcc ? "" : "text-secondary border"}>
                        {isActiveAcc ? "Active" : "Inactive"}
                      </Badge>
                    )}
                  </td>
                  <td>
                    {isPrimary ? (
                      <Badge color="warning" pill className="text-dark">
                        <FaStar size={9} className="me-1" />Primary
                      </Badge>
                    ) : (
                      <Button
                        type="button"
                        color="light"
                        size="sm"
                        className="border py-1 px-2"
                        onClick={() => handleSetPrimaryAccount(ch, acc)}
                        disabled={!isActiveAcc || savingInlineAccount || connectingProvider}
                        title="Set as primary account"
                      >
                        <FaStar className="text-warning me-1" size={10} />Set primary
                      </Button>
                    )}
                  </td>
                  <td className="text-muted">{lastConnected}</td>
                  <td className="text-end">
                    <div className="d-flex align-items-center justify-content-end gap-1">
                      {canReconnect && (
                        <Button
                          type="button"
                          color="light"
                          size="sm"
                          className="border py-1 px-2"
                          onClick={() => handleConnectAccountCard(ch, acc)}
                          disabled={connectingProvider}
                          title="Reconnect"
                        >
                          {connectingProvider ? <Spinner size="sm" /> : <FaUndo size={12} />}
                        </Button>
                      )}
                      <Button
                        type="button"
                        color="light"
                        size="sm"
                        className="border py-1 px-2"
                        onClick={() => ch === "whatsapp" ? setProfileConfigId(acc.configId) : handleOpenProviderDetails(ch, acc.providerCode, acc.configId)}
                        title="View configuration details"
                      >
                        <FaEye size={12} />
                      </Button>
                      {isConfigurationAdmin && (
                        <UncontrolledDropdown direction="down">
                          <DropdownToggle
                            color="light"
                            size="sm"
                            className="border py-1 px-2"
                            aria-label={`More actions for ${providerLabel}`}
                          >
                            <FaEllipsisV size={12} />
                          </DropdownToggle>
                          <DropdownMenu end>
                            {ch === "whatsapp" && <DropdownItem onClick={() => handleOpenProviderDetails(ch, acc.providerCode, acc.configId)}>
                              <FaServer className="me-2" />Provider configuration
                            </DropdownItem>}
                            <DropdownItem
                              onClick={() => {
                                handleOpenInlineForm(ch, aIdx);
                              }}
                            >
                              <FaEdit className="me-2" />Edit
                            </DropdownItem>
                            <DropdownItem
                              onClick={() => handleToggleActive(ch, acc)}
                              disabled={savingInlineAccount}
                            >
                              {isActiveAcc ? "Deactivate" : "Activate"}
                            </DropdownItem>
                            <DropdownItem
                              className="text-danger"
                              onClick={() => handleDeleteAccount(ch, aIdx)}
                              disabled={savingInlineAccount}
                            >
                              <FaTrash className="me-2" />Remove
                            </DropdownItem>
                          </DropdownMenu>
                        </UncontrolledDropdown>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  };

  const handleSubmit = async (e) => {
    if (e) e.preventDefault();
    if (!isConfigurationAdmin) return;
    setSaving(true);
    try {
      const payload = {
        userId: effectiveUserId || undefined,
        enabledChannels,
        ...formData,
        channelAccounts,
        routingConfig: buildRoutingConfig(),
      };

      const endpoint = effectiveUserId ? `/user-config/${effectiveUserId}` : "/user-config";
      const res = await apiClient.put(endpoint, payload);

      toast.success(res?.data?.message || res?.message || "Communication configuration saved successfully!");
      const resPayload = (res && res.data && (res.data.config || res.data.user)) ? res.data : (res?.data || res);
      const updatedCfg = resPayload?.config || resPayload?.data?.config;
      if (updatedCfg) {
        setFormData((prev) => ({
          ...prev,
          ...updatedCfg,
        }));
        if (updatedCfg.channelAccounts) {
          setChannelAccounts(updatedCfg.channelAccounts);
        }
      }
      const updatedChannels = resPayload?.enabledChannels || resPayload?.data?.enabledChannels;
      if (Array.isArray(updatedChannels)) {
        setEnabledChannels(updatedChannels);
      }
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

  const isViewerDevOps = viewerAccountRole === "DEVOPS";

  const currentUserId = useMemo(() => {
    try {
      const u = JSON.parse(sessionStorage.getItem("userData") || "{}");
      return String(u?._id || u?.id || u?.userId || "");
    } catch {
      return "";
    }
  }, []);

  // Filtered Users List for Directory (strictly excludes self & higher/peer roles)
  const filteredUsers = useMemo(() => {
    const allowedDirectoryRoles = isViewerDevOps
      ? ["ADMIN", "CLIENT", "RESELLER"]
      : ["CLIENT", "RESELLER"];
    let list = usersList.filter(
      (u) =>
        String(u._id) !== currentUserId &&
        allowedDirectoryRoles.includes(String(u.role || "").toUpperCase())
    );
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
  }, [usersList, roleFilter, channelFilter, searchQuery, currentUserId, isViewerDevOps]);

  // Quick switch filtered users
  const quickSwitchFiltered = useMemo(() => {
    const allowedDirectoryRoles = isViewerDevOps
      ? ["ADMIN", "CLIENT", "RESELLER"]
      : ["CLIENT", "RESELLER"];
    const base = usersList.filter(
      (u) =>
        String(u._id) !== currentUserId &&
        allowedDirectoryRoles.includes(String(u.role || "").toUpperCase())
    );
    if (!switchSearch.trim()) return base;
    const q = switchSearch.toLowerCase().trim();
    return base.filter(
      (u) =>
        (u.name && u.name.toLowerCase().includes(q)) ||
        (u.fullName && u.fullName.toLowerCase().includes(q)) ||
        (u.email && u.email.toLowerCase().includes(q))
    );
  }, [usersList, switchSearch, currentUserId, isViewerDevOps]);

  const encryptedCurrentId = useMemo(() => {
    return targetUser?._id ? encryptUserId(targetUser._id) : (routeUserId || "");
  }, [targetUser, routeUserId]);

  // Direct login / impersonation for Admin and DevOps
  const handleDirectLogin = async (specificUser = null) => {
    const target = specificUser || targetUser || usersList.find((u) => String(u._id) === String(effectiveUserId || targetUser?._id));
    if (!target?._id || !usersList.some(u => String(u._id) === String(target._id) && u.canLogin)) {
      toast.error("User details not available for direct login");
      return;
    }
    const targetName = target.fullName || target.name || target.email || "User";
    const targetRole = target.role || "CLIENT";

    const result = await Swal.fire({
      title: `Login as "${targetName}"?`,
      html: `You are about to access the console directly as <strong>${targetName}</strong> (${targetRole}).<br/><br/>
        <div class="alert alert-light border text-start small mb-0 py-2">
          <div><i class="fa fa-external-link-alt text-primary me-1"></i> <strong>New Tab:</strong> Keeps your Admin console session completely active and untouched in this tab.</div>
          <div class="text-muted mt-1"><i class="fa fa-shield-alt text-success me-1"></i> The user's own ongoing login sessions and credentials remain 100% safe.</div>
        </div>`,
      icon: "question",
      showCancelButton: true,
      showDenyButton: true,
      confirmButtonColor: "#3c0082",
      denyButtonColor: "#475569",
      cancelButtonColor: "#94a3b8",
      confirmButtonText: "🚀 Open in New Tab",
      denyButtonText: "Open in Current Tab",
      cancelButtonText: "Cancel",
    });

    if (!result.isConfirmed && !result.isDenied) return;
    const isNewTab = result.isConfirmed;

    try {
      const res = await apiClient.post(`/users/impersonate/${target._id}`);
      const { token, user } = res.data?.data || res.data || {};

      if (!token) throw new Error("No token returned from server");

      const origToken = sessionStorage.getItem("authToken") || localStorage.getItem("authToken");
      const origUser = sessionStorage.getItem("userData") || localStorage.getItem("userData");
      const origRole = sessionStorage.getItem("userRole") || localStorage.getItem("userRole") || "ADMIN";

      if (isNewTab) {
        const bridgeUrl = `/auth/impersonate-session#token=${encodeURIComponent(token)}&role=${encodeURIComponent(user?.role || targetRole)}&user=${encodeURIComponent(JSON.stringify(user || target))}&adminToken=${encodeURIComponent(origToken || "")}&adminRole=${encodeURIComponent(origRole || "")}&adminUser=${encodeURIComponent(origUser || "")}`;

        window.open(bridgeUrl, "_blank");

        Swal.fire({
          icon: "success",
          title: "Session Launched in New Tab!",
          html: `Logged into <strong>${targetName}</strong> (${targetRole}) in a new tab.<br/><small class="text-muted">Your Admin console in this tab remains active and preserved.</small>`,
          timer: 2000,
          showConfirmButton: false,
        });
      } else {
        sessionStorage.setItem("impersonatorAdminToken", origToken);
        sessionStorage.setItem("impersonatorAdminUser", origUser);
        sessionStorage.setItem("impersonatorAdminRole", origRole);
        localStorage.setItem("impersonatorAdminToken", origToken);

        sessionStorage.setItem("authToken", token);
        sessionStorage.setItem("userRole", user?.role || targetRole);
        sessionStorage.setItem("userData", JSON.stringify(user || target));

        await Swal.fire({
          icon: "success",
          title: "Session Switched!",
          text: `Now managing ${targetName}. Redirecting to dashboard...`,
          timer: 1200,
          showConfirmButton: false,
        });

        window.location.href = "/authorized/dashboard";
      }
    } catch (err) {
      console.error("Direct Login Error:", err);
      Swal.fire({
        icon: "error",
        title: "Direct Login Failed",
        text: err?.response?.data?.message || err.message || "Failed to log in as user",
      });
    }
  };

  // ──────────────────────────────────────────────────────────────────────────
  // VIEW 1: DIRECTORY MODE (When on /authorized/config/communication with no :userId)
  // ──────────────────────────────────────────────────────────────────────────
  if (!routeUserId && !propUserId && isConfigurationAdmin) {
    return (
      <div className="container-fluid py-3 px-md-4 comm-config-page">
        <ToastContainer toasts={toasts} onRemove={toast.remove} />

        {/* Hero Header */}
        <Card className="comm-hero-card mb-4 border-0">
          <CardBody className="p-4">
            <div className="d-flex flex-wrap align-items-center justify-content-between gap-3">
              <div className="d-flex align-items-center gap-3">
                <span className="comm-hero-icon">
                  <FaCogs size={20} />
                </span>
                <div>
                  <h4 className="fw-bold mb-0 text-dark">Client &amp; Reseller Communication Setup</h4>
                  <p className="text-muted small mb-0 mt-1">
                    Configure telecom vendor credentials, Meta WhatsApp Cloud API, Route Mobile WBS, Jio RCS, Mobiglitz DLT &amp; SMTP relays per account.
                  </p>
                </div>
              </div>
              <div className="d-flex align-items-center gap-2">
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
                    {usersList.filter((u) => {
                      const role = String(u.role || "").toUpperCase();
                      const allowed = isViewerDevOps ? ["ADMIN", "CLIENT", "RESELLER"] : ["CLIENT", "RESELLER"];
                      return String(u._id) !== currentUserId && allowed.includes(role);
                    }).length}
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
                  {isViewerDevOps && (
                    <Button
                      size="sm"
                      color={roleFilter === "ADMIN" ? "primary" : "light"}
                      className="py-1 px-2.5 small fw-semibold"
                      onClick={() => setRoleFilter("ADMIN")}
                    >
                      Admins
                    </Button>
                  )}
                  <Button
                    size="sm"
                    color={roleFilter === "CLIENT" ? "primary" : "light"}
                    className="py-1 px-2.5 small fw-semibold"
                    onClick={() => setRoleFilter("CLIENT")}
                  >
                    Clients
                  </Button>
                  <Button
                    size="sm"
                    color={roleFilter === "RESELLER" ? "info" : "light"}
                    className="py-1 px-2.5 small fw-semibold"
                    onClick={() => setRoleFilter("RESELLER")}
                  >
                    Resellers
                  </Button>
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
                  <option value="email">Email SMTP Active</option>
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
              Click &quot;Configure Setup&quot; to manage credentials &amp; gateways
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
                            <div className="d-flex align-items-center gap-2.5">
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
                                <FaSlidersH size={12} /> Configure Setup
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
        {isConfigurationAdmin && (
          <>
            <Button
              color="light"
              size="sm"
              className="d-flex align-items-center gap-2 px-3 py-1.5 border shadow-sm fw-semibold"
              onClick={() => navigate("/authorized/config/communication")}
            >
              <FaArrowLeft size={12} /> All Accounts Directory
            </Button>
            <div className="d-flex align-items-center gap-2">
              <Button
                color="primary"
                outline
                size="sm"
                className="d-flex align-items-center gap-1.5 px-3 py-1.5 fw-semibold shadow-sm"
                onClick={() => setSwitchModal(true)}
              >
                <FaExchangeAlt size={12} /> Switch Client / Reseller
              </Button>
            </div>
          </>
        )}
      </div>

      {/* Target User Profile Banner */}
      <Card className="comm-profile-banner mb-3">
        <CardBody className="py-3 px-4">
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-3">
            <div className="d-flex align-items-center gap-3">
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

            {isConfigurationAdmin && matchedUser?.canLogin && (
              <div className="d-flex align-items-center gap-2">
                <Button
                  color="light"
                  size="sm"
                  className="d-flex align-items-center gap-2 px-3 py-2 shadow-sm fw-bold border-0 text-dark"
                  onClick={() => handleDirectLogin()}
                  title={`Direct single-click login as ${displayName} (${displayRole}) for Admin / DevOps`}
                >
                  <FaSignInAlt size={13} className="text-primary" /> Login as {displayRole}
                </Button>
              </div>
            )}
          </div>
        </CardBody>
      </Card>

      {/* Tabbed Pro Setup Form */}
      <Card className="comm-setup-card mb-4">
        <CardHeader className="bg-light adm-tab-card-header comm-tabs-header">
          <div className="comm-tabs-nav" role="tablist" aria-label="Communication Configuration Channels">
            {[
              { id: "channels", label: "Channels", icon: <FaSlidersH />, channelKey: null, color: "#4f46e5" },
              { id: "email", label: "Email", icon: <FaEnvelope />, channelKey: "email", color: "#228be6" },
              { id: "sms", label: "SMS", icon: <FaPhoneAlt />, channelKey: "sms", color: "#0ca678" },
              { id: "whatsapp", label: "WhatsApp", icon: <FaWhatsapp />, channelKey: "whatsapp", color: "#16a34a" },
              { id: "rcs", label: "RCS", icon: <FaBroadcastTower />, channelKey: "rcs", color: "#7950f2" },
              { id: "voice", label: "Voice", icon: <FaPhoneAlt />, channelKey: "voice", color: "#fd7e14" },
              { id: "telegram", label: "Telegram", icon: <FaTelegramPlane />, channelKey: "telegram", color: "#0088cc" },
              { id: "push", label: "Push", icon: <FaBroadcastTower />, channelKey: "push", color: "#e64980" },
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
          <CardBody className="p-2 p-md-3">
            <TabContent activeTab={activeTab}>
              {/* TAB 1: Channels & Vendor Selection */}
              <TabPane tabId="channels">
                <div className="comm-channel-activation-card border rounded-3 bg-white">
                  <div className="px-3 py-2 border-bottom">
                    <h6 className="fw-bold text-dark mb-0">Channel activation</h6>
                  </div>
                  <div className="row g-0">
                    {AVAILABLE_CHANNELS.map((ch) => {
                      const enabled = enabledChannels.includes(ch.key);
                      const accounts = channelAccounts[ch.key] || [];
                      const primary = accounts.find(a => a.configId === routingRules[ch.key]?.primaryConfigId) || accounts.find(a => a.isPrimary);
                      return (
                        <div className="col-12 col-sm-6" key={ch.key}>
                          <div className="comm-channel-activation-row d-flex align-items-center justify-content-between gap-3 px-3 py-2">
                            <div className="comm-channel-identity">
                              <span className="fw-semibold d-flex align-items-center gap-2">
                                <span style={{color:ch.color}}>{ch.icon}</span>{ch.label}
                              </span>
                              {primary && <small className="d-block text-truncate text-muted" title={primary.accountLabel}>Primary · {primary.accountLabel}</small>}
                            </div>
                            <div className="d-flex align-items-center gap-2">
                              <button type="button" className="btn btn-sm btn-link text-nowrap text-decoration-none px-1"
                                aria-label={ch.label + " accounts and routing"} onClick={() => setActiveTab(ch.key)}>
                                {accounts.length ? (isConfigurationAdmin ? "Routing" : "Manage") : "Set up"} →
                              </button>
                              <div className="form-check form-switch mb-0">
                                <Input
                                  className="form-check-input"
                                  type="checkbox"
                                  role="switch"
                                  checked={enabled}
                                  disabled={!isConfigurationAdmin}
                                  onChange={() => handleChannelToggle(ch.key)}
                                  aria-label={`${enabled ? "Disable" : "Enable"} ${ch.label}`}
                                />
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </TabPane>

              {/* TAB 2: RCS Messaging */}
              <TabPane tabId="rcs">
                {renderChannelFleetToolbar("rcs", "RCS", FaBroadcastTower, "primary")}
                {renderChannelInlineForm("rcs", "RCS")}
                {renderChannelAccountCards("rcs", "RCS")}
                {renderChannelRoutingRules("rcs", "RCS")}
              </TabPane>

              {/* TAB 3: WhatsApp Business */}
              <TabPane tabId="whatsapp">
                {renderChannelFleetToolbar("whatsapp", "WhatsApp", FaWhatsapp, "success")}
                {renderChannelInlineForm("whatsapp", "WhatsApp")}
                {renderChannelAccountCards("whatsapp", "WhatsApp")}
                {renderChannelRoutingRules("whatsapp", "WhatsApp")}
                {isConfigurationAdmin && renderRouteMobileOptIn()}
              </TabPane>

              {/* TAB 4: SMS & DLT Gateway */}
              <TabPane tabId="sms">
                {renderChannelFleetToolbar("sms", "SMS", FaPhoneAlt, "success")}
                {renderChannelInlineForm("sms", "SMS")}
                {renderChannelAccountCards("sms", "SMS")}
                {renderChannelRoutingRules("sms", "SMS")}
              </TabPane>

              {/* TAB 5: Voice & OBD Pulse */}
              <TabPane tabId="voice">
                {renderChannelFleetToolbar("voice", "Voice", FaPhoneAlt, "warning")}
                {renderChannelInlineForm("voice", "Voice")}
                {renderChannelAccountCards("voice", "Voice")}
                {renderChannelRoutingRules("voice", "Voice")}
              </TabPane>

              {/* TAB 6: Email SMTP Relay */}
              <TabPane tabId="email">
                {renderChannelFleetToolbar("email", "Email", FaEnvelope, "primary")}
                {renderChannelInlineForm("email", "Email")}
                {renderChannelAccountCards("email", "Email")}
                {renderChannelRoutingRules("email", "Email")}
              </TabPane>

              {/* TAB 7: Telegram Services (Gateway API & Bot Integration) */}
              <TabPane tabId="telegram">
                {renderChannelFleetToolbar("telegram", "Telegram", FaTelegramPlane, "info")}
                {renderChannelInlineForm("telegram", "Telegram")}
                {renderChannelAccountCards("telegram", "Telegram")}
                {renderChannelRoutingRules("telegram", "Telegram")}
              </TabPane>
              <TabPane tabId="push">
                {renderChannelFleetToolbar("push", "Push", FaBroadcastTower, "danger")}
                {renderChannelInlineForm("push", "Push")}
                {renderChannelAccountCards("push", "Push")}
                {renderChannelRoutingRules("push", "Push")}
              </TabPane>
            </TabContent>
          </CardBody>

          {/* Sticky Pro Action Toolbar */}
          {isConfigurationAdmin && (
          <CardFooter className="comm-save-bar py-3 px-4 d-flex flex-wrap align-items-center justify-content-between gap-3">
            <div className="d-flex align-items-center gap-2 flex-wrap">
              <span className="small text-muted">Configuring for:</span>
              <strong className="text-dark small">{displayName}</strong>
              <Badge color={displayRole === "RESELLER" ? "info" : "primary"} pill>
                {displayRole}
              </Badge>
              <Badge color="success" pill>
                {enabledChannels.length} Channels Enabled
              </Badge>
            </div>
            <div className="d-flex align-items-center gap-2">
              <Button
                type="submit"
                color="primary"
                disabled={saving}
                className="px-4 py-2 fw-semibold d-inline-flex align-items-center gap-2 shadow-sm"
              >
                {saving ? <Spinner size="sm" /> : <FaSave />} Save Configuration
              </Button>
            </div>
          </CardFooter>
          )}
        </Form>
      </Card>

      {profileConfigId && <ChannelAccountsSwitcher key={profileConfigId} channel="whatsapp"
        detailId={profileConfigId} userId={isConfigurationAdmin ? targetUser?._id || effectiveUserId : ""}
        onClose={changed => { setProfileConfigId(""); if (changed) loadConfig(); }} />}

      {/* Switch Client / Reseller Modal */}
      <Modal isOpen={isConfigurationAdmin && switchModal} toggle={() => setSwitchModal(false)} size="lg" centered>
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
          <div className="d-flex align-items-center gap-2">
            <Badge color="primary" pill className="text-uppercase px-2.5 py-1">
              {activeDetailsProvider?.channel || "CHANNEL"}
            </Badge>
            <span className="fw-bold text-dark">
              {activeDetailsProvider?.provider ? activeDetailsProvider.provider.toUpperCase() : "CARRIER"} Live Configuration Details
            </span>
          </div>
        </ModalHeader>
        <ModalBody className="p-4">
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
                    <Badge color={activeDetailsProvider.status === "ACTIVE" && activeDetailsProvider.lastVerifiedAt ? "success" : activeDetailsProvider.status === "PENDING" ? "warning" : "secondary"} pill className="px-2.5 py-1 fw-bold">
                      <FaCheckCircle className="me-1" />
                      {activeDetailsProvider.status === "ACTIVE" && !activeDetailsProvider.lastVerifiedAt
                        ? "ACTIVE · UNVERIFIED"
                        : activeDetailsProvider.status || "PENDING"}
                    </Badge>
                    {activeDetailsProvider.isPrimary ? (
                      <Badge color="success" pill className="ms-2 px-2.5 py-1 fw-bold">
                        ★ Primary Vendor
                      </Badge>
                    ) : isConfigurationAdmin ? (
                      <Button
                        size="sm"
                        color="light"
                        className="border fw-semibold ms-2 py-0.5 px-2 small"
                        onClick={async () => {
                          const didSet = await handleSetPrimary(
                            activeDetailsProvider.channel,
                            activeDetailsProvider.provider,
                            activeDetailsProvider.configId
                          );
                          if (didSet) setActiveDetailsProvider((prev) => ({ ...prev, isPrimary: true }));
                        }}
                      >
                        <FaStar className="text-warning me-1" size={11} /> Set as Primary
                      </Button>
                    ) : null}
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
          <div className="d-flex align-items-center gap-2">
            {isConfigurationAdmin && activeDetailsProvider && !activeDetailsProvider.isPrimary && (
              <Button
                color="warning"
                outline
                size="sm"
                className="fw-bold"
                onClick={async () => {
                  const didSet = await handleSetPrimary(activeDetailsProvider.channel, activeDetailsProvider.provider, activeDetailsProvider.configId);
                  if (didSet) setActiveDetailsProvider((prev) => ({ ...prev, isPrimary: true }));
                }}
              >
                <FaStar className="me-1" /> Set as Primary Provider
              </Button>
            )}
          </div>
        </ModalFooter>
      </Modal>

    </div>
  );
};

export default UserCommunicationConfig;
