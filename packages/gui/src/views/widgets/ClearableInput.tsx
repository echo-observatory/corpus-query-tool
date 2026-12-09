import { useState } from "react";
import { PiX } from "react-icons/pi";

/**
 * A text field with a button that clears it, as react-select has.
 */
export function ClearableInput({
  id,
  name,
  defaultValue,
  onClear,
}: {
  id: string;
  name: string;
  defaultValue: string;
  // Clearing sends no change event.
  onClear: () => void;
}) {
  const [value, setValue] = useState(defaultValue);
  return (
    <div className="clearable-input">
      <input
        id={id}
        name={name}
        type="text"
        className="form-control"
        value={value}
        onChange={(event) => setValue(event.target.value)}
      />
      {value !== "" && (
        <button
          type="button"
          className="clear-button"
          aria-label="Clear"
          onClick={() => {
            setValue("");
            onClear();
          }}
        >
          <PiX size={16} />
        </button>
      )}
    </div>
  );
}
