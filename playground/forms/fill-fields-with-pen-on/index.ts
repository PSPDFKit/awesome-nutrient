import { baseOptions } from "../../shared/base-options";

// Fill in form fields while the pen is on.
//
// With the pen on, clicking a form field draws a dot on it instead. This
// example lets people click into fields, type and tick boxes with the pen on,
// then keep drawing on the page without picking the pen again.
//
// It lifts the fields above the drawing layer while the pen is on. The viewer
// turns the pen off when someone clicks a field, so it's turned back on right
// away. A stroke can't start on a field people can fill in, and it runs behind
// the ones it crosses.
//
// The class names below belong to the viewer and can change in a later version,
// so check this again when you upgrade.

const WIDGET = ".PSPDFKit-Annotation-Widget";
const FIELD = [
  `${WIDGET}:not(${WIDGET}-read-only, :has(${WIDGET}-read-only), ${WIDGET}-Signature)`,
  // Only empty signature fields have a badge. Lifting a signed one would hide
  // the signature.
  `${WIDGET}-Signature:not(${WIDGET}-read-only):has(${WIDGET}-Signature-Badge)`,
].join(", ");

window.NutrientViewer.load({
  ...baseOptions,
}).then((instance) => {
  const { INK } = window.NutrientViewer.InteractionMode;
  const root = instance.contentDocument;

  const style = document.createElement("style");
  // An open dropdown goes above the fields below it.
  style.textContent = `
    :is(${FIELD}) { position: relative; z-index: 1; }
    :is(${FIELD})${WIDGET}-ComboBox-isOpen { z-index: 2; }`;

  const liftFields = () => {
    if (instance.viewState.interactionMode === INK) {
      ("head" in root ? root.head : root).append(style);
    } else {
      style.remove();
    }
  };

  // Set the preset first. The viewer reads it when the pen turns on, and it's
  // what keeps the color and thickness people picked.
  const turnPenOn = (preset: string) => {
    instance.setCurrentAnnotationPreset(preset);
    instance.setViewState((current) => current.set("interactionMode", INK));
  };

  // The pen to go back to after someone clicks a field.
  let penToRestore: string | null = null;

  const rememberPen = ({ type, target }: Event) => {
    if (instance.viewState.interactionMode !== INK) return;
    const element = target as Element;
    // Picking from a list leaves the pen on. After a key press or a click
    // somewhere else, the pen goes off on purpose.
    const turnsPenOff =
      type === "pointerdown" &&
      element.closest(FIELD) &&
      !element.closest('[role="listbox"], [role="option"]');
    penToRestore = turnsPenOff
      ? (instance.currentAnnotationPreset ?? "ink")
      : null;
  };
  root.addEventListener("pointerdown", rememberPen, { capture: true });
  root.addEventListener("keydown", rememberPen, { capture: true });

  instance.addEventListener("viewState.change", ({ interactionMode }) => {
    if (interactionMode === null && penToRestore) {
      const preset = penToRestore;
      penToRestore = null;
      // Wait a tick, so the viewer can save the last stroke first.
      setTimeout(() => {
        if (instance.viewState.interactionMode === null) turnPenOn(preset);
      });
    }
    liftFields();
  });

  // Start with the pen on, so you can try it right away.
  turnPenOn("ink");
});
