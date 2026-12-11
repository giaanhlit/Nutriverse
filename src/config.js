export const GAME_CURRENT_DATE = '2026-12-10';
export const STARTING_COINS = 50;

export const LEVELS = [
  { level: 1, minExp: 0, title: 'Tân binh An toàn' },
  { level: 2, minExp: 30, title: 'Bạn nhỏ Tinh mắt' },
  { level: 3, minExp: 80, title: 'Thám tử Thực phẩm' },
  { level: 4, minExp: 140, title: 'Chuyên gia Dinh dưỡng' },
  { level: 5, minExp: 200, title: 'Hiệp sĩ NutriVerse' }
];

export const BADGES = {
  POWER_OF_INSPECTION: {
    id: 'POWER_OF_INSPECTION',
    name: 'THE POWER OF INSPECTION',
    icon: '🔍',
    color: '#22b573'
  },
  EXPIRY_EXPERT: {
    id: 'EXPIRY_EXPERT',
    name: 'CHUYÊN GIA HẠN DÙNG',
    icon: '📅',
    color: '#3ba3ff'
  },
  STORAGE_MASTER: {
    id: 'STORAGE_MASTER',
    name: 'BẬC THẦY BẢO QUẢN',
    icon: '❄️',
    color: '#ff9f1c'
  }
};

export const MISSION_ORDER = [
  'two_milks',
  'packaging_detective',
  'expiry_expert',
  'storage_master',
  'smart_cart',
  'claim_seal',
  'completed'
];

export const MISSION_CONFIG = {
  two_milks: {
    id: 'two_milks',
    title: 'Kiểm tra hai hộp sữa',
    shortDesc: 'Đến vòng sáng ở kệ sữa, xoay kiểm tra cả 2 hộp sữa rồi thêm hộp an toàn.',
    badgeLabel: '🎯 NHIỆM VỤ ĐẦU TIÊN',
    art: '🥛🔍',
    modalBody: 'Tại kệ sữa đầu tiên có 2 hộp sữa được đánh dấu sáng. Hãy xoay kiểm tra 360° cả 2 hộp sữa, tránh hộp không an toàn và chỉ thêm hộp an toàn vào giỏ!',
    rewardExp: 10,
    penaltyExp: 10,
    targetCount: 2
  },
  packaging_detective: {
    id: 'packaging_detective',
    title: 'THÁM TỬ BAO BÌ',
    shortDesc: 'Kiểm tra sản phẩm trên kệ và trả lời đúng 3 câu hỏi về tình trạng bao bì.',
    badgeLabel: '🔍 NHIỆM VỤ THÁM TỬ 1',
    art: '📦✨',
    modalBody: 'Hãy quan sát bao bì sản phẩm thật kỹ: nguyên vẹn, bị rách, móp, phồng, rò rỉ hay mốc. Mở sản phẩm bất kỳ trên kệ và trả lời đúng 3 câu hỏi!',
    rewardExp: 40,
    targetCount: 3,
    badgeId: 'POWER_OF_INSPECTION'
  },
  expiry_expert: {
    id: 'expiry_expert',
    title: 'CHUYÊN GIA HẠN SỬ DỤNG',
    shortDesc: 'So sánh HSD với ngày 10/12/2026 và trả lời đúng 3 câu hỏi hạn sử dụng.',
    badgeLabel: '📅 NHIỆM VỤ THÁM TỬ 2',
    art: '🗓️✅',
    modalBody: 'Hôm nay là 10/12/2026. Hãy xoay sản phẩm để tìm NSX (ngày sản xuất) và HSD (hạn sử dụng), rồi trả lời đúng 3 câu hỏi!',
    rewardExp: 50,
    targetCount: 3,
    badgeId: 'EXPIRY_EXPERT'
  },
  storage_master: {
    id: 'storage_master',
    title: 'BẬC THẦY BẢO QUẢN',
    shortDesc: 'Nhìn biểu tượng bảo quản trên bao bì và trả lời đúng 3 câu hỏi.',
    badgeLabel: '❄️ NHIỆM VỤ THÁM TỬ 3',
    art: '🧊☀️',
    modalBody: 'Mỗi thực phẩm có cách giữ tươi khác nhau. Hãy xoay xem biểu tượng bảo quản trên bao bì và trả lời đúng 3 câu hỏi nhé!',
    rewardExp: 50,
    targetCount: 3,
    badgeId: 'STORAGE_MASTER'
  },
  smart_cart: {
    id: 'smart_cart',
    title: 'GIỎ HÀNG THÔNG MINH',
    shortDesc: 'Tìm và mua đúng 4 món trong danh sách, tự kiểm tra từng hộp để chọn hộp an toàn.',
    badgeLabel: '🛒 NHIỆM VỤ CUỐI CÙNG',
    art: '🛒🌟',
    modalBody: 'Danh sách mua sắm của con đã sẵn sàng! Trên mỗi kệ có nhiều hộp cùng loại nhưng NSX, HSD và tình trạng bao bì có thể khác nhau. Hãy dùng Nutri Scanner 360° kiểm tra kỹ từng hộp, chọn đúng hộp AN TOÀN cho cả 4 món rồi thanh toán với Cô Thu Ngân nhé!',
    rewardExp: 60,
    targetCount: 4
  },
  claim_seal: {
    id: 'claim_seal',
    title: 'NHẬN DẤU ẤN NUTRI',
    shortDesc: 'Đi theo chấm sáng tới Bục Dấu ấn NUTRI ở cuối sảnh để nhận thưởng!',
    badgeLabel: '🏅 BƯỚC CUỐI',
    art: '🏅✨',
    modalBody: 'Con đã hoàn thành Giỏ hàng thông minh! Hãy tiến tới Bục Dấu ấn NUTRI đang phát sáng và nhấn E để nhận vinh danh!',
    rewardExp: 0,
    targetCount: 1
  },
  completed: {
    id: 'completed',
    title: 'ĐÃ HOÀN THÀNH NUTRI SCHOOL',
    shortDesc: 'Tuyệt vời! Con đã đạt Dấu ấn NUTRI SCHOOL.',
    badgeLabel: '🏆 HOÀN THÀNH',
    art: '🏆🎉',
    modalBody: 'Con có thể tiếp tục khám phá nhà ăn hoặc quay về Menu chính.',
    rewardExp: 0,
    targetCount: 1
  }
};
