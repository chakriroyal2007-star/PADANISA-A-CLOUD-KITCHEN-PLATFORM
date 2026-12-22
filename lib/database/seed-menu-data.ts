import type { Category, MenuItem, ServicePeriod, ServicePeriodCode } from "@/types/domain";

export const SEED_KITCHEN_ID = "11111111-1111-1111-1111-111111111111";

export const SEED_SERVICE_PERIODS: ServicePeriod[] = [
  {
    code: "UDAYAM",
    nameEn: "PADANISA UDAYAM",
    nameTe: "పదనిస ఉదయం",
    subtitleEn: "Morning Tiffins",
    subtitleTe: "ఉదయపు టిఫిన్లు",
    startTimeIst: "07:00",
    endTimeIst: "11:00",
    isActive: true,
    displayOrder: 1,
  },
  {
    code: "VINDU",
    nameEn: "PADANISA VINDU",
    nameTe: "పదనిస విందు",
    subtitleEn: "Traditional Lunch",
    subtitleTe: "మధ్యాహ్న భోజనం",
    startTimeIst: "12:30",
    endTimeIst: "16:00",
    isActive: true,
    displayOrder: 2,
  },
  {
    code: "CHIRUTHINDI",
    nameEn: "PADANISA CHIRUTHINDI",
    nameTe: "పదనిస చిరుతిండి",
    subtitleEn: "Evening Snacks",
    subtitleTe: "సాయంత్రం స్నాక్స్",
    startTimeIst: "17:00",
    endTimeIst: "19:00",
    isActive: true,
    displayOrder: 3,
  },
  {
    code: "RATRI_VINDU",
    nameEn: "PADANISA RATRI VINDU",
    nameTe: "పదనిస రాత్రి విందు",
    subtitleEn: "Dinner",
    subtitleTe: "రాత్రి భోజనం",
    startTimeIst: "20:00",
    endTimeIst: "23:00",
    isActive: true,
    displayOrder: 4,
  },
];

export const SEED_CATEGORIES: Category[] = [
  {
    id: "cat-udayam",
    slug: "udayam-tiffins",
    nameEn: "Morning Tiffins",
    nameTe: "ఉదయపు టిఫిన్లు",
    isHealthyCollection: false,
    isPublished: true,
    displayOrder: 1,
  },
  {
    id: "cat-vindu",
    slug: "vindu-lunch",
    nameEn: "Vindu Lunch",
    nameTe: "విందు భోజనం",
    isHealthyCollection: false,
    isPublished: true,
    displayOrder: 2,
  },
  {
    id: "cat-chiruthindi",
    slug: "chiruthindi-snacks",
    nameEn: "Evening Snacks & Juices",
    nameTe: "చిరుతిండి & జ్యూసులు",
    isHealthyCollection: false,
    isPublished: true,
    displayOrder: 3,
  },
  {
    id: "cat-ratri",
    slug: "ratri-vindu-dinner",
    nameEn: "Dinner Specials",
    nameTe: "రాత్రి విందు",
    isHealthyCollection: false,
    isPublished: true,
    displayOrder: 4,
  },
  {
    id: "cat-balamu",
    slug: "padanisa-balamu",
    nameEn: "PADANISA BALAMU (Protein Bowls)",
    nameTe: "పదనిస బలం",
    isHealthyCollection: true,
    isPublished: false,
    displayOrder: 5,
  },
  {
    id: "cat-phalam",
    slug: "padanisa-phalam",
    nameEn: "PADANISA PHALAM (Fruit Bowls)",
    nameTe: "పదనిస ఫలం",
    isHealthyCollection: true,
    isPublished: false,
    displayOrder: 6,
  },
  {
    id: "cat-ojas",
    slug: "padanisa-ojas",
    nameEn: "PADANISA OJAS (Salads)",
    nameTe: "పదనిస ఓజస్",
    isHealthyCollection: true,
    isPublished: false,
    displayOrder: 7,
  },
  {
    id: "cat-madhuram",
    slug: "padanisa-madhuram",
    nameEn: "PADANISA MADHURAM (Sweets)",
    nameTe: "పదనిస మధురం",
    isHealthyCollection: false,
    isPublished: false,
    displayOrder: 8,
  },
];

const TIFFIN_ACCOMPANIMENTS = [
  {
    id: "accompaniments",
    titleEn: "Extra Accompaniments",
    titleTe: "అదనపు చట్నీ & సాంబార్",
    required: false,
    maxSelect: 3,
    options: [
      { id: "extra-chutney", labelEn: "Extra Groundnut Chutney", labelTe: "అదనపు పల్లి చట్నీ", priceDeltaPaise: 1500 },
      { id: "extra-karam", labelEn: "Nellore Nalla Karam", labelTe: "నెల్లూరు కారం", priceDeltaPaise: 1500 },
      { id: "extra-sambar", labelEn: "Hot Tiffin Sambar", labelTe: "వేడి టిఫిన్ సాంబార్", priceDeltaPaise: 2000 },
    ],
  },
];

const SPICE_CUSTOMIZATION = [
  {
    id: "spice-level",
    titleEn: "Spice Preference",
    titleTe: "కారం స్థాయి",
    required: false,
    maxSelect: 1,
    options: [
      { id: "mild", labelEn: "Mild", labelTe: "తక్కువ కారం", priceDeltaPaise: 0 },
      { id: "medium", labelEn: "Traditional Medium", labelTe: "సంప్రదాయ మధ్యస్థం", priceDeltaPaise: 0 },
      { id: "spicy", labelEn: "Authentic Andhra Spicy", labelTe: "ఆంధ్రా కారం", priceDeltaPaise: 0 },
    ],
  },
];

function item(
  id: string,
  categoryId: string,
  nameEn: string,
  nameTe: string,
  descriptionEn: string,
  pricePaise: number,
  dietaryType: "VEG" | "EGG" | "NON_VEG",
  servicePeriods: ServicePeriodCode[],
  opts?: Partial<MenuItem>
): MenuItem {
  return {
    id,
    kitchenId: SEED_KITCHEN_ID,
    categoryId,
    slug: id,
    nameEn,
    nameTe,
    descriptionEn,
    descriptionTe: `${nameTe} — తాజాగా వండిన తెలుగు వంటకం.`,
    subcategory: opts?.subcategory,
    imageUrl: opts?.imageUrl ?? "/branding/padanisa-hero-logo.jpg",
    pricePaise,
    packagingCostPaise: opts?.packagingCostPaise ?? 1000,
    recipeCostPaise: Math.round(pricePaise * 0.42),
    portionSize: opts?.portionSize ?? "1 Plate",
    prepTimeMinutes: opts?.prepTimeMinutes ?? 15,
    dietaryType,
    ingredients: opts?.ingredients ?? ["Traditional Telugu spices", "Freshly sourced kitchen staples"],
    allergens: opts?.allergens ?? [],
    customizationConfig: opts?.customizationConfig ?? [],
    servicePeriods,
    stockQuantity: opts?.stockQuantity ?? 30,
    isActive: true,
    isPublished: opts?.isPublished ?? true,
    isDraftProposal: opts?.isDraftProposal ?? false,
    isSoldOut: false,
    isFeatured: opts?.isFeatured ?? false,
    isDailySpecial: opts?.isDailySpecial ?? false,
    displayOrder: opts?.displayOrder ?? 10,
  };
}

export const SEED_MENU_ITEMS: MenuItem[] = [
  // A. PADANISA UDAYAM (Also available in RATRI_VINDU dinner)
  item("regular-idli", "cat-udayam", "Regular Idli (3 Pcs)", "సాధారణ ఇడ్లీ", "Steamed soft idlis served with groundnut chutney and sambar.", 5000, "VEG", ["UDAYAM", "RATRI_VINDU"], {
    subcategory: "Idli Collection",
    customizationConfig: TIFFIN_ACCOMPANIMENTS,
    isFeatured: true,
    displayOrder: 1,
  }),
  item("podi-idli", "cat-udayam", "Podi Idli", "పొడి ఇడ్లీ", "Soft idlis tossed in house-roasted Telugu karappodi.", 6500, "VEG", ["UDAYAM", "RATRI_VINDU"], {
    subcategory: "Idli Collection",
    customizationConfig: TIFFIN_ACCOMPANIMENTS,
    displayOrder: 2,
  }),
  item("ghee-podi-idli", "cat-udayam", "Ghee Podi Idli", "నెయ్యి పొడి ఇడ్లీ", "Steamed idlis coated in aromatic pure cow ghee and spiced podi.", 8500, "VEG", ["UDAYAM", "RATRI_VINDU"], {
    subcategory: "Idli Collection",
    customizationConfig: TIFFIN_ACCOMPANIMENTS,
    isFeatured: true,
    isDailySpecial: true,
    displayOrder: 3,
  }),
  item("plain-dosa", "cat-udayam", "Plain Dosa", "ప్లెయిన్ దోసె", "Crisp golden fermented rice-lentil crepe with chutney & sambar.", 5500, "VEG", ["UDAYAM", "RATRI_VINDU"], {
    subcategory: "Dosa Collection",
    customizationConfig: TIFFIN_ACCOMPANIMENTS,
    displayOrder: 4,
  }),
  item("onion-dosa", "cat-udayam", "Onion Dosa", "ఉల్లిపాయ దోసె", "Crisp dosa topped with finely chopped onions, green chillies & coriander.", 7000, "VEG", ["UDAYAM", "RATRI_VINDU"], {
    subcategory: "Dosa Collection",
    customizationConfig: TIFFIN_ACCOMPANIMENTS,
    displayOrder: 5,
  }),
  item("single-egg-dosa", "cat-udayam", "Single Egg Dosa", "సింగిల్ ఎగ్ దోసె", "Street-style Telugu dosa layered with farm egg, pepper & karam.", 8000, "EGG", ["UDAYAM", "RATRI_VINDU"], {
    subcategory: "Dosa Collection",
    allergens: ["Egg"],
    customizationConfig: TIFFIN_ACCOMPANIMENTS,
    displayOrder: 6,
  }),
  item("double-egg-dosa", "cat-udayam", "Double Egg Dosa", "డబుల్ ఎగ్ దోసె", "Hearty double-egg dosa spiced with house karam and onions.", 9500, "EGG", ["UDAYAM", "RATRI_VINDU"], {
    subcategory: "Dosa Collection",
    allergens: ["Egg"],
    customizationConfig: TIFFIN_ACCOMPANIMENTS,
    displayOrder: 7,
  }),
  item("masala-dosa", "cat-udayam", "Masala Dosa", "మసాలా దోసె", "Golden dosa stuffed with tempered potato masala.", 8000, "VEG", ["UDAYAM", "RATRI_VINDU"], {
    subcategory: "Dosa Collection",
    customizationConfig: TIFFIN_ACCOMPANIMENTS,
    isFeatured: true,
    displayOrder: 8,
  }),
  item("uttapam", "cat-udayam", "Uttapam", "ఊతప్పం", "Thick fluffy dosa topped with onions, tomatoes and curry leaves.", 7500, "VEG", ["UDAYAM", "RATRI_VINDU"], {
    subcategory: "Dosa Collection",
    customizationConfig: TIFFIN_ACCOMPANIMENTS,
    displayOrder: 9,
  }),
  item("karam-onion-dosa", "cat-udayam", "Karam Onion Dosa", "కారం ఉల్లి దోసె", "Rayalaseema-style spicy red chilli paste dosa with onions.", 8500, "VEG", ["UDAYAM", "RATRI_VINDU"], {
    subcategory: "Dosa Collection",
    customizationConfig: TIFFIN_ACCOMPANIMENTS,
    isDailySpecial: true,
    displayOrder: 10,
  }),
  item("ghee-podi-dosa", "cat-udayam", "Ghee Podi Dosa", "నెయ్యి పొడి దోసె", "Crispy dosa roasted with pure ghee and house karappodi.", 9500, "VEG", ["UDAYAM", "RATRI_VINDU"], {
    subcategory: "Dosa Collection",
    customizationConfig: TIFFIN_ACCOMPANIMENTS,
    displayOrder: 11,
  }),
  item("paneer-dosa", "cat-udayam", "Paneer Dosa", "పనీర్ దోసె", "Crisp dosa filled with spiced grated paneer bhurji.", 11000, "VEG", ["UDAYAM", "RATRI_VINDU"], {
    subcategory: "Dosa Collection",
    allergens: ["Dairy"],
    customizationConfig: TIFFIN_ACCOMPANIMENTS,
    displayOrder: 12,
  }),
  item("poori-saagu", "cat-udayam", "Poori with Saagu", "పూరీ సాగు", "Fluffy whole-wheat pooris paired with traditional potato-onion saagu.", 7500, "VEG", ["UDAYAM", "RATRI_VINDU"], {
    subcategory: "Poori Collection",
    allergens: ["Gluten"],
    displayOrder: 13,
  }),
  item("poori-chana", "cat-udayam", "Poori with Chana Masala", "పూరీ చనా మసాలా", "Golden pooris served with slow-simmered chickpea curry.", 8500, "VEG", ["UDAYAM", "RATRI_VINDU"], {
    subcategory: "Poori Collection",
    allergens: ["Gluten"],
    displayOrder: 14,
  }),
  item("chapathi-tiffin", "cat-udayam", "Soft Chapathi (2 Pcs)", "చపాతీ", "Homestyle soft phulkas served with seasonal kurma.", 7000, "VEG", ["UDAYAM", "RATRI_VINDU"], {
    subcategory: "Traditional Tiffins",
    allergens: ["Gluten"],
    displayOrder: 15,
  }),
  item("pongal", "cat-udayam", "Ghee Ven Pongal", "నెయ్యి పొంగల్", "Comforting rice & moong dal pongal tempered with black pepper, cumin & cashews.", 8000, "VEG", ["UDAYAM", "RATRI_VINDU"], {
    subcategory: "Traditional Tiffins",
    allergens: ["Dairy", "Tree Nuts"],
    isFeatured: true,
    displayOrder: 16,
  }),
  item("vada", "cat-udayam", "Medu Vada (2 Pcs)", "మినప వడ", "Crispy urad dal vadas served with chutney and sambar.", 6000, "VEG", ["UDAYAM", "CHIRUTHINDI", "RATRI_VINDU"], {
    subcategory: "Traditional Tiffins",
    displayOrder: 17,
  }),
  item("uggani", "cat-udayam", "Rayalaseema Uggani & Mirchi Bajji", "రాయలసీమ ఉగ్గాని", "Tempered puffed rice tossed with onions, peanuts and lemon.", 7500, "VEG", ["UDAYAM", "RATRI_VINDU"], {
    subcategory: "Traditional Tiffins",
    allergens: ["Peanuts"],
    isDailySpecial: true,
    displayOrder: 18,
  }),

  // B. PADANISA VINDU: Lunch
  item("telugu-bhojanam", "cat-vindu", "Traditional Telugu Bhojanam", "సంప్రదాయ తెలుగు భోజనం", "Complete homestyle meal: White rice, daily talimpu, curry, fry, pappu, sambar, rasam & curd.", 15000, "VEG", ["VINDU"], {
    subcategory: "Traditional Veg Meals",
    portionSize: "Full Meal Box",
    prepTimeMinutes: 20,
    isFeatured: true,
    isDailySpecial: true,
    customizationConfig: SPICE_CUSTOMIZATION,
    displayOrder: 20,
  }),
  item("paneer-special-curry", "cat-vindu", "Andhra Paneer Masala Bowl", "ఆంధ్రా పనీర్ మసాలా", "Rich spiced paneer gravy served with flavoured rice or 2 chapathis.", 16500, "VEG", ["VINDU"], {
    subcategory: "Vegetarian Specials",
    allergens: ["Dairy"],
    customizationConfig: SPICE_CUSTOMIZATION,
    displayOrder: 21,
  }),
  item("mushroom-special", "cat-vindu", "Pepper Mushroom Roast & Rice", "మిరియాల మష్రూమ్ రోస్ట్", "Fresh button mushrooms tossed in crushed pepper and curry leaves.", 16000, "VEG", ["VINDU"], {
    subcategory: "Vegetarian Specials",
    customizationConfig: SPICE_CUSTOMIZATION,
    displayOrder: 22,
  }),
  item("veg-biryani", "cat-vindu", "Vegetable Dum Biryani", "వెజ్ దమ్ బిర్యానీ", "Fragrant basmati rice layered with seasonal vegetables, saffron & raita.", 16000, "VEG", ["VINDU"], {
    subcategory: "Vegetarian Specials",
    customizationConfig: SPICE_CUSTOMIZATION,
    displayOrder: 23,
  }),
  item("matar-pulao", "cat-vindu", "Matar Pulao", "మటర్ పులావ్", "Aromatic green peas pulao tempered with whole spices.", 14000, "VEG", ["VINDU"], {
    subcategory: "Vegetarian Specials",
    displayOrder: 24,
  }),
  item("kuska-rice", "cat-vindu", "Kuska (Veg Spiced Rice)", "కుస్కా", "Plain spiced biryani rice prepared in pure vegetable stock.", 11000, "VEG", ["VINDU"], {
    subcategory: "Vegetarian Specials",
    displayOrder: 25,
  }),
  item("egg-rice", "cat-vindu", "Street-Style Egg Fried Rice", "ఎగ్ ఫ్రైడ్ రైస్", "Wok-tossed basmati rice with scrambled eggs, garlic & spring onions.", 13500, "EGG", ["VINDU"], {
    subcategory: "Non-Vegetarian Collection",
    allergens: ["Egg"],
    customizationConfig: SPICE_CUSTOMIZATION,
    displayOrder: 26,
  }),
  item("chicken-fried-rice", "cat-vindu", "Chicken Fried Rice", "చికెన్ ఫ్రైడ్ రైస్", "Aromatic rice tossed with tender chicken strips, egg and pepper.", 17500, "NON_VEG", ["VINDU"], {
    subcategory: "Non-Vegetarian Collection",
    allergens: ["Egg"],
    customizationConfig: SPICE_CUSTOMIZATION,
    displayOrder: 27,
  }),
  item("chicken-dum-biryani", "cat-vindu", "PADANISA Chicken Dum Biryani", "చికెన్ దమ్ బిర్యానీ", "Slow-cooked kacchi dum biryani with tender marinated chicken & mirchi ka salan.", 22000, "NON_VEG", ["VINDU"], {
    subcategory: "Non-Vegetarian Collection",
    prepTimeMinutes: 25,
    isFeatured: true,
    isDailySpecial: true,
    customizationConfig: SPICE_CUSTOMIZATION,
    displayOrder: 28,
  }),
  item("chicken-pulao", "cat-vindu", "Andhra Chicken Pulao", "ఆంధ్రా చికెన్ పులావ్", "Homestyle spicy chicken pulao cooked in fresh coriander-mint masala.", 21000, "NON_VEG", ["VINDU"], {
    subcategory: "Non-Vegetarian Collection",
    customizationConfig: SPICE_CUSTOMIZATION,
    displayOrder: 29,
  }),
  item("chicken-fry-piece-biryani", "cat-vindu", "Chicken Fry Piece Biryani", "చికెన్ ఫ్రై పీస్ బిర్యానీ", "Flavoured biryani rice crowned with crispy Andhra spiced chicken fry.", 23500, "NON_VEG", ["VINDU"], {
    subcategory: "Non-Vegetarian Collection",
    isFeatured: true,
    customizationConfig: SPICE_CUSTOMIZATION,
    displayOrder: 30,
  }),
  item("hariyali-biryani", "cat-vindu", "Hariyali Chicken Biryani", "హరియాలీ బిర్యానీ", "Herb-infused mint & coriander chicken biryani.", 22500, "NON_VEG", ["VINDU"], {
    subcategory: "Non-Vegetarian Collection",
    customizationConfig: SPICE_CUSTOMIZATION,
    displayOrder: 31,
  }),
  item("chicken-lollipop", "cat-vindu", "Chicken Lollipop (5 Pcs)", "చికెన్ లాలిపాప్", "Crisp fried chicken drumettes tossed in tangy garlic glaze.", 19000, "NON_VEG", ["VINDU"], {
    subcategory: "Starters",
    displayOrder: 32,
  }),
  item("chilli-chicken", "cat-vindu", "Andhra Chilli Chicken", "చిల్లీ చికెన్", "Juicy boneless chicken tossed with green chillies, curry leaves & capsicum.", 18500, "NON_VEG", ["VINDU"], {
    subcategory: "Starters",
    customizationConfig: SPICE_CUSTOMIZATION,
    displayOrder: 33,
  }),
  item("chicken-kebab", "cat-vindu", "Chicken Kebab", "చికెన్ కబాబ్", "Crisp spiced chicken bites marinated in ginger-garlic and curry leaf masala.", 18000, "NON_VEG", ["VINDU"], {
    subcategory: "Starters",
    displayOrder: 34,
  }),
  item("chicken-majestic", "cat-vindu", "Hyderabadi Chicken Majestic", "చికెన్ మెజెస్టిక్", "Silky yogurt-tempered chicken strips with green chilli and garlic.", 19500, "NON_VEG", ["VINDU"], {
    subcategory: "Starters",
    displayOrder: 35,
  }),

  // C. PADANISA CHIRUTHINDI: Evening Snacks
  item("mirchi-bajji", "cat-chiruthindi", "Mirchi & Aloo Bajji (4 Pcs)", "మిర్చి బజ్జీ", "Hot gram-flour battered fritters served with peanut chutney.", 6000, "VEG", ["CHIRUTHINDI"], {
    subcategory: "Traditional Snacks",
    isFeatured: true,
    displayOrder: 40,
  }),
  item("punugulu-bonda", "cat-chiruthindi", "Mysore Bonda (4 Pcs)", "మైసూర్ బోండా", "Golden crispy outside, airy inside, served with spicy ginger chutney.", 6000, "VEG", ["CHIRUTHINDI"], {
    subcategory: "Traditional Snacks",
    displayOrder: 41,
  }),
  item("fresh-fruit-juice", "cat-chiruthindi", "Seasonal Fresh Fruit Juice", "తాజా పండ్ల రసం", "Cold-pressed seasonal fruit juice with zero artificial flavours.", 8000, "VEG", ["CHIRUTHINDI"], {
    subcategory: "Fresh Juices",
    displayOrder: 42,
  }),
  item("classic-milkshake", "cat-chiruthindi", "Thick Classic Milkshake", "మిల్క్‌షేక్", "Chilled creamy milkshake in customizable flavours.", 11000, "VEG", ["CHIRUTHINDI"], {
    subcategory: "Milkshakes",
    allergens: ["Dairy"],
    displayOrder: 43,
  }),

  // D. PADANISA RATRI VINDU: Dinner Specials
  item("parotta-kurma", "cat-ratri", "Flaky Parotta with Veg Kurma", "పరోటా కుర్మా", "Two layered malabar parottas paired with aromatic coconut-spiced kurma.", 9500, "VEG", ["RATRI_VINDU"], {
    subcategory: "Dinner Specials",
    allergens: ["Gluten"],
    isFeatured: true,
    displayOrder: 50,
  }),

  // E–H. Proposed Draft Collections (Unpublished until founder approval)
  item("chicken-power-bowl", "cat-balamu", "Chicken Power Bowl", "చికెన్ పవర్ బౌల్", "Proposed high-protein grilled chicken & millet bowl (Draft pending founder approval).", 21000, "NON_VEG", ["VINDU", "RATRI_VINDU"], {
    isPublished: false,
    isDraftProposal: true,
    displayOrder: 60,
  }),
  item("seasonal-fruit-bowl", "cat-phalam", "Seasonal Fruit Bowl", "సీజనల్ ఫ్రూట్ బౌల్", "Proposed fresh cut seasonal fruits (Draft pending founder approval).", 12000, "VEG", ["UDAYAM", "CHIRUTHINDI"], {
    isPublished: false,
    isDraftProposal: true,
    displayOrder: 61,
  }),
  item("classic-veg-salad", "cat-ojas", "Classic Wellness Salad", "వెల్‌నెస్ సలాడ్", "Proposed fresh farm greens & sprouts salad (Draft pending founder approval).", 13000, "VEG", ["VINDU", "RATRI_VINDU"], {
    isPublished: false,
    isDraftProposal: true,
    displayOrder: 62,
  }),
  item("bobbatlu-sweet", "cat-madhuram", "Nethi Bobbatlu (2 Pcs)", "నెయ్యి బొబ్బట్లు", "Proposed traditional sweet flatbread (Draft pending founder approval).", 9000, "VEG", ["VINDU", "CHIRUTHINDI"], {
    isPublished: false,
    isDraftProposal: true,
    displayOrder: 63,
  }),
];
