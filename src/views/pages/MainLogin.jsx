import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Container, Row, Col } from "@/components/ui/grid";
import { Card } from "@/components/ui/card";
import { Form, FormGroup, Label } from "@/components/ui/form";
import { Input, InputGroup, InputGroupText } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/feedback";
import Swal from "sweetalert2";
import {
  User as FaUser,
  LockKeyhole as FaLock,
  LogIn as FaSignInAlt,
  Eye as FaEye,
  EyeOff as FaEyeSlash,
  RefreshCw as FaSyncAlt,
  ShieldCheck as FaShieldAlt,
  X as FaTimes,
  MessageSquareText as FaSms,
  Mail as FaEnvelope,
  Smartphone as FaMobileAlt,
  ChartColumn as FaChartBar,
  Headset as FaHeadset,
  Megaphone as FaBullhorn
} from "lucide-react";
import { useLanguage } from "../../contexts/LanguageContext";
import { AdminLoginIllustration, SEOHead } from "@/components";
import apiClient from "@apiService";

const createCaptchaString = () => {
  const chars = "23456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz";
  let result = "";
  for (let i = 0; i < 6; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
};

const FEATURES = [
  { icon: <FaSms />, label: "Bulk SMS & Voice Campaigns" },
  { icon: <FaEnvelope />, label: "Email Marketing Automation" },
  { icon: <FaMobileAlt />, label: "WhatsApp & Social Media" },
  { icon: <FaHeadset />, label: "BPO Calling & CRM" },
  { icon: <FaChartBar />, label: "Real-time Analytics" },
  { icon: <FaBullhorn />, label: "Multi-channel Broadcasting" },
];

const MainLogin = () => {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [captcha, setCaptcha] = useState(createCaptchaString);
  const [userCaptcha, setUserCaptcha] = useState("");

  const navigate = useNavigate();
  const { isHindi } = useLanguage();

  const generateCaptcha = () => setCaptcha(createCaptchaString());

  const isEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
  const isValidMobile = (value) => /^[6-9]\d{9}$/.test(value);
  const isStrongPassword = (value) =>
    /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,21}$/.test(value);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;

    if (!identifier || !password || !userCaptcha) {
      return Swal.fire({
        icon: "warning",
        title: isHindi ? "आवश्यक जानकारी अधूरी है" : "Missing Information",
        text: isHindi ? "कृपया सभी आवश्यक फ़ील्ड भरें।" : "All fields are required."
      });
    }

    if (!isEmail(identifier) && !isValidMobile(identifier)) {
      return Swal.fire({
        icon: "error",
        title: isHindi ? "अमान्य ईमेल या मोबाइल" : "Invalid Email / Mobile",
        html: `<ul style="text-align:left; font-size: 14px;">
          <li>${isHindi ? "ईमेल सही प्रारूप में होना चाहिए" : "Email must be valid"}</li>
          <li>${isHindi ? "मोबाइल 10 अंकों का होना चाहिए (6-9 से शुरू)" : "Mobile must be 10 digits starting with 6-9"}</li>
        </ul>`
      });
    }

    if (!isStrongPassword(password)) {
      return Swal.fire({
        icon: "error",
        title: isHindi ? "कमजोर पासवर्ड" : "Weak Password",
        html: `<ul style="text-align:left; font-size: 14px;">
          <li>${isHindi ? "8-21 अक्षर होने चाहिए" : "8–21 characters"}</li>
          <li>${isHindi ? "अपरकेस + लोअरकेस अक्षर" : "Uppercase + lowercase"}</li>
          <li>${isHindi ? "संख्या + विशेष वर्ण (@$!%*?&)" : "Number + special character"}</li>
        </ul>`
      });
    }

    if (userCaptcha.trim().toLowerCase() !== captcha.toLowerCase()) {
      generateCaptcha();
      setUserCaptcha("");
      return Swal.fire({
        icon: "error",
        title: isHindi ? "अमान्य कैप्चा कोड" : "Invalid Captcha",
        text: isHindi ? "कृपया सही कैप्चा कोड दर्ज करें।" : "Please enter the correct captcha code."
      });
    }

    try {
      setLoading(true);
      const res = await apiClient.post(
        `/auth/login`,
        { identifier, password },
        { timeout: 10000 }
      );

      const token = res.token || res.data?.token;
      const user = res.user || res.data?.user || {};
      const role = (user.role || "").toUpperCase();

      if (!token) {
        throw new Error("Login response did not contain a token");
      }

      // Clear any role/permission state left over from a previous session
      // before writing this one, otherwise a stale privileged role can leak
      // into the new session.
      sessionStorage.removeItem("userData");
      sessionStorage.removeItem("userRole");
      sessionStorage.removeItem("userAccountRole");
      sessionStorage.setItem("authToken", token);
      sessionStorage.setItem("userRole", role);
      sessionStorage.setItem("userAccountRole", (user.accountRole || role || "").toUpperCase());
      sessionStorage.setItem("userData", JSON.stringify(user));
      localStorage.setItem("authToken", token);
      window.userRole = role;

      Swal.fire({
        icon: "success",
        title: isHindi ? "लॉगिन सफल" : "Login Successful",
        text:
          res.message ||
          (isHindi
            ? "व्यवस्थापक पैनल पर रीडायरेक्ट किया जा रहा है..."
            : `Signed in as ${role}`),
        timer: 1500,
        showConfirmButton: false
      });
      setTimeout(() => navigate("/authorized/dashboard"), 1500);
    } catch (err) {
      const message = err.message || err.response?.data?.message || (isHindi ? "सर्वर से कनेक्ट करने में असमर्थ" : "Unable to connect to server");
      Swal.fire({
        icon: "error",
        title: isHindi ? "लॉगिन विफल" : "Login Failed",
        text: message
      });
      generateCaptcha();
      setUserCaptcha("");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <SEOHead
        title="Admin Console Login"
        titleHi="प्रशासनिक कंसोल लॉगिन"
        description="Secure authentication portal for BeyondSend platform administrators, resellers, and clients."
        descriptionHi="बियॉन्डसेंड प्लेटफॉर्म व्यवस्थापकों, पुनर्विक्रेताओं और ग्राहकों के लिए सुरक्षित प्रमाणीकरण पोर्टल।"
        noindex={true}
      />
      <div className="admin-login-wrapper tw:flex! tw:items-center! tw:justify-center! tw:py-6! tw:min-[992px]:py-12!">
      <Container>
        <Row className="tw:justify-center!">
          <Col xs={12} lg={11} xl={10}>
            <Card className="admin-login-card border-0">
              {/* Animated accent strip */}
              <div className="admin-login-accent-strip" />

              <Row className="grid-space-0 tw:items-stretch!">
                {/* ── LEFT: Brand + Features Panel ── */}
                <Col xs={12} md={6} className="admin-login-illustration-panel tw:hidden! tw:min-[768px]:flex! tw:flex-col! tw:justify-between!">
                  {/* SVG Illustration */}
                  <div style={{ position: "relative", zIndex: 1 }}>
                    <AdminLoginIllustration isHindi={isHindi} />
                  </div>

                  {/* Brand text */}
                  <div className="admin-login-brand-label">
                    <h2>
                      {isHindi ? "बियॉन्डसेंड" : "BeyondSend"}
                    </h2>
                    <p>
                      {isHindi
                        ? "टेलीकॉम · SMS · ईमेल · सोशल मीडिया · BPO मार्केटिंग प्लेटफॉर्म"
                        : "Telecom · SMS · Email · Social Media · BPO Marketing Platform"}
                    </p>
                  </div>

                  {/* Feature pills */}
                  <div className="tw:flex! tw:flex-wrap! tw:justify-center! tw:pb-6!" style={{ position: "relative", zIndex: 1 }}>
                    {FEATURES.map((f, i) => (
                      <span key={i} className="admin-feature-pill">
                        {f.icon}
                        {f.label}
                      </span>
                    ))}
                  </div>
                </Col>

                {/* ── RIGHT: Login Form ── */}
                <Col xs={12} md={6} className="admin-login-form-panel tw:p-6! tw:min-[768px]:p-12! tw:flex! tw:flex-col! tw:justify-center!">
                  {/* Brand header */}
                  <div className="tw:text-center! tw:mb-6!">
                    <div className="tw:inline-flex! tw:items-center! tw:justify-center! tw:mb-4!">
                      <img
                        src="/beyondsend-logo.svg"
                        alt="BeyondSend Logo"
                        className="img-fluid tw:rounded-md! tw:p-1! bg-white"
                        style={{ maxHeight: "56px" }}
                        onError={(e) => { e.target.src = "/beyondsend-logo.svg"; }}
                      />
                    </div>
                    <h2 className="tw:font-bold! tw:mb-1!">
                      {isHindi ? "लॉगिन करें" : "Welcome Back"}
                    </h2>
                    <p className="text-muted small tw:mb-0!">
                      {isHindi ? "अपने खाते में प्रवेश करें" : "Sign in to your BeyondSend account"}
                    </p>
                  </div>

                  <Form onSubmit={handleSubmit} noValidate>
                    {/* Email / Mobile */}
                    <FormGroup className="tw:mb-4!">
                      <Label for="login-identifier">
                        {isHindi ? "ईमेल आईडी / मोबाइल नंबर" : "Email / Mobile Number"}{" "}
                        <span className="text-danger">*</span>
                      </Label>
                      <InputGroup className="admin-login-input-group">
                        <InputGroupText><FaUser /></InputGroupText>
                        <Input
                          type="text"
                          id="login-identifier" value={identifier}
                          onChange={(e) => {
                            const val = e.target.value;
                            if (/^\d*$/.test(val)) {
                              if (val.length <= 10) setIdentifier(val);
                            } else {
                              setIdentifier(val);
                            }
                          }}
                          placeholder={isHindi ? "ईमेल या 10-अंकीय मोबाइल नंबर दर्ज करें" : "Enter registered email or mobile"}
                          autoComplete="username"
                          required
                        />
                      </InputGroup>
                    </FormGroup>

                    {/* Password */}
                    <FormGroup className="tw:mb-4!">
                      <Label for="login-password">
                        {isHindi ? "पासवर्ड" : "Password"}{" "}
                        <span className="text-danger">*</span>
                      </Label>
                      <InputGroup className="admin-login-input-group">
                        <InputGroupText><FaLock /></InputGroupText>
                        <Input
                          type={showPassword ? "text" : "password"}
                          id="login-password" value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder={isHindi ? "पासवर्ड दर्ज करें" : "Enter password"}
                          autoComplete="current-password"
                          required
                        />
                        <button type="button" className="input-group-text" aria-label={showPassword ? "Hide password" : "Show password"}
                          onClick={() => setShowPassword(!showPassword)}
                          style={{ cursor: "pointer" }}
                          title={showPassword ? "Hide password" : "Show password"}
                        >
                          {showPassword ? <FaEyeSlash /> : <FaEye />}
                        </button>
                      </InputGroup>
                    </FormGroup>

                    {/* Captcha */}
                    <FormGroup className="tw:mb-6!">
                      <Label for="login-captcha">
                        {isHindi ? "सुरक्षा कोड (कैप्चा)" : "Security Code (Captcha)"}{" "}
                        <span className="text-danger">*</span>
                      </Label>
                      <div className="tw:flex! tw:items-center! tw:gap-2!">
                        <div className="captcha-display-box tw:shrink-0!">{captcha}</div>

                        <button
                          type="button"
                          className="captcha-refresh-btn tw:shrink-0!"
                          onClick={generateCaptcha}
                          title={isHindi ? "नया कोड लोड करें" : "Refresh Captcha"}
                        >
                          <FaSyncAlt />
                        </button>

                        <div className="captcha-input-wrapper tw:relative! tw:grow!">
                          <Input
                            type="text"
                            placeholder={isHindi ? "कैप्चा कोड दर्ज करें" : "Enter Captcha"}
                            id="login-captcha" value={userCaptcha}
                            maxLength={6}
                            onChange={(e) => setUserCaptcha(e.target.value.replace(/\s/g, "").slice(0, 6))}
                            className="captcha-input tw:w-full!"
                            autoComplete="off"
                            required
                          />

                          {userCaptcha && (
                            <button
                              type="button"
                              className="btn-captcha-clear"
                              onClick={() => setUserCaptcha("")}
                              title={isHindi ? "साफ़ करें" : "Clear Captcha"}
                              aria-label={isHindi ? "साफ़ करें" : "Clear Captcha"}
                            >
                              <FaTimes />
                            </button>
                          )}
                        </div>
                      </div>
                    </FormGroup>

                    {/* Submit */}
                    <Button
                      type="submit"
                      className="btn-theme-login tw:w-full!"
                      disabled={loading}
                    >
                      {loading ? (
                        <>
                          <Spinner size="sm" className="tw:me-2!" />
                          {isHindi ? "सत्यापन हो रहा है..." : "Authenticating..."}
                        </>
                      ) : (
                        <>
                          <FaSignInAlt className="tw:me-2!" />
                          {isHindi ? "लॉगिन करें" : "Secure Login"}
                        </>
                      )}
                    </Button>
                  </Form>

                  {/* Security footer */}
                  <div className="admin-security-note tw:mt-6! tw:pt-4! border-top">
                    <FaShieldAlt className="text-success" />
                    <span>
                      {isHindi ? "256-बिट एसएसएल सुरक्षित व्यवस्थापक गेटवे" : "256-Bit SSL Encrypted Admin Gateway"}
                    </span>
                  </div>
                </Col>
              </Row>
            </Card>
          </Col>
        </Row>
      </Container>
    </div>
    </>
  );
};

export default MainLogin;