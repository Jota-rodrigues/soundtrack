const ANIME_RAP_KEYWORDS = [
  "7 minutoz",
  "tauz",
  "vmz",
  "anirap",
  "m4rkim",
  "enygma",
  "kaito",
  "chrono",
  "blxck",
  "basara",
  "éodan",
  "eodan",
  "tk raps",
  "papyrus",
  "rodrigo zin",
  "mhrap",
  "taka",
  "rap do",
  "rap da",
  "rap dos",
  "geek",
  "nerd hits",
  "anime",
  "gojo",
  "sukuna",
  "saitama",
  "naruto",
  "luffy",
  "goku",
  "ichigo",
  "itachi",
  "madara",
  "tanjiro",
  "chainsaw",
];

export function classifyGenre(title: string, artist: string, hint?: string): string {
  const text = `${title} ${artist} ${hint ?? ""}`.toLowerCase();

  if (ANIME_RAP_KEYWORDS.some((kw) => text.includes(kw))) {
    return "Rap de Anime";
  }
  if (text.includes("trap") || text.includes("matuê") || text.includes("teto") || text.includes("wiu")) {
    return "Trap";
  }
  if (text.includes("j-pop") || text.includes("kenshi yonezu") || text.includes("yoasobi") || text.includes("eve") || text.includes("ali")) {
    return "J-Pop / Anime";
  }
  if (text.includes("lo-fi") || text.includes("lofi") || text.includes("chill")) {
    return "Lo-Fi";
  }
  if (text.includes("rock") || text.includes("metal") || text.includes("linkin park")) {
    return "Rock";
  }
  if (text.includes("funk") || text.includes("phonk")) {
    return text.includes("phonk") ? "Phonk" : "Funk";
  }
  if (hint && hint.trim().length > 0) {
    return hint.trim();
  }
  return "Hip-Hop / Rap";
}
