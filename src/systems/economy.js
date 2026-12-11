import { GAME_CURRENT_DATE } from '../config.js';
import {
  formatDateVN,
  getConditionLabel,
  getProductById,
  getResolvedInstance,
  isPackagingDamaged,
  isProductExpired,
  isProductSafe
} from '../data/products.js';
import { applyPenalty, awardExp } from './progression.js';
import { store } from './state.js';
import { saveSchoolRun } from './storage.js';

let cartUidCounter = 1;

export function hasSkuInBag(bag, skuId) {
  return bag.some((entry) => (typeof entry === 'string' ? entry.split('__')[0] : entry.skuId) === skuId);
}

export function getCartTotal() {
  return store.run.cart.reduce(
    (sum, item) => sum + (item.reservedCoins ?? (item.rejected ? 0 : item.price)),
    0
  );
}

export function addToCart(instanceId) {
  const product = getResolvedInstance(instanceId, store.run.instances);
  if (!product) return { ok: false, reason: 'not_found', message: 'Không tìm thấy sản phẩm.' };

  const run = store.run;
  const instId = product.instanceId;
  const skuId = product.skuId;

  // Mission 0 special rules
  if (run.missionId === 'two_milks') {
    const { safeId, unsafeId } = run.mission0Pair;

    if (instId === unsafeId) {
      const pen = applyPenalty('mission0_unsafe_penalty', 10);
      return {
        ok: false,
        reason: 'unsafe_mission0',
        penaltyApplied: pen.applied,
        feedbackDetail: {
          kind: 'error',
          icon: '👾',
          title: 'Ôi! Hộp sữa này không an toàn đâu!',
          explanation: 'Mr. Germ muốn dụ con chọn hộp sữa đã bị lỗi vỏ hoặc hết hạn dùng đấy! Chọn nhầm sẽ bị trừ 10 EXP.',
          tip: 'Con hãy đóng hộp này lại, xoay kiểm tra hộp sữa còn lại trên kệ đầu tiên và chỉ thêm hộp nguyên vẹn, còn hạn nhé!'
        },
        message: 'Hihihi! Mr. Germ bảo: Hộp sữa này không an toàn đâu! Bị trừ 10 EXP và không được cho vào giỏ!'
      };
    }

    if (instId !== safeId) {
      return {
        ok: false,
        reason: 'wrong_mission_item',
        feedbackDetail: {
          kind: 'error',
          icon: '🥛',
          title: 'Chưa đúng hộp cần kiểm tra trong nhiệm vụ đầu tiên!',
          explanation: 'Con cần so sánh 2 hộp sữa đang phát sáng ở kệ sữa đầu tiên trước khi chuyển sang kệ khác.',
          tip: 'Hãy đi theo các chấm dẫn đường đến kệ sữa đầu tiên và mở kiểm tra cả 2 hộp sữa nổi bật nhé!'
        },
        message: 'Con hãy hoàn thành kiểm tra 2 hộp sữa được đánh dấu sáng ở kệ sữa đầu tiên trước nhé!'
      };
    }

    const inspectedBoth =
      run.mission0Inspected.includes(safeId) && run.mission0Inspected.includes(unsafeId);
    if (!inspectedBoth) {
      return {
        ok: false,
        reason: 'inspect_both_first',
        feedbackDetail: {
          kind: 'error',
          icon: '🔄',
          title: 'Cần kiểm tra đủ cả 2 hộp sữa trước khi cho vào giỏ!',
          explanation: 'So sánh cả 2 hộp sẽ giúp con thấy rõ hộp nào còn nguyên vẹn và hộp nào bị lỗi.',
          tip: 'Hãy xoay kiểm tra 360° cho hộp này xong rồi mở tiếp hộp sữa còn lại cạnh bên để đối chiếu nhé!'
        },
        message: 'Con cần xoay kiểm tra 360° CẢ HAI hộp sữa được đánh dấu trước khi thêm hộp sữa an toàn vào giỏ!'
      };
    }

    if (run.coins < product.price) {
      return {
        ok: false,
        reason: 'insufficient_coins',
        feedbackDetail: {
          kind: 'error',
          icon: '🪙',
          title: 'Chưa đủ Food Coins rồi!',
          explanation: `Con hiện còn ${run.coins} Food Coins nhưng món này có giá ${product.price} Food Coins.`,
          tip: 'Hãy kiểm tra lại Giỏ hàng hoặc chọn món phù hợp với số Food Coins đang có nhé!'
        },
        message: 'Không đủ Food Coins!'
      };
    }

    // Reserve coins then immediately complete Mission 0 (awards +10 EXP once & refunds reservation; leaves box on shelf)
    store.updateRun((r) => {
      r.coins -= product.price;
      r.cart.push({
        uid: `c_${Date.now()}_${cartUidCounter++}`,
        instanceId: instId,
        skuId,
        unitLabel: product.unitLabel,
        price: product.price,
        reservedCoins: product.price,
        rejected: false,
        rejectReason: ''
      });
    });

    const refundAmount = product.price;
    store.updateRun((r) => {
      r.cart = r.cart.filter((item) => item.instanceId !== safeId);
      r.coins += refundAmount;
      r.missionId = 'packaging_detective';
    });
    const expRes = awardExp('mission_two_milks', 10);
    saveSchoolRun();
    store.emit('missionCompleted', {
      completedId: 'two_milks',
      nextId: 'packaging_detective',
      expRes
    });

    return {
      ok: true,
      completedMission0: true,
      message: `Tuyệt vời! Đã kiểm tra xong 2 hộp sữa (+10 EXP) và hoàn lại ${refundAmount} Food Coins đặt trước!`
    };
  }

  // Instance availability & duplicate SKU checks for regular play
  if (product.status === 'purchased' || hasSkuInBag(run.bag, skuId)) {
    return {
      ok: false,
      reason: 'already_in_bag',
      feedbackDetail: {
        kind: 'error',
        icon: '🎒',
        title: `Con đã có "${product.name}" trong Túi đồ rồi!`,
        explanation: 'Mỗi món trong danh sách chỉ cần mua 1 hộp an toàn là đủ để tiết kiệm Food Coins.',
        tip: 'Hãy nhìn danh sách ở góc trên màn hình để đi tìm những món còn lại chưa có dấu ✅ nhé!'
      },
      message: `Con đã mua "${product.name}" an toàn bỏ vào túi đồ rồi!`
    };
  }
  if (
    product.status === 'in_cart' ||
    run.cart.some((item) => item.instanceId === instId)
  ) {
    return {
      ok: false,
      reason: 'already_in_cart',
      feedbackDetail: {
        kind: 'error',
        icon: '🛒',
        title: `"${product.name} (${product.unitLabel})" đã nằm trong giỏ rồi!`,
        explanation: 'Mỗi hộp trên kệ chỉ có thể cho vào giỏ một lần.',
        tip: 'Con hãy chọn các món khác trong danh sách hoặc tới Quầy Thu Ngân thanh toán nhé!'
      },
      message: `"${product.name} (${product.unitLabel})" đã nằm trong giỏ hàng rồi!`
    };
  }

  if (run.coins < product.price) {
    return {
      ok: false,
      reason: 'insufficient_coins',
      feedbackDetail: {
        kind: 'error',
        icon: '🪙',
        title: 'Số Food Coins hiện tại chưa đủ!',
        explanation: `Món này cần ${product.price} Food Coins nhưng trong ví của con chỉ còn ${run.coins} Food Coins.`,
        tip: 'Hãy mở Giỏ hàng ở góc trên để bỏ bớt món không nằm trong danh sách cần mua và nhận lại xu nhé!'
      },
      message: `Con chỉ còn ${run.coins} Food Coins, chưa đủ ${product.price} Food Coins cho món này.`
    };
  }

  store.updateRun((r) => {
    r.coins -= product.price;
    if (r.instances?.[instId]) {
      r.instances[instId].status = 'in_cart';
    }
    r.cart.push({
      uid: `c_${Date.now()}_${cartUidCounter++}`,
      instanceId: instId,
      skuId,
      unitLabel: product.unitLabel,
      price: product.price,
      reservedCoins: product.price,
      rejected: false,
      rejectReason: ''
    });
  });

  saveSchoolRun();
  return {
    ok: true,
    message: `Đã thêm "${product.name} (${product.unitLabel})" vào giỏ hàng (-${product.price} Food Coins).`
  };
}

export function removeFromCart(uid) {
  const item = store.run.cart.find((c) => c.uid === uid);
  if (!item) return false;

  const refund = item.reservedCoins ?? (item.rejected ? 0 : item.price);
  store.updateRun((r) => {
    r.cart = r.cart.filter((c) => c.uid !== uid);
    r.coins += refund;
    if (r.instances?.[item.instanceId] && r.instances[item.instanceId].status === 'in_cart') {
      r.instances[item.instanceId].status = 'on_shelf';
    }
  });

  saveSchoolRun();
  return true;
}

export function checkoutCart() {
  const run = store.run;
  if (run.cart.length === 0) {
    return {
      ok: false,
      empty: true,
      message: 'Giỏ hàng đang trống! Con hãy chọn các sản phẩm an toàn trên kệ trước nhé.'
    };
  }

  const acceptedNames = [];
  const rejectedItems = [];
  let refundedCoins = 0;

  store.updateRun((r) => {
    const remainingCart = [];
    for (const entry of r.cart) {
      const p = getResolvedInstance(entry.instanceId, r.instances);
      if (!p) continue;

      if (isProductSafe(p, GAME_CURRENT_DATE)) {
        if (!hasSkuInBag(r.bag, p.skuId)) {
          r.bag.push({
            instanceId: p.instanceId,
            skuId: p.skuId,
            unitLabel: p.unitLabel,
            mfgDate: p.mfgDate,
            expDate: p.expDate,
            packagingCondition: p.packagingCondition,
            price: entry.price,
            purchasedAt: Date.now()
          });
        }
        if (r.instances?.[p.instanceId]) {
          r.instances[p.instanceId].status = 'purchased';
        }
        acceptedNames.push(`${p.name} (${p.unitLabel})`);
      } else {
        const reasons = [];
        if (isPackagingDamaged(p)) reasons.push(getConditionLabel(p.packagingCondition));
        if (isProductExpired(p, GAME_CURRENT_DATE)) reasons.push('đã hết hạn sử dụng');
        const reasonText = reasons.join(' và ');

        const refund = entry.reservedCoins ?? (entry.rejected ? 0 : entry.price);
        r.coins += refund;
        refundedCoins += refund;
        remainingCart.push({
          ...entry,
          reservedCoins: 0,
          rejected: true,
          rejectReason: reasonText
        });
        rejectedItems.push({ product: p, reason: reasonText });
      }
    }
    r.cart = remainingCart;
  });

  const targets = run.smartCartTargets;
  const matchedCount = targets.filter((skuId) => hasSkuInBag(store.run.bag, skuId)).length;
  const boughtAllTargets = matchedCount === targets.length;

  let supportAllowance = 0;
  if (run.missionId === 'smart_cart' && !boughtAllTargets) {
    // Guarantee zero Food Coin soft-lock when wrong safe purchases spend coins
    const remainingTargetCost = targets
      .filter((skuId) => !hasSkuInBag(store.run.bag, skuId))
      .reduce((sum, skuId) => sum + (getProductById(skuId)?.price || 0), 0);
    const pendingRefundable = store.run.cart.reduce(
      (sum, c) => sum + (c.reservedCoins ?? (c.rejected ? 0 : c.price)),
      0
    );
    const effectiveCoins = store.run.coins + pendingRefundable;
    if (effectiveCoins < remainingTargetCost) {
      supportAllowance = remainingTargetCost - effectiveCoins;
      store.updateRun((r) => {
        r.coins += supportAllowance;
      });
    }
  }

  if (rejectedItems.length > 0 || (run.missionId === 'smart_cart' && !boughtAllTargets)) {
    store.updateRun((r) => {
      if (rejectedItems.length > 0 || r.missionId === 'smart_cart') {
        r.checkoutWrongCount += 1;
        if (r.checkoutWrongCount >= 2) {
          r.checkoutGuideActive = true;
        }
      }
    });
  }

  let completedSmartCart = false;
  if (run.missionId === 'smart_cart' && boughtAllTargets && rejectedItems.length === 0) {
    store.updateRun((r) => {
      r.missionId = 'claim_seal';
      r.checkoutGuideActive = false;
    });
    awardExp('mission_smart_cart', 60);
    completedSmartCart = true;
    store.emit('smartCartCompleted', {});
  }

  saveSchoolRun();

  let message = '';
  let feedbackDetail = null;
  const wrongCount = store.run.checkoutWrongCount;

  if (rejectedItems.length > 0) {
    const names = rejectedItems
      .map((x) => `${x.product.name} ${x.product.unitLabel} (${x.reason})`)
      .join(', ');
    const refundTxt =
      refundedCoins > 0
        ? `Cô đã hoàn lại ${refundedCoins} Food Coins`
        : 'Món này đã được hoàn Food Coins trước đó';
    if (wrongCount <= 1) {
      message = `Ôi! Cô Thu Ngân từ chối: ${names}. ${refundTxt}. Hộp bị từ chối vẫn nằm trong giỏ để con bỏ ra kệ và kiểm tra hộp khác nhé!`;
    } else {
      message = `Gợi ý Nutri Scanner: ${names} không an toàn nên không được thanh toán (${refundTxt}). Hãy bấm "Bỏ khỏi giỏ", rồi dùng Nutri Scanner xoay 360° kiểm tra từng hộp trên kệ!`;
    }
    const firstBad = rejectedItems[0];
    const hasExpired = rejectedItems.some((x) => isProductExpired(x.product, GAME_CURRENT_DATE));
    const hasDamaged = rejectedItems.some((x) => isPackagingDamaged(x.product));
    const todayStr = formatDateVN(GAME_CURRENT_DATE);
    let reasonExplain = 'Sản phẩm chưa đạt chuẩn an toàn nên không thể cho vào Túi đồ.';
    if (hasExpired && hasDamaged) {
      reasonExplain = `Món bị từ chối (${firstBad.reason}) vừa bị lỗi bao bì vừa quá hạn sử dụng so với ${todayStr}.`;
    } else if (hasExpired) {
      reasonExplain = `Món bị từ chối (${firstBad.reason}) có Hạn sử dụng trước ngày hôm nay (${todayStr}) nên không còn an toàn.`;
    } else if (hasDamaged) {
      reasonExplain = `Món bị từ chối (${firstBad.reason}) có vỏ bao bì bị hư hỏng — dễ khiến vi khuẩn xâm nhập vào thực phẩm.`;
    }
    feedbackDetail = {
      kind: 'error',
      icon: '⚠️',
      title: `Cô Thu Ngân đã phát hiện sản phẩm chưa an toàn (${refundTxt})`,
      explanation: `${names}: ${reasonExplain}`,
      tip: 'Con hãy bấm "Bỏ khỏi giỏ", quay lại kệ và dùng Nutri Scanner xoay 360° kiểm tra hộp khác cùng loại để chọn hộp nguyên vẹn, còn hạn nhé!'
    };
  } else if (run.missionId === 'smart_cart' && !boughtAllTargets) {
    const missingNames = targets
      .filter((skuId) => !hasSkuInBag(store.run.bag, skuId))
      .map((skuId) => getProductById(skuId)?.name || skuId);
    const supportNote =
      supportAllowance > 0
        ? ` Quỹ Canteen hỗ trợ thêm +${supportAllowance} Food Coins để con đủ tiền mua tiếp!`
        : '';

    message = `Cô đã thanh toán: ${acceptedNames.join(', ')}. Hiện đạt ${matchedCount}/4 món cần mua! Con hãy tìm thêm: ${missingNames.join(', ')} (nhớ kiểm tra kỹ từng hộp để chọn hộp an toàn nhé).${supportNote}`;
    feedbackDetail = {
      kind: 'info',
      icon: '🧾',
      title: `Đã thanh toán ${matchedCount}/4 món trong Giỏ hàng thông minh!`,
      explanation: `Đã bỏ vào Túi đồ: ${acceptedNames.join(', ')}.${supportNote}`,
      tip: `Cần tìm thêm: ${missingNames.join(', ')} — nhớ kiểm tra kỹ vỏ hộp và HSD từng hộp trước khi lấy nhé!`
    };
  } else if (acceptedNames.length > 0) {
    message = `Thanh toán thành công: ${acceptedNames.join(', ')}! Các món đã được cho vào Túi đồ.`;
    feedbackDetail = {
      kind: 'success',
      icon: '✅',
      title: 'Thanh toán thành công!',
      explanation: `Tất cả sản phẩm (${acceptedNames.join(', ')}) đều nguyên vẹn và còn hạn sử dụng nên đã được đưa vào Túi đồ.`,
      tip: 'Thói quen kiểm tra bao bì và HSD trước khi mua đã giúp con lựa chọn thật an toàn!'
    };
  }

  return {
    ok: rejectedItems.length === 0,
    acceptedNames,
    rejectedItems,
    refundedCoins,
    completedSmartCart,
    wrongCount,
    feedbackDetail,
    message
  };
}
