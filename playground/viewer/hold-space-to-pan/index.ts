import type { AnnotationsUnion } from "@nutrient-sdk/viewer";
import { baseOptions } from "../../shared/base-options";

// Hold Space to pan while drawing.
//
// Hold the Space bar and drag to move around the page. Let go and the pen is
// back, with the same color and thickness. It also works when no tool is on.
//
// Space still types a space in text boxes and form fields, and buttons outside
// the viewer still get it. Other tools are left alone, because some of them save
// your last change a moment later, and switching too early would lose it.

// Your app's usual rule for which annotations can be edited.
// This overrides the viewer's `readOnly` setting, so return false here for
// anything that should stay locked.
const isEditableAnnotation = (_annotation: AnnotationsUnion) => true;

window.NutrientViewer.load({
  ...baseOptions,
  isEditableAnnotation,
}).then((instance) => {
  const { INK, PAN } = window.NutrientViewer.InteractionMode;
  const viewer = instance.contentDocument;

  let isSpaceHeld = false;
  let isPointerDown = false;
  let isDrawing = false;
  let isClickSettling = false;
  // Turns the hand tool off and puts the pen back. Only set while panning.
  let stopPanning: (() => void) | null = null;

  const startPanning = () => {
    const isPenOn = instance.viewState.interactionMode === INK;
    const preset = instance.currentAnnotationPreset ?? "ink";

    stopPanning = () => {
      stopPanning = null;
      instance.setIsEditableAnnotation(isEditableAnnotation);
      // Someone picked another tool in the meantime, so keep that one.
      if (instance.viewState.interactionMode !== PAN) return;
      // The preset is what keeps the color and thickness.
      if (isPenOn) instance.setCurrentAnnotationPreset(preset);
      instance.setViewState((current) =>
        current.set("interactionMode", isPenOn ? INK : null),
      );
    };
    // Without this, a drag that starts on a drawing moves the drawing. Form
    // fields are annotations too, so keep them on your usual rule.
    instance.setIsEditableAnnotation(
      (annotation) =>
        annotation instanceof
          window.NutrientViewer.Annotations.WidgetAnnotation &&
        isEditableAnnotation(annotation),
    );
    instance.setViewState((current) => current.set("interactionMode", PAN));
  };

  // Don't switch in the middle of a stroke or a drag.
  const update = () => {
    if (isPointerDown || isDrawing) return;
    if (isSpaceHeld) {
      if (!stopPanning && canPan()) startPanning();
    } else if (!isClickSettling) {
      stopPanning?.();
    }
  };

  const canPan = () => {
    const { interactionMode } = instance.viewState;
    return !interactionMode || interactionMode === INK;
  };

  // The viewer saves a stroke just after you lift the pen. Panning before that
  // would lose it.
  instance.addEventListener("annotations.willChange", ({ reason }) => {
    if (reason === "DRAW_START") isDrawing = true;
    if (reason === "DRAW_END") {
      isDrawing = false;
      setTimeout(update);
    }
  });
  instance.addEventListener("viewState.change", (viewState, previous) => {
    if (viewState.interactionMode !== previous.interactionMode)
      isDrawing = false;
  });

  // Someone moving around with the Tab key needs Space to press buttons. After
  // a mouse click the viewer can leave the focus on a toolbar button, and then
  // Space should pan.
  let usesTabKey = false;

  const needsSpace = (event: KeyboardEvent) => {
    const path = event.composedPath();
    // Something else on your page has the focus.
    if (event.target !== document.body && !path.includes(viewer)) return true;
    return path.some(
      (node) =>
        node instanceof HTMLElement &&
        (node.isContentEditable ||
          node.matches("input, textarea, select") ||
          (usesTabKey && node.matches("button, a, [role=button]"))),
    );
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.code === "Tab") usesTabKey = true;
    if (event.code !== "Space") return;
    if (!isSpaceHeld) {
      const hasModifier =
        event.ctrlKey || event.metaKey || event.altKey || event.shiftKey;
      if (hasModifier || needsSpace(event) || !canPan()) return;
      isSpaceHeld = true;
      update();
    }
    // Stop Space from scrolling the page or pressing a button.
    event.preventDefault();
  };

  const onKeyUp = (event: KeyboardEvent) => {
    if (event.code !== "Space" || !isSpaceHeld) return;
    event.preventDefault();
    isSpaceHeld = false;
    update();
  };

  const onPointerDown = () => {
    isPointerDown = true;
    usesTabKey = false;
  };

  // The viewer needs a moment after a click. Switch back sooner and it turns
  // the pen off again. If you start drawing within that moment, the page can
  // still move instead.
  let settleTimer: number | undefined;
  const onPointerUp = () => {
    isPointerDown = false;
    isClickSettling = true;
    window.clearTimeout(settleTimer);
    settleTimer = window.setTimeout(() => {
      isClickSettling = false;
      update();
    }, 150);
  };

  // Keep `listeners`, and call `listeners.abort()` when you unload the viewer.
  const listeners = new AbortController();
  const { signal } = listeners;
  // `capture` runs these before the viewer's own shortcuts.
  const options = { capture: true, signal };
  document.addEventListener("keydown", onKeyDown, options);
  document.addEventListener("keyup", onKeyUp, options);
  document.addEventListener("pointerdown", onPointerDown, options);
  document.addEventListener("pointerup", onPointerUp, options);
  document.addEventListener("pointercancel", onPointerUp, options);

  // Switching windows while holding Space hides the key release from us.
  const onBlur = () => {
    isSpaceHeld = false;
    update();
  };
  window.addEventListener("blur", onBlur, { signal });

  // Start with the pen on, so you can try it right away.
  instance.setCurrentAnnotationPreset("ink");
  instance.setViewState((current) => current.set("interactionMode", INK));
});
