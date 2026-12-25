import React from 'react';
import type {
  CosmeticItem,
  LotteryPoolType,
  LotteryPullResult,
  ShopState,
} from '../game/types';
import { FeaturedShopView } from './FeaturedShopView';
import { InventoryView } from './InventoryView';
import { LotteryView } from './LotteryView';

export type StoreViewMode = 'featured_shop' | 'story_lottery' | 'inventory';

interface ShopModalProps {
  open: boolean;
  initialView?: StoreViewMode;
  shop: ShopState;
  shopCodeUnlocked: boolean;
  shopTitle?: string;
  onUnlockShopCode: () => void;
  onBuyDirect: (item: CosmeticItem) => void;
  onBuyOrEquip: (item: CosmeticItem) => void;
  onSpinLottery: (pool: LotteryPoolType) => LotteryPullResult[] | null;
  onOpenInventory: () => void;
  onClose: () => void;
}

export const ShopModal: React.FC<ShopModalProps> = ({
  open,
  initialView = 'featured_shop',
  shop,
  shopCodeUnlocked,
  shopTitle,
  onUnlockShopCode,
  onBuyDirect,
  onBuyOrEquip,
  onSpinLottery,
  onOpenInventory,
  onClose,
}) => {
  if (!open) return null;

  const ariaLabel =
    initialView === 'inventory'
      ? 'Character Inventory'
      : initialView === 'story_lottery'
        ? 'Story Shop Lottery'
        : 'Hoop Story Featured Shop';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-2 sm:p-4"
    >
      <div className="h-[92vh] w-full max-w-[1180px]">
        {initialView === 'inventory' ? (
          <InventoryView shop={shop} onBuyOrEquip={onBuyOrEquip} onClose={onClose} />
        ) : initialView === 'story_lottery' ? (
          <LotteryView
            shop={shop}
            shopTitle={shopTitle}
            onSpinLottery={onSpinLottery}
            onBuyOrEquip={onBuyOrEquip}
            onClose={onClose}
          />
        ) : (
          <FeaturedShopView
            shop={shop}
            codeUnlocked={shopCodeUnlocked}
            onUnlockCode={onUnlockShopCode}
            onBuyDirect={onBuyDirect}
            onOpenInventory={onOpenInventory}
            onClose={onClose}
          />
        )}
      </div>
    </div>
  );
};
