import { useState } from "react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Row, Col } from "@/components/ui/grid";
import { Nav, NavItem, NavLink } from "@/components/ui/navigation";
import {
  Code as FaCode,
  Copy as FaCopy,
  Check as FaCheck,
  BookOpen as FaBookOpen,
  ShieldCheck as FaShieldAlt,
  Bot as FaRobot
} from "lucide-react";
import {
  TelegramPlaneMark as FaTelegramPlane
} from "@/components/common/BrandMarks";
import { useToast, ToastContainer } from "@/utilities/WPToast";

const TelegramDocs = () => {
  const { toasts, toast } = useToast();
  const [activeTab, setActiveTab] = useState("gateway-otp");
  const [copiedKey, setCopiedKey] = useState(null);

  const copyToClipboard = (text, key) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    toast.success("Snippet copied to clipboard!");
    setTimeout(() => setCopiedKey(null), 2500);
  };

  const snippets = {
    "gateway-otp": `// 1. Send OTP via Official Telegram Gateway API directly to Phone Number
curl -X POST https://beyondsend.com/api/v0/telegram/gateway/send-verification \\
  -H "Authorization: Bearer <YOUR_API_KEY>" \\
  -H "Content-Type: application/json" \\
  -d '{
    "phoneNumber": "+919876543210",
    "code": "842109",
    "ttl": 60
  }'`,

    "gateway-check": `// 2. Check Recipient Delivery Ability & Cost
curl -X POST https://beyondsend.com/api/v0/telegram/gateway/check-ability \\
  -H "Authorization: Bearer <YOUR_API_KEY>" \\
  -H "Content-Type: application/json" \\
  -d '{
    "phoneNumber": "+919876543210"
  }'`,

    "gateway-verify": `// 3. Verify OTP Code against Telegram Request ID
curl -X POST https://beyondsend.com/api/v0/telegram/gateway/check-status \\
  -H "Authorization: Bearer <YOUR_API_KEY>" \\
  -H "Content-Type: application/json" \\
  -d '{
    "requestId": "req_1234567890",
    "code": "842109"
  }'`,

    "broadcast": `// 4. Marketing Broadcast to Bulk Chat IDs
curl -X POST https://beyondsend.com/api/v0/telegram/campaigns/broadcast \\
  -H "Authorization: Bearer <YOUR_API_KEY>" \\
  -H "Content-Type: application/json" \\
  -d '{
    "chatIds": ["1207697252", "987654321"],
    "text": "*Flash Sale!* Use coupon code TELE30 for 30% off.",
    "buttons": [
      [{"text": "Shop Now", "url": "https://example.com/shop"}]
    ]
  }'`,

    "utility": `// 5. Transactional & Account Utility Alert
curl -X POST https://beyondsend.com/api/v0/telegram/messages/utility \\
  -H "Authorization: Bearer <YOUR_API_KEY>" \\
  -H "Content-Type: application/json" \\
  -d '{
    "chatId": "1207697252",
    "text": "Your order #BS-8291 has been confirmed and shipped!"
  }'`,
  };

  return (
    <div className="tw:w-full tw:mx-auto tw:px-3 tw:py-4! tw:min-[768px]:px-6!">
      <ToastContainer toasts={toasts} onRemove={toast.remove} />

      <div className="bg-white border tw:rounded-lg! tw:p-6! tw:shadow-sm! tw:mb-6!">
        <div className="tw:flex! tw:items-center! tw:gap-2!">
          <span className="tw:p-2.5! tw:rounded-lg! text-white tw:shadow-sm!" style={{ backgroundColor: "#0088cc" }}>
            <FaBookOpen size={24} />
          </span>
          <div>
            <h4 className="tw:font-bold! tw:mb-0! text-dark">Telegram CPaaS API &amp; Webhook Documentation</h4>
            <p className="text-muted small tw:mb-0! tw:mt-1!">
              Complete developer reference for Telegram Gateway API, Bot Campaigns, and Real-Time Delivery Webhooks.
            </p>
          </div>
        </div>
      </div>

      <Row className="grid-space-6">
        <Col md={4}>
          <Card className="border tw:shadow-sm!">
            <CardHeader className="bg-white tw:py-4! border-bottom">
              <h6 className="tw:font-bold! text-dark tw:mb-0!">API Endpoints</h6>
            </CardHeader>
            <CardBody className="tw:p-2!">
              <Nav vertical pills className="tw:gap-1!">
                <NavItem>
                  <NavLink
                    className={`tw:cursor-pointer! ${activeTab === "gateway-otp" ? "active" : ""}`}
                    onClick={() => setActiveTab("gateway-otp")}
                  >
                    <FaShieldAlt className="tw:me-2!" /> Gateway Send OTP
                  </NavLink>
                </NavItem>
                <NavItem>
                  <NavLink
                    className={`tw:cursor-pointer! ${activeTab === "gateway-check" ? "active" : ""}`}
                    onClick={() => setActiveTab("gateway-check")}
                  >
                    <FaCheck className="tw:me-2!" /> Gateway Check Ability
                  </NavLink>
                </NavItem>
                <NavItem>
                  <NavLink
                    className={`tw:cursor-pointer! ${activeTab === "gateway-verify" ? "active" : ""}`}
                    onClick={() => setActiveTab("gateway-verify")}
                  >
                    <FaCode className="tw:me-2!" /> Gateway Verify Code
                  </NavLink>
                </NavItem>
                <NavItem>
                  <NavLink
                    className={`tw:cursor-pointer! ${activeTab === "broadcast" ? "active" : ""}`}
                    onClick={() => setActiveTab("broadcast")}
                  >
                    <FaTelegramPlane className="tw:me-2!" /> Marketing Broadcasts
                  </NavLink>
                </NavItem>
                <NavItem>
                  <NavLink
                    className={`tw:cursor-pointer! ${activeTab === "utility" ? "active" : ""}`}
                    onClick={() => setActiveTab("utility")}
                  >
                    <FaRobot className="tw:me-2!" /> Utility Alerts
                  </NavLink>
                </NavItem>
              </Nav>
            </CardBody>
          </Card>
        </Col>

        <Col md={8}>
          <Card className="border tw:shadow-sm!">
            <CardHeader className="bg-white tw:py-4! border-bottom tw:flex! tw:items-center! tw:justify-between!">
              <h6 className="tw:font-bold! text-dark tw:mb-0! tw:flex! tw:items-center! tw:gap-2!">
                <FaCode className="text-primary" /> cURL Request Example
              </h6>
              <Button
                color="light"
                size="sm"
                className="border"
                onClick={() => copyToClipboard(snippets[activeTab], activeTab)}
              >
                {copiedKey === activeTab ? <FaCheck className="text-success tw:me-1!" /> : <FaCopy className="tw:me-1!" />}
                {copiedKey === activeTab ? "Copied" : "Copy Code"}
              </Button>
            </CardHeader>
            <CardBody className="tw:p-4! bg-dark rounded-bottom">
              <pre className="text-light tw:mb-0!" style={{ fontSize: "13px", lineHeight: 1.6, overflowX: "auto", backgroundColor: "transparent" }}>
                <code style={{ backgroundColor: "transparent", color: "#f8f9fa", fontFamily: "monospace" }}>{snippets[activeTab]}</code>
              </pre>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </div>
  );
};

export default TelegramDocs;
