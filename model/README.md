# Card detection model

Drop the exported model here as **`cards.onnx`** — i.e. `model/cards.onnx`.

It is **not** committed by default (you generate it once). See the main
[README → Camera model setup](../README.md#camera-model-setup) for the ~10-minute,
no-install (Google Colab) steps to produce it.

The app loads it from `./model/cards.onnx` via `detector.js`. Until it's present,
the camera button shows "model not installed" and you use manual tap entry
(which is instant and 100% correct anyway).

Defaults in `detector.js` assume a **640-input, 52-class YOLOv8** model. If yours
differs, adjust `INPUT` and/or `LABELS` there to match the model's metadata.
