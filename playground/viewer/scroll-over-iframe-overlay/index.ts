import { baseOptions } from "../../shared/base-options";

// Scroll the PDF over an embedded web page.
//
// An iframe placed on a page with a custom overlay item takes the mouse wheel
// while the pointer is over it, so the PDF stops scrolling there. A see-through
// layer on top of the iframe passes the wheel back to the viewer. Click the
// iframe to use it, and the layer comes back when the pointer leaves. It needs
// no code inside the iframe.

const PAGE_INDEX = 0;

window.NutrientViewer.load({
  ...baseOptions,
  // Page-by-page mode makes it easy to see: the wheel turns the page. It
  // works the same in continuous scrolling.
  initialViewState: new window.NutrientViewer.ViewState({
    scrollMode: window.NutrientViewer.ScrollMode.PER_SPREAD,
  }),
}).then((instance) => {
  const pageInfo = instance.pageInfoForIndex(PAGE_INDEX);
  if (!pageInfo) return;

  const wrapper = document.createElement("div");
  wrapper.style.position = "relative";
  wrapper.style.width = `${pageInfo.width - 80}px`;
  wrapper.style.height = "400px";

  // Stand-in for your embedded page. Replace `srcdoc` with `src`.
  const iframe = document.createElement("iframe");
  iframe.srcdoc = `<body style="margin:0;font:16px sans-serif;background:#eef">
    ${Array.from({ length: 40 }, (_, i) => `<p style="margin:16px">Embedded line ${i + 1}</p>`).join("")}
  </body>`;
  iframe.style.width = "100%";
  iframe.style.height = "100%";
  iframe.style.border = "none";
  iframe.style.display = "block";

  const shield = document.createElement("div");
  shield.title = "Click to use the embedded page";
  shield.style.position = "absolute";
  shield.style.inset = "0";
  shield.style.cursor = "pointer";

  shield.addEventListener("click", () => {
    shield.style.display = "none";
    iframe.focus();
  });
  wrapper.addEventListener("pointerleave", () => {
    shield.style.display = "block";
  });

  wrapper.append(iframe, shield);

  instance.setCustomOverlayItem(
    new window.NutrientViewer.CustomOverlayItem({
      id: "embedded-page",
      node: wrapper,
      pageIndex: PAGE_INDEX,
      position: new window.NutrientViewer.Geometry.Point({ x: 40, y: 120 }),
    }),
  );
});
