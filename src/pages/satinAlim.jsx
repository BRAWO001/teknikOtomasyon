
import { useEffect, useMemo, useState } from "react";
import { getDataAsync } from "@/utils/apiService";
import { useRouter } from "next/router";
import SatinAlmaPersonelTalepCard from "@/components/satinalma/SatinAlmaPersonelTalepCard";
import SatinAlmaPersonelSonYorumPanel from "@/components/satinalma/SatinAlmaPersonelSonYorumPanel";

const TALEP_CINSI_OPTIONS = [
  { value: "satinAlma", label: "Satın Alma" },
  { value: "teknikTalep", label: "Teknik Talep" },
];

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
  start.setMonth(start.getMonth() - 3);

  return {
    startDate: toDateInputValue(start),
    endDate: toDateInputValue(today),
  };
}

function normalizePagedResponse(res) {
  if (!res) return { items: [], totalPages: 1, totalCount: 0 };

  const items = res.items ?? res.Items ?? [];
  const totalPages = Number(res.totalPages ?? res.TotalPages ?? 1) || 1;

  const totalCount =
    Number(
      res.totalCount ??
        res.TotalCount ??
        (Array.isArray(items) ? items.length : 0)
    ) || 0;

  return { items, totalPages, totalCount };
}

export default function SatinAlmaPersonelPage() {
  const router = useRouter();

  const [sites, setSites] = useState([]);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const [page, setPage] = useState(1);
  const [pageSize] = useState(25);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  const [siteId, setSiteId] = useState("");
  const [search, setSearch] = useState("");
  const [talepNo, setTalepNo] = useState("");
  const [satinAlmaDurumu, setSatinAlmaDurumu] = useState("tum");

  // YENİ: Varsayılan olarak satın alma talepleri
  const [talepCinsi, setTalepCinsi] = useState("satinAlma");

  const [sadeceTumOnaydanGecenler, setSadeceTumOnaydanGecenler] =
    useState(false);

  const defaults = getDefaultRange();
  const [start, setStart] = useState(defaults.startDate);
  const [end, setEnd] = useState(defaults.endDate);

  const handleLogout = async () => {
    try {
      await fetch("/api/logout", { method: "POST" });
    } catch (err) {
      console.error("Logout error:", err);
    } finally {
      router.push("/");
    }
  };

  const endpoint = useMemo(() => {
    const qs = new URLSearchParams();

    qs.set("page", String(page));
    qs.set("pageSize", String(pageSize));

    if (siteId) qs.set("siteId", String(siteId));
    if (search.trim()) qs.set("search", search.trim());
    if (talepNo) qs.set("talepNo", String(talepNo));

    if (start) qs.set("startDate", start);
    if (end) qs.set("endDate", end);

    qs.set("satinAlmaDurumu", satinAlmaDurumu);

    // YENİ: Talep cinsi filtresi
    qs.set("talepCinsi", talepCinsi);

    if (sadeceTumOnaydanGecenler) {
      qs.set("tumOnaylananlar", "true");
    }

    return `SatinAlmaPersonel?${qs.toString()}`;
  }, [
    page,
    pageSize,
    siteId,
    search,
    talepNo,
    start,
    end,
    satinAlmaDurumu,
    talepCinsi,
    sadeceTumOnaydanGecenler,
  ]);

  async function loadData() {
    setLoading(true);

    try {
      const res = await getDataAsync(endpoint);
      const norm = normalizePagedResponse(res);

      setItems(norm.items || []);
      setTotalPages(norm.totalPages || 1);
      setTotalCount(norm.totalCount || 0);
    } catch (e) {
      console.error("SatinAlmaPersonel GET hata:", e);
      setItems([]);
      setTotalPages(1);
      setTotalCount(0);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;

    const loadSites = async () => {
      try {
        const siteRes = await getDataAsync("SiteAptEvControllerSet/sites");
        if (!cancelled) setSites(siteRes || []);
      } catch (err) {
        console.error("SITES FETCH ERROR:", err);
      }
    };

    loadSites();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadData();
    }, 300);

    return () => clearTimeout(timer);

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [endpoint]);

  const resetFilters = () => {
    const d = getDefaultRange();

    setSiteId("");
    setSearch("");
    setTalepNo("");
    setStart(d.startDate);
    setEnd(d.endDate);
    setSatinAlmaDurumu("tum");
    setTalepCinsi("satinAlma");
    setSadeceTumOnaydanGecenler(false);
    setPage(1);
  };

  const inputClass =
    "h-8 rounded-md border border-zinc-300 bg-white px-1.5 text-xs outline-none focus:border-sky-400 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100";

  const btnClass =
    "rounded-md border border-zinc-300 bg-white px-2 py-1 text-xs font-semibold text-zinc-700 shadow-sm hover:bg-zinc-50 disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800";

  return (
    <div className="min-h-screen bg-zinc-50 p-1 dark:bg-zinc-950">
      <div className="mx-auto max-w-5xl space-y-1.5">
        <SatinAlmaPersonelSonYorumPanel take={30} stickyTop={8} />

        <div className="rounded-lg border border-zinc-200 bg-white p-1.5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex flex-col gap-1.5 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <div className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                {talepCinsi === "teknikTalep"
                  ? "Teknik Talepler"
                  : "Satın Alma Talepleri"}
              </div>

              <div className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                {totalCount} kayıt • Sayfa {page}/{totalPages}
              </div>
            </div>

            <div className="flex flex-wrap gap-1">
              <button
                type="button"
                onClick={() => {
                  setSadeceTumOnaydanGecenler((v) => !v);
                  setPage(1);
                }}
                className={`rounded-md border px-2 py-1 text-xs font-semibold shadow-sm transition ${
                  sadeceTumOnaydanGecenler
                    ? "border-emerald-300 bg-emerald-100 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-900/35 dark:text-emerald-200"
                    : "border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                }`}
              >
                {sadeceTumOnaydanGecenler ? "✓ Onaylanan" : "Onaylanan"}
              </button>

              <button type="button" onClick={resetFilters} className={btnClass}>
                Sıfırla
              </button>

              <button type="button" onClick={loadData} className={btnClass}>
                Yenile
              </button>

              <button type="button" onClick={handleLogout} className={btnClass}>
                Çıkış
              </button>
            </div>
          </div>

          <div className="mt-1.5 grid grid-cols-2 gap-1 sm:grid-cols-5">

            {/* YENİ: TALEP CİNSİ */}
            <div className="flex flex-col gap-0.5">
              <label className="text-[10px] font-medium text-zinc-500">
                Talep Cinsi
              </label>

              <select
                value={talepCinsi}
                onChange={(e) => {
                  setTalepCinsi(e.target.value);
                  setPage(1);
                }}
                className={inputClass}
              >
                {TALEP_CINSI_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-0.5 sm:col-span-2">
              <label className="text-[10px] font-medium text-zinc-500">
                Arama
              </label>

              <input
                type="text"
                value={search}
                placeholder="Site, açıklama, kişi..."
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                className={inputClass}
              />
            </div>

            <div className="flex flex-col gap-0.5">
              <label className="text-[10px] font-medium text-zinc-500">
                Talep No
              </label>

              <input
                type="number"
                value={talepNo}
                placeholder="No"
                onChange={(e) => {
                  setTalepNo(e.target.value);
                  setPage(1);
                }}
                className={inputClass}
              />
            </div>

            <div className="flex flex-col gap-0.5">
              <label className="text-[10px] font-medium text-zinc-500">
                Satın Alma
              </label>

              <select
                value={satinAlmaDurumu}
                onChange={(e) => {
                  setSatinAlmaDurumu(e.target.value);
                  setPage(1);
                }}
                className={inputClass}
              >
                <option value="tum">Tümü</option>
                <option value="satinAlinanlar">Satın alınan</option>
                <option value="satinAlinmayanlar">Alınmayan</option>
              </select>
            </div>

            <div className="flex flex-col gap-0.5">
              <label className="text-[10px] font-medium text-zinc-500">
                Site
              </label>

              <select
                value={siteId}
                onChange={(e) => {
                  setSiteId(e.target.value);
                  setPage(1);
                }}
                className={inputClass}
              >
                <option value="">Tümü</option>
                {sites.map((s) => (
                  <option key={s.id ?? s.Id} value={s.id ?? s.Id}>
                    {s.ad ?? s.Ad ?? `Site #${s.id ?? s.Id}`}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-0.5">
              <label className="text-[10px] font-medium text-zinc-500">
                Başlangıç
              </label>

              <input
                type="date"
                value={start}
                onChange={(e) => {
                  setStart(e.target.value);
                  setPage(1);
                }}
                className={inputClass}
              />
            </div>

            <div className="flex flex-col gap-0.5">
              <label className="text-[10px] font-medium text-zinc-500">
                Bitiş
              </label>

              <input
                type="date"
                value={end}
                onChange={(e) => {
                  setEnd(e.target.value);
                  setPage(1);
                }}
                className={inputClass}
              />
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-1">
          <div className="text-xs font-semibold text-zinc-800 dark:text-zinc-100">
            Talepler
            {loading && (
              <span className="ml-1 text-[11px] font-normal text-zinc-500">
                Yükleniyor…
              </span>
            )}
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={page <= 1 || loading}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className={btnClass}
            >
              ◀ Önceki
            </button>

            <button
              type="button"
              disabled={page >= totalPages || loading}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className={btnClass}
            >
              Sonraki ▶
            </button>
          </div>
        </div>

        <SatinAlmaPersonelTalepCard
          data={items}
          page={page}
          pageSize={pageSize}
        />
      </div>
    </div>
  );
}
