import type {
  AnnotationsUnion,
  AnnotationToolbarItem,
  Instance,
} from "@nutrient-sdk/viewer";
import { baseOptions } from "../../shared/base-options";

// Cap line thickness at 10 pt.
//
// The thickness slider in the annotation toolbar goes from 1 to 40 pt. This
// example swaps it for a slider with its own range, for drawings, highlighter
// strokes and shapes, and brings their default presets into that range (the
// highlighter starts at 30 pt). Signatures keep their own width. Change
// MIN_WIDTH and MAX_WIDTH to pick your own range.
//
// With a drawing tool on, the slider sets the width of what you draw next.
// With an annotation selected, it changes that annotation. Annotations that
// are already in the document keep their width until you change it.

const MIN_WIDTH = 1;
const MAX_WIDTH = 10;

const clamp = (value: number) =>
  Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, Math.round(value)));

// A tool switched on with `setViewState()` has no current preset, so use the
// tool's default one.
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

function createWidthInput(
  instance: Instance,
  annotation: AnnotationsUnion | null,
) {
  const property = annotation ? widthProperty(annotation) : "strokeWidth";
  const { interactionMode } = instance.viewState;
  const presetId =
    instance.currentAnnotationPreset ??
    (interactionMode ? PRESET_FOR_TOOL[interactionMode] : undefined);
  // A tool is active, or the toolbar is showing the tool's defaults.
  const editsPreset =
    !!presetId &&
    (interactionMode !== null || !annotation || annotation.pageIndex === null);

  const preset = presetId ? instance.annotationPresets[presetId] : undefined;
  const current = editsPreset
    ? (preset?.[property] as number | undefined)
    : annotation
      ? readWidth(annotation)
      : undefined;

  const label = document.createElement("label");
  label.style.cssText =
    "display:flex;align-items:center;gap:6px;padding:0 8px;font:12px system-ui,sans-serif;";
  label.title = `Line width (${MIN_WIDTH} to ${MAX_WIDTH} pt)`;

  const input = document.createElement("input");
  input.type = "range";
  input.min = String(MIN_WIDTH);
  input.max = String(MAX_WIDTH);
  input.step = "1";
  input.value = String(clamp(current ?? MIN_WIDTH));
  input.style.width = "100px";

  const value = document.createElement("span");
  value.textContent = `${input.value} pt`;

  input.addEventListener("input", () => {
    value.textContent = `${clamp(Number(input.value))} pt`;
  });

  // Apply the width when the slider is released. Updating the annotation
  // redraws this toolbar, which would cut a drag short.
  input.addEventListener("change", () => {
    const width = clamp(Number(input.value));
    if (!editsPreset) {
      if (annotation) instance.update(withWidth(annotation, width));
      return;
    }
    if (!presetId) return;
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
  });

  label.append(input, value);
  return label;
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
      if (index === -1) return defaultAnnotationToolbarItems;
      // Leave other width sliders alone, like the eraser size and link borders.
      const { Annotations } = window.NutrientViewer;
      const { interactionMode } = instance.viewState;
      // A selected drawing or shape, or one of the drawing tools from the list
      // above.
      const isDrawingOrShape =
        annotation && annotation.pageIndex !== null
          ? annotation instanceof Annotations.InkAnnotation ||
            annotation instanceof Annotations.ShapeAnnotation
          : !!interactionMode && interactionMode in PRESET_FOR_TOOL;
      if (!isDrawingOrShape) return defaultAnnotationToolbarItems;

      const items: AnnotationToolbarItem[] = [...defaultAnnotationToolbarItems];
      items.splice(index, 1, {
        type: "custom",
        id: "limited-line-width",
        node: createWidthInput(instance, annotation),
      });
      return items;
    },
  );
});
