
import { useEffect, useMemo, useState } from "react";
import { getCookie as getClientCookie } from "@/utils/cookieService";
import SurecDurumuGuncelleModals from "@/components/isEmriDetay/SurecDurumuGuncelleModals";

export default function IsEmriDetaySurecDurumlari({
  record,
  onUpdated,
}) {
  const pick = (obj, camel, pascal) =>
    obj?.[camel] ?? obj?.[pascal] ?? null;

  const [personel, setPersonel] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [activeAlan, setActiveAlan] = useState(null);

  useEffect(() => {
    if (typeof window === "undefined") return;

    try {
      const c = getClientCookie("PersonelUserInfo");

      if (!c) return;

      const parsed = JSON.parse(c);

      setPersonel(parsed?.personel ?? parsed);
    } catch (e) {
      console.error("PersonelUserInfo parse error:", e);
      setPersonel(null);
    }
  }, []);

  // ===========================
  // ROL ÇÖZÜMÜ
  // ===========================

  const rolKod = useMemo(() => {
    if (!personel) return null;

    const raw =
      personel?.rolKod ??
      personel?.RolKod ??
      personel?.rol ??
      personel?.Rol ??
      personel?.role ??
      personel?.Role ??
      null;

    if (
      raw != null &&
      String(raw).trim() !== "" &&
      !isNaN(Number(raw))
    ) {
      return Number(raw);
    }

    return null;
  }, [personel]);

  const canEditProje = rolKod === 40;
  const canEditOp = rolKod === 90;

  // İdari Müdür rolü şimdilik 90
  const canEditIdari = rolKod === 90;

  const fmt = (v) => {
    const s = (v ?? "").toString().trim();

    return s ? s : null;
  };

  const toneClasses = (tone) => {
    if (tone === "emerald")
      return "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200";

    if (tone === "sky")
      return "border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-900 dark:bg-sky-950/30 dark:text-sky-200";

    if (tone === "amber")
      return "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200";

    if (tone === "violet")
      return "border-violet-200 bg-violet-50 text-violet-800 dark:border-violet-900 dark:bg-violet-950/30 dark:text-violet-200";

    return "border-zinc-200 bg-zinc-50 text-zinc-800 dark:border-zinc-800 dark:bg-zinc-950/30 dark:text-zinc-200";
  };

  // ===========================
  // SÜREÇ ALANLARI
  // ===========================

  const surecler = [
    {
      alan: "PROJE",
      title: "Proje Yöneticisi",
      tone: "emerald",
      canEdit: canEditProje,

      durum: fmt(
        pick(
          record,
          "projeYoneticiSurecDurumu",
          "ProjeYoneticiSurecDurumu"
        )
      ),

      not: fmt(
        pick(
          record,
          "projeYoneticiSurecNotu",
          "ProjeYoneticiSurecNotu"
        )
      ),
    },

    {
      alan: "OP_TEK",
      title: "Operasyon Teknik Müdür",
      tone: "sky",
      canEdit: canEditOp,

      durum: fmt(
        pick(
          record,
          "operasyonTeknikMudurSurecDurumu",
          "OperasyonTeknikMudurSurecDurumu"
        )
      ),

      not: fmt(
        pick(
          record,
          "operasyonTeknikMudurSurecNotu",
          "OperasyonTeknikMudurSurecNotu"
        )
      ),
    },

    {
      alan: "OP_GEN",
      title: "Operasyon Genel Müdür",
      tone: "amber",
      canEdit: canEditOp,

      durum: fmt(
        pick(
          record,
          "operasyonGenelMudurSurecDurumu",
          "OperasyonGenelMudurSurecDurumu"
        )
      ),

      not: fmt(
        pick(
          record,
          "operasyonGenelMudurSurecNotu",
          "OperasyonGenelMudurSurecNotu"
        )
      ),
    },

    {
      alan: "IDARI",
      title: "İdari Müdür",
      tone: "violet",
      canEdit: canEditIdari,

      durum: fmt(
        pick(
          record,
          "idariMudurSurecDurumu",
          "IdariMudurSurecDurumu"
        )
      ),

      not: fmt(
        pick(
          record,
          "idariMudurSurecNotu",
          "IdariMudurSurecNotu"
        )
      ),
    },
  ];

  const activeSurec = surecler.find(
    (item) => item.alan === activeAlan
  );

  const openModal = (alan) => {
    setActiveAlan(alan);
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setActiveAlan(null);
  };

  return (
    <>
      <section className="mt-3 rounded-2xl border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900 print:border-0 print:bg-transparent print:p-0">
        <div className="mb-2 flex items-center justify-between">
          <div>
            <h3 className="text-[12px] font-semibold text-zinc-800 dark:text-zinc-100">
              Süreç Durumları
            </h3>

            <div className="text-[10px] text-zinc-500 dark:text-zinc-400">
              (Proje / Operasyon / İdari takip notları)
            </div>
          </div>

          <div className="text-[10px] text-zinc-500 dark:text-zinc-400">
            {rolKod ? `Rol: ${rolKod}` : "Rol okunamadı"}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
          {surecler.map((item) => (
            <div
              key={item.alan}
              className={`rounded-xl border p-2 ${toneClasses(
                item.tone
              )}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-[11px] font-semibold">
                  {item.title}
                </div>

                {item.canEdit && (
                  <button
                    type="button"
                    onClick={() => openModal(item.alan)}
                    className="rounded-md bg-zinc-900 px-2 py-1 text-[10px] font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-50 dark:text-black dark:hover:bg-zinc-200 print:hidden"
                  >
                    Güncelle
                  </button>
                )}
              </div>

              <div className="mt-1.5">
                <span className="inline-flex rounded-full bg-white/70 px-2 py-0.5 text-[10px] font-semibold text-zinc-700 ring-1 ring-black/5 dark:bg-black/20 dark:text-zinc-200 dark:ring-white/10">
                  {item.durum ?? "Henüz girilmedi"}
                </span>
              </div>

              <div className="mt-2 min-h-[45px] rounded-lg bg-white/60 p-2 text-[11px] text-zinc-700 ring-1 ring-black/5 dark:bg-black/20 dark:text-zinc-200 dark:ring-white/10">
                <div className="whitespace-pre-wrap break-words">
                  {item.not ?? "Not yok."}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {modalOpen && activeSurec && (
        <SurecDurumuGuncelleModals
          key={activeAlan}
          isOpen={modalOpen}
          onClose={closeModal}
          isEmriId={record?.id ?? record?.Id}
          alan={activeAlan}
          alanTitle={activeSurec.title}
          initialDurum={activeSurec.durum}
          initialNot={activeSurec.not}
          onSaved={async () => {
            if (onUpdated) {
              await onUpdated();
            }
          }}
        />
      )}
    </>
  );
}
