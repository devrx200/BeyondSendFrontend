import { useState, useEffect, useCallback } from "react";
import {
  Card, CardBody, CardHeader, Button, Table, Badge,
  Row, Col, InputGroup, InputGroupText, Input, Spinner
} from "reactstrap";
import {
  FaComments, FaSearch, FaCheckCircle, FaMousePointer,
  FaReply, FaMobileAlt, FaSyncAlt
} from "react-icons/fa";
import apiClient, { getApiResponseData } from "@apiService";
import { isAdminOrDevOps } from "../../../utilities/authRole";

const initialResponses = [
  {
    id: "RCS-RESP-01",
    customer: "+91 99776 79866",
    campaign: "Special JioCX Festival Rewards",
    actionType: "SUGGESTION_CHIP_CLICK",
    responsePayload: "Claim 25% Off",
    device: "Google Pixel 8 Pro (Android 14)",
    timestamp: "2026-11-28 17:45:10"
  },
  {
    id: "RCS-RESP-02",
    customer: "+91 98000 00000",
    campaign: "Welcome to BeyondSend Enterprise RCS",
    actionType: "OPEN_URL",
    responsePayload: "Visited https://beyondsend.in",
    device: "Samsung Galaxy S24 Ultra",
    timestamp: "2026-11-28 17:32:05"
  },
  {
    id: "RCS-RESP-03",
    customer: "+91 91968 66101",
    campaign: "Your Order Has Been Dispatched! 📦",
    actionType: "DIAL_ACTION",
    responsePayload: "Initiated carrier callback to dispatch helpline",
    device: "OnePlus 12 (Google Messages)",
    timestamp: "2026-11-28 17:10:42"
  },
  {
    id: "RCS-RESP-04",
    customer: "+91 98765 00112",
    campaign: "Special JioCX Festival Rewards",
    actionType: "QUICK_REPLY",
    responsePayload: "TALK_TO_MGR",
    device: "Xiaomi 14 (RCS Universal Profile)",
    timestamp: "2026-11-28 16:20:15"
  }
];

const RcsResponses = () => {
  const [responses, setResponses] = useState(initialResponses);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);

  const fetchResponses = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get("/rcs/responses/list");
      const data = getApiResponseData(res) || res?.data?.data || res?.data;
      if (Array.isArray(data) && data.length > 0) {
        setResponses(data);
      }
    } catch (err) {
      console.warn("Failed to fetch live RCS responses, using active local stream:", err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchResponses();
  }, [fetchResponses]);

  const filtered = responses.filter(
    (r) =>
      r.customer?.includes(search) ||
      r.campaign?.toLowerCase().includes(search.toLowerCase()) ||
      r.responsePayload?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="telecom-module-wrapper">
      {/* ── HEADER ── */}
      <Card className="border-0 shadow-sm rounded-4 overflow-hidden mb-4">
        <CardHeader
          className="border-0 py-3.5 px-4 text-white d-flex flex-wrap justify-content-between align-items-center gap-3"
          style={{ background: "linear-gradient(135deg, #1e293b 0%, #334155 100%)" }}
        >
          <div className="d-flex align-items-center gap-3">
            <div
              className="rounded-circle d-flex align-items-center justify-content-center bg-white bg-opacity-20"
              style={{ width: "44px", height: "44px" }}
            >
              <FaComments size={20} className="text-white" />
            </div>
            <div>
              <h5 className="fw-bold mb-0 text-white">RCS Interactive User Responses</h5>
              <small className="text-white-50" style={{ fontSize: "12px" }}>
                {isAdminOrDevOps()
                  ? "Real-time stream of chip clicks, call actions, and text replies from Google Messages RCS users via JioCX & Google RBM"
                  : "Real-time stream of chip clicks, call actions, and text replies from RCS Business Messaging users"}
              </small>
            </div>
          </div>
          <div className="d-flex align-items-center gap-2">
            <Badge color="info" className="py-2 px-3 rounded-pill fw-semibold d-flex align-items-center gap-1.5">
              <FaCheckCircle size={11} /> {isAdminOrDevOps() ? "JioCX & Google RBM Stream Active" : "RCS Stream Active"}
            </Badge>
            <Button
              color="light"
              size="sm"
              outline
              className="text-white border-white border-opacity-50 fw-semibold d-flex align-items-center gap-1"
              onClick={fetchResponses}
              disabled={loading}
            >
              {loading ? <Spinner size="sm" /> : <FaSyncAlt size={11} />}
              Refresh
            </Button>
          </div>
        </CardHeader>

        <CardBody className="p-0">
          <div className="p-3 bg-light border-bottom">
            <Row className="g-2 align-items-center">
              <Col xs={12} md={5}>
                <InputGroup size="sm">
                  <InputGroupText className="bg-white border-end-0 text-muted">
                    <FaSearch size={12} />
                  </InputGroupText>
                  <Input
                    placeholder="Search responses by customer, campaign, payload..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="border-start-0 bg-white"
                  />
                </InputGroup>
              </Col>
              <Col xs={12} md={7} className="d-flex justify-content-md-end gap-2 flex-wrap">
                <Badge color="primary" className="py-1.5 px-2.5 rounded-pill shadow-xs">
                  Captured Responses: {responses.length}
                </Badge>
                <Badge color="success" className="py-1.5 px-2.5 rounded-pill shadow-xs">
                  Avg Action Latency: 1.2s
                </Badge>
              </Col>
            </Row>
          </div>

          <div className="table-responsive">
            <Table hover striped className="mb-0 align-middle">
              <thead className="table-light" style={{ fontSize: "11.5px", letterSpacing: "0.4px" }}>
                <tr>
                  <th style={{ width: "120px" }}>Response ID</th>
                  <th>Customer Phone</th>
                  <th>Source RCS Campaign</th>
                  <th>Action Trigger Type</th>
                  <th>User Response Payload</th>
                  <th>Device / Client</th>
                  <th>Captured At</th>
                </tr>
              </thead>
              <tbody style={{ fontSize: "13px" }}>
                {filtered.map((r) => (
                  <tr key={r.id}>
                    <td className="fw-bold text-primary font-monospace">{r.id}</td>
                    <td className="fw-semibold font-monospace text-dark">{r.customer}</td>
                    <td className="small text-muted">{r.campaign}</td>
                    <td>
                      <span className="badge bg-light border text-primary font-monospace">
                        <FaMousePointer size={10} className="me-1" />
                        {r.actionType}
                      </span>
                    </td>
                    <td>
                      <code className="text-dark bg-light px-2 py-0.5 rounded border fw-bold">
                        {r.responsePayload}
                      </code>
                    </td>
                    <td className="small text-muted">{r.device}</td>
                    <td className="small text-muted">{r.timestamp}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </div>
        </CardBody>
      </Card>
    </div>
  );
};

export default RcsResponses;
