import { baseOptions } from "../../shared/base-options";

// Remember annotation tool settings after a reload.
//
// When someone picks a color, thickness, opacity or font for a tool in the
// annotation toolbar, the viewer only keeps it until the page closes. This
// example saves each change in the browser's localStorage and passes the saved
// settings to the viewer the next time it loads, so the tools start the way the
// user left them.
//
// Only changes made while a tool is picked in the toolbar are saved. A tool
// your code switches on with `setViewState` doesn't report its changes.
// Settings are saved per browser, not per user. Signature tools are skipped.
// To store settings in your own backend instead, replace `readSaved` and
// `writeSaved`.

const STORAGE_KEY = "nutrient-tool-settings";
const SKIPPED_PRESETS = new Set(["ink-signature", "es-signature"]);
const { AnnotationPresets } = window.NutrientViewer;

type SavedSettings = Record<string, Record<string, unknown>>;

function readSaved(): SavedSettings {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    return saved && typeof saved === "object" && !Array.isArray(saved)
      ? saved
      : {};
  } catch {
    return {};
  }
}

function writeSaved(settings: SavedSettings) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Storage can be full or blocked. The viewer still works without it.
  }
}

// Start from the default tool settings and apply what was saved.
const annotationPresets = { ...window.NutrientViewer.defaultAnnotationPresets };
for (const [id, saved] of Object.entries(readSaved())) {
  if (!(id in annotationPresets) || SKIPPED_PRESETS.has(id)) continue;
  try {
    annotationPresets[id] = {
      ...annotationPresets[id],
      ...AnnotationPresets.fromSerializableObject(saved),
    };
  } catch {
    // Settings that can't be read are skipped, so the tool keeps its defaults.
  }
}

window.NutrientViewer.load({
  ...baseOptions,
  annotationPresets,
}).then((instance) => {
  // Fires when a setting is changed in the annotation toolbar.
  instance.addEventListener("annotationPresets.update", (event) => {
    if (SKIPPED_PRESETS.has(event.currentPreset)) return;
    const settings = readSaved();
    settings[event.currentPreset] = {
      ...settings[event.currentPreset],
      ...AnnotationPresets.toSerializableObject(event.newPresetProperties),
    };
    writeSaved(settings);
  });
});
