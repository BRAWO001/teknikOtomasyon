
import { useEffect, useRef, useState } from "react";
import { getDataAsync, postDataAsync } from "@/utils/apiService";

function extractBackendMsg(err) {
  const data = err?.response?.data;

  if (typeof data === "string") return data;

  return (
    data?.message ||
    data?.Message ||
    data?.error ||
    err?.message ||
    "İşlem sırasında bir hata oluştu."
  );
}

export default function HizliIsEmriDrawer({
  satinAlmaId,
  site,
  aciklama,
  onClose,
  onSuccess,
}) {
  const siteId = site?.id ?? site?.Id ?? null;
  const siteAd = site?.ad ?? site?.Ad ?? "";

  const submitLock = useRef(false);
  const createdResult = useRef(null);
  const [created, setCreated] = useState(false);

  // =====================================================
  // FORM
  // =====================================================

  const [form, setForm] = useState(() => {
    const metin = String(aciklama ?? "");
    const baslik = metin.trim();

    return {
      aptId: "",
      kisaBaslik:
        baslik.length > 55
          ? `${baslik.slice(0, 55)}...`
          : baslik,
      aciklama: metin,
      adresMetni: "",
    };
  });

  const [isAcilIs, setIsAcilIs] = useState(false);
  const [isDisIs, setIsDisIs] = useState(false);

  const [apts, setApts] = useState([]);
  const [personeller, setPersoneller] = useState([]);

  const [selectedPersonelIds, setSelectedPersonelIds] =
    useState([]);

  const [personelSearch, setPersonelSearch] = useState("");

  const [dataLoading, setDataLoading] = useState(true);
  const [dataError, setDataError] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const setField = (key, value) => {
    setForm((prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  // =====================================================
  // DRAWER AÇILDIĞINDA VERİLERİ ÇEK
  // =====================================================

  useEffect(() => {
    let active = true;

    const loadData = async () => {
      if (!siteId) {
        setDataError("Talebe ait site bulunamadı.");
        setDataLoading(false);
        return;
      }

      try {
        setDataLoading(true);
        setDataError("");

        const [siteData, personelData] = await Promise.all([
          getDataAsync(
            `SiteAptEvControllerSet/sites/${siteId}`
          ),

          getDataAsync(
            "Personeller/ByDurum?rolKod=30&aktifMi=true"
          ),
        ]);

        if (!active) return;

        setApts(
          siteData?.aptler ??
          siteData?.Aptler ??
          []
        );

        setPersoneller(
          Array.isArray(personelData)
            ? personelData
            : []
        );
      } catch (err) {
        if (active) {
          setDataError(extractBackendMsg(err));
        }
      } finally {
        if (active) {
          setDataLoading(false);
        }
      }
    };

    loadData();

    return () => {
      active = false;
    };
  }, [siteId]);

  // =====================================================
  // BODY SCROLL KONTROL
  // =====================================================

  useEffect(() => {
    const oldOverflow = document.body.style.overflow;

    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = oldOverflow;
    };
  }, []);

  // ESC İLE KAPAT

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape" && !submitLock.current) {
        if (createdResult.current) onSuccess?.(createdResult.current);
        else onClose?.();
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose, onSuccess]);

  // =====================================================
  // PERSONEL SEÇİMİ
  // =====================================================

  const togglePersonel = (id) => {
    if (submitLock.current || createdResult.current) return;

    setSelectedPersonelIds((prev) =>
      prev.includes(id)
        ? prev.filter((x) => x !== id)
        : [...prev, id]
    );
  };

  const getPersonelAd = (p) => {
    return (
      p.adSoyad ??
      p.AdSoyad ??
      `${p.ad ?? p.Ad ?? ""} ${
        p.soyad ?? p.Soyad ?? ""
      }`.trim()
    );
  };

  const filteredPersoneller = personeller.filter((p) =>
    getPersonelAd(p)
      .toLocaleLowerCase("tr-TR")
      .includes(
        personelSearch.trim().toLocaleLowerCase("tr-TR")
      )
  );

  // =====================================================
  // VALIDATION
  // =====================================================

  const validate = () => {
    if (!satinAlmaId)
      return "Satın alma talebi bulunamadı.";

    if (!siteId)
      return "Talebe ait site bulunamadı.";

    if (!form.aptId)
      return "Bölüm / blok seçmelisin.";

    if (!form.kisaBaslik.trim())
      return "Kısa başlık zorunludur.";

    return "";
  };

  // =====================================================
  // SUBMIT
  // =====================================================

  const onSubmit = async (e) => {
    e.preventDefault();

    if (submitLock.current || dataLoading || dataError)
      return;

    setError("");

    const validation = validate();

    if (validation) {
      setError(validation);
      return;
    }

    submitLock.current = true;

    try {
      setLoading(true);

      const payload = {
        satinAlmaId: Number(satinAlmaId),

        aptId: Number(form.aptId),

        kisaBaslik: form.kisaBaslik.trim(),

        aciklama: form.aciklama,

        adresMetni:
          form.adresMetni.trim() || null,

        acilMi: isAcilIs,

        disIsMi: isDisIs,

        personelIdler: [], // Atama ve SMS mevcut Personeller endpointinden yapılır.
      };

      let res = createdResult.current;
      if (!res) {
        res = await postDataAsync("is-emirleri/hizli-is-emri", payload);
        if (!(res?.ok ?? res?.Ok)) {
          throw new Error(res?.message || res?.Message ||
            "İş emri oluşturma işlemi doğrulanamadı.");
        }
        createdResult.current = res;
        setCreated(true);
      }

      const isEmriId = Number(res?.id ?? res?.Id);
      if (!Number.isInteger(isEmriId) || isEmriId <= 0) {
        throw new Error("İş emri kaydedildi ancak ID alınamadı. Sayfayı yenileyip görevlendirmeyi kontrol edin.");
      }

      if (selectedPersonelIds.length > 0) {
        const body = selectedPersonelIds.map((pid) => ({ personelId: pid }));
        await postDataAsync(`Personeller/${isEmriId}/personeller`, body);
      }

      onSuccess?.(res);
    } catch (err) {
      console.error("Hızlı iş emri oluşturulamadı:", err);

      setError(createdResult.current
        ? `İş emri oluşturuldu ve eşlendi. Görevlendirme tamamlanamadı: ${extractBackendMsg(err)}. Tekrar deneyebilirsiniz.`
        : extractBackendMsg(err));
    } finally {
      submitLock.current = false;
      setLoading(false);
    }
  };

  // =====================================================
  // UI CLASS
  // =====================================================

  const inputClass =
    "w-full rounded-lg border border-zinc-200 bg-white " +
    "px-3 py-2.5 text-[13px] text-zinc-900 outline-none " +
    "transition focus:border-emerald-500 " +
    "focus:ring-2 focus:ring-emerald-500/10 " +
    "dark:border-zinc-700 dark:bg-zinc-950 " +
    "dark:text-zinc-100 disabled:opacity-60";

  const labelClass =
    "mb-1.5 block text-[11px] font-bold " +
    "text-zinc-600 dark:text-zinc-400";

  // =====================================================
  // RENDER
  // =====================================================

  return (
    <div className="fixed inset-0 z-[100]">

      {/* BACKDROP */}

      <div
        className="absolute inset-0 bg-black/50"
        onClick={() => {
          if (!submitLock.current) {
            if (createdResult.current) onSuccess?.(createdResult.current);
            else onClose?.();
          }
        }}
      />

      {/* DRAWER */}

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="hizli-is-emri-title"
        className="
          absolute inset-y-0 right-0
          flex h-full w-full flex-col
          bg-white shadow-2xl
          dark:bg-zinc-900
          sm:max-w-[560px]
          sm:border-l sm:border-zinc-200
          dark:sm:border-zinc-800
        "
      >

        {/* HEADER */}

        <div className="flex shrink-0 items-center justify-between border-b border-zinc-200 px-5 py-4 dark:border-zinc-800">

          <div className="flex items-center gap-3">

            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400">

              <svg
                className="h-5 w-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                viewBox="0 0 24 24"
              >
                <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
              </svg>

            </div>

            <div>
              <h2
                id="hizli-is-emri-title"
                className="text-sm font-extrabold text-zinc-900 dark:text-white"
              >
                Hızlı İş Emri Oluştur
              </h2>

              <p className="mt-0.5 text-[11px] text-zinc-500">
                Talep üzerinden teknik iş emri oluştur
              </p>
            </div>

          </div>

          <button
            type="button"
            disabled={loading}
            onClick={() => createdResult.current ? onSuccess?.(createdResult.current) : onClose?.()}
            aria-label="Kapat"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-50"
          >
            <svg
              className="h-5 w-5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              viewBox="0 0 24 24"
            >
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>

        </div>

        {/* FORM */}

        <form
          onSubmit={onSubmit}
          className="flex min-h-0 flex-1 flex-col"
        >

          {/* SCROLLABLE CONTENT */}

          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-5">

            {/* BİLGİ KARTI */}

            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 dark:border-emerald-900 dark:bg-emerald-950/30">

              <div className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                Otomatik Talep Eşleme
              </div>

             
            </div>

            {dataError && (
              <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-400">
                {dataError}
              </div>
            )}

            {/* SITE */}

            <div>
              <label className={labelClass}>
                Site / Proje
              </label>

              <div className="flex items-center gap-2">

                <input
                  value={siteAd}
                  readOnly
                  className={`${inputClass} cursor-not-allowed`}
                />

                <div className="shrink-0 rounded-lg bg-zinc-100 px-2 py-2 text-[10px] font-bold text-zinc-500 dark:bg-zinc-800">
                  Otomatik
                </div>

              </div>
            </div>

            {/* BÖLÜM / BLOK */}

            <div>
              <label htmlFor="hizli-apt" className={labelClass}>
                Bölüm / Blok *
              </label>

              <select
                id="hizli-apt"
                value={form.aptId}
                onChange={(e) =>
                  setField("aptId", e.target.value)
                }
                disabled={dataLoading || loading || created}
                className={inputClass}
                required
              >
                <option value="">
                  {dataLoading
                    ? "Bölümler yükleniyor..."
                    : "Bölüm / blok seçiniz"}
                </option>

                {apts.map((apt) => {
                  const id = apt.id ?? apt.Id;

                  return (
                    <option key={id} value={id}>
                      {apt.ad ?? apt.Ad}
                    </option>
                  );
                })}
              </select>
            </div>

            {/* KISA BAŞLIK */}

            <div>
              <label htmlFor="hizli-baslik" className={labelClass}>
                Kısa Başlık *
              </label>

              <input
                id="hizli-baslik"
                type="text"
                value={form.kisaBaslik}
                onChange={(e) =>
                  setField("kisaBaslik", e.target.value)
                }
                disabled={loading || created}
                className={inputClass}
                placeholder="İş emri kısa başlığı"
                required
              />
            </div>

            {/* AÇIKLAMA */}

            <div>
              <label htmlFor="hizli-aciklama" className={labelClass}>
                İş Emri Açıklaması
              </label>

              <textarea
                id="hizli-aciklama"
                rows={5}
                value={form.aciklama}
                onChange={(e) =>
                  setField("aciklama", e.target.value)
                }
                disabled={loading || created}
                className={`${inputClass} resize-y`}
                placeholder="İş emri açıklaması"
              />
            </div>

            {/* ADRES */}

            <div>
              <label htmlFor="hizli-adres" className={labelClass}>
                Adres / Konum
              </label>

              <textarea
                id="hizli-adres"
                rows={2}
                value={form.adresMetni}
                onChange={(e) =>
                  setField("adresMetni", e.target.value)
                }
                disabled={loading || created}
                className={`${inputClass} resize-y`}
                placeholder="İsteğe bağlı adres bilgisi"
              />
            </div>

            {/* ACİL / DIŞ İŞ */}

            <div className="grid grid-cols-2 gap-3">

              <button
                type="button"
                disabled={loading || created}
                aria-pressed={isAcilIs}
                onClick={() => setIsAcilIs((prev) => !prev)}
                className={`flex cursor-pointer items-center justify-between rounded-xl border p-3 text-xs font-bold transition ${
                  isAcilIs
                    ? "border-red-400 bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-400"
                    : "border-zinc-200 bg-zinc-50 text-zinc-600 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-400"
                }`}
              >
                Acil İş

                <span
                  className={`relative h-5 w-9 rounded-full transition-colors ${
                    isAcilIs
                      ? "bg-red-500"
                      : "bg-zinc-300 dark:bg-zinc-700"
                  }`}
                >
                  <span
                    className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-transform ${
                      isAcilIs
                        ? "translate-x-[18px] left-0"
                        : "translate-x-0.5 left-0"
                    }`}
                  />
                </span>
              </button>

              <button
                type="button"
                disabled={loading || created}
                aria-pressed={isDisIs}
                onClick={() => setIsDisIs((prev) => !prev)}
                className={`flex cursor-pointer items-center justify-between rounded-xl border p-3 text-xs font-bold transition ${
                  isDisIs
                    ? "border-blue-400 bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-400"
                    : "border-zinc-200 bg-zinc-50 text-zinc-600 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-400"
                }`}
              >
                Dış İş

                <span
                  className={`relative h-5 w-9 rounded-full transition-colors ${
                    isDisIs
                      ? "bg-blue-500"
                      : "bg-zinc-300 dark:bg-zinc-700"
                  }`}
                >
                  <span
                    className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-transform ${
                      isDisIs
                        ? "translate-x-[18px] left-0"
                        : "translate-x-0.5 left-0"
                    }`}
                  />
                </span>
              </button>

            </div>

            {/* PERSONEL SEÇİMİ */}

            <div className="rounded-xl border border-zinc-200 p-3 dark:border-zinc-800">

              <div className="mb-3 flex items-center justify-between">

                <div className="text-xs font-extrabold text-zinc-900 dark:text-zinc-100">
                  Personel Ataması
                </div>

                <span className="rounded-full bg-emerald-100 px-2 py-1 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400">
                  {selectedPersonelIds.length} seçildi
                </span>

              </div>

              <input
                type="search"
                value={personelSearch}
                onChange={(e) =>
                  setPersonelSearch(e.target.value)
                }
                className={inputClass}
                placeholder="Personel ara..."
              />

              <div className="mt-3 max-h-[230px] space-y-1.5 overflow-y-auto">

                {dataLoading ? (
                  <div className="py-5 text-center text-xs text-zinc-500">
                    Personeller yükleniyor...
                  </div>
                ) : filteredPersoneller.length === 0 ? (
                  <div className="py-5 text-center text-xs text-zinc-500">
                    Personel bulunamadı.
                  </div>
                ) : (
                  filteredPersoneller.map((p) => {
                    const pid = Number(p.id ?? p.Id);

                    const selected =
                      selectedPersonelIds.includes(pid);

                    return (
                      <button
                        type="button"
                        key={pid}
                        disabled={loading || created}
                        aria-pressed={selected}
                        onClick={() => togglePersonel(pid)}
                        className={`flex w-full cursor-pointer items-center justify-between rounded-lg border px-3 py-2.5 text-left text-xs transition ${
                          selected
                            ? "border-emerald-400 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/40"
                            : "border-zinc-200 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-800"
                        }`}
                      >
                        <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                          {getPersonelAd(p)}
                        </span>

                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                            selected
                              ? "border-emerald-600 bg-emerald-600 text-white"
                              : "border-zinc-300 dark:border-zinc-600"
                          }`}
                        >
                          {selected && (
                            <svg
                              className="h-3.5 w-3.5"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2.5"
                              viewBox="0 0 24 24"
                            >
                              <path d="M5 12l4 4L19 6" />
                            </svg>
                          )}
                        </span>

                      </button>
                    );
                  })
                )}

              </div>
            </div>

            {/* ERROR */}

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-400"
              >
                {error}
              </div>
            )}

          </div>

          {/* FOOTER */}

          <div className="shrink-0 border-t border-zinc-200 bg-white p-4 pb-[max(1rem,env(safe-area-inset-bottom))] dark:border-zinc-800 dark:bg-zinc-900">

            <div className="flex items-center gap-3">

              <button
                type="button"
                onClick={() => createdResult.current ? onSuccess?.(createdResult.current) : onClose?.()}
                disabled={loading}
                className="h-11 cursor-pointer rounded-xl border border-zinc-200 px-5 text-xs font-bold text-zinc-600 transition hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800 disabled:opacity-50"
              >
                Vazgeç
              </button>

              <button
                type="submit"
                disabled={
                  loading ||
                  dataLoading ||
                  !!dataError ||
                  !siteId ||
                  !form.aptId
                }
                className="flex h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-xs font-extrabold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                    İş Emri Oluşturuluyor...
                  </>
                ) : (
                  <>
                    <svg
                      className="h-4 w-4"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      viewBox="0 0 24 24"
                    >
                      <path d="M12 5v14M5 12h14" />
                    </svg>

                    {created ? "Görevlendirmeyi Tekrar Dene" : "İş Emri Oluştur ve Eşle"}
                  </>
                )}
              </button>

            </div>

          </div>

        </form>

      </div>
    </div>
  );
}
