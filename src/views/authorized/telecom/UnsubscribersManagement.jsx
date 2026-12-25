import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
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
  UserRoundX as FaUserSlash,
  Plus as FaPlus,
  Search as FaSearch,
  Trash as FaTrash,
  Ban as FaBan
} from "lucide-react";
import apiClient from "@apiService";
import { useToast, ToastContainer, wpSwal } from "../../../utilities/WPToast";
import { PageLoader } from "@/components";


const UnsubscribersManagement = () => {
  const { toasts, toast } = useToast();
  const [searchParams] = useSearchParams();
  const channelParam = searchParams.get("channel");

  const [unsubs, setUnsubs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [btnLoading, setBtnLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [channelFilter, setChannelFilter] = useState(() => (channelParam ? channelParam.toUpperCase() : "ALL"));
  const [modal, setModal] = useState(false);

  const [form, setForm] = useState({
    identifier: "",
    channel: channelParam ? channelParam.toUpperCase() : "ALL",
    type: "UNSUBSCRIBE",
    reason: "Manual Request"
  });

  useEffect(() => {
    if (channelParam) {
      setChannelFilter(channelParam.toUpperCase());
      setForm((prev) => ({ ...prev, channel: channelParam.toUpperCase() }));
    } else {
      setChannelFilter("ALL");
    }
  }, [channelParam]);

  const fetchSuppressions = async () => {
    try {
      setLoading(true);
      const res = await apiClient.get("/suppressions/list");
      const data = res?.data?.data || res?.data || [];

      setUnsubs(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Fetch suppressions error:", err);
      toast.error(err?.response?.data?.message || "Failed to load suppression records");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSuppressions();
  }, []);

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!form.identifier.trim()) {
      toast.warning("Phone number or Email address is required");
      return;
    }

    try {
      setBtnLoading(true);
      const res = await apiClient.post("/suppressions/create", form);
      toast.success(res?.data?.message || "Added to suppression list");
      setModal(false);
      setForm({ identifier: "", channel: "ALL", type: "UNSUBSCRIBE", reason: "Manual Request" });
      fetchSuppressions();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to add suppression");
    } finally {
      setBtnLoading(false);
    }
  };

  const handleRemove = async (id, identifier) => {
    const isConfirmed = await wpSwal.confirm(
      "Remove from Suppression?",
      `Re-enable message delivery to '${identifier}'?`
    );
    if (!isConfirmed) return;

    try {
      const res = await apiClient.delete(`/suppressions/delete/${id}`);
      toast.success(res?.data?.message || "Removed from suppression list");
      fetchSuppressions();
    } catch (err) {
      toast.error("Failed to remove suppression");
    }
  };

  const filtered = unsubs.filter((u) => {
    const matchSearch =
      (u.identifier || "").toLowerCase().includes(search.toLowerCase()) ||
      (u.channel || "").toLowerCase().includes(search.toLowerCase()) ||
      (u.reason || "").toLowerCase().includes(search.toLowerCase());
    const matchChannel =
      channelFilter === "ALL" || (u.channel || "ALL").toUpperCase() === channelFilter;
    return matchSearch && matchChannel;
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
              <FaUserSlash size={20} className="text-white" />
            </div>
            <div>
              <h4 className="adm-page-title tw:mb-0! text-white">Suppression & Opt-Out Registry</h4>
              <p className="adm-page-subtitle tw:mb-0! text-white-50">
                Automated opt-outs, DND blacklist, and hard bounce suppression firewall
              </p>
            </div>
          </div>
          <Button
            color="primary"
            className="tw:font-bold! tw:shadow-sm! tw:px-3.5! tw:flex! tw:items-center! tw:gap-1.5!"
            onClick={() => setModal(true)}
          >
            <FaPlus size={12} /> Add Contact to Suppression
          </Button>
        </CardHeader>
      </Card>

      {/* ── MAIN TABLE CARD ── */}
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
                    placeholder="Search blocked contact, channel or reason..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="border-start-0 bg-white"
                  />
                </InputGroup>
              </Col>
              <Col xs={12} sm={6} md={3}>
                <Input
                  type="select"
                  size="sm"
                  className="bg-white"
                  value={channelFilter}
                  onChange={(e) => setChannelFilter(e.target.value)}
                >
                  <option value="ALL">All Channels</option>
                  <option value="WHATSAPP">WhatsApp</option>
                  <option value="SMS">SMS</option>
                  <option value="RCS">RCS</option>
                  <option value="VOICE">Voice</option>
                  <option value="EMAIL">Email</option>
                </Input>
              </Col>
              <Col xs={12} sm={6} md={4} className="tw:flex! tw:min-[576px]:justify-end! tw:gap-2! tw:flex-wrap!">
                <Badge color="danger" className="tw:py-1.5! tw:px-2.5! tw:rounded-full! tw:shadow-xs!">
                  Showing {filtered.length} / {unsubs.length} Suppressed
                </Badge>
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
                    <th style={{ width: "40px" }}>#</th>
                    <th>Suppressed Identifier</th>
                    <th>Channel</th>
                    <th>Type</th>
                    <th>Opt-Out Reason</th>
                    <th>Added Date</th>
                    <th className="tw:text-center!" style={{ width: "120px" }}>Actions</th>
                  </tr>
                </thead>
                <tbody style={{ fontSize: "13px" }}>
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="tw:text-center! tw:py-12! text-muted">
                        No suppressed contacts found matching query.
                      </td>
                    </tr>
                  ) : (
                    filtered.map((u, idx) => (
                      <tr key={u._id || idx}>
                        <td className="text-muted small">{idx + 1}</td>
                        <td className="tw:font-bold! tw:font-mono! text-dark">
                          {u.identifier}
                        </td>
                        <td>
                          <Badge color="secondary" pill className="tw:px-2! tw:py-0.5!">
                            {u.channel || "ALL"}
                          </Badge>
                        </td>
                        <td>
                          <span className="badge bg-danger bg-opacity-10 text-danger tw:font-semibold!">
                            {u.type || "UNSUBSCRIBE"}
                          </span>
                        </td>
                        <td className="small text-muted">{u.reason || "Opt-out"}</td>
                        <td className="small text-muted">
                          {u.createdAt ? new Date(u.createdAt).toLocaleDateString() : "—"}
                        </td>
                        <td className="tw:text-center!">
                          <Button
                            size="sm"
                            color="light"
                            className="border tw:px-2.5! tw:py-1! tw:font-semibold!"
                            data-tt="Remove from blacklist"
                            onClick={() => handleRemove(u._id, u.identifier)}
                          >
                            <FaTrash size={11} className="tw:me-1!" /> Re-enable
                          </Button>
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

      {/* ── ADD MODAL ── */}
      <Modal isOpen={modal} toggle={() => setModal(false)} centered>
        <ModalHeader
          toggle={() => setModal(false)}
          className="text-white bg-dark"
        >
          Add Contact to Global Suppression
        </ModalHeader>
        <Form onSubmit={handleAdd}>
          <ModalBody className="tw:p-6! bg-light">
            <FormGroup>
              <Label className="tw:font-bold! small text-dark">Contact Phone or Email *</Label>
              <Input
                placeholder="e.g. +919876543210 or user@example.com"
                value={form.identifier}
                onChange={(e) => setForm({ ...form, identifier: e.target.value })}
                required
              />
            </FormGroup>
            <Row>
              <Col md={6}>
                <FormGroup>
                  <Label className="tw:font-bold! small text-dark">Channel Scope</Label>
                  <Input
                    type="select"
                    value={form.channel}
                    onChange={(e) => setForm({ ...form, channel: e.target.value })}
                  >
                    <option value="ALL">All Channels</option>
                    <option value="WHATSAPP">WhatsApp</option>
                    <option value="SMS">SMS</option>
                    <option value="EMAIL">Email</option>
                    <option value="VOICE">Voice</option>
                  </Input>
                </FormGroup>
              </Col>
              <Col md={6}>
                <FormGroup>
                  <Label className="tw:font-bold! small text-dark">Suppression Category</Label>
                  <Input
                    type="select"
                    value={form.type}
                    onChange={(e) => setForm({ ...form, type: e.target.value })}
                  >
                    <option value="UNSUBSCRIBE">User Opt-Out (STOP)</option>
                    <option value="HARD_BOUNCE">Hard Bounce / Invalid</option>
                    <option value="SPAM_COMPLAINT">Spam Complaint</option>
                    <option value="MANUAL_BLOCK">Manual Administrator Block</option>
                  </Input>
                </FormGroup>
              </Col>
            </Row>
            <FormGroup className="tw:mb-0!">
              <Label className="tw:font-bold! small text-dark">Reason / Notes</Label>
              <Input
                placeholder="e.g. Customer requested unsubscribe via support"
                value={form.reason}
                onChange={(e) => setForm({ ...form, reason: e.target.value })}
              />
            </FormGroup>
          </ModalBody>
          <ModalFooter className="bg-white">
            <Button color="secondary" outline onClick={() => setModal(false)}>
              Cancel
            </Button>
            <Button
              color="danger"
              type="submit"
              disabled={btnLoading}
            >
              {btnLoading ? <Spinner size="sm" /> : "Block & Suppress"}
            </Button>
          </ModalFooter>
        </Form>
      </Modal>
    </div>
  );
};

export default UnsubscribersManagement;
