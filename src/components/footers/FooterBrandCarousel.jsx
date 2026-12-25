import { useEffect, useRef, useState } from "react";
import {
  Building as FaBuilding
} from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import apiClient, { BASE_HOST } from "@apiService";

const BrandItem = ({ brand }) => {
  const [imgError, setImgError] = useState(false);

  const getUrl = (path) => {
    if (!path) return "";
    if (path.startsWith("http://") || path.startsWith("https://")) return path;
    const cleanPath = path.replace(/\\/g, "/");
    return `${BASE_HOST}/${cleanPath.replace(/^\/+/, '')}`;
  };

  const imgUrl = getUrl(brand.image);

  if (imgError || !imgUrl) {
    return (
      <div className="brand-fallback-badge">
        <FaBuilding style={{ color: "#906600", fontSize: "1.1rem" }} />
        <span>{brand.name || "Partner"}</span>
      </div>
    );
  }

  return (
    <div className="brand-card-item">
      <img
        src={imgUrl}
        alt={brand.name || "Partner Brand"}
        style={{
          height: "48px",
          maxWidth: "160px",
          objectFit: "contain",
          display: "block"
        }}
        onError={() => setImgError(true)}
      />
    </div>
  );
};

const FooterBrandCarousel = () => {
  const { isHindi } = useLanguage();
  const [brands, setBrands] = useState([]);
  const marqueeRef = useRef(null);
  const speedRef = useRef(0.45);
  const isPaused = useRef(false);
  const contentWidthRef = useRef(0);

  /* ================= FETCH BRANDS ================= */
  useEffect(() => {
    const fetchBrands = async () => {
      try {
        const res = await apiClient.get('/brands/list');
        const list = res?.data || res || [];
        const activeBrands = (Array.isArray(list) ? list : [])
          .filter((b) => b.isActive)
          .sort((a, b) => (a.position || 0) - (b.position || 0));

        // Default fallbacks if no brands in DB
        if (activeBrands.length === 0) {
          setBrands([
            { name: "BeyondSend", image: "/beyondsend-logo.svg", isActive: true }
          ]);
        } else {
          setBrands(activeBrands);
        }
      } catch (err) {
        console.error("Failed to fetch brands", err);
        setBrands([
          { name: "BeyondSend", image: "/beyondsend-logo.svg", isActive: true }
        ]);
      }
    };

    fetchBrands();
  }, []);

  /* ================= MARQUEE LOGIC ================= */
  useEffect(() => {
    if (!brands.length) return;

    const marquee = marqueeRef.current;
    if (!marquee) return;

    let x = 0;
    let animationId;

    const measureWidth = () => {
      if (marquee) {
        contentWidthRef.current = marquee.scrollWidth / 2;
      }
    };

    measureWidth();
    window.addEventListener("resize", measureWidth);

    const animate = () => {
      if (!isPaused.current && marquee && contentWidthRef.current > 0) {
        x -= speedRef.current;
        if (Math.abs(x) >= contentWidthRef.current) {
          x = 0;
        }
        marquee.style.transform = `translateX(${x}px)`;
      }
      animationId = requestAnimationFrame(animate);
    };

    animate();

    return () => {
      cancelAnimationFrame(animationId);
      window.removeEventListener("resize", measureWidth);
    };
  }, [brands]);

  if (!brands.length) return null;

  return (
    <>

      <section
        className="tw:py-6! border-top border-bottom"
        style={{
          background: "#fffdf7",
          borderColor: "#eee9dd",
        }}
      >
        <div className="tw:w-full tw:mx-auto tw:px-3 tw:px-4!">
          <div className="tw:text-center! tw:mb-4! tw:px-2!">
            <span
              className="tw:inline-block! tw:px-4! tw:py-1! tw:rounded-full! tw:font-bold! tw:uppercase!"
              style={{
                fontSize: "clamp(0.68rem, 2.2vw, 0.78rem)",
                letterSpacing: "0.08em",
                color: "#705000",
                background: "rgba(245, 189, 31, 0.12)",
                border: "1px solid rgba(170, 120, 0, 0.24)",
                lineHeight: "1.4",
                maxWidth: "96%",
                wordBreak: "break-word",
              }}
            >
              {isHindi ? "हमारे पार्टनर्स और क्लाइंट्स" : "Our Partners & Clients"}
            </span>
          </div>

          {/* VIEWPORT */}
          <div
            style={{ overflow: "hidden", width: "100%" }}
            onMouseEnter={() => (isPaused.current = true)}
            onMouseLeave={() => (isPaused.current = false)}
            onTouchStart={() => (isPaused.current = true)}
            onTouchEnd={() => (isPaused.current = false)}
          >
            {/* MOVING STRIP */}
            <div
              ref={marqueeRef}
              style={{
                display: "flex",
                gap: "24px",
                width: "max-content",
                alignItems: "center",
                willChange: "transform",
                padding: "6px 0",
              }}
            >
              {[...brands, ...brands].map((brand, i) => (
                <BrandItem key={i} brand={brand} />
              ))}
            </div>
          </div>
        </div>
      </section>
    </>
  );
};

export default FooterBrandCarousel;
