"use client";
import { createContext, useContext, useEffect, useState } from "react";
import { ur } from "@/locales/ur";
const Language = createContext(null);
export const useLanguage = () => useContext(Language);
export function LanguageProvider({ children }) {
  const [language, set] = useState("en");
  useEffect(() => {
    try {
      if (localStorage.language === "ur") set("ur");
    } catch {
      /* Use the tab preference only. */
    }
  }, []);
  function switchLanguage() {
    const next = language === "en" ? "ur" : "en";
    set(next);
    try {
      localStorage.language = next;
    } catch {
      /* Storage may be disabled. */
    }
  }
  useEffect(() => {
    const html = document.documentElement;
    html.lang = language;
    html.dir = language === "ur" ? "rtl" : "ltr";
  }, [language]);
  return (
    <Language.Provider value={{ language, switchLanguage }}>
      {children}
    </Language.Provider>
  );
}

function translate(value) {
  if (typeof value !== "string") return value;
  if (Object.hasOwn(ur, value)) return ur[value];
  if (value.startsWith("Missing "))
    return translate("Missing") + " " + translate(value.slice(8));
  return value
    .replace(
      /(\d) (min|km|calls)\b(?! by road)/g,
      (_, n, unit) => n + " " + ur[unit],
    )
    .replace(
      /^Test report #(\d+) saved\.$/,
      "آزمائشی اطلاع نمبر $1 محفوظ ہو گئی۔",
    )
    .replace(
      /^Submission unconfirmed\. (.*) Retry here\.$/,
      (_, error) =>
        "اطلاع کی تصدیق نہیں ہوئی۔ " +
        translate(error) +
        " یہاں دوبارہ کوشش کریں۔",
    )
    .replace(
      /^(GPS shared at|Updated|Shift started|Recommended \/|Observed in replay:) (.+)$/,
      (_, title, data) => translate(title) + " " + data,
    )
    .replace(
      /^GPS update failed\. (.*)$/,
      (_, error) => "مقام کی تازہ کاری ناکام۔ " + translate(error),
    )
    .replace(/^(\d+) min by road$/, "سڑک سے $1 منٹ")
    .replace(/^(\d+) of (\d+) missions closed$/, "$2 میں سے $1 مشن مکمل")
    .replace(
      /^Incident #(\d+) \/ casualty (\d+) of (\d+)$/,
      "واقعہ نمبر $1، متاثرہ فرد $2 از $3",
    )
    .replace(/^(.+) results$/, (_, name) => translate(name) + " کے نتائج");
}
const identity = (value) => value;
export const useTranslate = () =>
  useLanguage().language === "ur" ? translate : identity;
export function Notice() {
  const tr = useTranslate();
  return (
    <footer>
      {tr("Academic simulation only. No emergency services will be contacted.")}
    </footer>
  );
}
