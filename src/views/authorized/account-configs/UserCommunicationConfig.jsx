import { useState, useEffect, useCallback, useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  Card, CardBody, CardHeader, CardFooter, Button, Form, FormGroup,
  Label, Input, Row, Col, Spinner, Alert, Badge,
  Nav, NavItem, NavLink, TabContent, TabPane,
  InputGroup, InputGroupText, Table, Modal, ModalHeader, ModalBody, ModalFooter
} from "reactstrap";
import {
  FaArrowLeft, FaSave, FaEye, FaEyeSlash, FaCheck, FaCogs,
  FaServer, FaComments, FaPhoneAlt, FaEnvelope, FaKey,
  FaShieldAlt, FaSearch, FaUserFriends, FaCopy, FaExchangeAlt,
  FaFilter, FaTimes, FaUndo, FaBroadcastTower, FaUserTag,
  FaExternalLinkAlt, FaCheckCircle, FaSlidersH, FaSignInAlt,
  FaTelegramPlane, FaRobot, FaPaperPlane, FaPlug, FaStar, FaGlobe,
  FaInfoCircle, FaWhatsapp, FaPlus, FaEdit, FaTrash
} from "react-icons/fa";
import apiClient from "@apiService";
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
    { name: "username", label: "WBS User ID / Username", type: "text", required: true, secret: false, placeholder: "e.g. digiglitzwbs" },
    { name: "password", label: "WBS Password", type: "password", required: true, secret: true, placeholder: "Enter WBS password" },
    { name: "senderNumber", label: "Registered Sender MSISDN / Mobile", type: "text", required: true, secret: false, placeholder: "e.g. 919026911461" },
    { name: "jwtAuth", label: "JWTAUTH Bearer Token", type: "textarea", required: false, secret: true, placeholder: "Auto-generated from User ID & Password if left blank", helpText: "Optional — automatically generated & stored in DB on Save or Connect." },
    { name: "wabaId", label: "WhatsApp Business Account ID (WABA)", type: "text", required: false, secret: false, placeholder: "Auto-synced if left blank" },
    { name: "baseUrl", label: "API Base URL", type: "url", required: false, secret: false, placeholder: "https://apis.rmlconnect.net" },
  ],
  meta_cloud: [
    { name: "accessToken", label: "Permanent Access Token", type: "password", required: true, secret: true, placeholder: "EAAG...", helpText: "From Meta App Dashboard > WhatsApp > API Setup" },
    { name: "phoneNumberId", label: "Phone Number ID", type: "text", required: true, secret: false, placeholder: "e.g. 293847192837461" },
    { name: "wabaId", label: "WABA ID", type: "text", required: false, secret: false, placeholder: "e.g. 892158596877894" },
    { name: "senderNumber", label: "Display Phone Number", type: "text", required: false, secret: false, placeholder: "e.g. 919876543210" },
  ],
  meta: [
    { name: "accessToken", label: "Permanent Access Token", type: "password", required: true, secret: true, placeholder: "EAAG..." },
    { name: "phoneNumberId", label: "Phone Number ID", type: "text", required: true, secret: false, placeholder: "e.g. 293847192837461" },
    { name: "wabaId", label: "WABA ID", type: "text", required: false, secret: false, placeholder: "e.g. 892158596877894" },
  ],
  gupshup: [
    { name: "apiKey", label: "Gupshup API Key", type: "password", required: true, secret: true, placeholder: "Enter API key" },
    { name: "username", label: "App Name / Account ID", type: "text", required: false, secret: false, placeholder: "e.g. BeyondSendApp" },
    { name: "senderNumber", label: "Sender MSISDN", type: "text", required: true, secret: false, placeholder: "919876543210" },
    { name: "baseUrl", label: "API Base URL", type: "url", required: false, secret: false, placeholder: "https://api.gupshup.io/sm/api/v1" },
  ],
  wati: [
    { name: "apiKey", label: "Bearer API Token", type: "password", required: true, secret: true, placeholder: "Bearer token" },
    { name: "baseUrl", label: "WATI API Endpoint", type: "url", required: true, secret: false, placeholder: "https://live-server-xxxx.wati.io" },
    { name: "senderNumber", label: "Sender MSISDN", type: "text", required: false, secret: false, placeholder: "919876543210" },
  ],
  interakt: [
    { name: "apiKey", label: "Secret API Key", type: "password", required: true, secret: true, placeholder: "Base64 API key" },
    { name: "senderNumber", label: "Sender MSISDN", type: "text", required: false, secret: false, placeholder: "919876543210" },
    { name: "baseUrl", label: "API Base URL", type: "url", required: false, secret: false, placeholder: "https://api.interakt.ai/v1/public" },
  ],
  route_mobile_rcs: [
    { name: "apiKey", label: "API Key", type: "password", required: true, secret: true, placeholder: "Enter Route Mobile RCS API Key" },
    { name: "agentId", label: "RCS Agent ID", type: "text", required: true, secret: false, placeholder: "e.g. agent_id" },
    { name: "apiSecret", label: "API Secret", type: "password", required: false, secret: true, placeholder: "Optional API secret" },
  ],
  jio_rcs: [
    { name: "agentId", label: "Jio Agent ID", type: "text", required: true, secret: false, placeholder: "e.g. agent-102948-jio" },
    { name: "apiKey", label: "Jio API Key", type: "password", required: true, secret: true, placeholder: "Enter Jio RCS API Key" },
    { name: "username", label: "RCS Username", type: "text", required: false, secret: false, placeholder: "Optional username" },
    { name: "password", label: "RCS Password", type: "password", required: false, secret: true, placeholder: "Optional password" },
  ],
  google_rbm: [
    { name: "agentId", label: "RBM Agent ID", type: "text", required: true, secret: false, placeholder: "brand_agent" },
    { name: "apiKey", label: "Service Account Key / Token", type: "textarea", required: true, secret: true, placeholder: "JSON / OAuth token" },
  ],
  dotgo: [
    { name: "agentId", label: "Bot / Agent ID", type: "text", required: true, secret: false, placeholder: "dotgo_bot_id" },
    { name: "apiKey", label: "API Key", type: "password", required: true, secret: true, placeholder: "Enter API key" },
    { name: "apiSecret", label: "API Secret", type: "password", required: false, secret: true, placeholder: "Enter secret" },
  ],
  mobiglitz: [
    { name: "username", label: "API Username", type: "text", required: true, secret: false, placeholder: "e.g. mglitz_user" },
    { name: "password", label: "API Password", type: "password", required: true, secret: true, placeholder: "Enter password" },
    { name: "transactionalRouteKey", label: "Transactional Route Key", type: "text", required: false, secret: false, placeholder: "Route key" },
    { name: "promotionalRouteKey", label: "Promotional Route Key", type: "text", required: false, secret: false, placeholder: "Route key" },
    { name: "otpRouteKey", label: "OTP Route Key", type: "text", required: false, secret: false, placeholder: "Route key" },
    { name: "dltEntityId", label: "DLT Entity ID", type: "text", required: false, secret: false, placeholder: "e.g. 12011xxxxxxxx" },
    { name: "senderId", label: "Sender ID", type: "text", required: false, secret: false, placeholder: "e.g. BYNDSD" },
  ],
  airtel_sms: [
    { name: "customerId", label: "Customer ID", type: "text", required: true, secret: false, placeholder: "e.g. airtel_cust_id" },
    { name: "authCode", label: "Auth Code", type: "password", required: true, secret: true, placeholder: "Enter auth code" },
    { name: "cookie", label: "Session Cookie", type: "password", required: false, secret: true, placeholder: "Optional cookie" },
    { name: "senderId", label: "Sender ID", type: "text", required: false, secret: false, placeholder: "e.g. BYNDSD" },
  ],
  twilio_sms: [
    { name: "accountSid", label: "Account SID", type: "text", required: true, secret: false, placeholder: "ACxxxxxxxx" },
    { name: "authToken", label: "Auth Token", type: "password", required: true, secret: true, placeholder: "Enter auth token" },
    { name: "messagingServiceSid", label: "Messaging Service SID", type: "text", required: false, secret: false, placeholder: "MGxxxxxxxx" },
    { name: "fromNumber", label: "From Number", type: "text", required: false, secret: false, placeholder: "+15551234567" },
  ],
  jio: [
    { name: "apiKey", label: "Jio API Key", type: "password", required: true, secret: true, placeholder: "Enter Jio API key" },
    { name: "senderId", label: "Approved Header / Sender ID", type: "text", required: true, secret: false, placeholder: "BYNDSD" },
    { name: "dltEntityId", label: "DLT Entity ID", type: "text", required: false, secret: false, placeholder: "12011xxxxxxxx" },
  ],
  infobip: [
    { name: "apiKey", label: "Infobip API Key", type: "password", required: true, secret: true, placeholder: "App xxxx" },
    { name: "baseUrl", label: "API Base URL", type: "url", required: true, secret: false, placeholder: "https://xxxxx.api.infobip.com" },
    { name: "senderId", label: "Sender ID", type: "text", required: false, secret: false, placeholder: "InfoSMS" },
  ],
  buzzdial: [
    { name: "apiKey", label: "Buzzdial API Key", type: "password", required: true, secret: true, placeholder: "Enter Buzzdial API key" },
  ],
  routemobile_voice: [
    { name: "apiKey", label: "Voice API Key / Token", type: "password", required: true, secret: true, placeholder: "Enter API key" },
    { name: "username", label: "Voice Account Username", type: "text", required: false, secret: false, placeholder: "Username" },
    { name: "fromNumber", label: "Caller ID / DID", type: "text", required: false, secret: false, placeholder: "91xxxxxxxxxx" },
  ],
  smtp: [
    { name: "host", label: "SMTP Host", type: "text", required: true, secret: false, placeholder: "smtp.example.com" },
    { name: "port", label: "SMTP Port", type: "number", required: true, secret: false, placeholder: "587" },
    { name: "username", label: "Username", type: "text", required: true, secret: false, placeholder: "postmaster@domain.com" },
    { name: "password", label: "Password", type: "password", required: true, secret: true, placeholder: "Enter password" },
    { name: "secure", label: "Use TLS (Port 465)", type: "boolean", required: false, secret: false },
    { name: "fromEmail", label: "From Address", type: "text", required: false, secret: false, placeholder: "no-reply@domain.com" },
  ],
  sendgrid: [
    { name: "apiKey", label: "SendGrid API Key", type: "password", required: true, secret: true, placeholder: "SG.xxxx" },
    { name: "fromEmail", label: "Verified From Address", type: "text", required: true, secret: false, placeholder: "no-reply@domain.com" },
  ],
  ses: [
    { name: "accessKeyId", label: "AWS Access Key ID", type: "text", required: true, secret: false, placeholder: "AKIA..." },
    { name: "secretAccessKey", label: "AWS Secret Access Key", type: "password", required: true, secret: true, placeholder: "Enter secret" },
    { name: "region", label: "AWS Region", type: "text", required: false, secret: false, placeholder: "ap-south-1" },
    { name: "fromEmail", label: "Verified From Email", type: "text", required: true, secret: false, placeholder: "no-reply@domain.com" },
  ],
  mailgun: [
    { name: "apiKey", label: "Mailgun Private API Key", type: "password", required: true, secret: true, placeholder: "key-xxxx" },
    { name: "domain", label: "Sending Domain", type: "text", required: true, secret: false, placeholder: "mg.yourdomain.com" },
    { name: "fromEmail", label: "From Address", type: "text", required: true, secret: false, placeholder: "no-reply@yourdomain.com" },
  ],
  telegram_gateway: [
    { name: "token", label: "Gateway Bearer Token", type: "password", required: true, secret: true, placeholder: "AAAA..." },
    { name: "senderUsername", label: "Sender Channel / Bot (Optional)", type: "text", required: false, secret: false, placeholder: "@MyBrand" },
    { name: "callbackUrl", label: "Delivery Callback URL", type: "url", required: false, secret: false, placeholder: "https://yourdomain.com/api/v0/telegram/gateway/webhook" },
  ],
  telegram_bot: [
    { name: "token", label: "Bot Token (@BotFather)", type: "password", required: true, secret: true, placeholder: "123456789:ABCdef..." },
    { name: "botUsername", label: "Bot Username (Optional)", type: "text", required: false, secret: false, placeholder: "MyBrandBot" },
    { name: "webhookUrl", label: "Updates Webhook URL", type: "url", required: false, secret: false, placeholder: "https://yourdomain.com/api/v0/telegram/bot/webhook" },
  ],
  fcm: [
    { name: "serviceAccountJson", label: "Service Account JSON", type: "textarea", required: true, secret: true, placeholder: "{ \"type\": \"service_account\", ... }" },
    { name: "projectId", label: "Firebase Project ID", type: "text", required: false, secret: false, placeholder: "my-firebase-project" },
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

const createEmptyAccountForm = (channel = "whatsapp", providerObj = null, existingCount = 0) => {
  const code = String(providerObj?.code || "custom").toLowerCase();
  return {
    configId: "",
    providerCode: code,
    accountLabel: providerObj ? `${providerObj.name || code.toUpperCase()} #${existingCount + 1}` : "",
    isPrimary: existingCount === 0,
    isUseThis: existingCount === 0,
    isActive: true,
    status: "ACTIVE",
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

const DEFAULT_PROVIDERS_BY_CHANNEL = {
  SMS: [
    { code: "mobiglitz", name: "Mobiglitz Enterprise" },
    { code: "airtel_sms", name: "Airtel SMS" },
    { code: "jio", name: "Jio Enterprise SMS" },
    { code: "twilio_sms", name: "Twilio SMS" },
    { code: "infobip", name: "Infobip CPaaS" },
  ],
  WHATSAPP: [
    { code: "routemobile", name: "Route Mobile WhatsApp Gateway" },
    { code: "meta_cloud", name: "Meta Cloud API" },
    { code: "gupshup", name: "Gupshup WhatsApp" },
    { code: "wati", name: "WATI Gateway" },
    { code: "interakt", name: "Interakt Business API" },
  ],
  RCS: [
    { code: "route_mobile_rcs", name: "Route Mobile (RCS)" },
    { code: "jio_rcs", name: "Jio RCS" },
    { code: "google_rbm", name: "Google Direct RBM" },
    { code: "dotgo", name: "Dotgo / Sinch RCS" },
  ],
  VOICE: [
    { code: "mobiglitz", name: "Mobiglitz Enterprise" },
    { code: "buzzdial", name: "Buzzdial" },
    { code: "routemobile_voice", name: "RouteMobile Voice" },
    { code: "twilio_sms", name: "Twilio Voice" },
  ],
  EMAIL: [
    { code: "smtp", name: "SMTP Relay Gateway" },
    { code: "ses", name: "Amazon SES" },
    { code: "sendgrid", name: "SendGrid" },
    { code: "mailgun", name: "Mailgun Relay API" },
  ],
  TELEGRAM: [
    { code: "telegram_bot", name: "Official Telegram Bot API" },
  ],
  PUSH: [
    { code: "fcm", name: "Firebase Cloud Messaging" },
  ],
};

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
  const [resetting, setResetting] = useState(false);
  const [targetUser, setTargetUser] = useState(null);
  const [enabledChannels, setEnabledChannels] = useState([]);
  const [providersByChannel, setProvidersByChannel] = useState(DEFAULT_PROVIDERS_BY_CHANNEL);
  const [formData, setFormData] = useState(initialConfigState);
  const [showSecrets, setShowSecrets] = useState({});
  const [secretsSet, setSecretsSet] = useState({});
  const [syncingProvider, setSyncingProvider] = useState(false);

  // Telegram state
  const [tgSubTab, setTgSubTab] = useState("gateway"); // 'gateway' | 'bot'
  const [tgValidating, setTgValidating] = useState(false);
  const [tgBotDetails, setTgBotDetails] = useState(null);
  const [tgTestChatId, setTgTestChatId] = useState("");
  const [tgTesting, setTgTesting] = useState(false);

  // Telegram Gateway API testing state
  const [tgGwPhone, setTgGwPhone] = useState("");
  const [tgGwOtpCode, setTgGwOtpCode] = useState("");
  const [tgGwCheckingAbility, setTgGwCheckingAbility] = useState(false);
  const [tgGwAbilityInfo, setTgGwAbilityInfo] = useState(null);
  const [tgGwSendingVerification, setTgGwSendingVerification] = useState(false);
  const [tgGwVerificationInfo, setTgGwVerificationInfo] = useState(null);
  const [tgGwRequestId, setTgGwRequestId] = useState("");
  const [tgGwVerifyCode, setTgGwVerifyCode] = useState("");
  const [tgGwCheckingStatus, setTgGwCheckingStatus] = useState(false);
  const [tgGwStatusInfo, setTgGwStatusInfo] = useState(null);
  const [tgGwRevoking, setTgGwRevoking] = useState(false);

  // Telegram Live Wallet Balances
  const [tgWallet, setTgWallet] = useState(null);
  const [tgWalletLoading, setTgWalletLoading] = useState(false);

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
  const [accountFormData, setAccountFormData] = useState(() => createEmptyAccountForm("whatsapp"));
  const [savingInlineAccount, setSavingInlineAccount] = useState(false);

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

  const copyToClipboard = (text, label = "Value") => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    toast.success(`${label} copied to clipboard!`);
  };

  // Load Directory of Accounts using standard /users/list API
  const loadDirectory = useCallback(async () => {
    setDirectoryLoading(true);
    try {
      const res = await apiClient.get("/users/list");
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
  }, []);

  // Load Configuration for selected target user
  const loadConfig = useCallback(async () => {
    if (!effectiveUserId && routeUserId) return;
    setLoading(true);
    try {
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
        setProvidersByChannel((prev) => ({
          ...prev,
          ...resData.providersByChannel,
        }));
      }

      const cfg = resData.config || {};
      if (cfg.channelAccounts && typeof cfg.channelAccounts === "object") {
        setChannelAccounts((prev) => ({
          ...prev,
          ...cfg.channelAccounts,
          push: cfg.channelAccounts.push || prev.push || [],
        }));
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
      if (cfg.__secretsSet) {
        setSecretsSet(cfg.__secretsSet);
      }
      const routing = cfg.routingConfig || {};
      setFormData((prev) => {
        const next = { ...prev };
        Object.keys(initialConfigState).forEach((key) => {
          if (cfg[key] !== undefined && cfg[key] !== null) {
            next[key] = cfg[key];
          }
        });
        ["sms", "whatsapp", "rcs", "voice", "email", "telegram"].forEach((channel) => {
          const route = getRoutingEntry(routing, channel);
          if (route.primaryVendor) next[`${channel}PrimaryVendor`] = route.primaryVendor;
        });
        return next;
      });
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || "Failed to load communication config");
    } finally {
      setLoading(false);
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

  const loadTelegramWallet = useCallback(async () => {
    const uid = targetUser?._id || effectiveUserId;
    if (!uid) return;
    try {
      setTgWalletLoading(true);
      const res = await apiClient.get(`/credits/summary?userId=${uid}`);
      const wb =
        res?.data?.balances?.telegramCredits ||
        res?.data?.myWallet?.telegramCredits ||
        res?.balances?.telegramCredits ||
        res?.myWallet?.telegramCredits;
      if (wb) setTgWallet(wb);
    } catch {
      // non-critical
    } finally {
      setTgWalletLoading(false);
    }
  }, [targetUser, effectiveUserId]);

  useEffect(() => {
    if (activeTab === "telegram" && (targetUser?._id || effectiveUserId)) {
      loadTelegramWallet();
    }
  }, [activeTab, targetUser, effectiveUserId, loadTelegramWallet]);

  const handleInputChange = (field, value) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleChannelToggle = (channelKey) => {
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
    if (Array.isArray(matched?.credentialSchema) && matched.credentialSchema.length > 0) {
      return matched.credentialSchema;
    }
    if (FALLBACK_CREDENTIAL_SCHEMAS[cleanCode]) {
      return FALLBACK_CREDENTIAL_SCHEMAS[cleanCode];
    }
    return [
      { name: "apiKey", label: "API Key / Secret Token", type: "password", required: true, secret: true, placeholder: "Enter API key or token" },
      { name: "username", label: "Username / Account ID", type: "text", required: false, secret: false, placeholder: "Optional username or ID" },
      { name: "senderNumber", label: "Sender ID / Number", type: "text", required: false, secret: false, placeholder: "Sender phone or header" },
      { name: "baseUrl", label: "API Base URL", type: "url", required: false, secret: false, placeholder: "https://api.example.com/v1" },
    ];
  };

  const handleCloseInlineForm = (channel = null) => {
    setInlineAccountOpenChannel(null);
    setEditingAccountIdx(null);
    setAccountFormData(createEmptyAccountForm(channel || activeTab || "whatsapp"));
  };

  const handleOpenInlineForm = (channel, idx = null, presetProviderCode = null) => {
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
      const defaultP = requestedMatch || pList[0] || { code: "custom", name: "Custom Gateway", authType: "api_key", baseUrl: "" };
      setEditingAccountIdx(null);
      setAccountFormData(createEmptyAccountForm(ch, defaultP, chAccounts.length));
    }
    setInlineAccountOpenChannel(ch);
  };

  const handleSelectInlineProvider = (channel, presetCode) => {
    const pList = getProvidersForChannel(channel);
    const chAccounts = channelAccounts[String(channel).toLowerCase()] || [];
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
          : `${p.name || p.code.toUpperCase()} #${chAccounts.length + 1}`,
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
    const ch = String(channel || inlineAccountOpenChannel || "whatsapp").toLowerCase();
    const cleanCode = String(accountFormData.providerCode || "").toLowerCase().trim();
    if (!cleanCode) {
      toast.error("Please select a gateway provider.");
      return;
    }
    if (!accountFormData.accountLabel?.trim()) {
      toast.error("Account Name / Label is required (e.g. Primary WBS, OTP Route).");
      return;
    }

    const pList = getProvidersForChannel(ch);
    const selectedProvider = pList.find((p) => String(p.code || "").toLowerCase() === cleanCode);
    const schema = getEffectiveSchema(ch, cleanCode);

    const syncedCredentials = { ...(accountFormData.credentials || {}) };
    const syncedSettings = {
      ...(accountFormData.settings || {}),
      baseUrl: syncedCredentials.baseUrl || accountFormData.settings?.baseUrl || selectedProvider?.baseUrl || "",
    };

    const isRmlWa = ch === "whatsapp" && ["routemobile", "routemobile_wa", "wbs"].includes(cleanCode);
    if (isRmlWa) {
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

    if (accountFormData.isActive !== false && accountFormData.status === "ACTIVE") {
      const missingField = schema.find((field) => {
        if (!field.required) return false;
        if (field.name === "jwtAuth" && isRmlWa && syncedCredentials.username && syncedCredentials.password) return false;
        const val = syncedCredentials[field.name];
        return val === undefined || val === null || (typeof val === "string" && !val.trim());
      });
      if (missingField) {
        toast.error(`${missingField.label || missingField.name} is required for ${selectedProvider?.name || cleanCode.toUpperCase()}.`);
        return;
      }
    }

    if (accountFormData.isPrimary && (accountFormData.isActive === false || accountFormData.status !== "ACTIVE")) {
      toast.error("Only an active & verified account can be set as Primary.");
      return;
    }

    const chList = channelAccounts[ch] || [];
    const accData = {
      ...accountFormData,
      configId: accountFormData.configId || createAccountConfigId(ch, cleanCode),
      providerCode: cleanCode,
      accountLabel: accountFormData.accountLabel.trim(),
      authType: accountFormData.authType || selectedProvider?.authType || "api_key",
      credentials: syncedCredentials,
      settings: syncedSettings,
    };

    let updatedList;
    if (editingAccountIdx !== null) {
      updatedList = chList.map((item, i) => (i === editingAccountIdx ? accData : item));
    } else {
      updatedList = [...chList, accData];
    }

    if (accData.isPrimary) {
      updatedList = updatedList.map((item) => ({
        ...item,
        isPrimary: item.configId === accData.configId,
        isUseThis:
          item.providerCode === cleanCode
            ? item.configId === accData.configId
            : item.isUseThis === true && item.isActive !== false && item.status === "ACTIVE",
      }));
    } else if (!updatedList.some((item) => item.isPrimary && item.isActive !== false && item.status === "ACTIVE")) {
      const firstActive = updatedList.find((item) => item.isActive !== false && item.status === "ACTIVE");
      if (firstActive) firstActive.isPrimary = true;
    }

    const nextChannelAccounts = {
      ...channelAccounts,
      [ch]: updatedList,
    };

    setSavingInlineAccount(true);
    try {
      await persistChannelAccounts(
        nextChannelAccounts,
        accData.isActive !== false ? ch : null
      );
      toast.success(
        editingAccountIdx !== null
          ? `${accData.accountLabel} updated and synced in database!`
          : `${accData.accountLabel} added & configured in database!`
      );
      handleCloseInlineForm(ch);
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || "Failed to save provider account");
    } finally {
      setSavingInlineAccount(false);
    }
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

    const updatedList = (channelAccounts[ch] || []).filter((_, i) => i !== idx);
    if (targetAcc.isPrimary && updatedList.length > 0) {
      const firstActive = updatedList.find((item) => item.isActive !== false && item.status === "ACTIVE");
      if (firstActive) firstActive.isPrimary = true;
    }

    const nextChannelAccounts = {
      ...channelAccounts,
      [ch]: updatedList,
    };

    if (inlineAccountOpenChannel === ch && editingAccountIdx === idx) {
      handleCloseInlineForm(ch);
    }

    setSavingInlineAccount(true);
    try {
      await persistChannelAccounts(nextChannelAccounts);
      toast.success("Account removed from database.");
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || "Failed to delete provider account");
    } finally {
      setSavingInlineAccount(false);
    }
  };

  const handleSetPrimaryAccount = async (channel, account) => {
    if (!account) return;
    const ch = String(channel).toLowerCase();
    if (account.status === "DISABLED") {
      toast.error("A disabled account cannot be selected as primary.");
      return;
    }
    try {
      const uid = targetUser?._id || effectiveUserId;
      const res = await apiClient.post("/user-config/set-primary-provider", {
        userId: uid,
        channel: ch,
        provider: account.providerCode,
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

  const handleSyncProviderTemplates = async () => {
    setSyncingProvider(true);
    try {
      const res = await apiClient.post("/templates/whatsapp/sync-provider", {
        userId: effectiveUserId || targetUser?._id,
        username: formData.wbsUserId || formData.routemobileUsername || "",
        password: formData.wbsPassword || formData.routemobilePassword,
        provider: formData.whatsappPrimaryVendor || "",
      });
      toast.success(res?.data?.message || "WhatsApp templates synced from provider successfully!");
      loadConfig();
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || "Failed to sync provider templates");
    } finally {
      setSyncingProvider(false);
    }
  };

  const handleConnectProvider = async (channel, provider, customCreds = {}) => {
    setConnectingProvider(true);
    try {
      const uid = targetUser?._id || effectiveUserId;
      const isRml =
        channel === "whatsapp" &&
        ["routemobile", "routemobile_wa", "wbs"].includes(String(provider).toLowerCase());
      const rawUser = String(formData.routemobileUsername || formData.wbsUserId || "").trim();
      const rawPwd = formData.routemobilePassword || formData.wbsPassword || "";
      const isMaskedPwd = typeof rawPwd === "string" && /^[•*]+.{0,4}$/.test(rawPwd.trim());
      const hasSavedPwd = Boolean(secretsSet.wbsPassword || secretsSet.routemobilePassword);
      const cleanBrandMsisdn = String(formData.whatsappBrandMsisdn || "").trim();

      if (isRml && !customCreds.username && !rawUser) {
        toast.error("Route Mobile / WBS User ID is required.");
        setConnectingProvider(false);
        return;
      }
      if (isRml && !customCreds.password && (!rawPwd || (isMaskedPwd && !hasSavedPwd)) && !hasSavedPwd) {
        toast.error("Route Mobile Password is required.");
        setConnectingProvider(false);
        return;
      }

      const res = await apiClient.post("/user-config/connect-provider", {
        userId: uid,
        channel,
        provider,
        configId: isRml ? "cfg_wa_routemobile" : undefined,
        credentials: {
          ...(rawUser ? { username: rawUser, userId: rawUser } : {}),
          ...(rawPwd && !isMaskedPwd ? { password: rawPwd } : {}),
          ...(cleanBrandMsisdn ? { senderNumber: cleanBrandMsisdn } : {}),
          ...customCreds,
        },
        settings: {
          brandMsisdn: cleanBrandMsisdn,
          wabaId: formData.wabaId || "",
        },
      });

      const returnedToken = res?.token || res?.data?.token || "";
      const returnedSender = res?.senderNumber || res?.data?.senderNumber || cleanBrandMsisdn;
      if (returnedToken || returnedSender) {
        setFormData((prev) => ({
          ...prev,
          ...(returnedToken ? { routemobileJwtAuth: returnedToken, wbsJwtAuth: returnedToken } : {}),
          ...(returnedSender ? { whatsappBrandMsisdn: returnedSender } : {}),
        }));
      }
      if (returnedToken) {
        setSecretsSet((prev) => ({ ...prev, wbsJwtAuth: true, routemobileJwtAuth: true }));
      }
      setEnabledChannels((prev) => (prev.includes(channel) ? prev : [...prev, channel]));

      toast.success(res?.data?.message || res?.message || `${provider} connected and token updated in DB!`);
      await loadConfig();
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || `Failed to connect ${provider}`);
    } finally {
      setConnectingProvider(false);
    }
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
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || `Failed to set primary provider`);
    }
  };

  const handleOpenProviderDetails = async (channel, provider, configId = "") => {
    const uid = targetUser?._id || effectiveUserId;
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
    setConnectingProvider(true);
    try {
      const uid = targetUser?._id || effectiveUserId;
      const ch = String(channel || "whatsapp").toLowerCase();
      const rawPwd = acc.credentials?.password || "";
      const isMaskedPwd = typeof rawPwd === "string" && /^[•*]+.{0,4}$/.test(rawPwd.trim());
      const res = await apiClient.post("/user-config/connect-provider", {
        userId: uid,
        channel: ch,
        provider: acc.providerCode,
        configId: acc.configId,
        configName: acc.accountLabel,
        credentials: {
          ...(acc.credentials?.username ? { username: String(acc.credentials.username).trim(), userId: String(acc.credentials.username).trim() } : {}),
          ...(rawPwd && !isMaskedPwd ? { password: rawPwd } : {}),
          ...(acc.credentials?.senderNumber || acc.credentials?.senderMsisdn
            ? { senderNumber: String(acc.credentials.senderNumber || acc.credentials.senderMsisdn).trim() }
            : {}),
          ...(acc.credentials?.apiKey && !/^[•*]+.{0,4}$/.test(String(acc.credentials.apiKey).trim()) ? { apiKey: acc.credentials.apiKey } : {}),
          ...(acc.credentials?.token && !/^[•*]+.{0,4}$/.test(String(acc.credentials.token).trim()) ? { token: acc.credentials.token } : {}),
          ...(acc.settings?.baseUrl ? { baseUrl: acc.settings.baseUrl } : {}),
        },
        settings: {
          ...(acc.settings || {}),
          brandMsisdn: acc.settings?.brandMsisdn || acc.credentials?.senderNumber || acc.credentials?.senderMsisdn || "",
        },
      });
      if (acc.isPrimary && acc.configId) {
        await apiClient.post("/user-config/set-primary-provider", {
          userId: uid,
          channel: ch,
          provider: acc.providerCode,
          configId: acc.configId,
        });
      }
      setEnabledChannels((prev) => (prev.includes(ch) ? prev : [...prev, ch]));
      toast.success(res?.data?.message || res?.message || `${acc.accountLabel || acc.providerCode} connected and token updated!`);
      await loadConfig();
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
    const chAccounts = channelAccounts[ch] || [];
    const primAcc = chAccounts.find((a) => a.isPrimary) || chAccounts[0];
    const primaryVendor = primAcc?.accountLabel || primAcc?.providerCode || formData[`${ch}PrimaryVendor`] || "";
    const isFormOpen = inlineAccountOpenChannel === ch;

    return (
      <div
        className="p-3 mb-3 rounded-3 border d-flex flex-wrap align-items-center justify-content-between gap-3 shadow-xs"
        style={{ background: "linear-gradient(135deg, #f8fafc 0%, #ffffff 100%)", borderColor: "#e2e8f0" }}
      >
        <div className="d-flex align-items-center gap-3">
          <div
            className={`p-2.5 rounded-circle bg-${badgeColor} text-white d-flex align-items-center justify-content-center shadow-xs`}
            style={{ width: "42px", height: "42px" }}
          >
            <IconComponent size={20} />
          </div>
          <div>
            <div className="d-flex flex-wrap align-items-center gap-2">
              <h5 className="fw-bold text-dark mb-0">{channelTitle}</h5>
              <Badge color="secondary" pill className="px-2.5 py-1">
                {chAccounts.length} Configured
              </Badge>
              {primaryVendor && (
                <Badge color="success" pill className="px-2.5 py-1 text-uppercase font-monospace" style={{ fontSize: "11px" }}>
                  ★ Primary: {primaryVendor}
                </Badge>
              )}
            </div>
            <p className="text-muted small mb-0 mt-0.5">
              Select a gateway from DB providers, configure credentials, connect live, and choose your active Primary account.
            </p>
          </div>
        </div>
        <div className="d-flex align-items-center gap-2">
          <Button
            type="button"
            color={isFormOpen ? "secondary" : badgeColor}
            outline={isFormOpen}
            className={`d-flex align-items-center gap-2 fw-bold shadow-xs px-3.5 py-2 ${isFormOpen ? "" : "text-white"}`}
            onClick={() => (isFormOpen ? handleCloseInlineForm(ch) : handleOpenInlineForm(ch))}
            title={isFormOpen ? "Close form" : `Add new ${channelTitle} provider account`}
          >
            {isFormOpen ? <FaTimes size={13} /> : <FaPlus size={13} />}
            <span>{isFormOpen ? "Close Form" : `Add ${channelTitle} Account`}</span>
          </Button>
        </div>
      </div>
    );
  };

  const renderChannelInlineForm = (channel, channelTitle, badgeColor = "primary") => {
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
        className="comm-inline-form mb-4 rounded-3 border bg-white shadow-sm overflow-hidden"
        style={{ borderColor: accent.border }}
      >
        {/* Vendor-Specific Accent Header */}
        <div
          className="px-3.5 py-2.5 d-flex flex-wrap align-items-center justify-content-between gap-2 border-bottom"
          style={{ background: accent.light, borderColor: accent.border }}
        >
          <div className="d-flex align-items-center gap-2">
            <span
              className="badge text-white px-2.5 py-1 font-monospace text-uppercase"
              style={{ backgroundColor: accent.bg, fontSize: "11px" }}
            >
              {cleanCode || "CUSTOM"}
            </span>
            <div>
              <h6 className="fw-bold text-dark mb-0">
                {editingAccountIdx !== null ? `Edit ${channelTitle} Account` : `New ${channelTitle} Account`}
              </h6>
              <small className="text-muted">
                {selectedProvider?.description || `Configure ${selectedProvider?.name || cleanCode.toUpperCase()} credentials dynamically`}
              </small>
            </div>
          </div>
          <div className="d-flex align-items-center gap-2">
            {selectedProvider?.docsUrl && (
              <a
                href={selectedProvider.docsUrl}
                target="_blank"
                rel="noreferrer"
                className="btn btn-sm btn-light border fw-semibold d-flex align-items-center gap-1"
              >
                Docs <FaExternalLinkAlt size={10} />
              </a>
            )}
            <Button
              type="button"
              color="light"
              size="sm"
              className="border fw-semibold d-flex align-items-center gap-1"
              onClick={() => handleCloseInlineForm(ch)}
            >
              <FaTimes size={11} /> Close
            </Button>
          </div>
        </div>

        <div className="p-3.5">
          {/* Provider Selector & Account Name */}
          <Row className="g-3 mb-3">
            <Col md={6}>
              <FormGroup className="mb-0">
                <Label className="small fw-semibold text-dark">Gateway Provider *</Label>
                <Input
                  type="select"
                  value={cleanCode}
                  onChange={(e) => handleSelectInlineProvider(ch, e.target.value)}
                  className="fw-semibold"
                >
                  {pList.map((p) => (
                    <option key={p.code} value={p.code}>
                      {p.name} ({p.code.toUpperCase()})
                    </option>
                  ))}
                  <option value="custom">Custom HTTP Gateway</option>
                </Input>
                <small className="text-muted" style={{ fontSize: "11px" }}>
                  Loaded dynamically from Master Database Provider Registry.
                </small>
              </FormGroup>
            </Col>

            <Col md={6}>
              <FormGroup className="mb-0">
                <Label className="small fw-semibold text-dark">Account Name / Label *</Label>
                <Input
                  placeholder="e.g. Digiglitz Main, OTP Route, Marketing WABA"
                  value={accountFormData.accountLabel || ""}
                  onChange={(e) => setAccountFormData((prev) => ({ ...prev, accountLabel: e.target.value }))}
                />
                <small className="text-muted" style={{ fontSize: "11px" }}>
                  Shown cleanly in your {channelTitle} accounts list and routing selectors.
                </small>
              </FormGroup>
            </Col>
          </Row>

          {/* Route Mobile Auto-Token Info Banner */}
          {isRmlWa && (
            <Alert color="info" className="py-2 px-3 mb-3 small border-0 d-flex align-items-center gap-2">
              <FaInfoCircle className="flex-shrink-0 text-primary" />
              <span>
                Enter <strong>WBS User ID</strong>, <strong>WBS Password</strong>, and <strong>Sender MSISDN</strong>.
                Leave <strong>JWTAUTH Bearer Token</strong> blank — the backend automatically authenticates, updates the token, and syncs WABA ID &amp; Verified Name in DB.
              </span>
            </Alert>
          )}

          {/* Dynamic Provider-Specific Credential Fields */}
          <Row className="g-3 mb-3">
            {schema.map((field) => {
              const fieldVal = accountFormData.credentials?.[field.name] ?? "";
              const secretKey = `inline_${ch}_${cleanCode}_${field.name}`;
              const isRevealed = Boolean(showSecrets[secretKey]);
              const isSavedMasked = Boolean(field.secret && isMaskedCredentialValue(fieldVal));
              const isJwtField = field.name === "jwtAuth";
              const colMd = field.type === "textarea" || isJwtField ? 12 : schema.length <= 3 ? 4 : 6;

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
                      <div className="d-flex align-items-center gap-1">
                        {isJwtField && isRmlWa && (
                          <Badge color="light" className="text-muted border" style={{ fontSize: "10px" }}>
                            Optional · Auto-Generated
                          </Badge>
                        )}
                        {isSavedMasked && (
                          <Badge color="success" pill style={{ fontSize: "10px" }}>
                            ✓ Saved in DB
                          </Badge>
                        )}
                      </div>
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
                        {fieldVal && !isSavedMasked && (
                          <Button
                            type="button"
                            color="light"
                            className="border"
                            onClick={() => copyToClipboard(fieldVal, field.label || field.name)}
                            title="Copy"
                          >
                            <FaCopy />
                          </Button>
                        )}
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
                    {field.helpText && (
                      <small className="text-muted d-block mt-1" style={{ fontSize: "11px" }}>
                        {field.helpText}
                      </small>
                    )}
                  </FormGroup>
                </Col>
              );
            })}
          </Row>

          {/* Status, Active & Primary Controls */}
          <Row className="g-3 mb-3 align-items-stretch">
            <Col md={4}>
              <FormGroup className="p-2.5 bg-light rounded border h-100 mb-0">
                <Label for={`inlineStatus_${ch}`} className="small fw-semibold text-dark mb-1">
                  Account Status
                </Label>
                <Input
                  id={`inlineStatus_${ch}`}
                  type="select"
                  bsSize="sm"
                  value={accountFormData.status || "ACTIVE"}
                  onChange={(e) =>
                    setAccountFormData((prev) => ({
                      ...prev,
                      status: e.target.value,
                      isPrimary: e.target.value === "ACTIVE" ? prev.isPrimary : false,
                    }))
                  }
                >
                  <option value="ACTIVE">Active / Verified</option>
                  <option value="PENDING">Pending Verification</option>
                  <option value="INACTIVE">Inactive</option>
                  <option value="DISABLED">Disabled</option>
                </Input>
              </FormGroup>
            </Col>
            <Col md={4}>
              <FormGroup check className="p-2.5 bg-light rounded border h-100 d-flex align-items-center mb-0">
                <Input
                  type="checkbox"
                  id={`inlineActive_${ch}`}
                  checked={accountFormData.isActive !== false}
                  onChange={(e) =>
                    setAccountFormData((prev) => ({
                      ...prev,
                      isActive: e.target.checked,
                      isPrimary: e.target.checked ? prev.isPrimary : false,
                    }))
                  }
                />
                <Label check for={`inlineActive_${ch}`} className="small fw-semibold text-dark mb-0 ms-1">
                  Enable this account
                </Label>
              </FormGroup>
            </Col>
            <Col md={4}>
              <FormGroup check className="p-2.5 bg-light rounded border h-100 d-flex align-items-center mb-0">
                <Input
                  type="checkbox"
                  id={`inlinePrimary_${ch}`}
                  checked={Boolean(accountFormData.isPrimary)}
                  disabled={accountFormData.isActive === false || accountFormData.status !== "ACTIVE"}
                  onChange={(e) => setAccountFormData((prev) => ({ ...prev, isPrimary: e.target.checked }))}
                />
                <Label check for={`inlinePrimary_${ch}`} className="small fw-semibold text-dark mb-0 ms-1">
                  ★ Set as Primary {channelTitle}
                </Label>
              </FormGroup>
            </Col>
          </Row>

          {/* Save & Cancel Action Bar */}
          <div className="d-flex flex-wrap align-items-center justify-content-end gap-2 pt-2.5 border-top">
            <Button
              type="button"
              color="light"
              size="sm"
              className="border fw-semibold px-3 py-1.5"
              onClick={() => handleCloseInlineForm(ch)}
              disabled={savingInlineAccount}
            >
              Cancel
            </Button>
            <Button
              type="button"
              color={badgeColor}
              size="sm"
              className="fw-bold px-3.5 py-1.5 text-white d-flex align-items-center gap-1.5 shadow-xs"
              onClick={() => handleSaveInlineAccount(ch)}
              disabled={savingInlineAccount}
            >
              {savingInlineAccount ? <Spinner size="sm" /> : <FaCheck size={12} />}
              <span>{editingAccountIdx !== null ? "Update & Save to DB" : "Save & Connect Account"}</span>
            </Button>
          </div>
        </div>
      </div>
    );
  };

  const renderChannelAccountCards = (channel, channelTitle, IconComponent, badgeColor = "primary") => {
    const ch = String(channel).toLowerCase();
    const chAccounts = channelAccounts[ch] || [];

    if (chAccounts.length === 0) {
      return (
        <div className="p-4 bg-white rounded-3 border text-center text-muted shadow-xs mb-4">
          <div className="d-flex align-items-center justify-content-center gap-2 mb-2">
            <IconComponent size={24} className="text-primary" />
            <span className="fw-bold text-dark fs-6">No {channelTitle} Accounts Configured</span>
          </div>
          <p className="small mb-3 text-muted" style={{ maxWidth: "560px", margin: "0 auto" }}>
            Click below to add your {channelTitle} gateway account from our supported providers and set one active Primary for dispatch.
          </p>
          {inlineAccountOpenChannel !== ch && (
            <Button
              type="button"
              color={badgeColor}
              size="sm"
              className="fw-semibold px-3 py-1.5 text-white shadow-xs"
              onClick={() => handleOpenInlineForm(ch)}
            >
              <FaPlus className="me-1.5" size={12} /> Add First {channelTitle} Account
            </Button>
          )}
        </div>
      );
    }

    return (
      <div className="d-flex flex-column gap-3 mb-4">
        {chAccounts.map((acc, aIdx) => {
          const isPrimary = Boolean(acc.isPrimary);
          const pList = getProvidersForChannel(ch);
          const provInfo = pList.find((p) => p.code.toLowerCase() === (acc.providerCode || "").toLowerCase()) || {};
          const accent = getVendorAccent(acc.providerCode);
          const isEditingThis = inlineAccountOpenChannel === ch && editingAccountIdx === aIdx;

          const senderMsisdn =
            acc.senderInfo?.[0]?.phoneNumber ||
            acc.credentials?.senderNumber ||
            acc.credentials?.senderMsisdn ||
            acc.settings?.brandMsisdn ||
            acc.settings?.clientMsisdn ||
            acc.credentials?.fromNumber ||
            "";
          const wabaIdVal = acc.settings?.wabaId || acc.senderInfo?.[0]?.wabaId || acc.credentials?.wabaId || "";
          const verifiedNameVal = acc.settings?.verifiedName || acc.senderInfo?.[0]?.verifiedName || "";
          const userIdVal =
            acc.credentials?.username ||
            acc.credentials?.userId ||
            acc.credentials?.customerId ||
            acc.credentials?.accountSid ||
            acc.credentials?.accessKeyId ||
            "";
          const baseUrlVal = acc.settings?.baseUrl || acc.credentials?.baseUrl || "";
          const agentIdVal = acc.settings?.agentId || acc.credentials?.agentId || "";
          const dltVal = acc.settings?.dltEntityId || acc.credentials?.dltEntityId || "";
          const hostVal = acc.settings?.host || acc.credentials?.host || "";
          const portVal = acc.settings?.port || acc.credentials?.port || "";
          const isRmlWa = ch === "whatsapp" && ["routemobile", "routemobile_wa", "wbs"].includes(String(acc.providerCode || "").toLowerCase());
          const hasJwtToken = Boolean(acc.credentials?.jwtAuth || acc.credentials?.token);

          return (
            <div
              key={acc.configId || aIdx}
              className={`bg-white p-3.5 rounded-3 border shadow-xs transition-all ${
                isEditingThis ? "border-primary border-2" : isPrimary ? "border-success border-2" : ""
              }`}
              style={isPrimary && !isEditingThis ? { backgroundColor: "#f8fffb" } : undefined}
            >
              <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3 pb-2.5 border-bottom">
                <div className="d-flex align-items-center gap-2.5">
                  <span
                    className="badge text-white px-2.5 py-1 font-monospace text-uppercase"
                    style={{ backgroundColor: accent.bg, fontSize: "11px" }}
                  >
                    {acc.providerCode}
                  </span>
                  <div>
                    <h6 className="fw-bold text-dark mb-0 d-flex flex-wrap align-items-center gap-2">
                      <span>{acc.accountLabel || `${acc.providerCode.toUpperCase()} Gateway`}</span>
                      {isPrimary && (
                        <Badge color="success" pill style={{ fontSize: "10px" }} className="d-flex align-items-center gap-1">
                          <FaStar className="text-warning" size={10} /> Active Primary
                        </Badge>
                      )}
                      {isRmlWa && (
                        <Badge color={hasJwtToken ? "success" : "warning"} pill style={{ fontSize: "10px" }}>
                          {hasJwtToken ? "✓ Token Synced" : "Pending Connect"}
                        </Badge>
                      )}
                      {acc.status && acc.status !== "ACTIVE" && (
                        <Badge color="secondary" pill style={{ fontSize: "10px" }}>
                          {acc.status}
                        </Badge>
                      )}
                    </h6>
                    <small className="text-muted">
                      Provider: <strong>{provInfo.name || acc.providerCode.toUpperCase()}</strong> &bull; Auth: {acc.authType || "API Key"}
                    </small>
                  </div>
                </div>

                <div className="d-flex flex-wrap align-items-center gap-2">
                  {!isPrimary && (
                    <Button
                      type="button"
                      color="light"
                      size="sm"
                      className="border fw-semibold py-1 px-2.5 d-flex align-items-center gap-1 text-dark"
                      onClick={() => handleSetPrimaryAccount(ch, acc)}
                      disabled={acc.status === "DISABLED"}
                      title={`Set ${acc.accountLabel || acc.providerCode} as Primary for ${ch.toUpperCase()}`}
                    >
                      <FaStar className="text-warning" size={11} /> Set as Primary
                    </Button>
                  )}

                  {isRmlWa && (
                    <Button
                      type="button"
                      color={hasJwtToken ? "outline-primary" : "primary"}
                      size="sm"
                      className="d-flex align-items-center gap-1 fw-semibold shadow-xs py-1 px-2.5"
                      onClick={() => handleConnectAccountCard(ch, acc)}
                      disabled={connectingProvider}
                      title="Authenticate this Route Mobile account, sync WABA ID, and update JWTAUTH token in DB"
                    >
                      {connectingProvider ? <Spinner size="sm" /> : <FaPlug size={11} />}
                      <span>{hasJwtToken ? "Reconnect" : "Connect"}</span>
                    </Button>
                  )}

                  <Button
                    type="button"
                    color="info"
                    outline
                    size="sm"
                    className="d-flex align-items-center gap-1 fw-semibold shadow-xs py-1 px-2.5"
                    onClick={() => handleOpenProviderDetails(ch, acc.providerCode, acc.configId)}
                    title="View live carrier API details and endpoints"
                  >
                    <FaInfoCircle size={12} /> Details
                  </Button>

                  <Button
                    type="button"
                    color={isEditingThis ? "primary" : "light"}
                    size="sm"
                    className={`border d-flex align-items-center gap-1 fw-semibold py-1 px-2.5 ${isEditingThis ? "text-white" : ""}`}
                    onClick={() => handleOpenInlineForm(ch, aIdx)}
                    title="Edit this account in the inline form"
                  >
                    <FaEdit size={12} /> Edit
                  </Button>

                  <Button
                    type="button"
                    color="danger"
                    outline
                    size="sm"
                    className="d-flex align-items-center gap-1 py-1 px-2.5"
                    onClick={() => handleDeleteAccount(ch, aIdx)}
                    disabled={savingInlineAccount}
                    title="Delete this provider account"
                  >
                    <FaTrash size={11} />
                  </Button>
                </div>
              </div>

              {/* Clean Non-Duplicate Provider Summary Chips */}
              <Row className="g-2 small text-secondary">
                {userIdVal && (
                  <Col md={3} sm={6}>
                    <div className="p-2 rounded bg-light border text-truncate">
                      <span className="text-muted fw-semibold">User ID: </span>
                      <strong className="text-dark">{userIdVal}</strong>
                    </div>
                  </Col>
                )}
                {senderMsisdn && (
                  <Col md={3} sm={6}>
                    <div className="p-2 rounded bg-light border text-truncate">
                      <span className="text-muted fw-semibold">Sender MSISDN: </span>
                      <strong className="text-success font-monospace">+{String(senderMsisdn).replace(/^\+/, "")}</strong>
                    </div>
                  </Col>
                )}
                {verifiedNameVal && (
                  <Col md={3} sm={6}>
                    <div className="p-2 rounded bg-light border text-truncate">
                      <span className="text-muted fw-semibold">Verified Name: </span>
                      <strong className="text-dark">{verifiedNameVal}</strong>
                    </div>
                  </Col>
                )}
                {wabaIdVal && (
                  <Col md={3} sm={6}>
                    <div className="p-2 rounded bg-light border text-truncate">
                      <span className="text-muted fw-semibold">WABA ID: </span>
                      <code className="text-dark font-monospace">{wabaIdVal}</code>
                    </div>
                  </Col>
                )}
                {acc.credentials?.phoneNumberId && (
                  <Col md={3} sm={6}>
                    <div className="p-2 rounded bg-light border text-truncate">
                      <span className="text-muted fw-semibold">Phone Number ID: </span>
                      <code className="text-dark font-monospace">{acc.credentials.phoneNumberId}</code>
                    </div>
                  </Col>
                )}
                {agentIdVal && (
                  <Col md={3} sm={6}>
                    <div className="p-2 rounded bg-light border text-truncate">
                      <span className="text-muted fw-semibold">Agent ID: </span>
                      <strong className="text-dark font-monospace">{agentIdVal}</strong>
                    </div>
                  </Col>
                )}
                {dltVal && (
                  <Col md={3} sm={6}>
                    <div className="p-2 rounded bg-light border text-truncate">
                      <span className="text-muted fw-semibold">DLT ID: </span>
                      <strong className="text-dark font-monospace">{dltVal}</strong>
                    </div>
                  </Col>
                )}
                {(acc.settings?.senderId || acc.credentials?.senderId) && (
                  <Col md={3} sm={6}>
                    <div className="p-2 rounded bg-light border text-truncate">
                      <span className="text-muted fw-semibold">Sender ID: </span>
                      <strong className="text-dark font-monospace">{acc.settings?.senderId || acc.credentials?.senderId}</strong>
                    </div>
                  </Col>
                )}
                {hostVal && (
                  <Col md={4} sm={6}>
                    <div className="p-2 rounded bg-light border text-truncate">
                      <span className="text-muted fw-semibold">SMTP Host: </span>
                      <strong className="text-dark">{hostVal}:{portVal || 587}</strong>
                    </div>
                  </Col>
                )}
                {(acc.settings?.fromEmail || acc.credentials?.fromEmail) && (
                  <Col md={4} sm={6}>
                    <div className="p-2 rounded bg-light border text-truncate">
                      <span className="text-muted fw-semibold">From Email: </span>
                      <strong className="text-dark">{acc.settings?.fromEmail || acc.credentials?.fromEmail}</strong>
                    </div>
                  </Col>
                )}
                {acc.settings?.botUsername && (
                  <Col md={3} sm={6}>
                    <div className="p-2 rounded bg-light border text-truncate">
                      <span className="text-muted fw-semibold">Bot: </span>
                      <strong className="text-dark">@{acc.settings.botUsername}</strong>
                    </div>
                  </Col>
                )}
                {acc.settings?.senderUsername && (
                  <Col md={3} sm={6}>
                    <div className="p-2 rounded bg-light border text-truncate">
                      <span className="text-muted fw-semibold">Sender: </span>
                      <strong className="text-dark">@{acc.settings.senderUsername}</strong>
                    </div>
                  </Col>
                )}
                {baseUrlVal && (
                  <Col md={6}>
                    <div className="p-2 rounded bg-light border text-truncate">
                      <span className="text-muted fw-semibold">Endpoint: </span>
                      <code className="text-dark font-monospace">{baseUrlVal}</code>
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
    setSaving(true);
    try {
      const payload = {
        userId: effectiveUserId || undefined,
        enabledChannels,
        ...formData,
        channelAccounts,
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
        if (updatedCfg.__secretsSet) {
          setSecretsSet(updatedCfg.__secretsSet);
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

  const handleReset = async () => {
    const isConfirmed = await wpSwal.confirm(
      "Reset Communication Settings?",
      "Are you sure you want to reset all communication settings for this account to system defaults?"
    );
    if (!isConfirmed) return;
    setResetting(true);
    try {
      const endpoint = "/user-config/reset";
      const payload = { userId: effectiveUserId || undefined };
      const res = await apiClient.post(endpoint, payload);
      toast.success(res?.data?.message || "Configuration reset to defaults successfully!");
      setEnabledChannels([]);
      setFormData(initialConfigState);
      loadConfig();
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || "Failed to reset configuration");
    } finally {
      setResetting(false);
    }
  };

  const handleSelectUser = (user) => {
    const encId = encryptUserId(user._id);
    navigate(`/authorized/config/communication/${encId}`);
    setSwitchModal(false);
  };

  const storedRole = (sessionStorage.getItem("userRole") || "").toUpperCase();
  const storedAccountRole = (sessionStorage.getItem("userAccountRole") || storedRole).toUpperCase();
  const viewerAccountRole = storedRole === "MANAGER" ? storedAccountRole : storedRole;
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
    if (!target || !target._id) {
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
  if (!routeUserId && !propUserId) {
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
                              <Button
                                color="light"
                                size="sm"
                                className="border fw-semibold px-2.5 py-1.5 shadow-sm d-inline-flex align-items-center gap-1 text-primary"
                                title={`Login directly as ${u.name || u.fullName || u.email}`}
                                onClick={() => handleDirectLogin(u)}
                              >
                                <FaSignInAlt size={11} /> Login
                              </Button>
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
          </div>
        </CardBody>
      </Card>

      {/* Tabbed Pro Setup Form */}
      <Card className="comm-setup-card mb-4">
        <CardHeader className="bg-light adm-tab-card-header comm-tabs-header">
          <div className="comm-tabs-nav" role="tablist" aria-label="Communication Configuration Channels">
            {[
              { id: "channels", label: "1. Channels & Vendors", icon: <FaSlidersH />, channelKey: null, color: "#4f46e5" },
              { id: "rcs", label: "2. RCS Messaging", icon: <FaBroadcastTower />, channelKey: "rcs", color: "#7950f2" },
              { id: "whatsapp", label: "3. WhatsApp", icon: <FaWhatsapp />, channelKey: "whatsapp", color: "#16a34a" },
              { id: "sms", label: "4. SMS & DLT", icon: <FaPhoneAlt />, channelKey: "sms", color: "#0ca678" },
              { id: "voice", label: "5. Voice & OBD", icon: <FaPhoneAlt />, channelKey: "voice", color: "#fd7e14" },
              { id: "smtp", label: "6. Email SMTP", icon: <FaEnvelope />, channelKey: "email", color: "#228be6" },
              { id: "telegram", label: "7. Telegram", icon: <FaTelegramPlane />, channelKey: "telegram", color: "#0088cc" },
              { id: "push", label: "8. Push Alerts", icon: <FaBroadcastTower />, channelKey: "push", color: "#e64980" },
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
          <CardBody className="p-4">
            <TabContent activeTab={activeTab}>
              {/* TAB 1: Channels & Vendor Selection */}
              <TabPane tabId="channels">
                <div className="mb-4">
                  <h6 className="fw-bold text-dark mb-1">Channel Activation &amp; Authorization</h6>
                  <p className="text-muted small mb-3">
                    Check the communication channels authorized for this client or reseller account.
                  </p>
                  <Row className="g-2 row-cols-2 row-cols-sm-3 row-cols-lg-4">
                    {AVAILABLE_CHANNELS.map((ch) => {
                      const isChecked = enabledChannels.includes(ch.key);
                      return (
                        <Col key={ch.key}>
                          <div
                            className={`comm-channel-tile h-100 ${isChecked ? "is-active" : ""}`}
                            style={{ minHeight: "68px" }}
                            onClick={() => handleChannelToggle(ch.key)}
                          >
                            <div className="d-flex align-items-center justify-content-between">
                              <span className="fw-bold d-flex align-items-center gap-1.5" style={{ color: ch.color, fontSize: "13px" }}>
                                <span style={{ fontSize: "14px" }}>{ch.icon}</span> {ch.label}
                              </span>
                              <input
                                type="checkbox"
                                className="form-check-input mt-0"
                                checked={isChecked}
                                onChange={() => handleChannelToggle(ch.key)}
                                style={{ width: 16, height: 16, cursor: "pointer" }}
                              />
                            </div>
                            <div className="text-muted text-truncate mt-1.5" style={{ fontSize: "11px", lineHeight: "1.25" }} title={ch.desc}>
                              {ch.desc}
                            </div>
                          </div>
                        </Col>
                      );
                    })}
                  </Row>
                </div>

                <div className="pt-3 border-top">
                  <div className="d-flex align-items-center justify-content-between mb-3 flex-wrap gap-2">
                    <div>
                      <h6 className="fw-bold text-dark mb-0">Enterprise CPaaS Provider &amp; Failover Routing Engine</h6>
                      <small className="text-muted">
                        Configure dynamic Primary upstream gateway, Secondary auto-failover, and routing policy per channel.
                      </small>
                    </div>
                    <Button
                      size="sm"
                      color="primary"
                      outline
                      className="d-flex align-items-center gap-1.5 fw-semibold shadow-none"
                      style={{ borderRadius: "8px", fontSize: "12px" }}
                      onClick={() => navigate("/authorized/settings/providers")}
                      title="Manage global Provider Master to add or register new telecom and CPaaS carrier gateways"
                    >
                      <FaServer size={12} /> Manage Provider Master
                    </Button>
                  </div>

                  <Row className="g-3">
                    {/* SMS ROUTING */}
                    <Col md={6}>
                      <Card className="border shadow-none h-100 bg-white">
                        <CardHeader className="py-2 px-3 bg-light border-bottom d-flex align-items-center justify-content-between">
                          <span className="fw-bold text-dark small d-flex align-items-center gap-1.5">
                            <FaPhoneAlt className="text-success" /> SMS Gateway Routing Policy
                          </span>
                          <Badge color="success" pill style={{ fontSize: "10px" }}>DLT TRAI</Badge>
                        </CardHeader>
                        <CardBody className="p-3">
                          <Row className="g-2">
                            <Col sm={6}>
                              <Label className="small fw-semibold text-secondary mb-1">Primary Vendor Service</Label>
                              <Input
                                type="select"
                                bsSize="sm"
                                value={formData.smsPrimaryVendor || ""}
                                onChange={(e) => {
                                  handleInputChange("smsPrimaryVendor", e.target.value);
                                  handleInputChange("smsVendor", e.target.value);
                                }}
                              >
                                {(providersByChannel.SMS || []).map((p) => (
                                  <option key={p.code} value={p.code}>
                                    {p.name}
                                  </option>
                                ))}
                                <option value="other">Other Telco API</option>
                              </Input>
                            </Col>
                            <Col sm={6}>
                              <Label className="small fw-semibold text-secondary mb-1">Secondary (Auto-Failover)</Label>
                              <Input
                                type="select"
                                bsSize="sm"
                                value={formData.smsSecondaryVendor || ""}
                                onChange={(e) => handleInputChange("smsSecondaryVendor", e.target.value)}
                              >
                                {(providersByChannel.SMS || []).map((p) => (
                                  <option key={p.code} value={p.code}>
                                    {p.name}
                                  </option>
                                ))}
                                <option value="">None (No Secondary)</option>
                              </Input>
                            </Col>
                            <Col sm={6}>
                              <Label className="small fw-semibold text-secondary mb-1">Backup (Contingency)</Label>
                              <Input
                                type="text"
                                bsSize="sm"
                                placeholder="Optional 3rd Provider"
                                value={formData.smsBackupVendor || ""}
                                onChange={(e) => handleInputChange("smsBackupVendor", e.target.value)}
                              />
                            </Col>
                            <Col sm={6}>
                              <Label className="small fw-semibold text-secondary mb-1">Failover Strategy</Label>
                              <Input
                                type="select"
                                bsSize="sm"
                                value={formData.smsDefaultRouting || "primary_failover"}
                                onChange={(e) => handleInputChange("smsDefaultRouting", e.target.value)}
                              >
                                <option value="primary_failover">Auto-Failover on Timeout/5xx</option>
                                <option value="primary_only">Strict Primary Only</option>
                                <option value="round_robin">Round-Robin Load Balancing</option>
                                <option value="priority_cost">Lowest Cost / Priority First</option>
                              </Input>
                            </Col>
                          </Row>
                        </CardBody>
                      </Card>
                    </Col>

                    {/* WHATSAPP ROUTING */}
                    <Col md={6}>
                      <Card className="border shadow-none h-100 bg-white">
                        <CardHeader className="py-2 px-3 bg-light border-bottom d-flex align-items-center justify-content-between">
                          <span className="fw-bold text-dark small d-flex align-items-center gap-1.5">
                            <FaComments className="text-success" /> WhatsApp Business Routing
                          </span>
                          <Badge color="success" pill style={{ fontSize: "10px" }}>Meta Graph API</Badge>
                        </CardHeader>
                        <CardBody className="p-3">
                          <Row className="g-2">
                            <Col sm={6}>
                              <Label className="small fw-semibold text-secondary mb-1">Primary Vendor Service</Label>
                              <Input
                                type="select"
                                bsSize="sm"
                                value={formData.whatsappPrimaryVendor || ""}
                                onChange={(e) => {
                                  handleInputChange("whatsappPrimaryVendor", e.target.value);
                                  handleInputChange("whatsappVendor", e.target.value);
                                }}
                              >
                                {(providersByChannel.WHATSAPP || []).map((p) => (
                                  <option key={p.code} value={p.code}>
                                    {p.name}
                                  </option>
                                ))}
                                <option value="other">Other WhatsApp Gateway</option>
                              </Input>
                            </Col>
                            <Col sm={6}>
                              <Label className="small fw-semibold text-secondary mb-1">Secondary (Failover)</Label>
                              <Input
                                type="select"
                                bsSize="sm"
                                value={formData.whatsappSecondaryVendor || ""}
                                onChange={(e) => handleInputChange("whatsappSecondaryVendor", e.target.value)}
                              >
                                {(providersByChannel.WHATSAPP || []).map((p) => (
                                  <option key={p.code} value={p.code}>
                                    {p.name}
                                  </option>
                                ))}
                                <option value="">None (No Secondary)</option>
                              </Input>
                            </Col>
                            <Col sm={6}>
                              <Label className="small fw-semibold text-secondary mb-1">Backup (Contingency)</Label>
                              <Input
                                type="text"
                                bsSize="sm"
                                placeholder="Optional 3rd Provider"
                                value={formData.whatsappBackupVendor || ""}
                                onChange={(e) => handleInputChange("whatsappBackupVendor", e.target.value)}
                              />
                            </Col>
                            <Col sm={6}>
                              <Label className="small fw-semibold text-secondary mb-1">Routing Strategy</Label>
                              <Input
                                type="select"
                                bsSize="sm"
                                value={formData.whatsappDefaultRouting || "primary_failover"}
                                onChange={(e) => handleInputChange("whatsappDefaultRouting", e.target.value)}
                              >
                                <option value="primary_failover">Auto-Failover on Rate Limit</option>
                                <option value="primary_only">Strict Primary Only</option>
                                <option value="round_robin">Round-Robin Multiple Numbers</option>
                              </Input>
                            </Col>
                          </Row>
                        </CardBody>
                      </Card>
                    </Col>

                    {/* RCS ROUTING */}
                    <Col md={4}>
                      <Card className="border shadow-none h-100 bg-white">
                        <CardHeader className="py-2 px-3 bg-light border-bottom d-flex align-items-center justify-content-between">
                          <span className="fw-bold text-dark small d-flex align-items-center gap-1.5">
                            <FaBroadcastTower className="text-primary" /> RCS Routing
                          </span>
                          <Badge color="primary" pill style={{ fontSize: "10px" }}>Google RBM</Badge>
                        </CardHeader>
                        <CardBody className="p-3">
                          <div className="mb-2">
                            <Label className="small fw-semibold text-secondary mb-1">Primary Vendor</Label>
                            <Input
                              type="select"
                              bsSize="sm"
                              value={formData.rcsPrimaryVendor || ""}
                              onChange={(e) => {
                                handleInputChange("rcsPrimaryVendor", e.target.value);
                                handleInputChange("rcsVendor", e.target.value);
                              }}
                            >
                              {(providersByChannel.RCS || []).map((p) => (
                                <option key={p.code} value={p.code}>
                                  {p.name}
                                </option>
                              ))}
                              <option value="other">Other Aggregator</option>
                            </Input>
                          </div>
                          <div className="mb-2">
                            <Label className="small fw-semibold text-secondary mb-1">Secondary Vendor</Label>
                            <Input
                              type="select"
                              bsSize="sm"
                              value={formData.rcsSecondaryVendor || ""}
                              onChange={(e) => handleInputChange("rcsSecondaryVendor", e.target.value)}
                            >
                              {(providersByChannel.RCS || []).map((p) => (
                                <option key={p.code} value={p.code}>
                                  {p.name}
                                </option>
                              ))}
                              <option value="">None</option>
                            </Input>
                          </div>
                          <div>
                            <Label className="small fw-semibold text-secondary mb-1">RCS Company Brand</Label>
                            <Input
                              type="text"
                              bsSize="sm"
                              placeholder="e.g. InSign Technologies"
                              value={formData.rcsVendorCompany || ""}
                              onChange={(e) => handleInputChange("rcsVendorCompany", e.target.value)}
                            />
                          </div>
                        </CardBody>
                      </Card>
                    </Col>

                    {/* VOICE ROUTING */}
                    <Col md={4}>
                      <Card className="border shadow-none h-100 bg-white">
                        <CardHeader className="py-2 px-3 bg-light border-bottom d-flex align-items-center justify-content-between">
                          <span className="fw-bold text-dark small d-flex align-items-center gap-1.5">
                            <FaPhoneAlt className="text-warning" /> Voice &amp; OBD Routing
                          </span>
                          <Badge color="warning" pill style={{ fontSize: "10px" }}>IVR Pulse</Badge>
                        </CardHeader>
                        <CardBody className="p-3">
                          <div className="mb-2">
                            <Label className="small fw-semibold text-secondary mb-1">Primary Voice Gateway</Label>
                            <Input
                              type="select"
                              bsSize="sm"
                              value={formData.voicePrimaryVendor || ""}
                              onChange={(e) => handleInputChange("voicePrimaryVendor", e.target.value)}
                            >
                              {(providersByChannel.VOICE || []).map((p) => (
                                <option key={p.code} value={p.code}>
                                  {p.name}
                                </option>
                              ))}
                              <option value="other">Other SIP Gateway</option>
                            </Input>
                          </div>
                          <div className="mb-2">
                            <Label className="small fw-semibold text-secondary mb-1">Secondary Voice Gateway</Label>
                            <Input
                              type="select"
                              bsSize="sm"
                              value={formData.voiceSecondaryVendor || ""}
                              onChange={(e) => handleInputChange("voiceSecondaryVendor", e.target.value)}
                            >
                              {(providersByChannel.VOICE || []).map((p) => (
                                <option key={p.code} value={p.code}>
                                  {p.name}
                                </option>
                              ))}
                              <option value="">None</option>
                            </Input>
                          </div>
                          <div>
                            <Label className="small fw-semibold text-secondary mb-1">Voice Routing Strategy</Label>
                            <Input
                              type="select"
                              bsSize="sm"
                              value={formData.voiceDefaultRouting || "primary_failover"}
                              onChange={(e) => handleInputChange("voiceDefaultRouting", e.target.value)}
                            >
                              <option value="primary_failover">Auto-Failover on Channel Busy</option>
                              <option value="primary_only">Strict Primary Only</option>
                            </Input>
                          </div>
                        </CardBody>
                      </Card>
                    </Col>

                    {/* EMAIL ROUTING */}
                    <Col md={4}>
                      <Card className="border shadow-none h-100 bg-white">
                        <CardHeader className="py-2 px-3 bg-light border-bottom d-flex align-items-center justify-content-between">
                          <span className="fw-bold text-dark small d-flex align-items-center gap-1.5">
                            <FaEnvelope className="text-info" /> Email Relay Routing
                          </span>
                          <Badge color="info" pill style={{ fontSize: "10px" }}>SMTP &amp; SES</Badge>
                        </CardHeader>
                        <CardBody className="p-3">
                          <div className="mb-2">
                            <Label className="small fw-semibold text-secondary mb-1">Primary Email Relay</Label>
                            <Input
                              type="select"
                              bsSize="sm"
                              value={formData.emailPrimaryVendor || ""}
                              onChange={(e) => handleInputChange("emailPrimaryVendor", e.target.value)}
                            >
                              {(providersByChannel.EMAIL || []).map((p) => (
                                <option key={p.code} value={p.code}>
                                  {p.name}
                                </option>
                              ))}
                            </Input>
                          </div>
                          <div className="mb-2">
                            <Label className="small fw-semibold text-secondary mb-1">Secondary Relay</Label>
                            <Input
                              type="select"
                              bsSize="sm"
                              value={formData.emailSecondaryVendor || ""}
                              onChange={(e) => handleInputChange("emailSecondaryVendor", e.target.value)}
                            >
                              {(providersByChannel.EMAIL || []).map((p) => (
                                <option key={p.code} value={p.code}>
                                  {p.name}
                                </option>
                              ))}
                              <option value="">None</option>
                            </Input>
                          </div>
                          <div>
                            <Label className="small fw-semibold text-secondary mb-1">Email Failover Strategy</Label>
                            <Input
                              type="select"
                              bsSize="sm"
                              value={formData.emailDefaultRouting || "primary_failover"}
                              onChange={(e) => handleInputChange("emailDefaultRouting", e.target.value)}
                            >
                              <option value="primary_failover">Auto-Failover on Bounce/Timeout</option>
                              <option value="primary_only">Strict Primary Only</option>
                            </Input>
                          </div>
                        </CardBody>
                      </Card>
                    </Col>
                  </Row>
                </div>
              </TabPane>

              {/* TAB 2: RCS Messaging */}
              <TabPane tabId="rcs">
                {/* ── TOP RCS FLEET TOOLBAR BANNER & DYNAMIC ACCOUNTS ── */}
                {renderChannelFleetToolbar("rcs", "RCS Messaging", FaBroadcastTower, "primary")}
                {renderChannelAccountCards("rcs", "RCS Messaging", FaBroadcastTower)}
                <div className="mb-4">
                  <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
                    <div>
                      <div className="d-flex align-items-center gap-2 mb-1">
                        <span className="badge bg-danger">Jio Google RBM</span>
                        <h6 className="fw-bold text-dark mb-0">Jio RCS Business Messaging Credentials</h6>
                      </div>
                      <p className="text-muted small mb-0">
                        Configured credentials for Jio RCS agent verification &amp; message delivery.
                      </p>
                    </div>
                    <div className="d-flex align-items-center gap-2">
                      {String(formData.rcsPrimaryVendor || "").toLowerCase() === "jio" ? (
                        <Badge color="success" pill className="px-2.5 py-1.5 fw-semibold d-flex align-items-center gap-1">
                          <FaCheckCircle size={11} /> Primary Provider
                        </Badge>
                      ) : (
                        <Button
                          color="light"
                          size="sm"
                          className="border fw-semibold py-1 px-2.5 d-flex align-items-center gap-1"
                          onClick={() => handleSetPrimary("rcs", "jio")}
                          title="Set Jio as primary provider for RCS"
                        >
                          <FaStar className="text-warning" size={11} /> Set as Primary
                        </Button>
                      )}
                      <Button
                        color="info"
                        outline
                        size="sm"
                        className="d-flex align-items-center gap-1.5 fw-semibold shadow-xs"
                        onClick={() => handleOpenProviderDetails("rcs", "jio")}
                        title="View Jio RCS gateway configuration and API details"
                      >
                        <FaEye size={12} /> View Details
                      </Button>
                    </div>
                  </div>
                  <Row className="g-3">
                    <Col md={6}>
                      <FormGroup className="mb-0">
                        <Label className="small fw-semibold text-secondary">RCS Agent ID</Label>
                        <Input
                          type="text"
                          placeholder="e.g. agent-102948-jio"
                          value={formData.jioRcsAgentId || ""}
                          onChange={(e) => handleInputChange("jioRcsAgentId", e.target.value)}
                        />
                      </FormGroup>
                    </Col>
                    <Col md={6}>
                      <FormGroup className="mb-0">
                        <div className="d-flex align-items-center justify-content-between mb-1">
                          <Label className="small fw-semibold text-secondary mb-0">RCS API Key</Label>
                          {secretsSet.jioRcsApiKey && (
                            <Badge color="success" pill style={{ fontSize: "10px" }}>✓ Saved in DB</Badge>
                          )}
                        </div>
                        <InputGroup>
                          <Input
                            type={showSecrets.jioRcsApiKey ? "text" : "password"}
                            placeholder="Enter Jio RCS API Key"
                            value={formData.jioRcsApiKey || ""}
                            onChange={(e) => handleInputChange("jioRcsApiKey", e.target.value)}
                          />
                          <Button
                            type="button"
                            color="light"
                            className="border"
                            onClick={() => toggleSecret("jioRcsApiKey")}
                          >
                            {showSecrets.jioRcsApiKey ? <FaEyeSlash /> : <FaEye />}
                          </Button>
                        </InputGroup>
                      </FormGroup>
                    </Col>
                  </Row>
                </div>

                <div className="pt-3 border-top">
                  <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
                    <div>
                      <div className="d-flex align-items-center gap-2 mb-1">
                        <span className="badge bg-primary">Route Mobile RCS</span>
                        <h6 className="fw-bold text-dark mb-0">Route Mobile Google RBM Gateway Credentials</h6>
                      </div>
                      <p className="text-muted small mb-0">
                        Alternative RCS carrier gateway credentials through Route Mobile carrier API.
                      </p>
                    </div>
                    <div className="d-flex align-items-center gap-2">
                      {String(formData.rcsPrimaryVendor || "").toLowerCase() === "routemobile" ? (
                        <Badge color="success" pill className="px-2.5 py-1.5 fw-semibold d-flex align-items-center gap-1">
                          <FaCheckCircle size={11} /> Primary Provider
                        </Badge>
                      ) : (
                        <Button
                          color="light"
                          size="sm"
                          className="border fw-semibold py-1 px-2.5 d-flex align-items-center gap-1"
                          onClick={() => handleSetPrimary("rcs", "routemobile")}
                          title="Set Route Mobile as primary provider for RCS"
                        >
                          <FaStar className="text-warning" size={11} /> Set as Primary
                        </Button>
                      )}
                      <Button
                        color="info"
                        outline
                        size="sm"
                        className="d-flex align-items-center gap-1.5 fw-semibold shadow-xs"
                        onClick={() => handleOpenProviderDetails("rcs", "routemobile")}
                        title="View Route Mobile RCS gateway configuration and API details"
                      >
                        <FaEye size={12} /> View Details
                      </Button>
                    </div>
                  </div>
                  <Row className="g-3">
                    <Col md={4}>
                      <FormGroup className="mb-0">
                        <Label className="small fw-semibold text-secondary">RCS User ID</Label>
                        <Input
                          type="text"
                          placeholder="e.g. rcs_user_01"
                          value={formData.rcsUserId || ""}
                          onChange={(e) => handleInputChange("rcsUserId", e.target.value)}
                        />
                      </FormGroup>
                    </Col>
                    <Col md={4}>
                      <FormGroup className="mb-0">
                        <div className="d-flex align-items-center justify-content-between mb-1">
                          <Label className="small fw-semibold text-secondary mb-0">RCS User Password</Label>
                          {secretsSet.rcsPassword && (
                            <Badge color="success" pill style={{ fontSize: "10px" }}>✓ Saved in DB</Badge>
                          )}
                        </div>
                        <InputGroup>
                          <Input
                            type={showSecrets.rcsPassword ? "text" : "password"}
                            placeholder="Enter password"
                            value={formData.rcsPassword || ""}
                            onChange={(e) => handleInputChange("rcsPassword", e.target.value)}
                          />
                          <Button
                            type="button"
                            color="light"
                            className="border"
                            onClick={() => toggleSecret("rcsPassword")}
                          >
                            {showSecrets.rcsPassword ? <FaEyeSlash /> : <FaEye />}
                          </Button>
                        </InputGroup>
                      </FormGroup>
                    </Col>
                    <Col md={4}>
                      <FormGroup className="mb-0">
                        <div className="d-flex align-items-center justify-content-between mb-1">
                          <Label className="small fw-semibold text-secondary mb-0">RCS Bearer API Token</Label>
                          {secretsSet.rcsApiToken && (
                            <Badge color="success" pill style={{ fontSize: "10px" }}>✓ Saved in DB</Badge>
                          )}
                        </div>
                        <InputGroup>
                          <Input
                            type={showSecrets.rcsApiToken ? "text" : "password"}
                            placeholder="Optional bearer token"
                            value={formData.rcsApiToken || ""}
                            onChange={(e) => handleInputChange("rcsApiToken", e.target.value)}
                          />
                          <Button
                            type="button"
                            color="light"
                            className="border"
                            onClick={() => toggleSecret("rcsApiToken")}
                          >
                            {showSecrets.rcsApiToken ? <FaEyeSlash /> : <FaEye />}
                          </Button>
                        </InputGroup>
                      </FormGroup>
                    </Col>
                  </Row>
                </div>
              </TabPane>

              {/* TAB 3: WhatsApp Business */}
              <TabPane tabId="whatsapp">
                {/* ── TOP WHATSAPP CONFIGURED ACCOUNTS LIST & FLEET TOOLBAR ── */}
                {renderChannelFleetToolbar("whatsapp", "WhatsApp", FaWhatsapp, "success")}
                {renderChannelAccountCards("whatsapp", "WhatsApp", FaWhatsapp)}

                <div className="mb-4 pt-2 border-top">
                  <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2 mt-2">
                    <div>
                      <div className="d-flex align-items-center gap-2 mb-1">
                        <span className="badge bg-success">Meta Cloud API</span>
                        <h6 className="fw-bold text-dark mb-0">Official WhatsApp Cloud API Credentials</h6>
                      </div>
                      <p className="text-muted small mb-0">
                        Configured via Meta Developers portal: Permanent System User Access Token, WABA ID, and Phone Number ID.
                      </p>
                    </div>
                    <div className="d-flex align-items-center gap-2">
                      {["meta", "meta_cloud"].includes(String(formData.whatsappPrimaryVendor || "").toLowerCase()) ? (
                        <Badge color="success" pill className="px-2.5 py-1.5 fw-semibold d-flex align-items-center gap-1">
                          <FaCheckCircle size={11} /> Primary Provider
                        </Badge>
                      ) : (
                        <Button
                          color="light"
                          size="sm"
                          className="border fw-semibold py-1 px-2.5 d-flex align-items-center gap-1"
                          onClick={() => handleSetPrimary("whatsapp", "meta")}
                          title="Set Meta Cloud as primary provider for WhatsApp"
                        >
                          <FaStar className="text-warning" size={11} /> Set as Primary
                        </Button>
                      )}
                      <Button
                        color="info"
                        outline
                        size="sm"
                        className="d-flex align-items-center gap-1.5 fw-semibold shadow-xs"
                        onClick={() => handleOpenProviderDetails("whatsapp", "meta")}
                        title="View Meta Cloud API gateway configuration and API details"
                      >
                        <FaEye size={12} /> View Details
                      </Button>
                    </div>
                  </div>
                  <Row className="g-3">
                    <Col md={12}>
                      <FormGroup className="mb-0">
                        <div className="d-flex align-items-center justify-content-between mb-1">
                          <Label className="small fw-semibold text-secondary mb-0">Meta Permanent Access Token</Label>
                          {secretsSet.metaToken && (
                            <Badge color="success" pill style={{ fontSize: "10px" }}>✓ Saved in DB</Badge>
                          )}
                        </div>
                        <InputGroup>
                          <Input
                            type={showSecrets.metaToken ? "text" : "password"}
                            placeholder="EAAG... (Permanent System User Token)"
                            value={formData.metaToken || ""}
                            onChange={(e) => handleInputChange("metaToken", e.target.value)}
                          />
                          <Button
                            type="button"
                            color="light"
                            className="border"
                            onClick={() => toggleSecret("metaToken")}
                          >
                            {showSecrets.metaToken ? <FaEyeSlash /> : <FaEye />}
                          </Button>
                          {formData.metaToken && (
                            <Button
                              type="button"
                              color="light"
                              className="border"
                              title="Copy Token"
                              onClick={() => copyToClipboard(formData.metaToken, "Meta Token")}
                            >
                              <FaCopy />
                            </Button>
                          )}
                        </InputGroup>
                      </FormGroup>
                    </Col>
                    <Col md={4}>
                      <FormGroup className="mb-0">
                        <Label className="small fw-semibold text-secondary">WhatsApp Business Account ID (WABA ID)</Label>
                        <Input
                          type="text"
                          placeholder="e.g. 109283746592819"
                          value={formData.wabaId || ""}
                          onChange={(e) => handleInputChange("wabaId", e.target.value)}
                        />
                      </FormGroup>
                    </Col>
                    <Col md={4}>
                      <FormGroup className="mb-0">
                        <Label className="small fw-semibold text-secondary">Phone Number ID</Label>
                        <Input
                          type="text"
                          placeholder="e.g. 293847192837461"
                          value={formData.phoneNumberId || ""}
                          onChange={(e) => handleInputChange("phoneNumberId", e.target.value)}
                        />
                      </FormGroup>
                    </Col>
                    <Col md={4}>
                      <FormGroup className="mb-0">
                        <Label className="small fw-semibold text-secondary">Brand Sender MSISDN</Label>
                        <Input
                          type="text"
                          placeholder="e.g. 919876543210"
                          value={formData.whatsappBrandMsisdn || ""}
                          onChange={(e) => handleInputChange("whatsappBrandMsisdn", e.target.value)}
                        />
                      </FormGroup>
                    </Col>
                  </Row>
                </div>

                {/* MULTI-WHATSAPP NUMBERS CONSOLE (wa req.pdf) */}
                <div className="pt-3 border-top mb-4">
                  <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
                    <div>
                      <div className="d-flex align-items-center gap-2">
                        <span className="badge bg-success">Meta WABA Multi-Number</span>
                        <h6 className="fw-bold text-dark mb-0">Meta Cloud Connected Phone Numbers</h6>
                      </div>
                      <p className="text-muted small mb-0 mt-0.5">
                        Manage multiple verified Meta Cloud Phone Number IDs (Route Mobile WBS numbers are managed via the accounts list above).
                      </p>
                    </div>
                    <Button
                      color="success"
                      size="sm"
                      className="d-flex align-items-center gap-1.5 fw-semibold shadow-xs"
                      onClick={() => handleOpenNumberModal(null)}
                    >
                      + Connect WhatsApp Number
                    </Button>
                  </div>

                  {whatsappNumbers.length === 0 ? (
                    <div className="p-4 border rounded-3 bg-light text-center">
                      <FaComments size={28} className="text-muted mb-2 opacity-50" />
                      <h6 className="fw-semibold text-dark mb-1">No Dedicated Numbers Registered Yet</h6>
                      <p className="text-muted small mb-2">
                        If using the global credentials above, this account uses the primary Phone Number ID ({formData.phoneNumberId || "not set"}).
                        Click below to connect dedicated multi-numbers.
                      </p>
                      <Button
                        color="success"
                        outline
                        size="sm"
                        className="fw-semibold"
                        onClick={() => handleOpenNumberModal(null)}
                      >
                        + Register First WhatsApp Number
                      </Button>
                    </div>
                  ) : (
                    <div className="table-responsive border rounded-3 bg-white">
                      <Table hover size="sm" className="align-middle mb-0">
                        <thead className="bg-light text-muted small text-uppercase">
                          <tr>
                            <th className="py-2.5 px-3">Phone Number &amp; Display Name</th>
                            <th className="py-2.5 px-3">Phone Number ID / WABA</th>
                            <th className="py-2.5 px-3">Quality Rating</th>
                            <th className="py-2.5 px-3">Messaging Tier</th>
                            <th className="py-2.5 px-3">Default Sender</th>
                            <th className="py-2.5 px-3 text-end">Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {whatsappNumbers.map((num, idx) => (
                            <tr key={idx}>
                              <td className="py-2.5 px-3">
                                <div className="fw-bold text-dark">{num.phoneNumber || "—"}</div>
                                <small className="text-muted">{num.displayName || "Unverified Name"}</small>
                              </td>
                              <td className="py-2.5 px-3">
                                <div className="font-monospace small text-dark">{num.phoneNumberId || "—"}</div>
                                <small className="text-muted font-monospace">WABA: {num.wabaId || "—"}</small>
                              </td>
                              <td className="py-2.5 px-3">
                                <Badge
                                  color={
                                    num.qualityRating === "GREEN"
                                      ? "success"
                                      : num.qualityRating === "YELLOW"
                                      ? "warning"
                                      : "danger"
                                  }
                                  pill
                                  className="px-2"
                                >
                                  {num.qualityRating === "GREEN" ? "High Quality (Green)" : num.qualityRating || "GREEN"}
                                </Badge>
                              </td>
                              <td className="py-2.5 px-3">
                                <Badge color="primary" pill className="px-2">
                                  {num.messagingLimitTier || "TIER_1K"}
                                </Badge>
                              </td>
                              <td className="py-2.5 px-3">
                                {num.isDefault ? (
                                  <Badge color="success" className="px-2 py-1">
                                    ✓ DEFAULT SENDER
                                  </Badge>
                                ) : (
                                  <Button
                                    color="light"
                                    size="sm"
                                    className="py-0 px-2 small border text-muted"
                                    onClick={() => handleSetDefaultNumber(idx)}
                                  >
                                    Set Default
                                  </Button>
                                )}
                              </td>
                              <td className="py-2.5 px-3 text-end">
                                <Button
                                  color="light"
                                  size="sm"
                                  className="py-0.5 px-2 border me-1 text-primary"
                                  onClick={() => handleOpenNumberModal(idx)}
                                >
                                  Edit
                                </Button>
                                <Button
                                  color="light"
                                  size="sm"
                                  className="py-0.5 px-2 border text-danger"
                                  onClick={() => handleDeleteNumber(idx)}
                                >
                                  Delete
                                </Button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </Table>
                    </div>
                  )}
                </div>

                <div className="comm-provider-card is-routemobile mt-3">
                  {(() => {
                    const isRmlConnected = Boolean(
                      formData.routemobileJwtAuth ||
                      formData.wbsJwtAuth ||
                      secretsSet.wbsJwtAuth ||
                      secretsSet.routemobileJwtAuth ||
                      getProviderAccounts(rawConfig?.whatsappConfig?.routemobile)[0]?.status === "ACTIVE"
                    );

                    return (
                      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
                        <div>
                          <div className="d-flex align-items-center gap-2">
                            <span className="badge bg-primary">Route Mobile WBS</span>
                            <h6 className="fw-bold text-dark mb-0">WhatsApp Business Solution (Route Mobile WBS)</h6>
                          </div>
                          <p className="text-muted small mb-0 mt-0.5">
                            Route Mobile enterprise carrier WBS gateway with auto-generated template synchronization.
                          </p>
                        </div>

                        <div className="d-flex flex-wrap align-items-center gap-2">
                          {/* Set Primary Button */}
                          {["routemobile", "routemobile_wa", "wbs"].includes(String(formData.whatsappPrimaryVendor || "").toLowerCase()) ? (
                            <Badge color="success" pill className="px-2.5 py-1.5 fw-semibold d-flex align-items-center gap-1">
                              <FaCheckCircle size={11} /> Primary Provider
                            </Badge>
                          ) : (
                            <Button
                              color="light"
                              size="sm"
                              className="border fw-semibold py-1 px-2.5 d-flex align-items-center gap-1"
                              onClick={() => handleSetPrimary("whatsapp", "routemobile")}
                              title="Set Route Mobile as primary provider for WhatsApp"
                            >
                              <FaStar className="text-warning" size={11} /> Set as Primary
                            </Button>
                          )}

                          {/* Connect / Update & Reconnect Button */}
                          {isRmlConnected && (
                            <Badge color="success" pill className="px-2.5 py-1.5 fw-semibold d-flex align-items-center gap-1">
                              <FaCheckCircle size={11} /> Connected
                            </Badge>
                          )}
                          <Button
                            color="success"
                            size="sm"
                            className="d-flex align-items-center gap-1.5 fw-semibold shadow-xs text-white"
                            onClick={() => handleOpenAccountModal("whatsapp", null, "ROUTEMOBILE")}
                            title="Add another Route Mobile WBS account for a different phone number / WABA"
                          >
                            <FaPlus size={11} /> Add Another Route Mobile Account
                          </Button>
                          <Button
                            color={isRmlConnected ? "outline-primary" : "primary"}
                            size="sm"
                            className="d-flex align-items-center gap-1.5 fw-semibold shadow-xs"
                            onClick={() => handleConnectProvider("whatsapp", "routemobile")}
                            disabled={connectingProvider}
                            title={
                              isRmlConnected
                                ? "Update credentials, re-authenticate token, and save changes"
                                : "Authenticate credentials and connect Route Mobile WBS"
                            }
                          >
                            {connectingProvider ? (
                              <>
                                <Spinner size="sm" className="me-1" /> {isRmlConnected ? "Updating..." : "Connecting..."}
                              </>
                            ) : (
                              <>
                                <FaPlug size={12} /> {isRmlConnected ? "Update & Reconnect" : "Connect"}
                              </>
                            )}
                          </Button>

                          {/* View Details Modal Button */}
                          <Button
                            color="info"
                            outline
                            size="sm"
                            className="d-flex align-items-center gap-1.5 fw-semibold shadow-xs"
                            onClick={() => handleOpenProviderDetails("whatsapp", "routemobile")}
                            title="View Route Mobile account details, user data and gateway configuration"
                          >
                            <FaEye size={12} /> View Details
                          </Button>
                        </div>
                      </div>
                    );
                  })()}

                  <Row className="g-3">
                    <Col md={4}>
                      <FormGroup className="mb-0">
                        <Label className="small fw-semibold text-secondary">Route Mobile / WBS User ID</Label>
                        <Input
                          type="text"
                          placeholder="e.g. digiglitzwbs"
                          value={formData.wbsUserId || formData.routemobileUsername || ""}
                          onChange={(e) => {
                            handleInputChange("wbsUserId", e.target.value);
                            handleInputChange("routemobileUsername", e.target.value);
                          }}
                        />
                      </FormGroup>
                    </Col>
                    <Col md={4}>
                      <FormGroup className="mb-0">
                        <div className="d-flex align-items-center justify-content-between mb-1">
                          <Label className="small fw-semibold text-secondary mb-0">Route Mobile Password</Label>
                          {(secretsSet.wbsPassword || secretsSet.routemobilePassword) && (
                            <Badge color="success" pill style={{ fontSize: "10px" }}>✓ Saved in DB</Badge>
                          )}
                        </div>
                        <InputGroup>
                          <Input
                            type={showSecrets.wbsPassword ? "text" : "password"}
                            placeholder="Enter password"
                            value={formData.wbsPassword || formData.routemobilePassword || ""}
                            onChange={(e) => {
                              handleInputChange("wbsPassword", e.target.value);
                              handleInputChange("routemobilePassword", e.target.value);
                            }}
                          />
                          <Button
                            type="button"
                            color="light"
                            className="border"
                            onClick={() => toggleSecret("wbsPassword")}
                          >
                            {showSecrets.wbsPassword ? <FaEyeSlash /> : <FaEye />}
                          </Button>
                        </InputGroup>
                      </FormGroup>
                    </Col>
                    <Col md={4}>
                      <FormGroup className="mb-0">
                        <Label className="small fw-semibold text-secondary">Sender MSISDN / Mobile</Label>
                        <Input
                          type="text"
                          placeholder="e.g. 9977679866"
                          value={formData.whatsappBrandMsisdn || ""}
                          onChange={(e) => handleInputChange("whatsappBrandMsisdn", e.target.value)}
                        />
                      </FormGroup>
                    </Col>
                    <Col md={12}>
                      <FormGroup className="mb-0">
                        <div className="d-flex align-items-center justify-content-between mb-1 flex-wrap gap-2">
                          <Label className="small fw-semibold text-secondary mb-0">
                            Route Mobile JWTAUTH Token (Optional — Auto-generated Bearer API Token)
                          </Label>
                          {formData.wbsJwtAuth || formData.routemobileJwtAuth || secretsSet.wbsJwtAuth || secretsSet.routemobileJwtAuth ? (
                            <Badge color="success" pill style={{ fontSize: "10px" }}>✓ Authenticated &amp; Stored in DB</Badge>
                          ) : (
                            <Badge color="light" className="text-primary border border-primary border-opacity-25" pill style={{ fontSize: "10px" }}>
                              Optional · Auto-generated on Connect / Save
                            </Badge>
                          )}
                        </div>
                        <InputGroup>
                          <Input
                            type={showSecrets.wbsJwtAuth ? "text" : "password"}
                            placeholder="Optional — leave blank to auto-generate & save via User ID + Password"
                            value={formData.wbsJwtAuth || formData.routemobileJwtAuth || ""}
                            onChange={(e) => {
                              handleInputChange("wbsJwtAuth", e.target.value);
                              handleInputChange("routemobileJwtAuth", e.target.value);
                            }}
                          />
                          <Button
                            type="button"
                            color="light"
                            className="border"
                            onClick={() => toggleSecret("wbsJwtAuth")}
                          >
                            {showSecrets.wbsJwtAuth ? <FaEyeSlash /> : <FaEye />}
                          </Button>
                          {(formData.wbsJwtAuth || formData.routemobileJwtAuth) && (
                            <Button
                              type="button"
                              color="light"
                              className="border"
                              title="Copy Token"
                              onClick={() => copyToClipboard(formData.wbsJwtAuth || formData.routemobileJwtAuth, "JWTAUTH Token")}
                            >
                              <FaCopy />
                            </Button>
                          )}
                        </InputGroup>
                        <small className="text-muted d-block mt-1">
                          Optional if <strong>Route Mobile / WBS User ID</strong>, <strong>Password</strong> &amp; <strong>Sender MSISDN</strong> are provided — automatically generated &amp; updated in the database via <code>/auth/v1/login/</code> on Connect or Save.
                        </small>
                      </FormGroup>
                    </Col>
                  </Row>
                </div>

                {/* ── ADDITIONAL DYNAMIC WHATSAPP PROVIDERS ── */}
                <div className="pt-4 border-top mt-4">
                  <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
                    <div className="d-flex align-items-center gap-2">
                      <span className="badge bg-dark text-white">Dynamic Providers</span>
                      <h6 className="fw-bold text-dark mb-0">Additional WhatsApp Gateways (Gupshup, Twilio, Infobip, Jio, etc.)</h6>
                      {customWhatsappProviders.length > 0 && (
                        <Badge color="info" pill className="px-2 py-0.5">
                          {customWhatsappProviders.length} Configured
                        </Badge>
                      )}
                    </div>
                    <Button
                      color="success"
                      size="sm"
                      className="d-flex align-items-center gap-1.5 fw-bold shadow-xs px-3 text-white"
                      onClick={() => handleOpenCustomWaModal()}
                      title="Add any other WhatsApp BSP or custom API gateway"
                    >
                      <FaPlus size={11} /> Add WhatsApp Provider
                    </Button>
                  </div>

                  {customWhatsappProviders.length === 0 ? (
                    <div className="p-3.5 bg-white rounded-3 border text-center text-muted shadow-xs">
                      <div className="d-flex align-items-center justify-content-center gap-2 mb-1.5">
                        <FaWhatsapp size={22} className="text-success" />
                        <span className="fw-bold text-dark">Need another WhatsApp provider?</span>
                      </div>
                      <p className="small mb-2 text-muted" style={{ maxWidth: "560px", margin: "0 auto" }}>
                        Easily attach enterprise WhatsApp BSPs such as <strong>Route Mobile, Gupshup, WATI, Interakt</strong>, or your own proprietary HTTP WhatsApp API.
                      </p>
                      <Button
                        color="light"
                        size="sm"
                        className="border fw-semibold px-3 shadow-xs"
                        onClick={() => handleOpenCustomWaModal()}
                      >
                        <FaPlus className="text-success me-1" size={11} /> Connect New Provider
                      </Button>
                    </div>
                  ) : (
                    <div className="d-flex flex-column gap-3">
                      {customWhatsappProviders.map((cp, cIdx) => {
                        const isPrimary = String(formData.whatsappPrimaryVendor || "").toLowerCase() === cp.providerCode.toLowerCase() || cp.isPrimary;
                        const presetInfo = (providersByChannel.WHATSAPP || []).find(
                          (p) => p.code.toLowerCase() === (cp.providerCode || "").toLowerCase() || (p.originalCode && p.originalCode.toLowerCase() === (cp.providerCode || "").toLowerCase())
                        ) || {};
                        const isConnected = Boolean(
                          cp.status === "ACTIVE" &&
                          (cp.apiKey || secretsSet[`wa_${cp.providerCode}_key`] || cp.jwtAuth || secretsSet[`wa_${cp.providerCode}_jwt`])
                        );

                        return (
                          <div key={cIdx} className="bg-white p-3.5 rounded-3 border shadow-xs">
                            <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3 pb-2.5 border-bottom">
                              <div className="d-flex align-items-center gap-2">
                                <span className="badge bg-primary text-uppercase font-monospace px-2.5 py-1">
                                  {cp.providerCode}
                                </span>
                                <h6 className="fw-bold text-dark mb-0">{cp.providerName}</h6>
                                <Badge color={isConnected ? "success" : "secondary"} pill className="px-2 py-0.5" style={{ fontSize: "10px" }}>
                                  {isConnected ? "✓ ACTIVE & VERIFIED" : cp.status || "CONFIGURED"}
                                </Badge>
                                {cp.preset && cp.preset !== "custom" && (
                                  <Badge color="light" className="text-secondary border px-2 py-0.5" style={{ fontSize: "10px" }}>
                                    Preset: {cp.preset}
                                  </Badge>
                                )}
                              </div>

                              <div className="d-flex flex-wrap align-items-center gap-2">
                                {/* Set Primary Button */}
                                {isPrimary ? (
                                  <Badge color="success" pill className="px-2.5 py-1.5 fw-semibold d-flex align-items-center gap-1">
                                    <FaCheckCircle size={11} /> Primary Provider
                                  </Badge>
                                ) : (
                                  <Button
                                    color="light"
                                    size="sm"
                                    className="border fw-semibold py-1 px-2.5 d-flex align-items-center gap-1"
                                    onClick={() => handleSetPrimaryCustomWa(cIdx)}
                                    title={`Set ${cp.providerName} as primary provider for WhatsApp`}
                                  >
                                    <FaStar className="text-warning" size={11} /> Set as Primary
                                  </Button>
                                )}

                                {/* Connect Button */}
                                {isConnected ? (
                                  <Button
                                    color="success"
                                    size="sm"
                                    className="d-flex align-items-center gap-1.5 fw-semibold"
                                    disabled
                                    title={`${cp.providerName} is verified and connected in database`}
                                  >
                                    <FaCheckCircle size={12} /> Connected
                                  </Button>
                                ) : (
                                  <Button
                                    color="primary"
                                    size="sm"
                                    className="d-flex align-items-center gap-1.5 fw-semibold shadow-xs"
                                    onClick={() => handleConnectCustomWa(cIdx)}
                                    disabled={connectingProvider}
                                    title={`Authenticate credentials and connect ${cp.providerName}`}
                                  >
                                    {connectingProvider ? (
                                      <>
                                        <Spinner size="sm" className="me-1" /> Connecting...
                                      </>
                                    ) : (
                                      <>
                                        <FaPlug size={12} /> Connect
                                      </>
                                    )}
                                  </Button>
                                )}

                                {/* View Details Modal Button */}
                                <Button
                                  color="info"
                                  outline
                                  size="sm"
                                  className="d-flex align-items-center gap-1.5 fw-semibold shadow-xs"
                                  onClick={() =>
                                    handleOpenProviderDetails("whatsapp", cp.providerCode, {
                                      providerName: cp.providerName,
                                      baseUrl: cp.baseUrl,
                                      status: cp.status || "ACTIVE",
                                      isPrimary,
                                      credentials: {
                                        username: cp.username,
                                        senderMsisdn: cp.senderMsisdn,
                                        wabaId: cp.wabaId,
                                        baseUrl: cp.baseUrl,
                                      },
                                    })
                                  }
                                  title={`View ${cp.providerName} account details, Webhook URL, and gateway endpoints`}
                                >
                                  <FaEye size={12} /> View Details
                                </Button>

                                {/* Edit Button */}
                                <Button
                                  color="light"
                                  size="sm"
                                  className="border py-1 px-2.5 d-flex align-items-center gap-1 text-primary fw-semibold"
                                  onClick={() => handleOpenCustomWaModal(cIdx)}
                                  title="Edit Provider Settings"
                                >
                                  <FaEdit size={11} /> Edit
                                </Button>

                                {/* Delete Button */}
                                <Button
                                  color="light"
                                  size="sm"
                                  className="border py-1 px-2 text-danger"
                                  onClick={() => handleDeleteCustomWaProvider(cIdx)}
                                  title="Remove Provider"
                                >
                                  <FaTrash size={11} />
                                </Button>
                              </div>
                            </div>

                            <Row className="g-3">
                              <Col md={4}>
                                <FormGroup className="mb-0">
                                  <Label className="small fw-semibold text-secondary">
                                    {presetInfo?.usernameLabel || "User ID / App Name / Account SID"}
                                  </Label>
                                  <Input
                                    type="text"
                                    placeholder="e.g. BeyondSendApp / ACxxxxxxxx"
                                    value={cp.username || ""}
                                    onChange={(e) => {
                                      const updated = [...customWhatsappProviders];
                                      updated[cIdx] = { ...updated[cIdx], username: e.target.value };
                                      setCustomWhatsappProviders(updated);
                                    }}
                                  />
                                </FormGroup>
                              </Col>
                              <Col md={4}>
                                <FormGroup className="mb-0">
                                  <div className="d-flex align-items-center justify-content-between mb-1">
                                    <Label className="small fw-semibold text-secondary mb-0">
                                      {presetInfo?.keyLabel || "Password / Secret Key / API Key"}
                                    </Label>
                                    {(cp.apiKey || secretsSet[`wa_${cp.providerCode}_key`]) && (
                                      <Badge color="success" pill style={{ fontSize: "10px" }}>✓ Saved in DB</Badge>
                                    )}
                                  </div>
                                  <InputGroup>
                                    <Input
                                      type={showSecrets[`custom_wa_${cIdx}`] ? "text" : "password"}
                                      placeholder="Enter secret / API key"
                                      value={cp.apiKey || ""}
                                      onChange={(e) => {
                                        const updated = [...customWhatsappProviders];
                                        updated[cIdx] = { ...updated[cIdx], apiKey: e.target.value };
                                        setCustomWhatsappProviders(updated);
                                      }}
                                    />
                                    <Button
                                      type="button"
                                      color="light"
                                      className="border"
                                      onClick={() => toggleSecret(`custom_wa_${cIdx}`)}
                                    >
                                      {showSecrets[`custom_wa_${cIdx}`] ? <FaEyeSlash /> : <FaEye />}
                                    </Button>
                                  </InputGroup>
                                </FormGroup>
                              </Col>
                              <Col md={4}>
                                <FormGroup className="mb-0">
                                  <Label className="small fw-semibold text-secondary">Sender MSISDN / Mobile</Label>
                                  <Input
                                    type="text"
                                    placeholder="e.g. 919876543210"
                                    value={cp.senderMsisdn || ""}
                                    onChange={(e) => {
                                      const updated = [...customWhatsappProviders];
                                      updated[cIdx] = { ...updated[cIdx], senderMsisdn: e.target.value };
                                      setCustomWhatsappProviders(updated);
                                    }}
                                  />
                                </FormGroup>
                              </Col>

                              <Col md={4}>
                                <FormGroup className="mb-0">
                                  <Label className="small fw-semibold text-secondary">Base API URL</Label>
                                  <Input
                                    type="text"
                                    placeholder="e.g. https://api.gupshup.io/sm/api/v1"
                                    value={cp.baseUrl || ""}
                                    onChange={(e) => {
                                      const updated = [...customWhatsappProviders];
                                      updated[cIdx] = { ...updated[cIdx], baseUrl: e.target.value };
                                      setCustomWhatsappProviders(updated);
                                    }}
                                  />
                                </FormGroup>
                              </Col>
                              <Col md={8}>
                                <FormGroup className="mb-0">
                                  <div className="d-flex align-items-center justify-content-between mb-1">
                                    <Label className="small fw-semibold text-secondary mb-0">
                                      Bearer API Token / JWTAUTH Token / Authorization Header
                                    </Label>
                                    {(cp.jwtAuth || secretsSet[`wa_${cp.providerCode}_jwt`]) && (
                                      <Badge color="success" pill style={{ fontSize: "10px" }}>✓ Authenticated &amp; Stored</Badge>
                                    )}
                                  </div>
                                  <InputGroup>
                                    <Input
                                      type={showSecrets[`custom_wa_jwt_${cIdx}`] ? "text" : "password"}
                                      placeholder="eyJ0eXAi... or Bearer Token (Optional)"
                                      value={cp.jwtAuth || ""}
                                      onChange={(e) => {
                                        const updated = [...customWhatsappProviders];
                                        updated[cIdx] = { ...updated[cIdx], jwtAuth: e.target.value };
                                        setCustomWhatsappProviders(updated);
                                      }}
                                    />
                                    <Button
                                      type="button"
                                      color="light"
                                      className="border"
                                      onClick={() => toggleSecret(`custom_wa_jwt_${cIdx}`)}
                                    >
                                      {showSecrets[`custom_wa_jwt_${cIdx}`] ? <FaEyeSlash /> : <FaEye />}
                                    </Button>
                                    {cp.jwtAuth && (
                                      <Button
                                        type="button"
                                        color="light"
                                        className="border"
                                        title="Copy Token"
                                        onClick={() => copyToClipboard(cp.jwtAuth, `${cp.providerName} Token`)}
                                      >
                                        <FaCopy />
                                      </Button>
                                    )}
                                  </InputGroup>
                                </FormGroup>
                              </Col>

                              <Col xs={12}>
                                <div className="d-flex align-items-center justify-content-between p-2 rounded bg-light border small text-muted">
                                  <div className="d-flex align-items-center gap-1.5 text-truncate">
                                    <FaGlobe className="text-primary flex-shrink-0" size={13} />
                                    <span className="fw-semibold text-dark">Inbound &amp; DLR Webhook Callback URL:</span>
                                    <code className="text-secondary font-monospace" style={{ fontSize: "11px" }}>
                                      {`${window.location.origin}/api/v0/webhooks/whatsapp/${cp.providerCode}`}
                                    </code>
                                  </div>
                                  <Button
                                    size="sm"
                                    color="light"
                                    className="py-0 px-2 border small fw-semibold flex-shrink-0"
                                    onClick={() => copyToClipboard(`${window.location.origin}/api/v0/webhooks/whatsapp/${cp.providerCode}`, "Webhook URL")}
                                  >
                                    <FaCopy size={11} className="me-1" /> Copy URL
                                  </Button>
                                </div>
                              </Col>
                            </Row>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </TabPane>

              {/* TAB 4: SMS & DLT Gateway */}
              <TabPane tabId="sms">
                {/* ── TOP SMS FLEET TOOLBAR BANNER & DYNAMIC ACCOUNTS ── */}
                {renderChannelFleetToolbar("sms", "SMS & DLT Gateway", FaPhoneAlt, "info")}
                {renderChannelAccountCards("sms", "SMS & DLT Gateway", FaPhoneAlt)}
                <div className="mb-4">
                  <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
                    <div>
                      <div className="d-flex align-items-center gap-2 mb-1">
                        <span className="badge bg-success">Mobiglitz DLT</span>
                        <h6 className="fw-bold text-dark mb-0">Mobiglitz SMS Gateway Credentials</h6>
                      </div>
                      <p className="text-muted small mb-0">
                        TRAI DLT compliant enterprise SMS route credentials and route keys.
                      </p>
                    </div>
                    <div className="d-flex align-items-center gap-2">
                      {String(formData.smsPrimaryVendor || "").toLowerCase() === "mobiglitz" ? (
                        <Badge color="success" pill className="px-2.5 py-1.5 fw-semibold d-flex align-items-center gap-1">
                          <FaCheckCircle size={11} /> Primary Provider
                        </Badge>
                      ) : (
                        <Button
                          color="light"
                          size="sm"
                          className="border fw-semibold py-1 px-2.5 d-flex align-items-center gap-1"
                          onClick={() => handleSetPrimary("sms", "mobiglitz")}
                          title="Set Mobiglitz as primary provider for SMS"
                        >
                          <FaStar className="text-warning" size={11} /> Set as Primary
                        </Button>
                      )}
                      <Button
                        color="info"
                        outline
                        size="sm"
                        className="d-flex align-items-center gap-1.5 fw-semibold shadow-xs"
                        onClick={() => handleOpenProviderDetails("sms", "mobiglitz")}
                        title="View Mobiglitz SMS gateway configuration and API details"
                      >
                        <FaEye size={12} /> View Details
                      </Button>
                    </div>
                  </div>
                  <Row className="g-3">
                    <Col md={4}>
                      <FormGroup className="mb-0">
                        <Label className="small fw-semibold text-secondary">Mobiglitz Username</Label>
                        <Input
                          type="text"
                          placeholder="e.g. mglitz_client_user"
                          value={formData.mobiglitzSmsUsername || ""}
                          onChange={(e) => handleInputChange("mobiglitzSmsUsername", e.target.value)}
                        />
                      </FormGroup>
                    </Col>
                    <Col md={4}>
                      <FormGroup className="mb-0">
                        <div className="d-flex align-items-center justify-content-between mb-1">
                          <Label className="small fw-semibold text-secondary mb-0">Mobiglitz Password</Label>
                          {secretsSet.mobiglitzSmsPassword && (
                            <Badge color="success" pill style={{ fontSize: "10px" }}>✓ Saved in DB</Badge>
                          )}
                        </div>
                        <InputGroup>
                          <Input
                            type={showSecrets.mobiglitzSmsPassword ? "text" : "password"}
                            placeholder="Enter password"
                            value={formData.mobiglitzSmsPassword || ""}
                            onChange={(e) => handleInputChange("mobiglitzSmsPassword", e.target.value)}
                          />
                          <Button
                            type="button"
                            color="light"
                            className="border"
                            onClick={() => toggleSecret("mobiglitzSmsPassword")}
                          >
                            {showSecrets.mobiglitzSmsPassword ? <FaEyeSlash /> : <FaEye />}
                          </Button>
                        </InputGroup>
                      </FormGroup>
                    </Col>
                    <Col md={4}>
                      <FormGroup className="mb-0">
                        <Label className="small fw-semibold text-secondary">DLT Principal Entity ID (PE ID)</Label>
                        <Input
                          type="text"
                          placeholder="e.g. 1701159876543210"
                          value={formData.smsDltEntityId || ""}
                          onChange={(e) => handleInputChange("smsDltEntityId", e.target.value)}
                        />
                      </FormGroup>
                    </Col>
                  </Row>

                  <h6 className="fw-bold text-dark small text-uppercase mt-3 pt-3 border-top mb-2">
                    Mobiglitz Category Route API Keys
                  </h6>
                  <Row className="g-3">
                    <Col md={4}>
                      <FormGroup className="mb-0">
                        <Label className="small fw-semibold text-secondary">OTP 24x7 Route API Key</Label>
                        <Input
                          type="text"
                          placeholder="Route API key for OTP"
                          value={formData.mglitzSmsOtpRouteKey || ""}
                          onChange={(e) => handleInputChange("mglitzSmsOtpRouteKey", e.target.value)}
                        />
                      </FormGroup>
                    </Col>
                    <Col md={4}>
                      <FormGroup className="mb-0">
                        <Label className="small fw-semibold text-secondary">Transactional Route API Key</Label>
                        <Input
                          type="text"
                          placeholder="Route API key"
                          value={formData.mglitzSmsTransactionalRouteKey || ""}
                          onChange={(e) => handleInputChange("mglitzSmsTransactionalRouteKey", e.target.value)}
                        />
                      </FormGroup>
                    </Col>
                    <Col md={4}>
                      <FormGroup className="mb-0">
                        <Label className="small fw-semibold text-secondary">Promotional Route API Key</Label>
                        <Input
                          type="text"
                          placeholder="Route API key"
                          value={formData.mglitzSmsPromotionalRouteKey || ""}
                          onChange={(e) => handleInputChange("mglitzSmsPromotionalRouteKey", e.target.value)}
                        />
                      </FormGroup>
                    </Col>
                    <Col md={6}>
                      <FormGroup className="mb-0">
                        <Label className="small fw-semibold text-secondary">Service Implicit Route API Key</Label>
                        <Input
                          type="text"
                          placeholder="Route API key"
                          value={formData.mglitzSmsImplicitRouteKey || ""}
                          onChange={(e) => handleInputChange("mglitzSmsImplicitRouteKey", e.target.value)}
                        />
                      </FormGroup>
                    </Col>
                    <Col md={6}>
                      <FormGroup className="mb-0">
                        <Label className="small fw-semibold text-secondary">Service Explicit Route API Key</Label>
                        <Input
                          type="text"
                          placeholder="Route API key"
                          value={formData.mglitzSmsExplicitRouteKey || ""}
                          onChange={(e) => handleInputChange("mglitzSmsExplicitRouteKey", e.target.value)}
                        />
                      </FormGroup>
                    </Col>
                  </Row>
                </div>

                <div className="pt-3 border-top">
                  <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
                    <div>
                      <div className="d-flex align-items-center gap-2 mb-1">
                        <span className="badge bg-danger">Airtel IQ</span>
                        <h6 className="fw-bold text-dark mb-0">Airtel SMS Gateway Credentials</h6>
                      </div>
                      <p className="text-muted small mb-0">
                        Direct Airtel carrier gateway credentials.
                      </p>
                    </div>
                    <div className="d-flex align-items-center gap-2">
                      {String(formData.smsPrimaryVendor || "").toLowerCase() === "airtel" ? (
                        <Badge color="success" pill className="px-2.5 py-1.5 fw-semibold d-flex align-items-center gap-1">
                          <FaCheckCircle size={11} /> Primary Provider
                        </Badge>
                      ) : (
                        <Button
                          color="light"
                          size="sm"
                          className="border fw-semibold py-1 px-2.5 d-flex align-items-center gap-1"
                          onClick={() => handleSetPrimary("sms", "airtel")}
                          title="Set Airtel as primary provider for SMS"
                        >
                          <FaStar className="text-warning" size={11} /> Set as Primary
                        </Button>
                      )}
                      <Button
                        color="info"
                        outline
                        size="sm"
                        className="d-flex align-items-center gap-1.5 fw-semibold shadow-xs"
                        onClick={() => handleOpenProviderDetails("sms", "airtel")}
                        title="View Airtel SMS gateway configuration and API details"
                      >
                        <FaEye size={12} /> View Details
                      </Button>
                    </div>
                  </div>
                  <Row className="g-3">
                    <Col md={4}>
                      <FormGroup className="mb-0">
                        <Label className="small fw-semibold text-secondary">Airtel Customer ID</Label>
                        <Input
                          type="text"
                          placeholder="e.g. AIRTEL_CUST_1234"
                          value={formData.airtelSmsCustomerId || ""}
                          onChange={(e) => handleInputChange("airtelSmsCustomerId", e.target.value)}
                        />
                      </FormGroup>
                    </Col>
                    <Col md={4}>
                      <FormGroup className="mb-0">
                        <Label className="small fw-semibold text-secondary">Airtel SMS Session Cookie</Label>
                        <InputGroup>
                          <Input
                            type={showSecrets.airtelSmsCookie ? "text" : "password"}
                            placeholder="Cookie value"
                            value={formData.airtelSmsCookie || ""}
                            onChange={(e) => handleInputChange("airtelSmsCookie", e.target.value)}
                          />
                          <Button
                            type="button"
                            color="light"
                            className="border"
                            onClick={() => toggleSecret("airtelSmsCookie")}
                          >
                            {showSecrets.airtelSmsCookie ? <FaEyeSlash /> : <FaEye />}
                          </Button>
                        </InputGroup>
                      </FormGroup>
                    </Col>
                    <Col md={4}>
                      <FormGroup className="mb-0">
                        <Label className="small fw-semibold text-secondary">Airtel SMS Auth Code</Label>
                        <InputGroup>
                          <Input
                            type={showSecrets.airtelSmsAuthCode ? "text" : "password"}
                            placeholder="Auth code"
                            value={formData.airtelSmsAuthCode || ""}
                            onChange={(e) => handleInputChange("airtelSmsAuthCode", e.target.value)}
                          />
                          <Button
                            type="button"
                            color="light"
                            className="border"
                            onClick={() => toggleSecret("airtelSmsAuthCode")}
                          >
                            {showSecrets.airtelSmsAuthCode ? <FaEyeSlash /> : <FaEye />}
                          </Button>
                        </InputGroup>
                      </FormGroup>
                    </Col>
                  </Row>
                </div>
              </TabPane>

              {/* TAB 5: Voice & OBD Pulse */}
              <TabPane tabId="voice">
                {/* ── TOP VOICE FLEET TOOLBAR BANNER & DYNAMIC ACCOUNTS ── */}
                {renderChannelFleetToolbar("voice", "Voice & OBD Pulse", FaPhoneAlt, "warning")}
                {renderChannelAccountCards("voice", "Voice & OBD Pulse", FaPhoneAlt)}
                <div className="mb-4">
                  <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
                    <div>
                      <div className="d-flex align-items-center gap-2 mb-1">
                        <span className="badge bg-warning text-dark">Mobiglitz Voice</span>
                        <h6 className="fw-bold text-dark mb-0">Mobiglitz Bulk OBD Voice Broadcast</h6>
                      </div>
                      <p className="text-muted small mb-0">
                        Outbound dialer credentials for voice pulse campaigns (15s, 30s, 60s pulses).
                      </p>
                    </div>
                    <div className="d-flex align-items-center gap-2">
                      {String(formData.voicePrimaryVendor || "").toLowerCase() === "mobiglitz" ? (
                        <Badge color="success" pill className="px-2.5 py-1.5 fw-semibold d-flex align-items-center gap-1">
                          <FaCheckCircle size={11} /> Primary Provider
                        </Badge>
                      ) : (
                        <Button
                          color="light"
                          size="sm"
                          className="border fw-semibold py-1 px-2.5 d-flex align-items-center gap-1"
                          onClick={() => handleSetPrimary("voice", "mobiglitz")}
                          title="Set Mobiglitz as primary provider for Voice"
                        >
                          <FaStar className="text-warning" size={11} /> Set as Primary
                        </Button>
                      )}
                      <Button
                        color="info"
                        outline
                        size="sm"
                        className="d-flex align-items-center gap-1.5 fw-semibold shadow-xs"
                        onClick={() => handleOpenProviderDetails("voice", "mobiglitz")}
                        title="View Mobiglitz Voice gateway configuration and API details"
                      >
                        <FaEye size={12} /> View Details
                      </Button>
                    </div>
                  </div>
                  <Row className="g-3">
                    <Col md={6}>
                      <FormGroup className="mb-0">
                        <Label className="small fw-semibold text-secondary">Voice API Username</Label>
                        <Input
                          type="text"
                          placeholder="e.g. mglitz_voice_user"
                          value={formData.mglitzVoiceApiUsername || ""}
                          onChange={(e) => handleInputChange("mglitzVoiceApiUsername", e.target.value)}
                        />
                      </FormGroup>
                    </Col>
                    <Col md={6}>
                      <FormGroup className="mb-0">
                        <Label className="small fw-semibold text-secondary">Voice API Password</Label>
                        <InputGroup>
                          <Input
                            type={showSecrets.mglitzVoiceApiPassword ? "text" : "password"}
                            placeholder="Enter password"
                            value={formData.mglitzVoiceApiPassword || ""}
                            onChange={(e) => handleInputChange("mglitzVoiceApiPassword", e.target.value)}
                          />
                          <Button
                            type="button"
                            color="light"
                            className="border"
                            onClick={() => toggleSecret("mglitzVoiceApiPassword")}
                          >
                            {showSecrets.mglitzVoiceApiPassword ? <FaEyeSlash /> : <FaEye />}
                          </Button>
                        </InputGroup>
                      </FormGroup>
                    </Col>
                  </Row>
                </div>

                <div className="pt-3 border-top">
                  <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
                    <div>
                      <div className="d-flex align-items-center gap-2 mb-1">
                        <span className="badge bg-info">Buzzdial</span>
                        <h6 className="fw-bold text-dark mb-0">Buzzdial Interactive IVR &amp; Click2Call</h6>
                      </div>
                      <p className="text-muted small mb-0">
                        Interactive IVR dialer key for press-1 surveys and inbound call routing.
                      </p>
                    </div>
                    <div className="d-flex align-items-center gap-2">
                      {String(formData.voicePrimaryVendor || "").toLowerCase() === "buzzdial" ? (
                        <Badge color="success" pill className="px-2.5 py-1.5 fw-semibold d-flex align-items-center gap-1">
                          <FaCheckCircle size={11} /> Primary Provider
                        </Badge>
                      ) : (
                        <Button
                          color="light"
                          size="sm"
                          className="border fw-semibold py-1 px-2.5 d-flex align-items-center gap-1"
                          onClick={() => handleSetPrimary("voice", "buzzdial")}
                          title="Set Buzzdial as primary provider for Voice"
                        >
                          <FaStar className="text-warning" size={11} /> Set as Primary
                        </Button>
                      )}
                      <Button
                        color="info"
                        outline
                        size="sm"
                        className="d-flex align-items-center gap-1.5 fw-semibold shadow-xs"
                        onClick={() => handleOpenProviderDetails("voice", "buzzdial")}
                        title="View Buzzdial Voice gateway configuration and API details"
                      >
                        <FaEye size={12} /> View Details
                      </Button>
                    </div>
                  </div>
                  <Row className="g-3">
                    <Col md={6}>
                      <FormGroup className="mb-0">
                        <Label className="small fw-semibold text-secondary">Buzzdial API Key</Label>
                        <InputGroup>
                          <Input
                            type={showSecrets.buzzdialCallApiKey ? "text" : "password"}
                            placeholder="Enter Buzzdial API key"
                            value={formData.buzzdialCallApiKey || ""}
                            onChange={(e) => handleInputChange("buzzdialCallApiKey", e.target.value)}
                          />
                          <Button
                            type="button"
                            color="light"
                            className="border"
                            onClick={() => toggleSecret("buzzdialCallApiKey")}
                          >
                            {showSecrets.buzzdialCallApiKey ? <FaEyeSlash /> : <FaEye />}
                          </Button>
                        </InputGroup>
                      </FormGroup>
                    </Col>
                  </Row>
                </div>
              </TabPane>

              {/* TAB 6: Email SMTP Relay */}
              <TabPane tabId="smtp">
                {/* ── TOP EMAIL FLEET TOOLBAR BANNER & DYNAMIC ACCOUNTS ── */}
                {renderChannelFleetToolbar("email", "Email SMTP Relay", FaEnvelope, "primary")}
                {renderChannelAccountCards("email", "Email SMTP Relay", FaEnvelope)}
                <div className="mb-4">
                  <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
                    <div>
                      <div className="d-flex align-items-center gap-2 mb-1">
                        <span className="badge bg-primary">SMTP Relay</span>
                        <h6 className="fw-bold text-dark mb-0">Dedicated IP SMTP Relay Server Configuration</h6>
                      </div>
                      <p className="text-muted small mb-0">
                        Configured SMTP relay host for transactional emails, invoices, and newsletter delivery.
                      </p>
                    </div>
                    <div className="d-flex align-items-center gap-2">
                      {String(formData.emailPrimaryVendor || "").toLowerCase() === "smtp" ? (
                        <Badge color="success" pill className="px-2.5 py-1.5 fw-semibold d-flex align-items-center gap-1">
                          <FaCheckCircle size={11} /> Primary Provider
                        </Badge>
                      ) : (
                        <Button
                          color="light"
                          size="sm"
                          className="border fw-semibold py-1 px-2.5 d-flex align-items-center gap-1"
                          onClick={() => handleSetPrimary("email", "smtp")}
                          title="Set SMTP as primary provider for Email"
                        >
                          <FaStar className="text-warning" size={11} /> Set as Primary
                        </Button>
                      )}
                      <Button
                        color="info"
                        outline
                        size="sm"
                        className="d-flex align-items-center gap-1.5 fw-semibold shadow-xs"
                        onClick={() => handleOpenProviderDetails("email", "smtp")}
                        title="View SMTP Relay configuration and API details"
                      >
                        <FaEye size={12} /> View Details
                      </Button>
                    </div>
                  </div>
                  <Row className="g-3">
                    <Col md={4}>
                      <FormGroup className="mb-0">
                        <Label className="small fw-semibold text-secondary">SMTP Server Host Endpoint</Label>
                        <Input
                          type="text"
                          placeholder="e.g. smtp.beyondsend.com"
                          value={formData.emailSmtpEndpoint || ""}
                          onChange={(e) => handleInputChange("emailSmtpEndpoint", e.target.value)}
                        />
                      </FormGroup>
                    </Col>
                    <Col md={2}>
                      <FormGroup className="mb-0">
                        <Label className="small fw-semibold text-secondary">SMTP Port</Label>
                        <Input
                          type="number"
                          placeholder="587"
                          value={formData.emailSmtpPort || ""}
                          onChange={(e) => handleInputChange("emailSmtpPort", e.target.value)}
                        />
                      </FormGroup>
                    </Col>
                    <Col md={3}>
                      <FormGroup className="mb-0">
                        <Label className="small fw-semibold text-secondary">SMTP Username / Auth ID</Label>
                        <Input
                          type="text"
                          placeholder="e.g. postmaster@domain.com"
                          value={formData.emailSmtpUsername || ""}
                          onChange={(e) => handleInputChange("emailSmtpUsername", e.target.value)}
                        />
                      </FormGroup>
                    </Col>
                    <Col md={3}>
                      <FormGroup className="mb-0">
                        <div className="d-flex align-items-center justify-content-between mb-1">
                          <Label className="small fw-semibold text-secondary mb-0">SMTP Password</Label>
                          {secretsSet.emailSmtpPassword && (
                            <Badge color="success" pill style={{ fontSize: "10px" }}>✓ Saved in DB</Badge>
                          )}
                        </div>
                        <InputGroup>
                          <Input
                            type={showSecrets.emailSmtpPassword ? "text" : "password"}
                            placeholder="Enter SMTP password"
                            value={formData.emailSmtpPassword || ""}
                            onChange={(e) => handleInputChange("emailSmtpPassword", e.target.value)}
                          />
                          <Button
                            type="button"
                            color="light"
                            className="border"
                            onClick={() => toggleSecret("emailSmtpPassword")}
                          >
                            {showSecrets.emailSmtpPassword ? <FaEyeSlash /> : <FaEye />}
                          </Button>
                        </InputGroup>
                      </FormGroup>
                    </Col>
                  </Row>
                </div>
              </TabPane>

              {/* TAB 7: Telegram Services (Gateway API & Bot Integration) */}
              <TabPane tabId="telegram">
                {/* ── TOP TELEGRAM FLEET TOOLBAR BANNER & DYNAMIC ACCOUNTS ── */}
                {renderChannelFleetToolbar("telegram", "Telegram Services", FaTelegramPlane, "info")}
                {renderChannelAccountCards("telegram", "Telegram Services", FaTelegramPlane)}
                <div className="mb-4">
                  {/* Top Live Credit Wallets Header */}
                  <div className="p-3 mb-4 rounded-3 border bg-white shadow-sm">
                    <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2 pb-2 border-bottom">
                      <div className="d-flex align-items-center gap-2">
                        <span className="p-2 rounded-2 text-white" style={{ backgroundColor: "#0088cc" }}>
                          <FaTelegramPlane size={18} />
                        </span>
                        <div>
                          <h6 className="fw-bold mb-0 text-dark">Telegram CPaaS &amp; Verification Suite</h6>
                          <small className="text-muted">
                            Dual-Engine: Official Telegram Gateway API (Phone OTP) &amp; Bot API (@BotFather)
                          </small>
                        </div>
                      </div>
                      <div className="d-flex align-items-center gap-2">
                        <Button
                          color="light"
                          size="sm"
                          className="border text-primary fw-semibold"
                          onClick={loadTelegramWallet}
                          disabled={tgWalletLoading}
                        >
                          {tgWalletLoading ? <Spinner size="sm" /> : <FaUndo className="me-1" />} Refresh Balances
                        </Button>
                      </div>
                    </div>

                    {/* 5 Telegram Credit Metric Badges */}
                    <Row className="g-2 text-center">
                      <Col xs={6} md={2}>
                        <div className="p-2 rounded bg-light border">
                          <small className="text-muted d-block" style={{ fontSize: "11px" }}>Gateway OTP</small>
                          <strong className="text-success fs-6">
                            {tgWallet?.telegram_gateway_otp_credits ?? 0}
                          </strong>
                        </div>
                      </Col>
                      <Col xs={6} md={2}>
                        <div className="p-2 rounded bg-light border">
                          <small className="text-muted d-block" style={{ fontSize: "11px" }}>Broadcasts</small>
                          <strong className="text-primary fs-6">
                            {tgWallet?.telegram_marketing_broadcasts ?? 0}
                          </strong>
                        </div>
                      </Col>
                      <Col xs={6} md={2}>
                        <div className="p-2 rounded bg-light border">
                          <small className="text-muted d-block" style={{ fontSize: "11px" }}>Utility Sessions</small>
                          <strong className="text-info fs-6">
                            {tgWallet?.telegram_utility_session_credits ?? 0}
                          </strong>
                        </div>
                      </Col>
                      <Col xs={6} md={3}>
                        <div className="p-2 rounded bg-light border">
                          <small className="text-muted d-block" style={{ fontSize: "11px" }}>AI Bot Queries</small>
                          <strong className="text-warning fs-6">
                            {tgWallet?.telegram_ai_bot_credits ?? 0}
                          </strong>
                        </div>
                      </Col>
                      <Col xs={12} md={3}>
                        <div className="p-2 rounded bg-light border">
                          <small className="text-muted d-block" style={{ fontSize: "11px" }}>Service Credits (Fallback)</small>
                          <strong className="text-dark fs-6">
                            {tgWallet?.telegram_service_credits ?? 0}
                          </strong>
                        </div>
                      </Col>
                    </Row>
                  </div>

                  {/* Sub-Tabs Selector */}
                  <Nav pills className="mb-3 p-1 bg-light rounded border">
                    <NavItem className="flex-fill">
                      <NavLink
                        className={`text-center py-2 fw-semibold cursor-pointer ${tgSubTab === "gateway" ? "active shadow-sm" : "text-secondary"}`}
                        style={tgSubTab === "gateway" ? { backgroundColor: "#0088cc", color: "#fff" } : {}}
                        onClick={() => setTgSubTab("gateway")}
                      >
                        <FaShieldAlt className="me-1" /> 1. Telegram Gateway API (Phone OTP &amp; Verification)
                      </NavLink>
                    </NavItem>
                    <NavItem className="flex-fill">
                      <NavLink
                        className={`text-center py-2 fw-semibold cursor-pointer ${tgSubTab === "bot" ? "active shadow-sm" : "text-secondary"}`}
                        style={tgSubTab === "bot" ? { backgroundColor: "#0088cc", color: "#fff" } : {}}
                        onClick={() => setTgSubTab("bot")}
                      >
                        <FaRobot className="me-1" /> 2. Telegram Bot API (@BotFather)
                      </NavLink>
                    </NavItem>
                  </Nav>

                  {/* SUBTAB 1: OFFICIAL TELEGRAM GATEWAY API */}
                  {tgSubTab === "gateway" && (
                    <div>
                      {/* Explanatory Banner */}
                      <Alert color="info" className="d-flex align-items-start gap-2 mb-3 py-2 px-3 small border-0 shadow-sm">
                        <FaTelegramPlane size={20} className="mt-1 flex-shrink-0 text-primary" />
                        <div>
                          <strong>Official Telegram Gateway Integration (gateway.telegram.org):</strong> Send one-time verification passcodes (OTP) directly to phone numbers without requiring users to open a chat with a bot first.
                          <div className="mt-1">
                            <span className="badge bg-success me-2">Free Self-Testing</span>
                            Sending verification codes to your own account phone number is <strong>100% free</strong>. Funded via Fragment/TON platform.
                            <a
                              href="https://gateway.telegram.org/"
                              target="_blank"
                              rel="noreferrer"
                              className="ms-2 fw-bold text-decoration-none"
                            >
                              Open Gateway Portal <FaExternalLinkAlt size={10} />
                            </a>
                            <a
                              href="https://core.telegram.org/gateway/verification-tutorial"
                              target="_blank"
                              rel="noreferrer"
                              className="ms-2 fw-bold text-decoration-none"
                            >
                              Verification Docs <FaExternalLinkAlt size={10} />
                            </a>
                          </div>
                        </div>
                      </Alert>

                      {/* Gateway API Credentials Form */}
                      <div className="border rounded-2 p-3 bg-white mb-3 shadow-sm">
                        <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3 pb-2 border-bottom">
                          <h6 className="fw-bold small text-dark mb-0">Gateway Authentication &amp; Parameters</h6>
                          <div className="d-flex align-items-center gap-2">
                            {["telegram_gateway", "gateway"].includes(String(formData.telegramPrimaryVendor || "").toLowerCase()) ? (
                              <Badge color="success" pill className="px-2.5 py-1.5 fw-semibold d-flex align-items-center gap-1">
                                <FaCheckCircle size={11} /> Primary Provider
                              </Badge>
                            ) : (
                              <Button
                                color="light"
                                size="sm"
                                className="border fw-semibold py-1 px-2.5 d-flex align-items-center gap-1"
                                onClick={() => handleSetPrimary("telegram", "telegram_gateway")}
                                title="Set Telegram Gateway as primary provider for Telegram"
                              >
                                <FaStar className="text-warning" size={11} /> Set as Primary
                              </Button>
                            )}
                            <Button
                              color="info"
                              outline
                              size="sm"
                              className="d-flex align-items-center gap-1.5 fw-semibold shadow-xs"
                              onClick={() => handleOpenProviderDetails("telegram", "telegram_gateway")}
                              title="View Telegram Gateway API details and endpoints"
                            >
                              <FaEye size={12} /> View Details
                            </Button>
                          </div>
                        </div>
                        <Row className="g-3">
                          <Col md={8}>
                            <FormGroup className="mb-0">
                              <Label className="small fw-semibold text-secondary">
                                Telegram Gateway API Token (Bearer Token) *
                              </Label>
                              <InputGroup>
                                <Input
                                  type={showSecrets.telegramGatewayToken ? "text" : "password"}
                                  placeholder="e.g. AAAA... (Generate at gateway.telegram.org)"
                                  value={formData.telegramGatewayToken || ""}
                                  onChange={(e) => handleInputChange("telegramGatewayToken", e.target.value)}
                                />
                                <Button
                                  type="button"
                                  color="light"
                                  className="border"
                                  onClick={() => toggleSecret("telegramGatewayToken")}
                                >
                                  {showSecrets.telegramGatewayToken ? <FaEyeSlash /> : <FaEye />}
                                </Button>
                              </InputGroup>
                              <small className="text-muted d-block mt-1">
                                Used to authenticate requests with header: <code>Authorization: Bearer &lt;TOKEN&gt;</code>.
                              </small>
                            </FormGroup>
                          </Col>
                          <Col md={4}>
                            <FormGroup className="mb-0">
                              <Label className="small fw-semibold text-secondary">
                                Sender Username (Optional)
                              </Label>
                              <Input
                                type="text"
                                placeholder="e.g. @MyChannel or @MyBot"
                                value={formData.telegramGatewaySenderUsername || ""}
                                onChange={(e) => handleInputChange("telegramGatewaySenderUsername", e.target.value)}
                              />
                              <small className="text-muted d-block mt-1">
                                Telegram channel or bot to appear as the sender.
                              </small>
                            </FormGroup>
                          </Col>
                          <Col md={12}>
                            <FormGroup className="mb-0">
                              <Label className="small fw-semibold text-secondary">
                                Delivery Report Webhook Callback URL
                              </Label>
                              <Input
                                type="text"
                                placeholder={`${window.location.origin}/api/v0/telegram/gateway/webhook`}
                                value={formData.telegramGatewayCallbackUrl || `${window.location.origin}/api/v0/telegram/gateway/webhook`}
                                onChange={(e) => handleInputChange("telegramGatewayCallbackUrl", e.target.value)}
                              />
                              <small className="text-muted d-block mt-1">
                                Telegram Gateway will POST delivery receipts and status updates to this endpoint.
                              </small>
                            </FormGroup>
                          </Col>
                        </Row>
                      </div>

                      {/* Interactive Live Testing Suite for Telegram Gateway */}
                      <div className="border rounded-2 p-3 bg-light shadow-sm">
                        <div className="d-flex align-items-center justify-content-between mb-2">
                          <h6 className="fw-bold small text-dark mb-0">
                            Live Gateway Testing Suite (Send &amp; Verify Code)
                          </h6>
                          <span className="badge bg-secondary">Official gatewayapi.telegram.org</span>
                        </div>
                        <p className="text-muted small mb-3">
                          Test phone eligibility, send instant verification codes, and validate user OTP response in real-time.
                        </p>

                        <Row className="g-3">
                          <Col md={6}>
                            <Label className="small fw-semibold text-secondary">
                              Destination Phone Number (E.164 format) *
                            </Label>
                            <InputGroup>
                              <Input
                                type="text"
                                placeholder="+919876543210"
                                value={tgGwPhone}
                                onChange={(e) => setTgGwPhone(e.target.value)}
                              />
                              <Button
                                color="outline-primary"
                                disabled={tgGwCheckingAbility || !tgGwPhone}
                                onClick={async () => {
                                  try {
                                    setTgGwCheckingAbility(true);
                                    const res = await apiClient.post("/telegram/gateway/check-ability", {
                                      userId: targetUser?._id || effectiveUserId,
                                      phoneNumber: tgGwPhone,
                                      gatewayToken: formData.telegramGatewayToken,
                                    });
                                    setTgGwAbilityInfo(res?.data?.result || res?.data);
                                    toast.success("Send ability verified!");
                                  } catch (err) {
                                    toast.error(err?.response?.data?.error || err.message);
                                  } finally {
                                    setTgGwCheckingAbility(false);
                                  }
                                }}
                              >
                                {tgGwCheckingAbility ? <Spinner size="sm" /> : <FaCheckCircle className="me-1" />}
                                Check Ability
                              </Button>
                            </InputGroup>

                            {tgGwAbilityInfo && (
                              <div className="p-2 mt-2 rounded bg-white border small">
                                <span className={`badge ${tgGwAbilityInfo.can_send ? "bg-success" : "bg-danger"} me-2`}>
                                  {tgGwAbilityInfo.can_send ? "CAN SEND" : "CANNOT SEND"}
                                </span>
                                Estimated Cost: <strong>${tgGwAbilityInfo.request_cost ?? "0.00"}</strong>
                              </div>
                            )}
                          </Col>

                          <Col md={6}>
                            <Label className="small fw-semibold text-secondary">
                              Custom OTP Code (Leave blank for 6-digit auto-gen)
                            </Label>
                            <InputGroup>
                              <Input
                                type="text"
                                placeholder="e.g. 582910 (or auto)"
                                value={tgGwOtpCode}
                                onChange={(e) => setTgGwOtpCode(e.target.value)}
                              />
                              <Button
                                color="success"
                                className="text-white"
                                disabled={tgGwSendingVerification || !tgGwPhone}
                                onClick={async () => {
                                  try {
                                    setTgGwSendingVerification(true);
                                    const res = await apiClient.post("/telegram/gateway/send-verification", {
                                      userId: targetUser?._id || effectiveUserId,
                                      phoneNumber: tgGwPhone,
                                      code: tgGwOtpCode || undefined,
                                      gatewayToken: formData.telegramGatewayToken,
                                      senderUsername: formData.telegramGatewaySenderUsername,
                                      callbackUrl: formData.telegramGatewayCallbackUrl,
                                    });
                                    const resultData = res?.data?.result || res?.data;
                                    setTgGwVerificationInfo(resultData);
                                    if (resultData?.request_id) {
                                      setTgGwRequestId(resultData.request_id);
                                    }
                                    toast.success(`Verification sent! Request ID: ${resultData?.request_id || "OK"}`);
                                    loadTelegramWallet();
                                  } catch (err) {
                                    toast.error(err?.response?.data?.error || err?.response?.data?.message || err.message);
                                  } finally {
                                    setTgGwSendingVerification(false);
                                  }
                                }}
                              >
                                {tgGwSendingVerification ? <Spinner size="sm" /> : <FaPaperPlane className="me-1" />}
                                Send Verification OTP
                              </Button>
                            </InputGroup>

                            {tgGwVerificationInfo && (
                              <div className="p-2 mt-2 rounded bg-white border small">
                                <div><strong>Request ID:</strong> <code>{tgGwVerificationInfo.request_id}</code></div>
                                <div><strong>Delivery Status:</strong> <Badge color="info">{tgGwVerificationInfo.delivery_status?.status || "sent"}</Badge></div>
                                <div><strong>Cost:</strong> ${tgGwVerificationInfo.request_cost ?? 0} | <strong>Remaining Balance:</strong> ${tgGwVerificationInfo.remaining_balance ?? "N/A"}</div>
                              </div>
                            )}
                          </Col>

                          {/* Step 3: Verify OTP Code */}
                          <Col md={12} className="pt-2 border-top">
                            <h6 className="fw-semibold small text-dark mb-2">Check Verification Status / Validate User Code</h6>
                            <Row className="g-2">
                              <Col md={5}>
                                <Input
                                  type="text"
                                  placeholder="Request ID (from above dispatch)"
                                  value={tgGwRequestId}
                                  onChange={(e) => setTgGwRequestId(e.target.value)}
                                />
                              </Col>
                              <Col md={4}>
                                <Input
                                  type="text"
                                  placeholder="Enter user-entered code to verify"
                                  value={tgGwVerifyCode}
                                  onChange={(e) => setTgGwVerifyCode(e.target.value)}
                                />
                              </Col>
                              <Col md={3} className="d-flex gap-1">
                                <Button
                                  color="primary"
                                  className="w-100"
                                  disabled={tgGwCheckingStatus || !tgGwRequestId}
                                  onClick={async () => {
                                    try {
                                      setTgGwCheckingStatus(true);
                                      const res = await apiClient.post("/telegram/gateway/check-status", {
                                        userId: targetUser?._id || effectiveUserId,
                                        requestId: tgGwRequestId,
                                        code: tgGwVerifyCode || undefined,
                                        gatewayToken: formData.telegramGatewayToken,
                                      });
                                      setTgGwStatusInfo(res?.data?.result || res?.data);
                                      toast.success("Status checked successfully!");
                                    } catch (err) {
                                      toast.error(err?.response?.data?.error || err.message);
                                    } finally {
                                      setTgGwCheckingStatus(false);
                                    }
                                  }}
                                >
                                  {tgGwCheckingStatus ? <Spinner size="sm" /> : <FaCheck className="me-1" />} Verify
                                </Button>
                                <Button
                                  color="outline-danger"
                                  size="sm"
                                  disabled={tgGwRevoking || !tgGwRequestId}
                                  onClick={async () => {
                                    try {
                                      setTgGwRevoking(true);
                                      await apiClient.post("/telegram/gateway/revoke", {
                                        userId: targetUser?._id || effectiveUserId,
                                        requestId: tgGwRequestId,
                                        gatewayToken: formData.telegramGatewayToken,
                                      });
                                      toast.success("Verification revoked successfully!");
                                    } catch (err) {
                                      toast.error(err?.response?.data?.error || err.message);
                                    } finally {
                                      setTgGwRevoking(false);
                                    }
                                  }}
                                  title="Revoke active verification"
                                >
                                  {tgGwRevoking ? <Spinner size="sm" /> : <FaTimes />}
                                </Button>
                              </Col>
                            </Row>

                            {tgGwStatusInfo && (
                              <div className="p-2 mt-2 rounded bg-white border small">
                                <span className={`badge ${tgGwStatusInfo.verification_status?.status === "code_valid" ? "bg-success" : "bg-warning"} me-2`}>
                                  {tgGwStatusInfo.verification_status?.status || "PENDING"}
                                </span>
                                Delivery Status: <strong>{tgGwStatusInfo.status?.status || "sent"}</strong>
                              </div>
                            )}
                          </Col>
                        </Row>
                      </div>
                    </div>
                  )}

                  {/* SUBTAB 2: TELEGRAM BOT API (@BotFather) */}
                  {tgSubTab === "bot" && (
                    <div>
                      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
                        <div>
                          <div className="d-flex align-items-center gap-2 mb-1">
                            <span className="badge" style={{ backgroundColor: "#0088cc" }}>
                              <FaTelegramPlane className="me-1" /> Telegram Bot API
                            </span>
                            <h6 className="fw-bold text-dark mb-0">Telegram Enterprise Bot Integration</h6>
                          </div>
                          <p className="text-muted small mb-0">
                            Connect your @BotFather token to enable OTP verification, marketing broadcasts, utility alerts, and automated AI webhook processors.
                          </p>
                        </div>
                        <div className="d-flex align-items-center gap-2">
                          {["telegram_bot", "bot"].includes(String(formData.telegramPrimaryVendor || "").toLowerCase()) ? (
                            <Badge color="success" pill className="px-2.5 py-1.5 fw-semibold d-flex align-items-center gap-1">
                              <FaCheckCircle size={11} /> Primary Provider
                            </Badge>
                          ) : (
                            <Button
                              color="light"
                              size="sm"
                              className="border fw-semibold py-1 px-2.5 d-flex align-items-center gap-1"
                              onClick={() => handleSetPrimary("telegram", "telegram_bot")}
                              title="Set Telegram Bot as primary provider for Telegram"
                            >
                              <FaStar className="text-warning" size={11} /> Set as Primary
                            </Button>
                          )}
                          <Button
                            color="info"
                            outline
                            size="sm"
                            className="d-flex align-items-center gap-1.5 fw-semibold shadow-xs"
                            onClick={() => handleOpenProviderDetails("telegram", "telegram_bot")}
                            title="View Telegram Bot configuration and API details"
                          >
                            <FaEye size={12} /> View Details
                          </Button>
                        </div>
                      </div>

                      <Row className="g-3 mb-4">
                        <Col md={8}>
                          <FormGroup className="mb-0">
                            <Label className="small fw-semibold text-secondary">
                              Telegram Bot Token (from @BotFather) *
                            </Label>
                            <InputGroup>
                              <Input
                                type={showSecrets.telegramBotToken ? "text" : "password"}
                                placeholder="e.g. 1234567890:ABCdefGhIJKlmNoPQRsTUVwxyZ123456789"
                                value={formData.telegramBotToken || ""}
                                onChange={(e) => handleInputChange("telegramBotToken", e.target.value)}
                              />
                              <Button
                                type="button"
                                color="light"
                                className="border"
                                onClick={() => toggleSecret("telegramBotToken")}
                              >
                                {showSecrets.telegramBotToken ? <FaEyeSlash /> : <FaEye />}
                              </Button>
                              <Button
                                type="button"
                                color="primary"
                                disabled={tgValidating || !formData.telegramBotToken}
                                onClick={async () => {
                                  try {
                                    setTgValidating(true);
                                    const res = await apiClient.post("/telegram/onboard-client", {
                                      botToken: formData.telegramBotToken,
                                      userId: targetUser?._id || effectiveUserId,
                                    });
                                    if (res.data?.success) {
                                      setTgBotDetails(res.data.channelDetails);
                                      toast.success(res.data.message || "Telegram Bot verified & webhook registered!");
                                      loadTelegramWallet();
                                    } else {
                                      toast.error(res.data?.error || "Validation failed");
                                    }
                                  } catch (err) {
                                    toast.error(err?.response?.data?.error || err.message);
                                  } finally {
                                    setTgValidating(false);
                                  }
                                }}
                                style={{ backgroundColor: "#0088cc", borderColor: "#0088cc" }}
                              >
                                {tgValidating ? <Spinner size="sm" /> : <FaCheck className="me-1" />}
                                Validate &amp; Bind Bot
                              </Button>
                            </InputGroup>
                            <small className="text-muted d-block mt-1">
                              Creates secure webhook binding and awards +50 complimentary service credits on initial onboarding.
                            </small>
                          </FormGroup>
                        </Col>

                        <Col md={4}>
                          <div className="border rounded-2 p-3 bg-light h-100 d-flex flex-column justify-content-center">
                            <div className="d-flex align-items-center justify-content-between mb-1">
                              <span className="small text-muted fw-semibold">Bot Status</span>
                              <Badge color={tgBotDetails || formData.telegramBotToken ? "success" : "secondary"} pill>
                                {tgBotDetails || formData.telegramBotToken ? "ACTIVE / BOUND" : "PENDING"}
                              </Badge>
                            </div>
                            {tgBotDetails && (
                              <div className="small text-dark mt-1">
                                <div><strong>Name:</strong> {tgBotDetails.bot_name}</div>
                                <div><strong>Username:</strong> @{tgBotDetails.username}</div>
                                <div><strong>Bot ID:</strong> {tgBotDetails.bot_id}</div>
                              </div>
                            )}
                          </div>
                        </Col>
                      </Row>

                      {/* Webhook Endpoint Info */}
                      <div className="border rounded-2 p-3 bg-white mb-4 shadow-sm">
                        <h6 className="fw-bold small text-dark mb-1">Incoming Updates Webhook Endpoint</h6>
                        <p className="text-muted small mb-2">
                          Telegram updates (messages, callbacks) are securely funnelled to:
                        </p>
                        <code className="p-2 bg-light rounded d-block text-primary small">
                          {window.location.origin}/api/v0/telegram/bot/webhook
                        </code>
                      </div>

                      {/* Quick Test Message Dispatcher */}
                      <div className="border rounded-2 p-3 bg-light">
                        <h6 className="fw-bold small text-dark mb-2">Quick Delivery Test (Chat ID)</h6>
                        <Row className="g-2 align-items-center">
                          <Col md={6}>
                            <Input
                              type="text"
                              placeholder="Enter destination Chat ID (e.g. 1207697252)"
                              value={tgTestChatId}
                              onChange={(e) => setTgTestChatId(e.target.value)}
                            />
                          </Col>
                          <Col md={3}>
                            <Button
                              type="button"
                              color="info"
                              className="w-100 text-white"
                              disabled={tgTesting || !tgTestChatId || !formData.telegramBotToken}
                              onClick={async () => {
                                try {
                                  setTgTesting(true);
                                  const res = await apiClient.post("/telegram/messages/utility", {
                                    userId: targetUser?._id || effectiveUserId,
                                    chatId: tgTestChatId,
                                    botToken: formData.telegramBotToken,
                                    text: "BeyondSend CPaaS Test: Telegram integration is live and operational!",
                                  });
                                  if (res.data?.success) {
                                    toast.success(`Test sent! Message ID: ${res.data.messageId}`);
                                    loadTelegramWallet();
                                  } else {
                                    toast.error(res.data?.error || "Send failed");
                                  }
                                } catch (e) {
                                  toast.error(e?.data?.message || e?.data?.error || e?.response?.data?.error || e.message);
                                } finally {
                                  setTgTesting(false);
                                }
                              }}
                            >
                              {tgTesting ? <Spinner size="sm" /> : <FaPaperPlane className="me-1" />}
                              Send Test Alert
                            </Button>
                          </Col>
                        </Row>
                      </div>
                    </div>
                  )}
                </div>
              </TabPane>
              <TabPane tabId="push">
                <div className="mb-4">
                  <h6 className="fw-bold text-dark mb-1">Push notification providers and routing</h6>
                  <p className="text-muted small mb-3">
                    Manage multiple provider accounts, activate verified accounts, and select the account used for push dispatch.
                  </p>
                  {renderChannelFleetToolbar("push", "Push Notifications", FaBroadcastTower, "danger")}
                  {renderChannelAccountCards("push", "Push Notifications", FaBroadcastTower)}
                </div>
              </TabPane>
            </TabContent>
          </CardBody>

          {/* Sticky Pro Action Toolbar */}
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
        </Form>
      </Card>

      {/* Switch Client / Reseller Modal */}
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

      {/* CONNECT / EDIT WHATSAPP NUMBER MODAL */}
      <Modal isOpen={numberModalOpen} toggle={() => setNumberModalOpen(false)} centered size="md">
        <ModalHeader toggle={() => setNumberModalOpen(false)} className="py-2.5 px-3 bg-light border-bottom">
          <div className="d-flex align-items-center gap-2">
            <span className="p-1.5 rounded bg-success bg-opacity-10 text-success">
              <FaComments size={16} />
            </span>
            <span className="fw-bold text-white">
              {editingNumberIdx !== null ? "Edit WhatsApp Phone Number" : "Connect New WhatsApp Phone Number"}
            </span>
          </div>
        </ModalHeader>
        <ModalBody className="p-3">
          <Row className="g-3">
            <Col sm={6}>
              <FormGroup className="mb-0">
                <Label className="small fw-semibold text-secondary">Phone Number (with Country Code)</Label>
                <Input
                  placeholder="e.g. +91 98765 43210"
                  value={numberFormData.phoneNumber}
                  onChange={(e) => setNumberFormData({ ...numberFormData, phoneNumber: e.target.value })}
                />
              </FormGroup>
            </Col>
            <Col sm={6}>
              <FormGroup className="mb-0">
                <Label className="small fw-semibold text-secondary">Verified Display Name</Label>
                <Input
                  placeholder="e.g. BeyondSend Support"
                  value={numberFormData.displayName}
                  onChange={(e) => setNumberFormData({ ...numberFormData, displayName: e.target.value })}
                />
              </FormGroup>
            </Col>
            <Col sm={6}>
              <FormGroup className="mb-0">
                <Label className="small fw-semibold text-secondary">Meta Phone Number ID</Label>
                <Input
                  placeholder="e.g. 109284719283741"
                  value={numberFormData.phoneNumberId}
                  onChange={(e) => setNumberFormData({ ...numberFormData, phoneNumberId: e.target.value })}
                />
              </FormGroup>
            </Col>
            <Col sm={6}>
              <FormGroup className="mb-0">
                <Label className="small fw-semibold text-secondary">WABA Account ID</Label>
                <Input
                  placeholder="e.g. 293847192837461"
                  value={numberFormData.wabaId}
                  onChange={(e) => setNumberFormData({ ...numberFormData, wabaId: e.target.value })}
                />
              </FormGroup>
            </Col>
            <Col sm={6}>
              <FormGroup className="mb-0">
                <Label className="small fw-semibold text-secondary">Quality Rating</Label>
                <Input
                  type="select"
                  value={numberFormData.qualityRating}
                  onChange={(e) => setNumberFormData({ ...numberFormData, qualityRating: e.target.value })}
                >
                  <option value="GREEN">🟢 High Quality (Green)</option>
                  <option value="YELLOW">🟡 Medium Quality (Yellow)</option>
                  <option value="RED">🔴 Low Quality (Red)</option>
                </Input>
              </FormGroup>
            </Col>
            <Col sm={6}>
              <FormGroup className="mb-0">
                <Label className="small fw-semibold text-secondary">Messaging Limit Tier</Label>
                <Input
                  type="select"
                  value={numberFormData.messagingLimitTier}
                  onChange={(e) => setNumberFormData({ ...numberFormData, messagingLimitTier: e.target.value })}
                >
                  <option value="TIER_1K">Tier 1K (1,000 chats/24h)</option>
                  <option value="TIER_10K">Tier 10K (10,000 chats/24h)</option>
                  <option value="TIER_100K">Tier 100K (100,000 chats/24h)</option>
                  <option value="UNLIMITED">Tier Unlimited</option>
                </Input>
              </FormGroup>
            </Col>
            <Col xs={12}>
              <FormGroup check className="mt-1">
                <Input
                  type="checkbox"
                  id="defaultSenderCheck"
                  checked={numberFormData.isDefault}
                  onChange={(e) => setNumberFormData({ ...numberFormData, isDefault: e.target.checked })}
                />
                <Label check for="defaultSenderCheck" className="small fw-semibold text-dark">
                  Mark as Default Sender for Outbound Campaigns
                </Label>
              </FormGroup>
            </Col>
          </Row>
        </ModalBody>
        <ModalFooter className="py-2 px-3 bg-light border-top">
          <Button color="light" size="sm" onClick={() => setNumberModalOpen(false)}>
            Cancel
          </Button>
          <Button color="success" size="sm" className="fw-semibold px-3" onClick={handleSaveNumber}>
            {editingNumberIdx !== null ? "Update Number" : "Add Number"}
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
                    <Badge color={activeDetailsProvider.status === "ACTIVE" ? "success" : activeDetailsProvider.status === "PENDING" ? "warning" : "secondary"} pill className="px-2.5 py-1 fw-bold">
                      <FaCheckCircle className="me-1" />
                      {activeDetailsProvider.status || "CONFIGURED"}
                    </Badge>
                    {activeDetailsProvider.isPrimary ? (
                      <Badge color="success" pill className="ms-2 px-2.5 py-1 fw-bold">
                        ★ Primary Vendor
                      </Badge>
                    ) : (
                      <Button
                        size="sm"
                        color="light"
                        className="border fw-semibold ms-2 py-0.5 px-2 small"
                        onClick={() => handleSetPrimary(activeDetailsProvider.channel, activeDetailsProvider.provider)}
                      >
                        <FaStar className="text-warning me-1" size={11} /> Set as Primary
                      </Button>
                    )}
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
            {activeDetailsProvider && !activeDetailsProvider.isPrimary && (
              <Button
                color="warning"
                outline
                size="sm"
                className="fw-bold"
                onClick={() => {
                  handleSetPrimary(activeDetailsProvider.channel, activeDetailsProvider.provider, activeDetailsProvider.configId);
                  setActiveDetailsProvider((prev) => ({ ...prev, isPrimary: true }));
                }}
              >
                <FaStar className="me-1" /> Set as Primary Provider
              </Button>
            )}
          </div>
        </ModalFooter>
      </Modal>
      {/* ── MODAL: CONFIGURE DYNAMIC WHATSAPP PROVIDER ── */}
      <Modal isOpen={customWaModalOpen} toggle={() => setCustomWaModalOpen(false)} size="lg" centered backdrop="static">
        <ModalHeader toggle={() => setCustomWaModalOpen(false)} className="bg-light border-bottom">
          <div className="d-flex align-items-center gap-2">
            <div className="bg-success text-white p-1 rounded-circle d-flex align-items-center justify-content-center" style={{ width: "28px", height: "28px" }}>
              <FaWhatsapp size={16} />
            </div>
            <span className="fw-bold text-dark">
              {editingCustomWaIdx !== null ? "Edit WhatsApp Provider Configuration" : "Add New WhatsApp Provider / Gateway"}
            </span>
          </div>
        </ModalHeader>
        <ModalBody className="p-4 bg-light">
          {/* QUICK PRESET SELECTOR */}
          <div className="p-3 bg-white rounded-3 border mb-3 shadow-xs">
            <Label className="fw-bold small text-dark mb-1 d-flex align-items-center gap-1.5">
              <span>Select Gateway Preset or Custom Provider:</span>
            </Label>
            <Input
              type="select"
              value={customWaForm.preset || "custom"}
              onChange={(e) => handleSelectCustomWaPreset(e.target.value)}
            >
              <optgroup label="Registered WhatsApp Gateways (from Provider Registry)">
                {(providersByChannel.WHATSAPP || []).map((p) => (
                  <option key={p.code} value={p.code}>
                    {p.name} ({p.originalCode || p.code.toUpperCase()})
                  </option>
                ))}
              </optgroup>
              <optgroup label="Generic / Proprietary">
                <option value="custom">Custom Proprietary HTTP WhatsApp Gateway</option>
              </optgroup>
            </Input>
            <small className="text-muted d-block mt-1" style={{ fontSize: "11px" }}>
              Dynamically loaded from your CPaaS Provider Registry. Choosing a gateway automatically configures standard Base URLs and authentication schemes.
            </small>
          </div>

          <Row className="g-3">
            <Col md={6}>
              <FormGroup className="mb-0">
                <Label className="small fw-semibold text-dark">Provider Display Name *</Label>
                <Input
                  placeholder="e.g. Gupshup Enterprise WA"
                  value={customWaForm.providerName}
                  onChange={(e) => setCustomWaForm({ ...customWaForm, providerName: e.target.value })}
                  required
                />
              </FormGroup>
            </Col>
            <Col md={6}>
              <FormGroup className="mb-0">
                <Label className="small fw-semibold text-dark">Provider Code (Unique ID) *</Label>
                <Input
                  placeholder="e.g. gupshup, twilio, my_wa"
                  value={customWaForm.providerCode}
                  onChange={(e) => setCustomWaForm({ ...customWaForm, providerCode: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, "_") })}
                  required
                  className="font-monospace"
                />
                <small className="text-muted" style={{ fontSize: "10.5px" }}>
                  Lowercase alphanumeric and underscores only.
                </small>
              </FormGroup>
            </Col>

            <Col md={7}>
              <FormGroup className="mb-0">
                <Label className="small fw-semibold text-dark">Base API URL *</Label>
                <Input
                  placeholder="e.g. https://api.gupshup.io/sm/api/v1"
                  value={customWaForm.baseUrl}
                  onChange={(e) => setCustomWaForm({ ...customWaForm, baseUrl: e.target.value })}
                />
              </FormGroup>
            </Col>
            <Col md={5}>
              <FormGroup className="mb-0">
                <Label className="small fw-semibold text-dark">Auth Scheme</Label>
                <Input
                  type="select"
                  value={customWaForm.authType}
                  onChange={(e) => setCustomWaForm({ ...customWaForm, authType: e.target.value })}
                >
                  <option value="api_key">API Key (Header / Query)</option>
                  <option value="bearer">Bearer Token (Authorization Header)</option>
                  <option value="basic">Basic Auth (Username + Password / SID)</option>
                  <option value="custom">Custom Auth / OAuth2</option>
                </Input>
              </FormGroup>
            </Col>

            <Col md={6}>
              <FormGroup className="mb-0">
                <Label className="small fw-semibold text-dark">
                  API Key / Auth Token / Secret Password *
                </Label>
                <Input
                  type="password"
                  placeholder="Enter API Key / Token"
                  value={customWaForm.apiKey}
                  onChange={(e) => setCustomWaForm({ ...customWaForm, apiKey: e.target.value })}
                />
              </FormGroup>
            </Col>
            <Col md={6}>
              <FormGroup className="mb-0">
                <Label className="small fw-semibold text-dark">
                  Account SID / App Name / Username (Optional)
                </Label>
                <Input
                  placeholder="e.g. BeyondSendApp / ACxxxxxxxx"
                  value={customWaForm.username}
                  onChange={(e) => setCustomWaForm({ ...customWaForm, username: e.target.value })}
                />
              </FormGroup>
            </Col>

            <Col md={6}>
              <FormGroup className="mb-0">
                <Label className="small fw-semibold text-dark">Sender MSISDN / WhatsApp Number</Label>
                <Input
                  placeholder="e.g. 919876543210"
                  value={customWaForm.senderMsisdn}
                  onChange={(e) => setCustomWaForm({ ...customWaForm, senderMsisdn: e.target.value })}
                />
              </FormGroup>
            </Col>
            <Col md={6}>
              <FormGroup className="mb-0">
                <Label className="small fw-semibold text-dark">WABA Account ID (Optional)</Label>
                <Input
                  placeholder="e.g. 892158596877894"
                  value={customWaForm.wabaId}
                  onChange={(e) => setCustomWaForm({ ...customWaForm, wabaId: e.target.value })}
                />
              </FormGroup>
            </Col>

            <Col xs={12}>
              <FormGroup className="mb-0">
                <Label className="small fw-semibold text-dark">
                  Bearer API Token / JWTAUTH Token / Authorization Header (Optional)
                </Label>
                <Input
                  type="textarea"
                  rows={2}
                  placeholder="eyJ0eXAi... (Paste Bearer Token or JWT Auth Token if required by this gateway)"
                  value={customWaForm.jwtAuth || ""}
                  onChange={(e) => setCustomWaForm({ ...customWaForm, jwtAuth: e.target.value })}
                  className="font-monospace small"
                />
              </FormGroup>
            </Col>

            <Col xs={12}>
              <FormGroup check className="p-3 bg-white rounded border">
                <Input
                  type="checkbox"
                  id="customWaPrimaryCheck"
                  checked={customWaForm.isPrimary}
                  onChange={(e) => setCustomWaForm({ ...customWaForm, isPrimary: e.target.checked })}
                />
                <Label check for="customWaPrimaryCheck" className="small fw-bold text-dark mb-0">
                  Set this as Primary Active WhatsApp Gateway for outbound messaging
                </Label>
              </FormGroup>
            </Col>
          </Row>
        </ModalBody>
        <ModalFooter className="bg-white border-top py-2.5 px-4 d-flex justify-content-between">
          <Button color="light" size="sm" onClick={() => setCustomWaModalOpen(false)}>
            Cancel
          </Button>
          <Button color="success" size="sm" className="fw-bold px-3 text-white" onClick={handleSaveCustomWaProvider}>
            {editingCustomWaIdx !== null ? "Update Provider" : "Save Provider"}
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
          <div className="d-flex align-items-center gap-2">
            <FaPlug className="text-primary" />
            <span className="fw-bold">
              {editingAccountIdx !== null ? "Edit" : "Add"}{" "}
              <span className="text-uppercase text-primary">{accountModalChannel}</span> Provider Account
            </span>
          </div>
        </ModalHeader>
        <ModalBody className="p-4 bg-light bg-opacity-50">
          <Row className="g-3">
            {/* Step 1: Select Gateway Provider */}
            <Col md={6}>
              <FormGroup className="mb-0">
                <Label className="small fw-semibold text-dark">Select Gateway Provider *</Label>
                <Input
                  type="select"
                  value={accountFormData.providerCode}
                  onChange={(e) => handleSelectAccountPreset(e.target.value)}
                  className="fw-semibold"
                >
                  {(providersByChannel[accountModalChannel === "email" ? "EMAIL" : accountModalChannel.toUpperCase()] || []).map((p) => (
                    <option key={p.code} value={p.code}>
                      {p.name} ({p.code.toUpperCase()})
                    </option>
                  ))}
                  <option value="custom">Custom / Other Gateway API</option>
                </Input>
                <small className="text-muted" style={{ fontSize: "11px" }}>
                  Selected dynamically from Master Database Provider Registry.
                </small>
              </FormGroup>
            </Col>

            {/* Step 2: Account Name / Label */}
            <Col md={6}>
              <FormGroup className="mb-0">
                <Label className="small fw-semibold text-dark">Account Name / Label *</Label>
                <Input
                  placeholder="e.g. Primary Account, OTP Route, Marketing ID"
                  value={accountFormData.accountLabel}
                  onChange={(e) => setAccountFormData({ ...accountFormData, accountLabel: e.target.value })}
                  required
                />
                <small className="text-muted" style={{ fontSize: "11px" }}>
                  Human-friendly name to identify this account/ID in the system.
                </small>
              </FormGroup>
            </Col>

            {/* Base API URL */}
            <Col md={7}>
              <FormGroup className="mb-0">
                <Label className="small fw-semibold text-dark">Base API URL / Endpoint</Label>
                <Input
                  placeholder="e.g. https://api.carrier.com/v1"
                  value={accountFormData.settings?.baseUrl || ""}
                  onChange={(e) =>
                    setAccountFormData({
                      ...accountFormData,
                      settings: { ...accountFormData.settings, baseUrl: e.target.value },
                    })
                  }
                />
              </FormGroup>
            </Col>

            {/* Auth Scheme */}
            <Col md={5}>
              <FormGroup className="mb-0">
                <Label className="small fw-semibold text-dark">Auth Scheme</Label>
                <Input
                  type="select"
                  value={accountFormData.authType}
                  onChange={(e) => setAccountFormData({ ...accountFormData, authType: e.target.value })}
                >
                  <option value="api_key">API Key (Header / Query)</option>
                  <option value="bearer">Bearer Token (Authorization Header)</option>
                  <option value="basic">Basic Auth (Username + Password)</option>
                  <option value="custom">Custom / Session Auth</option>
                </Input>
              </FormGroup>
            </Col>

            {/* CHANNEL SPECIFIC FIELDS */}

            {/* SMS SPECIFIC */}
            {accountModalChannel === "sms" && (
              <>
                <Col md={6}>
                  <FormGroup className="mb-0">
                    <Label className="small fw-semibold text-dark">SMS Username / Customer ID</Label>
                    <Input
                      placeholder="e.g. mglitz_sms_user"
                      value={accountFormData.credentials?.username || ""}
                      onChange={(e) =>
                        setAccountFormData({
                          ...accountFormData,
                          credentials: { ...accountFormData.credentials, username: e.target.value },
                        })
                      }
                    />
                  </FormGroup>
                </Col>
                <Col md={6}>
                  <FormGroup className="mb-0">
                    <Label className="small fw-semibold text-dark">SMS Password / Auth Key</Label>
                    <Input
                      type="password"
                      placeholder="Enter SMS password or key"
                      value={accountFormData.credentials?.password || ""}
                      onChange={(e) =>
                        setAccountFormData({
                          ...accountFormData,
                          credentials: { ...accountFormData.credentials, password: e.target.value },
                        })
                      }
                    />
                  </FormGroup>
                </Col>
                <Col md={6}>
                  <FormGroup className="mb-0">
                    <Label className="small fw-semibold text-dark">DLT Principal Entity ID</Label>
                    <Input
                      placeholder="e.g. 1701159123456789012"
                      value={accountFormData.settings?.dltEntityId || ""}
                      onChange={(e) =>
                        setAccountFormData({
                          ...accountFormData,
                          settings: { ...accountFormData.settings, dltEntityId: e.target.value },
                        })
                      }
                    />
                  </FormGroup>
                </Col>
                <Col md={6}>
                  <FormGroup className="mb-0">
                    <Label className="small fw-semibold text-dark">OTP Route Key</Label>
                    <Input
                      placeholder="e.g. OTP_ROUTE_KEY"
                      value={accountFormData.settings?.otpRouteKey || ""}
                      onChange={(e) =>
                        setAccountFormData({
                          ...accountFormData,
                          settings: { ...accountFormData.settings, otpRouteKey: e.target.value },
                        })
                      }
                    />
                  </FormGroup>
                </Col>
                <Col md={6}>
                  <FormGroup className="mb-0">
                    <Label className="small fw-semibold text-dark">Transactional Route Key</Label>
                    <Input
                      placeholder="e.g. TXN_ROUTE_KEY"
                      value={accountFormData.settings?.transactionalRouteKey || ""}
                      onChange={(e) =>
                        setAccountFormData({
                          ...accountFormData,
                          settings: { ...accountFormData.settings, transactionalRouteKey: e.target.value },
                        })
                      }
                    />
                  </FormGroup>
                </Col>
                <Col md={6}>
                  <FormGroup className="mb-0">
                    <Label className="small fw-semibold text-dark">Promotional Route Key</Label>
                    <Input
                      placeholder="e.g. PROMO_ROUTE_KEY"
                      value={accountFormData.settings?.promotionalRouteKey || ""}
                      onChange={(e) =>
                        setAccountFormData({
                          ...accountFormData,
                          settings: { ...accountFormData.settings, promotionalRouteKey: e.target.value },
                        })
                      }
                    />
                  </FormGroup>
                </Col>
              </>
            )}

            {/* WHATSAPP SPECIFIC */}
            {accountModalChannel === "whatsapp" && (() => {
              const pCodeUpper = String(accountFormData.providerCode || "").toUpperCase();
              const isRmlModal = ["ROUTEMOBILE", "ROUTEMOBILE_WA", "WBS"].includes(pCodeUpper);
              const isMetaModal = ["META", "META_CLOUD", "WHATSAPP_CLOUD_API"].includes(pCodeUpper);

              return (
                <>
                  {isRmlModal && (
                    <>
                      <Col md={4}>
                        <FormGroup className="mb-0">
                          <Label className="small fw-semibold text-dark">Route Mobile / WBS User ID <span className="text-danger">*</span></Label>
                          <Input
                            placeholder="e.g. digiglitzwbs"
                            value={accountFormData.credentials?.username || accountFormData.credentials?.userId || ""}
                            onChange={(e) =>
                              setAccountFormData({
                                ...accountFormData,
                                credentials: { ...accountFormData.credentials, username: e.target.value, userId: e.target.value },
                              })
                            }
                          />
                        </FormGroup>
                      </Col>
                      <Col md={4}>
                        <FormGroup className="mb-0">
                          <Label className="small fw-semibold text-dark">Route Mobile Password <span className="text-danger">*</span></Label>
                          <Input
                            type="password"
                            placeholder="Enter password"
                            value={accountFormData.credentials?.password || ""}
                            onChange={(e) =>
                              setAccountFormData({
                                ...accountFormData,
                                credentials: { ...accountFormData.credentials, password: e.target.value },
                              })
                            }
                          />
                        </FormGroup>
                      </Col>
                      <Col md={4}>
                        <FormGroup className="mb-0">
                          <Label className="small fw-semibold text-dark">Sender MSISDN / Mobile <span className="text-danger">*</span></Label>
                          <Input
                            placeholder="e.g. 919876543210"
                            value={accountFormData.settings?.brandMsisdn || accountFormData.credentials?.senderNumber || accountFormData.credentials?.senderMsisdn || ""}
                            onChange={(e) =>
                              setAccountFormData({
                                ...accountFormData,
                                settings: { ...accountFormData.settings, brandMsisdn: e.target.value, clientMsisdn: e.target.value },
                                credentials: { ...accountFormData.credentials, senderNumber: e.target.value, senderMsisdn: e.target.value },
                              })
                            }
                          />
                        </FormGroup>
                      </Col>
                      <Col md={6}>
                        <FormGroup className="mb-0">
                          <Label className="small fw-semibold text-dark">WABA ID (Optional — auto-synced)</Label>
                          <Input
                            placeholder="e.g. 892158596877894"
                            value={accountFormData.settings?.wabaId || ""}
                            onChange={(e) =>
                              setAccountFormData({
                                ...accountFormData,
                                settings: { ...accountFormData.settings, wabaId: e.target.value },
                              })
                            }
                          />
                        </FormGroup>
                      </Col>
                      <Col md={6}>
                        <FormGroup className="mb-0">
                          <Label className="small fw-semibold text-dark">Verified Business Name (Optional)</Label>
                          <Input
                            placeholder="e.g. BeyondSend Pvt Ltd"
                            value={accountFormData.settings?.verifiedName || ""}
                            onChange={(e) =>
                              setAccountFormData({
                                ...accountFormData,
                                settings: { ...accountFormData.settings, verifiedName: e.target.value },
                              })
                            }
                          />
                        </FormGroup>
                      </Col>
                      <Col xs={12}>
                        <FormGroup className="mb-0">
                          <div className="d-flex align-items-center justify-content-between mb-1">
                            <Label className="small fw-semibold text-dark mb-0">JWTAUTH Bearer Token (Route Mobile / WBS)</Label>
                            <Badge color="light" className="text-primary border border-primary border-opacity-25" pill style={{ fontSize: "10px" }}>
                              Optional · Auto-generated
                            </Badge>
                          </div>
                          <Input
                            type="textarea"
                            rows={2}
                            placeholder="Optional — leave empty to auto-generate from User ID & Password on save"
                            value={accountFormData.credentials?.jwtAuth || ""}
                            onChange={(e) =>
                              setAccountFormData({
                                ...accountFormData,
                                credentials: { ...accountFormData.credentials, jwtAuth: e.target.value },
                              })
                            }
                            className="font-monospace small"
                          />
                          <small className="text-muted">
                            Optional when User ID, Password, and Sender MSISDN are entered; automatically fetched &amp; stored on DB.
                          </small>
                        </FormGroup>
                      </Col>
                    </>
                  )}

                  {isMetaModal && (
                    <>
                      <Col md={12}>
                        <FormGroup className="mb-0">
                          <Label className="small fw-semibold text-dark">Meta System User Permanent Access Token <span className="text-danger">*</span></Label>
                          <Input
                            type="password"
                            placeholder="EAAG... (Enter Meta permanent token)"
                            value={accountFormData.credentials?.accessToken || accountFormData.credentials?.token || accountFormData.credentials?.apiKey || ""}
                            onChange={(e) =>
                              setAccountFormData({
                                ...accountFormData,
                                credentials: {
                                  ...accountFormData.credentials,
                                  accessToken: e.target.value,
                                  token: e.target.value,
                                  apiKey: e.target.value,
                                },
                              })
                            }
                          />
                        </FormGroup>
                      </Col>
                      <Col md={4}>
                        <FormGroup className="mb-0">
                          <Label className="small fw-semibold text-dark">Phone Number ID <span className="text-danger">*</span></Label>
                          <Input
                            placeholder="e.g. 102938475610293"
                            value={accountFormData.settings?.phoneNumberId || accountFormData.credentials?.phoneNumberId || ""}
                            onChange={(e) =>
                              setAccountFormData({
                                ...accountFormData,
                                settings: { ...accountFormData.settings, phoneNumberId: e.target.value },
                                credentials: { ...accountFormData.credentials, phoneNumberId: e.target.value },
                              })
                            }
                          />
                        </FormGroup>
                      </Col>
                      <Col md={4}>
                        <FormGroup className="mb-0">
                          <Label className="small fw-semibold text-dark">WABA ID</Label>
                          <Input
                            placeholder="e.g. 892158596877894"
                            value={accountFormData.settings?.wabaId || ""}
                            onChange={(e) =>
                              setAccountFormData({
                                ...accountFormData,
                                settings: { ...accountFormData.settings, wabaId: e.target.value },
                              })
                            }
                          />
                        </FormGroup>
                      </Col>
                      <Col md={4}>
                        <FormGroup className="mb-0">
                          <Label className="small fw-semibold text-dark">Brand Sender MSISDN</Label>
                          <Input
                            placeholder="e.g. 919876543210"
                            value={accountFormData.settings?.brandMsisdn || accountFormData.credentials?.senderMsisdn || ""}
                            onChange={(e) =>
                              setAccountFormData({
                                ...accountFormData,
                                settings: { ...accountFormData.settings, brandMsisdn: e.target.value },
                                credentials: { ...accountFormData.credentials, senderMsisdn: e.target.value },
                              })
                            }
                          />
                        </FormGroup>
                      </Col>
                    </>
                  )}

                  {!isRmlModal && !isMetaModal && (
                    <>
                      <Col md={6}>
                        <FormGroup className="mb-0">
                          <Label className="small fw-semibold text-dark">Sender MSISDN / Mobile Number</Label>
                          <Input
                            placeholder="e.g. 919876543210"
                            value={accountFormData.settings?.brandMsisdn || accountFormData.credentials?.senderMsisdn || ""}
                            onChange={(e) =>
                              setAccountFormData({
                                ...accountFormData,
                                settings: { ...accountFormData.settings, brandMsisdn: e.target.value },
                                credentials: { ...accountFormData.credentials, senderMsisdn: e.target.value },
                              })
                            }
                          />
                        </FormGroup>
                      </Col>
                      <Col md={6}>
                        <FormGroup className="mb-0">
                          <Label className="small fw-semibold text-dark">WABA ID</Label>
                          <Input
                            placeholder="e.g. 892158596877894"
                            value={accountFormData.settings?.wabaId || ""}
                            onChange={(e) =>
                              setAccountFormData({
                                ...accountFormData,
                                settings: { ...accountFormData.settings, wabaId: e.target.value },
                              })
                            }
                          />
                        </FormGroup>
                      </Col>
                      <Col md={6}>
                        <FormGroup className="mb-0">
                          <Label className="small fw-semibold text-dark">Username / Account SID</Label>
                          <Input
                            placeholder="Enter username or SID"
                            value={accountFormData.credentials?.username || ""}
                            onChange={(e) =>
                              setAccountFormData({
                                ...accountFormData,
                                credentials: { ...accountFormData.credentials, username: e.target.value },
                              })
                            }
                          />
                        </FormGroup>
                      </Col>
                      <Col md={6}>
                        <FormGroup className="mb-0">
                          <Label className="small fw-semibold text-dark">Password / API Key / Secret</Label>
                          <Input
                            type="password"
                            placeholder="Enter API key or secret"
                            value={accountFormData.credentials?.apiKey || accountFormData.credentials?.password || ""}
                            onChange={(e) =>
                              setAccountFormData({
                                ...accountFormData,
                                credentials: {
                                  ...accountFormData.credentials,
                                  apiKey: e.target.value,
                                  token: e.target.value,
                                  password: e.target.value,
                                },
                              })
                            }
                          />
                        </FormGroup>
                      </Col>
                    </>
                  )}
                </>
              );
            })()}

            {/* RCS SPECIFIC */}
            {accountModalChannel === "rcs" && (
              <>
                <Col md={6}>
                  <FormGroup className="mb-0">
                    <Label className="small fw-semibold text-dark">RCS Agent ID (Jio / Google)</Label>
                    <Input
                      placeholder="e.g. agent-102948-jio"
                      value={accountFormData.settings?.agentId || ""}
                      onChange={(e) =>
                        setAccountFormData({
                          ...accountFormData,
                          settings: { ...accountFormData.settings, agentId: e.target.value },
                        })
                      }
                    />
                  </FormGroup>
                </Col>
                <Col md={6}>
                  <FormGroup className="mb-0">
                    <Label className="small fw-semibold text-dark">RCS Company Brand Name</Label>
                    <Input
                      placeholder="e.g. InSign Technologies"
                      value={accountFormData.settings?.company || ""}
                      onChange={(e) =>
                        setAccountFormData({
                          ...accountFormData,
                          settings: { ...accountFormData.settings, company: e.target.value },
                        })
                      }
                    />
                  </FormGroup>
                </Col>
                <Col md={6}>
                  <FormGroup className="mb-0">
                    <Label className="small fw-semibold text-dark">RCS User ID / Account</Label>
                    <Input
                      placeholder="e.g. rcs_user_01"
                      value={accountFormData.credentials?.username || accountFormData.credentials?.userId || ""}
                      onChange={(e) =>
                        setAccountFormData({
                          ...accountFormData,
                          credentials: {
                            ...accountFormData.credentials,
                            username: e.target.value,
                            userId: e.target.value,
                          },
                        })
                      }
                    />
                  </FormGroup>
                </Col>
                <Col md={6}>
                  <FormGroup className="mb-0">
                    <Label className="small fw-semibold text-dark">RCS Password / API Key</Label>
                    <Input
                      type="password"
                      placeholder="Enter RCS password or key"
                      value={accountFormData.credentials?.password || accountFormData.credentials?.apiKey || ""}
                      onChange={(e) =>
                        setAccountFormData({
                          ...accountFormData,
                          credentials: {
                            ...accountFormData.credentials,
                            password: e.target.value,
                            apiKey: e.target.value,
                          },
                        })
                      }
                    />
                  </FormGroup>
                </Col>
              </>
            )}

            {/* VOICE SPECIFIC */}
            {accountModalChannel === "voice" && (
              <>
                <Col md={6}>
                  <FormGroup className="mb-0">
                    <Label className="small fw-semibold text-dark">Voice API Username / Account ID</Label>
                    <Input
                      placeholder="e.g. mglitz_voice_user"
                      value={accountFormData.credentials?.username || ""}
                      onChange={(e) =>
                        setAccountFormData({
                          ...accountFormData,
                          credentials: { ...accountFormData.credentials, username: e.target.value },
                        })
                      }
                    />
                  </FormGroup>
                </Col>
                <Col md={6}>
                  <FormGroup className="mb-0">
                    <Label className="small fw-semibold text-dark">Voice API Password / Secret Key</Label>
                    <Input
                      type="password"
                      placeholder="Enter Voice password or key"
                      value={accountFormData.credentials?.password || accountFormData.credentials?.apiKey || ""}
                      onChange={(e) =>
                        setAccountFormData({
                          ...accountFormData,
                          credentials: {
                            ...accountFormData.credentials,
                            password: e.target.value,
                            apiKey: e.target.value,
                          },
                        })
                      }
                    />
                  </FormGroup>
                </Col>
              </>
            )}

            {/* EMAIL SPECIFIC */}
            {accountModalChannel === "email" && (
              <>
                <Col md={8}>
                  <FormGroup className="mb-0">
                    <Label className="small fw-semibold text-dark">SMTP Server Host</Label>
                    <Input
                      placeholder="e.g. smtp.mailgun.org or email-smtp.us-east-1.amazonaws.com"
                      value={accountFormData.settings?.host || ""}
                      onChange={(e) =>
                        setAccountFormData({
                          ...accountFormData,
                          settings: { ...accountFormData.settings, host: e.target.value },
                        })
                      }
                    />
                  </FormGroup>
                </Col>
                <Col md={4}>
                  <FormGroup className="mb-0">
                    <Label className="small fw-semibold text-dark">SMTP Port</Label>
                    <Input
                      type="number"
                      placeholder="587, 465, 25"
                      value={accountFormData.settings?.port || "587"}
                      onChange={(e) =>
                        setAccountFormData({
                          ...accountFormData,
                          settings: { ...accountFormData.settings, port: e.target.value },
                        })
                      }
                    />
                  </FormGroup>
                </Col>
                <Col md={6}>
                  <FormGroup className="mb-0">
                    <Label className="small fw-semibold text-dark">SMTP Username / Auth ID</Label>
                    <Input
                      placeholder="e.g. postmaster@domain.com"
                      value={accountFormData.credentials?.username || ""}
                      onChange={(e) =>
                        setAccountFormData({
                          ...accountFormData,
                          credentials: { ...accountFormData.credentials, username: e.target.value },
                        })
                      }
                    />
                  </FormGroup>
                </Col>
                <Col md={6}>
                  <FormGroup className="mb-0">
                    <Label className="small fw-semibold text-dark">SMTP Password / API Key</Label>
                    <Input
                      type="password"
                      placeholder="Enter SMTP password"
                      value={accountFormData.credentials?.password || ""}
                      onChange={(e) =>
                        setAccountFormData({
                          ...accountFormData,
                          credentials: { ...accountFormData.credentials, password: e.target.value },
                        })
                      }
                    />
                  </FormGroup>
                </Col>
              </>
            )}

            {/* TELEGRAM SPECIFIC */}
            {accountModalChannel === "telegram" && (
              <>
                <Col md={6}>
                  <FormGroup className="mb-0">
                    <Label className="small fw-semibold text-dark">Official Telegram Gateway Token</Label>
                    <Input
                      type="password"
                      placeholder="Enter Gateway token"
                      value={accountFormData.credentials?.token || ""}
                      onChange={(e) =>
                        setAccountFormData({
                          ...accountFormData,
                          credentials: { ...accountFormData.credentials, token: e.target.value },
                        })
                      }
                    />
                  </FormGroup>
                </Col>
                <Col md={6}>
                  <FormGroup className="mb-0">
                    <Label className="small fw-semibold text-dark">Gateway Sender Username</Label>
                    <Input
                      placeholder="e.g. MyBrandSender"
                      value={accountFormData.settings?.senderUsername || ""}
                      onChange={(e) =>
                        setAccountFormData({
                          ...accountFormData,
                          settings: { ...accountFormData.settings, senderUsername: e.target.value },
                        })
                      }
                    />
                  </FormGroup>
                </Col>
                <Col md={6}>
                  <FormGroup className="mb-0">
                    <Label className="small fw-semibold text-dark">Bot Token (@BotFather)</Label>
                    <Input
                      type="password"
                      placeholder="123456789:ABCdefGhIJKlmNoPQRsTUVwxyZ"
                      value={accountFormData.settings?.botToken || ""}
                      onChange={(e) =>
                        setAccountFormData({
                          ...accountFormData,
                          settings: { ...accountFormData.settings, botToken: e.target.value },
                        })
                      }
                    />
                  </FormGroup>
                </Col>
                <Col md={6}>
                  <FormGroup className="mb-0">
                    <Label className="small fw-semibold text-dark">Bot Username</Label>
                    <Input
                      placeholder="e.g. BeyondSendOtpBot"
                      value={accountFormData.settings?.botUsername || ""}
                      onChange={(e) =>
                        setAccountFormData({
                          ...accountFormData,
                          settings: { ...accountFormData.settings, botUsername: e.target.value },
                        })
                      }
                    />
                  </FormGroup>
                </Col>
              </>
            )}

            <Col md={6}>
              <FormGroup check className="p-3 bg-white rounded border mt-2">
                <Input
                  type="checkbox"
                  id="accountActiveCheck"
                  checked={accountFormData.isActive !== false}
                  onChange={(e) => setAccountFormData({
                    ...accountFormData,
                    isActive: e.target.checked,
                    isPrimary: e.target.checked ? accountFormData.isPrimary : false,
                  })}
                />
                <Label check for="accountActiveCheck" className="small fw-bold text-dark mb-0">
                  Enable this provider account
                </Label>
              </FormGroup>
            </Col>
            <Col md={6}>
              <FormGroup className="p-3 bg-white rounded border mt-2">
                <Label for="accountStatus" className="small fw-bold text-dark">Account verification status</Label>
                <Input
                  id="accountStatus"
                  type="select"
                  value={accountFormData.status}
                  onChange={(e) => setAccountFormData({
                    ...accountFormData,
                    status: e.target.value,
                    isPrimary: e.target.value === "ACTIVE" ? accountFormData.isPrimary : false,
                  })}
                >
                  <option value="PENDING">Pending</option>
                  <option value="ACTIVE">Active / verified</option>
                  <option value="INACTIVE">Inactive</option>
                  <option value="FAILED">Failed verification</option>
                </Input>
              </FormGroup>
            </Col>

            {/* PRIMARY SELECTION CHECKBOX */}
            {(providersByChannel[
              accountModalChannel === "email"
                ? "EMAIL"
                : accountModalChannel.toUpperCase()
            ] || [])
              .find((provider) => provider.code.toLowerCase() === accountFormData.providerCode.toLowerCase())
              ?.credentialSchema
              ?.filter((field) =>
                accountModalChannel !== "whatsapp" ||
                !["username", "password", "jwtAuth", "senderNumber", "wabaId", "accessToken", "phoneNumberId"].includes(field.name)
              )
              ?.map((field) => (
                <Col md={field.type === "textarea" ? 12 : 6} key={field.name}>
                  <FormGroup className="mb-0">
                    <Label className="small fw-semibold text-dark" for={`dynamic-credential-${field.name}`}>
                      {field.label || field.name}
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
                        <option value="">Select {field.label || field.name}</option>
                        {(field.options || []).map((option) => (
                          <option key={option} value={option}>{option}</option>
                        ))}
                      </Input>
                    ) : (
                      <Input
                        id={`dynamic-credential-${field.name}`}
                        type={field.type === "textarea" ? "textarea" : field.secret ? "password" : field.type || "text"}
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

            {/* PRIMARY SELECTION CHECKBOX */}
            <Col xs={12}>
              <FormGroup check className="p-3 bg-white rounded border mt-2">
                <Input
                  type="checkbox"
                  id="accountPrimaryCheck"
                  checked={accountFormData.isPrimary}
                  disabled={accountFormData.isActive === false || accountFormData.status !== "ACTIVE"}
                  onChange={(e) => setAccountFormData({ ...accountFormData, isPrimary: e.target.checked })}
                />
                <Label check for="accountPrimaryCheck" className="small fw-bold text-dark mb-0">
                  ⭐ Set this as the Primary Gateway for {accountModalChannel.toUpperCase()}
                </Label>
                <p className="text-muted mb-0 mt-1" style={{ fontSize: "11px" }}>
                  The entire system, templates, and outbound message dispatch will operate according to this primary account.
                </p>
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