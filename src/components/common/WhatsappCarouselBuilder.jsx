import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { FormGroup, Label } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Row, Col } from "@/components/ui/grid";
import { Spinner } from "@/components/ui/feedback";
import {
  Plus as FaPlus,
  Trash as FaTrash,
  Copy as FaCopy,
  Image as FaImage,
  Video as FaVideo,
  Upload as FaUpload,
  ExternalLink as FaExternalLinkAlt,
  Phone as FaPhone,
  Reply as FaReply
} from "lucide-react";

export const createEmptyCarouselCard = (headerType = "IMAGE", buttonTemplate = null) => ({
  headerType,
  mediaUrl: "",
  body: "",
  bodyExample: [],
  buttons: Array.isArray(buttonTemplate) && buttonTemplate.length > 0
    ? buttonTemplate.map((b) => ({ type: b.type || "QUICK_REPLY", text: "", value: "", urlExample: "" }))
    : [{ type: "QUICK_REPLY", text: "", value: "", urlExample: "" }],
});

/**
 * Interactive Carousel Cards Builder (2–10 uniform cards per Meta / Route Mobile spec).
 */
export const WhatsappCarouselBuilder = ({
  cards = [],
  onChange,
  onUploadCardMedia,
  onOpenLibraryForCard,
  uploadingCardIndex = -1,
}) => {
  const sharedHeaderType = cards[0]?.headerType || "IMAGE";

  const setSharedHeaderType = (nextType) => {
    const updated = cards.map((card) => ({
      ...card,
      headerType: nextType,
      mediaUrl: card.headerType === nextType ? card.mediaUrl : "",
    }));
    onChange(updated);
  };

  const updateCard = (idx, patch) => {
    onChange(cards.map((card, i) => (i === idx ? { ...card, ...patch } : card)));
  };

  const addCard = () => {
    if (cards.length >= 10) return;
    const templateBtns = cards[0]?.buttons || [{ type: "QUICK_REPLY" }];
    onChange([...cards, createEmptyCarouselCard(sharedHeaderType, templateBtns)]);
  };

  const duplicateCard = (idx) => {
    if (cards.length >= 10) return;
    const src = cards[idx];
    if (!src) return;
    const clone = {
      ...src,
      buttons: (src.buttons || []).map((b) => ({ ...b })),
    };
    const next = [...cards];
    next.splice(idx + 1, 0, clone);
    onChange(next);
  };

  const removeCard = (idx) => {
    if (cards.length <= 2) return;
    onChange(cards.filter((_, i) => i !== idx));
  };

  // Button structure stays uniform across ALL cards (Meta / RML requirement)
  const addUniformButton = (type) => {
    const currentLen = cards[0]?.buttons?.length || 0;
    if (currentLen >= 2) return;
    onChange(
      cards.map((card) => ({
        ...card,
        buttons: [
          ...(card.buttons || []),
          { type, text: "", value: "", urlExample: "" },
        ],
      }))
    );
  };

  const removeUniformButton = (btnIdx) => {
    onChange(
      cards.map((card) => ({
        ...card,
        buttons: (card.buttons || []).filter((_, i) => i !== btnIdx),
      }))
    );
  };

  const updateCardButton = (cardIdx, btnIdx, patch) => {
    onChange(
      cards.map((card, i) => {
        if (i !== cardIdx) return card;
        return {
          ...card,
          buttons: (card.buttons || []).map((b, bi) => (bi === btnIdx ? { ...b, ...patch } : b)),
        };
      })
    );
  };

  const btnCount = cards[0]?.buttons?.length || 0;

  return (
    <div className="tw:flex! tw:flex-col! tw:gap-2.5!">
      {/* Shared Uniform Settings Bar */}
      <div className="tw:p-2.5! tw:rounded-md! border bg-light tw:flex! tw:flex-wrap! tw:justify-between! tw:items-center! tw:gap-2!">
        <div className="tw:flex! tw:items-center! tw:gap-2! tw:flex-wrap!">
          <Label className="small tw:font-bold! text-dark tw:mb-0!">Card Media Type (All Cards):</Label>
          <Input
            type="select"
            bsSize="sm"
            style={{ width: "auto", minWidth: 130 }}
            value={sharedHeaderType}
            onChange={(e) => setSharedHeaderType(e.target.value)}
          >
            <option value="IMAGE">IMAGE (JPEG/PNG)</option>
            <option value="VIDEO">VIDEO (MP4)</option>
          </Input>
          <Badge color="info" pill style={{ fontSize: "10px" }}>
            {cards.length} / 10 cards (min 2)
          </Badge>
        </div>

        <div className="tw:flex! tw:items-center! tw:gap-1! tw:flex-wrap!">
          {btnCount < 2 && (
            <>
              <Button
                type="button"
                size="sm"
                color="primary"
                outline
                className="tw:py-0! tw:px-2!"
                style={{ fontSize: "10.5px" }}
                onClick={() => addUniformButton("QUICK_REPLY")}
              >
                + Reply Btn
              </Button>
              <Button
                type="button"
                size="sm"
                color="success"
                outline
                className="tw:py-0! tw:px-2!"
                style={{ fontSize: "10.5px" }}
                onClick={() => addUniformButton("URL")}
              >
                + URL Btn
              </Button>
              <Button
                type="button"
                size="sm"
                color="warning"
                outline
                className="tw:py-0! tw:px-2!"
                style={{ fontSize: "10.5px" }}
                onClick={() => addUniformButton("PHONE_NUMBER")}
              >
                + Phone Btn
              </Button>
            </>
          )}
          <Button
            type="button"
            size="sm"
            color="success"
            className="tw:py-0! tw:px-2.5! tw:font-semibold!"
            style={{ fontSize: "10.5px" }}
            disabled={cards.length >= 10}
            onClick={addCard}
          >
            <FaPlus size={9} className="tw:me-1!" /> Add Card
          </Button>
        </div>
      </div>

      {/* Individual Card Editors */}
      {cards.map((card, cardIdx) => (
        <div key={cardIdx} className="border tw:rounded-lg! bg-white tw:p-2.5! tw:shadow-xs!">
          <div className="tw:flex! tw:justify-between! tw:items-center! tw:pb-1.5! tw:mb-2! border-bottom">
            <div className="tw:flex! tw:items-center! tw:gap-2!">
              <Badge color="dark" pill style={{ fontSize: "10px" }}>
                Card {cardIdx + 1}
              </Badge>
              <span className="small text-muted">
                {card.headerType === "VIDEO" ? <FaVideo className="tw:me-1!" /> : <FaImage className="tw:me-1!" />}
                {card.headerType} header · {(card.body || "").length}/160 chars
              </span>
            </div>
            <div className="tw:flex! tw:items-center! tw:gap-1!">
              <Button
                type="button"
                size="sm"
                color="light"
                className="border tw:py-0! tw:px-2!"
                style={{ fontSize: "10px" }}
                disabled={cards.length >= 10}
                title="Duplicate Card"
                onClick={() => duplicateCard(cardIdx)}
              >
                <FaCopy size={9} className="tw:me-1!" /> Copy
              </Button>
              <Button
                type="button"
                size="sm"
                color="light"
                className="border tw:py-0! tw:px-2! text-danger"
                style={{ fontSize: "10px" }}
                disabled={cards.length <= 2}
                title={cards.length <= 2 ? "Minimum 2 cards required" : "Remove Card"}
                onClick={() => removeCard(cardIdx)}
              >
                <FaTrash size={9} />
              </Button>
            </div>
          </div>

          <Row className="grid-space-2">
            <Col xs={12}>
              <FormGroup className="tw:mb-0!">
                <div className="tw:flex! tw:justify-between! tw:items-center! tw:mb-1! tw:flex-wrap! tw:gap-1!">
                  <Label className="small tw:font-semibold! tw:mb-0!">
                    Card {cardIdx + 1} {card.headerType === "VIDEO" ? "Video" : "Image"} URL *
                  </Label>
                  <div className="tw:flex! tw:gap-1!">
                    {onOpenLibraryForCard && (
                      <Button
                        type="button"
                        size="sm"
                        color="light"
                        className="border tw:py-0! tw:px-2!"
                        style={{ fontSize: "10px" }}
                        onClick={() => onOpenLibraryForCard(cardIdx, card.headerType)}
                      >
                        <FaImage size={9} className="tw:me-1!" /> Library
                      </Button>
                    )}
                    {onUploadCardMedia && (
                      <Label
                        className="btn btn-sm btn-light border tw:py-0! tw:px-2! tw:mb-0!"
                        style={{ fontSize: "10px", cursor: "pointer" }}
                      >
                        {uploadingCardIndex === cardIdx ? (
                          <Spinner size="sm" style={{ width: 10, height: 10 }} />
                        ) : (
                          <FaUpload size={9} className="tw:me-1!" />
                        )}
                        Upload
                        <Input
                          type="file"
                          accept={
                            card.headerType === "VIDEO"
                              ? "video/mp4,video/quicktime,video/webm"
                              : "image/jpeg,image/png,image/gif,image/webp"
                          }
                          style={{ display: "none" }}
                          onChange={(e) => onUploadCardMedia(e, cardIdx, card.headerType)}
                        />
                      </Label>
                    )}
                  </div>
                </div>
                <Input
                  type="url"
                  bsSize="sm"
                  placeholder={
                    card.headerType === "VIDEO"
                      ? "https://example.com/product.mp4"
                      : "https://example.com/product.jpg"
                  }
                  value={card.mediaUrl || ""}
                  onChange={(e) => updateCard(cardIdx, { mediaUrl: e.target.value })}
                />
              </FormGroup>
            </Col>

            <Col xs={12}>
              <FormGroup className="tw:mb-0!">
                <Label className="small tw:font-semibold! tw:mb-0.5!">
                  Card {cardIdx + 1} Body Text * (max 160 chars)
                </Label>
                <Input
                  type="textarea"
                  rows={2}
                  maxLength={160}
                  bsSize="sm"
                  placeholder="Short product / offer description for this card"
                  value={card.body || ""}
                  onChange={(e) => updateCard(cardIdx, { body: e.target.value })}
                />
              </FormGroup>
            </Col>

            {/* Card Buttons (uniform across all cards) */}
            {(card.buttons || []).length > 0 && (
              <Col xs={12}>
                <div className="tw:pt-1! border-top">
                  <div className="small tw:font-semibold! text-muted tw:mb-1!" style={{ fontSize: "10.5px" }}>
                    Card Buttons (structure applies uniformly across all cards)
                  </div>
                  <div className="tw:flex! tw:flex-col! tw:gap-1.5!">
                    {card.buttons.map((btn, btnIdx) => (
                      <Row key={btnIdx} className="grid-space-1.5 tw:items-center!">
                        <Col xs={12} sm={3}>
                          <Badge color="light" className="border text-dark tw:w-full! tw:py-1.5!">
                            {btn.type === "URL"
                              ? "Website URL"
                              : btn.type === "PHONE_NUMBER"
                                ? "Phone Call"
                                : "Quick Reply"}
                          </Badge>
                        </Col>
                        <Col xs={12} sm={4}>
                          <Input
                            bsSize="sm"
                            maxLength={25}
                            placeholder="Button Label (max 25)"
                            value={btn.text || ""}
                            onChange={(e) =>
                              updateCardButton(cardIdx, btnIdx, { text: e.target.value })
                            }
                          />
                        </Col>
                        <Col xs={10} sm={4}>
                          <Input
                            bsSize="sm"
                            placeholder={
                              btn.type === "URL"
                                ? "https://example.com/item or /{{1}}"
                                : btn.type === "PHONE_NUMBER"
                                  ? "+919876543210"
                                  : "Payload / Reply text"
                            }
                            value={btn.value || btn.url || btn.phoneNumber || btn.payload || ""}
                            onChange={(e) =>
                              updateCardButton(cardIdx, btnIdx, {
                                value: e.target.value,
                                ...(btn.type === "URL" ? { url: e.target.value } : {}),
                                ...(btn.type === "PHONE_NUMBER" ? { phoneNumber: e.target.value } : {}),
                                ...(btn.type === "QUICK_REPLY" ? { payload: e.target.value } : {}),
                              })
                            }
                          />
                        </Col>
                        <Col xs={2} sm={1} className="tw:text-center!">
                          {cardIdx === 0 && (
                            <Button
                              type="button"
                              size="sm"
                              color="link"
                              className="text-danger tw:p-0!"
                              title="Remove this button from all cards"
                              onClick={() => removeUniformButton(btnIdx)}
                            >
                              <FaTrash size={11} />
                            </Button>
                          )}
                        </Col>
                        {btn.type === "URL" && /\{\{\d+\}\}/.test(btn.value || btn.url || "") && (
                          <Col xs={12}>
                            <Input
                              bsSize="sm"
                              placeholder="Dynamic URL sample (website_example), e.g. https://example.com/client"
                              value={btn.urlExample || (Array.isArray(btn.example) ? btn.example[0] : "") || ""}
                              onChange={(e) =>
                                updateCardButton(cardIdx, btnIdx, {
                                  urlExample: e.target.value,
                                  example: e.target.value ? [e.target.value] : [],
                                })
                              }
                            />
                          </Col>
                        )}
                      </Row>
                    ))}
                  </div>
                </div>
              </Col>
            )}
          </Row>
        </div>
      ))}
    </div>
  );
};

/**
 * Horizontally Scrollable WhatsApp Carousel Cards Preview.
 */
export const WhatsappCarouselPreview = ({ cards = [] }) => {
  if (!Array.isArray(cards) || cards.length === 0) return null;
  return (
    <div
      className="tw:flex! tw:gap-2! tw:pb-2!"
      style={{
        overflowX: "auto",
        scrollSnapType: "x mandatory",
        WebkitOverflowScrolling: "touch",
      }}
    >
      {cards.map((card, idx) => {
        const headerType = String(card.headerType || "IMAGE").toUpperCase();
        return (
          <div
            key={idx}
            className="bg-white tw:rounded-lg! border tw:shadow-sm! tw:shrink-0! tw:overflow-hidden! tw:flex! tw:flex-col!"
            style={{ width: "188px", scrollSnapAlign: "start" }}
          >
            {/* Card Media */}
            <div
              className="bg-light tw:flex! tw:items-center! tw:justify-center! border-bottom"
              style={{ height: "105px", overflow: "hidden" }}
            >
              {headerType === "IMAGE" && card.mediaUrl ? (
                <img
                  src={card.mediaUrl}
                  alt={`Card ${idx + 1}`}
                  style={{ width: "100%", height: "100%", objectFit: "cover" }}
                />
              ) : headerType === "VIDEO" ? (
                <div className="tw:w-full! tw:h-full! tw:flex! tw:flex-col! tw:items-center! tw:justify-center! bg-dark text-white">
                  <FaVideo size={18} className="tw:mb-1!" />
                  <span style={{ fontSize: "9.5px" }}>
                    {card.mediaUrl ? "Video ready" : `Card ${idx + 1} video`}
                  </span>
                </div>
              ) : (
                <div className="tw:text-center! text-muted" style={{ fontSize: "10px" }}>
                  <FaImage size={18} className="tw:block! tw:mx-auto! tw:mb-1! tw:opacity-50!" />
                  Card {idx + 1} image
                </div>
              )}
            </div>

            {/* Card Body */}
            <div className="tw:p-2! tw:grow!" style={{ fontSize: "11px", color: "#111b21", lineHeight: 1.35 }}>
              {card.body || <span className="text-muted tw:italic!">Card {idx + 1} description...</span>}
            </div>

            {/* Card Buttons */}
            {(card.buttons || []).length > 0 && (
              <div className="border-top">
                {card.buttons.map((b, bi) => (
                  <div
                    key={bi}
                    className={`tw:py-1.5! tw:px-2! tw:text-center! tw:font-semibold! tw:flex! tw:items-center! tw:justify-center! tw:gap-1! ${
                      bi > 0 ? "border-top" : ""
                    }`}
                    style={{ fontSize: "10.5px", color: "#00a884" }}
                  >
                    {b.type === "URL" && <FaExternalLinkAlt size={9} />}
                    {b.type === "PHONE_NUMBER" && <FaPhone size={9} />}
                    {b.type === "QUICK_REPLY" && <FaReply size={9} />}
                    <span className="tw:truncate!">{b.text || `Button ${bi + 1}`}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};

export default WhatsappCarouselBuilder;
