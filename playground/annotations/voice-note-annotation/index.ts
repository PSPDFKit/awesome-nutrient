import type { AnnotationsUnion } from "@nutrient-sdk/viewer";
import { baseOptions } from "../../shared/base-options";

// Play a voice note from a note annotation.
//
// The audio clip is saved as a data URL in the note's `customData`, so it stays
// with the annotation when you export the PDF. Select the note and a small
// player shows up next to it. Only viewers running this code play it: it's
// custom data, not a PDF sound annotation, so other PDF readers ignore it.
//
// In your app, fill `customData.audio` from a recording, for example a
// `MediaRecorder` blob read with `FileReader.readAsDataURL()`. Recorders don't
// use the same audio format in every browser, so test playback in the browsers
// you support. Long clips make the PDF bigger. This example makes a short beep
// so it runs without any files.

const selectedVoiceNoteIds = new Set<string>();

function isVoiceNote(annotation: AnnotationsUnion) {
  return (
    annotation instanceof window.NutrientViewer.Annotations.NoteAnnotation &&
    typeof annotation.customData?.audio === "string" &&
    // Only play clips stored in the note, not links a shared PDF points to.
    annotation.customData.audio.startsWith("data:audio/")
  );
}

function renderVoiceNote({ annotation }: { annotation: AnnotationsUnion }) {
  if (!isVoiceNote(annotation) || !selectedVoiceNoteIds.has(annotation.id)) {
    return null;
  }

  const player = document.createElement("div");
  // Line the player's bottom up with the note's bottom, so the note popup,
  // which usually opens just below the note on selection, doesn't cover it.
  player.style.cssText =
    "position:absolute;left:36px;bottom:0;width:260px;padding:8px;" +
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

// A 2 second, 660 Hz tone as a WAV data URL.
function createToneDataUrl() {
  const sampleRate = 8000;
  const samples = 2 * sampleRate;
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
