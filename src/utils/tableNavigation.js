// Preserve nested links/buttons and text selection while making record rows keyboard accessible.
export function tableNavigation(open, disabled = false) {
  return {
    tabIndex: disabled ? -1 : 0,
    className: "au-record-row",
    "aria-disabled": disabled || undefined,
    onClick: event => {
      if (disabled || event.target.closest("a,button,input,select,textarea") || window.getSelection()?.toString()) return;
      open();
    },
    onKeyDown: event => {
      if (!disabled && event.target === event.currentTarget && (event.key === "Enter" || event.key === " ")) {
        event.preventDefault(); open();
      }
    },
  };
}
