import { type ReactNode, useEffect, useRef } from "react";
import { PiX } from "react-icons/pi";

/**
 * A native dialog, styled as a Bootstrap modal. Always in the light theme,
 * even in a dark part of the page.
 */
export function Modal({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (open) dialog.current?.showModal();
    else dialog.current?.close();
  }, [open]);

  return (
    // The dialog covers the page: a click out of its content is a click on the
    // dialog itself, and closes it.
    <dialog
      ref={dialog}
      className="modal"
      data-bs-theme="light"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable">
        <div className="modal-content">
          <div className="modal-header">
            <h2 className="modal-title h5">{title}</h2>
            <button type="button" className="btn btn-ghost d-flex p-2 ms-auto" aria-label="Close" onClick={onClose}>
              <PiX size={16} />
            </button>
          </div>
          <div className="modal-body">{children}</div>
        </div>
      </div>
    </dialog>
  );
}
