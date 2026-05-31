import { useEffect, useState, useMemo, useRef } from "react";
import { checkInternet } from "@/utils/network";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Plus,
  Minus,
  ShoppingCart,
  Trash2,
  IndianRupee,
  Printer,
  Search,
  X,
} from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { apiGet, apiPost, apiPatch } from "@/api/apis";
import { db, createOrder, pushUnsyncedOrders } from "@/offline";
import type { CreateOrderPayload } from "@/offline";
import { useSelector } from "react-redux";
import { AppState } from "@/store/storeTypes";

// ─── Types ──────────────────────────────────────────────

interface Category {
  id: number;
  name: string;
  count: number;
  active: boolean;
}

interface MenuItem {
  id: number;
  name: string;
  description: string;
  price: string | number;
  staffPrice: string | number | null;
  categoryId: number;
  categoryName: string;
  foodType: "veg" | "non-veg";
  image: string;
  canteenId: number;
  canteenName: string;
  status: number;
}

interface CartItem {
  item: MenuItem;
  quantity: number;
  price: string;
}

// ─── Component ──────────────────────────────────────────

const StaffItemsList: React.FC = () => {
  const currentUserData = useSelector(
    (state: AppState) => state.currentUserData,
  );
  console.log(currentUserData);
  const [items, setItems] = useState<MenuItem[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>("home");
  const [categories, setCategories] = useState<Category[]>([
    { id: 0, name: "Home", count: 0, active: true },
  ]);

  // Canteen
  const [canteens, setCanteens] = useState<Array<{ id: number; name: string }>>(
    [],
  );
  const [selectedCanteen, setSelectedCanteen] = useState<number | undefined>(
    undefined,
  );

  // Cart
  const [cart, setCart] = useState<CartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);

  // Checkout
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  // Staff payment options: 1=Coupon+Cash/UPI, 2=Cash/UPI, 3=Mixed
  // Counter payment options: 1=Cash, 2=UPI, 3=Mixed(Cash+UPI)
  const [paymentOption, setPaymentOption] = useState<1 | 2 | 3>(1);
  const [coupon60Count, setCoupon60Count] = useState(0);
  const [coupon100Count, setCoupon100Count] = useState(0);
  const [cashAmount, setCashAmount] = useState("");
  const [upiAmount, setUpiAmount] = useState("");
  const [couponPayRemainder, setCouponPayRemainder] = useState<
    "cash" | "upi" | null
  >(null);
  const [pureCashOrUpi, setPureCashOrUpi] = useState<"cash" | "upi" | null>(
    null,
  );
  const [isProcessing, setIsProcessing] = useState(false);
  const [orderComplete, setOrderComplete] = useState(false);
  const [completedPaymentDetails, setCompletedPaymentDetails] = useState("");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [activeTab, setActiveTab] = useState<"counter" | "staff">("counter");
  const [showFavourites, setShowFavourites] = useState(false);
  // favouriteIds: itemId → favourite record id (from API)
  const [favouriteIds, setFavouriteIds] = useState<Map<number, number>>(
    new Map(),
  );
  const categoryScrollRef = useRef<HTMLDivElement>(null);

  // Slip configuration (staff coupon orders)
  const [slipCount, setSlipCount] = useState(1);
  const [slipAssignments, setSlipAssignments] = useState<
    Record<number, number>
  >({}); // itemId → slip number (1-based)

  // Helper: get effective price based on active tab
  const getItemPrice = (item: MenuItem): number => {
    if (
      activeTab === "staff" &&
      item.staffPrice !== null &&
      item.staffPrice !== undefined
    ) {
      return Number(item.staffPrice);
    }
    return Number(item.price);
  };

  // ─── Favourites API ───────────────────────────────────

  const fetchFavourites = async () => {
    const userId = currentUserData?.id;
    if (!userId) return;

    // ── Online: API call ──
    if (await checkInternet()) {
      try {
        const response = await apiGet(`/favourites/${userId}`);
        if (response?.status === 200) {
          console.log("Fetched favourites resp:", response);
          const data: any[] = response.data?.data || [];
          const map = new Map<number, number>();
          data.forEach((fav: any) => {
            map.set(fav.id, fav.favouriteId);
          });
          console.log("Fetched favourites:", map);
          setFavouriteIds(map);
          return;
        }
      } catch (error) {
        console.warn(
          "⚠️ Online fetchFavourites failed, falling back to offline:",
          error,
        );
      }
    }

    // ── Offline: IndexedDB fallback ──
    try {
      console.log("📴 Using offline fetchFavourites");
      const favs = await db.favourites
        .where("userId")
        .equals(userId)
        .filter((f) => f.isActive === 1)
        .toArray();
      const map = new Map<number, number>();
      favs.forEach((fav) => {
        // itemId → favourite record id
        map.set(fav.itemId, fav.id!);
      });
      console.log("Fetched favourites (offline):", map);
      setFavouriteIds(map);
    } catch (error) {
      console.error("Error fetching favourites (offline):", error);
    }
  };

  const toggleFavourite = async (item: MenuItem, e: React.MouseEvent) => {
    e.stopPropagation();
    const userId = currentUserData?.id;
    if (!userId || !selectedCanteen) return;

    const isFav = favouriteIds.has(item.id);

    if (!isFav) {
      // Add to favourites
      try {
        const response = await apiPost("/favourites", {
          userId,
          canteenId: item.canteenId || selectedCanteen,
          itemId: item.id,
        });
        if (response?.status === 200 || response?.status === 201) {
          const newFavId =
            response.data?.data?.favouriteId ||
            response.data?.data?.id ||
            response.data?.favouriteId ||
            response.data?.id ||
            item.id;
          setFavouriteIds((prev) => {
            const next = new Map(prev);
            next.set(item.id, newFavId);
            return next;
          });
        }
      } catch (error) {
        console.error("Error adding favourite:", error);
      }
    } else {
      // Toggle status to inactive (remove from favourites view)
      const favouriteId = favouriteIds.get(item.id);
      try {
        const response = await apiPatch(`/favourites/${favouriteId}/status`, {
          status: "inactive",
        });
        if (response?.status === 200 || response?.status === 201) {
          setFavouriteIds((prev) => {
            const next = new Map(prev);
            next.delete(item.id);
            return next;
          });
        }
      } catch (error) {
        console.error("Error removing favourite:", error);
      }
    }
  };

  // Cash denomination calculator
  const DENOMINATIONS = [1, 2, 5, 10, 20, 50, 100, 200, 500, 2000];
  const [denomCounts, setDenomCounts] = useState<Record<number, number>>({});

  const updateDenom = (denom: number, delta: number) => {
    setDenomCounts((prev) => ({
      ...prev,
      [denom]: Math.max(0, (prev[denom] || 0) + delta),
    }));
  };

  const resetDenoms = () => setDenomCounts({});

  // ─── Toast (inline, no library) ───────────────────────
  const [toast, setToast] = useState<{
    title: string;
    description: string;
    variant?: string;
  } | null>(null);

  const showToast = (
    title: string,
    description: string,
    variant = "default",
  ) => {
    setToast({ title, description, variant });
    setTimeout(() => setToast(null), 3000);
  };

  // ─── Data fetching ────────────────────────────────────

  const fetchCanteensForUser = async () => {
    if (!currentUserData) return;
    const userId =
      (currentUserData as any)?.id ||
      (currentUserData as any)?.userId ||
      (currentUserData as any)?.user_id;
    if (!userId) return;

    // ── Online: API call ──
    if (await checkInternet()) {
      try {
        const response = await apiGet(`/admin/getCanteensByUserId/${userId}`);
        if (response?.status === 200) {
          const rawData = response.data;
          const canteenArray = Array.isArray(rawData)
            ? rawData
            : (rawData as any)?.data || (rawData as any)?.canteens || [];

          const mapped = canteenArray.map((c: any) => ({
            id: Number(c.id),
            name: c.name || "Unnamed Canteen",
          }));

          setCanteens(mapped);

          if (mapped.length > 0 && !selectedCanteen) {
            setSelectedCanteen(mapped[0].id);
          }
          return;
        }
      } catch (error) {
        console.warn(
          "⚠️ Online fetchCanteensForUser failed, falling back to offline:",
          error,
        );
      }
    }

    // ── Offline: IndexedDB fallback ──
    // Get canteens the user owns (canteens.userId) + canteens assigned via canteen_users
    try {
      console.log("📴 Using offline fetchCanteensForUser");
      const ownedCanteens = await db.canteens
        .where("userId")
        .equals(userId)
        .toArray();

      const canteenUserRecords = await db.canteen_users
        .where("userId")
        .equals(userId)
        .filter((cu) => cu.isDeleted === 0)
        .toArray();

      const assignedCanteenIds = canteenUserRecords.map((cu) => cu.canteenId);
      const assignedCanteens =
        assignedCanteenIds.length > 0
          ? await db.canteens.where("id").anyOf(assignedCanteenIds).toArray()
          : [];

      // Merge & deduplicate
      const allCanteensMap = new Map<number, { id: number; name: string }>();
      [...ownedCanteens, ...assignedCanteens].forEach((c) => {
        if (c.id && !allCanteensMap.has(c.id)) {
          allCanteensMap.set(c.id, {
            id: c.id,
            name: c.name || "Unnamed Canteen",
          });
        }
      });
      const mapped = Array.from(allCanteensMap.values());

      setCanteens(mapped);
      if (mapped.length > 0 && !selectedCanteen) {
        setSelectedCanteen(mapped[0].id);
      }
    } catch (error) {
      console.error("Error fetching canteens (offline):", error);
    }
  };

  const fetchItems = async () => {
    if (!selectedCanteen) return;

    // ── Online: API call ──
    if (await checkInternet()) {
      try {
        const response = await apiGet(
          `/items/getItemsByCanteenforweb/${selectedCanteen}`,
        );
        if (response.status === 200) {
          setItems(response.data.data || []);
          return;
        }
      } catch (error) {
        console.warn(
          "⚠️ Online fetchItems failed, falling back to offline:",
          error,
        );
      }
    }

    // ── Offline: IndexedDB fallback ──
    // Join items with categories to get categoryName (API returns it joined)
    try {
      console.log("📴 Using offline fetchItems");
      const offlineItems = await db.items
        .where("canteenId")
        .equals(selectedCanteen)
        .toArray();

      // Build categoryId → categoryName map
      const offlineCategories = await db.categories
        .where("canteenId")
        .equals(selectedCanteen)
        .toArray();
      const catMap = new Map<number, string>();
      offlineCategories.forEach((cat) => {
        if (cat.id) catMap.set(cat.id, cat.name);
      });

      const mapped: MenuItem[] = offlineItems.map((item) => ({
        id: item.id!,
        name: item.name,
        description: item.description || "",
        price: item.price,
        staffPrice: item.staffPrice,
        categoryId: item.categoryId,
        categoryName: catMap.get(item.categoryId) || "",
        foodType: item.foodType,
        image: item.image || "",
        canteenId: item.canteenId,
        canteenName: "",
        status: item.status ? 1 : 0,
      }));

      setItems(mapped);
    } catch (error) {
      console.error("Error fetching items (offline):", error);
    }
  };

  const fetchCategories = async () => {
    if (!selectedCanteen) return;

    // ── Online: API call ──
    if (await checkInternet()) {
      try {
        const response = await apiGet(
          `/categories/getAllCategories/${selectedCanteen}`,
        );
        const apiData: any[] = response.data?.data || [];

        setCategories(() => {
          const map = new Map<string, Category>();
          map.set("home", { id: 0, name: "Home", count: 0, active: true });

          apiData.forEach((apiCat: any) => {
            const key = apiCat.name.toLowerCase();
            if (!map.has(key)) {
              map.set(key, {
                id: apiCat.id,
                name: apiCat.name,
                count: 0,
                active: false,
              });
            }
          });

          return Array.from(map.values());
        });
        return;
      } catch (error) {
        console.warn(
          "⚠️ Online fetchCategories failed, falling back to offline:",
          error,
        );
      }
    }

    // ── Offline: IndexedDB fallback ──
    try {
      console.log("📴 Using offline fetchCategories");
      const offlineCategories = await db.categories
        .where("canteenId")
        .equals(selectedCanteen)
        .toArray();

      setCategories(() => {
        const map = new Map<string, Category>();
        map.set("home", { id: 0, name: "Home", count: 0, active: true });

        offlineCategories.forEach((cat) => {
          const key = cat.name.toLowerCase();
          if (!map.has(key)) {
            map.set(key, {
              id: cat.id!,
              name: cat.name,
              count: 0,
              active: false,
            });
          }
        });

        return Array.from(map.values());
      });
    } catch (error) {
      console.error("Error fetching categories (offline):", error);
    }
  };

  // ─── Effects ──────────────────────────────────────────

  useEffect(() => {
    if (currentUserData) fetchCanteensForUser();
  }, [currentUserData]);

  useEffect(() => {
    if (selectedCanteen) {
      fetchItems();
      fetchCategories();
    }
  }, [selectedCanteen]);

  useEffect(() => {
    if (currentUserData?.id) fetchFavourites();
  }, [currentUserData]); // eslint-disable-line react-hooks/exhaustive-deps

  // ─── Derived data ─────────────────────────────────────

  const getCategoryCount = (categoryName: string): number => {
    if (categoryName.toLowerCase() === "home") return items.length;
    return items.filter(
      (item) => item.categoryName?.toLowerCase() === categoryName.toLowerCase(),
    ).length;
  };

  const updatedCategories = categories.map((cat) => ({
    ...cat,
    count: getCategoryCount(cat.name),
    active: selectedCategory === cat.name.toLowerCase(),
  }));

  //   const filteredMenuItems =
  //     selectedCategory === "home"
  //       ? items
  //       : items.filter(
  //           (item) =>
  //             item.categoryName?.toLowerCase() === selectedCategory.toLowerCase()
  //         );

  const filteredMenuItems = useMemo(() => {
    let base = items;

    // ── Favourites filter ─────────────────────────────────────────────────
    if (showFavourites) {
      base = base.filter((item) => favouriteIds.has(item.id));
    } else {
      // ── Step 1: If there's search → search across ALL items ─────────────
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase().trim();
        base = base.filter((item) =>
          [
            item.name?.toLowerCase() || "",
            item.description?.toLowerCase() || "",
            item.categoryName?.toLowerCase() || "",
          ].some((field) => field.includes(query)),
        );
        return base;
      }

      // ── Step 2: No search → apply only category filter ──────────────────
      if (selectedCategory !== "home") {
        const catLower = selectedCategory.toLowerCase();
        base = base.filter(
          (item) => item.categoryName?.toLowerCase() === catLower,
        );
      }
    }

    return base;
  }, [items, selectedCategory, searchQuery, showFavourites, favouriteIds]);

  // ─── Cart helpers ─────────────────────────────────────

  const cartItemCount = useMemo(
    () => cart.reduce((sum, ci) => sum + ci.quantity, 0),
    [cart],
  );

  const cartTotal = useMemo(
    () =>
      cart.reduce((sum, ci) => sum + getItemPrice(ci.item) * ci.quantity, 0),
    [cart, activeTab], // eslint-disable-line react-hooks/exhaustive-deps
  );

  // Denomination totals (depends on cartTotal)
  const totalCashFromDenoms = DENOMINATIONS.reduce(
    (sum, d) => sum + d * (denomCounts[d] || 0),
    0,
  );
  const changeAmount = Math.max(0, totalCashFromDenoms - cartTotal);

  const addToCart = (item: MenuItem) => {
    setCart((prev) => {
      const existing = prev.find((ci) => ci.item.id === item.id);
      if (existing) {
        return prev.map((ci) =>
          ci.item.id === item.id ? { ...ci, quantity: ci.quantity + 1 } : ci,
        );
      }
      return [...prev, { item, quantity: 1 }];
    });
  };

  const updateCartQty = (itemId: number, delta: number) => {
    setCart((prev) =>
      prev
        .map((ci) =>
          ci.item.id === itemId ? { ...ci, quantity: ci.quantity + delta } : ci,
        )
        .filter((ci) => ci.quantity > 0),
    );
  };

  const removeFromCart = (itemId: number) => {
    setCart((prev) => prev.filter((ci) => ci.item.id !== itemId));
  };

  const clearCart = () => setCart([]);

  const getCartQty = (itemId: number): number => {
    return cart.find((ci) => ci.item.id === itemId)?.quantity || 0;
  };

  // ─── Thermal Print ──────────────────────────────────────

  const SPECIAL_PRINT_CATEGORIES = ["tea n coffee", "juices"];

  /** Group cart items into category buckets for separate printing */
  const groupCartByPrintCategory = (
    cartItems: CartItem[],
  ): { label: string; items: CartItem[] }[] => {
    const groups: Record<string, CartItem[]> = {};

    cartItems.forEach((ci) => {
      const catName = (ci.item.categoryName || "").toLowerCase().trim();
      const matchedSpecial = SPECIAL_PRINT_CATEGORIES.find(
        (sc) => catName === sc,
      );
      const groupKey = matchedSpecial || "__others__";
      if (!groups[groupKey]) groups[groupKey] = [];
      groups[groupKey].push(ci);
    });

    // Build ordered array: special categories first (in defined order), then others
    const result: { label: string; items: CartItem[] }[] = [];
    SPECIAL_PRINT_CATEGORIES.forEach((sc) => {
      if (groups[sc] && groups[sc].length > 0) {
        // Use the original category name from the first item for display
        const displayName = groups[sc][0].item.categoryName || sc.toUpperCase();
        result.push({ label: displayName, items: groups[sc] });
      }
    });
    if (groups["__others__"] && groups["__others__"].length > 0) {
      result.push({ label: "Others", items: groups["__others__"] });
    }
    return result;
  };

  /** Group cart items by custom slip assignments (staff coupon orders) */
  const groupCartBySlipAssignment = (
    cartItems: CartItem[],
  ): { label: string; items: CartItem[] }[] => {
    const groups: Record<number, CartItem[]> = {};

    cartItems.forEach((ci) => {
      const slipNum = slipAssignments[ci.item.id] || 1;
      if (!groups[slipNum]) groups[slipNum] = [];
      groups[slipNum].push(ci);
    });

    return Object.entries(groups)
      .sort(([a], [b]) => Number(a) - Number(b))
      .map(([slipNum, items]) => ({
        label: `Slip ${slipNum}`,
        items,
      }));
  };

  /** Determine which grouping strategy to use for printing */
  const getReceiptGroups = (
    cartItems: CartItem[],
  ): { label: string; items: CartItem[] }[] => {
    if (
      activeTab === "staff" &&
      slipCount > 1 &&
      Object.keys(slipAssignments).length > 0
    ) {
      return groupCartBySlipAssignment(cartItems);
    }
    return groupCartByPrintCategory(cartItems);
  };

  /** Build the receipt HTML for one category group (used in browser fallback) */
  const buildGroupReceiptHTML = (
    group: { label: string; items: CartItem[] },
    sharedInfo: {
      orderId: string;
      canteenName: string;
      cashierName: string;
      dateStr: string;
      timeStr: string;
      paidThrough: string;
      isCashPayment: boolean;
      cashTendered: number;
      overallGrandTotal: number;
    },
    slipIndex: number,
    totalSlips: number,
  ) => {
    const groupTotal = group.items.reduce(
      (sum, ci) => sum + getItemPrice(ci.item) * ci.quantity,
      0,
    );
    const groupItemCount = group.items.length;
    const changeBack = sharedInfo.isCashPayment
      ? Math.max(0, sharedInfo.cashTendered - sharedInfo.overallGrandTotal)
      : 0;

    const itemRowsHTML = group.items
      .map((ci) => {
        const price = getItemPrice(ci.item);
        const total = price * ci.quantity;
        return `<tr>
        <td class="item-name">${ci.item.name}</td>
        <td class="item-qty">${ci.quantity}</td>
        <td class="item-rate">${price.toFixed(2)}</td>
        <td class="item-total">${total.toFixed(2)}</td>
      </tr>`;
      })
      .join("");

    const cashTenderedRow = sharedInfo.isCashPayment
      ? `<div class="summary-row" style="font-weight:400;"><span>Cash Tendered :</span><span>${sharedInfo.cashTendered.toFixed(2)}</span></div>
       <div class="summary-row" style="font-weight:400;"><span>Change :</span><span>${changeBack.toFixed(2)}</span></div>`
      : "";

    return `
<div class="receipt-slip" style="page-break-after: ${slipIndex < totalSlips - 1 ? "always" : "auto"}; margin-bottom: 10mm;">
<!-- Slip ${slipIndex + 1} of ${totalSlips} — ${group.label} -->
<div class="bold center" style="font-size:16px;font-weight:700;">${sharedInfo.canteenName.toUpperCase()}</div>
<div class="center" style="font-size:12px;font-weight:400;">${activeTab.toUpperCase()}</div>

<div style="margin-top:5px;display:flex;justify-content:space-between;align-items:flex-start;">
  <div style="text-align:left;font-size:12px;line-height:1.7;">
    <div style="font-weight:700;">Order No: ${sharedInfo.orderId}</div>
    <div style="font-weight:400;">Cashier: ${sharedInfo.cashierName}</div>
  </div>
  <div style="font-size:12px;line-height:1.7; padding-right:10px;">
    <div style="text-align:right;font-weight:400;">Date : ${sharedInfo.dateStr}</div>
    <div style="text-align:right;font-weight:400;">Time : ${sharedInfo.timeStr}</div>
  </div>
</div>

<div class="dashed"></div>

<table class="items-table">
  <colgroup>
    <col class="col-item" />
    <col class="col-qty" />
    <col class="col-rate" />
    <col class="col-total" />
  </colgroup>
  <thead>
    <tr>
      <th class="col-item">ITEM</th>
      <th class="col-qty">QTY</th>
      <th class="col-rate">RATE</th>
      <th class="col-total">TOTAL</th>
    </tr>
  </thead>
  <tbody>
    ${itemRowsHTML}
  </tbody>
</table>

<div class="dashed"></div>

<div class="grand-total-row">
  <span>Slip Total :</span>
  <span>&#8377;${groupTotal.toFixed(2)}</span>
</div>

<div class="summary-row" style="font-weight:400;font-size:11px;color:#555;">
  <span>Overall Order Total :</span>
  <span>&#8377;${sharedInfo.overallGrandTotal.toFixed(2)}</span>
</div>

<div class="dashed"></div>

<div class="summary-row"><span>Item Count :</span><span>${groupItemCount}</span></div>
${cashTenderedRow}

<div class="dashed"></div>

<div class="center" style="margin:3px 0;font-weight:400;">Paid Through : <span style="font-weight:700;">${sharedInfo.paidThrough}</span></div>

<div class="dashed"></div>

<div class="center bold" style="font-size:12px;font-weight:700;">Printed On : ${sharedInfo.dateStr} ${sharedInfo.timeStr}</div>

<div class="dashed"></div>

<div style="margin-top:6px;text-align:center;">
  <div style="font-weight:700;">**** Thank you - Visit Again ****</div>
</div>

<div class="bold center" style="margin-top:6px;font-size:11px;font-weight:700;">Powered by Worldtek</div>

<div style="height:10mm;"></div>
</div>`;
  };

  /** Build the full HTML page wrapping all group receipt slips (browser fallback) */
  const buildFullReceiptHTML = (
    groups: { label: string; items: CartItem[] }[],
    sharedInfo: {
      orderId: string;
      canteenName: string;
      cashierName: string;
      dateStr: string;
      timeStr: string;
      paidThrough: string;
      isCashPayment: boolean;
      cashTendered: number;
      overallGrandTotal: number;
    },
  ) => {
    const slipsHTML = groups
      .map((g, i) => buildGroupReceiptHTML(g, sharedInfo, i, groups.length))
      .join("");

    return `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8"/>
<title>Receipt</title>
<style>
@page { margin: 0; padding: 0; size: 100mm auto; }
@media print { html, body { margin: 0 !important; padding: 0 !important; } }
* { margin: 0; padding: 0; box-sizing: border-box; }
body {
  font-family: 'Arial', 'Helvetica Neue', Helvetica, sans-serif;
  font-size: 13px; font-weight: 400; line-height: 1.4;
  width: 90mm; max-width: 90mm; padding: 2mm 3mm 12mm 3mm; color: #000;
}
.center { text-align: center; }
.left { text-align: left; }
.right { text-align: right; }
.bold { font-weight: 700; }
.dashed { border-top: 1px dashed #000; margin: 4px 0; }
.items-table { width: 100%; border-collapse: collapse; table-layout: fixed; }
.items-table th, .items-table td { vertical-align: top; padding: 3px 2px; font-size: 12px; line-height: 1.3; }
.items-table .col-item { width: 44%; text-align: left; }
.items-table .col-qty { width: 12%; text-align: center; }
.items-table .col-rate { width: 22%; text-align: right; }
.items-table .col-total { width: 22%; text-align: right; }
.items-table th { font-weight: 700; font-size: 12px; padding-bottom: 4px; }
.items-table .item-name { text-align: left; word-wrap: break-word; overflow-wrap: break-word; word-break: break-word; hyphens: auto; font-weight: 400; }
.items-table .item-qty { text-align: center; font-weight: 400; }
.items-table .item-rate { text-align: right; font-weight: 400; }
.items-table .item-total { text-align: right; font-weight: 400; }
.items-table tbody tr { border-bottom: 1px dotted #ccc; }
.items-table tbody tr:last-child { border-bottom: none; }
.summary-row { display: flex; justify-content: space-between; font-size: 13px; font-weight: 400; padding: 1px 0; }
.grand-total-row { display: flex; justify-content: space-between; font-weight: 700; font-size: 15px; padding: 2px 0; }
</style>
</head>
<body>
${slipsHTML}
<script>
(function() {
  function doPrint() { window.print(); setTimeout(function() { window.close(); }, 200); }
  if (document.readyState === 'complete') { doPrint(); } else { window.addEventListener('load', doPrint); }
})();
</script>
</body>
</html>`;
  };

  /** Open a browser Ctrl+P fallback with all grouped slips */
  const printBrowserFallback = (
    groups: { label: string; items: CartItem[] }[],
    sharedInfo: {
      orderId: string;
      canteenName: string;
      cashierName: string;
      dateStr: string;
      timeStr: string;
      paidThrough: string;
      isCashPayment: boolean;
      cashTendered: number;
      overallGrandTotal: number;
    },
  ) => {
    const receiptHTML = buildFullReceiptHTML(groups, sharedInfo);

    const printWindow = window.open(
      "",
      "_blank",
      "width=420,height=600,menubar=no,toolbar=no,location=no,status=no,scrollbars=no",
    );

    if (printWindow && !printWindow.closed) {
      printWindow.document.open();
      printWindow.document.write(receiptHTML);
      printWindow.document.close();
    } else {
      console.warn("[Print] Popup blocked — using iframe fallback");
      const iframe = document.createElement("iframe");
      iframe.style.position = "fixed";
      iframe.style.top = "-9999px";
      iframe.style.left = "-9999px";
      iframe.style.width = "400px";
      iframe.style.height = "600px";
      document.body.appendChild(iframe);
      const iframeDoc =
        iframe.contentDocument || iframe.contentWindow?.document;
      if (iframeDoc) {
        iframeDoc.open();
        iframeDoc.write(
          receiptHTML.replace(/(function\(\)[\s\S]*?\}\)\(\);)/, ""),
        );
        iframeDoc.close();
        setTimeout(() => {
          iframe.contentWindow?.print();
          setTimeout(() => document.body.removeChild(iframe), 2000);
        }, 400);
      } else {
        showToast(
          "Print Error",
          "Could not open print window. Please allow popups for this site.",
          "destructive",
        );
      }
    }
  };

  const printThermalReceipt = async (
    payload: Record<string, unknown>,
    paymentMethod: string,
    orderId: string,
    cashTendered: number,
  ) => {
    try {
      const now = new Date();
      const dd = String(now.getDate()).padStart(2, "0");
      const mm = String(now.getMonth() + 1).padStart(2, "0");
      const yyyy = now.getFullYear();
      const dateStr = `${dd}/${mm}/${yyyy}`;
      const timeStr = now
        .toLocaleTimeString("en-IN", {
          hour: "2-digit",
          minute: "2-digit",
          hour12: true,
        })
        .toUpperCase();

      const canteenName =
        canteens.find((c) => c.id === selectedCanteen)?.name || "Canteen";

      const cashierName =
        ((currentUserData as unknown as Record<string, unknown>)
          ?.fullName as string) ||
        currentUserData?.mobile ||
        "Staff";

      const overallGrandTotal = Number(payload?.totalAmount ?? cartTotal);

      const isCashPayment = [
        "cash",
        "cash_upi",
        "coupon_cash",
        "coupon_cash_upi",
      ].includes(paymentMethod);

      let paidThrough = "CASH";
      if (paymentMethod === "upi") paidThrough = "UPI";
      else if (paymentMethod === "coupon_only") paidThrough = "COUPON";
      else if (paymentMethod === "coupon_cash") paidThrough = "COUPON+CASH";
      else if (paymentMethod === "coupon_upi") paidThrough = "COUPON+UPI";
      else if (paymentMethod === "cash_upi") paidThrough = "CASH+UPI";
      else if (paymentMethod === "coupon_cash_upi")
        paidThrough = "COUPON+CASH+UPI";

      const sharedInfo = {
        orderId,
        canteenName,
        cashierName,
        dateStr,
        timeStr,
        paidThrough,
        isCashPayment,
        cashTendered,
        overallGrandTotal,
      };

      console.log("cartinfo", cart);

      // ── Group cart items for separate slips ──
      const groups = getReceiptGroups(cart);
      console.log(
        "[Print] Receipt groups:",
        groups.map((g) => `${g.label} (${g.items.length} items)`),
      );

      // ── Try sending each group to the print agent sequentially ──
      let allPrintedOk = true;
      const failedGroups: { label: string; items: CartItem[] }[] = [];

      for (let i = 0; i < groups.length; i++) {
        const group = groups[i];
        const groupTotal = group.items.reduce(
          (sum, ci) => sum + getItemPrice(ci.item) * ci.quantity,
          0,
        );
        const changeBack = isCashPayment
          ? Math.max(0, cashTendered - overallGrandTotal)
          : 0;

        const printPayload = {
          orderId,
          canteenName,
          cashierName,
          dateStr,
          timeStr,
          activeTab,
          grandTotal: groupTotal,
          overallGrandTotal,
          categoryLabel: group.label,
          slipNumber: i + 1,
          totalSlips: groups.length,
          paidThrough,
          isCashPayment,
          cashTendered,
          changeBack,
          itemCount: group.items.length,
          items: group.items.map((ci) => ({
            name: ci.item.name,
            qty: ci.quantity,
            price: getItemPrice(ci.item),
            total: getItemPrice(ci.item) * ci.quantity,
          })),
        };

        try {
          const response = await fetch("http://localhost:5001/print", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(printPayload),
            signal: AbortSignal.timeout(10000),
          });

          const result = await response.json();

          if (result.status === "printed") {
            console.log(
              `[Print] ✅ Slip ${i + 1}/${groups.length} (${group.label}) printed`,
            );
          } else {
            console.error(
              `[Print] ❌ Slip ${i + 1} (${group.label}) failed:`,
              result.message,
            );
            allPrintedOk = false;
            failedGroups.push(group);
          }
        } catch (slipErr) {
          console.error(
            `[Print] ❌ Slip ${i + 1} (${group.label}) error:`,
            slipErr,
          );
          allPrintedOk = false;
          failedGroups.push(group);
        }
      }

      // ── If any slip failed, fallback to browser print for failed groups ──
      if (!allPrintedOk) {
        const groupsToFallback =
          failedGroups.length > 0 ? failedGroups : groups;
        console.warn(
          `[Print] Falling back to browser print for ${groupsToFallback.length} slip(s)`,
        );
        showToast(
          "Print Agent Issue",
          "Some slips couldn't print via agent. Opening browser print...",
          "destructive",
        );
        printBrowserFallback(groupsToFallback, sharedInfo);
      } else {
        console.log("[Print] ✅ All category slips printed successfully");
      }
    } catch (err) {
      console.error("[Print] Error:", err);
      showToast(
        "Print Error",
        "Print agent not running or printer offline. Opening browser print...",
        "destructive",
      );

      // Full fallback — build groups and open browser print for everything
      try {
        const now = new Date();
        const dd = String(now.getDate()).padStart(2, "0");
        const mm = String(now.getMonth() + 1).padStart(2, "0");
        const yyyy = now.getFullYear();
        const dateStr = `${dd}/${mm}/${yyyy}`;
        const timeStr = now
          .toLocaleTimeString("en-IN", {
            hour: "2-digit",
            minute: "2-digit",
            hour12: true,
          })
          .toUpperCase();
        const canteenName =
          canteens.find((c) => c.id === selectedCanteen)?.name || "Canteen";
        const cashierName =
          ((currentUserData as unknown as Record<string, unknown>)
            ?.fullName as string) ||
          currentUserData?.mobile ||
          "Staff";
        const overallGrandTotal = Number(payload?.totalAmount ?? cartTotal);
        const isCashPayment = [
          "cash",
          "cash_upi",
          "coupon_cash",
          "coupon_cash_upi",
        ].includes(paymentMethod);
        let paidThrough = "CASH";
        if (paymentMethod === "upi") paidThrough = "UPI";
        else if (paymentMethod === "coupon_only") paidThrough = "COUPON";
        else if (paymentMethod === "coupon_cash") paidThrough = "COUPON+CASH";
        else if (paymentMethod === "coupon_upi") paidThrough = "COUPON+UPI";
        else if (paymentMethod === "cash_upi") paidThrough = "CASH+UPI";
        else if (paymentMethod === "coupon_cash_upi")
          paidThrough = "COUPON+CASH+UPI";

        const groups = getReceiptGroups(cart);
        printBrowserFallback(groups, {
          orderId,
          canteenName,
          cashierName,
          dateStr,
          timeStr,
          paidThrough,
          isCashPayment,
          cashTendered,
          overallGrandTotal,
        });
      } catch (fallbackErr) {
        console.error("[Print] Fallback also failed:", fallbackErr);
      }
    }
  };

  // ─── Checkout ─────────────────────────────────────────

  const handlePrintBill = () => {
    if (cart.length === 0) {
      showToast("Cart Empty", "Add items to cart first", "destructive");
      return;
    }
    setPaymentOption(1);
    setCoupon60Count(0);
    setCoupon100Count(0);
    setCashAmount("");
    setUpiAmount("");
    setCouponPayRemainder(null);
    setPureCashOrUpi(null);
    setOrderComplete(false);
    setCompletedPaymentDetails("");
    resetDenoms();
    setSlipCount(1);
    setSlipAssignments({});
    // Counter default: option 1 = Cash; Staff default: option 1 = Coupon+Pay
    setPaymentOption(1);
    setIsCheckoutOpen(true);
  };

  // Derived coupon / payment calculations
  const totalCouponAmount = coupon60Count * 60 + coupon100Count * 100;
  const remainingAfterCoupon = Math.max(0, cartTotal - totalCouponAmount);
  const enteredCash = parseFloat(cashAmount) || 0;
  const enteredUpi = parseFloat(upiAmount) || 0;

  // Compute totalEntered based on selected option & tab
  const computeTotalEntered = (): number => {
    if (activeTab === "counter") {
      // Counter: 1=Cash, 2=UPI, 3=Mixed(Cash+UPI)
      // Cash & UPI both return cartTotal (denomination is optional helper)
      if (paymentOption === 1) return cartTotal;
      if (paymentOption === 2) return cartTotal; // UPI full
      return enteredCash + enteredUpi; // mixed
    }
    // Staff: 1=Coupon+Pay, 2=Cash/UPI, 3=Mixed
    if (paymentOption === 1) {
      if (totalCouponAmount <= 0) return 0;
      if (totalCouponAmount >= cartTotal) return totalCouponAmount;
      return totalCouponAmount + remainingAfterCoupon;
    }
    if (paymentOption === 2) {
      return pureCashOrUpi ? cartTotal : 0;
    }
    return totalCouponAmount + enteredCash + enteredUpi;
  };
  const totalEntered = computeTotalEntered();

  const handleSubmitOrder = async () => {
    if (!currentUserData) return;
    const userId =
      (currentUserData as any)?.id ||
      (currentUserData as any)?.userId ||
      (currentUserData as any)?.user_id;
    //if no user then show alert
    if (!userId) {
      setIsCheckoutOpen(false);
      showToast("User Not Found", "Please log in again.", "destructive");
      return;
    }

    if (activeTab === "counter") {
      // === Counter Option 1: Cash — denomination is optional ===
      // === Counter Option 2: UPI — no extra validation ===
      // === Counter Option 3: Mixed Cash+UPI ===
      if (paymentOption === 3) {
        const mixedTotal = enteredCash + enteredUpi;
        if (Math.abs(mixedTotal - cartTotal) > 0.01) {
          showToast(
            "Amount Mismatch",
            `Total entered (₹${mixedTotal.toFixed(2)}) ≠ bill (₹${cartTotal.toFixed(2)}).`,
            "destructive",
          );
          return;
        }
      }
    } else {
      // === Staff Option 1 validation: Coupon+Pay ===
      if (paymentOption === 1) {
        if (totalCouponAmount <= 0) {
          showToast("No Coupons", "Add at least one coupon.", "destructive");
          return;
        }
        if (totalCouponAmount > cartTotal) {
          showToast(
            "Too Many Coupons",
            `Coupon total (₹${totalCouponAmount}) exceeds bill (₹${cartTotal.toFixed(2)}).`,
            "destructive",
          );
          return;
        }
        if (totalCouponAmount < cartTotal && !couponPayRemainder) {
          showToast(
            "Select Payment",
            "Select Cash or UPI for the remaining amount.",
            "destructive",
          );
          return;
        }
      }
      // === Staff Option 2: Cash/UPI ===
      if (paymentOption === 2) {
        if (!pureCashOrUpi) {
          showToast("Select Payment", "Select Cash or UPI.", "destructive");
          return;
        }
        // Cash denomination is optional — no mandatory check
      }
      // === Staff Option 3: Mixed ===
      if (paymentOption === 3) {
        if (totalCouponAmount > cartTotal) {
          showToast(
            "Too Many Coupons",
            `Coupon total (₹${totalCouponAmount}) exceeds bill (₹${cartTotal.toFixed(2)}).`,
            "destructive",
          );
          return;
        }
        const mixedTotal = totalCouponAmount + enteredCash + enteredUpi;
        if (Math.abs(mixedTotal - cartTotal) > 0.01) {
          showToast(
            "Amount Mismatch",
            `Total entered (₹${mixedTotal.toFixed(2)}) ≠ bill (₹${cartTotal.toFixed(2)}).`,
            "destructive",
          );
          return;
        }
      }
    }

    setIsProcessing(true);

    // Build payment method & details
    let paymentMethod = "";
    let paymentDetails = "";
    let cashVal = 0;
    let upiVal = 0;
    const couponVal = totalCouponAmount;

    if (activeTab === "counter") {
      // Counter: 1=Cash(denom), 2=UPI, 3=Mixed(Cash+UPI)
      if (paymentOption === 1) {
        cashVal = cartTotal;
        paymentMethod = "cash";
        paymentDetails = `Cash ₹${cartTotal.toFixed(2)}${changeAmount > 0 ? ` (Change ₹${changeAmount.toFixed(2)})` : ""}`;
      } else if (paymentOption === 2) {
        upiVal = cartTotal;
        paymentMethod = "upi";
        paymentDetails = `UPI ₹${cartTotal.toFixed(2)}`;
      } else {
        cashVal = enteredCash;
        upiVal = enteredUpi;
        paymentMethod = "cash_upi";
        paymentDetails = `Cash ₹${cashVal.toFixed(2)} + UPI ₹${upiVal.toFixed(2)}`;
      }
    } else if (paymentOption === 1) {
      if (totalCouponAmount >= cartTotal) {
        paymentMethod = "coupon_only";
        paymentDetails = `Coupon ₹${couponVal}`;
      } else if (couponPayRemainder === "cash") {
        cashVal = remainingAfterCoupon;
        paymentMethod = "coupon_cash";
        paymentDetails = `Coupon ₹${couponVal} + Cash ₹${cashVal.toFixed(2)}`;
      } else {
        upiVal = remainingAfterCoupon;
        paymentMethod = "coupon_upi";
        paymentDetails = `Coupon ₹${couponVal} + UPI ₹${upiVal.toFixed(2)}`;
      }
    } else if (paymentOption === 2) {
      if (pureCashOrUpi === "cash") {
        cashVal = cartTotal;
        paymentMethod = "cash";
        paymentDetails = `Cash ₹${cartTotal.toFixed(2)}`;
      } else {
        upiVal = cartTotal;
        paymentMethod = "upi";
        paymentDetails = `UPI ₹${cartTotal.toFixed(2)}`;
      }
    } else {
      // Staff Option 3: mixed
      cashVal = enteredCash;
      upiVal = enteredUpi;
      const hasCoupon = couponVal > 0;
      const hasCash = cashVal > 0;
      const hasUpi = upiVal > 0;

      if (hasCoupon && !hasCash && !hasUpi) {
        paymentMethod = "coupon_only";
        paymentDetails = `Coupon ₹${couponVal}`;
      } else if (!hasCoupon && hasCash && !hasUpi) {
        paymentMethod = "cash";
        paymentDetails = `Cash ₹${cashVal.toFixed(2)}`;
      } else if (!hasCoupon && !hasCash && hasUpi) {
        paymentMethod = "upi";
        paymentDetails = `UPI ₹${upiVal.toFixed(2)}`;
      } else if (hasCoupon && hasCash && !hasUpi) {
        paymentMethod = "coupon_cash";
        paymentDetails = `Coupon ₹${couponVal} + Cash ₹${cashVal.toFixed(2)}`;
      } else if (hasCoupon && !hasCash && hasUpi) {
        paymentMethod = "coupon_upi";
        paymentDetails = `Coupon ₹${couponVal} + UPI ₹${upiVal.toFixed(2)}`;
      } else if (!hasCoupon && hasCash && hasUpi) {
        paymentMethod = "cash_upi";
        paymentDetails = `Cash ₹${cashVal.toFixed(2)} + UPI ₹${upiVal.toFixed(2)}`;
      } else {
        paymentMethod = "coupon_cash_upi";
        paymentDetails = `Coupon ₹${couponVal} + Cash ₹${cashVal.toFixed(2)} + UPI ₹${upiVal.toFixed(2)}`;
      }
    }

    const orderedItems = cart.filter((ci) => ci.quantity > 0);

    // cashTendered for receipt: only relevant for cash-based payments
    const isCashInvolved =
      paymentMethod === "cash" ||
      paymentMethod === "cash_upi" ||
      paymentMethod === "coupon_cash" ||
      paymentMethod === "coupon_cash_upi";
    const cashTendered = isCashInvolved ? totalCashFromDenoms || cashVal : 0;
    console.log("currentUserData", currentUserData);
    console.log("orderedItemsbbu", orderedItems);
    const body: CreateOrderPayload = {
      userId,
      mobileNumber: "0000000000",
      createdBy: userId,
      canteenId: selectedCanteen!,
      items: orderedItems.map((ci) => ({
        itemId: ci.item.id,
        quantity: ci.quantity,
        price: Number(activeTab === "counter" ? ci.item.price : (ci.item.staffPrice ?? ci.item.price)) || 0,
      })),
      totalAmount: cartTotal,
      payment: {
        payment_status: "success",
        amount: cartTotal,
        payment_method:
          paymentMethod as CreateOrderPayload["payment"]["payment_method"],
        ...(couponVal > 0 && {
          coupon_amount: couponVal,
          coupon60Count,
          coupon60Amount: coupon60Count * 60,
          coupon100Count,
          coupon100Amount: coupon100Count * 100,
        }),
        ...(cashVal > 0 && { cash: cashVal }),
        ...(upiVal > 0 && { upi: upiVal }),
      },
    };

    try {
      console.log("bodyboom", body);
      // Always save to local IndexedDB first (offline-first)
      const result = await createOrder(body);
      console.log("Order creation result:", result);

      if (result.success) {
        // Use the full orderNo as-is for printing (e.g. "44-260316-1")
        const orderId = String(result.orderNo || "");

        // Print receipt
        printThermalReceipt(
          body as unknown as Record<string, unknown>,
          paymentMethod,
          orderId,
          cashTendered,
        );

        // Immediately push to server if online (don't wait for 5-min interval)
        console.log("await checkInternet()", await checkInternet());
        if (await checkInternet()) {
          pushUnsyncedOrders().catch((err) =>
            console.warn(
              "⚠️ Immediate order sync failed, will retry in background:",
              err,
            ),
          );
        }

        

        setIsProcessing(false);
        showToast("Success", `Order completed! ${paymentDetails}`, "success");
        clearCart();
        setIsCheckoutOpen(false);
        setOrderComplete(false);
        setActiveTab("counter");
        setPaymentOption(1);
        setCoupon60Count(0);
        setCoupon100Count(0);
        setCashAmount("");
        setUpiAmount("");
        setCouponPayRemainder(null);
        setPureCashOrUpi(null);
        setCompletedPaymentDetails("");
        resetDenoms();
        setSlipCount(1);
        setSlipAssignments({});
      } else {
        setIsProcessing(false);
        showToast(
          "Error",
          result.message || "Failed to create order.",
          "destructive",
        );
      }
    } catch (error) {
      console.error("Error creating order:", error);
      setIsProcessing(false);
      showToast(
        "Error",
        "Failed to create order. Please try again.",
        "destructive",
      );
    }
  };

  const handleCloseCheckout = () => {
    if (orderComplete) {
      clearCart();
    }
    setIsCheckoutOpen(false);
    setOrderComplete(false);
    setPaymentOption(1);
    setCoupon60Count(0);
    setCoupon100Count(0);
    setCashAmount("");
    setUpiAmount("");
    setCouponPayRemainder(null);
    setPureCashOrUpi(null);
    setCompletedPaymentDetails("");
    resetDenoms();
    setSlipCount(1);
    setSlipAssignments({});
  };

  // ─── Handlers ─────────────────────────────────────────

  const handleCategoryClick = (name: string) =>
    setSelectedCategory(name.toLowerCase());

  // ─── Render ───────────────────────────────────────────

  return (
    <div className="space-y-0 pb-28">
      {/* ── Top Bar: Counter / Staff tabs + Favourite toggle + Canteen selector ── */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-3 border-b">
        {/* Counter / Staff / Favourite toggle */}
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-0 rounded-lg border overflow-hidden">
            <button
              onClick={() => {
                setActiveTab("counter");
                setPaymentOption(1);
              }}
              className={`px-6 py-2 text-sm font-semibold transition-all ${
                activeTab === "counter"
                  ? "bg-primary text-primary-foreground"
                  : "bg-background text-muted-foreground hover:bg-muted"
              }`}
            >
              Counter
            </button>
            <button
              onClick={() => {
                setActiveTab("staff");
                setPaymentOption(1);
              }}
              className={`px-6 py-2 text-sm font-semibold transition-all ${
                activeTab === "staff"
                  ? "bg-primary text-primary-foreground"
                  : "bg-background text-muted-foreground hover:bg-muted"
              }`}
            >
              Staff
            </button>
          </div>

          {/* Favourite toggle */}
          <button
            onClick={() => setShowFavourites((v) => !v)}
            title={showFavourites ? "Hide Favourites" : "Show Favourites"}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-lg border text-sm font-semibold transition-all ${
              showFavourites
                ? "bg-yellow-400 text-yellow-900 border-yellow-400 shadow-sm"
                : "bg-background text-muted-foreground border-border hover:bg-muted"
            }`}
          >
            <span className="text-base leading-none">
              {showFavourites ? "★" : "☆"}
            </span>
            Favourites
          </button>
        </div>

        {/* Right side: Canteen Selector + Printer Settings */}
        <div className="flex gap-3 items-center flex-wrap">
          <Select
            value={selectedCanteen ? String(selectedCanteen) : ""}
            onValueChange={(v) => setSelectedCanteen(Number(v))}
            disabled={canteens.length === 0}
          >
            <SelectTrigger className="w-52">
              <SelectValue
                placeholder={
                  canteens.length === 0
                    ? "Loading canteens..."
                    : "Select Canteen"
                }
              />
            </SelectTrigger>
            <SelectContent>
              {canteens.length === 0 ? (
                <SelectItem value="loading" disabled>
                  Loading...
                </SelectItem>
              ) : (
                canteens.map((c) => (
                  <SelectItem key={c.id} value={String(c.id)}>
                    {c.name}
                  </SelectItem>
                ))
              )}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* ── Main content: Left categories sidebar + Right items area ── */}
      <div
        className="flex gap-3 pt-2"
        style={{ minHeight: "calc(100vh - 140px)" }}
      >
        {/* ── Left Sidebar: Categories (vertical scroll) ── */}
        <div
          ref={categoryScrollRef}
          className="flex-shrink-0 w-36 border-r pr-2 overflow-y-auto space-y-1.5 sticky top-0 self-start"
          style={{ maxHeight: "calc(100vh - 160px)" }}
        >
          <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-1 px-1">
            Categories
          </p>
          {updatedCategories.map((category) => (
            <button
              key={category.id}
              onClick={() => handleCategoryClick(category.name)}
              className={`w-full text-left px-3 py-2 rounded-lg text-xs font-medium border transition-all truncate ${
                category.active
                  ? "bg-primary text-primary-foreground border-primary shadow-md"
                  : "bg-background text-foreground border-border hover:bg-muted"
              }`}
            >
              {category.name}
              <span className="ml-1 opacity-60">({category.count})</span>
            </button>
          ))}
        </div>

        {/* ── Right side: Search + Items Grid ── */}
        <div className="flex-1 min-w-0">
          {/* ── Search + status ───────────────────────────── */}
          <div className="pb-2">
            <div className="flex items-center gap-4">
              <div className="relative flex-1 max-w-md">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <input
                  type="text"
                  placeholder="Search items by name or description..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-10 py-2 rounded-lg border border-input bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery("")}
                    className="absolute right-3 top-1/2 transform -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    aria-label="Clear search"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
              <p className="text-xs text-muted-foreground">
                {searchQuery.trim() ? (
                  <>
                    Searching across <strong>all categories</strong>
                  </>
                ) : (
                  <>
                    Showing:{" "}
                    <strong>
                      {updatedCategories.find((c) => c.active)?.name || "Home"}
                    </strong>
                  </>
                )}
              </p>
            </div>
          </div>

          {/* ── Items Grid ────────────────────── */}
          <div className="pt-1">
            {filteredMenuItems.length > 0 ? (
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7 gap-2">
                {filteredMenuItems.map((item) => {
                  const qty = getCartQty(item.id);
                  const displayPrice = getItemPrice(item);
                  const isFav = favouriteIds.has(item.id);
                  return (
                    <Card
                      key={item.id}
                      className="hover:shadow-md transition-all group cursor-pointer"
                      onClick={() => addToCart(item)}
                    >
                      <CardContent className="p-0">
                        <div
                          className="relative overflow-hidden rounded-t-lg"
                          style={{ paddingBottom: "55%" }}
                        >
                          <img
                            src={item.image || "/placeholder.jpg"}
                            alt={item.name}
                            className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform"
                          />
                          {/* Favourite button */}
                          <button
                            onClick={(e) => toggleFavourite(item, e)}
                            className={`absolute top-1 right-1 h-5 w-5 rounded-full flex items-center justify-center text-[10px] shadow transition-all ${
                              isFav
                                ? "bg-yellow-400 text-yellow-900"
                                : "bg-black/40 text-white hover:bg-yellow-400 hover:text-yellow-900"
                            }`}
                            title={
                              isFav
                                ? "Remove from favourites"
                                : "Add to favourites"
                            }
                          >
                            {isFav ? "★" : "☆"}
                          </button>
                        </div>
                        <div className="p-1.5">
                          <h3 className="font-semibold text-[11px] leading-tight line-clamp-1">
                            {item.name}
                          </h3>
                          <p className="text-[9px] text-muted-foreground mt-0.5 line-clamp-1">
                            {item.categoryName}
                          </p>
                          <div className="flex justify-between items-center mt-1">
                            <span className="text-xs font-bold text-primary">
                              ₹{displayPrice.toFixed(0)}
                            </span>
                            <span
                              className={`text-[8px] font-bold px-1 py-0.5 rounded h-3.5 inline-flex items-center ${
                                item.foodType === "veg"
                                  ? "bg-green-500 text-white"
                                  : "bg-red-500 text-white"
                              }`}
                            >
                              {item.foodType === "veg" ? "V" : "NV"}
                            </span>
                          </div>

                          {/* Add / Qty controls */}
                          <div
                            className="mt-1"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {qty === 0 ? (
                              <Button
                                size="sm"
                                variant="outline"
                                className="w-full h-6 text-[10px] bg-transparent border-border hover:bg-muted"
                                onClick={() => addToCart(item)}
                              >
                                <Plus className="h-2.5 w-2.5 mr-0.5" />
                                Add
                              </Button>
                            ) : (
                              <div className="flex items-center justify-between bg-muted rounded-md px-1 py-0">
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  className="h-5 w-5"
                                  onClick={() => updateCartQty(item.id, -1)}
                                >
                                  <Minus className="h-2.5 w-2.5" />
                                </Button>
                                <span className="font-bold text-[11px]">
                                  {qty}
                                </span>
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  className="h-5 w-5"
                                  onClick={() => updateCartQty(item.id, 1)}
                                >
                                  <Plus className="h-2.5 w-2.5" />
                                </Button>
                              </div>
                            )}
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            ) : (
              <div className="text-center py-12">
                <h3 className="text-lg font-semibold">No items found</h3>
                <p className="text-muted-foreground mt-1">
                  Select a canteen to view items
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── Floating Cart Bar (visible only when cart has items) ── */}
      {cartItemCount > 0 && (
        <div className="fixed bottom-0 left-0 right-0 z-40 px-4 pb-4 pointer-events-none">
          <div className="max-w-4xl mx-auto pointer-events-auto">
            <div
              className="rounded-2xl shadow-2xl flex items-center justify-between px-5 py-3 gap-4"
              style={{
                background: "rgba(255, 255, 255, 0.15)",
                backdropFilter: "blur(16px)",
                WebkitBackdropFilter: "blur(16px)",
                border: "1px solid rgba(255, 255, 255, 0.3)",
                boxShadow: "0 8px 32px rgba(0, 0, 0, 0.18)",
              }}
            >
              <div className="flex items-center gap-3">
                <div
                  className="rounded-full h-9 w-9 flex items-center justify-center font-bold text-lg"
                  style={{
                    background: "rgba(255,255,255,0.25)",
                    color: "inherit",
                  }}
                >
                  {cartItemCount}
                </div>
                <div>
                  <p className="text-xs opacity-70">
                    {cartItemCount} item{cartItemCount !== 1 ? "s" : ""} in cart
                  </p>
                  <p className="font-bold text-lg leading-tight">
                    ₹{cartTotal.toFixed(2)}
                  </p>
                </div>
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-10 bg-white/20 hover:bg-white/30 border-white/40 backdrop-blur-sm"
                  onClick={() => setIsCartOpen(true)}
                >
                  <ShoppingCart className="h-4 w-4 mr-1" />
                  View Cart
                </Button>
                <Button
                  size="sm"
                  className="h-10 bg-primary hover:bg-primary/90 font-bold shadow-lg"
                  onClick={handlePrintBill}
                >
                  <Printer className="h-4 w-4 mr-1" />
                  Pay &amp; Print
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Cart Drawer (Dialog) ───────────────────────── */}
      <Dialog open={isCartOpen} onOpenChange={setIsCartOpen}>
        <DialogContent className="sm:max-w-lg max-h-[85vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShoppingCart className="h-5 w-5" />
              Cart ({cartItemCount} item{cartItemCount !== 1 && "s"})
            </DialogTitle>
          </DialogHeader>

          {cart.length === 0 ? (
            <div className="flex-1 flex items-center justify-center py-12">
              <div className="text-center">
                <ShoppingCart className="h-12 w-12 mx-auto text-muted-foreground mb-3" />
                <p className="text-muted-foreground">Your cart is empty</p>
              </div>
            </div>
          ) : (
            <>
              <div className="flex-1 overflow-y-auto space-y-3 pr-1">
                {cart.map((ci) => (
                  <div
                    key={ci.item.id}
                    className="flex items-center gap-3 p-3 rounded-lg border"
                  >
                    <img
                      src={ci.item.image || "/placeholder.jpg"}
                      alt={ci.item.name}
                      className="w-14 h-14 rounded-lg object-cover flex-shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <h4 className="font-semibold truncate">{ci.item.name}</h4>
                      <p className="text-sm text-muted-foreground">
                        ₹{getItemPrice(ci.item).toFixed(2)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        size="icon"
                        variant="outline"
                        className="h-7 w-7"
                        onClick={() => updateCartQty(ci.item.id, -1)}
                      >
                        <Minus className="h-3 w-3" />
                      </Button>
                      <span className="font-bold w-6 text-center">
                        {ci.quantity}
                      </span>
                      <Button
                        size="icon"
                        variant="outline"
                        className="h-7 w-7"
                        onClick={() => updateCartQty(ci.item.id, 1)}
                      >
                        <Plus className="h-3 w-3" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7 text-destructive"
                        onClick={() => removeFromCart(ci.item.id)}
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Cart footer */}
              <div className="border-t pt-4 space-y-3">
                <div className="flex justify-between items-center text-lg font-bold">
                  <span>Total</span>
                  <span className="flex items-center">
                    <IndianRupee className="w-5 h-5" />
                    {cartTotal.toFixed(2)}
                  </span>
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    className="flex-1"
                    onClick={clearCart}
                  >
                    Clear Cart
                  </Button>
                  <Button
                    className="flex-1 bg-gradient-primary"
                    onClick={() => {
                      setIsCartOpen(false);
                      handlePrintBill();
                    }}
                  >
                    <Printer className="h-4 w-4 mr-2" />
                    Print Bill
                  </Button>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* ── Checkout / Print Bill Modal ────────────────── */}
      <Dialog open={isCheckoutOpen} onOpenChange={handleCloseCheckout}>
        <DialogContent className="sm:max-w-2xl max-h-[92vh] flex flex-col overflow-hidden">
          <DialogHeader>
            <DialogTitle className="text-xl">
              {orderComplete ? "✅ Order Complete" : "💳 Payment"}
            </DialogTitle>
          </DialogHeader>

          {!orderComplete ? (
            <div className="flex flex-col flex-1 min-h-0">
              <div className="flex-1 overflow-y-auto space-y-5 pr-1">
                {/* ── Order Summary ──────────────────────────── */}
                <div className="rounded-lg border p-4 space-y-2 max-h-48 overflow-y-auto">
                  {cart.map((ci) => (
                    <div
                      key={ci.item.id}
                      className="flex justify-between text-sm"
                    >
                      <span>
                        {ci.item.name} × {ci.quantity}
                      </span>
                      <span className="font-medium">
                        ₹{(getItemPrice(ci.item) * ci.quantity).toFixed(2)}
                      </span>
                    </div>
                  ))}
                  <div className="border-t pt-2 flex justify-between font-bold text-lg">
                    <span>Total</span>
                    <span className="flex items-center text-primary">
                      <IndianRupee className="w-5 h-5" />
                      {cartTotal.toFixed(2)}
                    </span>
                  </div>
                </div>

                {/* ── Payment Option Tabs (tab-aware) ───────── */}
                <div className="grid grid-cols-3 gap-2">
                  {(activeTab === "counter"
                    ? [
                        {
                          id: 1 as const,
                          label: "💵 Cash",
                          desc: "Denomination calculator",
                        },
                        {
                          id: 2 as const,
                          label: "📱 UPI",
                          desc: "Full amount",
                        },
                        {
                          id: 3 as const,
                          label: "🔀 Mixed",
                          desc: "Cash + UPI",
                        },
                      ]
                    : [
                        {
                          id: 1 as const,
                          label: "🎟️ Coupon + Pay",
                          desc: "Coupons + Cash/UPI",
                        },
                        {
                          id: 2 as const,
                          label: "💵 Cash / UPI",
                          desc: "Full amount",
                        },
                        {
                          id: 3 as const,
                          label: "🔀 Mixed",
                          desc: "Custom split",
                        },
                      ]
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      onClick={() => {
                        setPaymentOption(opt.id);
                        setCoupon60Count(0);
                        setCoupon100Count(0);
                        setCashAmount("");
                        setUpiAmount("");
                        setCouponPayRemainder(null);
                        setPureCashOrUpi(null);
                        resetDenoms();
                      }}
                      className={`rounded-lg border-2 p-3 text-center transition-all ${
                        paymentOption === opt.id
                          ? "border-primary bg-primary/10 shadow-sm"
                          : "border-muted hover:border-primary/40"
                      }`}
                    >
                      <p className="font-semibold text-sm">{opt.label}</p>
                      <p className="text-[11px] text-muted-foreground mt-0.5">
                        {opt.desc}
                      </p>
                    </button>
                  ))}
                </div>

                {/* ══════════════════════════════════════════════
                   COUNTER — Option 1: Cash with denomination calculator
                 ══════════════════════════════════════════════ */}
                {activeTab === "counter" && paymentOption === 1 && (
                  <div className="space-y-4 rounded-lg border p-4">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                        Select Notes / Coins Given
                      </p>
                      <button
                        className="text-xs text-muted-foreground underline"
                        onClick={resetDenoms}
                      >
                        Reset
                      </button>
                    </div>
                    <div className="grid grid-cols-5 gap-2">
                      {DENOMINATIONS.map((d) => (
                        <div
                          key={d}
                          className="flex flex-col items-center gap-1"
                        >
                          <button
                            onClick={() => updateDenom(d, 1)}
                            className={`w-full rounded-lg border-2 py-2 text-sm font-bold transition-all ${
                              (denomCounts[d] || 0) > 0
                                ? "border-primary bg-primary/10 text-primary"
                                : "border-border hover:border-primary/50"
                            }`}
                          >
                            ₹{d >= 1000 ? `${d / 1000}k` : d}
                          </button>
                          {(denomCounts[d] || 0) > 0 && (
                            <div className="flex items-center gap-1">
                              <button
                                onClick={() => updateDenom(d, -1)}
                                className="h-5 w-5 rounded-full bg-muted flex items-center justify-center text-xs font-bold"
                              >
                                −
                              </button>
                              <span className="text-xs font-bold w-4 text-center">
                                {denomCounts[d]}
                              </span>
                              <button
                                onClick={() => updateDenom(d, 1)}
                                className="h-5 w-5 rounded-full bg-muted flex items-center justify-center text-xs font-bold"
                              >
                                +
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                    {/* Summary */}
                    <div className="rounded-lg bg-muted/60 p-3 space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span>Bill Amount</span>
                        <span className="font-bold text-primary">
                          ₹{cartTotal.toFixed(2)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>Cash Given</span>
                        <span
                          className={`font-bold ${totalCashFromDenoms >= cartTotal ? "text-green-600" : "text-orange-500"}`}
                        >
                          ₹{totalCashFromDenoms.toFixed(2)}
                        </span>
                      </div>
                      {totalCashFromDenoms >= cartTotal && (
                        <div className="flex justify-between border-t pt-2 text-base font-bold text-green-600">
                          <span>💰 Change to Return</span>
                          <span>₹{changeAmount.toFixed(2)}</span>
                        </div>
                      )}
                      {totalCashFromDenoms > 0 &&
                        totalCashFromDenoms < cartTotal && (
                          <p className="text-orange-500 text-xs">
                            ⚠ Short by ₹
                            {(cartTotal - totalCashFromDenoms).toFixed(2)}
                          </p>
                        )}
                    </div>
                  </div>
                )}

                {/* COUNTER — Option 2: UPI */}
                {activeTab === "counter" && paymentOption === 2 && (
                  <div className="rounded-lg border p-4 space-y-3">
                    <p className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                      UPI Payment
                    </p>
                    <div className="rounded-lg bg-green-50 dark:bg-green-950/30 p-4 text-center">
                      <p className="text-2xl font-bold text-green-700 dark:text-green-400">
                        ₹{cartTotal.toFixed(2)}
                      </p>
                      <p className="text-sm text-muted-foreground mt-1">
                        Full amount via UPI
                      </p>
                    </div>
                  </div>
                )}

                {/* COUNTER — Option 3: Mixed Cash + UPI */}
                {activeTab === "counter" && paymentOption === 3 && (
                  <div className="rounded-lg border p-4 space-y-3">
                    <p className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                      Cash + UPI Split
                    </p>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-xs text-muted-foreground mb-1 block">
                          💵 Cash (₹)
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          placeholder="0"
                          value={cashAmount}
                          onChange={(e) => setCashAmount(e.target.value)}
                          className="w-full rounded-md border px-3 py-2.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary text-gray-900"
                        />
                      </div>
                      <div>
                        <label className="text-xs text-muted-foreground mb-1 block">
                          📱 UPI (₹)
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          placeholder="0"
                          value={upiAmount}
                          onChange={(e) => setUpiAmount(e.target.value)}
                          className="w-full rounded-md border px-3 py-2.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary text-gray-900"
                        />
                      </div>
                    </div>
                    <div className="rounded-lg bg-muted/60 p-3 text-sm">
                      <div className="flex justify-between font-bold">
                        <span>Total Entered</span>
                        <span
                          className={
                            enteredCash + enteredUpi === cartTotal
                              ? "text-green-600"
                              : "text-red-500"
                          }
                        >
                          ₹{(enteredCash + enteredUpi).toFixed(2)} / ₹
                          {cartTotal.toFixed(2)}
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {/* ══════════════════════════════════════════════
                   STAFF — Option 1: Coupon + Cash/UPI
                 ══════════════════════════════════════════════ */}
                {activeTab === "staff" && paymentOption === 1 && (
                  <div className="space-y-4 rounded-lg border p-4">
                    <p className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                      Step 1 — Select Coupons
                    </p>
                    <div className="flex items-center justify-between">
                      <span className="font-medium">🎟️ ₹60 Coupon</span>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="icon"
                          className="h-8 w-8"
                          disabled={coupon60Count <= 0}
                          onClick={() =>
                            setCoupon60Count(Math.max(0, coupon60Count - 1))
                          }
                        >
                          <Minus className="h-4 w-4" />
                        </Button>
                        <span className="w-8 text-center font-bold text-lg">
                          {coupon60Count}
                        </span>
                        <Button
                          variant="outline"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() => setCoupon60Count(coupon60Count + 1)}
                        >
                          <Plus className="h-4 w-4" />
                        </Button>
                        {coupon60Count > 0 && (
                          <Badge variant="secondary" className="ml-2">
                            ₹{coupon60Count * 60}
                          </Badge>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="font-medium">🎟️ ₹100 Coupon</span>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="icon"
                          className="h-8 w-8"
                          disabled={coupon100Count <= 0}
                          onClick={() =>
                            setCoupon100Count(Math.max(0, coupon100Count - 1))
                          }
                        >
                          <Minus className="h-4 w-4" />
                        </Button>
                        <span className="w-8 text-center font-bold text-lg">
                          {coupon100Count}
                        </span>
                        <Button
                          variant="outline"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() => setCoupon100Count(coupon100Count + 1)}
                        >
                          <Plus className="h-4 w-4" />
                        </Button>
                        {coupon100Count > 0 && (
                          <Badge variant="secondary" className="ml-2">
                            ₹{coupon100Count * 100}
                          </Badge>
                        )}
                      </div>
                    </div>
                    {totalCouponAmount > 0 && (
                      <div className="rounded-lg bg-muted/60 p-3 text-sm space-y-1">
                        <div className="flex justify-between">
                          <span>Coupons Total</span>
                          <span className="font-bold">
                            ₹{totalCouponAmount}
                          </span>
                        </div>
                        {totalCouponAmount < cartTotal && (
                          <div className="flex justify-between text-orange-600">
                            <span>Remaining</span>
                            <span className="font-bold">
                              ₹{remainingAfterCoupon.toFixed(2)}
                            </span>
                          </div>
                        )}
                        {totalCouponAmount >= cartTotal && (
                          <p className="text-green-600 font-semibold text-xs">
                            ✅ Fully covered by coupons!
                          </p>
                        )}
                      </div>
                    )}
                    {totalCouponAmount > 0 && totalCouponAmount < cartTotal && (
                      <>
                        <p className="text-sm font-semibold text-muted-foreground uppercase tracking-wide pt-2">
                          Step 2 — Pay Remaining ₹
                          {remainingAfterCoupon.toFixed(2)}
                        </p>
                        <div className="grid grid-cols-2 gap-3">
                          <Button
                            variant={
                              couponPayRemainder === "cash"
                                ? "default"
                                : "outline"
                            }
                            className={`h-14 text-base ${couponPayRemainder === "cash" ? "ring-2 ring-primary" : ""}`}
                            onClick={() => setCouponPayRemainder("cash")}
                          >
                            💵 Cash
                          </Button>
                          <Button
                            variant={
                              couponPayRemainder === "upi"
                                ? "default"
                                : "outline"
                            }
                            className={`h-14 text-base ${couponPayRemainder === "upi" ? "ring-2 ring-primary" : ""}`}
                            onClick={() => setCouponPayRemainder("upi")}
                          >
                            📱 UPI
                          </Button>
                        </div>
                      </>
                    )}
                  </div>
                )}

                {/* STAFF — Option 2: Pure Cash / UPI */}
                {activeTab === "staff" && paymentOption === 2 && (
                  <div className="space-y-4 rounded-lg border p-4">
                    <p className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                      Select Payment Method
                    </p>
                    <div className="grid grid-cols-2 gap-4">
                      <Button
                        variant={
                          pureCashOrUpi === "cash" ? "default" : "outline"
                        }
                        className={`h-20 flex flex-col gap-1 text-lg ${pureCashOrUpi === "cash" ? "ring-2 ring-primary" : ""}`}
                        onClick={() => {
                          setPureCashOrUpi("cash");
                          resetDenoms();
                        }}
                      >
                        <IndianRupee className="h-6 w-6" />
                        <span className="font-semibold">💵 Cash</span>
                      </Button>
                      <Button
                        variant={
                          pureCashOrUpi === "upi" ? "default" : "outline"
                        }
                        className={`h-20 flex flex-col gap-1 text-lg ${pureCashOrUpi === "upi" ? "ring-2 ring-primary" : ""}`}
                        onClick={() => {
                          setPureCashOrUpi("upi");
                          resetDenoms();
                        }}
                      >
                        <span className="text-2xl">📱</span>
                        <span className="font-semibold">UPI</span>
                      </Button>
                    </div>

                    {/* Denomination calculator — only when Cash is selected */}
                    {pureCashOrUpi === "cash" && (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <p className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                            Select Notes / Coins Given
                          </p>
                          <button
                            className="text-xs text-muted-foreground underline"
                            onClick={resetDenoms}
                          >
                            Reset
                          </button>
                        </div>
                        <div className="grid grid-cols-5 gap-2">
                          {DENOMINATIONS.map((d) => (
                            <div
                              key={d}
                              className="flex flex-col items-center gap-1"
                            >
                              <button
                                onClick={() => updateDenom(d, 1)}
                                className={`w-full rounded-lg border-2 py-2 text-sm font-bold transition-all ${
                                  (denomCounts[d] || 0) > 0
                                    ? "border-primary bg-primary/10 text-primary"
                                    : "border-border hover:border-primary/50"
                                }`}
                              >
                                ₹{d >= 1000 ? `${d / 1000}k` : d}
                              </button>
                              {(denomCounts[d] || 0) > 0 && (
                                <div className="flex items-center gap-1">
                                  <button
                                    onClick={() => updateDenom(d, -1)}
                                    className="h-5 w-5 rounded-full bg-muted flex items-center justify-center text-xs font-bold"
                                  >
                                    −
                                  </button>
                                  <span className="text-xs font-bold w-4 text-center">
                                    {denomCounts[d]}
                                  </span>
                                  <button
                                    onClick={() => updateDenom(d, 1)}
                                    className="h-5 w-5 rounded-full bg-muted flex items-center justify-center text-xs font-bold"
                                  >
                                    +
                                  </button>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                        <div className="rounded-lg bg-muted/60 p-3 space-y-2 text-sm">
                          <div className="flex justify-between">
                            <span>Bill Amount</span>
                            <span className="font-bold text-primary">
                              ₹{cartTotal.toFixed(2)}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span>Cash Given</span>
                            <span
                              className={`font-bold ${totalCashFromDenoms >= cartTotal ? "text-green-600" : "text-orange-500"}`}
                            >
                              ₹{totalCashFromDenoms.toFixed(2)}
                            </span>
                          </div>
                          {totalCashFromDenoms >= cartTotal && (
                            <div className="flex justify-between border-t pt-2 text-base font-bold text-green-600">
                              <span>💰 Change to Return</span>
                              <span>₹{changeAmount.toFixed(2)}</span>
                            </div>
                          )}
                          {totalCashFromDenoms > 0 &&
                            totalCashFromDenoms < cartTotal && (
                              <p className="text-orange-500 text-xs">
                                ⚠ Short by ₹
                                {(cartTotal - totalCashFromDenoms).toFixed(2)}
                              </p>
                            )}
                        </div>
                      </div>
                    )}

                    {pureCashOrUpi === "upi" && (
                      <div className="rounded-lg bg-green-50 dark:bg-green-950/30 p-4 text-center">
                        <p className="text-2xl font-bold text-green-700 dark:text-green-400">
                          ₹{cartTotal.toFixed(2)}
                        </p>
                        <p className="text-sm text-muted-foreground mt-1">
                          Full amount via UPI
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {/* STAFF — Option 3: Mixed (Coupons + Cash + UPI) */}
                {activeTab === "staff" && paymentOption === 3 && (
                  <div className="space-y-4 rounded-lg border p-4">
                    <p className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                      Split Payment — Coupons + Cash + UPI
                    </p>
                    <div className="space-y-2">
                      <p className="text-xs font-medium text-muted-foreground">
                        Coupons
                      </p>
                      {[
                        {
                          count: coupon60Count,
                          setCount: setCoupon60Count,
                          val: 60,
                        },
                        {
                          count: coupon100Count,
                          setCount: setCoupon100Count,
                          val: 100,
                        },
                      ].map(({ count, setCount, val }) => (
                        <div
                          key={val}
                          className="flex items-center justify-between"
                        >
                          <span className="text-sm font-medium">🎟️ ₹{val}</span>
                          <div className="flex items-center gap-2">
                            <Button
                              variant="outline"
                              size="icon"
                              className="h-8 w-8"
                              disabled={count <= 0}
                              onClick={() => setCount(Math.max(0, count - 1))}
                            >
                              <Minus className="h-4 w-4" />
                            </Button>
                            <span className="w-8 text-center font-bold">
                              {count}
                            </span>
                            <Button
                              variant="outline"
                              size="icon"
                              className="h-8 w-8"
                              onClick={() => setCount(count + 1)}
                            >
                              <Plus className="h-4 w-4" />
                            </Button>
                            {count > 0 && (
                              <Badge variant="secondary">₹{count * val}</Badge>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="grid grid-cols-2 gap-3 pt-2">
                      <div>
                        <label className="text-xs text-muted-foreground mb-1 block">
                          💵 Cash (₹)
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          placeholder="0"
                          value={cashAmount}
                          onChange={(e) => setCashAmount(e.target.value)}
                          className="w-full rounded-md border px-3 py-2.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary text-black"
                        />
                      </div>
                      <div>
                        <label className="text-xs text-muted-foreground mb-1 block">
                          📱 UPI (₹)
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          placeholder="0"
                          value={upiAmount}
                          onChange={(e) => setUpiAmount(e.target.value)}
                          className="w-full rounded-md border px-3 py-2.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary text-black"
                        />
                      </div>
                    </div>
                    <div className="rounded-lg bg-muted/60 p-3 text-sm space-y-1">
                      {totalCouponAmount > 0 && (
                        <div className="flex justify-between">
                          <span>Coupons</span>
                          <span className="font-medium">
                            ₹{totalCouponAmount}
                          </span>
                        </div>
                      )}
                      {enteredCash > 0 && (
                        <div className="flex justify-between">
                          <span>Cash</span>
                          <span className="font-medium">
                            ₹{enteredCash.toFixed(2)}
                          </span>
                        </div>
                      )}
                      {enteredUpi > 0 && (
                        <div className="flex justify-between">
                          <span>UPI</span>
                          <span className="font-medium">
                            ₹{enteredUpi.toFixed(2)}
                          </span>
                        </div>
                      )}
                      <div className="border-t pt-1 flex justify-between font-bold">
                        <span>Total Entered</span>
                        <span
                          className={
                            totalCouponAmount + enteredCash + enteredUpi ===
                            cartTotal
                              ? "text-green-600"
                              : "text-red-500"
                          }
                        >
                          ₹
                          {(
                            totalCouponAmount +
                            enteredCash +
                            enteredUpi
                          ).toFixed(2)}{" "}
                          / ₹{cartTotal.toFixed(2)}
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {/* ══════════════════════════════════════════════
                   STAFF — Slip Configuration
                 ══════════════════════════════════════════════ */}
                {activeTab === "staff" && cart.length > 1 && (
                  <div className="space-y-4 rounded-lg border p-4">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                        📋 Configure Slips
                      </p>
                      {slipCount > 1 && (
                        <button
                          className="text-xs text-muted-foreground underline"
                          onClick={() => {
                            setSlipCount(1);
                            setSlipAssignments({});
                          }}
                        >
                          Reset to 1 slip
                        </button>
                      )}
                    </div>

                    {/* Step 1: How many slips? */}
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium">
                        How many slips?
                      </span>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="icon"
                          className="h-8 w-8"
                          disabled={slipCount <= 1}
                          onClick={() => {
                            const newCount = Math.max(1, slipCount - 1);
                            setSlipCount(newCount);
                            // Move items from removed slip to slip 1
                            setSlipAssignments((prev) => {
                              const next: Record<number, number> = {};
                              Object.entries(prev).forEach(([id, slip]) => {
                                next[Number(id)] = slip > newCount ? 1 : slip;
                              });
                              return next;
                            });
                          }}
                        >
                          <Minus className="h-4 w-4" />
                        </Button>
                        <span className="w-8 text-center font-bold text-lg">
                          {slipCount}
                        </span>
                        <Button
                          variant="outline"
                          size="icon"
                          className="h-8 w-8"
                          disabled={slipCount >= cart.length}
                          onClick={() => setSlipCount(slipCount + 1)}
                        >
                          <Plus className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>

                    {/* Step 2: Per-slip item selection */}
                    {slipCount > 1 && (
                      <div className="space-y-3">
                        <p className="text-xs font-medium text-muted-foreground">
                          Select items for each slip:
                        </p>

                        {Array.from({ length: slipCount }, (_, i) => i + 1).map(
                          (slipNum) => {
                            const slipItems = cart.filter(
                              (ci) =>
                                (slipAssignments[ci.item.id] || 1) === slipNum,
                            );
                            const slipTotal = slipItems.reduce(
                              (sum, ci) =>
                                sum + getItemPrice(ci.item) * ci.quantity,
                              0,
                            );

                            return (
                              <div
                                key={slipNum}
                                className="rounded-lg border-2 border-dashed p-3 space-y-2"
                                style={{
                                  borderColor:
                                    slipItems.length > 0
                                      ? "hsl(var(--primary) / 0.5)"
                                      : undefined,
                                }}
                              >
                                <div className="flex items-center justify-between">
                                  <span className="text-sm font-bold">
                                    🧾 Slip {slipNum}
                                  </span>
                                  <span className="text-xs font-medium text-muted-foreground">
                                    {slipItems.length} item
                                    {slipItems.length !== 1 ? "s" : ""} · ₹
                                    {slipTotal.toFixed(2)}
                                  </span>
                                </div>

                                {/* All cart items as toggleable chips for this slip */}
                                <div className="flex flex-wrap gap-1.5">
                                  {cart.map((ci) => {
                                    const assignedSlip =
                                      slipAssignments[ci.item.id] || 1;
                                    const isInThisSlip =
                                      assignedSlip === slipNum;

                                    return (
                                      <button
                                        key={ci.item.id}
                                        onClick={() => {
                                          if (!isInThisSlip) {
                                            setSlipAssignments((prev) => ({
                                              ...prev,
                                              [ci.item.id]: slipNum,
                                            }));
                                          }
                                        }}
                                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all ${
                                          isInThisSlip
                                            ? "bg-primary text-primary-foreground shadow-sm"
                                            : "bg-muted/50 text-muted-foreground border border-dashed border-border hover:border-primary/50 hover:bg-muted"
                                        }`}
                                      >
                                        {isInThisSlip && (
                                          <span className="text-[10px]">✓</span>
                                        )}
                                        {ci.item.name} × {ci.quantity}
                                        <span className="opacity-70">
                                          (₹
                                          {(
                                            getItemPrice(ci.item) * ci.quantity
                                          ).toFixed(0)}
                                          )
                                        </span>
                                      </button>
                                    );
                                  })}
                                </div>

                                {slipItems.length === 0 && (
                                  <p className="text-xs text-orange-500 italic">
                                    ⚠ No items — tap an item above to add it to
                                    this slip
                                  </p>
                                )}
                              </div>
                            );
                          },
                        )}

                        {/* Summary */}
                        <div className="rounded-lg bg-muted/60 p-3 text-sm space-y-1">
                          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">
                            Slip Summary
                          </p>
                          {Array.from(
                            { length: slipCount },
                            (_, i) => i + 1,
                          ).map((slipNum) => {
                            const slipItems = cart.filter(
                              (ci) =>
                                (slipAssignments[ci.item.id] || 1) === slipNum,
                            );
                            const slipTotal = slipItems.reduce(
                              (sum, ci) =>
                                sum + getItemPrice(ci.item) * ci.quantity,
                              0,
                            );
                            return (
                              <div
                                key={slipNum}
                                className="flex justify-between items-center"
                              >
                                <span>
                                  <span className="font-semibold">
                                    Slip {slipNum}:
                                  </span>{" "}
                                  <span className="text-muted-foreground">
                                    {slipItems.length === 0
                                      ? "(empty)"
                                      : slipItems
                                          .map((ci) => ci.item.name)
                                          .join(", ")}
                                  </span>
                                </span>
                                <span className="font-medium ml-2 whitespace-nowrap">
                                  ₹{slipTotal.toFixed(2)}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* ── Submit / Cancel (sticky bottom) ──────── */}
              <div className="flex gap-3 pt-3 pb-1 border-t mt-3 bg-background flex-shrink-0">
                <Button
                  variant="ghost"
                  className="flex-1 h-12"
                  onClick={handleCloseCheckout}
                  disabled={isProcessing}
                >
                  Cancel
                </Button>
                <Button
                  className="flex-1 h-12 bg-gradient-primary font-semibold text-base"
                  disabled={isProcessing || totalEntered === 0}
                  onClick={handleSubmitOrder}
                >
                  {isProcessing ? "Processing..." : "✅ Submit Order"}
                </Button>
              </div>

              {isProcessing && (
                <div className="absolute inset-0 bg-background/80 flex items-center justify-center rounded-lg z-10">
                  <div className="flex flex-col items-center gap-3">
                    <svg
                      className="animate-spin h-8 w-8 text-primary"
                      viewBox="0 0 24 24"
                    >
                      <circle
                        className="opacity-25"
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        strokeWidth="4"
                        fill="none"
                      />
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                      />
                    </svg>
                    <p className="font-semibold">Processing order...</p>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-col items-center py-6 gap-4">
              <div className="h-16 w-16 rounded-full bg-green-100 flex items-center justify-center">
                <svg
                  className="h-8 w-8 text-green-600"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={3}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M5 13l4 4L19 7"
                  />
                </svg>
              </div>
              <h3 className="text-xl font-bold text-green-600">
                Order Completed!
              </h3>
              <p className="text-muted-foreground text-center">
                {completedPaymentDetails}
              </p>
              <p className="font-semibold text-lg flex items-center">
                <IndianRupee className="w-4 h-4" />
                {cartTotal.toFixed(2)}
              </p>
              <Button
                className="w-full bg-gradient-primary mt-2"
                onClick={handleCloseCheckout}
              >
                Done
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* ── Toast ──────────────────────────────────────── */}
      {toast && (
        <div
          className={`fixed top-4 right-4 z-50 p-4 rounded-lg shadow-lg max-w-xs ${
            toast.variant === "destructive"
              ? "bg-red-500 text-white"
              : "bg-green-500 text-white"
          }`}
        >
          <h4 className="font-bold text-sm">{toast.title}</h4>
          <p className="text-xs mt-0.5">{toast.description}</p>
        </div>
      )}
    </div>
  );
};

export default StaffItemsList;
