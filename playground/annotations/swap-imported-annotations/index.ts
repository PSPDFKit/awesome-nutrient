import { baseOptions } from "../../shared/base-options";

// Swap one set of imported annotations for another.
//
// Importing a second XFDF file adds its annotations to the ones from the first.
// This example marks every annotation it imports and deletes the previous set
// once the next one is in, so only one set stays. Annotations people drew
// themselves stay on the page. If nothing can be imported from a file, the
// current set stays.
//
// Changes someone made to an imported annotation go away with it, so export
// first if you need them. Every swap also saves unsaved changes and reloads the
// document. People can't undo what they did before it, and in 1.28.0 it turns off
// the tool in use.
//
// Importing XFDF into an open document needs document editing in your license.
// This example is made for viewers without Document Engine.

const xfdf = (annotations: string) =>
  `<?xml version="1.0" encoding="UTF-8"?>
<xfdf xmlns="http://ns.adobe.com/xfdf/" xml:space="preserve"><annots>${annotations}</annots></xfdf>`;

// Use your own XFDF files here. Each one should only have that reviewer's
// annotations, because any that are already in the PDF would show twice.
const sets: Record<string, string> = {
  "Anna's review": xfdf(
    `<square page="0" rect="60,560,260,660" color="#D93025" width="4" name="1"/>
     <circle page="0" rect="300,560,420,660" color="#D93025" width="4" name="2"/>`,
  ),
  "Ben's review": xfdf(
    `<square page="0" rect="120,480,360,580" color="#1A73E8" width="4" name="1"/>`,
  ),
};

// The mark goes in front of the annotation's `name`, which an import keeps. It's
// also in the name when you export these annotations.
const MARK = "imported-";

const markAnnotations = (file: string, mark: string) => {
  const parsed = new DOMParser().parseFromString(file, "application/xml");
  if (parsed.querySelector("parsererror")) throw new Error("Invalid XFDF file");
  // XFDF can also have form values. Leave them out, so a swap can't change the
  // form.
  parsed.querySelector("fields")?.remove();
  const annotations = parsed.querySelectorAll("annots > *");
  for (const [index, annotation] of annotations.entries()) {
    const name = annotation.getAttribute("name") ?? `unnamed-${index}`;
    annotation.setAttribute("name", mark + name);
  }
  return new XMLSerializer().serializeToString(parsed);
};

const buttons = Object.keys(sets).map((title) => {
  const button = document.createElement("button");
  button.textContent = title;
  button.style.cssText =
    "margin: 0 4px; padding: 4px 8px; font-size: 13px; white-space: nowrap; cursor: pointer;";
  return button;
});

window.NutrientViewer.load({
  ...baseOptions,
  toolbarItems: [
    // First in the toolbar, so they stay visible in narrow viewers.
    ...buttons.map((node, index) => ({
      type: "custom" as const,
      id: `annotation-set-${index}`,
      node,
    })),
    ...window.NutrientViewer.defaultToolbarItems,
  ],
}).then((instance) => {
  const showSet = async (file: string) => {
    // The time tells this set from earlier ones, also after you save and reopen
    // the document.
    const mark = `${MARK}${Date.now()}-`;
    await instance.applyOperations([
      { type: "applyXfdf", xfdf: markAnnotations(file, mark) },
    ]);

    const pages = await Promise.all(
      Array.from({ length: instance.totalPageCount }, (_, pageIndex) =>
        instance.getAnnotations(pageIndex),
      ),
    );
    const imported = pages
      .flatMap((annotations) => annotations.toArray())
      .filter(({ name }) => name?.startsWith(MARK));
    const previous = imported.filter(({ name }) => !name?.startsWith(mark));
    // Annotations the viewer can't import are skipped without an error.
    if (previous.length === imported.length) {
      throw new Error("Nothing was imported from this XFDF file");
    }
    if (!previous.length) return;
    await instance.delete(previous.map(({ id }) => id));
    // If your viewer has undo turned on, it could bring the previous set back.
    instance.history.clear();
  };

  for (const button of buttons) {
    button.addEventListener("click", async () => {
      // One swap at a time, so quick clicks can't mix two sets.
      for (const item of buttons) item.disabled = true;
      try {
        await showSet(sets[button.textContent ?? ""]);
      } catch (error) {
        // Show your own message here.
        console.error(error);
      } finally {
        for (const item of buttons) item.disabled = false;
      }
    });
  }
});
