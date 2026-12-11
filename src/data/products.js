import { GAME_CURRENT_DATE, STARTING_COINS } from '../config.js';

export const SHELVES_META = {
  shelf_milk_yogurt: {
    id: 'shelf_milk_yogurt',
    title: 'Kệ Sữa & Sữa Chua Lạnh',
    position: [-3.05, 0, 1.15],
    rotationY: Math.PI / 2,
    tiers: [0.56, 1.12, 1.68],
    isChilled: true
  },
  shelf_drinks_1: {
    id: 'shelf_drinks_1',
    title: 'Kệ Đồ Uống Số 1',
    position: [2.95, 0, 0.75],
    rotationY: -Math.PI / 2,
    tiers: [0.56, 1.12, 1.68],
    isChilled: false
  },
  shelf_drinks_2: {
    id: 'shelf_drinks_2',
    title: 'Kệ Đồ Uống Đóng Chai 2',
    position: [2.95, 0, 4.15],
    rotationY: -Math.PI / 2,
    tiers: [0.56, 1.12, 1.68],
    isChilled: false
  },
  shelf_snacks: {
    id: 'shelf_snacks',
    title: 'Kệ Bánh & Thực Phẩm Nhẹ',
    position: [-3.05, 0, 4.45],
    rotationY: Math.PI / 2,
    tiers: [0.56, 1.12, 1.68],
    isChilled: false
  }
};

export const PRODUCTS = [
  // === NHÓM 1: SỮA (Shelf: shelf_milk_yogurt) ===
  {
    id: 'milk_fresh_a',
    name: 'Sữa tươi A',
    category: 'sua',
    categoryLabel: 'Sữa tươi & Sữa hạt',
    brand: 'Mây Sữa',
    price: 10,
    mfgDate: '2026-12-01',
    expDate: '2026-12-25',
    packagingCondition: 'intact',
    storageType: 'fridge',
    shape: 'gable_carton',
    palette: {
      primary: '#ffffff',
      secondary: '#4cc9f0',
      accent: '#22b573',
      text: '#133c55',
      art: 'cloud_cow',
      stripe: 'wave'
    },
    shelfId: 'shelf_milk_yogurt',
    tier: 1,
    slotX: -1.04
  },
  {
    id: 'milk_fresh_b',
    name: 'Sữa tươi B',
    category: 'sua',
    categoryLabel: 'Sữa tươi & Sữa hạt',
    brand: 'Mây Sữa',
    price: 10,
    mfgDate: '2026-12-03',
    expDate: '2026-12-24',
    packagingCondition: 'bloated',
    storageType: 'fridge',
    shape: 'gable_carton',
    palette: {
      primary: '#fff8e1',
      secondary: '#ffb703',
      accent: '#fb8500',
      text: '#4a2c00',
      art: 'sunny_drop',
      stripe: 'dots'
    },
    shelfId: 'shelf_milk_yogurt',
    tier: 1,
    slotX: -0.52
  },
  {
    id: 'milk_fresh_c',
    name: 'Sữa tươi C',
    category: 'sua',
    categoryLabel: 'Sữa tươi & Sữa hạt',
    brand: 'Mây Sữa',
    price: 10,
    mfgDate: '2026-10-15',
    expDate: '2026-11-28',
    packagingCondition: 'intact',
    storageType: 'fridge',
    shape: 'brick_carton',
    palette: {
      primary: '#eef7ff',
      secondary: '#7209b7',
      accent: '#4895ef',
      text: '#24144c',
      art: 'star_moon',
      stripe: 'chevron'
    },
    shelfId: 'shelf_milk_yogurt',
    tier: 1,
    slotX: 0.0
  },
  {
    id: 'milk_strawberry',
    name: 'Sữa dâu',
    category: 'sua',
    categoryLabel: 'Sữa tươi & Sữa hạt',
    brand: 'Mầm Xanh',
    price: 11,
    mfgDate: '2026-12-02',
    expDate: '2026-12-28',
    packagingCondition: 'intact',
    storageType: 'fridge',
    shape: 'straw_pack',
    palette: {
      primary: '#ffe5ec',
      secondary: '#ff4d6d',
      accent: '#2ec4b6',
      text: '#6d0e29',
      art: 'strawberry',
      stripe: 'diagonal'
    },
    shelfId: 'shelf_milk_yogurt',
    tier: 1,
    slotX: 0.52
  },
  {
    id: 'milk_box',
    name: 'Sữa hộp',
    category: 'sua',
    categoryLabel: 'Sữa tươi & Sữa hạt',
    brand: 'Đồng Cỏ',
    price: 11,
    mfgDate: '2026-12-01',
    expDate: '2026-12-26',
    packagingCondition: 'dented',
    storageType: 'cool_dry',
    shape: 'tall_tetra',
    palette: {
      primary: '#e9f7e8',
      secondary: '#43aa8b',
      accent: '#90be6d',
      text: '#1b4332',
      art: 'meadow',
      stripe: 'band'
    },
    shelfId: 'shelf_milk_yogurt',
    tier: 1,
    slotX: 1.04
  },
  {
    id: 'milk_walnut',
    name: 'Sữa hạt óc chó',
    category: 'sua',
    categoryLabel: 'Sữa tươi & Sữa hạt',
    brand: 'Đồng Cỏ',
    price: 11,
    mfgDate: '2026-12-05',
    expDate: '2027-01-20',
    packagingCondition: 'intact',
    storageType: 'cool_dry',
    shape: 'brick_carton',
    palette: {
      primary: '#fbf4e9',
      secondary: '#a47148',
      accent: '#588157',
      text: '#462a14',
      art: 'walnut_milk',
      stripe: 'wave'
    },
    shelfId: 'shelf_milk_yogurt',
    tier: 2,
    slotX: -0.88
  },

  // === NHÓM 2: SỮA CHUA & PHÔ MAI (Shelf: shelf_milk_yogurt tier 0 & 2) ===
  {
    id: 'yogurt_plain',
    name: 'Sữa chua',
    category: 'sua_chua_pho_mai',
    categoryLabel: 'Sữa chua & Phô mai',
    brand: 'Mây Sữa',
    price: 8,
    mfgDate: '2026-12-04',
    expDate: '2026-12-20',
    packagingCondition: 'intact',
    storageType: 'fridge',
    shape: 'yogurt_cup',
    palette: {
      primary: '#ffffff',
      secondary: '#3a86ff',
      accent: '#8ecae6',
      text: '#103766',
      art: 'spoon_swirl',
      stripe: 'ring'
    },
    shelfId: 'shelf_milk_yogurt',
    tier: 0,
    slotX: -1.04
  },
  {
    id: 'yogurt_strawberry',
    name: 'Sữa chua dâu',
    category: 'sua_chua_pho_mai',
    categoryLabel: 'Sữa chua & Phô mai',
    brand: 'Mây Sữa',
    price: 8,
    mfgDate: '2026-12-02',
    expDate: '2026-12-19',
    packagingCondition: 'leaking',
    storageType: 'fridge',
    shape: 'yogurt_cup_tall',
    palette: {
      primary: '#fff0f3',
      secondary: '#ef476f',
      accent: '#ff8fa3',
      text: '#750c2b',
      art: 'strawberry',
      stripe: 'dots'
    },
    shelfId: 'shelf_milk_yogurt',
    tier: 0,
    slotX: -0.52
  },
  {
    id: 'yogurt_mango',
    name: 'Sữa chua xoài',
    category: 'sua_chua_pho_mai',
    categoryLabel: 'Sữa chua & Phô mai',
    brand: 'Vườn Nắng',
    price: 8,
    mfgDate: '2026-12-05',
    expDate: '2026-12-22',
    packagingCondition: 'intact',
    storageType: 'fridge',
    shape: 'yogurt_pot_round',
    palette: {
      primary: '#fff7d6',
      secondary: '#ff9f1c',
      accent: '#2ec4b6',
      text: '#6e3d00',
      art: 'mango',
      stripe: 'wave'
    },
    shelfId: 'shelf_milk_yogurt',
    tier: 0,
    slotX: 0.0
  },
  {
    id: 'yogurt_black_rice',
    name: 'Sữa chua nếp cẩm',
    category: 'sua_chua_pho_mai',
    categoryLabel: 'Sữa chua & Phô mai',
    brand: 'Mầm Xanh',
    price: 9,
    mfgDate: '2026-11-10',
    expDate: '2026-12-01',
    packagingCondition: 'intact',
    storageType: 'fridge',
    shape: 'yogurt_jar',
    palette: {
      primary: '#f3e9ff',
      secondary: '#7b2cbf',
      accent: '#c77dff',
      text: '#3c096c',
      art: 'purple_grain',
      stripe: 'band'
    },
    shelfId: 'shelf_milk_yogurt',
    tier: 0,
    slotX: 0.52
  },
  {
    id: 'yogurt_blueberry',
    name: 'Sữa chua việt quất',
    category: 'sua_chua_pho_mai',
    categoryLabel: 'Sữa chua & Phô mai',
    brand: 'Vườn Nắng',
    price: 9,
    mfgDate: '2026-12-06',
    expDate: '2026-12-27',
    packagingCondition: 'intact',
    storageType: 'fridge',
    shape: 'yogurt_cup',
    palette: {
      primary: '#eef2ff',
      secondary: '#4f46e5',
      accent: '#38bdf8',
      text: '#1e1b4b',
      art: 'blueberry',
      stripe: 'dots'
    },
    shelfId: 'shelf_milk_yogurt',
    tier: 0,
    slotX: 1.04
  },
  {
    id: 'cheese_slices',
    name: 'Phô mai lát',
    category: 'sua_chua_pho_mai',
    categoryLabel: 'Sữa chua & Phô mai',
    brand: 'Bếp Vui',
    price: 9,
    mfgDate: '2026-12-01',
    expDate: '2027-01-15',
    packagingCondition: 'intact',
    storageType: 'fridge',
    shape: 'cheese_pack',
    palette: {
      primary: '#fff3b0',
      secondary: '#f77f00',
      accent: '#fcbf49',
      text: '#5c2e00',
      art: 'cheese_wedge',
      stripe: 'chevron'
    },
    shelfId: 'shelf_milk_yogurt',
    tier: 2,
    slotX: 0.0
  },
  {
    id: 'cheese_sticks',
    name: 'Phô mai que',
    category: 'sua_chua_pho_mai',
    categoryLabel: 'Sữa chua & Phô mai',
    brand: 'Bếp Vui',
    price: 10,
    mfgDate: '2026-12-05',
    expDate: '2027-01-22',
    packagingCondition: 'intact',
    storageType: 'fridge',
    shape: 'cookie_box',
    palette: {
      primary: '#fff9db',
      secondary: '#f59f00',
      accent: '#ff6b6b',
      text: '#5c3400',
      art: 'cheese_stick',
      stripe: 'diagonal'
    },
    shelfId: 'shelf_milk_yogurt',
    tier: 2,
    slotX: 0.88
  },

  // === NHÓM 3: ĐỒ UỐNG - KỆ 1 (6 món gốc NHAP) ===
  {
    id: 'drink_coconut',
    name: 'Nước dừa',
    category: 'do_uong',
    categoryLabel: 'Đồ uống giải khát',
    brand: 'Đảo Xanh',
    price: 9,
    mfgDate: '2026-12-01',
    expDate: '2027-02-15',
    packagingCondition: 'intact',
    storageType: 'cool_dry',
    shape: 'bottle_coconut',
    palette: {
      primary: '#ecfdf5',
      secondary: '#10b981',
      accent: '#f59e0b',
      text: '#064e3b',
      art: 'coconut',
      stripe: 'wave'
    },
    shelfId: 'shelf_drinks_1',
    tier: 1,
    slotX: -0.88
  },
  {
    id: 'drink_grape',
    name: 'Nước nho',
    category: 'do_uong',
    categoryLabel: 'Đồ uống giải khát',
    brand: 'Vườn Nắng',
    price: 9,
    mfgDate: '2026-09-10',
    expDate: '2026-11-25',
    packagingCondition: 'intact',
    storageType: 'cool_dry',
    shape: 'bottle_curvy',
    palette: {
      primary: '#f5ebff',
      secondary: '#8338ec',
      accent: '#ffbe0b',
      text: '#3a0ca3',
      art: 'grape',
      stripe: 'dots'
    },
    shelfId: 'shelf_drinks_1',
    tier: 1,
    slotX: 0.0
  },
  {
    id: 'drink_apple',
    name: 'Nước táo',
    category: 'do_uong',
    categoryLabel: 'Đồ uống giải khát',
    brand: 'Mầm Xanh',
    price: 8,
    mfgDate: '2026-11-20',
    expDate: '2027-01-20',
    packagingCondition: 'dented',
    storageType: 'cool_dry',
    shape: 'drink_can',
    palette: {
      primary: '#f1ffe7',
      secondary: '#52b788',
      accent: '#e63946',
      text: '#1b4332',
      art: 'apple',
      stripe: 'diagonal'
    },
    shelfId: 'shelf_drinks_1',
    tier: 1,
    slotX: 0.88
  },
  {
    id: 'drink_juice_mix',
    name: 'Nước ép',
    category: 'do_uong',
    categoryLabel: 'Đồ uống giải khát',
    brand: 'Vườn Nắng',
    price: 10,
    mfgDate: '2026-12-03',
    expDate: '2027-01-10',
    packagingCondition: 'intact',
    storageType: 'fridge',
    shape: 'bottle_wide',
    palette: {
      primary: '#fff3e0',
      secondary: '#ff6d00',
      accent: '#2ec4b6',
      text: '#6d2e00',
      art: 'fruit_mix',
      stripe: 'band'
    },
    shelfId: 'shelf_drinks_1',
    tier: 0,
    slotX: -0.88
  },
  {
    id: 'drink_water',
    name: 'Nước đóng chai',
    category: 'do_uong',
    categoryLabel: 'Đồ uống giải khát',
    brand: 'Suối Mát',
    price: 6,
    mfgDate: '2026-11-15',
    expDate: '2027-06-30',
    packagingCondition: 'intact',
    storageType: 'cool_dry',
    shape: 'bottle_pet',
    palette: {
      primary: '#e0f7ff',
      secondary: '#00b4d8',
      accent: '#0077b6',
      text: '#023e8a',
      art: 'water_drop',
      stripe: 'wave'
    },
    shelfId: 'shelf_drinks_1',
    tier: 0,
    slotX: 0.0
  },
  {
    id: 'drink_orange',
    name: 'Nước cam',
    category: 'do_uong',
    categoryLabel: 'Đồ uống giải khát',
    brand: 'Vườn Nắng',
    price: 9,
    mfgDate: '2026-12-02',
    expDate: '2027-01-18',
    packagingCondition: 'leaking',
    storageType: 'fridge',
    shape: 'bottle_citrus',
    palette: {
      primary: '#fff8e6',
      secondary: '#fb8500',
      accent: '#ffb703',
      text: '#7c3f00',
      art: 'orange',
      stripe: 'ring'
    },
    shelfId: 'shelf_drinks_1',
    tier: 0,
    slotX: 0.88
  },

  // === NHÓM 3B: ĐỒ UỐNG - KỆ 2 ===
  {
    id: 'drink_honey_lemon',
    name: 'Nước chanh mật ong',
    category: 'do_uong',
    categoryLabel: 'Đồ uống giải khát',
    brand: 'Ong Vàng',
    price: 10,
    mfgDate: '2026-12-04',
    expDate: '2027-02-01',
    packagingCondition: 'intact',
    storageType: 'cool_dry',
    shape: 'bottle_hex',
    palette: {
      primary: '#fffde7',
      secondary: '#f4a261',
      accent: '#e9c46a',
      text: '#6d4c00',
      art: 'lemon_honey',
      stripe: 'dots'
    },
    shelfId: 'shelf_drinks_2',
    tier: 1,
    slotX: -0.88
  },
  {
    id: 'drink_watermelon',
    name: 'Nước dưa hấu',
    category: 'do_uong',
    categoryLabel: 'Đồ uống giải khát',
    brand: 'Đảo Xanh',
    price: 9,
    mfgDate: '2026-12-01',
    expDate: '2027-01-05',
    packagingCondition: 'bloated',
    storageType: 'fridge',
    shape: 'bottle_chubby',
    palette: {
      primary: '#eafaf1',
      secondary: '#e63946',
      accent: '#1b8a5a',
      text: '#0f4c35',
      art: 'watermelon',
      stripe: 'watermelon_rind'
    },
    shelfId: 'shelf_drinks_2',
    tier: 1,
    slotX: 0.0
  },
  {
    id: 'drink_peach_tea',
    name: 'Trà đào tươi',
    category: 'do_uong',
    categoryLabel: 'Đồ uống giải khát',
    brand: 'Lá Xinh',
    price: 10,
    mfgDate: '2026-12-06',
    expDate: '2027-02-10',
    packagingCondition: 'intact',
    storageType: 'cool_dry',
    shape: 'bottle_square_tea',
    palette: {
      primary: '#fff1e6',
      secondary: '#f28482',
      accent: '#84a59d',
      text: '#6e2523',
      art: 'peach',
      stripe: 'diagonal'
    },
    shelfId: 'shelf_drinks_2',
    tier: 1,
    slotX: 0.88
  },
  {
    id: 'drink_pink_guava',
    name: 'Nước ổi hồng',
    category: 'do_uong',
    categoryLabel: 'Đồ uống giải khát',
    brand: 'Vườn Nắng',
    price: 9,
    mfgDate: '2026-09-20',
    expDate: '2026-11-30',
    packagingCondition: 'intact',
    storageType: 'cool_dry',
    shape: 'bottle_fluted',
    palette: {
      primary: '#ffe8f0',
      secondary: '#ff5d8f',
      accent: '#52b788',
      text: '#6f1035',
      art: 'guava',
      stripe: 'band'
    },
    shelfId: 'shelf_drinks_2',
    tier: 0,
    slotX: -0.88
  },
  {
    id: 'drink_passion',
    name: 'Nước chanh dây',
    category: 'do_uong',
    categoryLabel: 'Đồ uống giải khát',
    brand: 'Mầm Xanh',
    price: 9,
    mfgDate: '2026-12-03',
    expDate: '2027-01-25',
    packagingCondition: 'intact',
    storageType: 'cool_dry',
    shape: 'bottle_pear',
    palette: {
      primary: '#fff9db',
      secondary: '#9b5de5',
      accent: '#f15bb5',
      text: '#4a177a',
      art: 'passion',
      stripe: 'wave'
    },
    shelfId: 'shelf_drinks_2',
    tier: 0,
    slotX: 0.0
  },
  {
    id: 'drink_wintermelon',
    name: 'Trà bí đao',
    category: 'do_uong',
    categoryLabel: 'Đồ uống giải khát',
    brand: 'Lá Xinh',
    price: 8,
    mfgDate: '2026-12-04',
    expDate: '2027-02-28',
    packagingCondition: 'intact',
    storageType: 'cool_dry',
    shape: 'drink_can',
    palette: {
      primary: '#f0fdf4',
      secondary: '#2d936c',
      accent: '#e9c46a',
      text: '#144532',
      art: 'wintermelon',
      stripe: 'band'
    },
    shelfId: 'shelf_drinks_2',
    tier: 0,
    slotX: 0.88
  },

  // === NHÓM 4: ĐỒ ĂN NHẸ & BÁNH (Shelf: shelf_snacks) ===
  {
    id: 'snack_bread',
    name: 'Bánh mì nguyên cám',
    category: 'do_an_nhe',
    categoryLabel: 'Bánh & Đồ ăn nhẹ',
    brand: 'Bếp Vui',
    price: 10,
    mfgDate: '2026-11-28',
    expDate: '2026-12-05',
    packagingCondition: 'moldy',
    storageType: 'cool_dry',
    shape: 'bread_loaf',
    palette: {
      primary: '#fff4e0',
      secondary: '#d4a373',
      accent: '#bc6c25',
      text: '#4a2b0f',
      art: 'wheat_bread',
      stripe: 'band'
    },
    shelfId: 'shelf_snacks',
    tier: 1,
    slotX: -0.88
  },
  {
    id: 'snack_oat_cookie',
    name: 'Bánh quy yến mạch',
    category: 'do_an_nhe',
    categoryLabel: 'Bánh & Đồ ăn nhẹ',
    brand: 'Bếp Vui',
    price: 9,
    mfgDate: '2026-12-02',
    expDate: '2027-03-01',
    packagingCondition: 'intact',
    storageType: 'cool_dry',
    shape: 'cookie_box',
    palette: {
      primary: '#fff8eb',
      secondary: '#e09f3e',
      accent: '#335c67',
      text: '#4c2c00',
      art: 'cookie',
      stripe: 'dots'
    },
    shelfId: 'shelf_snacks',
    tier: 1,
    slotX: 0.0
  },
  {
    id: 'snack_granola_bar',
    name: 'Thanh ngũ cốc',
    category: 'do_an_nhe',
    categoryLabel: 'Bánh & Đồ ăn nhẹ',
    brand: 'Đồng Cỏ',
    price: 8,
    mfgDate: '2026-12-01',
    expDate: '2027-02-20',
    packagingCondition: 'torn',
    storageType: 'cool_dry',
    shape: 'pillow_bar',
    palette: {
      primary: '#f4f9e9',
      secondary: '#588157',
      accent: '#f4a261',
      text: '#233b22',
      art: 'granola',
      stripe: 'chevron'
    },
    shelfId: 'shelf_snacks',
    tier: 1,
    slotX: 0.88
  },
  {
    id: 'snack_apple',
    name: 'Táo tươi cắt lát',
    category: 'do_an_nhe',
    categoryLabel: 'Bánh & Đồ ăn nhẹ',
    brand: 'Vườn Nắng',
    price: 10,
    mfgDate: '2026-12-09',
    expDate: '2026-12-16',
    packagingCondition: 'intact',
    storageType: 'fridge',
    shape: 'apple_tub',
    palette: {
      primary: '#f1faee',
      secondary: '#e63946',
      accent: '#2a9d8f',
      text: '#6d111a',
      art: 'apple_slice',
      stripe: 'wave'
    },
    shelfId: 'shelf_snacks',
    tier: 0,
    slotX: -0.68
  },
  {
    id: 'snack_nuts',
    name: 'Hạt dinh dưỡng',
    category: 'do_an_nhe',
    categoryLabel: 'Bánh & Đồ ăn nhẹ',
    brand: 'Mầm Xanh',
    price: 11,
    mfgDate: '2026-11-30',
    expDate: '2027-04-10',
    packagingCondition: 'torn',
    storageType: 'cool_dry',
    shape: 'zip_pouch',
    palette: {
      primary: '#f5efe6',
      secondary: '#6b705c',
      accent: '#ddbea9',
      text: '#2f3224',
      art: 'nuts',
      stripe: 'diagonal'
    },
    shelfId: 'shelf_snacks',
    tier: 0,
    slotX: 0.68
  },
  {
    id: 'snack_sponge_cake',
    name: 'Bánh bông lan',
    category: 'do_an_nhe',
    categoryLabel: 'Bánh & Đồ ăn nhẹ',
    brand: 'Bếp Vui',
    price: 8,
    mfgDate: '2026-12-07',
    expDate: '2026-12-28',
    packagingCondition: 'intact',
    storageType: 'cool_dry',
    shape: 'bread_loaf',
    palette: {
      primary: '#fff9e6',
      secondary: '#f4a261',
      accent: '#e76f51',
      text: '#6b3200',
      art: 'sponge_cake',
      stripe: 'dots'
    },
    shelfId: 'shelf_snacks',
    tier: 2,
    slotX: -0.68
  },
  {
    id: 'snack_rice_cracker',
    name: 'Bánh gạo lứt',
    category: 'do_an_nhe',
    categoryLabel: 'Bánh & Đồ ăn nhẹ',
    brand: 'Đồng Cỏ',
    price: 7,
    mfgDate: '2026-12-03',
    expDate: '2027-03-15',
    packagingCondition: 'intact',
    storageType: 'cool_dry',
    shape: 'zip_pouch',
    palette: {
      primary: '#fef6e4',
      secondary: '#bc6c25',
      accent: '#606c38',
      text: '#3f2205',
      art: 'rice_cracker',
      stripe: 'band'
    },
    shelfId: 'shelf_snacks',
    tier: 2,
    slotX: 0.68
  }
];

export const PRODUCT_MAP = Object.fromEntries(PRODUCTS.map((p) => [p.id, p]));

export const SKU_ICONS = {
  milk_fresh_a: '🥛',
  milk_fresh_b: '🐮',
  milk_fresh_c: '🥛',
  milk_strawberry: '🍓',
  milk_box: '🌿',
  milk_walnut: '🌰',
  yogurt_plain: '🥣',
  yogurt_strawberry: '🍓',
  yogurt_mango: '🥭',
  yogurt_black_rice: '🫐',
  yogurt_blueberry: '🫐',
  cheese_slices: '🧀',
  cheese_sticks: '🧀',
  drink_coconut: '🥥',
  drink_grape: '🍇',
  drink_apple: '🍏',
  drink_juice_mix: '🍹',
  drink_water: '💧',
  drink_orange: '🍊',
  drink_honey_lemon: '🍋',
  drink_watermelon: '🍉',
  drink_peach_tea: '🍑',
  drink_pink_guava: '🍈',
  drink_passion: '🥭',
  drink_wintermelon: '🥤',
  snack_bread: '🍞',
  snack_oat_cookie: '🍪',
  snack_granola_bar: '🌾',
  snack_apple: '🍎',
  snack_nuts: '🥜',
  snack_sponge_cake: '🍰',
  snack_rice_cracker: '🍘'
};

export function getProductIcon(skuOrId) {
  const id = typeof skuOrId === 'string' ? skuOrId : skuOrId?.skuId || skuOrId?.id;
  return SKU_ICONS[id] || '🍽️';
}

export const WIDE_SHAPES = new Set(['cheese_pack', 'bread_loaf', 'cookie_box', 'pillow_bar', 'zip_pouch']);

export function getClusterCountForSku(sku) {
  return sku && WIDE_SHAPES.has(sku.shape) ? 3 : 4;
}

export function getUnitPrefixForShape(shape) {
  if (!shape) return 'Hộp';
  if (shape.startsWith('yogurt_')) return 'Hũ';
  if (shape.startsWith('bottle_')) return 'Chai';
  if (shape === 'drink_can') return 'Lon';
  if (shape === 'cheese_pack' || shape === 'pillow_bar' || shape === 'zip_pouch' || shape === 'bread_loaf') {
    return 'Gói';
  }
  return 'Hộp';
}

function addDaysISO(isoDate, deltaDays) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

// Per-SKU batch layout so every SKU has 3-4 distinct units, NEVER all defective, and diverse defects across groups.
const SKU_INSTANCE_BATCHES = {
  milk_fresh_a: [
    { mfgOffset: 0, expOffset: 0, cond: 'intact' },
    { mfgDate: '2026-11-22', expDate: '2026-12-07', cond: 'intact' }, // expired
    { mfgOffset: 2, expOffset: -3, cond: 'dented' },
    { mfgOffset: 3, expOffset: 3, cond: 'intact' }
  ],
  milk_fresh_b: [
    { mfgOffset: 0, expOffset: 0, cond: 'bloated' }, // Mission 0 unsafe pair
    { mfgOffset: 1, expOffset: 2, cond: 'intact' },
    { mfgOffset: 2, expOffset: 4, cond: 'intact' },
    { mfgOffset: 3, expOffset: 6, cond: 'intact' }
  ],
  milk_fresh_c: [
    { mfgOffset: 0, expOffset: 0, cond: 'intact' }, // base is expired
    { mfgDate: '2026-12-04', expDate: '2026-12-21', cond: 'intact' },
    { mfgDate: '2026-12-05', expDate: '2026-12-23', cond: 'intact' },
    { mfgDate: '2026-12-07', expDate: '2026-12-26', cond: 'intact' }
  ],
  milk_box: [
    { mfgOffset: -1, expOffset: -2, cond: 'intact' },
    { mfgOffset: 0, expOffset: 0, cond: 'dented' },
    { mfgOffset: 1, expOffset: 2, cond: 'intact' },
    { mfgOffset: 2, expOffset: 4, cond: 'intact' }
  ],
  yogurt_strawberry: [
    { mfgOffset: -1, expOffset: -1, cond: 'intact' },
    { mfgOffset: 1, expOffset: 2, cond: 'intact' },
    { mfgOffset: 0, expOffset: 0, cond: 'leaking' },
    { mfgOffset: 2, expOffset: 5, cond: 'intact' }
  ],
  yogurt_black_rice: [
    { mfgDate: '2026-12-03', expDate: '2026-12-20', cond: 'intact' },
    { mfgOffset: 0, expOffset: 0, cond: 'intact' }, // base is expired
    { mfgDate: '2026-12-05', expDate: '2026-12-22', cond: 'intact' },
    { mfgDate: '2026-12-07', expDate: '2026-12-25', cond: 'intact' }
  ],
  cheese_slices: [
    { mfgOffset: 0, expOffset: 0, cond: 'intact' },
    { mfgOffset: 1, expOffset: 3, cond: 'torn' },
    { mfgOffset: 2, expOffset: 6, cond: 'intact' }
  ],
  drink_grape: [
    { mfgOffset: 0, expOffset: 0, cond: 'intact' }, // base is expired
    { mfgDate: '2026-12-02', expDate: '2027-01-12', cond: 'intact' },
    { mfgDate: '2026-12-04', expDate: '2027-01-18', cond: 'leaking' },
    { mfgDate: '2026-12-06', expDate: '2027-01-24', cond: 'intact' }
  ],
  drink_apple: [
    { mfgOffset: -2, expOffset: -4, cond: 'intact' },
    { mfgOffset: 0, expOffset: 0, cond: 'dented' },
    { mfgOffset: 2, expOffset: 3, cond: 'intact' },
    { mfgOffset: 4, expOffset: 7, cond: 'intact' }
  ],
  drink_juice_mix: [
    { mfgOffset: 0, expOffset: 0, cond: 'intact' },
    { mfgOffset: 1, expOffset: 2, cond: 'bloated' },
    { mfgOffset: 2, expOffset: 4, cond: 'intact' },
    { mfgDate: '2026-11-18', expDate: '2026-12-05', cond: 'intact' } // expired
  ],
  drink_orange: [
    { mfgOffset: 0, expOffset: 0, cond: 'leaking' },
    { mfgOffset: 1, expOffset: 2, cond: 'intact' },
    { mfgOffset: 2, expOffset: 5, cond: 'intact' },
    { mfgDate: '2026-11-20', expDate: '2026-12-06', cond: 'intact' } // expired
  ],
  drink_watermelon: [
    { mfgOffset: 0, expOffset: 0, cond: 'bloated' },
    { mfgOffset: 2, expOffset: 3, cond: 'intact' },
    { mfgOffset: 4, expOffset: 6, cond: 'intact' },
    { mfgDate: '2026-11-21', expDate: '2026-12-06', cond: 'intact' } // expired
  ],
  drink_pink_guava: [
    { mfgDate: '2026-12-03', expDate: '2027-01-15', cond: 'intact' },
    { mfgDate: '2026-12-05', expDate: '2027-01-20', cond: 'intact' },
    { mfgOffset: 0, expOffset: 0, cond: 'intact' }, // base is expired
    { mfgDate: '2026-12-07', expDate: '2027-01-26', cond: 'intact' }
  ],
  drink_passion: [
    { mfgOffset: 0, expOffset: 0, cond: 'intact' },
    { mfgOffset: 2, expOffset: 4, cond: 'intact' },
    { mfgOffset: 3, expOffset: 6, cond: 'dented' },
    { mfgOffset: 5, expOffset: 9, cond: 'intact' }
  ],
  drink_wintermelon: [
    { mfgOffset: 0, expOffset: 0, cond: 'intact' },
    { mfgOffset: 2, expOffset: 5, cond: 'dented' },
    { mfgOffset: 4, expOffset: 8, cond: 'intact' },
    { mfgOffset: 6, expOffset: 12, cond: 'intact' }
  ],
  snack_bread: [
    { mfgOffset: 0, expOffset: 0, cond: 'moldy' },
    { mfgOffset: 2, expOffset: 3, cond: 'intact' },
    { mfgOffset: 3, expOffset: 5, cond: 'intact' }
  ],
  snack_oat_cookie: [
    { mfgOffset: 0, expOffset: 0, cond: 'intact' },
    { mfgOffset: 2, expOffset: 4, cond: 'torn' },
    { mfgOffset: 4, expOffset: 8, cond: 'intact' }
  ],
  snack_granola_bar: [
    { mfgOffset: 0, expOffset: 0, cond: 'torn' },
    { mfgOffset: 2, expOffset: 4, cond: 'intact' },
    { mfgOffset: 4, expOffset: 8, cond: 'intact' }
  ],
  snack_nuts: [
    { mfgOffset: -1, expOffset: -3, cond: 'intact' },
    { mfgOffset: 0, expOffset: 0, cond: 'torn' },
    { mfgOffset: 2, expOffset: 5, cond: 'intact' }
  ],
  snack_sponge_cake: [
    { mfgOffset: -2, expOffset: -3, cond: 'moldy' },
    { mfgOffset: 0, expOffset: 0, cond: 'intact' },
    { mfgOffset: 2, expOffset: 4, cond: 'intact' }
  ]
};

export function generateInitialShelfInstances() {
  const map = {};
  for (const sku of PRODUCTS) {
    const count = getClusterCountForSku(sku);
    const prefix = getUnitPrefixForShape(sku.shape);
    const batch = SKU_INSTANCE_BATCHES[sku.id];

    for (let idx = 0; idx < count; idx++) {
      const instanceId = `${sku.id}__${idx + 1}`;
      const spec = batch?.[idx];

      let mfgDate;
      let expDate;
      let packagingCondition;

      if (spec) {
        mfgDate = spec.mfgDate || addDaysISO(sku.mfgDate, spec.mfgOffset || 0);
        expDate = spec.expDate || addDaysISO(sku.expDate, spec.expOffset || 0);
        packagingCondition = spec.cond || sku.packagingCondition;
      } else {
        // Group A (all safe batches with distinct production & expiry dates per unit)
        mfgDate = addDaysISO(sku.mfgDate, idx);
        expDate = addDaysISO(sku.expDate, idx * 2);
        packagingCondition = 'intact';
      }

      // Clamp mfgDate so it stays <= GAME_CURRENT_DATE
      if (mfgDate > GAME_CURRENT_DATE) {
        mfgDate = addDaysISO(GAME_CURRENT_DATE, -(count - idx));
      }

      const isSafe = packagingCondition === 'intact' && expDate >= GAME_CURRENT_DATE;

      map[instanceId] = {
        instanceId,
        skuId: sku.id,
        slotIndex: idx,
        unitLabel: `${prefix} #${idx + 1}`,
        mfgDate,
        expDate,
        packagingCondition,
        isSafe,
        inspected: false,
        status: 'on_shelf' // 'on_shelf' | 'in_cart' | 'purchased' | 'discarded'
      };
    }
  }
  return map;
}

export function getResolvedInstance(instanceOrId, instancesMap = null) {
  const key = typeof instanceOrId === 'string' ? instanceOrId : instanceOrId?.instanceId;
  const inst = instancesMap?.[key] || (typeof instanceOrId === 'object' ? instanceOrId : null);
  if (inst && inst.skuId) {
    const sku = PRODUCT_MAP[inst.skuId];
    if (!sku) return null;
    const merged = {
      ...sku,
      ...inst,
      skuId: sku.id,
      instanceId: inst.instanceId,
      id: inst.instanceId
    };
    merged.isSafe = isProductSafe(merged, GAME_CURRENT_DATE);
    return merged;
  }

  // Fallback for direct SKU ID lookup if needed
  const sku = PRODUCT_MAP[key];
  if (!sku) return null;
  return {
    ...sku,
    skuId: sku.id,
    instanceId: sku.id,
    unitLabel: `${getUnitPrefixForShape(sku.shape)} #1`,
    isSafe: isProductSafe(sku, GAME_CURRENT_DATE),
    status: 'on_shelf'
  };
}

export function getProductById(id) {
  if (PRODUCT_MAP[id]) return PRODUCT_MAP[id];
  if (typeof id === 'string' && id.includes('__')) {
    const skuId = id.split('__')[0];
    return PRODUCT_MAP[skuId] || null;
  }
  return null;
}

export function isProductExpired(product, currentDate = GAME_CURRENT_DATE) {
  return product.expDate < currentDate;
}

export function isPackagingDamaged(product) {
  return product.packagingCondition !== 'intact';
}

export function isProductSafe(product, currentDate = GAME_CURRENT_DATE) {
  return !isPackagingDamaged(product) && !isProductExpired(product, currentDate);
}

export function formatDateVN(isoDate) {
  const [y, m, d] = isoDate.split('-');
  return `${d}/${m}/${y}`;
}

export function getConditionLabel(cond) {
  const labels = {
    intact: 'Nguyên vẹn, kín đẹp',
    torn: 'Bao bì bị rách',
    dented: 'Bao bì bị móp méo',
    bloated: 'Bao bì bị phồng căng',
    leaking: 'Bao bì bị rò rỉ',
    moldy: 'Thực phẩm bị mốc'
  };
  return labels[cond] || cond;
}

export function getStorageLabel(storageType) {
  return storageType === 'fridge'
    ? 'Bảo quản lạnh trong tủ mát (2–6°C)'
    : 'Bảo quản nơi khô ráo, thoáng mát, tránh nắng';
}

export const SMART_CART_CATEGORIES = [
  { key: 'sua', label: 'Nhóm Sữa' },
  { key: 'sua_chua_pho_mai', label: 'Nhóm Sữa chua & Phô mai' },
  { key: 'do_uong', label: 'Nhóm Đồ uống' },
  { key: 'do_an_nhe', label: 'Nhóm Bánh & Đồ ăn nhẹ' }
];

export const SMART_CART_DEFAULT_TARGETS = [
  'milk_fresh_a',     // Nhóm sữa (10 FC)
  'yogurt_mango',     // Nhóm sữa chua & phô mai (8 FC)
  'drink_coconut',    // Nhóm đồ uống (9 FC)
  'snack_apple'       // Nhóm bánh & đồ ăn nhẹ (10 FC)
];

export function getSmartCartRiddleClue(productId) {
  return SMART_CART_CLUES[productId] || 'Hãy dùng Nutri Scanner 360° tìm món an toàn còn nguyên vẹn và còn hạn nhé!';
}

export const SMART_CART_CLUES = {
  milk_fresh_a: 'Hộp có mái nhọn màu xanh trời dịu, vẽ chú bò sữa đáng yêu, bảo quản tủ mát (10 Food Coins).',
  milk_strawberry: 'Hộp nhỏ màu hồng có ống hút gắn bên hông và hình quả dâu đỏ tươi (11 Food Coins).',
  milk_walnut: 'Hộp vuông màu nâu ấm vẽ hạt bổ dưỡng, bảo quản nơi khô ráo không cần tủ lạnh (11 Food Coins).',
  yogurt_plain: 'Hũ tròn màu trắng xanh dương nhạt vẽ chiếc cốc cười tươi, bảo quản tủ mát (8 Food Coins).',
  yogurt_mango: 'Hũ lùn tròn màu vàng ươm vẽ trái cây nhiệt đới chín ngọt, giữ lạnh (8 Food Coins).',
  yogurt_blueberry: 'Hũ nhỏ màu tím nhạt vẽ chùm quả mọng màu tím xanh, giữ lạnh (9 Food Coins).',
  cheese_slices: 'Gói dẹt hình vuông màu vàng cam có các lát vàng xếp hé bên mép phải (9 Food Coins).',
  cheese_sticks: 'Hộp đứng hình chữ nhật màu vàng rực vẽ những thanh vàng giòn vui mắt (10 Food Coins).',
  drink_coconut: 'Chai dáng tròn lùn màu trắng vẽ quả dừa xanh mát, nắp xanh lá (9 Food Coins).',
  drink_juice_mix: 'Chai thân rộng màu hồng đào vẽ nhiều loại trái cây rực rỡ, bảo quản tủ mát (10 Food Coins).',
  drink_water: 'Chai trong suốt màu xanh nước biển dịu vẽ giọt nước tinh khiết, giá rẻ nhất chỉ 6 Food Coins.',
  drink_honey_lemon: 'Chai lục giác góc cạnh màu vàng mật ong vẽ quả chanh và tổ ong (10 Food Coins).',
  drink_peach_tea: 'Chai thân vuông 4 mặt màu cam đào có hình lá xanh và quả đào hồng (10 Food Coins).',
  drink_passion: 'Chai dáng quả lê màu vàng tím vẽ loại quả vỏ tím ruột vàng (9 Food Coins).',
  drink_wintermelon: 'Lon nhôm nguyên vẹn màu xanh mát có khoen bật phía trên, bảo quản khô ráo (8 Food Coins).',
  snack_oat_cookie: 'Hộp đứng màu vàng nâu ấm vẽ những chiếc bánh tròn cười vui vẻ (9 Food Coins).',
  snack_apple: 'Hộp tròn nắp vòm trong suốt nhìn thấy các lát trái cây đỏ vàng bên trong, giữ tủ mát (10 Food Coins).',
  snack_sponge_cake: 'Gói bánh mềm màu vàng kem có phần đỉnh nâu nhạt, bảo quản nơi khô ráo (8 Food Coins).',
  snack_rice_cracker: 'Túi zip đứng có khóa kéo trên đầu vẽ bánh giòn màu nâu hồng, giá chỉ 7 Food Coins.'
};

export function skuHasSafeShelfInstance(skuId, instancesMap) {
  if (!instancesMap) {
    // Fallback before instance map exists: every SKU has safe batches generated
    return Boolean(PRODUCT_MAP[skuId] && SHELVES_META[PRODUCT_MAP[skuId].shelfId]);
  }
  return Object.values(instancesMap).some(
    (inst) =>
      inst &&
      inst.skuId === skuId &&
      inst.status === 'on_shelf' &&
      inst.packagingCondition === 'intact' &&
      inst.expDate >= GAME_CURRENT_DATE
  );
}

export function generateRandomSmartCartTargets(maxBudget = STARTING_COINS, instancesMap = null) {
  const byCategory = SMART_CART_CATEGORIES.map((cat) =>
    PRODUCTS.filter(
      (p) =>
        p.category === cat.key &&
        SHELVES_META[p.shelfId] &&
        skuHasSafeShelfInstance(p.id, instancesMap)
    )
  );

  // Try up to 60 random picks to find 4 unique SKUs across 4 categories with safe units & within budget
  for (let attempt = 0; attempt < 60; attempt++) {
    const picks = byCategory.map((pool) => pool[Math.floor(Math.random() * pool.length)]);
    if (picks.some((p) => !p)) continue;
    const unique = new Set(picks.map((p) => p.id));
    if (unique.size !== 4) continue;
    const total = picks.reduce((sum, p) => sum + p.price, 0);
    if (total <= maxBudget) {
      return picks.map((p) => p.id);
    }
  }
  return [...SMART_CART_DEFAULT_TARGETS];
}
