import { baseOptions } from "../../shared/base-options";

// List the form fields the user changed.
//
// The viewer tells you which fields were just edited, but not which ones still
// differ from when the document opened. This example remembers every field's
// value when the document opens and shows the names of the fields that are now
// different in the toolbar. A field set back to its original value drops off
// the list. A text field counts once you leave it.
//
// When you save, send only the fields `changedFieldNames` returns. Values set
// with `instance.setFormFieldValues` count as changes too. The list compares
// against the values from when the document opened, so it isn't cleared after
// a save. Signing a signature field doesn't change its value, so signed fields
// aren't listed.

type FormValues = Record<string, null | string | Array<string>>;

const label = document.createElement("span");
label.style.cssText =
  "max-width: 260px; padding: 0 8px; font-size: 13px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;";
label.textContent = "No fields changed";

window.NutrientViewer.load({
  ...baseOptions,
  toolbarItems: [
    // First in the toolbar, so the list stays visible in narrow viewers.
    { type: "custom", id: "changed-fields", node: label },
    ...window.NutrientViewer.defaultToolbarItems,
  ],
}).then(async (instance) => {
  // `getFormFieldValues` only reads fields that are already loaded.
  await instance.getFormFields();
  const original: FormValues = instance.getFormFieldValues();

  // Checkbox and list values are arrays, so compare them as JSON.
  const changedFieldNames = () => {
    const current: FormValues = instance.getFormFieldValues();
    return Object.keys(current).filter(
      (name) =>
        JSON.stringify(current[name]) !== JSON.stringify(original[name]),
    );
  };

  instance.addEventListener("formFieldValues.update", () => {
    const names = changedFieldNames();
    label.textContent = names.length
      ? `Changed: ${names.join(", ")}`
      : "No fields changed";
    label.title = names.join("\n");
  });
});
