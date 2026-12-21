// pages/detayliTaleplerRaporu.jsx

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/router";
import { getDataAsync } from "@/utils/apiService";
import { getCookie as getClientCookie } from "@/utils/cookieService";
import { BayrakIcon, YaziciIcon, BAYRAK_RENKLERI } from "@/components/yoneticiRaporu/TalepTakipIcons";

import YoneticiRaporuDetayliTalepCard from "@/components/yoneticiRaporu/YoneticiRaporuDetayliTalepCard";
import SonYorumOzetMiniPanel from "@/components/yoneticiRaporu/SonYorumOzetMiniPanel";


import { roleGuard } from "@/utils/roleGuard";

export const getServerSideProps = (ctx) =>
  roleGuard(ctx, { allow: [40,90,30,33,34], redirectTo: "/" });



const TALEP_CINSI_OPTIONS = [
  { value: "Satın Alma", label: "Satın Alma" },
  { value: "Teknik Talep", label: "Teknik Talep" },
  { value: "Güvenlik", label: "Güvenlik" },
  { value: "İletişim", label: "İletişim" },
  { value: "İnsan Kaynakları", label: "İnsan Kaynakları" },
  { value: "Muhasebe", label: "Muhasebe" },
  { value: "Peyzaj", label: "Peyzaj" },
  { value: "Diğer", label: "Diğer" },
];

const TEKNIK_TALEP_OPTIONS = [
  { value: "", label: "Tümü" },
  { value: "Evet", label: "Evet" },
  { value: "Hayır", label: "Hayır" },
];

/*
 * Endpoint tarafına gönderilecek değerler:
 *
 * ""      => Filtre uygulanmaz
 * "true"  => Not_1 dolu olanlar
 * "false" => Not_1 boş olanlar
 */
const SATIN_ALMA_DURUM_OPTIONS = [
  { value: "", label: "Tümü" },
  { value: "true", label: "Satın Alındı" },
  { value: "false", label: "Satın Alınmadı" },
];

/*
 * Endpoint tarafına gönderilecek değerler:
 *
 * ""      => Filtre uygulanmaz
 * "true"  => Not_5 dolu olanlar
 * "false" => Not_5 boş olanlar
 */
const TAMAMLANMA_DURUM_OPTIONS = [
  { value: "", label: "Tümü" },
  { value: "true", label: "Tamamlandı" },
  { value: "false", label: "Tamamlanmadı" },
];

function toDateInputValue(date) {
  try {
    return date.toISOString().slice(0, 10);
  } catch {
    return "";
  }
}

function getDefaultRange() {
  const today = new Date();
  const startDate = new Date(today);

  startDate.setMonth(startDate.getMonth() - 6);

  return {
    startDate: toDateInputValue(startDate),
    endDate: toDateInputValue(today),
  };
}

function normalizePagedResponse(response) {
  if (!response) {
    return {
      items: [],
      totalPages: 1,
      totalCount: 0,
    };
  }

  const items = response.items ?? response.Items ?? [];

  const totalPages =
    Number(response.totalPages ?? response.TotalPages ?? 1) || 1;

  const totalCount =
    Number(
      response.totalCount ??
        response.TotalCount ??
        (Array.isArray(items) ? items.length : 0)
    ) || 0;

  return {
    items,
    totalPages,
    totalCount,
  };
}

export default function DetayliTaleplerRaporuPage() {
  const router = useRouter();

  /*
   * Liste verileri
   */

  const [sites, setSites] = useState([]);
  const [items, setItems] = useState([]);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [takipUyarisi, setTakipUyarisi] = useState("");
  const requestId = useRef(0);

  /*
   * Sayfalama
   */

  const [page, setPage] = useState(1);
  const [pageSize] = useState(25);

  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  /*
   * Filtreler
   */

  const [gelismisAcik, setGelismisAcik] = useState(false);
  const [siteId, setSiteId] = useState("");
  const [talepCinsi, setTalepCinsi] = useState("");
  const [teknikTalep, setTeknikTalep] = useState("");

  /*
   * Not_1 filtresi
   *
   * ""      => Tümü
   * "true"  => Satın Alındı
   * "false" => Satın Alınmadı
   */
  const [satinAlindi, setSatinAlindi] = useState("");

  /*
   * Not_5 filtresi
   *
   * ""      => Tümü
   * "true"  => Tamamlandı
   * "false" => Tamamlanmadı
   */
  const [tamamlandi, setTamamlandi] = useState("");
  const [takipYetkili, setTakipYetkili] = useState(false);
  useEffect(() => {
    try {
      const raw = getClientCookie("PersonelUserInfo");
      const personel = raw ? JSON.parse(raw) : null;
      setTakipYetkili(Number(personel?.rol ?? personel?.Rol) === 90);
    } catch (err) {
      console.error("PersonelUserInfo parse error:", err);
    }
  }, []);
  const [bayrakRengi, setBayrakRengi] = useState("");
  const [ciktiAlindi, setCiktiAlindi] = useState("");

  const [talepNo, setTalepNo] = useState("");
  const [notArama, setNotArama] = useState("");
  const [onayciAdi, setOnayciAdi] = useState("");
  const [talepEdenAdi, setTalepEdenAdi] = useState("");

  const [start, setStart] = useState(
    () => getDefaultRange().startDate
  );

  const [end, setEnd] = useState(
    () => getDefaultRange().endDate
  );

  /*
   * Endpoint oluşturma
   */

  const endpoint = useMemo(() => {
    const queryParams = new URLSearchParams();

    queryParams.set("page", String(page));
    queryParams.set("pageSize", String(pageSize));

    const talepId = talepNo.trim().replace(/^TL-\s*/i, "");
    if (talepNo.trim()) {
      queryParams.set("talepId", /^[0-9]+$/.test(talepId) && Number(talepId) <= 2147483647 ? talepId : "0");
    }

    if (siteId) {
      queryParams.set("siteId", String(siteId));
    }

    if (talepCinsi) {
      queryParams.set("talepCinsi", talepCinsi);
    }

    if (teknikTalep) {
      queryParams.set("teknikTalep", teknikTalep);
    }

    /*
     * Boş string gönderilmez.
     *
     * satinAlindi değeri "true" veya "false" olabilir.
     * JavaScript'te "false" stringi truthy olduğu için:
     *
     * if (satinAlindi)
     *
     * kontrolü hem true hem false seçeneklerinde çalışır.
     */
    if (satinAlindi !== "") {
      queryParams.set("satinAlindi", satinAlindi);
    }

    if (tamamlandi !== "") {
      queryParams.set("tamamlandi", tamamlandi);
    }

    if (takipYetkili && bayrakRengi !== "") queryParams.set("bayrakRengi", bayrakRengi);
    if (takipYetkili && ciktiAlindi !== "") queryParams.set("ciktiAlindi", ciktiAlindi);

    if (notArama.trim()) {
      queryParams.set("notArama", notArama.trim());
    }

    if (onayciAdi.trim()) {
      queryParams.set("onayciAdi", onayciAdi.trim());
    }

    if (talepEdenAdi.trim()) {
      queryParams.set("talepEdenAdi", talepEdenAdi.trim());
    }

    /*
     * Tarihler ayrı ayrı gönderilebilir.
     */

    if (start && !talepNo.trim()) {
      queryParams.set("startDate", start);
    }

    if (end && !talepNo.trim()) {
      queryParams.set("endDate", end);
    }

    return `DetayliFilterTalep?${queryParams.toString()}`;
  }, [
    page,
    pageSize,
    talepNo,
    siteId,
    talepCinsi,
    teknikTalep,
    satinAlindi,
    tamamlandi,
    takipYetkili,
    bayrakRengi,
    ciktiAlindi,
    notArama,
    onayciAdi,
    talepEdenAdi,
    start,
    end,
  ]);

  /*
   * Talepleri getir
   */

  async function loadData() {
    const currentRequest = ++requestId.current;
    setLoading(true);
    setLoadError("");
    setTakipUyarisi("");
    let timer;

    try {
      const response = await Promise.race([
        getDataAsync(endpoint),
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error("API 30 saniye içinde yanıt vermedi.")), 30000);
        }),
      ]);
      if (currentRequest !== requestId.current) return;
      const normalizedResponse = normalizePagedResponse(response);
      setTakipUyarisi(response?.takipUyarisi ?? response?.TakipUyarisi ?? "");

      setItems(normalizedResponse.items);
      setTotalPages(normalizedResponse.totalPages);
      setTotalCount(normalizedResponse.totalCount);
    } catch (error) {
      console.error(
        "DetayliTaleplerRaporu GET hata:",
        error
      );

      if (currentRequest !== requestId.current) return;
      const status = error?.response?.status;
      setLoadError(status ? `API hatası (HTTP ${status}).` : error?.message || "API isteği başarısız.");
    } finally {
      clearTimeout(timer);
      if (currentRequest === requestId.current) setLoading(false);
    }
  }

  /*
   * Site listesini getir
   */

  useEffect(() => {
    let cancelled = false;

    async function loadSites() {
      try {
        const siteResponse = await getDataAsync(
          "SiteAptEvControllerSet/sites"
        );

        if (cancelled) {
          return;
        }

        setSites(
          Array.isArray(siteResponse)
            ? siteResponse
            : []
        );
      } catch (error) {
        console.error(
          "SITES FETCH ERROR:",
          error
        );

        if (!cancelled) {
          setSites([]);
        }
      }
    }

    loadSites();

    return () => {
      cancelled = true;
    };
  }, []);

  /*
   * Endpoint değiştiğinde veriyi yeniden getir
   */

  useEffect(() => {
    loadData();
    return () => { requestId.current++; };

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [endpoint]);

  /*
   * Filtreleri sıfırla
   */

  const resetFilters = () => {
    const defaultRange = getDefaultRange();

    setSiteId("");
    setTalepCinsi("");
    setTeknikTalep("");

    setSatinAlindi("");
    setTamamlandi("");
    setBayrakRengi("");
    setCiktiAlindi("");

    setTalepNo("");
    setNotArama("");
    setOnayciAdi("");
    setTalepEdenAdi("");

    setStart(defaultRange.startDate);
    setEnd(defaultRange.endDate);

    setPage(1);
  };

  /*
   * Manuel yenileme
   */

  const refresh = async () => {
    await loadData();
  };

  return (
    <div className="space-y-1 bg-zinc-50/70 p-1 sm:p-1.5 dark:bg-zinc-950/40">
      <div className="flex flex-col gap-0.5 rounded-lg border border-zinc-200 bg-white p-1.5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        {/* Başlık ve butonlar */}
        <div className="flex flex-col gap-0.5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="text-base font-semibold tracking-tight text-zinc-800 dark:text-zinc-100">
              Detaylı Talepler Raporu
            </div>

            <div className="mt-0 text-[11px] tabular-nums text-zinc-500 dark:text-zinc-400">
              {totalCount} kayıt • Sayfa: {page}/{totalPages}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-start gap-1 lg:justify-end">
            

            <SonYorumOzetMiniPanel take={50} stickyTop={8} />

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


          </div>
        </div>

        {/* Kompakt arama alanı */}
        <div className="flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50/60 p-0.5 dark:border-blue-900/60 dark:bg-blue-950/20">
          <div className="min-w-0 flex-1">

            <div className="relative">
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-blue-500"><circle cx="11" cy="11" r="7"/><path d="m16 16 4 4" strokeLinecap="round"/></svg>
              <input id="notArama" aria-label="Not, açıklama veya yorumlarda ara" type="text" value={notArama}
                onChange={(event) => { setNotArama(event.target.value); setPage(1); }}
                placeholder="Not, açıklama veya yorumlarda kelime ara..."
                className="h-8 w-full rounded-lg border border-blue-200 bg-white pl-9 pr-9 text-sm text-zinc-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-blue-900 dark:bg-zinc-950 dark:text-zinc-100" />
              {notArama && <button type="button" aria-label="Aramayı temizle" onClick={() => { setNotArama(""); setPage(1); }} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800">×</button>}
            </div>
          </div>

        </div>

        {/* Kompakt filtre alanı */}
        <div className="grid grid-cols-2 gap-1 sm:grid-cols-3 xl:grid-cols-5">
          {/* Talep numarası */}
          <div className="min-w-0 flex flex-col gap-0.5">
            <label className="text-[10px] font-medium leading-tight text-zinc-500 dark:text-zinc-400">
              Talep No Ara
            </label>
            <input
              type="text"
              value={talepNo}
              onChange={(event) => {
                setTalepNo(event.target.value);
                setPage(1);
              }}
              placeholder="Talep numarası..."
              title="Talep numarası aramasında tarih filtresi uygulanmaz."
              className="h-7 w-full min-w-0 rounded-lg border border-zinc-200 bg-zinc-50/70 px-2 text-xs outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-500/10 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
            />
          </div>

          {/* Site */}
          <div className="min-w-0 flex flex-col gap-0.5">
            <label className="text-[10px] font-medium leading-tight text-zinc-500 dark:text-zinc-400">
              Site
            </label>

            <select
              value={siteId}
              onChange={(event) => {
                setSiteId(event.target.value);
                setPage(1);
              }}
              className="h-7 w-full min-w-0 rounded-lg border border-zinc-200 bg-zinc-50/70 px-2 text-xs outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-500/10 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
            >
              <option value="">Tümü</option>

              {[...sites]
                .sort((a, b) => {
                  const nameA = a.ad ?? a.Ad ?? "";
                  const nameB = b.ad ?? b.Ad ?? "";

                  return nameA.localeCompare(nameB, "tr", {
                    sensitivity: "base",
                  });
                })
                .map((site) => {
                  const currentSiteId = site.id ?? site.Id;

                  const currentSiteName =
                    site.ad ?? site.Ad ?? `Site #${currentSiteId}`;

                  return (
                    <option key={currentSiteId} value={currentSiteId}>
                      {currentSiteName}
                    </option>
                  );
                })}
            </select>
          </div>

          {/* Talep cinsi */}
          <div className="min-w-0 flex flex-col gap-0.5">
            <label className="text-[10px] font-medium leading-tight text-zinc-500 dark:text-zinc-400">
              Talep Cinsi
            </label>

            <select
              value={talepCinsi}
              onChange={(event) => {
                setTalepCinsi(event.target.value);
                setPage(1);
              }}
              className="h-7 w-full min-w-0 rounded-lg border border-zinc-200 bg-zinc-50/70 px-2 text-xs outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-500/10 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
            >
              <option value="">Tümü</option>

              {TALEP_CINSI_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          {/* Başlangıç tarihi */}
          <div className="min-w-0 flex flex-col gap-0.5">
            <label className="text-[10px] font-medium leading-tight text-zinc-500 dark:text-zinc-400">
              Başlangıç
            </label>

            <input
              type="date"
              value={start}
              max={end || undefined}
              onChange={(event) => {
                setStart(event.target.value);
                setPage(1);
              }}
              className="h-7 w-full min-w-0 rounded-lg border border-zinc-200 bg-zinc-50/70 px-2 text-xs outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-500/10 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
            />
          </div>

          {/* Bitiş tarihi */}
          <div className="min-w-0 flex flex-col gap-0.5">
            <label className="text-[10px] font-medium leading-tight text-zinc-500 dark:text-zinc-400">
              Bitiş
            </label>

            <input
              type="date"
              value={end}
              min={start || undefined}
              onChange={(event) => {
                setEnd(event.target.value);
                setPage(1);
              }}
              className="h-7 w-full min-w-0 rounded-lg border border-zinc-200 bg-zinc-50/70 px-2 text-xs outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-500/10 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
            />
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-start gap-1 border-t border-zinc-100 pt-1 dark:border-zinc-800">
      {takipYetkili && (
        <div className="flex flex-wrap items-center gap-1">
          <span className="mr-1 text-[10px] font-semibold text-zinc-500">Takip</span>
          <button type="button" onClick={() => { setBayrakRengi(""); setPage(1); }}
            className={`rounded-md border px-2 py-1 text-[11px] ${bayrakRengi === "" ? "border-blue-500 bg-blue-50 dark:bg-zinc-800" : "border-zinc-300 dark:border-zinc-700"}`}>
            Tümü
          </button>
          {BAYRAK_RENKLERI.map(({ value, label }) => (
            <button key={value} type="button" title={label} aria-label={label}
              aria-pressed={bayrakRengi === String(value)}
              onClick={() => { setBayrakRengi(old => old === String(value) ? "" : String(value)); setPage(1); }}
              className={`rounded-md border p-0.5 ${bayrakRengi === String(value) ? "border-blue-500 bg-blue-50 dark:bg-zinc-800" : "border-zinc-300 dark:border-zinc-700"}`}>
              <BayrakIcon renk={value} size={16} />
            </button>
          ))}
          <span className="mx-1 h-5 w-px bg-zinc-200 dark:bg-zinc-700" aria-hidden="true" />
          {[{ value: "true", label: "Çıktı alındı" }, { value: "false", label: "Çıktı alınmadı" }].map(({ value, label }) => (
            <button
              key={value}
              type="button"
              title={label}
              aria-label={label}
              aria-pressed={ciktiAlindi === value}
              onClick={() => { setCiktiAlindi(old => old === value ? "" : value); setPage(1); }}
              className={`rounded-md border p-0.5 transition hover:bg-zinc-100 dark:hover:bg-zinc-800 ${ciktiAlindi === value ? "border-blue-500 bg-blue-50 ring-1 ring-blue-500 dark:bg-zinc-800" : "border-zinc-300 dark:border-zinc-700"}`}
            >
              <YaziciIcon aktif={value === "true"} size={16} />
            </button>
          ))}
        </div>
      )}

          <button type="button" onClick={refresh} disabled={loading} aria-label="Talepleri yenile" title="Mevcut filtrelerle talepleri yenile" className="inline-flex h-7 shrink-0 items-center justify-center gap-1 rounded-md bg-blue-600 px-2 text-xs font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}><path d="M20 7v5h-5M4 17v-5h5"/><path d="M6 8a7 7 0 0 1 12-2l2 6M4 12l2 6a7 7 0 0 0 12-2"/></svg>
            <span>{loading ? "Yükleniyor" : "Yenile"}</span>
          </button>

          <button type="button" aria-expanded={gelismisAcik} onClick={() => setGelismisAcik(v => !v)} className="ml-auto inline-flex items-center gap-2 rounded-lg border border-zinc-200 px-2 py-1 text-[11px] font-medium text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M4 7h16M4 12h16M4 17h16"/><circle cx="8" cy="7" r="2" fill="currentColor"/><circle cx="16" cy="12" r="2" fill="currentColor"/><circle cx="10" cy="17" r="2" fill="currentColor"/></svg>
            Diğer filtreler
            {[satinAlindi, tamamlandi, onayciAdi, talepEdenAdi, teknikTalep].filter(Boolean).length > 0 && <span className="rounded-full bg-blue-100 px-1.5 text-blue-700">{[satinAlindi, tamamlandi, onayciAdi, talepEdenAdi, teknikTalep].filter(Boolean).length}</span>}
            <span aria-hidden="true">{gelismisAcik ? "−" : "+"}</span>
          </button>
        </div>
        {gelismisAcik && (
          <div className="grid grid-cols-2 gap-1 rounded-lg bg-zinc-50 p-1 sm:grid-cols-3 xl:grid-cols-5 dark:bg-zinc-950/60">
          {/* Satın alma durumu */}
          <div className="min-w-0 flex flex-col gap-0.5">
            <label className="text-[10px] font-medium leading-tight text-zinc-500 dark:text-zinc-400">
              Satın Alma Durumu
            </label>

            <select
              value={satinAlindi}
              onChange={(event) => {
                setSatinAlindi(event.target.value);
                setPage(1);
              }}
              className="h-7 w-full min-w-0 rounded-lg border border-zinc-200 bg-zinc-50/70 px-2 text-xs outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-500/10 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
            >
              {SATIN_ALMA_DURUM_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          {/* Tamamlanma durumu */}
          <div className="min-w-0 flex flex-col gap-0.5">
            <label className="text-[10px] font-medium leading-tight text-zinc-500 dark:text-zinc-400">
              Tamamlanma Durumu
            </label>

            <select
              value={tamamlandi}
              onChange={(event) => {
                setTamamlandi(event.target.value);
                setPage(1);
              }}
              className="h-7 w-full min-w-0 rounded-lg border border-zinc-200 bg-zinc-50/70 px-2 text-xs outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-500/10 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
            >
              {TAMAMLANMA_DURUM_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          {/* Onaycı */}
          <div className="min-w-0 flex flex-col gap-0.5">
            <label className="text-[10px] font-medium leading-tight text-zinc-500 dark:text-zinc-400">
              Onaycı Ara
            </label>

            <input
              type="text"
              value={onayciAdi}
              onChange={(event) => {
                setOnayciAdi(event.target.value);
                setPage(1);
              }}
              placeholder="Onaycı adı..."
              className="h-7 w-full min-w-0 rounded-lg border border-zinc-200 bg-zinc-50/70 px-2 text-xs outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-500/10 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
            />
          </div>

          {/* Talebi açan */}
          <div className="min-w-0 flex flex-col gap-0.5">
            <label className="text-[10px] font-medium leading-tight text-zinc-500 dark:text-zinc-400">
              Talebi Açan Ara
            </label>

            <input
              type="text"
              value={talepEdenAdi}
              onChange={(event) => {
                setTalepEdenAdi(event.target.value);
                setPage(1);
              }}
              placeholder="Talebi açan kişi..."
              className="h-7 w-full min-w-0 rounded-lg border border-zinc-200 bg-zinc-50/70 px-2 text-xs outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-500/10 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
            />
          </div>

          <div className="min-w-0 flex flex-col gap-0.5">
            <label className="text-[10px] font-medium text-zinc-500">Teknik Talep</label>
            <select value={teknikTalep} onChange={e => { setTeknikTalep(e.target.value); setPage(1); }} className="h-7 w-full min-w-0 rounded-lg border border-zinc-200 bg-zinc-50/70 px-2 text-xs outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-500/10 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100">
              {TEKNIK_TALEP_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>
          </div>
        )}
      </div>

      {/* Liste başlığı ve sayfalama */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="text-[12px] font-semibold text-zinc-800 dark:text-zinc-100">
            Talepler
          </div>

          {loading && (
            <span className="text-[10px] leading-none text-zinc-500 dark:text-zinc-400">
              Yükleniyor…
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={loading || page <= 1}
            onClick={() =>
              setPage((currentPage) => Math.max(1, currentPage - 1))
            }
            className="rounded-md border border-zinc-300 bg-white px-2 py-1 text-[11px] font-semibold text-zinc-700 disabled:cursor-not-allowed disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
          >
            ◀ Önceki
          </button>

          <span className="min-w-[55px] text-center text-[11px] text-zinc-500 dark:text-zinc-400">
            {page} / {totalPages}
          </span>

          <button
            type="button"
            disabled={loading || page >= totalPages}
            onClick={() =>
              setPage((currentPage) => Math.min(totalPages, currentPage + 1))
            }
            className="rounded-md border border-zinc-300 bg-white px-2 py-1 text-[11px] font-semibold text-zinc-700 disabled:cursor-not-allowed disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
          >
            Sonraki ▶
          </button>
        </div>
      </div>

      {/* Sonuç bulunamadı */}
      {takipUyarisi && <div role="alert" className="text-amber-600 text-sm">{takipUyarisi}</div>}
      {loadError && (
        <div role="alert" className="rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-700">
          {loadError} — Yenile butonu ile tekrar deneyebilirsiniz.
        </div>
      )}
      {!loading && !loadError && items.length === 0 && (
        <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-6 text-center text-sm text-zinc-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400">
          Seçilen filtrelere uygun talep bulunamadı.
        </div>
      )}

      {/* Talep kartları */}
      {items.length > 0 && (
        <YoneticiRaporuDetayliTalepCard
          takipYetkili={takipYetkili}
          data={items}
          page={page}
          pageSize={pageSize}
        />
      )}
    </div>
  );
}