import { useEffect, useState, useRef } from "react";
import { Link } from "react-router-dom";
import {
  Megaphone as FaBullhorn,
  Clock as FaClock
} from "lucide-react";
import Swal from "sweetalert2";
import { useLanguage } from "@/contexts/LanguageContext";
import apiClient from "@apiService";

const stripEmojis = (text = "") =>
  String(text)
    .replace(/\p{Extended_Pictographic}|\uFE0F|\u200D/gu, "")
    .replace(/\s{2,}/g, " ")
    .trim();

const NoticeTicker = () => {
  const [data, setData] = useState([]);
  const tickerRef = useRef(null);
  const { isHindi } = useLanguage();

  /* = FETCH NOTICES == */
  useEffect(() => {
    let isMounted = true;
    const fetchNotices = async () => {
      try {
        const res = await apiClient.get('/notice-ticker/list');
        const notices = res?.data || res || [];
        if (isMounted) {
          if (notices.length > 0) {
            setData(notices);
          } else {
            setData([
              {
                titleHin: "बियॉन्डसेंड ने उच्च गति ओमनीचैनल एसएमएस, व्हाट्सएप एवं आरसीएस गेटवे सक्रिय किया।",
                titleEng: "BeyondSend deploys next-generation high-throughput SMS, WhatsApp and RCS enterprise gateway.",
                link: "/announcements",
                createdAt: new Date().toISOString(),
              },
            ]);
          }
        }
      } catch (err) {
        if (isMounted) {
          console.error("Notice ticker load failed", err);
          setData([
            {
              titleHin: "बियॉन्डसेंड ने उच्च गति ओमनीचैनल एसएमएस, व्हाट्सएप एवं आरसीएस गेटवे सक्रिय किया।",
              titleEng: "BeyondSend deploys next-generation high-throughput SMS, WhatsApp and RCS enterprise gateway.",
              link: "/announcements",
              createdAt: new Date().toISOString(),
            },
          ]);
        }
      }
    };
    fetchNotices();

    return () => {
      isMounted = false;
    };
  }, []);

  const formatDate = (date) => {
    if (!date) return "";
    return new Date(date).toLocaleDateString(isHindi ? "hi-IN" : "en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  /* == EXTERNAL LINK CONFIRM = */
  const handleExternalClick = async (e, item) => {
    e.preventDefault();

    const confirm = await Swal.fire({
      title: isHindi ? "बाहरी लिंक" : "External Link",
      text: isHindi
        ? "आप एक बाहरी वेबसाइट पर जा रहे हैं। जारी रखें?"
        : "You are about to open an external website. Continue?",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: isHindi ? "हाँ, जारी रखें" : "Yes, Continue",
      cancelButtonText: isHindi ? "रद्द करें" : "Cancel",
    });

    if (!confirm.isConfirmed) return;

    if (item.openInNewTab) {
      window.open(item.link, "_blank", "noopener,noreferrer");
    } else {
      window.open(item.link, "_self");
    }
  };

  // Duplicate items to ensure smooth continuous marquee loop
  const displayItems = data.length > 0 ? [...data, ...data] : [];

  return (
    <aside
      className="adm-ticker-bar"
      aria-label={isHindi ? "सूचना बुलेटिन" : "Notice Ticker"}
    >
      <div className="adm-ticker-inner">
        {/* LEFT BADGE */}
        <div className="adm-ticker-badge">
          <span className="adm-ticker-pulse-dot" aria-hidden="true" />
          <FaBullhorn size={12} aria-hidden="true" />
          <span>{isHindi ? "नवीन सूचना" : "New Updates"}</span>
        </div>

        {/* MARQUEE CONTAINER */}
        <div
          className="adm-ticker-marquee"
          onMouseEnter={() => {
            if (tickerRef.current) tickerRef.current.style.animationPlayState = "paused";
          }}
          onMouseLeave={() => {
            if (tickerRef.current) tickerRef.current.style.animationPlayState = "running";
          }}
          onTouchStart={() => {
            if (tickerRef.current) tickerRef.current.style.animationPlayState = "paused";
          }}
          onTouchEnd={() => {
            if (tickerRef.current) tickerRef.current.style.animationPlayState = "running";
          }}
        >
          <div ref={tickerRef} className="adm-ticker-track">
            {displayItems.length === 0 ? (
              <span className="adm-ticker-empty">
                {isHindi ? "कोई सूचना उपलब्ध नहीं है" : "No updates available"}
              </span>
            ) : (
              displayItems.map((item, index) => {
                const rawTitle = isHindi && item.titleHin ? item.titleHin : item.titleEng || item.titleHin;
                const title = stripEmojis(rawTitle);

                const content = (
                  <div className="adm-ticker-chip">
                    <span className="adm-ticker-title">{title}</span>
                    {item.createdAt && (
                      <span className="adm-ticker-date">
                        <FaClock size={10} />
                        {formatDate(item.createdAt)}
                      </span>
                    )}
                  </div>
                );

                return item.isExternal ? (
                  <a
                    key={index}
                    href={item.link}
                    onClick={(e) => handleExternalClick(e, item)}
                    className="adm-ticker-link"
                    title={title}
                  >
                    {content}
                  </a>
                ) : (
                  <Link
                    key={index}
                    to={item.link || "#"}
                    className="adm-ticker-link"
                    title={title}
                  >
                    {content}
                  </Link>
                );
              })
            )}
          </div>
        </div>
      </div>
    </aside>
  );
};

export default NoticeTicker;
