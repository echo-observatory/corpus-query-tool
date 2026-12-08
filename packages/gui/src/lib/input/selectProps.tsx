import { PiCaretDown, PiX } from "react-icons/pi";
import {
  type ClearIndicatorProps,
  type DropdownIndicatorProps,
  type GroupBase,
  type MultiValueRemoveProps,
  type Props,
  type StylesConfig,
  type ThemeConfig,
  components,
} from "react-select";

// The size of the icons of the GUI
const ICON_SIZE = 16;

// As the border of .form-control:focus, a tint of the primary color
const FOCUS_BORDER_COLOR = "color-mix(in srgb, var(--bs-primary) 50%, white)";

// The colors of the Bootstrap theme, from its CSS variables.
const theme: ThemeConfig = (theme) => ({
  ...theme,
  borderRadius: 0,
  colors: {
    ...theme.colors,
    primary: "var(--bs-primary)",
    // Options under the mouse, and pressed
    primary25: "var(--bs-secondary-bg)",
    primary50: "var(--bs-border-color)",
    // The menu
    neutral0: "var(--bs-body-bg)",
    // Selected values
    neutral10: "var(--bs-secondary-bg)",
    // Borders
    neutral20: "var(--bs-border-color)",
    neutral30: "var(--bs-border-color)",
    // Indicators, and under the mouse
    neutral40: "var(--bs-gray-500)",
    neutral60: "var(--bs-gray-600)",
    // Placeholder
    neutral50: "var(--bs-secondary-color)",
    // Text
    neutral80: "var(--bs-body-color)",
  },
});

// The icons of the GUI, from Phosphor

function DropdownIndicator<Option, IsMulti extends boolean>(
  props: DropdownIndicatorProps<Option, IsMulti, GroupBase<Option>>,
) {
  return (
    <components.DropdownIndicator {...props}>
      <PiCaretDown size={ICON_SIZE} />
    </components.DropdownIndicator>
  );
}

function ClearIndicator<Option, IsMulti extends boolean>(
  props: ClearIndicatorProps<Option, IsMulti, GroupBase<Option>>,
) {
  return (
    <components.ClearIndicator {...props}>
      <PiX size={ICON_SIZE} />
    </components.ClearIndicator>
  );
}

function MultiValueRemove<Option>(props: MultiValueRemoveProps<Option, boolean, GroupBase<Option>>) {
  return (
    <components.MultiValueRemove {...props}>
      <PiX size={ICON_SIZE * 0.75} />
    </components.MultiValueRemove>
  );
}

/**
 * The props of all react-select instances, so that they look like the
 * Bootstrap inputs of the GUI.
 */
export function selectProps<Option, IsMulti extends boolean>(): Pick<
  Props<Option, IsMulti, GroupBase<Option>>,
  "theme" | "styles" | "components"
> {
  const styles: StylesConfig<Option, IsMulti, GroupBase<Option>> = {
    control: (base, { isFocused }) => ({
      ...base,
      backgroundColor: "transparent",
      borderColor: isFocused ? FOCUS_BORDER_COLOR : base.borderColor,
      boxShadow: isFocused ? "0 0 0 var(--bs-focus-ring-width) var(--bs-focus-ring-color)" : "none",
      "&:hover": { borderColor: isFocused ? FOCUS_BORDER_COLOR : base.borderColor },
    }),
    // Selected values are as far from the left border as from the top and
    // bottom ones. The placeholder and the input keep their padding.
    valueContainer: (base, { isMulti, hasValue, theme }) => ({
      ...base,
      paddingLeft: isMulti && hasValue ? theme.spacing.baseUnit / 2 : base.paddingLeft,
    }),
  };
  return { theme, styles, components: { DropdownIndicator, ClearIndicator, MultiValueRemove } };
}
