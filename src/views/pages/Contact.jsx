import { useState, useEffect } from 'react';
import { Row, Col } from "@/components/ui/grid";
import {
  MapPin as FaMapMarkerAlt,
  Phone as FaPhone,
  Clock as FaClock,
  UserRound as FaUserTie,
  Mail as FaEnvelope,
  Building as FaBuilding,
  Printer as FaFax
} from "lucide-react";
import {
  FacebookFMark as FaFacebookF,
  InstagramMark as FaInstagram,
  LinkedinInMark as FaLinkedinIn,
  YoutubeMark as FaYoutube,
  TwitterMark as FaTwitter
} from "@/components/common/BrandMarks";
import { PageLayout, PageLoader } from "@/components";
import { useLanguage } from '../../contexts/LanguageContext';
import apiClient, { BASE_HOST as API } from "@apiService";
// Office image is served from public folder at root path
const officeImage = '/image.png';

/* ── Reusable contact info row ── */
const ContactRow = ({ icon, label, value, href, color = 'gold' }) => {
  const colorMap = {
    gold:   { bg: 'rgba(245,189,31,0.14)', text: '#805c00' },
    teal:   { bg: 'rgba(15,139,109,0.12)', text: '#087e62' },
    orange: { bg: 'rgba(234,88,12,0.1)',   text: '#c2410c' },
    green:  { bg: 'rgba(32,201,151,0.1)',  text: '#20c997' },
  };
  const c = colorMap[color] || colorMap.gold;
  return (
    <div className="contact-info-row">
      <div
        className="contact-info-icon tw:shrink-0!"
        style={{ background: c.bg, color: c.text }}
      >
        {icon}
      </div>
      <div className="tw:min-w-0! tw:grow!">
        <div className="contact-info-label">{label}</div>
        {href ? (
          <a href={href} className="small tw:font-semibold! text-dark tw:no-underline! tw:break-words!" style={{ color: '#292929' }}>
            {value}
          </a>
        ) : (
          <div className="small tw:font-semibold! tw:break-words!" style={{ color: '#292929' }}>{value}</div>
        )}
      </div>
    </div>
  );
};

/* ── Contact card (Dept / Directorate) ── */
const ContactCard = ({ item, isHindi }) => {
  const isPrimary = item.color === 'primary';
  return (
    <div className="contact-dept-card">
      <div className={`contact-dept-card-accent-bar${isPrimary ? '' : ' green'}`} />
      <div className={`contact-dept-card-header${isPrimary ? '' : ' green'}`}>
        <div className="tw:flex! tw:items-center! tw:gap-4!">
          <div
            className={`pub-icon-box ${isPrimary ? 'pub-icon-box-blue' : 'pub-icon-box-teal'}`}
            style={{ width: 54, height: 54, borderRadius: 14, fontSize: 22 }}
            aria-hidden="true"
          >
            <FaBuilding />
          </div>
          <div>
            <span
              className="tw:block! tw:mb-1! tw:font-bold!"
              style={{ fontSize: '0.64rem', letterSpacing: '0.08em', opacity: 0.7, textTransform: 'uppercase', color: isPrimary ? '#805c00' : '#16805d' }}
            >
              {item.badge}
            </span>
            <h3 className="h5 tw:font-semibold! tw:mb-0! tw:leading-tight!" style={{ color: 'var(--pub-navy-900)' }}>{item.title}</h3>
            <small style={{ color: '#746f64' }}>{item.subtitle}</small>
          </div>
        </div>
      </div>

      <div className="tw:px-6! tw:py-4!">
        <ContactRow icon={<FaMapMarkerAlt />} label={isHindi ? 'कार्यालय पता' : 'Office Address'} value={item.address} color={isPrimary ? 'gold' : 'green'} />
        {item.phone && (
          <ContactRow icon={<FaPhone />} label={isHindi ? 'फ़ोन' : 'Phone'} value={item.phone} href={`tel:${item.phone}`} color={isPrimary ? 'gold' : 'green'} />
        )}
        {item.fax && (
          <ContactRow icon={<FaFax />} label="Fax" value={item.fax} color={isPrimary ? 'gold' : 'green'} />
        )}
        <ContactRow icon={<FaEnvelope />} label="Email" value={item.email} href={`mailto:${item.email}`} color={isPrimary ? 'gold' : 'green'} />
      </div>

      {/* Decorative dots */}
      <div className="tw:px-6! tw:pb-4! tw:flex! tw:gap-1! tw:items-center!" aria-hidden="true">
        <div style={{ width: 28, height: 4, borderRadius: 999, background: isPrimary ? '#d99a00' : '#16805d' }} />
        <div style={{ width: 14, height: 4, borderRadius: 999, background: isPrimary ? '#f5bd1f' : '#34d399' }} />
        <div style={{ width: 7,  height: 4, borderRadius: 999, background: isPrimary ? '#fff3c4' : '#ecfdf5' }} />
      </div>
    </div>
  );
};

/* ── Empty placeholder card ── */
const EmptyCard = ({ isDirectorate, isHindi }) => (
  <div className="contact-dept-card">
    <div className={`contact-dept-card-accent-bar${isDirectorate ? ' green' : ''}`} />
    <div className={`contact-dept-card-header${isDirectorate ? ' green' : ''}`}>
      <div className="tw:flex! tw:items-center! tw:gap-4!">
        <div
          className={`pub-icon-box ${isDirectorate ? 'pub-icon-box-teal' : 'pub-icon-box-blue'}`}
          style={{ width: 54, height: 54, borderRadius: 14, fontSize: 22 }}
          aria-hidden="true"
        >
          <FaBuilding />
        </div>
        <div>
          <span           style={{ fontSize: '0.64rem', letterSpacing: '0.08em', opacity: 0.7, textTransform: 'uppercase', color: isDirectorate ? '#16805d' : '#805c00', fontWeight: 700, display: 'block', marginBottom: 4 }}>
            {isDirectorate ? 'CONTACT · HEAD OFFICE' : 'CONTACT · BRANCH OFFICE'}
          </span>
          <h3 className="h5 tw:font-semibold! tw:mb-0! tw:leading-tight!" style={{ color: 'var(--pub-navy-900)' }}>
            {isDirectorate ? (isHindi ? 'प्रधान कार्यालय' : 'Head Office') : (isHindi ? 'शाखा कार्यालय' : 'Branch Office')}
          </h3>
          <small style={{ color: '#746f64' }}>{isHindi ? 'बियॉन्डसेंड' : 'BeyondSend'}</small>
        </div>
      </div>
    </div>
    <div className="tw:px-6! tw:py-12! tw:text-center!">
      <div
        className={`tw:flex! tw:items-center! tw:justify-center! tw:rounded-full! tw:mb-4! tw:mx-auto! ${isDirectorate ? 'pub-icon-box-teal' : 'pub-icon-box-blue'}`}
        style={{ width: 60, height: 60, fontSize: 24 }}
        aria-hidden="true"
      >
        <FaBuilding style={{ color: '#fff' }} />
      </div>
      <h6 className="tw:font-semibold! tw:mb-1!" style={{ color: 'var(--pub-navy-800)' }}>
        {isDirectorate ? (isHindi ? 'कोई प्रधान कार्यालय रिकॉर्ड नहीं' : 'No Head Office Records') : (isHindi ? 'कोई शाखा कार्यालय रिकॉर्ड नहीं' : 'No Branch Office Records')}
      </h6>
      <small className="text-muted">{isHindi ? 'अभी कोई डेटा उपलब्ध नहीं है' : 'No data available for this section right now'}</small>
    </div>
  </div>
);

/* ══ Main Component ══ */
const Contact = () => {
  const { isHindi } = useLanguage();
  const [contact, setContact] = useState(null);
  const [loading, setLoading] = useState(true);
  const [cards, setCards] = useState([]);

  useEffect(() => {
    const load = async () => {
      try {
        const [contactRes, cardsRes] = await Promise.all([
          apiClient.get('/contact/detail'),
          apiClient.get('/contact-card/detail'),
        ]);
        setContact(contactRes?.data || contactRes || {});
        setCards(cardsRes?.data || cardsRes || []);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const address    = contact?.address    || {};
  const officeHours = contact?.officeHours || {};
  const officials  = contact?.officials  || [];
  const deptCards  = cards.filter((c) => c.type === 'department');
  const dirCards   = cards.filter((c) => c.type === 'directorate');

  const topCards = [
    {
      icon: <FaMapMarkerAlt size={18} />,
      label: isHindi ? 'कार्यालय का पता' : 'Office Address',
      color: 'gold',
      content: (
        <address className="small tw:mb-0!" style={{ fontStyle: 'normal', color: '#4a463c', lineHeight: 1.7 }}>
          {address.addressLine}<br />
          {address.city}, {address.state}<br />
          {address.pincode}
        </address>
      ),
    },
    {
      icon: <FaPhone size={18} />,
      label: isHindi ? 'संपर्क विवरण' : 'Contact Details',
      color: 'teal',
      content: (
        <>
          {address.phone && (
            <p className="small tw:mb-1!" style={{ color: '#4a463c' }}>
              <FaPhone size={11} className="tw:me-1!" aria-hidden="true" />
              <a href={`tel:${address.phone}`} className="text-dark tw:no-underline! tw:font-semibold!">{address.phone}</a>
            </p>
          )}
          {address.email && (
            <p className="small tw:mb-0!" style={{ color: '#4a463c' }}>
              <FaEnvelope size={11} className="tw:me-1!" aria-hidden="true" />
              <a href={`mailto:${address.email}`} className="text-dark tw:no-underline! tw:font-semibold!">{address.email}</a>
            </p>
          )}
        </>
      ),
    },
    {
      icon: <FaClock size={18} />,
      label: isHindi ? 'कार्य समय' : 'Office Hours',
      color: 'orange',
      content: officeHours.weekdays ? (
        <>
          <p className="small tw:mb-1!" style={{ color: '#4a463c' }}>{officeHours.weekdays}</p>
          <p className="small tw:mb-1!" style={{ color: '#4a463c' }}>{officeHours.saturday}</p>
          <p className="small tw:mb-0!" style={{ color: '#4a463c' }}>{officeHours.sunday}</p>
        </>
      ) : (
        <p className="small tw:mb-0! text-muted">{isHindi ? 'उपलब्ध नहीं' : 'Not Available'}</p>
      ),
    },
  ];

  const colorIconMap = {
    gold:   { bg: 'rgba(245,189,31,0.14)', color: '#805c00' },
    teal:   { bg: 'rgba(15,139,109,0.12)', color: '#087e62' },
    orange: { bg: 'rgba(234,88,12,0.1)',   color: '#c2410c' },
  };

  return (
    <PageLayout
      title="Contact Details"
      titleHi="संपर्क विवरण"
      description="Official contact details, support channels and team directory for BeyondSend."
      descriptionHi="बियॉन्डसेंड के आधिकारिक संपर्क विवरण, सहायता चैनल एवं टीम डायरेक्टरी।"
      showBreadcrumb
    >
      {loading && <PageLoader />}

      {/* ── Top Info Cards ── */}
      <Row className="grid-space-4 tw:mb-6!">
        {topCards.map((card, i) => {
          const ic = colorIconMap[card.color] || colorIconMap.gold;
          return (
            <Col xs={12} md={4} key={i}>
              <div className="contact-top-card">
                <div className="contact-top-card-header">
                  <div
                    style={{ width: 38, height: 38, borderRadius: 10, background: ic.bg, color: ic.color, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}
                    aria-hidden="true"
                  >
                    {card.icon}
                  </div>
                  <h2 className="contact-top-card-title">{card.label}</h2>
                </div>
                <div className="tw:p-4! tw:min-[768px]:p-6!">{card.content}</div>
              </div>
            </Col>
          );
        })}
      </Row>

      {/* ── Key Officials ── */}
      <div className="pub-card tw:mb-6!">
        <div className="pub-card-header">
          <h2 className="pub-card-header-title">
            <span className="pub-icon-box pub-icon-box-violet" style={{ width: 34, height: 34, borderRadius: 9, fontSize: 15 }} aria-hidden="true">
              <FaUserTie />
            </span>
            {isHindi ? 'प्रमुख नेतृत्व एवं अधिकारी' : 'Leadership & Key Officials'}
          </h2>
        </div>
        <div className="tw:px-4! tw:min-[768px]:px-6! tw:py-2!">
          <p className="text-muted small tw:mb-4! tw:mt-2!">
            {isHindi ? 'बियॉन्डसेंड प्लेटफ़ॉर्म नेतृत्व एवं प्रमुख अधिकारी' : 'BeyondSend platform leadership and key officials'}
          </p>

          {/* Headers — desktop only */}
          <Row className="tw:font-semibold! small text-muted border-bottom tw:pb-2! tw:mb-2! tw:hidden! tw:min-[768px]:flex!">
            <Col md={2} className="tw:text-center!">{isHindi ? 'प्रोफाइल' : 'Profile'}</Col>
            <Col md={4}>{isHindi ? 'नाम व पद' : 'Name & Designation'}</Col>
            <Col md={3}>{isHindi ? 'संपर्क' : 'Contact'}</Col>
            <Col md={3}>{isHindi ? 'सोशल मीडिया' : 'Social Media'}</Col>
          </Row>

          {officials.length === 0 && (
            <p className="text-muted small tw:text-center! tw:py-4!">
              {isHindi ? 'कोई अधिकारी उपलब्ध नहीं' : 'No officials available'}
            </p>
          )}

          {officials.map((official) => (
            <Row key={official._id} className="tw:items-center! tw:py-4! border-bottom grid-space-2">
              {/* Avatar */}
              <Col xs={12} sm={3} md={2} className="tw:text-center!">
                <img
                  src={official.image ? `${API}${official.image}` : '/default-avatar.svg'}
                  alt={official.name}
                  className="official-avatar"
                  loading="lazy"
                  onError={(e) => { e.target.src = '/default-avatar.svg'; }}
                />
              </Col>
              {/* Name */}
              <Col xs={12} sm={9} md={4} className="tw:text-center! tw:min-[576px]:text-start!">
                <div className="tw:font-semibold!" style={{ color: 'var(--pub-navy-900)' }}>{official.name}</div>
                <div className="small text-muted">{official.designation}</div>
              </Col>
              {/* Contact */}
              <Col xs={12} sm={6} md={3} className="small tw:break-words!">
                {official.phone && (
                  <div className="tw:mb-1!">
                    <FaPhone size={11} className="tw:me-1! text-muted" aria-hidden="true" />
                    <a href={`tel:${official.phone}`} className="text-dark tw:no-underline!">{official.phone}</a>
                  </div>
                )}
                {official.email && (
                  <div>
                    <FaEnvelope size={11} className="tw:me-1! text-muted" aria-hidden="true" />
                    <a href={`mailto:${official.email}`} className="text-dark tw:no-underline!">{official.email}</a>
                  </div>
                )}
              </Col>
              {/* Social */}
              <Col xs={12} sm={6} md={3}>
                <div className="tw:flex! tw:gap-2! tw:flex-wrap! tw:items-center!">
                  <a
                    href={official.linkedin || "https://www.linkedin.com/company/beyondsend"}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="official-social-btn tw:inline-flex! tw:items-center! tw:justify-center! tw:shadow-sm! tw:no-underline!"
                    aria-label="LinkedIn"
                    title={`${official.name} on LinkedIn`}
                    style={{ width: "36px", height: "36px", borderRadius: "10px", border: "1px solid #e2e8f0", background: "#ffffff" }}
                  >
                    <FaLinkedinIn size={15} style={{ color: "#0077b5" }} />
                  </a>
                  <a
                    href={official.facebook || "https://www.facebook.com/beyondsend"}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="official-social-btn tw:inline-flex! tw:items-center! tw:justify-center! tw:shadow-sm! tw:no-underline!"
                    aria-label="Facebook"
                    title={`${official.name} on Facebook`}
                    style={{ width: "36px", height: "36px", borderRadius: "10px", border: "1px solid #e2e8f0", background: "#ffffff" }}
                  >
                    <FaFacebookF size={14} style={{ color: "#1877f2" }} />
                  </a>
                  <a
                    href={official.instagram || "https://www.instagram.com/beyondsend"}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="official-social-btn tw:inline-flex! tw:items-center! tw:justify-center! tw:shadow-sm! tw:no-underline!"
                    aria-label="Instagram"
                    title={`${official.name} on Instagram`}
                    style={{ width: "36px", height: "36px", borderRadius: "10px", border: "1px solid #e2e8f0", background: "#ffffff" }}
                  >
                    <FaInstagram size={15} style={{ color: "#e4405f" }} />
                  </a>
                  <a
                    href={official.youtube || "https://www.youtube.com/@beyondsend"}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="official-social-btn tw:inline-flex! tw:items-center! tw:justify-center! tw:shadow-sm! tw:no-underline!"
                    aria-label="YouTube"
                    title={`${official.name} on YouTube`}
                    style={{ width: "36px", height: "36px", borderRadius: "10px", border: "1px solid #e2e8f0", background: "#ffffff" }}
                  >
                    <FaYoutube size={15} style={{ color: "#ff0000" }} />
                  </a>
                </div>
              </Col>
            </Row>
          ))}
        </div>
      </div>

      {/* ── Department & Directorate Cards ── */}
      <Row className="grid-space-0 tw:mb-6!">
        <Col xs={12} lg={6} className="tw:min-[992px]:pe-2!">
          {deptCards.length > 0
            ? deptCards.map((item, i) => <ContactCard key={i} item={item} isHindi={isHindi} />)
            : <EmptyCard isDirectorate={false} isHindi={isHindi} />}
        </Col>
        <Col xs={12} lg={6} className="tw:min-[992px]:ps-2!">
          {dirCards.length > 0
            ? dirCards.map((item, i) => <ContactCard key={i} item={item} isHindi={isHindi} />)
            : <EmptyCard isDirectorate isHindi={isHindi} />}
        </Col>
      </Row>

      {/* ── Office Image ── */}
      <div className="tw:mb-2!">
        <img
          src={officeImage}
          alt={isHindi ? 'बियॉन्डसेंड कार्यालय' : 'BeyondSend Office'}
          className="img-fluid tw:w-full! tw:mt-4!"
          style={{ maxHeight: 400, objectFit: 'cover', borderRadius: 'var(--pub-radius)', boxShadow: 'var(--pub-shadow-lg)' }}
          loading="lazy"
        />
      </div>
    </PageLayout>
  );
};

export default Contact;
