import { GAME_CURRENT_DATE, MISSION_CONFIG } from '../config.js';
import {
  formatDateVN,
  getConditionLabel,
  getResolvedInstance,
  getStorageLabel,
  isProductExpired
} from '../data/products.js';
import { awardBadge, awardExp, recordIndependentBestSummary } from './progression.js';
import { store } from './state.js';
import { saveSchoolRun } from './storage.js';

export const INTRO_DIALOGUES = [
  {
    speaker: 'Bibi',
    avatar: '🌱',
    text: 'Chào bạn nhỏ! Tớ là Bibi. Chào mừng bạn đến với Nhà ăn Nutri School!'
  },
  {
    speaker: 'Giáo sư Nutri',
    avatar: '👨‍🔬',
    text: 'Chào con! Hôm nay chúng ta sẽ học cách nhìn bao bì, xem hạn sử dụng và chọn thực phẩm an toàn.'
  },
  {
    speaker: 'Bibi',
    avatar: '✨',
    text: 'Hãy đi theo các chấm sáng trên sàn tới kệ sữa đầu tiên để làm nhiệm vụ nhé!'
  }
];

export function isDetectiveMission(missionId) {
  return (
    missionId === 'packaging_detective' ||
    missionId === 'expiry_expert' ||
    missionId === 'storage_master'
  );
}

export function canAnswerQuizForProduct(productId) {
  const missionId = store.run.missionId;
  if (!isDetectiveMission(missionId)) return false;
  const answered = store.run.answeredProducts[missionId] || [];
  return !answered.includes(productId);
}

export function hasAnsweredProductInCurrentMission(productId) {
  const missionId = store.run.missionId;
  if (!isDetectiveMission(missionId)) return false;
  const answered = store.run.answeredProducts[missionId] || [];
  return answered.includes(productId);
}

export function recordProductInspection(instanceId) {
  const product = getResolvedInstance(instanceId, store.run.instances);
  if (!product) return;

  store.updateRun((run) => {
    if (run.instances?.[product.instanceId]) {
      run.instances[product.instanceId].inspected = true;
    }

    // Log real 360° inspection in history for this specific Product Instance
    run.history.unshift({
      instanceId: product.instanceId,
      skuId: product.skuId,
      unitLabel: product.unitLabel,
      productId: product.skuId,
      name: product.name,
      brand: product.brand,
      mfgDate: product.mfgDate,
      expDate: product.expDate,
      condition: product.packagingCondition,
      expired: isProductExpired(product, GAME_CURRENT_DATE),
      timestamp: Date.now()
    });
    if (run.history.length > 60) {
      run.history.length = 60;
    }

    if (run.missionId === 'two_milks') {
      const { safeId, unsafeId } = run.mission0Pair;
      const targetId = product.instanceId;
      if ((targetId === safeId || targetId === unsafeId) && !run.mission0Inspected.includes(targetId)) {
        run.mission0Inspected.push(targetId);
      }
    }
  });

  saveSchoolRun();
  store.emit('productInspected', { productId: product.instanceId, instanceId: product.instanceId });
}

export function buildQuestionForProduct(instanceId) {
  const product = getResolvedInstance(instanceId, store.run.instances);
  const missionId = store.run.missionId;
  if (!product || !isDetectiveMission(missionId)) return null;
  const label = `${product.name} (${product.unitLabel})`;

  if (missionId === 'packaging_detective') {
    const cond = product.packagingCondition;
    const allChoices = [
      { key: 'intact', label: 'Bao bì nguyên vẹn, kín đẹp' },
      { key: 'torn', label: 'Bao bì bị rách' },
      { key: 'dented', label: 'Bao bì bị móp méo' },
      { key: 'bloated', label: 'Bao bì bị phồng căng' },
      { key: 'leaking', label: 'Bao bì bị rò rỉ chất lỏng' },
      { key: 'moldy', label: 'Thực phẩm bị mốc' }
    ];
    const correctChoice = allChoices.find((c) => c.key === cond);
    const distractors = allChoices.filter((c) => c.key !== cond).slice(0, 3);
    const options = [correctChoice, ...distractors].sort((a, b) => a.key.localeCompare(b.key));

    return {
      missionId,
      missionTitle: MISSION_CONFIG[missionId].title,
      question: `Quan sát kỹ mô hình 3D của "${label}": tình trạng bao bì là gì?`,
      options: options.map((o) => ({ id: o.key, text: o.label })),
      correctId: cond,
      explainCorrect: `Chính xác! "${label}" có trạng thái: ${getConditionLabel(cond)}.`,
      explainWrong: `Chưa đúng rồi! Hãy nhìn kỹ lại vỏ của "${label}": đây là "${getConditionLabel(cond)}".`
    };
  }

  if (missionId === 'expiry_expert') {
    const expired = isProductExpired(product, GAME_CURRENT_DATE);
    const mfgStr = formatDateVN(product.mfgDate);
    const expStr = formatDateVN(product.expDate);
    const todayStr = formatDateVN(GAME_CURRENT_DATE);

    return {
      missionId,
      missionTitle: MISSION_CONFIG[missionId].title,
      question: `Hôm nay là ${todayStr}. Nhìn nhãn NSX (${mfgStr}) và HSD (${expStr}) của "${label}", hạn sử dụng hiện tại thế nào?`,
      options: [
        { id: 'valid', text: 'Còn hạn sử dụng (sau ngày hôm nay)' },
        { id: 'expired', text: 'Đã hết hạn sử dụng (trước ngày hôm nay)' },
        { id: 'future_mfg', text: 'Chưa tới ngày sản xuất' }
      ],
      correctId: expired ? 'expired' : 'valid',
      explainCorrect: expired
        ? `Tuyệt vời! HSD ${expStr} đã qua so với ${todayStr}, nên hộp này đã hết hạn.`
        : `Giỏi quá! HSD ${expStr} vẫn còn sau ${todayStr}, nên hộp này còn hạn dùng.`,
      explainWrong: expired
        ? `Ôi nhầm rồi! HSD ${expStr} đứng trước ngày hôm nay (${todayStr}), nên món này đã hết hạn sử dụng.`
        : `Chú ý nhé! HSD ${expStr} vẫn đứng sau ngày hôm nay (${todayStr}), nên món này vẫn còn hạn dùng.`
    };
  }

  if (missionId === 'storage_master') {
    const st = product.storageType;
    return {
      missionId,
      missionTitle: MISSION_CONFIG[missionId].title,
      question: `Nhìn biểu tượng bảo quản trên bao bì "${label}", con nên bảo quản món này thế nào?`,
      options: [
        { id: 'fridge', text: 'Bảo quản lạnh trong tủ mát (2–6°C)' },
        { id: 'cool_dry', text: 'Để nơi khô ráo, thoáng mát, tránh nắng' },
        { id: 'hot_sun', text: 'Phơi trực tiếp ngoài nắng gắt' }
      ],
      correctId: st,
      explainCorrect: `Xuất sắc! "${label}" cần: ${getStorageLabel(st)}.`,
      explainWrong: `Chưa đúng rồi! Biểu tượng trên bao bì chỉ dẫn: ${getStorageLabel(st)}.`
    };
  }

  return null;
}

function buildQuizEducationalFeedback(missionId, product, isCorrect, attemptCount = 1) {
  const label = `${product.name} (${product.unitLabel})`;
  const attempt = Math.max(1, Number(attemptCount) || 1);

  if (missionId === 'packaging_detective') {
    const cond = product.packagingCondition;
    if (isCorrect) {
      const okDetails = {
        intact: `Hộp ${label} phẳng phiu, kín đẹp, không có vết rách, móp, phồng hay rò rỉ.`,
        torn: `Đúng rồi! Con đã phát hiện vết rách trên bao bì của ${label}.`,
        dented: `Chính xác! Con đã nhận ra bao bì của ${label} bị móp méo.`,
        bloated: `Tinh mắt quá! Vỏ của ${label} đang bị phồng căng bất thường.`,
        leaking: `Tuyệt vời! Con đã phát hiện dấu hiệu rò rỉ chất lỏng ở ${label}.`,
        moldy: `Rất tinh! Con đã nhận ra các đốm mốc hỏng trên ${label}.`
      };
      return {
        kind: 'success',
        icon: '🌟',
        title: 'Tuyệt vời! Con quan sát rất tinh mắt!',
        explanation: okDetails[cond] || `Con đã nhận diện đúng tình trạng bao bì của ${label}.`,
        tip: 'Nhớ luôn xoay kiểm tra cả 4 mặt bao bì trước khi chọn mua thực phẩm nhé!'
      };
    }

    const wrongByCondition = {
      torn: {
        explanation: 'Bao bì bị rách sẽ khiến bụi bẩn và vi khuẩn dễ dàng xâm nhập vào thực phẩm.',
        tips: [
          'Con hãy kéo xoay mô hình 360° để tìm vết rách hở trên thân hộp hoặc túi nhé!',
          'Gợi ý thêm: Nhìn kỹ các mặt bên và góc cạnh — có một vết rách làm hở vỏ bao bì đấy!'
        ]
      },
      dented: {
        explanation: 'Bao bì bị móp méo mạnh có thể làm rạn lớp bảo vệ bên trong và ảnh hưởng chất lượng món ăn.',
        tips: [
          'Con hãy xoay chậm mô hình quanh các góc cạnh để xem vỏ hộp có bị lõm vào trong không nhé!',
          'Gợi ý thêm: Nghiêng nhẹ góc nhìn quanh thân vỏ — con sẽ thấy phần thân bị móp biến dạng!'
        ]
      },
      bloated: {
        explanation: 'Bao bì bị phồng căng là dấu hiệu thực phẩm bên trong có thể đã biến chất và sinh khí.',
        tips: [
          'Con hãy quan sát dáng hộp từ các góc nghiêng xem nắp hoặc thân có phình căng lên không nhé!',
          'Gợi ý thêm: Hãy nhìn cạnh bên hộp — vỏ đang căng phồng lên thay vì phẳng đều đấy!'
        ]
      },
      leaking: {
        explanation: 'Bao bì bị rò rỉ làm chất lỏng chảy ra ngoài và mở đường cho vi khuẩn đi vào bên trong.',
        tips: [
          'Con hãy xoay kiểm tra quanh nắp, đáy và các đường dán xem có vệt chất lỏng rỉ ra không nhé!',
          'Gợi ý thêm: Chú ý gần mép dán hoặc phần thân — có giọt/vệt rò rỉ bám ở bên ngoài đấy!'
        ]
      },
      moldy: {
        explanation: 'Thực phẩm có đốm mốc là đã bị hỏng; ăn vào rất dễ gây đau bụng.',
        tips: [
          'Con hãy xoay hết 360° quanh sản phẩm để kiểm tra xem trên bề mặt có các đốm mốc lạ màu xanh xám không nhé!',
          'Gợi ý thêm: Nhìn kỹ bề mặt thực phẩm và vỏ — có các mảng đốm mốc xuất hiện rõ rệt đấy!'
        ]
      },
      intact: {
        explanation: 'Nếu bề mặt hộp phẳng phiu, các mép kín khít và không có vết bẩn hay biến dạng thì bao bì vẫn nguyên vẹn.',
        tips: [
          'Con hãy xoay hết 4 mặt hộp một lần nữa để chắc chắn có vết rách, móp, phồng hay rò rỉ nào không nhé!',
          'Gợi ý thêm: Quan sát kỹ xung quanh hộp này — bề mặt rất sạch đẹp, cân đối và không hề bị hư hỏng!'
        ]
      }
    };

    const entry = wrongByCondition[cond] || wrongByCondition.intact;
    const tipIndex = Math.min(attempt - 1, entry.tips.length - 1);
    return {
      kind: 'error',
      icon: '🔍',
      title: 'Chưa chính xác rồi — con kiểm tra lại vỏ hộp nhé!',
      explanation: entry.explanation,
      tip: entry.tips[tipIndex]
    };
  }

  if (missionId === 'expiry_expert') {
    const expired = isProductExpired(product, GAME_CURRENT_DATE);
    const expStr = formatDateVN(product.expDate);
    const todayStr = formatDateVN(GAME_CURRENT_DATE);

    if (isCorrect) {
      return {
        kind: 'success',
        icon: '📅',
        title: 'Chuẩn xác! Con đọc hạn sử dụng rất giỏi!',
        explanation: expired
          ? `HSD ${expStr} đứng trước ngày hôm nay (${todayStr}), nên ${label} đã hết hạn và không nên dùng.`
          : `HSD ${expStr} vẫn đứng sau ngày hôm nay (${todayStr}), nên ${label} vẫn còn hạn sử dụng.`,
        tip: 'Luôn đối chiếu HSD với ngày hiện tại trước khi bỏ món ăn vào giỏ nhé!'
      };
    }

    const tips = [
      `Con hãy xoay sản phẩm ra mặt có khung NSX/HSD để đọc kỹ Hạn sử dụng và so với ngày hôm nay (${todayStr}) nhé!`,
      `Gợi ý thêm: Hộp ${label} ghi HSD là ${expStr}. Nếu ngày ${expStr} trước ${todayStr} thì đã hết hạn, còn sau ${todayStr} là còn hạn dùng!`
    ];
    return {
      kind: 'error',
      icon: '📅',
      title: 'Chưa đúng rồi — mình xem lại Hạn sử dụng nhé!',
      explanation: `Hôm nay là ${todayStr}. Thực phẩm có HSD trước ngày hôm nay đã hết hạn và không còn an toàn để sử dụng.`,
      tip: tips[Math.min(attempt - 1, tips.length - 1)]
    };
  }

  if (missionId === 'storage_master') {
    const st = product.storageType;
    if (isCorrect) {
      return {
        kind: 'success',
        icon: st === 'fridge' ? '❄️' : '☀️',
        title: 'Chính xác! Con là Bậc thầy bảo quản rồi!',
        explanation: `"${label}" cần được bảo quản đúng cách: ${getStorageLabel(st)}.`,
        tip: 'Đặt thực phẩm đúng nhiệt độ sẽ giúp giữ trọn dinh dưỡng và vị ngon đấy!'
      };
    }

    const tips = [
      'Con hãy xoay sản phẩm nhìn mặt sau để tìm biểu tượng tủ lạnh ❄️ hay nơi khô ráo thoáng mát ☀️ nhé!',
      st === 'fridge'
        ? 'Gợi ý thêm: Các thực phẩm tươi như sữa tươi, sữa chua hoặc phô mai thường cần giữ lạnh ở ngăn mát tủ lạnh (2–6°C)!'
        : 'Gợi ý thêm: Loại đồ uống đóng kín hoặc đồ ăn khô này bảo quản ở nơi khô ráo, thoáng mát, tránh ánh nắng trực tiếp!'
    ];
    return {
      kind: 'error',
      icon: '🌡️',
      title: 'Con thử suy nghĩ lại nhé!',
      explanation: 'Mỗi loại thực phẩm cần được bảo quản ở điều kiện nhiệt độ phù hợp để giữ tươi ngon và không bị hỏng.',
      tip: tips[Math.min(attempt - 1, tips.length - 1)]
    };
  }

  return {
    kind: isCorrect ? 'success' : 'error',
    icon: isCorrect ? '🌟' : '⚠️',
    title: isCorrect ? 'Chính xác rồi!' : 'Chưa đúng rồi!',
    explanation: isCorrect ? 'Con đã trả lời chính xác câu hỏi.' : 'Hãy xoay quan sát kỹ sản phẩm hơn nhé.',
    tip: 'Kiểm tra bao bì, hạn sử dụng và cách bảo quản trên mặt nhãn.'
  };
}

export function submitQuizAnswer(productId, selectedOptionId, attemptCount = 1) {
  const missionId = store.run.missionId;
  if (!isDetectiveMission(missionId)) {
    return { ok: false, message: 'Hiện tại không phải nhiệm vụ trả lời câu hỏi.' };
  }

  if (hasAnsweredProductInCurrentMission(productId)) {
    return { ok: false, message: 'Con đã trả lời câu hỏi cho sản phẩm này trong nhiệm vụ hiện tại rồi!' };
  }

  const product = getResolvedInstance(productId, store.run.instances);
  const q = buildQuestionForProduct(productId);
  if (!q || !product) return { ok: false, message: 'Không tạo được câu hỏi.' };

  const isCorrect = selectedOptionId === q.correctId;
  const cfg = MISSION_CONFIG[missionId];

  store.updateRun((run) => {
    // Only lock product in this mission after answering CORRECTLY; wrong answers may retry!
    if (isCorrect && !run.answeredProducts[missionId].includes(productId)) {
      run.answeredProducts[missionId].push(productId);
      run.detectiveProgress[missionId] = Math.min(
        cfg.targetCount,
        (run.detectiveProgress[missionId] || 0) + 1
      );
    }
  });

  let missionFinished = false;
  let nextMissionId = null;

  if (isCorrect && store.run.detectiveProgress[missionId] >= cfg.targetCount) {
    missionFinished = true;
    const nextMap = {
      packaging_detective: 'expiry_expert',
      expiry_expert: 'storage_master',
      storage_master: 'smart_cart'
    };
    nextMissionId = nextMap[missionId];

    awardExp(`mission_${missionId}`, cfg.rewardExp);
    if (cfg.badgeId) {
      awardBadge(cfg.badgeId);
    }

    store.updateRun((run) => {
      run.missionId = nextMissionId;
    });

    saveSchoolRun();
    store.emit('missionCompleted', {
      completedId: missionId,
      nextId: nextMissionId,
      badgeId: cfg.badgeId,
      rewardExp: cfg.rewardExp
    });
  } else {
    saveSchoolRun();
  }

  const feedbackDetail = buildQuizEducationalFeedback(missionId, product, isCorrect, attemptCount);

  return {
    ok: true,
    isCorrect,
    correctId: q.correctId,
    feedbackDetail,
    feedback: `${feedbackDetail.title} ${feedbackDetail.explanation} ${feedbackDetail.tip}`,
    progress: store.run.detectiveProgress[missionId] || cfg.targetCount,
    target: cfg.targetCount,
    missionFinished,
    nextMissionId
  };
}

export function claimNutriSeal() {
  if (store.run.sealClaimed || store.run.missionId !== 'claim_seal') {
    return false;
  }
  store.updateRun((run) => {
    run.sealClaimed = true;
    run.missionId = 'completed';
  });
  recordIndependentBestSummary();
  saveSchoolRun();
  store.emit('sealClaimed', {});
  return true;
}

export function getMissionTargetGuide() {
  const run = store.run;
  const id = run.missionId;
  if (id === 'two_milks') {
    return { type: 'shelf', shelfId: 'shelf_milk_yogurt', label: 'Kệ sữa (Nhiệm vụ 1)' };
  }
  if (id === 'packaging_detective' || id === 'expiry_expert' || id === 'storage_master') {
    return { type: 'shelf', shelfId: 'shelf_drinks_1', label: 'Các kệ sản phẩm' };
  }
  if (id === 'smart_cart') {
    // Never reveal or point to the 4 hidden target shelves! Only guide to Checkout when carrying items in cart.
    if (run.cart.length > 0) {
      return { type: 'checkout', label: 'Quầy thanh toán' };
    }
    return null;
  }
  if (id === 'claim_seal' && !run.sealClaimed) {
    return { type: 'seal', label: 'Bục Dấu ấn NUTRI' };
  }
  return null;
}
