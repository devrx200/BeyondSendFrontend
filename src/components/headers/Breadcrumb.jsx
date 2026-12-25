import { Link, useLocation } from "react-router-dom";
import { Container } from "@/components/ui/grid";
import { Breadcrumb, BreadcrumbItem } from "@/components/ui/navigation";
import {
  House as FaHome,
  ChevronRight as FaChevronRight
} from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";

const DynamicBreadcrumb = () => {
  const location = useLocation();
  const { isHindi } = useLanguage();

  const pathnames = location.pathname.split("/").filter(Boolean);

  // Hide breadcrumb on home page
  if (pathnames.length === 0) return null;

  // Convert slug to readable text
  const formatName = (text) => {
    return text
      .replace(/-/g, " ")
      .replace(/_/g, " ")
      .replace(/\b\w/g, (char) => char.toUpperCase());
  };

  return (
    <Container className="tw:mt-4!">

      <Breadcrumb
        aria-label={isHindi ? "ब्रेडक्रम्ब नेविगेशन" : "Breadcrumb navigation"}
        listClassName="bg-white tw:px-4! tw:py-2! tw:rounded-lg! tw:shadow-sm! border tw:mb-6! tw:items-center! tw:flex-wrap!"
      >

        {/* Home */}
        <BreadcrumbItem>
          <Link
            to="/"
            className="tw:no-underline! text-primary tw:flex! tw:items-center! tw:gap-1! tw:font-medium!"
          >
            <FaHome size={13} aria-hidden="true" />
            {isHindi ? "होम" : "Home"}
          </Link>
        </BreadcrumbItem>

        {/* Dynamic Routes */}
        {pathnames.map((segment, index) => {
          const routeTo = `/${pathnames.slice(0, index + 1).join("/")}`;
          const isLast = index === pathnames.length - 1;

          return (
            <BreadcrumbItem
              key={routeTo}
              active={isLast}
              className={`tw:flex! tw:items-center! tw:gap-1! ${isLast ? "tw:font-semibold! text-secondary" : ""
                }`}
              style={isLast ? { maxWidth: '60vw', overflow: 'hidden' } : undefined}
            >
              {isLast ? (
                <span className="tw:truncate! tw:inline-block!" style={{ maxWidth: '100%' }}>{formatName(segment)}</span>
              ) : (
                <Link
                  to={routeTo}
                  className="tw:no-underline! text-primary tw:font-medium!"
                >
                  {formatName(segment)}
                </Link>
              )}
            </BreadcrumbItem>
          );
        })}

      </Breadcrumb>

    </Container>
  );
};

export default DynamicBreadcrumb;
