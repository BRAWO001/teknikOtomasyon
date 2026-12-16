
import { useEffect, useMemo, useState } from "react";
import { getDataAsync } from "@/utils/apiService";
import { isImageFile } from "./IsEmriDetayHelpers";

export default function IsEmriDetayTalepDosyalari({
  isEmriId,
}) {
  const [dosyalar, setDosyalar] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isEmriId) {
      setDosyalar([]);
      setLoading(false);
      return;
    }

    let active = true;

    const loadDosyalar = async () => {
      try {
        setLoading(true);
        setError("");
        setDosyalar([]);

        const data = await getDataAsync(
          `is-emri-talep-dosyalari/${isEmriId}`
        );

        if (!Array.isArray(data)) {
          throw new Error("Dosya listesi alınamadı.");
        }

        if (active) {
          setDosyalar(data);
        }
      } catch (err) {
        console.error("Talep dosyaları yükleme hatası:", err);

        if (active) {
          setError(
            err?.message || "Talep dosyaları alınamadı."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    loadDosyalar();

    return () => {
      active = false;
    };
  }, [isEmriId]);

  // ===========================
  // TALEP NUMARASINA GÖRE GRUPLA
  // ===========================

  const gruplar = useMemo(() => {
    const map = new Map();

    dosyalar.forEach((item) => {
      const f = {
        id: item.id ?? item.Id,
        satinAlmaId:
          item.satinAlmaId ?? item.SatinAlmaId,
        dosyaAdi:
          item.dosyaAdi ?? item.DosyaAdi,
        url: item.url ?? item.Url,
        turAd: item.turAd ?? item.TurAd,
      };

      if (!f.satinAlmaId) return;

      if (!map.has(f.satinAlmaId)) {
        map.set(f.satinAlmaId, []);
      }

      map.get(f.satinAlmaId).push(f);
    });

    return Array.from(map.entries());
  }, [dosyalar]);

  const getSafeUrl = (url) => {
    if (!url) return null;

    try {
      const parsed = new URL(
        url,
        window.location.origin
      );

      if (
        parsed.protocol !== "https:" &&
        parsed.protocol !== "http:"
      ) {
        return null;
      }

      return parsed.href;
    } catch {
      return null;
    }
  };

  const isPhoto = (f) =>
    f.turAd === "Foto" ||
    f.turAd === "Fotograf" ||
    f.turAd === "Fotoğraf" ||
    isImageFile(f.url || "") ||
    isImageFile(f.dosyaAdi || "");

  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-3 text-[11px] text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div>
          <div className="text-[11px] font-semibold">
            Talepten Gelen Belgeler
          </div>

          
        </div>

        <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] font-semibold dark:bg-zinc-800">
          {dosyalar.length} dosya
        </span>
      </div>

      {loading ? (
        <div className="rounded-lg bg-zinc-50 p-3 text-zinc-500 dark:bg-zinc-950/40">
          Talep belgeleri yükleniyor...
        </div>
      ) : error ? (
        <div className="rounded-lg border border-red-200 bg-red-50 p-2 text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-200">
          {error}
        </div>
      ) : gruplar.length === 0 ? (
        <div className="rounded-lg border border-dashed border-zinc-200 p-2 text-zinc-500 dark:border-zinc-700 dark:text-zinc-400">
          Eşleşen taleplere ait belge bulunamadı.
        </div>
      ) : (
        <div className="space-y-2">
          {gruplar.map(([talepId, files]) => {
            const photoFiles = files.filter(isPhoto);

            const belgeFiles = files.filter(
              (f) => !isPhoto(f)
            );

            return (
              <div
                key={talepId}
                className="rounded-lg border border-zinc-200 bg-zinc-50 p-2 dark:border-zinc-800 dark:bg-zinc-950/30"
              >
                <div className="mb-2 flex items-center justify-between gap-2">
                  <a
                    href={`/satinalma/teklifler/${talepId}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
                  >
                    Talep #{talepId} ↗
                  </a>

                  <span className="text-[10px] text-zinc-500">
                    {files.length} dosya
                  </span>
                </div>

                {photoFiles.length > 0 && (
                  <div className="mb-2">
                    <div className="mb-1 text-[10px] font-semibold text-zinc-500">
                      Fotoğraflar
                    </div>

                    <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4">
                      {photoFiles.map((f) => {
                        const url = getSafeUrl(f.url);

                        if (!url) {
                          return (
                            <span key={f.id}>
                              Dosya bağlantısı geçersiz.
                            </span>
                          );
                        }

                        return (
                          <a
                            key={f.id}
                            href={url}
                            target="_blank"
                            rel="noopener noreferrer"
                            title={f.dosyaAdi || "Fotoğraf"}
                            className="block overflow-hidden rounded-md border border-zinc-200 bg-white transition hover:opacity-80 dark:border-zinc-700 dark:bg-zinc-900"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={url}
                              alt={f.dosyaAdi || "Fotoğraf"}
                              className="h-24 w-full object-cover object-center"
                              loading="lazy"
                            />
                          </a>
                        );
                      })}
                    </div>
                  </div>
                )}

                {belgeFiles.length > 0 && (
                  <div>
                    <div className="mb-1 text-[10px] font-semibold text-zinc-500">
                      Belgeler
                    </div>

                    <div className="space-y-1">
                      {belgeFiles.map((f) => {
                        const url = getSafeUrl(f.url);

                        if (!url) {
                          return (
                            <div key={f.id}>
                              {f.dosyaAdi || "Belge"} —
                              Bağlantı bulunamadı.
                            </div>
                          );
                        }

                        return (
                          <a
                            key={f.id}
                            href={url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center justify-between gap-2 rounded-md border border-zinc-200 bg-white px-2 py-1.5 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:bg-zinc-800"
                          >
                            <div className="flex min-w-0 items-center gap-1.5">
                              <span>📄</span>

                              <span className="truncate">
                                {f.dosyaAdi ||
                                  `Belge #${f.id}`}
                              </span>
                            </div>

                            <span className="shrink-0 text-[10px] font-medium text-blue-600 dark:text-blue-400">
                              Görüntüle ↗
                            </span>
                          </a>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
