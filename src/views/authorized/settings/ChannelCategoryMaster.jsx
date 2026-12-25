import { Mail as MailGlyph, MessageCircle as MessageCircleGlyph, MessageSquareText as MessageSquareTextGlyph, Phone as PhoneGlyph, RadioTower as RadioTowerGlyph, Zap as ZapGlyph } from "lucide-react";
import React, { useState, useEffect, useCallback, useMemo } from "react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button, ButtonGroup } from "@/components/ui/button";
import { Table } from "@/components/ui/table";
import { Modal, ModalHeader, ModalBody, ModalFooter } from "@/components/ui/dialog";
import { Form, FormGroup, Label } from "@/components/ui/form";
import { Input, InputGroup } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Row, Col } from "@/components/ui/grid";
import { Spinner, Alert } from "@/components/ui/feedback";
import {
  SlidersHorizontal as FaSlidersH,
  Plus as FaPlus,
  Search as FaSearch,
  RefreshCw as FaSyncAlt,
  SquarePen as FaEdit,
  Trash as FaTrash,
  Check as FaCheck,
  X as FaTimes,
  ToggleRight as FaToggleOn,
  ToggleLeft as FaToggleOff,
  Layers as FaLayerGroup,
  ShieldCheck as FaShieldAlt,
  Coins as FaCoins,
  Info as FaInfoCircle
} from "lucide-react";
import apiClient from "@apiService";
import { useToast, ToastContainer, wpSwal } from "@/utilities/WPToast";
import { PageLoader } from "@/components";

export const CHANNELS = [
  { id: "ALL", label: "All Channels" },
  { id: "SMS", label: "SMS", color: "#0ca678", icon: <MessageSquareTextGlyph size="1em" /> },
  { id: "WHATSAPP", label: "WhatsApp", color: "#25D366", icon: <MessageCircleGlyph size="1em" /> },
  { id: "RCS", label: "RCS", color: "#7950f2", icon: <RadioTowerGlyph size="1em" /> },
  { id: "VOICE", label: "Voice / OBD", color: "#fd7e14", icon: <PhoneGlyph size="1em" /> },
  { id: "EMAIL", label: "Email", color: "#228be6", icon: <MailGlyph size="1em" /> },
];

const emptyCategory = {
  channel: "SMS",
  category: "",
  code: "",
  name: "",
  shortName: "",
  description: "",
  creditKey: "",
  costPerUnit: 1,
  sortOrder: 100,
  isActive: true,
};

const unwrapData = (res) => {
  if (!res) return null;
  if (typeof res === "object") {
    if (res.data !== undefined && res.data !== null) {
      if (typeof res.data === "object" && res.data.data !== undefined) {
        return res.data.data;
      }
      return res.data;
    }
  }
  return res;
};

const ChannelCategoryMaster = () => {
  const { toasts, toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState([]);
  const [selectedChannel, setSelectedChannel] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [channelsList, setChannelsList] = useState(CHANNELS);

  // Dynamically load all active channels from channels table (Channel registry)
  useEffect(() => {
    const fetchChannels = async () => {
      try {
        const res = await apiClient.get("/registry/channels");
        const raw = unwrapData(res);
        const list = Array.isArray(raw) ? raw : (Array.isArray(res?.data) ? res.data : (Array.isArray(res) ? res : []));
        if (Array.isArray(list) && list.length > 0) {
          const dynamicList = [
            { id: "ALL", label: "All Channels" },
            ...list.map((c) => ({
              id: c.code,
              label: c.name || c.code,
              color: c.code === "WHATSAPP" ? "#25D366" : c.code === "SMS" ? "#0ca678" : c.code === "RCS" ? "#7950f2" : c.code === "VOICE" ? "#fd7e14" : c.code === "EMAIL" ? "#228be6" : "#4f46e5",
              icon: c.code === "WHATSAPP" ? <MessageCircleGlyph size="1em" /> : c.code === "SMS" ? <MessageSquareTextGlyph size="1em" /> : c.code === "RCS" ? <RadioTowerGlyph size="1em" /> : c.code === "VOICE" ? <PhoneGlyph size="1em" /> : c.code === "EMAIL" ? <MailGlyph size="1em" /> : <ZapGlyph size="1em" />,
            })),
          ];
          setChannelsList(dynamicList);
        }
      } catch (err) {
        console.warn("Using default channels list", err);
      }
    };
    fetchChannels();
  }, []);

  // Role check: Only ADMIN and DEVOPS
  const currentUser = useMemo(() => {
    try {
      return JSON.parse(sessionStorage.getItem("userData") || localStorage.getItem("userData") || "{}");
    } catch {
      return {};
    }
  }, []);

  const isAdminOrDevops = ["ADMIN", "DEVOPS"].includes((currentUser?.role || "").toUpperCase());

  // Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [form, setForm] = useState(emptyCategory);
  const [actionLoading, setActionLoading] = useState(false);
  const loadCategories = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (selectedChannel && selectedChannel !== "ALL") params.set("channel", selectedChannel);
      if (statusFilter && statusFilter !== "ALL") params.set("isActive", statusFilter === "ACTIVE" ? "true" : "false");
      if (search.trim()) params.set("search", search.trim());

      const res = await apiClient.get(`/channel-categories?${params.toString()}`);
      const list = unwrapData(res) || [];
      setItems(Array.isArray(list) ? list : []);
    } catch (err) {
      toast.error(err?.message || "Failed to load channel categories");
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [selectedChannel, statusFilter, search, toast]);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  // Open create modal
  const openCreateModal = () => {
    setEditingItem(null);
    setForm({
      ...emptyCategory,
      channel: selectedChannel !== "ALL" ? selectedChannel : "SMS",
    });
    setModalOpen(true);
  };

  // Open edit modal
  const openEditModal = (item) => {
    setEditingItem(item);
    setForm({
      channel: item.channel || "SMS",
      category: item.category || "",
      code: item.code || "",
      name: item.name || "",
      shortName: item.shortName || "",
      description: item.description || "",
      creditKey: item.creditKey || "",
      costPerUnit: item.costPerUnit || 1,
      sortOrder: item.sortOrder || 100,
      isActive: item.isActive !== false,
    });
    setModalOpen(true);
  };

  // Auto-generate code & creditKey on channel/category change
  const handleCategoryChange = (val) => {
    const cat = val.toUpperCase().replace(/\s+/g, "_");
    setForm((prev) => {
      const code = `${prev.channel}_${cat}`.toUpperCase();
      const creditKey = `${prev.channel.toLowerCase()}_${cat.toLowerCase()}_credits`;
      return {
        ...prev,
        category: cat,
        code: editingItem ? prev.code : code,
        creditKey: editingItem ? prev.creditKey : creditKey,
      };
    });
  };

  const handleChannelChange = (val) => {
    const ch = val.toUpperCase();
    setForm((prev) => {
      const code = prev.category ? `${ch}_${prev.category}`.toUpperCase() : prev.code;
      const creditKey = prev.category ? `${ch.toLowerCase()}_${prev.category.toLowerCase()}_credits` : prev.creditKey;
      return {
        ...prev,
        channel: ch,
        code: editingItem ? prev.code : code,
        creditKey: editingItem ? prev.creditKey : creditKey,
      };
    });
  };

  // Form submit
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.channel || !form.category || !form.code || !form.name) {
      toast.error("Please fill in Channel, Category, Code, and Name");
      return;
    }

    setActionLoading(true);
    try {
      if (editingItem) {
        await apiClient.put(`/channel-categories/${editingItem._id}`, form);
        toast.success("Channel category updated successfully");
      } else {
        await apiClient.post("/channel-categories", form);
        toast.success("Channel category created successfully");
      }
      setModalOpen(false);
      loadCategories();
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || "Failed to save channel category");
    } finally {
      setActionLoading(false);
    }
  };

  // Toggle active
  const handleToggle = async (item) => {
    try {
      await apiClient.patch(`/channel-categories/${item._id}/toggle`);
      toast.success(`${item.name} is now ${item.isActive ? "Inactive" : "Active"}`);
      loadCategories();
    } catch (err) {
      toast.error(err?.message || "Failed to toggle status");
    }
  };

  // Delete
  const handleDelete = async (item) => {
    const isConfirmed = await wpSwal.confirm(
      "Remove Channel Category?",
      `Are you sure you want to remove <strong>${item.name}</strong> (${item.code})?`
    );
    if (!isConfirmed) return;
    try {
      await apiClient.delete(`/channel-categories/${item._id}`);
      toast.success("Channel category removed successfully");
      loadCategories();
    } catch (err) {
      toast.error(err?.message || "Failed to delete");
    }
  };

  const channelColorMap = {
    SMS: "#0ca678",
    WHATSAPP: "#25D366",
    RCS: "#7950f2",
    VOICE: "#fd7e14",
    EMAIL: "#228be6",
  };

  if (!isAdminOrDevops) {
    return (
      <div className="telecom-module-wrapper tw:p-6!">
        <Alert color="danger" className="tw:flex! tw:items-center! tw:gap-2!">
          <FaShieldAlt size={20} />
          <div>
            <strong>Access Denied:</strong> Channel &amp; Category Master configuration is restricted to System Administrators and DevOps only.
          </div>
        </Alert>
      </div>
    );
  }

  return (
    <div className="channel-category-master-page tw:p-4!">
      <ToastContainer toasts={toasts} />

      {/* ── Page Header ── */}
      <Card className="tw:shadow-sm! border-0 tw:mb-4! bg-gradient-primary text-white">
        <CardHeader className="bg-transparent border-0 tw:flex! tw:flex-wrap! tw:items-center! tw:justify-between! tw:p-4! tw:gap-2!">
          <div className="tw:flex! tw:items-center! tw:gap-4!">
            <div className="tw:rounded-full! tw:flex! tw:items-center! tw:justify-center! bg-white bg-opacity-20 tw:p-2.5!">
              <FaLayerGroup size={22} className="text-white" />
            </div>
            <div>
              <h4 className="tw:mb-0! text-white tw:font-bold!">Channel &amp; Category Master Table</h4>
              <p className="tw:mb-0! text-white-50 small">
                DevOps &amp; Admin master registry for SMS, WhatsApp, RCS, Voice, and Email routing categories
              </p>
            </div>
          </div>
          <div className="tw:flex! tw:items-center! tw:gap-2!">
            <Button
              color="light"
              size="sm"
              className="tw:font-semibold! bg-white bg-opacity-10 text-white border-0"
              onClick={loadCategories}
              disabled={loading}
            >
              <FaSyncAlt size={11} className={loading ? "tw:animate-spin tw:me-1!" : "tw:me-1!"} /> Refresh
            </Button>
            <Button
              color="success"
              size="sm"
              className="tw:font-bold! tw:shadow-sm! tw:px-4!"
              onClick={openCreateModal}
            >
              <FaPlus size={11} className="tw:me-1!" /> Add Category
            </Button>
          </div>
        </CardHeader>
      </Card>

      {/* ── Channel Filter Tabs ── */}
      <div className="tw:flex! tw:flex-wrap! tw:items-center! tw:justify-between! tw:gap-2! tw:mb-4!">
        <ButtonGroup size="sm" className="tw:shadow-sm!">
          {channelsList.map((c) => (
            <Button
              key={c.id}
              color={selectedChannel === c.id ? "primary" : "white"}
              className={`tw:font-semibold! tw:px-4! ${selectedChannel === c.id ? "text-white" : "text-dark border"}`}
              onClick={() => setSelectedChannel(c.id)}
            >
              {c.icon && <span className="tw:me-1.5!">{c.icon}</span>}
              {c.label}
              {c.id !== "ALL" && (
                <span className="badge tw:rounded-full! bg-light text-dark tw:ms-1.5! small border">
                  {items.filter((i) => i.channel === c.id).length}
                </span>
              )}
            </Button>
          ))}
        </ButtonGroup>

        <div className="tw:flex! tw:items-center! tw:gap-2!">
          <Input
            type="select"
            size="sm"
            style={{ width: 140 }}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="ALL">All Status</option>
            <option value="ACTIVE">Active Only</option>
            <option value="INACTIVE">Inactive Only</option>
          </Input>

          <InputGroup size="sm" style={{ width: 220 }}>
            <Input
              placeholder="Search code, name..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search && (
              <Button color="light" onClick={() => setSearch("")}>
                <FaTimes size={10} />
              </Button>
            )}
          </InputGroup>
        </div>
      </div>

      {/* ── Master Table ── */}
      <Card className="tw:shadow-sm! border-0">
        <CardBody className="tw:p-0!">
          {loading ? (
            <div className="tw:py-12! tw:text-center!">
              <Spinner color="primary" />
              <p className="text-muted small tw:mt-2!">Loading master categories...</p>
            </div>
          ) : items.length === 0 ? (
            <div className="tw:py-12! tw:text-center! text-muted">
              <FaInfoCircle size={32} className="text-muted tw:mb-2! tw:opacity-50!" />
              <h6>No channel categories found</h6>
            </div>
          ) : (
            <div className="table-responsive">
              <Table hover className="tw:align-middle! tw:mb-0! small">
                <thead className="table-light text-muted">
                  <tr>
                    <th style={{ width: 50 }}>#</th>
                    <th>Channel</th>
                    <th>Category &amp; Code</th>
                    <th>Short Name</th>
                    <th>Display Name</th>
                    <th>Credit Key</th>
                    <th>Cost/Unit</th>
                    <th>Description</th>
                    <th className="tw:text-center!">Status</th>
                    <th className="tw:text-end!" style={{ width: 130 }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item, idx) => {
                    const chColor = channelColorMap[item.channel] || "#495057";
                    return (
                      <tr key={item._id}>
                        <td className="text-muted">{idx + 1}</td>
                        <td>
                          <Badge
                            style={{
                              backgroundColor: `${chColor}18`,
                              color: chColor,
                              border: `1px solid ${chColor}40`,
                              fontWeight: 700,
                            }}
                            className="tw:px-2! tw:py-1!"
                          >
                            {item.channel}
                          </Badge>
                        </td>
                        <td>
                          <div className="tw:font-bold! text-dark">{item.category}</div>
                          <code className="text-secondary small">{item.code}</code>
                        </td>
                        <td>
                          <span className="badge bg-light text-dark border tw:font-semibold!">
                            {item.shortName || item.category}
                          </span>
                        </td>
                        <td className="tw:font-semibold! text-dark">{item.name}</td>
                        <td>
                          <code className="text-primary small">{item.creditKey}</code>
                        </td>
                        <td>
                          <span className="tw:font-bold! text-success">₹{item.costPerUnit || 1}</span>
                        </td>
                        <td className="text-muted" style={{ maxWidth: 260 }}>
                          <span className="tw:truncate! tw:inline-block!" style={{ maxWidth: 250 }} title={item.description}>
                            {item.description || "—"}
                          </span>
                        </td>
                        <td className="tw:text-center!">
                          <button
                            type="button"
                            className="btn btn-link tw:p-0! border-0 tw:no-underline!"
                            onClick={() => handleToggle(item)}
                            title="Click to toggle status"
                          >
                            {item.isActive ? (
                              <Badge color="success" pill className="tw:px-2!">Active</Badge>
                            ) : (
                              <Badge color="secondary" pill className="tw:px-2!">Inactive</Badge>
                            )}
                          </button>
                        </td>
                        <td className="tw:text-end!">
                          <div className="tw:flex! tw:justify-end! tw:gap-1!">
                            <Button
                              size="sm"
                              color="light"
                              className="tw:py-1! tw:px-2! border"
                              onClick={() => openEditModal(item)}
                              title="Edit Category"
                            >
                              <FaEdit size={12} className="text-primary" />
                            </Button>
                            <Button
                              size="sm"
                              color="light"
                              className="tw:py-1! tw:px-2! border"
                              onClick={() => handleToggle(item)}
                              title={item.isActive ? "Deactivate" : "Activate"}
                            >
                              {item.isActive ? (
                                <FaToggleOn size={14} className="text-success" />
                              ) : (
                                <FaToggleOff size={14} className="text-muted" />
                              )}
                            </Button>
                            <Button
                              size="sm"
                              color="light"
                              className="tw:py-1! tw:px-2! border"
                              onClick={() => handleDelete(item)}
                              title="Delete Category"
                            >
                              <FaTrash size={12} className="text-danger" />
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

      {/* ── Add / Edit Modal ── */}
      <Modal isOpen={modalOpen} toggle={() => setModalOpen(false)} size="lg" centered backdrop="static">
        <Form onSubmit={handleSubmit}>
          <ModalHeader toggle={() => setModalOpen(false)} className="tw:py-2.5! tw:px-4!">
            <span className="tw:font-bold! tw:flex! tw:items-center! tw:gap-2!">
              <FaSlidersH className="text-primary" />
              {editingItem ? `Edit Channel Category: ${editingItem.code}` : "Register New Channel Category"}
            </span>
          </ModalHeader>
          <ModalBody className="tw:p-4!">
            <Row className="grid-space-3">
              <Col md={6}>
                <FormGroup className="tw:mb-2!">
                  <Label className="small tw:font-semibold! tw:mb-1!">Channel *</Label>
                  <Input
                    type="select"
                    size="sm"
                    value={form.channel}
                    onChange={(e) => handleChannelChange(e.target.value)}
                    required
                  >
                    {channelsList
                      .filter((c) => c.id !== "ALL")
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.id} ({c.label})
                        </option>
                      ))}
                  </Input>
                </FormGroup>
              </Col>
              <Col md={6}>
                <FormGroup className="tw:mb-2!">
                  <Label className="small tw:font-semibold! tw:mb-1!">Category Code Identifier *</Label>
                  <Input
                    size="sm"
                    placeholder="e.g. OTP, MARKETING, 30S"
                    value={form.category}
                    onChange={(e) => handleCategoryChange(e.target.value)}
                    required
                  />
                  <small className="text-muted">Uppercase key (e.g. OTP, IMPLICIT, MARKETING)</small>
                </FormGroup>
              </Col>

              <Col md={6}>
                <FormGroup className="tw:mb-2!">
                  <Label className="small tw:font-semibold! tw:mb-1!">Unique Master Code *</Label>
                  <Input
                    size="sm"
                    placeholder="e.g. SMS_OTP, WHATSAPP_MARKETING"
                    value={form.code}
                    onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase().trim() })}
                    required
                  />
                </FormGroup>
              </Col>
              <Col md={6}>
                <FormGroup className="tw:mb-2!">
                  <Label className="small tw:font-semibold! tw:mb-1!">Short Name (Cards &amp; Badges) *</Label>
                  <Input
                    size="sm"
                    placeholder="e.g. SMS OTP, WA Mktg"
                    value={form.shortName}
                    onChange={(e) => setForm({ ...form, shortName: e.target.value })}
                    required
                  />
                </FormGroup>
              </Col>

              <Col md={12}>
                <FormGroup className="tw:mb-2!">
                  <Label className="small tw:font-semibold! tw:mb-1!">Display Name *</Label>
                  <Input
                    size="sm"
                    placeholder="e.g. SMS OTP (24x7 Route)"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    required
                  />
                </FormGroup>
              </Col>

              <Col md={8}>
                <FormGroup className="tw:mb-2!">
                  <Label className="small tw:font-semibold! tw:mb-1!">Credit Wallet Key *</Label>
                  <Input
                    size="sm"
                    placeholder="e.g. sms_otp_credits"
                    value={form.creditKey}
                    onChange={(e) => setForm({ ...form, creditKey: e.target.value.trim() })}
                    required
                  />
                  <small className="text-muted">Mongoose schema field on User / Wallet model</small>
                </FormGroup>
              </Col>
              <Col md={4}>
                <FormGroup className="tw:mb-2!">
                  <Label className="small tw:font-semibold! tw:mb-1!">Cost Per Unit (₹)</Label>
                  <Input
                    type="number"
                    step="0.001"
                    min="0"
                    size="sm"
                    value={form.costPerUnit}
                    onChange={(e) => setForm({ ...form, costPerUnit: Number(e.target.value) || 0 })}
                  />
                </FormGroup>
              </Col>

              <Col md={12}>
                <FormGroup className="tw:mb-2!">
                  <Label className="small tw:font-semibold! tw:mb-1!">Description / Routing Policy</Label>
                  <Input
                    type="textarea"
                    rows={2}
                    size="sm"
                    placeholder="e.g. DLT Service Implicit 24x7 OTP/2FA route under TRAI regulations"
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                  />
                </FormGroup>
              </Col>

              <Col md={6}>
                <FormGroup className="tw:mb-0!">
                  <Label className="small tw:font-semibold! tw:mb-1!">Sort Order</Label>
                  <Input
                    type="number"
                    size="sm"
                    value={form.sortOrder}
                    onChange={(e) => setForm({ ...form, sortOrder: Number(e.target.value) || 100 })}
                  />
                </FormGroup>
              </Col>
              <Col md={6}>
                <FormGroup className="tw:mb-0! tw:pt-4!">
                  <div className="form-check form-switch">
                    <input
                      className="form-check-input"
                      type="checkbox"
                      id="catActiveSwitch"
                      checked={form.isActive}
                      onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                    />
                    <label className="form-check-label tw:font-semibold! small" htmlFor="catActiveSwitch">
                      Category Enabled &amp; Active
                    </label>
                  </div>
                </FormGroup>
              </Col>
            </Row>

            {/* Live Preview Card */}
            <div className="tw:mt-4! tw:p-2.5! tw:rounded-md! bg-light border">
              <div className="small tw:font-bold! tw:uppercase! text-muted tw:mb-1!">Live Card Preview:</div>
              <div className="tw:flex! tw:items-center! tw:justify-between! tw:p-2! tw:rounded-md! bg-white border">
                <div>
                  <Badge color="primary" className="tw:me-2!">{form.channel || "CHANNEL"}</Badge>
                  <strong className="text-dark">{form.name || "Category Name"}</strong>
                  <div className="text-muted small">{form.description || "Routing notes..."}</div>
                </div>
                <div className="tw:text-end!">
                  <span className="badge bg-secondary tw:me-1!">{form.shortName || form.category}</span>
                  <span className="tw:font-bold! text-success">₹{form.costPerUnit || 1}/unit</span>
                </div>
              </div>
            </div>
          </ModalBody>
          <ModalFooter className="tw:py-2! tw:px-4!">
            <Button color="light" size="sm" onClick={() => setModalOpen(false)} disabled={actionLoading}>
              Cancel
            </Button>
            <Button color="primary" size="sm" type="submit" disabled={actionLoading} className="tw:px-4! tw:font-semibold!">
              {actionLoading ? <Spinner size="sm" className="tw:me-1!" /> : <FaCheck className="tw:me-1!" />}
              {editingItem ? "Update Master Category" : "Save Category"}
            </Button>
          </ModalFooter>
        </Form>
      </Modal>
    </div>
  );
};

export default ChannelCategoryMaster;
