import { createElement, useState } from "react";

import { Modal, ModalBody, ModalHeader } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ICONS } from "@/utilities/icons";

const IconPicker = ({ isOpen, toggle, onSelect }) => {
  const [search, setSearch] = useState("");

  const icons = Object.entries(ICONS).filter(([name]) =>
    name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <Modal
      isOpen={isOpen}
      toggle={toggle}
      size="lg"
      centered
      scrollable
    >
      {/* DEFAULT CLOSE BUTTON */}
      <ModalHeader toggle={toggle}>
        <strong className="text-white ">Search & Select An Icon</strong>
      </ModalHeader>

      <ModalBody>
        {/* SEARCH */}
        <Input
          aria-label="Search icons" placeholder="Search icons"
          className="tw:mb-4!"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        {/* ICON GRID */}
        <div
          className="tw:grid!"
          style={{
            gridTemplateColumns: "repeat(auto-fill, minmax(90px, 1fr))",
            gap: "12px",
            maxHeight: "60vh",
            overflowY: "auto"
          }}
        >
          {icons.map(([name, Icon]) => (
            <button type="button"
              key={name}
              onClick={() => {
                onSelect(name);
                toggle();
              }}
              className="border tw:rounded-md! tw:text-center! tw:p-2!"
              style={{ cursor: "pointer" }}
            >
              {createElement(Icon, { size: 22, className: "tw:mb-1!" })}
              <div
                className="text-muted"
                style={{ fontSize: 10, wordBreak: "break-all" }}
              >
                {name.slice(2)}
              </div>
            </button>
          ))}
        </div>
      </ModalBody>
    </Modal>
  );
};

export default IconPicker;
