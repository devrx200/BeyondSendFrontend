import { useState, useEffect, useMemo } from "react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table } from "@/components/ui/table";
import { Modal, ModalHeader, ModalBody, ModalFooter } from "@/components/ui/dialog";
import { Form, FormGroup, Label } from "@/components/ui/form";
import { Input, InputGroup, InputGroupText } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Row, Col } from "@/components/ui/grid";
import { Progress, Spinner } from "@/components/ui/feedback";
import {
  Mail as FaEnvelope,
  Plus as FaPlus,
  Search as FaSearch,
  Play as FaPlay,
  Pause as FaPause,
  CircleCheck as FaCheckCircle,
  Clock as FaClock,
  ChartColumn as FaChartBar,
  Trash as FaTrash,
  Check as FaCheck,
  RefreshCw as FaSyncAlt,
  Users as FaUsers,
  User as FaUser,
  FileInput as FaFileImport,
  Eye as FaEye,
  Send as FaPaperPlane
} from "lucide-react";
import * as XLSX from "xlsx";
import apiClient from "@apiService";
import { useToast, ToastContainer, wpSwal } from "../../../utilities/WPToast";
import { PageLoader } from "@/components";

const EmailCampaigns = () => {
  const { toasts, toast } = useToast();

  const [campaigns, setCampaigns] = useState([]);
  const [lists, setLists] = useState([]);
  const [allContacts, setAllContacts] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [btnLoading, setBtnLoading] = useState(false);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [modal, setModal] = useState(false);

  // Audience targeting mode: "GROUP" | "INDIVIDUAL" | "CSV" | "DIRECT"
  const [targetMode, setTargetMode] = useState("GROUP");
  const [selectedIndividualIds, setSelectedIndividualIds] = useState([]);
  const [parsedCsvContacts, setParsedCsvContacts] = useState([]);
  const [directEmailsText, setDirectEmailsText] = useState("");
  const [contactSearchTerm, setContactSearchTerm] = useState("");

  const [form, setForm] = useState({
    name: "",
    fromName: "BeyondSend Team",
    fromEmail: "updates@beyondsend.in",
    subject: "",
    previewText: "",
    templateId: "",
    selectedTemplateObj: null,
    listId: "",
    audienceName: "",
    totalRecipients: 0,
    scheduleType: "IMMEDIATE",
    scheduledFor: new Date().toISOString().slice(0, 16),
    htmlContent: ""
  });

  const fetchData = async () => {
    try {
      setLoading(true);
      const [cmpRes, listRes, tplRes, conRes] = await Promise.all([
        apiClient.get("/email/campaigns/list"),
        apiClient.get("/contact-lists/list").catch(() => ({ data: [] })),
        apiClient.get("/email/templates/list").catch(() => ({ data: [] })),
        apiClient.get("/contacts/list", { params: { limit: 150 } }).catch(() => ({ data: [] }))
      ]);

      const cmpData = cmpRes?.data?.data || cmpRes?.data || [];
      const listData = listRes?.data?.data || listRes?.data || [];
      const tplData = tplRes?.data?.data || tplRes?.data || [];
      const conData = conRes?.data?.data || [];

      setCampaigns(Array.isArray(cmpData) ? cmpData : []);
      setLists(Array.isArray(listData) ? listData : []);
      setTemplates(Array.isArray(tplData) ? tplData : []);
      setAllContacts(Array.isArray(conData) ? conData : []);
    } catch (err) {
      console.error("Fetch Email campaigns error:", err);
      toast.error(err?.response?.data?.message || "Failed to load Email campaigns");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleListChange = (listId) => {
    const found = lists.find(l => String(l._id) === String(listId));
    setForm(prev => ({
      ...prev,
      listId,
      audienceName: found ? found.name : "Custom Audience",
      totalRecipients: found ? (found.validContacts || found.totalContacts || 100) : 100
    }));
  };

  const handleTemplateChange = (tplId) => {
    const found = templates.find(t => String(t._id) === String(tplId) || String(t.id) === String(tplId));
    setForm(prev => ({
      ...prev,
      templateId: tplId,
      selectedTemplateObj: found || null,
      subject: prev.subject || (found ? found.subject || found.name : ""),
      htmlContent: found ? (found.html || found.content || found.body || "") : prev.htmlContent
    }));
  };

  const handleCsvUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    const isExcel = file.name.endsWith(".xlsx") || file.name.endsWith(".xls");

    reader.onload = (evt) => {
      try {
        const data = evt.target.result;
        let rows = [];
        if (isExcel) {
          const workbook = XLSX.read(data, { type: "binary" });
          rows = XLSX.utils.sheet_to_json(workbook.Sheets[workbook.SheetNames[0]]);
        } else {
          const workbook = XLSX.read(data, { type: "string" });
          rows = XLSX.utils.sheet_to_json(workbook.Sheets[workbook.SheetNames[0]]);
        }

        const normalized = rows.map(r => {
          const name = r.Name || r["Full Name"] || r.fullName || r.name || "";
          const email = String(r.Email || r.email || "").trim();
          return { fullName: name, name, email };
        }).filter(c => c.email && c.email.includes("@"));

        setParsedCsvContacts(normalized);
        setForm(prev => ({ ...prev, totalRecipients: normalized.length, audienceName: `CSV Import (${file.name})` }));
        toast.info(`Parsed ${normalized.length} email contacts from ${file.name}`);
      } catch (err) {
        toast.error("Failed to parse CSV file");
      }
    };

    if (isExcel) reader.readAsBinaryString(file);
    else reader.readAsText(file);
  };

  const effectiveRecipientCount = useMemo(() => {
    if (targetMode === "GROUP") return form.totalRecipients || 0;
    if (targetMode === "INDIVIDUAL") return selectedIndividualIds.length;
    if (targetMode === "CSV") return parsedCsvContacts.length;
    if (targetMode === "DIRECT") {
      const parts = directEmailsText.split(/[\n,]+/).map(p => p.trim()).filter(Boolean);
      return parts.length;
    }
    return 0;
  }, [targetMode, form.totalRecipients, selectedIndividualIds, parsedCsvContacts, directEmailsText]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      toast.warning("Campaign Name is required");
      return;
    }
    if (!form.subject.trim()) {
      toast.warning("Subject Line is required");
      return;
    }

    if (targetMode === "GROUP" && !form.listId && lists.length > 0) {
      toast.warning("Please select a target Audience Group");
      return;
    }
    if (targetMode === "INDIVIDUAL" && selectedIndividualIds.length === 0) {
      toast.warning("Please select at least one contact");
      return;
    }
    if (targetMode === "CSV" && parsedCsvContacts.length === 0) {
      toast.warning("Please upload a CSV file with email addresses");
      return;
    }
    if (targetMode === "DIRECT" && effectiveRecipientCount === 0) {
      toast.warning("Please enter at least one email address");
      return;
    }

    try {
      setBtnLoading(true);

      let targetListId = form.listId;
      let calculatedAudienceName = form.audienceName;

      if (targetMode === "CSV" && parsedCsvContacts.length > 0) {
        const importRes = await apiClient.post("/contacts/import", {
          contacts: parsedCsvContacts,
          groupName: `${form.name.trim()} (CSV)`,
          groupChannel: "EMAIL"
        });
        targetListId = importRes?.data?.list?._id || form.listId;
        calculatedAudienceName = `${form.name} (CSV Audience)`;
      } else if (targetMode === "DIRECT") {
        const emails = directEmailsText.split(/[\n,]+/).map(p => p.trim()).filter(Boolean);
        const contactsToImport = emails.map((em, i) => ({
          fullName: `Subscriber ${i + 1}`,
          email: em
        }));
        const importRes = await apiClient.post("/contacts/import", {
          contacts: contactsToImport,
          groupName: `${form.name.trim()} (Direct)`,
          groupChannel: "EMAIL"
        });
        targetListId = importRes?.data?.list?._id || form.listId;
        calculatedAudienceName = `${form.name} (${emails.length} emails)`;
      } else if (targetMode === "INDIVIDUAL") {
        calculatedAudienceName = `Selected ${selectedIndividualIds.length} Contacts`;
      }

      const res = await apiClient.post("/email/campaigns/create", {
        name: form.name.trim(),
        fromName: form.fromName.trim(),
        fromEmail: form.fromEmail.trim(),
        subject: form.subject.trim(),
        previewText: form.previewText.trim(),
        templateId: form.templateId || undefined,
        audienceName: calculatedAudienceName || "Email Audience",
        listId: targetListId || undefined,
        totalRecipients: effectiveRecipientCount || 500,
        scheduleType: form.scheduleType,
        scheduledFor: form.scheduleType === "SCHEDULED" ? form.scheduledFor : undefined,
        htmlContent: form.htmlContent || `<p>${form.subject}</p>`
      });

      toast.success(res?.data?.message || "Email campaign created successfully!");
      setModal(false);
      setParsedCsvContacts([]);
      setSelectedIndividualIds([]);
      setDirectEmailsText("");
      setForm({
        name: "",
        fromName: "BeyondSend Team",
        fromEmail: "updates@beyondsend.in",
        subject: "",
        previewText: "",
        templateId: "",
        selectedTemplateObj: null,
        listId: "",
        audienceName: "",
        totalRecipients: 0,
        scheduleType: "IMMEDIATE",
        scheduledFor: new Date().toISOString().slice(0, 16),
        htmlContent: ""
      });
      fetchData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Campaign creation failed");
    } finally {
      setBtnLoading(false);
    }
  };

  const handleToggleStatus = async (id, currentStatus) => {
    try {
      const nextStatus = currentStatus === "RUNNING" ? "PAUSED" : "RUNNING";
      const res = await apiClient.patch(`/email/campaigns/toggle-status/${id}`, { status: nextStatus });
      toast.success(res?.data?.message || `Email campaign ${nextStatus.toLowerCase()}`);
      fetchData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Status toggle failed");
    }
  };

  const handleDelete = async (id, name) => {
    const isConfirmed = await wpSwal.confirm(
      "Delete Email Campaign?",
      `Are you sure you want to remove '${name}'?`
    );
    if (!isConfirmed) return;

    try {
      const res = await apiClient.delete(`/email/campaigns/delete/${id}`);
      toast.success(res?.data?.message || "Email campaign deleted");
      fetchData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Deletion failed");
    }
  };

  const filtered = campaigns.filter(c => {
    const matchesSearch = (c.name || "").toLowerCase().includes(search.toLowerCase()) ||
                          (c.subject || "").toLowerCase().includes(search.toLowerCase());
    const matchesStatus = statusFilter === "ALL" || c.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const totalDelivered = useMemo(() => {
    return campaigns.reduce((acc, c) => acc + (c.delivered || c.deliveredCount || 0), 0);
  }, [campaigns]);

  const totalOpened = useMemo(() => {
    return campaigns.reduce((acc, c) => acc + (c.opened || c.openCount || c.openedCount || 0), 0);
  }, [campaigns]);

  const grandAudienceCount = useMemo(() => {
    return lists.reduce((acc, l) => acc + (l.totalContacts || 0), 0);
  }, [lists]);

  const filteredIndividualContacts = useMemo(() => {
    if (!contactSearchTerm.trim()) return allContacts;
    const term = contactSearchTerm.toLowerCase();
    return allContacts.filter(c =>
      (c.fullName || c.name || "").toLowerCase().includes(term) ||
      (c.email || "").toLowerCase().includes(term)
    );
  }, [allContacts, contactSearchTerm]);

  return (
    <div className="telecom-module-wrapper">
      <ToastContainer toasts={toasts} onRemove={toast.remove} />

      {/* COMPACT HEADER BANNER */}
      <Card className="border-0 tw:shadow-sm! tw:rounded-lg! tw:mb-4!">
        <CardHeader className="tw:flex! tw:flex-wrap! tw:justify-between! tw:items-center! tw:gap-2! tw:py-2.5! tw:px-4! border-0 bg-transparent">
          <div className="tw:flex! tw:items-center! tw:gap-2.5!">
            <div
              className="tw:rounded-full! tw:flex! tw:items-center! tw:justify-center! border"
              style={{ width: "38px", height: "38px", backgroundColor: "rgba(99, 102, 241, 0.2)", borderColor: "rgba(99, 102, 241, 0.4)" }}
            >
              <FaEnvelope size={18} className="text-info" />
            </div>
            <div>
              <h5 className="tw:mb-0! text-white tw:font-bold!" style={{ fontSize: "16px" }}>Email Bulk Campaigning</h5>
              <p className="tw:mb-0! text-white-50" style={{ fontSize: "12px" }}>
                High-deliverability newsletters, promotional email sequences, open & click analytics, and audience dispatch
              </p>
            </div>
          </div>
          <Button
            color="info"
            size="sm"
            className="tw:font-bold! tw:shadow-sm! tw:px-4! tw:flex! tw:items-center! tw:gap-1.5! text-white"
            onClick={() => {
              if (lists.length > 0 && !form.listId) {
                handleListChange(lists[0]._id);
              }
              setModal(true);
            }}
          >
            <FaPlus size={11} /> Launch Email Campaign
          </Button>
        </CardHeader>
      </Card>

      {/* COMPACT METRIC CARDS */}
      <Row className="grid-space-2 tw:mb-4!">
        <Col xs={6} md={3}>
          <Card className="border-0 tw:shadow-sm! tw:rounded-lg! bg-white">
            <CardBody className="tw:p-2.5! tw:flex! tw:items-center! tw:justify-between!">
              <div>
                <span className="text-muted tw:font-semibold! tw:uppercase! tw:block!" style={{ fontSize: "10.5px", letterSpacing: "0.4px" }}>
                  Total Campaigns
                </span>
                <h4 className="tw:font-bold! text-dark tw:mb-0! tw:mt-0.5!">{campaigns.length}</h4>
                <small className="text-info tw:font-semibold!" style={{ fontSize: "10.5px" }}>
                  <FaCheck size={9} className="tw:me-1!" />DKIM / SPF Verified
                </small>
              </div>
              <div className="tw:rounded-md! bg-info bg-opacity-10 tw:p-2! text-info">
                <FaEnvelope size={18} />
              </div>
            </CardBody>
          </Card>
        </Col>

        <Col xs={6} md={3}>
          <Card className="border-0 tw:shadow-sm! tw:rounded-lg! bg-white">
            <CardBody className="tw:p-2.5! tw:flex! tw:items-center! tw:justify-between!">
              <div>
                <span className="text-muted tw:font-semibold! tw:uppercase! tw:block!" style={{ fontSize: "10.5px", letterSpacing: "0.4px" }}>
                  Delivered Emails
                </span>
                <h4 className="tw:font-bold! text-dark tw:mb-0! tw:mt-0.5!">{totalDelivered.toLocaleString()}</h4>
                <small className="text-success tw:font-semibold!" style={{ fontSize: "10.5px" }}>
                  <FaCheckCircle size={9} className="tw:me-1!" />Inbox delivered
                </small>
              </div>
              <div className="tw:rounded-md! bg-success bg-opacity-10 tw:p-2! text-success">
                <FaChartBar size={18} />
              </div>
            </CardBody>
          </Card>
        </Col>

        <Col xs={6} md={3}>
          <Card className="border-0 tw:shadow-sm! tw:rounded-lg! bg-white">
            <CardBody className="tw:p-2.5! tw:flex! tw:items-center! tw:justify-between!">
              <div>
                <span className="text-muted tw:font-semibold! tw:uppercase! tw:block!" style={{ fontSize: "10.5px", letterSpacing: "0.4px" }}>
                  Total Opens
                </span>
                <h4 className="tw:font-bold! text-dark tw:mb-0! tw:mt-0.5!">{totalOpened.toLocaleString()}</h4>
                <small className="text-primary tw:font-semibold!" style={{ fontSize: "10.5px" }}>
                  <FaEye size={9} className="tw:me-1!" />Unique opens
                </small>
              </div>
              <div className="tw:rounded-md! bg-primary bg-opacity-10 tw:p-2! text-primary">
                <FaEye size={18} />
              </div>
            </CardBody>
          </Card>
        </Col>

        <Col xs={6} md={3}>
          <Card className="border-0 tw:shadow-sm! tw:rounded-lg! bg-white">
            <CardBody className="tw:p-2.5! tw:flex! tw:items-center! tw:justify-between!">
              <div>
                <span className="text-muted tw:font-semibold! tw:uppercase! tw:block!" style={{ fontSize: "10.5px", letterSpacing: "0.4px" }}>
                  Audience Groups
                </span>
                <h4 className="tw:font-bold! text-dark tw:mb-0! tw:mt-0.5!">{lists.length} Groups</h4>
                <small className="text-secondary tw:font-semibold!" style={{ fontSize: "10.5px" }}>
                  {grandAudienceCount.toLocaleString()} Subscribers
                </small>
              </div>
              <div className="tw:rounded-md! bg-warning bg-opacity-10 tw:p-2! text-warning">
                <FaUsers size={18} />
              </div>
            </CardBody>
          </Card>
        </Col>
      </Row>

      {/* TABLE */}
      <Card className="border-0 tw:shadow-sm! tw:rounded-lg! tw:overflow-hidden!">
        <CardBody className="tw:p-0!">
          <div className="tw:p-2.5! bg-light border-bottom">
            <Row className="grid-space-2 tw:items-center!">
              <Col xs={12} sm={6} md={5}>
                <InputGroup size="sm">
                  <InputGroupText className="bg-white border-end-0 text-muted tw:py-1!">
                    <FaSearch size={11} />
                  </InputGroupText>
                  <Input
                    placeholder="Search Email campaigns by name or subject..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="border-start-0 bg-white"
                  />
                </InputGroup>
              </Col>
              <Col xs={6} sm={3} md={3}>
                <Input
                  type="select"
                  size="sm"
                  className="bg-white"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                >
                  <option value="ALL">All Statuses</option>
                  <option value="RUNNING">Running / Active</option>
                  <option value="COMPLETED">Completed</option>
                  <option value="PAUSED">Paused</option>
                  <option value="DRAFT">Draft</option>
                </Input>
              </Col>
              <Col xs={6} sm={3} md={4} className="tw:flex! tw:justify-end! tw:gap-1.5!">
                <Button color="light" size="sm" className="border tw:px-2.5!" onClick={fetchData}>
                  <FaSyncAlt size={10} className="tw:me-1!" /> Refresh
                </Button>
              </Col>
            </Row>
          </div>

          <div className="table-responsive">
            {loading ? (
              <PageLoader inline={true} />
            ) : (
              <Table hover striped className="tw:mb-0! tw:align-middle!">
                <thead className="table-light" style={{ fontSize: "11px", letterSpacing: "0.3px" }}>
                  <tr>
                    <th style={{ width: "30px", padding: "8px 10px" }}>#</th>
                    <th style={{ padding: "8px 10px" }}>Campaign & Subject</th>
                    <th style={{ padding: "8px 10px" }}>Target Audience</th>
                    <th style={{ padding: "8px 10px" }}>Delivery Progress</th>
                    <th style={{ padding: "8px 10px" }}>Open Rate</th>
                    <th style={{ padding: "8px 10px" }}>Schedule</th>
                    <th style={{ padding: "8px 10px" }}>Status</th>
                    <th className="tw:text-center!" style={{ width: "110px", padding: "8px 10px" }}>Actions</th>
                  </tr>
                </thead>
                <tbody style={{ fontSize: "12.5px" }}>
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan="8" className="tw:text-center! tw:py-6! text-muted">
                        <FaEnvelope size={32} className="text-info tw:opacity-50! tw:mb-2!" />
                        <h6 className="tw:font-bold! text-dark tw:mb-1!">No Email Campaigns Found</h6>
                        <p className="text-muted small tw:mb-2!">
                          Launch your first email broadcast campaign to your audience.
                        </p>
                        <Button color="info" size="sm" className="text-white" onClick={() => setModal(true)}>
                          <FaPlus size={10} className="tw:me-1!" /> Launch Email Campaign
                        </Button>
                      </td>
                    </tr>
                  ) : (
                    filtered.map((c, idx) => {
                      const total = c.totalRecipients || c.totalSent || 1;
                      const delivered = c.delivered || c.deliveredCount || 0;
                      const opens = c.opened || c.openCount || c.openedCount || 0;
                      const progressPct = Math.min(100, Math.round((delivered / total) * 100));
                      const openPct = delivered > 0 ? Math.min(100, Math.round((opens / delivered) * 100)) : 0;

                      return (
                        <tr key={c._id || idx}>
                          <td className="text-muted small" style={{ padding: "8px 10px" }}>{idx + 1}</td>
                          <td style={{ padding: "8px 10px" }}>
                            <div className="tw:flex! tw:items-center! tw:gap-1.5!">
                              <FaEnvelope size={12} className="text-info tw:shrink-0!" />
                              <span className="tw:font-bold! text-dark">{c.name}</span>
                            </div>
                            <small className="text-muted tw:block! tw:truncate!" style={{ fontSize: "10.5px", maxWidth: "220px" }}>
                              Subject: <em>{c.subject || "No subject"}</em>
                            </small>
                          </td>
                          <td style={{ padding: "8px 10px" }}>
                            <Badge color="light" className="border text-dark tw:py-0.5! tw:px-2! tw:font-semibold!">
                              <FaUsers size={9} className="tw:me-1! text-primary" />
                              {c.audienceName || (c.listId?.name) || "Email Audience"}
                            </Badge>
                            <small className="text-muted tw:block! tw:mt-0.5!" style={{ fontSize: "10.5px" }}>
                              {total.toLocaleString()} recipients
                            </small>
                          </td>
                          <td style={{ minWidth: "140px", padding: "8px 10px" }}>
                            <div className="tw:flex! tw:justify-between! small tw:mb-0.5!">
                              <span className="tw:font-semibold! text-dark" style={{ fontSize: "11px" }}>{delivered.toLocaleString()} sent</span>
                              <span className="text-muted" style={{ fontSize: "10.5px" }}>{progressPct}%</span>
                            </div>
                            <Progress value={progressPct} color="info" style={{ height: "4px" }} className="tw:rounded-full!" />
                          </td>
                          <td style={{ padding: "8px 10px" }}>
                            <span className="tw:font-bold! text-primary">
                              {opens.toLocaleString()}
                            </span>
                            <small className="text-muted tw:ms-1!">({openPct}%)</small>
                          </td>
                          <td style={{ padding: "8px 10px" }}>
                            <span className="text-secondary small" style={{ fontSize: "11.5px" }}>
                              {c.scheduleType === "IMMEDIATE" ? "Immediate Blast" : (
                                <>
                                  <FaClock size={9} className="tw:me-1! text-warning" />
                                  {c.scheduledFor ? new Date(c.scheduledFor).toLocaleDateString() : "Scheduled"}
                                </>
                              )}
                            </span>
                          </td>
                          <td style={{ padding: "8px 10px" }}>
                            <Badge
                              color={
                                c.status === "RUNNING" ? "success" :
                                (c.status === "COMPLETED" ? "primary" :
                                (c.status === "PAUSED" ? "warning" : "secondary"))
                              }
                              className="tw:py-0.5! tw:px-2! tw:rounded-full! tw:font-mono!"
                              style={{ fontSize: "10px" }}
                            >
                              {c.status || "COMPLETED"}
                            </Badge>
                          </td>
                          <td className="tw:text-center!" style={{ padding: "8px 10px" }}>
                            <div className="tw:inline-flex! tw:gap-1! tw:items-center!">
                              {c.status !== "COMPLETED" && (
                                <Button
                                  size="sm"
                                  color="light"
                                  className="border tw:px-1.5! tw:py-0.5! text-secondary"
                                  title={c.status === "RUNNING" ? "Pause Campaign" : "Resume Campaign"}
                                  onClick={() => handleToggleStatus(c._id, c.status)}
                                >
                                  {c.status === "RUNNING" ? <FaPause size={9} /> : <FaPlay size={9} />}
                                </Button>
                              )}
                              <Button
                                size="sm"
                                color="light"
                                className="border tw:px-1.5! tw:py-0.5! text-danger"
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

      {/* LAUNCH EMAIL MODAL */}
      <Modal isOpen={modal} toggle={() => setModal(false)} centered size="xl">
        <ModalHeader toggle={() => setModal(false)} className="bg-dark text-white tw:py-2.5! tw:px-4!">
          <FaEnvelope className="tw:me-2! text-info" /> Launch Email Bulk Campaign
        </ModalHeader>
        <Form onSubmit={handleCreate}>
          <ModalBody className="tw:p-4! bg-light">
            <Row className="grid-space-4">
              <Col xs={12} lg={7}>
                <FormGroup className="tw:mb-2!">
                  <Label className="tw:font-bold! small text-dark tw:mb-1!">Campaign Name *</Label>
                  <Input
                    placeholder="e.g. October Product Launch Newsletter"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    required
                    size="sm"
                  />
                </FormGroup>

                <Row className="grid-space-2 tw:mb-2!">
                  <Col xs={12} sm={6}>
                    <FormGroup className="tw:mb-0!">
                      <Label className="tw:font-bold! small text-dark tw:mb-1!">From Name</Label>
                      <Input
                        value={form.fromName}
                        onChange={(e) => setForm({ ...form, fromName: e.target.value })}
                        required
                        size="sm"
                      />
                    </FormGroup>
                  </Col>
                  <Col xs={12} sm={6}>
                    <FormGroup className="tw:mb-0!">
                      <Label className="tw:font-bold! small text-dark tw:mb-1!">From Email</Label>
                      <Input
                        type="email"
                        value={form.fromEmail}
                        onChange={(e) => setForm({ ...form, fromEmail: e.target.value })}
                        required
                        size="sm"
                      />
                    </FormGroup>
                  </Col>
                </Row>

                <FormGroup className="tw:mb-2!">
                  <Label className="tw:font-bold! small text-dark tw:mb-1!">Email Subject Line *</Label>
                  <Input
                    placeholder="e.g. Exciting updates inside: Discover our latest release"
                    value={form.subject}
                    onChange={(e) => setForm({ ...form, subject: e.target.value })}
                    required
                    size="sm"
                  />
                </FormGroup>

                <FormGroup className="tw:mb-2!">
                  <Label className="tw:font-bold! small text-dark tw:mb-1!">Preview / Preheader Text</Label>
                  <Input
                    placeholder="Short summary displayed in the email inbox snippet"
                    value={form.previewText}
                    onChange={(e) => setForm({ ...form, previewText: e.target.value })}
                    size="sm"
                  />
                </FormGroup>

                {/* TARGET AUDIENCE 4-MODE SWITCHER */}
                <div className="border tw:rounded-md! tw:p-2.5! bg-white tw:mb-2! tw:shadow-xs!">
                  <Label className="tw:font-bold! small text-dark tw:mb-1.5! tw:block!">
                    Select Audience Targeting Mode *
                  </Label>
                  <div className="tw:flex! tw:gap-1! tw:flex-wrap! tw:mb-2!">
                    <Button
                      type="button"
                      size="sm"
                      color={targetMode === "GROUP" ? "info" : "light"}
                      className={`tw:font-semibold! tw:py-1! tw:px-2.5! border tw:flex! tw:items-center! tw:gap-1! ${targetMode === "GROUP" ? "text-white" : "text-muted"}`}
                      style={{ fontSize: "11px" }}
                      onClick={() => setTargetMode("GROUP")}
                    >
                      <FaUsers size={11} /> Saved Group ({lists.length})
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      color={targetMode === "INDIVIDUAL" ? "info" : "light"}
                      className={`tw:font-semibold! tw:py-1! tw:px-2.5! border tw:flex! tw:items-center! tw:gap-1! ${targetMode === "INDIVIDUAL" ? "text-white" : "text-muted"}`}
                      style={{ fontSize: "11px" }}
                      onClick={() => setTargetMode("INDIVIDUAL")}
                    >
                      <FaUser size={11} /> Individual Contacts ({selectedIndividualIds.length})
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      color={targetMode === "CSV" ? "info" : "light"}
                      className={`tw:font-semibold! tw:py-1! tw:px-2.5! border tw:flex! tw:items-center! tw:gap-1! ${targetMode === "CSV" ? "text-white" : "text-muted"}`}
                      style={{ fontSize: "11px" }}
                      onClick={() => setTargetMode("CSV")}
                    >
                      <FaFileImport size={11} /> Import CSV ({parsedCsvContacts.length})
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      color={targetMode === "DIRECT" ? "info" : "light"}
                      className={`tw:font-semibold! tw:py-1! tw:px-2.5! border tw:flex! tw:items-center! tw:gap-1! ${targetMode === "DIRECT" ? "text-white" : "text-muted"}`}
                      style={{ fontSize: "11px" }}
                      onClick={() => setTargetMode("DIRECT")}
                    >
                      <FaEnvelope size={11} /> Direct Emails
                    </Button>
                  </div>

                  {targetMode === "GROUP" && (
                    <FormGroup className="tw:mb-0!">
                      <Input
                        type="select"
                        size="sm"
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

                  {targetMode === "INDIVIDUAL" && (
                    <div>
                      <InputGroup size="sm" className="tw:mb-1.5!">
                        <InputGroupText className="bg-light tw:py-0! tw:px-2!">
                          <FaSearch size={10} />
                        </InputGroupText>
                        <Input
                          placeholder="Search subscribers by name or email..."
                          value={contactSearchTerm}
                          onChange={(e) => setContactSearchTerm(e.target.value)}
                        />
                      </InputGroup>
                      <div className="table-responsive border tw:rounded-md!" style={{ maxHeight: "140px", overflowY: "auto" }}>
                        <Table size="sm" hover className="tw:mb-0! small tw:align-middle!">
                          <tbody>
                            {filteredIndividualContacts.length === 0 ? (
                              <tr>
                                <td colSpan="3" className="tw:text-center! text-muted tw:py-2!">
                                  No contacts found.
                                </td>
                              </tr>
                            ) : (
                              filteredIndividualContacts.map(c => {
                                const isChecked = selectedIndividualIds.includes(c._id);
                                return (
                                  <tr key={c._id} style={{ cursor: "pointer" }} onClick={() => {
                                    if (isChecked) {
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
                                    <td className="text-muted" style={{ padding: "4px 8px" }}>
                                      {c.email || "—"}
                                    </td>
                                  </tr>
                                );
                              })
                            )}
                          </tbody>
                        </Table>
                      </div>
                      <small className="text-info tw:font-semibold! tw:block! tw:mt-1!" style={{ fontSize: "11px" }}>
                        {selectedIndividualIds.length} contact(s) selected
                      </small>
                    </div>
                  )}

                  {targetMode === "CSV" && (
                    <div>
                      <div
                        className="tw:p-2.5! tw:text-center! border-2 tw:rounded-md! bg-light"
                        style={{ borderStyle: "dashed", borderColor: "#cbd5e1" }}
                      >
                        <FaFileImport size={18} className="text-info tw:mb-1!" />
                        <p className="tw:font-bold! text-dark small tw:mb-1!" style={{ fontSize: "11.5px" }}>Upload CSV / Excel with Email Addresses</p>
                        <input
                          type="file"
                          accept=".csv, .xlsx, .xls"
                          onChange={handleCsvUpload}
                          className="tw:hidden!"
                          id="emailModalCsvUpload"
                        />
                        <Label for="emailModalCsvUpload" className="btn btn-outline-info btn-sm tw:py-0.5! tw:px-4! tw:font-bold! tw:mb-0!" style={{ fontSize: "11px" }}>
                          Browse File
                        </Label>
                      </div>
                      {parsedCsvContacts.length > 0 && (
                        <div className="tw:mt-1.5! text-success small tw:font-semibold!" style={{ fontSize: "11px" }}>
                          <FaCheck size={10} className="tw:me-1!" />
                          {parsedCsvContacts.length} emails ready for broadcast!
                        </div>
                      )}
                    </div>
                  )}

                  {targetMode === "DIRECT" && (
                    <div>
                      <Input
                        type="textarea"
                        rows={2}
                        placeholder="Type or paste emails separated by commas or lines"
                        value={directEmailsText}
                        onChange={(e) => setDirectEmailsText(e.target.value)}
                        className="tw:font-mono!"
                        style={{ fontSize: "11px" }}
                      />
                      <small className="text-muted tw:block! tw:mt-0.5!" style={{ fontSize: "10.5px" }}>
                        {effectiveRecipientCount} valid email(s) entered
                      </small>
                    </div>
                  )}
                </div>

                <FormGroup className="tw:mb-2!">
                  <Label className="tw:font-bold! small text-dark tw:mb-1!">Email Template</Label>
                  <Input
                    type="select"
                    size="sm"
                    value={form.templateId}
                    onChange={(e) => handleTemplateChange(e.target.value)}
                  >
                    <option value="">-- Choose Template (Optional) --</option>
                    {templates.map(t => (
                      <option key={t._id || t.id} value={t._id || t.id}>{t.name}</option>
                    ))}
                  </Input>
                </FormGroup>

                <FormGroup className="tw:mb-0!">
                  <Label className="tw:font-bold! small text-dark tw:mb-1!">Schedule Dispatch</Label>
                  <div className="tw:flex! tw:gap-2! tw:mb-1.5!">
                    <Button
                      type="button"
                      size="sm"
                      color={form.scheduleType === "IMMEDIATE" ? "info" : "light"}
                      className={`tw:font-semibold! tw:py-1! tw:px-4! border ${form.scheduleType === "IMMEDIATE" ? "text-white" : "text-muted"}`}
                      style={{ fontSize: "11px" }}
                      onClick={() => setForm({ ...form, scheduleType: "IMMEDIATE" })}
                    >
                      Immediate Blast
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      color={form.scheduleType === "SCHEDULED" ? "info" : "light"}
                      className={`tw:font-semibold! tw:py-1! tw:px-4! border ${form.scheduleType === "SCHEDULED" ? "text-white" : "text-muted"}`}
                      style={{ fontSize: "11px" }}
                      onClick={() => setForm({ ...form, scheduleType: "SCHEDULED" })}
                    >
                      Schedule Later
                    </Button>
                  </div>
                  {form.scheduleType === "SCHEDULED" && (
                    <Input
                      type="datetime-local"
                      size="sm"
                      value={form.scheduledFor}
                      onChange={(e) => setForm({ ...form, scheduledFor: e.target.value })}
                      required
                    />
                  )}
                </FormGroup>
              </Col>

              {/* RIGHT COLUMN: EMAIL PREVIEW */}
              <Col xs={12} lg={5}>
                <div className="tw:rounded-lg! tw:p-2.5! tw:shadow-sm! border bg-white tw:h-full! tw:flex! tw:flex-col!">
                  <div className="border-bottom tw:pb-1.5! tw:mb-2!">
                    <span className="tw:font-bold! text-dark tw:block!" style={{ fontSize: "12px" }}>Inbox Snippet Preview</span>
                    <small className="text-muted" style={{ fontSize: "10px" }}>Live subscriber preview</small>
                  </div>

                  <div className="tw:grow! tw:p-2.5! tw:rounded-md! border" style={{ background: "#f8fafc" }}>
                    <div className="bg-white tw:p-2.5! tw:rounded-md! tw:shadow-xs! border">
                      <div className="tw:flex! tw:items-center! tw:gap-1.5! tw:mb-2! border-bottom tw:pb-1.5!">
                        <div className="tw:rounded-full! bg-primary text-white tw:flex! tw:items-center! tw:justify-center!" style={{ width: "24px", height: "24px", fontSize: "10px" }}>
                          BS
                        </div>
                        <div>
                          <strong className="text-dark tw:block!" style={{ fontSize: "11.5px" }}>{form.fromName}</strong>
                          <span className="text-muted" style={{ fontSize: "9.5px" }}>&lt;{form.fromEmail}&gt;</span>
                        </div>
                      </div>
                      <h6 className="tw:font-bold! text-dark tw:mb-1!" style={{ fontSize: "12px" }}>
                        {form.subject || "Subject line goes here"}
                      </h6>
                      <p className="text-muted small tw:mb-2!" style={{ fontSize: "10.5px" }}>
                        {form.previewText || "Inbox preview text snippet..."}
                      </p>
                      <div className="tw:p-2! bg-light tw:rounded-md! tw:text-center! small text-secondary" style={{ fontSize: "10.5px" }}>
                        HTML Template Body Content
                      </div>
                    </div>
                  </div>

                  <div className="tw:mt-2! tw:p-1.5! bg-light tw:rounded-md! tw:text-center! small text-muted border" style={{ fontSize: "11px" }}>
                    Target: <strong className="text-dark">{targetMode}</strong> · Recipients: <strong className="text-info">{effectiveRecipientCount.toLocaleString()}</strong> subscribers
                  </div>
                </div>
              </Col>
            </Row>
          </ModalBody>
          <ModalFooter className="bg-white tw:py-2! tw:px-4!">
            <Button color="secondary" outline size="sm" onClick={() => setModal(false)}>
              Cancel
            </Button>
            <Button color="info" type="submit" size="sm" disabled={btnLoading || effectiveRecipientCount === 0} className="tw:font-bold! tw:px-4! text-white">
              {btnLoading ? <Spinner size="sm" /> : (
                <>
                  <FaPaperPlane size={11} className="tw:me-1!" /> Start Email Broadcast ({effectiveRecipientCount.toLocaleString()})
                </>
              )}
            </Button>
          </ModalFooter>
        </Form>
      </Modal>
    </div>
  );
};

export default EmailCampaigns;
