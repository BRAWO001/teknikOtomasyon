import React, { useEffect, useState } from "react";
import { getDataAsync, postDataAsync } from "@/utils/apiService";
import { BAYRAK_RENKLERI, BayrakIcon, YaziciIcon } from "./TalepTakipIcons";

export default function SatinAlmaTakipPanel({ satinAlmaId, onStatusChange }) {
  const [status, setStatus] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const base = `satinalma/${satinAlmaId}`;
  useEffect(() => {
    let cancelled = false;
    setStatus(null);
    setError("");
    if (!Number(satinAlmaId)) return;
    getDataAsync(`${base}/takip-durumu`)
      .then((res) => {
        if (!cancelled)
          setStatus({
            renk: Number(res?.bayrakRengi ?? res?.BayrakRengi ?? 0),
            cikti: Boolean(res?.ciktiAlindiMi ?? res?.CiktiAlindiMi),
          });
      })
      .catch((e) => {
        console.error("Takip durumu GET hatası:", e);
        if (!cancelled)
          setError(
            `Takip durumu getirilemedi. ${e?.response?.status ? `HTTP ${e.response.status}` : (e?.message ?? "")}`,
          );
      });
    return () => {
      cancelled = true;
    };
  }, [base, retry, satinAlmaId]);

  async function save(type, value) {
    if (!status || saving) return;
    setSaving(true);
    setError("");
    try {
      await postDataAsync(
        `${base}/${type === "renk" ? "takip-bayrak" : "cikti-durumu"}`,
        type === "renk" ? { bayrakRengi: value } : { ciktiAlindiMi: value },
      );
      const next = { ...status, [type]: value };
      setStatus(next);
      onStatusChange?.(next);
    } catch (e) {
      console.error("Takip güncelleme hatası", e);
      setError("Takip durumu güncellenemedi.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-md border border-zinc-200 p-2 text-[11px] dark:border-zinc-700">
      <span className="font-semibold">Kişisel takip:</span>
      {BAYRAK_RENKLERI.map((item) => (
        <button
          key={item.value}
          type="button"
          title={item.label}
          aria-label={item.label}
          aria-pressed={status?.renk === item.value}
          disabled={!status || saving}
          onClick={() => save("renk", item.value)}
          className={`rounded border p-1 disabled:opacity-50 ${status?.renk === item.value ? "border-zinc-500 bg-zinc-200 dark:bg-zinc-700" : "border-transparent"}`}
        >
          <BayrakIcon renk={item.value} />
        </button>
      ))}
      <button
        type="button"
        disabled={!status || saving}
        aria-pressed={Boolean(status?.cikti)}
        onClick={() => save("cikti", !status.cikti)}
        className="flex items-center gap-1 rounded border border-zinc-300 px-2 py-1 disabled:opacity-50 dark:border-zinc-700"
      >
        <YaziciIcon aktif={Boolean(status?.cikti)} />{" "}
        {status?.cikti ? "Çıktı alındı" : "Çıktı alındı olarak işaretle"}
      </button>
      {!status && !error && <span>Yükleniyor...</span>}
      {error && (
        <span role="alert" className="text-red-600">
          {error}{" "}
          <button type="button" onClick={() => setRetry((x) => x + 1)}>
            Tekrar dene
          </button>
        </span>
      )}
    </div>
  );
}
