
import { useEffect, useState } from "react";
import { postDataAsync } from "../../utils/apiService";

export default function IsEmriDetayCiktiDurumu({
  isEmriId,
  ciktiAlindiMi = false,
  onUpdated,
}) {
  const [alindiMi, setAlindiMi] = useState(
    ciktiAlindiMi === true
  );

  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setAlindiMi(ciktiAlindiMi === true);
  }, [isEmriId, ciktiAlindiMi]);

  const handleUpdate = async () => {
    if (saving || !isEmriId) return;

    const yeniDurum = !alindiMi;

    try {
      setSaving(true);

      await postDataAsync(
        `is-emirleri/${isEmriId}/cikti-durumu`,
        {
          ciktiAlindiMi: yeniDurum,
        }
      );

      // Kayıt başarılıysa butonu güncelle
      setAlindiMi(yeniDurum);

      // Ana sayfadaki record değerini güncelle
      onUpdated?.({
        id: isEmriId,
        ciktiAlindiMi: yeniDurum,
      });

    } catch (error) {
      console.error("Çıktı durumu güncelleme hatası:", error);

      alert(
        error?.response?.data?.message ||
        "Çıktı durumu güncellenemedi."
      );
    } finally {
      setSaving(false);
    }
  };



return (
  <button
    type="button"
    onClick={handleUpdate}
    disabled={saving || !isEmriId}
    className={`
      inline-flex items-center justify-center
      self-center w-fit h-6 shrink-0
      gap-1 rounded-md border px-1.5
      text-[10px] font-semibold leading-none
      whitespace-nowrap transition
      disabled:opacity-50 print:hidden
      ${
        alindiMi
          ? "border-green-300 bg-green-100 text-green-700 hover:bg-green-200"
          : "border-red-300 bg-red-100 text-red-700 hover:bg-red-200"
      }
    `}
  >
    <span className="text-xs leading-none">
      {alindiMi ? "☑" : "☐"}
    </span>

    {saving
      ? "Kaydediliyor..."
      : alindiMi
      ? "Çıktı Alındı"
      : "Çıktı Alınmadı"}
  </button>
);


}
