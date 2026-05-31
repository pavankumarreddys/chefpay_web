// OrdersTable.tsx - Added Cancel button + Order No search
import React, { useEffect, useState, useCallback, useRef } from "react";
import { useSelector } from "react-redux";
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import { Search, X } from "lucide-react";
import { apiGet, apiPatch } from "@/api/apis";
import OrderDetailsModal from "./OrderDetailsModal";

// ================== Types ==================
type OrderItem = {
  itemName: string;
  quantity: number;
  foodType: string;
  image: string;
  categoryName: string;
};

type Order = {
  orderId: string;
  orderNo: string;
  customerNumber: string;
  amount: number;
  status: "Completed" | "Pending" | "Processing" | "Placed" | "Cancelled";
  time: string;
  date: Date;
  items: OrderItem[];
  paymentStatus: string;
};

type Canteen = {
  id: number;
  name: string;
};

// ================== Orders Table with Canteen Dropdown ==================
const OrdersTable: React.FC = () => {
  const currentUserData = useSelector((state: any) => state.currentUserData);

  const [orders, setOrders] = useState<Order[]>([]);
  const [canteens, setCanteens] = useState<Canteen[]>([]);
  const [selectedCanteenId, setSelectedCanteenId] = useState<number | null>(null);

  const [searchTerm, setSearchTerm] = useState("");
  const [orderNoSearch, setOrderNoSearch] = useState("");
  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [totalOrders, setTotalOrders] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [cancellingOrderId, setCancellingOrderId] = useState<string | null>(null);
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Debounce orderNoSearch → debouncedSearch (500ms delay)
  useEffect(() => {
    if (debounceTimer.current) clearTimeout(debounceTimer.current);
    debounceTimer.current = setTimeout(() => {
      setDebouncedSearch(orderNoSearch);
    }, 500);
    return () => {
      if (debounceTimer.current) clearTimeout(debounceTimer.current);
    };
  }, [orderNoSearch]);

  // Set default date range to today only
  useEffect(() => {
    const today = new Date();
    // Set both start and end date to today (00:00:00)
    const localToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    setStartDate(localToday);
    setEndDate(localToday);
  }, []);

  // Fetch canteens assigned to the user
  const fetchCanteens = useCallback(async () => {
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

      if (mapped.length > 0 && !selectedCanteenId) {
        setSelectedCanteenId(mapped[0].id);
      }
    } catch (error) {
      console.error("Failed to fetch canteens:", error);
    }
  }, [currentUserData, selectedCanteenId]);

  useEffect(() => {
    if (currentUserData) fetchCanteens();
  }, [currentUserData, fetchCanteens]);

  // Fetch Orders - now uses selectedCanteenId
  const fetchOrdersByCanteenID = async (
    canteenId: number,
    start: Date | null,
    end: Date | null,
    page: number,
    limit: number,
    search?: string
  ) => {
    try {
      const formatDate = (date: Date | null) => {
        if (!date) return "";
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, "0");
        const day = String(date.getDate()).padStart(2, "0");
        return `${year}-${month}-${day}`;
      };

      const params: Record<string, string> = {
        ...(start && { startDate: formatDate(start) }),
        ...(end && { endDate: formatDate(end) }),
        page: page.toString(),
      };
      // When limit is 0, treat as "All" — send a very large number
      params.limit = limit === 0 ? "100000" : limit.toString();
      // Add search param if provided
      if (search && search.trim()) {
        params.search = search.trim();
      }

      const queryParams = new URLSearchParams(params).toString();

      const response = await apiGet(
        `/orders/getallordersbycanteenId/${canteenId}?${queryParams}`
      );

      console.log("Fetched Orders Response:", response);

      if (response.status === 200 && response.data?.data) {
        const formattedOrders: Order[] = response.data.data.orders?.map((order: any) => ({
          orderId: order.orderId?.toString() || "N/A",
          orderNo: order.orderNo || "N/A",
          customerNumber: order.user?.mobile || "N/A",
          amount: parseFloat(order.totalAmount || 0),
          status:
            order.orderStatus?.toLowerCase() === "pending"
              ? "Pending"
              : order.orderStatus?.toLowerCase() === "completed" || order.orderStatus?.toLowerCase() === "success"
              ? "Completed"
              : order.orderStatus?.toLowerCase() === "processing"
              ? "Processing"
              : order.orderStatus?.toLowerCase() === "cancelled"
              ? "Cancelled"
              : "Placed",
         time: new Date(order.createdAt).toLocaleTimeString([], {
  hour: "2-digit",
  minute: "2-digit",
  hour12: true
}),

          date: new Date(order.createdAt),
          items:
            order.items?.map((i: any) => ({
              itemName: i.itemName || "Unknown Item",
              quantity: i.quantity || 1,
              foodType: i.foodType || "N/A",
              image: i.image || "/placeholder.png",
              categoryName: i.category?.name || "Others",
            })) || [],
          paymentStatus: order.payment?.status || "N/A",
        }));

        setOrders(formattedOrders);
        const total = response.data.data.totalCount || response.data.data.totalOrders || formattedOrders.length;
        setTotalOrders(total);
        const effectiveLimit = limit === 0 ? total : limit;
        setTotalPages(response.data.data.totalPages || Math.ceil(total / effectiveLimit));
      } else {
        setOrders([]);
      }
    } catch (error) {
      setOrders([]);
      console.error("Error fetching orders:", error);
    }
  };

  // Trigger fetch when canteen, dates, page, limit or search changes
  useEffect(() => {
    const canteenIdToUse = selectedCanteenId || currentUserData?.canteenId;
    if (canteenIdToUse && startDate && endDate) {
      fetchOrdersByCanteenID(canteenIdToUse, startDate, endDate, currentPage, itemsPerPage, debouncedSearch);
    }
  }, [selectedCanteenId, startDate, endDate, currentPage, itemsPerPage, currentUserData?.canteenId, debouncedSearch]);

  // Reset page on search
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, debouncedSearch]);

  // Cancel an order
  const handleCancelOrder = async (orderId: string) => {
    if (!window.confirm("Are you sure you want to cancel this order?")) return;
    try {
      setCancellingOrderId(orderId);
      await apiPatch(`/orders/cancelOrder/${orderId}`);
      const canteenIdToUse = selectedCanteenId || currentUserData?.canteenId;
      if (canteenIdToUse) {
        await fetchOrdersByCanteenID(canteenIdToUse, startDate, endDate, currentPage, itemsPerPage, debouncedSearch);
      }
    } catch (error) {
      console.error("Failed to cancel order:", error);
      alert("Failed to cancel the order. Please try again.");
    } finally {
      setCancellingOrderId(null);
    }
  };

  // Search is now handled server-side via the `search` query param
  const paginatedOrders = orders;

  const getPageNumbers = () => {
    const pages = [];
    const maxVisiblePages = 5;
    let startPage = Math.max(1, currentPage - Math.floor(maxVisiblePages / 2));
    const endPage = Math.min(totalPages, startPage + maxVisiblePages - 1);

    if (endPage - startPage + 1 < maxVisiblePages) {
      startPage = Math.max(1, endPage - maxVisiblePages + 1);
    }

    for (let i = startPage; i <= endPage; i++) {
      pages.push(i);
    }
    return pages;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <h3 className="text-3xl font-bold bg-gradient-primary bg-clip-text text-transparent">
          Orders List
        </h3>

        <div className="flex items-center space-x-4">
          {/* === NEW: Canteen Dropdown === */}
          <select
            value={selectedCanteenId || ""}
            onChange={(e) => {
              const val = e.target.value;
              setSelectedCanteenId(val ? Number(val) : null);
              setCurrentPage(1);
            }}
            className="px-4 py-2 border border-border rounded-lg text-sm text-foreground bg-background focus:outline-none focus:ring-2 focus:ring-ring"
          >
            <option value="">All Canteens</option>
            {canteens.map((canteen) => (
              <option key={canteen.id} value={canteen.id}>
                {canteen.name}
              </option>
            ))}
          </select>

          {/* Order No Search */}
          <div className="relative">
            <input
              type="text"
              placeholder="Search by Order No..."
              value={orderNoSearch}
              onChange={(e) => setOrderNoSearch(e.target.value)}
              className="px-4 py-2 pl-10 border border-border rounded-lg text-sm text-foreground bg-background focus:outline-none focus:ring-2 focus:ring-ring focus:border-ring w-48"
            />
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground" size={18} />
            {orderNoSearch && (
              <button
                onClick={() => setOrderNoSearch("")}
                className="absolute right-3 top-1/2 transform -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <X size={14} />
              </button>
            )}
          </div>

          

          {/* Date Range Picker */}
          <div className="relative">
            <DatePicker
              selectsRange
              startDate={startDate}
              endDate={endDate}
              onChange={([start, end]) => {
                setStartDate(start);
                setEndDate(end);
                setCurrentPage(1);
              }}
              placeholderText="Select date range"
              className="px-4 py-2 border border-border rounded-lg text-sm text-foreground bg-background focus:outline-none focus:ring-2 focus:ring-ring focus:border-ring w-64"
              dateFormat="MM/dd/yyyy"
            />
          </div>

          {/* Items Per Page Dropdown */}
          <select
            value={itemsPerPage}
            onChange={(e) => {
              const val = Number(e.target.value);
              setItemsPerPage(val);
              setCurrentPage(1);
            }}
            className="px-4 py-2 border border-border rounded-lg text-sm text-foreground bg-background focus:outline-none focus:ring-2 focus:ring-ring"
          >
            <option value={10}>10 / page</option>
            <option value={20}>20 / page</option>
            <option value={50}>50 / page</option>
            <option value={0}>All</option>
          </select>
        </div>
      </div>

      {/* Orders as Cards - 100% SAME AS BEFORE */}
      <div className="grid gap-4">
        {paginatedOrders.length > 0 ? (
          paginatedOrders.map((order, index) => (
            <div
              key={index}
              className="bg-card border border-border rounded-lg p-4 flex items-center justify-between hover:bg-accent transition"
            >
              <div className="flex-1">
                <p className="text-sm text-muted-foreground">Order ID</p>
                <p className="text-foreground font-medium">{order.orderNo}</p>
              </div>


              <div className="flex-1">
                <p className="text-sm text-muted-foreground">Amount</p>
                <p className="text-foreground font-medium">₹{order.amount}</p>
              </div>

              <div className="flex-1">
                <p className="text-sm text-muted-foreground">Status</p>
                <span
                  className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                    order.status === "Placed"
                      ? "bg-green-100 text-green-800 dark:bg-green-800 dark:text-green-200"
                      : order.status === "Pending"
                      ? "bg-yellow-100 text-yellow-800 dark:bg-yellow-800 dark:text-yellow-200"
                      : order.status === "Processing"
                      ? "bg-blue-100 text-blue-800 dark:bg-blue-800 dark:text-blue-200"
                      : order.status === "Cancelled"
                      ? "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300"
                      : "bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300"
                  }`}
                >
                  {order.status}
                </span>
              </div>

              <div className="flex-1">
                <p className="text-sm text-muted-foreground">Time</p>
                <p className="text-muted-foreground">{order.time}</p>
              </div>

              <button
                onClick={() => setSelectedOrder(order)}
                className="text-muted-foreground hover:text-foreground p-2 rounded hover:bg-accent transition"
                title="View Order Details"
              >
                View
              </button>
              
                <button
                  onClick={() => handleCancelOrder(order.orderId)}
                  disabled={cancellingOrderId === order.orderId}
                  className={`ml-2 px-3 py-1.5 rounded text-xs font-semibold transition border-2 border-red-500 bg-transparent ${
                    cancellingOrderId === order.orderId
                      ? "text-red-500 cursor-not-allowed opacity-60"
                      : "text-red-500 hover:bg-red-500 hover:text-white"
                  }`}
                  title="Cancel Order"
                >
                  {cancellingOrderId === order.orderId ? "Cancelling..." : "Cancel"}
                </button>
              
            </div>
          ))
        ) : (
          <div className="bg-card border border-border rounded-lg p-6 text-center">
            <h3 className="text-lg font-semibold text-foreground mb-2">
              No Orders Found
            </h3>
            <p className="text-muted-foreground">
              {searchTerm
                ? "No orders match your search criteria."
                : selectedCanteenId
                ? "No orders for selected canteen."
                : "Please select a canteen to view orders."}
            </p>
          </div>
        )}
      </div>

      {/* Pagination */}
      <div className="bg-card px-4 py-3 border-t border-border sm:px-6 rounded-lg">
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            {itemsPerPage === 0 ? (
              <>
                Showing all{" "}
                <span className="font-medium text-foreground">{totalOrders}</span>{" "}
                results
              </>
            ) : (
              <>
                Showing{" "}
                <span className="font-medium text-foreground">
                  {totalOrders > 0 ? (currentPage - 1) * itemsPerPage + 1 : 0}
                </span>{" "}
                to{" "}
                <span className="font-medium text-foreground">
                  {Math.min(currentPage * itemsPerPage, totalOrders)}
                </span>{" "}
                of <span className="font-medium text-foreground">{totalOrders}</span>{" "}
                results
              </>
            )}
          </p>
          {itemsPerPage !== 0 && (
          <div className="flex items-center space-x-2">
            <button
              onClick={() => currentPage > 1 && setCurrentPage(currentPage - 1)}
              disabled={currentPage === 1}
              className={`px-3 py-1 text-sm rounded transition-colors ${
                currentPage === 1
                  ? "bg-muted text-muted-foreground cursor-not-allowed"
                  : "bg-muted text-foreground hover:bg-accent"
              }`}
            >
              Previous
            </button>
            {getPageNumbers().map((page) => (
              <button
                key={page}
                onClick={() => setCurrentPage(page)}
                className={`px-3 py-1 text-sm rounded transition-colors ${
                  currentPage === page
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-muted-foreground hover:bg-accent"
                }`}
              >
                {page}
              </button>
            ))}
            <button
              onClick={() => currentPage < totalPages && setCurrentPage(currentPage + 1)}
              disabled={currentPage === totalPages}
              className={`px-3 py-1 text-sm rounded transition-colors ${
                currentPage === totalPages
                  ? "bg-muted text-muted-foreground cursor-not-allowed"
                  : "bg-muted text-foreground hover:bg-accent"
              }`}
            >
              Next
            </button>
          </div>
          )}
        </div>
      </div>

      <OrderDetailsModal
        order={selectedOrder}
        onClose={() => setSelectedOrder(null)}
      />
    </div>
  );
};

export default OrdersTable;