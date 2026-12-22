import type { AnnotationsUnion } from "@nutrient-sdk/viewer";
import { baseOptions } from "../../shared/base-options";

// Stop the pan tool from moving annotations.
//
// With the pan (hand) tool on, you can still click an annotation and drag it,
// so it's easy to move one by accident. This example makes annotations
// read-only while the pan tool is on, so dragging moves the page instead. Form
// fields stay fillable, but comment markers can't be clicked. Your own editing
// rule comes back when you switch tools.

// Your app's usual rule for which annotations can be edited.
// This overrides the viewer's `readOnly` setting, so return false here for
// anything that should stay locked.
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
      // Form fields are annotations too, so keep them on your usual rule.
      instance.setIsEditableAnnotation(
        (annotation) =>
          annotation instanceof
            window.NutrientViewer.Annotations.WidgetAnnotation &&
          isEditableAnnotation(annotation),
      );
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
