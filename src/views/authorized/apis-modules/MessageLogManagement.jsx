import { useState, useEffect } from "react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table } from "@/components/ui/table";
import { Modal, ModalHeader, ModalBody, ModalFooter } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Row, Col } from "@/components/ui/grid";
import { InputGroup, InputGroupText, Input } from "@/components/ui/input";
import {
  List as FaListUl,
  Search as FaSearch,
  Eye as FaEye,
  Mail as FaEnvelope,
  MessageSquare as FaCommentAlt,
  CheckCheck as FaCheckDouble,
  CircleX as FaTimesCircle,
  Clock as FaClock
} from "lucide-react";
import {
  WhatsappMark as FaWhatsapp
} from "@/components/common/BrandMarks";
import apiClient from "@apiService";
import { PageLoader } from "@/components";

const MessageLogManagement = () => {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [channelFilter, setChannelFilter] = useState("ALL");
  const [selectedLog, setSelectedLog] = useState(null);

  const fetchLogs = async () => {
    try {
      setLoading(true);
      const res = await apiClient.get("/telecom-reports/logs");
      const list = res?.data?.data || res?.data || [];
      setLogs(Array.isArray(list) ? list : []);
    } catch (err) {
      console.error("Fetch message logs failed:", err);
      setLogs([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, []);

  const getChannelBadge = (ch) => {
    switch (ch) {
      case "WHATSAPP":
        return <Badge color="success" pill className="tw:px-2! tw:py-0.5!"><FaWhatsapp className="tw:me-1!" /> WhatsApp</Badge>;
      case "EMAIL":
        return <Badge color="info" pill className="tw:px-2! tw:py-0.5!"><FaEnvelope className="tw:me-1!" /> Email</Badge>;
      case "SMS":
        return <Badge color="primary" pill className="tw:px-2! tw:py-0.5!"><FaCommentAlt className="tw:me-1!" /> SMS</Badge>;
      default:
        return <Badge color="secondary" pill className="tw:px-2! tw:py-0.5!">{ch}</Badge>;
    }
  };

  const filtered = logs.filter((l) => {
    const matchSearch =
      (l.recipient || "").includes(search) ||
      (l.msgId || l._id || "").includes(search) ||
      (l.senderId || "").includes(search);
    const matchCh = channelFilter === "ALL" || l.channel === channelFilter;
    return matchSearch && matchCh;
  });

  return (
    <div className="telecom-module-wrapper">
      {/* ── HEADER ── */}
      <Card className="adm-card tw:mb-6!">
        <CardHeader className="adm-card-header tw:flex! tw:flex-wrap! tw:justify-between! tw:items-center! tw:gap-4!">
          <div className="tw:flex! tw:items-center! tw:gap-4!">
            <div
              className="tw:rounded-full! tw:flex! tw:items-center! tw:justify-center! bg-white bg-opacity-20"
              style={{ width: "44px", height: "44px" }}
            >
              <FaListUl size={20} className="text-white" />
            </div>
            <div>
              <h4 className="adm-page-title tw:mb-0! text-white">Live Message & Delivery Logs</h4>
              <p className="adm-page-subtitle tw:mb-0! text-white-50">
                Audit trail, delivery receipts (DLR), telco response codes, and error traces
              </p>
            </div>
          </div>
          <Button
            color="light"
            size="sm"
            className="tw:font-bold! tw:shadow-xs! tw:px-4!"
            onClick={fetchLogs}
          >
            Refresh Stream
          </Button>
        </CardHeader>
      </Card>

      {/* ── MAIN TABLE CARD ── */}
      <Card className="border-0 tw:shadow-sm! tw:rounded-2xl! tw:overflow-hidden! tw:mb-6!">
        <CardBody className="tw:p-0!">
          <div className="tw:p-4! bg-light border-bottom">
            <Row className="grid-space-2 tw:items-center!">
              <Col xs={12} md={4}>
                <InputGroup size="sm">
                  <InputGroupText className="bg-white border-end-0 text-muted">
                    <FaSearch size={12} />
                  </InputGroupText>
                  <Input
                    placeholder="Search by recipient phone, email or msg_id..."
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
                  value={channelFilter}
                  onChange={(e) => setChannelFilter(e.target.value)}
                  className="bg-white tw:font-semibold!"
                >
                  <option value="ALL">All Channels</option>
                  <option value="WHATSAPP">WhatsApp</option>
                  <option value="SMS">SMS DLT</option>
                  <option value="EMAIL">Email</option>
                </Input>
              </Col>
              <Col xs={12} md={5} className="tw:flex! tw:min-[768px]:justify-end! tw:gap-2! tw:flex-wrap!">
                <Badge color="primary" className="tw:py-1.5! tw:px-2.5! tw:rounded-full! tw:shadow-xs!">
                  Active Log Stream: {filtered.length}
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
                    <th style={{ width: "125px" }}>Message ID</th>
                    <th>Channel</th>
                    <th>Recipient</th>
                    <th>Sender CLI / Header</th>
                    <th>Status</th>
                    <th>Cost</th>
                    <th>Timestamp</th>
                    <th className="tw:text-center!" style={{ width: "90px" }}>Inspect</th>
                  </tr>
                </thead>
                <tbody style={{ fontSize: "13px" }}>
                  {filtered.map((l, idx) => (
                    <tr key={l._id || l.msgId || idx}>
                      <td className="tw:font-mono! text-primary tw:font-bold! small">
                        {l.msgId || (l._id ? l._id.slice(-10) : `msg_${idx}`)}
                      </td>
                      <td>{getChannelBadge(l.channel)}</td>
                      <td className="tw:font-bold! tw:font-mono! text-dark">{l.recipient}</td>
                      <td className="small text-muted tw:font-mono!">{l.senderId}</td>
                      <td>
                        <Badge
                          color={l.status === "DELIVERED" ? "success" : l.status === "FAILED" ? "danger" : "info"}
                          pill
                          className="tw:px-2! tw:py-0.5!"
                        >
                          {l.status}
                        </Badge>
                      </td>
                      <td className="small tw:font-mono!">{l.creditsCost || l.costCredits || 1.0} cr</td>
                      <td className="small text-muted">{l.timestamp || (l.date ? new Date(l.date).toLocaleString() : "Just now")}</td>
                      <td className="tw:text-center!">
                        <Button
                          size="sm"
                          color="light"
                          className="adm-icon-btn"
                          data-tt="View Raw DLR"
                          onClick={() => setSelectedLog(l)}
                        >
                          <FaEye size={12} />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </div>
        </CardBody>
      </Card>

      {/* ── INSPECT MODAL ── */}
      <Modal isOpen={!!selectedLog} toggle={() => setSelectedLog(null)} size="lg" centered>
        <ModalHeader toggle={() => setSelectedLog(null)} className="bg-light">
          Delivery Receipt (DLR) Payload: {selectedLog?.msgId || selectedLog?._id}
        </ModalHeader>
        <ModalBody className="tw:p-6! bg-dark">
          <pre className="text-success tw:font-mono! tw:mb-0!" style={{ fontSize: "12px", maxHeight: "380px", overflowY: "auto" }}>
            {JSON.stringify(selectedLog?.payload || selectedLog, null, 2)}
          </pre>
        </ModalBody>
        <ModalFooter>
          <Button color="secondary" onClick={() => setSelectedLog(null)}>
            Close
          </Button>
        </ModalFooter>
      </Modal>
    </div>
  );
};

export default MessageLogManagement;
