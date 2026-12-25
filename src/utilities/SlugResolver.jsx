import { Link, useLocation } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { useState, useEffect, useCallback } from "react";
import { Spinner } from "@/components/ui/feedback";
import { Container } from "@/components/ui/grid";
import { PageLoader } from "@/components";
import ImportantPageDetail from "../views/pages/ImportantPageDetail";
import RichContentPages from "../views/pages/RichContentPages";
import { useLanguage } from "../contexts/LanguageContext";
import apiClient from "@apiService";

const SITE_TITLE_SUFFIX = "BeyondSend";

const SlugResolver = ({ preview = false, fullSlugOverride }) => {
  const location = useLocation();
  const { isHindi } = useLanguage();
  const isPreview = preview || location.pathname.startsWith("/preview/");
  let slugForApi = fullSlugOverride || location.pathname.replace(/^\/+/, "");
  if (isPreview && !fullSlugOverride) {
    slugForApi = slugForApi.replace(/^preview\//, "");
  }

  const [status, setStatus] = useState("loading");
  const [pageData, setPageData] = useState(null);
  const [pageTitle, setPageTitle] = useState("");
  const [errorDetails, setErrorDetails] = useState("");

  const fetchData = useCallback(async (page = 1, limit = 10) => {
    try {
      setStatus("loading");
      const postSlug = async (slugVal) => {
        const payload = { fullSlug: slugVal, preview: isPreview, page, limit };
        const opt = { validateStatus: (status) => status < 500 };
        return await apiClient.post('/slug/resolve', payload, opt);
      };

      let response = await postSlug(slugForApi);

      if ((!response.data?.success || response.status !== 200) && (slugForApi === "about" || slugForApi === "about-us")) {
        const altSlug = slugForApi === "about" ? "about-us" : "about";
        const altResponse = await postSlug(altSlug);
        if (altResponse.status === 200 && altResponse.data?.success) {
          response = altResponse;
        }
      }

      const data = response.data;
      if (response.status === 200 && data?.success) {
        setPageData(data.data);
        setStatus(data.type);
        if (data.data) {
          const title = isHindi
            ? (data.data.titleHi || data.data.titleEn)
            : (data.data.titleEn || data.data.titleHi);
          setPageTitle(title || "");
        }
      } else {
        setStatus("404");
        if (data?.details) setErrorDetails(data.details);
      }
    } catch (error) {
      setStatus("404");
      if (error.response?.data?.details) {
        setErrorDetails(error.response.data.details);
      }
    }
  }, [slugForApi, isPreview, isHindi]);

  useEffect(() => {
    if (!slugForApi) {
      setStatus("404");
      return;
    }
    fetchData();
  }, [slugForApi, isPreview, fetchData]);

  if (status === "loading") {
    return (
      <>
        <Helmet>
          <html lang={isHindi ? "hi" : "en"} />
          <title>{isHindi ? "लोड हो रहा है..." : "Loading..."} - {SITE_TITLE_SUFFIX}</title>
        </Helmet>
        <PageLoader inline={true} />
      </>
    );
  }

  if (status === "important") {
    return <ImportantPageDetail prefetchedData={pageData} />;
  }

  if (status === "rich") {
    return <RichContentPages prefetchedData={pageData} preview={isPreview} />;
  }


  return (
    <>
      <Helmet>
        <html lang={isHindi ? "hi" : "en"} />
        <title>{isHindi ? "पेज नहीं मिला" : "Page Not Found"} - {SITE_TITLE_SUFFIX}</title>
        <meta name="robots" content="noindex, nofollow" />
        <meta name="description" content="Sorry, the requested page could not be found on BeyondSend." />
      </Helmet>
      <div className="tw:my-12!">
        <Container className="tw:py-12! tw:text-center! tw:shadow! tw:rounded-3xl!">
          <div className="tw:flex! tw:justify-center! tw:mb-4!">
            <img
              src="/404.svg"
              alt="404"
              style={{ maxWidth: "420px", width: "100%", height: "auto" }}
            />
          </div>

          <h2 className="tw:font-bold! tw:mb-2!" style={{ fontSize: "clamp(1.4rem, 2.5vw, 1.85rem)", color: "var(--adm-text)" }}>
            {isHindi ? "पृष्ठ नहीं मिला" : "Page Not Found"}
          </h2>
          <p className="text-muted tw:mx-auto! tw:mb-6!" style={{ maxWidth: 480, fontSize: "clamp(0.88rem, 1.3vw, 0.98rem)" }}>
            {isHindi
              ? "क्षमा करें, आप जिस पृष्ठ की तलाश कर रहे हैं वह उपलब्ध नहीं है अथवा स्थानांतरित कर दिया गया है।"
              : "Sorry, the page you are looking for does not exist, has been removed, or is temporarily unavailable."}
            {errorDetails && <small className="text-danger tw:mt-2! tw:block!">{errorDetails}</small>}
          </p>
          <div className="tw:flex! tw:justify-center! tw:gap-2!">
            <Link to="/" className="btn btn-primary tw:rounded-full! tw:px-6! tw:py-2! tw:font-semibold! tw:shadow-sm! tw:inline-flex! tw:items-center! tw:gap-2!">
              <span>{isHindi ? "होम पेज पर जाएं" : "Go to Home"}</span>
            </Link>
          </div>
        </Container>
      </div>
        </>
  );
};

export default SlugResolver;