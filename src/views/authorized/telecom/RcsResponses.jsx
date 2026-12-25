import { useState, useEffect, useCallback } from "react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Row, Col } from "@/components/ui/grid";
import { InputGroup, InputGroupText, Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/feedback";
import {
  MessagesSquare as FaComments,
  Search as FaSearch,
  CircleCheck as FaCheckCircle,
  MousePointer as FaMousePointer,
  Reply as FaReply,
  Smartphone as FaMobileAlt,
  RefreshCw as FaSyncAlt
} from "lucide-react";
import apiClient, { getApiResponseData } from "@apiService";
import { isAdminOrDevOps } from "../../../utilities/authRole";

const RcsResponses = () => {
  const [responses, setResponses] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);

  const fetchResponses = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get("/rcs/responses/list");
      const data = getApiResponseData(res) || res?.data?.data || res?.data;
      setResponses(Array.isArray(data) ? data : []);
    } catch {
      setResponses([]);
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
      <Card className="border-0 tw:shadow-sm! tw:rounded-2xl! tw:overflow-hidden! tw:mb-6!">
        <CardHeader
          className="border-0 tw:py-3.5! tw:px-6! text-white tw:flex! tw:flex-wrap! tw:justify-between! tw:items-center! tw:gap-4!"
        >
          <div className="tw:flex! tw:items-center! tw:gap-4!">
            <div
              className="tw:rounded-full! tw:flex! tw:items-center! tw:justify-center! bg-white bg-opacity-20"
              style={{ width: "44px", height: "44px" }}
            >
              <FaComments size={20} className="text-white" />
            </div>
            <div>
              <h5 className="tw:font-bold! tw:mb-0! text-white">RCS Interactive User Responses</h5>
              <small className="text-white-50" style={{ fontSize: "12px" }}>
                {isAdminOrDevOps()
                  ? "Real-time stream of chip clicks, call actions, and text replies from Google Messages RCS users via JioCX & Google RBM"
                  : "Real-time stream of chip clicks, call actions, and text replies from RCS Business Messaging users"}
              </small>
            </div>
          </div>
          <div className="tw:flex! tw:items-center! tw:gap-2!">
            <Badge color="info" className="tw:py-2! tw:px-4! tw:rounded-full! tw:font-semibold! tw:flex! tw:items-center! tw:gap-1.5!">
              <FaCheckCircle size={11} /> {isAdminOrDevOps() ? "JioCX & Google RBM Stream Active" : "RCS Stream Active"}
            </Badge>
            <Button
              color="light"
              size="sm"
              className="border tw:font-semibold! tw:inline-flex! tw:items-center! tw:gap-1!"
              onClick={fetchResponses}
              disabled={loading}
            >
              {loading ? <Spinner size="sm" /> : <FaSyncAlt size={11} />}
              Refresh
            </Button>
          </div>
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
                    placeholder="Search responses by customer, campaign, payload..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="border-start-0 bg-white"
                  />
                </InputGroup>
              </Col>
              <Col xs={12} md={7} className="tw:flex! tw:min-[768px]:justify-end! tw:gap-2! tw:flex-wrap!">
                <Badge color="primary" className="tw:py-1.5! tw:px-2.5! tw:rounded-full! tw:shadow-xs!">
                  Captured Responses: {responses.length}
                </Badge>
              </Col>
            </Row>
          </div>

          <div className="table-responsive">
            <Table hover striped className="tw:mb-0! tw:align-middle!">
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
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="tw:text-center! text-muted tw:py-8!">
                      {loading ? "Loading live RCS responses…" : "No RCS responses captured yet."}
                    </td>
                  </tr>
                ) : filtered.map((r) => (
                  <tr key={r.id}>
                    <td className="tw:font-bold! text-primary tw:font-mono!">{r.id}</td>
                    <td className="tw:font-semibold! tw:font-mono! text-dark">{r.customer}</td>
                    <td className="small text-muted">{r.campaign}</td>
                    <td>
                      <span className="badge bg-light border text-primary tw:font-mono!">
                        <FaMousePointer size={10} className="tw:me-1!" />
                        {r.actionType}
                      </span>
                    </td>
                    <td>
                      <code className="text-dark bg-light tw:px-2! tw:py-0.5! tw:rounded-md! border tw:font-bold!">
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
