export const SUBCITIES = [
  { id: "addis-ketema", en: "Addis Ketema", am: "አዲስ ከተማ" },
  { id: "akaki-kaliti", en: "Akaki Kaliti", am: "አቃቂ ቃሊቲ" },
  { id: "arada", en: "Arada", am: "አራዳ" },
  { id: "bole", en: "Bole", am: "ቦሌ" },
  { id: "gullele", en: "Gullele", am: "ጉለሌ" },
  { id: "kirkos", en: "Kirkos", am: "ቂርቆስ" },
  { id: "kolfe-keraniyo", en: "Kolfe Keraniyo", am: "ኮልፌ ቀራኒዮ" },
  { id: "lemi-kura", en: "Lemi Kura", am: "ለሚ ኩራ" },
  { id: "lideta", en: "Lideta", am: "ልደታ" },
  { id: "nifas-silik-lafto", en: "Nifas Silik Lafto", am: "ንፋስ ስልክ ላፍቶ" },
  { id: "yeka", en: "Yeka", am: "የካ" },
];
export const subCityLabel = (s, lang) => (lang === "am" ? s.am : s.en);
export const subCityOption = (s, lang) =>
  lang === "am" ? `${s.am} ክፍለ ከተማ፣ አዲስ አበባ` : `${s.en} Sub-City, Addis Ababa`;
