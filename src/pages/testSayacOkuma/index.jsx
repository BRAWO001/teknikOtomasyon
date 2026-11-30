
"use client";

import { useEffect, useRef, useState } from "react";
import { Html5Qrcode } from "html5-qrcode";

export default function Home() {
  const [result, setResult] = useState("");
  const [input, setInput] = useState("");
  const [status, setStatus] = useState("Kamera başlatılıyor...");
  const scannerRef = useRef(null);
  const lastScanRef = useRef("");

  useEffect(() => {
    let cancelled = false;
    const scanner = new Html5Qrcode("reader");
    scannerRef.current = scanner;

    const start = async () => {
      try {
        await scanner.start(
          { facingMode: "user" },
          {
            fps: 10,
            qrbox: { width: 250, height: 250 },
          },
          (decodedText) => {
            if (cancelled) return;
            if (lastScanRef.current === decodedText) return;

            lastScanRef.current = decodedText;

            // QR kod okundu
            setInput(decodedText);
            setResult(decodedText);
            setStatus("QR kod başarıyla okundu!");

            console.log("Otomatik Enter:", decodedText);
          },
          () => {}
        );

        if (!cancelled) {
          setStatus("Kamera açık. QR kodu gösterin.");
        }
      } catch (error) {
        if (!cancelled) {
          setStatus("Kamera açılamadı: " + error.message);
        }
      }
    };

    start();

    return () => {
      cancelled = true;
      scanner
        .stop()
        .catch(() => {})
        .finally(() => scanner.clear().catch(() => {}));
    };
  }, []);

  const handleEnter = (value) => {
    setResult(value);
    setStatus("Enter işlemi gerçekleşti!");
  };

  return (
    <main
      style={{
        maxWidth: 600,
        margin: "40px auto",
        padding: 20,
        fontFamily: "Arial",
        textAlign: "center",
      }}
    >
      <h1>QR / Barkod Okuyucu</h1>

      <p>{status}</p>

      <div id="reader" style={{ width: "100%" }} />

      <h3>Okunan Kod</h3>

      <input
        type="text"
        value={input}
        onChange={(e) => setInput(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            handleEnter(input);
          }
        }}
        placeholder="QR kod okutun veya yazın"
        style={{
          width: "100%",
          padding: 12,
          fontSize: 18,
          boxSizing: "border-box",
        }}
      />

      <div
        style={{
          marginTop: 20,
          padding: 20,
          background: "#e8f5e9",
          borderRadius: 10,
          wordBreak: "break-word",
        }}
      >
        <strong>Sonuç:</strong>
        <p>{result || "Henüz QR kod okunmadı"}</p>
      </div>

      <button
        onClick={() => {
          lastScanRef.current = "";
          setInput("");
          setResult("");
          setStatus("Yeni QR kod bekleniyor...");
        }}
        style={{
          marginTop: 20,
          padding: 12,
          cursor: "pointer",
        }}
      >
        Yeni Okuma
      </button>
    </main>
  );
}
