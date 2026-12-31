/* Cloudflare Pages Function: POST /api/befund (Medillion, Stand 19.12.2026)
 *
 * Nimmt eine Befund-Anfrage von www.medillion.de/befund entgegen und
 *  1. schickt der Ärztin oder dem Arzt den Befund per E-Mail,
 *  2. benachrichtigt Yazan per E-Mail,
 *  3. legt den Kontakt mit Deal und Notiz im CRM von Brevo an.
 *
 * Einstellungen (Cloudflare Pages > medillion-website > Einstellungen > Variablen und Geheimnisse):
 *   BREVO_API_KEY  Pflicht, als Geheimnis (verschlüsselt). API-Schlüssel aus Brevo > SMTP & API.
 *   MAIL_AN        Pflicht. Adresse für die Benachrichtigung bei jeder neuen Anfrage.
 *   MAIL_VON       Absender, Standard befund@medillion.de (Domain muss in Brevo bestätigt sein).
 *   MAIL_ANTWORT   Antwortadresse für die Ärzte, Standard ist MAIL_AN.
 *   BREVO_LISTE    Optional: ID der Brevo-Liste, in die jeder Kontakt kommt.
 *
 * Der Text der E-Mail kommt nur aus festen Vorlagen. Aus der Anfrage werden ausschließlich geprüfte Zahlen,
 * Schlüssel und Namen übernommen, damit niemand über das Formular beliebigen Text verschicken kann.
 */

const LUECKEN = {"bu_fehlt": {"titel": "Berufsunfähigkeit absichern", "text": "Werden Sie berufsunfähig, fehlen Ihnen rund {b1} im Monat. Das Versorgungswerk zahlt in der Regel erst, wenn Sie gar nicht mehr als Arzt arbeiten können.", "titel_ar": "أمّن نفسك ضد العجز عن العمل", "text_ar": "في حال العجز عن العمل، ينقصك نحو {b1} شهريًا. وصندوق التقاعد المهني للأطباء (Versorgungswerk) لا يدفع عادةً إلا إذا أصبحت عاجزًا تمامًا عن مزاولة مهنة الطب."}, "bu_fehlt_op": {"titel": "Berufsunfähigkeit absichern", "text": "Werden Sie berufsunfähig, fehlen Ihnen rund {b1} im Monat. Können Sie nur noch Sprechstunde machen, zahlt das Versorgungswerk nichts.", "titel_ar": "أمّن نفسك ضد العجز عن العمل", "text_ar": "في حال العجز عن العمل، ينقصك نحو {b1} شهريًا. وإذا لم تعد قادرًا على إجراء العمليات، لكنك ما زلت قادرًا على معاينة المرضى، فلن يدفع لك صندوق التقاعد المهني للأطباء (Versorgungswerk) شيئًا."}, "bu_hoehe": {"titel": "Höhe Ihrer BU prüfen", "text": "Schauen Sie nach, wie viel Ihre Versicherung zahlt. Viele Verträge sind noch aus dem Studium.", "titel_ar": "اعرف كم يدفع لك تأمين العجز عن العمل", "text_ar": "راجع عقدك: كم سيدفع لك هذا التأمين شهريًا؟ كثير من هذه العقود يعود إلى فترة الدراسة."}, "bu_niedrig": {"titel": "BU an Ihr Einkommen anpassen", "text": "Ihre Versicherung zahlt {p1} von Ihrem Netto. Es fehlen rund {b1} im Monat.", "titel_ar": "ارفع تأمين العجز عن العمل إلى مستوى دخلك", "text_ar": "تأمينك يدفع {p1} من صافي دخلك. وينقصك نحو {b1} شهريًا."}, "ktg": {"titel": "Krankentagegeld ergänzen", "text": "Zahlt nur noch die Krankenkasse, fehlen Ihnen rund {b1} im Monat. Viele Kliniken legen nach Tarif bis zur 13. oder 39. Woche etwas drauf. Fragen Sie Ihre Personalabteilung.", "titel_ar": "أضف بدل المرض اليومي (Krankentagegeld)", "text_ar": "إذا طال مرضك ولم يعد يدفع لك سوى التأمين الصحي، ينقصك نحو {b1} شهريًا. كثير من المستشفيات تكمّل راتبك حتى الأسبوع 13 أو 39 من المرض. اسأل شؤون الموظفين (Personalabteilung)."}, "ktg_praxis": {"titel": "Krankentagegeld ergänzen", "text": "Sind Sie krank, zahlt Ihnen niemand das Gehalt weiter. Es fehlen rund {b1} im Monat.", "titel_ar": "أضف بدل المرض اليومي (Krankentagegeld)", "text_ar": "إذا مرضت، فلا أحد يدفع لك راتبًا. وينقصك نحو {b1} شهريًا."}, "familie_nein": {"titel": "Familie absichern", "text": "Passiert Ihnen etwas, laufen Miete und Kredit weiter. Eine Risikolebensversicherung zahlt dann Ihrer Familie.", "titel_ar": "احمِ عائلتك", "text_ar": "إذا أصابك مكروه، تبقى التزاماتك المالية قائمة، مثل الإيجار والقروض. عندها يدفع التأمين على الحياة (Risikoleben) لعائلتك."}, "familie_teil": {"titel": "Familie absichern", "text": "Ihr Schutz reicht nur zum Teil. Rechnen Sie nach, wie viel Ihre Familie für Miete, Kredit und Kinder braucht.", "titel_ar": "احمِ عائلتك", "text_ar": "حماية عائلتك ناقصة. احسب كم تحتاج عائلتك للإيجار والقروض والأولاد."}, "haftung": {"titel": "Haftung lückenlos machen", "text": "Machen Sie einen schweren Fehler, kann die Klinik Geld von Ihnen zurückholen. Eine eigene Berufshaftpflicht schließt diese Lücke.", "titel_ar": "سدّ ثغرة المسؤولية المهنية", "text_ar": "في حال ارتكاب خطأ مهني جسيم، قد يطالبك المستشفى نفسه بالتعويض. وتأمين مسؤولية مهنية باسمك يسدّ هذه الثغرة."}, "praxis_ausfall": {"titel": "Praxisausfall absichern", "text": "Fallen Sie lange aus, laufen Miete und Gehälter weiter. Eine Praxisausfallversicherung zahlt sie dann.", "titel_ar": "أمّن عيادتك ضد التوقف", "text_ar": "إذا غبت مدة طويلة، فالإيجار والرواتب لا تتوقف. عندها يدفعها عنك تأمين توقف العيادة."}, "haende": {"titel": "Hände absichern", "text": "Sie verdienen Ihr Geld mit Ihren Händen. Eine Unfallversicherung für Ärzte zahlt bei Hand und Fingern mehr.", "titel_ar": "أمّن يديك", "text_ar": "في تخصصك يداك رأس مالك. وتأمين الحوادث الخاص بالأطباء يدفع أكثر عند إصابة اليد أو الأصابع."}, "dispo": {"titel": "Teure Schulden tilgen", "text": "Dispo und Kreditkarte kosten oft über 10 % im Jahr. Zahlen Sie die zuerst ab.", "titel_ar": "سدّد الديون المكلفة", "text_ar": "السحب على المكشوف (Dispo) وبطاقة الائتمان يكلّفان غالبًا أكثر من 10% سنويًا. سدّدهما أولًا."}, "ruecklage": {"titel": "Rücklage aufbauen", "text": "Legen Sie drei Gehälter zur Seite, bei Ihnen rund {b1}. Damit bezahlen Sie den Notfall.", "titel_ar": "خبّئ قرشك الأبيض ليومك الأسود", "text_ar": "ضع ثلاثة رواتب جانبًا، أي نحو {b1} في حالتك. منها تدفع وقت الطوارئ."}, "sparquote": {"titel": "Sparquote erhöhen", "text": "Sie sparen heute rund {b2} im Monat. Wir empfehlen in Ihrer Position rund {b1}.", "titel_ar": "ادّخر أكثر كل شهر", "text_ar": "تدّخر الآن نحو {b2} شهريًا. وبحسب مرحلتك المهنية ننصحك بنحو {b1}."}, "rente": {"titel": "Rentenlücke schließen", "text": "Unser Ziel für Ihre Rente sind 70 % vom Netto. Dafür fehlen Ihnen rund {b1} im Monat. Mit rund {b2} mehr im Monat schließen Sie die Lücke.", "titel_ar": "سدّ فجوة التقاعد", "text_ar": "هدفنا هو الوصول إلى دخل تقاعدي لا يقل عن 70% من صافي دخلك. وينقصك للوصول إليه نحو {b1} شهريًا. ادّخر من اليوم نحو {b2} إضافية شهريًا لتسدّ هذه الفجوة."}, "rente_kurz": {"titel": "Rentenlücke schließen", "text": "Unser Ziel für Ihre Rente sind 70 % vom Netto. Dafür fehlen Ihnen rund {b1} im Monat.", "titel_ar": "سدّ فجوة التقاعد", "text_ar": "هدفنا هو الوصول إلى دخل تقاعدي لا يقل عن 70% من صافي دخلك. وينقصك للوصول إليه نحو {b1} شهريًا."}, "konto": {"titel": "Erspartes arbeiten lassen", "text": "Auf dem Konto wird Ihr Geld jedes Jahr weniger wert. Aktien weltweit brachten von 1900 bis 2024 im Schnitt 5,2 % im Jahr mehr als die Inflation. Dabei schwanken sie stark.", "titel_ar": "لا تترك أموالك نائمة في الحساب", "text_ar": "الأموال المدّخرة في الحساب البنكي تفقد جزءًا من قيمتها كل سنة. أما الأسهم العالمية فحققت بين 1900 و2024 في المتوسط 5.2% سنويًا فوق التضخم، مع صعود وهبوط كبيرين."}};
const KALENDER = "https://www.medillion.de/termin#buchen"; // 21.12.2026: Terminseite mit Video und Kalender
const KALENDER_AR = "https://www.medillion.de/ar/termin#buchen";
const TELEFON = "0152 02623618";
const BEREICH_NAME = {beruf: "Person und Beruf", vermoegen: "Vermögen", absicherung: "Absicherung"};
const BEREICH_MAX = {beruf: 30, vermoegen: 30, absicherung: 40};
const STUFEN = ["Gut aufgestellt", "Solide Basis mit Lücken", "Deutliche Lücken", "Dringender Handlungsbedarf"];
const SPRACHE = {de: "Deutsch", ar: "Arabisch", en: "Englisch"};
const NAME_RE = /^[A-Za-zÀ-ÖØ-öø-ɏ\u0600-\u06FF][A-Za-zÀ-ÖØ-öø-ɏ\u0600-\u06FF' .-]{0,39}$/;
const MAIL_RE = /^[^\s@,;<>]+@[^\s@,;<>]+\.[A-Za-z]{2,}$/;
const TEL_RE = /^\+\d{10,15}$/;
const LINK_RE = /^https:\/\/www\.medillion\.de\/(ar\/)?befund#r=[A-Za-z0-9_-]{8,3000}$/;
/* Arabisch: Die Website ist unter / deutsch und unter /ar/ arabisch. Die E-Mail an den Arzt kommt in der Sprache der Seite. */
const BEREICH_NAME_AR = {beruf: "أنت ومهنتك", vermoegen: "الثروة", absicherung: "الحماية"};
const STUFE_AR = {"Gut aufgestellt": "وضع جيد", "Solide Basis mit Lücken": "أساس متين مع بعض الثغرات", "Deutliche Lücken": "ثغرات واضحة", "Dringender Handlungsbedarf": "يحتاج إلى اهتمام عاجل"};
const SEITENSPRACHE = {de: "Deutsch", ar: "Arabisch"};

const json = (daten, status = 200) => new Response(JSON.stringify(daten), {status, headers: {"content-type": "application/json; charset=utf-8", "cache-control": "no-store"}});
const esc = t => String(t ?? "").replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"})[c]);
const ganz = (x, lo, hi) => Number.isInteger(x) && x >= lo && x <= hi ? x : null;

function euro(t) {
 const v = Math.round(Math.abs(t));
 return (t < 0 ? "-" : "") + String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ".") + " €";
}
const prozent = t => `${Math.round(t * 100)} %`;
const fuelle = (t, w) => t.replace(/\{(b1|b2|p1)\}/g, (_, k) => k === "p1" ? prozent(w.p1 || 0) : euro(w[k] || 0));
const euroAr = t => (t < 0 ? "-" : "") + String(Math.round(Math.abs(t))).replace(/\B(?=(\d{3})+(?!\d))/g, ",") + " يورو";
const fuelleAr = (t, w) => t.replace(/\{(b1|b2|p1)\}/g, (_, k) => k === "p1" ? `${Math.round((w.p1 || 0) * 100)}%` : euroAr(w[k] || 0));
const heuteAr = () => new Intl.DateTimeFormat("de-DE", {day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Europe/Berlin"}).format(new Date()).replace(/\./g, "/");
const heute = () => new Intl.DateTimeFormat("de-DE", {day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Europe/Berlin"}).format(new Date());

function pruefe(d) {
 if (!d || typeof d !== "object") return {fehler: "format"};
 const k = d.kontakt || {};
 const vorname = String(k.vorname ?? "").trim().replace(/\s+/g, " "), nachname = String(k.nachname ?? "").trim().replace(/\s+/g, " ");
 if (!NAME_RE.test(vorname)) return {feld: "vorname"};
 if (!NAME_RE.test(nachname)) return {feld: "nachname"};
 const email = String(k.email ?? "").trim();
 if (email.length > 120 || !MAIL_RE.test(email)) return {feld: "email"};
 const tel = String(k.tel ?? "");
 if (!TEL_RE.test(tel)) return {feld: "tel"};
 const sprache = SPRACHE[k.sprache] ? k.sprache : null;
 const e = d.ergebnis || {};
 const wert = ganz(e.wert, 1, 100);
 if (wert === null || !STUFEN.includes(e.stufe)) return {fehler: "ergebnis"};
 const bereiche = Array.isArray(e.bereiche) ? e.bereiche.filter(b => Array.isArray(b) && BEREICH_MAX[b[0]] === b[2] && ganz(b[1], 0, b[2]) !== null).slice(0, 3) : [];
 if (bereiche.length !== 3) return {fehler: "ergebnis"};
 const luecken = (Array.isArray(e.luecken) ? e.luecken : []).slice(0, 3).filter(x => x && LUECKEN[x.id]).map(x => ({
  id: x.id, b1: ganz(x.b1, 0, 1e6), b2: ganz(x.b2, 0, 1e6), p1: typeof x.p1 === "number" && x.p1 >= 0 && x.p1 <= 3 ? x.p1 : null}));
 const antworten = {};
 if (d.antworten && typeof d.antworten === "object") for (const [a, v] of Object.entries(d.antworten).slice(0, 40)) if (/^[a-z_]{2,20}$/.test(a) && typeof v === "string" && /^[a-z0-9_<>\-]{1,15}$/.test(v)) antworten[a] = v;
 const zusammenfassung = (Array.isArray(d.zusammenfassung) ? d.zusammenfassung : []).slice(0, 30)
  .filter(z => Array.isArray(z) && typeof z[0] === "string" && typeof z[1] === "string").map(z => [z[0].slice(0, 60), z[1].slice(0, 80), ganz(z[2], 1, 4)]);
 const lang = d.lang === "ar" ? "ar" : "de";
 const link = typeof d.link === "string" && LINK_RE.test(d.link) ? d.link : `https://www.medillion.de/${lang === "ar" ? "ar/" : ""}befund`;
 return {ok: true, lang, vorname, nachname, email, tel, sprache, wert, stufe: e.stufe, bereiche, luecken,
  quote: ganz(e.quote, 0, 400), lage: LAGE[e.lage] ? e.lage : null, luecke: ganz(e.luecke, 0, 1e6), rAlter: ganz(e.rAlter, 40, 80), antworten, zusammenfassung, link,
  dauer: ganz(d.dauer, 0, 86400), version: typeof d.v === "string" ? d.v.slice(0, 20) : ""};
}

function befundMailAr(x) {
 const zeilen = x.bereiche.map(([id, p, m]) => `<tr><td style="padding:10px 0;border-top:1px solid #E3E9F2;color:#16335F;font-size:15px">${esc(BEREICH_NAME_AR[id])}</td><td align="left" style="padding:10px 0;border-top:1px solid #E3E9F2;color:#16335F;font-size:15px;font-weight:700">${p} من ${m}</td></tr>`).join("");
 const luecken = x.luecken.map((l, i) => `<tr><td style="padding:14px 16px;background:#F4F7FB;border-radius:12px"><div style="font-size:12px;font-weight:700;color:#02795F">0${i + 1}</div><div style="margin-top:4px;font-size:16px;font-weight:700;color:#16335F">${esc(LUECKEN[l.id].titel_ar)}</div><div style="margin-top:4px;font-size:14px;line-height:22px;color:#4E5D75">${esc(fuelleAr(LUECKEN[l.id].text_ar, l))}</div></td></tr><tr><td style="height:10px"></td></tr>`).join("");
 const ruhe = x.quote !== null ? `<p style="margin:16px 0 0;font-size:15px;line-height:24px;color:#4E5D75">${x.rAlter ? `إذا تقاعدت في سن ${x.rAlter}، يبقى` : "بعد التقاعد يبقى"} لك من كل 100 يورو من صافي دخلك نحو <strong style="color:#16335F">${x.quote} يورو</strong>. ${x.quote >= 70 ? "وصلت بذلك إلى هدفنا، وهو 70 يورو." : "وهدفنا لك 70 يورو على الأقل."} حسبنا ذلك بأسعار اليوم.</p>` : "";
 const titelL = ["", "أهم ثغرة لديك", "أهم ثغرتين لديك", "أهم ثلاث ثغرات لديك"][x.luecken.length];
 const html = `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>تقييمك المالي</title></head>
<body dir="rtl" style="margin:0;padding:0;background:#EAF0F7;font-family:Segoe UI,Tahoma,Arial,sans-serif;color:#16335F;text-align:right">
<div style="display:none;max-height:0;overflow:hidden">درجتك: ${x.wert} من 100. أهم الثغرات لديك والخطوة التالية.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" dir="rtl" style="background:#EAF0F7"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" dir="rtl" style="max-width:600px;background:#FFFFFF;border-radius:20px;overflow:hidden;text-align:right">
<tr><td style="padding:24px 28px;background:#16335F;color:#FFFFFF;font-size:18px;font-weight:700">Medillion<span style="color:#43D0B1"> · </span><span style="font-weight:500;color:#CBD6E5">التقييم المالي</span></td></tr>
<tr><td style="padding:28px">
<p style="margin:0;font-size:16px;line-height:26px">مرحبًا <bdi>${esc(x.vorname)} ${esc(x.nachname)}</bdi>،</p>
<p style="margin:12px 0 0;font-size:16px;line-height:26px;color:#4E5D75">هذا تقييمك المالي بتاريخ ${heuteAr()}.</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:24px;background:#16335F;border-radius:16px"><tr><td style="padding:24px">
<div style="font-size:13px;font-weight:700;color:#43D0B1">درجتك</div>
<div style="margin-top:8px;font-size:44px;line-height:52px;font-weight:700;color:#FFFFFF">${x.wert} <span style="font-size:18px;font-weight:500;color:#B3C2D8">من 100</span></div>
<div style="margin-top:6px;font-size:18px;font-weight:700;color:#FFFFFF">${esc(STUFE_AR[x.stufe] || x.stufe)}</div></td></tr></table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:16px">${zeilen}</table>
${ruhe}
${x.luecken.length ? `<h2 style="margin:28px 0 12px;font-size:20px;line-height:30px">${titelL}</h2><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${luecken}</table>` : ""}
<p style="margin:20px 0 0"><a href="${esc(x.link)}" style="display:inline-block;padding:12px 20px;border-radius:12px;background:#43D0B1;color:#16335F;font-weight:700;text-decoration:none">شاهد التقييم بكل الأرقام</a></p>
<h2 style="margin:28px 0 8px;font-size:20px;line-height:30px">الخطوة التالية</h2>
<p style="margin:0;font-size:15px;line-height:24px;color:#4E5D75">سنتواصل معك في الأيام القادمة لنحدد موعدًا. الاستشارة مجانية تمامًا ومدتها 30 دقيقة. ولن نطلب منك توقيع أي مستندات في الموعد الأول.</p>
<p style="margin:16px 0 0;font-size:15px;line-height:24px;color:#4E5D75"><a href="${KALENDER_AR}" style="color:#02795F;font-weight:700">اختر موعدك الآن</a></p>
<p style="margin:24px 0 0;font-size:15px;line-height:24px">مع أطيب التحيات<br><strong>يزن عمران وفريق Medillion</strong><br><span style="color:#4E5D75">Medillion، استشارات مالية للأطباء، برلين · <span dir="ltr">${TELEFON}</span></span></p>
</td></tr>
<tr><td style="padding:20px 28px;background:#F4F7FB;font-size:12px;line-height:20px;color:#4E5D75">هذه النتيجة تقدير مبني على بيانات مقرَّبة. هي لا تغني عن الاستشارة، وليست توصية استثمارية. وصلتك هذه الرسالة لأنك طلبت التقييم على www.medillion.de. وإذا كنت لا تريد أن نتصل بك هاتفيًا، يكفي رد قصير على هذه الرسالة. <a href="https://www.medillion.de/ar/datenschutz" style="color:#4E5D75">حماية البيانات</a></td></tr>
</table></td></tr></table></body></html>`;
 const text = [`مرحبًا ${x.vorname} ${x.nachname}،`, "", `تقييمك المالي بتاريخ ${heuteAr()}: ${x.wert} من 100 (${STUFE_AR[x.stufe] || x.stufe}).`,
  ...x.bereiche.map(([id, p, m]) => `${BEREICH_NAME_AR[id]}: ${p} من ${m}`), "",
  ...x.luecken.map((l, i) => `${i + 1}. ${LUECKEN[l.id].titel_ar}: ${fuelleAr(LUECKEN[l.id].text_ar, l)}`), "",
  `شاهد التقييم: ${x.link}`, `احجز موعدًا: ${KALENDER_AR}`, "", "مع أطيب التحيات", "يزن عمران وفريق Medillion", TELEFON].join("\n");
 return {html, text};
}

function befundMail(x) {
 if (x.lang === "ar") return befundMailAr(x);
 const zeilen = x.bereiche.map(([id, p, m]) => `<tr><td style="padding:10px 0;border-top:1px solid #E3E9F2;color:#16335F;font-size:15px">${esc(BEREICH_NAME[id])}</td><td align="right" style="padding:10px 0;border-top:1px solid #E3E9F2;color:#16335F;font-size:15px;font-weight:700">${p} von ${m}</td></tr>`).join("");
 const luecken = x.luecken.map((l, i) => `<tr><td style="padding:14px 16px;background:#F4F7FB;border-radius:12px"><div style="font-size:12px;font-weight:700;letter-spacing:.12em;color:#02795F">0${i + 1}</div><div style="margin-top:4px;font-size:16px;font-weight:700;color:#16335F">${esc(LUECKEN[l.id].titel)}</div><div style="margin-top:4px;font-size:14px;line-height:20px;color:#4E5D75">${esc(fuelle(LUECKEN[l.id].text, l))}</div></td></tr><tr><td style="height:10px"></td></tr>`).join("");
 const ruhe = x.quote !== null ? `<p style="margin:16px 0 0;font-size:15px;line-height:22px;color:#4E5D75">${x.rAlter ? `Gehen Sie mit ${x.rAlter} in Rente, bleiben` : "In der Rente bleiben"} Ihnen von 100 € Netto etwa <strong style="color:#16335F">${x.quote} €</strong>. ${x.quote >= 70 ? "Unser Ziel von 70 € haben Sie damit erreicht." : "Unser Ziel für Sie sind mindestens 70 €."} Wir rechnen in heutigem Geld.</p>` : "";
 const html = `<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Ihr Finanzbefund</title></head>
<body style="margin:0;padding:0;background:#EAF0F7;font-family:Manrope,Segoe UI,Helvetica,Arial,sans-serif;color:#16335F">
<div style="display:none;max-height:0;overflow:hidden">Ihr Wert: ${x.wert} von 100. Ihre drei dringendsten Lücken und der nächste Schritt.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#EAF0F7"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#FFFFFF;border-radius:20px;overflow:hidden">
<tr><td style="padding:24px 28px;background:#16335F;color:#FFFFFF;font-size:18px;font-weight:700">Medillion<span style="color:#43D0B1"> · </span><span style="font-weight:500;color:#CBD6E5">Finanzbefund</span></td></tr>
<tr><td style="padding:28px">
<p style="margin:0;font-size:16px;line-height:24px">Guten Tag ${esc(x.vorname)} ${esc(x.nachname)},</p>
<p style="margin:12px 0 0;font-size:16px;line-height:24px;color:#4E5D75">hier ist Ihr Finanzbefund vom ${heute()}.</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:24px;background:#16335F;border-radius:16px"><tr><td style="padding:24px">
<div style="font-size:12px;font-weight:700;letter-spacing:.14em;color:#43D0B1">IHR WERT</div>
<div style="margin-top:8px;font-size:44px;line-height:48px;font-weight:700;color:#FFFFFF">${x.wert} <span style="font-size:18px;font-weight:500;color:#B3C2D8">von 100</span></div>
<div style="margin-top:6px;font-size:18px;font-weight:700;color:#FFFFFF">${esc(x.stufe)}</div></td></tr></table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:16px">${zeilen}</table>
${ruhe}
${x.luecken.length ? `<h2 style="margin:28px 0 12px;font-size:20px;line-height:28px">${x.luecken.length === 1 ? "Ihre dringendste Lücke" : `Ihre ${["", "eine", "zwei", "drei"][x.luecken.length]} dringendsten Lücken`}</h2><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${luecken}</table>` : ""}
<p style="margin:20px 0 0"><a href="${esc(x.link)}" style="display:inline-block;padding:12px 20px;border-radius:12px;background:#43D0B1;color:#16335F;font-weight:700;text-decoration:none">Befund mit allen Werten ansehen</a></p>
<h2 style="margin:28px 0 8px;font-size:20px;line-height:28px">So geht es weiter</h2>
<p style="margin:0;font-size:15px;line-height:22px;color:#4E5D75">Wir melden uns in den nächsten Tagen und finden mit Ihnen einen Termin. Das Gespräch dauert 30 Minuten und ist kostenfrei. Im ersten Termin wird niemals etwas unterschrieben.</p>
<p style="margin:16px 0 0;font-size:15px;line-height:22px;color:#4E5D75"><a href="${KALENDER}" style="color:#02795F;font-weight:700">Meinen Termin jetzt aussuchen</a></p>
<p style="margin:24px 0 0;font-size:15px;line-height:22px">Viele Grüße<br><strong>Yazan Omran und das Medillion-Team</strong><br><span style="color:#4E5D75">Medillion, Finanzberatung für Ärzte, Berlin · ${TELEFON}</span></p>
</td></tr>
<tr><td style="padding:20px 28px;background:#F4F7FB;font-size:12px;line-height:18px;color:#4E5D75">Diese Auswertung ist eine Hochrechnung mit gerundeten Angaben. Sie ersetzt keine Beratung und ist keine Anlageempfehlung. Sie erhalten diese E-Mail, weil Sie den Befund auf www.medillion.de angefordert haben. Möchten Sie keinen Anruf, genügt eine kurze Antwort auf diese E-Mail. <a href="https://www.medillion.de/datenschutz" style="color:#4E5D75">Datenschutz</a></td></tr>
</table></td></tr></table></body></html>`;
 const text = [`Guten Tag ${x.vorname} ${x.nachname},`, "", `Ihr Finanzbefund vom ${heute()}: ${x.wert} von 100 (${x.stufe}).`,
  ...x.bereiche.map(([id, p, m]) => `${BEREICH_NAME[id]}: ${p} von ${m}`), "",
  ...x.luecken.map((l, i) => `${i + 1}. ${LUECKEN[l.id].titel}: ${fuelle(LUECKEN[l.id].text, l)}`), "",
  `Befund ansehen: ${x.link}`, `Termin buchen: ${KALENDER}`, "", "Viele Grüße", "Yazan Omran und das Medillion-Team", TELEFON].join("\n");
 return {html, text};
}

const LAGE = {darunter: "unter dem Durchschnitt seiner Gruppe", bereich: "im Durchschnitt seiner Gruppe", darueber: "über dem Durchschnitt seiner Gruppe"};
const TEIL_NAME = {1: "Person", 2: "Beruf", 3: "Vermögen", 4: "Absicherung"};
// Einstiegsfragen fürs Erstgespräch (B1), je Lücke
const FRAGE_B1 = {
 bu_fehlt: "Was passiert mit Ihrem Einkommen, wenn Sie ab morgen ein Jahr nicht arbeiten können?",
 bu_fehlt_op: "Was passiert mit Ihrem Einkommen, wenn Sie ab morgen ein Jahr nicht arbeiten können?",
 bu_hoehe: "Wann wurde Ihre BU-Rente zuletzt an Ihr Gehalt angepasst?",
 bu_niedrig: "Wann wurde Ihre BU-Rente zuletzt an Ihr Gehalt angepasst?",
 ktg: "Ab welchem Tag bekommen Sie heute Geld, wenn Sie länger krank sind?",
 ktg_praxis: "Wer zahlt die Praxiskosten, wenn Sie sechs Wochen krank sind?",
 familie_nein: "Wer wäre finanziell betroffen, wenn Ihnen etwas zustößt?",
 familie_teil: "Reicht die heutige Absicherung, damit Ihre Familie die Wohnung halten kann?",
 haftung: "Kennen Sie die Deckungssumme Ihrer Berufshaftpflicht?",
 praxis_ausfall: "Wie lange trägt sich die Praxis, wenn Sie drei Monate ausfallen?",
 haende: "Wäre Ihr Einkommen gesichert, wenn Sie wegen einer Handverletzung nicht mehr operieren können?",
 dispo: "Wofür nutzen Sie den Dispo gerade, und was kostet er Sie im Jahr?",
 ruecklage: "Wie viele Monatsausgaben könnten Sie heute aus der Rücklage zahlen?",
 sparquote: "Wohin fließt das Geld, das am Monatsende übrig bleibt?",
 rente: "Mit wie viel Netto im Monat wollen Sie im Ruhestand leben?",
 rente_kurz: "Mit wie viel Netto im Monat wollen Sie im Ruhestand leben?",
 konto: "Was hält Sie davon ab, das Geld auf dem Konto anzulegen?"
};

// Einheiten, damit kurze Antworten allein verständlich sind
const EINHEIT = {"Einkommen": " brutto im Jahr", "Sparrate": " im Monat", "Rücklage": " Monatsausgaben", "BU-Rente": " im Monat"};
const mitEinheit = (f, a) => a && EINHEIT[f] && /\d/.test(a) ? a + EINHEIT[f] : a;

function antwortVon(x, kurz) {
 const z = x.zusammenfassung.find(z => z[0] === kurz);
 return z && z[1] ? z[1] : null;
}

// Ein Satz, der sagt, wer der Kunde ist
function kurzprofil(x) {
 const a = k => antwortVon(x, k);
 const beruf = [a("Position"), a("Fachrichtung"), a("Arbeitgeber")].filter(Boolean).join(", ");
 const klein = t => t ? t.charAt(0).toLowerCase() + t.slice(1) : t;
 const al = a("Alter");
 const alter = !al ? null : al.includes("oder älter") ? al.replace(" oder älter", " Jahre oder älter") : klein(al) + " Jahre";
 const person = [alter, klein(a("Familie"))].filter(Boolean).join(", ");
 const geld = [a("Einkommen") ? `verdient ${klein(mitEinheit("Einkommen", a("Einkommen")))}` : null,
  a("Sparrate") ? `spart ${klein(mitEinheit("Sparrate", a("Sparrate")))}` : null,
  a("Vermögen") ? `Vermögen ${klein(a("Vermögen"))}` : null].filter(Boolean).join(", ");
 const gross = t => t.charAt(0).toUpperCase() + t.slice(1);
 return [beruf, person, geld].filter(Boolean).map(gross).join(". ") + ".";
}

function waText(x) {
 const erste = x.luecken[0] && LUECKEN[x.luecken[0].id];
 if (x.sprache ? x.sprache === "ar" : x.lang === "ar") return `مرحبًا ${x.vorname} ${x.nachname}، معك يزن عمران من Medillion. نتيجتك ${x.wert} من 100. ` +
  (erste ? `خطوتك الأولى: ${erste.titel_ar}. أشرح لك عبر الهاتف كيف تبدأ، ` : "نتيجة قوية. أوضّح لك عبر الهاتف ما الذي يمكنك تحسينه بعد، ") +
  "ونحتاج إلى 20 دقيقة. متى يناسبك أكثر: اليوم مساءً أم غدًا؟";
 return `Hallo ${x.vorname} ${x.nachname}, hier ist Yazan Omran von Medillion. Sie haben ${x.wert} von 100 Punkten. ` +
  (erste ? `Ihr erster Schritt: ${erste.titel}. Ich zeige Ihnen am Telefon, wie das geht. ` : "Das ist stark. Ich zeige Ihnen am Telefon, was noch geht. ") +
  "Das dauert 20 Minuten. Passt es Ihnen heute Abend oder morgen besser?";
}

function hinweisMail(x) {
 const wa = `https://wa.me/${x.tel.slice(1)}?text=${encodeURIComponent(waText(x))}`;
 const C = {text: "#16335F", grau: "#4E5D75", linie: "#E3E8F0", mint: "#1FA37A", hell: "#F4F7FB"};
 const zeile = (k, v) => `<tr><td style="padding:5px 14px 5px 0;color:${C.grau};white-space:nowrap;vertical-align:top">${esc(k)}</td><td style="padding:5px 0;color:${C.text}">${v}</td></tr>`;
 const kopf = t => `<p style="margin:22px 0 6px;font-size:13px;letter-spacing:.04em;text-transform:uppercase;color:${C.grau}"><strong>${esc(t)}</strong></p>`;
 const balken = (p, m) => { const w = Math.round(p / m * 100); return `<span style="white-space:nowrap"><span style="display:inline-block;width:90px;height:8px;background:${C.linie};border-radius:4px;vertical-align:middle"><span style="display:block;width:${w}%;height:8px;background:${w >= 70 ? C.mint : w >= 45 ? "#E0A526" : "#D9534F"};border-radius:4px"></span></span> ${p} von ${m}</span>`; };
 const selbst = antwortVon(x, "Einschätzung");
 const teile = [1, 2, 3, 4].map(t => [t, x.zusammenfassung.filter(z => z[2] === t && z[0] !== "Einschätzung")]).filter(([, l]) => l.length);
 const ohneTeil = x.zusammenfassung.filter(z => !z[2] && z[0] !== "Einschätzung");
 const fragen = [...new Set(x.luecken.map(l => FRAGE_B1[l.id]).filter(Boolean))];
 const knopf = (href, t, farbe) => `<a href="${esc(href)}" style="display:inline-block;margin:0 8px 8px 0;padding:10px 16px;border-radius:8px;background:${farbe};color:#fff;text-decoration:none;font-weight:600">${t}</a>`;

 return `<div style="font-family:Segoe UI,Helvetica,Arial,sans-serif;font-size:15px;line-height:22px;color:${C.text};max-width:640px">
<p style="margin:0 0 4px;color:${C.grau}">Neue Befund-Anfrage vom ${heute()}${x.dauer ? `, ausgefüllt in ${Math.max(1, Math.round(x.dauer / 60))} Minuten` : ""}</p>
<p style="margin:0 0 6px;font-size:22px;line-height:28px"><strong>${esc(x.vorname)} ${esc(x.nachname)}</strong></p>
<p style="margin:0 0 14px">${esc(kurzprofil(x))}</p>
<p style="margin:0 0 6px">${knopf(wa, "WhatsApp mit Text öffnen", "#25A35A")}${knopf("tel:" + x.tel, "Anrufen", C.text)}${knopf("mailto:" + x.email, "E-Mail", C.grau)}</p>
<table cellpadding="0" cellspacing="0">
${zeile("Handy", esc(x.tel))}
${zeile("E-Mail", esc(x.email))}
${zeile("Gesprächssprache", `<strong>${esc(SPRACHE[x.sprache] || "keine Angabe")}</strong>`)}
${zeile("Website-Sprache", esc(SEITENSPRACHE[x.lang]))}
</table>

${kopf("Ergebnis")}
<table cellpadding="0" cellspacing="0" style="width:100%;background:${C.hell};border-radius:10px"><tr><td style="padding:14px 16px">
<p style="margin:0 0 8px;font-size:20px"><strong>${x.wert} von 100</strong> · ${esc(x.stufe)}</p>
<table cellpadding="0" cellspacing="0">${x.bereiche.map(([id, p, m]) => zeile(BEREICH_NAME[id], balken(p, m))).join("")}</table>
${selbst ? `<p style="margin:10px 0 0">Selbsteinschätzung vorher: <strong>${esc(selbst)}</strong>. Guter Einstieg: Wie passt das zum Ergebnis?</p>` : ""}
${x.quote !== null ? `<p style="margin:6px 0 0">Ruhestand${x.rAlter ? ` mit ${x.rAlter}` : ""}: rund <strong>${x.quote} %</strong> des heutigen Nettos${x.luecke ? `, Lücke rund <strong>${euro(x.luecke)}</strong> im Monat` : ""}.</p>` : ""}
${x.lage ? `<p style="margin:6px 0 0">Einkommen liegt ${LAGE[x.lage]}.</p>` : ""}
</td></tr></table>

${x.luecken.length ? kopf("Größte Lücken") + `<ol style="margin:0;padding-left:20px">${x.luecken.map(l => `<li style="margin:0 0 6px"><strong>${esc(LUECKEN[l.id].titel)}</strong>: ${esc(fuelle(LUECKEN[l.id].text, l))}</li>`).join("")}</ol>` : ""}

${fragen.length ? kopf("Für dein Erstgespräch") + `<ol style="margin:0;padding-left:20px">${fragen.map(f => `<li style="margin:0 0 4px">${esc(f)}</li>`).join("")}</ol>
<p style="margin:8px 0 0;color:${C.grau}">Ziel: Termin für B1 vereinbaren, am besten innerhalb von 24 Stunden.</p>` : ""}

${kopf("Alle Antworten")}
${teile.map(([t, l]) => `<p style="margin:10px 0 2px"><strong>${TEIL_NAME[t]}</strong></p><table cellpadding="0" cellspacing="0">${l.map(([f, a]) => zeile(f, esc(mitEinheit(f, a) || "keine Angabe"))).join("")}</table>`).join("")}
${ohneTeil.length ? `<table cellpadding="0" cellspacing="0">${ohneTeil.map(([f, a]) => zeile(f, esc(mitEinheit(f, a) || "keine Angabe"))).join("")}</table>` : ""}

<p style="margin:20px 0 0;padding-top:12px;border-top:1px solid ${C.linie}"><a href="${esc(x.link)}">Befund so öffnen, wie der Kunde ihn sieht</a> · Kontakt und Deal liegen im Brevo-CRM.</p>
</div>`;
}

function betreff(x) {
 const a = k => antwortVon(x, k);
 const wer = [a("Position"), a("Fachrichtung")].filter(Boolean).join(" ");
 return `Neuer Lead: ${x.vorname} ${x.nachname}${wer ? ", " + wer : ""} · Wert ${x.wert}`;
}

function notiz(x) {
 const teile = [1, 2, 3, 4].map(t => [t, x.zusammenfassung.filter(z => z[2] === t)]).filter(([, l]) => l.length);
 return [`Finanzbefund vom ${heute()}: ${x.wert} von 100 (${x.stufe})`, kurzprofil(x),
  ...x.bereiche.map(([id, p, m]) => `${BEREICH_NAME[id]}: ${p} von ${m}`),
  x.quote !== null ? `Ruhestand: ${x.quote} % des Nettos${x.luecke ? `, Lücke ${euro(x.luecke)} im Monat` : ""}` : "",
  x.lage ? `Einkommen ${LAGE[x.lage]}` : "",
  `Gesprächssprache: ${SPRACHE[x.sprache] || "keine Angabe"}`, `Website-Sprache: ${SEITENSPRACHE[x.lang]}`, "",
  "Lücken:", ...x.luecken.map((l, i) => `${i + 1}. ${LUECKEN[l.id].titel}: ${fuelle(LUECKEN[l.id].text, l)}`), "",
  "Fragen fürs Erstgespräch:", ...[...new Set(x.luecken.map(l => FRAGE_B1[l.id]).filter(Boolean))].map(f => "- " + f), "",
  ...teile.flatMap(([t, l]) => [`${TEIL_NAME[t]}:`, ...l.map(([f, a]) => `  ${f}: ${mitEinheit(f, a)}`)]), "", `Befund: ${x.link}`].join("\n");
}

async function brevo(env, pfad, methode, body) {
 const res = await fetch(`https://api.brevo.com/v3${pfad}`, {
  method: methode, headers: {"api-key": env.BREVO_API_KEY, "content-type": "application/json", accept: "application/json"},
  body: body === undefined ? undefined : JSON.stringify(body)});
 let daten = null;
 try { daten = await res.json(); } catch {}
 return {ok: res.ok, status: res.status, daten};
}

async function kontaktAnlegen(env, x) {
 const liste = Number(env.BREVO_LISTE) > 0 ? [Number(env.BREVO_LISTE)] : undefined;
 const versuche = [
  {FIRSTNAME: x.vorname, LASTNAME: x.nachname, SMS: x.tel},
  {FIRSTNAME: x.vorname, LASTNAME: x.nachname},
  {VORNAME: x.vorname, NACHNAME: x.nachname},
  {}
 ];
 let r = null;
 for (const attributes of versuche) {
  r = await brevo(env, "/contacts", "POST", {email: x.email, attributes, updateEnabled: true, ...(liste ? {listIds: liste} : {})});
  if (r.ok) break;
 }
 if (r && r.daten && r.daten.id) return r.daten.id;
 const g = await brevo(env, `/contacts/${encodeURIComponent(x.email)}`, "GET");
 return g.ok && g.daten ? g.daten.id : null;
}

async function crm(env, x) {
 const id = await kontaktAnlegen(env, x);
 let dealId = null;
 const deal = await brevo(env, "/crm/deals", "POST", {name: `Finanzbefund: ${x.vorname} ${x.nachname} (${x.wert}/100)`});
 if (deal.ok && deal.daten && deal.daten.id) {
  dealId = deal.daten.id;
  if (id) await brevo(env, `/crm/deals/link-unlink/${dealId}`, "PATCH", {linkContactIds: [id]});
 }
 await brevo(env, "/crm/notes", "POST", {text: notiz(x), ...(id ? {contactIds: [id]} : {}), ...(dealId ? {dealIds: [dealId]} : {})});
 return {kontakt: id, deal: dealId};
}

async function gedrosselt(schluessel) {
 try {
  const cache = caches.default, key = new Request(`https://drossel.medillion.de/${encodeURIComponent(schluessel)}`);
  if (await cache.match(key)) return true;
  await cache.put(key, new Response("1", {headers: {"cache-control": "max-age=600"}}));
 } catch {}
 return false;
}

export async function onRequestPost({request, env, waitUntil}) {
 if ((request.headers.get("content-type") || "").split(";")[0].trim() !== "application/json") return json({ok: false, fehler: "format"}, 415);
 const roh = await request.text();
 if (roh.length > 20000) return json({ok: false, fehler: "zu_gross"}, 413);
 let d;
 try { d = JSON.parse(roh); } catch { return json({ok: false, fehler: "format"}, 400); }
 if (d && typeof d.hp === "string" && d.hp.trim()) return json({ok: true});
 if (d && Number.isInteger(d.dauer) && d.dauer < 8) return json({ok: true});
 const x = pruefe(d);
 if (!x.ok) return json({ok: false, ...x}, 400);
 if (!env.BREVO_API_KEY || !env.MAIL_AN) return json({ok: false, fehler: "nicht_eingerichtet"}, 503);
 const ip = request.headers.get("cf-connecting-ip") || "";
 if (await gedrosselt("mail:" + x.email.toLowerCase()) || (ip && await gedrosselt("ip:" + ip))) return json({ok: false, fehler: "gedrosselt"}, 429);

 const von = {name: x.lang === "ar" ? "يزن عمران | Medillion" : "Yazan Omran", email: env.MAIL_VON || "befund@medillion.de"};
 const antwort = {email: env.MAIL_ANTWORT || env.MAIL_AN, name: "Yazan Omran"};
 const {html, text} = befundMail(x);
 const [arzt, yazan] = await Promise.allSettled([
  brevo(env, "/smtp/email", "POST", {sender: von, to: [{email: x.email, name: `${x.vorname} ${x.nachname}`}], replyTo: antwort,
   subject: x.lang === "ar" ? `تقييمك المالي: ${x.wert} من 100` : `Ihr Finanzbefund: ${x.wert} von 100`, htmlContent: html, textContent: text, tags: ["finanzbefund"]}),
  brevo(env, "/smtp/email", "POST", {sender: von, to: [{email: env.MAIL_AN}], replyTo: {email: x.email, name: `${x.vorname} ${x.nachname}`},
   subject: betreff(x), htmlContent: hinweisMail(x), tags: ["befund-hinweis"]})
 ]);
 waitUntil(crm(env, x).catch(() => null));
 const arztOk = arzt.status === "fulfilled" && arzt.value.ok;
 if (!arztOk) {
  console.log("Versand an Arzt fehlgeschlagen", arzt.status === "fulfilled" ? JSON.stringify(arzt.value) : String(arzt.reason));
  return json({ok: false, fehler: "versand", hinweis: yazan.status === "fulfilled" && yazan.value.ok}, 502);
 }
 return json({ok: true});
}

export async function onRequestGet() {
 return new Response("Nur POST", {status: 405, headers: {allow: "POST"}});
}
