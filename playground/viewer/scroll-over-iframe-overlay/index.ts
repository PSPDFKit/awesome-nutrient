import { baseOptions } from "../../shared/base-options";

// Keep the viewer scrolling when the pointer is over an iframe on the page.
//
// An iframe in a custom overlay item gets the wheel events while the pointer is
// over it, so the viewer never sees them. In per-spread scroll mode the page
// doesn't turn. In continuous mode a scrollable iframe scrolls itself instead
// of the document.
//
// A transparent shield covers the iframe. Wheel events over the shield reach
// the viewer as usual. Clicking the shield hides it so the iframe can be used,
// and the shield comes back when the pointer leaves the iframe. This works for
// any iframe, including one from another origin, and needs no code inside it.

const PAGE_INDEX = 0;

window.NutrientViewer.load({
  ...baseOptions,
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
