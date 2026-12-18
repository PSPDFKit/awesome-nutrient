import type { AnnotationsUnion } from "@nutrient-sdk/viewer";
import { baseOptions } from "../../shared/base-options";

// Keep annotations from moving while the pan tool is active.
//
// In pan mode you can still click an annotation to select it and then drag it,
// so panning around the page can move annotations by accident. This example
// makes every annotation read-only while the pan tool is on, and restores
// your own editing rule when you switch to another tool.

// Your app's usual rule for which annotations can be edited.
const isEditableAnnotation = (_annotation: AnnotationsUnion) => true;

window.NutrientViewer.load({
  ...baseOptions,
  isEditableAnnotation,
}).then((instance) => {
  const { PAN } = window.NutrientViewer.InteractionMode;

  instance.addEventListener("viewState.change", (viewState, previous) => {
    if (viewState.interactionMode === previous.interactionMode) return;

    if (viewState.interactionMode === PAN) {
      instance.setSelectedAnnotations(null);
      instance.setIsEditableAnnotation(() => false);
    } else if (previous.interactionMode === PAN) {
      instance.setIsEditableAnnotation(isEditableAnnotation);
    }
  });

  // Add a rectangle to try it on.
  instance.create(
    new window.NutrientViewer.Annotations.RectangleAnnotation({
      pageIndex: 0,
      boundingBox: new window.NutrientViewer.Geometry.Rect({
        left: 100,
        top: 300,
        width: 150,
        height: 100,
      }),
      strokeColor: window.NutrientViewer.Color.RED,
      fillColor: window.NutrientViewer.Color.WHITE,
      strokeWidth: 4,
    }),
  );
});
