// ColdWatch built-in cold-chain knowledge base.
// The AI only has to pick a CATEGORY; the safe temperatures come from here, so the
// advice stays consistent even when the AI is offline or wrong about numbers.
// Based on common food-safety guidance (fridge <= 4 C, freezer <= -18 C).

export const ZONES = {
  deepfreeze: { min: -25, max: -18, icon: "🧊", color: "#7aa8ff", en: "Freezer", zh: "冷冻" },
  chill:      { min: 0,   max: 4,   icon: "❄️", color: "#7fd8ff", en: "Chiller", zh: "冷藏 (0–4°C)" },
  fridge:     { min: 2,   max: 8,   icon: "🧃", color: "#4ee6a8", en: "Fridge", zh: "冷藏 (2–8°C)" },
  cool:       { min: 8,   max: 15,  icon: "🍌", color: "#ffd166", en: "Cool room", zh: "阴凉 (8–15°C)" },
  room:       { min: 15,  max: 25,  icon: "🏠", color: "#ffb547", en: "Room temp", zh: "常温" },
};

// key: [zone, min, max, humidity, shelf life (en), shelf life (zh), emoji, en name, zh name, tip en, tip zh]
const R = (zone, min, max, hum, sEn, sZh, emoji, en, zh, tEn, tZh, days) =>
  ({ zone, min, max, hum, shelfEn: sEn, shelfZh: sZh, emoji, en, zh, tipEn: tEn, tipZh: tZh, days });

export const FOOD = {
  ice_cream:     R("deepfreeze", -25, -18, "Sealed", "2–3 months", "2–3 个月", "🍦", "Ice cream & frozen dessert", "雪糕 / 冷冻甜品",
                   "Keep at −18 °C or colder. Refreezing melted ice cream makes it icy and unsafe.", "保持 −18°C 以下，融化后不要再冷冻。", 60),
  frozen_meat:   R("deepfreeze", -25, -18, "Sealed", "4–12 months", "4–12 个月", "🥩", "Frozen meat & poultry", "冷冻肉类",
                   "Thaw in the fridge, never on the counter.", "放冷藏室解冻，不要放常温解冻。", 180),
  frozen_food:   R("deepfreeze", -25, -18, "Sealed", "3–6 months", "3–6 个月", "🥟", "Frozen food (dumplings, nuggets)", "冷冻食品（水饺、鸡块）",
                   "Close the bag tightly to stop freezer burn.", "袋口封紧，避免冻伤。", 120),
  fresh_meat:    R("chill", 0, 4, "Any", "3–5 days", "3–5 天", "🥩", "Fresh red meat", "新鲜红肉",
                   "Keep on the bottom shelf so juices can't drip on other food.", "放最下层，避免血水滴到其他食物。", 4),
  poultry:       R("chill", 0, 2, "Any", "1–2 days", "1–2 天", "🍗", "Fresh chicken & poultry", "新鲜鸡肉 / 禽肉",
                   "Cook within 2 days or freeze it.", "2 天内煮完，否则放冷冻。", 2),
  seafood:       R("chill", 0, 2, "High", "1–2 days", "1–2 天", "🐟", "Fresh fish & seafood", "新鲜鱼 / 海鲜",
                   "Keep on ice in the coldest spot.", "放最冷的位置，最好加冰。", 2),
  dairy:         R("chill", 1, 4, "Any (sealed)", "5–7 days after opening", "开封后 5–7 天", "🥛", "Milk, yogurt & cheese", "牛奶 / 酸奶 / 芝士",
                   "Store at the back, not in the door.", "放后方，不要放门边。", 7),
  eggs:          R("chill", 1, 4, "Any", "3–5 weeks", "3–5 周", "🥚", "Eggs", "鸡蛋",
                   "Keep in the carton.", "放在原盒里。", 28),
  leafy_veg:     R("chill", 0, 4, "90–95%", "5–7 days", "5–7 天", "🥬", "Leafy vegetables", "叶菜",
                   "Don't wash before storing. Wrap in paper towel.", "存放前不要洗，用纸巾包着。", 6),
  vegetables:    R("chill", 1, 5, "90–95%", "1–2 weeks", "1–2 周", "🥕", "Vegetables (carrot, broccoli)", "蔬菜（胡萝卜、西兰花）",
                   "Use the crisper drawer.", "放蔬果抽屉。", 10),
  fruit:         R("chill", 0, 4, "85–95%", "1–3 weeks", "1–3 周", "🍎", "Fruit (apple, grape, berries)", "水果（苹果、葡萄、莓果）",
                   "Keep apples away from vegetables.", "苹果和蔬菜分开放。", 14),
  tropical_fruit:R("cool", 10, 14, "85–90%", "3–7 days", "3–7 天", "🍌", "Tropical fruit (banana, mango, durian)", "热带水果（香蕉、芒果、榴莲）",
                   "Too cold turns them black — keep them out of the fridge until ripe.", "太冷会变黑，熟之前不要放冰箱。", 5),
  cooked_food:   R("chill", 0, 4, "Covered", "3–4 days", "3–4 天", "🍱", "Cooked food & leftovers", "熟食 / 剩菜",
                   "Cool within 2 hours, then refrigerate in a closed box.", "2 小时内放凉再密封冷藏。", 3),
  drinks:        R("fridge", 2, 8, "Any", "Until expiry", "到保质期", "🥤", "Drinks & juice", "饮料 / 果汁",
                   "Opened juice: finish in 7 days.", "开封果汁 7 天内喝完。", 7),
  medicine:      R("fridge", 2, 8, "Dry", "Until expiry (unopened)", "未开封到保质期", "💊", "Medicine, insulin & vaccines", "药品 / 胰岛素 / 疫苗",
                   "Never let it freeze. Keep away from the back wall.", "绝对不能结冰，远离后壁。", 30),
  chocolate:     R("cool", 15, 18, "Dry", "6–12 months", "6–12 个月", "🍫", "Chocolate", "巧克力",
                   "The fridge makes white bloom — a cool cupboard is better.", "放冰箱会起白霜，阴凉处更好。", 180),
  bread:         R("room", 18, 24, "Dry", "3–5 days (or freeze)", "3–5 天（或冷冻）", "🍞", "Bread", "面包",
                   "The fridge makes bread stale faster. Freeze slices instead.", "冷藏会让面包更快变硬，切片冷冻更好。", 4),
  unknown:       R("fridge", 2, 8, "—", "—", "—", "📦", "Unknown item", "未知物品",
                   "Try a clearer photo with the item in the centre.", "请把物品放中间，再拍清楚一点。", 0),
};

export const CATEGORY_LIST = Object.keys(FOOD).join(", ");

export const pick = (lang, o, k) => o[k + (lang === "zh" ? "Zh" : "En")] ?? o[lang] ?? o.en;

// Which zone is the box running right now?
export function zoneOfRange(min, max) {
  let best = "fridge", score = 1e9;
  for (const [k, z] of Object.entries(ZONES)) { const s = Math.abs(z.min - min) + Math.abs(z.max - max); if (s < score) { score = s; best = k; } }
  return best;
}

// The "smart" check: is this item happy in the box at the current temperature?
export function assess(catKey, liveTemp, boxMin, boxMax) {
  const f = FOOD[catKey] || FOOD.unknown;
  const t = (liveTemp === null || liveTemp === undefined || isNaN(liveTemp)) ? null : +liveTemp;
  const overlap = Math.min(f.max, boxMax) - Math.max(f.min, boxMin);
  let status = "ok";
  if (catKey === "unknown") status = "unknown";
  else if (t !== null && (t > f.max + 1 || t < f.min - 1)) status = "bad";
  else if (overlap < 0) status = "mismatch";
  else if (t !== null && (t > f.max || t < f.min)) status = "warn";
  return { food: f, status, temp: t, recommend: { tempMin: f.min, tempMax: f.max, zone: f.zone } };
}

// Several items together: find one temperature range that suits all, or report the conflict.
export function bestRangeFor(cats) {
  const list = cats.map(c => FOOD[c]).filter(Boolean).filter(f => f !== FOOD.unknown);
  if (!list.length) return null;
  const lo = Math.max(...list.map(f => f.min)), hi = Math.min(...list.map(f => f.max));
  return lo <= hi ? { ok: true, min: lo, max: hi } : { ok: false, min: lo, max: hi,
    coldest: list.reduce((a, b) => a.max < b.max ? a : b), warmest: list.reduce((a, b) => a.min > b.min ? a : b) };
}

// Map loose AI text to a category key.
export function normaliseCategory(c, item = "") {
  const s = (String(c || "") + " " + item).toLowerCase();
  if (FOOD[c]) return c;
  const rules = [["ice_cream", /ice ?cream|gelato|popsicle|aiskrim|雪糕|冰淇淋/], ["frozen_food", /nugget|dumpling/], ["frozen_meat", /frozen (meat|chicken|beef)/],
    ["frozen_food", /frozen|dumpling|nugget/], ["poultry", /chicken|poultry|duck|鸡/], ["seafood", /fish|prawn|shrimp|seafood|squid|鱼|虾/],
    ["fresh_meat", /beef|pork|lamb|mutton|meat|steak|肉/], ["dairy", /milk|yogurt|yoghurt|cheese|butter|dairy|奶/], ["eggs", /egg|蛋/],
    ["leafy_veg", /lettuce|spinach|cabbage|kangkung|leafy|sawi|菜/], ["vegetables", /carrot|broccoli|vegetable|tomato|cucumber|pepper/],
    ["tropical_fruit", /banana|mango|durian|papaya|pineapple|rambutan|香蕉|芒果|榴莲/], ["fruit", /apple|grape|berry|orange|pear|fruit|果/],
    ["medicine", /insulin|vaccine|medicine|drug|pill|药/], ["chocolate", /chocolate|巧克力/], ["bread", /bread|bun|toast|面包/],
    ["drinks", /drink|juice|soda|water|coke|beverage|饮/], ["cooked_food", /rice|noodle|cooked|leftover|curry|饭|面/]];
  for (const [k, re] of rules) if (re.test(s)) return k;
  return "unknown";
}
