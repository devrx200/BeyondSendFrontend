import { useState, useEffect } from "react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table } from "@/components/ui/table";
import { Modal, ModalHeader, ModalBody, ModalFooter } from "@/components/ui/dialog";
import { Form, FormGroup, Label } from "@/components/ui/form";
import { Input, InputGroup, InputGroupText } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Row, Col } from "@/components/ui/grid";
import { Spinner } from "@/components/ui/feedback";
import {
  MessagesSquare as FaComments,
  Plus as FaPlus,
  Search as FaSearch,
  SquarePen as FaEdit,
  Trash as FaTrash,
  Smartphone as FaMobileAlt,
  CircleCheck as FaCheckCircle,
  Server as FaServer
} from "lucide-react";
import apiClient from "@apiService";
import { useToast, ToastContainer, wpSwal } from "../../../utilities/WPToast";
import { isAdminOrDevOps } from "../../../utilities/authRole";
import { PageLoader } from "@/components";
// Status & Provider badge helpers
const renderStatusBadge = (status) => {
  const s = String(status || "APPROVED").toUpperCase();
  if (s === "APPROVED" || s === "ACTIVE") {
    return (
      <span className="badge tw:rounded-full! bg-success text-white tw:font-semibold! tw:px-2.5! tw:py-1! tw:uppercase!">
        APPROVED
      </span>
    );
  }
  if (s === "REJECTED" || s === "FAILED") {
    return (
      <span className="badge tw:rounded-full! bg-danger text-white tw:font-semibold! tw:px-2.5! tw:py-1! tw:uppercase!">
        REJECTED
      </span>
    );
  }
  if (s === "PENDING" || s === "PENDING_APPROVAL" || s === "SUBMITTED" || s === "UNDER_REVIEW") {
    return (
      <span className="badge tw:rounded-full! bg-warning text-dark tw:font-semibold! tw:px-2.5! tw:py-1! tw:uppercase!">
        {s === "PENDING_APPROVAL" ? "PENDING" : s}
      </span>
    );
  }
  if (s === "DRAFT") {
    return (
      <span className="badge tw:rounded-full! bg-secondary text-white tw:font-semibold! tw:px-2.5! tw:py-1! tw:uppercase!">
        DRAFT
      </span>
    );
  }
  return (
    <span className="badge tw:rounded-full! bg-secondary text-white tw:font-semibold! tw:px-2.5! tw:py-1! tw:uppercase!">
      {s}
    </span>
  );
};

const renderProviderBadge = (providerCode, status) => {
  const s = String(status || "").toUpperCase();
  let bgClass = "bg-secondary text-white";
  if (s === "APPROVED") bgClass = "bg-success text-white";
  else if (s === "REJECTED") bgClass = "bg-danger text-white";
  else if (s === "PENDING" || s === "SUBMITTED") bgClass = "bg-warning text-dark";
  else if (providerCode) bgClass = "bg-info text-white";

  return (
    <span
      className={`badge tw:rounded-full! tw:font-mono! tw:px-2! tw:py-1! tw:uppercase! tw:inline-flex! tw:items-center! tw:gap-1! ${bgClass}`}
      style={{ fontSize: "10px" }}
    >
      <FaServer size={8} />
      <span>{providerCode}</span>
      {status ? <span className="tw:font-bold!">({status})</span> : null}
    </span>
  );
};

const RcsTemplates = () => {
  const { toasts, toast } = useToast();

  const [templates, setTemplates] = useState([]);
  const [providers, setProviders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [btnLoading, setBtnLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [filterProvider, setFilterProvider] = useState("ALL");
  const [modal, setModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [previewTemplate, setPreviewTemplate] = useState(null);

  const [form, setForm] = useState({
    name: "",
    senderId: "BeyondSend Official",
    cardType: "STANDALONE_RICH_CARD",
    provider: "JIO_RCS",
    providerTemplateId: "",
    rcsCardTitle: "",
    description: "",
    rcsMediaUrl: "https://images.unsplash.com/photo-1551836022-d5d88e9218df?w=600&auto=format&fit=crop&q=80",
    buttons: [{ type: "URL", label: "Explore Platform", value: "https://beyondsend.in" }]
  });

  const [categories, setCategories] = useState([]);

  const fetchTemplates = async () => {
    try {
      setLoading(true);
      const res = await apiClient.get("/rcs/templates/list");
      const data = res?.data?.data || [];
      const provs = res?.data?.availableProviders || [];
      const cats = res?.data?.availableCategories || [];

      setTemplates(Array.isArray(data) ? data : []);
      if (provs.length > 0) setProviders(provs);
      if (cats.length > 0) setCategories(cats);
    } catch (err) {
      console.error("Fetch RCS templates error:", err);
      toast.error(err?.response?.data?.message || "Failed to load RCS templates");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTemplates();
  }, []);

  const handleOpenModal = (template = null) => {
    if (template) {
      setEditingId(template._id);
      setForm({
        name: template.name || "",
        senderId: template.senderId || "BeyondSend Official",
        cardType: template.cardType || "STANDALONE_RICH_CARD",
        provider: template.provider || "JIO_RCS",
        providerTemplateId: template.providerTemplateId || template.jioTemplateId || "",
        rcsCardTitle: template.standaloneCard?.title || template.rcsCardTitle || "",
        description: template.standaloneCard?.description || template.description || "",
        rcsMediaUrl: template.standaloneCard?.media?.mediaUrl || template.rcsMediaUrl || "",
        buttons: (template.standaloneCard?.suggestions || template.buttons)?.length
          ? (template.standaloneCard?.suggestions || template.buttons)
          : [{ type: "URL", label: "Explore Platform", value: "https://beyondsend.in" }]
      });
    } else {
      setEditingId(null);
      setForm({
        name: "",
        senderId: "BeyondSend Official",
        cardType: "STANDALONE_RICH_CARD",
        provider: providers[0]?.code || "JIO_RCS",
        providerTemplateId: "",
        rcsCardTitle: "",
        description: "",
        rcsMediaUrl: "https://images.unsplash.com/photo-1551836022-d5d88e9218df?w=600&auto=format&fit=crop&q=80",
        buttons: [{ type: "URL", label: "Explore Platform", value: "https://beyondsend.in" }]
      });
    }
    setModal(true);
  };

  const handleAddButton = () => {
    if (form.buttons.length >= 3) {
      toast.warning("RCS allows maximum 3 action chips per card.");
      return;
    }
    setForm({
      ...form,
      buttons: [...form.buttons, { type: "QUICK_REPLY", label: "Reply Yes", value: "YES" }]
    });
  };

  const handleRemoveButton = (idx) => {
    setForm({
      ...form,
      buttons: form.buttons.filter((_, i) => i !== idx)
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.rcsCardTitle.trim() || !form.description.trim()) {
      toast.warning("Please fill in Name, Card Title, and Description.");
      return;
    }

    try {
      setBtnLoading(true);
      const payload = {
        ...form,
        channelCategoryCode: form.channelCategoryCode || (form.category ? `RCS_${form.category}` : "RCS_SERVICE"),
        status: "APPROVED",
        standaloneCard: {
          title: form.rcsCardTitle,
          description: form.description,
          media: {
            mediaUrl: form.rcsMediaUrl,
            height: "MEDIUM_HEIGHT",
          },
          suggestions: form.buttons,
        },
      };
      delete payload.channel;

      if (editingId) {
        const res = await apiClient.put(`/rcs/templates/update/${editingId}`, payload);
        toast.success(res?.data?.message || "RCS template updated successfully");
      } else {
        const res = await apiClient.post("/rcs/templates/create", payload);
        toast.success(res?.data?.message || "RCS template submitted to carrier network");
      }
      setModal(false);
      fetchTemplates();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to save RCS template");
    } finally {
      setBtnLoading(false);
    }
  };

  const handleDelete = async (id, name) => {
    const isConfirmed = await wpSwal.confirm(
      "Delete RCS Template?",
      `Are you sure you want to delete '${name}'?`
    );
    if (!isConfirmed) return;

    try {
      const res = await apiClient.delete(`/rcs/templates/delete/${id}`);
      toast.success(res?.data?.message || "Template removed");
      fetchTemplates();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Delete failed");
    }
  };

  const filtered = templates.filter(
    (t) => {
      const matchSearch =
        (t.name || "").toLowerCase().includes(search.toLowerCase()) ||
        (t.rcsCardTitle || t.standaloneCard?.title || "").toLowerCase().includes(search.toLowerCase()) ||
        (t.provider || "").toLowerCase().includes(search.toLowerCase());
      const matchProv = filterProvider === "ALL" || (t.provider || "ALL") === filterProvider;
      return matchSearch && matchProv;
    }
  );

  return (
    <div className="telecom-module-wrapper">
      <ToastContainer toasts={toasts} onRemove={toast.remove} />

      {/* ── HEADER ── */}
      <Card className="adm-card tw:mb-6!">
        <CardHeader className="adm-card-header tw:flex! tw:flex-wrap! tw:justify-between! tw:items-center! tw:gap-4!">
          <div className="tw:flex! tw:items-center! tw:gap-4!">
            <div
              className="tw:rounded-full! tw:flex! tw:items-center! tw:justify-center! bg-white bg-opacity-20"
              style={{ width: "44px", height: "44px" }}
            >
              <FaComments size={22} className="text-white" />
            </div>
            <div>
              <h4 className="adm-page-title tw:mb-0! text-white">RCS Business Messaging (Rich Cards)</h4>
              <p className="adm-page-subtitle tw:mb-0! text-white-50">
                {isAdminOrDevOps()
                  ? "Reliance JioCX & Google RBM verified dynamic rich card templates with interactive CTA buttons"
                  : "Verified dynamic rich card templates with interactive CTA buttons"}
              </p>
            </div>
          </div>
          <div className="tw:flex! tw:items-center! tw:gap-2!">
            <Badge color="light" className="text-dark tw:font-bold! tw:px-4! tw:py-2! tw:shadow-xs! tw:flex! tw:items-center! tw:gap-1.5!" style={{ fontSize: "12px" }}>
              <FaCheckCircle className="text-success" size={13} />
              <span>{isAdminOrDevOps() ? "JioCX RCS & Google RBM · Verified" : "RCS Business · Verified"}</span>
            </Badge>
            <Button
              color="primary"
              className="tw:font-bold! tw:shadow-sm! tw:px-3.5! tw:flex! tw:items-center! tw:gap-1.5!"
              onClick={() => handleOpenModal()}
            >
              <FaPlus size={12} /> Add RCS Template
            </Button>
          </div>
        </CardHeader>
      </Card>

      {/* ── MAIN TABLE CARD ── */}
      <Card className="border-0 tw:shadow-sm! tw:rounded-2xl! tw:overflow-hidden! tw:mb-6!">
        <CardBody className="tw:p-0!">
          {/* SEARCH & FILTERS */}
          <div className="tw:p-4! bg-light border-bottom">
            <Row className="grid-space-2 tw:items-center!">
              <Col lg={4} md={6}>
                <InputGroup size="sm">
                  <InputGroupText className="bg-white border-end-0">
                    <FaSearch className="text-muted" />
                  </InputGroupText>
                  <Input
                    placeholder="Search RCS templates by title, provider..."
                    className="border-start-0"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </InputGroup>
              </Col>
              {isAdminOrDevOps() && (
                <Col lg={3} md={6}>
                  <Input
                    type="select"
                    bsSize="sm"
                    value={filterProvider}
                    onChange={(e) => setFilterProvider(e.target.value)}
                  >
                    <option value="ALL">All Providers ({providers.length})</option>
                    {providers.map((p) => (
                      <option key={p.code} value={p.code}>
                        {p.name || p.code}
                      </option>
                    ))}
                  </Input>
                </Col>
              )}
              <Col lg={5} md={12} className="tw:text-end! tw:flex! tw:justify-end! tw:gap-2! tw:items-center!">
                <span className="badge bg-white border text-dark tw:font-bold! tw:px-2! tw:py-1.5!">
                  Total: {templates.length}
                </span>
                <Badge color="success" className="tw:py-1.5! tw:px-2.5! tw:rounded-full! tw:shadow-xs!">
                  Carrier Verified: {templates.filter((t) => t.status === "APPROVED").length}
                </Badge>
              </Col>
            </Row>
          </div>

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
                    <th>Template Name & Title</th>
                    {isAdminOrDevOps() && <th>Provider</th>}
                    <th>Action Buttons</th>
                    <th>Status</th>
                    <th>Last Modified</th>
                    <th className="tw:text-center!" style={{ width: "140px" }}>Actions</th>
                  </tr>
                </thead>
                <tbody style={{ fontSize: "13px" }}>
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="tw:text-center! tw:py-12! text-muted">
                        No RCS templates found matching query.
                      </td>
                    </tr>
                  ) : (
                    filtered.map((t, idx) => (
                      <tr key={t._id || idx}>
                        <td className="text-muted small">{idx + 1}</td>
                        <td>
                          <div className="tw:font-bold! text-dark">{t.name}</div>
                          <small className="text-muted">{t.standaloneCard?.title || t.rcsCardTitle || t.description}</small>
                        </td>
                        {isAdminOrDevOps() && (
                          <td>
                            {t.providerTemplates && t.providerTemplates.length > 0 ? (
                              <div className="tw:flex! tw:flex-wrap! tw:gap-1!">
                                {t.providerTemplates.map((p, pIdx) => (
                                  <span key={pIdx}>
                                    {renderProviderBadge(p.providerCode, p.status)}
                                  </span>
                                ))}
                              </div>
                            ) : (
                              renderProviderBadge(t.provider || "JIO_RCS", t.status)
                            )}
                          </td>
                        )}
                        <td>
                          <div className="tw:flex! tw:flex-wrap! tw:gap-1!">
                            {(t.standaloneCard?.suggestions || t.buttons || []).map((b, i) => (
                              <span
                                key={i}
                                className="tw:px-2! tw:py-0.5! tw:rounded-full! bg-light border text-primary tw:font-semibold!"
                                style={{ fontSize: "10.5px" }}
                              >
                                {b.label || b.text}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td>
                          {renderStatusBadge(t.status)}
                        </td>
                        <td className="text-muted small">
                          {t.updatedAt ? new Date(t.updatedAt).toLocaleDateString() : "—"}
                        </td>
                        <td className="tw:text-center!">
                          <div className="tw:inline-flex! tw:gap-1.5! tw:items-center!">
                            <Button
                              size="sm"
                              color="light"
                              className="adm-icon-btn"
                              title="Preview on Android Device"
                              onClick={() => setPreviewTemplate(t)}
                            >
                              <FaMobileAlt size={12} />
                            </Button>
                            <Button
                              size="sm"
                              color="light"
                              className="adm-icon-btn is-success"
                              title="Edit Template"
                              onClick={() => handleOpenModal(t)}
                            >
                              <FaEdit size={12} />
                            </Button>
                            <Button
                              size="sm"
                              color="light"
                              className="adm-icon-btn is-danger"
                              title="Delete Template"
                              onClick={() => handleDelete(t._id, t.name)}
                            >
                              <FaTrash size={12} />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </Table>
            )}
          </div>
        </CardBody>
      </Card>

      {/* ── CREATE / EDIT MODAL ── */}
      <Modal isOpen={modal} toggle={() => setModal(false)} size="lg" backdrop="static" centered>
        <ModalHeader toggle={() => setModal(false)} className="text-white bg-dark">
          {editingId ? "Edit RCS Template" : "New Rich Communication Services (RCS) Template"}
        </ModalHeader>
        <Form onSubmit={handleSave}>
          <ModalBody className="tw:p-6! bg-light">
            <Row className="grid-space-4">
              <Col md={7}>
                <FormGroup className="tw:mb-0!">
                  <Label className="tw:font-bold! small text-dark">Template Name *</Label>
                  <Input
                    placeholder="e.g. BeyondSend Order Shipped"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    required
                  />
                </FormGroup>
              </Col>
              <Col md={5}>
                <FormGroup className="tw:mb-0!">
                  <Label className="tw:font-bold! small text-dark">RCS Carrier Provider</Label>
                  <Input
                    type="select"
                    value={form.provider}
                    onChange={(e) => setForm({ ...form, provider: e.target.value })}
                  >
                    <option value="ALL">ALL (Dynamic Multi-Carrier)</option>
                    {providers.map((p) => (
                      <option key={p.code} value={p.code}>
                        {p.name || p.code} ({p.code})
                      </option>
                    ))}
                  </Input>
                </FormGroup>
              </Col>

              <Col md={6}>
                <FormGroup className="tw:mb-0!">
                  <Label className="tw:font-bold! small text-dark">Card Title (Headline) *</Label>
                  <Input
                    placeholder="e.g. Your Package is Out for Delivery!"
                    value={form.rcsCardTitle}
                    onChange={(e) => setForm({ ...form, rcsCardTitle: e.target.value })}
                    required
                  />
                </FormGroup>
              </Col>
              <Col md={6}>
                <FormGroup className="tw:mb-0!">
                  <Label className="tw:font-bold! small text-dark">Provider Template ID</Label>
                  <Input
                    placeholder="Carrier reference ID (e.g. JIO-CX-...)"
                    value={form.providerTemplateId}
                    onChange={(e) => setForm({ ...form, providerTemplateId: e.target.value })}
                  />
                </FormGroup>
              </Col>

              <Col md={12}>
                <FormGroup className="tw:mb-0!">
                  <Label className="tw:font-bold! small text-dark">Card Media URL (Image Banner)</Label>
                  <Input
                    placeholder="https://... (Direct HTTPS image link)"
                    value={form.rcsMediaUrl}
                    onChange={(e) => setForm({ ...form, rcsMediaUrl: e.target.value })}
                  />
                </FormGroup>
              </Col>

              <Col md={12}>
                <FormGroup className="tw:mb-0!">
                  <Label className="tw:font-bold! small text-dark">Card Description / Message Body *</Label>
                  <Input
                    type="textarea"
                    rows={3}
                    placeholder="Detailed explanation of notification, order summary or marketing discount..."
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    required
                  />
                </FormGroup>
              </Col>

              <Col md={12}>
                <div className="tw:flex! tw:justify-between! tw:items-center! tw:mb-2!">
                  <Label className="tw:font-bold! small text-dark tw:mb-0!">RCS Quick Action Chips (Max 3)</Label>
                  <Button
                    size="sm"
                    color="primary"
                    outline
                    onClick={handleAddButton}
                    disabled={form.buttons.length >= 3}
                    className="tw:py-0! tw:px-2! tw:font-semibold!"
                  >
                    + Add Action Chip
                  </Button>
                </div>
                {form.buttons.map((btn, idx) => (
                  <Row key={idx} className="grid-space-2 tw:mb-2! tw:items-center!">
                    <Col md={3}>
                      <Input
                        type="select"
                        size="sm"
                        value={btn.type}
                        onChange={(e) => {
                          const updated = [...form.buttons];
                          updated[idx].type = e.target.value;
                          setForm({ ...form, buttons: updated });
                        }}
                      >
                        <option value="URL">Open URL</option>
                        <option value="DIAL">Dial Phone</option>
                        <option value="QUICK_REPLY">Quick Reply</option>
                      </Input>
                    </Col>
                    <Col md={4}>
                      <Input
                        size="sm"
                        placeholder="Button Label"
                        value={btn.label || btn.text || ""}
                        onChange={(e) => {
                          const updated = [...form.buttons];
                          updated[idx].label = e.target.value;
                          updated[idx].text = e.target.value;
                          setForm({ ...form, buttons: updated });
                        }}
                      />
                    </Col>
                    <Col md={4}>
                      <Input
                        size="sm"
                        placeholder="URL or Payload"
                        value={btn.value || ""}
                        onChange={(e) => {
                          const updated = [...form.buttons];
                          updated[idx].value = e.target.value;
                          setForm({ ...form, buttons: updated });
                        }}
                      />
                    </Col>
                    <Col md={1} className="tw:text-center!">
                      <Button
                        size="sm"
                        color="danger"
                        outline
                        className="tw:p-1!"
                        onClick={() => handleRemoveButton(idx)}
                      >
                        <FaTrash size={11} />
                      </Button>
                    </Col>
                  </Row>
                ))}
              </Col>
            </Row>
          </ModalBody>
          <ModalFooter className="bg-white">
            <Button color="secondary" outline onClick={() => setModal(false)}>
              Cancel
            </Button>
            <Button color="primary" type="submit" disabled={btnLoading}>
              {btnLoading ? <Spinner size="sm" /> : "Save RCS Template"}
            </Button>
          </ModalFooter>
        </Form>
      </Modal>

      {/* ── ANDROID PHONE PREVIEW MODAL ── */}
      <Modal isOpen={!!previewTemplate} toggle={() => setPreviewTemplate(null)} centered size="sm">
        <ModalHeader toggle={() => setPreviewTemplate(null)} className="bg-light">
          RCS Android Preview
        </ModalHeader>
        <ModalBody className="tw:p-4! tw:text-center! bg-dark rounded-bottom">
          <div
            className="tw:rounded-2xl! bg-white tw:text-start! tw:shadow-sm! tw:mx-auto! tw:overflow-hidden! tw:relative!"
            style={{ maxWidth: "260px", border: "8px solid #0f172a" }}
          >
            {(previewTemplate?.standaloneCard?.media?.mediaUrl || previewTemplate?.rcsMediaUrl) && (
              <img
                src={previewTemplate?.standaloneCard?.media?.mediaUrl || previewTemplate?.rcsMediaUrl}
                alt="RCS Banner"
                className="tw:w-full!"
                style={{ height: "130px", objectFit: "cover" }}
              />
            )}
            <div className="tw:p-4!">
              <h6 className="tw:font-bold! tw:mb-1! text-dark">
                {previewTemplate?.standaloneCard?.title || previewTemplate?.rcsCardTitle || previewTemplate?.name}
              </h6>
              <p className="text-muted small tw:mb-4!" style={{ fontSize: "11px", lineHeight: "1.4" }}>
                {previewTemplate?.standaloneCard?.description || previewTemplate?.description}
              </p>
              <div className="tw:grid! tw:gap-1.5!">
                {(previewTemplate?.standaloneCard?.suggestions || previewTemplate?.buttons || []).map((b, i) => (
                  <Button
                    key={i}
                    size="sm"
                    color="primary"
                    outline
                    className="tw:py-1! tw:rounded-full! tw:font-semibold!"
                    style={{ fontSize: "11px" }}
                  >
                    {b.label || b.text}
                  </Button>
                ))}
              </div>
            </div>
          </div>
        </ModalBody>
      </Modal>
    </div>
  );
};

export default RcsTemplates;
