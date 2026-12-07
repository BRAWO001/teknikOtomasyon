
import { useEffect, useMemo, useState, useRef } from "react";
import { useRouter } from "next/router";
import { getDataAsync } from "@/utils/apiService";
import { getCookie as getClientCookie } from "@/utils/cookieService";

// =========================================================
// HELPER FUNCTIONS
// =========================================================

function pick(obj, ...keys) {
  for (const k of keys) {
    if (obj && obj[k] !== undefined && obj[k] !== null) {
      return obj[k];
    }
  }

  return undefined;
}

function safeText(v) {
  if (v === null || v === undefined) return "-";

  const s = String(v).trim();

  return s.length ? s : "-";
}

function formatDateTR(iso) {
  if (!iso) return "-";

  try {
    const date = new Date(iso);

    if (Number.isNaN(date.getTime())) return "-";

    return date.toLocaleString("tr-TR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "-";
  }
}

// =========================================================
// RESPONSE NORMALIZE
// =========================================================

function normalizeList(arr) {
  if (!Array.isArray(arr)) return [];

  return arr.map((x) => ({
    id: pick(x, "id", "Id") ?? null,

    personelId:
      pick(x, "personelId", "PersonelId") ?? null,

    tarih:
      pick(x, "tarih", "Tarih") ?? null,

    personelAdSoyad:
      pick(x, "personelAdSoyad", "PersonelAdSoyad") ?? "",

    gorevi:
      pick(x, "gorevi", "Gorevi") ?? "",

    bagliOlduguBirimProje:
      pick(
        x,
        "bagliOlduguBirimProje",
        "BagliOlduguBirimProje"
      ) ?? "",

    duzenlemeDurumu:
      pick(x, "duzenlemeDurumu", "DuzenlemeDurumu") === true,

    konuSayisi:
      Number(pick(x, "konuSayisi", "KonuSayisi") ?? 0),

    talepOneriSayisi:
      Number(
        pick(x, "talepOneriSayisi", "TalepOneriSayisi") ?? 0
      ),

    yorumSayisi:
      Number(pick(x, "yorumSayisi", "YorumSayisi") ?? 0),

    yoneticiSayisi:
      Number(pick(x, "yoneticiSayisi", "YoneticiSayisi") ?? 0),

    yoneticiler:
      Array.isArray(pick(x, "yoneticiler", "Yoneticiler"))
        ? pick(x, "yoneticiler", "Yoneticiler")
        : [],
  }));
}

// =========================================================
// DÜZENLEME DURUMU
// =========================================================

function DuzenlemePill({ ok }) {
  return (
    <span
      className={`whitespace-nowrap rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
        ok
          ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-900/25 dark:text-emerald-200"
          : "border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-900/25 dark:text-red-200"
      }`}
    >
      {ok ? "Açık" : "Kapalı"}
    </span>
  );
}

// =========================================================
// ORTAK CLASS TANIMLARI
// =========================================================

const INPUT_CLASS =
  "h-9 w-full rounded-md border border-zinc-300 bg-white px-2 text-[12px] outline-none focus:border-blue-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100";

const BUTTON_CLASS =
  "rounded-md border border-zinc-300 bg-white px-3 py-2 text-[12px] font-semibold text-zinc-700 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800";

// =========================================================
// PAGE
// =========================================================

export default function GunlukRaporIndexPage() {
  const router = useRouter();

  // =======================================================
  // OTURUM
  // =======================================================

  const [authReady, setAuthReady] = useState(false);

  // =======================================================
  // LİSTE
  // =======================================================

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");

  const [refreshKey, setRefreshKey] = useState(0);

  const requestId = useRef(0);

  // =======================================================
  // PAGINATION
  // =======================================================

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  // =======================================================
  // FİLTRELER
  // =======================================================

  const [search, setSearch] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  // =======================================================
  // OTURUM KONTROLÜ
  // Personel ID endpoint'e gönderilmiyor.
  // =======================================================

  useEffect(() => {
    if (!router.isReady) return;

    try {
      const raw = getClientCookie("PersonelUserInfo");

      if (!raw) {
        router.replace("/");
        return;
      }

      const parsed = JSON.parse(raw);
      const personel = parsed?.personel ?? parsed;

      const personelId = pick(personel, "id", "Id");

      if (!personelId) {
        router.replace("/");
        return;
      }

      setAuthReady(true);
    } catch (error) {
      console.error("PersonelUserInfo parse error:", error);

      router.replace("/");
    }
  }, [router]);

  // =======================================================
  // ENDPOINT
  // Tüm günlük raporlar
  // =======================================================

  const endpoint = useMemo(() => {
    if (!authReady) return "";

    const qs = new URLSearchParams();

    qs.set("page", String(page));
    qs.set("pageSize", String(pageSize));

    if (startDate) {
      qs.set("startDate", startDate);
    }

    if (endDate) {
      qs.set("endDate", endDate);
    }

    if (search.trim()) {
      qs.set("search", search.trim());
    }

    return `gunlukRapor/tum-raporlar?${qs.toString()}`;
  }, [
    authReady,
    page,
    pageSize,
    startDate,
    endDate,
    search,
  ]);

  // =======================================================
  // RAPORLARI GETİR
  // Server-Side Pagination
  // =======================================================

  useEffect(() => {
    if (!endpoint) return;

    const currentRequestId = ++requestId.current;

    setLoading(true);
    setErr("");

    if (startDate && endDate && startDate > endDate) {
      setItems([]);
      setTotalCount(0);
      setTotalPages(1);
      setErr("Başlangıç tarihi bitiş tarihinden büyük olamaz.");
      setLoading(false);

      return;
    }

    const timer = setTimeout(async () => {
      try {
        const response = await getDataAsync(endpoint);

        // Eski isteklerin yeni verileri ezmesini engelle
        if (currentRequestId !== requestId.current) return;

        const list = normalizeList(
          pick(response, "items", "Items")
        );

        const responseTotalCount = Number(
          pick(response, "totalCount", "TotalCount") ?? 0
        );

        const responseTotalPages = Math.max(
          1,
          Number(
            pick(response, "totalPages", "TotalPages") ?? 1
          )
        );

        const responsePage = Math.max(
          1,
          Number(pick(response, "page", "Page") ?? page)
        );

        setItems(list);
        setTotalCount(responseTotalCount);
        setTotalPages(responseTotalPages);
        setPage(responsePage);
      } catch (error) {
        if (currentRequestId !== requestId.current) return;

        console.error("GUNLUK RAPOR LIST ERROR:", error);

        setItems([]);
        setTotalCount(0);
        setTotalPages(1);

        const status = error?.response?.status;
        const data = error?.response?.data;

        setErr(
          typeof data === "string"
            ? data
            : status
              ? `Liste alınamadı (HTTP ${status}).`
              : "Günlük raporlar alınamadı."
        );
      } finally {
        if (currentRequestId === requestId.current) {
          setLoading(false);
        }
      }
    }, 300);

    return () => {
      clearTimeout(timer);
      requestId.current++;
    };
  }, [
    endpoint,
    refreshKey,
    page,
    startDate,
    endDate,
  ]);

  // =======================================================
  // SAYFA NUMARALARI
  // Maksimum 5 adet numaralı buton
  // =======================================================

  const pageNumbers = useMemo(() => {
    const maxVisible = 5;

    let start = Math.max(
      1,
      page - Math.floor(maxVisible / 2)
    );

    let end = Math.min(
      totalPages,
      start + maxVisible - 1
    );

    start = Math.max(
      1,
      end - maxVisible + 1
    );

    return Array.from(
      { length: end - start + 1 },
      (_, i) => start + i
    );
  }, [page, totalPages]);

  // =======================================================
  // PAGINATION ACTIONS
  // =======================================================

  const changePage = (newPage) => {
    if (loading || err) return;

    const target = Math.max(
      1,
      Math.min(newPage, totalPages)
    );

    setPage(target);
  };

  const changePageSize = (value) => {
    setPage(1);
    setPageSize(Number(value));
  };

  // =======================================================
  // FİLTRE ACTIONS
  // =======================================================

  const resetFilters = () => {
    setSearch("");
    setStartDate("");
    setEndDate("");
    setPage(1);
  };

  const refresh = () => {
    setRefreshKey((prev) => prev + 1);
  };

  // =======================================================
  // GÖSTERİLEN KAYIT ARALIĞI
  // =======================================================

  const firstRecord =
    totalCount > 0 && items.length > 0
      ? (page - 1) * pageSize + 1
      : 0;

  const lastRecord =
    totalCount > 0 && items.length > 0
      ? Math.min(
          (page - 1) * pageSize + items.length,
          totalCount
        )
      : 0;

  // =======================================================
  // RENDER
  // =======================================================

  return (
    <div className="space-y-3 p-3">

      {/* =================================================
          BAŞLIK VE FİLTRE PANELİ
      ================================================= */}

      <div className="rounded-xl border border-zinc-200 bg-white p-3 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">

        {/* Başlık ve aksiyonlar */}

        <div className="flex flex-wrap items-start justify-between gap-3">

          <div>
            <div className="text-sm font-semibold text-zinc-800 dark:text-zinc-100">
              Tüm Günlük Raporlar
            </div>

            <div className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
              Personeller tarafından oluşturulan tüm günlük raporlar
            </div>

            <div className="mt-1 text-[11px] font-medium text-zinc-600 dark:text-zinc-300">
              {totalCount} kayıt • Sayfa {page}/{totalPages}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">

            <button
              type="button"
              onClick={() => router.back()}
              className={BUTTON_CLASS}
            >
              ← Geri
            </button>

            <button
              type="button"
              onClick={() => router.push("/")}
              className="rounded-md bg-blue-600 px-3 py-2 text-[12px] font-semibold text-white hover:bg-blue-700"
            >
              Ana Sayfa
            </button>

            <button
              type="button"
              onClick={resetFilters}
              className={BUTTON_CLASS}
            >
              Filtreleri Sıfırla
            </button>

            <button
              type="button"
              onClick={refresh}
              disabled={loading}
              className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-[12px] font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-50 dark:border-emerald-900 dark:bg-emerald-900/30 dark:text-emerald-200"
            >
              {loading ? "Yükleniyor..." : "↻ Yenile"}
            </button>

          </div>
        </div>

        {/* =================================================
            FİLTRELER
        ================================================= */}

        <div className="mt-4 grid grid-cols-1 gap-2 md:grid-cols-6">

          {/* Başlangıç tarihi */}

          <div className="flex flex-col gap-1 md:col-span-1">
            <label className="text-[11px] text-zinc-500 dark:text-zinc-400">
              Başlangıç Tarihi
            </label>

            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setPage(1);
                setStartDate(e.target.value);
              }}
              className={INPUT_CLASS}
            />
          </div>

          {/* Bitiş tarihi */}

          <div className="flex flex-col gap-1 md:col-span-1">
            <label className="text-[11px] text-zinc-500 dark:text-zinc-400">
              Bitiş Tarihi
            </label>

            <input
              type="date"
              value={endDate}
              onChange={(e) => {
                setPage(1);
                setEndDate(e.target.value);
              }}
              className={INPUT_CLASS}
            />
          </div>

          {/* Arama */}

          <div className="flex flex-col gap-1 md:col-span-3">
            <label className="text-[11px] text-zinc-500 dark:text-zinc-400">
              Rapor Ara
            </label>

            <input
              type="text"
              value={search}
              onChange={(e) => {
                setPage(1);
                setSearch(e.target.value);
              }}
              placeholder="Personel / görev / birim / yönetici / rapor no"
              className={INPUT_CLASS}
            />
          </div>

          {/* Sayfa başına kayıt */}

          <div className="flex flex-col gap-1 md:col-span-1">
            <label className="text-[11px] text-zinc-500 dark:text-zinc-400">
              Gösterilecek Kayıt
            </label>

            <select
              value={pageSize}
              onChange={(e) => changePageSize(e.target.value)}
              className={INPUT_CLASS}
            >
              <option value={10}>10 Kayıt</option>
              <option value={25}>25 Kayıt</option>
              <option value={50}>50 Kayıt</option>
              <option value={100}>100 Kayıt</option>
            </select>
          </div>

        </div>

        {/* Hata mesajı */}

        {err && (
          <div className="mt-3 rounded-md border border-red-300 bg-red-50 px-3 py-2 text-[12px] text-red-700 dark:border-red-800 dark:bg-red-900/20 dark:text-red-200">
            {err}
          </div>
        )}

      </div>

      {/* =================================================
          RAPOR TABLOSU
      ================================================= */}

      <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">

        {/* Tablo başlığı */}

        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 px-4 py-3 dark:border-zinc-800">

          <div className="text-[12px] font-semibold text-zinc-800 dark:text-zinc-100">
            Günlük Raporlar
          </div>

          <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
            Toplam: {totalCount} kayıt
          </div>

        </div>

        {/* Tablo */}

        <div className="overflow-x-auto">

          <table className="w-full min-w-[1100px] border-collapse text-[12px]">

            <thead className="bg-zinc-100 dark:bg-zinc-800">
              <tr>
                {[
                  "Rapor No",
                  "Tarih",
                  "Raporu Giren",
                  "Görevi",
                  "Birim / Proje",
                  "Konu",
                  "Talep / Öneri",
                  "Yorum",
                  "Yönetici",
                  "Düzenleme",
                ].map((header) => (
                  <th
                    key={header}
                    className="whitespace-nowrap px-3 py-2.5 text-left font-semibold text-zinc-700 dark:text-zinc-200"
                  >
                    {header}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>

              {/* RAPOR SATIRLARI */}

              {!loading &&
                !err &&
                items.map((r, index) => (
                  <tr
                    key={r.id ?? index}
                    onClick={() =>
                      router.push(`/gunlukRapor/${r.id}`)
                    }
                    title="Rapor detayına git"
                    className="cursor-pointer border-t border-zinc-100 transition-colors hover:bg-blue-50/60 dark:border-zinc-800 dark:hover:bg-zinc-800/50"
                  >

                    {/* Rapor No */}

                    <td className="whitespace-nowrap px-3 py-2.5">
                      <span className="rounded-full border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-[10px] font-semibold text-zinc-700 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200">
                        #{safeText(r.id)}
                      </span>
                    </td>

                    {/* Tarih */}

                    <td className="whitespace-nowrap px-3 py-2.5">
                      {formatDateTR(r.tarih)}
                    </td>

                    {/* Personel */}

                    <td className="px-3 py-2.5 font-semibold text-zinc-800 dark:text-zinc-100">
                      {safeText(r.personelAdSoyad)}
                    </td>

                    {/* Görev */}

                    <td className="px-3 py-2.5 text-zinc-600 dark:text-zinc-300">
                      {safeText(r.gorevi)}
                    </td>

                    {/* Birim / Proje */}

                    <td className="px-3 py-2.5 text-zinc-600 dark:text-zinc-300">
                      {safeText(r.bagliOlduguBirimProje)}
                    </td>

                    {/* Konu sayısı */}

                    <td className="whitespace-nowrap px-3 py-2.5">
                      <span className="rounded-full border border-sky-200 bg-sky-50 px-2 py-0.5 text-[10px] font-semibold text-sky-700 dark:border-sky-900 dark:bg-sky-900/25 dark:text-sky-200">
                        {r.konuSayisi}
                      </span>
                    </td>

                    {/* Talep / Öneri */}

                    <td className="whitespace-nowrap px-3 py-2.5">
                      <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700 dark:border-indigo-900 dark:bg-indigo-900/25 dark:text-indigo-200">
                        {r.talepOneriSayisi}
                      </span>
                    </td>

                    {/* Yorum */}

                    <td className="whitespace-nowrap px-3 py-2.5">
                      <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:border-amber-900 dark:bg-amber-900/25 dark:text-amber-200">
                        {r.yorumSayisi}
                      </span>
                    </td>

                    {/* Yönetici */}

                    <td className="whitespace-nowrap px-3 py-2.5">
                      <span
                        title={
                          r.yoneticiler
                            .map((y) => {
                              const p =
                                y?.secilenYonetici ??
                                y?.SecilenYonetici;

                              const ad =
                                pick(p, "ad", "Ad") ?? "";

                              const soyad =
                                pick(p, "soyad", "Soyad") ?? "";

                              return `${ad} ${soyad}`.trim();
                            })
                            .filter(Boolean)
                            .join(", ") || "Yönetici atanmamış"
                        }
                        className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:border-emerald-900 dark:bg-emerald-900/25 dark:text-emerald-200"
                      >
                        {r.yoneticiSayisi}
                      </span>
                    </td>

                    {/* Düzenleme durumu */}

                    <td className="whitespace-nowrap px-3 py-2.5">
                      <DuzenlemePill ok={r.duzenlemeDurumu} />
                    </td>

                  </tr>
                ))}

              {/* YÜKLENİYOR */}

              {loading && (
                <tr>
                  <td
                    colSpan={10}
                    className="px-3 py-14 text-center text-zinc-500 dark:text-zinc-400"
                  >
                    <div className="flex flex-col items-center gap-3">

                      <div className="h-6 w-6 animate-spin rounded-full border-2 border-zinc-200 border-t-blue-600 dark:border-zinc-700 dark:border-t-blue-400" />

                      <span>
                        Günlük raporlar yükleniyor...
                      </span>

                    </div>
                  </td>
                </tr>
              )}

              {/* KAYIT BULUNAMADI */}

              {!loading && !err && items.length === 0 && (
                <tr>
                  <td
                    colSpan={10}
                    className="px-3 py-14 text-center text-zinc-500 dark:text-zinc-400"
                  >
                    Kriterlere uygun günlük rapor bulunamadı.
                  </td>
                </tr>
              )}

              {/* HATA */}

              {!loading && err && (
                <tr>
                  <td
                    colSpan={10}
                    className="px-3 py-10 text-center text-red-500"
                  >
                    Rapor listesi görüntülenemedi.
                  </td>
                </tr>
              )}

            </tbody>
          </table>
        </div>

        {/* =================================================
            PAGINATION
        ================================================= */}

        <div className="flex flex-col gap-3 border-t border-zinc-200 px-4 py-3 dark:border-zinc-800 lg:flex-row lg:items-center lg:justify-between">

          {/* Kayıt bilgisi */}

          <div className="text-[11px] text-zinc-500 dark:text-zinc-400">

            {loading ? (
              "Kayıtlar yükleniyor..."
            ) : (
              <>
                Toplam{" "}
                <span className="font-semibold text-zinc-700 dark:text-zinc-200">
                  {totalCount}
                </span>{" "}
                kayıttan{" "}
                <span className="font-semibold text-zinc-700 dark:text-zinc-200">
                  {firstRecord} - {lastRecord}
                </span>{" "}
                arası gösteriliyor.
              </>
            )}

          </div>

          {/* Sayfa geçiş butonları */}

          <div className="flex flex-wrap items-center justify-center gap-1">

            {/* İlk sayfa */}

            <button
              type="button"
              title="İlk sayfa"
              disabled={loading || !!err || page <= 1}
              onClick={() => changePage(1)}
              className={BUTTON_CLASS}
            >
              «
            </button>

            {/* Önceki sayfa */}

            <button
              type="button"
              disabled={loading || !!err || page <= 1}
              onClick={() => changePage(page - 1)}
              className={BUTTON_CLASS}
            >
              ‹ Önceki
            </button>

            {/* Sayfa numaraları */}

            {pageNumbers.map((pageNumber) => (
              <button
                key={pageNumber}
                type="button"
                aria-current={
                  page === pageNumber ? "page" : undefined
                }
                disabled={loading || !!err}
                onClick={() => changePage(pageNumber)}
                className={`min-w-[34px] rounded-md border px-3 py-2 text-[12px] font-semibold transition-colors disabled:opacity-50 ${
                  page === pageNumber
                    ? "border-blue-600 bg-blue-600 text-white"
                    : "border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                }`}
              >
                {pageNumber}
              </button>
            ))}

            {/* Sonraki sayfa */}

            <button
              type="button"
              disabled={
                loading || !!err || page >= totalPages
              }
              onClick={() => changePage(page + 1)}
              className={BUTTON_CLASS}
            >
              Sonraki ›
            </button>

            {/* Son sayfa */}

            <button
              type="button"
              title="Son sayfa"
              disabled={
                loading || !!err || page >= totalPages
              }
              onClick={() => changePage(totalPages)}
              className={BUTTON_CLASS}
            >
              »
            </button>

          </div>

          {/* Aktif sayfa bilgisi */}

          <div className="text-center text-[11px] text-zinc-500 dark:text-zinc-400">

            Sayfa{" "}

            <span className="font-semibold text-zinc-700 dark:text-zinc-200">
              {page}
            </span>

            {" / "}

            {totalPages}

          </div>

        </div>

      </div>
    </div>
  );
}
