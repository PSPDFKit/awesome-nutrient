import type { AnnotationsUnion, Instance } from "@nutrient-sdk/viewer";
import { baseOptions } from "../../shared/base-options";

// Keep annotation groups after saving.
//
// Groups made with `instance.groupAnnotations()` aren't saved in the PDF, so
// they're gone after you export it and open it again. Before export, this
// example writes each annotation's group key into its `customData`. After
// loading, it groups the annotations again.
//
// `groupAnnotations()` makes a new group key every time, so after each reload
// the stored keys no longer match. The next save then rewrites `customData` on
// every grouped annotation, even if nothing changed. With a server, that save
// would send all of them again.
//
// Click Save and Reload to export the PDF and open the copy. The two
// rectangles still move together.

// Call before you save or export. This only works when your app decides when to
// save, like the export here. With auto-save to a server (for example, Document
// Engine), there's no event when a group changes, so there's no good moment to
// call this, and group changes since the last call aren't stored.
async function storeGroupKeys(instance: Instance) {
  const groupKeyById = new Map<string, string>();
  instance.getAnnotationsGroups()?.forEach((group) => {
    for (const id of group.annotationsIds) {
      groupKeyById.set(id, group.groupKey);
    }
  });

  const updates: AnnotationsUnion[] = [];
  for (let pageIndex = 0; pageIndex < instance.totalPageCount; pageIndex++) {
    const annotations = await instance.getAnnotations(pageIndex);
    annotations.forEach((annotation) => {
      const wanted = groupKeyById.get(annotation.id) ?? null;
      const { groupKey, ...rest } = annotation.customData ?? {};
      if ((groupKey ?? null) === wanted) return;
      updates.push(
        annotation.set(
          "customData",
          wanted ? { ...rest, groupKey: wanted } : rest,
        ),
      );
    });
  }
  if (updates.length > 0) await instance.update(updates);
}

// Call after the document loads.
async function restoreGroups(instance: Instance) {
  for (let pageIndex = 0; pageIndex < instance.totalPageCount; pageIndex++) {
    const groups = new Map<string, string[]>();
    const annotations = await instance.getAnnotations(pageIndex);
    annotations.forEach((annotation) => {
      const groupKey = annotation.customData?.groupKey;
      if (typeof groupKey !== "string") return;
      groups.set(groupKey, [...(groups.get(groupKey) ?? []), annotation.id]);
    });
    groups.forEach((ids) => {
      if (ids.length > 1) {
        instance.groupAnnotations(window.NutrientViewer.Immutable.List(ids));
      }
    });
  }
}

async function loadDocument(source: string | ArrayBuffer) {
  const instance = await window.NutrientViewer.load({
    ...baseOptions,
    document: source,
  });
  await restoreGroups(instance);

  // First load: add two rectangles and group them.
  if (!instance.getAnnotationsGroups()?.size) {
    const rectangle = (left: number) =>
      new window.NutrientViewer.Annotations.RectangleAnnotation({
        pageIndex: 0,
        boundingBox: new window.NutrientViewer.Geometry.Rect({
          left,
          top: 300,
          width: 100,
          height: 70,
        }),
        strokeColor: window.NutrientViewer.Color.RED,
        fillColor: window.NutrientViewer.Color.WHITE,
        strokeWidth: 3,
      });
    const created = (await instance.create([
      rectangle(100),
      rectangle(240),
    ])) as AnnotationsUnion[];
    instance.groupAnnotations(
      window.NutrientViewer.Immutable.List(created.map(({ id }) => id)),
    );
  }

  let saving = false;
  instance.setToolbarItems((items) => [
    ...items,
    {
      type: "custom",
      id: "save-and-reload",
      title: "Save and Reload",
      onPress: async () => {
        // Ignore a second click while the first one is still saving.
        if (saving) return;
        saving = true;
        try {
          await storeGroupKeys(instance);
          const pdf = await instance.exportPDF();
          window.NutrientViewer.unload(instance);
          await loadDocument(pdf);
        } catch (error) {
          console.error(error);
          saving = false;
        }
      },
    },
  ]);
}

loadDocument(baseOptions.document);
