
import { useState } from "react";
import { getCookie as getClientCookie } from "@/utils/cookieService";
import { postDataAsync } from "@/utils/apiService";

const DURUM_SECENEKLERI = [
  "İncelemede",
  "Kontrol Edildi",
  "Tamamlandı",
];

const DURUM_RENKLERI = {
  "İncelemede":
    "border-amber-400 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300",

  "Kontrol Edildi":
    "border-blue-400 bg-blue-50 text-blue-700 dark:border-blue-800 dark:bg-blue-950/40 dark:text-blue-300",

  "Tamamlandı":
    "border-emerald-400 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300",
};

export default function SurecDurumuGuncelleModals(props) {
  if (!props.isOpen) return null;

  return (
    <SurecDurumuModalIcerik
      key={`${props.isEmriId}-${props.alan}`}
      {...props}
    />
  );
}

function SurecDurumuModalIcerik({
  onClose,
  isEmriId,
  alan,
  alanTitle,
  initialDurum,
  initialNot,
  onSaved,
}) {
  const [durum, setDurum] = useState(
    DURUM_SECENEKLERI.includes(initialDurum)
      ? initialDurum
      : "İncelemede"
  );

  const [not, setNot] = useState(initialNot ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleSave = async () => {
    if (saving) return;

    try {
      setSaving(true);
      setError("");

      const raw = getClientCookie("PersonelUserInfo");

      if (!raw) {
        throw new Error("Personel bilgisi bulunamadı.");
      }

      const parsed = JSON.parse(raw);
      const personel = parsed?.personel ?? parsed;

      const personelId = Number(
        personel?.id ??
        personel?.Id ??
        personel?.personelId ??
        personel?.PersonelId
      );

      if (!Number.isInteger(personelId) || personelId <= 0) {
        throw new Error("Geçersiz personel bilgisi.");
      }

      if (!isEmriId || !alan) {
        throw new Error("İş emri veya süreç alanı bulunamadı.");
      }

      if (!DURUM_SECENEKLERI.includes(durum)) {
        throw new Error("Süreç durumu seçiniz.");
      }

      const res = await postDataAsync(
        `is-emirleri/${isEmriId}/surec`,
        {
          personelId,
          alan,
          durum: durum.trim(),
          not: not.trim() || null,
        }
      );

      const savedId =
        res?.isEmriId ?? res?.IsEmriId;

      if (Number(savedId) !== Number(isEmriId)) {
        throw new Error("Süreç güncellenemedi.");
      }

      if (onSaved) {
        await onSaved(res);
      }

      onClose?.();

    } catch (err) {
      console.error("Süreç güncelleme hatası:", err);

      const responseData = err?.response?.data;

      setError(
        responseData?.message ||
        responseData?.Message ||
        (typeof responseData === "string"
          ? responseData
          : null) ||
        err?.message ||
        "Süreç güncellenemedi."
      );

    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-3 backdrop-blur-sm"
      onClick={() => {
        if (!saving) onClose?.();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`${alanTitle} süreç güncelleme`}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-4 shadow-xl dark:border-zinc-800 dark:bg-zinc-900"
      >
        {/* Başlık */}
        <div className="mb-3 flex items-start justify-between gap-2">
          <div>
            <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              {alanTitle}
            </div>

            <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
              Süreç Durumu Güncelleme
            </div>
          </div>

          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="rounded-md px-2 py-1 text-xs text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            ✕
          </button>
        </div>

        <div className="space-y-3">

          {/* Süreç Durumu */}
          <div>
            <div className="mb-1.5 text-[11px] font-semibold text-zinc-700 dark:text-zinc-300">
              Süreç Durumu
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {DURUM_SECENEKLERI.map((item) => (
                <button
                  key={item}
                  type="button"
                  disabled={saving}
                  aria-pressed={durum === item}
                  onClick={() => setDurum(item)}
                  className={`
                    flex items-center justify-center gap-1
                    rounded-lg border px-1.5 py-2
                    text-center text-[11px]
                    font-semibold transition
                    disabled:opacity-50
                    ${
                      durum === item
                        ? DURUM_RENKLERI[item]
                        : "border-zinc-200 bg-zinc-50 text-zinc-500 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-950/40 dark:text-zinc-400"
                    }
                  `}
                >
                  <span className="text-xs">
                    {durum === item ? "☑" : "☐"}
                  </span>

                  {item}
                </button>
              ))}
            </div>
          </div>

          {/* Süreç Notu */}
          <div>
            <label
              htmlFor="surec-notu"
              className="mb-1 block text-[11px] font-semibold text-zinc-700 dark:text-zinc-300"
            >
              Süreç Notu
            </label>

            <textarea
              id="surec-notu"
              value={not}
              disabled={saving}
              onChange={(e) => setNot(e.target.value)}
              rows={5}
              placeholder="Süreç ile ilgili açıklama yazınız..."
              className="w-full resize-y rounded-xl border border-zinc-200 bg-zinc-50 p-2 text-[12px] text-zinc-800 outline-none focus:border-zinc-400 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
            />
          </div>

          {/* Hata Mesajı */}
          {error && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 p-2 text-[11px] text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200"
            >
              {error}
            </div>
          )}

          {/* Alt Butonlar */}
          <div className="flex justify-end gap-2 border-t border-zinc-200 pt-3 dark:border-zinc-800">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="rounded-lg border border-zinc-200 px-3 py-1.5 text-[11px] font-semibold text-zinc-600 hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              Vazgeç
            </button>

            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="rounded-lg bg-zinc-900 px-4 py-1.5 text-[11px] font-semibold text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-zinc-100 dark:text-black"
            >
              {saving ? "Kaydediliyor..." : "Kaydet"}
            </button>
          </div>

        </div>
      </div>
    </div>
  );
}
