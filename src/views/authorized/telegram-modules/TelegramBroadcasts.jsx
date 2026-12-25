import { useState, useEffect, useCallback } from "react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Form, FormGroup, Label } from "@/components/ui/form";
import { Input, InputGroup, InputGroupText } from "@/components/ui/input";
import { Row, Col } from "@/components/ui/grid";
import { Spinner, Alert } from "@/components/ui/feedback";
import { Badge } from "@/components/ui/badge";
import { Table } from "@/components/ui/table";
import {
  Send as FaPaperPlane,
  Users as FaUsers,
  Plus as FaPlus,
  Trash as FaTrash,
  Link as FaLink,
  CircleCheck as FaCheckCircle,
  TriangleAlert as FaExclamationTriangle,
  Undo as FaUndo,
  FileSpreadsheet as FaFileCsv,
  History as FaHistory,
  Coins as FaCoins
} from "lucide-react";
import {
  TelegramPlaneMark as FaTelegramPlane
} from "@/components/common/BrandMarks";
import apiClient from "@apiService";
import { useToast, ToastContainer } from "@/utilities/WPToast";

const TelegramBroadcasts = () => {
  const { toasts, toast } = useToast();

  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [wallet, setWallet] = useState(null);

  // Broadcast Form State
  const [recipientsText, setRecipientsText] = useState("");
  const [messageText, setMessageText] = useState("");
  const [buttons, setButtons] = useState([]);
  const [buttonText, setButtonText] = useState("");
  const [buttonUrl, setButtonUrl] = useState("");

  // Broadcast Results State
  const [lastResult, setLastResult] = useState(null);
  const [history, setHistory] = useState([]);

  // Fetch Live Wallet Balances
  const loadWallet = useCallback(async () => {
    try {
      setLoading(true);
      const res = await apiClient.get("/credits/summary");
      const wb =
        res?.data?.myWallet?.telegramCredits ||
        res?.data?.balances?.telegramCredits ||
        res?.balances?.telegramCredits ||
        res?.myWallet?.telegramCredits;
      if (wb) setWallet(wb);
    } catch {
      // non-critical
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadWallet();
  }, [loadWallet]);

  // Parse recipient chat IDs
  const parsedChatIds = recipientsText
    .split(/[\n,;]+/)
    .map((s) => s.trim())
    .filter((s) => /^-?\d+$/.test(s));

  const uniqueChatIds = Array.from(new Set(parsedChatIds));
  const availableCredits = wallet?.telegram_marketing_broadcasts ?? 0;
  const isBalanceSufficient = availableCredits >= uniqueChatIds.length;

  const handleAddButton = () => {
    if (!buttonText || !buttonUrl) {
      toast.error("Please enter both button text and a valid URL");
      return;
    }
    setButtons((prev) => [...prev, { text: buttonText, url: buttonUrl }]);
    setButtonText("");
    setButtonUrl("");
  };

  const handleRemoveButton = (index) => {
    setButtons((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSendBroadcast = async () => {
    if (uniqueChatIds.length === 0) {
      toast.error("Please enter at least one valid destination Chat ID");
      return;
    }
    if (!messageText.trim()) {
      toast.error("Please enter your broadcast message text");
      return;
    }

    try {
      setSending(true);
      const payload = {
        chatIds: uniqueChatIds,
        text: messageText,
        buttons: buttons.map((b) => [{ text: b.text, url: b.url }]),
      };

      const res = await apiClient.post("/telegram/campaigns/broadcast", payload);
      const data = res?.data || res;

      if (data?.success) {
        setLastResult(data);
        toast.success(`Broadcast completed! Delivered: ${data.delivered}/${data.totalTargeted}`);
        setHistory((prev) => [
          {
            id: `bc_${Date.now()}`,
            timestamp: new Date().toLocaleTimeString(),
            targets: data.totalTargeted,
            delivered: data.delivered,
            failed: data.failed,
            snippet: messageText.substring(0, 40) + "...",
          },
          ...prev,
        ]);
        // Refresh wallet balance
        loadWallet();
      } else {
        toast.error(data?.error || "Broadcast dispatch failed");
      }
    } catch (err) {
      toast.error(err?.data?.message || err?.data?.error || err?.response?.data?.error || err.message);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="tw:w-full tw:mx-auto tw:px-3 tw:py-4! tw:min-[768px]:px-6!">
      <ToastContainer toasts={toasts} onRemove={toast.remove} />

      {/* Header */}
      <div className="bg-white border tw:rounded-lg! tw:p-6! tw:shadow-sm! tw:mb-6!">
        <div className="tw:flex! tw:flex-wrap! tw:items-center! tw:justify-between! tw:gap-4!">
          <div className="tw:flex! tw:items-center! tw:gap-2!">
            <span className="tw:p-2.5! tw:rounded-lg! text-white tw:shadow-sm!" style={{ backgroundColor: "#0088cc" }}>
              <FaTelegramPlane size={24} />
            </span>
            <div>
              <h4 className="tw:font-bold! tw:mb-0! text-dark">Telegram Marketing Broadcasts &amp; Campaigns</h4>
              <p className="text-muted small tw:mb-0! tw:mt-1!">
                Dispatch rich marketing promotions, bulletins, and interactive media updates to Telegram subscribers.
              </p>
            </div>
          </div>
          <div className="tw:flex! tw:items-center! tw:gap-2!">
            <div className="tw:p-2! tw:px-4! tw:rounded-md! bg-light border tw:text-end!">
              <span className="text-muted small tw:block!">Available Broadcast Credits</span>
              <strong className="fs-5 text-primary">
                {wallet?.telegram_marketing_broadcasts ?? 0}
              </strong>
            </div>
            <Button color="light" size="sm" className="border" onClick={loadWallet} disabled={loading}>
              <FaUndo className={loading ? "tw:motion-safe:animate-spin" : ""} />
            </Button>
          </div>
        </div>
      </div>

      <Row className="grid-space-6">
        {/* Left Column: Broadcast Composer */}
        <Col lg={7}>
          <Card className="border tw:shadow-sm! tw:mb-6!">
            <CardHeader className="bg-white tw:py-4! border-bottom tw:flex! tw:items-center! tw:justify-between!">
              <h6 className="tw:font-bold! text-dark tw:mb-0! tw:flex! tw:items-center! tw:gap-2!">
                <FaPaperPlane className="text-primary" /> Campaign Composer
              </h6>
              <Badge color="info" pill>Markdown &amp; Inline Keys Supported</Badge>
            </CardHeader>
            <CardBody className="tw:p-6!">
              <Form onSubmit={(e) => { e.preventDefault(); handleSendBroadcast(); }}>
                {/* Recipients */}
                <FormGroup className="tw:mb-4!">
                  <div className="tw:flex! tw:items-center! tw:justify-between! tw:mb-1!">
                    <Label className="small tw:font-semibold! text-secondary tw:mb-0!">
                      Destination Chat IDs (One per line or comma-separated) *
                    </Label>
                    <Badge color={uniqueChatIds.length > 0 ? "primary" : "secondary"}>
                      {uniqueChatIds.length} Targets Selected
                    </Badge>
                  </div>
                  <Input
                    type="textarea"
                    rows="4"
                    placeholder="e.g. 1207697252&#10;987654321&#10;-1001234567890 (Channel/Group ID)"
                    value={recipientsText}
                    onChange={(e) => setRecipientsText(e.target.value)}
                  />
                  <small className="text-muted tw:block! tw:mt-1!">
                    Users must have interacted with your bot or subscribed to your Telegram channel.
                  </small>
                </FormGroup>

                {/* Message Body */}
                <FormGroup className="tw:mb-4!">
                  <Label className="small tw:font-semibold! text-secondary">
                    Broadcast Message Content (Markdown formatted) *
                  </Label>
                  <Input
                    type="textarea"
                    rows="6"
                    placeholder="*Exclusive Flash Sale!*\n\nGet 30% off across all CPaaS communication routes this weekend.\n\nUse promo code: *TELE30*"
                    value={messageText}
                    onChange={(e) => setMessageText(e.target.value)}
                  />
                  <small className="text-muted tw:block! tw:mt-1!">
                    Supports <code>*bold*</code>, <code>_italic_</code>, and <code>`code`</code> tags.
                  </small>
                </FormGroup>

                {/* Interactive Inline Buttons */}
                <FormGroup className="tw:mb-4! tw:p-4! bg-light tw:rounded-md! border">
                  <Label className="small tw:font-semibold! text-secondary tw:mb-2! tw:block!">
                    Interactive CTA Buttons (Inline Keyboard)
                  </Label>
                  <Row className="grid-space-2 tw:mb-2!">
                    <Col md={5}>
                      <Input
                        type="text"
                        placeholder="Button Label (e.g. Visit Website)"
                        value={buttonText}
                        onChange={(e) => setButtonText(e.target.value)}
                      />
                    </Col>
                    <Col md={5}>
                      <Input
                        type="url"
                        placeholder="Destination URL (https://...)"
                        value={buttonUrl}
                        onChange={(e) => setButtonUrl(e.target.value)}
                      />
                    </Col>
                    <Col md={2}>
                      <Button color="primary" type="button" className="tw:w-full!" onClick={handleAddButton}>
                        <FaPlus /> Add
                      </Button>
                    </Col>
                  </Row>

                  {buttons.length > 0 && (
                    <div className="tw:flex! tw:flex-wrap! tw:gap-2! tw:mt-2!">
                      {buttons.map((b, idx) => (
                        <Badge key={idx} color="secondary" className="tw:p-2! tw:flex! tw:items-center! tw:gap-2!">
                          <FaLink /> {b.text} ({b.url})
                          <FaTrash className="tw:cursor-pointer! text-danger" onClick={() => handleRemoveButton(idx)} />
                        </Badge>
                      ))}
                    </div>
                  )}
                </FormGroup>

                {/* Live Estimator & Dispatch Button */}
                <div className="tw:p-4! bg-light tw:rounded-md! border tw:mb-4! tw:flex! tw:items-center! tw:justify-between!">
                  <div className="small">
                    <div>Estimated Cost: <strong>{uniqueChatIds.length} Broadcast Credits</strong></div>
                    <div className="text-muted">Available in wallet: {availableCredits}</div>
                  </div>
                  {!isBalanceSufficient && uniqueChatIds.length > 0 && (
                    <Badge color="danger">Insufficient Credits</Badge>
                  )}
                </div>

                <Button
                  color="primary"
                  size="lg"
                  className="tw:w-full! tw:font-semibold! text-white tw:shadow-sm!"
                  style={{ backgroundColor: "#0088cc", borderColor: "#0088cc" }}
                  disabled={sending || uniqueChatIds.length === 0 || !messageText.trim()}
                  type="submit"
                >
                  {sending ? (
                    <>
                      <Spinner size="sm" className="tw:me-2!" /> Dispatching Broadcast Pipeline...
                    </>
                  ) : (
                    <>
                      <FaPaperPlane className="tw:me-2!" /> Dispatch Broadcast to {uniqueChatIds.length} Recipients
                    </>
                  )}
                </Button>
              </Form>
            </CardBody>
          </Card>
        </Col>

        {/* Right Column: Preview & History */}
        <Col lg={5}>
          {/* Live Mobile Telegram Preview */}
          <Card className="border tw:shadow-sm! tw:mb-6!">
            <CardHeader className="bg-white tw:py-4! border-bottom">
              <h6 className="tw:font-bold! text-dark tw:mb-0!">Telegram Message Preview</h6>
            </CardHeader>
            <CardBody className="tw:p-4! bg-light" style={{ minHeight: "260px" }}>
              <div
                className="tw:p-4! tw:rounded-lg! tw:shadow-sm! bg-white border"
                style={{ maxWidth: "340px", margin: "0 auto", borderBottomRightRadius: "4px" }}
              >
                <div className="tw:flex! tw:items-center! tw:gap-2! tw:mb-2! tw:pb-2! border-bottom">
                  <div className="tw:rounded-full! tw:p-2! text-white" style={{ backgroundColor: "#0088cc" }}>
                    <FaTelegramPlane size={14} />
                  </div>
                  <strong className="small text-dark">BeyondSend Bot</strong>
                  <span className="badge bg-secondary tw:ms-auto!" style={{ fontSize: "10px" }}>bot</span>
                </div>

                <div className="text-dark small" style={{ whiteSpace: "pre-wrap", lineHeight: 1.5 }}>
                  {messageText || "Your broadcast message will appear here in native Telegram format."}
                </div>

                {buttons.length > 0 && (
                  <div className="tw:mt-4! tw:pt-2! border-top tw:flex! tw:flex-col! tw:gap-1!">
                    {buttons.map((b, idx) => (
                      <div
                        key={idx}
                        className="tw:py-1! tw:px-2! tw:text-center! tw:rounded-md! text-primary tw:font-semibold! border small bg-light"
                      >
                        {b.text}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </CardBody>
          </Card>

          {/* Last Broadcast Result Card */}
          {lastResult && (
            <Card className="border tw:shadow-sm! tw:mb-6!">
              <CardHeader className="bg-success text-white tw:py-2!">
                <strong className="small tw:flex! tw:items-center! tw:gap-2!">
                  <FaCheckCircle /> Latest Broadcast Execution
                </strong>
              </CardHeader>
              <CardBody className="tw:p-4! small">
                <div>Total Targeted: <strong>{lastResult.totalTargeted}</strong></div>
                <div>Delivered: <strong className="text-success">{lastResult.delivered}</strong></div>
                <div>Failed: <strong className="text-danger">{lastResult.failed}</strong></div>
                <div>Charged Credits: <strong>{lastResult.chargedCredits}</strong></div>
              </CardBody>
            </Card>
          )}

          {/* Recent Broadcast History */}
          <Card className="border tw:shadow-sm!">
            <CardHeader className="bg-white tw:py-4! border-bottom tw:flex! tw:items-center! tw:justify-between!">
              <h6 className="tw:font-bold! text-dark tw:mb-0! tw:flex! tw:items-center! tw:gap-2!">
                <FaHistory className="text-secondary" /> Recent Broadcast Logs
              </h6>
            </CardHeader>
            <CardBody className="tw:p-0!">
              {history.length === 0 ? (
                <div className="tw:p-6! tw:text-center! text-muted small">
                  No broadcasts dispatched in this session yet.
                </div>
              ) : (
                <Table responsive hover className="tw:mb-0! small tw:align-middle!">
                  <thead>
                    <tr>
                      <th>Time</th>
                      <th>Targets</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {history.map((h) => (
                      <tr key={h.id}>
                        <td>{h.timestamp}</td>
                        <td>{h.targets}</td>
                        <td>
                          <Badge color="success">{h.delivered} sent</Badge>{" "}
                          {h.failed > 0 && <Badge color="danger">{h.failed} failed</Badge>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              )}
            </CardBody>
          </Card>
        </Col>
      </Row>
    </div>
  );
};

export default TelegramBroadcasts;
