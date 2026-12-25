// ===== ბაზის მისამართი და გასაღები =====
// აქ ჩაწერე Supabase-ის მონაცემები (Settings → API):
//   SUPABASE_URL  — "Project URL"
//   SUPABASE_KEY  — "anon public" გასაღები
// სანამ ცარიელია, საიტი გაფრთხილებას აჩვენებს.

const SUPABASE_URL = "https://ugcybhrepnfrklrntbah.supabase.co";
const SUPABASE_KEY = "sb_publishable_gPuwxBPymjCj4Apk5N9ZNg_rcqFH9Rs";

// ===== მაღაზიის პარამეტრები =====
// ===== Meta Pixel (ფეისბუქის რეკლამის აღრიცხვა) =====
// Events Manager → Princess Steps Pixel
const PIXEL_ID = "1188113190272225";

const SHOP = {
  name: "Princess Steps Georgia",
  tagline: "საბავშვო ფეხსაცმელი",
  phone: "+995 558 07 07 00",
  instagram: "princess.steps.georgia",
  facebook: "1016108401582815",   // გვერდის ნომერი (მესენჯერი)
  email: "",                      // სურვილისამებრ: "info@princessteps.com"
  city: "თბილისი",
  delivery: "მიწოდება მთელ საქართველოში",
  deliveryNote: "თბილისი 8-20 ₾ · რეგიონები 12 ₾",
  currency: "₾",
};

// ===== მიტანის ტარიფები =====
// ფასის/ვადის შესაცვლელად უბრალოდ ეს ციფრები შეასწორე.
const SHIPPING = [
  { area: "თბილისი",   time: "იმავე დღეს",       price: 20 },
  { area: "თბილისი",   time: "2 სამუშაო დღე",    price: 8  },
  { area: "რეგიონები", time: "3-4 სამუშაო დღე",  price: 12 },
];

// ===== დაბრუნებისა და გადაცვლის პირობები =====
const POLICY = {
  exchangeDays: 7,   // გადაცვლის ვადა
  returnDays: 7,     // დაბრუნების ვადა
};

// ===== სიები (შეგიძლია შეცვალო/დაამატო) =====
const SIZES = [17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37];

const COLORS = [
  { name: "თეთრი",        hex: "#FFFFFF" },
  { name: "შავი",         hex: "#1C1C1C" },
  { name: "ვარდისფერი",   hex: "#F48FB1" },
  { name: "ატმისფერი",    hex: "#FFC2A1" },
  { name: "წითელი",       hex: "#D32F2F" },
  { name: "ცისფერი",      hex: "#81D4FA" },
  { name: "იასამნისფერი", hex: "#9575CD" },
  { name: "ბეჟი",         hex: "#E8D5B7" },
  { name: "ყავისფერი",    hex: "#795548" },
  { name: "ოქროსფერი",    hex: "#D4AF37" },
  { name: "ვერცხლისფერი", hex: "#C0C0C0" },
  { name: "მარგალიტისფერი", hex: "linear-gradient(135deg,#FFFDFB 0%,#F7EEE6 32%,#EADCCE 52%,#FBF5EF 72%,#F1E4D8 100%)" },
  { name: "ცისარტყელა",   hex: "linear-gradient(135deg,#E53935 0%,#FB8C00 19%,#FDD835 38%,#43A047 57%,#1E88E5 76%,#8E24AA 100%)" },
];

// ===== ფერების ნომრები (სრული კოდისთვის: მოდელი/ფერი/ზომა) =====
// მაგ. 104 · ვარდისფერი · 30  →  104/1/30
const COLOR_CODES = {
  "ვარდისფერი":     1,
  "ცისფერი":        2,
  "იასამნისფერი":   3,
  "ოქროსფერი":      4,
  "ვერცხლისფერი":   5,
  "ცისარტყელა":     6,
  "წითელი":         7,
  "თეთრი":          8,
  "შავი":           9,
  "მარგალიტისფერი": 10,
  "ატმისფერი":      11,
  "ბეჟი":           12,
  "ყავისფერი":      13,
};

const STYLES = [
  "სადღესასწაულო",
  "ბალეტკა",
  // დანარჩენი დროებით მოხსნილია — საჭიროებისას უბრალოდ დაამატე ხაზი:
  // "სნიკერსი", "კედები", "სანდალი", "ჩექმა", "ბოტასი",
  // "მოკასინი", "ლოფერი", "რეზინის ჩექმა", "ჩუსტი", "საზაფხულო"
];

const CATEGORIES = ["გოგო", "ბიჭი", "უნისექსი"];

const PHOTO_BUCKET = "product-photos";
