import type { ToolbarItem } from "@nutrient-sdk/viewer";
import { baseOptions } from "../../shared/base-options";

// Undo and redo for form filling.
//
// The built-in History API (`enableHistory`, `instance.history`) tracks
// annotation changes only. Typing into a form field or ticking a checkbox
// doesn't create an undo step, so this example keeps its own stack of form
// field values and adds Undo Form and Redo Form buttons to the toolbar.

type FormFieldValues = Record<string, null | string | Array<string>>;

window.NutrientViewer.load({
  ...baseOptions,
}).then((instance) => {
  const undoStack: FormFieldValues[] = [];
  const redoStack: FormFieldValues[] = [];
  let current: FormFieldValues = instance.getFormFieldValues();
  let restoring = false;

  // Each change the viewer reports becomes one undo step: a text field
  // commits when it loses focus, a checkbox or radio button when it's clicked.
  instance.addEventListener("formFieldValues.update", (formFields) => {
    if (restoring) return;

    const next = { ...current };
    for (const formField of formFields) {
      next[formField.name] = instance.getFormFieldValues()[formField.name];
    }
    if (JSON.stringify(next) === JSON.stringify(current)) return;

    undoStack.push(current);
    redoStack.length = 0;
    current = next;
    updateToolbar();
  });

  async function restore(values: FormFieldValues) {
    // Only send the fields that differ, so untouched fields aren't rewritten.
    const changed: FormFieldValues = {};
    for (const name of Object.keys(values)) {
      if (JSON.stringify(values[name]) !== JSON.stringify(current[name])) {
        changed[name] = values[name];
      }
    }

    restoring = true;
    try {
      await instance.setFormFieldValues(changed);
    } finally {
      restoring = false;
    }
    current = values;
    updateToolbar();
  }

  function undo() {
    const previous = undoStack.pop();
    if (!previous) return;
    redoStack.push(current);
    restore(previous);
  }

  function redo() {
    const next = redoStack.pop();
    if (!next) return;
    undoStack.push(current);
    restore(next);
  }

  function updateToolbar() {
    const items: ToolbarItem[] = instance.toolbarItems.filter(
      (item) => item.id !== "undo-form" && item.id !== "redo-form",
    );

    items.push(
      {
        type: "custom",
        id: "undo-form",
        title: "Undo Form",
        disabled: undoStack.length === 0,
        onPress: undo,
      },
      {
        type: "custom",
        id: "redo-form",
        title: "Redo Form",
        disabled: redoStack.length === 0,
        onPress: redo,
      },
    );

    instance.setToolbarItems(items);
  }

  updateToolbar();
});
