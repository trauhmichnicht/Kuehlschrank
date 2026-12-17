/* ==========================================================================
   Feste Daten der App: Kategorien, Lagerorte und die Regeln, mit denen
   die App aus einem Produktnamen ein passendes Emoji und eine Kategorie errät.
   Diese Datei enthält nur Daten, keine Programmlogik. Wer z. B. ein Emoji
   ändern oder ein neues Stichwort ergänzen will, muss nur hier etwas anpassen.
   ========================================================================== */

/* Die Kategorien in der Reihenfolge, in der man sie ungefähr in einer
   Lidl- oder Aldi-Filiale abläuft: Am Eingang Obst & Gemüse und Backwaren,
   dann das Kühlregal, danach die Regale mit trockener Ware, zum Schluss
   Getränke, Tiefkühltruhen und Drogerie kurz vor der Kasse.
   Die Reihenfolge lässt sich in der App unter "Einstellungen" ändern.

   id     = interner Name (wird gespeichert, darum nie ändern)
   name   = Anzeigename
   emoji  = Symbol, wenn für ein Produkt kein genaueres gefunden wird
   place  = Lagerort, der beim Einräumen vorgeschlagen wird */
const DEFAULT_CATEGORIES = [
  { id: "obst",        name: "Obst & Gemüse",              emoji: "🥦", place: "kuehlschrank" },
  { id: "brot",        name: "Brot & Backwaren",           emoji: "🥖", place: "vorrat" },
  { id: "fleisch",     name: "Fleisch & Fisch",            emoji: "🥩", place: "kuehlschrank" },
  { id: "wurst",       name: "Wurst & Aufschnitt",         emoji: "🥓", place: "kuehlschrank" },
  { id: "kaese",       name: "Käse",                       emoji: "🧀", place: "kuehlschrank" },
  { id: "milch",       name: "Milchprodukte & Eier",       emoji: "🥛", place: "kuehlschrank" },
  { id: "feinkost",    name: "Feinkost & Kühlregal",       emoji: "🥗", place: "kuehlschrank" },
  { id: "fruehstueck", name: "Frühstück & Aufstriche",     emoji: "🥣", place: "vorrat" },
  { id: "kaffee",      name: "Kaffee & Tee",               emoji: "☕", place: "vorrat" },
  { id: "nudeln",      name: "Nudeln, Reis & Getreide",    emoji: "🍝", place: "vorrat" },
  { id: "konserven",   name: "Konserven & Fertiggerichte", emoji: "🥫", place: "vorrat" },
  { id: "wuerzen",     name: "Öl, Gewürze & Saucen",       emoji: "🧂", place: "vorrat" },
  { id: "backen",      name: "Backzutaten",                emoji: "🧁", place: "vorrat" },
  { id: "suess",       name: "Süßes & Snacks",             emoji: "🍫", place: "vorrat" },
  { id: "getraenke",   name: "Getränke",                   emoji: "🥤", place: "vorrat" },
  { id: "tk",          name: "Tiefkühl",                   emoji: "🧊", place: "gefrier" },
  { id: "drogerie",    name: "Drogerie & Haushalt",        emoji: "🧴", place: "vorrat" },
  { id: "sonstiges",   name: "Sonstiges",                  emoji: "🛒", place: "vorrat" }
];

/* Die drei Orte, an denen Lebensmittel liegen können */
const PLACES = {
  kuehlschrank: { name: "Kühlschrank",    short: "Kühlschrank", emoji: "🧊" },
  gefrier:      { name: "Gefrierfach",    short: "Gefrier",     emoji: "❄️" },
  vorrat:       { name: "Vorratsschrank", short: "Vorrat",      emoji: "🗄️" }
};

/* Einheiten, die man auf der Einkaufsliste zu einer Menge wählen kann.
   Der leere Eintrag bedeutet "keine Einheit" (z. B. einfach "2"). */
const UNITS = ["", "Stk", "g", "kg", "ml", "l", "Pkg", "Fl.", "Dose", "Bund", "Becher"];

/* --------------------------------------------------------------------------
   Stichwort-Regeln für Produktnamen.
   Jede Zeile: [Emoji, Kategorie-id, "stichwort1|stichwort2|..."]

   Die App geht die Liste von oben nach unten durch und nimmt die ERSTE
   passende Zeile. Darum stehen zusammengesetzte Wörter oben:
   "Buttermilch" muss vor "Butter" geprüft werden, "Orangensaft" (Saft) vor
   "Orange", "Wassermelone" vor "Wasser" usw.

   So wird ein Stichwort verglichen:
     milch    irgendwo im Namen enthalten ("Vollmilch" passt)
     =ei      nur als ganzes Wort ("Ei" passt, "Reis" nicht)
     ^eier    ein Wort beginnt damit ("Eiersalat" passt)
     $tee     ein Wort endet damit ("Früchtetee" passt, "Teewurst" nicht)
   -------------------------------------------------------------------------- */
const KEYWORD_RULES = [
  // Zusammengesetzte Wörter, die sonst falsch erkannt würden
  ["🥛", "milch",       "buttermilch|kefir|ayran"],
  ["🥜", "fruehstueck", "erdnussbutter|erdnusscreme|peanut butter"],
  ["🍫", "fruehstueck", "nutella|nuss-nougat|nougatcreme|schokocreme"],
  ["🍚", "milch",       "milchreis|grießbrei"],
  ["🍵", "getraenke",   "eistee|ice tea|iced tea"],
  ["🍉", "obst",        "wassermelone|watermelon"],
  ["🍇", "obst",        "weintraube|trauben|grapes"],
  ["🫙", "wuerzen",     "essig|vinegar|balsamico"],
  ["🌾", "backen",      "mehl|flour|stärke"],
  ["🐟", "konserven",   "thunfisch|tuna|sardinen"],
  ["🐟", "tk",          "fischstäbchen|backfisch"],
  ["🍅", "wuerzen",     "ketchup|tomatensauce|tomatensoße|passata|tomatenmark|pizzasauce"],
  ["🍟", "tk",          "pommes|kroketten|fries"],
  ["🍕", "tk",          "pizza"],
  ["🍦", "tk",          "eiscreme|speiseeis|ice cream|=eis|eis am stiel|magnum"],
  ["🥔", "suess",       "chips|crisps|pringles"],
  ["🍿", "suess",       "popcorn"],
  ["🥨", "suess",       "salzstangen|brezeln|cracker|erdnussflips|flips"],
  ["🍪", "suess",       "butterkeks"],
  ["🍬", "suess",       "weingummi"],
  ["🥩", "fleisch",     "schwein|pork"],           // "Schwein" enthält sonst "wein"
  ["🍰", "brot",        "donut"],                  // "Donuts" enthält sonst "nuts"
  ["🥛", "milch",       "mandeldrink|mandelmilch|haferdrink|hafer-drink|hafermilch|sojadrink|sojamilch"],
  ["🥒", "konserven",   "gewürzgurke|essiggurke|cornichons"],
  ["🫘", "konserven",   "kichererbsen"],
  ["🫛", "obst",        "zuckerschoten"],
  ["🌽", "obst",        "zuckermais"],
  ["🍈", "obst",        "honigmelone"],
  ["🥗", "feinkost",    "kartoffelsalat|nudelsalat|eiersalat|fleischsalat|feinkostsalat|thunfischsalat"],

  // Getränke (Saft zuerst, damit "Apfelsaft" nicht als Apfel endet)
  ["🧃", "getraenke",   "saft|juice|nektar|smoothie|schorle"],
  ["☕", "kaffee",      "kaffee|coffee|espresso|cappuccino|kaffeepads|kapseln"],
  ["🍵", "kaffee",      "=tee|$tee|teebeutel|=tea|chai"],
  ["🍺", "getraenke",   "bier|=beer|$beer|radler|=pils|weißbier|weizenbier"],
  ["🍷", "getraenke",   "wein|wine|sekt|prosecco|champagner|aperol"],
  ["🥃", "getraenke",   "vodka|wodka|whisky|=rum|=gin|likör"],
  ["💧", "getraenke",   "wasser|water|sprudel|mineral"],
  ["🥤", "getraenke",   "^cola|limo|fanta|sprite|pepsi|=mate|club-mate|energy|soda|spezi"],

  // Milchprodukte und Eier (vor Süßem, damit "Haselnuss-Joghurt" ein Joghurt bleibt)
  ["🧈", "milch",       "butter|margarine|ghee"],
  ["🥚", "milch",       "=ei|^eier|=egg|eggs"],
  ["🍮", "milch",       "pudding|grießpudding|dessert|mousse"],
  ["🥣", "milch",       "joghurt|jogurt|yoghurt|yogurt|skyr|quark|kefir|=dickmilch"],
  ["🧀", "kaese",       "frischkäse|käse|kaese|cheese|gouda|emmentaler|edamer|mozzarella|feta|hirtenkäse|parmesan|grana padano|camembert|brie|cheddar|halloumi|mascarpone|ricotta|harzer|bergkäse|tilsiter|burrata|gorgonzola"],
  ["🥛", "milch",       "sahne|schmand|crème fraîche|creme fraiche|saure sahne|schlagsahne|cream"],

  // Süßes (Schoko vor der normalen Milch, damit "Milchschokolade" Süßes bleibt)
  ["🍫", "suess",       "schoko|chocolate|kakao|praline|riegel|kitkat|twix|snickers|milka|ritter sport"],
  ["🍪", "suess",       "keks|cookie|biscuit|waffel|zwieback|löffelbiskuit"],
  ["🍬", "suess",       "gummibär|fruchtgummi|bonbon|haribo|lakritz|candy|gummy"],
  ["🥜", "suess",       "nüsse|nuss|nuts|mandel|cashew|pistazie|erdnüsse|studentenfutter"],
  ["🍰", "brot",        "kuchen|torte|muffin|donut|berliner|cake"],

  // Milch und Milchersatz
  ["🥛", "milch",       "milch|milk|drink|hafer-drink|haferdrink|sojadrink|mandeldrink"],

  // Wurst und Fleisch
  ["🌭", "wurst",       "würstchen|wiener|bratwurst|frankfurter|bockwurst|hot dog|weißwurst|cevapcici"],
  ["🥓", "wurst",       "wurst|salami|schinken|speck|bacon|aufschnitt|mortadella|lyoner|leberkäse|chorizo|pastrami|kassler|kochschinken|teewurst|mettwurst"],
  ["🍗", "fleisch",     "hähnchen|haehnchen|hühnchen|huhn|chicken|pute|truthahn|geflügel|chicken nuggets|chicken wings"],
  ["🦐", "fleisch",     "garnele|shrimp|scampi|krabben|muschel"],
  ["🐟", "fleisch",     "lachs|salmon|fisch|fish|forelle|kabeljau|seelachs|hering|matjes|dorade"],
  ["🥩", "fleisch",     "rind|beef|steak|hack|schwein|pork|schnitzel|gulasch|filet|kotelett|lamm|minutensteak|burger patty"],

  // Brot und Backwaren
  ["🥐", "brot",        "croissant|plunder|franzbrötchen"],
  ["🥨", "brot",        "brezel|breze|laugen"],
  ["🥯", "brot",        "bagel"],
  ["🫓", "brot",        "tortilla|wrap|fladenbrot|naan|pita"],
  ["🍞", "brot",        "toast|sandwich"],
  ["🥖", "brot",        "brot|brötchen|semmel|baguette|ciabatta|bread|knäcke|=bun|=buns"],

  // Frühstück und Aufstriche
  ["🥣", "fruehstueck", "müsli|muesli|haferflocken|oats|cornflakes|granola|cereal|porridge|knuspermüsli"],
  ["🍯", "fruehstueck", "honig|honey|sirup|ahornsirup"],
  ["🍓", "fruehstueck", "marmelade|konfitüre|fruchtaufstrich|gelee|=jam"],

  // Nudeln, Reis, Getreide
  ["🍝", "nudeln",      "nudel|pasta|spaghetti|penne|fusilli|farfalle|tagliatelle|lasagne|maccaroni|makkaroni|tortellini|gnocchi|spätzle|ravioli"],
  ["🍚", "nudeln",      "=reis|^reis|$reis|=rice|risotto"],
  ["🌾", "nudeln",      "couscous|bulgur|quinoa|linsen|polenta|hirse|grieß"],

  // Konserven und Fertiggerichte
  ["🥫", "konserven",   "suppe|eintopf|ravioli in|dose|konserve|=soup|fertiggericht|chili con carne"],

  // Öl, Gewürze, Saucen
  ["🫒", "wuerzen",     "olivenöl|$öl|=oil|olive"],
  ["🧂", "wuerzen",     "salz|pfeffer|gewürz|paprikapulver|curry|zimt|oregano|basilikum getrocknet|brühe|bouillon"],
  ["🌿", "wuerzen",     "pesto"],
  ["🫙", "wuerzen",     "senf|mayo|remoulade|soße|sauce|dressing|sojasauce|aioli|chutney|mustard"],

  // Backzutaten
  ["🍬", "backen",      "zucker|sugar|puderzucker|vanillezucker"],
  ["🧁", "backen",      "backpulver|hefe|backmischung|natron|kuvertüre|streusel"],

  // Obst und Gemüse (relativ weit unten, weil viele Namen Obst nur als Geschmack nennen)
  ["🍎", "obst",        "apfel|äpfel|apple"],
  ["🍌", "obst",        "banane|banana"],
  ["🍐", "obst",        "birne|pear"],
  ["🍊", "obst",        "orange|mandarine|clementine|grapefruit"],
  ["🍋", "obst",        "zitrone|limette|lemon|=lime"],
  ["🍓", "obst",        "erdbeer|strawberr"],
  ["🫐", "obst",        "heidelbeer|blaubeer|himbeer|brombeer|johannisbeer|beeren|berries|blueberr"],
  ["🍒", "obst",        "kirsche|cherr"],
  ["🍑", "obst",        "pfirsich|nektarine|aprikose|peach"],
  ["🥭", "obst",        "mango"],
  ["🍍", "obst",        "ananas|pineapple"],
  ["🥝", "obst",        "kiwi"],
  ["🍈", "obst",        "melone|melon"],
  ["🥥", "obst",        "kokos|coconut"],
  ["🥑", "obst",        "avocado"],
  ["🍅", "obst",        "tomate|tomato|cherrytomaten"],
  ["🥒", "obst",        "gurke|cucumber|zucchini"],
  ["🥕", "obst",        "karotte|möhre|moehre|carrot"],
  ["🥔", "obst",        "kartoffel|potato|süßkartoffel"],
  ["🧅", "obst",        "zwiebel|onion|schalotte|lauch|porree|frühlingszwiebel"],
  ["🧄", "obst",        "knoblauch|garlic"],
  ["🫑", "obst",        "paprika|pepper"],
  ["🌶️", "obst",        "chili|peperoni|jalapeño|jalapeno"],
  ["🥦", "obst",        "brokkoli|broccoli|blumenkohl|rosenkohl"],
  ["🥬", "obst",        "salat|lettuce|rucola|spinat|spinach|kohl|mangold|feldsalat"],
  ["🍄", "obst",        "pilz|champignon|mushroom"],
  ["🌽", "obst",        "=mais|maiskolben|corn"],
  ["🍆", "obst",        "aubergine|eggplant"],
  ["🫚", "obst",        "ingwer|ginger"],
  ["🫛", "obst",        "erbsen|zuckerschoten|edamame"],
  ["🫘", "konserven",   "bohnen|kichererbsen|beans"],
  ["🌿", "obst",        "petersilie|schnittlauch|basilikum|koriander|dill|minze|kräuter"],

  // Feinkost aus dem Kühlregal
  ["🥗", "feinkost",    "hummus|tofu|aufstrich|feinkostsalat|kartoffelsalat|nudelsalat|tzatziki|antipasti|oliven"],

  // Drogerie und Haushalt
  ["🧻", "drogerie",    "toilettenpapier|klopapier|küchenrolle|taschentücher|tempo"],
  ["🪥", "drogerie",    "zahnpasta|zahncreme|zahnbürste|zahnseide"],
  ["🧴", "drogerie",    "shampoo|duschgel|seife|deo|lotion|creme|spülung|sonnencreme"],
  ["🧽", "drogerie",    "spülmittel|waschmittel|schwamm|reiniger|spültabs|weichspüler"],
  ["🗑️", "drogerie",    "müllbeutel|müllsäcke|mülltüten"],
  ["🔋", "drogerie",    "batterie"]
];

/* --------------------------------------------------------------------------
   Regeln für die Kategorien aus der Produktdatenbank Open Food Facts.
   Open Food Facts liefert zu jedem Produkt eine Liste englischer
   Kategorie-Kürzel, z. B. "en:dairies", "en:yogurts", "en:plain-yogurts".
   Die Liste geht vom Allgemeinen zum Genauen. Die App prüft deshalb von
   hinten (genau) nach vorne (allgemein) und nimmt den ersten Treffer.
   Innerhalb eines Kürzels gilt wieder: die erste passende Zeile gewinnt.
   -------------------------------------------------------------------------- */
const TAG_RULES = [
  ["fruehstueck", "spreads|jams|marmalade|honeys|breakfast-cereals|mueslis|granola|porridge"],
  ["tk",          "frozen|ice-creams"],
  ["kaese",       "cheese"],
  ["suess",       "chocolate|candies|confection|biscuits|cookies|chips|crisps|salty-snacks|sweet-snacks|gummies|nuts"],
  ["kaffee",      "coffee|teas|herbal-tea|tea-bags"],
  ["getraenke",   "beverages|drinks|waters|juices|sodas|beers|wines|alcoholic|nectars|smoothies"],
  ["wurst",       "sausages|hams|cold-cuts|salami|bacon|charcuterie|prepared-meats"],
  ["fleisch",     "meats|poultry|chickens|beef|pork|fishes|seafood|salmon"],
  ["konserven",   "canned|soups|meals|instant|ready"],
  ["milch",       "yogurt|dairies|dairy|milks|creams|butters|eggs|fermented|quark|puddings"],
  ["brot",        "breads|pastries|viennoiseries|bakery|cakes"],
  ["feinkost",    "hummus|tofu|dips|salads-with"],
  ["obst",        "fruits|vegetables|salads|potatoes|mushrooms|herbs"],
  ["nudeln",      "pastas|rices|noodles|couscous|quinoa|grains|cereals-and-potatoes|lentils"],
  ["wuerzen",     "sauces|condiments|oils|spices|vinegars|salts|dressings|ketchup|mustards|mayonnaises"],
  ["backen",      "flours|sugars|baking"]
];

/* Vorschläge für das Mindesthaltbarkeitsdatum beim Einräumen:
   ein Klick setzt das Datum auf heute plus die genannte Anzahl Tage. */
const MHD_SHORTCUTS = [
  { label: "+3 Tage",   days: 3 },
  { label: "+1 Woche",  days: 7 },
  { label: "+2 Wochen", days: 14 },
  { label: "+1 Monat",  days: 30 },
  { label: "+3 Monate", days: 91 },
  { label: "+1 Jahr",   days: 365 }
];
