import { type ReactNode, useEffect, useRef, useState } from "react";
import { PiX } from "react-icons/pi";

/**
 * A link that opens a modal: a native dialog, styled as a Bootstrap modal.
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
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (open) dialog.current?.showModal();
    else dialog.current?.close();
  }, [open]);

  return (
    <>
      <a
        href="#"
        role="button"
        className="icon-link"
        onClick={(event) => {
          event.preventDefault();
          setOpen(true);
        }}
      >
        {icon}
        {label}
      </a>
      {/* The dialog covers the page: a click out of its content is a click on
      the dialog itself, and closes it. */}
      <dialog
        ref={dialog}
        className="modal"
        onClose={() => setOpen(false)}
        onClick={(event) => {
          if (event.target === event.currentTarget) setOpen(false);
        }}
      >
        <div className="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable">
          <div className="modal-content">
            <div className="modal-header">
              <h2 className="modal-title h5">{title}</h2>
              <button
                type="button"
                className="btn btn-ghost d-flex p-2 ms-auto"
                aria-label="Close"
                onClick={() => setOpen(false)}
              >
                <PiX size={16} />
              </button>
            </div>
            <div className="modal-body">{children}</div>
          </div>
        </div>
      </dialog>
    </>
  );
}
