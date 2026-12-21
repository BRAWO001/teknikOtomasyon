// src/components/kullanici/KullaniciDetayPanel.jsx
import { useEffect, useState } from "react";
import { getDataAsync } from "../../utils/apiService";

const ILISKI_TIPLERI = {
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

function getErrorMessage(err) {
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

function Panel({ title, count, children }) {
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
                  {ILISKI_TIPLERI[item.iliskiTipKod] || item.iliskiTipAd || "Bilinmiyor"}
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

export default function KullaniciDetayPanel({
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
          setSonuc({ anahtar: istekAnahtari, error: getErrorMessage(err) });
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
      <Panel title="Kullanıcı detay bilgileri">
        <div role="status" className="p-4 text-center text-xs text-zinc-500">
          Kullanıcı detay bilgileri yükleniyor...
        </div>
      </Panel>
    );
  }

  if (sonuc?.error) {
    return (
      <Panel title="Kullanıcı detay bilgileri">
        <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">
          <span>{sonuc.error}</span>
          <button type="button" onClick={yenile} className={buttonClass}>
            Tekrar dene
          </button>
        </div>
      </Panel>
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

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
        <OzetKart title="Toplam ilişki" value={ozet.toplamIliskiSayisi ?? aktifDaireler.length + gecmisDaireler.length} />
        <OzetKart title="Aktif ilişki" value={ozet.aktifIliskiSayisi ?? aktifDaireler.length} color="text-emerald-600 dark:text-emerald-300" />
        <OzetKart title="Pasif ilişki" value={ozet.pasifIliskiSayisi ?? gecmisDaireler.length} />
        <OzetKart title="Aktif rol" value={ozet.aktifRolSayisi} color="text-blue-600 dark:text-blue-300" />
        <OzetKart title="Toplam rol" value={ozet.toplamRolSayisi ?? roller.length} />
        <OzetKart title="Kayıtlı site" value={ozet.kayitliSiteSayisi} />
      </div>

      <div className="grid gap-2 lg:grid-cols-2">
        <Panel title="Kişisel Bilgiler">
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
        </Panel>
        <Panel title="Firma ve Vergi Bilgileri">
          <BilgiGrid
            fields={[
              ["Firma Adı", kisi.firmaAdi, gercekKisi],
              ["Vergi No", kisi.vergiNo, gercekKisi],
              ["Vergi Dairesi", kisi.vergiDairesi, gercekKisi],
            ]}
          />
        </Panel>
        <Panel title="İletişim Bilgileri">
          <BilgiGrid
            columns="grid-cols-1 sm:grid-cols-2"
            fields={[
              ["Telefon", kisi.telefon],
              ["İkinci Telefon", kisi.telefon2],
              ["E-posta", kisi.email],
            ]}
          />
        </Panel>
        <Panel title="Acil Durum İletişim Bilgileri">
          <BilgiGrid
            columns="grid-cols-1 sm:grid-cols-2"
            fields={[
              ["Acil Durum Kişisi", kisi.acilDurumKisiAdi],
              ["Acil Durum Telefonu", kisi.acilDurumTelefonu],
            ]}
          />
        </Panel>
      </div>

      <Panel title="Hesap Bilgileri ve Notlar">
        <BilgiGrid
          columns="grid-cols-2 md:grid-cols-4"
          fields={[
            ["Hesap Durumu", typeof kisi.aktifMi === "boolean" ? (kisi.aktifMi ? "Aktif" : "Pasif") : null],
            ["Mobil Giriş", typeof kisi.mobilGirisAktifMi === "boolean" ? (kisi.mobilGirisAktifMi ? "Açık" : "Kapalı") : null],
            ["Oluşturulma", formatDate(kisi.olusturmaTarihiUtc, true)],
            ["Güncellenme", formatDate(kisi.guncellemeTarihiUtc, true)],
          ]}
        />
        <div className="mt-1.5">
          <Bilgi label="Kullanıcı Notları" value={kisi.notlar} />
        </div>
      </Panel>

      <Panel title="Aktif Bağımsız Bölüm İlişkileri" count={aktifDaireler.length}>
        <DaireListesi items={aktifDaireler} sites={siteListesi} />
      </Panel>

      <Panel title="Geçmiş / Pasif Bağımsız Bölüm İlişkileri" count={gecmisDaireler.length}>
        <DaireListesi items={gecmisDaireler} sites={siteListesi} />
      </Panel>

      <Panel title="Kullanıcı Rolleri ve Yetkileri" count={roller.length}>
        <RolListesi items={roller} sites={siteListesi} />
      </Panel>
    </div>
  );
}
