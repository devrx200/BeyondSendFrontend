import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import {
  Card, CardBody, CardHeader, Button, Table, Modal,
  ModalHeader, ModalBody, ModalFooter, Form, FormGroup,
  Label, Input, Badge, Row, Col, Progress, InputGroup, InputGroupText,
  Spinner, Alert
} from "reactstrap";
import {
  FaWhatsapp, FaPlus, FaSearch, FaPlay, FaPause,
  FaCheckCircle, FaClock, FaChartBar, FaTrash, FaCheck,
  FaSyncAlt, FaUsers, FaUser, FaFileImport,
  FaMobileAlt, FaLayerGroup, FaPaperPlane, FaImage, FaUpload
} from "react-icons/fa";
import * as XLSX from "xlsx";
import { io } from "socket.io-client";
import apiClient, { BASE_HOST, getApiResponseData } from "@apiService";
import { useToast, ToastContainer, wpSwal } from "../../../utilities/WPToast";
import { isAdminOrDevOps } from "../../../utilities/authRole";
import { PageLoader } from "@/components";
import WhatsappOptInPanel from "@/components/common/WhatsappOptInPanel";

const WhatsappCampaigns = () => {
  const { toasts, toast } = useToast();

  const [campaigns, setCampaigns] = useState([]);
  const [lists, setLists] = useState([]);
  const [allContacts, setAllContacts] = useState([]);
  const [allEligibleContactsCount, setAllEligibleContactsCount] = useState(0);
  const [templates, setTemplates] = useState([]);
  const [primaryAccount, setPrimaryAccount] = useState(null);
  const [loading, setLoading] = useState(true);
  const [btnLoading, setBtnLoading] = useState(false);
  const [campaignError, setCampaignError] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [modal, setModal] = useState(false);

  // Audience targeting mode: "GROUP" | "INDIVIDUAL" | "CSV" | "DIRECT"
  const [targetMode, setTargetMode] = useState("GROUP");

  // Selection states
  const [selectedIndividualIds, setSelectedIndividualIds] = useState([]);
  const [allEligibleContactsSelected, setAllEligibleContactsSelected] = useState(false);
  const [excludedContactIds, setExcludedContactIds] = useState([]);
  const [parsedCsvContacts, setParsedCsvContacts] = useState([]);
  const [directNumbersText, setDirectNumbersText] = useState("");
  const [contactSearchTerm, setContactSearchTerm] = useState("");
  const [templateSearch, setTemplateSearch] = useState("");
  const [jsonPasteText, setJsonPasteText] = useState("");
  const [showJsonPaste, setShowJsonPaste] = useState(false);
  const [optInReport, setOptInReport] = useState(null);
  const [sendOnlyOptedIn, setSendOnlyOptedIn] = useState(true);

  // Real-Time Delivery Report Modal State
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [reportCampaignId, setReportCampaignId] = useState("");
  const [reportLoading, setReportLoading] = useState(false);
  const [reportSyncing, setReportSyncing] = useState(false);
  const [reportAutoSync, setReportAutoSync] = useState(true);
  const [reportData, setReportData] = useState(null);
  const [reportError, setReportError] = useState("");
  const [reportLastUpdated, setReportLastUpdated] = useState(null);
  const [reportStatusFilter, setReportStatusFilter] = useState("ALL");
  const [reportSearch, setReportSearch] = useState("");
  const [reportPage, setReportPage] = useState(1);
  const reportFetchInFlight = useRef(null);
  const reportRequestSequence = useRef(0);
  const reportSyncInFlight = useRef(false);
  const [mediaLibraryOpen, setMediaLibraryOpen] = useState(false);
  const [mediaLibraryFiles, setMediaLibraryFiles] = useState([]);

  const [form, setForm] = useState({
    name: "",
    senderId: "",
    category: "MARKETING",
    wabaTemplateId: "",
    selectedTemplateObj: null,
    listId: "",
    audienceName: "",
    totalRecipients: 0,
    templateParameters: [],
    headerMediaUrl: "",
    scheduleType: "IMMEDIATE",
    scheduledFor: new Date().toISOString().slice(0, 16),
    messageBody: ""
  });

  const refreshCampaignList = useCallback(async () => {
    try {
      const response = await apiClient.get("/whatsapp/campaigns/list");
      const data = getApiResponseData(response);
      setCampaigns(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("Refresh WhatsApp campaigns error:", error);
    }
  }, []);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const [cmpRes, listRes, tplRes, conRes] = await Promise.all([
        apiClient.get("/whatsapp/campaigns/list"),
        apiClient.get("/contact-lists/list", {
          params: { channel: "WHATSAPP", accountScope: true, limit: 100 },
        }),
        apiClient.get("/whatsapp/templates/list", {
          params: { status: "APPROVED", limit: "ALL" }
        }),
        apiClient.get("/contacts/list", {
          params: {
            channel: "WHATSAPP",
            eligibleOnly: true,
            accountScope: true,
            limit: 100,
          },
        })
      ]);

      const cmpData = getApiResponseData(cmpRes);
      let listData = getApiResponseData(listRes);
      let nextCursor = listRes?.pageInfo?.nextCursor;
      while (listRes?.pageInfo?.hasMore && nextCursor) {
        const nextPage = await apiClient.get("/contact-lists/list", {
          params: { channel: "WHATSAPP", accountScope: true, limit: 100, cursor: nextCursor },
        });
        const nextLists = getApiResponseData(nextPage);
        if (Array.isArray(nextLists)) {
          listData = [...(Array.isArray(listData) ? listData : []), ...nextLists];
        }
        nextCursor = nextPage?.pageInfo?.nextCursor;
        if (!nextPage?.pageInfo?.hasMore) break;
      }
      const tplData = getApiResponseData(tplRes);
      const conData = getApiResponseData(conRes);
      const templateResponse =
        tplRes?.success !== undefined
          ? tplRes
          : tplRes?.data?.success !== undefined
            ? tplRes.data
            : tplRes;
      const configId = String(templateResponse?.primaryConfigId || "");
      const provider = String(templateResponse?.primaryProvider || "").toLowerCase();

      setCampaigns(Array.isArray(cmpData) ? cmpData : []);
      setLists(Array.isArray(listData) ? listData : []);
      setAllEligibleContactsCount(Number(conRes?.pagination?.total) || 0);
      setPrimaryAccount({
        configId,
        configName: templateResponse?.primaryConfigName || "",
        provider,
        senderNumber: templateResponse?.primarySenderNumber || "",
        credentialsConfigured: templateResponse?.primaryCredentialsConfigured === true,
      });
      setTemplates(
        Array.isArray(tplData)
          ? tplData.filter((template) => {
              const mappings = template.providerTemplates || [];
              const activeMapping = configId
                ? mappings.find((mapping) => mapping.configId === configId)
                : mappings.find(
                    (mapping) =>
                      String(mapping.providerCode || "").toLowerCase() === provider
                  );
              if (mappings.length > 0 && !activeMapping) return false;
              return (
                String(
                  activeMapping?.status ||
                    (mappings.length === 0
                      ? template.providerStatus || template.status
                      : "")
                ).toUpperCase() === "APPROVED"
              );
            })
          : []
      );
      setAllContacts(Array.isArray(conData) ? conData : []);
    } catch (err) {
      console.error("Fetch WhatsApp campaigns error:", err);
      toast.error(err?.response?.data?.message || "Failed to load WhatsApp campaigns");
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    const timer = window.setTimeout(fetchData, 0);
    return () => window.clearTimeout(timer);
  }, [fetchData]);

  useEffect(() => {
    const hasActiveCampaign = campaigns.some((campaign) =>
      ["QUEUED", "PROCESSING", "SCHEDULED"].includes(campaign.status)
    );
    if (!hasActiveCampaign) return undefined;
    const timer = window.setInterval(refreshCampaignList, 15000);
    return () => window.clearInterval(timer);
  }, [campaigns, refreshCampaignList]);

  const handleListChange = (listId) => {
    const found = lists.find(l => String(l._id) === String(listId));
    setForm(prev => ({
      ...prev,
      listId,
      audienceName: found ? found.name : "Custom Audience",
      totalRecipients: found ? (found.validContacts ?? found.totalContacts ?? 0) : 0
    }));
  };

  const handleTemplateChange = (tplId) => {
    const found = templates.find(t => String(t._id) === String(tplId) || String(t.id) === String(tplId));
    const variableCount = new Set(found?.body?.match(/\{\{\d+\}\}/g) || []).size;
    const candidateMedia = String(found?.mediaUrl || found?.header?.mediaUrl || "").trim();
    const defaultHttpMedia = /^https?:\/\//i.test(candidateMedia)
      ? candidateMedia
      : candidateMedia
        ? `${String(BASE_HOST || "").replace(/\/$/, "")}${candidateMedia.startsWith("/") ? "" : "/"}${candidateMedia}`
        : "";
    setForm(prev => ({
      ...prev,
      wabaTemplateId: found?._id || found?.id || "",
      selectedTemplateObj: found || null,
      messageBody: found ? (found.body || "") : "",
      templateParameters: Array.from({ length: variableCount }, () => ""),
      headerMediaUrl: defaultHttpMedia,
    }));
  };

  const openHeaderMediaLibrary = async () => {
    setMediaLibraryOpen(true);
    try {
      const res = await apiClient.get("/files/list");
      setMediaLibraryFiles(Array.isArray(res?.data?.data) ? res.data.data : []);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to load media library");
      setMediaLibraryFiles([]);
    }
  };

  const toAbsoluteMediaUrl = (filePath) => {
    const path = String(filePath || "").trim();
    if (/^https?:\/\//i.test(path)) return path;
    if (!path) return "";
    return `${String(BASE_HOST || "").replace(/\/$/, "")}${path.startsWith("/") ? "" : "/"}${path}`;
  };

  const uploadCampaignHeaderMedia = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const headerType = String(
      form.selectedTemplateObj?.headerType ||
      form.selectedTemplateObj?.header?.type ||
      ""
    ).toUpperCase();
    const ext = file.name.split(".").pop()?.toLowerCase();
    const valid =
      (headerType === "IMAGE" && ["jpg", "jpeg", "png", "gif", "webp"].includes(ext)) ||
      (headerType === "VIDEO" && ["mp4", "mov", "webm", "3gp"].includes(ext)) ||
      (headerType === "DOCUMENT" && ext === "pdf");
    if (!valid) {
      toast.error(`Select a valid ${headerType.toLowerCase()} header file.`);
      return;
    }
    const formData = new FormData();
    formData.append("file", file);
    formData.append("fileName", file.name.replace(/\.[^/.]+$/, ""));
    try {
      setBtnLoading(true);
      const res = await apiClient.post("/files/upload", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      const uploaded = getApiResponseData(res);
      const url = toAbsoluteMediaUrl(uploaded?.filePath);
      if (!url) throw new Error("Uploaded media did not return a URL.");
      setForm((previous) => ({ ...previous, headerMediaUrl: url }));
      toast.success("Header media uploaded successfully.");
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || "Header media upload failed.");
    } finally {
      setBtnLoading(false);
    }
  };

  const filteredTemplates = useMemo(() => {
    const term = templateSearch.trim().toLowerCase();
    if (!term) return templates;
    return templates.filter((template) =>
      [template.name, template.category, template.body]
        .some((value) => String(value || "").toLowerCase().includes(term))
    );
  }, [templateSearch, templates]);

  const normalizeParsedContactsList = useCallback((rows) => {
    const map = new Map();
    for (const r of rows || []) {
      if (!r) continue;
      if (typeof r === "string" || typeof r === "number") {
        const phone = String(r).trim();
        if (phone && !map.has(phone)) {
          map.set(phone, { fullName: "", name: "", phone, mobileNumber: phone, whatsappNumber: phone });
        }
        continue;
      }
      if (typeof r === "object") {
        const normalizedFields = Object.fromEntries(
          Object.entries(r).map(([key, value]) => [
            String(key).toLowerCase().replace(/[^a-z0-9]/g, ""),
            value,
          ])
        );
        const pick = (keys) => {
          for (const key of keys) {
            if (normalizedFields[key] !== undefined && normalizedFields[key] !== "") {
              return normalizedFields[key];
            }
          }
          return "";
        };
        const name = String(
          pick(["fullname", "name", "customername", "contactname", "firstname"])
        ).trim();
        const phone = String(
          pick([
            "whatsappnumber",
            "whatsapp",
            "mobilenumber",
            "mobilephone",
            "mobile",
            "phonenumber",
            "phone",
            "number",
            "recipient",
            "to",
            "contact",
          ])
        ).trim();
        if (phone && !map.has(phone)) {
          map.set(phone, { fullName: name, name, phone, mobileNumber: phone, whatsappNumber: phone });
        }
      }
    }
    return Array.from(map.values());
  }, []);

  const parseJsonOrTextInput = useCallback((rawText, label = "Pasted JSON / Bulk") => {
    const trimmed = String(rawText || "").trim();
    if (!trimmed) {
      setParsedCsvContacts([]);
      return [];
    }
    let rows = [];
    if (trimmed.startsWith("[") || trimmed.startsWith("{")) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) rows = parsed;
        else if (Array.isArray(parsed?.contacts)) rows = parsed.contacts;
        else if (Array.isArray(parsed?.recipients)) rows = parsed.recipients;
        else if (Array.isArray(parsed?.numbers)) rows = parsed.numbers;
      } catch {
        toast.error("Invalid JSON syntax. Expecting an array of phone strings or objects.");
        return [];
      }
    } else {
      rows = trimmed.split(/[\n,;\s]+/).filter(Boolean);
    }
    const normalized = normalizeParsedContactsList(rows);
    setParsedCsvContacts(normalized);
    setForm(prev => ({ ...prev, totalRecipients: normalized.length, audienceName: `${label} (${normalized.length})` }));
    return normalized;
  }, [normalizeParsedContactsList, toast]);

  const handleCsvUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    const lowerName = file.name.toLowerCase();
    const isExcel = lowerName.endsWith(".xlsx") || lowerName.endsWith(".xls");
    const isJson = lowerName.endsWith(".json");

    reader.onload = (evt) => {
      try {
        const data = evt.target.result;
        if (isJson) {
          const normalized = parseJsonOrTextInput(data, `JSON Import (${file.name})`);
          toast.info(`Parsed ${normalized.length} unique numbers from ${file.name}`);
          return;
        }
        const workbook = XLSX.read(data, { type: isExcel ? "binary" : "string" });
        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        const matrix = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "" });
        const normalizedHeaders = (matrix[0] || []).map((value) =>
          String(value).toLowerCase().replace(/[^a-z0-9]/g, "")
        );
        const phoneHeaders = new Set([
          "whatsappnumber", "whatsapp", "mobilenumber", "mobilephone",
          "mobile", "phonenumber", "phone", "number", "recipient", "to", "contact",
        ]);
        const hasHeader = normalizedHeaders.some((value) => phoneHeaders.has(value));
        const rows = hasHeader
          ? matrix.slice(1).map((cells) =>
              Object.fromEntries(
                (matrix[0] || []).map((header, index) => [String(header || ""), cells[index] ?? ""])
              )
            )
          : matrix
              .filter((cells) => cells.some((value) => String(value).trim()))
              .map((cells) => cells[0]);
        const normalized = normalizeParsedContactsList(rows);
        setParsedCsvContacts(normalized);
        setForm(prev => ({ ...prev, totalRecipients: normalized.length, audienceName: `File Import (${file.name})` }));
        toast.info(`Parsed ${normalized.length} contacts from ${file.name}`);
      } catch (err) {
        console.error("Parse file error:", err);
        toast.error("Failed to parse file. Supported formats: CSV, Excel (.xlsx/.xls), and JSON.");
      }
    };

    if (isExcel) reader.readAsBinaryString(file);
    else reader.readAsText(file);
  };

  const directParsedNumbers = useMemo(() => {
    const parts = directNumbersText.split(/[\n,;\s]+/).map(p => p.trim()).filter(Boolean);
    const unique = Array.from(new Set(
      parts
        .map((part) => part.replace(/[^\d+]/g, ""))
        .filter((phone) => {
          const digits = phone.replace(/\D/g, "").length;
          return digits >= 8 && digits <= 15;
        })
    ));
    return unique;
  }, [directNumbersText]);

  const effectiveRecipientCount = useMemo(() => {
    if (targetMode === "GROUP") return form.totalRecipients || 0;
    if (targetMode === "INDIVIDUAL") {
      return allEligibleContactsSelected
        ? Math.max(0, allEligibleContactsCount - excludedContactIds.length)
        : selectedIndividualIds.length;
    }
    if (targetMode === "CSV") return parsedCsvContacts.length;
    if (targetMode === "DIRECT") return directParsedNumbers.length;
    return 0;
  }, [
    targetMode,
    form.totalRecipients,
    selectedIndividualIds,
    allEligibleContactsSelected,
    allEligibleContactsCount,
    excludedContactIds,
    parsedCsvContacts,
    directParsedNumbers,
  ]);

  const optInCheckPayload = useMemo(() => {
    if (targetMode === "GROUP" && form.listId) return { listId: form.listId };
    if (targetMode === "INDIVIDUAL") {
      if (allEligibleContactsSelected) {
        return { allContacts: true, excludedContactIds };
      }
      if (selectedIndividualIds.length > 0) {
        return { contactIds: selectedIndividualIds };
      }
      return null;
    }
    if (targetMode === "CSV" && parsedCsvContacts.length > 0) {
      return { contacts: parsedCsvContacts };
    }
    if (targetMode === "DIRECT" && directParsedNumbers.length > 0) {
      return { contacts: directNumbersText };
    }
    return null;
  }, [
    targetMode,
    form.listId,
    allEligibleContactsSelected,
    excludedContactIds,
    selectedIndividualIds,
    parsedCsvContacts,
    directParsedNumbers.length,
    directNumbersText,
  ]);

  const optInAutoCheckKey = useMemo(() => {
    if (targetMode === "GROUP") return `GROUP:${form.listId || ""}`;
    if (targetMode === "INDIVIDUAL") {
      return `IND:${allEligibleContactsSelected}:${selectedIndividualIds.length}:${selectedIndividualIds.slice(0, 5).join(",")}:${excludedContactIds.length}`;
    }
    if (targetMode === "CSV") {
      const first = parsedCsvContacts[0]?.phone || "";
      const last = parsedCsvContacts[parsedCsvContacts.length - 1]?.phone || "";
      return `CSV:${parsedCsvContacts.length}:${first}:${last}`;
    }
    if (targetMode === "DIRECT") {
      return `DIR:${directParsedNumbers.length}:${directParsedNumbers.slice(0, 3).join(",")}:${directParsedNumbers.slice(-2).join(",")}`;
    }
    return "";
  }, [
    targetMode,
    form.listId,
    allEligibleContactsSelected,
    selectedIndividualIds,
    excludedContactIds,
    parsedCsvContacts,
    directParsedNumbers,
  ]);

  const finalSendCount = useMemo(() => {
    if (optInReport?.summary) {
      if (sendOnlyOptedIn) return Number(optInReport.summary.willSend || 0);
      return Math.max(
        0,
        Number(optInReport.summary.validUnique || 0) - Number(optInReport.summary.suppressed || 0)
      );
    }
    return effectiveRecipientCount;
  }, [optInReport, sendOnlyOptedIn, effectiveRecipientCount]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setCampaignError("");
    if (!form.name.trim()) {
      toast.warning("Campaign Name is required");
      return;
    }

    if (targetMode === "GROUP" && !form.listId) {
      toast.warning("Please select a target Audience Group");
      return;
    }
    if (
      targetMode === "INDIVIDUAL" &&
      !allEligibleContactsSelected &&
      selectedIndividualIds.length === 0
    ) {
      toast.warning("Please select at least one contact");
      return;
    }
    if (targetMode === "CSV" && parsedCsvContacts.length === 0) {
      toast.warning("Please upload a CSV file with WhatsApp numbers");
      return;
    }
    if (targetMode === "DIRECT" && effectiveRecipientCount === 0) {
      toast.warning("Please enter at least one WhatsApp number");
      return;
    }
    if (!form.wabaTemplateId) {
      toast.warning("Select an approved WhatsApp template");
      return;
    }
    if (
      form.scheduleType === "SCHEDULED" &&
      (!form.scheduledFor || new Date(form.scheduledFor) <= new Date())
    ) {
      toast.warning("Choose a schedule time in the future");
      return;
    }

    try {
      setBtnLoading(true);

      const contacts =
        targetMode === "CSV"
          ? parsedCsvContacts
          : targetMode === "DIRECT"
            ? directNumbersText
            : undefined;
      const calculatedAudienceName =
        targetMode === "GROUP"
          ? lists.find((list) => String(list._id) === String(form.listId))?.name
          : targetMode === "CSV"
            ? `Bulk Import (${parsedCsvContacts.length})`
            : targetMode === "DIRECT"
              ? `Direct Numbers (${effectiveRecipientCount})`
                : `Selected Contacts (${effectiveRecipientCount})`;

      const res = await apiClient.post(
        "/whatsapp/campaigns/create",
        {
          name: form.name.trim(),
          category: form.category,
          templateId: form.wabaTemplateId,
          templateParameters: form.templateParameters,
          headerMediaUrl: form.headerMediaUrl?.trim() || undefined,
          configId: primaryAccount?.configId || undefined,
          audienceName: calculatedAudienceName || "WhatsApp Audience",
          listId: targetMode === "GROUP" ? form.listId : undefined,
          contactIds: targetMode === "INDIVIDUAL" ? selectedIndividualIds : undefined,
          allContacts: targetMode === "INDIVIDUAL" && allEligibleContactsSelected,
          excludedContactIds:
            targetMode === "INDIVIDUAL" && allEligibleContactsSelected
              ? excludedContactIds
              : undefined,
          contacts,
          sendOnlyOptedIn,
          scheduleType: form.scheduleType,
          scheduledFor: form.scheduleType === "SCHEDULED"
            ? new Date(form.scheduledFor).toISOString()
            : undefined
        },
        { timeout: 120000 }
      );

      const diagnostics = res?.recipientDiagnostics;
      const skipParts = [];
      if (Number(diagnostics?.suppressedCount || 0) > 0) skipParts.push(`${diagnostics.suppressedCount} opted-out`);
      if (Number(diagnostics?.unregisteredSkippedCount || 0) > 0) skipParts.push(`${diagnostics.unregisteredSkippedCount} unregistered`);
      if (Number(diagnostics?.invalidCount || 0) > 0) skipParts.push(`${diagnostics.invalidCount} invalid`);
      if (Number(diagnostics?.duplicateCount || 0) > 0) skipParts.push(`${diagnostics.duplicateCount} duplicate`);
      toast.success(
        skipParts.length > 0
          ? `${res?.message || "WhatsApp campaign created successfully!"} Skipped safely: ${skipParts.join(", ")}.`
          : res?.message || "WhatsApp campaign created successfully!"
      );
      setModal(false);
      setParsedCsvContacts([]);
      setSelectedIndividualIds([]);
      setAllEligibleContactsSelected(false);
      setExcludedContactIds([]);
      setDirectNumbersText("");
      setOptInReport(null);
      setForm({
        name: "",
        category: "MARKETING",
        wabaTemplateId: "",
        selectedTemplateObj: null,
        listId: "",
        audienceName: "",
        totalRecipients: 0,
        templateParameters: [],
        headerMediaUrl: "",
        scheduleType: "IMMEDIATE",
        scheduledFor: new Date().toISOString().slice(0, 16),
        messageBody: ""
      });
      await fetchData();
    } catch (err) {
      const message =
        err?.response?.data?.message ||
        err?.message ||
        "Campaign creation failed. Check the active WhatsApp account and try again.";
      setCampaignError(message);
      toast.error(message);
    } finally {
      setBtnLoading(false);
    }
  };

  const handleToggleStatus = async (id) => {
    try {
      const res = await apiClient.patch(`/whatsapp/campaigns/toggle-status/${id}`);
      toast.success(res?.data?.message || `Campaign status updated`);
      await fetchData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Status toggle failed");
    }
  };

  const handleDelete = async (id, name) => {
    const isConfirmed = await wpSwal.confirm(
      "Delete WhatsApp Campaign?",
      `Are you sure you want to remove '${name}'?`
    );
    if (!isConfirmed) return;

    try {
      const res = await apiClient.delete(`/whatsapp/campaigns/delete/${id}`);
      toast.success(res?.data?.message || "Campaign deleted");
      fetchData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Deletion failed");
    }
  };

  const fetchCampaignReport = useCallback(async (cid, opts = {}) => {
    const idToLoad = cid || reportCampaignId;
    if (!idToLoad) return;
    const params = {
      page: opts.page ?? reportPage,
      limit: 25,
      status: opts.status ?? reportStatusFilter,
      search: opts.search ?? reportSearch,
    };
    const requestKey = JSON.stringify([idToLoad, params]);
    if (reportFetchInFlight.current?.key === requestKey) return;
    const requestId = ++reportRequestSequence.current;
    reportFetchInFlight.current = { key: requestKey, requestId };
    if (!opts.silent) setReportLoading(true);
    try {
      const res = await apiClient.get(`/whatsapp/campaigns/${idToLoad}/report`, {
        params,
      });
      if (requestId === reportRequestSequence.current) {
        setReportData(getApiResponseData(res));
        setReportError("");
        setReportLastUpdated(new Date());
      }
    } catch (err) {
      const message = err?.response?.data?.message || err?.message || "Failed to refresh delivery report.";
      if (requestId === reportRequestSequence.current) setReportError(message);
      if (!opts.silent && requestId === reportRequestSequence.current) {
        toast.error(message);
      }
    } finally {
      if (reportFetchInFlight.current?.requestId === requestId) {
        reportFetchInFlight.current = null;
      }
      if (!opts.silent && requestId === reportRequestSequence.current) setReportLoading(false);
    }
  }, [reportCampaignId, reportPage, reportStatusFilter, reportSearch, toast]);

  const openCampaignReport = (cid) => {
    setReportCampaignId(cid);
    setReportPage(1);
    setReportStatusFilter("ALL");
    setReportSearch("");
    setReportData(null);
    setReportError("");
    setReportLastUpdated(null);
    reportRequestSequence.current += 1;
    reportFetchInFlight.current = null;
    setReportModalOpen(true);
  };

  const handleSyncCampaignReport = async () => {
    if (!reportCampaignId || reportSyncInFlight.current) return;
    reportSyncInFlight.current = true;
    setReportSyncing(true);
    try {
      const res = await apiClient.post(`/whatsapp/campaigns/${reportCampaignId}/sync-report`, {}, {
        params: { page: reportPage, limit: 25, status: reportStatusFilter, search: reportSearch },
      });
      setReportData(getApiResponseData(res));
      setReportError("");
      setReportLastUpdated(new Date());
      const providerWarnings = res?.warnings?.providerMetrics || [];
      if (providerWarnings.length) {
        const warning = `Local report refreshed, but provider status could not be synchronized: ${providerWarnings.join("; ")}`;
        setReportError(warning);
        toast.warning(warning);
      } else {
        toast.success(res?.message || "Report synced with latest status!");
      }
      await fetchData();
    } catch (err) {
      const message = err?.response?.data?.message || err?.message || "Failed to sync campaign report";
      setReportError(message);
      toast.error(message);
    } finally {
      reportSyncInFlight.current = false;
      setReportSyncing(false);
    }
  };

  const handleExportReportCsv = () => {
    const logs = reportData?.logs || [];
    if (!logs.length) {
      toast.warning("No log rows available to export on this page.");
      return;
    }
    const header = "Phone,Name,Status,ProviderStatus,RequestOrMessageId,Time,Error\n";
    const rows = logs.map((l) => [
      `"${String(l.recipient || "").replace(/"/g, '""')}"`,
      `"${String(l.recipientName || "").replace(/"/g, '""')}"`,
      `"${String(l.status || "")}"`,
      `"${String(l.providerStatus || "")}"`,
      `"${String(l.providerMessageId || "")}"`,
      `"${l.date ? new Date(l.date).toISOString() : ""}"`,
      `"${String(l.errorMessage || "").replace(/"/g, '""')}"`,
    ].join(",")).join("\n");
    const blob = new Blob([header + rows], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `whatsapp_report_${reportData?.campaign?.name || reportCampaignId}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  useEffect(() => {
    if (!reportModalOpen || !reportCampaignId) return undefined;
    const timer = window.setTimeout(() => {
      fetchCampaignReport(reportCampaignId);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [reportModalOpen, reportCampaignId, reportPage, reportStatusFilter, fetchCampaignReport]);

  useEffect(() => {
    const token = sessionStorage.getItem("authToken") || localStorage.getItem("authToken");
    if (!token) return undefined;
    const socket = io(BASE_HOST, { auth: { token }, transports: ["websocket", "polling"] });
    let reportRefreshTimer = null;
    socket.on("whatsapp:campaign", (event) => {
      if (!event?.campaignId) return;
      setCampaigns((previous) =>
        previous.map((campaign) => {
          if (String(campaign._id) !== String(event.campaignId)) return campaign;
          if (event.summary) {
            return {
              ...campaign,
              status: event.status || campaign.status,
              totalSent: event.summary.sent ?? campaign.totalSent,
              delivered: event.summary.delivered ?? campaign.delivered,
              read: event.summary.read ?? campaign.read,
              failed: event.summary.failed ?? campaign.failed,
            };
          }
          return {
            ...campaign,
            status: event.status || campaign.status,
            totalSent: (campaign.totalSent || 0) + (event.sentDelta || 0),
            failed: (campaign.failed || 0) + (event.failedDelta || 0),
          };
        })
      );
      if (reportModalOpen && String(reportCampaignId) === String(event.campaignId)) {
        if (event.summary) {
          setReportData((previous) =>
            previous
              ? {
                  ...previous,
                  campaign: { ...previous.campaign, status: event.status || previous.campaign?.status },
                  summary: event.summary,
                }
              : previous
          );
          setReportLastUpdated(new Date());
        }
        if (!reportRefreshTimer) {
          reportRefreshTimer = window.setTimeout(() => {
            reportRefreshTimer = null;
            fetchCampaignReport(event.campaignId, { silent: true });
          }, 800);
        }
      }
    });
    return () => {
      if (reportRefreshTimer) window.clearTimeout(reportRefreshTimer);
      socket.disconnect();
    };
  }, [reportModalOpen, reportCampaignId, fetchCampaignReport]);

  useEffect(() => {
    if (!reportModalOpen || !reportCampaignId || !reportAutoSync) return undefined;
    const timer = window.setInterval(() => {
      fetchCampaignReport(reportCampaignId, { silent: true });
    }, 6000);
    return () => window.clearInterval(timer);
  }, [reportModalOpen, reportCampaignId, reportAutoSync, fetchCampaignReport]);

  useEffect(() => {
    const st = reportData?.campaign?.status;
    const hasPendingDispatch = Number(reportData?.summary?.queued || 0) > 0;
    const hasAwaitingDelivery = Number(reportData?.summary?.awaitingDelivery || 0) > 0;
    if (
      !reportModalOpen ||
      !reportAutoSync ||
      (!["QUEUED", "PROCESSING"].includes(st) && !hasPendingDispatch && !hasAwaitingDelivery)
    ) {
      return undefined;
    }
    const timer = window.setInterval(() => {
      if (reportSyncInFlight.current) return;
      reportSyncInFlight.current = true;
      setReportSyncing(true);
      apiClient.post(`/whatsapp/campaigns/${reportCampaignId}/sync-report`, {}, {
        params: {
          page: reportPage,
          limit: 25,
          status: reportStatusFilter,
          search: reportSearch,
        },
      }).then((res) => {
        const syncedReport = getApiResponseData(res);
        setReportData(syncedReport);
        setReportLastUpdated(new Date());
        const providerWarnings = res?.warnings?.providerMetrics || [];
        setReportError(
          providerWarnings.length
            ? `Provider status sync is delayed: ${providerWarnings.join("; ")}`
            : ""
        );
        if (syncedReport?.campaign) {
          setCampaigns((previous) =>
            previous.map((campaign) =>
              String(campaign._id) === String(syncedReport.campaign._id)
                ? { ...campaign, ...syncedReport.campaign }
                : campaign
            )
          );
        }
      }).catch((error) => {
        setReportError(
          error?.response?.data?.message ||
            error?.message ||
            "Automatic provider status sync failed. Use Sync Report to retry."
        );
      }).finally(() => {
        reportSyncInFlight.current = false;
        setReportSyncing(false);
      });
    }, 15000);
    return () => window.clearInterval(timer);
  }, [
    reportModalOpen,
    reportAutoSync,
    reportCampaignId,
    reportData?.campaign?.status,
    reportData?.summary?.queued,
    reportData?.summary?.awaitingDelivery,
    reportPage,
    reportStatusFilter,
    reportSearch,
  ]);

  const filtered = campaigns.filter(c => {
    const matchesSearch = (c.name || "").toLowerCase().includes(search.toLowerCase()) ||
                          (c.senderId || "").toLowerCase().includes(search.toLowerCase());
    const matchesStatus = statusFilter === "ALL" || c.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  // Accurate dynamic sums
  const totalDelivered = useMemo(() => {
    return campaigns.reduce((acc, c) => acc + (c.delivered || c.deliveredCount || 0), 0);
  }, [campaigns]);

  const totalRead = useMemo(() => {
    return campaigns.reduce((acc, c) => acc + (c.read || c.readCount || 0), 0);
  }, [campaigns]);

  const grandAudienceCount = useMemo(() => {
    return lists.reduce((acc, l) => acc + (l.totalContacts || 0), 0);
  }, [lists]);

  const filteredIndividualContacts = useMemo(() => {
    if (!contactSearchTerm.trim()) return allContacts;
    const term = contactSearchTerm.toLowerCase();
    return allContacts.filter(c =>
      (c.fullName || c.name || "").toLowerCase().includes(term) ||
      (c.whatsappNumber || c.mobileNumber || c.phone || "").includes(term)
    );
  }, [allContacts, contactSearchTerm]);

  return (
    <div className="telecom-module-wrapper">
      <ToastContainer toasts={toasts} onRemove={toast.remove} />

      {/* COMPACT HEADER BANNER */}
      <Card className="border-0 shadow-sm rounded-3 mb-3" style={{ background: "linear-gradient(135deg, #064e3b 0%, #022c22 100%)" }}>
        <CardHeader className="d-flex flex-wrap justify-content-between align-items-center gap-2 py-2.5 px-3 border-0 bg-transparent">
          <div className="d-flex align-items-center gap-2.5">
            <div
              className="rounded-circle d-flex align-items-center justify-content-center bg-success bg-opacity-25 border border-success border-opacity-50"
              style={{ width: "38px", height: "38px" }}
            >
              <FaWhatsapp size={20} className="text-success" />
            </div>
            <div>
              <h5 className="mb-0 text-white fw-bold" style={{ fontSize: "16px" }}>WhatsApp Bulk Campaigns</h5>
              <p className="mb-0 text-white-50" style={{ fontSize: "12px" }}>
                Launch template-based campaigns and track delivery metrics
              </p>
            </div>
          </div>
          <Button
            color="success"
            size="sm"
            className="fw-bold shadow-sm px-3 d-flex align-items-center gap-1.5"
            onClick={() => {
              setCampaignError("");
              if (lists.length > 0 && !form.listId) {
                handleListChange(lists[0]._id);
              }
              setModal(true);
            }}
          >
            <FaPlus size={11} /> Launch WhatsApp Campaign
          </Button>
        </CardHeader>
      </Card>

      {/* COMPACT METRIC CARDS (ZERO EXCESS MARGIN/PADDING) */}
      <Row className="g-2 mb-3">
        <Col xs={6} md={3}>
          <Card className="border-0 shadow-sm rounded-3 bg-white">
            <CardBody className="p-2.5 d-flex align-items-center justify-content-between">
              <div>
                <span className="text-muted fw-semibold text-uppercase d-block" style={{ fontSize: "10.5px", letterSpacing: "0.4px" }}>
                  Total Campaigns
                </span>
                <h4 className="fw-bold text-dark mb-0 mt-0.5">{campaigns.length}</h4>
                <small className="text-success fw-semibold" style={{ fontSize: "10.5px" }}>
                  <FaCheck size={9} className="me-1" />WABA Active
                </small>
              </div>
              <div className="rounded-2 bg-success bg-opacity-10 p-2 text-success">
                <FaWhatsapp size={18} />
              </div>
            </CardBody>
          </Card>
        </Col>

        <Col xs={6} md={3}>
          <Card className="border-0 shadow-sm rounded-3 bg-white">
            <CardBody className="p-2.5 d-flex align-items-center justify-content-between">
              <div>
                <span className="text-muted fw-semibold text-uppercase d-block" style={{ fontSize: "10.5px", letterSpacing: "0.4px" }}>
                  Delivered Messages
                </span>
                <h4 className="fw-bold text-dark mb-0 mt-0.5">{totalDelivered.toLocaleString()}</h4>
                <small className="text-primary fw-semibold" style={{ fontSize: "10.5px" }}>
                  <FaCheckCircle size={9} className="me-1" />Delivered to phone
                </small>
              </div>
              <div className="rounded-2 bg-primary bg-opacity-10 p-2 text-primary">
                <FaChartBar size={18} />
              </div>
            </CardBody>
          </Card>
        </Col>

        <Col xs={6} md={3}>
          <Card className="border-0 shadow-sm rounded-3 bg-white">
            <CardBody className="p-2.5 d-flex align-items-center justify-content-between">
              <div>
                <span className="text-muted fw-semibold text-uppercase d-block" style={{ fontSize: "10.5px", letterSpacing: "0.4px" }}>
                  Read Receipts
                </span>
                <h4 className="fw-bold text-dark mb-0 mt-0.5">{totalRead.toLocaleString()}</h4>
                <small className="text-info fw-semibold" style={{ fontSize: "10.5px" }}>
                  <FaCheckCircle size={9} className="me-1" />Blue ticks verified
                </small>
              </div>
              <div className="rounded-2 bg-info bg-opacity-10 p-2 text-info">
                <FaCheckCircle size={18} />
              </div>
            </CardBody>
          </Card>
        </Col>

        <Col xs={6} md={3}>
          <Card className="border-0 shadow-sm rounded-3 bg-white">
            <CardBody className="p-2.5 d-flex align-items-center justify-content-between">
              <div>
                <span className="text-muted fw-semibold text-uppercase d-block" style={{ fontSize: "10.5px", letterSpacing: "0.4px" }}>
                  Target Audience
                </span>
                <h4 className="fw-bold text-dark mb-0 mt-0.5">{lists.length} Groups</h4>
                <small className="text-secondary fw-semibold" style={{ fontSize: "10.5px" }}>
                  {grandAudienceCount.toLocaleString()} Subscribers
                </small>
              </div>
              <div className="rounded-2 bg-warning bg-opacity-10 p-2 text-warning">
                <FaUsers size={18} />
              </div>
            </CardBody>
          </Card>
        </Col>
      </Row>

      {/* COMPACT TABLE CARD */}
      <Card className="border-0 shadow-sm rounded-3 overflow-hidden">
        <CardBody className="p-0">
          {/* TIGHT TOOLBAR */}
          <div className="p-2.5 bg-light border-bottom">
            <Row className="g-2 align-items-center">
              <Col xs={12} sm={6} md={5}>
                <InputGroup size="sm">
                  <InputGroupText className="bg-white border-end-0 text-muted py-1">
                    <FaSearch size={11} />
                  </InputGroupText>
                  <Input
                    placeholder="Search campaigns by name or sender..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="border-start-0 bg-white"
                  />
                </InputGroup>
              </Col>
              <Col xs={6} sm={3} md={3}>
                <Input
                  type="select"
                  bsSize="sm"
                  className="bg-white"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                >
                  <option value="ALL">All Statuses</option>
                  <option value="PROCESSING">Processing</option>
                  <option value="SCHEDULED">Scheduled</option>
                  <option value="COMPLETED">Completed</option>
                  <option value="PAUSED">Paused</option>
                  <option value="DRAFT">Draft</option>
                  <option value="FAILED">Failed</option>
                </Input>
              </Col>
              <Col xs={6} sm={3} md={4} className="d-flex justify-content-end gap-1.5">
                <Button color="light" size="sm" className="border px-2.5" onClick={fetchData}>
                  <FaSyncAlt size={10} className="me-1" /> Refresh
                </Button>
              </Col>
            </Row>
          </div>

          <div className="table-responsive">
            {loading ? (
              <PageLoader inline={true} />
            ) : (
              <Table hover striped className="mb-0 align-middle">
                <thead className="table-light" style={{ fontSize: "11px", letterSpacing: "0.3px" }}>
                  <tr>
                    <th style={{ width: "30px", padding: "8px 10px" }}>#</th>
                    <th style={{ padding: "8px 10px" }}>Campaign Name & Sender</th>
                    <th style={{ padding: "8px 10px" }}>Target Audience Group</th>
                    <th style={{ padding: "8px 10px" }}>Progress & Delivery</th>
                    <th style={{ padding: "8px 10px" }}>Read Receipts</th>
                    <th style={{ padding: "8px 10px" }}>Schedule</th>
                    <th style={{ padding: "8px 10px" }}>Status</th>
                    <th className="text-center" style={{ width: "110px", padding: "8px 10px" }}>Actions</th>
                  </tr>
                </thead>
                <tbody style={{ fontSize: "12.5px" }}>
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan="8" className="text-center py-4 text-muted">
                        <FaWhatsapp size={32} className="text-success opacity-50 mb-2" />
                        <h6 className="fw-bold text-dark mb-1">No WhatsApp Campaigns Found</h6>
                        <p className="text-muted small mb-2">
                          Launch your first WhatsApp campaign targeting an Audience Group, Individual Contacts, or direct CSV.
                        </p>
                        <Button color="success" size="sm" onClick={() => setModal(true)}>
                          <FaPlus size={10} className="me-1" /> Launch WhatsApp Campaign
                        </Button>
                      </td>
                    </tr>
                  ) : (
                    filtered.map((c, idx) => {
                      const total = c.totalRecipients || 0;
                      const sent = c.totalSent || 0;
                      const delivered = c.delivered || c.deliveredCount || 0;
                      const read = c.read || c.readCount || 0;
                      const progressPct = total > 0 ? Math.min(100, Math.round((sent / total) * 100)) : 0;
                      const readPct = delivered > 0 ? Math.min(100, Math.round((read / delivered) * 100)) : 0;

                      return (
                        <tr key={c._id || idx}>
                          <td className="text-muted small" style={{ padding: "8px 10px" }}>{idx + 1}</td>
                          <td style={{ padding: "8px 10px" }}>
                            <div className="d-flex align-items-center gap-1.5">
                              <FaWhatsapp size={13} className="text-success flex-shrink-0" />
                              <span className="fw-bold text-dark">{c.name}</span>
                            </div>
                            <small className="text-muted font-monospace d-block" style={{ fontSize: "10.5px" }}>
                              Sender: {c.senderId || "Configured sender"}
                            </small>
                          </td>
                          <td style={{ padding: "8px 10px" }}>
                            <Badge color="light" className="border text-dark py-0.5 px-2 fw-semibold">
                              <FaUsers size={9} className="me-1 text-primary" />
                              {c.audienceName || (c.listId?.name) || "WhatsApp Audience"}
                            </Badge>
                            <small className="text-muted d-block mt-0.5" style={{ fontSize: "10.5px" }}>
                              {total.toLocaleString()} recipients
                            </small>
                          </td>
                          <td style={{ minWidth: "140px", padding: "8px 10px" }}>
                            <div className="d-flex justify-content-between small mb-0.5">
                              <span className="fw-semibold text-dark" style={{ fontSize: "11px" }}>{sent.toLocaleString()} submitted</span>
                              <span className="text-muted" style={{ fontSize: "10.5px" }}>{progressPct}%</span>
                            </div>
                            <Progress value={progressPct} color="success" style={{ height: "4px" }} className="rounded-pill" />
                          </td>
                          <td style={{ padding: "8px 10px" }}>
                            <span className="fw-bold text-info">
                              {read.toLocaleString()}
                            </span>
                            <small className="text-muted ms-1">({readPct}%)</small>
                          </td>
                          <td style={{ padding: "8px 10px" }}>
                            <span className="text-secondary small" style={{ fontSize: "11.5px" }}>
                              {c.scheduleType === "IMMEDIATE" ? "Immediate Blast" : (
                                <>
                                  <FaClock size={9} className="me-1 text-warning" />
                                  {c.scheduledFor ? new Date(c.scheduledFor).toLocaleDateString() : "Scheduled"}
                                </>
                              )}
                            </span>
                          </td>
                          <td style={{ padding: "8px 10px" }}>
                            <Badge
                              color={
                                c.status === "PROCESSING" ? "success" :
                                (c.status === "QUEUED" ? "warning" :
                                (c.status === "SCHEDULED" ? "info" :
                                (c.status === "COMPLETED" ? "primary" :
                                (c.status === "PAUSED" ? "warning" :
                                (c.status === "FAILED" ? "danger" : "secondary")))))
                              }
                              className="py-0.5 px-2 rounded-pill font-monospace"
                              style={{ fontSize: "10px" }}
                            >
                              {c.status || "COMPLETED"}
                            </Badge>
                          </td>
                          <td className="text-center" style={{ padding: "8px 10px" }}>
                            <div className="d-inline-flex gap-1 align-items-center">
                              <Button
                                size="sm"
                                color="info"
                                outline
                                className="px-2 py-0.5 fw-semibold d-flex align-items-center gap-1"
                                style={{ fontSize: "11px" }}
                                title="View real-time per-number delivery report & sync status"
                                onClick={() => openCampaignReport(c._id)}
                              >
                                <FaChartBar size={10} /> Report
                              </Button>
                              {["PROCESSING", "SCHEDULED", "PAUSED"].includes(c.status) && c.queueMode === "BULK_GATEWAY" && (
                                <Button
                                  size="sm"
                                  color="light"
                                  className="border px-1.5 py-0.5 text-secondary"
                                  title={c.status === "PAUSED" ? "Resume Campaign" : "Pause Campaign"}
                                  onClick={() => handleToggleStatus(c._id)}
                                >
                                  {c.status === "PAUSED" ? <FaPlay size={9} /> : <FaPause size={9} />}
                                </Button>
                              )}
                              <Button
                                size="sm"
                                color="light"
                                className="border px-1.5 py-0.5 text-danger"
                                title="Delete Campaign"
                                onClick={() => handleDelete(c._id, c.name)}
                              >
                                <FaTrash size={9} />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </Table>
            )}
          </div>
        </CardBody>
      </Card>

      <Modal isOpen={mediaLibraryOpen} toggle={() => setMediaLibraryOpen(false)} centered size="lg">
        <ModalHeader toggle={() => setMediaLibraryOpen(false)}>Select Header Media</ModalHeader>
        <ModalBody>
          {mediaLibraryFiles.length === 0 ? (
            <Alert color="light" className="text-center mb-0">
              No matching media found. Use Upload to add a header file.
            </Alert>
          ) : (
            <Row className="g-2">
              {mediaLibraryFiles
                .filter((file) => {
                  const type = String(
                    form.selectedTemplateObj?.headerType ||
                    form.selectedTemplateObj?.header?.type ||
                    ""
                  ).toUpperCase();
                  const ext = String(file.originalName || file.fileName || "").split(".").pop()?.toLowerCase();
                  if (type === "IMAGE") return ["jpg", "jpeg", "png", "gif", "webp"].includes(ext);
                  if (type === "VIDEO") return ["mp4", "mov", "webm", "3gp"].includes(ext);
                  if (type === "DOCUMENT") return ext === "pdf";
                  return false;
                })
                .map((file) => {
                  const url = toAbsoluteMediaUrl(file.filePath);
                  const ext = String(file.originalName || "").split(".").pop()?.toLowerCase();
                  return (
                    <Col xs={6} md={3} key={file._id}>
                      <button
                        type="button"
                        className="btn border w-100 p-2 h-100"
                        onClick={() => {
                          setForm((previous) => ({ ...previous, headerMediaUrl: url }));
                          setMediaLibraryOpen(false);
                        }}
                      >
                        {["jpg", "jpeg", "png", "gif", "webp"].includes(ext) ? (
                          <img src={url} alt={file.originalName} className="rounded mb-1" style={{ width: "100%", height: "90px", objectFit: "cover" }} />
                        ) : (
                          <div className="d-flex align-items-center justify-content-center bg-light rounded mb-1" style={{ height: "90px" }}>
                            <FaFileImport size={28} className="text-secondary" />
                          </div>
                        )}
                        <div className="text-truncate small fw-semibold">{file.originalName || file.fileName}</div>
                      </button>
                    </Col>
                  );
                })}
            </Row>
          )}
        </ModalBody>
      </Modal>

      {/* ══════════════════════════════════════════════════════════
          MODAL: LAUNCH WHATSAPP CAMPAIGN (WITH 4 TARGETING MODES)
      ══════════════════════════════════════════════════════════ */}
      <Modal isOpen={modal} toggle={() => setModal(false)} centered size="xl">
        <ModalHeader toggle={() => setModal(false)} className="bg-dark text-white py-2.5 px-3">
          <FaWhatsapp className="me-2 text-success" /> Launch WhatsApp Campaign
        </ModalHeader>
        <Form onSubmit={handleCreate}>
          <ModalBody className="p-3 bg-light">
            {campaignError && (
              <Alert color="danger" className="py-2 small" role="alert">
                <strong>Campaign was not sent.</strong> {campaignError}
              </Alert>
            )}
            <Row className="g-3">
              {/* LEFT COLUMN: CONFIG & TARGETING */}
              <Col xs={12} lg={7}>
                <FormGroup className="mb-2">
                  <Label className="fw-bold small text-dark mb-1">Campaign Name *</Label>
                  <Input
                    placeholder="e.g. Diwali Flash Sale Announcement"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    required
                    bsSize="sm"
                  />
                </FormGroup>

                <Row className="g-2 mb-2">
                  <Col xs={12} sm={6}>
                    <FormGroup className="mb-0">
                      <Label className="fw-bold small text-dark mb-1">WhatsApp Sender</Label>
                      <div className="form-control form-control-sm bg-light d-flex align-items-center justify-content-between gap-2">
                        <span className={primaryAccount?.senderNumber ? "text-dark" : "text-danger"}>
                          {primaryAccount?.senderNumber || "Sender number not configured"}
                          {isAdminOrDevOps() && primaryAccount?.configName ? ` · ${primaryAccount.configName}` : ""}
                        </span>
                        <Badge
                          color={primaryAccount?.credentialsConfigured ? "success" : "warning"}
                          className="flex-shrink-0"
                          title="Credentials are used from the active account and remain hidden."
                        >
                          {primaryAccount?.credentialsConfigured ? "Credentials configured" : "Check account setup"}
                        </Badge>
                      </div>
                    </FormGroup>
                  </Col>
                  <Col xs={12} sm={6}>
                    <FormGroup className="mb-0">
                      <Label className="fw-bold small text-dark mb-1">Category</Label>
                      <Input
                        type="select"
                        value={form.category}
                        onChange={(e) => setForm({ ...form, category: e.target.value })}
                        bsSize="sm"
                      >
                        <option value="MARKETING">Marketing / Promotional</option>
                        <option value="UTILITY">Utility / Order Updates</option>
                        <option value="AUTHENTICATION">Authentication / OTP</option>
                      </Input>
                    </FormGroup>
                  </Col>
                </Row>

                {/* TARGET AUDIENCE 4-MODE SWITCHER */}
                <div className="border rounded-2 p-2.5 bg-white mb-2 shadow-xs">
                  <Label className="fw-bold small text-dark mb-1.5 d-block">
                    Select Audience Targeting Mode *
                  </Label>
                  <div className="wa-audience-mode-grid mb-2">
                    <Button
                      type="button"
                      size="sm"
                      color={targetMode === "GROUP" ? "success" : "light"}
                      className={`fw-semibold py-1 px-2.5 border d-flex align-items-center gap-1 ${targetMode === "GROUP" ? "text-white" : "text-muted"}`}
                      style={{ fontSize: "11px" }}
                      onClick={() => setTargetMode("GROUP")}
                    >
                      <FaLayerGroup size={11} /> Saved Group ({lists.length})
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      color={targetMode === "INDIVIDUAL" ? "success" : "light"}
                      className={`fw-semibold py-1 px-2.5 border d-flex align-items-center gap-1 ${targetMode === "INDIVIDUAL" ? "text-white" : "text-muted"}`}
                      style={{ fontSize: "11px" }}
                      onClick={() => setTargetMode("INDIVIDUAL")}
                    >
                      <FaUser size={11} /> Individual Contacts ({selectedIndividualIds.length})
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      color={targetMode === "CSV" ? "success" : "light"}
                      className={`fw-semibold py-1 px-2.5 border d-flex align-items-center gap-1 ${targetMode === "CSV" ? "text-white" : "text-muted"}`}
                      style={{ fontSize: "11px" }}
                      onClick={() => setTargetMode("CSV")}
                    >
                      <FaFileImport size={11} /> CSV / Excel / JSON ({parsedCsvContacts.length})
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      color={targetMode === "DIRECT" ? "success" : "light"}
                      className={`fw-semibold py-1 px-2.5 border d-flex align-items-center gap-1 ${targetMode === "DIRECT" ? "text-white" : "text-muted"}`}
                      style={{ fontSize: "11px" }}
                      onClick={() => setTargetMode("DIRECT")}
                    >
                      <FaMobileAlt size={11} /> Direct Numbers ({directParsedNumbers.length})
                    </Button>
                  </div>

                  {/* MODE 1: TARGET GROUP */}
                  {targetMode === "GROUP" && (
                    <FormGroup className="mb-0">
                      <Input
                        type="select"
                        bsSize="sm"
                        value={form.listId}
                        onChange={(e) => handleListChange(e.target.value)}
                        required
                      >
                        <option value="">-- Choose Target Audience List --</option>
                        {lists.map(l => (
                          <option key={l._id} value={l._id}>
                            {l.name} ({l.totalContacts || 0} subscribers)
                          </option>
                        ))}
                      </Input>
                    </FormGroup>
                  )}

                  {/* MODE 2: INDIVIDUAL CONTACTS */}
                  {targetMode === "INDIVIDUAL" && (
                    <div>
                      <InputGroup size="sm" className="mb-1.5">
                        <InputGroupText className="bg-light py-0 px-2">
                          <FaSearch size={10} />
                        </InputGroupText>
                        <Input
                          placeholder="Search subscribers by name or number..."
                          value={contactSearchTerm}
                          onChange={(e) => setContactSearchTerm(e.target.value)}
                        />
                      </InputGroup>
                      <div className="table-responsive border rounded-2" style={{ maxHeight: "140px", overflowY: "auto" }}>
                        <Table size="sm" hover className="mb-0 small align-middle">
                          <tbody>
                            {filteredIndividualContacts.length === 0 ? (
                              <tr>
                                <td colSpan="3" className="text-center text-muted py-2">
                                  No contacts found.
                                </td>
                              </tr>
                            ) : (
                              filteredIndividualContacts.map(c => {
                                const isChecked = allEligibleContactsSelected
                                  ? !excludedContactIds.includes(c._id)
                                  : selectedIndividualIds.includes(c._id);
                                return (
                                  <tr key={c._id} style={{ cursor: "pointer" }} onClick={() => {
                                    if (allEligibleContactsSelected) {
                                      setExcludedContactIds((previous) =>
                                        isChecked
                                          ? [...previous, c._id]
                                          : previous.filter((id) => id !== c._id)
                                      );
                                    } else if (isChecked) {
                                      setSelectedIndividualIds(prev => prev.filter(id => id !== c._id));
                                    } else {
                                      setSelectedIndividualIds(prev => [...prev, c._id]);
                                    }
                                  }}>
                                    <td style={{ width: "25px", padding: "4px 8px" }}>
                                      <Input
                                        type="checkbox"
                                        checked={isChecked}
                                        onChange={() => {}}
                                      />
                                    </td>
                                    <td style={{ padding: "4px 8px" }}>
                                      <strong>{c.fullName || c.name || "Subscriber"}</strong>
                                    </td>
                                    <td className="font-monospace text-muted" style={{ padding: "4px 8px" }}>
                                      {c.whatsappNumber || c.mobileNumber || c.phone || "—"}
                                    </td>
                                  </tr>
                                );
                              })
                            )}
                          </tbody>
                        </Table>
                      </div>
                      <div className="d-flex justify-content-between align-items-center mt-1">
                        <small className="text-success fw-semibold" style={{ fontSize: "11px" }}>
                          {effectiveRecipientCount} contact(s) selected
                        </small>
                        <div className="d-flex gap-2">
                          <Button
                            type="button"
                            color="link"
                            size="sm"
                            className="p-0 text-success fw-semibold"
                            style={{ fontSize: "11px" }}
                            disabled={allEligibleContactsCount === 0}
                            onClick={() => {
                              setSelectedIndividualIds([]);
                              setExcludedContactIds([]);
                              setAllEligibleContactsSelected(true);
                            }}
                          >
                            Select all {allEligibleContactsCount.toLocaleString()} eligible
                          </Button>
                          <Button
                            type="button"
                            color="link"
                            size="sm"
                            className="p-0 text-primary fw-semibold"
                            style={{ fontSize: "11px" }}
                            onClick={() => {
                              setAllEligibleContactsSelected(false);
                              setExcludedContactIds([]);
                              setSelectedIndividualIds(filteredIndividualContacts.map(c => c._id));
                            }}
                          >
                            Select visible
                          </Button>
                          {selectedIndividualIds.length > 0 && (
                            <Button
                              type="button"
                              color="link"
                              size="sm"
                              className="p-0 text-danger fw-semibold"
                              style={{ fontSize: "11px" }}
                              onClick={() => {
                                setAllEligibleContactsSelected(false);
                                setExcludedContactIds([]);
                                setSelectedIndividualIds([]);
                              }}
                            >
                              Clear
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* MODE 3: CSV / EXCEL / JSON IMPORT */}
                  {targetMode === "CSV" && (
                    <div>
                      <div
                        className="p-2.5 text-center border-2 rounded-2 bg-light"
                        style={{ borderStyle: "dashed", borderColor: "#cbd5e1" }}
                      >
                        <FaFileImport size={18} className="text-success mb-1" />
                        <p className="fw-bold text-dark small mb-1" style={{ fontSize: "11.5px" }}>
                          Upload CSV, Excel (.xlsx/.xls), or JSON (.json)
                        </p>
                        <input
                          type="file"
                          accept=".csv, .xlsx, .xls, .json, application/json"
                          onChange={handleCsvUpload}
                          className="d-none"
                          id="modalCsvUpload"
                        />
                        <div className="d-flex justify-content-center gap-2 flex-wrap">
                          <Label for="modalCsvUpload" className="btn btn-outline-success btn-sm py-0.5 px-3 fw-bold mb-0" style={{ fontSize: "11px" }}>
                            Browse CSV / Excel / JSON
                          </Label>
                          <Button
                            type="button"
                            color="light"
                            size="sm"
                            className="border py-0.5 px-2.5 fw-semibold"
                            style={{ fontSize: "11px" }}
                            onClick={() => setShowJsonPaste((prev) => !prev)}
                          >
                            {showJsonPaste ? "Hide Paste Box" : "Paste JSON / Bulk"}
                          </Button>
                        </div>
                      </div>
                      {showJsonPaste && (
                        <div className="mt-2">
                          <Input
                            type="textarea"
                            rows={3}
                            placeholder='Paste JSON e.g. ["919977679866","919826109650"] or [{"phone":"919977679866","name":"User"}]'
                            value={jsonPasteText}
                            onChange={(e) => {
                              setJsonPasteText(e.target.value);
                              parseJsonOrTextInput(e.target.value, "JSON Paste");
                            }}
                            className="font-monospace"
                            style={{ fontSize: "11.5px" }}
                          />
                        </div>
                      )}
                      {parsedCsvContacts.length > 0 && (
                        <div className="mt-1.5 text-success small fw-semibold" style={{ fontSize: "11px" }}>
                          <FaCheck size={10} className="me-1" />
                          {parsedCsvContacts.length} unique numbers ready for queued dispatch!
                        </div>
                      )}
                    </div>
                  )}

                  {/* MODE 4: DIRECT NUMBERS */}
                  {targetMode === "DIRECT" && (
                    <div>
                      <Input
                        type="textarea"
                        rows={2}
                        placeholder="Enter mobile numbers separated by spaces, commas, or new lines (e.g. 919977679866 919826109650 916268071125)"
                        value={directNumbersText}
                        onChange={(e) => setDirectNumbersText(e.target.value)}
                        className="font-monospace"
                        style={{ fontSize: "11.5px" }}
                      />
                      <small className="text-success fw-semibold d-block mt-0.5" style={{ fontSize: "10.5px" }}>
                        {effectiveRecipientCount} valid unique number(s) entered
                      </small>
                    </div>
                  )}

                  {/* UNIFIED PRE-SEND OPT-IN CHECK, REPORT & BULK REGISTER (ALL 4 MODES) */}
                  <WhatsappOptInPanel
                    mode="bulk"
                    payload={optInCheckPayload}
                    hasInput={Boolean(optInCheckPayload)}
                    autoCheck={modal}
                    autoCheckKey={optInAutoCheckKey}
                    configId={primaryAccount?.configId || ""}
                    toast={toast}
                    onReportChange={setOptInReport}
                    compact
                  />

                  {optInReport?.summary && (
                    <div className="mt-2 pt-2 border-top d-flex align-items-center justify-content-between flex-wrap gap-2">
                      <div className="form-check mb-0">
                        <Input
                          type="checkbox"
                          id="sendOnlyOptedInToggle"
                          checked={sendOnlyOptedIn}
                          onChange={(e) => setSendOnlyOptedIn(e.target.checked)}
                        />
                        <Label
                          for="sendOnlyOptedInToggle"
                          className="form-check-label small fw-semibold text-dark"
                          style={{ fontSize: "11px" }}
                        >
                          Send only to opted-in numbers ({optInReport.summary.willSend}) — Recommended & Account Safe
                        </Label>
                      </div>
                      <Badge color="success" pill style={{ fontSize: "10.5px" }}>
                        Will Send: {finalSendCount.toLocaleString()}
                      </Badge>
                    </div>
                  )}
                </div>

                <FormGroup className="mb-2">
                  <Label className="fw-bold small text-dark mb-1">Approved WhatsApp Template *</Label>
                  <InputGroup size="sm" className="mb-1">
                    <InputGroupText className="bg-white">
                      <FaSearch size={11} />
                    </InputGroupText>
                    <Input
                      aria-label="Search approved WhatsApp templates"
                      placeholder="Search templates by name or content..."
                      value={templateSearch}
                      onChange={(event) => setTemplateSearch(event.target.value)}
                    />
                  </InputGroup>
                  <Input
                    type="select"
                    bsSize="sm"
                    value={form.wabaTemplateId}
                    onChange={(e) => handleTemplateChange(e.target.value)}
                    required
                  >
                    <option value="">-- Select an approved template --</option>
                    {filteredTemplates.map(t => (
                      <option key={t._id || t.id} value={t._id || t.id}>{t.name} ({t.category || "UTILITY"})</option>
                    ))}
                  </Input>
                  {templates.length === 0 && (
                    <small className="text-danger d-block mt-1">
                      No approved templates are available for the active WhatsApp account. Sync templates for this account first.
                    </small>
                  )}
                  {templates.length > 0 && filteredTemplates.length === 0 && (
                    <small className="text-muted d-block mt-1">No templates match your search.</small>
                  )}
                </FormGroup>

                <FormGroup className="mb-2">
                  <Label className="fw-bold small text-dark mb-1">Approved Template Content</Label>
                  <Input
                    type="textarea"
                    rows={3}
                    value={form.messageBody}
                    readOnly
                    style={{ fontSize: "12px" }}
                    placeholder="Select an approved template to view its content"
                  />
                </FormGroup>

                {["IMAGE", "VIDEO", "DOCUMENT"].includes(
                  String(
                    form.selectedTemplateObj?.headerType ||
                      form.selectedTemplateObj?.header?.type ||
                      ""
                  ).toUpperCase()
                ) && (
                  <FormGroup className="mb-2">
                  <div className="d-flex justify-content-between align-items-center mb-1">
                    <Label className="fw-bold small text-dark mb-0">
                      Header Media URL (
                      {String(
                        form.selectedTemplateObj?.headerType ||
                          form.selectedTemplateObj?.header?.type
                      ).toUpperCase()}
                      ) *
                    </Label>
                    <div className="d-flex gap-1">
                      <Button size="sm" color="light" className="border py-0 px-2" onClick={openHeaderMediaLibrary}>
                        <FaImage className="me-1" /> Library
                      </Button>
                      <Label className="btn btn-sm btn-light border py-0 px-2 mb-0" style={{ cursor: "pointer" }}>
                        <FaUpload className="me-1" /> Upload
                        <Input
                          type="file"
                          accept={
                            String(form.selectedTemplateObj?.headerType || form.selectedTemplateObj?.header?.type).toUpperCase() === "IMAGE"
                              ? "image/jpeg,image/png,image/gif,image/webp"
                              : String(form.selectedTemplateObj?.headerType || form.selectedTemplateObj?.header?.type).toUpperCase() === "VIDEO"
                                ? "video/mp4,video/quicktime,video/webm"
                                : "application/pdf"
                          }
                          onChange={uploadCampaignHeaderMedia}
                          style={{ display: "none" }}
                        />
                      </Label>
                    </div>
                  </div>
                    <Input
                      type="url"
                      bsSize="sm"
                      placeholder="https://example.com/banner.jpg"
                      value={form.headerMediaUrl}
                      onChange={(e) => setForm({ ...form, headerMediaUrl: e.target.value })}
                      required
                    />
                    <small className="text-muted" style={{ fontSize: "10.5px" }}>
                      Required for media-header templates (must be a public HTTPS file link).
                    </small>
                  </FormGroup>
                )}

                {form.templateParameters.map((value, index) => (
                  <FormGroup className="mb-2" key={`${form.wabaTemplateId}-${index}`}>
                    <Label className="fw-bold small text-dark mb-1">
                      Template variable {`{{${index + 1}}}`} *
                    </Label>
                    <Input
                      bsSize="sm"
                      value={value}
                      onChange={(event) => {
                        const templateParameters = [...form.templateParameters];
                        templateParameters[index] = event.target.value;
                        setForm({ ...form, templateParameters });
                      }}
                      required
                    />
                  </FormGroup>
                ))}

                <FormGroup className="mb-0">
                  <Label className="fw-bold small text-dark mb-1">Schedule Dispatch</Label>
                  <div className="d-flex gap-2 mb-1.5">
                    <Button
                      type="button"
                      size="sm"
                      color={form.scheduleType === "IMMEDIATE" ? "success" : "light"}
                      className={`fw-semibold py-1 px-3 border ${form.scheduleType === "IMMEDIATE" ? "text-white" : "text-muted"}`}
                      style={{ fontSize: "11px" }}
                      onClick={() => setForm({ ...form, scheduleType: "IMMEDIATE" })}
                    >
                      Immediate Blast
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      color={form.scheduleType === "SCHEDULED" ? "success" : "light"}
                      className={`fw-semibold py-1 px-3 border ${form.scheduleType === "SCHEDULED" ? "text-white" : "text-muted"}`}
                      style={{ fontSize: "11px" }}
                      onClick={() => setForm({ ...form, scheduleType: "SCHEDULED" })}
                    >
                      Schedule Later
                    </Button>
                  </div>
                  {form.scheduleType === "SCHEDULED" && (
                    <Input
                      type="datetime-local"
                      bsSize="sm"
                      value={form.scheduledFor}
                      onChange={(e) => setForm({ ...form, scheduledFor: e.target.value })}
                      required
                    />
                  )}
                </FormGroup>
              </Col>

              {/* RIGHT COLUMN: WHATSAPP PHONE SCREEN PREVIEW */}
              <Col xs={12} lg={5}>
                <div className="rounded-3 p-2.5 shadow-sm border bg-white h-100 d-flex flex-column">
                  <div className="d-flex align-items-center justify-content-between border-bottom pb-1.5 mb-2">
                    <div className="d-flex align-items-center gap-1.5">
                      <div className="rounded-circle bg-success text-white d-flex align-items-center justify-content-center" style={{ width: "28px", height: "28px" }}>
                        <FaWhatsapp size={16} />
                      </div>
                      <div>
                        <span className="fw-bold text-dark d-block" style={{ fontSize: "12px" }}>WhatsApp template preview</span>
                        <small className="text-muted" style={{ fontSize: "10px" }}>
                          {primaryAccount?.senderNumber || "Active WhatsApp sender"}
                        </small>
                      </div>
                    </div>
                    <Badge color="success-subtle" className="text-success border border-success-subtle py-0.5 px-1.5" style={{ fontSize: "10px" }}>
                      Preview only
                    </Badge>
                  </div>

                  <div className="flex-grow-1 p-2.5 rounded-2" style={{ background: "#e5ddd5" }}>
                    <div className="bg-white p-2.5 rounded-2 shadow-xs" style={{ maxWidth: "250px" }}>
                      <p className="mb-1 text-dark" style={{ whiteSpace: "pre-wrap", fontSize: "11.5px" }}>
                        {form.templateParameters.reduce(
                          (message, value, index) =>
                            message.replace(new RegExp(`\\{\\{${index + 1}\\}\\}`, "g"), value || `{{${index + 1}}}`),
                          form.messageBody || "Select an approved template to preview the message."
                        )}
                      </p>
                      <div className="d-flex justify-content-end align-items-center gap-1 text-muted" style={{ fontSize: "9.5px" }}>
                        <span>Not sent</span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-2 p-1.5 bg-light rounded text-center small text-muted border" style={{ fontSize: "11px" }}>
                    Target: <strong className="text-dark">{targetMode}</strong> · Will Send: <strong className="text-success">{finalSendCount.toLocaleString()}</strong> / {effectiveRecipientCount.toLocaleString()} WhatsApp users
                    <div className="mt-1">Preview only; delivery status appears after provider confirmation.</div>
                  </div>
                </div>
              </Col>
            </Row>
          </ModalBody>
          <ModalFooter className="bg-white py-2 px-3">
            <Button color="secondary" outline size="sm" onClick={() => setModal(false)}>
              Cancel
            </Button>
            <Button
              color="success"
              type="submit"
              size="sm"
              disabled={btnLoading || effectiveRecipientCount === 0 || (sendOnlyOptedIn && optInReport?.summary && finalSendCount === 0)}
              className="fw-bold px-3"
            >
              {btnLoading ? <Spinner size="sm" /> : (
                <>
                  <FaPaperPlane size={11} className="me-1" /> Start WhatsApp Broadcast ({finalSendCount.toLocaleString()})
                </>
              )}
            </Button>
          </ModalFooter>
        </Form>
      </Modal>

      {/* ══════════════════════════════════════════════════════════
          MODAL: REAL-TIME PER-NUMBER CAMPAIGN DELIVERY REPORT
      ══════════════════════════════════════════════════════════ */}
      <Modal isOpen={reportModalOpen} toggle={() => setReportModalOpen(false)} centered size="xl">
        <ModalHeader toggle={() => setReportModalOpen(false)} className="bg-dark text-white py-2.5 px-3">
          <div className="d-flex align-items-center gap-2">
            <FaChartBar className="text-info" />
            <span>Live Delivery Report — {reportData?.campaign?.name || "Campaign"}</span>
          </div>
        </ModalHeader>
        <ModalBody className="p-3 bg-light">
          {reportLoading && !reportData ? (
            <div className="text-center py-5">
              <Spinner color="success" />
              <p className="text-muted small mt-2 mb-0">Loading delivery report…</p>
            </div>
          ) : (
            <>
              {reportError && (
                <Alert color="warning" className="py-2 small" role="status">
                  {reportError}
                </Alert>
              )}
              {/* SUMMARY BAR */}
              <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                <div className="d-flex align-items-center gap-2 flex-wrap">
                  <Badge color="dark" className="font-monospace px-2.5 py-1">
                    Sender: {reportData?.campaign?.senderId || "—"}
                  </Badge>
                  <Badge color="secondary" className="font-monospace px-2.5 py-1">
                    Queue: {reportData?.summary?.queueMode || reportData?.campaign?.queueMode || "DIRECT"}
                  </Badge>
                  <Badge
                    color={
                      reportData?.campaign?.status === "COMPLETED"
                        ? "primary"
                        : reportData?.campaign?.status === "FAILED"
                          ? "danger"
                          : "success"
                    }
                    className="px-2.5 py-1"
                  >
                    Status: {reportData?.campaign?.status || "PROCESSING"}
                  </Badge>
                </div>

                <div className="d-flex align-items-center gap-2">
                  <label className="small text-muted d-flex align-items-center gap-1 mb-0" style={{ cursor: "pointer" }}>
                    <Input
                      type="checkbox"
                      checked={reportAutoSync}
                      onChange={(e) => setReportAutoSync(e.target.checked)}
                    />
                    Auto-refresh (6s)
                  </label>
                  <Button
                    color="light"
                    size="sm"
                    className="border fw-semibold d-flex align-items-center gap-1"
                    onClick={handleExportReportCsv}
                  >
                    Export CSV
                  </Button>
                  <Button
                    color="primary"
                    size="sm"
                    className="fw-semibold d-flex align-items-center gap-1"
                    onClick={handleSyncCampaignReport}
                    disabled={reportSyncing}
                  >
                    {reportSyncing ? <Spinner size="sm" /> : <FaSyncAlt size={11} />}
                    <span>Sync Report</span>
                  </Button>
                </div>
              </div>
              <div className="d-flex flex-wrap justify-content-between align-items-center small text-muted mb-2">
                <span>
                  {reportAutoSync
                    ? "Report checks every 6 seconds; provider status sync runs every 15 seconds while pending."
                    : "Automatic updates are paused. Use Sync Report to request the latest provider status."}
                </span>
                <span aria-live="polite">
                  {reportLastUpdated
                    ? `Last updated ${reportLastUpdated.toLocaleTimeString()}`
                    : "Waiting for report data"}
                </span>
              </div>

              {/* 6 LIVE METRIC TILES */}
              <Row className="g-2 mb-3">
                {[
                  { label: "Total Numbers", val: reportData?.summary?.totalRecipients || 0, color: "dark" },
                  { label: "Sent / Submitted", val: reportData?.summary?.sent || 0, color: "primary" },
                  { label: "Pending / Queue", val: reportData?.summary?.remaining || 0, color: "warning" },
                  { label: "Delivered", val: reportData?.summary?.delivered || 0, color: "success" },
                  { label: "Read", val: reportData?.summary?.read || 0, color: "info" },
                  { label: "Failed", val: reportData?.summary?.failed || 0, color: "danger" },
                ].map((m) => (
                  <Col xs={6} sm={4} md={2} key={m.label}>
                    <Card className="border-0 shadow-xs text-center h-100">
                      <CardBody className="p-2">
                        <div className={`fw-bold fs-5 text-${m.color}`}>{Number(m.val).toLocaleString()}</div>
                        <small className="text-muted" style={{ fontSize: "11px" }}>{m.label}</small>
                      </CardBody>
                    </Card>
                  </Col>
                ))}
              </Row>

              {/* FILTERS & SEARCH */}
              <Row className="g-2 mb-2 align-items-center">
                <Col sm={6}>
                  <InputGroup size="sm">
                    <InputGroupText className="bg-white">
                      <FaSearch size={11} />
                    </InputGroupText>
                    <Input
                      placeholder="Search by phone number or request ID..."
                      value={reportSearch}
                      onChange={(e) => setReportSearch(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          setReportPage(1);
                          fetchCampaignReport(reportCampaignId, { page: 1, search: e.target.value });
                        }
                      }}
                    />
                    <Button
                      color="light"
                      className="border"
                      onClick={() => {
                        setReportPage(1);
                        fetchCampaignReport(reportCampaignId, { page: 1, search: reportSearch });
                      }}
                    >
                      Search
                    </Button>
                  </InputGroup>
                </Col>
                <Col sm={4}>
                  <Input
                    type="select"
                    bsSize="sm"
                    value={reportStatusFilter}
                    onChange={(e) => {
                      setReportStatusFilter(e.target.value);
                      setReportPage(1);
                    }}
                  >
                    <option value="ALL">All Statuses</option>
                    <option value="QUEUED">Queued</option>
                    <option value="SENT">Sent / Processing</option>
                    <option value="DELIVERED">Delivered</option>
                    <option value="READ">Read</option>
                    <option value="FAILED">Failed</option>
                    <option value="UNDELIVERED">Undelivered</option>
                  </Input>
                </Col>
                <Col sm={2} className="text-end small text-muted">
                  {(reportData?.pagination?.total || 0).toLocaleString()} logs
                </Col>
              </Row>

              {/* PER-NUMBER REPORT TABLE */}
              <div className="table-responsive bg-white rounded border" style={{ maxHeight: "340px", overflowY: "auto" }}>
                <Table hover size="sm" className="mb-0 align-middle" style={{ fontSize: "12px" }}>
                  <thead className="table-light sticky-top">
                    <tr>
                      <th>#</th>
                      <th>Recipient Number</th>
                      <th>Name</th>
                      <th>Status</th>
                      <th>Request / Message ID</th>
                      <th>Time</th>
                      <th>Gateway Status / Error</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(reportData?.logs || []).length === 0 ? (
                      <tr>
                        <td colSpan="7" className="text-center text-muted py-4">
                          No recipient log entries match the selected filter.
                        </td>
                      </tr>
                    ) : (
                      (reportData?.logs || []).map((row, idx) => (
                        <tr key={row._id || idx}>
                          <td className="text-muted">{((reportPage - 1) * 25) + idx + 1}</td>
                          <td className="font-monospace fw-semibold text-dark">{row.recipient}</td>
                          <td className="text-muted">{row.recipientName || "—"}</td>
                          <td>
                            <Badge
                              color={
                                row.status === "DELIVERED"
                                  ? "success"
                                  : row.status === "READ"
                                    ? "info"
                                    : row.status === "SENT"
                                      ? "primary"
                                      : row.status === "QUEUED"
                                        ? "warning"
                                        : ["FAILED", "UNDELIVERED"].includes(row.status)
                                          ? "danger"
                                          : "secondary"
                              }
                              pill
                              style={{ fontSize: "10px" }}
                            >
                              {row.status}
                            </Badge>
                          </td>
                          <td className="font-monospace text-muted" style={{ fontSize: "11px" }}>
                            {row.providerMessageId || "—"}
                          </td>
                          <td className="text-muted" style={{ fontSize: "11px" }}>
                            {row.date ? new Date(row.date).toLocaleString() : "—"}
                          </td>
                          <td className="small">
                            {row.errorMessage ? (
                              <span className="text-danger">{row.errorMessage}</span>
                            ) : (
                              <span className="text-muted">{row.providerStatus || "submitted"}</span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </Table>
              </div>

              {/* PAGINATION */}
              {(reportData?.pagination?.totalPages || 1) > 1 && (
                <div className="d-flex justify-content-between align-items-center mt-2">
                  <small className="text-muted">
                    Page {reportPage} of {reportData.pagination.totalPages}
                  </small>
                  <div className="d-flex gap-2">
                    <Button
                      size="sm"
                      color="light"
                      className="border"
                      disabled={reportPage <= 1}
                      onClick={() => setReportPage((p) => Math.max(1, p - 1))}
                    >
                      Prev
                    </Button>
                    <Button
                      size="sm"
                      color="light"
                      className="border"
                      disabled={reportPage >= reportData.pagination.totalPages}
                      onClick={() => setReportPage((p) => p + 1)}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </ModalBody>
        <ModalFooter className="bg-white py-2 px-3">
          <Button color="secondary" outline size="sm" onClick={() => setReportModalOpen(false)}>
            Close
          </Button>
        </ModalFooter>
      </Modal>
    </div>
  );
};

export default WhatsappCampaigns;
