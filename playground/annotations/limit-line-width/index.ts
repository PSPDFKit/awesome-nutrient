import type {
  AnnotationsUnion,
  AnnotationToolbarItem,
  Instance,
} from "@nutrient-sdk/viewer";
import { baseOptions } from "../../shared/base-options";

// Limit the line width control to a range, here 1 to 10 pt.
//
// The built-in line width slider in the annotation toolbar goes from 1 to 40
// and can't be configured. This example replaces it with a range input that
// has its own minimum and maximum, for ink annotations and shapes.
//
// While a drawing tool is active, the input changes the tool's preset, so the
// next annotation is drawn with that width. With an annotation selected, it
// changes that annotation.

const MIN_WIDTH = 1;
const MAX_WIDTH = 10;

const clamp = (value: number) =>
  Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, Math.round(value)));

// Ink annotations store their width as `lineWidth`, shapes as `strokeWidth`.
function widthProperty(annotation: AnnotationsUnion) {
  return annotation instanceof window.NutrientViewer.Annotations.InkAnnotation
    ? "lineWidth"
    : "strokeWidth";
}

function createWidthInput(
  instance: Instance,
  annotation: AnnotationsUnion | null,
) {
  const property = annotation ? widthProperty(annotation) : "strokeWidth";
  const presetId = instance.currentAnnotationPreset;
  // A tool is active, or the toolbar is showing the tool's defaults.
  const editsPreset =
    !!presetId &&
    (instance.viewState.interactionMode !== null ||
      !annotation ||
      annotation.pageIndex === null);

  const preset = presetId ? instance.annotationPresets[presetId] : undefined;
  const current = editsPreset
    ? (preset?.[property] as number | undefined)
    : (annotation?.get(property) as number | undefined);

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
    const width = clamp(Number(input.value));
    value.textContent = `${width} pt`;
    if (!editsPreset && annotation) {
      instance.update(annotation.set(property, width));
    }
  });

  // An active tool builds its next annotation when it's switched on, so turn
  // it off and on again to pick up the new width. This runs when the slider is
  // released, so it doesn't interrupt the drag.
  input.addEventListener("change", () => {
    if (!editsPreset || !presetId) return;
    const width = clamp(Number(input.value));
    const { interactionMode } = instance.viewState;
    instance.setAnnotationPresets((presets) => ({
      ...presets,
      [presetId]: { ...presets[presetId], [property]: width },
    }));
    instance.setViewState((viewState) =>
      viewState.set("interactionMode", null),
    );
    instance.setCurrentAnnotationPreset(presetId);
    instance.setViewState((viewState) =>
      viewState.set("interactionMode", interactionMode),
    );
  });

  label.append(input, value);
  return label;
}

window.NutrientViewer.load({
  ...baseOptions,
}).then((instance) => {
  instance.setAnnotationToolbarItems(
    (annotation, { defaultAnnotationToolbarItems }) => {
      const index = defaultAnnotationToolbarItems.findIndex(
        (item) => item.type === "line-width",
      );
      if (index === -1) return defaultAnnotationToolbarItems;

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
