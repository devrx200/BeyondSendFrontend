import { useState } from "react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Row, Col } from "@/components/ui/grid";
import { Nav, NavItem, NavLink } from "@/components/ui/navigation";
import {
  Book as FaBook,
  Code as FaCode,
  Copy as FaCopy,
  Check as FaCheck,
  Server as FaServer,
  Terminal as FaTerminal
} from "lucide-react";
import Swal from "sweetalert2";

const snippets = {
  SMS: {
    curl: `curl -X POST https://api.beyondsend.in/v1/sms/send \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "to": "+919876543210",
    "senderId": "BYDSND",
    "templateId": "1407161234567890123",
    "message": "Your BeyondSend verification OTP is 482910."
  }'`,
    node: `const axios = require('axios');

const res = await axios.post('https://api.beyondsend.in/v1/sms/send', {
  to: '+919876543210',
  senderId: 'BYDSND',
  templateId: '1407161234567890123',
  message: 'Your BeyondSend verification OTP is 482910.'
}, {
  headers: { 'Authorization': 'Bearer YOUR_API_KEY' }
});
console.log(res.data);`,
    python: `import requests

url = "https://api.beyondsend.in/v1/sms/send"
headers = {"Authorization": "Bearer YOUR_API_KEY"}
payload = {
    "to": "+919876543210",
    "senderId": "BYDSND",
    "templateId": "1407161234567890123",
    "message": "Your BeyondSend verification OTP is 482910."
}

res = requests.post(url, json=payload, headers=headers)
print(res.json())`
  },
  WHATSAPP: {
    curl: `curl -X POST https://api.beyondsend.in/v1/whatsapp/send \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "to": "+919876543210",
    "templateName": "order_dispatch_update",
    "language": "en_US",
    "parameters": ["John", "ORD-9982", "https://beyondsend.in/track/9982"]
  }'`,
    node: `const axios = require('axios');

const res = await axios.post('https://api.beyondsend.in/v1/whatsapp/send', {
  to: '+919876543210',
  templateName: 'order_dispatch_update',
  language: 'en_US',
  parameters: ['John', 'ORD-9982', 'https://beyondsend.in/track/9982']
}, {
  headers: { 'Authorization': 'Bearer YOUR_API_KEY' }
});`,
    python: `import requests

res = requests.post("https://api.beyondsend.in/v1/whatsapp/send",
    headers={"Authorization": "Bearer YOUR_API_KEY"},
    json={
        "to": "+919876543210",
        "templateName": "order_dispatch_update",
        "language": "en_US",
        "parameters": ["John", "ORD-9982", "https://beyondsend.in/track/9982"]
    }
)`
  }
};

const ApiDocViewer = () => {
  const [channel, setChannel] = useState("SMS");
  const [lang, setLang] = useState("curl");

  const code = snippets[channel]?.[lang] || "// Code example";

  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    Swal.fire({
      icon: "success",
      title: "Copied!",
      timer: 1000,
      showConfirmButton: false
    });
  };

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
              <FaBook size={20} className="text-white" />
            </div>
            <div>
              <h5 className="tw:font-bold! tw:mb-0! text-white">Developer API Documentation</h5>
              <small className="text-white-50" style={{ fontSize: "12px" }}>
                Integrate BeyondSend high-speed messaging into your backend applications
              </small>
            </div>
          </div>
          <Badge color="info" className="tw:py-1.5! tw:px-4! tw:rounded-full! tw:font-semibold!">
            API Version: v1.4 REST
          </Badge>
        </CardHeader>

        <CardBody className="tw:p-6! bg-light">
          <Row className="grid-space-4">
            {/* CHANNEL SELECTOR */}
            <Col xs={12}>
              <div className="tw:flex! tw:gap-2! tw:mb-2!">
                {["SMS", "WHATSAPP"].map((ch) => (
                  <Button
                    key={ch}
                    size="sm"
                    color={channel === ch ? "primary" : "light"}
                    className="border tw:font-bold! tw:px-4!"
                    onClick={() => setChannel(ch)}
                  >
                    {ch === "SMS" ? "SMS DLT Dispatch" : "WhatsApp Cloud API"}
                  </Button>
                ))}
              </div>
            </Col>

            {/* CODE VIEWER BOX */}
            <Col xs={12}>
              <div className="tw:rounded-lg! border tw:overflow-hidden! tw:shadow-sm! bg-dark">
                <div className="tw:p-2.5! bg-black bg-opacity-40 tw:flex! tw:justify-between! tw:items-center! border-bottom border-secondary border-opacity-20">
                  <div className="tw:flex! tw:gap-2!">
                    {["curl", "node", "python"].map((l) => (
                      <span
                        key={l}
                        role="button"
                        onClick={() => setLang(l)}
                        className={`badge tw:font-mono! tw:px-2.5! tw:py-1.5! tw:cursor-pointer! ${lang === l ? "bg-primary text-white" : "bg-transparent text-secondary"}`}
                      >
                        {l.toUpperCase()}
                      </span>
                    ))}
                  </div>
                  <Button size="sm" color="light" outline className="tw:p-1! tw:px-2.5!" onClick={handleCopy}>
                    <FaCopy size={11} className="tw:me-1!" /> Copy Code
                  </Button>
                </div>
                <pre className="tw:p-3.5! tw:mb-0! text-light tw:font-mono!" style={{ fontSize: "12.5px", lineHeight: "1.6" }}>
                  {code}
                </pre>
              </div>
            </Col>

            {/* RESPONSE SAMPLE */}
            <Col xs={12}>
              <div className="tw:p-4! bg-white tw:rounded-lg! border tw:shadow-xs!">
                <small className="tw:font-bold! text-muted tw:uppercase! tw:block! tw:mb-1!">
                  Sample JSON Response (HTTP 200 OK)
                </small>
                <pre className="tw:mb-0! text-dark tw:font-mono! bg-light tw:p-2.5! tw:rounded-md! border" style={{ fontSize: "12px" }}>
{`{
  "success": true,
  "messageId": "msg_9011af28ec",
  "status": "QUEUED",
  "creditsDeducted": 1.0,
  "timestamp": 1758650892
}`}
                </pre>
              </div>
            </Col>
          </Row>
        </CardBody>
      </Card>
    </div>
  );
};

export default ApiDocViewer;
