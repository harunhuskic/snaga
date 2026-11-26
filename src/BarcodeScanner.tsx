import { useEffect, useRef, useState } from "react";
import {
  BrowserMultiFormatReader,
  type IScannerControls,
} from "@zxing/browser";
import { tr, type Lang } from "./domain";

export function stopScanner(
  stream: Pick<MediaStream, "getTracks"> | null,
  controls: Pick<IScannerControls, "stop"> | null,
) {
  try {
    controls?.stop();
  } finally {
    stream?.getTracks().forEach((track) => track.stop());
  }
}
export default function BarcodeScanner({
  lang,
  onDecode,
  onClose,
}: {
  lang: Lang;
  onDecode: (code: string) => void;
  onClose: () => void;
}) {
  const t = (en: string, bs: string) => tr(lang, en, bs);
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const controls = useRef<IScannerControls | null>(null);
  const generation = useRef(0);
  const starting = useRef(false);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");
  function stop() {
    generation.current++;
    stopScanner(stream.current, controls.current);
    stream.current = null;
    controls.current = null;
    if (video.current) video.current.srcObject = null;
    starting.current = false;
  }
  useEffect(
    () => () => {
      stop();
    },
    [],
  );
  async function start() {
    if (starting.current) return;
    starting.current = true;
    setError("");
    setRunning(true);
    const attempt = ++generation.current;
    try {
      if (!navigator.mediaDevices?.getUserMedia)
        throw new Error(
          t(
            "Camera needs HTTPS and browser camera support. Enter the barcode manually.",
            "Kamera zahtijeva HTTPS i podršku preglednika. Unesite barkod ručno.",
          ),
        );
      const media = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false,
      });
      if (attempt !== generation.current) {
        stopScanner(media, null);
        return;
      }
      stream.current = media;
      const reader = new BrowserMultiFormatReader();
      const active = await reader.decodeFromStream(
        media,
        video.current!,
        (result, failure, scannerControls) => {
          if (attempt !== generation.current) return;
          if (result && /^\d{8,14}$/.test(result.getText())) {
            controls.current = scannerControls;
            const code = result.getText();
            stop();
            setRunning(false);
            onDecode(code);
          } else if (
            failure &&
            ![
              "NotFoundException",
              "ChecksumException",
              "FormatException",
            ].includes(failure.name)
          ) {
            controls.current = scannerControls;
            stop();
            setRunning(false);
            setError(
              t(
                "Camera decoding failed. Retry or enter the barcode manually.",
                "Čitanje kamerom nije uspjelo. Pokušajte ponovo ili unesite barkod ručno.",
              ),
            );
          }
        },
      );
      if (attempt !== generation.current) {
        stopScanner(media, active);
        return;
      }
      controls.current = active;
    } catch (cause) {
      if (attempt !== generation.current) return;
      stop();
      setRunning(false);
      setError(
        cause instanceof Error && cause.name === "NotAllowedError"
          ? t(
              "Camera permission denied. Allow it in browser settings or enter manually.",
              "Pristup kameri je odbijen. Dozvolite ga u postavkama preglednika ili unesite ručno.",
            )
          : t(
              "Could not start the camera. Close other camera apps, retry, or enter manually.",
              "Kamera se nije pokrenula. Zatvorite druge aplikacije kamere, pokušajte ponovo ili unesite ručno.",
            ),
      );
    }
  }
  return (
    <section
      className="panel stack"
      aria-label={t("Camera barcode scanner", "Čitač barkoda kamerom")}
    >
      <p>
        {t(
          "Point the rear camera at a product barcode. Camera access starts only when you press Start. Decoding is local; a successful scan sends only the barcode number to Open Food Facts for lookup. You can always type the number instead.",
          "Usmjerite zadnju kameru prema barkodu proizvoda. Kamera se uključuje tek pritiskom na Pokreni. Čitanje se obavlja lokalno; uspješno očitan broj barkoda šalje se na Open Food Facts radi pretrage. Broj uvijek možete unijeti ručno.",
        )}
      </p>
      <video
        ref={video}
        autoPlay
        playsInline
        muted
        style={{ width: "100%", maxHeight: 320, objectFit: "contain" }}
        aria-label={t("Camera preview", "Pregled kamere")}
      />
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <div className="row">
        <button
          type="button"
          className="btn primary"
          disabled={running}
          onClick={() => void start()}
        >
          {t("Start camera", "Pokreni kameru")}
        </button>
        <button
          type="button"
          className="btn secondary"
          onClick={() => {
            stop();
            setRunning(false);
            onClose();
          }}
        >
          {t("Close camera", "Zatvori kameru")}
        </button>
      </div>
    </section>
  );
}
