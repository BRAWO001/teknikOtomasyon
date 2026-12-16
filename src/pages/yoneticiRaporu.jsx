// pages/yoneticiRaporu.jsx
import { useEffect, useMemo, useState, useRef } from "react";
import { getDataAsync } from "@/utils/apiService";
import { useRouter } from "next/router";
import YoneticiRaporuIsEmriCard from "@/components/yoneticiRaporu/YoneticiRaporuIsEmriCard";
import YoneticiRaporuIsEmriGrafikPanel from "@/components/yoneticiRaporu/YoneticiRaporuIsEmriGrafikPanel";
import IsEmriRemoveModal from "@/components/yoneticiRaporu/IsEmriRemoveModal";


import { roleGuard } from "@/utils/roleGuard";

export const getServerSideProps = (ctx) =>
  roleGuard(ctx, { allow: [40,90,30,33,34], redirectTo: "/" });



const SUREC_OPTIONS = ["İncelemede", "Kontrol Edildi", "Tamamlandı"];

export default function YoneticiRaporuPage() {
  const router = useRouter();

  const [sites, setSites] = useState([]);
  const [personeller, setPersoneller] = useState([]);

  const [isEmriItems, setIsEmriItems] = useState([]);
  const [isEmriLoading, setIsEmriLoading] = useState(true);
  const [isEmriPage, setIsEmriPage] = useState(1);
  const [isEmriPageSize] = useState(25);
  const [isEmriTotalPages, setIsEmriTotalPages] = useState(1);
  const [isEmriTotalCount, setIsEmriTotalCount] = useState(0);

  const [siteId, setSiteId] = useState("");
  const [siteIds, setSiteIds] = useState(null);
  const allSiteIds = useMemo(() => sites.map(s => String(s.id ?? s.Id)), [sites]);
  const selectedSiteIds = siteIds ?? allSiteIds;
  const [siteOpen, setSiteOpen] = useState(false);
  const [idmSurecDurumu, setIdmSurecDurumu] = useState("");
  const [ciktiAlindiMi, setCiktiAlindiMi] = useState("");
  const [talepEslesmesiVar, setTalepEslesmesiVar] = useState("");
  const [durumKod, setDurumKod] = useState("");
  const [personelId, setPersonelId] = useState("");
  const [pySurecDurumu, setPySurecDurumu] = useState("");
  const [otmSurecDurumu, setOtmSurecDurumu] = useState("");
  const [ogmSurecDurumu, setOgmSurecDurumu] = useState("");
  const [arama, setArama] = useState("");
  const [seriKod, setSeriKod] = useState("");

  function toDateInputValue(d) {
    try {
      return d.toISOString().slice(0, 10);
    } catch {
      return "";
    }
  }

  function getDefaultRange() {
    const today = new Date();
    const start = new Date(today);
    start.setMonth(start.getMonth() - 6);
    return {
      startDate: toDateInputValue(start),
      endDate: toDateInputValue(today),
    };
  }

  const defaults = getDefaultRange();

  const [start, setStart] = useState(defaults.startDate);
  const [end, setEnd] = useState(defaults.endDate);

  const [downloading, setDownloading] = useState(false);
  const [downloadErr, setDownloadErr] = useState("");
  const [removeOpen, setRemoveOpen] = useState(false);

  const isEmriEndpoint = useMemo(() => {
    const qs = new URLSearchParams();
    qs.set("page", String(isEmriPage));
    qs.set("pageSize", String(isEmriPageSize));

    if (personelId) qs.set("personelId", String(personelId));
    if (pySurecDurumu) qs.set("pySurecDurumu", pySurecDurumu);
    if (otmSurecDurumu) qs.set("otmSurecDurumu", otmSurecDurumu);
    if (ogmSurecDurumu) qs.set("ogmSurecDurumu", ogmSurecDurumu);
    if (arama.trim()) qs.set("arama", arama.trim());
    if (seriKod.trim()) qs.set("seriKod", seriKod.trim());
    if (siteIds !== null) {
      if (siteIds.length) siteIds.forEach(id => qs.append("siteIds", id));
      else qs.append("siteIds", "0");
    }
    else if (siteId) qs.set("siteId", String(siteId));
    if (idmSurecDurumu) qs.set("idmSurecDurumu", idmSurecDurumu);
    if (ciktiAlindiMi) qs.set("ciktiAlindiMi", ciktiAlindiMi);
    if (talepEslesmesiVar) qs.set("talepEslesmesiVar", talepEslesmesiVar);
    if (durumKod) qs.set("durumKod", durumKod);

    if (start && end) {
      qs.set("start", start);
      qs.set("end", end);
    }

    return `yoneticiraporu/isEmirleriDetayliYoneticiRaporu?${qs.toString()}`;
  }, [
    isEmriPage,
    isEmriPageSize,
    personelId,
    pySurecDurumu,
    otmSurecDurumu,
    ogmSurecDurumu,
    arama,
    seriKod,
    siteId, siteIds, idmSurecDurumu, ciktiAlindiMi, talepEslesmesiVar, durumKod,
    start,
    end,
  ]);

  const requestSeq = useRef(0);
  async function loadIsEmri() {
    const seq = ++requestSeq.current;
    setIsEmriLoading(true);
    try {
      const res = await getDataAsync(isEmriEndpoint);
      if (seq !== requestSeq.current) return;
      setIsEmriItems(res?.items || []);
      setIsEmriTotalPages(res?.totalPages || 1);
      setIsEmriTotalCount(res?.totalCount || 0);
    } catch (e) {
      if (seq !== requestSeq.current) return;
      console.error("IsEmri YoneticiRaporu GET hata:", e);
      setIsEmriItems([]);
      setIsEmriTotalPages(1);
      setIsEmriTotalCount(0);
    } finally {
      if (seq === requestSeq.current) setIsEmriLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;

    const loadLists = async () => {
      try {
        const [siteRes, perRes] = await Promise.allSettled([
          getDataAsync("SiteAptEvControllerSet/sites"),
          getDataAsync("Personeller/ByDurum?rolKod=30&aktifMi=true"),
        ]);

        if (cancelled) return;

        if (siteRes.status === "fulfilled") {
          const sortedSites = [...(siteRes.value || [])].sort((a, b) =>
            String(a.ad ?? a.Ad ?? "").trim().localeCompare(
              String(b.ad ?? b.Ad ?? "").trim(),
              "tr-TR",
              { sensitivity: "base", numeric: true }
            )
          );

          setSites(sortedSites);
        }
        else console.error("SITES FETCH ERROR:", siteRes.reason);

        if (perRes.status === "fulfilled") setPersoneller(perRes.value || []);
        else console.error("PERSONELLER FETCH ERROR:", perRes.reason);
      } catch (err) {
        console.error("LIST LOAD ERROR:", err);
      }
    };

    loadLists();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    loadIsEmri();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isEmriEndpoint]);

  const resetFilters = () => {
    setPersonelId("");
    setPySurecDurumu("");
    setOtmSurecDurumu("");
    setOgmSurecDurumu("");
    setArama("");
    setSeriKod("");
    setSiteId("");
    setSiteIds(null);
    setIdmSurecDurumu("");
    setCiktiAlindiMi("");
    setTalepEslesmesiVar("");
    setDurumKod("");
    setStart("");
    setEnd("");
    setIsEmriPage(1);
  };

  const refreshAll = async () => {
    await loadIsEmri();
  };

  const buildExcelQueryString = () => {
    const qs = new URLSearchParams();

    if (personelId) qs.set("personelId", String(personelId));
    if (pySurecDurumu) qs.set("pySurecDurumu", pySurecDurumu);
    if (otmSurecDurumu) qs.set("otmSurecDurumu", otmSurecDurumu);
    if (ogmSurecDurumu) qs.set("ogmSurecDurumu", ogmSurecDurumu);
    if (arama.trim()) qs.set("arama", arama.trim());
    if (seriKod.trim()) qs.set("seriKod", seriKod.trim());
    if (siteIds !== null) {
      if (siteIds.length) siteIds.forEach(id => qs.append("siteIds", id));
      else qs.append("siteIds", "0");
    }
    else if (siteId) qs.set("siteId", String(siteId));
    if (idmSurecDurumu) qs.set("idmSurecDurumu", idmSurecDurumu);
    if (ciktiAlindiMi) qs.set("ciktiAlindiMi", ciktiAlindiMi);
    if (talepEslesmesiVar) qs.set("talepEslesmesiVar", talepEslesmesiVar);
    if (durumKod) qs.set("durumKod", durumKod);

    if (start && end) {
      qs.set("start", start);
      qs.set("end", end);
    }

    const s = qs.toString();
    return s ? `?${s}` : "";
  };

  function downloadBlob(blob, baseFilename) {
    const d = new Date();
    const gun = String(d.getDate()).padStart(2, "0");
    const ay = String(d.getMonth() + 1).padStart(2, "0");
    const yil = d.getFullYear();

    const filename = baseFilename.replace(/\.xlsx$/i, `-${gun}-${ay}-${yil}.xlsx`);

    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  }

  const handleDownloadIsEmriExcel = async () => {
    try {
      setDownloadErr("");
      setDownloading(true);

      const qs = buildExcelQueryString();
      const blob = await getDataAsync(`yoneticiraporu/IS-EMIRLERI-DETAYLI-RAPOR-EXCEL${qs}`, {
        responseType: "blob",
      });

      downloadBlob(blob, "is-emirleri-rapor.xlsx");
    } catch (e) {
      console.error("IS EMRI EXCEL DOWNLOAD ERROR:", e);
      const status = e?.response?.status;
      const msg =
        status === 401
          ? "401: Token yok/expired. Tekrar giriş yap."
          : status === 403
          ? "403: Yetkin yok."
          : status
          ? `İndirme hatası: ${status}`
          : "İndirme hatası oluştu.";
      setDownloadErr(msg);
    } finally {
      setDownloading(false);
    }
  };

  const paginationItems = useMemo(() => {
    const total = Math.max(1, isEmriTotalPages);
    const pages = [...new Set([1, total, ...Array.from(
      { length: 5 }, (_, i) => isEmriPage + i - 2
    ).filter(p => p >= 1 && p <= total)])].sort((a, b) => a - b);
    const result = [];
    pages.forEach((p, i) => {
      if (i && p - pages[i - 1] > 1) result.push(`gap-${p}`);
      result.push(p);
    });
    return result;
  }, [isEmriPage, isEmriTotalPages]);

  return (
    <div className="p-1.5 space-y-2">
      <div className="flex flex-col gap-2 rounded-xl border border-zinc-200 bg-white p-2 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-sm font-semibold text-zinc-800 dark:text-zinc-100">
              Yönetici Raporu – İş Emirleri
            </div>

            <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
              İş Emri: {isEmriTotalCount} kayıt • Sayfa: {isEmriPage}/
              {isEmriTotalPages}
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap justify-end">
            <button
              type="button"
              onClick={() => router.back()}
              className="rounded-md border border-zinc-300 bg-white px-2 py-1 text-[11px] font-semibold text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              ← Geri
            </button>

            <button
              type="button"
              onClick={() => router.push("/")}
              className="rounded-md border border-zinc-300 bg-white px-2 py-1 text-[11px] font-semibold text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              ⌂ Anasayfa
            </button>

            <button
              type="button"
              onClick={resetFilters}
              className="rounded-md border border-zinc-300 bg-white px-2 py-1 text-[11px] font-semibold text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              Filtreleri Sıfırla
            </button>

            <button
              type="button"
              onClick={() => setRemoveOpen(true)}
              className="rounded-md border cursor-pointer border-red-200 bg-red-50 px-2 py-1 text-[11px] font-bold text-red-700 hover:bg-red-100 dark:border-red-900 dark:bg-red-900/20 dark:text-red-200 dark:hover:bg-red-900/30"
            >
              🗑 İş Emri Sil
            </button>

            <button
              type="button"
              onClick={refreshAll}
              className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100 dark:border-emerald-900 dark:bg-emerald-900/30 dark:text-emerald-200 dark:hover:bg-emerald-900/45"
            >
              Tümünü Yenile
            </button>

            <button
              type="button"
              disabled={downloading}
              onClick={handleDownloadIsEmriExcel}
              className={`rounded-md px-2 py-1 text-[11px] font-semibold text-white ${
                downloading ? "bg-zinc-400" : "bg-sky-600 hover:bg-sky-700"
              }`}
            >
              {downloading ? "İndiriliyor..." : "İŞ EMRİ EXCEL"}
            </button>
          </div>
        </div>

        {downloadErr ? (
          <div className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-[12px] text-red-700 dark:border-red-500 dark:bg-red-900/20 dark:text-red-100">
            {downloadErr}
          </div>
        ) : null}

        <div className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-2 dark:border-zinc-800 dark:bg-zinc-950/40">
          <button type="button" aria-expanded={siteOpen} onClick={() => setSiteOpen(v => !v)}
            className="mb-1 cursor-pointer rounded border border-zinc-300 px-2 py-1 text-[11px] font-semibold dark:border-zinc-700">
            {siteOpen ? "▴" : "▾"} Çoklu Site Seçimi ({selectedSiteIds.length})
          </button>
          {siteOpen && (
            <div className="mb-2 rounded border border-zinc-200 p-1 dark:border-zinc-700">
              <button type="button" onClick={() => { setSiteId(""); setSiteIds(null); setIsEmriPage(1); }} className="mb-1 cursor-pointer text-[11px] text-sky-600 hover:underline">Tümünü seç</button>
              <button type="button" onClick={() => { setSiteId(""); setSiteIds([]); setIsEmriPage(1); }} className="ml-2 cursor-pointer text-[11px] text-zinc-500 hover:underline">Seçimleri temizle</button>
              <div className="grid max-h-40 grid-cols-2 gap-1 overflow-y-auto sm:grid-cols-3 lg:grid-cols-5">
                {sites.map(s => {
                  const id = String(s.id ?? s.Id);
                  const selected = selectedSiteIds;
                  return <label key={id} className="flex cursor-pointer min-w-0 items-center gap-1 rounded px-1 py-0.5 text-[11px]">
                    <input type="checkbox" className="cursor-pointer" checked={selected.includes(id)} onChange={e => {
                      setSiteIds(e.target.checked ? [...selected, id] : selected.filter(x => x !== id));
                      setSiteId(""); setIsEmriPage(1);
                    }} />
                    <span className="truncate" title={s.ad ?? s.Ad}>{s.ad ?? s.Ad}</span>
                  </label>;
                })}
              </div>
            </div>
          )}
          <div className="flex flex-wrap items-end gap-1.5">
            <div className="min-w-[150px] flex-1">
              <label className="mb-1 block text-[11px] text-zinc-500">
                Personel
              </label>
              <select
                value={personelId}
                onChange={(e) => {
                  setPersonelId(e.target.value);
                  setIsEmriPage(1);
                }}
                className="h-7 w-full rounded-md border border-zinc-300 bg-white px-2 text-[12px] dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              >
                <option value="">Tümü</option>
                {personeller.map((p) => {
                  const id = p.id ?? p.Id;
                  const ad = p.ad ?? p.Ad ?? "";
                  const soyad = p.soyad ?? p.Soyad ?? "";
                  const label = `${ad} ${soyad}`.trim() || `Personel #${id}`;
                  return (
                    <option key={id} value={id}>
                      {label}
                    </option>
                  );
                })}
              </select>
            </div>

            <div className="min-w-[130px] flex-1">
              <label className="mb-1 block text-[11px] text-zinc-500">
                Site
              </label>
              <select
                value={siteId}
                onChange={(e) => {
                  setSiteId(e.target.value);
                  setSiteIds(e.target.value ? [e.target.value] : null);
                  setIsEmriPage(1);
                }}
                className="h-7 w-full rounded-md border border-zinc-300 bg-white px-2 text-[12px] dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              >
                <option value="">Tümü</option>
                {sites.map((s) => (
                  <option key={s.id ?? s.Id} value={s.id ?? s.Id}>
                    {s.ad ?? s.Ad ?? `Site #${s.id ?? s.Id}`}
                  </option>
                ))}
              </select>
            </div>

            <div className="w-[88px]">
              <label className="mb-1 block text-[11px] text-zinc-500">PY</label>
              <select
                value={pySurecDurumu}
                onChange={(e) => {
                  setPySurecDurumu(e.target.value);
                  setIsEmriPage(1);
                }}
                className="h-7 w-full rounded-md border border-zinc-300 bg-white px-2 text-[12px] dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              >
                <option value="">Tümü</option>
                {SUREC_OPTIONS.map((x) => (
                  <option key={x} value={x}>
                    {x}
                  </option>
                ))}
              </select>
            </div>

            <div className="w-[88px]">
              <label className="mb-1 block text-[11px] text-zinc-500">
                OTM
              </label>
              <select
                value={otmSurecDurumu}
                onChange={(e) => {
                  setOtmSurecDurumu(e.target.value);
                  setIsEmriPage(1);
                }}
                className="h-7 w-full rounded-md border border-zinc-300 bg-white px-2 text-[12px] dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              >
                <option value="">Tümü</option>
                {SUREC_OPTIONS.map((x) => (
                  <option key={x} value={x}>
                    {x}
                  </option>
                ))}
              </select>
            </div>

            <div className="w-[88px]">
              <label className="mb-1 block text-[11px] text-zinc-500">
                OGM
              </label>
              <select
                value={ogmSurecDurumu}
                onChange={(e) => {
                  setOgmSurecDurumu(e.target.value);
                  setIsEmriPage(1);
                }}
                className="h-7 w-full rounded-md border border-zinc-300 bg-white px-2 text-[12px] dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              >
                <option value="">Tümü</option>
                {SUREC_OPTIONS.map((x) => (
                  <option key={x} value={x}>
                    {x}
                  </option>
                ))}
              </select>
            </div>

            {[
              ["İDM", idmSurecDurumu, setIdmSurecDurumu, SUREC_OPTIONS.map(x => [x,x])],
              ["Çıktı", ciktiAlindiMi, setCiktiAlindiMi, [["true","Alındı"],["false","Alınmadı"]]],
              ["Talep", talepEslesmesiVar, setTalepEslesmesiVar, [["true","Var"],["false","Yok"]]],
              ["Durum", durumKod, setDurumKod, [["10","Beklemede"],["30","Devam Ediyor"],["50","Malzeme Temini"],["90","İptal"],["100","İş Bitirildi"]]],
            ].map(([label, value, setter, options]) => (
              <div key={label} className="min-w-[95px] flex-1">
                <label className="mb-1 block text-[11px] text-zinc-500">{label}</label>
                <select value={value} onChange={e => { setter(e.target.value); setIsEmriPage(1); }}
                  className="h-7 w-full rounded-md border border-zinc-300 bg-white px-1 text-[11px] dark:border-zinc-700 dark:bg-zinc-950">
                  <option value="">Tümü</option>
                  {options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
                </select>
              </div>
            ))}
            <div className="min-w-[180px] flex-[1.2]">
              <label className="mb-1 block text-[11px] text-zinc-500">
                Başlık / Açıklama / Not
              </label>
              <input
                type="text"
                value={arama}
                onChange={(e) => {
                  setArama(e.target.value);
                  setIsEmriPage(1);
                }}
                placeholder="Not dahil metin ara"
                className="h-7 w-full rounded-md border border-zinc-300 bg-white px-2 text-[12px] dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              />
            </div>

            <div className="min-w-[150px] flex-1">
              <label className="mb-1 block text-[11px] text-zinc-500">
                Seri Kod
              </label>
              <input
                type="text"
                value={seriKod}
                onChange={(e) => {
                  setSeriKod(e.target.value);
                  setIsEmriPage(1);
                }}
                placeholder="Seri kod ara"
                className="h-7 w-full rounded-md border border-zinc-300 bg-white px-2 text-[12px] dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              />
            </div>

            <div className="w-[135px]">
              <label className="mb-1 block text-[11px] text-zinc-500">
                Başlangıç
              </label>
              <input
                type="date"
                value={start}
                onChange={(e) => {
                  setStart(e.target.value);
                  setIsEmriPage(1);
                }}
                className="h-7 w-full rounded-md border border-zinc-300 bg-white px-2 text-[12px] dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              />
            </div>

            <div className="w-[135px]">
              <label className="mb-1 block text-[11px] text-zinc-500">
                Bitiş
              </label>
              <input
                type="date"
                value={end}
                onChange={(e) => {
                  setEnd(e.target.value);
                  setIsEmriPage(1);
                }}
                className="h-7 w-full rounded-md border border-zinc-300 bg-white px-2 text-[12px] dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              />
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={resetFilters}
                className="h-7 rounded-md border border-zinc-300 bg-white px-3 text-[12px] font-semibold text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                Sıfırla
              </button>

              <button
                type="button"
                onClick={loadIsEmri}
                className="h-7 rounded-md border border-sky-200 bg-sky-50 px-3 text-[12px] font-semibold text-sky-700 hover:bg-sky-100 dark:border-sky-900 dark:bg-sky-900/30 dark:text-sky-200 dark:hover:bg-sky-900/45"
              >
                Yenile
              </button>
            </div>
          </div>
        </div>
      </div>


      <IsEmriRemoveModal
        isOpen={removeOpen}
        onClose={() => setRemoveOpen(false)}
        onDeleted={() => {
          setRemoveOpen(false);
          loadIsEmri();
        }}
      />

      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="text-[12px] font-semibold text-zinc-800 dark:text-zinc-100">
            İş Emirleri
          </div>

          {isEmriLoading && (
            <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
              Yükleniyor…
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={isEmriPage <= 1}
            onClick={() => setIsEmriPage((p) => Math.max(1, p - 1))}
            className="cursor-pointer disabled:cursor-not-allowed rounded-md border border-zinc-300 bg-white px-2 py-1 text-[11px] font-semibold text-zinc-700 disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
          >
            ◀ Önceki
          </button>

          {paginationItems.map((p) => typeof p === "number" ? (
            <button
              key={p}
              type="button"
              aria-current={p === isEmriPage ? "page" : undefined}
              onClick={() => setIsEmriPage(p)}
              className={`h-6 min-w-6 cursor-pointer rounded-md border px-1.5 text-[11px] font-semibold ${
                p === isEmriPage
                  ? "border-sky-600 bg-sky-600 text-white"
                  : "border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
              }`}
            >
              {p}
            </button>
          ) : (
            <span key={p} className="px-0.5 text-[11px] text-zinc-500">…</span>
          ))}

          <button
            type="button"
            disabled={isEmriPage >= isEmriTotalPages}
            onClick={() =>
              setIsEmriPage((p) => Math.min(isEmriTotalPages, p + 1))
            }
            className="cursor-pointer disabled:cursor-not-allowed rounded-md border border-zinc-300 bg-white px-2 py-1 text-[11px] font-semibold text-zinc-700 disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
          >
            Sonraki ▶
          </button>
        </div>
      </div>

      <YoneticiRaporuIsEmriCard
        data={isEmriItems}
        page={isEmriPage}
        pageSize={isEmriPageSize}
      />
    </div>
  );
}