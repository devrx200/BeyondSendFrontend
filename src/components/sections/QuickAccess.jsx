import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { Container, Row, Col } from "@/components/ui/grid";
import { Card, CardBody } from "@/components/ui/card";
import apiClient from "@apiService";
import {
  MessageCircleMore as FaCommentDots,
  Mail as FaEnvelope,
  Headset as FaHeadset,
  Code as FaCode,
  CircleHelp as FaQuestionCircle,
  LayoutGrid as FaThLarge,
  Link as FaLink,
  ExternalLink as FaExternalLinkAlt
} from "lucide-react";
import {
  WhatsappMark as FaWhatsapp
} from "@/components/common/BrandMarks";
import { ICONS } from "@/utilities/icons";
import { useLanguage } from "@/contexts/LanguageContext";

const COLOR_PALETTE = [
  { color: "#8f6500", bg: "#fff3c4" },
  { color: "#16805d", bg: "#e7f8ef" },
  { color: "#16805d", bg: "#e7f8ef" },
  { color: "#b45309", bg: "#fff0dc" },
  { color: "#be123c", bg: "#fff0f2" },
  { color: "#292929", bg: "#f3f2ee" },
];

const DEFAULT_QUICK_LINKS = [
  { id: 1, titleEn: "SMS Campaigns", titleHi: "एसएमएस अभियान", link: "/features", icon: "FaCommentDots", Icon: FaCommentDots, color: "#8f6500", bg: "#fff3c4" },
  { id: 2, titleEn: "WhatsApp API", titleHi: "व्हाट्सएप एपीआई", link: "/features", icon: "FaWhatsapp", Icon: FaWhatsapp, color: "#20c997", bg: "#ecfdf5" },
  { id: 3, titleEn: "Email Marketing", titleHi: "ईमेल ऑटोमेशन", link: "/features", icon: "FaEnvelope", Icon: FaEnvelope, color: "#16805d", bg: "#e7f8ef" },
  { id: 4, titleEn: "Voice & BPO", titleHi: "वॉयस सपोर्ट", link: "/contact", icon: "FaHeadset", Icon: FaHeadset, color: "#fe9365", bg: "#fff7ed" },
  { id: 5, titleEn: "Developer Docs", titleHi: "एपीआई दस्तावेज़", link: "/downloads", icon: "FaCode", Icon: FaCode, color: "#292929", bg: "#f3f2ee" },
  { id: 6, titleEn: "Help & Support", titleHi: "सहायता केंद्र", link: "/help", icon: "FaQuestionCircle", Icon: FaQuestionCircle, color: "#fe5d70", bg: "#fff1f2" },
];

const QuickAccess = ({ isHindi: propIsHindi }) => {
  const { isHindi: ctxIsHindi } = useLanguage();
  const isHindi = propIsHindi !== undefined ? propIsHindi : ctxIsHindi;

  const [links, setLinks] = useState(DEFAULT_QUICK_LINKS);

  useEffect(() => {
    let isMounted = true;

    const fetchQuickAccess = async () => {
      try {
        const res = await apiClient.get('/quick-access/list');
        const list = res?.data || res || [];
        if (isMounted && Array.isArray(list) && list.length > 0) {
          const activeItems = list.filter((item) => item.isActive !== false);
          if (activeItems.length > 0) {
            setLinks(activeItems);
          }
        }
      } catch {
        // Fallback gracefully to default links
      }
    };

    fetchQuickAccess();

    return () => {
      isMounted = false;
    };
  }, []);

  return (
    <Container className="tw:my-4!">
      {/* Unified Card Container Matching Portal Theme */}
      <Card className="quick-access-card border-0 tw:rounded-2xl! tw:overflow-hidden!">
        {/* Unified Command-Center Header */}
        <div className="gov-card-header tw:flex! tw:items-center! tw:gap-4!">
          <div className="gov-card-header-icon">
            <FaThLarge size={18} color="#fff" />
          </div>
          <div>
            <h4 className="tw:font-bold! tw:mb-0! text-white fs-6">
              {isHindi ? "त्वरित पहुंच" : "Quick Access"}
            </h4>
            <p className="text-white-50 tw:mb-0! small">
              {isHindi
                ? "प्लेटफ़ॉर्म सेवाओं, मैसेजिंग एपीआई और टेलीकॉम चैनलों तक त्वरित पहुंच"
                : "Instant access to messaging channels, telecom APIs, and customer support"}
            </p>
          </div>
        </div>

        {/* Cards Grid */}
        <CardBody className="tw:p-4! tw:min-[768px]:p-3.5!">
          <Row className="grid-space-4 tw:justify-center!">
            {links.map((item, index) => {
              const colorInfo = COLOR_PALETTE[index % COLOR_PALETTE.length];
              const color = colorInfo.color;
              const bg = colorInfo.bg;

              // Title resolution
              const titleEn = item.titleEn || item.titleEng || item.name || "Quick Link";
              const titleHi = item.titleHi || item.titleHin || titleEn;

              // URL & External check
              const targetUrl = item.link || item.url || "#";
              const isExternal = item.isExternal || targetUrl.startsWith("http://") || targetUrl.startsWith("https://");

              // Dynamic Icon resolution
              let ResolvedIcon = item.Icon;
              if (!ResolvedIcon && item.icon && ICONS[item.icon]) {
                ResolvedIcon = ICONS[item.icon];
              }
              if (!ResolvedIcon) {
                ResolvedIcon = FaLink;
              }

              const CardContent = (
                <div
                  className="tw:h-full! gov-interactive-card tw:text-center! tw:p-2! tw:flex! tw:flex-col! tw:items-center! tw:relative!"
                  style={{
                    borderTop: `4px solid ${color}`,
                    minHeight: "142px"
                  }}
                >
                  {isExternal && (
                    <FaExternalLinkAlt
                      className="tw:absolute! tw:top-0! tw:end-0! tw:m-2! text-muted"
                      size={10}
                      title="Opens in new tab"
                    />
                  )}

                  {/* Icon Circle */}
                  <div
                    className="tw:mx-auto! tw:mb-2! tw:flex! tw:items-center! tw:justify-center! tw:rounded-full!"
                    style={{
                      width: "42px",
                      height: "42px",
                      transition: "all 0.3s ease",
                      background: bg,
                      color: color
                    }}
                  >
                    <ResolvedIcon style={{ fontSize: "20px" }} />
                  </div>

                  {/* Primary Label */}
                  <p
                    className="quick-access-title tw:mb-0! tw:font-bold! text-dark tw:leading-tight! tw:w-full!"
                    style={{
                      fontSize: "13.5px",
                      transition: "color 0.2s ease"
                    }}
                    title={isHindi ? titleHi : titleEn}
                  >
                    {isHindi ? titleHi : titleEn}
                  </p>

                  {/* Secondary Label */}
                  <p
                    className="quick-access-subtitle tw:mb-0! text-muted tw:mt-1! tw:w-full!"
                    style={{ fontSize: "11px" }}
                    title={isHindi ? titleEn : titleHi}
                  >
                    {isHindi ? titleEn : titleHi}
                  </p>
                </div>
              );

              return (
                <Col key={item._id || item.id || index} xs={6} sm={4} md={4} lg={2}>
                  {isExternal ? (
                    <a
                      href={targetUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="tw:no-underline! tw:block! tw:h-full!"
                    >
                      {CardContent}
                    </a>
                  ) : (
                    <Link to={targetUrl} className="tw:no-underline! tw:block! tw:h-full!">
                      {CardContent}
                    </Link>
                  )}
                </Col>
              );
            })}
          </Row>
        </CardBody>
      </Card>
    </Container>
  );
};

export default QuickAccess;