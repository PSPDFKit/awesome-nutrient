import type { Instance, Rect } from "@nutrient-sdk/viewer";
import { baseOptions } from "../../shared/base-options";

// Outline the character under the mouse.
//
// A regular expression search for "." on one page returns one result per
// character, each with its rectangle on the page. This example outlines the
// character under the mouse. The same list can drive your own text selection
// or a read-along highlight.

type PageCharacter = { char: string; rect: Rect };

async function pageCharacters(
  instance: Instance,
  pageIndex: number,
): Promise<PageCharacter[]> {
  // A one-character search works in standalone mode. With Document Engine,
  // searches need 3 characters unless you lower the limit on the server.
  const results = await instance.search(".", {
    searchType: window.NutrientViewer.SearchType.REGEX,
    startPageIndex: pageIndex,
    endPageIndex: pageIndex,
  });
  return results
    .map((result) => {
      const start = result.locationInPreview ?? 0;
      return {
        char: result.previewText.slice(
          start,
          start + (result.lengthInPreview ?? 0),
        ),
        rect: result.rectsOnPage.first() as Rect,
      };
    })
    .filter((character) => character.char.trim() !== "")
    .toArray();
}

window.NutrientViewer.load({
  ...baseOptions,
}).then((instance) => {
  // Search once per page and keep the result.
  const cache = new Map<number, Promise<PageCharacter[]>>();
  const charactersOn = (pageIndex: number) => {
    if (!cache.has(pageIndex)) {
      cache.set(pageIndex, pageCharacters(instance, pageIndex));
    }
    return cache.get(pageIndex) as Promise<PageCharacter[]>;
  };

  const outline = document.createElement("div");
  outline.style.cssText =
    "position:fixed;pointer-events:none;outline:2px solid #4537de;" +
    "background:rgba(69,55,222,.15);display:none;z-index:1000;";
  const label = document.createElement("div");
  label.style.cssText =
    "position:absolute;top:100%;left:0;margin-top:2px;padding:1px 4px;" +
    "background:#4537de;color:white;font:12px monospace;white-space:pre;";
  outline.append(label);
  document.body.append(outline);

  // Goes up on every move and every hide, so a slow search can tell that its
  // result is out of date.
  let moves = 0;
  const hideOutline = () => {
    moves++;
    outline.style.display = "none";
  };

  // The outline doesn't follow the page, so hide it while scrolling. Hide it
  // when the mouse leaves the viewer too.
  instance.contentDocument.addEventListener("scroll", hideOutline, true);
  instance.contentDocument.addEventListener("pointerout", hideOutline);

  instance.contentDocument.addEventListener("pointermove", async (event) => {
    // Find the page under the mouse. More than one page can be on screen.
    const page = event
      .composedPath()
      .find(
        (target) =>
          target instanceof HTMLElement &&
          target.matches(".PSPDFKit-Page[data-page-index]"),
      ) as HTMLElement | undefined;
    if (!page) {
      hideOutline();
      return;
    }

    const move = ++moves;
    const { clientX, clientY } = event as PointerEvent;
    const pageIndex = Number(page.dataset.pageIndex);
    const point = instance.transformClientToPageSpace(
      new window.NutrientViewer.Geometry.Point({ x: clientX, y: clientY }),
      pageIndex,
    );

    const characters = await charactersOn(pageIndex);
    // The first search on a page can take a while. Stop if the mouse has moved.
    if (move !== moves) return;

    const hit = characters.find(
      ({ rect }) =>
        point.x >= rect.left &&
        point.x <= rect.left + rect.width &&
        point.y >= rect.top &&
        point.y <= rect.top + rect.height,
    );
    if (!hit) {
      hideOutline();
      return;
    }

    const onScreen = instance.transformPageToClientSpace(hit.rect, pageIndex);
    outline.style.display = "block";
    outline.style.left = `${onScreen.left}px`;
    outline.style.top = `${onScreen.top}px`;
    outline.style.width = `${onScreen.width}px`;
    outline.style.height = `${onScreen.height}px`;
    label.textContent = hit.char;
  });

  charactersOn(0).then((characters) => {
    console.log(`Page 1 has ${characters.length} characters.`, characters);
  });
});
