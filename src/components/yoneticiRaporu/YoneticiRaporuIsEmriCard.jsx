import React, { useMemo } from "react";

function safeText(v) {
  return v == null || !String(v).trim() ? "-" : String(v).trim();
}
function isEmptyValue(v) { return v == null || String(v).trim() === ""; }
function formatDateTR(iso) {
  if (!iso) return "-";
  const d = new Date(iso);
  d.setHours(d.getHours() + 3);
  return Number.isNaN(d.getTime()) ? "-" : d.toLocaleString("tr-TR", {day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit"});
}
function moneyTR(val, currency = "TRY") {
  if (val == null || Number.isNaN(Number(val))) return "-";
  return new Intl.NumberFormat("tr-TR", {style:"currency",currency,maximumFractionDigits:2}).format(Number(val));
}
function durumChipClassByKod(kod) {
  switch (kod) {
    case 10: return "bg-amber-100 text-amber-700 dark:bg-amber-900/35 dark:text-amber-200";
    case 30: return "bg-sky-100 text-sky-700 dark:bg-sky-900/35 dark:text-sky-200";
    case 50: return "bg-violet-100 text-violet-700 dark:bg-violet-900/35 dark:text-violet-200";
    case 100: return "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/35 dark:text-emerald-200";
    case 90: return "bg-red-100 text-red-700 dark:bg-red-900/35 dark:text-red-200";
    default: return "bg-zinc-200 text-zinc-700 dark:bg-zinc-700 dark:text-zinc-100";
  }
}
function surecDotClass(val) {
  switch ((val || "").trim()) {
    case "İncelemede": return "bg-amber-500";
    case "Kontrol Edildi":
    case "Kontrol Ediliyor": return "bg-sky-500";
    case "Tamamlandı": return "bg-emerald-500";
    default: return "bg-zinc-300 dark:bg-zinc-600";
  }
}
function SurecDot({ value, label }) {
  return <span title={`${label}: ${value || "Belirtilmedi"}`} aria-label={`${label}: ${value || "Belirtilmedi"}`} className={`inline-block h-2.5 w-2.5 shrink-0 rounded-full ${surecDotClass(value)}`} />;
}
function KasaIcon() {
  return <span title="Kasa / fiyat işareti: kod_2 dolu" className="inline-flex h-5 min-w-5 items-center justify-center rounded-full border border-emerald-300 bg-emerald-50 px-1 text-[11px] font-extrabold text-emerald-700 dark:border-emerald-700 dark:bg-emerald-900/35 dark:text-emerald-200">💼</span>;
}
function CellLink({ href, title, className = "", children }) {
  return <a href={href} target="_blank" rel="noopener noreferrer" title={title} className={`block h-full w-full text-inherit no-underline ${className}`}>{children}</a>;
}
function PrinterIcon({ value }) {
  const title = value === true ? "Yazdırıldı" : "Çıktı alınmadı";
  return <svg title={title} aria-label={title} role="img" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={`h-4 w-4 ${value === true ? "text-emerald-600" : "text-zinc-400"}`}>
    <title>{title}</title><path d="M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 14h12v8H6zM18 12h1"/>
  </svg>;
}
export default function YoneticiRaporuIsEmriCard({ data = [], page = 1, pageSize = 25 }) {
  const headers = useMemo(() => ["Sıra","Oluşturma","Site","Seri Kod","Başlık","Durum","Süreç","Çıktı","Talep","Personeller","Toplam","Depo","Yeni","İşveren"], []);
  const cell = "px-1 py-2 text-zinc-700 dark:text-zinc-200";
  return (
    <div className="overflow-x-auto rounded-xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
      <div className="flex flex-wrap items-center gap-2 px-2 py-1 text-[10px] text-zinc-500">
        <span>Noktalar: PY · OTM · OGM · İDM</span>
        <span>🟠 İncelemede</span><span>🔵 Kontrol</span><span>🟢 Tamamlandı</span><span>⚪ Belirtilmedi</span>
      </div>
      <table className="w-full min-w-[780px] text-[10px]">
        <thead className="bg-zinc-50 dark:bg-zinc-900/60"><tr>{headers.map(h => <th key={h} className="whitespace-nowrap px-1 py-0.5 text-left font-semibold text-zinc-600 dark:text-zinc-300">{h}</th>)}</tr></thead>
        <tbody>
          {data.map((r,i) => {
            const href = `/teknik/isEmriDetay/${r.id}`;
            const baslik = String(r.kisaBaslik || "").trim() || String(r.aciklama || "").trim() || "-";
            const kisiler = Array.isArray(r.personeller) && r.personeller.length ? r.personeller.join(" • ") : "—";
            const kod = [r.kod,r.kod_2,r.kod_3].filter(x => !isEmptyValue(x) && x !== "-").join(" | ");
            return <tr key={r.id ?? i} className="border-b border-zinc-100/80 hover:bg-zinc-50/80  dark:border-zinc-800/70 dark:hover:bg-zinc-800/30">
              <td className={`${cell} w-[28px] whitespace-nowrap text-center tabular-nums`}><CellLink href={href}>{(page - 1) * pageSize + i + 1}</CellLink></td>
              <td className={`${cell} whitespace-nowrap`}><CellLink href={href}>{formatDateTR(r.olusturmaTarihi)}</CellLink></td>
              <td className={`${cell} max-w-[85px] truncate`}><CellLink href={href} title={safeText(r.siteAdi)}>{safeText(r.siteAdi)}</CellLink></td>
              <td className={`${cell} max-w-[110px] truncate font-semibold`}><CellLink href={href} title={kod}>{kod || "-"}</CellLink></td>
              <td className={`${cell} max-w-[140px] truncate`}><CellLink href={href} title={baslik}>{baslik}</CellLink></td>
              <td className={`${cell} whitespace-nowrap`}><CellLink href={href}><div className="flex items-center gap-1"><span className={`rounded-full px-1.5 py-0.5 font-semibold ${durumChipClassByKod(r.durumKod)}`}>{safeText(r.durumAd)}</span></div></CellLink></td>
              <td className={cell}><CellLink href={href}><div className="flex items-center gap-1">
                <SurecDot label="PY" value={r.projeYoneticiSurecDurumu}/><SurecDot label="OTM" value={r.operasyonTeknikMudurSurecDurumu}/><SurecDot label="OGM" value={r.operasyonGenelMudurSurecDurumu}/><SurecDot label="İDM" value={r.idariMudurSurecDurumu}/>{!isEmptyValue(r.kod_2) && <KasaIcon/>}
              </div></CellLink></td>
              <td className={cell}><CellLink href={href}><PrinterIcon value={r.ciktiAlindiMi}/></CellLink></td>
              <td className={cell}><CellLink href={href}><span title={(r.talepNumaralari || []).join(", ")} className="block max-w-[65px] truncate font-semibold text-sky-600">{(r.talepNumaralari || []).join(", ")}</span></CellLink></td>
              <td className={`${cell} max-w-[65px] truncate`}><CellLink href={href} title={kisiler}>{Array.isArray(r.personeller) && r.personeller.length ? r.personeller.map(p => String(p).trim().split(/\s+/)[0].slice(0, 3)).join(" · ") : "—"}</CellLink></td>
              {[r.malzemeToplamTutar,r.depoTutar,r.yeniAlimTutar,r.isverenTeminiTutar].map((v,j) => <td key={j} className={`${cell} whitespace-nowrap ${j === 0 ? "font-semibold" : ""}`}><CellLink href={href}>{moneyTR(v)}</CellLink></td>)}
            </tr>;
          })}
          {!data.length && <tr><td colSpan={headers.length} className="py-6 text-center text-zinc-500">Kayıt yok</td></tr>}
        </tbody>
      </table>
    </div>
  );
}
