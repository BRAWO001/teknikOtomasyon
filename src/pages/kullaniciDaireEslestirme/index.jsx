//src/pages/kullaniciDaireEslestirme/index.jsx
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getDataAsync, postDataAsync } from "../../utils/apiService";
import { createPortal } from "react-dom";

const ILISKI_TIPLERI = [
  { id: 1, ad: "Ev Sahibi (Kat Maliki)" },
  { id: 2, ad: "Kiracı" },
  { id: 3, ad: "Oturan" },
  { id: 4, ad: "Vekil" },
  { id: 5, ad: "İş Yeri Yetkilisi" },
];

const DOGAL_SIRALAYICI = new Intl.Collator("tr-TR", {
  numeric: true,
  sensitivity: "base",
});

const inputClass =
  "w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-2 text-sm outline-none transition focus:border-zinc-400 focus:ring-2 focus:ring-zinc-200 disabled:cursor-not-allowed disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-500 dark:focus:ring-zinc-800";

export default function KullaniciDaireEslestirme() {
  const [sites, setSites] = useState([]);
  const [apts, setApts] = useState([]);
  const [siteId, setSiteId] = useState("");
  const [aptId, setAptId] = useState("");

  const [kullaniciArama, setKullaniciArama] = useState("");
  const [kullanicilar, setKullanicilar] = useState([]);
  const [kullaniciToplam, setKullaniciToplam] = useState(0);
  const [secilenKullanici, setSecilenKullanici] = useState(null);
  const [detayAcik, setDetayAcik] = useState(false);
  const [detayYenileme, setDetayYenileme] = useState(0);
  const [aramaYenileme, setAramaYenileme] = useState(0);
  const bolumIstekNo = useRef(0);
  const aptIstekNo = useRef(0);
  const kaydetKilit = useRef(false);

  const [bolumArama, setBolumArama] = useState("");
  const [bolumler, setBolumler] = useState([]);
  const [secilenBolumId, setSecilenBolumId] = useState(null);

  const [iliskiTipi, setIliskiTipi] = useState(1);
  const [aciklama, setAciklama] = useState("");

  const [sitesLoading, setSitesLoading] = useState(true);
  const [aptLoading, setAptLoading] = useState(false);
  const [kullaniciLoading, setKullaniciLoading] = useState(false);
  const [bolumLoading, setBolumLoading] = useState(false);
  const [kaydetLoading, setKaydetLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const secilenBolum = useMemo(
    () => bolumler.find((x) => x.id === secilenBolumId) || null,
    [bolumler, secilenBolumId],
  );

  const siraliAptler = useMemo(
    () =>
      [...apts].sort((a, b) =>
        DOGAL_SIRALAYICI.compare(a.ad || "", b.ad || ""),
      ),
    [apts],
  );

  const filtreliVeSiraliBolumler = useMemo(() => {
    const aranan = turkceKucult(bolumArama.trim());

    return bolumler
      .filter((bolum) => {
        if (!aranan) return true;

        return [
          bolum.blokAdi,
          bolum.katNo,
          bolum.daireNo,
          bolum.bagimsizBolumNo,
          bolum.daireTipi,
        ].some((deger) => turkceKucult(deger).includes(aranan));
      })
      .sort(bolumleriDogalSirala);
  }, [bolumler, bolumArama]);

  const blokGruplari = useMemo(
    () => bolumleriBloklaraAyir(filtreliVeSiraliBolumler, apts),
    [filtreliVeSiraliBolumler, apts],
  );

  const blokOzetleri = useMemo(
    () => bolumOzetleriniHesapla(bolumler, apts),
    [bolumler, apts],
  );

  const genelOzet = useMemo(() => bolumOzetiHesapla(bolumler), [bolumler]);

  useEffect(() => {
    let aktif = true;

    const loadSites = async () => {
      try {
        setSitesLoading(true);
        const data = await getDataAsync("SiteAptEvControllerSet/sites");
        if (aktif) setSites(Array.isArray(data) ? data : []);
      } catch (err) {
        if (aktif) setError(getErrorMessage(err, "Siteler alınamadı."));
      } finally {
        if (aktif) setSitesLoading(false);
      }
    };

    loadSites();
    return () => {
      aktif = false;
    };
  }, []);

  // Kullanıcı yazmayı bıraktıktan 350 ms sonra arama yapılır.
  useEffect(() => {
    const aranan = kullaniciArama.trim();
    if (aranan.length < 2) {
      setKullanicilar([]);
      setKullaniciToplam(0);
      setKullaniciLoading(false);
      return undefined;
    }

    let aktif = true;
    const timer = setTimeout(async () => {
      try {
        setKullaniciLoading(true);
        setError("");
        const data = await getDataAsync(
          `AppMobil/eslestirme/kullanicilar?arama=${encodeURIComponent(
            aranan,
          )}&limit=30`,
        );

        if (!aktif) return;
        setKullanicilar(Array.isArray(data?.items) ? data.items : []);
        setKullaniciToplam(Number(data?.total || 0));
      } catch (err) {
        if (aktif) {
          setKullanicilar([]);
          setKullaniciToplam(0);
          setError(getErrorMessage(err, "Kullanıcı araması yapılamadı."));
        }
      } finally {
        if (aktif) setKullaniciLoading(false);
      }
    }, 350);

    return () => {
      aktif = false;
      clearTimeout(timer);
    };
  }, [kullaniciArama, aramaYenileme]);

  const loadBolumler = useCallback(async () => {
    const istekNo = ++bolumIstekNo.current;
    if (!siteId) {
      setBolumler([]);
      setSecilenBolumId(null);
      setBolumLoading(false);
      return;
    }

    try {
      setBolumLoading(true);
      setError("");

      const params = new URLSearchParams({ siteId: String(siteId) });
      if (aptId) params.set("aptId", String(aptId));
      const data = await getDataAsync(
        `AppMobil/eslestirme/bolumler?${params.toString()}`,
      );
      if (istekNo !== bolumIstekNo.current) return;
      const yeniBolumler = Array.isArray(data?.items) ? data.items : [];

      setBolumler(yeniBolumler);
      setSecilenBolumId((oncekiId) =>
        yeniBolumler.some((x) => x.id === oncekiId) ? oncekiId : null,
      );
    } catch (err) {
      if (istekNo !== bolumIstekNo.current) return;
      setBolumler([]);
      setSecilenBolumId(null);
      setError(getErrorMessage(err, "Bağımsız bölümler alınamadı."));
    } finally {
      if (istekNo === bolumIstekNo.current) setBolumLoading(false);
    }
  }, [siteId, aptId]);

  // Site veya blok değiştiğinde bütün bölümleri bir kez alır.
  // Daire araması ve doğal sıralama tarayıcıda yapılır.
  useEffect(() => {
    loadBolumler();
    return () => {
      bolumIstekNo.current += 1;
    };
  }, [loadBolumler]);

  const onSiteChange = async (value) => {
    if (kaydetKilit.current) return;
    const istekNo = ++aptIstekNo.current;
    bolumIstekNo.current += 1;
    setBolumler([]);
    setBolumLoading(Boolean(value));
    setSiteId(value);
    setAptId("");
    setApts([]);
    setBolumArama("");
    setSecilenBolumId(null);
    setSuccess("");

    if (!value) {
      setAptLoading(false);
      return;
    }

    try {
      setAptLoading(true);
      setError("");
      const data = await getDataAsync(`SiteAptEvControllerSet/sites/${value}`);
      if (istekNo !== aptIstekNo.current) return;
      setApts(Array.isArray(data?.aptler) ? data.aptler : []);
    } catch (err) {
      if (istekNo === aptIstekNo.current)
        setError(getErrorMessage(err, "Seçilen sitenin blokları alınamadı."));
    } finally {
      if (istekNo === aptIstekNo.current) setAptLoading(false);
    }
  };

  const onAptChange = (value) => {
    if (kaydetKilit.current) return;
    bolumIstekNo.current += 1;
    setBolumler([]);
    setBolumLoading(true);
    setAptId(value);
    setBolumArama("");
    setSecilenBolumId(null);
    setSuccess("");
  };

  const onKaydet = async () => {
    if (kaydetKilit.current || bolumLoading) return;
    setError("");
    setSuccess("");

    if (!secilenKullanici) {
      setError("Önce sol taraftan bir kişi seçmelisiniz.");
      return;
    }
    if (!secilenBolum) {
      setError("Önce sağ taraftan bir bağımsız bölüm seçmelisiniz.");
      return;
    }

    const ayniKayitVar = (secilenBolum.kayitliKisiler || []).some(
      (x) =>
        x.kullaniciId === secilenKullanici.id &&
        x.iliskiTipKod === Number(iliskiTipi),
    );

    if (ayniKayitVar) {
      setError("Bu kişi, seçilen bölüme aynı ilişki türüyle zaten kayıtlı.");
      return;
    }

    kaydetKilit.current = true;
    try {
      setKaydetLoading(true);
      const response = await postDataAsync("AppMobil/eslestirme/kaydet", {
        kullaniciId: secilenKullanici.id,
        daireMeskenBolumId: secilenBolum.id,
        iliskiTipi: Number(iliskiTipi),
        baslangicTarihi: new Date().toISOString(),
        bitisTarihi: null,
        aciklama: aciklama.trim() || null,
        rolKaydiDaOlusturulsunMu: true,
        rolTipi: null,
      });

      setSuccess(response?.message || "Kişi ve bağımsız bölüm eşleştirildi.");
      setAciklama("");
      setDetayYenileme((x) => x + 1);
      setAramaYenileme((x) => x + 1);
      await loadBolumler();
    } catch (err) {
      setError(getErrorMessage(err, "Eşleştirme kaydedilemedi."));
    } finally {
      kaydetKilit.current = false;
      setKaydetLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-zinc-50 p-2 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-50 md:p-3">
      <div className="mx-auto max-w-7xl">
        <div className="mb-3">
          <h1 className="text-xl font-semibold tracking-tight">
            Kişi – Bağımsız Bölüm Eşleştirme
          </h1>
          <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
            Soldan kişiyi, sağdan gerçek mesken bölümünü seçip ilişki türünü
            kaydedin.
          </p>
        </div>

        {(error || success) && (
          <div
            className={`mb-3 rounded-lg border p-2.5 text-sm ${
              error
                ? "border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200"
                : "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200"
            }`}
          >
            {error || success}
          </div>
        )}

        <div className="grid gap-3 lg:grid-cols-2">
          <Panel
            title="1. Kişiyi seç"
            description="Ad, soyad, firma, telefon veya e-posta ile arayın."
          >
            <input
              className={inputClass}
              value={kullaniciArama}
              onChange={(e) => {
                setKullaniciArama(e.target.value);
                setSuccess("");
              }}
              placeholder="Örn. Ahmet Yılmaz veya 0532..."
              autoComplete="off"
              disabled={kaydetLoading}
            />

            <div className="mt-1.5 flex min-h-4 items-center justify-between text-[11px] text-zinc-500">
              <span>
                {kullaniciArama.trim().length < 2
                  ? "Aramak için en az 2 karakter yazın."
                  : kullaniciLoading
                    ? "Kişiler aranıyor..."
                    : `${kullaniciToplam} kayıt bulundu`}
              </span>
              {kullaniciToplam > 30 && <span>İlk 30 sonuç gösteriliyor</span>}
            </div>

            <div className="mt-2 max-h-[500px] space-y-1.5 overflow-y-auto pr-1">
              {kullanicilar.map((kisi) => {
                const secili = secilenKullanici?.id === kisi.id;
                return (
                  <button
                    key={kisi.id}
                    type="button"
                    disabled={kaydetLoading}
                    aria-pressed={secili}
                    onClick={() => {
                      if (kaydetKilit.current) return;
                      setSecilenKullanici(kisi);
                      setSuccess("");
                    }}
                    className={`w-full rounded-lg border p-2.5 text-left transition ${
                      secili
                        ? "border-blue-500 bg-blue-50 ring-2 ring-blue-100 dark:bg-blue-950/30 dark:ring-blue-950"
                        : "border-zinc-200 bg-white hover:border-zinc-400 dark:border-zinc-800 dark:bg-zinc-950 dark:hover:border-zinc-600"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-semibold">
                          {kisi.adSoyad ||
                            kisi.firmaAdi ||
                            `Kullanıcı #${kisi.id}`}
                        </div>
                        <div className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                          {[kisi.telefon, kisi.email]
                            .filter(Boolean)
                            .join(" · ") || "İletişim bilgisi yok"}
                        </div>
                      </div>
                      <Badge>{kisi.kullaniciTipAd}</Badge>
                    </div>
                    <div className="mt-1 text-[11px] text-zinc-500">
                      Aktif bölüm ilişkisi: {kisi.aktifIliskiSayisi || 0}
                    </div>
                  </button>
                );
              })}

              {!kullaniciLoading &&
                kullaniciArama.trim().length >= 2 &&
                kullanicilar.length === 0 && (
                  <EmptyState text="Aramanıza uygun aktif kullanıcı bulunamadı." />
                )}
            </div>
          </Panel>

          <Panel
            title="2. Bağımsız bölümü seç"
            description="Site ve blok seçildiğinde kayıtlı kişilerle birlikte bölümler gelir."
          >
            <div className="grid gap-2 sm:grid-cols-2">
              <Field label="Site">
                <select
                  className={inputClass}
                  value={siteId}
                  onChange={(e) => onSiteChange(e.target.value)}
                  disabled={sitesLoading || kaydetLoading}
                >
                  <option value="">
                    {sitesLoading ? "Siteler yükleniyor..." : "Site seçiniz"}
                  </option>
                  {sites.map((site) => (
                    <option key={site.id} value={site.id}>
                      {site.ad}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="Bölüm / Blok">
                <select
                  className={inputClass}
                  value={aptId}
                  onChange={(e) => onAptChange(e.target.value)}
                  disabled={!siteId || aptLoading || kaydetLoading}
                >
                  <option value="">
                    {!siteId
                      ? "Önce site seçiniz"
                      : aptLoading
                        ? "Bloklar yükleniyor..."
                        : "Tüm bloklar"}
                  </option>
                  {siraliAptler.map((apt) => (
                    <option key={apt.id} value={apt.id}>
                      {apt.ad}
                    </option>
                  ))}
                </select>
              </Field>
            </div>

            <div className="mt-2">
              <input
                className={inputClass}
                value={bolumArama}
                onChange={(e) => setBolumArama(e.target.value)}
                placeholder="Daire no, bağımsız bölüm no, kat veya blok ara"
                disabled={!siteId}
              />
            </div>

            {siteId && !bolumLoading && (
              <div className="mt-2 grid grid-cols-3 gap-1.5">
                <SummaryBox
                  label="Bağımsız bölüm"
                  value={genelOzet.bolumSayisi}
                />
                <SummaryBox
                  label="Toplam kişi"
                  value={genelOzet.tekilKisiSayisi}
                  highlighted
                />
                <SummaryBox
                  label="Boş bölüm"
                  value={genelOzet.bosBolumSayisi}
                />
              </div>
            )}

            <div className="mt-2 max-h-[470px] space-y-2 overflow-y-auto pr-1">
              {bolumLoading && (
                <EmptyState text="Bağımsız bölümler yükleniyor..." />
              )}

              {!bolumLoading &&
                blokGruplari.map((grup) => {
                  const tamOzet =
                    blokOzetleri.get(grup.anahtar) ||
                    bolumOzetiHesapla(grup.bolumler);

                  return (
                    <section
                      key={grup.anahtar}
                      className="overflow-hidden rounded-lg border border-zinc-200 bg-zinc-50/70 dark:border-zinc-800 dark:bg-zinc-950/40"
                    >
                      <div className="flex items-center justify-between gap-2 border-b border-zinc-200 px-2.5 py-1.5 dark:border-zinc-800">
                        <div className="text-xs font-semibold">{grup.ad}</div>
                        <div className="flex items-center gap-1.5 text-[10px] text-zinc-500">
                          <span>{tamOzet.bolumSayisi} bölüm</span>
                          <span>·</span>
                          <span className="font-semibold text-violet-700 dark:text-violet-300">
                            {tamOzet.tekilKisiSayisi} kişi
                          </span>
                        </div>
                      </div>

                      <div className="space-y-1 p-1.5">
                        {grup.bolumler.map((bolum) => {
                          const secili = secilenBolumId === bolum.id;
                          const kisiler = bolum.kayitliKisiler || [];

                          return (
                            <button
                              key={bolum.id}
                              type="button"
                              disabled={kaydetLoading || bolumLoading}
                              aria-pressed={secili}
                              onClick={() => {
                                if (kaydetKilit.current) return;
                                setSecilenBolumId(bolum.id);
                                setSuccess("");
                              }}
                              className={`w-full rounded-md border p-2 text-left transition ${
                                secili
                                  ? "border-violet-500 bg-violet-50 ring-1 ring-violet-200 dark:bg-violet-950/30 dark:ring-violet-900"
                                  : "border-zinc-200 bg-white hover:border-zinc-400 dark:border-zinc-800 dark:bg-zinc-950 dark:hover:border-zinc-600"
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div>
                                  <div className="text-sm font-semibold">
                                    {bolumBaslik(bolum)}
                                  </div>
                                  <div className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                                    {[
                                      bolum.katNo && `Kat ${bolum.katNo}`,
                                      bolum.bagimsizBolumNo &&
                                        `B.B. ${bolum.bagimsizBolumNo}`,
                                      bolum.daireTipi,
                                    ]
                                      .filter(Boolean)
                                      .join(" · ") || "Ek bölüm bilgisi yok"}
                                  </div>
                                </div>
                                <Badge>{tekilKisiSayisi(kisiler)} kişi</Badge>
                              </div>

                              {kisiler.length > 0 ? (
                                <div className="mt-1.5 flex flex-wrap gap-1">
                                  {kisiler.map((kayit) => (
                                    <span
                                      key={kayit.iliskiId}
                                      className="rounded-full bg-zinc-100 px-1.5 py-0.5 text-[10px] text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                                    >
                                      {kayit.kullanici?.adSoyad ||
                                        kayit.kullanici?.firmaAdi ||
                                        `Kişi #${kayit.kullaniciId}`}

                                      {kayit.kullanici?.telefon && (
                                        <> · {kayit.kullanici.telefon}</>
                                      )}

                                      {" · "}
                                      {iliskiAdi(kayit.iliskiTipKod)}
                                    </span>
                                  ))}
                                </div>
                              ) : (
                                <div className="mt-1 text-[10px] text-amber-700 dark:text-amber-300">
                                  Henüz kişi bağlanmamış.
                                </div>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </section>
                  );
                })}

              {!bolumLoading &&
                siteId &&
                filtreliVeSiraliBolumler.length === 0 && (
                  <EmptyState text="Seçilen filtrelerde kayıtlı mesken bölümü bulunamadı." />
                )}

              {!siteId && (
                <EmptyState text="Bağımsız bölümleri görmek için önce site seçin." />
              )}
            </div>
          </Panel>
        </div>

        <div className="mt-3 rounded-xl border border-zinc-200 bg-white p-3 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <div className="grid items-end gap-2 lg:grid-cols-[1fr_auto_1fr]">
            <SelectionCard
              title="Seçilen kişi"
              value={
                secilenKullanici
                  ? secilenKullanici.adSoyad || secilenKullanici.firmaAdi
                  : "Henüz kişi seçilmedi"
              }
              detail={secilenKullanici?.telefon}
              tone="blue"
            />

            <div className="hidden pb-3 text-xl text-zinc-400 lg:block">→</div>

            <SelectionCard
              title="Seçilen bağımsız bölüm"
              value={
                secilenBolum
                  ? bolumBaslik(secilenBolum)
                  : "Henüz bölüm seçilmedi"
              }
              detail={
                secilenBolum
                  ? `${tekilKisiSayisi(secilenBolum.kayitliKisiler || [])} aktif kişi`
                  : null
              }
              tone="violet"
            />
          </div>

          {secilenKullanici && (
            <div className="mt-2 flex flex-wrap gap-3 text-xs">
              <button
                type="button"
                onClick={() => setDetayAcik(true)}
                className="font-semibold text-blue-700 underline dark:text-blue-300"
              >
                Seçili kişinin tüm bilgilerini gör
              </button>
              <button
                type="button"
                disabled={kaydetLoading}
                onClick={() => {
                  setDetayAcik(false);
                  setSecilenKullanici(null);
                  setSuccess("");
                }}
                className="text-zinc-500 underline disabled:opacity-50"
              >
                Kişi seçimini kaldır
              </button>
            </div>
          )}

          <div className="mt-3 grid gap-2 md:grid-cols-2">
            <Field label="İlişki türü">
              <select
                className={inputClass}
                value={iliskiTipi}
                disabled={kaydetLoading}
                onChange={(e) => setIliskiTipi(Number(e.target.value))}
              >
                {ILISKI_TIPLERI.map((tip) => (
                  <option key={tip.id} value={tip.id}>
                    {tip.ad}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Açıklama (isteğe bağlı)">
              <input
                className={inputClass}
                value={aciklama}
                disabled={kaydetLoading}
                onChange={(e) => setAciklama(e.target.value)}
                placeholder="Örn. Tapu kaydına göre eklendi"
              />
            </Field>
          </div>

          <div className="mt-3 flex justify-end">
            <button
              type="button"
              onClick={onKaydet}
              disabled={kaydetLoading || bolumLoading || !secilenKullanici || !secilenBolum}
              className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-zinc-50 dark:text-zinc-950 dark:hover:bg-zinc-200"
            >
              {kaydetLoading ? "Eşleştiriliyor..." : "Kişiyi Bölüme Eşleştir"}
            </button>
          </div>
        </div>

        {detayAcik && secilenKullanici && (
          <KullaniciDetayModal onClose={() => setDetayAcik(false)}>
            <KullaniciDetayPanel
              key={secilenKullanici.id}
              kullaniciId={secilenKullanici.id}
              sites={sites}
              yenilemeAnahtari={detayYenileme}
            />
          </KullaniciDetayModal>
        )}
      </div>
    </div>
  );
}

function Panel({ title, description, children }) {
  return (
    <section className="rounded-xl border border-zinc-200 bg-white p-3 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
      <h2 className="text-sm font-semibold">{title}</h2>
      <p className="mb-2.5 mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
        {description}
      </p>
      {children}
    </section>
  );
}

function Field({ label, children }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[11px] font-semibold text-zinc-700 dark:text-zinc-300">
        {label}
      </span>
      {children}
    </label>
  );
}

function Badge({ children }) {
  return (
    <span className="shrink-0 rounded-full bg-zinc-100 px-1.5 py-0.5 text-[10px] font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
      {children}
    </span>
  );
}

function EmptyState({ text }) {
  return (
    <div className="rounded-lg border border-dashed border-zinc-300 p-3 text-center text-xs text-zinc-500 dark:border-zinc-700 dark:text-zinc-400">
      {text}
    </div>
  );
}

function SelectionCard({ title, value, detail, tone }) {
  const toneClass =
    tone === "blue"
      ? "border-blue-200 bg-blue-50 dark:border-blue-900 dark:bg-blue-950/30"
      : "border-violet-200 bg-violet-50 dark:border-violet-900 dark:bg-violet-950/30";

  return (
    <div className={`rounded-lg border p-2.5 ${toneClass}`}>
      <div className="text-[10px] font-semibold uppercase tracking-wide text-zinc-500">
        {title}
      </div>
      <div className="mt-0.5 text-sm font-semibold">{value || "—"}</div>
      {detail && (
        <div className="mt-0.5 text-[11px] text-zinc-500">{detail}</div>
      )}
    </div>
  );
}

function SummaryBox({ label, value, highlighted = false }) {
  return (
    <div
      className={`rounded-lg border px-2 py-1.5 ${
        highlighted
          ? "border-violet-200 bg-violet-50 dark:border-violet-900 dark:bg-violet-950/30"
          : "border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-950/50"
      }`}
    >
      <div className="text-[9px] uppercase tracking-wide text-zinc-500">
        {label}
      </div>
      <div
        className={`text-base font-bold leading-tight ${
          highlighted ? "text-violet-700 dark:text-violet-300" : ""
        }`}
      >
        {value}
      </div>
    </div>
  );
}

function bolumleriDogalSirala(a, b) {
  const blokKarsilastirma = DOGAL_SIRALAYICI.compare(
    String(a.blokAdi || ""),
    String(b.blokAdi || ""),
  );
  if (blokKarsilastirma !== 0) return blokKarsilastirma;

  const daireA = a.daireNo ?? a.bagimsizBolumNo ?? "";
  const daireB = b.daireNo ?? b.bagimsizBolumNo ?? "";
  const daireKarsilastirma = DOGAL_SIRALAYICI.compare(
    String(daireA),
    String(daireB),
  );
  if (daireKarsilastirma !== 0) return daireKarsilastirma;

  const katKarsilastirma = DOGAL_SIRALAYICI.compare(
    String(a.katNo || ""),
    String(b.katNo || ""),
  );
  if (katKarsilastirma !== 0) return katKarsilastirma;

  return Number(a.id || 0) - Number(b.id || 0);
}

function bolumleriBloklaraAyir(bolumler, apts) {
  const aptAdlari = new Map(apts.map((apt) => [Number(apt.id), apt.ad]));
  const gruplar = new Map();

  bolumler.forEach((bolum) => {
    const { anahtar, ad } = bolumGrupBilgisi(bolum, aptAdlari);

    if (!gruplar.has(anahtar)) {
      gruplar.set(anahtar, { anahtar, ad, bolumler: [] });
    }

    gruplar.get(anahtar).bolumler.push(bolum);
  });

  return [...gruplar.values()].sort((a, b) =>
    DOGAL_SIRALAYICI.compare(a.ad, b.ad),
  );
}

function bolumOzetleriniHesapla(bolumler, apts) {
  const aptAdlari = new Map(apts.map((apt) => [Number(apt.id), apt.ad]));
  const gruplar = new Map();

  bolumler.forEach((bolum) => {
    const { anahtar } = bolumGrupBilgisi(bolum, aptAdlari);
    if (!gruplar.has(anahtar)) gruplar.set(anahtar, []);
    gruplar.get(anahtar).push(bolum);
  });

  const ozetler = new Map();
  gruplar.forEach((grupBolumleri, anahtar) => {
    ozetler.set(anahtar, bolumOzetiHesapla(grupBolumleri));
  });

  return ozetler;
}

function bolumGrupBilgisi(bolum, aptAdlari) {
  if (bolum.aptId != null) {
    return {
      anahtar: `apt-${bolum.aptId}`,
      ad:
        aptAdlari.get(Number(bolum.aptId)) ||
        bolum.blokAdi ||
        `Blok #${bolum.aptId}`,
    };
  }

  const blokAdi = bolum.blokAdi || "Blok bilgisi olmayan bölümler";
  return {
    anahtar: `blok-${turkceKucult(blokAdi)}`,
    ad: blokAdi,
  };
}

function bolumOzetiHesapla(bolumler) {
  const kisiIdleri = new Set();
  let bosBolumSayisi = 0;

  bolumler.forEach((bolum) => {
    const kayitlar = bolum.kayitliKisiler || [];
    if (kayitlar.length === 0) bosBolumSayisi += 1;

    kayitlar.forEach((kayit) => {
      const kullaniciId = kayit.kullaniciId ?? kayit.kullanici?.id;
      if (kullaniciId != null) kisiIdleri.add(String(kullaniciId));
    });
  });

  return {
    bolumSayisi: bolumler.length,
    tekilKisiSayisi: kisiIdleri.size,
    bosBolumSayisi,
  };
}

function tekilKisiSayisi(kayitlar) {
  const kisiIdleri = new Set();

  kayitlar.forEach((kayit) => {
    const kullaniciId = kayit.kullaniciId ?? kayit.kullanici?.id;
    if (kullaniciId != null) kisiIdleri.add(String(kullaniciId));
  });

  return kisiIdleri.size;
}

function turkceKucult(deger) {
  return String(deger ?? "").toLocaleLowerCase("tr-TR");
}

function bolumBaslik(bolum) {
  return (
    [
      bolum.blokAdi,
      bolum.daireNo ? `Daire ${bolum.daireNo}` : null,
      !bolum.daireNo && bolum.bagimsizBolumNo
        ? `Bağımsız Bölüm ${bolum.bagimsizBolumNo}`
        : null,
    ]
      .filter(Boolean)
      .join(" · ") || `Bölüm #${bolum.id}`
  );
}

function iliskiAdi(kod) {
  return ILISKI_TIPLERI.find((x) => x.id === Number(kod))?.ad || "Bilinmiyor";
}

function getErrorMessage(err, fallback) {
  const responseData = err?.response?.data;
  if (typeof responseData?.message === "string") return responseData.message;
  if (typeof responseData === "string") return responseData;
  if (typeof err?.data?.message === "string") return err.data.message;
  if (typeof err?.message === "string") return err.message;
  return fallback;
}

// =====================================================
// KULLANICI DETAY MODAL
// =====================================================
function KullaniciDetayModal({ onClose, children }) {
  const dialogRef = useRef(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const oncekiOdak = document.activeElement;
    const oncekiOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialogRef.current?.focus();

    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeRef.current();
      }
      if (e.key === "Tab") {
        const items = Array.from(dialogRef.current?.querySelectorAll(
          'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex="0"]'
        ) || []);
        const first = items[0];
        const last = items[items.length - 1];
        if (!first) { e.preventDefault(); return; }
        if (e.shiftKey && (document.activeElement === first || document.activeElement === dialogRef.current)) {
          e.preventDefault(); last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault(); first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = oncekiOverflow;
      document.removeEventListener("keydown", onKeyDown);
      oncekiOdak?.focus();
    };
  }, []);

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-2 sm:p-5" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <section ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="kullanici-detay-baslik" className="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-xl border border-zinc-200 bg-zinc-50 text-zinc-900 shadow-2xl outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-50">
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-zinc-200 bg-white px-4 py-3 dark:border-zinc-800 dark:bg-zinc-900">
          <h2 id="kullanici-detay-baslik" className="text-sm font-semibold">Kullanıcı Detay Bilgileri</h2>
          <button type="button" onClick={onClose} className="rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-semibold hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800">Kapat ×</button>
        </header>
        <div className="min-h-0 overflow-y-auto p-3">{children}</div>
      </section>
    </div>,
    document.body
  );
}

const DETAY_ILISKI_TIPLERI = {
  1: "Ev Sahibi (Kat Maliki)",
  2: "Kiracı",
  3: "Oturan",
  4: "Vekil",
  5: "İş Yeri Yetkilisi",
};

const YETKILER = [
  ["mobilGirisYapabilirMi", "Mobil giriş"],
  ["daireBilgisiGorebilirMi", "Daire bilgileri"],
  ["kendiBorcunuGorebilirMi", "Kendi borçları"],
  ["kendiOdemeGecmisiniGorebilirMi", "Ödeme geçmişi"],
  ["kararGorebilirMi", "Karar görüntüleme"],
  ["kararYorumYapabilirMi", "Karar yorumlama"],
  ["kararOyKullanabilirMi", "Karar oylama"],
  ["kararDuzenleyebilirMi", "Karar düzenleme"],
  ["borcRaporuGorebilirMi", "Borç raporu"],
  ["tahsilatRaporuGorebilirMi", "Tahsilat raporu"],
  ["denetimRaporuGorebilirMi", "Denetim raporu"],
  ["duyuruGorebilirMi", "Duyurular"],
  ["iletiGorebilirMi", "İletiler"],
  ["dosyaGorebilirMi", "Dosyalar"],
];

const buttonClass =
  "rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-semibold transition hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:hover:bg-zinc-800";

function formatDate(value, saat = false) {
  if (!value) return null;

  // Doğum ve diğer tarih alanları için takvim gününü koru.
  if (!saat && typeof value === "string") {
    const parcalar = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
    if (parcalar) return [parcalar[3], parcalar[2], parcalar[1]].join(".");
  }

  // Utc isimli alanlar SQL Server'dan zaman dilimi olmadan gelebilir.
  const utcValue =
    saat &&
    typeof value === "string" &&
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/.test(value)
      ? value + "Z"
      : value;
  const date = new Date(utcValue);

  if (Number.isNaN(date.getTime())) return null;

  return saat
    ? date.toLocaleString("tr-TR", {
        timeZone: "Europe/Istanbul",
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : date.toLocaleDateString("tr-TR");
}

function bosMu(value) {
  return value == null || String(value).trim() === "";
}

function adSoyad(kisi) {
  return (
    kisi?.adSoyad ||
    (kisi?.kullaniciTipAd === "TuzelKisi" ? kisi?.firmaAdi : null) ||
    [kisi?.adi, kisi?.soyadi].filter(Boolean).join(" ") ||
    kisi?.firmaAdi ||
    `Kullanıcı #${kisi?.id ?? "—"}`
  );
}

function kullaniciTipAdi(kisi) {
  if (kisi?.kullaniciTipAd === "GercekKisi") return "Gerçek kişi";
  if (kisi?.kullaniciTipAd === "TuzelKisi") return "Tüzel kişi";
  return kisi?.kullaniciTipAd || null;
}

function siteAdi(sites, siteId) {
  if (siteId == null) return "Site bilgisi yok";
  return (
    sites.find((site) => String(site.id) === String(siteId))?.ad ||
    `Site #${siteId}`
  );
}

function getDetayErrorMessage(err) {
  const status = err?.response?.status ?? err?.status;
  if (status === 401) return "Oturumunuz sona ermiş olabilir. Tekrar giriş yapınız.";
  if (status === 403) return "Kullanıcı detayını görüntüleme yetkiniz bulunmuyor.";
  if (status === 404) return "Kullanıcı kaydı bulunamadı.";

  const mesaj = err?.response?.data?.message || err?.data?.message;
  return typeof mesaj === "string"
    ? mesaj
    : "Kullanıcı detay bilgileri alınamadı.";
}

function Bilgi({ label, value, optional = false }) {
  const bos = bosMu(value);

  return (
    <div className="min-w-0 rounded-lg border border-zinc-100 bg-zinc-50/60 p-2 dark:border-zinc-800 dark:bg-zinc-950/40">
      <div className="text-[10px] font-medium text-zinc-500 dark:text-zinc-400">
        {label}
      </div>
      <div
        className={`mt-0.5 whitespace-pre-wrap break-words text-xs font-medium ${
          bos
            ? optional
              ? "text-zinc-400"
              : "text-red-600 dark:text-red-400"
            : "text-zinc-800 dark:text-zinc-100"
        }`}
      >
        {bos ? (optional ? "—" : "Girilmemiş") : String(value)}
      </div>
    </div>
  );
}

function Durum({ value, aktifText = "Aktif", pasifText = "Pasif" }) {
  const biliniyor = typeof value === "boolean";

  return (
    <span
      className={`inline-flex rounded-md px-2 py-1 text-[10px] font-semibold ${
        !biliniyor
          ? "bg-zinc-100 text-zinc-500 dark:bg-zinc-800"
          : value
            ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
            : "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300"
      }`}
    >
      {!biliniyor ? "Bilinmiyor" : value ? aktifText : pasifText}
    </span>
  );
}

function DetayPanel({ title, count, children }) {
  return (
    <section className="overflow-hidden rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
      <div className="flex items-center justify-between border-b border-zinc-200 bg-zinc-50 px-3 py-2 dark:border-zinc-800 dark:bg-zinc-800/40">
        <h3 className="text-xs font-semibold">{title}</h3>
        {count != null && (
          <span className="rounded-md bg-zinc-200 px-2 py-0.5 text-[10px] font-semibold dark:bg-zinc-700">
            {count}
          </span>
        )}
      </div>
      <div className="p-2.5">{children}</div>
    </section>
  );
}

function BilgiGrid({ fields, columns = "grid-cols-2 md:grid-cols-3" }) {
  return (
    <div className={`grid gap-1.5 ${columns}`}>
      {fields.map(([label, value, optional]) => (
        <Bilgi key={label} label={label} value={value} optional={optional} />
      ))}
    </div>
  );
}

function OzetKart({ title, value, color = "" }) {
  return (
    <div className="rounded-lg border border-zinc-200 bg-white p-2.5 dark:border-zinc-800 dark:bg-zinc-900">
      <div className="text-[10px] text-zinc-500 dark:text-zinc-400">
        {title}
      </div>
      <div className={`mt-1 text-xl font-bold leading-tight ${color}`}>
        {value ?? "—"}
      </div>
    </div>
  );
}

function BosKayit({ text }) {
  return (
    <div className="rounded-lg border border-dashed border-zinc-200 p-4 text-center text-xs text-zinc-500 dark:border-zinc-700 dark:text-zinc-400">
      {text}
    </div>
  );
}

function DaireListesi({ items, sites }) {
  if (!items.length)
    return <BosKayit text="Bağımsız bölüm kaydı bulunamadı." />;

  return (
    <div className="space-y-2">
      {items.map((item) => {
        const bolum = item.bolum;
        const baslik = [
          bolum?.blokAdi,
          !bosMu(bolum?.daireNo) ? `Daire ${bolum.daireNo}` : null,
        ].filter(Boolean).join(" · ");

        return (
          <div key={item.id} className="rounded-lg border border-zinc-200 p-2.5 dark:border-zinc-800">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="break-words text-xs font-bold">
                  {bolum ? siteAdi(sites, bolum.siteId) : "Bölüm bilgisi bulunamadı"}
                </div>
                <div className="mt-0.5 break-words text-xs text-zinc-600 dark:text-zinc-400">
                  {baslik || `Bölüm #${item.daireMeskenBolumId}`} ·{" "}
                  {DETAY_ILISKI_TIPLERI[item.iliskiTipKod] || item.iliskiTipAd || "Bilinmiyor"}
                </div>
              </div>
              <Durum value={item.aktifMi} aktifText="Aktif ilişki" pasifText="Pasif ilişki" />
            </div>
            <div className="mt-2">
              <BilgiGrid
                columns="grid-cols-2 md:grid-cols-4"
                fields={[
                  ["İlişki ID", item.id],
                  ["Bölüm ID", item.daireMeskenBolumId],
                  ["Site ID", bolum?.siteId],
                  ["Apartman / Blok ID", bolum?.aptId],
                  ["Blok", bolum?.blokAdi],
                  ["Kat", bolum?.katNo],
                  ["Daire No", bolum?.daireNo],
                  ["Bağımsız Bölüm No", bolum?.bagimsizBolumNo],
                  ["Daire Tipi", bolum?.daireTipi],
                  ["Metrekare", bolum?.metrekare],
                  ["Bölüm Durumu", typeof bolum?.aktifMi === "boolean" ? (bolum.aktifMi ? "Aktif" : "Pasif") : null],
                  ["Başlangıç", formatDate(item.baslangicTarihi)],
                  ["Bitiş", item.bitisTarihi ? formatDate(item.bitisTarihi) : "Belirtilmemiş"],
                  ["Oluşturulma", formatDate(item.olusturmaTarihiUtc, true)],
                ]}
              />
            </div>
            <div className="mt-1.5">
              <BilgiGrid
                columns="grid-cols-1 sm:grid-cols-2"
                fields={[
                  ["Adres", bolum?.adres],
                  ["Açıklama", item.aciklama],
                  ["Not 1", item.not_1],
                  ["Not 2", item.not_2],
                ]}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

function RolListesi({ items, sites }) {
  if (!items.length)
    return <BosKayit text="Kullanıcıya tanımlanmış rol bulunamadı." />;

  return (
    <div className="space-y-2">
      {items.map((rol) => (
        <div key={rol.id} className="rounded-lg border border-zinc-200 p-2.5 dark:border-zinc-800">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="text-xs font-bold">{siteAdi(sites, rol.siteId)}</div>
              <div className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                {rol.rolTipAd || "Rol"} · Rol #{rol.id}
              </div>
            </div>
            <Durum value={rol.aktifMi} aktifText="Aktif rol" pasifText="Pasif rol" />
          </div>
          <div className="mt-2">
            <BilgiGrid
              columns="grid-cols-2 md:grid-cols-4"
              fields={[
                ["Site ID", rol.siteId],
                ["Rol Tipi", rol.rolTipKod],
                ["Başlangıç", formatDate(rol.baslangicTarihi)],
                ["Bitiş", rol.bitisTarihi ? formatDate(rol.bitisTarihi) : "Belirtilmemiş"],
              ]}
            />
          </div>
          <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2 xl:grid-cols-4">
            {YETKILER.map(([key, label]) => (
              <div key={key} className="flex items-center justify-between gap-2 rounded-lg border border-zinc-100 p-2 text-[11px] dark:border-zinc-800">
                <span>{label}</span>
                <Durum value={rol[key]} aktifText="Var" pasifText="Yok" />
              </div>
            ))}
          </div>
          <div className="mt-1.5">
            <BilgiGrid
              columns="grid-cols-1 sm:grid-cols-2"
              fields={[
                ["Açıklama", rol.aciklama],
                ["Oluşturulma", formatDate(rol.olusturmaTarihiUtc, true)],
              ]}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

function KullaniciDetayPanel({
  kullaniciId,
  sites = [],
  yenilemeAnahtari = 0,
}) {
  const [manuelYenileme, setManuelYenileme] = useState(0);
  const [sonuc, setSonuc] = useState(null);
  const siteListesi = Array.isArray(sites) ? sites : [];

  const istekAnahtari = `${kullaniciId}:${yenilemeAnahtari}:${manuelYenileme}`;

  // Yalnızca seçilen kişinin detayını al; önceki istekleri ekrana basma.
  useEffect(() => {
    if (!kullaniciId) return undefined;

    let aktif = true;
    setSonuc({ anahtar: istekAnahtari, loading: true });

    const loadData = async () => {
      try {
        const response = await getDataAsync(
          `AppMobil/eslestirme/kullanicilar/${encodeURIComponent(kullaniciId)}/detay`,
        );
        if (!aktif) return;

        if (!response?.kullanici || String(response.kullanici.id) !== String(kullaniciId)) {
          setSonuc({
            anahtar: istekAnahtari,
            error: "Kullanıcı detay servisi beklenen bilgileri döndürmedi.",
          });
          return;
        }

        setSonuc({ anahtar: istekAnahtari, data: response });
      } catch (err) {
        if (aktif)
          setSonuc({ anahtar: istekAnahtari, error: getDetayErrorMessage(err) });
      }
    };

    loadData();
    return () => {
      aktif = false;
    };
  }, [kullaniciId, istekAnahtari]);

  if (!kullaniciId) return null;

  const yenile = () => setManuelYenileme((x) => x + 1);

  if (sonuc?.anahtar !== istekAnahtari || sonuc?.loading) {
    return (
      <DetayPanel title="Kullanıcı detay bilgileri">
        <div role="status" className="p-4 text-center text-xs text-zinc-500">
          Kullanıcı detay bilgileri yükleniyor...
        </div>
      </DetayPanel>
    );
  }

  if (sonuc?.error) {
    return (
      <DetayPanel title="Kullanıcı detay bilgileri">
        <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">
          <span>{sonuc.error}</span>
          <button type="button" onClick={yenile} className={buttonClass}>
            Tekrar dene
          </button>
        </div>
      </DetayPanel>
    );
  }

  const data = sonuc?.data;
  const kisi = data?.kullanici;
  if (!kisi) return null;

  const ozet = data.ozet || {};
  const aktifDaireler = Array.isArray(data.aktifDaireler) ? data.aktifDaireler : [];
  const gecmisDaireler = Array.isArray(data.gecmisDaireler) ? data.gecmisDaireler : [];
  const roller = Array.isArray(data.roller) ? data.roller : [];

  const tuzelKisi = kisi.kullaniciTipAd === "TuzelKisi";
  const gercekKisi = kisi.kullaniciTipAd === "GercekKisi";

  return (
    <div className="space-y-2 text-zinc-900 dark:text-zinc-50">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-200 bg-white p-3 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-100 font-bold text-blue-700 dark:bg-blue-950 dark:text-blue-300">
            {adSoyad(kisi).slice(0, 1).toLocaleUpperCase("tr-TR")}
          </div>
          <div className="min-w-0">
            <h2 className="break-words text-sm font-semibold">{adSoyad(kisi)}</h2>
            <div className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
              Kullanıcı ID: {kisi.id} · {kullaniciTipAdi(kisi) || "Tip bilinmiyor"}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Durum value={kisi.aktifMi} />
          <Durum value={kisi.mobilGirisAktifMi} aktifText="Mobil giriş açık" pasifText="Mobil giriş kapalı" />
          <button type="button" onClick={yenile} className={buttonClass}>Yenile</button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-7">
        <OzetKart title="Toplam ilişki" value={ozet.toplamIliskiSayisi ?? aktifDaireler.length + gecmisDaireler.length} />
        <OzetKart title="Aktif ilişki" value={ozet.aktifIliskiSayisi ?? aktifDaireler.length} color="text-emerald-600 dark:text-emerald-300" />
        <OzetKart title="Pasif ilişki" value={ozet.pasifIliskiSayisi ?? gecmisDaireler.length} />
        <OzetKart title="Aktif rol" value={ozet.aktifRolSayisi} color="text-blue-600 dark:text-blue-300" />
        <OzetKart title="Pasif rol" value={ozet.pasifRolSayisi ?? roller.filter((x) => !x.aktifMi).length} />
        <OzetKart title="Toplam rol" value={ozet.toplamRolSayisi ?? roller.length} />
        <OzetKart title="Kayıtlı site" value={ozet.kayitliSiteSayisi} />
      </div>

      <div className="grid gap-2 lg:grid-cols-2">
        <DetayPanel title="Kişisel Bilgiler">
          <BilgiGrid
            fields={[
              ["Adı", kisi.adi, tuzelKisi],
              ["Soyadı", kisi.soyadi, tuzelKisi],
              ["T.C. Kimlik No", kisi.tckn, tuzelKisi],
              ["Kullanıcı Tipi", kullaniciTipAdi(kisi)],
              ["Doğum Tarihi", formatDate(kisi.dogumTarihi), tuzelKisi],
              ["Meslek", kisi.meslek, tuzelKisi],
              ["Araç Plakası", kisi.aracPlaka],
            ]}
          />
        </DetayPanel>
        <DetayPanel title="Firma ve Vergi Bilgileri">
          <BilgiGrid
            fields={[
              ["Firma Adı", kisi.firmaAdi, gercekKisi],
              ["Vergi No", kisi.vergiNo, gercekKisi],
              ["Vergi Dairesi", kisi.vergiDairesi, gercekKisi],
            ]}
          />
        </DetayPanel>
        <DetayPanel title="İletişim Bilgileri">
          <BilgiGrid
            columns="grid-cols-1 sm:grid-cols-2"
            fields={[
              ["Telefon", kisi.telefon],
              ["İkinci Telefon", kisi.telefon2],
              ["E-posta", kisi.email],
            ]}
          />
        </DetayPanel>
        <DetayPanel title="Acil Durum İletişim Bilgileri">
          <BilgiGrid
            columns="grid-cols-1 sm:grid-cols-2"
            fields={[
              ["Acil Durum Kişisi", kisi.acilDurumKisiAdi],
              ["Acil Durum Telefonu", kisi.acilDurumTelefonu],
            ]}
          />
        </DetayPanel>
      </div>

      <DetayPanel title="Hesap Bilgileri ve Notlar">
        <BilgiGrid
          columns="grid-cols-2 md:grid-cols-4"
          fields={[
            ["Hesap Durumu", typeof kisi.aktifMi === "boolean" ? (kisi.aktifMi ? "Aktif" : "Pasif") : null],
            ["Mobil Giriş", typeof kisi.mobilGirisAktifMi === "boolean" ? (kisi.mobilGirisAktifMi ? "Açık" : "Kapalı") : null],
            ["Oluşturulma", formatDate(kisi.olusturmaTarihiUtc, true)],
            ["Güncellenme", formatDate(kisi.guncellemeTarihiUtc, true)],
          ]}
        />
        <div className="mt-2 rounded-lg border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-700 dark:bg-zinc-950">
          <div className="mb-2 text-xs font-semibold">Şifre Bilgileri</div>
          <div className="grid gap-2 sm:grid-cols-2">
            <div className="rounded-lg border border-zinc-200 bg-white p-2 dark:border-zinc-800 dark:bg-zinc-900">
              <div className="text-[10px] text-zinc-500">Şifre Durumu</div>
              <div className="mt-1">
                <Durum value={kisi.sifreTanimliMi} aktifText="Şifre tanımlanmış" pasifText="Şifre tanımlanmamış" />
              </div>
            </div>
            <div className="rounded-lg border border-zinc-200 bg-white p-2 dark:border-zinc-800 dark:bg-zinc-900">
              <div className="text-[10px] text-zinc-500">Mobil Giriş Şifresi</div>
              <div className="mt-1 text-sm font-semibold">
                {kisi.sifre ?? "Tanımlanmamış"}
              </div>
            </div>
          </div>
        </div>
        <div className="mt-1.5">
          <Bilgi label="Kullanıcı Notları" value={kisi.notlar} />
        </div>
      </DetayPanel>

      <DetayPanel title="Aktif Bağımsız Bölüm İlişkileri" count={aktifDaireler.length}>
        <DaireListesi items={aktifDaireler} sites={siteListesi} />
      </DetayPanel>

      <DetayPanel title="Geçmiş / Pasif Bağımsız Bölüm İlişkileri" count={gecmisDaireler.length}>
        <DaireListesi items={gecmisDaireler} sites={siteListesi} />
      </DetayPanel>

      <DetayPanel title="Kullanıcı Rolleri ve Yetkileri" count={roller.length}>
        <RolListesi items={roller} sites={siteListesi} />
      </DetayPanel>
    </div>
  );
}
