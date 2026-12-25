import { useState, useEffect, useCallback, useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Card, CardBody, CardHeader, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Form, FormGroup, Label } from "@/components/ui/form";
import { Input, InputGroup, InputGroupText } from "@/components/ui/input";
import { Row, Col } from "@/components/ui/grid";
import { Spinner, Alert } from "@/components/ui/feedback";
import { Badge } from "@/components/ui/badge";
import { Nav, NavItem, NavLink, TabContent, TabPane } from "@/components/ui/navigation";
import { Table } from "@/components/ui/table";
import { Modal, ModalHeader, ModalBody, ModalFooter } from "@/components/ui/dialog";
import { UncontrolledDropdown, DropdownToggle, DropdownMenu, DropdownItem } from "@/components/ui/dropdown-menu";
import {
  ArrowLeft as FaArrowLeft,
  Save as FaSave,
  Eye as FaEye,
  EyeOff as FaEyeSlash,
  Check as FaCheck,
  Settings as FaCogs,
  Server as FaServer,
  MessagesSquare as FaComments,
  PhoneCall as FaPhoneAlt,
  Mail as FaEnvelope,
  ShieldCheck as FaShieldAlt,
  Search as FaSearch,
  UsersRound as FaUserFriends,
  ArrowLeftRight as FaExchangeAlt,
  Filter as FaFilter,
  X as FaTimes,
  Undo as FaUndo,
  RadioTower as FaBroadcastTower,
  Contact as FaUserTag,
  CircleCheck as FaCheckCircle,
  SlidersHorizontal as FaSlidersH,
  LogIn as FaSignInAlt,
  Bot as FaRobot,
  Send as FaPaperPlane,
  Plug as FaPlug,
  Star as FaStar,
  Globe as FaGlobe,
  EllipsisVertical as FaEllipsisV,
  Info as FaInfoCircle,
  Plus as FaPlus,
  SquarePen as FaEdit,
  Trash as FaTrash
} from "lucide-react";
import {
  TelegramPlaneMark as FaTelegramPlane,
  WhatsappMark as FaWhatsapp
} from "@/components/common/BrandMarks";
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
        <Label className="small tw:font-semibold! tw:mb-1!" for={`route_${ch}_${tier}`}>{title}</Label>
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
      <Card className="comm-routing-card tw:mt-2! border">
        <CardBody className="tw:p-2!">
          <div className="tw:flex! tw:flex-wrap! tw:items-center! tw:justify-between! tw:gap-2! tw:mb-2!">
            <h6 className="tw:font-bold! text-dark tw:mb-0! small">{channelTitle} routing rules</h6>
            <Button
              type="button"
              size="sm"
              color="primary"
              outline
              disabled={saving || !primary || (failover && !rule.secondaryConfigId)}
              onClick={saveRouting}
            >
              {saving ? <Spinner size="sm" /> : <FaSave className="tw:me-1!" />}Save routing
            </Button>
          </div>
          <Row className="grid-space-2 tw:items-end!">
            {renderTier("primary", "Primary account")}
            {renderTier("secondary", "Secondary", [rule.primaryConfigId].filter(Boolean))}
            {renderTier("backup", "Backup", [rule.primaryConfigId, rule.secondaryConfigId].filter(Boolean))}
            <Col sm={6} md={3}>
              <Label className="small tw:font-semibold! tw:mb-1!" for={`route_${ch}_mode`}>Routing mode</Label>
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
      <Card className="tw:mb-6! border">
        <CardHeader className="bg-light tw:py-2!">
          <div className="tw:font-bold!">Route Mobile recipient opt-in</div>
          <small className="text-muted">
            Checks or registers consent only; this does not send a WhatsApp message or use campaign credits.
          </small>
        </CardHeader>
        <CardBody className="tw:py-4!">
          <Row className="grid-space-4 tw:items-end!">
            <Col md={4}>
              <FormGroup className="tw:mb-0!">
                <Label className="small tw:font-semibold!">Route Mobile account</Label>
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
              <FormGroup className="tw:mb-0!">
                <Label className="small tw:font-semibold!">Recipient number (E.164)</Label>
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
              <FormGroup className="tw:mb-0!">
                <Label className="small tw:font-semibold!">Documented consent channel</Label>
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
            <Col xs={12} className="tw:flex! tw:gap-2!">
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
              <FormGroup className="tw:mb-0!">
                <Label className="small tw:font-semibold!">Consent record reference</Label>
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
              <FormGroup check className="tw:mb-0! tw:pt-2!">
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
              className="tw:mt-4! tw:mb-0! tw:py-2!"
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
        className="comm-channel-config-header tw:flex! tw:flex-wrap! tw:items-center! tw:justify-between! tw:gap-4! tw:p-4! tw:mb-4! tw:rounded-lg! border"
      >
        <div className="tw:flex! tw:items-center! tw:gap-4!">
          <div
            className={`tw:rounded-full! bg-${badgeColor} text-white tw:flex! tw:items-center! tw:justify-center!`}
            style={{ width: "40px", height: "40px", flex: "0 0 40px" }}
          >
            <IconComponent size={18} />
          </div>
          <div>
            <div className="tw:flex! tw:flex-wrap! tw:items-center! tw:gap-2!">
              <h5 className="tw:font-bold! text-dark tw:mb-0!">{channelTitle}</h5>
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
            className="tw:flex! tw:items-center! tw:gap-2! tw:font-bold! tw:shadow-sm! tw:px-4!"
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
        className="comm-inline-form tw:mb-2! tw:rounded-lg! border bg-white tw:overflow-hidden!"
        style={{ borderColor: accent.border }}
      >
        <div className="tw:px-4! tw:py-2! tw:flex! tw:items-center! tw:justify-between! tw:gap-2! border-bottom bg-light">
          <h6 className="tw:font-bold! text-dark tw:mb-0!">
            {editingAccountIdx !== null ? "Edit" : "Connect"} {channelTitle}
          </h6>
          <div>
            <Button
              type="button"
              color="light"
              size="sm"
              className="border tw:py-1! tw:px-2!"
              onClick={() => handleCloseInlineForm(ch)}
              aria-label="Close configuration form"
            >
              <FaTimes size={12} />
            </Button>
          </div>
        </div>

        <div className="tw:p-2!" onChange={() => setConnectionError("")}>
          <Row className="grid-space-2">
            <Col md={isRmlWa ? 3 : 6}>
              <FormGroup className="tw:mb-0!">
                <Label className="small tw:font-semibold! text-dark tw:mb-1!">Provider</Label>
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
                  <Col md={colMd} key={field.name} className="tw:flex! tw:items-end!">
                    <FormGroup check className="tw:p-2.5! bg-light tw:rounded-md! border tw:w-full! tw:mb-0!">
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
                      <Label check for={secretKey} className="small tw:font-semibold! text-dark tw:mb-0!">
                        {field.label || field.name}
                      </Label>
                    </FormGroup>
                  </Col>
                );
              }

              if (field.type === "select") {
                return (
                  <Col md={colMd} key={field.name}>
                    <FormGroup className="tw:mb-0!">
                      <Label className="small tw:font-semibold! text-dark" for={secretKey}>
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
                  <FormGroup className="tw:mb-0!">
                    <div className="tw:flex! tw:items-center! tw:justify-between! tw:mb-1!">
                    <Label className="small tw:font-semibold! text-dark tw:mb-0!" for={secretKey}>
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
                          className={isJwtField ? "tw:font-mono! small" : ""}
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

          {connectionError && <div role="alert" className="alert alert-danger small tw:py-2! tw:px-4! tw:mt-2! tw:mb-0!">{connectionError}</div>}
          <div className="tw:flex! tw:justify-end! tw:gap-2! tw:mt-2! tw:pt-2! border-top">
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
              {savingInlineAccount ? <Spinner size="sm" /> : <FaPlug className="tw:me-1!" />}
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
        <div className="comm-config-empty-state border tw:rounded-lg! tw:px-4! tw:py-6! tw:text-center! text-muted">
          <p className="small tw:mb-0!">No {channelTitle} configurations are saved for this account.</p>
        </div>
      );
    }

    return (
      <div className="table-responsive comm-config-table-wrap">
        <table className="table table-sm table-hover tw:align-middle! tw:mb-0! comm-config-table">
          <thead className="table-light">
            <tr>
              <th>Provider</th>
              <th>Sender / ID</th>
              <th>Account ID</th>
              <th>Connection</th>
              <th>Active</th>
              <th>Primary</th>
              <th>Last connected</th>
              <th className="tw:text-end!">Actions</th>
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
                    <div className="tw:flex! tw:items-center! tw:gap-2!">
                      <span
                        className="badge text-white tw:px-2! tw:py-1! tw:font-mono! tw:uppercase!"
                        style={{ backgroundColor: accent.bg, fontSize: "10px" }}
                      >
                        {isConfigurationAdmin ? (acc.providerCode || "provider") : "account"}
                      </span>
                      <span className="tw:font-semibold! text-dark">{providerLabel}</span>
                    </div>
                  </td>
                  <td>
                    <span className="text-muted tw:font-mono!">
                      {senderDisplay
                        ? String(senderDisplay).replace(/^\+/, "")
                        : <span className="text-muted tw:italic!">—</span>}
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
                      <div className="tw:flex! tw:items-center! tw:gap-2!">
                        <div className="form-check form-switch tw:mb-0!">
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
                        <span className={`small tw:font-semibold! ${isActiveAcc ? "text-success" : "text-muted"}`}>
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
                        <FaStar size={9} className="tw:me-1!" />Primary
                      </Badge>
                    ) : (
                      <Button
                        type="button"
                        color="light"
                        size="sm"
                        className="border tw:py-1! tw:px-2!"
                        onClick={() => handleSetPrimaryAccount(ch, acc)}
                        disabled={!isActiveAcc || savingInlineAccount || connectingProvider}
                        title="Set as primary account"
                      >
                        <FaStar className="text-warning tw:me-1!" size={10} />Set primary
                      </Button>
                    )}
                  </td>
                  <td className="text-muted">{lastConnected}</td>
                  <td className="tw:text-end!">
                    <div className="tw:flex! tw:items-center! tw:justify-end! tw:gap-1!">
                      {canReconnect && (
                        <Button
                          type="button"
                          color="light"
                          size="sm"
                          className="border tw:py-1! tw:px-2!"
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
                        className="border tw:py-1! tw:px-2!"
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
                            className="border tw:py-1! tw:px-2!"
                            aria-label={`More actions for ${providerLabel}`}
                          >
                            <FaEllipsisV size={12} />
                          </DropdownToggle>
                          <DropdownMenu end>
                            {ch === "whatsapp" && <DropdownItem onClick={() => handleOpenProviderDetails(ch, acc.providerCode, acc.configId)}>
                              <FaServer className="tw:me-2!" />Provider configuration
                            </DropdownItem>}
                            <DropdownItem
                              onClick={() => {
                                handleOpenInlineForm(ch, aIdx);
                              }}
                            >
                              <FaEdit className="tw:me-2!" />Edit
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
                              <FaTrash className="tw:me-2!" />Remove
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
        <div class="alert alert-light border tw:text-start! small tw:mb-0! tw:py-2!">
          <div><i class="fa fa-external-link-alt text-primary tw:me-1!"></i> <strong>New Tab:</strong> Keeps your Admin console session completely active and untouched in this tab.</div>
          <div class="text-muted tw:mt-1!"><i class="fa fa-shield-alt text-success tw:me-1!"></i> The user's own ongoing login sessions and credentials remain 100% safe.</div>
        </div>`,
      icon: "question",
      showCancelButton: true,
      showDenyButton: true,
      confirmButtonColor: "#3c0082",
      denyButtonColor: "#475569",
      cancelButtonColor: "#94a3b8",
      confirmButtonText: "Open in New Tab",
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
      <div className="container-fluid tw:py-4! tw:min-[768px]:px-6! comm-config-page">
        <ToastContainer toasts={toasts} onRemove={toast.remove} />

        {/* Hero Header */}
        <Card className="comm-hero-card tw:mb-6! border-0">
          <CardBody className="tw:p-6!">
            <div className="tw:flex! tw:flex-wrap! tw:items-center! tw:justify-between! tw:gap-4!">
              <div className="tw:flex! tw:items-center! tw:gap-4!">
                <span className="comm-hero-icon">
                  <FaCogs size={20} />
                </span>
                <div>
                  <h4 className="tw:font-bold! tw:mb-0! text-dark">Client &amp; Reseller Communication Setup</h4>
                  <p className="text-muted small tw:mb-0! tw:mt-1!">
                    Configure telecom vendor credentials, Meta WhatsApp Cloud API, Route Mobile WBS, Jio RCS, Mobiglitz DLT &amp; SMTP relays per account.
                  </p>
                </div>
              </div>
              <div className="tw:flex! tw:items-center! tw:gap-2!">
                <Button
                  color="primary"
                  size="sm"
                  className="tw:flex! tw:items-center! tw:gap-2! tw:px-4! tw:py-2! tw:font-semibold! tw:shadow-sm!"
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
            <Row className="grid-space-2 tw:mt-4! tw:pt-4! border-top">
              <Col xs={6} sm={4} md={2}>
                <div className="comm-stat-card tw:text-center!" style={{ "--comm-stat-accent": "#334155" }}>
                  <span className="text-muted small tw:block! tw:font-semibold!">Total Accounts</span>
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
                <div className="comm-stat-card tw:text-center!" style={{ "--comm-stat-accent": "#228be6" }}>
                  <span className="text-muted small tw:block! tw:font-semibold!">Clients</span>
                  <strong className="fs-4 text-primary">
                    {usersList.filter((u) => u.role === "CLIENT").length}
                  </strong>
                </div>
              </Col>
              <Col xs={6} sm={4} md={2}>
                <div className="comm-stat-card tw:text-center!" style={{ "--comm-stat-accent": "#7950f2" }}>
                  <span className="text-muted small tw:block! tw:font-semibold!">Resellers</span>
                  <strong className="fs-4" style={{ color: "#7950f2" }}>
                    {usersList.filter((u) => u.role === "RESELLER").length}
                  </strong>
                </div>
              </Col>
              <Col xs={6} sm={4} md={2}>
                <div className="comm-stat-card tw:text-center!" style={{ "--comm-stat-accent": "#10b981" }}>
                  <span className="text-muted small tw:block! tw:font-semibold!">WhatsApp Active</span>
                  <strong className="fs-4 text-success">
                    {usersList.filter((u) => (u.enabledChannels || []).includes("whatsapp")).length}
                  </strong>
                </div>
              </Col>
              <Col xs={6} sm={4} md={2}>
                <div className="comm-stat-card tw:text-center!" style={{ "--comm-stat-accent": "#06b6d4" }}>
                  <span className="text-muted small tw:block! tw:font-semibold!">RCS Active</span>
                  <strong className="fs-4 text-info">
                    {usersList.filter((u) => (u.enabledChannels || []).includes("rcs")).length}
                  </strong>
                </div>
              </Col>
              <Col xs={6} sm={4} md={2}>
                <div className="comm-stat-card tw:text-center!" style={{ "--comm-stat-accent": "#f59e0b" }}>
                  <span className="text-muted small tw:block! tw:font-semibold!">SMS Active</span>
                  <strong className="fs-4 text-warning">
                    {usersList.filter((u) => (u.enabledChannels || []).includes("sms")).length}
                  </strong>
                </div>
              </Col>
            </Row>
          </CardBody>
        </Card>

        {/* Search & Filters */}
        <Card className="tw:shadow-sm! border tw:mb-4!">
          <CardBody className="tw:py-2.5! tw:px-4!">
            <Row className="grid-space-2 tw:items-center!">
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
                <div className="tw:flex! tw:items-center! tw:gap-1! tw:flex-wrap!">
                  <span className="small text-muted tw:font-semibold! tw:me-1!">Role:</span>
                  <Button
                    size="sm"
                    color={roleFilter === "ALL" ? "dark" : "light"}
                    className="tw:py-1! tw:px-2.5! small tw:font-semibold!"
                    onClick={() => setRoleFilter("ALL")}
                  >
                    All
                  </Button>
                  {isViewerDevOps && (
                    <Button
                      size="sm"
                      color={roleFilter === "ADMIN" ? "primary" : "light"}
                      className="tw:py-1! tw:px-2.5! small tw:font-semibold!"
                      onClick={() => setRoleFilter("ADMIN")}
                    >
                      Admins
                    </Button>
                  )}
                  <Button
                    size="sm"
                    color={roleFilter === "CLIENT" ? "primary" : "light"}
                    className="tw:py-1! tw:px-2.5! small tw:font-semibold!"
                    onClick={() => setRoleFilter("CLIENT")}
                  >
                    Clients
                  </Button>
                  <Button
                    size="sm"
                    color={roleFilter === "RESELLER" ? "info" : "light"}
                    className="tw:py-1! tw:px-2.5! small tw:font-semibold!"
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
        <Card className="tw:shadow-sm! border">
          <CardHeader className="bg-white tw:py-2.5! tw:px-4! tw:flex! tw:items-center! tw:justify-between! border-bottom">
            <span className="tw:font-bold! text-dark small tw:uppercase!">
              <FaUserFriends className="text-primary tw:me-2!" />
              Manageable Clients &amp; Resellers ({filteredUsers.length})
            </span>
            <span className="text-muted small">
              Click &quot;Configure Setup&quot; to manage credentials &amp; gateways
            </span>
          </CardHeader>
          <CardBody className="tw:p-0!">
            {directoryLoading ? (
              <div className="tw:text-center! tw:py-12!">
                <Spinner color="primary" />
                <p className="text-muted small tw:mt-2!">Loading client accounts directory...</p>
              </div>
            ) : filteredUsers.length === 0 ? (
              <div className="tw:text-center! tw:py-12!">
                <FaSearch size={32} className="text-muted tw:mb-2!" />
                <h6 className="tw:font-bold! text-dark">No accounts match your search</h6>
                <p className="text-muted small">Try adjusting your search criteria or role filters.</p>
              </div>
            ) : (
              <div className="table-responsive">
                <Table hover className="tw:align-middle! tw:mb-0!">
                  <thead className="bg-light text-muted small tw:uppercase!">
                    <tr>
                      <th className="tw:py-2.5! tw:px-4!">Account / User</th>
                      <th className="tw:py-2.5! tw:px-4!">Role</th>
                      <th className="tw:py-2.5! tw:px-4!">Status</th>
                      <th className="tw:py-2.5! tw:px-4!">Enabled Channels</th>
                      <th className="tw:py-2.5! tw:px-4! tw:text-end!">Setup Gateway</th>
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
                          <td className="tw:py-2.5! tw:px-4!">
                            <div className="tw:flex! tw:items-center! tw:gap-2.5!">
                              <div
                                className="tw:rounded-full! text-white tw:font-bold! tw:flex! tw:items-center! tw:justify-center! tw:shrink-0!"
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
                                <div className="tw:font-bold! text-dark">{name}</div>
                                <div className="text-muted small">
                                  {u.email} {u.mobile && <span className="tw:ms-1!">• {u.mobile}</span>}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="tw:py-2.5! tw:px-4!">
                            <Badge
                              color={u.role === "RESELLER" ? "info" : "primary"}
                              pill
                              className="tw:px-2.5! tw:py-1!"
                            >
                              {u.role}
                            </Badge>
                          </td>
                          <td className="tw:py-2.5! tw:px-4!">
                            <Badge
                              color={u.status === "APPROVED" || u.isActive ? "success" : "secondary"}
                              pill
                            >
                              {u.status || "ACTIVE"}
                            </Badge>
                          </td>
                          <td className="tw:py-2.5! tw:px-4!">
                            {channels.length === 0 ? (
                              <span className="text-muted small">No channels active</span>
                            ) : (
                              <div className="tw:flex! tw:flex-wrap! tw:gap-1!">
                                {channels.map((chKey) => {
                                  const meta = AVAILABLE_CHANNELS.find((c) => c.key === chKey);
                                  return (
                                    <span
                                      key={chKey}
                                      className="badge tw:rounded-full! tw:font-semibold!"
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
                          <td className="tw:py-2.5! tw:px-4! tw:text-end!">
                            <div className="tw:flex! tw:items-center! tw:justify-end! tw:gap-1.5!">
                              {u.canLogin && <Button
                                color="light"
                                size="sm"
                                className="border tw:font-semibold! tw:px-2.5! tw:py-1.5! tw:shadow-sm! tw:inline-flex! tw:items-center! tw:gap-1! text-primary"
                                title={`Login directly as ${u.name || u.fullName || u.email}`}
                                onClick={() => handleDirectLogin(u)}
                              >
                                <FaSignInAlt size={11} /> Login
                              </Button>}
                              <Button
                                color="primary"
                                size="sm"
                                className="tw:font-semibold! tw:px-4! tw:py-1.5! tw:shadow-sm! tw:inline-flex! tw:items-center! tw:gap-1.5!"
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
    <div className="container-fluid tw:py-4! tw:min-[768px]:px-6! comm-config-page">
      <ToastContainer toasts={toasts} onRemove={toast.remove} />

      {/* Top Header Navigation */}
      <div className="tw:flex! tw:flex-wrap! tw:items-center! tw:justify-between! tw:gap-4! tw:mb-4!">
        {isConfigurationAdmin && (
          <>
            <Button
              color="light"
              size="sm"
              className="tw:flex! tw:items-center! tw:gap-2! tw:px-4! tw:py-1.5! border tw:shadow-sm! tw:font-semibold!"
              onClick={() => navigate("/authorized/config/communication")}
            >
              <FaArrowLeft size={12} /> All Accounts Directory
            </Button>
            <div className="tw:flex! tw:items-center! tw:gap-2!">
              <Button
                color="primary"
                outline
                size="sm"
                className="tw:flex! tw:items-center! tw:gap-1.5! tw:px-4! tw:py-1.5! tw:font-semibold! tw:shadow-sm!"
                onClick={() => setSwitchModal(true)}
              >
                <FaExchangeAlt size={12} /> Switch Client / Reseller
              </Button>
            </div>
          </>
        )}
      </div>

      {/* Target User Profile Banner */}
      <Card className="comm-profile-banner tw:mb-4!">
        <CardBody className="tw:py-4! tw:px-6!">
          <div className="tw:flex! tw:flex-wrap! tw:items-center! tw:justify-between! tw:gap-4!">
            <div className="tw:flex! tw:items-center! tw:gap-4!">
              <div
                className="tw:rounded-full! text-white tw:font-bold! tw:flex! tw:items-center! tw:justify-center! tw:shadow-sm!"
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
                <div className="tw:flex! tw:items-center! tw:gap-2! tw:flex-wrap!">
                  <h5 className="tw:font-bold! tw:mb-0! text-white">{displayName}</h5>
                  {displayRegNo && (
                    <span
                      className="badge tw:font-mono! tw:font-semibold!"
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
                <div className="small tw:mt-1!" style={{ color: "rgba(226, 232, 240, 0.85)" }}>
                  <span>{displayEmail}</span>
                  {displayMobile !== "—" && <span className="tw:ms-2!">• {displayMobile}</span>}
                </div>
              </div>
            </div>

            {isConfigurationAdmin && matchedUser?.canLogin && (
              <div className="tw:flex! tw:items-center! tw:gap-2!">
                <Button
                  color="light"
                  size="sm"
                  className="tw:flex! tw:items-center! tw:gap-2! tw:px-4! tw:py-2! tw:shadow-sm! tw:font-bold! border-0 text-dark"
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
      <Card className="comm-setup-card tw:mb-6!">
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
          <CardBody className="tw:p-2! tw:min-[768px]:p-4!">
            <TabContent activeTab={activeTab}>
              {/* TAB 1: Channels & Vendor Selection */}
              <TabPane tabId="channels">
                <div className="comm-channel-activation-card border tw:rounded-lg! bg-white">
                  <div className="tw:px-4! tw:py-2! border-bottom">
                    <h6 className="tw:font-bold! text-dark tw:mb-0!">Channel activation</h6>
                  </div>
                  <div className="layout-grid tw:flex tw:flex-wrap grid-space-0">
                    {AVAILABLE_CHANNELS.map((ch) => {
                      const enabled = enabledChannels.includes(ch.key);
                      const accounts = channelAccounts[ch.key] || [];
                      const primary = accounts.find(a => a.configId === routingRules[ch.key]?.primaryConfigId) || accounts.find(a => a.isPrimary);
                      return (
                        <div className="tw:w-12/12! tw:panel-sm:w-6/12!" key={ch.key}>
                          <div className="comm-channel-activation-row tw:flex! tw:items-center! tw:justify-between! tw:gap-4! tw:px-4! tw:py-2!">
                            <div className="comm-channel-identity">
                              <span className="tw:font-semibold! tw:flex! tw:items-center! tw:gap-2!">
                                <span style={{color:ch.color}}>{ch.icon}</span>{ch.label}
                              </span>
                              {primary && <small className="tw:block! tw:truncate! text-muted" title={primary.accountLabel}>Primary · {primary.accountLabel}</small>}
                            </div>
                            <div className="tw:flex! tw:items-center! tw:gap-2!">
                              <button type="button" className="btn btn-sm btn-link tw:whitespace-nowrap! tw:no-underline! tw:px-1!"
                                aria-label={ch.label + " accounts and routing"} onClick={() => setActiveTab(ch.key)}>
                                {accounts.length ? (isConfigurationAdmin ? "Routing" : "Manage") : "Set up"} →
                              </button>
                              <div className="form-check form-switch tw:mb-0!">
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
          <CardFooter className="comm-save-bar tw:py-4! tw:px-6! tw:flex! tw:flex-wrap! tw:items-center! tw:justify-between! tw:gap-4!">
            <div className="tw:flex! tw:items-center! tw:gap-2! tw:flex-wrap!">
              <span className="small text-muted">Configuring for:</span>
              <strong className="text-dark small">{displayName}</strong>
              <Badge color={displayRole === "RESELLER" ? "info" : "primary"} pill>
                {displayRole}
              </Badge>
              <Badge color="success" pill>
                {enabledChannels.length} Channels Enabled
              </Badge>
            </div>
            <div className="tw:flex! tw:items-center! tw:gap-2!">
              <Button
                type="submit"
                color="primary"
                disabled={saving}
                className="tw:px-6! tw:py-2! tw:font-semibold! tw:inline-flex! tw:items-center! tw:gap-2! tw:shadow-sm!"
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
        <ModalHeader toggle={() => setSwitchModal(false)} className="tw:py-2.5! tw:px-4!">
          <div className="tw:flex! tw:items-center! tw:gap-2! tw:font-bold! text-dark">
            <FaExchangeAlt className="text-primary" /> Select Client or Reseller Account
          </div>
        </ModalHeader>
        <ModalBody className="tw:p-4!">
          <InputGroup size="sm" className="tw:mb-4!">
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
            <Table hover size="sm" className="tw:align-middle! tw:mb-0!">
              <thead className="bg-light text-muted small tw:uppercase!">
                <tr>
                  <th className="tw:py-2! tw:px-2.5!">User</th>
                  <th className="tw:py-2! tw:px-2.5!">Role</th>
                  <th className="tw:py-2! tw:px-2.5! tw:text-end!">Action</th>
                </tr>
              </thead>
              <tbody>
                {quickSwitchFiltered.length === 0 ? (
                  <tr>
                    <td colSpan="3" className="tw:text-center! tw:py-6! text-muted small">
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
                        <td className="tw:py-2! tw:px-2.5!">
                          <div className="tw:font-semibold! text-dark">{uName}</div>
                          <div className="text-muted small" style={{ fontSize: "11px" }}>
                            {u.email} {u.mobile && `• ${u.mobile}`}
                          </div>
                        </td>
                        <td className="tw:py-2! tw:px-2.5!">
                          <Badge color={u.role === "RESELLER" ? "info" : "primary"} pill>
                            {u.role}
                          </Badge>
                        </td>
                        <td className="tw:py-2! tw:px-2.5! tw:text-end!">
                          <Button
                            color={isSelected ? "success" : "primary"}
                            size="sm"
                            className="tw:py-0.5! tw:px-2.5! small tw:font-semibold!"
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
        <ModalFooter className="tw:py-2! tw:px-4! bg-light">
          <Button color="light" size="sm" onClick={() => setSwitchModal(false)}>
            Close
          </Button>
        </ModalFooter>
      </Modal>

      {/* DYNAMIC PROVIDER DETAILS MODAL (FROM MONGO LIVE CONFIG) */}
      <Modal isOpen={detailsModalOpen} toggle={() => setDetailsModalOpen(false)} size="lg" centered>
        <ModalHeader toggle={() => setDetailsModalOpen(false)} className="bg-light border-bottom">
          <div className="tw:flex! tw:items-center! tw:gap-2!">
            <Badge color="primary" pill className="tw:uppercase! tw:px-2.5! tw:py-1!">
              {activeDetailsProvider?.channel || "CHANNEL"}
            </Badge>
            <span className="tw:font-bold! text-dark">
              {activeDetailsProvider?.provider ? activeDetailsProvider.provider.toUpperCase() : "CARRIER"} Live Configuration Details
            </span>
          </div>
        </ModalHeader>
        <ModalBody className="tw:p-6!">
          {activeDetailsProvider?.loading ? (
            <div className="tw:text-center! tw:py-12!">
              <Spinner color="primary" />
              <div className="tw:mt-2! text-muted small tw:font-semibold!">Loading live provider configuration from database...</div>
            </div>
          ) : activeDetailsProvider ? (
            <div>
              {/* CARRIER STATUS & OVERVIEW */}
              <div className="tw:p-4! bg-light tw:rounded-lg! border tw:mb-4!">
                <Row className="grid-space-4 tw:items-center!">
                  <Col sm={6}>
                    <div className="small text-muted tw:mb-0.5!">Carrier Gateway Connection</div>
                    <Badge color={activeDetailsProvider.status === "ACTIVE" && activeDetailsProvider.lastVerifiedAt ? "success" : activeDetailsProvider.status === "PENDING" ? "warning" : "secondary"} pill className="tw:px-2.5! tw:py-1! tw:font-bold!">
                      <FaCheckCircle className="tw:me-1!" />
                      {activeDetailsProvider.status === "ACTIVE" && !activeDetailsProvider.lastVerifiedAt
                        ? "ACTIVE · UNVERIFIED"
                        : activeDetailsProvider.status || "PENDING"}
                    </Badge>
                    {activeDetailsProvider.isPrimary ? (
                      <Badge color="success" pill className="tw:ms-2! tw:px-2.5! tw:py-1! tw:font-bold!">
                        Primary Vendor
                      </Badge>
                    ) : isConfigurationAdmin ? (
                      <Button
                        size="sm"
                        color="light"
                        className="border tw:font-semibold! tw:ms-2! tw:py-0.5! tw:px-2! small"
                        onClick={async () => {
                          const didSet = await handleSetPrimary(
                            activeDetailsProvider.channel,
                            activeDetailsProvider.provider,
                            activeDetailsProvider.configId
                          );
                          if (didSet) setActiveDetailsProvider((prev) => ({ ...prev, isPrimary: true }));
                        }}
                      >
                        <FaStar className="text-warning tw:me-1!" size={11} /> Set as Primary
                      </Button>
                    ) : null}
                  </Col>
                  <Col sm={6} className="tw:min-[576px]:text-end!">
                    <div className="small text-muted tw:mb-0.5!">Base Gateway URL</div>
                    <code className="text-primary tw:font-bold!" style={{ fontSize: "12px" }}>
                      {activeDetailsProvider.baseUrl || activeDetailsProvider.credentials?.baseUrl || "Default Host"}
                    </code>
                  </Col>
                  <Col sm={6}>
                    <div className="small text-muted tw:mb-0.5!">Failover Routing Mode</div>
                    <span className="small tw:font-semibold! text-dark">
                      {activeDetailsProvider.routing?.defaultRouting || "PRIMARY"}
                    </span>
                  </Col>
                  <Col sm={6} className="tw:min-[576px]:text-end!">
                    <div className="small text-muted tw:mb-0.5!">Last Verified</div>
                    <span className="small text-secondary">
                      {activeDetailsProvider.lastVerifiedAt ? new Date(activeDetailsProvider.lastVerifiedAt).toLocaleString() : "Never"}
                    </span>
                  </Col>
                </Row>
              </div>

              {/* LIVE ACCOUNT USER INFORMATION */}
              <div className="tw:mb-6!">
                <h6 className="tw:font-bold! text-dark tw:mb-2! tw:pb-1! border-bottom tw:flex! tw:items-center! tw:gap-1.5!">
                  <FaUserTag className="text-primary" /> Live Carrier Account User Information (from Carrier DB)
                </h6>
                {activeDetailsProvider.userData ? (
                  <div className="table-responsive">
                    <Table size="sm" bordered hover className="tw:mb-0! tw:font-mono! small">
                      <tbody>
                        <tr>
                          <td className="tw:font-semibold! text-muted bg-light" style={{ width: "220px" }}>Account Full Name</td>
                          <td className="tw:font-bold! text-dark">
                            {`${activeDetailsProvider.userData.first_name || ""} ${activeDetailsProvider.userData.last_name && activeDetailsProvider.userData.last_name !== "-" ? activeDetailsProvider.userData.last_name : ""}`.trim() || "-"}
                          </td>
                        </tr>
                        <tr>
                          <td className="tw:font-semibold! text-muted bg-light">Username / User ID</td>
                          <td className="text-dark tw:font-bold!">{activeDetailsProvider.userData.username || "-"}</td>
                        </tr>
                        <tr>
                          <td className="tw:font-semibold! text-muted bg-light">Registered Email</td>
                          <td className="text-dark">{activeDetailsProvider.userData.email || "-"}</td>
                        </tr>
                        <tr>
                          <td className="tw:font-semibold! text-muted bg-light">Primary Phone Number</td>
                          <td className="text-dark">{activeDetailsProvider.userData.phone_number || "-"}</td>
                        </tr>
                        {Array.isArray(activeDetailsProvider.userData.additional_phone_numbers) && activeDetailsProvider.userData.additional_phone_numbers.length > 0 && (
                          <tr>
                            <td className="tw:font-semibold! text-muted bg-light">Additional MSISDNs</td>
                            <td className="text-dark">{activeDetailsProvider.userData.additional_phone_numbers.join(", ")}</td>
                          </tr>
                        )}
                        <tr>
                          <td className="tw:font-semibold! text-muted bg-light">Customer ID</td>
                          <td className="text-dark">{activeDetailsProvider.userData.customer_id || "-"}</td>
                        </tr>
                        <tr>
                          <td className="tw:font-semibold! text-muted bg-light">Partner Role</td>
                          <td className="text-dark">
                            {activeDetailsProvider.userData.is_reseller ? (
                              <Badge color="info" pill>Reseller Partner</Badge>
                            ) : (
                              <Badge color="secondary" pill>Standard Client</Badge>
                            )}
                          </td>
                        </tr>
                        <tr>
                          <td className="tw:font-semibold! text-muted bg-light">Authentication IP / Level</td>
                          <td className="text-dark">{activeDetailsProvider.userData.ip || "-"}</td>
                        </tr>
                      </tbody>
                    </Table>
                  </div>
                ) : (
                  <div className="tw:p-4! bg-light tw:rounded-md! text-muted small tw:flex! tw:items-center! tw:gap-1.5!">
                    <FaInfoCircle className="text-primary tw:shrink-0!" />
                    No live carrier account profile synced yet. Authenticate via &quot;Connect&quot; to fetch live account profile from carrier gateway.
                  </div>
                )}
              </div>

              {/* SENDER IDENTITY & WABA DETAILS */}
              <div className="tw:mb-6!">
                <h6 className="tw:font-bold! text-dark tw:mb-2! tw:pb-1! border-bottom tw:flex! tw:items-center! tw:gap-1.5!">
                  <FaComments className="text-success" /> Registered Brand Senders &amp; Identities
                </h6>
                {activeDetailsProvider.senderInfo && activeDetailsProvider.senderInfo.length > 0 ? (
                  <div className="table-responsive">
                    <Table size="sm" bordered hover className="tw:mb-0! tw:font-mono! small">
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
                            <td className="tw:font-bold! text-success">{s.phoneNumber || "-"}</td>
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
                            <td>{s.isDefault ? "DEFAULT" : "No"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </Table>
                  </div>
                ) : (
                  <div className="tw:p-4! bg-light tw:rounded-md! text-muted small tw:flex! tw:items-center! tw:gap-1.5!">
                    <FaInfoCircle className="text-primary tw:shrink-0!" />
                    No brand senders or phone identities registered for this provider in database yet.
                  </div>
                )}
              </div>

              {/* DYNAMIC API CATALOG ENDPOINTS */}
              <div className="tw:mb-2!">
                <h6 className="tw:font-bold! text-dark tw:mb-2! tw:pb-1! border-bottom tw:flex! tw:items-center! tw:gap-1.5!">
                  <FaServer className="text-info" /> Dynamic Gateway API Catalog (Registered Endpoints from Database)
                </h6>
                {activeDetailsProvider.catalogApis && activeDetailsProvider.catalogApis.length > 0 ? (
                  <div className="table-responsive">
                    <Table size="sm" bordered hover className="tw:mb-0! tw:font-mono!" style={{ fontSize: "11.5px" }}>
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
                            <td className="tw:font-bold!">{api.operation}</td>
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
                  <div className="tw:p-4! bg-light tw:rounded-md! text-muted small tw:flex! tw:items-center! tw:gap-1.5!">
                    <FaInfoCircle className="text-info tw:shrink-0!" />
                    No endpoints registered in API catalog for this provider in database.
                  </div>
                )}
              </div>
            </div>
          ) : null}
        </ModalBody>
        <ModalFooter className="bg-light border-top tw:flex! tw:justify-between!">
          <Button
            color="secondary"
            outline
            size="sm"
            onClick={() => setDetailsModalOpen(false)}
          >
            Close
          </Button>
          <div className="tw:flex! tw:items-center! tw:gap-2!">
            {isConfigurationAdmin && activeDetailsProvider && !activeDetailsProvider.isPrimary && (
              <Button
                color="warning"
                outline
                size="sm"
                className="tw:font-bold!"
                onClick={async () => {
                  const didSet = await handleSetPrimary(activeDetailsProvider.channel, activeDetailsProvider.provider, activeDetailsProvider.configId);
                  if (didSet) setActiveDetailsProvider((prev) => ({ ...prev, isPrimary: true }));
                }}
              >
                <FaStar className="tw:me-1!" /> Set as Primary Provider
              </Button>
            )}
          </div>
        </ModalFooter>
      </Modal>

    </div>
  );
};

export default UserCommunicationConfig;
