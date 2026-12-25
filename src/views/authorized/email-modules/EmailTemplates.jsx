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
  Mail as FaEnvelope,
  Plus as FaPlus,
  Search as FaSearch,
  SquarePen as FaEdit,
  Trash as FaTrash,
  Copy as FaCopy,
  Eye as FaEye,
  Send as FaPaperPlane,
  Code as FaCode,
  Server as FaServer
} from "lucide-react";
import apiClient from "@apiService";
import { useToast, ToastContainer, wpSwal } from "../../../utilities/WPToast";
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

const EmailTemplates = () => {
  const { toasts, toast } = useToast();

  const [templates, setTemplates] = useState([]);
  const [providers, setProviders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [btnLoading, setBtnLoading] = useState(false);
  const [senderEmails, setSenderEmails] = useState([]);

  const [search, setSearch] = useState("");
  const [filterCategory, setFilterCategory] = useState("ALL");
  const [filterProvider, setFilterProvider] = useState("ALL");
  const [modal, setModal] = useState(false);
  const [previewModal, setPreviewModal] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState(null);
  const [editingId, setEditingId] = useState(null);

  const [form, setForm] = useState({
    name: "",
    subject: "",
    fromEmail: "notifications@beyondsend.in",
    fromName: "BeyondSend Cloud",
    category: "Marketing",
    provider: "SENDGRID",
    providerTemplateId: "",
    status: "APPROVED",
    htmlContent: "<h2>Hello {{name}},</h2>\n<p>Write your email body here...</p>"
  });

  const fetchSenders = async () => {
    try {
      const res = await apiClient.get("/from-ids/list?channel=EMAIL");
      const list = res?.data?.data || res?.data || [];
      if (Array.isArray(list) && list.length > 0) {
        setSenderEmails(list);
      } else {
        setSenderEmails([{ identifier: "notifications@beyondsend.in", senderName: "BeyondSend Cloud" }]);
      }
    } catch {
      setSenderEmails([{ identifier: "notifications@beyondsend.in", senderName: "BeyondSend Cloud" }]);
    }
  };

  const [categories, setCategories] = useState([]);

  const fetchTemplates = async () => {
    try {
      setLoading(true);
      const res = await apiClient.get("/email/templates/list");
      const list = res?.data?.data || [];
      const provs = res?.data?.availableProviders || [];
      const cats = res?.data?.availableCategories || [];

      setTemplates(Array.isArray(list) ? list : []);
      if (provs.length > 0) setProviders(provs);
      if (cats.length > 0) setCategories(cats);
    } catch (err) {
      console.error("Fetch email templates error:", err);
      toast.error(err?.response?.data?.message || "Failed to load email templates");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSenders();
    fetchTemplates();
  }, []);

  const handleOpenModal = (template = null) => {
    if (template) {
      setEditingId(template._id);
      setForm({
        name: template.name || "",
        subject: template.subject || "",
        fromEmail: template.fromEmail || (senderEmails[0]?.identifier || "notifications@beyondsend.in"),
        fromName: template.fromName || (senderEmails[0]?.senderName || "BeyondSend"),
        category: template.category || "Marketing",
        provider: template.provider || "SENDGRID",
        providerTemplateId: template.providerTemplateId || "",
        status: template.status || "APPROVED",
        htmlContent: template.htmlContent || ""
      });
    } else {
      setEditingId(null);
      setForm({
        name: "",
        subject: "",
        fromEmail: senderEmails[0]?.identifier || "notifications@beyondsend.in",
        fromName: senderEmails[0]?.senderName || "BeyondSend Cloud",
        category: "Marketing",
        provider: providers[0]?.code || "SENDGRID",
        providerTemplateId: "",
        status: "APPROVED",
        htmlContent: "<h2>Hello {{name}},</h2>\n<p>Write your email body here...</p>"
      });
    }
    setModal(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.subject.trim()) {
      toast.warning("Please fill in Template Name and Subject line.");
      return;
    }

    try {
      setBtnLoading(true);
      const payload = {
        ...form,
        channelCategoryCode: form.channelCategoryCode || (form.category ? `EMAIL_${form.category}` : "EMAIL_TRANSACTIONAL"),
      };
      delete payload.channel;

      if (editingId) {
        const res = await apiClient.put(`/email/templates/update/${editingId}`, payload);
        toast.success(res?.data?.message || "Email template updated successfully");
      } else {
        const res = await apiClient.post("/email/templates/create", payload);
        toast.success(res?.data?.message || "New email template saved");
      }
      setModal(false);
      fetchTemplates();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to save template");
    } finally {
      setBtnLoading(false);
    }
  };

  const handleDelete = async (id, name) => {
    const isConfirmed = await wpSwal.confirm(
      "Delete Email Template?",
      `Are you sure you want to remove '${name}'? This cannot be undone.`
    );
    if (!isConfirmed) return;

    try {
      const res = await apiClient.delete(`/email/templates/delete/${id}`);
      toast.success(res?.data?.message || "Template removed");
      fetchTemplates();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Delete failed");
    }
  };

  const filtered = templates.filter((t) => {
    const matchSearch =
      (t.name || "").toLowerCase().includes(search.toLowerCase()) ||
      (t.subject || "").toLowerCase().includes(search.toLowerCase()) ||
      (t.fromEmail || "").toLowerCase().includes(search.toLowerCase()) ||
      (t.provider || "").toLowerCase().includes(search.toLowerCase());
    const matchCat = filterCategory === "ALL" || (t.category || "").toLowerCase() === filterCategory.toLowerCase();
    const matchProv = filterProvider === "ALL" || (t.provider || "ALL") === filterProvider;
    return matchSearch && matchCat && matchProv;
  });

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
              <FaEnvelope size={20} className="text-white" />
            </div>
            <div>
              <h4 className="adm-page-title tw:mb-0! text-white">Email Templates (HTML & Multi-Gateway Relays)</h4>
              <p className="adm-page-subtitle tw:mb-0! text-white-50">
                Responsive HTML email templates with dynamic merge variables and multi-provider relay routing (SendGrid, SES, SMTP, Mailgun)
              </p>
            </div>
          </div>
          <Button
            color="primary"
            className="tw:font-bold! tw:shadow-sm! tw:px-3.5! tw:flex! tw:items-center! tw:gap-1.5!"
            onClick={() => handleOpenModal()}
          >
            <FaPlus size={12} /> Create Email Template
          </Button>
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
                    placeholder="Search templates, subject, provider..."
                    className="border-start-0"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </InputGroup>
              </Col>
              <Col lg={3} md={6}>
                <Input
                  type="select"
                  size="sm"
                  value={filterCategory}
                  onChange={(e) => setFilterCategory(e.target.value)}
                >
                  <option value="ALL">All Categories</option>
                  <option value="Marketing">Marketing</option>
                  <option value="Transactional">Transactional</option>
                  <option value="Alerts">Alerts</option>
                  <option value="Promotional">Promotional</option>
                </Input>
              </Col>
              <Col lg={3} md={6}>
                <Input
                  type="select"
                  size="sm"
                  value={filterProvider}
                  onChange={(e) => setFilterProvider(e.target.value)}
                >
                  <option value="ALL">All Email Gateways ({providers.length})</option>
                  {providers.map((p) => (
                    <option key={p.code} value={p.code}>
                      {p.name || p.code}
                    </option>
                  ))}
                </Input>
              </Col>
              <Col lg={2} md={6} className="tw:text-end!">
                <span className="badge bg-white border text-dark tw:font-bold! tw:px-2! tw:py-1.5!">
                  Total: {templates.length}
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
                    <th>Template Name & Subject</th>
                    <th>Category</th>
                    <th>Gateway Provider</th>
                    <th>Sender From</th>
                    <th>Status</th>
                    <th>Last Modified</th>
                    <th className="tw:text-center!" style={{ width: "160px" }}>Actions</th>
                  </tr>
                </thead>
                <tbody style={{ fontSize: "13px" }}>
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan="8" className="tw:text-center! tw:py-12! text-muted">
                        No email templates found matching your criteria.
                      </td>
                    </tr>
                  ) : (
                    filtered.map((t, idx) => (
                      <tr key={t._id || idx}>
                        <td className="text-muted small">{idx + 1}</td>
                        <td>
                          <div className="tw:font-bold! text-dark">{t.name}</div>
                          <small className="text-muted tw:truncate! tw:block!" style={{ maxWidth: "300px" }}>
                            {t.subject}
                          </small>
                        </td>
                        <td>
                          <span
                            className="tw:px-2.5! tw:py-1! tw:rounded-full! tw:font-semibold!"
                            style={{
                              fontSize: "11px",
                              background:
                                (t.category || "").toLowerCase() === "marketing"
                                  ? "#edf2ff"
                                  : (t.category || "").toLowerCase() === "transactional"
                                  ? "#e6fcf5"
                                  : "#fff4e6",
                              color:
                                (t.category || "").toLowerCase() === "marketing"
                                  ? "#3b5bdb"
                                  : (t.category || "").toLowerCase() === "transactional"
                                  ? "#0ca678"
                                  : "#e8590c"
                            }}
                          >
                            {t.category || "Marketing"}
                          </span>
                        </td>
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
                            renderProviderBadge(t.provider || "SENDGRID", t.status)
                          )}
                        </td>
                        <td className="small text-muted tw:font-mono!">
                          {t.fromEmail || "notifications@beyondsend.in"}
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
                              title="Preview HTML"
                              onClick={() => {
                                setSelectedTemplate(t);
                                setPreviewModal(true);
                              }}
                            >
                              <FaEye size={12} />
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
          {editingId ? "Edit Email Template" : "New Email Template"}
        </ModalHeader>
        <Form onSubmit={handleSave}>
          <ModalBody className="tw:p-6! bg-light">
            <Row className="grid-space-4">
              <Col md={7}>
                <FormGroup className="tw:mb-0!">
                  <Label className="tw:font-bold! small text-dark">Template Name *</Label>
                  <Input
                    placeholder="e.g. Monthly Invoicing Receipt"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    required
                  />
                </FormGroup>
              </Col>
              <Col md={5}>
                <FormGroup className="tw:mb-0!">
                  <Label className="tw:font-bold! small text-dark">Email Relay Gateway</Label>
                  <Input
                    type="select"
                    value={form.provider}
                    onChange={(e) => setForm({ ...form, provider: e.target.value })}
                  >
                    <option value="ALL">ALL (Dynamic Relay)</option>
                    {providers.map((p) => (
                      <option key={p.code} value={p.code}>
                        {p.name || p.code} ({p.code})
                      </option>
                    ))}
                  </Input>
                </FormGroup>
              </Col>

              <Col md={12}>
                <FormGroup className="tw:mb-0!">
                  <Label className="tw:font-bold! small text-dark">Email Subject Line *</Label>
                  <Input
                    placeholder="e.g. Your Monthly BeyondSend Bill is Ready (#{{invoiceId}})"
                    value={form.subject}
                    onChange={(e) => setForm({ ...form, subject: e.target.value })}
                    required
                  />
                </FormGroup>
              </Col>

              <Col md={6}>
                <FormGroup className="tw:mb-0!">
                  <Label className="tw:font-bold! small text-dark">From Email Address</Label>
                  <Input
                    type="select"
                    value={form.fromEmail}
                    onChange={(e) => setForm({ ...form, fromEmail: e.target.value })}
                  >
                    {senderEmails.map((s) => (
                      <option key={s.identifier} value={s.identifier}>
                        {s.senderName ? `${s.senderName} <${s.identifier}>` : s.identifier}
                      </option>
                    ))}
                  </Input>
                </FormGroup>
              </Col>
              <Col md={6}>
                <FormGroup className="tw:mb-0!">
                  <Label className="tw:font-bold! small text-dark">Category</Label>
                  <Input
                    type="select"
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                  >
                    <option value="Marketing">Marketing</option>
                    <option value="Transactional">Transactional</option>
                    <option value="Alerts">Alerts</option>
                    <option value="Promotional">Promotional</option>
                  </Input>
                </FormGroup>
              </Col>

              <Col md={12}>
                <FormGroup className="tw:mb-0!">
                  <Label className="tw:font-bold! small text-dark">HTML Content Body *</Label>
                  <Input
                    type="textarea"
                    rows={8}
                    placeholder="<html>... Use {{name}}, {{amount}} for dynamic variables"
                    value={form.htmlContent}
                    onChange={(e) => setForm({ ...form, htmlContent: e.target.value })}
                    className="tw:font-mono! small"
                    required
                  />
                </FormGroup>
              </Col>
            </Row>
          </ModalBody>
          <ModalFooter className="bg-white">
            <Button color="secondary" outline onClick={() => setModal(false)}>
              Cancel
            </Button>
            <Button color="primary" type="submit" disabled={btnLoading}>
              {btnLoading ? <Spinner size="sm" /> : "Save Email Template"}
            </Button>
          </ModalFooter>
        </Form>
      </Modal>

      {/* ── HTML PREVIEW MODAL ── */}
      <Modal isOpen={previewModal} toggle={() => setPreviewModal(false)} size="lg" centered>
        <ModalHeader toggle={() => setPreviewModal(false)} className="bg-light">
          Preview: {selectedTemplate?.name}
        </ModalHeader>
        <ModalBody className="tw:p-6!">
          <div className="tw:p-4! bg-light tw:rounded-lg! border tw:mb-4!">
            <div className="small"><strong>Subject:</strong> {selectedTemplate?.subject}</div>
            <div className="small"><strong>From:</strong> {selectedTemplate?.fromEmail}</div>
            <div className="small"><strong>Gateway Provider:</strong> <Badge color="info">{selectedTemplate?.provider || "SENDGRID"}</Badge></div>
          </div>
          <div
            className="tw:p-6! bg-white border tw:rounded-lg! tw:shadow-xs!"
            dangerouslySetInnerHTML={{ __html: selectedTemplate?.htmlContent || "" }}
            style={{ minHeight: "220px" }}
          />
        </ModalBody>
      </Modal>
    </div>
  );
};

export default EmailTemplates;
