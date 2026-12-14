// The browser's own QR reader (Chrome, Edge, Android). No extra library is needed.
// Other browsers hide the camera button; the USB scanner and typed plates still work.
export function cameraSupported() {
  return typeof window !== "undefined" && "BarcodeDetector" in window && Boolean(navigator.mediaDevices?.getUserMedia);
}

// Camera errors in plain words for the guard.
export function cameraMessage(err) {
  if (!window.isSecureContext) return "The camera only works on a secure (https) page.";
  switch (err?.name) {
    case "NotAllowedError":
    case "SecurityError":
      return "Camera access was blocked. Allow the camera for this site in the browser settings, or type the plate instead.";
    case "NotFoundError":
    case "OverconstrainedError":
      return "No camera was found on this device. Use the scanner or type the plate.";
    case "NotReadableError":
    case "AbortError":
      return "The camera is busy in another app. Close that app and try again.";
    default:
      return "The camera could not start. Use the scanner or type the plate.";
  }
}
