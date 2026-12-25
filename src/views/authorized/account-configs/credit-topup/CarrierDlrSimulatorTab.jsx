import React from "react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Row, Col } from "@/components/ui/grid";
import { Form, FormGroup, Label } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/feedback";
import {
  ArrowLeftRight as FaExchangeAlt,
  Send as FaPaperPlane
} from "lucide-react";
import { CHANNELS_LIST, CHANNEL_CATEGORIES_BY_CHANNEL, CHANNEL_META } from "../creditConstants";

const CarrierDlrSimulatorTab = ({
  users = [],
  dlrForm,
  setDlrForm,
  dlrLoading = false,
  dlrResult = null,
  setDlrResult,
  onSimulateDlr,
}) => {
  return (
    <div className="tw:p-2!">
      <Row className="grid-space-4">
        <Col lg={6}>
          <Card className="border tw:shadow-sm!">
            <CardHeader className="bg-light tw:py-2! tw:px-4! tw:font-bold! small text-dark tw:flex! tw:items-center! tw:justify-between!">
              <span>
                <FaExchangeAlt className="tw:me-1.5! text-danger" /> Inbound Carrier DLR Webhook Tester
              </span>
              <Badge color="info">POST /webhooks/delivery-report</Badge>
            </CardHeader>
            <CardBody className="tw:p-4!">
              <p className="small text-muted tw:mb-4!">
                Simulate a live carrier delivery receipt (Airtel, Jio, Meta WhatsApp Graph API, Google RBM, OBD Gateway). 
                Successful statuses (<code>DELIVERED</code>, <code>SENT</code>, <code>ANSWERED</code>) settle campaign delivery units. 
                Failed statuses (<code>FAILED</code>, <code>REJECTED</code>, <code>DND_BLOCKED</code>, <code>UNDELIVERED</code>, <code>BUSY</code>) 
                <strong>immediately auto-refund 100% of the credits back</strong> to the user's specific channel/category wallet.
              </p>
              <Form onSubmit={onSimulateDlr}>
                <FormGroup className="tw:mb-2!">
                  <Label className="small tw:font-semibold! tw:mb-1!">Target User Account</Label>
                  <Input
                    type="select"
                    size="sm"
                    value={dlrForm.userId}
                    onChange={(e) => setDlrForm((p) => ({ ...p, userId: e.target.value }))}
                    required
                  >
                    <option value="">-- Select Target User --</option>
                    {users.map((u) => (
                      <option key={u._id} value={u._id}>
                        {u.name || "Unnamed"} ({u.email}) [{u.role}]
                      </option>
                    ))}
                  </Input>
                </FormGroup>

                <Row className="grid-space-2 tw:mb-2!">
                  <Col xs={12} sm={6}>
                    <FormGroup className="tw:mb-0!">
                      <Label className="small tw:font-semibold! tw:mb-1!">Channel</Label>
                      <Input
                        type="select"
                        size="sm"
                        value={dlrForm.channel}
                        onChange={(e) => {
                          const ch = e.target.value;
                          const firstKey = CHANNEL_CATEGORIES_BY_CHANNEL[ch]?.[0];
                          const firstCat = (firstKey && CHANNEL_META[firstKey]?.category) || "OTP";
                          setDlrForm((p) => ({ ...p, channel: ch, category: firstCat }));
                        }}
                      >
                        {CHANNELS_LIST.filter((c) => c.id !== "ALL").map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name || c.label}
                          </option>
                        ))}
                      </Input>
                    </FormGroup>
                  </Col>
                  <Col xs={12} sm={6}>
                    <FormGroup className="tw:mb-0!">
                      <Label className="small tw:font-semibold! tw:mb-1!">Category Route</Label>
                      <Input
                        type="select"
                        size="sm"
                        value={dlrForm.category}
                        onChange={(e) => setDlrForm((p) => ({ ...p, category: e.target.value }))}
                      >
                        {(CHANNEL_CATEGORIES_BY_CHANNEL[dlrForm.channel] || []).map((creditKey) => {
                          const meta = CHANNEL_META[creditKey] || {
                            category: creditKey,
                            code: creditKey,
                            label: creditKey,
                          };
                          return (
                            <option key={meta.code || creditKey} value={meta.category || creditKey}>
                              {meta.category} — {meta.label}
                            </option>
                          );
                        })}
                      </Input>
                    </FormGroup>
                  </Col>
                </Row>

                <Row className="grid-space-2 tw:mb-2!">
                  <Col sm={6}>
                    <FormGroup className="tw:mb-0!">
                      <Label className="small tw:font-semibold! tw:mb-1!">Carrier Status</Label>
                      <Input
                        type="select"
                        size="sm"
                        value={dlrForm.status}
                        onChange={(e) => setDlrForm((p) => ({ ...p, status: e.target.value }))}
                      >
                        <optgroup label="Success (Settled)">
                          <option value="DELIVERED">DELIVERED (Finalized)</option>
                          <option value="SENT">SENT (Handed to Carrier)</option>
                          <option value="ANSWERED">ANSWERED (Voice OBD Picked)</option>
                        </optgroup>
                        <optgroup label="Failed (Auto-Refunded)">
                          <option value="FAILED">FAILED (Auto-Refund)</option>
                          <option value="REJECTED">REJECTED (Auto-Refund)</option>
                          <option value="DND_BLOCKED">DND_BLOCKED (Auto-Refund)</option>
                          <option value="UNDELIVERED">UNDELIVERED (Auto-Refund)</option>
                          <option value="BUSY">BUSY (Auto-Refund)</option>
                        </optgroup>
                      </Input>
                    </FormGroup>
                  </Col>
                  <Col sm={6}>
                    <FormGroup className="tw:mb-0!">
                      <Label className="small tw:font-semibold! tw:mb-1!">Campaign ID</Label>
                      <Input
                        size="sm"
                        value={dlrForm.campaignId}
                        onChange={(e) => setDlrForm((p) => ({ ...p, campaignId: e.target.value }))}
                        placeholder="e.g. CAMP-1002"
                      />
                    </FormGroup>
                  </Col>
                </Row>

                <div className="tw:flex! tw:justify-end! tw:gap-2! tw:mt-4!">
                  <Button
                    type="button"
                    color="light"
                    size="sm"
                    onClick={() => {
                      setDlrResult(null);
                      setDlrForm((p) => ({
                        ...p,
                        campaignId: "CAMP-SIM-" + Math.floor(100000 + Math.random() * 900000),
                      }));
                    }}
                  >
                    Reset
                  </Button>
                  <Button
                    type="submit"
                    color={["DELIVERED", "SENT", "ANSWERED"].includes(dlrForm.status) ? "success" : "danger"}
                    size="sm"
                    disabled={dlrLoading || !dlrForm.userId}
                    className="tw:font-bold! tw:px-4!"
                  >
                    {dlrLoading ? <Spinner size="sm" className="tw:me-1!" /> : <FaPaperPlane className="tw:me-1!" />}
                    Simulate Carrier Webhook
                  </Button>
                </div>
              </Form>
            </CardBody>
          </Card>
        </Col>

        <Col lg={6}>
          <Card className="border tw:shadow-sm! tw:h-full!">
            <CardHeader className="bg-light tw:py-2! tw:px-4! tw:font-bold! small text-dark">
              Simulation Result &amp; Audit Response
            </CardHeader>
            <CardBody className="tw:p-4!">
              {dlrResult ? (
                <div>
                  <div className={`alert ${dlrResult.autoRefundTriggered ? "alert-warning" : "alert-success"} tw:py-2! tw:px-4! tw:mb-4! small`}>
                    <strong>Action Taken: </strong>
                    {dlrResult.autoRefundTriggered
                      ? `Refunded ${dlrResult.refundedCredits || 1} unit(s) back to key "${dlrResult.creditKey}" for user ${dlrResult.userId}.`
                      : `Finalized ${dlrResult.settledCredits || 1} delivered unit(s) for key "${dlrResult.creditKey}".`}
                  </div>
                  <pre className="bg-dark text-light tw:p-4! tw:rounded-md! small tw:mb-0!" style={{ maxHeight: 300, overflow: "auto" }}>
                    {JSON.stringify(dlrResult, null, 2)}
                  </pre>
                </div>
              ) : (
                <div className="tw:text-center! text-muted tw:py-12!">
                  <FaExchangeAlt size={36} className="text-muted tw:opacity-25! tw:mb-2! tw:block! tw:mx-auto!" />
                  <p className="tw:mb-0! small">No simulation run yet.</p>
                  <span className="small text-muted">Select an account, choose status, and trigger simulation.</span>
                </div>
              )}
            </CardBody>
          </Card>
        </Col>
      </Row>
    </div>
  );
};

export default CarrierDlrSimulatorTab;
