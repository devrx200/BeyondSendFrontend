import { useRef, useState, useMemo, useEffect, useCallback } from "react";
import { Card, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, InputGroup } from "@/components/ui/input";
import {
  Modal,
  ModalHeader,
  ModalBody,
  ModalFooter,
} from "@/components/ui/dialog";
import { FormGroup, Label } from "@/components/ui/form";
import {
  WhatsappMark as FaWhatsapp
} from "@/components/common/BrandMarks";
import {
  Inbox, Paperclip,
  ArrowLeft,
  Search,
  Send,
  User,
  CheckCheck,
  Reply,
  UserCheck,
  FileText,
  RefreshCw,
  X,
} from "lucide-react";
import { io } from "socket.io-client";
import Swal from "sweetalert2";
import apiClient, { getApiResponseData } from "@apiService";
import { BASE_HOST } from "../../../services/api.service";

const initials = (thread) =>
  (thread.customerName || thread.phone || "?")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();
const formatTime = (time) => {
  const date = new Date(time);
  return date.toDateString() === new Date().toDateString()
    ? date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    : date.toLocaleDateString([], { month: "short", day: "numeric" });
};

const views = [
  ["all", "All chats"],
  ["unassigned", "Unassigned"],
  ["mine", "Assigned to me"],
  ["unread", "Unread"],
  ["resolved", "Resolved"],
];

const WhatsappResponses = () => {
  const inspectorRef = useRef(null);
  const [threads, setThreads] = useState([]);
  const [activeThreadId, setActiveThreadId] = useState("");
  const [replyText, setReplyText] = useState("");
  const [search, setSearch] = useState("");
  const [showProfileSidebar, setShowProfileSidebar] = useState(false);
  const [mobileChat, setMobileChat] = useState(false);
  const [view, setView] = useState("all");
  const messagesRef = useRef(null);
  const listRef = useRef(null);
  const backRef = useRef(null);
  const request = useRef(null);
  const queued = useRef(false);
  const viewer = useMemo(() => {
    try {
      return JSON.parse(sessionStorage.getItem("userData"))?._id;
    } catch {
      return null;
    }
  }, []);
  const [showTemplateModal, setShowTemplateModal] = useState(false);
  const [showQuickReplyModal, setShowQuickReplyModal] = useState(false);
  const [templates, setTemplates] = useState([]);
  const [agents, setAgents] = useState([]);
  const [quickReplies, setQuickReplies] = useState([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState("");
  const [templateParameters, setTemplateParameters] = useState([]);
  const [messageType, setMessageType] = useState("text");
  const [mediaUrl, setMediaUrl] = useState("");
  const [mediaCaption, setMediaCaption] = useState("");
  const [profileName, setProfileName] = useState("");
  const [profileEmail, setProfileEmail] = useState("");
  const [profileTags, setProfileTags] = useState("");
  const [quickReplyTitle, setQuickReplyTitle] = useState("");
  const [quickReplyText, setQuickReplyText] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [currentTime, setCurrentTime] = useState(null);

  const activeThread = threads.find((t) => t.id === activeThreadId);
  const contactTags = activeThread?.tags?.join(", ") || "";
  const selectedTemplate = templates.find(
    (template) => template._id === selectedTemplateId,
  );
  const templateVariableNumbers = useMemo(
    () =>
      Array.from(new Set(selectedTemplate?.body?.match(/\{\{\d+\}\}/g) || []))
        .map((variable) => Number(variable.replace(/[{}]/g, "")))
        .sort((first, second) => first - second),
    [selectedTemplate],
  );

  const loadData = useCallback(
    async ({ silent = false, conversationsOnly = false } = {}) => {
      try {
        const [
          conversationResponse,
          templateResponse,
          agentResponse,
          quickReplyResponse,
        ] = await Promise.all([
          apiClient.get("/whatsapp/conversations/list"),
          !conversationsOnly &&
            apiClient.get("/whatsapp/templates/list", {
              params: { status: "APPROVED", limit: "ALL" },
            }),
          !conversationsOnly && apiClient.get("/whatsapp/inbox/agents"),
          !conversationsOnly && apiClient.get("/whatsapp/quick-replies"),
        ]);
        const conversationData = getApiResponseData(conversationResponse);
        const templateData = getApiResponseData(templateResponse);
        const agentData = getApiResponseData(agentResponse);
        const quickReplyData = getApiResponseData(quickReplyResponse);
        const nextThreads = Array.isArray(conversationData)
          ? conversationData
          : [];
        const nextTemplates = Array.isArray(templateData) ? templateData : [];
        setThreads(nextThreads);
        setActiveThreadId((current) =>
          nextThreads.some((thread) => thread.id === current)
            ? current
            : nextThreads[0]?.id || "",
        );
        if (conversationsOnly) return;
        setAgents(Array.isArray(agentData) ? agentData : []);
        setQuickReplies(Array.isArray(quickReplyData) ? quickReplyData : []);
        setTemplates(
          Array.isArray(nextTemplates)
            ? nextTemplates.filter(
                (template) =>
                  String(
                    template.providerStatus || template.status || "",
                  ).toUpperCase() === "APPROVED",
              )
            : [],
        );
        setSelectedTemplateId((current) =>
          nextTemplates.some((template) => template._id === current)
            ? current
            : nextTemplates.find(
                (template) =>
                  String(
                    template.providerStatus || template.status || "",
                  ).toUpperCase() === "APPROVED",
              )?._id || "",
        );
      } catch (error) {
        console.error("Fetch WhatsApp inbox error:", error);
        if (!silent) {
          Swal.fire({
            icon: "error",
            title: "Unable to load WhatsApp inbox",
            text:
              error?.response?.data?.message ||
              "Check the selected WhatsApp provider configuration and try again.",
          });
        }
      } finally {
        setLoading(false);
      }
    },
    [setSelectedTemplateId],
  );

  // Coalesce updates arriving during a request. Always run a trailing refresh
  // so an event received after the server snapshot is not lost.
  const fetchData = useCallback(
    (options = {}) => {
      if (request.current) {
        if (!queued.current || !options.conversationsOnly)
          queued.current = options;
        return request.current;
      }
      request.current = (async () => {
        let next = options;
        do {
          queued.current = null;
          await loadData(next);
          next = queued.current;
        } while (next);
      })().finally(() => {
        request.current = null;
      });
      return request.current;
    },
    [loadData],
  );

  useEffect(() => {
    const initialLoad = window.setTimeout(() => fetchData(), 0);
    const timer = window.setInterval(
      () => fetchData({ silent: true, conversationsOnly: true }),
      30000,
    );
    return () => {
      queued.current = null;
      window.clearTimeout(initialLoad);
      window.clearInterval(timer);
    };
  }, [fetchData]);

  useEffect(() => {
    const token =
      sessionStorage.getItem("authToken") || localStorage.getItem("authToken");
    if (!token) return undefined;
    const socket = io(BASE_HOST, {
      auth: { token },
      transports: ["websocket", "polling"],
    });
    let timer;
    const refresh = () => {
      clearTimeout(timer);
      timer = setTimeout(
        () => fetchData({ silent: true, conversationsOnly: true }),
        160,
      );
    };
    socket.on("whatsapp:conversation", refresh);
    socket.io.on("reconnect", refresh);
    return () => {
      clearTimeout(timer);
      socket.off("whatsapp:conversation", refresh);
      socket.io.off("reconnect", refresh);
      socket.disconnect();
    };
  }, [fetchData]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setProfileName(activeThread?.customerName || "");
      setProfileEmail(activeThread?.email || "");
      setProfileTags(contactTags);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [
    activeThreadId,
    activeThread?.customerName,
    activeThread?.email,
    contactTags,
  ]);

  useEffect(() => {
    const initialUpdate = window.setTimeout(
      () => setCurrentTime(Date.now()),
      0,
    );
    const timer = window.setInterval(() => setCurrentTime(Date.now()), 60000);
    return () => {
      window.clearTimeout(initialUpdate);
      window.clearInterval(timer);
    };
  }, []);

  // 24-hour Meta Messaging Window calculation
  const messagingWindowStatus = useMemo(() => {
    if (!currentTime || !activeThread?.lastCustomerMessageTimestamp) {
      return { isOpen: false, hoursLeft: 0, minsLeft: 0 };
    }
    const elapsedMs = currentTime - activeThread.lastCustomerMessageTimestamp;
    const windowTotalMs = 24 * 60 * 60 * 1000;
    const remainingMs = windowTotalMs - elapsedMs;

    if (remainingMs <= 0) {
      return { isOpen: false, hoursLeft: 0, minsLeft: 0 };
    }
    const hoursLeft = Math.floor(remainingMs / (1000 * 60 * 60));
    const minsLeft = Math.floor((remainingMs % (1000 * 60 * 60)) / (1000 * 60));
    return { isOpen: true, hoursLeft, minsLeft };
  }, [activeThread, currentTime]);

  const handleSendReply = async (e) => {
    e.preventDefault();
    if (
      (!replyText.trim() && messageType === "text") ||
      !activeThread ||
      sending
    )
      return;

    if (!messagingWindowStatus.isOpen) {
      Swal.fire({
        icon: "warning",
        title: "24-hour customer service window expired",
        text: "WhatsApp only allows free-form replies within 24 hours of the customer's last message. Send an approved template instead.",
        confirmButtonText: "Select template",
      }).then((res) => {
        if (res.isConfirmed) setShowTemplateModal(true);
      });
      return;
    }

    let locationPayload = null;
    if (messageType === "location") {
      const [rawLat, rawLng] = mediaUrl.split(",").map((part) => part.trim());
      const latitude = Number(rawLat);
      const longitude = Number(rawLng);
      if (
        !rawLat ||
        !rawLng ||
        !Number.isFinite(latitude) ||
        !Number.isFinite(longitude) ||
        latitude < -90 ||
        latitude > 90 ||
        longitude < -180 ||
        longitude > 180
      ) {
        Swal.fire({
          icon: "warning",
          title: "Invalid location coordinates",
          text: "Enter latitude,longitude (for example: 28.6139, 77.2090).",
        });
        return;
      }
      locationPayload = {
        latitude,
        longitude,
        name: mediaCaption.trim(),
      };
    }

    try {
      setSending(true);
      const payload =
        messageType === "text"
          ? { text: replyText.trim(), type: "text" }
          : messageType === "location"
            ? {
                type: "location",
                location: locationPayload,
              }
            : {
                type: messageType,
                mediaUrl: mediaUrl.trim(),
                caption: mediaCaption.trim(),
              };
      await apiClient.post(
        `/whatsapp/conversations/${activeThread.id}/messages`,
        payload,
      );
      setReplyText("");
      setMediaUrl("");
      setMediaCaption("");
      await fetchData({ silent: true, conversationsOnly: true });
    } catch (error) {
      Swal.fire({
        icon: "error",
        title: "Message was not sent",
        text:
          error?.response?.data?.message ||
          "The selected provider could not send this message.",
      });
    } finally {
      setSending(false);
    }
  };

  const handleSendTemplate = async () => {
    if (!selectedTemplate || !activeThread || sending) return;
    try {
      setSending(true);
      await apiClient.post(
        `/whatsapp/conversations/${activeThread.id}/messages`,
        {
          templateId: selectedTemplate._id,
          parameters: templateParameters,
        },
      );
      setShowTemplateModal(false);
      setTemplateParameters([]);
      await fetchData({ silent: true, conversationsOnly: true });
      Swal.fire({
        icon: "success",
        title: "Template accepted by the provider",
        timer: 1500,
        showConfirmButton: false,
      });
    } catch (error) {
      Swal.fire({
        icon: "error",
        title: "Template was not sent",
        text:
          error?.response?.data?.message ||
          "The selected provider could not send this template.",
      });
    } finally {
      setSending(false);
    }
  };

  const handleStatusChange = async (newStatus) => {
    if (!activeThread) return;
    try {
      await apiClient.patch(
        `/whatsapp/conversations/${activeThread.id}/status`,
        { status: newStatus },
      );
      await fetchData({ silent: true, conversationsOnly: true });
    } catch (error) {
      Swal.fire({
        icon: "error",
        title: "Conversation was not updated",
        text:
          error?.response?.data?.message ||
          "Could not update the conversation status.",
      });
    }
  };

  const handleAssignmentChange = async (assignedTo) => {
    if (!activeThread) return;
    try {
      await apiClient.patch(
        `/whatsapp/conversations/${activeThread.id}/assignment`,
        {
          assignedTo: assignedTo || null,
        },
      );
      await fetchData({ silent: true, conversationsOnly: true });
    } catch (error) {
      Swal.fire({
        icon: "error",
        title: "Conversation was not assigned",
        text:
          error?.response?.data?.message ||
          error?.message ||
          "Could not update the assignment.",
      });
    }
  };

  const handleSaveContact = async () => {
    if (!activeThread) return;
    try {
      await apiClient.patch(
        `/whatsapp/conversations/${activeThread.id}/contact`,
        {
          name: profileName,
          email: profileEmail,
          tags: profileTags
            .split(",")
            .map((tag) => tag.trim())
            .filter(Boolean),
        },
      );
      await fetchData({ silent: true, conversationsOnly: true });
      Swal.fire({
        icon: "success",
        title: "Contact updated",
        timer: 1200,
        showConfirmButton: false,
      });
    } catch (error) {
      Swal.fire({
        icon: "error",
        title: "Contact was not updated",
        text:
          error?.response?.data?.message ||
          error?.message ||
          "Could not update contact details.",
      });
    }
  };

  const handleCreateQuickReply = async (event) => {
    event.preventDefault();
    try {
      await apiClient.post("/whatsapp/quick-replies", {
        title: quickReplyTitle,
        text: quickReplyText,
      });
      setQuickReplyTitle("");
      setQuickReplyText("");
      await fetchData({ silent: true });
    } catch (error) {
      Swal.fire({
        icon: "error",
        title: "Quick reply was not saved",
        text:
          error?.response?.data?.message ||
          error?.message ||
          "Could not save this quick reply.",
      });
    }
  };

  const handleDeleteQuickReply = async (replyId) => {
    try {
      await apiClient.delete(`/whatsapp/quick-replies/${replyId}`);
      await fetchData({ silent: true });
    } catch (error) {
      Swal.fire({
        icon: "error",
        title: "Quick reply was not deleted",
        text:
          error?.response?.data?.message ||
          error?.message ||
          "Could not delete this quick reply.",
      });
    }
  };

  const handleSelectThread = async (thread) => {
    if (activeThreadId !== thread.id) {
      setReplyText("");
      setMediaCaption("");
      setMediaUrl("");
      setMessageType("text");
    }
    setActiveThreadId(thread.id);
    setMobileChat(true);
    requestAnimationFrame(() => backRef.current?.focus());
    if (!thread.unread) return;
    try {
      await apiClient.patch(`/whatsapp/conversations/${thread.id}/status`, {
        status: thread.status,
      });
      await fetchData({ silent: true, conversationsOnly: true });
    } catch (error) {
      Swal.fire({
        icon: "error",
        title: "Conversation could not be marked as read",
        text:
          error?.response?.data?.message || "Could not update unread status.",
      });
    }
  };

  useEffect(() => {
    if (!showProfileSidebar) return undefined;
    const trigger = document.activeElement;
    const panel = inspectorRef.current;
    panel?.querySelector("button")?.focus();
    const onKeyDown = (event) => {
      if (event.key === "Escape") setShowProfileSidebar(false);
      if (event.key !== "Tab" || !panel || !window.matchMedia("(max-width: 1100px)").matches) return;
      const controls = panel.querySelectorAll("button:enabled, input:enabled, select:enabled, textarea:enabled, a[href]");
      const first = controls[0], last = controls[controls.length - 1];
      if (event.shiftKey ? document.activeElement === first : document.activeElement === last) {
        event.preventDefault();
        (event.shiftKey ? last : first)?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus();
    };
  }, [showProfileSidebar]);

  useEffect(() => {
    const pane = messagesRef.current;
    if (pane) pane.scrollTop = pane.scrollHeight;
  }, [activeThreadId, activeThread?.messages?.length, mobileChat]);

  const viewCounts = useMemo(() => {
    let unassigned = 0;
    let mine = 0;
    let unread = 0;
    let resolved = 0;
    for (const thread of threads) {
      const assignee = thread.assignedTo?._id || thread.assignedTo;
      if (!assignee) unassigned += 1;
      if (viewer && assignee === viewer) mine += 1;
      if (thread.unread > 0) unread += 1;
      if (thread.status === "RESOLVED") resolved += 1;
    }
    return {
      all: threads.length,
      unassigned,
      mine,
      unread,
      resolved,
    };
  }, [threads, viewer]);

  const availableViews = views.filter(([id]) => id !== "mine" || viewer);
  const filteredThreads = threads.filter((thread) => {
    const assignee = thread.assignedTo?._id || thread.assignedTo;
    if (view === "mine" && assignee !== viewer) return false;
    if (view === "unassigned" && assignee) return false;
    if (view === "unread" && !thread.unread) return false;
    if (view === "resolved" && thread.status !== "RESOLVED") return false;
    const term = search.trim().toLowerCase();
    return (
      (thread.customerName || "").toLowerCase().includes(term) ||
      (thread.phone || "").includes(term) ||
      (thread.lastMsg || "").toLowerCase().includes(term)
    );
  });

  const renderStatusPill = (status) => {
    const normalized = String(status || "OPEN").toUpperCase();
    if (normalized === "PENDING") {
      return <span className="inbox-status-pill is-pending">Pending</span>;
    }
    if (normalized === "RESOLVED") {
      return <span className="inbox-status-pill is-resolved">Resolved</span>;
    }
    return <span className="inbox-status-pill is-open">Active</span>;
  };

  return (
    <Card className="inbox-page tw:h-full tw:min-h-[330px] tw:overflow-hidden">
      <CardHeader className="tw:flex tw:flex-wrap tw:items-center tw:gap-2 tw:px-3! tw:py-2!">
        <h1 className="adm-page-title tw:flex tw:items-center tw:gap-2 tw:me-2 tw:mb-0! tw:text-base!">
          <FaWhatsapp color="#16a34a" size={20} /> WhatsApp inbox
        </h1>
        <div className="tw:ms-auto tw:flex tw:gap-2">
          <Button type="button" color="secondary" outline size="sm" title="Manage quick replies" aria-label="Manage quick replies"
            onClick={() => setShowQuickReplyModal(true)}><Reply size={16} /></Button>
          <Button type="button" color="secondary" outline size="sm" title="Refresh inbox" aria-label="Refresh inbox" disabled={loading}
            onClick={() => fetchData()}><RefreshCw size={16} className={loading ? "tw:animate-spin" : ""} /></Button>
        </div>
      </CardHeader>
      <div
        className={
          "team-inbox tw:flex-1 tw:min-h-0 tw:overflow-hidden" +
          (mobileChat && activeThread ? " chat-open" : "") +
          (showProfileSidebar && activeThread ? " profile-open" : "")
        }
      >
        <aside aria-label="Conversations" className="inbox-list">
          <div className="inbox-view-row tw:flex tw:items-center tw:justify-between tw:gap-2 tw:px-3.5 tw:pt-3">
            <strong>Messages ({filteredThreads.length})</strong>
            <select aria-label="Filter conversations" value={view} onChange={(event) => setView(event.target.value)}>
              {availableViews.map(([id, label]) => <option key={id} value={id}>{label} ({viewCounts[id]})</option>)}
            </select>
          </div>
        <label className="inbox-search">
          <Search size={18} />
          <input
            ref={listRef}
            type="search"
            aria-label="Search chats"
            placeholder="Search chats"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <div className="tw:min-h-0 tw:overflow-y-auto tw:px-2">
          {loading ? (
            <p role="status" className="inbox-list-status">Loading conversations…</p>
          ) : (
            !filteredThreads.length && (
              <p role="status" className="inbox-list-status">{search || view !== "all" ? "No matching conversations" : "No conversations yet"}</p>
            )
          )}
          {filteredThreads.map((t) => (
            <button
              type="button"
              key={t.id}
              className="inbox-contact"
              aria-pressed={t.id === activeThreadId}
              onClick={() => handleSelectThread(t)}
            >
              <span className="inbox-avatar">{initials(t)}<FaWhatsapp className="channel-mark" /></span>
              <span className="tw:flex tw:min-w-0 tw:flex-1 tw:flex-col tw:gap-1">
                <strong className="tw:truncate">
                  {t.customerName || t.phone}
                </strong>
                <span className="tw:truncate">{t.lastMsg || t.phone}</span>
              </span>
              <span className="tw:flex tw:flex-col tw:items-end tw:gap-1 tw:shrink-0">
                <small>{t.time && formatTime(t.time)}</small>
                {t.unread > 0 ? (
                  <b className="inbox-count">{t.unread}</b>
                ) : (
                  renderStatusPill(t.status)
                )}
              </span>
            </button>
          ))}
        </div>
      </aside>
      {activeThread ? (
        <section className="inbox-chat" aria-label="Selected conversation">
          <header>
            <button
              type="button"
              className="inbox-back"
              ref={backRef}
              aria-label="Back to conversations"
              onClick={() => {
                setMobileChat(false);
                requestAnimationFrame(() => listRef.current?.focus());
              }}
            >
              <ArrowLeft size={19} />
            </button>
            <span className="inbox-avatar">{initials(activeThread)}</span>
            <div className="tw:min-w-0 tw:flex-1">
              <strong className="tw:block tw:truncate">
                {activeThread.customerName || activeThread.phone}
              </strong>
              <small className="tw:block tw:truncate">
                <FaWhatsapp color="#16a34a" size={16}/> WhatsApp · {activeThread.phone} ·{" "}
                {activeThread.assignedAgent || "Unassigned"}
              </small>
            </div>
            <button
              type="button"
              aria-label="Send template"
              title="Send template"
              onClick={() => setShowTemplateModal(true)}
            >
              <FileText size={18} />
            </button>
            <button
              type="button"
              aria-label="Contact profile and assignment"
              title="Contact profile and assignment"
              onClick={() => setShowProfileSidebar(true)}
            >
              <User size={19} />
            </button>
          </header>
          <div className="inbox-window">
            {messagingWindowStatus.isOpen ? (
              <>
                Reply window · {messagingWindowStatus.hoursLeft}h{" "}
                {messagingWindowStatus.minsLeft}m remaining
              </>
            ) : (
              <button type="button" onClick={() => setShowTemplateModal(true)}>
                Reply window closed · Use an approved template
              </button>
            )}
          </div>
          <div ref={messagesRef} className="inbox-messages" role="log">
            {activeThread?.messages?.map((m, idx) => {
              const isAgent = m.sender === "agent" || m.sender === "bot";
              const date = m.time && new Date(m.time);
              const previous = activeThread.messages[idx - 1]?.time;
              const newDay = date && (!previous || new Date(previous).toDateString() !== date.toDateString());
              return (
                <div key={m._id || m.id || idx}>
                {newDay && <div className="inbox-day">{date.toLocaleDateString([], {month:"short", day:"numeric", year:"numeric"})}</div>}
                <div
                  className={`tw:flex! ${isAgent ? "tw:justify-end!" : "tw:justify-start!"}`}
                >
                  {!isAgent && <span className="inbox-avatar">{initials(activeThread)}</span>}
                  <div
                    className={"inbox-bubble " + (isAgent ? (m.isTemplate ? "is-outgoing is-template" : "is-outgoing") : "is-incoming")}
                  >
                    {m.isTemplate && (
                      <div
                        className="small tw:font-bold! text-primary tw:mb-1! border-bottom tw:pb-1!"
                        style={{ fontSize: "10px" }}
                      >
                        META HSM APPROVED TEMPLATE
                      </div>
                    )}
                    <div style={{ whiteSpace: "pre-line" }}>{m.text}</div>
                    {m.mediaUrl &&
                      ["image", "video", "audio"].includes(
                        String(m.type).toLowerCase(),
                      ) &&
                      (String(m.type).toLowerCase() === "image" ? (
                        <a href={m.mediaUrl} target="_blank" rel="noreferrer">
                          <img
                            src={m.mediaUrl}
                            alt={m.fileName || "WhatsApp attachment"}
                            className="img-fluid tw:rounded-md! tw:mt-1!"
                            style={{ maxHeight: 240 }}
                          />
                        </a>
                      ) : String(m.type).toLowerCase() === "video" ? (
                        <video
                          src={m.mediaUrl}
                          controls
                          className="tw:block! tw:mt-1! tw:rounded-md!"
                          style={{ maxWidth: 280 }}
                        />
                      ) : (
                        <audio
                          src={m.mediaUrl}
                          controls
                          className="tw:block! tw:mt-1!"
                        />
                      ))}
                    {m.mediaUrl &&
                      !["image", "video", "audio"].includes(
                        String(m.type).toLowerCase(),
                      ) && (
                        <a
                          href={m.mediaUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="tw:block! tw:mt-1! small"
                        >
                          {m.fileName || `View ${m.type || "attachment"}`}
                        </a>
                      )}
                    {m.type === "location" &&
                      m.location?.latitude != null &&
                      m.location?.longitude != null && (
                        <a
                          href={`https://www.google.com/maps?q=${m.location.latitude},${m.location.longitude}`}
                          target="_blank"
                          rel="noreferrer"
                          className="tw:block! tw:mt-1! small"
                        >
                          Open shared location
                        </a>
                      )}
                    <div className="inbox-msg-meta">
                      <span>
                        {m.time
                          ? new Date(m.time).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                            })
                          : ""}
                      </span>
                      {isAgent && (
                        <CheckCheck size={14} style={{ color: "#00796e" }} aria-hidden="true" />
                      )}
                    </div>
                  </div>
                </div>
                </div>
              );
            })}
          </div>

          {/* REPLY BAR */}
          <form onSubmit={handleSendReply} className={"inbox-composer" + (messageType === "text" ? " is-text" : "")}>
            <label className="message-type" title="Choose message or attachment type">
              <Paperclip size={20}/>
              <Input
                type="select"
                bsSize="sm"
                aria-label="Message type"
                value={messageType}
                onChange={(event) => setMessageType(event.target.value)}
                disabled={!messagingWindowStatus.isOpen}
                style={{ maxWidth: 150 }}
              >
                <option value="text">Text message</option>
                <option value="image">Image</option>
                <option value="video">Video</option>
                <option value="audio">Audio</option>
                <option value="document">Document</option>
                <option value="location">Location</option>
              </Input>
            </label>
            {messageType === "text" ? (
              <InputGroup>
                <Input
                  placeholder={
                    messagingWindowStatus.isOpen
                      ? "Type a message…"
                      : "24-hour window expired; send an approved template"
                  }
                  aria-label="Message"
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  disabled={!messagingWindowStatus.isOpen}
                />
                <Button
                  color="success"
                  type="submit"
                  disabled={
                    !messagingWindowStatus.isOpen ||
                    !replyText.trim() ||
                    sending
                  }
                >
                  <Send size={21} /><span className="tw:sr-only">Send</span>
                </Button>
              </InputGroup>
            ) : (
              <>
                <Input
                  className="tw:mb-2!"
                  placeholder={
                    messageType === "location"
                      ? "Latitude, longitude"
                      : "Public HTTPS media URL"
                  }
                  value={mediaUrl}
                  onChange={(event) => setMediaUrl(event.target.value)}
                  disabled={!messagingWindowStatus.isOpen}
                />
                <InputGroup>
                  <Input
                    placeholder={
                      messageType === "location"
                        ? "Location name (optional)"
                        : "Caption (optional)"
                    }
                    value={mediaCaption}
                    onChange={(event) => setMediaCaption(event.target.value)}
                    disabled={!messagingWindowStatus.isOpen}
                  />
                  <Button
                    color="success"
                    type="submit"
                    disabled={
                      !messagingWindowStatus.isOpen ||
                      !mediaUrl.trim() ||
                      sending
                    }
                  >
                    <Send size={21} /><span className="tw:sr-only">Send</span>
                  </Button>
                </InputGroup>
              </>
            )}
            {quickReplies.length > 0 && (
              <div className="tw:flex! tw:flex-wrap! tw:gap-1! tw:mt-2!">
                {quickReplies.slice(0, 6).map((reply) => (
                  <Button
                    key={reply._id}
                    type="button"
                    color="light"
                    size="sm"
                    className="border"
                    title={reply.text}
                    onClick={() => {
                      setMessageType("text");
                      setReplyText(reply.text);
                    }}
                  >
                    {reply.title}
                  </Button>
                ))}
              </div>
            )}
          </form>
        </section>
      ) : (
        <div className="inbox-chat tw:items-center tw:justify-center tw:gap-3 tw:p-6 tw:text-center">
          <span className="tw:rounded-full tw:bg-teal-500/10 tw:p-4 tw:text-teal-600"><Inbox size={28} aria-hidden="true" /></span>
          <strong className="tw:text-base">{threads.length ? "Select a conversation" : "WhatsApp inbox"}</strong>
          <span className="tw:text-sm tw:opacity-70">
            {threads.length ? "Choose a chat to read and reply." : loading ? "Loading conversations…" : "New conversations will appear here."}
          </span>
        </div>
      )}
      {showProfileSidebar && activeThread && (
        <>
          <div
            className="inbox-inspector-backdrop"
            aria-hidden="true"
            onClick={() => setShowProfileSidebar(false)}
          />
          <aside ref={inspectorRef} className="inbox-inspector" aria-label="Contact details">
            <div className="inbox-inspector-header">
              <h2>Contact details</h2>
              <button
                type="button"
                aria-label="Close contact details"
                onClick={() => setShowProfileSidebar(false)}
              >
                <X size={16} />
              </button>
            </div>
            <div className="inbox-inspector-body">
              <div className="inbox-inspector-profile">
                <span className="inbox-avatar">{initials(activeThread)}</span>
                <div className="tw:min-w-0 tw:flex-1">
                  <strong className="tw:block tw:truncate">
                    {activeThread.customerName || activeThread.phone}
                  </strong>
                  <small className="tw:block tw:truncate tw:font-mono!">
                    {activeThread.phone}
                  </small>
                </div>
              </div>

              <div className="inbox-inspector-field">
                <label htmlFor="inbox-thread-status">Status</label>
                <Input
                  id="inbox-thread-status"
                  type="select"
                  bsSize="sm"
                  value={activeThread.status}
                  onChange={(e) => handleStatusChange(e.target.value)}
                >
                  <option value="OPEN">Active / Open</option>
                  <option value="PENDING">Pending Reply</option>
                  <option value="RESOLVED">Resolved</option>
                </Input>
              </div>

              <div className="inbox-inspector-field">
                <label htmlFor="inbox-thread-agent">Assigned Agent</label>
                <Input
                  id="inbox-thread-agent"
                  type="select"
                  bsSize="sm"
                  value={
                    activeThread.assignedTo?._id || activeThread.assignedTo || ""
                  }
                  onChange={(event) => handleAssignmentChange(event.target.value)}
                >
                  <option value="">Unassigned</option>
                  {agents.map((agent) => (
                    <option key={agent._id} value={agent._id}>
                      {agent.name} ({agent.role})
                    </option>
                  ))}
                </Input>
              </div>

              <div className="inbox-inspector-field">
                <label htmlFor="inbox-contact-name">Contact Name</label>
                <Input
                  id="inbox-contact-name"
                  bsSize="sm"
                  value={profileName}
                  onChange={(event) => setProfileName(event.target.value)}
                />
              </div>

              <div className="inbox-inspector-field">
                <label htmlFor="inbox-contact-email">Email</label>
                <Input
                  id="inbox-contact-email"
                  type="email"
                  bsSize="sm"
                  value={profileEmail}
                  onChange={(event) => setProfileEmail(event.target.value)}
                />
              </div>

              <div className="inbox-inspector-field">
                <label htmlFor="inbox-contact-tags">Tags (comma-separated)</label>
                <Input
                  id="inbox-contact-tags"
                  bsSize="sm"
                  value={profileTags}
                  onChange={(event) => setProfileTags(event.target.value)}
                />
              </div>

              <Button
                color="success"
                size="sm"
                className="tw:w-full!"
                onClick={handleSaveContact}
                disabled={!activeThread}
              >
                Save Contact Details
              </Button>

              <div className="tw:p-2! tw:rounded-md! bg-light border small text-muted tw:flex! tw:items-center! tw:gap-1.5!">
                <UserCheck size={14} className="text-primary tw:shrink-0!" />
                <span className="tw:truncate!">{activeThread.assignedAgent || "Unassigned"}</span>
              </div>
            </div>
          </aside>
        </>
      )}

      <Modal
        isOpen={showQuickReplyModal}
        toggle={() => setShowQuickReplyModal(false)}
        centered
      >
        <ModalHeader toggle={() => setShowQuickReplyModal(false)}>
          Manage quick replies
        </ModalHeader>
        <ModalBody>
          <form onSubmit={handleCreateQuickReply} className="tw:mb-4!">
            <FormGroup>
              <Label>Shortcut title</Label>
              <Input
                value={quickReplyTitle}
                onChange={(event) => setQuickReplyTitle(event.target.value)}
                maxLength={80}
                required
              />
            </FormGroup>
            <FormGroup>
              <Label>Message</Label>
              <Input
                type="textarea"
                value={quickReplyText}
                onChange={(event) => setQuickReplyText(event.target.value)}
                maxLength={2000}
                required
              />
            </FormGroup>
            <Button type="submit" color="success" size="sm">
              Save quick reply
            </Button>
          </form>
          <div className="tw:flex! tw:flex-col! tw:gap-2!">
            {quickReplies.map((reply) => (
              <div
                key={reply._id}
                className="border tw:rounded-md! tw:p-2! tw:flex! tw:justify-between! tw:items-start! tw:gap-2!"
              >
                <div>
                  <strong className="tw:block!">{reply.title}</strong>
                  <small className="text-muted">{reply.text}</small>
                </div>
                <Button
                  color="danger"
                  outline
                  size="sm"
                  onClick={() => handleDeleteQuickReply(reply._id)}
                >
                  Delete
                </Button>
              </div>
            ))}
            {quickReplies.length === 0 && (
              <div className="small text-muted">
                No quick replies created yet.
              </div>
            )}
          </div>
        </ModalBody>
        <ModalFooter>
          <Button color="light" onClick={() => setShowQuickReplyModal(false)}>
            Close
          </Button>
        </ModalFooter>
      </Modal>

      {/* ── APPROVED TEMPLATE MODAL ── */}
      <Modal
        isOpen={showTemplateModal}
        toggle={() => setShowTemplateModal(false)}
        centered
        size="md"
      >
        <ModalHeader
          toggle={() => setShowTemplateModal(false)}
          className="tw:py-2.5! tw:px-4! bg-light border-bottom"
        >
          <div className="tw:flex! tw:items-center! tw:gap-2!">
            <span className="tw:p-1.5! tw:rounded-md! bg-success bg-opacity-10 text-success">
              <FileText size={16} />
            </span>
            <span className="tw:font-bold! text-dark">
              Send Approved WhatsApp Template
            </span>
          </div>
        </ModalHeader>
        <ModalBody className="tw:p-4!">
          <p className="text-muted small tw:mb-4!">
            The selected provider submits approved templates for delivery
            outside the 24-hour customer service window.
          </p>

          <FormGroup>
            <Label className="small tw:font-semibold! text-secondary">
              Select Template
            </Label>
            <Input
              type="select"
              value={selectedTemplateId}
              onChange={(e) => {
                const found = templates.find(
                  (template) => template._id === e.target.value,
                );
                setSelectedTemplateId(found?._id || "");
                const variableCount = new Set(
                  found?.body?.match(/\{\{\d+\}\}/g) || [],
                ).size;
                setTemplateParameters(
                  Array.from({ length: variableCount }, () => ""),
                );
              }}
            >
              <option value="">-- Select an approved template --</option>
              {templates.map((template) => (
                <option key={template._id} value={template._id}>
                  {template.name} ({template.category})
                </option>
              ))}
            </Input>
          </FormGroup>

          {templateVariableNumbers.map((variable, index) => (
            <FormGroup key={`${selectedTemplateId}-${variable}`}>
              <Label className="small tw:font-semibold! text-secondary">
                Template variable {`{{${variable}}}`}
              </Label>
              <Input
                value={templateParameters[index] || ""}
                onChange={(event) => {
                  const nextParameters = [...templateParameters];
                  nextParameters[index] = event.target.value;
                  setTemplateParameters(nextParameters);
                }}
                required
              />
            </FormGroup>
          ))}

          <div className="tw:p-4! tw:rounded-lg! bg-light border tw:mt-4!">
            <span className="small text-muted tw:font-semibold! tw:block! tw:mb-1!">
              Template Preview:
            </span>
            <div
              className="tw:p-2.5! tw:rounded-md! bg-white border text-dark small"
              style={{ whiteSpace: "pre-line" }}
            >
              {templateVariableNumbers.reduce(
                (body, variable, index) =>
                  body.replace(
                    new RegExp(`\\{\\{${variable}\\}\\}`, "g"),
                    templateParameters[index] || `{{${variable}}}`,
                  ),
                selectedTemplate?.body ||
                  "Select an approved template to preview its content.",
              )}
            </div>
          </div>
        </ModalBody>
        <ModalFooter className="tw:py-2! tw:px-4! bg-light border-top">
          <Button
            color="light"
            size="sm"
            onClick={() => setShowTemplateModal(false)}
          >
            Cancel
          </Button>
          <Button
            color="success"
            size="sm"
            className="tw:font-semibold! tw:px-4!"
            onClick={handleSendTemplate}
            disabled={!activeThread || !selectedTemplate || sending}
          >
            <Send size={11} className="tw:me-1!" />{" "}
            {sending ? "Sending…" : "Send Template"}
          </Button>
        </ModalFooter>
      </Modal>
      </div>
    </Card>
  );
};

export default WhatsappResponses;
