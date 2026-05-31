// RestaurantManagerDashboard.tsx
import React, { useEffect, useState, useCallback, useRef } from "react";
import { useSelector } from "react-redux";
import { RefreshCw, ShoppingCart, IndianRupee, Calendar as CalendarIcon } from "lucide-react";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { format } from "date-fns";
import RestaurantTodaysOrders from "./RestaurantTodaysOrders";
import OrderDetailsModal from "@/common/OrderDetailsModal";
import { apiGet } from "@/api/apis";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";

type OrderItem = {
  id: string;
  name: string;
  quantity: number;
  price: number;
  image?: string;
  isVeg: boolean;
};

type OrderDetails = {
  orderId: string;
  customerNumber: string;
  restaurantInfo: string;
  amount: number;
  status: "Placed" | "Pending" | "Processing" | "Completed";
  time: string;
  customerName: string;
  deliveryAddress: string;
  paymentMethod: string;
  items: OrderItem[];
};

type ItemCount = {
  itemId: number;
  itemName: string;
  categoryName: string;
  foodType: string;
  image: string;
  counterPrice: number;
  counterQuantity: number;
  counterRevenue: number;
  staffPrice: number;
  staffQuantity: number;
  staffRevenue: number;
  totalQuantity: number;
  totalRevenue: number;
};

const RestaurantManagerDashboard: React.FC = () => {
  const [orders, setOrders] = useState<OrderDetails[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<OrderDetails | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [itemsCount, setItemsCount] = useState<ItemCount[]>([]);
  const [itemsTotalRevenue, setItemsTotalRevenue] = useState<number>(0);

  const [stats, setStats] = useState({
    totalRevenue: 0,
    totalOrders: 0,
    cash: 0,
    upi: 0,
    coupon60Count: 0,
    coupon60Amount: 0,
    coupon100Count: 0,
    coupon100Amount: 0
  });

  const currentUserData = useSelector((state: any) => state.currentUserData);

  const [canteens, setCanteens] = useState<Array<{ id: number; name: string }>>([]);
  const [selectedCanteen, setSelectedCanteen] = useState<number | null>(null);

  // Date range state
  const [dateRange, setDateRange] = useState<{
    from: Date | undefined;
    to: Date | undefined;
  }>({
    from: undefined,
    to: undefined,
  });

  // Refs for double-click detection
  const clickTimerRef = useRef<NodeJS.Timeout | null>(null);
  const lastClickedDayRef = useRef<Date | null>(null);

  // Set today on first load
  useEffect(() => {
    const today = new Date();
    const localToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    setDateRange({ from: localToday, to: localToday });
  }, []);

  // Cleanup timer on unmount
  useEffect(() => {
    return () => {
      if (clickTimerRef.current) clearTimeout(clickTimerRef.current);
    };
  }, []);

  // Fetch canteens
  const fetchCanteensForUser = useCallback(async () => {
    try {
      const userId = currentUserData?.id || currentUserData?.userId;
      if (!userId) return;

      const response = await apiGet(`/admin/getCanteensByUserId/${userId}`);
      const data = response.data?.data || response.data || [];
      const list = Array.isArray(data) ? data : [];

      const mapped = list.map((c: any) => ({
        id: Number(c.id || c.canteenId),
        name: c.name || "Unnamed Canteen",
      }));

      setCanteens(mapped);

      if (mapped.length > 0 && !selectedCanteen) {
        setSelectedCanteen(mapped[0].id);
      }
    } catch (error) {
      console.error("Failed to fetch canteens:", error);
    }
  }, [currentUserData, selectedCanteen]);

  const formatDateForAPI = (date: Date): string => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };

  // Fetch Orders
  const fetchOrders = useCallback(async () => {
    const canteenId = selectedCanteen || currentUserData?.canteenId;
    if (!canteenId || !dateRange.from || !dateRange.to) return;

    try {
      setIsRefreshing(true);

      const params = new URLSearchParams({
        startDate: formatDateForAPI(dateRange.from),
        endDate: formatDateForAPI(dateRange.to),
      }).toString();

      const response = await apiGet(
        `/orders/getallordersbycanteenId/${canteenId}?${params}`
      );

      if (response.status === 200 && response.data?.data?.orders) {
        const apiData = response.data.data;

        const formattedOrders: OrderDetails[] = apiData.orders.map((order: any) => ({
          orderId: order.orderId?.toString() || "N/A",
          customerNumber: order.user?.mobile || "N/A",
          restaurantInfo: order.canteenName || "Restaurant",
          amount: parseFloat(order.totalAmount || 0),
          status:
            order.orderStatus?.toLowerCase() === "pending"
              ? "Pending"
              : order.orderStatus?.toLowerCase() === "success"
              ? "Completed"
              : order.orderStatus?.toLowerCase() === "processing"
              ? "Processing"
              : "Placed",
          time: order.createdAt
            ? new Date(new Date(order.createdAt).getTime() + 5.5 * 60 * 60 * 1000)
                .toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: true })
            : "N/A",
          customerName: order.user?.name || "Guest",
          deliveryAddress: order.deliveryAddress || "Pickup",
          paymentMethod: order.payment?.method || "COD",
          items:
            order.items?.map((i: any) => ({
              id: i.orderItemId?.toString() || Math.random().toString(),
              name: i.itemName || "Unknown Item",
              quantity: i.quantity || 1,
              price: i.price || 0,
              image: i.image,
              isVeg: i.foodType?.toLowerCase() === "veg",
            })) || [],
        }));

        setOrders(formattedOrders);
        
        // Set items count data
        if (apiData.itemsCount && Array.isArray(apiData.itemsCount)) {
          setItemsCount(apiData.itemsCount);
        } else {
          setItemsCount([]);
        }
        
        // Set total revenue from API
        setItemsTotalRevenue(apiData.totalRevenue || 0);
      } else {
        setOrders([]);
        setItemsCount([]);
        setItemsTotalRevenue(0);
      }
    } catch (error) {
      console.error("Error fetching orders:", error);
      setOrders([]);
      setItemsCount([]);
      setItemsTotalRevenue(0);
    } finally {
      setIsRefreshing(false);
    }
  }, [selectedCanteen, currentUserData?.canteenId, dateRange]);

  // Fetch Stats
  const fetchDashboardStats = useCallback(async () => {
    const canteenId = selectedCanteen || currentUserData?.canteenId;
    if (!canteenId || !dateRange.from || !dateRange.to) return;

    try {
      const params = new URLSearchParams({
        startDate: formatDateForAPI(dateRange.from),
        endDate: formatDateForAPI(dateRange.to),
      }).toString();

      const response = await apiGet(`/orders/order-stats/${canteenId}?${params}`);

      if (response.status === 200 && response.data?.data) {
        const data = response.data.data;
        setStats({
          totalRevenue: data.totalRevenue || 0,
          totalOrders: data.orderCount || 0,
          cash: data.cash || 0,
          upi: data.upi || 0,
          coupon60Count: data.coupon60?.count || 0,
          coupon60Amount: data.coupon60?.amount || 0,
          coupon100Count: data.coupon100?.count || 0,
          coupon100Amount: data.coupon100?.amount || 0
        });
      }
    } catch (error) {
      console.error("Error fetching stats:", error);
    }
  }, [selectedCanteen, currentUserData?.canteenId, dateRange]);

  useEffect(() => {
    if (currentUserData) fetchCanteensForUser();
  }, [currentUserData, fetchCanteensForUser]);

  useEffect(() => {
    fetchOrders();
    fetchDashboardStats();
  }, [fetchOrders, fetchDashboardStats]);

  const handleRefresh = () => {
    fetchOrders();
    fetchDashboardStats();
  };

  const handleViewOrder = (orderId: string) => {
    const order = orders.find((o) => o.orderId === orderId);
    if (order) setSelectedOrder(order);
  };

  // Smart date display text
  const displayDateText = (() => {
    if (!dateRange.from) return "Select Date";

    const isSingle = dateRange.to && 
      dateRange.from.getFullYear() === dateRange.to.getFullYear() &&
      dateRange.from.getMonth() === dateRange.to.getMonth() &&
      dateRange.from.getDate() === dateRange.to.getDate();

    if (isSingle) {
      const today = new Date();
      const isToday =
        dateRange.from.getFullYear() === today.getFullYear() &&
        dateRange.from.getMonth() === today.getMonth() &&
        dateRange.from.getDate() === today.getDate();

      return isToday ? "Today" : format(dateRange.from, "dd MMM yyyy");
    }

    return `${format(dateRange.from, "dd MMM")} – ${format(dateRange.to!, "dd MMM yyyy")}`;
  })();

  return (
    <div className="space-y-6 p-4 md:p-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row justify-between items-stretch lg:items-center gap-3 md:gap-4">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 md:gap-4 w-full lg:w-auto">
          {/* Canteen Selector */}
          <div className="w-full sm:w-56 md:w-64">
            <Select
              value={selectedCanteen ? String(selectedCanteen) : undefined}
              onValueChange={(value) => setSelectedCanteen(value ? Number(value) : null)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select a canteen" />
              </SelectTrigger>
              <SelectContent>
                {canteens.length > 0 ? (
                  canteens.map((canteen) => (
                    <SelectItem key={canteen.id} value={String(canteen.id)}>
                      {canteen.name}
                    </SelectItem>
                  ))
                ) : (
                  <div className="px-8 py-6 text-center text-sm text-muted-foreground">
                    No canteens assigned
                  </div>
                )}
              </SelectContent>
            </Select>
          </div>

          {/* PERFECT DATE PICKER - Double Click = Single Day */}
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" className="w-full sm:w-56 md:w-64 justify-start text-left font-normal">
                <CalendarIcon className="mr-2 h-4 w-4 flex-shrink-0" />
                <span className="truncate">{displayDateText}</span>
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <Calendar
                mode="range"
                selected={dateRange.from ? { from: dateRange.from, to: dateRange.to || dateRange.from } : undefined}
                onSelect={(range) => {
                  if (!range) {
                    setDateRange({ from: undefined, to: undefined });
                    return;
                  }
                  setDateRange({ from: range.from, to: range.to || range.from });
                }}
                onDayClick={(day) => {
                  const clickedDay = new Date(day.getFullYear(), day.getMonth(), day.getDate());

                  // Clear previous timer
                  if (clickTimerRef.current) {
                    clearTimeout(clickTimerRef.current);
                    clickTimerRef.current = null;
                  }

                  // Double-click detection
                  if (
                    lastClickedDayRef.current &&
                    lastClickedDayRef.current.getTime() === clickedDay.getTime()
                  ) {
                    // DOUBLE CLICK → Force single day
                    setDateRange({ from: clickedDay, to: clickedDay });
                    lastClickedDayRef.current = null;
                    return;
                  }

                  // First click → start timer
                  lastClickedDayRef.current = clickedDay;
                  clickTimerRef.current = setTimeout(() => {
                    setDateRange((prev) => {
                      if (!prev.from) return { from: clickedDay, to: clickedDay };
                      // If clicking a new day, start new range or extend
                      return { from: prev.from, to: clickedDay };
                    });
                    clickTimerRef.current = null;
                    lastClickedDayRef.current = null;
                  }, 350); // 350ms window for double-click
                }}
                numberOfMonths={2}
                defaultMonth={dateRange.from || new Date()}
                className="rounded-md border"
                components={{
                  Footer: () => (
                    <div className="p-3 border-t bg-background">
                      <Button
                        variant="default"
                        size="sm"
                        className="w-full"
                        onClick={() => {
                          const today = new Date();
                          const localToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
                          setDateRange({ from: localToday, to: localToday });
                        }}
                      >
                        Today
                      </Button>
                    </div>
                  ),
                }}
              />
            </PopoverContent>
          </Popover>
        </div>

        {/* Sync Button */}
        <Button
          onClick={handleRefresh}
          disabled={isRefreshing}
          className="flex items-center justify-center gap-2 w-full lg:w-auto"
        >
          <RefreshCw className={`h-4 w-4 ${isRefreshing ? "animate-spin" : ""}`} />
          {isRefreshing ? "Syncing..." : "Sync Now"}
        </Button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 md:gap-6">
        {/* Total Revenue */}
        <div className="rounded-xl border bg-card p-4 md:p-6 shadow-sm hover:shadow-lg transition">
          <div className="flex items-center justify-between">
            <div className="flex-1">
              <p className="text-sm text-muted-foreground">Revenue</p>
              <p className="text-2xl md:text-3xl font-bold mt-2 flex items-center">
                <IndianRupee className="w-5 h-5 md:w-7 md:h-7" />
                {stats.totalRevenue.toFixed(2)}
              </p>
            </div>
          </div>
        </div>

        {/* Total Orders */}
        <div className="rounded-xl border bg-card p-4 md:p-6 shadow-sm hover:shadow-lg transition">
          <div className="flex items-center justify-between">
            <div className="flex-1">
              <p className="text-sm text-muted-foreground">Total Orders</p>
              <p className="text-2xl md:text-3xl font-bold mt-2">{stats.totalOrders}</p>
            </div>
            <ShoppingCart className="w-8 h-8 md:w-10 md:h-10 text-primary" />
          </div>
        </div>

        {/* Cash Payments */}
        <div className="rounded-xl border bg-card p-4 md:p-6 shadow-sm hover:shadow-lg transition">
          <div className="flex items-center justify-between">
            <div className="flex-1">
              <p className="text-sm text-muted-foreground">Cash</p>
              <p className="text-2xl md:text-3xl font-bold mt-2 flex items-center">
                <IndianRupee className="w-5 h-5 md:w-7 md:h-7" />
                {stats?.cash?.toFixed(2) || "0.00"}
              </p>
            </div>
          </div>
        </div>

        {/* UPI Payments */}
        <div className="rounded-xl border bg-card p-4 md:p-6 shadow-sm hover:shadow-lg transition">
          <div className="flex items-center justify-between">
            <div className="flex-1">
              <p className="text-sm text-muted-foreground">UPI</p>
              <p className="text-2xl md:text-3xl font-bold mt-2 flex items-center">
                <IndianRupee className="w-5 h-5 md:w-7 md:h-7" />
                {stats?.upi?.toFixed(2) || "0.00"}
              </p>
            </div>
          </div>
        </div>

        {/* Coupon ₹60 */}
        <div className="rounded-xl border bg-card p-4 md:p-6 shadow-sm hover:shadow-lg transition">
          <div className="flex items-center justify-between">
            <div className="flex-1">
              <p className="text-sm text-muted-foreground">₹60 Coupon</p>
              <div className="flex items-center gap-2 mt-2">
                <p className="text-2xl md:text-3xl font-bold">₹{stats.coupon60Amount} </p>
                <span className="text-xs text-muted-foreground">
                  ({stats.coupon60Count})
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Coupon ₹100 */}
        <div className="rounded-xl border bg-card p-4 md:p-6 shadow-sm hover:shadow-lg transition">
          <div className="flex items-center justify-between">
            <div className="flex-1">
              <p className="text-sm text-muted-foreground">₹100 Coupon</p>
              <div className="flex items-center gap-2 mt-2">
                <p className="text-2xl md:text-3xl font-bold">₹{stats.coupon100Amount}</p>
                <span className="text-xs text-muted-foreground">
                ({stats.coupon100Count})
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Total Coupons */}
        <div className="rounded-xl border bg-card p-4 md:p-6 shadow-sm hover:shadow-lg transition">
          <div className="flex items-center justify-between">
            <div className="flex-1">
              <p className="text-sm text-muted-foreground">Total Coupons Amount</p>
              <p className="text-2xl md:text-3xl font-bold mt-2 flex items-center">
                <IndianRupee className="w-5 h-5 md:w-7 md:h-7" />
                {(stats.coupon60Amount + stats.coupon100Amount).toFixed(2)}
              </p>
            </div>
          </div>
        </div>
      </div>



      {/* Top 15 Items Table (instead of Orders Table) */}
      <RestaurantTodaysOrders
        itemsCount={itemsCount}
        isLoading={isRefreshing}
      />

      {/* Items Count Table */}
      {itemsCount.length > 0 && (
        <div className="rounded-xl border bg-card shadow-sm">
          <div className="p-4 md:p-6 border-b">
            <h2 className="text-xl md:text-2xl font-bold">Items Summary</h2>
            <p className="text-sm text-muted-foreground mt-1">
              Detailed breakdown of items ordered during the selected period
            </p>
          </div>
          
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-12">#</TableHead>
                  <TableHead className="min-w-[200px]">Item Name</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead className="text-center">Counter Qty</TableHead>
                  <TableHead className="text-center">Counter Revenue</TableHead>
                  <TableHead className="text-center">Staff Qty</TableHead>
                  <TableHead className="text-center">Staff Revenue</TableHead>
                  <TableHead className="text-center">Total Qty</TableHead>
                  <TableHead className="text-right">Total Revenue</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {itemsCount.map((item, index) => (
                  <TableRow key={item.itemId} className="hover:bg-muted/50">
                    <TableCell className="font-medium">{index + 1}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <img
                          src={item.image}
                          alt={item.itemName}
                          className="w-10 h-10 md:w-12 md:h-12 rounded-lg object-cover"
                          onError={(e) => {
                            e.currentTarget.src = 'https://via.placeholder.com/48?text=No+Image';
                          }}
                        />
                        <span className="font-medium">{item.itemName}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="font-normal">
                        {item.categoryName}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-center">
                      <span className="inline-flex items-center justify-center w-14 h-10 rounded-full bg-primary/10 text-primary font-bold">
                        {item.counterQuantity ?? 0}
                      </span>
                    </TableCell>
                    <TableCell className="text-center">
                      <span className="inline-flex items-center justify-center w-20 h-10 rounded-full bg-green-100 dark:bg-green-900/20 text-green-700 dark:text-green-300 font-bold">
                        ₹{(item.counterRevenue ?? 0).toFixed(2)}
                      </span>
                    </TableCell>
                    <TableCell className="text-center">
                      <span className="inline-flex items-center justify-center w-14 h-10 rounded-full bg-primary/10 text-primary font-bold">
                        {item.staffQuantity ?? 0}
                      </span>
                    </TableCell>
                    <TableCell className="text-center">
                      <span className="inline-flex items-center justify-center w-20 h-10 rounded-full bg-green-100 dark:bg-green-900/20 text-green-700 dark:text-green-300 font-bold">
                        ₹{(item.staffRevenue ?? 0).toFixed(2)}
                      </span>
                    </TableCell>
                    <TableCell className="text-center">
                      <span className="inline-flex items-center justify-center w-14 h-10 rounded-full bg-blue-100 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300 font-bold">
                        {item.totalQuantity ?? 0}
                      </span>
                    </TableCell>
                    <TableCell className="text-right font-bold text-lg">
                      ₹{(item.totalRevenue ?? 0).toFixed(2)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          
          {/* Summary Footer */}
          <div className="p-4 md:p-6 border-t bg-muted/30">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div className="space-y-1">
                <p className="text-sm text-muted-foreground">Total Items</p>
                <p className="text-2xl font-bold">{itemsCount.length}</p>
              </div>
              <div className="space-y-1 text-left sm:text-right">
                <p className="text-sm text-muted-foreground">Total Quantity Sold</p>
                <p className="text-2xl font-bold text-primary">
                  {itemsCount.reduce((sum, item) => sum + (item.totalQuantity ?? 0), 0)}
                </p>
              </div>
              <div className="space-y-1 text-left sm:text-right">
                <p className="text-sm text-muted-foreground">Total Revenue from Items</p>
                <p className="text-2xl font-bold text-green-600 dark:text-green-400">
                  ₹{itemsCount.reduce((sum, item) => sum + ((item.counterRevenue ?? 0) + (item.staffRevenue ?? 0)), 0).toFixed(2)}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal */}
      {/* {selectedOrder && (
        <OrderDetailsModal order={selectedOrder} onClose={() => setSelectedOrder(null)} />
      )} */}

      {/* Loading Overlay */}
      {isRefreshing && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl p-8 shadow-2xl flex flex-col items-center gap-4">
            <RefreshCw className="w-12 h-12 animate-spin text-primary" />
            <p className="text-xl font-semibold">Loading orders...</p>
          </div>
        </div>
      )}
    </div>
  );
};

export default RestaurantManagerDashboard;