import { useEffect, useRef, useState } from "react";

// Reads a QR code with the device camera, using the browser's built-in BarcodeDetector
// (Chrome / Edge / Android; no extra library). Browsers without it hide the camera button,
// and the guard uses a USB scanner or types the plate instead.
// The camera only works on https:// or http://localhost (browser rule).
export default function QrCamera({ onResult, onClose }) {
  const videoRef = useRef(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let stream = null;
    let timer = null;
    let stopped = false;

    async function start() {
      try {
        const detector = new window.BarcodeDetector({ formats: ["qr_code"] });
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
        if (stopped) return;
        const video = videoRef.current;
        video.srcObject = stream;
        await video.play();

        const tick = async () => {
          if (stopped) return;
          try {
            const codes = await detector.detect(video);
            if (codes.length > 0 && codes[0].rawValue) {
              stopped = true;
              onResult(codes[0].rawValue);
              return;
            }
          } catch {
            // a frame that can't be read yet; try the next one
          }
          timer = setTimeout(tick, 250);
        };
        tick();
      } catch (err) {
        setError(
          err?.name === "NotAllowedError"
            ? "Camera permission was denied. Allow the camera in the browser, or type the plate number."
            : "The camera couldn’t start. Use a USB scanner or type the plate number.",
        );
      }
    }
    start();

    return () => {
      stopped = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [onResult]);

  return (
    <div className="gp-camera">
      {error ? (
        <p className="gp-alert gp-alert-error" role="alert">{error}</p>
      ) : (
        <video ref={videoRef} className="gp-video" muted playsInline aria-label="Camera view: point it at the sticker QR code" />
      )}
      <button type="button" className="gp-btn gp-btn-ghost" onClick={onClose}>
        Close Camera
      </button>
    </div>
  );
}
