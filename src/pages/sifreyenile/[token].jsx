
import Head from "next/head";
import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import { postDataAsync } from "@/utils/apiService";

function normalizeToken(value) {
  if (typeof value !== "string") return "";

  let token = value;

  try {
    token = decodeURIComponent(token);
  } catch {
    return "";
  }

  return token.replace(/^\{\{1\}\}/, "").trim();
}

function normalizeSifre(value) {
  return String(value ?? "")
    .replace(/[^0-9]/g, "")
    .slice(0, 6);
}

function extractMessage(error, defaultMessage) {
  const data = error?.response?.data;

  if (typeof data === "string") return data;
  if (data?.message) return data.message;
  if (data?.Message) return data.Message;

  return defaultMessage;
}

export default function SifreYenilePage() {
  const router = useRouter();

  const token = normalizeToken(router.query.token);

  const [loading, setLoading] = useState(true);
  const [gecerli, setGecerli] = useState(false);
  const [kaydediliyor, setKaydediliyor] = useState(false);
  const [basarili, setBasarili] = useState(false);

  const [sifre, setSifre] = useState("");
  const [sifreTekrar, setSifreTekrar] = useState("");

  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);


  // =====================================================
  // TOKEN KONTROL
  // =====================================================

  useEffect(() => {
    if (!router.isReady) return;

    let aktif = true;

    const tokenKontrol = async () => {
      setLoading(true);
      setGecerli(false);
      setBasarili(false);
      setMessage("");
      setIsError(false);
      setSifre("");
      setSifreTekrar("");

      if (!/^[a-z0-9]{12}$/.test(token)) {
        setMessage("Şifre yenileme bağlantısı geçersiz.");
        setIsError(true);
        setLoading(false);
        return;
      }

      try {
        const response = await postDataAsync(
          "AppMobilSifreYenile/token-kontrol",
          {
            token: token,
          }
        );

        if (!aktif) return;

        const data = response?.data ?? response;

        if (data?.success === true) {
          setGecerli(true);
        } else {
          setMessage(
            data?.message ||
              "Şifre yenileme bağlantısı geçersiz veya süresi dolmuş."
          );

          setIsError(true);
        }
      } catch (error) {
        if (!aktif) return;

        setMessage(
          extractMessage(
            error,
            "Şifre yenileme bağlantısı doğrulanamadı."
          )
        );

        setIsError(true);
      } finally {
        if (aktif) {
          setLoading(false);
        }
      }
    };

    tokenKontrol();

    return () => {
      aktif = false;
    };
  }, [router.isReady, token]);


  // =====================================================
  // SIFRE GUNCELLE
  // =====================================================

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (kaydediliyor || !gecerli || basarili) return;

    setMessage("");
    setIsError(false);

    if (!/^[0-9]{6}$/.test(sifre)) {
      setIsError(true);
      setMessage("Şifreniz 6 haneli rakamlardan oluşmalıdır.");
      return;
    }

    if (sifre !== sifreTekrar) {
      setIsError(true);
      setMessage("Girdiğiniz şifreler eşleşmiyor.");
      return;
    }

    try {
      setKaydediliyor(true);

      const response = await postDataAsync(
        "AppMobilSifreYenile/sifre-degistir",
        {
          token: token,
          yeniSifre: sifre,
          yeniSifreTekrar: sifreTekrar,
        }
      );

      const data = response?.data ?? response;

      if (data?.success !== true) {
        setIsError(true);

        setMessage(
          data?.message ||
            "Şifreniz güncellenemedi."
        );

        return;
      }

      setSifre("");
      setSifreTekrar("");
      setBasarili(true);
      setMessage("");
      setIsError(false);

    } catch (error) {
      setIsError(true);

      setMessage(
        extractMessage(
          error,
          "Şifreniz güncellenirken bir hata oluştu."
        )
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

      <div className="min-h-screen bg-slate-100 px-4 py-8 text-slate-900">

        <div className="mx-auto w-full max-w-md">

          <div className="overflow-hidden rounded-[28px] bg-white shadow-xl shadow-slate-200/70">


            {/* BASLIK */}

            <div className="bg-gradient-to-br from-blue-700 via-blue-600 to-sky-500 px-6 py-7 text-white">

              <h1 className="text-2xl font-black">
                Şifre Yenileme
              </h1>

              <p className="mt-2 text-sm leading-6 text-blue-100">
                Yeni 6 haneli giriş şifrenizi belirleyiniz.
              </p>

            </div>


            <div className="p-6">


              {/* YUKLENIYOR */}

              {loading && (

                <div className="flex items-center justify-center gap-3 py-6 text-sm text-slate-500">

                  <span className="h-5 w-5 animate-spin rounded-full border-2 border-slate-200 border-t-blue-600" />

                  Yükleniyor...

                </div>

              )}


              {/* SIFRE YENILEME FORMU */}

              {!loading && gecerli && !basarili && (

                <form
                  onSubmit={handleSubmit}
                  className="space-y-5"
                >

                  <div>

                    <label
                      htmlFor="sifre"
                      className="mb-2 block text-sm font-bold text-slate-700"
                    >
                      Yeni şifreniz
                    </label>

                    <input
                      id="sifre"
                      name="sifre"
                      type="password"
                      inputMode="numeric"
                      pattern="[0-9]{6}"
                      autoComplete="new-password"
                      maxLength={6}
                      value={sifre}
                      onChange={(event) =>
                        setSifre(
                          normalizeSifre(event.target.value)
                        )
                      }
                      placeholder="6 haneli şifreniz"
                      disabled={kaydediliyor}
                      required
                      className="h-12 w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 text-base font-semibold outline-none transition placeholder:font-normal placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-100 disabled:cursor-not-allowed disabled:opacity-60"
                    />

                  </div>


                  <div>

                    <label
                      htmlFor="sifreTekrar"
                      className="mb-2 block text-sm font-bold text-slate-700"
                    >
                      Yeni şifreniz tekrar
                    </label>

                    <input
                      id="sifreTekrar"
                      name="sifreTekrar"
                      type="password"
                      inputMode="numeric"
                      pattern="[0-9]{6}"
                      autoComplete="new-password"
                      maxLength={6}
                      value={sifreTekrar}
                      onChange={(event) =>
                        setSifreTekrar(
                          normalizeSifre(event.target.value)
                        )
                      }
                      placeholder="Şifrenizi tekrar giriniz"
                      disabled={kaydediliyor}
                      required
                      className="h-12 w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 text-base font-semibold outline-none transition placeholder:font-normal placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-100 disabled:cursor-not-allowed disabled:opacity-60"
                    />

                    {sifreTekrar.length === 6 &&
                      sifre !== sifreTekrar && (

                        <p className="mt-2 text-xs font-medium text-red-600">
                          Şifreler eşleşmiyor.
                        </p>

                      )}

                  </div>


                  {message && (

                    <div
                      role="alert"
                      className={`rounded-2xl border px-4 py-3 text-sm leading-6 ${
                        isError
                          ? "border-red-200 bg-red-50 text-red-700"
                          : "border-emerald-200 bg-emerald-50 text-emerald-800"
                      }`}
                    >
                      {message}
                    </div>

                  )}


                  <button
                    type="submit"
                    disabled={
                      kaydediliyor ||
                      sifre.length !== 6 ||
                      sifreTekrar.length !== 6 ||
                      sifre !== sifreTekrar
                    }
                    className="flex h-12 w-full items-center justify-center rounded-2xl bg-blue-600 px-5 text-sm font-bold text-white shadow-lg shadow-blue-200 transition hover:bg-blue-700 focus:outline-none focus:ring-4 focus:ring-blue-200 disabled:cursor-not-allowed disabled:opacity-60"
                  >

                    {kaydediliyor ? (

                      <span className="flex items-center gap-2">

                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />

                        Güncelleniyor...

                      </span>

                    ) : (

                      "Şifremi Güncelle"

                    )}

                  </button>

                </form>

              )}


              {/* GECERSIZ BAGLANTI */}

              {!loading && !gecerli && (

                <div className="space-y-4">

                  <div
                    role="alert"
                    className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm leading-6 text-red-700"
                  >
                    {message}
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      router.replace(
                        "/sakinGiris/sifremi-hatirla"
                      )
                    }
                    className="h-12 w-full rounded-2xl bg-blue-600 px-5 text-sm font-bold text-white transition hover:bg-blue-700"
                  >
                    Yeni Bağlantı İste
                  </button>

                </div>

              )}


              {/* BASARILI ISLEM */}

              {!loading && basarili && (

                <div className="space-y-5 text-center">

                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-2xl font-bold text-emerald-600">
                    ✓
                  </div>

                  <div>

                    <h2 className="text-lg font-bold text-slate-800">
                      Şifreniz Güncellendi
                    </h2>

                    <p className="mt-2 text-sm text-slate-500">
                      Şifre değiştirme işleminiz tamamlandı.
                    </p>

                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      router.replace("/sakinGiris")
                    }
                    className="h-12 w-full rounded-2xl bg-blue-600 px-5 text-sm font-bold text-white transition hover:bg-blue-700"
                  >
                    Giriş Ekranına Dön
                  </button>

                </div>

              )}

            </div>

          </div>

          <p className="mt-5 text-center text-xs text-slate-400">
            EOS Yönetim | Hesap Güvenliği
          </p>

        </div>

      </div>
    </>
  );
}
