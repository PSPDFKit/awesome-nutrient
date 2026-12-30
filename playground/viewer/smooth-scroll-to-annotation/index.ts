import type { Rect } from "@nutrient-sdk/viewer";
import { baseOptions } from "../../shared/base-options";

// Scroll smoothly to an annotation.
//
// `jumpToRect()` lands on the spot in one step, so people can lose track of
// where they are in the document. This example glides there instead. Click
// "Next annotation" in the toolbar to try it.
//
// `scrollSmoothlyTo()` takes a page index and a rectangle, so it works for
// search results too. It glides in the default scroll mode. If your viewer shows
// one page at a time (`PER_SPREAD`), it still jumps. Zooming in the middle of a
// scroll can stop it early.
//
// The class name below belongs to the viewer and can change in a later version,
// so check this again when you upgrade.

let goToNext = () => {};

window.NutrientViewer.load({
  ...baseOptions,
  toolbarItems: [
    {
      type: "custom",
      id: "next-annotation",
      title: "Next annotation",
      onPress: () => goToNext(),
    },
    ...window.NutrientViewer.defaultToolbarItems,
  ],
}).then(async (instance) => {
  let stopSmoothScroll: (() => void) | null = null;

  const scrollSmoothlyTo = (pageIndex: number, rect: Rect) => {
    stopSmoothScroll?.();

    const scroller =
      instance.contentDocument.querySelector<HTMLElement>(".PSPDFKit-Scroll");
    const wantsLessMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    if (scroller && !wantsLessMotion) {
      // Only switch it on for this one scroll. Left on, it stops
      // `jumpAndZoomToRect()` from reaching its target.
      scroller.style.scrollBehavior = "smooth";
      const stop = () => {
        clearTimeout(timer);
        scroller.removeEventListener("scrollend", stop);
        scroller.removeEventListener("wheel", stop);
        scroller.style.scrollBehavior = "";
        stopSmoothScroll = null;
      };
      // In case the browser doesn't fire `scrollend`.
      const timer = setTimeout(stop, 2000);
      scroller.addEventListener("scrollend", stop);
      scroller.addEventListener("wheel", stop, { passive: true });
      stopSmoothScroll = stop;
    }

    instance.jumpToRect(pageIndex, rect);
  };

  // Add a rectangle to the first, middle and last page to try it on.
  const lastPage = instance.totalPageCount - 1;
  const pages = [...new Set([0, Math.floor(lastPage / 2), lastPage])];
  const spots = pages.map((pageIndex) => ({
    pageIndex,
    boundingBox: new window.NutrientViewer.Geometry.Rect({
      left: 100,
      top: 300,
      width: 150,
      height: 100,
    }),
  }));
  await instance.create(
    spots.map(
      (spot) =>
        new window.NutrientViewer.Annotations.RectangleAnnotation({
          ...spot,
          strokeColor: window.NutrientViewer.Color.RED,
          strokeWidth: 4,
        }),
    ),
  );

  let current = 0;
  goToNext = () => {
    current = (current + 1) % spots.length;
    const { pageIndex, boundingBox } = spots[current];
    scrollSmoothlyTo(pageIndex, boundingBox);
  };
});
