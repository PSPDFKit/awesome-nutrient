import { baseOptions } from "../../shared/base-options";

// Turn the text highlighter off after one highlight.
//
// Tools like the line tool switch off once you've added an annotation, but the
// text highlighter stays on, so the next text you select gets highlighted too.
// This example switches it off as soon as a highlight is created, so selecting
// text afterwards just selects it.
//
// If your app sets `keepSelectedTool` to keep tools on, the highlighter stays
// on as well. Any new highlight created while the tool is on switches it off,
// including one your own code adds.

window.NutrientViewer.load({
  ...baseOptions,
}).then((instance) => {
  instance.addEventListener("annotations.create", (annotations) => {
    const { interactionMode, keepSelectedTool } = instance.viewState;
    if (
      keepSelectedTool ||
      interactionMode !== window.NutrientViewer.InteractionMode.TEXT_HIGHLIGHTER
    ) {
      return;
    }
    const madeHighlight = annotations.some(
      (annotation) =>
        annotation instanceof
        window.NutrientViewer.Annotations.HighlightAnnotation,
    );
    if (madeHighlight) {
      instance.setViewState((viewState) =>
        viewState.set("interactionMode", null),
      );
    }
  });
});
