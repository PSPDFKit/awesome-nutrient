import type { Annotation, FormField, Instance } from "@nutrient-sdk/viewer";
import { baseOptions } from "../../shared/base-options";

// Rename a form field that's already in the document.
//
// Pick a field in the toolbar, type a new name and click Rename. The field
// keeps its value, and the new name is saved when you export the PDF.
//
// A field and its widgets are linked by name, so `renameFormField()` renames
// the field and every one of its widgets in one `instance.update()` call. That
// covers radio groups too, which have one widget per button.
//
// Changing a form field needs the Form Creator component in your license.

async function renameFormField(
  instance: Instance,
  currentName: string,
  newName: string,
) {
  const formFields = await instance.getFormFields();
  const formField = formFields.find((field) => field.name === currentName);
  if (!formField) {
    throw new Error(`No form field is named "${currentName}".`);
  }
  if (formFields.some((field) => field.name === newName)) {
    throw new Error(`A form field named "${newName}" already exists.`);
  }

  // Widgets can sit on any page, so check them all.
  const widgets: Annotation[] = [];
  for (let pageIndex = 0; pageIndex < instance.totalPageCount; pageIndex++) {
    const annotations = await instance.getAnnotations(pageIndex);
    for (const annotation of annotations) {
      if (
        annotation instanceof
          window.NutrientViewer.Annotations.WidgetAnnotation &&
        annotation.formFieldName === currentName
      ) {
        widgets.push(annotation.set("formFieldName", newName));
      }
    }
  }

  const renamed = formField.set("name", newName) as FormField;
  await instance.update([renamed, ...widgets]);
}

window.NutrientViewer.load({
  ...baseOptions,
}).then((instance) => {
  const picker = document.createElement("select");
  picker.style.maxWidth = "160px";
  const nameInput = document.createElement("input");
  nameInput.placeholder = "New name";
  nameInput.style.width = "120px";
  // The viewer catches some keys, like Space, so keep typing inside this box.
  nameInput.addEventListener("keydown", (event) => event.stopPropagation());
  const button = document.createElement("button");
  button.textContent = "Rename";
  const status = document.createElement("span");
  status.style.whiteSpace = "nowrap";

  const bar = document.createElement("div");
  bar.style.cssText =
    "display:flex;align-items:center;gap:6px;padding:0 8px;font:12px system-ui,sans-serif;";
  bar.append(picker, nameInput, button, status);

  async function listFields(selected?: string) {
    const formFields = await instance.getFormFields();
    picker.replaceChildren(
      ...formFields.map((field) => new Option(field.name, field.name)),
    );
    if (selected) picker.value = selected;
  }

  button.addEventListener("click", async () => {
    const currentName = picker.value;
    const newName = nameInput.value.trim();
    if (!currentName || !newName || newName === currentName) return;

    try {
      await renameFormField(instance, currentName, newName);
      nameInput.value = "";
      status.textContent = `Renamed to ${newName}`;
      await listFields(newName);
    } catch (error) {
      status.textContent = (error as Error).message;
    }
  });

  // Put the controls first so they stay in view when the toolbar is narrow.
  instance.setToolbarItems((items) => [
    { type: "custom", id: "rename-form-field", node: bar },
    ...items,
  ]);
  listFields();
});
