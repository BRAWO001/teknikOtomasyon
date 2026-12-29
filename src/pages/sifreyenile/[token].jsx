
import Head from "next/head";
import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import { postDataAsync } from "@/utils/apiService";

const ENDPOINT = "AppMobilSifreYenile";

export default function SifreYenilePage() {
  const router = useRouter();
  const { token } = router.query;

  const [durum, setDurum] = useState("loading");
  const [mesaj, setMesaj] = useState("");

  const [sifre, setSifre] = useState("");
  const [sifreTekrar, setSifreTekrar] = useState("");

  const [goster, setGoster] = useState(false);
  const [kaydediliyor, setKaydediliyor] = useState(false);

  const [sonTarih, setSonTarih] = useState(0);
  const [kalanSaniye, setKalanSaniye] = useState(0);


  // =====================================================
  // TOKEN KONTROL
  // =====================================================

  useEffect(() => {
    if (!router.isReady) return;

    let aktif = true;

    const kontrolEt = async () => {
      if (
        typeof token !== "string" ||
        !/^[a-z0-9]{12}$/.test(token)
      ) {
        setDurum("invalid");
        setMesaj("Şifre yenileme bağlantısı geçersiz.");
        return;
      }

      setDurum("loading");
      setMesaj("");

      try {
        const response = await postDataAsync(
          `${ENDPOINT}/token-kontrol`,
          { token }
        );

        const data = response?.data ?? response;

        if (!aktif) return;

        const saniye = Number(data?.kalanSaniye || 0);

        if (!data?.success || saniye <= 0) {
          setDurum("invalid");

          setMesaj(
            data?.message ||
              "Bağlantı geçersiz veya süresi dolmuş."
          );

          return;
        }

        setKalanSaniye(saniye);
        setSonTarih(Date.now() + saniye * 1000);

        setDurum("ready");

      } catch (error) {
        if (!aktif) return;

        setDurum("invalid");

        setMesaj(
          error?.response?.data?.message ||
            "Bağlantı doğrulanamadı."
        );
      }
    };

    kontrolEt();

    return () => {
      aktif = false;
    };

  }, [router.isReady, token]);


  // =====================================================
  // GERI SAYIM
  // =====================================================

  useEffect(() => {
    if (durum !== "ready" || !sonTarih) return;

    const interval = setInterval(() => {
      const kalan = Math.max(
        0,
        Math.ceil((sonTarih - Date.now()) / 1000)
      );

      setKalanSaniye(kalan);

      if (kalan === 0 && !kaydediliyor) {
        setDurum("invalid");
        setMesaj("Bağlantının geçerlilik süresi dolmuştur.");
      }

    }, 1000);

    return () => clearInterval(interval);

  }, [durum, sonTarih, kaydediliyor]);


  // =====================================================
  // SIFRE KONTROLLERI
  // =====================================================

  const sifreUygun =
    sifre.length >= 8 &&
    sifre.length <= 128 &&
    sifre === sifre.trim();

  const sifreEslesiyor =
    sifre.length > 0 &&
    sifre === sifreTekrar;

  const sureMetni =
    `${String(Math.floor(kalanSaniye / 60)).padStart(2, "0")}:` +
    `${String(kalanSaniye % 60).padStart(2, "0")}`;


  // =====================================================
  // SIFRE GUNCELLE
  // =====================================================

  const sifreDegistir = async (e) => {
    e.preventDefault();

    if (
      kaydediliyor ||
      durum !== "ready" ||
      kalanSaniye <= 0
    ) return;

    setMesaj("");

    if (!sifreUygun) {
      setMesaj("Şifreniz en az 8 karakter olmalıdır.");
      return;
    }

    if (!sifreEslesiyor) {
      setMesaj("Şifreler birbiriyle eşleşmiyor.");
      return;
    }

    setKaydediliyor(true);

    try {
      const response = await postDataAsync(
        `${ENDPOINT}/sifre-degistir`,
        {
          token,
          yeniSifre: sifre,
          yeniSifreTekrar: sifreTekrar,
        }
      );

      const data = response?.data ?? response;

      if (!data?.success) {
        setMesaj(
          data?.message || "Şifre güncellenemedi."
        );

        return;
      }

      setSifre("");
      setSifreTekrar("");
      setMesaj("");
      setDurum("success");

    } catch (error) {
      setMesaj(
        error?.response?.data?.message ||
          "İşlem sırasında bir hata oluştu."
      );

    } finally {
      setKaydediliyor(false);
    }
  };


  return (
    <>
      <Head>
        <title>Şifre Yenileme | EOS Yönetim</title>

        <meta
          name="robots"
          content="noindex, nofollow, noarchive"
        />

        <meta
          name="referrer"
          content="no-referrer"
        />
      </Head>

      <main className="min-h-screen bg-slate-100 flex items-center justify-center px-4 py-8">

        <div className="w-full max-w-sm">

          {/* LOGO */}

          <div className="text-center mb-6">

            <div className="text-5xl font-black tracking-tight text-slate-800">
              EOS
            </div>

            <div className="text-xs tracking-[0.4em] font-semibold text-slate-500 mt-1">
              YÖNETİM
            </div>

          </div>


          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-6">


            {/* BASLIK */}

            <div className="text-center mb-6">

              <div className="w-14 h-14 mx-auto mb-3 bg-slate-100 rounded-2xl flex items-center justify-center text-slate-700">

                <svg
                  className="w-7 h-7"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  viewBox="0 0 24 24"
                >
                  <rect
                    x="5"
                    y="10"
                    width="14"
                    height="11"
                    rx="2"
                  />

                  <path d="M8 10V7a4 4 0 0 1 8 0v3" />

                  <path d="M12 14v3" />
                </svg>

              </div>

              <h1 className="text-xl font-bold text-slate-800">
                Yeni Şifre Belirle
              </h1>

              <p className="text-xs text-slate-500 mt-1.5">
                EOS Yönetim hesap güvenliği
              </p>

            </div>


            {/* YUKLENIYOR */}

            {durum === "loading" && (
              <div className="text-center py-8">

                <div className="w-8 h-8 border-2 border-slate-200 border-t-slate-700 rounded-full animate-spin mx-auto mb-3" />

                <p className="text-sm text-slate-500">
                  Bağlantınız doğrulanıyor...
                </p>

              </div>
            )}


            {/* GECERSIZ BAGLANTI */}

            {durum === "invalid" && (
              <div className="text-center">

                <div className="bg-red-50 border border-red-100 rounded-xl p-4 text-sm text-red-700">
                  {mesaj}
                </div>

                <p className="text-xs text-slate-500 mt-4">
                  Yeni bir şifre yenileme bağlantısı
                  talep edebilirsiniz.
                </p>

                <button
                  type="button"
                  onClick={() => router.replace("/sifreyenile")}
                  className="w-full mt-4 bg-slate-800 text-white rounded-xl py-3 text-sm font-semibold"
                >
                  Yeni Bağlantı Talep Et
                </button>

              </div>
            )}


            {/* SIFRE FORMU */}

            {durum === "ready" && (
              <form
                onSubmit={sifreDegistir}
                className="space-y-4"
              >

                <div className="flex items-center justify-between bg-emerald-50 border border-emerald-100 rounded-lg px-3 py-2.5">

                  <span className="text-xs font-medium text-emerald-700">
                    Güvenli bağlantı doğrulandı
                  </span>

                  <span className="text-sm font-bold tabular-nums text-emerald-700">
                    {sureMetni}
                  </span>

                </div>


                <div>

                  <label
                    htmlFor="yeniSifre"
                    className="block text-sm font-semibold text-slate-700 mb-1.5"
                  >
                    Yeni Şifreniz
                  </label>

                  <div className="relative">

                    <input
                      id="yeniSifre"
                      type={goster ? "text" : "password"}
                      value={sifre}
                      onChange={(e) => setSifre(e.target.value)}
                      autoComplete="new-password"
                      maxLength={128}
                      required
                      disabled={kaydediliyor}
                      placeholder="Yeni şifrenizi giriniz"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 pr-20 text-sm outline-none focus:ring-2 focus:ring-slate-300"
                    />

                    <button
                      type="button"
                      onClick={() => setGoster(!goster)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium text-slate-500"
                    >
                      {goster ? "Gizle" : "Göster"}
                    </button>

                  </div>

                </div>


                <div>

                  <label
                    htmlFor="sifreTekrar"
                    className="block text-sm font-semibold text-slate-700 mb-1.5"
                  >
                    Yeni Şifreniz Tekrar
                  </label>

                  <input
                    id="sifreTekrar"
                    type={goster ? "text" : "password"}
                    value={sifreTekrar}
                    onChange={(e) => setSifreTekrar(e.target.value)}
                    autoComplete="new-password"
                    maxLength={128}
                    required
                    disabled={kaydediliyor}
                    placeholder="Şifrenizi tekrar giriniz"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-sm outline-none focus:ring-2 focus:ring-slate-300"
                  />

                </div>


                <div className="space-y-1.5 text-xs">

                  <div
                    className={
                      sifreUygun
                        ? "text-emerald-600"
                        : "text-slate-400"
                    }
                  >
                    {sifreUygun ? "✓" : "○"} En az 8 karakter
                  </div>

                  <div
                    className={
                      sifreEslesiyor
                        ? "text-emerald-600"
                        : "text-slate-400"
                    }
                  >
                    {sifreEslesiyor ? "✓" : "○"} Şifreler eşleşmeli
                  </div>

                </div>


                {mesaj && (
                  <div
                    role="alert"
                    className="bg-red-50 border border-red-100 rounded-lg p-3 text-sm text-red-600"
                  >
                    {mesaj}
                  </div>
                )}


                <button
                  type="submit"
                  disabled={
                    kaydediliyor ||
                    !sifreUygun ||
                    !sifreEslesiyor ||
                    kalanSaniye <= 0
                  }
                  className="w-full bg-slate-800 hover:bg-slate-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white rounded-xl py-3.5 font-semibold text-sm transition"
                >
                  {kaydediliyor
                    ? "Şifreniz güncelleniyor..."
                    : "Şifremi Güncelle"}
                </button>

              </form>
            )}


            {/* ISLEM BASARILI */}

            {durum === "success" && (
              <div className="text-center">

                <div className="w-16 h-16 mx-auto mb-4 bg-emerald-50 text-emerald-600 rounded-full flex items-center justify-center text-3xl">
                  ✓
                </div>

                <h2 className="text-lg font-bold text-slate-800">
                  Şifreniz Güncellendi
                </h2>

                <p className="text-sm text-slate-500 mt-2">
                  Yeni şifrenizle EOS Yönetim hesabınıza
                  giriş yapabilirsiniz.
                </p>

                <button
                  type="button"
                  onClick={() => router.replace("/")}
                  className="w-full mt-5 bg-slate-800 text-white rounded-xl py-3 text-sm font-semibold"
                >
                  Ana Sayfaya Dön
                </button>

              </div>
            )}

          </div>


          <div className="text-center mt-5 text-xs text-slate-400">
            EOS Yönetim · Hesap Güvenliği
          </div>

        </div>

      </main>
    </>
  );
}
