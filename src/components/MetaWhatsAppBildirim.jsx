import { postDataAsync } from "@/utils/apiService";

export const sendSatinAlmaWhatsApp = (id, personelIds) =>
  postDataAsync(`MetaWhatsApp/satinalma-bildirim/${id}`, personelIds);

export default function MetaWhatsAppBildirim({ count, status, result, error }) {
  const rows = result?.sonuclar ?? result?.Sonuclar ?? [];
  return (
    <section
      className="space-y-2 rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-xs text-emerald-900"
      aria-live="polite"
    >
      <h2 className="text-sm font-semibold">WhatsApp Bildirimi</h2>
      {status === "idle" && (
        <p>
          Talep kaydedildiğinde seçilen {count} personele otomatik WhatsApp
          bildirimi gönderilecek.
        </p>
      )}
      {status === "sending" && (
        <p className="animate-pulse">
          {count} personel için WhatsApp gönderimi devam ediyor...
        </p>
      )}
      {status === "done" && (
        <p>
          Gönderilen:{" "}
          {result?.basarili ?? result?.Basarili ?? 0} • Başarısız:{" "}
          {result?.basarisiz ?? result?.Basarisiz ?? 0} • Atlanan:{" "}
          {result?.atlanan ?? result?.Atlanan ?? 0}
        </p>
      )}
      {status === "error" && (
        <p className="text-red-700">
          Talep kaydedildi. WhatsApp sonucu doğrulanamadı: {error}
        </p>
      )}
      {status === "skipped" && (
        <p>Personel seçilmediği için WhatsApp bildirimi gönderilmedi.</p>
      )}
      {rows.map((p) => (
        <div
          key={p.personelId ?? p.PersonelId}
          className="rounded border border-zinc-200 bg-white px-3 py-2 text-zinc-800"
        >
          <span className="font-semibold">{p.adSoyad ?? p.AdSoyad}</span> —{" "}
          {
            {
              KabulEdildi: "WhatsApp bildirimi gönderildi",
              Basarisiz: "Başarısız / doğrulanamadı",
              Atlandi: "Atlandı",
            }[p.durum ?? p.Durum]
          }
          {(p.hata ?? p.Hata) && (
            <div className="text-red-700">{p.hata ?? p.Hata}</div>
          )}
        </div>
      ))}
      
    </section>
  );
}
