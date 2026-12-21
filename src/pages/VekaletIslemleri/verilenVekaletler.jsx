
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/router";
import { getDataAsync } from "@/utils/apiService";
import { roleGuard } from "@/utils/roleGuard";

export const getServerSideProps = (ctx) =>
  roleGuard(ctx, { allow: [40, 90], redirectTo: "/" });

const ENDPOINT = "vekalet/verilen-vekaletler";

const inputClass =
  "h-9 w-full rounded-md border border-zinc-300 bg-white px-2 text-[12px] outline-none focus:border-sky-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100";

const buttonClass =
  "cursor-pointer rounded-md border border-zinc-300 bg-white px-3 py-2 text-[11px] font-semibold text-zinc-700 hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800";

function safeText(value) {
  return String(value ?? "").trim() || "-";
}

function normalizeText(value) {
  return String(value ?? "")
    .trim()
    .toLocaleLowerCase("tr-TR");
}

function formatDate(value) {
  if (!value) return "-";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "-";

  return date.toLocaleString("tr-TR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Istanbul",
  });
}

function getAdSoyad(kisi) {
  return (
    [kisi?.ad, kisi?.soyad]
      .filter(Boolean)
      .join(" ")
      .trim() ||
    kisi?.firmaAdi ||
    "-"
  );
}

function getBolumMetni(bolum) {
  return [
    bolum?.blokAdi ? `${bolum.blokAdi} Blok` : "",
    bolum?.daireNo ? `Daire: ${bolum.daireNo}` : "",
    bolum?.bagimsizBolumNo
      ? `BB: ${bolum.bagimsizBolumNo}`
      : "",
  ]
    .filter(Boolean)
    .join(" / ") || "-";
}

function SummaryCard({ title, value, color = "" }) {
  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-3 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
      <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
        {title}
      </div>

      <div className={`mt-1 text-2xl font-bold ${color}`}>
        {value}
      </div>
    </div>
  );
}

export default function VerilenVekaletlerPage() {
  const router = useRouter();

  // =====================================
  // STATE
  // =====================================

  const [sites, setSites] = useState([]);
  const [toplantilar, setToplantilar] = useState([]);
  const [items, setItems] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [siteId, setSiteId] = useState("");
  const [toplantiId, setToplantiId] = useState("");
  const [aktifMi, setAktifMi] = useState("");

  const [arama, setArama] = useState("");
  const [blok, setBlok] = useState("");

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  const [refreshKey, setRefreshKey] = useState(0);
  const [selectedItem, setSelectedItem] = useState(null);

  // =====================================
  // ENDPOINT
  // =====================================

  const endpoint = useMemo(() => {
    const params = new URLSearchParams();

    if (siteId) params.set("siteId", siteId);

    if (toplantiId)
      params.set("toplantiId", toplantiId);

    if (aktifMi !== "")
      params.set("aktifMi", aktifMi);

    const query = params.toString();

    return query ? `${ENDPOINT}?${query}` : ENDPOINT;
  }, [siteId, toplantiId, aktifMi]);

  // =====================================
  // GET DATA
  // =====================================

  useEffect(() => {
    let cancelled = false;

    const loadData = async () => {
      try {
        setLoading(true);
        setError("");
        setItems([]);

        const response = await getDataAsync(endpoint);

        if (cancelled) return;

        setSites(
          Array.isArray(response?.sites)
            ? response.sites
            : []
        );

        setToplantilar(
          Array.isArray(response?.toplantilar)
            ? response.toplantilar
            : []
        );

        setItems(
          Array.isArray(response?.items)
            ? response.items
            : []
        );

        setPage(1);
      } catch (err) {
        if (cancelled) return;

        console.error("VEKALET RAPORU GET ERROR:", err);

        setItems([]);

        setError(
          err?.response?.status === 403
            ? "Bu raporu görüntüleme yetkiniz bulunmamaktadır."
            : "Vekalet kayıtları alınamadı."
        );
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadData();

    return () => {
      cancelled = true;
    };
  }, [endpoint, refreshKey]);

  // =====================================
  // BLOK SEÇENEKLERİ
  // =====================================

  const bloklar = useMemo(() => {
    return [
      ...new Set(
        items
          .flatMap((x) => x.bagliBolumler || [])
          .map((x) => x.blokAdi)
          .filter(Boolean)
      ),
    ].sort((a, b) =>
      a.localeCompare(b, "tr", { numeric: true })
    );
  }, [items]);

  // =====================================
  // FİLTRELEME
  // =====================================

  const filteredItems = useMemo(() => {
    const search = normalizeText(arama);

    return items.filter((item) => {
      const bolumler = item.bagliBolumler || [];

      if (
        blok &&
        !bolumler.some((b) => b.blokAdi === blok)
      ) {
        return false;
      }

      if (!search) return true;

      const metin = [
        item.id,
        item.siteAdi,
        item.toplantiAdi,
        getAdSoyad(item.vekaletVeren),
        item.vekaletVeren?.firmaAdi,
        item.vekaletVeren?.telefon,
        getAdSoyad(item.vekaletAlan),
        item.vekaletAlan?.telefon,
        item.vekaletNot,
        ...bolumler.map(getBolumMetni),
      ].join(" ");

      return normalizeText(metin).includes(search);
    });
  }, [items, arama, blok]);

  // =====================================
  // ÖZET BİLGİLER
  // =====================================

  const summary = useMemo(() => {
    return {
      toplam: filteredItems.length,

      aktif: filteredItems.filter(
        (x) => x.vekaletAktifMi
      ).length,

      pasif: filteredItems.filter(
        (x) => !x.vekaletAktifMi
      ).length,

      bolum: filteredItems.reduce(
        (total, x) =>
          total + (x.bagliBolumler || []).length,
        0
      ),

      veren: new Set(
        filteredItems
          .map((x) => x.vekaletVeren?.id)
          .filter(Boolean)
      ).size,

      alan: new Set(
        filteredItems
          .map((x) => x.vekaletAlan?.telefon)
          .filter(Boolean)
      ).size,
    };
  }, [filteredItems]);

  // =====================================
  // SAYFALAMA
  // =====================================

  const totalPages = Math.max(
    1,
    Math.ceil(filteredItems.length / pageSize)
  );

  const currentPage = Math.min(page, totalPages);

  const pagedItems = useMemo(() => {
    const start = (currentPage - 1) * pageSize;

    return filteredItems.slice(
      start,
      start + pageSize
    );
  }, [filteredItems, currentPage, pageSize]);

  // =====================================
  // FİLTRELERİ SIFIRLA
  // =====================================

  const resetFilters = () => {
    setSiteId("");
    setToplantiId("");
    setAktifMi("");
    setArama("");
    setBlok("");
    setPage(1);
  };

  // =====================================
  // EXCEL UYUMLU CSV
  // =====================================

  const exportExcel = () => {
    if (!filteredItems.length) return;

    const escapeCsv = (value) => {
      let text = String(value ?? "");

      // Excel formül enjeksiyonunu engelle
      if (/^[\s]*[=+\-@]|^[\t\r\n]/.test(text)) {
        text = "'" + text;
      }

      return `"${text.replace(/"/g, '""')}"`;
    };

    const headers = [
      "Sıra",
      "Vekalet ID",
      "Proje",
      "Toplantı",
      "Vekalet Veren",
      "Veren Telefon",
      "Vekalet Alan",
      "Alan Telefon",
      "Bağlı Bölümler",
      "Bölüm Sayısı",
      "Vekalet Tarihi",
      "Durum",
      "Not",
      "Doğrulama Linki",
    ];

    const rows = filteredItems.map((x, index) => [
      index + 1,
      x.id,
      x.siteAdi,
      x.toplantiAdi,
      getAdSoyad(x.vekaletVeren),
      x.vekaletVeren?.telefon,
      getAdSoyad(x.vekaletAlan),
      x.vekaletAlan?.telefon,
      (x.bagliBolumler || [])
        .map(getBolumMetni)
        .join(" | "),
      x.bolumSayisi,
      formatDate(x.vekaletVerilmeTarihi),
      x.vekaletAktifMi ? "Aktif" : "Pasif",
      x.vekaletNot,
      x.vekaletGuidQrLink,
    ]);

    const csv = [headers, ...rows]
      .map((row) => row.map(escapeCsv).join(";"))
      .join("\r\n");

    const blob = new Blob(
      ["\uFEFF", csv],
      { type: "text/csv;charset=utf-8;" }
    );

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;
    link.download = "Verilen_Vekaletler.csv";

    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  // =====================================
  // TABLO SATIRLARI
  // =====================================

  const renderRow = (item, index) => (
    <tr
      key={item.id}
      className="border-b border-zinc-200 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-800/50"
    >
      <td className="p-2 text-zinc-500">
        {index + 1}
      </td>

      <td className="p-2">
        <div className="font-semibold">
          {safeText(item.siteAdi)}
        </div>

        <div className="mt-1 text-[10px] text-zinc-500">
          {safeText(item.toplantiAdi)}
        </div>
      </td>

      <td className="p-2">
        <div className="font-semibold">
          {getAdSoyad(item.vekaletVeren)}
        </div>

        <div className="mt-1 text-[10px] text-zinc-500">
          {safeText(item.vekaletVeren?.telefon)}
        </div>
      </td>

      <td className="p-2">
        <div className="font-semibold text-sky-700 dark:text-sky-300">
          {getAdSoyad(item.vekaletAlan)}
        </div>

        <div className="mt-1 text-[10px] text-zinc-500">
          {safeText(item.vekaletAlan?.telefon)}
        </div>
      </td>

      <td className="p-2">
        <div className="flex flex-wrap gap-1">
          {(item.bagliBolumler || []).map((b) => (
            <span
              key={b.bolumId}
              className="rounded border border-zinc-200 bg-zinc-100 px-2 py-1 text-[10px] dark:border-zinc-700 dark:bg-zinc-800"
            >
              {getBolumMetni(b)}
            </span>
          ))}
        </div>
      </td>

      <td className="p-2 text-center font-bold">
        {item.bolumSayisi || 0}
      </td>

      <td className="whitespace-nowrap p-2">
        {formatDate(item.vekaletVerilmeTarihi)}
      </td>

      <td className="p-2">
        <span
          className={`rounded-md px-2 py-1 text-[10px] font-semibold ${
            item.vekaletAktifMi
              ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300"
              : "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300"
          }`}
        >
          {item.vekaletAktifMi ? "Aktif" : "Pasif"}
        </span>
      </td>

      <td className="p-2 print:hidden">
        <div className="flex gap-1">
          <button
            type="button"
            onClick={() => setSelectedItem(item)}
            className="cursor-pointer rounded border border-zinc-300 px-2 py-1 text-[10px] font-semibold dark:border-zinc-700"
          >
            Detay
          </button>

          {/^https:\/\//i.test(
            item.vekaletGuidQrLink || ""
          ) && (
            <a
              href={item.vekaletGuidQrLink}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded border border-sky-300 bg-sky-50 px-2 py-1 text-[10px] font-semibold text-sky-700 dark:border-sky-800 dark:bg-sky-900/20 dark:text-sky-300"
            >
              Belge
            </a>
          )}
        </div>
      </td>
    </tr>
  );

  const renderTable = (rows, offset = 0) => (
    <table className="w-full border-collapse text-left text-[11px]">
      <thead className="bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
        <tr>
          <th className="p-2">Sıra</th>
          <th className="p-2">Proje / Toplantı</th>
          <th className="p-2">Vekalet Veren</th>
          <th className="p-2">Vekalet Alan</th>
          <th className="p-2">Bağlı Bölümler</th>
          <th className="p-2 text-center">Adet</th>
          <th className="p-2">Vekalet Tarihi</th>
          <th className="p-2">Durum</th>
          <th className="p-2 print:hidden">İşlem</th>
        </tr>
      </thead>

      <tbody>
        {rows.map((item, index) =>
          renderRow(item, offset + index)
        )}
      </tbody>
    </table>
  );

  // =====================================
  // SAYFA
  // =====================================

  return (
    <div className="min-h-screen space-y-2 bg-zinc-50 p-2 text-zinc-800 dark:bg-zinc-950 dark:text-zinc-100 print:bg-white print:text-black">

      {/* BAŞLIK */}

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-200 bg-white p-3 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <div>
          <div className="text-sm font-bold">
            Verilen Vekaletler Raporu
          </div>

          <div className="mt-1 text-[11px] text-zinc-500">
            {filteredItems.length} kayıt •
            Site ve toplantı bazlı vekalet listesi
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5 print:hidden">
          <button
            className={buttonClass}
            onClick={() => router.back()}
          >
            ← Geri
          </button>

          <button
            className={buttonClass}
            onClick={() => router.push("/")}
          >
            Anasayfa
          </button>

          <button
            className={buttonClass}
            onClick={resetFilters}
          >
            Filtreleri Sıfırla
          </button>

          <button
            className={buttonClass}
            disabled={loading}
            onClick={() =>
              setRefreshKey((prev) => prev + 1)
            }
          >
            Yenile
          </button>

          <button
            disabled={loading || !filteredItems.length}
            onClick={exportExcel}
            className="cursor-pointer rounded-md bg-emerald-600 px-3 py-2 text-[11px] font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            Excel / CSV
          </button>

          <button
            disabled={loading || !filteredItems.length}
            onClick={() => window.print()}
            className="cursor-pointer rounded-md bg-sky-600 px-3 py-2 text-[11px] font-semibold text-white hover:bg-sky-700 disabled:opacity-50"
          >
            Yazdır
          </button>
        </div>
      </div>

      {/* ÖZET KARTLARI */}

      <div className="grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-6">
        <SummaryCard
          title="Toplam Vekalet"
          value={summary.toplam}
        />

        <SummaryCard
          title="Aktif Vekalet"
          value={summary.aktif}
          color="text-emerald-600"
        />

        <SummaryCard
          title="Pasif Vekalet"
          value={summary.pasif}
          color="text-red-600"
        />

        <SummaryCard
          title="Bağlı Bölüm Adedi"
          value={summary.bolum}
          color="text-sky-600"
        />

        <SummaryCard
          title="Vekalet Veren"
          value={summary.veren}
        />

        <SummaryCard
          title="Vekil Telefon Sayısı"
          value={summary.alan}
        />
      </div>

      {/* FİLTRELER */}

      <div className="grid grid-cols-1 gap-2 rounded-xl border border-zinc-200 bg-white p-3 shadow-sm sm:grid-cols-2 lg:grid-cols-5 dark:border-zinc-800 dark:bg-zinc-900 print:hidden">

        <div>
          <label className="mb-1 block text-[11px] font-semibold">
            Site / Proje
          </label>

          <select
            className={inputClass}
            value={siteId}
            onChange={(e) => {
              setSiteId(e.target.value);
              setToplantiId("");
              setBlok("");
              setPage(1);
            }}
          >
            <option value="">Tüm Projeler</option>

            {sites.map((site) => (
              <option key={site.id} value={site.id}>
                {site.ad}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-semibold">
            Toplantı
          </label>

          <select
            className={inputClass}
            value={toplantiId}
            onChange={(e) => {
              setToplantiId(e.target.value);
              setBlok("");
              setPage(1);
            }}
          >
            <option value="">Tüm Toplantılar</option>

            {toplantilar.map((x) => (
              <option key={x.id} value={x.id}>
                {x.toplantiAdi} - {formatDate(x.toplantiTarihi)}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-semibold">
            Vekalet Durumu
          </label>

          <select
            className={inputClass}
            value={aktifMi}
            onChange={(e) => {
              setAktifMi(e.target.value);
              setBlok("");
              setPage(1);
            }}
          >
            <option value="">Tümü</option>
            <option value="true">Aktif</option>
            <option value="false">Pasif</option>
          </select>
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-semibold">
            Blok
          </label>

          <select
            className={inputClass}
            value={blok}
            onChange={(e) => {
              setBlok(e.target.value);
              setPage(1);
            }}
          >
            <option value="">Tüm Bloklar</option>

            {bloklar.map((x) => (
              <option key={x} value={x}>
                {x}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-semibold">
            Genel Arama
          </label>

          <input
            className={inputClass}
            value={arama}
            placeholder="Ad, telefon, daire..."
            onChange={(e) => {
              setArama(e.target.value);
              setPage(1);
            }}
          />
        </div>
      </div>

      {/* LİSTE */}

      <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 print:hidden">

        {loading ? (
          <div className="p-10 text-center text-xs text-zinc-500">
            Vekalet kayıtları yükleniyor...
          </div>
        ) : error ? (
          <div className="p-6 text-center text-xs text-red-600">
            {error}
          </div>
        ) : !filteredItems.length ? (
          <div className="p-10 text-center text-xs text-zinc-500">
            Kriterlere uygun vekalet kaydı bulunamadı.
          </div>
        ) : (
          <div className="overflow-x-auto">
            {renderTable(
              pagedItems,
              (currentPage - 1) * pageSize
            )}
          </div>
        )}

        {/* SAYFALAMA */}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-200 p-2 dark:border-zinc-800">

          <div className="flex items-center gap-2 text-[11px]">
            Sayfa başına

            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              className="rounded border border-zinc-300 bg-white p-1 dark:border-zinc-700 dark:bg-zinc-950"
            >
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>

            Toplam: {filteredItems.length}
          </div>

          <div className="flex items-center gap-2">
            <button
              className={buttonClass}
              disabled={currentPage <= 1}
              onClick={() => setPage(currentPage - 1)}
            >
              Önceki
            </button>

            <span className="text-[11px] font-semibold">
              {currentPage} / {totalPages}
            </span>

            <button
              className={buttonClass}
              disabled={currentPage >= totalPages}
              onClick={() => setPage(currentPage + 1)}
            >
              Sonraki
            </button>
          </div>
        </div>
      </div>

      {/* YAZDIRMA - TÜM FİLTRELENEN KAYITLAR */}

      <div className="hidden print:block">
        {renderTable(filteredItems)}
      </div>

      {/* DETAY MODAL */}

      {selectedItem && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-3 print:hidden">

          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-900">

            <div className="flex items-center justify-between border-b border-zinc-200 p-4 dark:border-zinc-800">

              <div>
                <div className="text-sm font-bold">
                  Vekalet Detayı
                </div>

                <div className="text-[11px] text-zinc-500">
                  Kayıt No: {selectedItem.id}
                </div>
              </div>

              <button
                className={buttonClass}
                onClick={() => setSelectedItem(null)}
              >
                Kapat
              </button>
            </div>

            <div className="space-y-3 p-4 text-[12px]">

              <div className="rounded-xl border border-zinc-200 p-3 dark:border-zinc-700">
                <div className="font-bold">
                  {safeText(selectedItem.siteAdi)}
                </div>

                <div className="mt-1">
                  {safeText(selectedItem.toplantiAdi)}
                </div>

                <div className="mt-1 text-zinc-500">
                  Toplantı: {formatDate(selectedItem.toplantiTarihi)}
                </div>
              </div>

              <div className="grid gap-2 sm:grid-cols-2">

                <div className="rounded-xl border border-zinc-200 p-3 dark:border-zinc-700">
                  <div className="mb-2 text-[11px] font-bold text-zinc-500">
                    VEKALET VEREN
                  </div>

                  <div className="font-bold">
                    {getAdSoyad(selectedItem.vekaletVeren)}
                  </div>

                  <div className="mt-1">
                    {safeText(selectedItem.vekaletVeren?.telefon)}
                  </div>
                </div>

                <div className="rounded-xl border border-sky-200 bg-sky-50 p-3 dark:border-sky-900 dark:bg-sky-950/30">
                  <div className="mb-2 text-[11px] font-bold text-sky-700 dark:text-sky-300">
                    VEKALET ALAN
                  </div>

                  <div className="font-bold">
                    {getAdSoyad(selectedItem.vekaletAlan)}
                  </div>

                  <div className="mt-1">
                    {safeText(selectedItem.vekaletAlan?.telefon)}
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-zinc-200 p-3 dark:border-zinc-700">
                <div className="mb-2 font-bold">
                  Bağlı Bağımsız Bölümler
                </div>

                {(selectedItem.bagliBolumler || []).map((b) => (
                  <div
                    key={b.bolumId}
                    className="border-b border-zinc-100 py-2 last:border-0 dark:border-zinc-800"
                  >
                    {getBolumMetni(b)}

                    {b.katNo && ` / Kat: ${b.katNo}`}
                  </div>
                ))}
              </div>

              <div className="space-y-2 rounded-xl border border-zinc-200 p-3 dark:border-zinc-700">
                <div>
                  <strong>Vekalet Tarihi: </strong>
                  {formatDate(selectedItem.vekaletVerilmeTarihi)}
                </div>

                <div>
                  <strong>SMS Doğrulama: </strong>
                  {formatDate(selectedItem.smsDogrulamaTarihiUtc)}
                </div>

                <div>
                  <strong>Durum: </strong>
                  {selectedItem.vekaletAktifMi ? "Aktif" : "Pasif"}
                </div>

                <div className="whitespace-pre-wrap break-words">
                  <strong>Not: </strong>
                  {safeText(selectedItem.vekaletNot)}
                </div>
              </div>

              {/^https:\/\//i.test(
                selectedItem.vekaletGuidQrLink || ""
              ) && (
                <a
                  href={selectedItem.vekaletGuidQrLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block rounded-lg bg-sky-600 px-4 py-3 text-center font-semibold text-white hover:bg-sky-700"
                >
                  Vekalet Belgesini Görüntüle
                </a>
              )}
            </div>
          </div>
        </div>
      )}

      <style jsx global>{`
        @media print {
          @page {
            size: A4 landscape;
            margin: 8mm;
          }

          body {
            background: white !important;
            color: black !important;
          }

          tr {
            break-inside: avoid;
          }

          thead {
            display: table-header-group;
          }
        }
      `}</style>
    </div>
  );
}
