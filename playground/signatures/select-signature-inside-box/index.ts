import { baseOptions } from "../../shared/base-options";

// Select a drawn signature by clicking anywhere inside it.
//
// A signature drawn with the Sign tool and placed on the page only reacts to
// clicks on its strokes, so clicking the gaps between the letters does nothing,
// and thin handwriting is hard to hit. This example selects the signature when
// you click anywhere inside its box, so it's easy to move, resize or delete.
//
// Only drawn signatures are handled. Nothing changes while a tool is on, so
// you can still draw or add annotations inside a signature's box.

window.NutrientViewer.load({
  ...baseOptions,
}).then((instance) => {
  // Fires for clicks on the page that didn't hit an annotation or form field.
  instance.addEventListener("page.press", async ({ point, pageIndex }) => {
    if (instance.viewState.interactionMode !== null) return;

    const annotations = await instance.getAnnotations(pageIndex);
    // If several signatures overlap there, the last one on the page wins.
    const signature = annotations.findLast(
      (annotation) =>
        annotation instanceof window.NutrientViewer.Annotations.InkAnnotation &&
        annotation.isSignature &&
        !annotation.hidden &&
        annotation.boundingBox.isPointInside(point),
    );
    if (signature) {
      instance.setSelectedAnnotations(
        window.NutrientViewer.Immutable.List([signature.id]),
      );
    }
  });
});
