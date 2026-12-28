import { baseOptions } from "../../shared/base-options";

// Let people tick only one checkbox in a group.
//
// Checkboxes work on their own, so people can tick as many as they like. This
// example makes a few of them behave like one question: tick one and the others
// in the group clear. Clicking the ticked one still clears it.
//
// If you make the form yourself, use radio buttons. This is for PDFs that
// already have checkboxes.
//
// Put your own field names in `group`. Here it's the first three on page 2.

const group = ["Check Box 10", "Check Box 2", "Check Box 3"];

window.NutrientViewer.load({
  ...baseOptions,
  initialViewState: new window.NutrientViewer.ViewState({
    currentPageIndex: 1,
  }),
}).then((instance) => {
  // A checkbox's value is a list. It's empty or ["Off"] when it's not ticked.
  const isTicked = (name: string) => {
    const [value = "Off"] = instance.getFormFieldValues()[name] ?? [];
    return value !== "Off";
  };

  // Boxes that are being cleared right now. If your code ticks two at once, this
  // stops them from clearing each other.
  const clearing = new Set<string>();

  instance.addEventListener("formFieldValues.update", async (changedFields) => {
    const ticked = changedFields.find(
      ({ name }) =>
        group.includes(name) && !clearing.has(name) && isTicked(name),
    );
    if (!ticked) return;

    const others = group.filter(
      (name) => name !== ticked.name && isTicked(name),
    );
    if (others.length === 0) return;

    for (const name of others) clearing.add(name);
    try {
      await instance.setFormFieldValues(
        Object.fromEntries(others.map((name) => [name, []])),
      );
    } finally {
      for (const name of others) clearing.delete(name);
    }
  });
});
