import type {
  AnnotationsUnion,
  AnnotationToolbarItem,
  Instance,
} from "@nutrient-sdk/viewer";
import { baseOptions } from "../../shared/base-options";

// Cap line thickness at 10 pt.
//
// The thickness slider in the annotation toolbar goes from 1 to 40 pt. This
// example swaps it for minus and plus buttons with their own range, for
// drawings, highlighter strokes and shapes, and brings their default presets
// into that range (the highlighter starts at 30 pt). Signatures keep the
// built-in slider. Change MIN_WIDTH and MAX_WIDTH to pick your own range.
//
// With a drawing tool on, the buttons set the width of what you draw next.
// With an annotation selected, they change that annotation. Annotations that
// are already in the document keep their width until you change it. If one is
// thicker than the maximum, the first press of minus brings it down to it.

const MIN_WIDTH = 1;
const MAX_WIDTH = 10;

const clamp = (value: number) =>
  Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, value));

// A tool switched on with `setViewState()` has no current preset. It starts at
// the SDK's own 5 pt, and the buttons then set the tool's default preset.
const PRESET_FOR_TOOL: Record<string, string> = {
  INK: "ink",
  SHAPE_LINE: "line",
  SHAPE_RECTANGLE: "rectangle",
  SHAPE_ELLIPSE: "ellipse",
  SHAPE_POLYGON: "polygon",
  SHAPE_POLYLINE: "polyline",
};

// Ink annotations store their width as `lineWidth`, shapes as `strokeWidth`.
function widthProperty(annotation: AnnotationsUnion) {
  return annotation instanceof window.NutrientViewer.Annotations.InkAnnotation
    ? "lineWidth"
    : "strokeWidth";
}

// Not every annotation type has a width, so read and set it by name.
type WithWidth = {
  get(key: string): unknown;
  set(key: string, value: number): AnnotationsUnion;
};
const readWidth = (annotation: AnnotationsUnion) =>
  (annotation as unknown as WithWidth).get(widthProperty(annotation)) as
    | number
    | undefined;
const withWidth = (annotation: AnnotationsUnion, width: number) =>
  (annotation as unknown as WithWidth).set(widthProperty(annotation), width);

// Greyed out at the end of the range.
const icon = (path: string, enabled: boolean) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" opacity="${enabled ? 1 : 0.35}"><path d="${path}"/></svg>`;

function createWidthItems(
  instance: Instance,
  annotation: AnnotationsUnion,
): AnnotationToolbarItem[] {
  const property = widthProperty(annotation);
  const { interactionMode } = instance.viewState;
  const presetId =
    instance.currentAnnotationPreset ??
    (interactionMode ? PRESET_FOR_TOOL[interactionMode] : undefined);
  // A tool is active, or the toolbar is showing the tool's defaults.
  const editsPreset =
    !!presetId && (interactionMode !== null || annotation.pageIndex === null);

  // With a tool active, this is the annotation you're about to draw.
  let current = readWidth(annotation) ?? MIN_WIDTH;
  const canThin = current > MIN_WIDTH;
  const canThicken = current < MAX_WIDTH;

  const changeWidth = (step: number, buttonClass: string) => {
    // At the end of the range, or already past it, there's nothing to do.
    if (step < 0 ? current <= MIN_WIDTH : current >= MAX_WIDTH) return;
    // A width outside the range goes to the nearest end first. Keep track of it
    // here too, for quick presses before the toolbar redraws.
    current =
      clamp(current) === current ? clamp(current + step) : clamp(current);
    const width = current;
    if (!editsPreset) {
      instance.update(withWidth(annotation, width));
    } else if (presetId) {
      // An active tool builds its next annotation when it's switched on, so
      // turn it off and on again to pick up the new width.
      const activeMode = instance.viewState.interactionMode;
      instance.setAnnotationPresets((presets) => ({
        ...presets,
        [presetId]: { ...presets[presetId], [property]: width },
      }));
      instance.setViewState((viewState) =>
        viewState.set("interactionMode", null),
      );
      instance.setCurrentAnnotationPreset(presetId);
      instance.setViewState((viewState) =>
        viewState.set("interactionMode", activeMode),
      );
    }
    // A click doesn't always focus the button, and switching the tool on moves
    // focus to the page. Focus the button, so Enter repeats the last press.
    requestAnimationFrame(() => {
      instance.contentDocument
        .querySelector<HTMLElement>(`.${buttonClass}`)
        ?.focus();
    });
  };

  // Show the real width, even when it's outside the range.
  const label = document.createElement("span");
  label.style.cssText =
    "padding:0 4px;font:12px system-ui,sans-serif;color:var(--bui-color-text-primary);";
  label.textContent = `${Number(current.toFixed(2))} pt`;

  return [
    {
      type: "custom",
      id: "thinner-line",
      className: "thinner-line",
      title: "Thinner line",
      icon: icon("M5 12h14", canThin),
      onPress: () => changeWidth(-1, "thinner-line"),
    },
    { type: "custom", id: "line-width-label", node: label },
    {
      type: "custom",
      id: "thicker-line",
      className: "thicker-line",
      title: "Thicker line",
      icon: icon("M5 12h14M12 5v14", canThicken),
      onPress: () => changeWidth(1, "thicker-line"),
    },
  ];
}

window.NutrientViewer.load({
  ...baseOptions,
}).then((instance) => {
  // Bring the default presets into range.
  instance.setAnnotationPresets((presets) => {
    const limited = { ...presets };
    for (const [id, preset] of Object.entries(presets)) {
      if (id.endsWith("signature")) continue;
      if (typeof preset.lineWidth === "number") {
        limited[id] = { ...limited[id], lineWidth: clamp(preset.lineWidth) };
      }
      if (typeof preset.strokeWidth === "number") {
        limited[id] = {
          ...limited[id],
          strokeWidth: clamp(preset.strokeWidth),
        };
      }
    }
    return limited;
  });

  instance.setAnnotationToolbarItems(
    (annotation, { defaultAnnotationToolbarItems }) => {
      const index = defaultAnnotationToolbarItems.findIndex(
        (item) => item.type === "line-width",
      );
      if (!annotation || index === -1) return defaultAnnotationToolbarItems;
      // Leave other width sliders alone, like the eraser size, link borders and
      // signatures.
      const { Annotations } = window.NutrientViewer;
      const { interactionMode } = instance.viewState;
      // A selected drawing or shape, or one of the drawing tools from the list
      // above.
      const isDrawingOrShape =
        annotation.pageIndex !== null
          ? (annotation instanceof Annotations.InkAnnotation &&
              !annotation.isSignature) ||
            annotation instanceof Annotations.ShapeAnnotation
          : !!interactionMode && interactionMode in PRESET_FOR_TOOL;
      if (!isDrawingOrShape) return defaultAnnotationToolbarItems;

      const items: AnnotationToolbarItem[] = [...defaultAnnotationToolbarItems];
      items.splice(index, 1, ...createWidthItems(instance, annotation));
      return items;
    },
  );
});
