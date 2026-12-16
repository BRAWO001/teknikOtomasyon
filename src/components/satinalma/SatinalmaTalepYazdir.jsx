import { useRef, useEffect, useState } from "react";

const pick = (o, k) => o?.[k] ?? o?.[k[0].toUpperCase() + k.slice(1)];
const esc = (v) => String(v ?? "—").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const list = (v) => Array.isArray(v) ? v : [];
const name = (p) => [pick(p,"ad"), pick(p,"soyad")].filter(Boolean).join(" ") || "—";
const date = (v) => v && !Number.isNaN(new Date(v).getTime()) ? new Date(v).toLocaleString("tr-TR") : "—";
const money = (v, c) => v == null ? "—" : `${Number(v).toLocaleString("tr-TR", {maximumFractionDigits:2, minimumFractionDigits:2})} ${c || "TRY"}`;
const table = (headers, rows) => rows.length ? `<table><thead><tr>${headers.map(h=>`<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map(v=>`<td>${esc(v)}</td>`).join("")}</tr>`).join("")}</tbody></table>` : '<p>—</p>';
const section = (title, body) => `<section><h2>${esc(title)}</h2>${body}</section>`;
const field = (label, value) => `<div class="field"><b>${esc(label)}</b><span>${esc(value || "—")}</span></div>`;

const imageUrl = (f) => {
  const raw = pick(f,"url");
  try {
    const u = new URL(raw);
    const ext = String(pick(f,"dosyaAdi") || u.pathname).split(".").pop().toLowerCase();
    return ["http:","https:"].includes(u.protocol) && (Number(pick(f,"turKod")) === 10 || ["jpg","jpeg","png","webp","gif","heic"].includes(ext)) ? u.href : null;
  } catch { return null; }
};
const attachments = (files) => {
  const photos = files.filter(imageUrl);
  const docs = files.filter(f => !imageUrl(f));
  return `${photos.length ? `<div class="photos">${photos.map(f=>`<figure><img src="${esc(imageUrl(f))}" alt="${esc(pick(f,"dosyaAdi"))}"><figcaption>${esc(pick(f,"dosyaAdi"))}</figcaption></figure>`).join("")}</div>` : ""}${docs.length ? `<div class="files">${docs.map(f=>`<div class="file"><b>BELGE</b> ${esc(pick(f,"dosyaAdi"))}</div>`).join("")}</div>` : ""}${!files.length ? "<p>Belge bulunmuyor.</p>" : ""}`;
};

function buildPrintHtml({data, id, localNot1, localNot5}) {
  const materials = list(pick(data,"malzemeler") ?? data.Malzeme);
  const offers = list(pick(data,"fiyatTeklifleri"));
  const approvals = list(pick(data,"onaylayanPersoneller"));
  const comments = list(pick(data,"yorumlar"));
  const files = list(pick(data,"dosyalar"));
  const materialMap = new Map(materials.map(m=>[String(pick(m,"id")),m]));
  const groups = new Map();
  const offerRows = offers.map(t=>{
    const mid = String(pick(t,"satinAlmaMalzemeId"));
    const m = materialMap.get(mid);
    const supplier = pick(t,"tedarikciAdi") || "—";
    const currency = pick(t,"paraBirimi") || "TRY";
    const net = Number(pick(t,"toplamTutar") ?? (Number(pick(t,"birimFiyat") || 0)*Number(pick(m,"adet") ?? 1)));
    const rate = pick(t,"kdvOrani");
    const gross = Number(pick(t,"toplamTutarKdvDahil") ?? (net*(1+Number(rate ?? 0))));
    const key = JSON.stringify([supplier,currency]);
    const g = groups.get(key) || {supplier,currency,net:0,gross:0,ids:new Set()};
    g.net += net; g.gross += gross; g.ids.add(mid); groups.set(key,g);
    return [pick(m,"malzemeAdi") ?? pick(t,"malzemeAdi") ?? mid,supplier,money(pick(t,"birimFiyat"),currency),money(net,currency),money(gross,currency),date(pick(t,"teklifTarihiUtc")),pick(t,"not")];
  });
  const summary = [...groups.values()].map(g=>[g.supplier,`${g.ids.size}/${materials.length}`,money(g.net,g.currency),money(g.gross-g.net,g.currency),money(g.gross,g.currency)]);
  const workOrders = [...new Set(list(pick(data,"isEmirleri")).map(e => pick(e,"isEmriKod") || pick(e,"isEmriId")).filter(Boolean))];
  const requester = pick(data,"talepEden");
  const isFastApproval = (text) => /^hızlı\s+onay(?:\s|$|[(:-])/i.test(String(text ?? "").trim());
  const approvalRows = approvals.map(o => [
    name(pick(o,"personel")),
    [pick(o,"durumAd"), isFastApproval(pick(o,"not")) ? pick(o,"not") : null].filter(Boolean).join(" / "),
    date(pick(o,"onayTarihiUtc"))
  ]);
  const notes = [
    ...approvals.map(o => ({ author: name(pick(o,"personel")), text: pick(o,"not"), time: pick(o,"onayTarihiUtc") })),
    ...comments.map(y => ({ author: name(pick(y,"personel") ?? pick(y,"yazanPersonel")), text: pick(y,"yorum"), time: pick(y,"olusturmaTarihiUtc") }))
  ].map(n => ({ ...n, text: String(n.text ?? "").trim() }))
    .filter(n => n.text && !isFastApproval(n.text));
  const uniqueNotes = [...new Map(notes.map(n => [JSON.stringify([n.author, n.text, n.time]), n])).values()];
  return `<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>Talep No: ${esc(id)}</title><style>
  @page{size:A4 portrait;margin:8mm} *{box-sizing:border-box}
  body{margin:0;color:#000;background:transparent;font:8pt Arial,sans-serif;line-height:1.12;overflow-wrap:anywhere;print-color-adjust:economy;-webkit-print-color-adjust:economy}
  header{display:flex;justify-content:space-between;align-items:center;background:transparent;color:#000;padding:5px 8px;border-bottom:1px solid #000;margin-bottom:3px} h1{font-size:12pt;margin:3px 0 0} header small{letter-spacing:1.5px} header b{font-size:9pt}.refs{display:flex;flex-wrap:wrap;gap:3px 12px;margin-top:3px}
  .pair{display:table;width:100%;table-layout:fixed;border-spacing:3px 0;margin:0 -3px 3px;width:calc(100% + 6px)} .panel{display:table-cell;width:50%;vertical-align:top;border:1px solid #000;padding:3px;background:transparent} .panel section:last-child{margin-bottom:0}
  h2{font-size:8.5pt;margin:0 0 2px;padding:2px 4px;background:transparent;color:#000;border-left:1px solid #000;break-after:avoid} .panel>h2{background:transparent;color:#000;border-bottom:1px solid #000} section{margin:0 0 2px} p{margin:1px 0;white-space:pre-wrap} .field{display:flex;justify-content:space-between;gap:5px;padding:1px 2px;border-bottom:1px solid #000} .field b{color:#000;flex-shrink:0} .field span{text-align:right} .note{font-size:7pt;line-height:1.12;white-space:pre-wrap;padding:1px 2px;margin:0;border-bottom:1px solid #000;break-inside:avoid} .note small{color:#000;font-size:6.5pt} .note p{display:inline;margin:0}
  table{width:100%;border-collapse:collapse;font-size:7.5pt;table-layout:auto} th,td{border:1px solid #000;padding:1px 2px;text-align:left;vertical-align:top;white-space:pre-wrap} th{background:transparent;color:#000} tbody tr:nth-child(even){background:transparent} thead{display:table-header-group} tr{break-inside:avoid}
  .photos{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:2px;margin-bottom:4px} figure{margin:0;padding:2px;border:1px solid #000;break-inside:avoid;min-width:0} figure img{display:block;width:17mm;max-width:100%;height:17mm;margin:auto;aspect-ratio:1;object-fit:contain;background:transparent} figcaption{font-size:6pt;text-align:center;margin-top:2px} .files{display:grid;grid-template-columns:1fr 1fr;gap:3px} .file{border:1px solid #000;padding:1px 2px;background:transparent;break-inside:avoid;font-size:7pt} .file b{color:#000;font-size:6pt}
  .status{background:transparent;border:1px solid #000;padding:2px;margin-bottom:2px} footer{border-top:1px solid #000;margin-top:6px;padding-top:4px;font-size:7pt;color:#000;display:flex;justify-content:space-between;break-inside:avoid}
  </style></head><body><header><div><small>EOS YÖNETİM / SATIN ALMA</small><h1>Satın Alma Talep Formu</h1><div class="refs"><b>Talep No: TL-${esc(id)}</b>${workOrders.length ? `<b>İş Emri No: ${esc(workOrders.join(" / "))}</b>` : ""}</div></div></header>
  <div class="pair"><div class="panel"><h2>01 — TALEP BİLGİLERİ</h2>
  ${field("Proje",pick(pick(data,"site"),"ad"))}${field("Seri No",pick(data,"seriNo"))}${field("Tarih",date(pick(data,"tarih")))}${field("Talep Eden",name(requester))}${field("Telefon",pick(requester,"telefon"))}${field("Talep Cinsi",pick(data,"talepCinsi"))}
  ${section("Talep Açıklaması",`<p>${esc(pick(data,"aciklama"))}</p>`)}
  </div><div class="panel"><h2>02 — ONAY VE YORUMLAR</h2>${table(["Personel","Durum","Tarih"],approvalRows)}
  ${section("Bırakılan Notlar ve Yorumlar",uniqueNotes.length ? uniqueNotes.map(n=>`<div class="note"><b>${esc(n.author === "—" ? "Personel belirtilmemiş" : n.author)}:</b> ${esc(n.text)}${n.time ? ` <small>(${esc(date(n.time))})</small>` : ""}</div>`).join("") : "<p>Not bulunmuyor.</p>")}</div></div>
  <div class="pair"><div class="panel"><h2>03 — FOTOĞRAF VE BELGELER (${files.length})</h2>${attachments(files)}</div>
  <div class="panel"><h2>04 — SATIN ALMA VE TEKLİFLER</h2><div class="status">${field("Satın Alma",localNot1)}${field("Süreç",localNot5)}${field("Fatura",pick(data,"not_2") ? "Mevcut" : "—")}</div>
  ${field("Malzeme Sayısı",String(materials.length))}${field("Teklif Sayısı",String(offers.length))}
  ${section("Tedarikçi Özeti",table(["Firma","Kalem","Net","KDV","Toplam"],summary))}</div></div>
  ${section("05 — Detaylı Malzeme Listesi",table(["Malzeme","Marka","Adet / Birim","Kullanım Amacı / Not"],materials.map(m=>[pick(m,"malzemeAdi"),pick(m,"marka"),`${pick(m,"adet") ?? "—"} ${pick(m,"birim") ?? ""}`,[pick(m,"kullanimAmaci"),pick(m,"not")].filter(Boolean).join(" / ")]))) }
  ${section("06 — Detaylı Fiyat Teklifleri",table(["Malzeme","Tedarikçi","Birim Fiyat","Net","KDV Dahil","Tarih","Not"],offerRows))}
  <footer><span>EOS Yönetim • Satın Alma Talep Raporu</span><span>TL-${esc(id)} | ${esc(date(new Date()))}</span></footer></body></html>`;
}

export default function SatinalmaTalepYazdir(props) {
  const frameRef = useRef(null);
  const [busy,setBusy] = useState(false);
  useEffect(()=>()=>{frameRef.current?.remove();},[]);
  const handlePrint = () => {
    if (!props.data || busy) return;
    setBusy(true);
    frameRef.current?.remove();
    const frame = document.createElement("iframe");
    frame.title = "Talep yazdırma";
    frame.setAttribute("aria-hidden","true");
    frame.style.cssText = "position:fixed;left:-10000px;top:0;width:794px;height:1123px;border:0;";
    frameRef.current = frame;
    frame.onload = async () => {
      try {
        const images = Array.from(frame.contentDocument?.images || []);
        await Promise.all(images.map(img => img.decode ? img.decode().catch(() => {}) : Promise.resolve()));
        images.forEach(img => { if (!img.naturalWidth) { const placeholder = frame.contentDocument.createElement("div"); placeholder.textContent = "Görsel yüklenemedi"; placeholder.style.cssText = "aspect-ratio:1;background:transparent;color:#000;display:grid;place-items:center;font-size:7pt"; img.replaceWith(placeholder); } });
        frame.contentWindow.focus(); frame.contentWindow.print();
      }
      catch (error) { console.error("Yazdırma hatası:",error); alert("Yazdırma penceresi açılamadı."); }
      finally { setBusy(false); }
    };
    frame.srcdoc = buildPrintHtml(props);
    document.body.appendChild(frame);
  };
  return <button type="button" onClick={handlePrint} disabled={busy} className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-[12px] font-extrabold text-amber-800 hover:bg-amber-100 disabled:opacity-50 dark:border-amber-800 dark:bg-amber-900/35 dark:text-amber-200" title="Talebi A4 olarak yazdır"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M6 14h12v7H6z"/><path d="M18 12h1"/></svg>{busy?"Hazırlanıyor...":"Yazdır"}</button>;
}
