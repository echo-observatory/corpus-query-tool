import type { GroupBase, StylesConfig, ThemeConfig } from "react-select";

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
    // Placeholder
    neutral50: "var(--bs-secondary-color)",
    // Text
    neutral80: "var(--bs-body-color)",
  },
});

/**
 * The props of all react-select instances, so that they look like the
 * Bootstrap inputs of the GUI.
 */
export function selectProps<Option, IsMulti extends boolean>() {
  const styles: StylesConfig<Option, IsMulti, GroupBase<Option>> = {
    control: (base, { isFocused }) => ({
      ...base,
      backgroundColor: "transparent",
      borderColor: isFocused ? FOCUS_BORDER_COLOR : base.borderColor,
      boxShadow: isFocused ? "0 0 0 var(--bs-focus-ring-width) var(--bs-focus-ring-color)" : "none",
      "&:hover": { borderColor: isFocused ? FOCUS_BORDER_COLOR : base.borderColor },
    }),
  };
  return { theme, styles };
}
