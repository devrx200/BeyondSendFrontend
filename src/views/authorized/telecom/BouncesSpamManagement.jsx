import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Row, Col } from "@/components/ui/grid";
import { InputGroup, InputGroupText, Input } from "@/components/ui/input";
import {
  CircleAlert as FaExclamationCircle,
  Search as FaSearch,
  Trash as FaTrash,
  FileOutput as FaFileExport
} from "lucide-react";
import apiClient from "@apiService";
import { useToast, ToastContainer, wpSwal } from "../../../utilities/WPToast";
import { PageLoader } from "@/components";


const BouncesSpamManagement = () => {
  const { toasts, toast } = useToast();
  const [searchParams] = useSearchParams();
  const channelParam = searchParams.get("channel");

  const [bounces, setBounces] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState("ALL");
  const [channelFilter, setChannelFilter] = useState(() => (channelParam ? channelParam.toUpperCase() : "ALL"));

  useEffect(() => {
    if (channelParam) {
      setChannelFilter(channelParam.toUpperCase());
    } else {
      setChannelFilter("ALL");
    }
  }, [channelParam]);

  const fetchBounces = async () => {
    try {
      setLoading(true);
      const res = await apiClient.get("/suppressions/list");
      const data = res?.data?.data || res?.data || [];

      setBounces(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Fetch bounces error:", err);
      toast.error(err?.response?.data?.message || "Failed to load bounce logs");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBounces();
  }, []);

  const handleClear = async (id, identifier) => {
    const isConfirmed = await wpSwal.confirm(
      "Remove from Bounce Log?",
      `Re-enable message dispatching to '${identifier}'?`
    );
    if (!isConfirmed) return;

    try {
      await apiClient.delete(`/suppressions/delete/${id}`);
      toast.success("Recipient removed from bounce suppression");
      fetchBounces();
    } catch {
      toast.error("Failed to remove bounce record");
    }
  };

  const handleExport = () => {
    const csvContent =
      "data:text/csv;charset=utf-8," +
      ["Identifier,Channel,Type,Reason,Date"]
        .concat(
          filtered.map(
            (b) =>
              `"${b.identifier}","${b.channel}","${b.type}","${b.reason}","${b.createdAt || ""}"`
          )
        )
        .join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `BeyondSend_Bounces_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success("Bounce log exported as CSV");
  };

  const filtered = bounces.filter((b) => {
    const matchSearch =
      (b.identifier || "").toLowerCase().includes(search.toLowerCase()) ||
      (b.reason || "").toLowerCase().includes(search.toLowerCase());
    const matchType = filterType === "ALL" || b.type === filterType;
    return matchSearch && matchType;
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
              <FaExclamationCircle size={22} className="text-white" />
            </div>
            <div>
              <h4 className="adm-page-title tw:mb-0! text-white">Bounces & SPAM Logs</h4>
              <p className="adm-page-subtitle tw:mb-0! text-white-50">
                Delivery failure audit, hard/soft bounce diagnosis, and spam complaint monitoring
              </p>
            </div>
          </div>
          <Button
            color="light"
            size="sm"
            className="tw:font-semibold! tw:flex! tw:items-center! tw:gap-1.5! tw:shadow-xs!"
            onClick={handleExport}
          >
            <FaFileExport size={12} /> Export Failure Log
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
                    placeholder="Search by recipient or reason..."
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
                  value={filterType}
                  onChange={(e) => setFilterType(e.target.value)}
                  className="bg-white tw:font-semibold!"
                >
                  <option value="ALL">All Event Types</option>
                  <option value="HARD_BOUNCE">Hard Bounce</option>
                  <option value="SOFT_BOUNCE">Soft Bounce</option>
                  <option value="SPAM_COMPLAINT">SPAM Complaint</option>
                  <option value="UNSUBSCRIBE">Unsubscribed</option>
                </Input>
              </Col>
              <Col xs={12} md={4} className="tw:flex! tw:min-[768px]:justify-end! tw:gap-2! tw:flex-wrap!">
                <Badge color="danger" className="tw:py-1.5! tw:px-2.5! tw:rounded-full! tw:shadow-xs!">
                  Total Failures: {bounces.length}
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
                    <th>Failed Recipient</th>
                    <th>Channel</th>
                    <th>Failure Type</th>
                    <th>Carrier Error & Diagnosis</th>
                    <th>Timestamp</th>
                    <th className="tw:text-center!" style={{ width: "110px" }}>Actions</th>
                  </tr>
                </thead>
                <tbody style={{ fontSize: "13px" }}>
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="tw:text-center! tw:py-12! text-muted">
                        No bounce or spam records found matching query.
                      </td>
                    </tr>
                  ) : (
                    filtered.map((b, idx) => (
                      <tr key={b._id || idx}>
                        <td className="text-muted small">{idx + 1}</td>
                        <td className="tw:font-bold! tw:font-mono! text-dark">
                          {b.identifier}
                        </td>
                        <td>
                          <Badge color="secondary" pill className="tw:px-2! tw:py-0.5!">
                            {b.channel || "ALL"}
                          </Badge>
                        </td>
                        <td>
                          <span
                            className={`badge tw:px-2.5! tw:py-1! ${
                              b.type === "HARD_BOUNCE"
                                ? "bg-danger bg-opacity-10 text-danger"
                                : b.type === "SPAM_COMPLAINT"
                                ? "bg-warning bg-opacity-20 text-dark"
                                : "bg-info bg-opacity-10 text-info"
                            } tw:font-bold!`}
                          >
                            {(b.type || "HARD_BOUNCE").replace(/_/g, " ")}
                          </span>
                        </td>
                        <td className="small text-muted">{b.reason || "Delivery failed"}</td>
                        <td className="small text-muted">
                          {b.createdAt ? new Date(b.createdAt).toLocaleDateString() : "Recent"}
                        </td>
                        <td className="tw:text-center!">
                          <Button
                            size="sm"
                            color="light"
                            className="border tw:px-2.5! tw:py-1! tw:font-semibold!"
                            data-tt="Whitelist / Clear Bounce"
                            onClick={() => handleClear(b._id, b.identifier)}
                          >
                            <FaTrash size={11} className="tw:me-1!" /> Clear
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
    </div>
  );
};

export default BouncesSpamManagement;
