import { useState, useEffect } from "react";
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
  PhoneCall as FaPhoneAlt,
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
  Send as FaPaperPlane
} from "lucide-react";
import apiClient from "@apiService";
import { useToast, ToastContainer, wpSwal } from "../../../utilities/WPToast";
import { PageLoader } from "@/components";

const VoiceCampaigns = () => {
  const { toasts, toast } = useToast();

  const [campaigns, setCampaigns] = useState([]);
  const [lists, setLists] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [btnLoading, setBtnLoading] = useState(false);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [modal, setModal] = useState(false);

  const [form, setForm] = useState({
    name: "",
    callerId: "+911145678900",
    templateId: "",
    listId: "",
    audienceName: "",
    totalRecipients: 0,
    scheduleType: "IMMEDIATE",
    scheduledFor: new Date().toISOString().slice(0, 16),
    ttsText: ""
  });

  const fetchData = async () => {
    try {
      setLoading(true);
      const [cmpRes, listRes, tplRes] = await Promise.all([
        apiClient.get("/voice/campaigns/list"),
        apiClient.get("/contact-lists/list", { params: { channel: "VOICE" } }).catch(() => apiClient.get("/contact-lists/list")),
        apiClient.get("/voice/templates/list").catch(() => ({ data: [] }))
      ]);

      const cmpData = cmpRes?.data?.data || cmpRes?.data || [];
      const listData = listRes?.data?.data || listRes?.data || [];
      const tplData = tplRes?.data?.data || tplRes?.data || [];

      setCampaigns(Array.isArray(cmpData) ? cmpData : []);
      setLists(Array.isArray(listData) ? listData : []);
      setTemplates(Array.isArray(tplData) ? tplData : []);
    } catch (err) {
      console.error("Fetch Voice campaigns error:", err);
      toast.error(err?.response?.data?.message || "Failed to load Voice campaigns");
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

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      toast.warning("Campaign name is required");
      return;
    }
    if (!form.listId && lists.length > 0) {
      toast.warning("Please select a target Audience Group");
      return;
    }

    try {
      setBtnLoading(true);
      const res = await apiClient.post("/voice/campaigns/create", {
        name: form.name.trim(),
        callerId: form.callerId,
        templateId: form.templateId || undefined,
        audienceName: form.audienceName || "Voice Audience",
        listId: form.listId || undefined,
        totalRecipients: Number(form.totalRecipients) || 500,
        scheduleType: form.scheduleType,
        scheduledFor: form.scheduleType === "SCHEDULED" ? form.scheduledFor : undefined,
        ttsText: form.ttsText || "Voice automated notification."
      });

      toast.success(res?.data?.message || "Voice campaign created successfully");
      setModal(false);
      setForm({
        name: "",
        callerId: "+911145678900",
        templateId: "",
        listId: "",
        audienceName: "",
        totalRecipients: 0,
        scheduleType: "IMMEDIATE",
        scheduledFor: new Date().toISOString().slice(0, 16),
        ttsText: ""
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
      const res = await apiClient.patch(`/voice/campaigns/toggle-status/${id}`, { status: nextStatus });
      toast.success(res?.data?.message || `Voice Campaign ${nextStatus.toLowerCase()}`);
      fetchData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Status toggle failed");
    }
  };

  const handleDelete = async (id, name) => {
    const isConfirmed = await wpSwal.confirm(
      "Delete Voice Campaign?",
      `Are you sure you want to remove '${name}'?`
    );
    if (!isConfirmed) return;

    try {
      const res = await apiClient.delete(`/voice/campaigns/delete/${id}`);
      toast.success(res?.data?.message || "Voice Campaign deleted");
      fetchData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Deletion failed");
    }
  };

  const filtered = campaigns.filter(c => {
    const matchesSearch = (c.name || "").toLowerCase().includes(search.toLowerCase()) ||
                          (c.callerId || "").toLowerCase().includes(search.toLowerCase());
    const matchesStatus = statusFilter === "ALL" || c.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const totalDelivered = campaigns.reduce((acc, c) => acc + (c.deliveredCount || 0), 0);

  return (
    <div className="telecom-module-wrapper">
      <ToastContainer toasts={toasts} onRemove={toast.remove} />

      {/* HEADER */}
      <Card className="adm-card tw:mb-6! border-0 tw:shadow-sm!">
        <CardHeader className="adm-card-header tw:flex! tw:flex-wrap! tw:justify-between! tw:items-center! tw:gap-4! tw:p-6!">
          <div className="tw:flex! tw:items-center! tw:gap-4!">
            <div
              className="tw:rounded-full! tw:flex! tw:items-center! tw:justify-center! bg-white bg-opacity-20 border border-white border-opacity-25"
              style={{ width: "52px", height: "52px" }}
            >
              <FaPhoneAlt size={24} className="text-white" />
            </div>
            <div>
              <h3 className="adm-page-title tw:mb-1! text-white tw:font-bold!">Voice / OBD Bulk Campaigns</h3>
              <p className="adm-page-subtitle tw:mb-0! text-white-50" style={{ fontSize: "13.5px" }}>
                Outbound Dialer (OBD), automated voice broadcasting, interactive IVR surveys, and subscriber list dispatch
              </p>
            </div>
          </div>
          <div className="tw:flex! tw:gap-2!">
            <Button
              color="light"
              className="tw:font-bold! tw:shadow! tw:px-3.5! tw:flex! tw:items-center! tw:gap-2! text-dark"
              onClick={() => {
                if (lists.length > 0 && !form.listId) {
                  handleListChange(lists[0]._id);
                }
                setModal(true);
              }}
            >
              <FaPlus size={12} className="text-success" /> Launch Voice Campaign
            </Button>
          </div>
        </CardHeader>
      </Card>

      {/* STATS STRIP */}
      <Row className="grid-space-4 tw:mb-6!">
        <Col xs={12} sm={6} md={3}>
          <Card className="border-0 tw:shadow-sm! tw:rounded-2xl! tw:h-full! bg-white">
            <CardBody className="tw:p-3.5! tw:flex! tw:items-center! tw:justify-between!">
              <div>
                <span className="text-muted small tw:font-semibold! tw:uppercase!">Total Campaigns</span>
                <h3 className="tw:font-bold! text-dark tw:mb-0! tw:mt-1!">{campaigns.length}</h3>
                <small className="text-success tw:font-semibold!"><FaCheck size={10} className="tw:me-1!" />OBD Active</small>
              </div>
              <div className="tw:rounded-lg! bg-success bg-opacity-10 tw:p-4! text-success">
                <FaPhoneAlt size={24} />
              </div>
            </CardBody>
          </Card>
        </Col>

        <Col xs={12} sm={6} md={3}>
          <Card className="border-0 tw:shadow-sm! tw:rounded-2xl! tw:h-full! bg-white">
            <CardBody className="tw:p-3.5! tw:flex! tw:items-center! tw:justify-between!">
              <div>
                <span className="text-muted small tw:font-semibold! tw:uppercase!">Connected Calls</span>
                <h3 className="tw:font-bold! text-dark tw:mb-0! tw:mt-1!">{totalDelivered.toLocaleString()}</h3>
                <small className="text-primary tw:font-semibold!"><FaCheckCircle size={10} className="tw:me-1!" />Answered by user</small>
              </div>
              <div className="tw:rounded-lg! bg-primary bg-opacity-10 tw:p-4! text-primary">
                <FaChartBar size={24} />
              </div>
            </CardBody>
          </Card>
        </Col>

        <Col xs={12} sm={6} md={3}>
          <Card className="border-0 tw:shadow-sm! tw:rounded-2xl! tw:h-full! bg-white">
            <CardBody className="tw:p-3.5! tw:flex! tw:items-center! tw:justify-between!">
              <div>
                <span className="text-muted small tw:font-semibold! tw:uppercase!">Caller ID Header</span>
                <h3 className="tw:font-bold! text-dark tw:mb-0! tw:mt-1!">PRI / SIP Trunk</h3>
                <small className="text-info tw:font-semibold!">CLI Verified</small>
              </div>
              <div className="tw:rounded-lg! bg-info bg-opacity-10 tw:p-4! text-info">
                <FaPhoneAlt size={24} />
              </div>
            </CardBody>
          </Card>
        </Col>

        <Col xs={12} sm={6} md={3}>
          <Card className="border-0 tw:shadow-sm! tw:rounded-2xl! tw:h-full! bg-white">
            <CardBody className="tw:p-3.5! tw:flex! tw:items-center! tw:justify-between!">
              <div>
                <span className="text-muted small tw:font-semibold! tw:uppercase!">Audience Groups</span>
                <h3 className="tw:font-bold! text-dark tw:mb-0! tw:mt-1!">{lists.length} Groups</h3>
                <small className="text-secondary tw:font-semibold!">Voice call lists</small>
              </div>
              <div className="tw:rounded-lg! bg-warning bg-opacity-10 tw:p-4! text-warning">
                <FaUsers size={24} />
              </div>
            </CardBody>
          </Card>
        </Col>
      </Row>

      {/* TABLE */}
      <Card className="border-0 tw:shadow-sm! tw:rounded-2xl! tw:overflow-hidden! tw:mb-6!">
        <CardBody className="tw:p-0!">
          <div className="tw:p-4! bg-light border-bottom">
            <Row className="grid-space-2 tw:items-center!">
              <Col xs={12} md={5}>
                <InputGroup size="sm">
                  <InputGroupText className="bg-white border-end-0 text-muted">
                    <FaSearch size={12} />
                  </InputGroupText>
                  <Input
                    placeholder="Search Voice campaigns by name or caller ID..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="border-start-0 bg-white"
                  />
                </InputGroup>
              </Col>
              <Col xs={6} md={3}>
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
              <Col xs={6} md={4} className="tw:flex! tw:justify-end! tw:gap-2!">
                <Button color="light" size="sm" className="border" onClick={fetchData}>
                  <FaSyncAlt size={11} className="tw:me-1!" /> Refresh
                </Button>
              </Col>
            </Row>
          </div>

          <div className="table-responsive">
            {loading ? (
              <PageLoader inline={true} />
            ) : (
              <Table hover striped className="tw:mb-0! tw:align-middle!">
                <thead className="table-light" style={{ fontSize: "11.5px", letterSpacing: "0.4px" }}>
                  <tr>
                    <th style={{ width: "35px" }}>#</th>
                    <th>Campaign & Caller CLI</th>
                    <th>Target Audience Group</th>
                    <th>Call Connection Progress</th>
                    <th>Schedule</th>
                    <th>Status</th>
                    <th className="tw:text-center!" style={{ width: "130px" }}>Actions</th>
                  </tr>
                </thead>
                <tbody style={{ fontSize: "13px" }}>
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="tw:text-center! tw:py-12! text-muted">
                        <div className="tw:py-6!">
                          <FaPhoneAlt size={40} className="text-success tw:opacity-50! tw:mb-4!" />
                          <h6 className="tw:font-bold! text-dark">No Voice Campaigns Found</h6>
                          <p className="text-muted small tw:mb-4!">
                            Launch your first Outbound Dialer (OBD) voice broadcast campaign.
                          </p>
                          <Button color="success" size="sm" onClick={() => setModal(true)}>
                            <FaPlus size={11} className="tw:me-1!" /> Create Voice Campaign
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    filtered.map((c, idx) => {
                      const total = c.totalRecipients || 1;
                      const delivered = c.deliveredCount || 0;
                      const progressPct = Math.min(100, Math.round((delivered / total) * 100));

                      return (
                        <tr key={c._id || idx}>
                          <td className="text-muted small">{idx + 1}</td>
                          <td>
                            <div className="tw:font-bold! text-dark tw:flex! tw:items-center! tw:gap-1.5!">
                              <FaPhoneAlt size={12} className="text-success" />
                              {c.name}
                            </div>
                            <small className="text-muted tw:block! tw:font-mono!" style={{ fontSize: "11px" }}>
                              CLI: {c.callerId || "+911145678900"}
                            </small>
                          </td>
                          <td>
                            <Badge color="light" className="border text-dark tw:py-1! tw:px-2! tw:font-semibold!">
                              <FaUsers size={10} className="tw:me-1! text-primary" />
                              {c.audienceName || (c.listId?.name) || "Voice Audience"}
                            </Badge>
                            <small className="text-muted tw:block! tw:mt-0.5!" style={{ fontSize: "11px" }}>
                              {total.toLocaleString()} numbers
                            </small>
                          </td>
                          <td style={{ minWidth: "160px" }}>
                            <div className="tw:flex! tw:justify-between! small tw:mb-1!">
                              <span className="tw:font-semibold! text-dark">{delivered.toLocaleString()} calls</span>
                              <span className="text-muted">{progressPct}%</span>
                            </div>
                            <Progress value={progressPct} color="success" style={{ height: "6px" }} className="tw:rounded-full!" />
                          </td>
                          <td>
                            <span className="text-secondary small">
                              {c.scheduleType === "IMMEDIATE" ? "Immediate Blast" : (
                                <>
                                  <FaClock size={10} className="tw:me-1! text-warning" />
                                  {c.scheduledFor ? new Date(c.scheduledFor).toLocaleString() : "Scheduled"}
                                </>
                              )}
                            </span>
                          </td>
                          <td>
                            <Badge
                              color={
                                c.status === "RUNNING" ? "success" :
                                (c.status === "COMPLETED" ? "primary" :
                                (c.status === "PAUSED" ? "warning" : "secondary"))
                              }
                              className="tw:py-1! tw:px-2! tw:rounded-full! tw:font-mono!"
                              style={{ fontSize: "10.5px" }}
                            >
                              {c.status || "COMPLETED"}
                            </Badge>
                          </td>
                          <td className="tw:text-center!">
                            <div className="tw:inline-flex! tw:gap-1.5! tw:items-center!">
                              {c.status !== "COMPLETED" && (
                                <Button
                                  size="sm"
                                  color="light"
                                  className="border tw:px-2! tw:py-0.5! text-secondary"
                                  title={c.status === "RUNNING" ? "Pause Campaign" : "Resume Campaign"}
                                  onClick={() => handleToggleStatus(c._id, c.status)}
                                >
                                  {c.status === "RUNNING" ? <FaPause size={10} /> : <FaPlay size={10} />}
                                </Button>
                              )}
                              <Button
                                size="sm"
                                color="light"
                                className="border tw:px-2! tw:py-0.5! text-danger"
                                title="Delete Campaign"
                                onClick={() => handleDelete(c._id, c.name)}
                              >
                                <FaTrash size={10} />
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

      {/* LAUNCH VOICE MODAL */}
      <Modal isOpen={modal} toggle={() => setModal(false)} centered size="md">
        <ModalHeader toggle={() => setModal(false)} className="bg-dark text-white">
          <FaPhoneAlt className="tw:me-2! text-success" /> Launch New Voice Broadcast Campaign
        </ModalHeader>
        <Form onSubmit={handleCreate}>
          <ModalBody className="tw:p-6! bg-light">
            <FormGroup>
              <Label className="tw:font-bold! small text-dark">Campaign Name *</Label>
              <Input
                placeholder="e.g. Appointment Reminder Voice Broadcast"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />
            </FormGroup>

            <FormGroup>
              <Label className="tw:font-bold! small text-dark">Caller ID (CLI Number)</Label>
              <Input
                value={form.callerId}
                onChange={(e) => setForm({ ...form, callerId: e.target.value })}
                required
              />
            </FormGroup>

            <FormGroup>
              <Label className="tw:font-bold! small text-dark">Select Target Audience Group *</Label>
              <Input
                type="select"
                value={form.listId}
                onChange={(e) => handleListChange(e.target.value)}
                required
              >
                <option value="">-- Choose Target Audience List --</option>
                {lists.map(l => (
                  <option key={l._id} value={l._id}>{l.name} ({l.totalContacts || 0} contacts)</option>
                ))}
              </Input>
            </FormGroup>

            <FormGroup>
              <Label className="tw:font-bold! small text-dark">Voice Template</Label>
              <Input
                type="select"
                value={form.templateId}
                onChange={(e) => setForm({ ...form, templateId: e.target.value })}
              >
                <option value="">-- Choose Template (Optional) --</option>
                {templates.map(t => (
                  <option key={t._id || t.id} value={t._id || t.id}>{t.name}</option>
                ))}
              </Input>
            </FormGroup>

            <FormGroup className="tw:mb-0!">
              <Label className="tw:font-bold! small text-dark">Text-to-Speech (TTS) Message</Label>
              <Input
                type="textarea"
                rows={3}
                placeholder="Message read by AI automated voice..."
                value={form.ttsText}
                onChange={(e) => setForm({ ...form, ttsText: e.target.value })}
              />
            </FormGroup>
          </ModalBody>
          <ModalFooter className="bg-white">
            <Button color="secondary" outline onClick={() => setModal(false)}>
              Cancel
            </Button>
            <Button color="success" type="submit" disabled={btnLoading} className="tw:font-bold! tw:px-6!">
              {btnLoading ? <Spinner size="sm" /> : (
                <>
                  <FaPaperPlane size={12} className="tw:me-1.5!" /> Start Voice Broadcast
                </>
              )}
            </Button>
          </ModalFooter>
        </Form>
      </Modal>
    </div>
  );
};

export default VoiceCampaigns;
