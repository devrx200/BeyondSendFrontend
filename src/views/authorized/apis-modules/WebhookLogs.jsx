import { useState } from "react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table } from "@/components/ui/table";
import { Modal, ModalHeader, ModalBody, ModalFooter } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Row, Col } from "@/components/ui/grid";
import { InputGroup, InputGroupText, Input } from "@/components/ui/input";
import {
  History as FaHistory,
  Search as FaSearch,
  Redo as FaRedoAlt,
  Eye as FaEye,
  CircleCheck as FaCheckCircle,
  TriangleAlert as FaExclamationTriangle
} from "lucide-react";
import Swal from "sweetalert2";

const initialLogs = [
  {
    id: "WHL-501",
    event: "message.delivered",
    endpoint: "https://api.enterprise-client.com/webhooks/beyondsend",
    httpStatus: 200,
    attempts: 1,
    durationMs: 38,
    timestamp: "2026-09-23 23:28:12",
    requestBody: {
      event: "message.delivered",
      msgId: "msg_9011af28ec",
      channel: "WHATSAPP",
      recipient: "+919876512345",
      deliveredAt: "2026-09-23T23:28:12Z"
    },
    responseBody: '{"status":"received","ack":true}'
  },
  {
    id: "WHL-502",
    event: "inbound.message",
    endpoint: "https://crm.business.in/api/v1/whatsapp-events",
    httpStatus: 200,
    attempts: 1,
    durationMs: 54,
    timestamp: "2026-09-23 23:25:40",
    requestBody: {
      event: "inbound.message",
      from: "+919922114455",
      channel: "WHATSAPP",
      message: "Please share pricing for 50,000 SMS credits",
      timestamp: 1758650140
    },
    responseBody: '{"ok":true,"threadId":"CRM-8812"}'
  },
  {
    id: "WHL-503",
    event: "message.failed",
    endpoint: "https://api.enterprise-client.com/webhooks/beyondsend",
    httpStatus: 500,
    attempts: 3,
    durationMs: 420,
    timestamp: "2026-09-23 23:20:18",
    requestBody: {
      event: "message.failed",
      msgId: "msg_6014dd61aa",
      error: "ERR_UNALLOCATED_NUMBER"
    },
    responseBody: 'Internal Server Error: DB connection failed'
  }
];

const WebhookLogs = () => {
  const [logs, setLogs] = useState(initialLogs);
  const [search, setSearch] = useState("");
  const [selectedLog, setSelectedLog] = useState(null);

  const handleRetry = (log) => {
    Swal.fire({
      title: "Retrying Webhook Dispatch...",
      text: `Posting payload to ${log.endpoint}`,
      icon: "info",
      timer: 1200,
      showConfirmButton: false
    }).then(() => {
      setLogs((prev) =>
        prev.map((l) =>
          l.id === log.id ? { ...l, httpStatus: 200, attempts: l.attempts + 1 } : l
        )
      );
      Swal.fire("Dispatched", "Webhook re-sent successfully (HTTP 200).", "success");
    });
  };

  const filtered = logs.filter(
    (l) =>
      l.id.toLowerCase().includes(search.toLowerCase()) ||
      l.event.toLowerCase().includes(search.toLowerCase()) ||
      l.endpoint.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="telecom-module-wrapper">
      {/* ── HEADER ── */}
      <Card className="border-0 tw:shadow-sm! tw:rounded-2xl! tw:overflow-hidden! tw:mb-6!">
        <CardHeader
          className="border-0 tw:py-3.5! tw:px-6! text-white tw:flex! tw:flex-wrap! tw:justify-between! tw:items-center! tw:gap-4!"
        >
          <div className="tw:flex! tw:items-center! tw:gap-4!">
            <div
              className="tw:rounded-full! tw:flex! tw:items-center! tw:justify-center! bg-white bg-opacity-20"
              style={{ width: "44px", height: "44px" }}
            >
              <FaHistory size={20} className="text-white" />
            </div>
            <div>
              <h5 className="tw:font-bold! tw:mb-0! text-white">Webhook Delivery Logs</h5>
              <small className="text-white-50" style={{ fontSize: "12px" }}>
                Outbound HTTP webhook dispatch attempts, response latency, and automatic retry execution
              </small>
            </div>
          </div>
          <Badge color="light" className="text-dark tw:py-1.5! tw:px-4! tw:rounded-full! tw:font-semibold!">
            Auto-Retry: Exponential Backoff
          </Badge>
        </CardHeader>

        <CardBody className="tw:p-0!">
          <div className="tw:p-4! bg-light border-bottom">
            <Row className="grid-space-2 tw:items-center!">
              <Col xs={12} md={5}>
                <InputGroup size="sm">
                  <InputGroupText className="bg-white border-end-0 text-muted">
                    <FaSearch size={12} />
                  </InputGroupText>
                  <Input
                    placeholder="Search by ID, event or URL..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="border-start-0 bg-white"
                  />
                </InputGroup>
              </Col>
              <Col xs={12} md={7} className="tw:flex! tw:min-[768px]:justify-end! tw:gap-2! tw:flex-wrap!">
                <Badge color="primary" className="tw:py-1.5! tw:px-2.5! tw:rounded-full! tw:shadow-xs!">
                  Logged: {logs.length}
                </Badge>
                <Badge color="success" className="tw:py-1.5! tw:px-2.5! tw:rounded-full! tw:shadow-xs!">
                  Success Rate: 99.1%
                </Badge>
              </Col>
            </Row>
          </div>

          <div className="table-responsive">
            <Table hover striped className="tw:mb-0! tw:align-middle!">
              <thead className="table-light" style={{ fontSize: "11.5px", letterSpacing: "0.4px" }}>
                <tr>
                  <th style={{ width: "95px" }}>ID</th>
                  <th>Event Type</th>
                  <th>Destination Webhook URL</th>
                  <th>HTTP Code</th>
                  <th>Response Time</th>
                  <th>Attempts</th>
                  <th>Timestamp</th>
                  <th className="tw:text-center!" style={{ width: "120px" }}>Actions</th>
                </tr>
              </thead>
              <tbody style={{ fontSize: "13px" }}>
                {filtered.map((l) => (
                  <tr key={l.id}>
                    <td className="tw:font-bold! text-primary tw:font-mono!">{l.id}</td>
                    <td>
                      <code className="text-dark bg-light tw:px-2! tw:py-0.5! tw:rounded-md! border tw:font-mono!">
                        {l.event}
                      </code>
                    </td>
                    <td>
                      <small className="tw:font-mono! text-muted tw:truncate! tw:block!" style={{ maxWidth: "280px" }}>
                        {l.endpoint}
                      </small>
                    </td>
                    <td>
                      <span
                        className={`badge ${l.httpStatus === 200 ? "bg-success" : "bg-danger"} tw:font-mono!`}
                      >
                        {l.httpStatus} {l.httpStatus === 200 ? "OK" : "ERROR"}
                      </span>
                    </td>
                    <td className="small text-muted tw:font-mono!">{l.durationMs}ms</td>
                    <td>
                      <Badge color={l.attempts > 1 ? "warning" : "light"} className="text-dark">
                        {l.attempts}x
                      </Badge>
                    </td>
                    <td className="small text-muted">{l.timestamp}</td>
                    <td className="tw:text-center!">
                        <div className="tw:inline-flex! tw:gap-1.5! tw:items-center!">
                          <Button
                            size="sm"
                            color="light"
                            className="adm-icon-btn"
                            data-tt="View Payload Details"
                            onClick={() => setSelectedLog(l)}
                          >
                            <FaEye size={11} />
                          </Button>
                          <Button
                            size="sm"
                            color="light"
                            className="adm-icon-btn is-warning"
                            data-tt="Re-dispatch Webhook"
                            onClick={() => handleRetry(l)}
                          >
                            <FaRedoAlt size={10} />
                          </Button>
                        </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </div>
        </CardBody>
      </Card>

      {/* ── PAYLOAD MODAL ── */}
      <Modal isOpen={!!selectedLog} toggle={() => setSelectedLog(null)} centered size="md">
        <ModalHeader toggle={() => setSelectedLog(null)} className="bg-light">
          Webhook Dispatch Audit: {selectedLog?.id}
        </ModalHeader>
        <ModalBody className="tw:p-4! bg-dark">
          <small className="text-muted tw:block! tw:mb-1!">Outbound HTTP Request Body:</small>
          <pre className="text-white tw:mb-4! tw:font-mono! tw:p-2! tw:rounded-md! bg-black" style={{ fontSize: "11.5px" }}>
            {JSON.stringify(selectedLog?.requestBody, null, 2)}
          </pre>
          <small className="text-muted tw:block! tw:mb-1!">Server Response Body:</small>
          <pre className="text-success tw:mb-0! tw:font-mono! tw:p-2! tw:rounded-md! bg-black" style={{ fontSize: "11.5px" }}>
            {selectedLog?.responseBody}
          </pre>
        </ModalBody>
      </Modal>
    </div>
  );
};

export default WebhookLogs;
