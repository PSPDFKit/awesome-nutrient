import type { AnnotationsUnion } from "@nutrient-sdk/viewer";
import { baseOptions } from "../../shared/base-options";

// Attach a voice note to a note annotation and play it in the viewer.
//
// The audio clip is stored as a data URL in the annotation's `customData`, so
// it travels with the annotation when you export or save it. A custom
// renderer shows an audio player next to the note while it's selected.
//
// In your app, set `customData.audio` from a recording, for example a
// `MediaRecorder` blob read with `FileReader.readAsDataURL()`. This example
// generates a short tone so it runs without any files.

const selectedVoiceNoteIds = new Set<string>();

function isVoiceNote(annotation: AnnotationsUnion) {
  return (
    annotation instanceof window.NutrientViewer.Annotations.NoteAnnotation &&
    typeof annotation.customData?.audio === "string"
  );
}

function renderVoiceNote({ annotation }: { annotation: AnnotationsUnion }) {
  if (!isVoiceNote(annotation) || !selectedVoiceNoteIds.has(annotation.id)) {
    return null;
  }

  const player = document.createElement("div");
  player.style.cssText =
    "position:absolute;left:36px;top:-8px;width:260px;padding:8px;" +
    "border-radius:8px;background:#1f2328;color:white;" +
    "font:600 12px system-ui,sans-serif;pointer-events:auto;";
  player.textContent = String(annotation.customData?.title ?? "Voice note");

  const audio = document.createElement("audio");
  audio.controls = true;
  audio.src = String(annotation.customData?.audio);
  audio.style.cssText = "display:block;width:100%;height:32px;margin-top:6px;";
  player.append(audio);

  // Keep clicks on the player from deselecting the note.
  for (const type of ["pointerdown", "mousedown", "click"]) {
    player.addEventListener(type, (event) => event.stopPropagation());
  }

  return { node: player, append: true, noZoom: true };
}

window.NutrientViewer.load({
  ...baseOptions,
  customRenderers: { Annotation: renderVoiceNote },
}).then(async (instance) => {
  instance.addEventListener("annotationSelection.change", (annotations) => {
    selectedVoiceNoteIds.clear();
    annotations?.forEach((annotation) => {
      if (isVoiceNote(annotation)) selectedVoiceNoteIds.add(annotation.id);
    });
    // Re-run the renderer so the player shows or hides.
    instance.setCustomRenderers({ Annotation: renderVoiceNote });
  });

  const [voiceNote] = (await instance.create(
    new window.NutrientViewer.Annotations.NoteAnnotation({
      pageIndex: 0,
      boundingBox: new window.NutrientViewer.Geometry.Rect({
        left: 160,
        top: 180,
        width: 32,
        height: 32,
      }),
      text: { format: "plain", value: "Voice note" },
      customData: { title: "Voice note", audio: createToneDataUrl() },
    }),
  )) as AnnotationsUnion[];
  instance.setSelectedAnnotations(
    window.NutrientViewer.Immutable.List([voiceNote.id]),
  );
});

// A 0.4 second, 660 Hz tone as a WAV data URL.
function createToneDataUrl() {
  const sampleRate = 8000;
  const samples = Math.floor(0.4 * sampleRate);
  const view = new DataView(new ArrayBuffer(44 + samples * 2));
  const writeText = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i++) {
      view.setUint8(offset + i, text.charCodeAt(i));
    }
  };

  writeText(0, "RIFF");
  view.setUint32(4, 36 + samples * 2, true);
  writeText(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeText(36, "data");
  view.setUint32(40, samples * 2, true);
  for (let i = 0; i < samples; i++) {
    const fade = Math.min(1, i / 200, (samples - i) / 200);
    const value = Math.sin((2 * Math.PI * 660 * i) / sampleRate) * fade;
    view.setInt16(44 + i * 2, Math.round(value * 0.4 * 32767), true);
  }

  let binary = "";
  for (const byte of new Uint8Array(view.buffer)) {
    binary += String.fromCharCode(byte);
  }
  return `data:audio/wav;base64,${btoa(binary)}`;
}
