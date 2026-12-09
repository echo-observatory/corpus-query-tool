import { type ReactNode, useState } from "react";

import { Modal } from "./Modal";

/**
 * A link that opens a modal. Its label can hide on narrow pages (see
 * .modal-link-label), so it is also its accessible name.
 */
export function ModalLink({
  icon,
  label,
  title,
  children,
}: {
  icon: ReactNode;
  label: string;
  title: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <a
        href="#"
        role="button"
        className="icon-link"
        aria-label={label}
        title={label}
        onClick={(event) => {
          event.preventDefault();
          setOpen(true);
        }}
      >
        {icon}
        <span className="modal-link-label">{label}</span>
      </a>
      <Modal open={open} onClose={() => setOpen(false)} title={title}>
        {children}
      </Modal>
    </>
  );
}
