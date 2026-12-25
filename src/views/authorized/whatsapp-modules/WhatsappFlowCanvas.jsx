import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowUpDown,
  Bot,
  Check,
  Clock,
  Copy,
  FileText,
  FileUp,
  GitBranch,
  Globe,
  Headset,
  HelpCircle,
  LayoutGrid,
  ListChecks,
  MapPin,
  Maximize2,
  Minimize2,
  MessageSquare,
  Minus,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Plus,
  Save,
  Settings2,
  ShoppingBag,
  ShoppingCart,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Trash2,
  Webhook,
  X,
  Zap,
} from "lucide-react";

/**
 * Palette aligned with WhatsApp Business Platform API & Meta Flows v7.1:
 *  - Triggers / Rules (webhook events: keyword, attribute, cart, template status)
 *  - Logic & Timing (If/Else, Wait Until Date, Set Attribute)
 *  - WhatsApp Messaging & Commerce (CTA/Buttons, List, Catalog MPM, Product SPM,
 *    Carousel, Location Request, Templates, Document, Agent Intervention, Webhook API, AI-Agent)
 */
const PALETTE_GROUPS = [
  {
    title: "Trigger (When)",
    items: [
      { id: "trigger", label: "Trigger Event", icon: Zap, color: "#2563eb", compType: "TextCaption", preset: "trigger", tag: "WHEN", hint: "Start on attribute, keyword, cart or DLR event", createsNode: true },
    ],
  },
  {
    title: "Logic & Timing",
    items: [
      { id: "condition", label: "If / Else Condition", icon: GitBranch, color: "#ea580c", compType: "RadioButtonsGroup", preset: "branch", tag: "LOGIC", hint: "Branch flow with Yes / No paths", createsNode: true },
      { id: "wait_date", label: "Wait Until Date", icon: Clock, color: "#64748b", compType: "DatePicker", preset: "wait_date", tag: "TIMER", hint: "Pause until scheduled date attribute", createsNode: true },
      { id: "set_attr", label: "Set Attribute", icon: SlidersHorizontal, color: "#7c3aed", compType: "TextInput", preset: "set_attr", tag: "ATTR", hint: "Save customer variable (e.g. business_name)" },
    ],
  },
  {
    title: "WhatsApp Actions",
    items: [
      { id: "message", label: "Message & Buttons", icon: MessageSquare, color: "#0d9488", compType: "TextBody", tag: "CTA", hint: "Text body with reply / URL buttons" },
      { id: "question", label: "Ask Question", icon: HelpCircle, color: "#2563eb", compType: "TextInput", tag: "INPUT", hint: "Capture text, email or phone" },
      { id: "send_template", label: "Send Template", icon: FileText, color: "#0f766e", compType: "TextBody", preset: "template", tag: "TPL", hint: "Pre-approved WhatsApp template message" },
      { id: "interactive_list", label: "Send Interactive List", icon: ListChecks, color: "#16a34a", compType: "Dropdown", tag: "LIST", hint: "Interactive single-select list picker" },
      { id: "location", label: "Location Request", icon: MapPin, color: "#059669", compType: "TextInput", preset: "location", tag: "GEO", hint: "Capture GPS coordinates or address" },
      { id: "catalog", label: "View Catalog (MPM)", icon: ShoppingBag, color: "#16a34a", compType: "TextBody", preset: "catalog", tag: "MPM", hint: "Multi-product message from Meta catalog" },
      { id: "product", label: "View Product (SPM)", icon: ShoppingCart, color: "#15803d", compType: "TextBody", preset: "product", tag: "SPM", hint: "Single product card with cart webhook" },
      { id: "carousel", label: "Session Carousel", icon: LayoutGrid, color: "#0284c7", compType: "TextBody", preset: "carousel", tag: "2-10", hint: "Scrollable media cards with CTAs" },
      { id: "document", label: "Ask Document", icon: FileUp, color: "#0d9488", compType: "TextInput", preset: "document", tag: "MEDIA", hint: "Request PDF / image / ID proof" },
      { id: "intervention", label: "Request Intervention", icon: Headset, color: "#0891b2", compType: "TextCaption", preset: "handoff", tag: "AGENT", hint: "Hand off conversation to live team inbox", createsNode: true },
      { id: "webview", label: "Web View Link", icon: Globe, color: "#0369a1", compType: "TextCaption", preset: "webview", tag: "URL", hint: "Open external web page inside WhatsApp" },
      { id: "api_request", label: "API / Webhook", icon: Webhook, color: "#4f46e5", compType: "TextCaption", preset: "api", tag: "HTTP", hint: "Call external HTTP API or CRM webhook", createsNode: true },
    ],
  },
  {
    title: "AI-AGENT",
    items: [
      { id: "ai_reply", label: "AI Reply Step", icon: Bot, color: "#16a34a", compType: "TextCaption", preset: "ai", tag: "AI", hint: "Route query to WhatsApp AI Assistant", createsNode: true },
    ],
  },
];

const TRIGGER_EVENTS = [
  "When an attribute changes",
  "Incoming WhatsApp keyword",
  "Add product to cart (Catalog)",
  "Template delivery / read DLR",
  "Flow form submitted",
];

const NODE_WIDTH = 266;
const H_GAP = 84;
const V_GAP = 278;

const buildDefaultPositions = (screens) => {
  const positions = {};
  (screens || []).forEach((screen, idx) => {
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    positions[screen.id] = {
      x: 42 + col * (NODE_WIDTH + H_GAP),
      y: 44 + row * V_GAP,
    };
  });
  return positions;
};

const getNodeHeaderMeta = (screen) => {
  const children = screen?.layout?.children || [];
  const kind = screen?.meta?.kind || "";
  if (kind === "trigger" || children.some((c) => c.meta?.preset === "trigger")) {
    return { label: "WHEN · Trigger", tone: "trigger", icon: Zap };
  }
  if (kind === "handoff" || children.some((c) => c.meta?.preset === "handoff")) {
    return { label: "Intervention", tone: "handoff", icon: Headset };
  }
  if (kind === "api" || children.some((c) => c.meta?.preset === "api")) {
    return { label: "API Request", tone: "api", icon: Webhook };
  }
  if (kind === "ai" || children.some((c) => c.meta?.preset === "ai")) {
    return { label: "AI-Agent", tone: "ai", icon: Bot };
  }
  if (kind === "branch" || children.some((c) => c.meta?.preset === "branch")) {
    return { label: "If / Else", tone: "branch", icon: GitBranch };
  }
  if (kind === "wait_date" || children.some((c) => c.meta?.preset === "wait_date")) {
    return { label: "Wait Until Date", tone: "timer", icon: Clock };
  }
  if (screen?.terminal) return { label: "Complete / End", tone: "end", icon: Check };
  if (children.some((c) => c.type === "TextInput" || c.type === "TextArea")) {
    return { label: "Ask Question", tone: "ask", icon: HelpCircle };
  }
  return { label: "Message", tone: "msg", icon: MessageSquare };
};

const createComponentFromPalette = (item, existingCount) => {
  const fieldKey = `${item.id}_${existingCount + 1}`;
  if (item.preset === "trigger") {
    return { type: "TextCaption", text: "Trigger: When an attribute changes", meta: { preset: "trigger", event: TRIGGER_EVENTS[0], attribute: "booking_date" } };
  }
  if (item.preset === "wait_date") {
    return { type: "DatePicker", name: fieldKey, label: "Wait until date attribute", required: true, meta: { preset: "wait_date" } };
  }
  if (item.preset === "set_attr") {
    return { type: "TextInput", name: fieldKey, label: "Attribute name (e.g. business_name)", "helper-text": "Stores user reply or fixed value", required: false, meta: { preset: "set_attr" } };
  }
  if (item.preset === "template") {
    return { type: "TextBody", text: "Approved WhatsApp Template · Configure variables & header.", meta: { preset: "template" } };
  }
  if (item.preset === "location") {
    return { type: "TextInput", name: fieldKey, label: "Share location or address", "helper-text": "Incoming GPS coordinates via webhook", required: true, meta: { preset: "location" } };
  }
  if (item.preset === "catalog") {
    return { type: "TextBody", text: "Multi-Product Catalog (MPM) · Connected Meta catalog_id items.", meta: { preset: "catalog" } };
  }
  if (item.preset === "product") {
    return { type: "TextBody", text: "Single Product Message (SPM) · Cart events captured via webhook.", meta: { preset: "product" } };
  }
  if (item.preset === "carousel") {
    return { type: "TextBody", text: "Session Carousel (2–10 scrollable cards) · Media header + CTA buttons.", meta: { preset: "carousel" } };
  }
  if (item.preset === "handoff") {
    return { type: "TextCaption", text: "Request Intervention · Transfers chat to a live Team Inbox agent.", meta: { preset: "handoff" } };
  }
  if (item.preset === "document") {
    return { type: "TextInput", name: fieldKey, label: "Upload or paste document link", "helper-text": "PDF, JPG or PNG document request", required: true, meta: { preset: "document" } };
  }
  if (item.preset === "webview") {
    return { type: "TextCaption", text: "Web View CTA · Opens https://beyondsend.in inside WhatsApp.", meta: { preset: "webview" } };
  }
  if (item.preset === "api") {
    return { type: "TextCaption", text: "POST https://api.example.com/webhook · External HTTP request.", meta: { preset: "api" } };
  }
  if (item.preset === "ai") {
    return { type: "TextCaption", text: "AI-Agent step · Sends query to WhatsApp AI & Auto-Reply.", meta: { preset: "ai" } };
  }
  if (item.compType === "TextBody") {
    return { type: "TextBody", text: "Welcome! How can we help you today?" };
  }
  if (item.compType === "TextInput") {
    return { type: "TextInput", name: fieldKey, label: "Your answer", "input-type": "text", required: true };
  }
  if (item.compType === "Dropdown") {
    return {
      type: "Dropdown",
      name: fieldKey,
      label: "Select from list",
      required: true,
      "data-source": [
        { id: "opt_1", title: "Sales & Pricing" },
        { id: "opt_2", title: "Technical Support" },
      ],
    };
  }
  return {
    type: "RadioButtonsGroup",
    name: fieldKey,
    label: item.preset === "branch" ? "Condition (Yes / No)" : "Choose an option",
    required: true,
    "data-source":
      item.preset === "branch"
        ? [
            { id: "yes", title: "Yes · Match" },
            { id: "no", title: "No · Fallback" },
          ]
        : [
            { id: "opt_1", title: "Business Inquiry" },
            { id: "opt_2", title: "Support Request" },
          ],
    meta: item.preset === "branch" ? { preset: "branch" } : undefined,
  };
};

export default function WhatsappFlowCanvas({
  flow,
  selectedScreenId,
  onSelectScreen,
  onUpdateFlowName,
  onToggleActive,
  onOpenSettings,
  onSave,
  onAddComponentToScreen,
  onAddScreen,
  onAddNodeFromDrop,
  onDuplicateScreen,
  onDeleteScreen,
  onConnectScreens,
  onDisconnectScreens,
  onUpdateComponent,
  onBackToList,
  onTogglePhonePreview,
  showPhonePreview = false,
  isFullscreen = false,
  onToggleFullscreen,
  saving = false,
}) {
  const screens = flow?.screens || [];
  const [paletteOpen, setPaletteOpen] = useState(true);
  const [paletteSearch, setPaletteSearch] = useState("");
  const [zoom, setZoom] = useState(0.92);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(flow?.name || "");
  const [positions, setPositions] = useState(() => buildDefaultPositions(screens));
  const [dropActive, setDropActive] = useState(false);
  const [hoverTargetNodeId, setHoverTargetNodeId] = useState(null);
  const [connecting, setConnecting] = useState(null); // { sourceId, x1, y1, curX, curY }
  const [internalFullscreen, setInternalFullscreen] = useState(false);
  const dragRef = useRef(null);
  const panRef = useRef(null);
  const canvasWrapRef = useRef(null);
  const positionsLoadedForRef = useRef(null);

  const activeFullscreen = onToggleFullscreen ? isFullscreen : internalFullscreen;
  const toggleFullscreen = useCallback(() => {
    if (onToggleFullscreen) {
      onToggleFullscreen();
    } else {
      setInternalFullscreen((v) => !v);
    }
  }, [onToggleFullscreen]);

  // Escape exits fullscreen cleanly without unmounting or losing state
  useEffect(() => {
    if (!activeFullscreen) return undefined;
    document.documentElement.classList.add("bs-flow-fullscreen");
    document.body.classList.add("bs-flow-fullscreen");
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        if (onToggleFullscreen) onToggleFullscreen(false);
        else setInternalFullscreen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.documentElement.classList.remove("bs-flow-fullscreen");
      document.body.classList.remove("bs-flow-fullscreen");
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [activeFullscreen, onToggleFullscreen]);

  useEffect(() => {
    setNameDraft(flow?.name || "");
  }, [flow?._id, flow?.name]);

  // Keep user-dragged positions stable; assign smart defaults for newly added nodes
  useEffect(() => {
    setPositions((prev) => {
      const isNewFlow = positionsLoadedForRef.current !== flow?._id;
      positionsLoadedForRef.current = flow?._id;
      const defaults = buildDefaultPositions(screens);
      if (isNewFlow) return defaults;
      const next = {};
      screens.forEach((scr) => {
        next[scr.id] = prev[scr.id] || defaults[scr.id];
      });
      return next;
    });
  }, [flow?._id, screens]);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 991px)");
    const apply = () => setPaletteOpen(!mq.matches);
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  const edges = useMemo(() => {
    const list = [];
    const seen = new Set();
    const pushEdge = (sourceId, targetId) => {
      if (!sourceId || !targetId || sourceId === targetId) return;
      if (!positions[sourceId] || !positions[targetId]) return;
      const key = `${sourceId}->${targetId}`;
      if (seen.has(key)) return;
      seen.add(key);
      const srcPos = positions[sourceId];
      const tgtPos = positions[targetId];
      list.push({
        id: key,
        sourceId,
        targetId,
        x1: srcPos.x + NODE_WIDTH,
        y1: srcPos.y + 92,
        x2: tgtPos.x,
        y2: tgtPos.y + 52,
      });
    };

    screens.forEach((src) => {
      (src.layout?.children || []).forEach((comp) => {
        const nextName = comp?.["on-click-action"]?.next?.name;
        if (nextName) pushEdge(src.id, nextName);
      });
      const routingTargets = flow?.routingModel?.[src.id] || flow?.flowJson?.routing_model?.[src.id];
      if (Array.isArray(routingTargets)) {
        routingTargets.forEach((t) => pushEdge(src.id, t));
      }
    });
    return list;
  }, [screens, positions, flow?.routingModel, flow?.flowJson]);

  const canvasSize = useMemo(() => {
    let maxX = 980;
    let maxY = 580;
    screens.forEach((scr) => {
      const p = positions[scr.id];
      if (!p) return;
      maxX = Math.max(maxX, p.x + NODE_WIDTH + 140);
      maxY = Math.max(maxY, p.y + 360);
    });
    return { width: maxX, height: maxY };
  }, [screens, positions]);

  const filteredGroups = useMemo(() => {
    const q = paletteSearch.trim().toLowerCase();
    if (!q) return PALETTE_GROUPS;
    return PALETTE_GROUPS.map((g) => ({
      ...g,
      items: g.items.filter(
        (it) =>
          it.label.toLowerCase().includes(q) ||
          it.tag?.toLowerCase().includes(q) ||
          it.hint?.toLowerCase().includes(q)
      ),
    })).filter((g) => g.items.length > 0);
  }, [paletteSearch]);

  const toStageCoords = useCallback(
    (clientX, clientY) => {
      const rect = canvasWrapRef.current?.getBoundingClientRect();
      if (!rect) return { x: 40, y: 40 };
      const scrollLeft = canvasWrapRef.current?.scrollLeft || 0;
      const scrollTop = canvasWrapRef.current?.scrollTop || 0;
      return {
        x: Math.round((clientX - rect.left + scrollLeft - pan.x) / zoom),
        y: Math.round((clientY - rect.top + scrollTop - pan.y) / zoom),
      };
    },
    [zoom, pan]
  );

  const handleAutoArrange = useCallback(() => {
    setPositions(buildDefaultPositions(screens));
    setPan({ x: 0, y: 0 });
    setZoom(0.9);
  }, [screens]);

  const handleFitView = useCallback(() => {
    const rect = canvasWrapRef.current?.getBoundingClientRect();
    if (!rect || !screens.length) return;
    const scaleX = (rect.width - 60) / canvasSize.width;
    const scaleY = (rect.height - 60) / canvasSize.height;
    const nextZoom = Math.min(1.05, Math.max(0.5, +Math.min(scaleX, scaleY).toFixed(2)));
    setZoom(nextZoom);
    setPan({ x: 0, y: 0 });
  }, [screens.length, canvasSize]);

  // Dragging an existing node card
  const handleNodePointerDown = (e, screenId) => {
    if (e.target.closest("button, input, select, textarea, .flow-port-handle")) return;
    e.stopPropagation();
    const pos = positions[screenId] || { x: 24, y: 24 };
    dragRef.current = {
      screenId,
      startX: e.clientX,
      startY: e.clientY,
      originX: pos.x,
      originY: pos.y,
    };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  // Starting a live edge connection from a green source handle
  const handleStartConnect = (e, sourceId) => {
    e.stopPropagation();
    const srcPos = positions[sourceId];
    if (!srcPos) return;
    const x1 = srcPos.x + NODE_WIDTH;
    const y1 = srcPos.y + 92;
    setConnecting({ sourceId, x1, y1, curX: x1, curY: y1 });
    canvasWrapRef.current?.setPointerCapture?.(e.pointerId);
  };

  // Panning the canvas when dragging the dotted background
  const handleViewportPointerDown = (e) => {
    if (e.target.closest(".flow-node-card, .flow-zoom-controls, .flow-minimap, .flow-edge-delete-btn")) return;
    panRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      originX: pan.x,
      originY: pan.y,
    };
  };

  const handleViewportPointerMove = (e) => {
    if (connecting) {
      const pt = toStageCoords(e.clientX, e.clientY);
      setConnecting((prev) => (prev ? { ...prev, curX: pt.x, curY: pt.y } : null));
      return;
    }
    const drag = dragRef.current;
    if (drag) {
      const dx = (e.clientX - drag.startX) / zoom;
      const dy = (e.clientY - drag.startY) / zoom;
      setPositions((prev) => ({
        ...prev,
        [drag.screenId]: {
          x: Math.max(12, Math.round(drag.originX + dx)),
          y: Math.max(12, Math.round(drag.originY + dy)),
        },
      }));
      return;
    }
    const p = panRef.current;
    if (p) {
      setPan({
        x: Math.round(p.originX + (e.clientX - p.startX)),
        y: Math.round(p.originY + (e.clientY - p.startY)),
      });
    }
  };

  const handleViewportPointerUp = () => {
    if (connecting && hoverTargetNodeId && hoverTargetNodeId !== connecting.sourceId) {
      onConnectScreens?.(connecting.sourceId, hoverTargetNodeId);
    }
    setConnecting(null);
    setHoverTargetNodeId(null);
    dragRef.current = null;
    panRef.current = null;
  };

  // HTML5 Drag & Drop FROM left palette onto canvas OR onto a node
  const handlePaletteDragStart = (e, item) => {
    e.dataTransfer.setData("application/x-beyondsend-block", JSON.stringify({ id: item.id }));
    e.dataTransfer.effectAllowed = "copy";
  };

  const findPaletteItem = (blockId) => {
    for (const g of PALETTE_GROUPS) {
      const found = g.items.find((it) => it.id === blockId);
      if (found) return found;
    }
    return null;
  };

  const handleCanvasDrop = (e) => {
    e.preventDefault();
    setDropActive(false);
    const raw = e.dataTransfer.getData("application/x-beyondsend-block");
    if (!raw) return;
    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return;
    }
    const item = findPaletteItem(parsed?.id);
    if (!item) return;

    const pt = toStageCoords(e.clientX, e.clientY);
    const component = createComponentFromPalette(item, screens.length + 1);
    const newScreenId = `${item.id.toUpperCase()}_${Date.now().toString(36).slice(-4).toUpperCase()}`;

    if (onAddNodeFromDrop) {
      const createdId = onAddNodeFromDrop({
        id: newScreenId,
        title: item.label,
        kind: item.preset || item.id,
        component,
        sourceId: selectedScreenId || null,
      });
      if (createdId) {
        setPositions((prev) => ({
          ...prev,
          [createdId]: { x: Math.max(20, pt.x - Math.round(NODE_WIDTH / 2)), y: Math.max(20, pt.y - 40) },
        }));
      }
    } else if (selectedScreenId || screens[0]?.id) {
      onAddComponentToScreen?.(selectedScreenId || screens[0].id, component);
    }
  };

  const handleNodeDrop = (e, screenId) => {
    e.preventDefault();
    e.stopPropagation();
    setDropActive(false);
    setHoverTargetNodeId(null);
    const raw = e.dataTransfer.getData("application/x-beyondsend-block");
    if (!raw) return;
    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return;
    }
    const item = findPaletteItem(parsed?.id);
    if (!item) return;
    const target = screens.find((s) => s.id === screenId);
    const count = target?.layout?.children?.length || 0;
    onSelectScreen?.(screenId);
    onAddComponentToScreen?.(screenId, createComponentFromPalette(item, count));
  };

  const handlePaletteClick = (item) => {
    if (item.createsNode && onAddNodeFromDrop) {
      const newScreenId = `${item.id.toUpperCase()}_${Date.now().toString(36).slice(-4).toUpperCase()}`;
      const basePos = positions[selectedScreenId || screens[screens.length - 1]?.id] || { x: 42, y: 44 };
      const createdId = onAddNodeFromDrop({
        id: newScreenId,
        title: item.label,
        kind: item.preset || item.id,
        component: createComponentFromPalette(item, 0),
        sourceId: selectedScreenId || null,
      });
      if (createdId) {
        setPositions((prev) => ({
          ...prev,
          [createdId]: { x: basePos.x + NODE_WIDTH + H_GAP, y: basePos.y },
        }));
      }
    } else {
      const targetId = selectedScreenId || screens[0]?.id;
      if (!targetId) return;
      const target = screens.find((s) => s.id === targetId);
      const count = target?.layout?.children?.length || 0;
      onAddComponentToScreen?.(targetId, createComponentFromPalette(item, count));
    }
    if (window.matchMedia("(max-width: 991px)").matches) {
      setPaletteOpen(false);
    }
  };

  const commitName = () => {
    setEditingName(false);
    const trimmed = nameDraft.trim();
    if (trimmed && trimmed !== flow?.name) {
      onUpdateFlowName?.(trimmed);
    } else {
      setNameDraft(flow?.name || "");
    }
  };

  const isPublished = flow?.status === "PUBLISHED" && Boolean(flow?.providerFlowId);
  const minimapScale = 0.14;

  return (
    <div className={`flow-studio ${activeFullscreen ? "is-fullscreen" : ""} ${activeFullscreen && showPhonePreview ? "has-phone-preview" : ""}`}>
      {/* ── Top Studio Toolbar ── */}
      <div className="flow-studio-topbar">
        <div className="flow-studio-topbar-left">
          {!activeFullscreen && onBackToList && (
            <button type="button" className="flow-icon-btn" onClick={onBackToList} title="Toggle flow list" aria-label="Toggle flow list">
              <ArrowLeft size={16} />
            </button>
          )}
          <button
            type="button"
            className="flow-icon-btn"
            onClick={() => setPaletteOpen((o) => !o)}
            title={paletteOpen ? "Hide blocks" : "Show blocks"}
            aria-label="Toggle block palette"
          >
            {paletteOpen ? <PanelLeftClose size={16} /> : <PanelLeftOpen size={16} />}
          </button>

          {editingName ? (
            <input
              type="text"
              className="flow-name-input"
              value={nameDraft}
              onChange={(e) => setNameDraft(e.target.value)}
              onBlur={commitName}
              onKeyDown={(e) => {
                if (e.key === "Enter") commitName();
                if (e.key === "Escape") {
                  setNameDraft(flow?.name || "");
                  setEditingName(false);
                }
              }}
              autoFocus
            />
          ) : (
            <button type="button" className="flow-name-btn" onClick={() => setEditingName(true)} title="Rename flow">
              <span>{flow?.name || "Untitled Flow"}</span>
              <Pencil size={13} className="flow-name-edit-icon" />
            </button>
          )}

          <span className="flow-api-badge tw:hidden! tw:min-[768px]:inline-flex!">
            Meta Flows · v7.1
          </span>
        </div>

        {/* Center Active / Inactive status switch */}
        <button
          type="button"
          className="flow-status-switch"
          onClick={() => onToggleActive?.(flow)}
          title={isPublished ? "Flow is linked and active" : "Click to link a published WhatsApp Flow ID"}
        >
          <span className={isPublished ? "is-on" : ""}>Active</span>
          <span className={`flow-switch-track ${isPublished ? "is-on" : ""}`} aria-hidden="true">
            <span className="flow-switch-thumb" />
          </span>
          <span className={!isPublished ? "is-on" : ""}>Inactive</span>
        </button>

        {/* Right Actions */}
        <div className="flow-studio-topbar-right">
          {activeFullscreen && onTogglePhonePreview && (
            <button
              type="button"
              className={`flow-pill-outline ${showPhonePreview ? "is-active" : ""}`}
              onClick={onTogglePhonePreview}
              title="Toggle phone simulator"
            >
              <Smartphone size={14} />
              <span className="tw:hidden! tw:min-[640px]:inline!">{showPhonePreview ? "Hide Phone" : "Phone"}</span>
            </button>
          )}
          {activeFullscreen && onOpenSettings && (
            <button
              type="button"
              className="flow-pill-outline"
              onClick={() => {
                if (onToggleFullscreen) onToggleFullscreen(false);
                else setInternalFullscreen(false);
                onOpenSettings();
              }}
            >
              <Settings2 size={14} />
              <span className="tw:hidden! tw:min-[640px]:inline!">Settings</span>
            </button>
          )}
          <button
            type="button"
            className={activeFullscreen ? "flow-pill-exit" : "flow-pill-outline"}
            onClick={toggleFullscreen}
            title={activeFullscreen ? "Exit fullscreen (Esc)" : "Open fullscreen studio"}
          >
            {activeFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
            <span className="tw:hidden! tw:min-[640px]:inline!">{activeFullscreen ? "Exit" : "Fullscreen"}</span>
          </button>
          <button type="button" className="flow-pill-save" onClick={onSave} disabled={saving}>
            <Save size={14} />
            <span>{saving ? "Saving…" : "Save"}</span>
          </button>
        </div>
      </div>

      {/* ── Canvas Workspace ── */}
      <div className="flow-studio-body">
        {/* Left Floating Draggable Block Palette */}
        {paletteOpen && (
          <aside className="flow-palette" aria-label="Flow blocks palette">
            <div className="flow-palette-top">
              <div className="flow-palette-title">Blocks</div>
              <div className="flow-palette-hint">Drag onto canvas or click to add</div>
              <input
                type="search"
                className="flow-palette-search"
                placeholder="Search blocks…"
                value={paletteSearch}
                onChange={(e) => setPaletteSearch(e.target.value)}
              />
            </div>

            <div className="flow-palette-scroll">
              {filteredGroups.map((group) => (
                <div key={group.title} className="flow-palette-group">
                  <div className="flow-palette-heading">{group.title}</div>
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        draggable
                        onDragStart={(e) => handlePaletteDragStart(e, item)}
                        className="flow-palette-item"
                        onClick={() => handlePaletteClick(item)}
                        title={item.hint}
                      >
                        <span className="flow-palette-icon" style={{ color: item.color }}>
                          <Icon size={14} />
                        </span>
                        <span className="flow-palette-label">{item.label}</span>
                        {item.tag && <span className="flow-palette-tag">{item.tag}</span>}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>

            <button type="button" className="flow-palette-add-screen" onClick={onAddScreen}>
              <Plus size={14} />
              <span>Add Blank Screen</span>
            </button>
          </aside>
        )}

        {/* Right Dotted Infinite Canvas */}
        <div
          ref={canvasWrapRef}
          className={`flow-canvas-viewport ${dropActive ? "is-drop-active" : ""} ${connecting ? "is-connecting" : ""}`}
          onPointerDown={handleViewportPointerDown}
          onPointerMove={handleViewportPointerMove}
          onPointerUp={handleViewportPointerUp}
          onPointerLeave={handleViewportPointerUp}
          onDragOver={(e) => {
            e.preventDefault();
            e.dataTransfer.dropEffect = "copy";
            if (!dropActive) setDropActive(true);
          }}
          onDragLeave={() => setDropActive(false)}
          onDrop={handleCanvasDrop}
        >
          {/* Floating Zoom, Fit & Auto-Arrange Controls */}
          <div className="flow-zoom-controls" aria-label="Canvas controls">
            <button type="button" onClick={() => setZoom((z) => Math.min(1.45, +(z + 0.1).toFixed(2)))} title="Zoom in" aria-label="Zoom in">
              <Plus size={15} />
            </button>
            <button type="button" onClick={() => setZoom((z) => Math.max(0.5, +(z - 0.1).toFixed(2)))} title="Zoom out" aria-label="Zoom out">
              <Minus size={15} />
            </button>
            <button type="button" onClick={handleFitView} title="Fit view" aria-label="Fit view">
              <Maximize2 size={13} />
            </button>
            <button type="button" onClick={handleAutoArrange} title="Auto-arrange nodes" aria-label="Auto-arrange nodes">
              <ArrowUpDown size={14} />
            </button>
            <span className="flow-zoom-label">{Math.round(zoom * 100)}%</span>
          </div>

          {connecting && (
            <div className="flow-connect-banner">
              Drop on another node&apos;s left port to connect · Release on empty canvas to cancel
            </div>
          )}

          <div
            className="flow-canvas-stage"
            style={{
              width: `${canvasSize.width}px`,
              height: `${canvasSize.height}px`,
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
              transformOrigin: "top left",
            }}
          >
            {/* Interactive Curved SVG Edges */}
            <svg className="flow-edges-svg" width={canvasSize.width} height={canvasSize.height}>
              {edges.map((edge) => {
                const dx = Math.max(60, Math.abs(edge.x2 - edge.x1) * 0.5);
                const d = `M ${edge.x1} ${edge.y1} C ${edge.x1 + dx} ${edge.y1}, ${edge.x2 - dx} ${edge.y2}, ${edge.x2} ${edge.y2}`;
                const midX = (edge.x1 + edge.x2) / 2;
                const midY = (edge.y1 + edge.y2) / 2;
                return (
                  <g key={edge.id} className="flow-edge-group">
                    <path d={d} className="flow-edge-path" />
                    <circle cx={edge.x1} cy={edge.y1} r="4.5" className="flow-edge-dot-start" />
                    <circle cx={edge.x2} cy={edge.y2} r="4.5" className="flow-edge-dot-end" />
                    {onDisconnectScreens && (
                      <g
                        className="flow-edge-delete-btn"
                        transform={`translate(${midX}, ${midY})`}
                        onClick={(e) => {
                          e.stopPropagation();
                          onDisconnectScreens(edge.sourceId, edge.targetId);
                        }}
                      >
                        <circle r="9" className="flow-edge-del-bg" />
                        <path d="M-3 -3 L3 3 M3 -3 L-3 3" className="flow-edge-del-x" />
                      </g>
                    )}
                  </g>
                );
              })}

              {/* Live preview edge while dragging a green handle */}
              {connecting && (
                <path
                  d={`M ${connecting.x1} ${connecting.y1} C ${connecting.x1 + 70} ${connecting.y1}, ${connecting.curX - 70} ${connecting.curY}, ${connecting.curX} ${connecting.curY}`}
                  className="flow-edge-path is-preview"
                />
              )}
            </svg>

            {/* Draggable Flow Nodes */}
            {screens.map((screen, idx) => {
              const pos = positions[screen.id] || { x: 42 + idx * 320, y: 44 };
              const isSelected = screen.id === selectedScreenId;
              const isTargetHover = hoverTargetNodeId === screen.id;
              const meta = getNodeHeaderMeta(screen);
              const KindIcon = meta.icon;
              const children = screen.layout?.children || [];

              return (
                <article
                  key={screen.id}
                  className={`flow-node-card ${isSelected ? "is-selected" : ""} ${isTargetHover ? "is-drop-target" : ""}`}
                  style={{ left: `${pos.x}px`, top: `${pos.y}px`, width: `${NODE_WIDTH}px` }}
                  onPointerDown={(e) => handleNodePointerDown(e, screen.id)}
                  onPointerEnter={() => {
                    if (connecting && connecting.sourceId !== screen.id) setHoverTargetNodeId(screen.id);
                  }}
                  onPointerLeave={() => {
                    if (hoverTargetNodeId === screen.id) setHoverTargetNodeId(null);
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setHoverTargetNodeId(screen.id);
                  }}
                  onDragLeave={() => {
                    if (hoverTargetNodeId === screen.id) setHoverTargetNodeId(null);
                  }}
                  onDrop={(e) => handleNodeDrop(e, screen.id)}
                  onClick={() => onSelectScreen?.(screen.id)}
                >
                  {/* Target (Incoming) Port Handle */}
                  <span
                    className={`flow-port-handle is-target ${connecting && connecting.sourceId !== screen.id ? "is-ready" : ""}`}
                    title="Incoming connection port"
                    onPointerUp={(e) => {
                      if (connecting && connecting.sourceId !== screen.id) {
                        e.stopPropagation();
                        onConnectScreens?.(connecting.sourceId, screen.id);
                        setConnecting(null);
                        setHoverTargetNodeId(null);
                      }
                    }}
                  />

                  <header className={`flow-node-header is-${meta.tone}`}>
                    <span className="flow-node-kind">
                      <KindIcon size={13} />
                      <span>{meta.label}</span>
                    </span>
                    <div className="flow-node-header-actions">
                      <span className="flow-node-step">#{idx + 1}</span>
                      {onDuplicateScreen && (
                        <button
                          type="button"
                          className="flow-node-act"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDuplicateScreen(screen.id);
                          }}
                          title="Duplicate node"
                          aria-label={`Duplicate ${screen.title || screen.id}`}
                        >
                          <Copy size={11} />
                        </button>
                      )}
                      {screens.length > 1 && (
                        <button
                          type="button"
                          className="flow-node-del"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteScreen?.(screen.id);
                          }}
                          title="Delete node"
                          aria-label={`Delete ${screen.title || screen.id}`}
                        >
                          <Trash2 size={12} />
                        </button>
                      )}
                    </div>
                  </header>

                  <div className="flow-node-body">
                    <div className="flow-node-title">{screen.title || screen.id}</div>
                    <div className="flow-node-id">{screen.id}</div>

                    {children.slice(0, 5).map((comp, cIdx) => {
                      if (comp.meta?.preset === "trigger") {
                        return (
                          <div key={cIdx} className="flow-node-field">
                            <div className="flow-node-field-label">Event</div>
                            <select
                              className="flow-node-select"
                              value={comp.meta?.event || TRIGGER_EVENTS[0]}
                              onChange={(e) =>
                                onUpdateComponent?.(screen.id, cIdx, {
                                  ...comp,
                                  text: `Trigger: ${e.target.value}`,
                                  meta: { ...comp.meta, event: e.target.value },
                                })
                              }
                            >
                              {TRIGGER_EVENTS.map((evt) => (
                                <option key={evt} value={evt}>
                                  {evt}
                                </option>
                              ))}
                            </select>
                            <div className="flow-node-field-label tw:mt-1.5!">Attribute Name</div>
                            <input
                              type="text"
                              className="flow-node-inline-input"
                              placeholder="e.g. booking_date"
                              value={comp.meta?.attribute || ""}
                              onChange={(e) =>
                                onUpdateComponent?.(screen.id, cIdx, {
                                  ...comp,
                                  meta: { ...comp.meta, attribute: e.target.value },
                                })
                              }
                            />
                          </div>
                        );
                      }
                      if (comp.type === "RadioButtonsGroup" || comp.type === "Dropdown") {
                        return (
                          <div key={cIdx} className="flow-node-field">
                            <div className="flow-node-field-label">
                              {comp.label || comp.type}
                              {comp.required && <span className="flow-req">*</span>}
                            </div>
                            {(comp["data-source"] || []).slice(0, 3).map((opt) => (
                              <div key={opt.id} className="flow-node-option">
                                <span>{opt.title}</span>
                                <span className="flow-port-dot" />
                              </div>
                            ))}
                          </div>
                        );
                      }
                      if (comp.type === "TextInput" || comp.type === "TextArea" || comp.type === "DatePicker") {
                        return (
                          <div key={cIdx} className="flow-node-field is-input">
                            <div className="flow-node-field-label">
                              {comp.label || comp.name}
                              {comp.required && <span className="flow-req">*</span>}
                            </div>
                            <div className="flow-node-input-meta">
                              {comp.type === "DatePicker" ? "Date" : comp["input-type"] || "Text"}
                              {comp.required ? " · Required" : ""}
                            </div>
                          </div>
                        );
                      }
                      if (comp.type === "Footer") {
                        const next = comp["on-click-action"]?.next?.name;
                        return (
                          <div key={cIdx} className="flow-node-footer-btn">
                            <span>{comp.label || "Continue"}</span>
                            <span className="flow-node-footer-next">{next ? `→ ${next}` : "Complete"}</span>
                          </div>
                        );
                      }
                      return (
                        <div key={cIdx} className="flow-node-text">
                          {comp.text || comp.label || comp.type}
                        </div>
                      );
                    })}

                    {children.length > 5 && (
                      <div className="flow-node-more">+{children.length - 5} more component(s)</div>
                    )}

                    <button
                      type="button"
                      className="flow-node-add-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectScreen?.(screen.id);
                        onAddComponentToScreen?.(screen.id, {
                          type: "TextInput",
                          name: `field_${children.length + 1}`,
                          label: "New input field",
                          required: false,
                        });
                      }}
                    >
                      <Plus size={12} />
                      <span>Add field / button</span>
                    </button>
                  </div>

                  {/* Footer with interactive Source Port Handle */}
                  <footer className="flow-node-connect">
                    <Sparkles size={11} />
                    <span>{screen.terminal ? "Submits Flow" : "Drag green dot to connect"}</span>
                    <button
                      type="button"
                      className="flow-port-handle is-source"
                      title="Drag from here to another node to connect"
                      aria-label={`Connect from ${screen.title || screen.id}`}
                      onPointerDown={(e) => handleStartConnect(e, screen.id)}
                    />
                  </footer>
                </article>
              );
            })}
          </div>

          {/* Live Bottom-Right MiniMap */}
          <div className="flow-minimap tw:hidden! tw:min-[768px]:block!" aria-label="Flow minimap">
            <svg
              width={Math.max(120, Math.min(180, canvasSize.width * minimapScale))}
              height={Math.max(76, Math.min(115, canvasSize.height * minimapScale))}
              viewBox={`0 0 ${canvasSize.width} ${canvasSize.height}`}
            >
              {edges.map((e) => (
                <line key={e.id} x1={e.x1} y1={e.y1} x2={e.x2} y2={e.y2} className="flow-minimap-edge" />
              ))}
              {screens.map((s) => {
                const p = positions[s.id];
                if (!p) return null;
                return (
                  <rect
                    key={s.id}
                    x={p.x}
                    y={p.y}
                    width={NODE_WIDTH}
                    height={190}
                    rx={18}
                    className={`flow-minimap-node ${s.id === selectedScreenId ? "is-selected" : ""}`}
                    onClick={() => onSelectScreen?.(s.id)}
                  />
                );
              })}
            </svg>
          </div>

          {/* Clear Empty Canvas Hint */}
          {screens.length === 0 && (
            <div className="flow-canvas-empty">
              <X size={20} />
              <span>Drag a block from the left palette onto this canvas to start your flow.</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
