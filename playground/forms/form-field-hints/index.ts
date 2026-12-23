import { baseOptions } from "../../shared/base-options";

// Show a hint in empty form fields.
//
// Puts gray text like "name@example.com" in a text field until someone clicks
// into it or fills it in. The hint is only drawn on top of the field. It never
// becomes the field's value, so it isn't saved in the PDF.
//
// Change `hints` to your own field names and texts. Hints only show in text
// fields that are in the document when it opens and aren't marked as read-only
// in it. If your whole viewer is read-only, leave the hints out.
//
// Keep hints short, because longer ones are cut off. They're made for one-line
// fields that aren't rotated.

const hints: Record<string, string> = {
  "Description 1": "What did you fix?",
  "Client name": "First and last name",
  "Client Contact Mail": "name@example.com",
};

// One hint per field on the page, by annotation ID.
const drawnHints = new Map<string, { node: HTMLElement; fieldName: string }>();
const textFields = new Set<string>();
let values: Record<string, unknown> = {};
let focusedId: string | null = null;

const updateHints = () => {
  for (const [id, { node, fieldName }] of drawnHints) {
    const visible =
      textFields.has(fieldName) && !values[fieldName] && id !== focusedId;
    node.style.visibility = visible ? "visible" : "hidden";
  }
};

const createHint = (text: string, fieldHeight: number) => {
  const node = document.createElement("div");
  node.ariaHidden = "true";
  // Clicks go through the hint to the field below it.
  node.style.cssText =
    "container-type: size; width: 100%; height: 100%; display: flex; align-items: center; overflow: hidden; pointer-events: none;";
  const label = document.createElement("span");
  label.textContent = text;
  // "cqh" is a percentage of the field's height, so the text zooms with it.
  const fontSize = Math.min(55, (12 / fieldHeight) * 100);
  label.style.cssText = `padding: 0 0.3em; font: ${fontSize}cqh sans-serif; color: #4d4d4d; white-space: nowrap;`;
  node.append(label);
  return node;
};

window.NutrientViewer.load({
  ...baseOptions,
  customRenderers: {
    Annotation: ({ annotation }) => {
      const { WidgetAnnotation } = window.NutrientViewer.Annotations;
      if (!(annotation instanceof WidgetAnnotation)) return null;

      const { id, formFieldName: fieldName, boundingBox } = annotation;
      if (!hints[fieldName]) return null;

      const node =
        drawnHints.get(id)?.node ??
        createHint(hints[fieldName], boundingBox.height);
      drawnHints.set(id, { node, fieldName });
      updateHints();
      return {
        node,
        append: true,
        // Scrolling far away removes the page without a blur event.
        onDisappear: () => {
          if (focusedId === id) focusedId = null;
        },
      };
    },
  },
}).then(async (instance) => {
  const { TextFormField } = window.NutrientViewer.FormFields;
  for (const field of await instance.getFormFields()) {
    if (field instanceof TextFormField && !field.readOnly) {
      textFields.add(field.name);
    }
  }

  const readValues = () => {
    values = instance.getFormFieldValues();
    updateHints();
  };
  instance.addEventListener("formFieldValues.update", readValues);
  readValues();

  instance.addEventListener("annotations.focus", ({ annotation }) => {
    focusedId = annotation.id;
    updateHints();
  });
  instance.addEventListener("annotations.blur", ({ annotation }) => {
    if (focusedId === annotation.id) focusedId = null;
    updateHints();
  });
});
