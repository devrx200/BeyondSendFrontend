import { useState, useEffect, useMemo } from "react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table } from "@/components/ui/table";
import { Modal, ModalHeader, ModalBody, ModalFooter } from "@/components/ui/dialog";
import { FormGroup, Label } from "@/components/ui/form";
import { Input, InputGroup, InputGroupText } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Row, Col } from "@/components/ui/grid";
import { Spinner, Alert } from "@/components/ui/feedback";
import {
  Plus as FaPlus,
  Search as FaSearch,
  SquarePen as FaEdit,
  Trash as FaTrash,
  Smartphone as FaMobileAlt,
  RefreshCw as FaSyncAlt,
  ExternalLink as FaExternalLinkAlt,
  Phone as FaPhone,
  Copy as FaCopy,
  Reply as FaReply,
  Image as FaImage,
  Video as FaVideo,
  FileText as FaFileAlt,
  Info as FaInfoCircle,
  Save as FaSave,
  Send as FaPaperPlane,
  ShieldCheck as FaShieldAlt,
  Bolt as FaBolt,
  X as FaTimes,
  CircleCheck as FaCheckCircle,
  TriangleAlert as FaExclamationTriangle,
  Clock as FaClock,
  Undo as FaUndo,
  Calendar as FaCalendarAlt,
  Upload as FaUpload
} from "lucide-react";
import {
  WhatsappMark as FaWhatsapp
} from "@/components/common/BrandMarks";
import apiClient, { BASE_HOST, getApiResponseData } from "@apiService";
import { useToast, ToastContainer, wpSwal, Swal } from "../../../utilities/WPToast";
import { isAdminOrDevOps } from "../../../utilities/authRole";
import { PageLoader } from "@/components";
import {
  WhatsappCarouselBuilder,
  WhatsappCarouselPreview,
  createEmptyCarouselCard,
} from "@/components/common/WhatsappCarouselBuilder";

/* ─────────────────────────────────────────────────────────────
 * Supported Meta WhatsApp template languages
 * ───────────────────────────────────────────────────────────── */
const META_WHATSAPP_LANGUAGES = [
  // Primary Indian & Common CPaaS Languages
  { code: "en_US", name: "English (US)", native: "English (US)" },
  { code: "en_GB", name: "English (UK)", native: "English (UK)" },
  { code: "hi", name: "Hindi", native: "हिन्दी" },
  { code: "bn", name: "Bengali", native: "বাংলা" },
  { code: "te", name: "Telugu", native: "తెలుగు" },
  { code: "mr", name: "Marathi", native: "मराठी" },
  { code: "ta", name: "Tamil", native: "தமிழ்" },
  { code: "gu", name: "Gujarati", native: "ગુજરાતી" },
  { code: "kn", name: "Kannada", native: "ಕನ್ನಡ" },
  { code: "ml", name: "Malayalam", native: "മലയാളം" },
  { code: "pa", name: "Punjabi", native: "ਪੰਜਾਬੀ" },
  { code: "ur", name: "Urdu", native: "اردو" },
  // Global Meta WhatsApp Languages
  { code: "ar", name: "Arabic", native: "العربية" },
  { code: "es", name: "Spanish", native: "Español" },
  { code: "es_ES", name: "Spanish (Spain)", native: "Español (España)" },
  { code: "es_MX", name: "Spanish (Mexico)", native: "Español (México)" },
  { code: "es_AR", name: "Spanish (Argentina)", native: "Español (Argentina)" },
  { code: "pt_BR", name: "Portuguese (Brazil)", native: "Português (Brasil)" },
  { code: "pt_PT", name: "Portuguese (Portugal)", native: "Português (Portugal)" },
  { code: "id", name: "Indonesian", native: "Bahasa Indonesia" },
  { code: "fr", name: "French", native: "Français" },
  { code: "de", name: "German", native: "Deutsch" },
  { code: "it", name: "Italian", native: "Italiano" },
  { code: "ja", name: "Japanese", native: "日本語" },
  { code: "ko", name: "Korean", native: "한국어" },
  { code: "ru", name: "Russian", native: "Русский" },
  { code: "tr", name: "Turkish", native: "Türkçe" },
  { code: "vi", name: "Vietnamese", native: "Tiếng Việt" },
  { code: "zh_CN", name: "Chinese (Simplified)", native: "简体中文" },
  { code: "zh_TW", name: "Chinese (Traditional)", native: "繁體中文" },
  { code: "af", name: "Afrikaans", native: "Afrikaans" },
  { code: "sq", name: "Albanian", native: "Shqip" },
  { code: "az", name: "Azerbaijani", native: "Azərbaycan" },
  { code: "bg", name: "Bulgarian", native: "Български" },
  { code: "ca", name: "Catalan", native: "Català" },
  { code: "hr", name: "Croatian", native: "Hrvatski" },
  { code: "cs", name: "Czech", native: "Čeština" },
  { code: "da", name: "Danish", native: "Dansk" },
  { code: "nl", name: "Dutch", native: "Nederlands" },
  { code: "et", name: "Estonian", native: "Eesti" },
  { code: "fil", name: "Filipino", native: "Filipino" },
  { code: "fi", name: "Finnish", native: "Suomi" },
  { code: "el", name: "Greek", native: "Ελληνικά" },
  { code: "he", name: "Hebrew", native: "עבריت" },
  { code: "hu", name: "Hungarian", native: "Magyar" },
  { code: "ga", name: "Irish", native: "Gaeilge" },
  { code: "kk", name: "Kazakh", native: "Қазақ тілі" },
  { code: "lo", name: "Lao", native: "ລາວ" },
  { code: "lv", name: "Latvian", native: "Latviešu" },
  { code: "lt", name: "Lithuanian", native: "Lietuvių" },
  { code: "mk", name: "Macedonian", native: "Македонски" },
  { code: "ms", name: "Malay", native: "Bahasa Melayu" },
  { code: "nb", name: "Norwegian", native: "Norsk bokmål" },
  { code: "fa", name: "Persian", native: "فارسی" },
  { code: "pl", name: "Polish", native: "Polski" },
  { code: "ro", name: "Romanian", native: "Română" },
  { code: "sr", name: "Serbian", native: "Српски" },
  { code: "sk", name: "Slovak", native: "Slovenčina" },
  { code: "sl", name: "Slovenian", native: "Slovenščina" },
  { code: "sw", name: "Swahili", native: "Kiswahili" },
  { code: "sv", name: "Swedish", native: "Svenska" },
  { code: "th", name: "Thai", native: "ไทย" },
  { code: "uk", name: "Ukrainian", native: "Українська" },
  { code: "uz", name: "Uzbek", native: "Oʻzbekcha" },
  { code: "zu", name: "Zulu", native: "isiZulu" }
];

const DRAFT_STORAGE_KEY = "beyondsend_wa_template_draft";

/* ── Status Badge Renderer ── */
const renderStatusBadge = (status) => {
  const s = String(status || "UNKNOWN").toUpperCase();
  if (s === "APPROVED" || s === "ACTIVE") {
    return (
      <span className="badge tw:rounded-full! bg-success text-white tw:font-bold! tw:px-2! tw:py-1! tw:uppercase! tw:whitespace-nowrap! tw:inline-flex! tw:items-center! tw:gap-1!" style={{ fontSize: "10.5px", letterSpacing: "0.3px" }}>
        <FaCheckCircle size={10} /> APPROVED
      </span>
    );
  }
  if (s === "REJECTED" || s === "FAILED") {
    return (
      <span className="badge tw:rounded-full! bg-danger text-white tw:font-bold! tw:px-2! tw:py-1! tw:uppercase! tw:whitespace-nowrap! tw:inline-flex! tw:items-center! tw:gap-1!" style={{ fontSize: "10.5px", letterSpacing: "0.3px" }}>
        <FaTimes size={10} /> REJECTED
      </span>
    );
  }
  if (s === "PENDING" || s === "PENDING_APPROVAL" || s === "SUBMITTED" || s === "UNDER_REVIEW") {
    return (
      <span className="badge tw:rounded-full! bg-warning text-dark tw:font-bold! tw:px-2! tw:py-1! tw:uppercase! tw:whitespace-nowrap! tw:inline-flex! tw:items-center! tw:gap-1!" style={{ fontSize: "10.5px", letterSpacing: "0.3px" }}>
        <FaClock size={10} /> PENDING
      </span>
    );
  }
  if (s === "DRAFT") {
    return (
      <span className="badge tw:rounded-full! bg-secondary text-white tw:font-bold! tw:px-2! tw:py-1! tw:uppercase! tw:whitespace-nowrap! tw:inline-flex! tw:items-center! tw:gap-1!" style={{ fontSize: "10.5px", letterSpacing: "0.3px" }}>
        <FaSave size={10} /> DRAFT
      </span>
    );
  }
  return (
    <span className="badge tw:rounded-full! bg-secondary text-white tw:font-bold! tw:px-2! tw:py-1! tw:uppercase! tw:whitespace-nowrap!" style={{ fontSize: "10.5px" }}>
      {s}
    </span>
  );
};

/* ── WhatsApp Text Formatter (*bold*, _italic_, ~strike~) ── */
const renderFormattedText = (rawText = "") => {
  if (!rawText) return "";
  return rawText
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
    .replace(/\*([^*]+)\*/g, "<strong>$1</strong>")
    .replace(/_([^_]+)_/g, "<em>$1</em>")
    .replace(/~([^~]+)~/g, "<del>$1</del>")
    .replace(/```([^`]+)```/g, "<code class='bg-light tw:px-1! tw:rounded-md! text-dark'>$1</code>");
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
      hour12: true,
    });
    return { date, time };
  } catch {
    return { date: "—", time: "" };
  }
};

const WhatsappTemplates = () => {
  const { toasts, toast } = useToast();

  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [btnLoading, setBtnLoading] = useState(false);
  const [syncingProvider, setSyncingProvider] = useState(false);

  // Filters & Search
  const [search, setSearch] = useState("");
  const [filterCat, setFilterCat] = useState("ALL");
  const [filterStatus, setFilterStatus] = useState("ALL");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [primaryProvider, setPrimaryProvider] = useState("");
  const [primaryConfigId, setPrimaryConfigId] = useState("");
  const [primaryConfigName, setPrimaryConfigName] = useState("");
  const [primarySenderNumber, setPrimarySenderNumber] = useState("");

  // Backend Pagination State
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  // Modals
  const [modal, setModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [previewTemplate, setPreviewTemplate] = useState(null);

  // Language quick search in modal
  const [mediaLibraryOpen, setMediaLibraryOpen] = useState(false);
  const [mediaLibraryFiles, setMediaLibraryFiles] = useState([]);
  const [mediaLibraryLoading, setMediaLibraryLoading] = useState(false);
  const [headerFileUploading, setHeaderFileUploading] = useState(false);
  const [mediaTargetCardIdx, setMediaTargetCardIdx] = useState(null);
  const [uploadingCardIdx, setUploadingCardIdx] = useState(-1);

  // Form State
  const initialForm = {
    name: "",
    category: "MARKETING",
    templateType: "STANDARD",
    channelCategoryCode: "WA_MARKETING",
    language: "en_US",
    provider: "",
    wabaTemplateId: "",
    headerType: "NONE",
    headerContent: "",
    mediaUrl: "",
    body: "",
    footer: "",
    buttons: [],
    carouselCards: [
      createEmptyCarouselCard("IMAGE"),
      createEmptyCarouselCard("IMAGE"),
    ],
    // Authentication (OTP) options
    otpType: "COPY_CODE",
    addSecurityRecommendation: true,
    codeExpirationMinutes: 5,
    messageSendTtlSeconds: 60,
    packageName: "",
    signatureHash: "",
    otpButtonText: "Copy Code",
    autofillText: "Autofill",
    // Limited-Time Offer options
    limitedTimeOffer: {
      enabled: false,
      text: "",
      hasExpiration: true,
    },
    status: "DRAFT"
  };

  const [form, setForm] = useState(initialForm);

  const [sampleVariables, setSampleVariables] = useState({});

  // Track if a local auto-saved draft exists
  const [hasSavedDraft, setHasSavedDraft] = useState(false);

  // Fetch templates from backend with server-side pagination & filtering
  const fetchTemplates = async (newPage = page, newLimit = limit, overrideFilters = {}) => {
    try {
      setLoading(true);
      const activeSearch = overrideFilters.search !== undefined ? overrideFilters.search : search;
      const activeCat = overrideFilters.filterCat !== undefined ? overrideFilters.filterCat : filterCat;
      const activeStatus = overrideFilters.filterStatus !== undefined ? overrideFilters.filterStatus : filterStatus;
      const activeFrom = overrideFilters.fromDate !== undefined ? overrideFilters.fromDate : fromDate;
      const activeTo = overrideFilters.toDate !== undefined ? overrideFilters.toDate : toDate;

      const params = {
        page: newPage,
        limit: newLimit,
      };
      if (activeSearch && activeSearch.trim()) params.search = activeSearch.trim();
      if (activeCat && activeCat !== "ALL") params.category = activeCat;
      if (activeStatus && activeStatus !== "ALL") params.status = activeStatus;
      if (activeFrom) params.fromDate = activeFrom;
      if (activeTo) params.toDate = activeTo;

      const res = await apiClient.get("/whatsapp/templates/list", { params });
      const responseBody = res?.success !== undefined
        ? res
        : res?.data?.success !== undefined
        ? res.data
        : res;
      const responseData = getApiResponseData(res);
      const list = Array.isArray(responseData) ? responseData : [];

      const primaryProv = responseBody?.primaryProvider || "";
      const primaryCfgId = responseBody?.primaryConfigId || "";
      const primaryCfgName = responseBody?.primaryConfigName || "";
      const primarySender = responseBody?.primarySenderNumber || "";
      const pagination = responseBody?.pagination;
      const total = res?.total ?? (pagination?.total ?? (Array.isArray(list) ? list.length : 0));
      const tPages = pagination?.totalPages ?? Math.max(1, Math.ceil(total / newLimit));

      setTemplates(Array.isArray(list) ? list : []);
      setTotalCount(total);
      setTotalPages(tPages || 1);
      setPage(newPage);
      setPrimaryProvider(primaryProv);
      setPrimaryConfigId(primaryCfgId);
      setPrimaryConfigName(primaryCfgName);
      setPrimarySenderNumber(primarySender);
    } catch (err) {
      console.error("Fetch WhatsApp templates error:", err);
      toast.error(err?.response?.data?.message || err?.message || "Failed to load WhatsApp templates");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // Check local draft
    try {
      const saved = localStorage.getItem(DRAFT_STORAGE_KEY);
      if (saved) setHasSavedDraft(true);
    } catch {
      // ignore
    }
  }, []);

  const fetchMediaLibrary = async () => {
    setMediaLibraryLoading(true);
    try {
      const res = await apiClient.get("/files/list");
      setMediaLibraryFiles(Array.isArray(res?.data?.data) ? res.data.data : []);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to load media library");
      setMediaLibraryFiles([]);
    } finally {
      setMediaLibraryLoading(false);
    }
  };

  const openMediaLibrary = (cardIdx = null) => {
    setMediaTargetCardIdx(cardIdx);
    setMediaLibraryOpen(true);
    fetchMediaLibrary();
  };

  const toAbsoluteMediaUrl = (filePath) => {
    const path = String(filePath || "").trim();
    if (/^https?:\/\//i.test(path)) return path;
    if (!path) return "";
    return `${String(BASE_HOST || "").replace(/\/$/, "")}${path.startsWith("/") ? "" : "/"}${path}`;
  };

  const selectLibraryMedia = (file) => {
    const url = toAbsoluteMediaUrl(file?.filePath);
    if (!url) return;
    if (mediaTargetCardIdx !== null && mediaTargetCardIdx >= 0) {
      setForm((previous) => ({
        ...previous,
        carouselCards: (previous.carouselCards || []).map((card, i) =>
          i === mediaTargetCardIdx ? { ...card, mediaUrl: url } : card
        ),
      }));
    } else {
      setForm((previous) => ({ ...previous, mediaUrl: url }));
    }
    setMediaTargetCardIdx(null);
    setMediaLibraryOpen(false);
  };

  const uploadCarouselCardMedia = async (event, cardIdx, headerType) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const expectedType = String(headerType || "IMAGE").toUpperCase();
    const extension = file.name.split(".").pop()?.toLowerCase();
    const allowed =
      (expectedType === "IMAGE" && ["jpg", "jpeg", "png", "gif", "webp"].includes(extension)) ||
      (expectedType === "VIDEO" && ["mp4", "mov", "webm", "3gp"].includes(extension));
    if (!allowed) {
      toast.error(`Select a valid ${expectedType.toLowerCase()} file for Card ${cardIdx + 1}.`);
      return;
    }
    const formData = new FormData();
    formData.append("file", file);
    formData.append("fileName", file.name.replace(/\.[^/.]+$/, ""));
    setUploadingCardIdx(cardIdx);
    try {
      const res = await apiClient.post("/files/upload", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      const uploaded = getApiResponseData(res);
      const url = toAbsoluteMediaUrl(uploaded?.filePath);
      if (!url) throw new Error("Uploaded media did not return a usable URL.");
      setForm((previous) => ({
        ...previous,
        carouselCards: (previous.carouselCards || []).map((card, i) =>
          i === cardIdx ? { ...card, mediaUrl: url } : card
        ),
      }));
      toast.success(`Card ${cardIdx + 1} media uploaded.`);
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || "Card media upload failed.");
    } finally {
      setUploadingCardIdx(-1);
    }
  };

  const uploadHeaderMedia = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const expectedType = String(form.headerType).toUpperCase();
    const extension = file.name.split(".").pop()?.toLowerCase();
    const allowed =
      (expectedType === "IMAGE" && ["jpg", "jpeg", "png", "gif", "webp"].includes(extension)) ||
      (expectedType === "VIDEO" && ["mp4", "mov", "webm", "3gp"].includes(extension)) ||
      (expectedType === "DOCUMENT" && ["pdf"].includes(extension));
    if (!allowed) {
      toast.error(`Select a valid ${expectedType.toLowerCase()} file.`);
      return;
    }
    if (file.size > 100 * 1024 * 1024) {
      toast.error("Media file must be 100 MB or smaller.");
      return;
    }
    const formData = new FormData();
    formData.append("file", file);
    formData.append("fileName", file.name.replace(/\.[^/.]+$/, ""));
    setHeaderFileUploading(true);
    try {
      const res = await apiClient.post("/files/upload", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      const uploaded = getApiResponseData(res);
      const url = toAbsoluteMediaUrl(uploaded?.filePath);
      if (!url) throw new Error("Uploaded media did not return a usable URL.");
      setForm((previous) => ({ ...previous, mediaUrl: url }));
      toast.success("Header media uploaded successfully.");
      await fetchMediaLibrary();
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || "Header media upload failed.");
    } finally {
      setHeaderFileUploading(false);
    }
  };

  // Debounced fetch on filter/search change
  useEffect(() => {
    const timer = setTimeout(() => {
      fetchTemplates(1, limit);
    }, 350);
    return () => clearTimeout(timer);
  }, [search, filterCat, filterStatus, fromDate, toDate]);

  const handlePageChange = (newPage) => {
    if (newPage < 1 || newPage > totalPages || newPage === page) return;
    fetchTemplates(newPage, limit);
  };

  const handleLimitChange = (newLimit) => {
    setLimit(newLimit);
    fetchTemplates(1, newLimit);
  };

  const handleResetFilters = () => {
    setSearch("");
    setFilterCat("ALL");
    setFilterStatus("ALL");
    setFromDate("");
    setToDate("");
    fetchTemplates(1, limit, {
      search: "",
      filterCat: "ALL",
      filterStatus: "ALL",
      fromDate: "",
      toDate: ""
    });
  };

  // Detect placeholders {{1}}, {{2}} in body and header
  const detectedVariables = useMemo(() => {
    const textToScan = `${form.headerContent || ""} ${form.body || ""}`;
    const matches = textToScan.match(/\{\{(\d+)\}\}/g) || [];
    const uniqueNums = Array.from(new Set(matches.map((m) => m.replace(/[{}]/g, "")))).sort(
      (a, b) => Number(a) - Number(b)
    );
    return uniqueNums;
  }, [form.body, form.headerContent]);

  // Real-time preview text with variables replaced
  const renderedBodyText = useMemo(() => {
    let replaced = form.body || "";
    detectedVariables.forEach((num) => {
      const regex = new RegExp(`\\{\\{${num}\\}\\}`, "g");
      const sampleVal = sampleVariables[num] || `{{${num}}}`;
      replaced = replaced.replace(regex, sampleVal);
    });
    return replaced;
  }, [form.body, detectedVariables, sampleVariables]);

  const renderedHeaderText = useMemo(() => {
    let replaced = form.headerContent || "";
    detectedVariables.forEach((num) => {
      const regex = new RegExp(`\\{\\{${num}\\}\\}`, "g");
      const sampleVal = sampleVariables[num] || `{{${num}}}`;
      replaced = replaced.replace(regex, sampleVal);
    });
    return replaced;
  }, [form.headerContent, detectedVariables, sampleVariables]);

  // Meta Compliance Validations (wa req.pdf guidelines)
  const metaCompliance = useMemo(() => {
    const checks = [];
    const nameValid = /^[a-z0-9_]+$/.test(form.name) && form.name.length >= 2;
    checks.push({
      label: "Name Format (lowercase alphanumeric & underscores)",
      valid: nameValid,
      critical: true,
      message: nameValid ? "Identifier matches Meta format" : "Must be lowercase letters, numbers & underscores only"
    });

    const bodyValid = form.body.trim().length > 0 && form.body.length <= 1024;
    checks.push({
      label: "Body Length (1 – 1024 chars)",
      valid: bodyValid,
      critical: true,
      message: `${form.body.length}/1024 characters`
    });

    // Check consecutive variables e.g. {{1}}{{2}}
    const hasConsecutiveVars = /\{\{\d+\}\}\s*\{\{\d+\}\}/.test(form.body);
    checks.push({
      label: "Variable Spacing (No consecutive variables)",
      valid: !hasConsecutiveVars,
      critical: true,
      message: hasConsecutiveVars
        ? "Meta rejects {{1}}{{2}} without text in between"
        : "Dynamic placeholders properly formatted"
    });

    // Marketing opt-out check
    if (form.category === "MARKETING") {
      const optOutInFooter = /(stop|unsubscribe|opt-out|optout)/i.test(form.footer || "");
      const optOutInBtn = form.buttons.some((b) => /(stop|unsubscribe)/i.test(b.text || b.value || ""));
      const hasOptOut = optOutInFooter || optOutInBtn;
      checks.push({
        label: "Marketing Opt-Out Option (Meta Requirement)",
        valid: hasOptOut,
        critical: false,
        message: hasOptOut
          ? "Opt-out keyword included (STOP/Unsubscribe)"
          : "Recommended: Add opt-out disclaimer or button for Meta Marketing compliance"
      });
    }

    // Meta Text Header restrictions: no emojis, newlines, or asterisks
    if (form.templateType !== "CAROUSEL" && form.headerType === "TEXT" && form.headerContent?.trim()) {
      const hasInvalidHeaderChar = /[\u{1F600}-\u{1F64F}\u{1F300}-\u{1F5FF}\u{1F680}-\u{1F6FF}\u{1F700}-\u{1F77F}\u{1F780}-\u{1F7FF}\u{1F800}-\u{1F8FF}\u{1F900}-\u{1F9FF}\u{1FA00}-\u{1FA6F}\u{1FA70}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{1F1E6}-\u{1F1FF}\r\n*]/gu.test(form.headerContent);
      checks.push({
        label: "Header Text Format (No emojis or newlines)",
        valid: !hasInvalidHeaderChar,
        critical: true,
        message: hasInvalidHeaderChar
          ? "Meta rejects emojis & asterisks in Text Header. Emojis belong in Body."
          : "Header complies with Meta text rules"
      });
    }

    // Carousel compliance rules
    if (form.templateType === "CAROUSEL") {
      const cards = Array.isArray(form.carouselCards) ? form.carouselCards : [];
      const countOk = cards.length >= 2 && cards.length <= 10;
      const mediaOk = cards.every((c) => Boolean(String(c.mediaUrl || "").trim()));
      const bodyOk = cards.every((c) => c.body?.trim().length > 0 && c.body.length <= 160);
      checks.push({
        label: "Carousel Cards Count (2 – 10 cards)",
        valid: countOk,
        critical: true,
        message: `${cards.length}/10 cards configured`
      });
      checks.push({
        label: "Carousel Media & Body (all cards)",
        valid: mediaOk && bodyOk,
        critical: true,
        message: mediaOk && bodyOk
          ? "Every card has media URL and valid body text (≤160 chars)"
          : "Every card needs a media URL and body text (max 160 chars)"
      });
    }

    // Limited-Time Offer rules
    if (form.templateType === "LIMITED_TIME_OFFER") {
      const textLen = String(form.limitedTimeOffer?.text || "").trim().length;
      checks.push({
        label: "LTO Offer Text (1 – 16 chars, MARKETING only)",
        valid: textLen > 0 && textLen <= 16 && form.category === "MARKETING",
        critical: true,
        message: textLen > 0 && textLen <= 16 ? `${textLen}/16 chars` : "Required (max 16 chars, MARKETING category)"
      });
    }

    // Authentication (OTP) rules
    if (form.templateType === "AUTHENTICATION" || form.category === "AUTHENTICATION") {
      const needsAndroid = ["ONE_TAP", "ZERO_TAP"].includes(form.otpType);
      const androidOk = !needsAndroid || (Boolean(form.packageName?.trim()) && Boolean(form.signatureHash?.trim()));
      checks.push({
        label: `OTP Config (${form.otpType})`,
        valid: androidOk,
        critical: needsAndroid,
        message: androidOk
          ? `Ready (${form.otpType})`
          : "Package Name and 11-char Signature Hash required"
      });
    }

    return checks;
  }, [form]);

  // Open modal handler
  const handleOpenModal = (t = null) => {
    if (t) {
      setEditingId(t._id);
      setForm({
        name: t.name || "",
        category: t.category || "MARKETING",
        templateType: t.templateType || (Array.isArray(t.carouselCards) && t.carouselCards.length > 0 ? "CAROUSEL" : t.category === "AUTHENTICATION" ? "AUTHENTICATION" : "STANDARD"),
        channelCategoryCode: t.channelCategoryCode || `WA_${t.category || "MARKETING"}`,
        language: t.language || "en_US",
        provider: isAdminOrDevOps() ? (t.provider || primaryProvider || "") : "",
        wabaTemplateId: t.wabaTemplateId || t.providerTemplateId || "",
        headerType: t.headerType || t.header?.type || "NONE",
        headerContent: t.headerText || t.header?.text || t.headerContent || "",
        mediaUrl: (() => {
          const candidate = String(t.mediaUrl || t.header?.mediaUrl || "").trim();
          if (/^https?:\/\//i.test(candidate)) return candidate;
          return candidate
            ? `${String(BASE_HOST || "").replace(/\/$/, "")}${candidate.startsWith("/") ? "" : "/"}${candidate}`
            : "";
        })(),
        body: t.body || "",
        footer: typeof t.footer === "object" ? t.footer?.text || "" : t.footer || "",
        buttons: Array.isArray(t.buttons) && t.buttons.length
          ? t.buttons.map((b) => ({
              type: b.type || "QUICK_REPLY",
              text: b.text || "",
              value: b.url || b.phoneNumber || b.payload || b.code || b.value || "",
              urlExample: Array.isArray(b.example) ? b.example[0] || "" : "",
              code: b.code || "",
              flowId: b.flowId || "",
              flowAction: b.flowAction || "navigate",
              navigateScreen: b.navigateScreen || "",
            }))
          : [],
        carouselCards: Array.isArray(t.carouselCards) && t.carouselCards.length >= 2
          ? t.carouselCards.map((c) => ({
              headerType: c.headerType || "IMAGE",
              mediaUrl: c.mediaUrl || "",
              body: c.body || "",
              bodyExample: Array.isArray(c.bodyExample) ? c.bodyExample : [],
              buttons: Array.isArray(c.buttons)
                ? c.buttons.map((b) => ({
                    type: b.type || "QUICK_REPLY",
                    text: b.text || "",
                    value: b.url || b.phoneNumber || b.payload || b.value || "",
                    url: b.url || "",
                    phoneNumber: b.phoneNumber || "",
                    payload: b.payload || "",
                  }))
                : [],
            }))
          : [createEmptyCarouselCard("IMAGE"), createEmptyCarouselCard("IMAGE")],
        otpType: t.otpType || "COPY_CODE",
        addSecurityRecommendation: t.addSecurityRecommendation !== false,
        codeExpirationMinutes: t.codeExpirationMinutes || 5,
        messageSendTtlSeconds: t.messageSendTtlSeconds || 60,
        packageName: t.packageName || "",
        signatureHash: t.signatureHash || "",
        otpButtonText: t.buttons?.[0]?.text || "Copy Code",
        autofillText: t.buttons?.[0]?.autofillText || "Autofill",
        limitedTimeOffer: {
          enabled: t.limitedTimeOffer?.enabled === true,
          text: t.limitedTimeOffer?.text || "",
          hasExpiration: t.limitedTimeOffer?.hasExpiration !== false,
        },
        status: t.status || "UNKNOWN"
      });
      const templateVariables = Array.from(
        new Set((`${t.headerText || t.header?.text || t.headerContent || ""} ${t.body || ""}`.match(/\{\{(\d+)\}\}/g) || [])
          .map((match) => match.replace(/[{}]/g, "")))
      ).sort((a, b) => Number(a) - Number(b));
      const examples = Array.isArray(t.bodyExample) ? t.bodyExample : [];
      setSampleVariables(
        Object.fromEntries(templateVariables.map((num, index) => [num, examples[index] || ""]))
      );
    } else {
      setEditingId(null);
      setForm({
        ...initialForm,
        provider: isAdminOrDevOps() ? (primaryProvider || "") : ""
      });
      setSampleVariables({});
    }
    setModal(true);
  };

  // Restore Draft from localStorage
  const handleRestoreDraft = () => {
    try {
      const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        setForm(parsed.form || parsed);
        setSampleVariables(parsed.sampleVariables || {});
        setEditingId(null);
        setModal(true);
        toast.info("Restored draft template from your session!");
      }
    } catch {
      toast.error("Could not restore saved draft.");
    }
  };

  // Discard Local Draft
  const handleClearDraft = () => {
    localStorage.removeItem(DRAFT_STORAGE_KEY);
    setHasSavedDraft(false);
    toast.info("Cleared local draft session.");
  };

  // Save template (supports Save as Draft or Submit for Meta Approval)
  const handleSave = async (submitType = "SUBMIT_META") => {
    if (!form.name.trim()) {
      toast.warning("Please provide a Template Identifier Name.");
      return;
    }
    if (!/^[a-z0-9_]+$/.test(form.name.trim())) {
      toast.warning("Template Name must contain only lowercase letters, numbers, and underscores.");
      return;
    }
    if (!form.body.trim()) {
      toast.warning("Message Body Text is required by Meta.");
      return;
    }

    if (submitType !== "DRAFT" && form.templateType !== "AUTHENTICATION") {
      const missingExamples = detectedVariables.filter(
        (num) => !String(sampleVariables[num] || "").trim()
      );
      if (missingExamples.length > 0) {
        toast.warning(`Please enter sample values for variables: ${missingExamples.map((num) => `{{${num}}}`).join(", ")}.`);
        return;
      }

      if (form.templateType !== "CAROUSEL") {
        const incompleteButtons = form.buttons.some((button) => {
          if (!String(button.text || "").trim()) return true;
          return ["URL", "PHONE_NUMBER", "COPY_CODE"].includes(button.type) &&
            !String(button.value || "").trim();
        });
        if (incompleteButtons) {
          toast.warning("Complete each action button label and required value before submitting.");
          return;
        }
      }
    }

    if (
      submitType !== "DRAFT" &&
      form.headerType === "TEXT" &&
      /[\u{1F600}-\u{1F64F}\u{1F300}-\u{1F5FF}\u{1F680}-\u{1F6FF}\u{1F700}-\u{1F77F}\u{1F780}-\u{1F7FF}\u{1F800}-\u{1F8FF}\u{1F900}-\u{1F9FF}\u{1FA00}-\u{1FA6F}\u{1FA70}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{1F1E6}-\u{1F1FF}\r\n*]/gu.test(form.headerContent || "")
    ) {
      toast.warning("Meta does not allow emojis or special characters in the Text Header. Please remove the emoji from the header (you can keep emojis in the message body).");
      return;
    }

    const isDraft = submitType === "DRAFT";
    const targetStatus = isDraft ? "DRAFT" : "PENDING_APPROVAL";

    try {
      setBtnLoading(true);

      const isAuth = form.templateType === "AUTHENTICATION" || form.category === "AUTHENTICATION";
      const isCarousel = form.templateType === "CAROUSEL";
      const isLto = form.templateType === "LIMITED_TIME_OFFER";

      const normalizedButtons = isAuth
        ? [
            {
              type: "OTP",
              otpType: form.otpType || "COPY_CODE",
              text: form.otpButtonText || "Copy Code",
              autofillText: form.autofillText || "Autofill",
              packageName: form.packageName || "",
              signatureHash: form.signatureHash || "",
            },
          ]
        : (form.buttons || []).map((b) => ({
            type: b.type || "QUICK_REPLY",
            text: b.text || "",
            url: b.type === "URL" ? b.value || b.url || "" : "",
            example: b.type === "URL" && b.urlExample ? [b.urlExample] : [],
            phoneNumber: b.type === "PHONE_NUMBER" ? b.value || b.phoneNumber || "" : "",
            payload: b.type === "QUICK_REPLY" ? b.value || b.payload || b.text || "" : "",
            code: b.type === "COPY_CODE" ? b.code || b.value || "" : "",
            flowId: b.type === "FLOW" ? b.flowId || "" : "",
            flowAction: b.type === "FLOW" ? b.flowAction || "navigate" : "",
            navigateScreen: b.type === "FLOW" ? b.navigateScreen || "" : "",
            value: b.value || ""
          }));

      const normalizedCarouselCards = isCarousel
        ? (form.carouselCards || []).map((card, idx) => ({
            cardIndex: idx,
            headerType: card.headerType || "IMAGE",
            mediaUrl: card.mediaUrl || "",
            body: card.body || "",
            bodyExample: Array.isArray(card.bodyExample) ? card.bodyExample : [],
            buttons: (card.buttons || []).map((b) => ({
              type: b.type || "QUICK_REPLY",
              text: b.text || "",
              url: b.type === "URL" ? b.value || b.url || "" : "",
              example: b.type === "URL" && (b.urlExample || b.example?.[0]) ? [b.urlExample || b.example[0]] : [],
              phoneNumber: b.type === "PHONE_NUMBER" ? b.value || b.phoneNumber || "" : "",
              payload: b.type === "QUICK_REPLY" ? b.value || b.payload || b.text || "" : "",
              value: b.value || "",
            })),
          }))
        : [];

      // Extract sample variables list for bodyExample
      const hasCompleteExamples = detectedVariables.every(
        (num) => String(sampleVariables[num] || "").trim()
      );
      const bodyExample = hasCompleteExamples
        ? detectedVariables.map((num) => sampleVariables[num].trim())
        : [];

      const payload = {
        ...form,
        name: form.name.trim(),
        templateType: form.templateType || "STANDARD",
        templateSubCategory: form.templateType === "ORDER_DETAILS" ? "ORDER_DETAILS" : "",
        provider: isAdminOrDevOps() ? (primaryProvider || form.provider || undefined) : undefined,
        configId: isAdminOrDevOps() ? (primaryConfigId || "") : "",
        providerTemplateId: (form.wabaTemplateId || "").trim(),
        wabaTemplateId: (form.wabaTemplateId || "").trim(),
        headerType: isCarousel ? "NONE" : form.headerType,
        headerText: isCarousel ? "" : form.headerContent,
        headerContent: isCarousel ? "" : form.headerContent,
        mediaUrl: isCarousel ? "" : form.mediaUrl,
        header: isCarousel
          ? { type: "NONE", text: "", mediaUrl: "" }
          : {
              type: form.headerType,
              text: form.headerContent,
              mediaUrl: form.mediaUrl
            },
        footer: isLto ? "" : (form.footer || "").trim(),
        buttons: isCarousel ? [] : normalizedButtons,
        carouselCards: normalizedCarouselCards,
        otpType: form.otpType,
        addSecurityRecommendation: form.addSecurityRecommendation,
        codeExpirationMinutes: form.codeExpirationMinutes ? Number(form.codeExpirationMinutes) : null,
        messageSendTtlSeconds: form.messageSendTtlSeconds ? Number(form.messageSendTtlSeconds) : null,
        packageName: form.packageName || "",
        signatureHash: form.signatureHash || "",
        limitedTimeOffer: {
          enabled: isLto,
          text: isLto ? String(form.limitedTimeOffer?.text || "").trim().slice(0, 16) : "",
          hasExpiration: form.limitedTimeOffer?.hasExpiration !== false,
        },
        bodyExample,
        status: targetStatus,
        providerStatus: isDraft ? "DRAFT" : "PENDING"
      };
      delete payload.channel;

      if (editingId) {
        const res = await apiClient.put(`/whatsapp/templates/update/${editingId}`, payload);
        toast.success(
          res?.data?.message ||
            (isDraft ? "WhatsApp template updated as Draft" : "WhatsApp template submitted for Meta approval!")
        );
      } else {
        const res = await apiClient.post("/whatsapp/templates/create", payload);
        toast.success(
          res?.data?.message ||
            (isDraft ? "WhatsApp template saved as Draft successfully" : "WhatsApp template submitted for Meta approval!")
        );
      }

      // Clear local storage draft
      localStorage.removeItem(DRAFT_STORAGE_KEY);
      setHasSavedDraft(false);

      setModal(false);
      fetchTemplates();
    } catch (err) {
      console.error("Save template error:", err);
      toast.error(err?.response?.data?.message || "Failed to save WhatsApp template");
    } finally {
      setBtnLoading(false);
    }
  };

  // Auto-save form draft to localStorage on change
  useEffect(() => {
    if (modal && form.name) {
      try {
        localStorage.setItem(
          DRAFT_STORAGE_KEY,
          JSON.stringify({ form, sampleVariables })
        );
        setHasSavedDraft(true);
      } catch {
        // ignore
      }
    }
  }, [form, modal, sampleVariables]);

  // Delete Template with SweetAlert Confirmation & Dynamic Gateway Sync
  const handleDelete = async (id, name) => {
    if (!id) {
      toast.error("Template ID is missing");
      return;
    }

    const swalObj = Swal || wpSwal;
    const res = await swalObj.fire({
      title: "Delete WhatsApp Template?",
      html: `<div class="tw:text-start!">
        <p class="tw:mb-2!">Are you sure you want to delete template <strong class="text-danger tw:font-mono!">${name}</strong>?</p>
        <p class="text-muted small tw:mb-0!">This action will permanently delete the template from your database and synchronize deletion with your active WhatsApp provider.</p>
      </div>`,
      icon: "warning",
      showCancelButton: true,
      customClass: {
        confirmButton: "btn btn-danger tw:px-6! tw:py-2!",
        cancelButton: "btn btn-secondary tw:px-6! tw:py-2!",
        actions: "tw:gap-2!"
      },
      buttonsStyling: false,
      confirmButtonText: "Yes, Delete Template",
      cancelButtonText: "Cancel",
      reverseButtons: true,
      focusCancel: true,
    });

    if (res && res.isConfirmed) {
      try {
        if (swalObj.showLoading) {
          swalObj.fire({
            title: "Deleting Template...",
            text: `Deleting "${name}" from database and WhatsApp provider...`,
            allowOutsideClick: false,
            didOpen: () => {
              swalObj.showLoading();
            },
          });
        }

        const delRes = await apiClient.delete(`/whatsapp/templates/delete/${id}`);
        if (swalObj.close) swalObj.close();
        toast.success(delRes?.data?.message || `Template "${name}" deleted successfully!`);
        fetchTemplates();
      } catch (err) {
        if (swalObj.close) swalObj.close();
        toast.error(err?.response?.data?.message || "Failed to delete template");
      }
    }
  };

  // Sync Templates from Provider according to active primary configuration
  const handleSyncProvider = async () => {
    try {
      setSyncingProvider(true);
      const res = await apiClient.post("/whatsapp/templates/sync-provider", {
        provider: isAdminOrDevOps() ? primaryProvider : undefined,
        configId: isAdminOrDevOps() ? primaryConfigId : undefined,
      });
      toast.success(
        res?.data?.message ||
          `WhatsApp templates synchronized${isAdminOrDevOps() && primaryProvider ? ` from ${primaryProvider.toUpperCase()}` : ""} successfully!`
      );
      fetchTemplates();
    } catch (err) {
      const message = err?.response?.data?.message || err?.message;
      toast.error(
        message
          ? `Template sync failed: ${message}`
          : `Template sync failed. Check ${isAdminOrDevOps() && primaryProvider ? `the ${primaryProvider.toUpperCase()} API settings` : "your WhatsApp gateway configuration"} and try again.`
      );
    } finally {
      setSyncingProvider(false);
    }
  };

  // Filtered Templates List (server-side handles filtering)
  const filtered = templates;

  const previewHeaderType = previewTemplate?.headerType || previewTemplate?.header?.type || "NONE";
  const previewHeaderUrl = previewTemplate?.mediaUrl || previewTemplate?.header?.mediaUrl || "";
  const compatibleMediaFiles = mediaLibraryFiles.filter((file) => {
    const type =
      mediaTargetCardIdx !== null && mediaTargetCardIdx >= 0
        ? String(form.carouselCards?.[mediaTargetCardIdx]?.headerType || "IMAGE").toUpperCase()
        : String(form.headerType).toUpperCase();
    const extension = String(file.originalName || file.fileName || "").split(".").pop()?.toLowerCase();
    if (type === "IMAGE") return ["jpg", "jpeg", "png", "gif", "webp"].includes(extension);
    if (type === "VIDEO") return ["mp4", "mov", "webm", "3gp"].includes(extension);
    if (type === "DOCUMENT") return extension === "pdf";
    return false;
  });

  return (
    <div className="telecom-module-wrapper">
      <ToastContainer toasts={toasts} onRemove={toast.remove} />

      {/* ── PRO HEADER BANNER ── */}
      <Card className="adm-card tw:mb-4! border-0 tw:shadow-sm! tw:rounded-2xl! tw:overflow-hidden! wa-banner-card">
        <CardHeader className="adm-card-header bg-transparent border-0 tw:flex! tw:flex-wrap! tw:justify-between! tw:items-center! tw:gap-4! tw:p-4! tw:px-6!">
          <div className="tw:flex! tw:items-center! tw:gap-4!">
            <div className="tw:rounded-lg! tw:flex! tw:items-center! tw:justify-center! tw:shadow-sm! wa-banner-icon">
              <FaWhatsapp size={24} className="text-white" />
            </div>
            <div>
              <div className="tw:flex! tw:items-center! tw:gap-2! tw:flex-wrap!">
                <h4 className="tw:mb-0! text-white tw:font-bold! wa-banner-title">WhatsApp Templates</h4>
                <Badge pill color="dark" className="bg-opacity-50 text-white tw:font-semibold! tw:px-2! tw:py-1! wa-banner-badge">
                  {totalCount} Total
                </Badge>
                {primarySenderNumber && (
                  <Badge pill color="light" className="text-dark tw:font-semibold! tw:px-2.5! tw:py-1! tw:inline-flex! tw:items-center! tw:gap-1!">
                    <FaCheckCircle className="text-success" size={11} />
                    <span>{primaryConfigName || "WhatsApp Business"} · +{primarySenderNumber}</span>
                  </Badge>
                )}
              </div>
              <p className="tw:mb-0! tw:mt-1! text-white-50 small">
                Create, review, and manage templates for WhatsApp approval.
              </p>
            </div>
          </div>
          <div className="tw:flex! tw:items-center! tw:gap-2!">
            {hasSavedDraft && (
              <Button
                color="warning"
                size="sm"
                className="tw:font-bold! tw:px-4! tw:flex! tw:items-center! tw:gap-2! tw:shadow-sm! text-dark"
                onClick={handleRestoreDraft}
                title="Restore unsaved draft from local storage"
              >
                <FaUndo size={12} /> Resume Draft
              </Button>
            )}
            <Button
              color="light"
              outline
              size="sm"
              className="tw:font-bold! tw:px-4! tw:flex! tw:items-center! tw:gap-2! text-white border-white border-opacity-50"
              onClick={handleSyncProvider}
              disabled={syncingProvider}
              title="Synchronize registered templates from your WhatsApp gateway"
            >
              {syncingProvider ? (
                <>
                  <Spinner size="sm" className="tw:me-1!" /> Syncing...
                </>
              ) : (
                <>
                  <FaSyncAlt size={12} className={syncingProvider ? "fa-spin" : ""} /> Sync Templates
                </>
              )}
            </Button>
            <Button
              color="light"
              size="sm"
              className="tw:font-bold! tw:shadow-sm! tw:px-4! tw:flex! tw:items-center! tw:gap-2! text-dark"
              onClick={() => handleOpenModal()}
            >
              <FaPlus size={12} className="text-success" /> New Template
            </Button>
          </div>
        </CardHeader>
      </Card>

      {/* ── MAIN TABLE CARD ── */}
      <Card className="border-0 tw:shadow-sm! tw:rounded-2xl! tw:overflow-hidden! tw:mb-6!">
        <CardBody className="tw:p-0!">
          {/* STATS & FILTER STRIP */}
          <div className="tw:p-4! bg-light border-bottom">
            <Row className="grid-space-2 tw:items-center!">
              <Col lg={3} md={6}>
                <InputGroup size="sm">
                  <InputGroupText className="bg-white border-end-0 text-muted" aria-label="Search templates">
                    <FaSearch />
                  </InputGroupText>
                  <Input
                    placeholder="Search any field (name, body, ID)..."
                    className="border-start-0"
                    bsSize="sm"
                    aria-label="Search templates by name, body, or ID"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                  {search && (
                    <Button
                      close
                      className="tw:p-1! tw:pe-2! bg-white border-start-0"
                      onClick={() => setSearch("")}
                    />
                  )}
                </InputGroup>
              </Col>
              <Col lg={2} md={6}>
                <Input
                  type="select"
                  bsSize="sm"
                  value={filterCat}
                  onChange={(e) => setFilterCat(e.target.value)}
                >
                  <option value="ALL">All Categories</option>
                  <option value="MARKETING">Marketing</option>
                  <option value="UTILITY">Utility</option>
                  <option value="AUTHENTICATION">Authentication</option>
                  <option value="SERVICE">Service</option>
                </Input>
              </Col>
              <Col lg={2} md={6}>
                <Input
                  type="select"
                  bsSize="sm"
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                >
                  <option value="ALL">All Statuses</option>
                  <option value="APPROVED">Approved Only</option>
                  <option value="PENDING">Pending Approval</option>
                  <option value="DRAFT">Drafts</option>
                  <option value="REJECTED">Rejected</option>
                </Input>
              </Col>
              <Col lg={2} md={3} xs={6}>
                <InputGroup size="sm">
                  <InputGroupText className="bg-white tw:px-2! text-muted" title="From Date">
                    <FaCalendarAlt size={11} />
                  </InputGroupText>
                  <Input
                    type="date"
                    bsSize="sm"
                    value={fromDate}
                    onChange={(e) => setFromDate(e.target.value)}
                    title="Filter From Date"
                  />
                </InputGroup>
              </Col>
              <Col lg={2} md={3} xs={6}>
                <InputGroup size="sm">
                  <InputGroupText className="bg-white tw:px-2! text-muted" title="To Date">
                    <FaCalendarAlt size={11} />
                  </InputGroupText>
                  <Input
                    type="date"
                    bsSize="sm"
                    value={toDate}
                    onChange={(e) => setToDate(e.target.value)}
                    title="Filter To Date"
                  />
                </InputGroup>
              </Col>
              <Col lg={1} md={12} className="tw:flex! tw:items-center! tw:justify-end! tw:gap-1!">
                {(search || filterCat !== "ALL" || filterStatus !== "ALL" || fromDate || toDate) && (
                  <Button
                    size="sm"
                    color="light"
                    className="border text-danger tw:font-semibold! tw:px-2!"
                    onClick={handleResetFilters}
                    title="Reset all filters"
                  >
                    <FaTimes size={11} /> Clear
                  </Button>
                )}
                <span className="badge bg-white border text-dark tw:font-bold! tw:px-2! tw:py-1! tw:ms-auto!" style={{ whiteSpace: "nowrap" }}>
                  {templates.length} / {totalCount}
                </span>
              </Col>
            </Row>
          </div>

          {/* TABLE */}
          <div className="table-responsive">
            {loading ? (
              <div className="tw:p-12! tw:text-center!">
                <PageLoader />
              </div>
            ) : (
              <Table hover striped className="tw:mb-0! tw:align-middle!">
                <thead className="table-light" style={{ fontSize: "11.5px", letterSpacing: "0.4px" }}>
                  <tr>
                    <th style={{ width: "40px" }}>#</th>
                    <th>Identifier Name</th>
                    <th>Template Content</th>
                    <th>Category</th>
                    <th>Language</th>
                    <th>Buttons</th>
                    <th>Status</th>
                    <th style={{ minWidth: "120px" }}>Created At</th>
                    <th style={{ minWidth: "120px" }}>Updated At</th>
                    <th className="tw:text-center!" style={{ width: "140px" }}>Actions</th>
                  </tr>
                </thead>
                <tbody style={{ fontSize: "13px" }}>
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan="10" className="tw:text-center! tw:py-12!">
                        <div className="tw:flex! tw:flex-col! tw:items-center! tw:gap-2!">
                          <span className="wa-template-empty-icon">
                            <FaWhatsapp size={22} />
                          </span>
                          <span className="tw:font-semibold! text-dark">No templates found</span>
                          <span className="text-muted small">
                            {search || filterCat !== "ALL" || filterStatus !== "ALL" || fromDate || toDate
                              ? "Try changing or clearing your filters."
                              : "Create a template to get started."}
                          </span>
                          {search || filterCat !== "ALL" || filterStatus !== "ALL" || fromDate || toDate ? (
                            <Button size="sm" color="light" className="border tw:mt-1!" onClick={handleResetFilters}>
                              Clear filters
                            </Button>
                          ) : (
                            <Button size="sm" color="success" className="tw:mt-1!" onClick={() => handleOpenModal()}>
                              <FaPlus className="tw:me-1!" /> Create template
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ) : (
                    filtered.map((t, idx) => (
                      <tr key={t._id || idx}>
                        <td className="text-muted small">{idx + 1}</td>
                        <td>
                          <div className="tw:font-bold! text-success tw:font-mono! small">{t.name}</div>
                          {t.wabaTemplateId && t.wabaTemplateId !== t.name ? (
                            <small className="text-muted tw:font-mono!" style={{ fontSize: "10.5px" }}>
                              ID: {t.wabaTemplateId}
                            </small>
                          ) : (
                            <span className="badge badge-soft-warning badge-sm" style={{ fontSize: "9.5px", padding: "1px 6px" }}>
                              Pending Sync
                            </span>
                          )}
                        </td>
                        <td>
                          <small className="text-muted tw:truncate! tw:block!" style={{ maxWidth: "280px" }}>
                            {t.body || "No message content"}
                          </small>
                          {t.templateType === "CAROUSEL" && (
                            <span className="badge badge-soft-info badge-sm tw:me-1!" style={{ fontSize: "9.5px" }}>
                              CAROUSEL · {t.carouselCards?.length || 0} CARDS
                            </span>
                          )}
                          {t.templateType === "LIMITED_TIME_OFFER" && (
                            <span className="badge badge-soft-warning badge-sm tw:me-1!" style={{ fontSize: "9.5px" }}>
                              LTO OFFER
                            </span>
                          )}
                          {(t.templateType === "AUTHENTICATION" || t.category === "AUTHENTICATION") && (
                            <span className="badge badge-soft-primary badge-sm tw:me-1!" style={{ fontSize: "9.5px" }}>
                              OTP · {t.otpType || "COPY_CODE"}
                            </span>
                          )}
                          {["CATALOG", "MPM", "ORDER_DETAILS", "FLOW"].includes(t.templateType) && (
                            <span className="badge badge-soft-neutral badge-sm tw:me-1!" style={{ fontSize: "9.5px" }}>
                              {t.templateType.replace("_", " ")}
                            </span>
                          )}
                          {t.headerType && t.headerType !== "NONE" && (
                            <span className="badge bg-light text-dark border tw:me-1!" style={{ fontSize: "9.5px" }}>
                              {t.headerType} HEADER
                            </span>
                          )}
                        </td>
                        <td>
                          <span
                            className="tw:px-2! tw:py-1! tw:rounded-full! tw:font-semibold!"
                            style={{
                              fontSize: "11px",
                              background:
                                t.category === "MARKETING"
                                   ? "#edf2ff"
                                   : t.category === "UTILITY"
                                   ? "#e6fcf5"
                                   : "#fff4e6",
                              color:
                                t.category === "MARKETING"
                                   ? "#3b5bdb"
                                   : t.category === "UTILITY"
                                   ? "#0ca678"
                                   : "#e8590c"
                            }}
                          >
                            {t.category || "—"}
                          </span>
                        </td>

                        <td>
                          <span className="badge bg-light border text-muted tw:font-mono!">
                            {t.language || "—"}
                          </span>
                        </td>
                        <td>
                          <span className="badge bg-light border text-dark">
                            {t.buttons?.length || 0} Action(s)
                          </span>
                        </td>
                        <td>{renderStatusBadge(t.status)}</td>
                        <td>
                          {(() => {
                            const { date, time } = formatTableDateTime(t.createdAt);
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
                        <td>
                          {(() => {
                            const { date, time } = formatTableDateTime(t.updatedAt || t.createdAt);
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
                        <td className="tw:text-center!">
                          <div className="tw:flex! tw:items-center! tw:justify-center! tw:gap-2!">
                            <button
                              type="button"
                              className="btn btn-sm btn-light border tw:shadow-sm! tw:inline-flex! tw:items-center! tw:justify-center! tw:rounded-md! tw:p-0!"
                              style={{ width: "32px", height: "32px" }}
                              title="WhatsApp Mobile Preview"
                              onClick={() => setPreviewTemplate(t)}
                            >
                              <FaMobileAlt size={13} className="text-dark" />
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-success bg-success bg-opacity-10 border border-success border-opacity-25 text-success tw:shadow-sm! tw:inline-flex! tw:items-center! tw:justify-center! tw:rounded-md! tw:p-0!"
                              style={{ width: "32px", height: "32px" }}
                              title="Edit Template"
                              onClick={() => handleOpenModal(t)}
                            >
                              <FaEdit size={13} />
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-danger bg-danger bg-opacity-10 border border-danger border-opacity-25 text-danger tw:shadow-sm! tw:inline-flex! tw:items-center! tw:justify-center! tw:rounded-md! tw:p-0!"
                              style={{ width: "32px", height: "32px" }}
                              title="Delete Template"
                              onClick={() => handleDelete(t._id, t.name)}
                            >
                              <FaTrash size={13} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </Table>
            )}
          </div>

          {/* ── SERVER PAGINATION BAR ── */}
          {!loading && templates.length > 0 && (
            <div className="tw:p-4! bg-white border-top tw:flex! tw:flex-wrap! tw:justify-between! tw:items-center! tw:gap-4!">
              <div className="tw:flex! tw:items-center! tw:gap-2! text-muted small">
                <span>Rows per page:</span>
                <Input
                  type="select"
                  bsSize="sm"
                  style={{ width: "75px" }}
                  value={limit}
                  onChange={(e) => handleLimitChange(Number(e.target.value))}
                >
                  <option value={10}>10</option>
                  <option value={20}>20</option>
                  <option value={50}>50</option>
                  <option value={100}>100</option>
                </Input>
                <span className="tw:ms-2!">
                  Showing{" "}
                  <strong className="text-dark">
                    {totalCount === 0 ? 0 : (page - 1) * limit + 1}
                  </strong>{" "}
                  –{" "}
                  <strong className="text-dark">
                    {Math.min(page * limit, totalCount)}
                  </strong>{" "}
                  of <strong className="text-dark">{totalCount}</strong> templates
                </span>
              </div>

              <div className="tw:flex! tw:items-center! tw:gap-2!">
                <Button
                  size="sm"
                  color="light"
                  className="border tw:px-2! tw:font-semibold!"
                  disabled={page <= 1 || loading}
                  onClick={() => handlePageChange(1)}
                  title="First Page"
                >
                  &laquo;
                </Button>
                <Button
                  size="sm"
                  color="light"
                  className="border tw:px-4! tw:font-semibold!"
                  disabled={page <= 1 || loading}
                  onClick={() => handlePageChange(page - 1)}
                >
                  Previous
                </Button>
                <span className="tw:px-2! small tw:font-bold! text-dark">
                  Page {page} of {totalPages || 1}
                </span>
                <Button
                  size="sm"
                  color="light"
                  className="border tw:px-4! tw:font-semibold!"
                  disabled={page >= totalPages || loading}
                  onClick={() => handlePageChange(page + 1)}
                >
                  Next
                </Button>
                <Button
                  size="sm"
                  color="light"
                  className="border tw:px-2! tw:font-semibold!"
                  disabled={page >= totalPages || loading}
                  onClick={() => handlePageChange(totalPages)}
                  title="Last Page"
                >
                  &raquo;
                </Button>
              </div>
            </div>
          )}
        </CardBody>
      </Card>

      {/* ─────────────────────────────────────────────────────────────
       * FULL META TEMPLATE SUITE REGISTRATION MODAL (DUAL PANE SPLIT)
       * ───────────────────────────────────────────────────────────── */}
      <Modal
        isOpen={modal}
        toggle={() => setModal(false)}
        size="xl"
        backdrop="static"
        centered
        className="wa-template-modal"
      >
        <ModalHeader
          toggle={() => setModal(false)}
          className="text-white border-0 tw:py-4! tw:px-6!"
        >
          <div className="tw:flex! tw:items-center! tw:justify-between! tw:flex-wrap! tw:gap-2! tw:w-full! tw:pe-2!">
            <div className="tw:flex! tw:items-center! tw:gap-2!">
              <div className="bg-white tw:p-2! tw:rounded-full! tw:flex! tw:items-center! tw:justify-center! tw:shrink-0!">
                <FaWhatsapp size={18} className="text-success" />
              </div>
              <div>
                <h5 className="tw:mb-0! tw:font-bold!">
                  {editingId ? "Edit WhatsApp template" : "Create WhatsApp template"}
                </h5>
                <small className="text-white-50">Configure the message, then review it before saving.</small>
              </div>
            </div>
            <div className="tw:flex! tw:items-center! tw:gap-1.5! tw:flex-wrap!">
              <Badge color="light" className="text-dark tw:font-bold! tw:px-2! tw:py-1!">
                {form.category}
              </Badge>
              <Badge color="info" className="text-dark tw:font-bold! tw:px-2! tw:py-1!">
                {String(form.templateType || "STANDARD").replace("_", " ")}
              </Badge>
              <Badge color="success" className="tw:font-bold! tw:px-2! tw:py-1!">
                {form.language}
              </Badge>
            </div>
          </div>
        </ModalHeader>

        <ModalBody className="tw:p-0! bg-light">
          <Row className="grid-space-0">
            {/* ── LEFT PANE: CONFIGURATION & BUILDER (COMPACT & CLEAN) ── */}
            <Col lg={7} md={12} className="tw:p-4! border-end bg-white wa-template-builder-pane">
              {/* SECTION 1: IDENTITY, CATEGORY & LANGUAGE */}
              <div className="wa-template-section">
                <div className="tw:flex! tw:items-center! tw:gap-2! tw:mb-2! tw:pb-1! border-bottom">
                  <FaShieldAlt className="text-success" size={13} />
                  <span className="tw:font-bold! small text-dark">1. Template Identity & Categorization</span>
                </div>
                <Row className="grid-space-2">
                  <Col md={5}>
                    <FormGroup className="tw:mb-0!">
                      <Label className="tw:font-semibold! small text-dark tw:mb-1!">
                        Identifier Name *
                      </Label>
                      <Input
                        bsSize="sm"
                        placeholder="Enter a lowercase identifier"
                        value={form.name}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            name: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, "_")
                          })
                        }
                        required
                        className="tw:font-mono!"
                      />
                    </FormGroup>
                  </Col>
                  <Col md={3}>
                    <FormGroup className="tw:mb-0!">
                      <Label className="tw:font-semibold! small text-dark tw:mb-1!">Category *</Label>
                      <Input
                        type="select"
                        bsSize="sm"
                        value={form.category}
                        onChange={(e) => {
                          const cat = e.target.value;
                          setForm({
                            ...form,
                            category: cat,
                            channelCategoryCode: `WA_${cat}`,
                            templateType:
                              cat === "AUTHENTICATION"
                                ? "AUTHENTICATION"
                                : form.templateType === "AUTHENTICATION"
                                  ? "STANDARD"
                                  : form.templateType,
                          });
                        }}
                      >
                        <option value="MARKETING">MARKETING</option>
                        <option value="UTILITY">UTILITY</option>
                        <option value="AUTHENTICATION">AUTHENTICATION</option>
                        <option value="SERVICE">SERVICE</option>
                      </Input>
                    </FormGroup>
                  </Col>
                  <Col md={4}>
                    <FormGroup className="tw:mb-0!">
                      <Label className="tw:font-semibold! small text-dark tw:mb-1!">Language *</Label>
                      <Input
                        type="select"
                        bsSize="sm"
                        value={form.language}
                        onChange={(e) => setForm({ ...form, language: e.target.value })}
                      >
                        <optgroup label="Popular Regional">
                          {META_WHATSAPP_LANGUAGES.slice(0, 12).map((l) => (
                            <option key={l.code} value={l.code}>
                              {l.name} ({l.code})
                            </option>
                          ))}
                        </optgroup>
                        <optgroup label="Global Meta Languages">
                          {META_WHATSAPP_LANGUAGES.slice(12).map((l) => (
                            <option key={l.code} value={l.code}>
                              {l.name} ({l.code})
                            </option>
                          ))}
                        </optgroup>
                      </Input>
                    </FormGroup>
                  </Col>
                  <Col xs={12}>
                    <div className="tw:pt-2! tw:mt-1! border-top">
                      <div className="tw:flex! tw:justify-between! tw:items-center! tw:mb-1.5!">
                        <span className="small tw:font-bold! text-dark">Template Type</span>
                        <span className="text-muted" style={{ fontSize: "10.5px" }}>
                          All 14 Route Mobile / Meta formats supported
                        </span>
                      </div>
                      <div className="wa-type-grid">
                        {[
                          { id: "STANDARD", label: "Standard", hint: "Text / Media / CTA" },
                          { id: "CAROUSEL", label: "Carousel (2–10)", hint: "Scrollable cards" },
                          { id: "LIMITED_TIME_OFFER", label: "Limited Offer", hint: "Countdown promo" },
                          { id: "AUTHENTICATION", label: "OTP / Auth", hint: "Copy / Autofill" },
                          { id: "CATALOG", label: "Catalog", hint: "Store browse" },
                          { id: "MPM", label: "Multi-Product", hint: "Product list" },
                          { id: "ORDER_DETAILS", label: "Order Details", hint: "Payment summary" },
                          { id: "FLOW", label: "WhatsApp Flow", hint: "Interactive form" },
                        ].map((tt) => {
                          const isActive = form.templateType === tt.id;
                          return (
                            <button
                              key={tt.id}
                              type="button"
                              className={`wa-type-pill ${isActive ? "is-active" : ""}`}
                              onClick={() => {
                                setForm((prev) => ({
                                  ...prev,
                                  templateType: tt.id,
                                  ...(tt.id === "CAROUSEL" || tt.id === "LIMITED_TIME_OFFER" || tt.id === "CATALOG" || tt.id === "MPM"
                                    ? { category: "MARKETING", channelCategoryCode: "WA_MARKETING" }
                                    : {}),
                                  ...(tt.id === "ORDER_DETAILS"
                                    ? { category: "UTILITY", channelCategoryCode: "WA_UTILITY", buttons: [{ type: "QUICK_REPLY", text: "Review and Pay", value: "ORDER_DETAILS" }] }
                                    : {}),
                                  ...(tt.id === "CATALOG"
                                    ? { buttons: [{ type: "CATALOG", text: "View catalog", value: "" }] }
                                    : {}),
                                  ...(tt.id === "MPM"
                                    ? { buttons: [{ type: "MPM", text: "View items", value: "" }] }
                                    : {}),
                                  ...(tt.id === "FLOW"
                                    ? { buttons: [{ type: "FLOW", text: "Open Form", value: "", flowId: "", navigateScreen: "", flowAction: "navigate" }] }
                                    : {}),
                                  ...(tt.id === "AUTHENTICATION"
                                    ? {
                                        category: "AUTHENTICATION",
                                        channelCategoryCode: "WA_AUTHENTICATION",
                                        body: prev.body || "{{1}} is your verification code. For your security, do not share this code.",
                                      }
                                    : {}),
                                  ...(tt.id === "LIMITED_TIME_OFFER"
                                    ? { footer: "", limitedTimeOffer: { ...(prev.limitedTimeOffer || {}), enabled: true } }
                                    : {}),
                                }));
                              }}
                            >
                              <span className="wa-type-pill-title">{tt.label}</span>
                              <span className="wa-type-pill-hint">{tt.hint}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </Col>
                </Row>
              </div>

              {/* SECTION 1B: AUTHENTICATION (OTP) OPTIONS */}
              {form.templateType === "AUTHENTICATION" && (
                <div className="wa-template-section">
                  <div className="tw:flex! tw:items-center! tw:gap-2! tw:mb-2! tw:pb-1! border-bottom">
                    <FaShieldAlt className="text-primary" size={13} />
                    <span className="tw:font-bold! small text-dark">OTP / Authentication Settings (Route Mobile &amp; Meta)</span>
                  </div>
                  <Row className="grid-space-2">
                    <Col md={4}>
                      <FormGroup className="tw:mb-0!">
                        <Label className="tw:font-semibold! small tw:mb-1!">OTP Variant</Label>
                        <Input
                          type="select"
                          bsSize="sm"
                          value={form.otpType}
                          onChange={(e) => setForm({ ...form, otpType: e.target.value })}
                        >
                          <option value="COPY_CODE">Copy Code</option>
                          <option value="ONE_TAP">One-Tap Autofill (Android)</option>
                          <option value="ZERO_TAP">Zero-Tap (Android)</option>
                        </Input>
                      </FormGroup>
                    </Col>
                    <Col md={4}>
                      <FormGroup className="tw:mb-0!">
                        <Label className="tw:font-semibold! small tw:mb-1!">Code Expiry (mins)</Label>
                        <Input
                          type="number"
                          min={1}
                          max={90}
                          bsSize="sm"
                          value={form.codeExpirationMinutes || ""}
                          onChange={(e) => setForm({ ...form, codeExpirationMinutes: e.target.value })}
                        />
                      </FormGroup>
                    </Col>
                    <Col md={4}>
                      <FormGroup className="tw:mb-0!">
                        <Label className="tw:font-semibold! small tw:mb-1!">Message TTL (secs)</Label>
                        <Input
                          type="number"
                          min={60}
                          max={600}
                          bsSize="sm"
                          value={form.messageSendTtlSeconds || ""}
                          onChange={(e) => setForm({ ...form, messageSendTtlSeconds: e.target.value })}
                        />
                      </FormGroup>
                    </Col>
                    <Col md={6}>
                      <FormGroup className="tw:mb-0!">
                        <Label className="tw:font-semibold! small tw:mb-1!">OTP Button Label</Label>
                        <Input
                          bsSize="sm"
                          maxLength={25}
                          value={form.otpButtonText || ""}
                          onChange={(e) => setForm({ ...form, otpButtonText: e.target.value })}
                          placeholder="Copy Code"
                        />
                      </FormGroup>
                    </Col>
                    <Col md={6} className="tw:flex! tw:items-end!">
                      <div className="form-check tw:mb-1!">
                        <Input
                          type="checkbox"
                          id="addSecRecCheck"
                          checked={form.addSecurityRecommendation}
                          onChange={(e) => setForm({ ...form, addSecurityRecommendation: e.target.checked })}
                        />
                        <Label for="addSecRecCheck" className="form-check-label small">
                          Add security recommendation text
                        </Label>
                      </div>
                    </Col>
                    {["ONE_TAP", "ZERO_TAP"].includes(form.otpType) && (
                      <>
                        <Col md={4}>
                          <FormGroup className="tw:mb-0!">
                            <Label className="tw:font-semibold! small tw:mb-1!">Autofill Text</Label>
                            <Input
                              bsSize="sm"
                              value={form.autofillText || ""}
                              onChange={(e) => setForm({ ...form, autofillText: e.target.value })}
                              placeholder="Autofill"
                            />
                          </FormGroup>
                        </Col>
                        <Col md={4}>
                          <FormGroup className="tw:mb-0!">
                            <Label className="tw:font-semibold! small tw:mb-1!">Android Package Name *</Label>
                            <Input
                              bsSize="sm"
                              value={form.packageName || ""}
                              onChange={(e) => setForm({ ...form, packageName: e.target.value })}
                              placeholder="com.example.app"
                            />
                          </FormGroup>
                        </Col>
                        <Col md={4}>
                          <FormGroup className="tw:mb-0!">
                            <Label className="tw:font-semibold! small tw:mb-1!">Signature Hash (11 chars) *</Label>
                            <Input
                              bsSize="sm"
                              maxLength={11}
                              value={form.signatureHash || ""}
                              onChange={(e) => setForm({ ...form, signatureHash: e.target.value })}
                              placeholder="K8a/AINcGX7"
                            />
                          </FormGroup>
                        </Col>
                      </>
                    )}
                  </Row>
                </div>
              )}

              {/* SECTION 1C: LIMITED-TIME OFFER OPTIONS */}
              {form.templateType === "LIMITED_TIME_OFFER" && (
                <div className="wa-template-section">
                  <div className="tw:flex! tw:items-center! tw:gap-2! tw:mb-2! tw:pb-1! border-bottom">
                    <FaClock className="text-warning" size={13} />
                    <span className="tw:font-bold! small text-dark">Limited-Time Offer Settings (MARKETING only · No Footer)</span>
                  </div>
                  <Row className="grid-space-2 tw:items-end!">
                    <Col md={7}>
                      <FormGroup className="tw:mb-0!">
                        <Label className="tw:font-semibold! small tw:mb-1!">
                          Offer Text * ({(form.limitedTimeOffer?.text || "").length}/16 chars)
                        </Label>
                        <Input
                          bsSize="sm"
                          maxLength={16}
                          placeholder="e.g. Expiring soon!"
                          value={form.limitedTimeOffer?.text || ""}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              limitedTimeOffer: {
                                ...(form.limitedTimeOffer || {}),
                                enabled: true,
                                text: e.target.value,
                              },
                            })
                          }
                        />
                      </FormGroup>
                    </Col>
                    <Col md={5}>
                      <div className="form-check tw:mb-1!">
                        <Input
                          type="checkbox"
                          id="ltoExpirationCheck"
                          checked={form.limitedTimeOffer?.hasExpiration !== false}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              limitedTimeOffer: {
                                ...(form.limitedTimeOffer || {}),
                                enabled: true,
                                hasExpiration: e.target.checked,
                              },
                            })
                          }
                        />
                        <Label for="ltoExpirationCheck" className="form-check-label small">
                          Show expiration countdown timer
                        </Label>
                      </div>
                    </Col>
                  </Row>
                </div>
              )}

              {/* SECTION 2: HEADER COMPONENT (OPTIONAL) */}
              <div className="wa-template-section">
                <div className="tw:flex! tw:items-center! tw:justify-between! tw:mb-2! tw:pb-1! border-bottom">
                  <div className="tw:flex! tw:items-center! tw:gap-2!">
                    <FaImage className="text-info" size={13} />
                    <span className="tw:font-bold! small text-dark">2. Header Component (Optional)</span>
                  </div>
                  <Badge color="light" className="text-muted border" style={{ fontSize: "10px" }}>
                    {form.headerType}
                  </Badge>
                </div>
                <Row className="grid-space-2">
                  <Col md={4}>
                    <FormGroup className="tw:mb-0!">
                      <Label className="tw:font-semibold! small text-dark tw:mb-1!">Header Type</Label>
                      <Input
                        type="select"
                        bsSize="sm"
                        value={form.headerType}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            headerType: e.target.value,
                            headerContent: "",
                            mediaUrl: ""
                          })
                        }
                      >
                        <option value="NONE">None</option>
                        <option value="TEXT">Text Header</option>
                        <option value="IMAGE">Image (JPEG/PNG)</option>
                        <option value="VIDEO">Video (MP4)</option>
                        <option value="DOCUMENT">Document (PDF)</option>
                        <option value="LOCATION">Location Pin (Map)</option>
                      </Input>
                    </FormGroup>
                  </Col>

                  {form.headerType === "LOCATION" && (
                    <Col md={8}>
                      <div className="tw:p-2! tw:rounded-md! bg-light border small text-muted tw:min-[768px]:mt-6!">
                        Pinned map location header — actual latitude/longitude &amp; place name are supplied when sending the message.
                      </div>
                    </Col>
                  )}

                  {form.headerType === "TEXT" && (
                    <Col md={8}>
                      <FormGroup className="tw:mb-0!">
                        <div className="tw:flex! tw:justify-between! tw:items-center! tw:mb-1!">
                          <Label className="tw:font-semibold! small text-dark tw:mb-0!">Header Text</Label>
                          <small className="text-muted" style={{ fontSize: "10.5px" }}>
                            {form.headerContent.length}/60 chars
                          </small>
                        </div>
                        <Input
                          bsSize="sm"
                          placeholder="Enter header text"
                          maxLength={60}
                          value={form.headerContent}
                          onChange={(e) => setForm({ ...form, headerContent: e.target.value })}
                        />
                      </FormGroup>
                    </Col>
                  )}

                  {["IMAGE", "VIDEO", "DOCUMENT"].includes(form.headerType) && (
                    <Col md={8}>
                      <FormGroup className="tw:mb-0!">
                        <div className="tw:flex! tw:justify-between! tw:items-center! tw:mb-1!">
                          <Label className="tw:font-semibold! small text-dark tw:mb-0!">Sample Media URL</Label>
                          <div className="tw:flex! tw:gap-1!">
                            <Button
                              size="sm"
                              color="light"
                              className="border tw:py-0! tw:px-2!"
                              style={{ fontSize: "10.5px" }}
                              onClick={() => openMediaLibrary(null)}
                              disabled={mediaLibraryLoading}
                            >
                              <FaImage className="tw:me-1!" /> Media Library
                            </Button>
                            <Label
                              size="sm"
                              className="btn btn-sm btn-light border tw:py-0! tw:px-2! tw:mb-0!"
                              style={{ fontSize: "10.5px", cursor: "pointer" }}
                            >
                              {headerFileUploading ? <Spinner size="sm" /> : <FaUpload className="tw:me-1!" />}
                              Upload
                              <Input
                                type="file"
                                accept={
                                  form.headerType === "IMAGE"
                                    ? "image/jpeg,image/png,image/gif,image/webp"
                                    : form.headerType === "VIDEO"
                                      ? "video/mp4,video/quicktime,video/webm"
                                      : "application/pdf"
                                }
                                onChange={uploadHeaderMedia}
                                disabled={headerFileUploading}
                                style={{ display: "none" }}
                              />
                            </Label>
                          </div>
                        </div>
                        <Input
                          bsSize="sm"
                          placeholder={
                            form.headerType === "IMAGE"
                              ? "Enter a public image URL"
                              : form.headerType === "VIDEO"
                              ? "Enter a public video URL"
                              : "Enter a public PDF URL"
                          }
                          value={form.mediaUrl}
                          onChange={(e) => setForm({ ...form, mediaUrl: e.target.value })}
                        />
                      </FormGroup>
                    </Col>
                  )}
                </Row>
              </div>

              {/* SECTION 3: MESSAGE BODY & DYNAMIC VARIABLES */}
              <div className="wa-template-section">
                <div className="tw:flex! tw:items-center! tw:justify-between! tw:mb-2! tw:pb-1! border-bottom">
                  <div className="tw:flex! tw:items-center! tw:gap-2!">
                    <FaBolt className="text-warning" size={13} />
                    <span className="tw:font-bold! small text-dark">3. Message Body *</span>
                  </div>
                  <small className="text-muted tw:font-semibold!" style={{ fontSize: "11px" }}>
                    {form.body.length}/1024 chars
                  </small>
                </div>

                <FormGroup className="tw:mb-2!">
                  <Input
                    type="textarea"
                    rows={3}
                    placeholder="Write your message. Add {{1}} to insert a variable."
                    value={form.body}
                    onChange={(e) => setForm({ ...form, body: e.target.value })}
                    required
                    style={{ fontSize: "13px" }}
                  />

                  {/* QUICK FORMATTING TOOLBAR */}
                  <div className="tw:flex! tw:flex-wrap! tw:gap-1! tw:mt-2! tw:items-center!">
                    <Button
                      size="sm"
                      color="primary"
                      outline
                      className="tw:py-1! tw:px-2! tw:font-semibold! tw:flex! tw:items-center! tw:gap-1!"
                      style={{ fontSize: "10.5px" }}
                      onClick={() => {
                        const count = (form.body.match(/\{\{\d+\}\}/g) || []).length + 1;
                        setForm({ ...form, body: form.body + ` {{${count}}}` });
                      }}
                    >
                      <FaPlus size={9} /> Placeholder &#123;&#123;{detectedVariables.length + 1}&#125;&#125;
                    </Button>
                    <Button
                      size="sm"
                      color="light"
                      className="border tw:py-1! tw:px-2! tw:font-bold!"
                      style={{ fontSize: "10.5px" }}
                      onClick={() => setForm({ ...form, body: form.body + " *bold*" })}
                    >
                      *Bold*
                    </Button>
                    <Button
                      size="sm"
                      color="light"
                      className="border tw:py-1! tw:px-2! tw:italic!"
                      style={{ fontSize: "10.5px" }}
                      onClick={() => setForm({ ...form, body: form.body + " _italic_" })}
                    >
                      _Italic_
                    </Button>
                    <Button
                      size="sm"
                      color="light"
                      className="border tw:py-1! tw:px-2! text-decoration-line-through"
                      style={{ fontSize: "10.5px" }}
                      onClick={() => setForm({ ...form, body: form.body + " ~strike~" })}
                    >
                      ~Strike~
                    </Button>
                  </div>
                </FormGroup>

                {/* DYNAMIC VARIABLE TEST VALUES */}
                {detectedVariables.length > 0 && (
                  <div className="tw:p-2! tw:rounded-md! bg-white border tw:mt-2!">
                    <div className="tw:flex! tw:items-center! tw:justify-between! tw:mb-1!">
                      <span className="tw:font-semibold! small text-muted" style={{ fontSize: "11px" }}>
                        Sample values for dynamic variables:
                      </span>
                      <Badge color="info" pill style={{ fontSize: "9.5px" }}>
                        {detectedVariables.length} Variable(s)
                      </Badge>
                    </div>
                    <Row className="grid-space-1.5">
                      {detectedVariables.map((num) => (
                        <Col md={6} key={num}>
                          <InputGroup size="sm">
                            <InputGroupText className="bg-light tw:font-mono! tw:font-bold! text-primary tw:py-0! tw:px-2!" style={{ fontSize: "10.5px" }}>
                              &#123;&#123;{num}&#125;&#125;
                            </InputGroupText>
                            <Input
                              placeholder={`Sample {{${num}}}`}
                              value={sampleVariables[num] || ""}
                              onChange={(e) =>
                                setSampleVariables({
                                  ...sampleVariables,
                                  [num]: e.target.value
                                })
                              }
                              style={{ fontSize: "11px" }}
                            />
                          </InputGroup>
                        </Col>
                      ))}
                    </Row>
                  </div>
                )}
              </div>

              {/* SECTION 4B: CAROUSEL CARDS BUILDER (2–10 UNIFORM CARDS) */}
              {form.templateType === "CAROUSEL" && (
                <div className="wa-template-section">
                  <div className="tw:flex! tw:items-center! tw:justify-between! tw:mb-2! tw:pb-1! border-bottom">
                    <span className="tw:font-bold! small text-dark">4. Carousel Cards (2–10 Uniform Cards)</span>
                    <Badge color="info" pill style={{ fontSize: "10px" }}>
                      {form.carouselCards?.length || 0} cards
                    </Badge>
                  </div>
                  <WhatsappCarouselBuilder
                    cards={form.carouselCards || []}
                    onChange={(nextCards) => setForm({ ...form, carouselCards: nextCards })}
                    onUploadCardMedia={uploadCarouselCardMedia}
                    onOpenLibraryForCard={(idx) => openMediaLibrary(idx)}
                    uploadingCardIndex={uploadingCardIdx}
                  />
                </div>
              )}

              {/* SECTION 4: FOOTER COMPONENT (OPTIONAL — Hidden for Carousel & LTO) */}
              {form.templateType !== "CAROUSEL" && form.templateType !== "LIMITED_TIME_OFFER" && (
              <div className="wa-template-section">
                <div className="tw:flex! tw:items-center! tw:justify-between! tw:mb-1.5! tw:pb-1! border-bottom">
                  <div className="tw:flex! tw:items-center! tw:gap-2!">
                    <FaInfoCircle className="text-secondary" size={13} />
                    <span className="tw:font-bold! small text-dark">4. Footer (Optional)</span>
                  </div>
                  <small className="text-muted" style={{ fontSize: "10.5px" }}>
                    {form.footer.length}/60 chars
                  </small>
                </div>
                <InputGroup size="sm">
                  <Input
                    placeholder="Optional footer text"
                    maxLength={60}
                    value={form.footer}
                    onChange={(e) => setForm({ ...form, footer: e.target.value })}
                  />
                  <Button
                    color="light"
                    className="border text-primary tw:font-semibold!"
                    style={{ fontSize: "11px" }}
                    onClick={() =>
                      setForm({
                        ...form,
                        footer: form.footer ? `${form.footer} • Reply STOP to unsubscribe` : "Reply STOP to unsubscribe"
                      })
                    }
                  >
                    + Add Opt-Out (STOP)
                  </Button>
                </InputGroup>
              </div>
              )}

              {/* SECTION 5: INTERACTIVE ACTION BUTTONS (Standard & LTO) */}
              {form.templateType !== "CAROUSEL" && form.templateType !== "AUTHENTICATION" && (
              <div className="wa-template-section tw:mb-0!">
                <div className="tw:flex! tw:justify-between! tw:items-center! tw:mb-1.5! tw:pb-1! border-bottom tw:flex-wrap! tw:gap-1!">
                  <span className="tw:font-bold! small text-dark">5. Interactive Action Buttons ({form.buttons.length}/10)</span>
                  {form.buttons.length < 10 && (
                    <div className="tw:flex! tw:gap-1! tw:flex-wrap!">
                      <Button
                        size="sm"
                        color="success"
                        outline
                        className="tw:py-1! tw:px-2! tw:font-semibold! tw:flex! tw:items-center! tw:gap-1!"
                        style={{ fontSize: "10.5px" }}
                        onClick={() =>
                          setForm({
                            ...form,
                            buttons: [
                              ...form.buttons,
                              { type: "URL", text: "", value: "" }
                            ]
                          })
                        }
                      >
                        <FaExternalLinkAlt size={9} /> + URL
                      </Button>
                      <Button
                        size="sm"
                        color="primary"
                        outline
                        className="tw:py-1! tw:px-2! tw:font-semibold! tw:flex! tw:items-center! tw:gap-1!"
                        style={{ fontSize: "10.5px" }}
                        onClick={() =>
                          setForm({
                            ...form,
                            buttons: [
                              ...form.buttons,
                              { type: "QUICK_REPLY", text: "", value: "" }
                            ]
                          })
                        }
                      >
                        <FaReply size={9} /> + Quick Reply
                      </Button>
                      <Button
                        size="sm"
                        color="warning"
                        outline
                        className="tw:py-1! tw:px-2! tw:font-semibold! tw:flex! tw:items-center! tw:gap-1!"
                        style={{ fontSize: "10.5px" }}
                        onClick={() =>
                          setForm({
                            ...form,
                            buttons: [
                              ...form.buttons,
                              { type: "PHONE_NUMBER", text: "", value: "" }
                            ]
                          })
                        }
                      >
                        <FaPhone size={9} /> + Phone
                      </Button>
                    </div>
                  )}
                </div>

                {form.buttons.length === 0 ? (
                  <div className="tw:py-2! tw:text-center! text-muted small tw:italic!" style={{ fontSize: "11px" }}>
                    No buttons added. Click buttons above to attach URL, Call, or Quick Reply.
                  </div>
                ) : (
                  <div className="tw:flex! tw:flex-col! tw:gap-2!">
                    {form.buttons.map((btn, idx) => (
                      <div key={idx} className="bg-white tw:p-2! tw:rounded-md! border">
                        <Row className="grid-space-1.5 tw:items-center!">
                          <Col md={3}>
                            <Input
                              type="select"
                              size="sm"
                              value={btn.type}
                              onChange={(e) => {
                                const updated = [...form.buttons];
                                updated[idx] = { ...updated[idx], type: e.target.value };
                                setForm({ ...form, buttons: updated });
                              }}
                              style={{ fontSize: "11px" }}
                            >
                              <option value="URL">Website URL</option>
                              <option value="QUICK_REPLY">Quick Reply</option>
                              <option value="PHONE_NUMBER">Phone Call</option>
                              <option value="COPY_CODE">Copy Code</option>
                              <option value="CATALOG">View Catalog</option>
                              <option value="MPM">Multi-Product (MPM)</option>
                              <option value="FLOW">WhatsApp Flow</option>
                            </Input>
                          </Col>
                          <Col md={4}>
                            <Input
                              size="sm"
                              maxLength={25}
                              placeholder="Label (Max 25)"
                              value={btn.text}
                              onChange={(e) => {
                                const updated = [...form.buttons];
                                updated[idx] = { ...updated[idx], text: e.target.value };
                                setForm({ ...form, buttons: updated });
                              }}
                              style={{ fontSize: "11px" }}
                            />
                          </Col>
                          <Col md={4}>
                            <Input
                              size="sm"
                              placeholder={
                                btn.type === "URL"
                                  ? "https://..."
                                  : btn.type === "PHONE_NUMBER"
                                  ? "+91..."
                                  : btn.type === "COPY_CODE"
                                  ? "OFFER20"
                                  : "ACTION"
                              }
                              value={btn.value}
                              onChange={(e) => {
                                const updated = [...form.buttons];
                                updated[idx] = { ...updated[idx], value: e.target.value };
                                setForm({ ...form, buttons: updated });
                              }}
                              style={{ fontSize: "11px" }}
                            />
                          </Col>
                          <Col md={1} className="tw:text-center!">
                            <Button
                              size="sm"
                              color="link"
                              className="text-danger tw:p-0!"
                              title="Delete Button"
                              onClick={() => {
                                const updated = form.buttons.filter((_, i) => i !== idx);
                                setForm({ ...form, buttons: updated });
                              }}
                            >
                              <FaTrash size={12} />
                            </Button>
                          </Col>
                          {btn.type === "URL" && /\{\{\d+\}\}/.test(btn.value || "") && (
                            <Col xs={12} className="tw:mt-1!">
                              <Input
                                size="sm"
                                placeholder="Dynamic URL sample (website_example), e.g. https://example.com/client"
                                value={btn.urlExample || ""}
                                onChange={(e) => {
                                  const updated = [...form.buttons];
                                  updated[idx] = { ...updated[idx], urlExample: e.target.value };
                                  setForm({ ...form, buttons: updated });
                                }}
                                style={{ fontSize: "11px" }}
                              />
                            </Col>
                          )}
                          {btn.type === "FLOW" && (
                            <Col xs={12} className="tw:mt-1!">
                              <Row className="grid-space-1.5">
                                <Col sm={4}>
                                  <Input
                                    size="sm"
                                    placeholder="flow_id *"
                                    value={btn.flowId || ""}
                                    onChange={(e) => {
                                      const updated = [...form.buttons];
                                      updated[idx] = { ...updated[idx], flowId: e.target.value };
                                      setForm({ ...form, buttons: updated });
                                    }}
                                    style={{ fontSize: "11px" }}
                                  />
                                </Col>
                                <Col sm={4}>
                                  <Input
                                    size="sm"
                                    placeholder="navigation_screen *"
                                    value={btn.navigateScreen || ""}
                                    onChange={(e) => {
                                      const updated = [...form.buttons];
                                      updated[idx] = { ...updated[idx], navigateScreen: e.target.value };
                                      setForm({ ...form, buttons: updated });
                                    }}
                                    style={{ fontSize: "11px" }}
                                  />
                                </Col>
                                <Col sm={4}>
                                  <Input
                                    type="select"
                                    size="sm"
                                    value={btn.flowAction || "navigate"}
                                    onChange={(e) => {
                                      const updated = [...form.buttons];
                                      updated[idx] = { ...updated[idx], flowAction: e.target.value };
                                      setForm({ ...form, buttons: updated });
                                    }}
                                    style={{ fontSize: "11px" }}
                                  >
                                    <option value="navigate">navigate</option>
                                    <option value="data_exchange">data_exchange</option>
                                  </Input>
                                </Col>
                              </Row>
                            </Col>
                          )}
                        </Row>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              )}
            </Col>

            {/* ── RIGHT PANE: LIVE PREVIEW & META GUIDELINES COMPLIANCE AUDIT ── */}
            <Col lg={5} md={12} className="tw:p-4! bg-light tw:flex! tw:flex-col! tw:items-center! tw:justify-start! wa-template-preview-pane">
              <div className="tw:w-full! tw:flex! tw:items-center! tw:justify-between! tw:mb-2!">
                <span className="small tw:font-bold! text-dark tw:flex! tw:items-center! tw:gap-2!">
                  <FaWhatsapp className="text-success" size={15} /> Message Preview
                </span>
                <Badge color="light" className="text-muted border" style={{ fontSize: "10px" }}>
                  Live Rendering
                </Badge>
              </div>

              {/* COMPACT CLEAN PREVIEW CARD */}
              <div
                className="tw:w-full! tw:rounded-lg! tw:shadow-sm! tw:overflow-hidden! wa-template-preview-shell"
                style={{
                  background: "#efeae2",
                  border: "1px solid #d1d7db",
                }}
              >
                {/* Preview identity */}
                <div
                  className="tw:px-4! tw:py-2! text-white tw:flex! tw:items-center! tw:justify-between!"
                  style={{ background: "#008069" }}
                >
                  <div className="tw:flex! tw:items-center! tw:gap-2!">
                    <div
                      className="tw:rounded-full! bg-white tw:flex! tw:items-center! tw:justify-center! text-success tw:font-bold! tw:shadow-sm!"
                      style={{ width: "26px", height: "26px" }}
                    >
                      <FaWhatsapp size={14} />
                    </div>
                    <div>
                      <div className="tw:font-bold! small tw:flex! tw:items-center! tw:gap-1! leading-none" style={{ fontSize: "12px" }}>
                        <span>WhatsApp template</span>
                      </div>
                      <div className="text-white-50" style={{ fontSize: "9px" }}>
                        Message preview
                      </div>
                    </div>
                  </div>
                </div>

                {/* Conversation Body */}
                <div
                  className="tw:p-4!"
                  style={{
                    backgroundImage:
                      "radial-gradient(#d4cbbe 1px, transparent 1px), radial-gradient(#d4cbbe 1px, #ece5dd 1px)",
                    backgroundSize: "16px 16px",
                    minHeight: "200px",
                  }}
                >
                  {(form.body.trim() || form.footer.trim() || form.headerType !== "NONE") ? (
                    <div
                    className="bg-white tw:rounded-lg! tw:p-4! tw:shadow-sm! tw:mb-2!"
                    style={{
                      borderRadius: "8px 8px 8px 0px",
                      border: "1px solid rgba(0,0,0,0.06)",
                    }}
                  >
                    {/* Header */}
                    {form.headerType === "TEXT" && form.headerContent && (
                      <div className="tw:font-bold! text-dark tw:mb-1! tw:pb-1! border-bottom" style={{ fontSize: "12px" }}>
                        {renderedHeaderText}
                      </div>
                    )}
                    {form.headerType === "TEXT" && !form.headerContent.trim() && (
                      <div className="small text-muted tw:mb-2!">Enter header text to preview it.</div>
                    )}
                    {form.headerType === "IMAGE" && (
                      <div className="tw:mb-2! tw:rounded-md! tw:overflow-hidden! bg-light tw:text-center! border">
                        {form.mediaUrl ? (
                          <img
                            src={form.mediaUrl}
                            alt="Header"
                            className="img-fluid tw:w-full!"
                            style={{ maxHeight: "110px", objectFit: "cover" }}
                            onError={(e) => {
                              e.target.style.display = "none";
                            }}
                          />
                        ) : (
                          <div className="tw:py-4! text-muted small tw:flex! tw:flex-col! tw:items-center! tw:gap-1!" style={{ fontSize: "11px" }}>
                            <FaImage size={18} className="text-secondary" />
                            <span>Select an image URL to preview it</span>
                          </div>
                        )}
                      </div>
                    )}
                    {form.headerType === "VIDEO" && (
                      <div
                        className="tw:mb-2! tw:rounded-md! text-white tw:p-2! tw:text-center! tw:flex! tw:flex-col! tw:items-center! tw:justify-center!"
                        style={{ background: "#334155", minHeight: "60px" }}
                      >
                        <FaVideo size={14} className="tw:mb-1!" />
                        <span style={{ fontSize: "10px" }}>
                          {form.mediaUrl ? "Video header selected" : "Select a video URL to preview it"}
                        </span>
                      </div>
                    )}
                    {form.headerType === "DOCUMENT" && (
                      <div className="tw:mb-2! tw:p-2! tw:rounded-md! bg-light border tw:flex! tw:items-center! tw:gap-2!">
                        <FaFileAlt size={16} className="text-danger" />
                        <span className="tw:font-semibold! tw:truncate!" style={{ fontSize: "11px" }}>
                          {form.mediaUrl ? form.mediaUrl.split("/").pop()?.split("?")[0] : "Select a PDF URL to preview it"}
                        </span>
                      </div>
                    )}

                    {/* LTO Countdown Badge inside Builder Preview */}
                    {form.templateType === "LIMITED_TIME_OFFER" && (
                      <div className="tw:mb-2! tw:px-2.5! tw:py-1.5! tw:rounded-md! tw:flex! tw:items-center! tw:justify-between!" style={{ background: "#fff8e1", border: "1px solid #ffe082" }}>
                        <span className="tw:font-bold! text-dark" style={{ fontSize: "11px" }}>
                          {form.limitedTimeOffer?.text || "Limited-Time Offer"}
                        </span>
                        {form.limitedTimeOffer?.hasExpiration !== false && (
                          <span className="badge bg-warning text-dark" style={{ fontSize: "9.5px" }}>
                            Expires soon
                          </span>
                        )}
                      </div>
                    )}

                    {/* Location Header inside Builder Preview */}
                    {form.headerType === "LOCATION" && (
                      <div className="tw:mb-2! tw:p-2.5! tw:rounded-md! bg-light border tw:text-center!">
                        <div className="tw:font-bold! text-dark" style={{ fontSize: "11px" }}>Pinned Location Header</div>
                        <small className="text-muted" style={{ fontSize: "10px" }}>Map pin sent with message coordinates</small>
                      </div>
                    )}

                    {/* Body with formatted markdown & newlines */}
                    {form.body.trim() && (
                      <div
                        style={{
                          fontSize: "12px",
                          color: "#111b21",
                          lineHeight: "1.4",
                          wordBreak: "break-word",
                          whiteSpace: "pre-line"
                        }}
                        dangerouslySetInnerHTML={{
                          __html: renderFormattedText(renderedBodyText.replace(/\\n/g, "\n"))
                        }}
                      />
                    )}

                    {/* Footer */}
                    {form.footer.trim() && (
                      <div
                        className="tw:mt-2! tw:pt-1! border-top text-muted"
                        style={{ fontSize: "10px", color: "#667781" }}
                      >
                        {form.footer}
                      </div>
                    )}
                  </div>
                  ) : (
                    <div className="wa-template-preview-empty tw:text-center! bg-white tw:rounded-lg! tw:p-6! tw:shadow-sm!">
                      <FaWhatsapp size={24} className="text-success tw:mb-2!" />
                      <div className="tw:font-semibold! text-dark small">Your message preview</div>
                      <div className="text-muted tw:mt-1!" style={{ fontSize: "11px" }}>
                        Add message content or a header to see the preview here.
                      </div>
                    </div>
                  )}

                  {/* Carousel Cards Preview inside Builder */}
                  {form.templateType === "CAROUSEL" && (
                    <div className="tw:mt-2!">
                      <div className="tw:flex! tw:justify-between! tw:items-center! tw:mb-1!">
                        <span className="tw:font-semibold! text-muted" style={{ fontSize: "10px" }}>
                          Carousel ({form.carouselCards?.length || 0} cards)
                        </span>
                        <span className="text-muted" style={{ fontSize: "9.5px" }}>
                          Swipe horizontally →
                        </span>
                      </div>
                      <WhatsappCarouselPreview cards={form.carouselCards || []} />
                    </div>
                  )}

                  {/* Buttons */}
                  {form.templateType !== "CAROUSEL" && form.buttons && form.buttons.some((button) => button.text || button.value) && (
                    <div className="tw:flex! tw:flex-col! tw:gap-1!">
                      {form.buttons.filter((button) => button.text || button.value).map((b, bIdx) => (
                        <div
                          key={bIdx}
                          className="bg-white tw:text-center! tw:py-2! tw:px-2! tw:rounded-md! tw:shadow-sm! border tw:font-semibold! tw:flex! tw:items-center! tw:justify-center! tw:gap-1!"
                          style={{
                            fontSize: "11px",
                            color: "#00a884",
                          }}
                        >
                          {b.type === "URL" && <FaExternalLinkAlt size={9} />}
                          {b.type === "PHONE_NUMBER" && <FaPhone size={9} />}
                          {b.type === "QUICK_REPLY" && <FaReply size={9} />}
                          {b.type === "COPY_CODE" && <FaCopy size={9} />}
                          <span className="tw:truncate!">{b.text || b.value}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Variable Pills */}
                  {detectedVariables.some((num) => sampleVariables[num]?.trim()) && (
                    <div className="tw:mt-2! tw:p-2! bg-white tw:rounded-md! border tw:text-center!">
                      <div className="text-muted tw:font-semibold!" style={{ fontSize: "9.5px" }}>
                        Sample values
                      </div>
                      <div className="tw:flex! tw:flex-wrap! tw:justify-center! tw:gap-1! tw:mt-1!">
                        {detectedVariables.filter((num) => sampleVariables[num]?.trim()).map((num) => (
                          <span
                            key={num}
                            className="badge bg-light text-primary border"
                            style={{ fontSize: "9px" }}
                          >
                            &#123;&#123;{num}&#125;&#125; → {sampleVariables[num]}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* ── META GUIDELINES COMPLIANCE LIVE AUDIT (MOVED INTO RIGHT PANE BLANK AREA) ── */}
              <div className="tw:w-full! bg-white tw:rounded-lg! border tw:shadow-sm! tw:p-4! tw:mt-4! wa-template-audit">
                <div className="tw:flex! tw:items-center! tw:justify-between! tw:mb-2! tw:pb-1! border-bottom">
                  <div className="tw:flex! tw:items-center! tw:gap-2!">
                    <FaShieldAlt className="text-success" size={13} />
                    <span className="tw:font-bold! small text-dark">Compliance Live Audit</span>
                  </div>
                  <Badge
                    color={metaCompliance.every((c) => c.valid) ? "success" : "warning"}
                    pill
                    className="tw:font-bold!"
                    style={{ fontSize: "10px" }}
                  >
                    {metaCompliance.filter((c) => c.valid).length}/{metaCompliance.length} Passed
                  </Badge>
                </div>
                <div className="tw:flex! tw:flex-col! tw:gap-2!">
                  {metaCompliance.map((chk, cIdx) => (
                    <div
                      key={cIdx}
                      className="tw:flex! tw:items-start! tw:gap-2! tw:p-2! tw:rounded-md!"
                      style={{
                        background: chk.valid ? "#f2fcf5" : chk.critical ? "#fff5f5" : "#fffbf0",
                        border: `1px solid ${chk.valid ? "#b7ebc7" : chk.critical ? "#fed7d7" : "#feebc8"}`
                      }}
                    >
                      {chk.valid ? (
                        <FaCheckCircle className="text-success tw:mt-1! tw:shrink-0!" size={12} />
                      ) : chk.critical ? (
                        <FaExclamationTriangle className="text-danger tw:mt-1! tw:shrink-0!" size={12} />
                      ) : (
                        <FaInfoCircle className="text-warning tw:mt-1! tw:shrink-0!" size={12} />
                      )}
                      <div className="tw:grow! tw:overflow-hidden!">
                        <div className="tw:font-semibold! text-dark" style={{ fontSize: "11px", lineHeight: "1.3" }}>
                          {chk.label}
                        </div>
                        <div
                          className={`small ${chk.valid ? "text-success" : chk.critical ? "text-danger" : "tw:font-semibold!"}`}
                          style={{
                            fontSize: "10px",
                            lineHeight: "1.2",
                            color: chk.valid || chk.critical ? undefined : "#92400e",
                          }}
                        >
                          {chk.message}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </Col>
          </Row>
        </ModalBody>

        <ModalFooter className="bg-white tw:flex! tw:justify-between! tw:items-center! tw:py-4! tw:px-6!">
          <div className="tw:flex! tw:items-center! tw:gap-2!">
            <span className="small text-muted tw:flex! tw:items-center! tw:gap-1!">
              <FaSave className="text-secondary" /> Auto-saved locally
            </span>
            {hasSavedDraft && (
              <Button
                color="link"
                size="sm"
                className="text-danger tw:p-0! tw:ms-2!"
                style={{ fontSize: "11px" }}
                onClick={handleClearDraft}
              >
                Discard Session Draft
              </Button>
            )}
          </div>

          <div className="tw:flex! tw:items-center! tw:gap-2!">
            <Button color="light" outline onClick={() => setModal(false)} className="tw:px-4!">
              Cancel
            </Button>

            {/* SAVE AS DRAFT BUTTON */}
            <Button
              color="secondary"
              outline
              disabled={btnLoading}
              onClick={() => handleSave("DRAFT")}
              className="tw:font-bold! tw:px-4! tw:flex! tw:items-center! tw:gap-2!"
            >
              {btnLoading ? <Spinner size="sm" /> : <FaSave size={12} />}
              <span>Save as Draft</span>
            </Button>

            {/* SUBMIT FOR META APPROVAL BUTTON */}
            <Button
              color="success"
              disabled={btnLoading}
              onClick={() => handleSave("SUBMIT_META")}
              className="tw:font-bold! tw:px-6! tw:flex! tw:items-center! tw:gap-2! tw:shadow-sm! text-white"
              style={{ background: "#008069", borderColor: "#008069" }}
            >
              {btnLoading ? <Spinner size="sm" /> : <FaPaperPlane size={12} />}
              <span>Submit for Meta Approval</span>
            </Button>
          </div>
        </ModalFooter>
      </Modal>

      <Modal
        isOpen={mediaLibraryOpen}
        toggle={() => setMediaLibraryOpen(false)}
        centered
        size="lg"
      >
        <ModalHeader toggle={() => setMediaLibraryOpen(false)}>
          Select Header Media
        </ModalHeader>
        <ModalBody>
          {mediaLibraryLoading ? (
            <div className="tw:text-center! tw:py-6!"><Spinner size="sm" /></div>
          ) : mediaLibraryFiles.length === 0 ? (
            <Alert color="light" className="tw:text-center! tw:mb-0!">
              No uploaded media found. Use the Upload button to add a header file.
            </Alert>
          ) : compatibleMediaFiles.length === 0 ? (
            <Alert color="light" className="tw:text-center! tw:mb-0!">
              No media matches this header type. Upload a compatible file to continue.
            </Alert>
          ) : (
            <Row className="grid-space-2">
              {compatibleMediaFiles.map((file) => {
                  const url = toAbsoluteMediaUrl(file.filePath);
                  const ext = String(file.originalName || "").split(".").pop()?.toLowerCase();
                  return (
                    <Col xs={6} md={3} key={file._id}>
                      <button
                        type="button"
                        className="btn border tw:w-full! tw:p-2! tw:h-full!"
                        onClick={() => selectLibraryMedia(file)}
                      >
                        {["jpg", "jpeg", "png", "gif", "webp"].includes(ext) ? (
                          <img
                            src={url}
                            alt={file.originalName}
                            className="tw:rounded-md! tw:mb-1!"
                            style={{ width: "100%", height: "90px", objectFit: "cover" }}
                          />
                        ) : (
                          <div className="tw:flex! tw:items-center! tw:justify-center! bg-light tw:rounded-md! tw:mb-1!" style={{ height: "90px" }}>
                            <FaFileAlt size={28} className="text-secondary" />
                          </div>
                        )}
                        <div className="tw:truncate! small tw:font-semibold!">{file.originalName || file.fileName}</div>
                      </button>
                    </Col>
                  );
                })}
            </Row>
          )}
        </ModalBody>
      </Modal>

      {/* ── STANDALONE MOBILE PREVIEW MODAL (FROM TABLE ACTION) ── */}
      <Modal
        isOpen={!!previewTemplate}
        toggle={() => setPreviewTemplate(null)}
        centered
        aria-label="WhatsApp template preview"
        modalClassName="wa-phone-modal-wrapper"
        className="wa-phone-modal-dialog"
        contentClassName="wa-phone-modal-content"
      >
        <ModalBody className="wa-phone-modal-body tw:p-0! tw:flex! tw:justify-center!">
          {/* ── PHONE FRAME ── */}
          <div className="tw:mx-auto! tw:relative! wa-phone-frame">
            {/* ── Notch ── */}
            <div className="tw:flex! tw:justify-center! wa-phone-notch-area">
              <div className="wa-phone-notch">
                <div className="wa-phone-notch-camera"></div>
                <div className="wa-phone-notch-speaker"></div>
              </div>
            </div>

            {/* ── WhatsApp Chat Header ── */}
            <div className="tw:flex! tw:items-center! tw:gap-2! tw:px-4! wa-phone-chat-header">
              <div className="tw:flex! tw:items-center! tw:justify-center! tw:rounded-full! tw:shrink-0! wa-phone-avatar">
                <FaWhatsapp size={18} className="text-white" />
              </div>
              <div className="tw:grow! tw:overflow-hidden!">
                <div className="text-white tw:font-bold! tw:truncate! wa-phone-contact-name">
                  {previewTemplate?.name || "WhatsApp template"}
                </div>
                <div className="wa-phone-contact-status">
                  {previewTemplate?.category || "Template preview"}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPreviewTemplate(null)}
                className="btn btn-sm tw:p-0! tw:rounded-full! tw:flex! tw:items-center! tw:justify-center! wa-phone-close-btn"
                title="Close Preview"
                aria-label="Close"
              >
                <FaTimes size={11} className="text-white" />
              </button>
            </div>

            {/* ── Chat Area (WhatsApp Background) ── */}
            <div className="tw:grow! tw:p-4! wa-phone-chat-area">
              {/* ── Chat Bubble ── */}
              <div className="tw:flex! tw:justify-start! tw:mb-2!">
                <div className="tw:relative! wa-phone-bubble">
                  {/* Bubble tail */}
                  <div className="wa-phone-bubble-tail"></div>

                  {/* Header */}
                  {previewHeaderType !== "NONE" && (
                    <div className="tw:mb-1! tw:pb-1! wa-phone-header-sep">
                      {previewHeaderType === "TEXT" ? (
                        <div className="tw:font-bold! wa-phone-header-text">
                          {previewTemplate.headerText || previewTemplate?.header?.text || previewTemplate?.headerContent}
                        </div>
                      ) : previewHeaderType === "IMAGE" && previewHeaderUrl ? (
                        <img
                          src={previewHeaderUrl}
                          alt="Template header"
                          className="img-fluid tw:rounded-md! tw:w-full!"
                          style={{ maxHeight: "140px", objectFit: "cover" }}
                        />
                      ) : (
                        <div className="tw:flex! tw:items-center! tw:justify-center! tw:rounded-md! wa-phone-media-placeholder">
                          {previewHeaderType === "VIDEO"
                            ? "Video header"
                            : previewHeaderType === "LOCATION"
                              ? "Pinned map location"
                              : previewHeaderType === "DOCUMENT"
                                ? previewHeaderUrl.split("/").pop()?.split("?")[0] || "Document header"
                                : previewHeaderType}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Body */}
                  {previewTemplate?.body?.trim() ? (
                    <div
                      className="wa-phone-body"
                      dangerouslySetInnerHTML={{
                        __html: renderFormattedText(previewTemplate.body.replace(/\\n/g, "\n"))
                      }}
                    />
                  ) : (
                    <div className="wa-phone-body text-muted">No message content</div>
                  )}

                  {/* Footer */}
                  {(previewTemplate?.footer || previewTemplate?.footer?.text) && (
                    <div className="tw:mt-1! wa-phone-footer">
                      {typeof previewTemplate.footer === "object"
                        ? previewTemplate.footer.text
                        : previewTemplate.footer}
                    </div>
                  )}

                </div>
              </div>

              {/* ── Carousel Preview inside Standalone Phone Frame ── */}
              {previewTemplate?.templateType === "CAROUSEL" && Array.isArray(previewTemplate.carouselCards) && previewTemplate.carouselCards.length > 0 && (
                <div className="tw:mb-2!">
                  <WhatsappCarouselPreview cards={previewTemplate.carouselCards} />
                </div>
              )}

              {/* ── Action Buttons ── */}
              {previewTemplate?.buttons?.some((button) => button.text || button.value || button.url) && (
                <div className="tw:flex! tw:justify-start! tw:mb-2!" style={{ maxWidth: "85%" }}>
                  <div className="tw:w-full! tw:flex! tw:flex-col! tw:gap-1!">
                    {previewTemplate.buttons.filter((button) => button.text || button.value || button.url).map((b, i) => (
                      <div
                        key={i}
                        className="tw:flex! tw:items-center! tw:justify-center! tw:gap-1! tw:w-full! wa-phone-action-btn"
                      >
                        {b.type === "URL" && <FaExternalLinkAlt size={10} />}
                        {b.type === "PHONE_NUMBER" && <FaPhone size={10} />}
                        {b.type === "QUICK_REPLY" && <FaReply size={10} />}
                        {b.type === "COPY_CODE" && <FaCopy size={10} />}
                        <span>{b.text || b.value || b.url}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* ── Home indicator ── */}
            <div className="tw:flex! tw:justify-center! wa-phone-home-indicator">
              <div className="wa-phone-home-bar"></div>
            </div>
          </div>
        </ModalBody>
      </Modal>
    </div>
  );
};

export default WhatsappTemplates;
