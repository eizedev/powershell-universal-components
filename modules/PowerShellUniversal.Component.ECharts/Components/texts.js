/*
 * The module's own chart texts (totals in the tooltip, box plot statistics, default series and axis
 * names, the names of trend lines, the toolbox buttons it adds, the empty chart, the shares of -Type
 * pareto) in the languages of locales.js, so a chart with -Locale de-DE does not mix German ECharts
 * texts with English ones. The language is picked as for ECharts' texts (language.js); anything else
 * is English.
 */
import { echartsLocale } from "./language.js";

const EN = {
    total: "Total",
    totalSecondary: "Total (secondary axis)",
    max: "Max",
    min: "Min",
    median: "Median",
    outliers: "Outliers",
    count: "Count",
    price: "Price",
    volume: "Volume",
    fullScreen: "Full screen",
    noData: "No data",
    // the legend names of -Trend lines: {name} is the series, {n} the points averaged
    trend: "{name} (trend)",
    movingAverage: "{name} ({n}-point average)",
    // -Type pareto: the tooltip lines and the series name of the line; {n} is a count
    share: "Share",
    cumulativeShare: "Cumulative share",
    negativeLeftOut: "Left out (negative values): {n}"
};

// prettier-ignore
const TEXTS = {
    EN,
    DE: { total: "Gesamt", totalSecondary: "Gesamt (zweite Achse)", max: "Max", min: "Min", median: "Median", outliers: "Ausreißer", count: "Anzahl", price: "Preis", volume: "Volumen", fullScreen: "Vollbild", noData: "Keine Daten", trend: "{name} (Trend)", movingAverage: "{name} (gleitender Durchschnitt, {n} Punkte)", share: "Anteil", cumulativeShare: "Kumulierter Anteil", negativeLeftOut: "Ausgelassen (negative Werte): {n}" },
    FR: { total: "Total", totalSecondary: "Total (axe secondaire)", max: "Max", min: "Min", median: "Médiane", outliers: "Valeurs aberrantes", count: "Nombre", price: "Prix", volume: "Volume", fullScreen: "Plein écran", noData: "Aucune donnée", trend: "{name} (tendance)", movingAverage: "{name} (moyenne mobile sur {n} points)", share: "Part", cumulativeShare: "Part cumulée", negativeLeftOut: "Exclues (valeurs négatives) : {n}" },
    ES: { total: "Total", totalSecondary: "Total (eje secundario)", max: "Máx.", min: "Mín.", median: "Mediana", outliers: "Valores atípicos", count: "Recuento", price: "Precio", volume: "Volumen", fullScreen: "Pantalla completa", noData: "Sin datos", trend: "{name} (tendencia)", movingAverage: "{name} (media móvil de {n} puntos)", share: "Proporción", cumulativeShare: "Proporción acumulada", negativeLeftOut: "Excluidas (valores negativos): {n}" },
    IT: { total: "Totale", totalSecondary: "Totale (asse secondario)", max: "Max", min: "Min", median: "Mediana", outliers: "Valori anomali", count: "Conteggio", price: "Prezzo", volume: "Volume", fullScreen: "Schermo intero", noData: "Nessun dato", trend: "{name} (tendenza)", movingAverage: "{name} (media mobile su {n} punti)", share: "Quota", cumulativeShare: "Quota cumulativa", negativeLeftOut: "Escluse (valori negativi): {n}" },
    NL: { total: "Totaal", totalSecondary: "Totaal (secundaire as)", max: "Max", min: "Min", median: "Mediaan", outliers: "Uitschieters", count: "Aantal", price: "Prijs", volume: "Volume", fullScreen: "Volledig scherm", noData: "Geen gegevens", trend: "{name} (trend)", movingAverage: "{name} (voortschrijdend gemiddelde, {n} punten)", share: "Aandeel", cumulativeShare: "Cumulatief aandeel", negativeLeftOut: "Weggelaten (negatieve waarden): {n}" },
    PL: { total: "Suma", totalSecondary: "Suma (oś pomocnicza)", max: "Maks.", min: "Min.", median: "Mediana", outliers: "Wartości odstające", count: "Liczba", price: "Cena", volume: "Wolumen", fullScreen: "Pełny ekran", noData: "Brak danych", trend: "{name} (trend)", movingAverage: "{name} (średnia krocząca z {n} punktów)", share: "Udział", cumulativeShare: "Udział skumulowany", negativeLeftOut: "Pominięte (wartości ujemne): {n}" },
    CS: { total: "Celkem", totalSecondary: "Celkem (vedlejší osa)", max: "Max", min: "Min", median: "Medián", outliers: "Odlehlé hodnoty", count: "Počet", price: "Cena", volume: "Objem", fullScreen: "Celá obrazovka", noData: "Žádná data", trend: "{name} (trend)", movingAverage: "{name} (klouzavý průměr z {n} bodů)", share: "Podíl", cumulativeShare: "Kumulativní podíl", negativeLeftOut: "Vynecháno (záporné hodnoty): {n}" },
    SV: { total: "Totalt", totalSecondary: "Totalt (sekundär axel)", max: "Max", min: "Min", median: "Median", outliers: "Extremvärden", count: "Antal", price: "Pris", volume: "Volym", fullScreen: "Helskärm", noData: "Inga data", trend: "{name} (trend)", movingAverage: "{name} (glidande medelvärde, {n} punkter)", share: "Andel", cumulativeShare: "Kumulativ andel", negativeLeftOut: "Utelämnade (negativa värden): {n}" },
    FI: { total: "Yhteensä", totalSecondary: "Yhteensä (toissijainen akseli)", max: "Maks.", min: "Min.", median: "Mediaani", outliers: "Poikkeavat arvot", count: "Lukumäärä", price: "Hinta", volume: "Volyymi", fullScreen: "Koko näyttö", noData: "Ei tietoja", trend: "{name} (trendi)", movingAverage: "{name} (liukuva keskiarvo, {n} pistettä)", share: "Osuus", cumulativeShare: "Kumulatiivinen osuus", negativeLeftOut: "Jätetty pois (negatiiviset arvot): {n}" },
    "nb-NO": { total: "Totalt", totalSecondary: "Totalt (sekundærakse)", max: "Maks", min: "Min", median: "Median", outliers: "Uteliggere", count: "Antall", price: "Pris", volume: "Volum", fullScreen: "Fullskjerm", noData: "Ingen data", trend: "{name} (trend)", movingAverage: "{name} (glidende gjennomsnitt, {n} punkter)", share: "Andel", cumulativeShare: "Kumulativ andel", negativeLeftOut: "Utelatt (negative verdier): {n}" },
    "PT-br": { total: "Total", totalSecondary: "Total (eixo secundário)", max: "Máx.", min: "Mín.", median: "Mediana", outliers: "Valores atípicos", count: "Contagem", price: "Preço", volume: "Volume", fullScreen: "Tela cheia", noData: "Sem dados", trend: "{name} (tendência)", movingAverage: "{name} (média móvel de {n} pontos)", share: "Participação", cumulativeShare: "Participação acumulada", negativeLeftOut: "Excluídas (valores negativos): {n}" },
    RU: { total: "Итого", totalSecondary: "Итого (вспомогательная ось)", max: "Макс.", min: "Мин.", median: "Медиана", outliers: "Выбросы", count: "Количество", price: "Цена", volume: "Объём", fullScreen: "Полный экран", noData: "Нет данных", trend: "{name} (тренд)", movingAverage: "{name} (скользящее среднее по {n} точкам)", share: "Доля", cumulativeShare: "Накопленная доля", negativeLeftOut: "Исключено (отрицательные значения): {n}" },
    UK: { total: "Разом", totalSecondary: "Разом (допоміжна вісь)", max: "Макс.", min: "Мін.", median: "Медіана", outliers: "Викиди", count: "Кількість", price: "Ціна", volume: "Обсяг", fullScreen: "Повний екран", noData: "Немає даних", trend: "{name} (тренд)", movingAverage: "{name} (ковзне середнє за {n} точками)", share: "Частка", cumulativeShare: "Накопичена частка", negativeLeftOut: "Виключено (від’ємні значення): {n}" },
    TR: { total: "Toplam", totalSecondary: "Toplam (ikincil eksen)", max: "Maks.", min: "Min.", median: "Medyan", outliers: "Aykırı değerler", count: "Sayı", price: "Fiyat", volume: "Hacim", fullScreen: "Tam ekran", noData: "Veri yok", trend: "{name} (trend)", movingAverage: "{name} ({n} noktalı hareketli ortalama)", share: "Pay", cumulativeShare: "Kümülatif pay", negativeLeftOut: "Hariç tutulan (negatif değerler): {n}" },
    JA: { total: "合計", totalSecondary: "合計（第2軸）", max: "最大", min: "最小", median: "中央値", outliers: "外れ値", count: "件数", price: "価格", volume: "出来高", fullScreen: "全画面表示", noData: "データなし", trend: "{name}（トレンド）", movingAverage: "{name}（{n}点移動平均）", share: "割合", cumulativeShare: "累積割合", negativeLeftOut: "除外（負の値）: {n}" },
    ZH: { total: "合计", totalSecondary: "合计（次坐标轴）", max: "最大值", min: "最小值", median: "中位数", outliers: "异常值", count: "计数", price: "价格", volume: "成交量", fullScreen: "全屏", noData: "无数据", trend: "{name}（趋势）", movingAverage: "{name}（{n}点移动平均）", share: "占比", cumulativeShare: "累计占比", negativeLeftOut: "已排除（负值）：{n}" },
    KO: { total: "합계", totalSecondary: "합계 (보조 축)", max: "최대", min: "최소", median: "중앙값", outliers: "이상값", count: "개수", price: "가격", volume: "거래량", fullScreen: "전체 화면", noData: "데이터 없음", trend: "{name} (추세)", movingAverage: "{name} ({n}점 이동 평균)", share: "비율", cumulativeShare: "누적 비율", negativeLeftOut: "제외됨 (음수 값): {n}" }
};

// the texts for a locale tag such as "de-DE"; English for a language locales.js does not have
export function textsFor(locale) {
    return TEXTS[echartsLocale(locale)] ?? EN;
}

// the languages with texts of their own, for the tests (EN and those of language.js)
export const TEXT_LANGUAGES = Object.keys(TEXTS);
