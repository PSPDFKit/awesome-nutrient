import type { Annotation, FormField, Instance } from "@nutrient-sdk/viewer";
import { baseOptions } from "../../shared/base-options";

// Rename a form field that's already in the document.
//
// A form field and its widget annotations are linked by name: the field's
// `name` and each widget's `formFieldName`. Renaming means updating the field
// and every one of its widgets in the same `instance.update()` call. Radio
// button groups have one widget per button, so all of them are updated.
// The field keeps its value.

async function renameFormField(
  instance: Instance,
  currentName: string,
  newName: string,
) {
  const formFields = await instance.getFormFields();
  const formField = formFields.find((field) => field.name === currentName);
  if (!formField) {
    throw new Error(`There's no form field named "${currentName}".`);
  }
  if (formFields.some((field) => field.name === newName)) {
    throw new Error(`A form field named "${newName}" already exists.`);
  }

  // Widgets can sit on any page, so look through all of them.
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
  instance.setToolbarItems((items) => [
    ...items,
    {
      type: "custom",
      id: "rename-form-field",
      title: "Rename Field",
      onPress: async () => {
        const currentName = window.prompt("Form field to rename:");
        if (!currentName) return;
        const newName = window.prompt(`New name for "${currentName}":`);
        if (!newName) return;

        try {
          await renameFormField(instance, currentName, newName);
          console.log(`Renamed "${currentName}" to "${newName}".`);
        } catch (error) {
          window.alert((error as Error).message);
        }
      },
    },
  ]);

  // List the field names so there's something to rename.
  instance.getFormFields().then((formFields) => {
    console.log(
      "Form fields:",
      formFields.map((field) => field.name).toArray(),
    );
  });
});
