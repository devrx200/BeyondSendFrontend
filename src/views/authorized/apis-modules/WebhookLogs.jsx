import { useCallback, useEffect, useState } from "react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table } from "@/components/ui/table";
import { Modal, ModalHeader, ModalBody } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Row, Col } from "@/components/ui/grid";
import { InputGroup, InputGroupText, Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/feedback";
import {
  History as FaHistory,
  Search as FaSearch,
  RefreshCw as FaSyncAlt,
  Send as FaSend,
  Eye as FaEye,
} from "lucide-react";
import apiClient, { getApiResponseData } from "@apiService";
import { toast } from "@/utilities/WPToast";

const isOkStatus = (status = "") => /^2\d\d\b/.test(String(status || "").trim());

const WebhookLogs = () => {
  const [webhooks, setWebhooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [testingId, setTestingId] = useState("");
  const [search, setSearch] = useState("");
  const [selectedHook, setSelectedHook] = useState(null);

  const loadWebhooks = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get("/webhooks/list");
      const list = getApiResponseData(res) || res?.data || [];
      setWebhooks(Array.isArray(list) ? list : []);
    } catch (err) {
      setWebhooks([]);
      toast.error(err?.response?.data?.message || err?.message || "Could not load webhooks.", {
        title: "Load Failed",
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadWebhooks();
  }, [loadWebhooks]);

  const handleTest = async (hook) => {
    setTestingId(hook._id);
    try {
      const res = await apiClient.post(`/webhooks/test/${hook._id}`);
      toast.success(res?.message || "Test webhook delivered.", { title: "Ping Sent" });
      await loadWebhooks();
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || "Webhook endpoint did not respond with 2xx.", {
        title: "Ping Failed",
      });
      await loadWebhooks();
    } finally {
      setTestingId("");
    }
  };

  const filtered = webhooks.filter((w) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      String(w.name || "").toLowerCase().includes(q) ||
      String(w.url || "").toLowerCase().includes(q) ||
      (w.events || []).join(" ").toLowerCase().includes(q)
    );
  });

  const healthyCount = webhooks.filter((w) => isOkStatus(w.lastTriggerStatus)).length;

  return (
    <div className="telecom-module-wrapper">
      <Card className="border tw:shadow-xs! tw:rounded-xl! tw:overflow-hidden! tw:mb-3!">
        <CardHeader className="tw:flex! tw:flex-wrap! tw:justify-between! tw:items-center! tw:gap-2!">
          <div className="tw:flex! tw:items-center! tw:gap-2.5!">
            <span className="bs-page-bar-icon" aria-hidden="true">
              <FaHistory size={18} />
            </span>
            <div>
              <h5 className="tw:font-bold! tw:mb-0!">Webhook Delivery Status</h5>
              <small className="text-muted">
                Live webhook endpoints, latest real HTTP ping status, and manual test dispatch
              </small>
            </div>
          </div>
          <Button
            color="light"
            size="sm"
            className="border"
            onClick={loadWebhooks}
            disabled={loading}
          >
            <FaSyncAlt size={12} className={loading ? "tw:animate-spin" : ""} />
            <span>Refresh</span>
          </Button>
        </CardHeader>

        <CardBody className="tw:p-0!">
          <div className="tw:p-3! bg-light border-bottom">
            <Row className="grid-space-2 tw:items-center!">
              <Col xs={12} md={5}>
                <InputGroup size="sm">
                  <InputGroupText className="bg-white border-end-0 text-muted">
                    <FaSearch size={12} />
                  </InputGroupText>
                  <Input
                    bsSize="sm"
                    placeholder="Search webhook name, event or URL..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="border-start-0 bg-white"
                  />
                </InputGroup>
              </Col>
              <Col xs={12} md={7} className="tw:flex! tw:min-[768px]:justify-end! tw:gap-2! tw:flex-wrap!">
                <Badge pill color="primary">Endpoints: {webhooks.length}</Badge>
                <Badge pill color="success">2xx Healthy: {healthyCount}</Badge>
              </Col>
            </Row>
          </div>

          <div className="table-responsive">
            <Table hover className="tw:mb-0! tw:align-middle!">
              <thead className="table-light">
                <tr>
                  <th>Name</th>
                  <th>Events</th>
                  <th>Destination URL</th>
                  <th>Last Ping Status</th>
                  <th>Last Triggered</th>
                  <th className="tw:text-center!">Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={6} className="tw:text-center! tw:py-6!">
                      <Spinner size="sm" /> Loading live webhooks…
                    </td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="tw:text-center! text-muted tw:py-8!">
                      No webhooks registered yet. Configure an endpoint in Webhook Setup to start receiving live events.
                    </td>
                  </tr>
                ) : (
                  filtered.map((w) => {
                    const ok = isOkStatus(w.lastTriggerStatus);
                    const hasStatus = Boolean(w.lastTriggerStatus);
                    return (
                      <tr key={w._id}>
                        <td className="tw:font-semibold!">{w.name || "Untitled"}</td>
                        <td>
                          <div className="tw:flex! tw:flex-wrap! tw:gap-1!">
                            {(w.events || []).map((ev) => (
                              <code key={ev}>{ev}</code>
                            ))}
                          </div>
                        </td>
                        <td>
                          <small className="tw:font-mono! text-muted tw:truncate! tw:block!" style={{ maxWidth: "280px" }}>
                            {w.url}
                          </small>
                        </td>
                        <td>
                          <Badge pill color={!hasStatus ? "secondary" : ok ? "success" : "danger"}>
                            {hasStatus ? w.lastTriggerStatus : "Not tested yet"}
                          </Badge>
                        </td>
                        <td className="small text-muted">
                          {w.lastTriggeredAt ? new Date(w.lastTriggeredAt).toLocaleString() : "—"}
                        </td>
                        <td className="tw:text-center!">
                          <div className="tw:inline-flex! tw:gap-1.5! tw:items-center!">
                            <Button
                              size="sm"
                              color="light"
                              className="border"
                              title="View webhook details"
                              onClick={() => setSelectedHook(w)}
                            >
                              <FaEye size={12} />
                            </Button>
                            <Button
                              size="sm"
                              color="primary"
                              title="Send live HTTP test ping"
                              disabled={testingId === w._id}
                              onClick={() => handleTest(w)}
                            >
                              {testingId === w._id ? <Spinner size="sm" /> : <FaSend size={11} />}
                              <span>Test</span>
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </Table>
          </div>
        </CardBody>
      </Card>

      <Modal isOpen={Boolean(selectedHook)} toggle={() => setSelectedHook(null)} size="md">
        <ModalHeader toggle={() => setSelectedHook(null)}>
          Webhook Details: {selectedHook?.name}
        </ModalHeader>
        <ModalBody>
          <pre className="tw:mb-0!" style={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
            {JSON.stringify(selectedHook, null, 2)}
          </pre>
        </ModalBody>
      </Modal>
    </div>
  );
};

export default WebhookLogs;
