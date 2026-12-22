import type { OutlineElement } from "@nutrient-sdk/viewer";
import { baseOptions } from "../../shared/base-options";

// Show where you are in the document outline.
//
// The outline sidebar lists a document's sections, but it doesn't mark the one
// you're reading. This example highlights the outline entry for the current
// page and moves the highlight as you scroll, so readers know where they are
// in a long document. The outline still expands, collapses and jumps to
// sections as usual.
//
// If the current page's entry is inside a collapsed section, the nearest
// visible entry before it is highlighted until you expand the section.
// Entries that don't go to a page are never highlighted. Change
// `setHighlight` to match your app's style.

// Outline entries on screen, by the element the sidebar drew for each one.
const entries = new Map<HTMLElement, OutlineElement>();
let currentPage = 0;
let updateQueued = false;

const setHighlight = (
  node: HTMLElement,
  entry: OutlineElement,
  on: boolean,
) => {
  // Keep entries the PDF marks as bold in bold.
  node.style.fontWeight = on || entry.isBold ? "bold" : "";
  node.style.backgroundColor = on ? "rgba(255, 196, 0, 0.35)" : "";
  node.style.borderRadius = on ? "4px" : "";
};

// The page an entry jumps to, or null if it doesn't jump to a page.
const pageOf = (entry: OutlineElement) =>
  entry.action instanceof window.NutrientViewer.Actions.GoToAction
    ? entry.action.pageIndex
    : null;

// Highlight the entry with the highest page that's not after the current one.
// When entries share a page, the one lower in the outline wins.
const updateHighlight = () => {
  updateQueued = false;
  let current: HTMLElement | null = null;
  let bestPage = -1;
  for (const [node, entry] of entries) {
    if (!node.isConnected) {
      entries.delete(node);
      continue;
    }
    const page = pageOf(entry);
    if (page === null || page > currentPage || page < bestPage) continue;
    const isLater =
      current === null ||
      page > bestPage ||
      Boolean(
        current.compareDocumentPosition(node) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      );
    if (isLater) {
      bestPage = page;
      current = node;
    }
  }
  for (const [node, entry] of entries) {
    setHighlight(node, entry, node === current);
  }
};

// The sidebar draws entries one by one, so update once after a batch.
const queueUpdate = () => {
  if (updateQueued) return;
  updateQueued = true;
  queueMicrotask(updateHighlight);
};

window.NutrientViewer.load({
  ...baseOptions,
  customUI: {
    [window.NutrientViewer.UIElement.Sidebar]: {
      [window.NutrientViewer.SidebarMode.DOCUMENT_OUTLINE]: ({
        containerNode,
      }) => ({
        node: containerNode,
        onRenderItem: ({ itemContainerNode, item }) => {
          entries.set(itemContainerNode as HTMLElement, item as OutlineElement);
          queueUpdate();
        },
      }),
    },
  },
}).then((instance) => {
  currentPage = instance.viewState.currentPageIndex;
  queueUpdate();
  instance.addEventListener("viewState.currentPageIndex.change", (page) => {
    currentPage = page;
    queueUpdate();
  });
  // Open the outline once the document has loaded.
  instance.setViewState((viewState) =>
    viewState.set(
      "sidebarMode",
      window.NutrientViewer.SidebarMode.DOCUMENT_OUTLINE,
    ),
  );
});
