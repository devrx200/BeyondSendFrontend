import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { Container, Row, Col } from "@/components/ui/grid";
import { Button } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { Modal, ModalHeader, ModalBody } from "@/components/ui/dialog";
import { useLanguage } from "@/contexts/LanguageContext";
import apiClient, { BASE_HOST } from "@apiService";
import {
  ArrowRight as FaArrowRight,
  Send as FaPaperPlane,
  Megaphone as FaBullhorn,
  ChartLine as FaChartLine,
  Headset as FaHeadset,
  Landmark as FaLandmark,
  UserRound as FaUserTie,
  ChevronRight as FaChevronRight
} from "lucide-react";

const AboutSection = () => {
  const [profiles, setProfiles] = useState([]);
  const [aboutDepartment, setAboutDepartment] = useState({});
  const [selectedLeader, setSelectedLeader] = useState(null);
  const [loading, setLoading] = useState(false);
  const { isHindi } = useLanguage();

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const res = await apiClient.get('/about-sections/list');
        const data = res?.data || res || {};

        const filteredAndSorted = (data?.departmentLeaderProfiles || [])
          .filter(item => item.isActive === true && item.isHideOnAboutSection !== true)
          .sort((a, b) => (a.order || 0) - (b.order || 0));

        setProfiles(filteredAndSorted);
        setAboutDepartment(data?.aboutDepartment || {});
      } catch (err) {
        console.error("Failed to fetch about section data", err);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  const dbTitle = isHindi ? aboutDepartment.titleHin : aboutDepartment.titleEng;
  const sectionTitle = (!dbTitle || !dbTitle.trim())
    ? (isHindi ? "बियॉन्डसेंड के बारे में" : "About BeyondSend")
    : dbTitle;

  const rawDescription = isHindi
    ? (aboutDepartment.descriptionHin || "")
    : (aboutDepartment.descriptionEng || "");

  const cleanDescription = rawDescription
    .replace(/\._/g, ". ")
    .replace(/_/g, " ");

  const defaultDescriptionParagraphs = isHindi
    ? [
        "बियॉन्डसेंड एक आधुनिक एंटरप्राइज टेलीकॉम, ग्राहक संचार एवं ओमनीचैनल मार्केटिंग ऑटोमेशन प्लेटफॉर्म है। यह व्यवसायों को एसएमएस, ईमेल, आधिकारिक व्हाट्सएप बिजनेस और वॉयस बीपीओ के माध्यम से लाखों ग्राहकों से त्वरित व सुरक्षित रूप से जुड़ने की सुविधा देता है।",
        "उद्योग-अग्रणी 99.9% डिलीवरी दर, रियल-टाइम एनालिटिक्स और शक्तिशाली एपीआई के साथ, बियॉन्डसेंड आपके व्यावसायिक संचार को एकीकृत और परिणाम-उन्मुख बनाता है।"
      ]
    : [
        "BeyondSend is an advanced enterprise customer communication and omnichannel marketing automation platform. Built for telecommunications-grade scalability, BeyondSend empowers businesses to deliver personalized SMS campaigns, automated email marketing, WhatsApp Business messaging, and AI-enabled voice support from a single unified console.",
        "With industry-leading 99.9% delivery reliability, live analytics, and developer-friendly APIs, organizations scale their customer outreach and transactional notifications seamlessly."
      ];

  const descriptionParagraphs = (!cleanDescription.trim())
    ? defaultDescriptionParagraphs
    : cleanDescription.split("\n").map(line => line.trim()).filter(Boolean);

  return (
    <Container fluid className="tw:px-0! tw:py-2! tw:min-[768px]:py-4!">
      <section>
        <Container>
          <Card className="about-main-card border-0">
            <CardBody className="tw:p-4! tw:min-[768px]:p-6!">
              <Row className="grid-y-4 tw:items-start!">

                {/* ================= LEFT CONTENT ================= */}
                <Col lg="7" xl="7" md="12">
                  <div className="tw:min-[992px]:pe-2!">
                    {/* Top Platform Badge */}
                    <div className="tw:flex! tw:items-center! tw:gap-2! tw:mb-2!">
                      <span
                        className="tw:inline-flex! tw:items-center! tw:gap-1.5! tw:rounded-full! tw:font-bold!"
                        style={{
                          background: "var(--pub-primary-50)",
                          color: "var(--pub-primary)",
                          border: "1px solid var(--pub-primary-100)",
                          fontSize: "12px",
                          letterSpacing: "0.3px",
                          padding: "5px 14px"
                        }}
                      >
                        <FaPaperPlane className="tw:me-1! text-primary" size={12} />
                        {isHindi ? "बियॉन्डसेंड ओमनीचैनल प्लेटफॉर्म" : "BeyondSend Omnichannel Platform"}
                      </span>
                    </div>

                    {/* Section Title */}
                    <h2 className="about-heading-accent tw:mb-4! fs-4">
                      {sectionTitle}
                    </h2>

                    {/* Paragraph Text */}
                    <div className="about-text-content tw:my-2!">
                      {descriptionParagraphs.map((text, i) => (
                        <p
                          key={i}
                          className="tw:mb-2!"
                          style={{
                            textAlign: "justify",
                            fontSize: "14.5px",
                            lineHeight: 1.7,
                            color: "#4a463c"
                          }}
                        >
                          {text}
                        </p>
                      ))}
                    </div>

                    {/* Quick Stats Highlights */}
                    <div className="layout-grid tw:flex tw:flex-wrap grid-space-2 tw:my-2!">
                      <div className="tw:w-6/12! tw:panel-sm:w-3/12!">
                        <div className="stat-chip">
                          <div style={{ color: "var(--pub-primary)" }}>
                            <FaPaperPlane size={16} />
                          </div>
                          <div>
                            <div className="tw:font-bold! text-dark tw:leading-none!" style={{ fontSize: 14 }}>Multi</div>
                            <small className="text-muted" style={{ fontSize: 11 }}>
                              {isHindi ? "चैनल" : "Channel"}
                            </small>
                          </div>
                        </div>
                      </div>

                      <div className="tw:w-6/12! tw:panel-sm:w-3/12!">
                        <div className="stat-chip">
                          <div style={{ color: "var(--pub-warning)" }}>
                            <FaBullhorn size={16} />
                          </div>
                          <div>
                            <div className="tw:font-bold! text-dark tw:leading-none!" style={{ fontSize: 14 }}>Smart</div>
                            <small className="text-muted" style={{ fontSize: 11 }}>
                              {isHindi ? "कैंपेन" : "Campaigns"}
                            </small>
                          </div>
                        </div>
                      </div>

                      <div className="tw:w-6/12! tw:panel-sm:w-3/12!">
                        <div style={{ color: "var(--pub-accent)" }} className="stat-chip">
                          <FaChartLine size={16} />
                          <div>
                            <div className="tw:font-bold! text-dark tw:leading-none!" style={{ fontSize: 14 }}>Live</div>
                            <small className="text-muted" style={{ fontSize: 11 }}>
                              {isHindi ? "एनालिटिक्स" : "Analytics"}
                            </small>
                          </div>
                        </div>
                      </div>

                      <div className="tw:w-6/12! tw:panel-sm:w-3/12!">
                        <div style={{ color: "var(--pub-success)" }} className="stat-chip">
                          <FaHeadset size={16} />
                          <div>
                            <div className="tw:font-bold! text-dark tw:leading-none!" style={{ fontSize: 14 }}>24×7</div>
                            <small className="text-muted" style={{ fontSize: 11 }}>
                              {isHindi ? "सहायता" : "Support"}
                            </small>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Read More Button */}
                    <div className="tw:mt-4!">
                      <Button
                        tag={Link}
                        to="/about-us"
                        className="tw:rounded-full! tw:px-6! tw:py-2! tw:font-semibold! tw:shadow-sm! tw:inline-flex! tw:items-center! tw:gap-2! border-0"
                        style={{
                          background: "linear-gradient(135deg, var(--pub-primary) 0%, var(--pub-primary-hover) 100%)",
                          color: "#ffffff",
                          fontSize: "13.5px",
                          boxShadow: "0 4px 14px rgba(120, 85, 0, 0.22)",
                          transition: "all 0.25s ease"
                        }}
                      >
                        {isHindi ? "और जानें" : "Explore Platform"}
                        <FaArrowRight size={11} />
                      </Button>
                    </div>
                  </div>
                </Col>

                {/* ================= RIGHT LEADERSHIP PANEL ================= */}
                <Col lg="5" xl="5" md="12">
                  <div className="leadership-box">
                    <div className="leadership-header tw:flex! tw:items-center! tw:justify-between!">
                      <div className="tw:flex! tw:items-center! tw:gap-2!">
                        <div
                          className="tw:rounded-full! tw:flex! tw:items-center! tw:justify-center! text-white"
                          style={{ width: 28, height: 28, background: "linear-gradient(135deg, #191919, #3a3a3a)", color: "#f5bd1f" }}
                        >
                          <FaUserTie size={12} />
                        </div>
                        <h4 className="tw:font-bold! tw:mb-0! text-dark" style={{ fontSize: "0.98rem" }}>
                          {isHindi ? "नेतृत्व" : "Leadership"}
                        </h4>
                      </div>
                      <small className="text-muted" style={{ fontSize: "11px" }}>
                        {isHindi ? "विवरण हेतु क्लिक करें" : "Click to view details"}
                      </small>
                    </div>

                    {/* Dignitary Profile Cards (Interactive) */}
                    <div className="tw:flex! tw:flex-col! tw:gap-2!">
                      {profiles.map((profile) => {
                        const name = isHindi ? profile.imgNameHin || profile.imgNameEng : profile.imgNameEng || profile.imgNameHin;
                        const designation = isHindi ? profile.designationHin || profile.designationEng : profile.designationEng || profile.designationHin;
                        const avatarUrl = profile.profileUrl
                          ? (profile.profileUrl.startsWith("http") ? profile.profileUrl : `${BASE_HOST}${profile.profileUrl.startsWith("/") ? "" : "/"}${profile.profileUrl}`)
                          : `https://ui-avatars.com/api/?name=${encodeURIComponent(name || "Leader")}&background=0c3c78&color=fff&bold=true`;

                        return (
                          <div
                            key={profile._id}
                            className="leader-card-pro"
                            role="button"
                            tabIndex={0}
                            onClick={() => setSelectedLeader(profile)}
                            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") setSelectedLeader(profile); }}
                            title={isHindi ? `${name} का विवरण देखें` : `View details for ${name}`}
                          >
                            <div className="tw:flex! tw:items-center! tw:justify-between! tw:gap-4!">
                              <div className="tw:flex! tw:items-center! tw:gap-4! tw:min-w-0!">
                                {/* Profile Image */}
                                <div className="leader-avatar-wrapper">
                                  <img
                                    src={avatarUrl}
                                    alt={name}
                                    className="leader-avatar-img"
                                    loading="lazy"
                                    onError={(e) => {
                                      e.currentTarget.onerror = null;
                                      e.currentTarget.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(name || "Leader")}&background=0c3c78&color=fff&bold=true`;
                                    }}
                                  />
                                </div>

                                {/* Details: Full Name and Clean Designation */}
                                <div className="tw:grow! tw:min-w-0!">
                                  <h5
                                    className="tw:font-bold! tw:mb-1! text-dark"
                                    style={{
                                      fontSize: "clamp(0.98rem, 1.7vw, 1.1rem)",
                                      letterSpacing: "-0.2px",
                                      lineHeight: 1.3,
                                      wordBreak: "break-word"
                                    }}
                                  >
                                    {name}
                                  </h5>

                                  <div
                                    className="text-muted tw:font-semibold!"
                                    style={{
                                      fontSize: "clamp(0.82rem, 1.3vw, 0.88rem)",
                                      lineHeight: 1.35,
                                      wordBreak: "break-word",
                                      color: "#605b50"
                                    }}
                                  >
                                    {designation}
                                  </div>
                                </div>
                              </div>

                              {/* Subtle Right Arrow Indicator */}
                              <div className="text-primary tw:opacity-50! tw:pe-1!">
                                <FaChevronRight size={12} />
                              </div>
                            </div>
                          </div>
                        );
                      })}

                      {loading && profiles.length === 0 && (
                        <div className="tw:text-center! tw:py-4! text-muted">
                          <small>{isHindi ? "लोड हो रहा है..." : "Loading..."}</small>
                        </div>
                      )}
                    </div>
                  </div>
                </Col>

              </Row>
            </CardBody>
          </Card>
        </Container>
      </section>

      {/* ================= LEADERSHIP DETAIL MODAL ================= */}
      <Modal
        isOpen={!!selectedLeader}
        toggle={() => setSelectedLeader(null)}
        centered
        size="lg"
        className="leader-detail-modal"
      >
        {selectedLeader && (
          <>
            <ModalHeader
              toggle={() => setSelectedLeader(null)}
              className="text-white border-0 tw:px-6! tw:py-4!"
              style={{
                background: "linear-gradient(135deg, #171717 0%, #303030 60%, #906600 100%)",
                borderBottom: "3px solid #f59e0b"
              }}
            >
              <div className="tw:flex! tw:items-center! tw:gap-2!">
                <img
                  src="/beyondsend-logo.svg"
                  alt="BeyondSend"
                  style={{ width: 28, height: 28, objectFit: "contain" }}
                  onError={(e) => { e.currentTarget.src = "/beyondsend-logo.svg"; }}
                />
                <span className="tw:font-bold! fs-6">
                  {isHindi ? "नेतृत्व परिचय" : "Leadership Profile"}
                </span>
              </div>
            </ModalHeader>

            <ModalBody className="tw:p-6!">
              <Row className="grid-space-6 tw:items-center!">
                <Col md="4" className="tw:text-center!">
                  <div className="leader-modal-avatar-wrapper tw:mx-auto!">
                    <img
                      src={
                        selectedLeader.profileUrl
                          ? (selectedLeader.profileUrl.startsWith("http")
                            ? selectedLeader.profileUrl
                            : `${BASE_HOST}${selectedLeader.profileUrl.startsWith("/") ? "" : "/"}${selectedLeader.profileUrl}`)
                          : `https://ui-avatars.com/api/?name=${encodeURIComponent(selectedLeader.imgNameEng || selectedLeader.imgNameHin || "Leader")}&background=906600&color=fff&bold=true`
                      }
                      alt={isHindi ? selectedLeader.imgNameHin || selectedLeader.imgNameEng : selectedLeader.imgNameEng}
                      className="leader-modal-avatar-img tw:shadow-sm!"
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(selectedLeader.imgNameEng || selectedLeader.imgNameHin || "Leader")}&background=906600&color=fff&bold=true`;
                      }}
                    />
                  </div>
                  <div className="tw:mt-2.5! tw:pt-1!">
                    <span className="badge tw:rounded-full! bg-primary bg-opacity-10 text-primary border border-primary border-opacity-25 tw:px-4! tw:py-1! tw:font-bold!">
                      {isHindi ? "बियॉन्डसेंड" : "BeyondSend"}
                    </span>
                  </div>
                </Col>

                <Col md="8">
                  <div className="tw:min-[768px]:pe-2!">
                    <h4 className="tw:font-bold! text-dark tw:mb-1!" style={{ color: "#292929" }}>
                      {isHindi
                        ? selectedLeader.imgNameHin || selectedLeader.imgNameEng
                        : selectedLeader.imgNameEng || selectedLeader.imgNameHin}
                    </h4>

                    {(selectedLeader.imgNameHin && selectedLeader.imgNameEng && (
                      <div className="text-muted tw:font-semibold! tw:mb-2!" style={{ fontSize: "14px" }}>
                        {isHindi ? selectedLeader.imgNameEng : selectedLeader.imgNameHin}
                      </div>
                    ))}

                    <div className="tw:inline-flex! tw:items-center! tw:gap-2! tw:px-4! tw:py-1.5! tw:rounded-lg! tw:mb-4!" style={{ background: "#fff8e4", border: "1px solid #f0dc9a" }}>
                      <FaUserTie className="text-primary" />
                      <span className="tw:font-bold! text-primary" style={{ fontSize: "13.5px" }}>
                        {isHindi
                          ? selectedLeader.designationHin || selectedLeader.designationEng
                          : selectedLeader.designationEng || selectedLeader.designationHin}
                      </span>
                    </div>

                    <div className="leader-modal-details tw:p-4! tw:rounded-lg!" style={{ background: "#fffdf7", border: "1px solid #eee9dd" }}>
                      <div className="tw:flex! tw:items-center! tw:gap-2! tw:mb-2! text-secondary tw:font-bold!" style={{ fontSize: "12px", textTransform: "uppercase", letterSpacing: "0.5px" }}>
                        <FaLandmark /> {isHindi ? "भूमिका एवं दायित्व" : "Role & Responsibilities"}
                      </div>
                      <p className="tw:mb-0! text-slate-700" style={{ fontSize: "14px", lineHeight: "1.6" }}>
                        {isHindi
                          ? `बियॉन्डसेंड में ${selectedLeader.designationHin || selectedLeader.designationEng} के रूप में ग्राहक संचार, अभियान प्रबंधन एवं प्लेटफॉर्म विकास की दिशा में योगदान।`
                          : `Contributing to customer communication, campaign management and platform growth at BeyondSend as ${selectedLeader.designationEng || selectedLeader.designationHin}.`}
                      </p>
                    </div>
                  </div>
                </Col>
              </Row>
            </ModalBody>
          </>
        )}
      </Modal>
    </Container>
  );
};

export default AboutSection;