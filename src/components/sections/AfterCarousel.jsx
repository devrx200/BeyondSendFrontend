import { Container } from "@/components/ui/grid";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  Send as FaPaperPlane,
  CircleCheck as FaCheckCircle,
  Users as FaUsers,
  RadioTower as FaBroadcastTower,
  MessagesSquare as FaComments,
  Server as FaServer
} from "lucide-react";

const PLATFORM_STATS = [
  {
    value: "100M+",
    labelEn: "Messages Delivered",
    labelHi: "वितरित संदेश",
    Icon: FaPaperPlane,
    color: "primary",
  },
  {
    value: "99.9%",
    labelEn: "Delivery Success Rate",
    labelHi: "सफल वितरण दर",
    Icon: FaCheckCircle,
    color: "success",
  },
  {
    value: "1,500+",
    labelEn: "Enterprise Clients",
    labelHi: "एंटरप्राइज ग्राहक",
    Icon: FaUsers,
    color: "navy",
  },
  {
    value: "28+",
    labelEn: "Telecom Gateways",
    labelHi: "टेलीकॉम गेटवे",
    Icon: FaBroadcastTower,
    color: "warning",
  },
  {
    value: "4 Channels",
    labelEn: "SMS, WhatsApp, RCS, Email",
    labelHi: "एसएमएस, व्हाट्सएप, आरसीएस",
    Icon: FaComments,
    color: "info",
  },
  {
    value: "99.99%",
    labelEn: "Platform SLA Uptime",
    labelHi: "प्लेटफॉर्म अपटाइम",
    Icon: FaServer,
    color: "danger",
  },
];

const colorMap = {
  navy: { bar: "#16805d", bg: "#e7f8ef", icon: "#16805d" },
  primary: { bar: "#906600", bg: "#fff3c4", icon: "#906600" },
  danger: { bar: "#C62828", bg: "#FCEBEB", icon: "#C62828" },
  success: { bar: "#2E7D32", bg: "#EAF3DE", icon: "#2E7D32" },
  warning: { bar: "#E65100", bg: "#FAEEDA", icon: "#E65100" },
  info: { bar: "#16805d", bg: "#e7f8ef", icon: "#16805d" },
};

const AfterCarousel = () => {
  const { isHindi } = useLanguage();

  return (
    <Container className="tw:my-4!">
      <div className="stats-banner-container">
        <div className="stat-cards-grid">
          {PLATFORM_STATS.map((item, i) => {
            const c = colorMap[item.color] || colorMap.primary;
            const IconComp = item.Icon;

            return (
              <div key={i} className="tw:h-full!">
                <div
                  className="stat-card-item tw:rounded-lg! tw:flex! tw:flex-col! tw:items-center! tw:justify-center! tw:h-full!"
                  style={{ borderTop: `4px solid ${c.bar}` }}
                >
                  <div className="tw:flex! tw:flex-col! tw:items-center! tw:justify-center! tw:py-2.5! tw:px-2! tw:w-full! tw:text-center!">
                    <div
                      className="tw:rounded-full! tw:flex! tw:items-center! tw:justify-center! stat-icon-wrap tw:mb-1.5!"
                      style={{ background: c.bg, color: c.icon }}
                    >
                      <IconComp />
                    </div>

                    <span className="stat-value tw:font-bold! text-dark tw:leading-none!">
                      {item.value}
                    </span>

                    <small className="stat-label text-secondary tw:text-center! tw:font-semibold! tw:leading-tight! tw:mt-1.5! tw:pt-1!">
                      {isHindi ? item.labelHi : item.labelEn}
                    </small>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </Container>
  );
};

export default AfterCarousel;