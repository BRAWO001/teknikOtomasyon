// components/yoneticiRaporu/YoneticiRaporuDetayliTalepCard.jsx
import React, { useMemo } from "react";
import { BayrakIcon, YaziciIcon } from "./TalepTakipIcons";

function safeText(v) {
  if (v === null || v === undefined) return "-";
  const s = String(v).trim();
  return s.length ? s : "-";
}

function formatDateTR(iso) {
  if (!iso) return "-";
  try {
    const d = new Date(iso);
    return d.toLocaleString("tr-TR", {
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

function formatMoneyTR(value, currency) {
  if (value === null || value === undefined || value === "") return "-";

  const n = Number(value);
  if (!Number.isFinite(n)) return safeText(value);

  const cur = currency || "TRY";

  try {
    return new Intl.NumberFormat("tr-TR", {
      style: "currency",
      currency: cur === "TL" ? "TRY" : cur,
      maximumFractionDigits: 2,
    }).format(n);
  } catch {
    return `${n.toLocaleString("tr-TR")} ${cur}`;
  }
}

function satinAlindiChip(not1) {
  if (!not1) return "—";
  const v = String(not1).toLowerCase();
  if (v.includes("satın alındı")) return "Satın alındı";
  if (v.includes("satın alınmadı")) return "Satın alınmadı";
  return safeText(not1);
}

function satinAlindiClass(not1) {
  if (!not1)
    return "bg-zinc-200 text-zinc-700 dark:bg-zinc-700 dark:text-zinc-100";

  const v = String(not1).toLowerCase();

  if (v.includes("satın alındı"))
    return "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/35 dark:text-emerald-200";

  if (v.includes("satın alınmadı"))
    return "bg-rose-100 text-rose-700 dark:bg-rose-900/35 dark:text-rose-200";

  return "bg-zinc-200 text-zinc-700 dark:bg-zinc-700 dark:text-zinc-100";
}

function surecChip(not5) {
  if (!not5) return "—";
  const v = String(not5).toLowerCase();

  if (v.includes("süreç tamamlandı") || v.includes("surec tamamlandi"))
    return "Tamamlandı";

  return safeText(not5);
}

function surecClass(not5) {
  if (!not5)
    return "bg-zinc-200 text-zinc-700 dark:bg-zinc-700 dark:text-zinc-100";

  const v = String(not5).toLowerCase();

  if (v.includes("süreç tamamlandı") || v.includes("surec tamamlandi"))
    return "bg-indigo-100 text-indigo-700 dark:bg-indigo-900/35 dark:text-indigo-200";

  return "bg-zinc-200 text-zinc-700 dark:bg-zinc-700 dark:text-zinc-100";
}

export default function YoneticiRaporuDetayliTalepCard({
  takipYetkili = false,
  data = [],
  page = 1,
  pageSize = 25,
}) {
  const headers = useMemo(
    () => [
      "No",
      ...(takipYetkili ? ["Bayrak", "Çıktı"] : []),
      "Tarih",
      "Talep",
      "Site / Talep Eden",
      "Açıklama",
      "Teklif",
      "Onaycılar",
      "Satın Alma",
      "İş Emri",
      "Belge",
      "Süreç",
    ],
    [takipYetkili]
  );

  const openNewTab = (href) => {
    if (!href) return;
    window.open(href, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="overflow-x-auto rounded-xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
      <table className="min-w-[1050px] w-full border-collapse text-[10px]">
        <thead className="sticky top-0 z-10 bg-zinc-100 dark:bg-zinc-800">
          <tr>
            {headers.map((h, index) => (
              <th
                key={`${h}-${index}`}
                className="px-2 py-[3px] text-left font-semibold border-b"
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>

        <tbody>
          {data.map((r, i) => {
            const id = r?.satinAlmaId ?? r?.SatinAlmaId;
            const detayHref = id ? `/satinalma/teklifler/${id}` : null;
            const globalIndex = (page - 1) * pageSize + i + 1;

            const not1 = r?.not_1 ?? r?.Not_1;
            const not5 = r?.not_5 ?? r?.Not_5;

            const siteAdi = r?.siteAdi ?? r?.SiteAdi;
            const talepCinsi = r?.talepCinsi ?? r?.TalepCinsi;
            const aciklama = r?.aciklama ?? r?.Aciklama;
            const tarih = r?.tarih ?? r?.Tarih;

            const talepEden = r?.talepEden ?? r?.TalepEden;
            const talepEdenAd =
              talepEden?.ad ||
              talepEden?.Ad ||
              talepEden?.soyad ||
              talepEden?.Soyad
                ? `${talepEden?.ad ?? talepEden?.Ad ?? ""} ${
                    talepEden?.soyad ?? talepEden?.Soyad ?? ""
                  }`.trim()
                : "-";

            const isEmirleri = r?.isEmirleri ?? r?.IsEmirleri ?? [];
            const belgeler = r?.belgeler ?? r?.Belgeler ?? [];
            const onaycilar = r?.onaycilarIlk4 ?? r?.OnaycilarIlk4 ?? [];

            const teklif =
              r?.enDusukToplamTeklif ?? r?.EnDusukToplamTeklif ?? null;

            const teklifTedarikci =
              teklif?.tedarikciAdi ?? teklif?.TedarikciAdi;

            const teklifTutar =
              teklif?.toplamTutar ?? teklif?.ToplamTutar;

            const teklifParaBirimi =
              teklif?.paraBirimi ?? teklif?.ParaBirimi ?? "TRY";

            return (
              <tr
                key={id ?? i}
                onClick={() => openNewTab(detayHref)}
                onAuxClick={(e) => {
                  if (e.button === 1) {
                    e.preventDefault();
                    openNewTab(detayHref);
                  }
                }}
                className="cursor-pointer border-b border-zinc-100 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-800/40"
              >
                <td className="px-2 py-[4px]">{globalIndex}</td>
                {takipYetkili && <>
                <td className="px-2 py-[4px]">
                  {(r?.bayrakRengi ?? r?.BayrakRengi) == null ? "—" : <BayrakIcon renk={Number(r?.bayrakRengi ?? r?.BayrakRengi)} />}
                </td>
                <td className="px-2 py-[4px]">
                  {(r?.ciktiAlindiMi ?? r?.CiktiAlindiMi) == null ? "—" : <YaziciIcon aktif={(r?.ciktiAlindiMi ?? r?.CiktiAlindiMi) === true} />}
                </td>
                </>}

                <td className="px-2 py-[4px] whitespace-nowrap">
                  {formatDateTR(tarih)}
                </td>

                <td className="px-2 py-[4px] font-semibold whitespace-nowrap">
                  TL-{safeText(id)}
                  <div className="text-[9px] text-zinc-500">
                    {safeText(talepCinsi)}
                  </div>
                </td>

                <td className="px-2 py-[4px] min-w-[150px]">
                  <div className="font-semibold text-zinc-800 dark:text-zinc-100">
                    {safeText(siteAdi)}
                  </div>
                  <div className="mt-[1px] text-[9px] text-zinc-500 dark:text-zinc-400">
                    {safeText(talepEdenAd)}
                  </div>
                </td>

                <td className="px-2 py-[4px]">
                  <div className="max-w-[360px] line-clamp-2">
                    {safeText(aciklama)}
                  </div>
                </td>

                <td className="px-2 py-[4px] min-w-[145px]">
                  {teklif ? (
                    <div
                      title={`${safeText(teklifTedarikci)} - ${formatMoneyTR(
                        teklifTutar,
                        teklifParaBirimi
                      )}`}
                      className="leading-tight"
                    >
                      <div className="max-w-[135px] truncate font-semibold text-zinc-800 dark:text-zinc-100">
                        {safeText(teklifTedarikci)}
                      </div>
                      <div className="mt-[1px] font-bold text-emerald-700 dark:text-emerald-300">
                        {formatMoneyTR(teklifTutar, teklifParaBirimi)}
                      </div>
                    </div>
                  ) : (
                    <span className="text-zinc-400">-</span>
                  )}
                </td>

                <td className="px-2 py-[4px] min-w-[120px]">
                  <div className="grid grid-cols-2 gap-1">
                    {onaycilar.slice(0, 4).map((o, idx) => {
                      const ad = safeText(o.adSoyad ?? o.AdSoyad);
                      const durum = o.durum ?? o.Durum ?? "";
                      const renk = durum === "Onaylandi"
                        ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/35 dark:text-emerald-200"
                        : durum === "Reddedildi"
                          ? "bg-red-100 text-red-700 dark:bg-red-900/35 dark:text-red-200"
                          : durum === "Beklemede"
                            ? "bg-amber-100 text-amber-700 dark:bg-amber-900/35 dark:text-amber-200"
                            : "bg-zinc-200 text-zinc-700 dark:bg-zinc-700 dark:text-zinc-100";
                      const durumAd = { Onaylandi: "Onaylandı", Reddedildi: "Reddedildi", Beklemede: "Beklemede" }[durum] || "Belirtilmedi";
                      return (
                        <span key={idx} title={`${ad} - ${durumAd}`} className={`truncate rounded px-1 py-[1px] text-[9px] font-semibold ${renk}`}>
                          {ad.split(/\s+/)[0]}
                        </span>
                      );
                    })}
                    {!onaycilar.length && <span className="text-zinc-400">-</span>}
                  </div>
                </td>

                <td className="px-2 py-[4px] whitespace-nowrap">
                  <span
                    className={`rounded-full px-2 py-[1px] font-semibold ${satinAlindiClass(
                      not1
                    )}`}
                    title={safeText(not1)}
                  >
                    {satinAlindiChip(not1)}
                  </span>
                </td>

                <td className="px-2 py-[4px] min-w-[85px]">
                  <div className="flex flex-wrap gap-1">
                    {isEmirleri.map((emir) => {
                      const emirId = emir.isEmriId ?? emir.IsEmriId;
                      const emirKod = emir.isEmriKod ?? emir.IsEmriKod;
                      if (!emirId) return null;
                      return (
                        <a
                          key={emirId}
                          href={`/teknik/isEmriDetay/${emirId}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          onAuxClick={(e) => e.stopPropagation()}
                          title={`İş Emri ID: ${emirId}`}
                          className="cursor-pointer rounded border border-sky-200 bg-sky-50 px-1 py-[1px] font-semibold text-sky-700 hover:underline dark:border-sky-800 dark:bg-sky-900/35 dark:text-sky-200"
                        >
                          {emirKod || `#${emirId}`}
                        </a>
                      );
                    })}
                  </div>
                </td>


                <td className="px-2 py-[4px] min-w-[130px]">
                  <div className="grid grid-cols-2 gap-x-1 gap-y-[2px]">
                    {belgeler.slice(0, 4).map((belge, idx) => {
                      const ad = String(belge.dosyaAdi ?? belge.DosyaAdi ?? "").trim();
                      if (!ad) return null;
                      return (
                        <span
                          key={belge.id ?? belge.Id ?? idx}
                          title={ad}
className="whitespace-nowrap rounded border border-amber-200 bg-amber-50 px-1 py-[1px] text-[9px] font-medium text-amber-800 dark:border-amber-800 dark:bg-amber-900/35 dark:text-amber-200"                        >
                          {Array.from(ad).slice(-12).join("")}
                        </span>
                      );
                    })}
                  </div>
                </td>

                

                <td className="px-2 py-[4px] whitespace-nowrap">
                  <span
                    className={`rounded-full px-2 py-[1px] font-semibold ${surecClass(
                      not5
                    )}`}
                    title={safeText(not5)}
                  >
                    {surecChip(not5)}
                  </span>
                </td>
              </tr>
            );
          })}

          {!data.length && (
            <tr>
              <td
                colSpan={headers.length}
                className="py-6 text-center text-zinc-500"
              >
                Kayıt bulunamadı
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}