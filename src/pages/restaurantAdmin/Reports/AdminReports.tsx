import React, { useEffect, useState, useMemo, useCallback } from "react";
import { useSelector } from "react-redux";
import { format } from "date-fns";
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";
import {
  IndianRupee,
  Users,
  ShoppingCart,
  Banknote,
  Smartphone,
  Ticket,
  Download,
  Loader2,
  TrendingUp,
  ArrowUpRight,
  CalendarDays,
} from "lucide-react";

import { apiGet } from "@/api/apis";
import { AppState } from "@/store/storeTypes";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableFooter,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";

// ─── Types ──────────────────────────────────────────────────────────────────────

interface CouponData {
  count: number;
  amount: number;
}

interface StaffReport {
  staffId: number;
  staffName: string;
  staffMobile: string;
  orderCount: number;
  totalCollection: number;
  cash: number;
  upi: number;
  coupon60: CouponData;
  coupon100: CouponData;
  latestSession?: {
    isActive: number;
    [key: string]: unknown;
  } | null;
}

interface AllStaffReportData {
  grandTotal: {
    orderCount: number;
    totalCollection: number;
    cash: number;
    upi: number;
    coupon60: CouponData;
    coupon100: CouponData;
  };
  staffCount: number;
  staff: StaffReport[];
}

interface SingleStaffReportData {
  staffId: number;
  staffName: string;
  staffMobile: string;
  orderCount: number;
  totalCollection: number;
  cash: number;
  upi: number;
  coupon60: CouponData;
  coupon100: CouponData;
  latestSession?: {
    isActive: number;
    [key: string]: unknown;
  } | null;
}

interface Canteen {
  id: number;
  name: string;
}

interface StaffMember {
  id: number;
  mobile: string;
  fullName: string;
  role: string;
  roleName: string;
}

interface CanteenApiItem {
  id: number;
  name: string;
  userId: number;
  status: number;
}

interface StaffApiItem {
  id: number;
  mobile: string;
  firstName: string;
  lastName: string | null;
  fullName: string;
  role: string;
  roleName: string;
  canteenId: number;
}

interface ApiDataWrapper<T> {
  data: T;
  success?: boolean;
  message?: string;
}

// ─── Constants ──────────────────────────────────────────────────────────────────

const PIE_COLORS = ["#22c55e", "#6366f1", "#f59e0b", "#ef4444"];
const BAR_COLORS = [
  "#8b5cf6", "#ec4899", "#f59e0b", "#10b981", "#3b82f6",
  "#14b8a6", "#f43f5e", "#84cc16", "#6366f1", "#0ea5e9",
];

// ─── Helpers ────────────────────────────────────────────────────────────────────

const formatCurrency = (val: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(val);


type TooltipPayloadEntry = { name: string; value: number; color: string; [k: string]: unknown };

interface RechartsTooltipProps {
  active?: boolean;
  payload?: TooltipPayloadEntry[];
  label?: string;
}

// Custom tooltip for recharts
const CustomBarTooltip = ({ active, payload, label }: RechartsTooltipProps) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border bg-background p-3 shadow-md">
      <p className="font-semibold text-sm mb-1">{label}</p>
      {payload.map((p, i) => (
        <p key={i} className="text-xs" style={{ color: p.color }}>
          {p.name}: {formatCurrency(p.value)}
        </p>
      ))}
    </div>
  );
};

const CustomPieTooltip = ({ active, payload }: RechartsTooltipProps) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border bg-background p-3 shadow-md">
      <p className="text-xs font-medium">
        {payload[0].name}: {formatCurrency(payload[0].value)}
      </p>
    </div>
  );
};

// ─── Summary Card ───────────────────────────────────────────────────────────────

const SummaryCard: React.FC<{
  title: string;
  value: string;
  subtitle?: string;
  icon: React.ReactNode;
  color: string;
}> = ({ title, value, subtitle, icon, color }) => (
  <Card className="relative overflow-hidden">
    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
      <CardTitle className="text-sm font-medium text-muted-foreground">
        {title}
      </CardTitle>
      <div className={`rounded-lg p-2 ${color}`}>{icon}</div>
    </CardHeader>
    <CardContent>
      <div className="text-2xl font-bold">{value}</div>
      {subtitle && (
        <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
          <ArrowUpRight className="h-3 w-3" />
          {subtitle}
        </p>
      )}
    </CardContent>
  </Card>
);

// ─── Main Component ─────────────────────────────────────────────────────────────

export const AdminReports: React.FC = () => {
  const currentUserData = useSelector(
    (state: AppState) => state.currentUserData
  );

  // Filter state
  const [canteens, setCanteens] = useState<Canteen[]>([]);
  const [selectedCanteen, setSelectedCanteen] = useState<number | null>(null);
  const [staffList, setStaffList] = useState<StaffMember[]>([]);
  const [selectedStaff, setSelectedStaff] = useState<string>("all");
  const [startDate, setStartDate] = useState<Date | null>(new Date());
  const [endDate, setEndDate] = useState<Date | null>(new Date());

  // Data state
  const [allStaffData, setAllStaffData] = useState<AllStaffReportData | null>(
    null
  );
  const [singleStaffData, setSingleStaffData] =
    useState<SingleStaffReportData | null>(null);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState("overview");

  // ─── Fetch canteens ─────────────────────────────────────────────────
  useEffect(() => {
    if (!currentUserData?.id) return;
    apiGet<CanteenApiItem[]>(`/admin/getCanteensByUserId/${currentUserData.id}`)
      .then((res) => {
        const data: Canteen[] = res.data.map((c) => ({
          id: c.id,
          name: c.name,
        }));
        setCanteens(data);
        if (data.length > 0) {
          setSelectedCanteen(data[0].id);
        }
      })
      .catch(() => setCanteens([]));
  }, [currentUserData?.id]);

  // ─── Fetch staff when canteen changes ───────────────────────────────
  useEffect(() => {
    if (!selectedCanteen) return;
    setSelectedStaff("all");
    apiGet<ApiDataWrapper<StaffApiItem[]>>(`/user/getStaffByCanteen/${selectedCanteen}`)
      .then((res) => {
        const data: StaffMember[] = res.data.data
          .filter((s) => s.role === "CanteenStaff")
          .map((s) => ({
            id: s.id,
            mobile: s.mobile,
            fullName: s.fullName || s.firstName || "Unknown",
            role: s.role,
            roleName: s.roleName,
          }));
        setStaffList(data);
      })
      .catch(() => setStaffList([]));
  }, [selectedCanteen]);

  // ─── Fetch report data ─────────────────────────────────────────────
  const fetchReport = useCallback(async () => {
    if (!selectedCanteen || !startDate || !endDate) return;
    setLoading(true);
    setSingleStaffData(null);
    setAllStaffData(null);

    const startStr = format(startDate, "yyyy-MM-dd");
    const endStr = format(endDate, "yyyy-MM-dd");

    try {
      if (selectedStaff === "all") {
        const res = await apiGet<ApiDataWrapper<AllStaffReportData>>(
          `/orders/report/all-staff-collection/${selectedCanteen}?startDate=${startStr}&endDate=${endStr}`
        );
        setAllStaffData(res.data.data);
      } else {
        const res = await apiGet<ApiDataWrapper<SingleStaffReportData>>(
          `/orders/report/staff-collection/${selectedCanteen}/${selectedStaff}?startDate=${startStr}&endDate=${endStr}`
        );
        setSingleStaffData(res.data.data);
      }
    } catch {
      // silently handle
    } finally {
      setLoading(false);
    }
  }, [selectedCanteen, selectedStaff, startDate, endDate]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  // ─── Derived data ──────────────────────────────────────────────────

  const grandTotal = useMemo(() => {
    if (allStaffData) return allStaffData.grandTotal;
    if (singleStaffData)
      return {
        orderCount: singleStaffData.orderCount,
        totalCollection: singleStaffData.totalCollection,
        cash: singleStaffData.cash,
        upi: singleStaffData.upi,
        coupon60: singleStaffData.coupon60,
        coupon100: singleStaffData.coupon100,
      };
    return null;
  }, [allStaffData, singleStaffData]);

  const pieData = useMemo(() => {
    if (!grandTotal) return [];
    const items = [
      { name: "Cash", value: grandTotal.cash },
      { name: "UPI", value: grandTotal.upi },
      { name: "Coupon ₹60", value: grandTotal.coupon60.amount },
      { name: "Coupon ₹100", value: grandTotal.coupon100.amount },
    ];
    return items.filter((i) => i.value > 0);
  }, [grandTotal]);

  const barData = useMemo(() => {
    if (!allStaffData?.staff) return [];
    return allStaffData.staff.map((s) => ({
      name: s.staffName.split(" ")[0],
      fullName: s.staffName,
      cash: s.cash,
      upi: s.upi,
      coupon: s.coupon60.amount + s.coupon100.amount,
      total: s.totalCollection,
    }));
  }, [allStaffData]);

  const staffTableData = useMemo(() => {
    if (allStaffData?.staff) return allStaffData.staff;
    if (singleStaffData) return [singleStaffData];
    return [];
  }, [allStaffData, singleStaffData]);

  // ─── Export CSV ────────────────────────────────────────────────────
  const exportCSV = () => {
    if (!staffTableData.length) return;
    const headers = [
      "Staff Name",
      "Mobile",
      "Orders",
      "Total Collection",
      "Cash",
      "UPI",
      "Coupon ₹60 (Count)",
      "Coupon ₹60 (Amount)",
      "Coupon ₹100 (Count)",
      "Coupon ₹100 (Amount)",
    ];
    const rows = staffTableData.map((s) => [
      s.staffName,
      s.staffMobile,
      s.orderCount,
      s.totalCollection,
      s.cash,
      s.upi,
      s.coupon60.count,
      s.coupon60.amount,
      s.coupon100.count,
      s.coupon100.amount,
    ]);
    const csv = [headers, ...rows].map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `staff-report-${startDate ? format(startDate, "yyyy-MM-dd") : "start"}-to-${endDate ? format(endDate, "yyyy-MM-dd") : "end"}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // ─── Render ────────────────────────────────────────────────────────
  const noData = !loading && !grandTotal;

  return (
    <div className="w-full space-y-6 p-2 md:p-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight flex items-center gap-2">
            <TrendingUp className="h-7 w-7 text-primary" />
            Staff Collection Reports
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            Analyze staff-wise collection data across canteens
          </p>
        </div>
        {staffTableData.length > 0 && (
          <Button variant="outline" size="sm" onClick={exportCSV}>
            <Download className="h-4 w-4 mr-2" />
            Export CSV
          </Button>
        )}
      </div>

      {/* ─── Filters ──────────────────────────────────────────────── */}
      <Card>
        <CardContent className="pt-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {/* Canteen */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                Canteen
              </label>
              <Select
                value={selectedCanteen ? String(selectedCanteen) : ""}
                onValueChange={(v) => setSelectedCanteen(Number(v))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select canteen" />
                </SelectTrigger>
                <SelectContent>
                  {canteens.map((c) => (
                    <SelectItem key={c.id} value={String(c.id)}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Staff */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                Staff Member
              </label>
              <Select value={selectedStaff} onValueChange={setSelectedStaff}>
                <SelectTrigger>
                  <SelectValue placeholder="All Staff" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Staff</SelectItem>
                  {staffList.map((s) => (
                    <SelectItem key={s.id} value={String(s.id)}>
                      {s.fullName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Date Range */}
            <div className="space-y-1.5 sm:col-span-2 lg:col-span-1">
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                Date Range
              </label>
              <div className="relative">
                <CalendarDays className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none z-10" />
                <DatePicker
                  selectsRange
                  startDate={startDate}
                  endDate={endDate}
                  onChange={([start, end]: [Date | null, Date | null]) => {
                    setStartDate(start);
                    setEndDate(end);
                  }}
                  placeholderText="Select date range"
                  wrapperClassName="w-full"
                  className="flex h-10 w-full rounded-md border border-input bg-background pl-10 pr-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
                  dateFormat="MM/dd/yyyy"
                  maxDate={new Date()}
                />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* ─── Loading ──────────────────────────────────────────────── */}
      {loading && (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <span className="ml-3 text-muted-foreground">Loading report…</span>
        </div>
      )}

      {/* ─── No Data ──────────────────────────────────────────────── */}
      {noData && (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <ShoppingCart className="h-12 w-12 text-muted-foreground/40 mb-4" />
            <h3 className="text-lg font-semibold">No Data Available</h3>
            <p className="text-sm text-muted-foreground mt-1 max-w-md">
              No collection data found for the selected filters. Try changing
              the date range, canteen, or staff member.
            </p>
          </CardContent>
        </Card>
      )}

      {/* ─── Dashboard Content ────────────────────────────────────── */}
      {!loading && grandTotal && (
        <>
          {/* Summary Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
            <SummaryCard
              title="Total Collection"
              value={formatCurrency(grandTotal.totalCollection)}
              subtitle={`${grandTotal.orderCount} orders`}
              icon={<IndianRupee className="h-4 w-4 text-white" />}
              color="bg-gradient-to-br from-violet-500 to-purple-600"
            />
            <SummaryCard
              title="Orders"
              value={String(grandTotal.orderCount)}
              subtitle={allStaffData ? `${allStaffData.staffCount} staff` : "1 staff"}
              icon={<ShoppingCart className="h-4 w-4 text-white" />}
              color="bg-gradient-to-br from-orange-500 to-amber-600"
            />
            
            <SummaryCard
              title="Cash"
              value={formatCurrency(grandTotal.cash)}
              subtitle={`${grandTotal.totalCollection > 0 ? ((grandTotal.cash / grandTotal.totalCollection) * 100).toFixed(0) : 0}% of total`}
              icon={<Banknote className="h-4 w-4 text-white" />}
              color="bg-gradient-to-br from-green-500 to-emerald-600"
            />
            <SummaryCard
              title="UPI"
              value={formatCurrency(grandTotal.upi)}
              subtitle={`${grandTotal.totalCollection > 0 ? ((grandTotal.upi / grandTotal.totalCollection) * 100).toFixed(0) : 0}% of total`}
              icon={<Smartphone className="h-4 w-4 text-white" />}
              color="bg-gradient-to-br from-blue-500 to-indigo-600"
            />
            
            <SummaryCard
              title="Coupon ₹60"
              value={formatCurrency(grandTotal.coupon60.amount)}
              subtitle={`${grandTotal.coupon60.count} used`}
              icon={<Ticket className="h-4 w-4 text-white" />}
              color="bg-gradient-to-br from-yellow-500 to-orange-500"
            />
            <SummaryCard
              title="Coupon ₹100"
              value={formatCurrency(grandTotal.coupon100.amount)}
              subtitle={`${grandTotal.coupon100.count} used`}
              icon={<Ticket className="h-4 w-4 text-white" />}
              color="bg-gradient-to-br from-rose-500 to-red-600"
            />
          </div>

          {/* Tabs: Overview / Table */}
          <Tabs
            value={activeTab}
            onValueChange={setActiveTab}
            className="space-y-4"
          >
            <TabsList>
              <TabsTrigger value="overview">Overview</TabsTrigger>
              <TabsTrigger value="table">Detailed Table</TabsTrigger>
            </TabsList>

            {/* ─── Overview Tab ────────────────────────────────── */}
            <TabsContent value="overview" className="space-y-4">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Payment Breakdown Pie Chart */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">
                      Payment Method Breakdown
                    </CardTitle>
                    <CardDescription>
                      Distribution of collection by payment type
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    {pieData.length > 0 ? (
                      <ResponsiveContainer width="100%" height={380}>
                        <PieChart margin={{ top: 40, right: 20, bottom: 20, left: 20 }}>
                          <Pie
                            data={pieData}
                            cx="50%"
                            cy="50%"
                            innerRadius={70}
                            outerRadius={120}
                            paddingAngle={4}
                            dataKey="value"
                            label={({ name, percent }) =>
                              `${name} ${(percent * 100).toFixed(0)}%`
                            }
                          >
                            {pieData.map((_, idx) => (
                              <Cell
                                key={idx}
                                fill={PIE_COLORS[idx % PIE_COLORS.length]}
                              />
                            ))}
                          </Pie>
                          <RechartsTooltip content={<CustomPieTooltip />} />
                          <Legend />
                        </PieChart>
                      </ResponsiveContainer>
                    ) : (
                      <div className="flex items-center justify-center h-[320px] text-muted-foreground text-sm">
                        No payment data
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Staff-wise Bar Chart (only for all staff) */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">
                      {selectedStaff === "all"
                        ? "Staff-wise Collection"
                        : "Collection Breakdown"}
                    </CardTitle>
                    <CardDescription>
                      {selectedStaff === "all"
                        ? "Comparison of collections across staff members"
                        : `Breakdown for ${singleStaffData?.staffName}`}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    {selectedStaff === "all" && barData.length > 0 ? (
                      <ResponsiveContainer width="100%" height={320}>
                        <BarChart data={barData}>
                          <CartesianGrid
                            strokeDasharray="3 3"
                            className="opacity-30"
                          />
                          <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                          <YAxis tick={{ fontSize: 12 }} />
                          <RechartsTooltip content={<CustomBarTooltip />} />
                          <Legend />
                          <Bar
                            dataKey="cash"
                            name="Cash"
                            fill="#22c55e"
                            radius={[4, 4, 0, 0]}
                          />
                          <Bar
                            dataKey="upi"
                            name="UPI"
                            fill="#6366f1"
                            radius={[4, 4, 0, 0]}
                          />
                          <Bar
                            dataKey="coupon"
                            name="Coupons"
                            fill="#f59e0b"
                            radius={[4, 4, 0, 0]}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    ) : selectedStaff !== "all" && singleStaffData ? (
                      <ResponsiveContainer width="100%" height={320}>
                        <BarChart
                          data={[
                            { name: "Cash", value: singleStaffData.cash, fill: "#22c55e" },
                            { name: "UPI", value: singleStaffData.upi, fill: "#6366f1" },
                            {
                              name: "Coupon ₹60",
                              value: singleStaffData.coupon60.amount,
                              fill: "#f59e0b",
                            },
                            {
                              name: "Coupon ₹100",
                              value: singleStaffData.coupon100.amount,
                              fill: "#ef4444",
                            },
                          ]}
                        >
                          <CartesianGrid
                            strokeDasharray="3 3"
                            className="opacity-30"
                          />
                          <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                          <YAxis tick={{ fontSize: 12 }} />
                          <RechartsTooltip content={<CustomBarTooltip />} />
                          <Bar dataKey="value" name="Amount" radius={[6, 6, 0, 0]}>
                            {[
                              "#22c55e",
                              "#6366f1",
                              "#f59e0b",
                              "#ef4444",
                            ].map((color, i) => (
                              <Cell key={i} fill={color} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    ) : (
                      <div className="flex items-center justify-center h-[320px] text-muted-foreground text-sm">
                        No chart data
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>

              {/* Staff ranking cards (all staff mode) */}
              {selectedStaff === "all" && allStaffData?.staff && (
                <div>
                  <h3 className="text-base font-semibold mb-3 flex items-center gap-2">
                    <Users className="h-4 w-4" />
                    Staff Performance Ranking
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {allStaffData.staff.map((s, idx) => (
                      <Card
                        key={s.staffId}
                        className="hover:shadow-md transition-shadow cursor-default"
                      >
                        <CardContent className="pt-5 pb-4 space-y-3">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <div
                                className="flex items-center justify-center h-8 w-8 rounded-full text-white text-xs font-bold"
                                style={{
                                  backgroundColor:
                                    BAR_COLORS[idx % BAR_COLORS.length],
                                }}
                              >
                                #{idx + 1}
                              </div>
                              <div>
                                <p className="text-sm font-semibold leading-tight flex items-center gap-1.5">
                                  {s.latestSession?.isActive === 1 ? (
                                    <span className="relative flex h-2 w-2 shrink-0">
                                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-400 opacity-75"></span>
                                      <span className="relative inline-flex h-2 w-2 rounded-full bg-green-500"></span>
                                    </span>
                                  ) : (
                                    <span className="relative flex h-2 w-2 shrink-0">
                                      <span className="relative inline-flex h-2 w-2 rounded-full bg-red-500"></span>
                                    </span>
                                  )}
                                  {s.staffName}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                  {s.staffMobile}
                                </p>
                              </div>
                            </div>
                            <Badge variant="secondary" className="text-xs">
                              {s.orderCount} orders
                            </Badge>
                          </div>
                          <div className="grid grid-cols-3 gap-2 text-center">
                            <div className="rounded-md bg-green-50 dark:bg-green-950/30 p-2">
                              <p className="text-[10px] uppercase tracking-wide text-green-600 dark:text-green-400 font-medium">
                                Cash
                              </p>
                              <p className="text-sm font-bold text-green-700 dark:text-green-300">
                                {formatCurrency(s.cash)}
                              </p>
                            </div>
                            <div className="rounded-md bg-indigo-50 dark:bg-indigo-950/30 p-2">
                              <p className="text-[10px] uppercase tracking-wide text-indigo-600 dark:text-indigo-400 font-medium">
                                UPI
                              </p>
                              <p className="text-sm font-bold text-indigo-700 dark:text-indigo-300">
                                {formatCurrency(s.upi)}
                              </p>
                            </div>
                            <div className="rounded-md bg-violet-50 dark:bg-violet-950/30 p-2">
                              <p className="text-[10px] uppercase tracking-wide text-violet-600 dark:text-violet-400 font-medium">
                                Total
                              </p>
                              <p className="text-sm font-bold text-violet-700 dark:text-violet-300">
                                {formatCurrency(s.totalCollection)}
                              </p>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </div>
              )}
            </TabsContent>

            {/* ─── Table Tab ───────────────────────────────────── */}
            <TabsContent value="table">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">
                    Detailed Staff Collection
                  </CardTitle>
                  <CardDescription>
                    {startDate && endDate
                      ? startDate.toDateString() === endDate.toDateString()
                        ? `Report for ${format(startDate, "dd MMM yyyy")}`
                        : `Report from ${format(startDate, "dd MMM yyyy")} to ${format(endDate, "dd MMM yyyy")}`
                      : "Select a date range"}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="rounded-md border">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="w-[40px]">#</TableHead>
                          <TableHead>Staff Name</TableHead>
                          <TableHead className="hidden sm:table-cell">
                            Mobile
                          </TableHead>
                          <TableHead className="text-center">Orders</TableHead>
                          <TableHead className="text-right">Cash</TableHead>
                          <TableHead className="text-right">UPI</TableHead>
                          <TableHead className="text-right hidden md:table-cell">
                            Coupon ₹60
                          </TableHead>
                          <TableHead className="text-right hidden md:table-cell">
                            Coupon ₹100
                          </TableHead>
                          <TableHead className="text-right">Total</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {staffTableData.map((s, idx) => (
                          <TableRow key={s.staffId}>
                            <TableCell className="font-medium text-muted-foreground">
                              {idx + 1}
                            </TableCell>
                            <TableCell>
                              <div>
                                <p className="font-medium flex items-center gap-1.5">
                                  {s.latestSession?.isActive === 1 ? (
                                    <span className="relative flex h-2 w-2 shrink-0">
                                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-400 opacity-75"></span>
                                      <span className="relative inline-flex h-2 w-2 rounded-full bg-green-500"></span>
                                    </span>
                                  ) : (
                                    <span className="relative flex h-2 w-2 shrink-0">
                                      <span className="relative inline-flex h-2 w-2 rounded-full bg-red-500"></span>
                                    </span>
                                  )}
                                  {s.staffName}
                                </p>
                                <p className="text-xs text-muted-foreground sm:hidden">
                                  {s.staffMobile}
                                </p>
                              </div>
                            </TableCell>
                            <TableCell className="hidden sm:table-cell text-muted-foreground">
                              {s.staffMobile}
                            </TableCell>
                            <TableCell className="text-center">
                              <Badge variant="outline">{s.orderCount}</Badge>
                            </TableCell>
                            <TableCell className="text-right font-medium text-green-600 dark:text-green-400">
                              {formatCurrency(s.cash)}
                            </TableCell>
                            <TableCell className="text-right font-medium text-indigo-600 dark:text-indigo-400">
                              {formatCurrency(s.upi)}
                            </TableCell>
                            <TableCell className="text-right hidden md:table-cell">
                              {s.coupon60.count > 0 ? (
                                <span>
                                  {s.coupon60.count}× ({formatCurrency(s.coupon60.amount)})
                                </span>
                              ) : (
                                <span className="text-muted-foreground">—</span>
                              )}
                            </TableCell>
                            <TableCell className="text-right hidden md:table-cell">
                              {s.coupon100.count > 0 ? (
                                <span>
                                  {s.coupon100.count}× ({formatCurrency(s.coupon100.amount)})
                                </span>
                              ) : (
                                <span className="text-muted-foreground">—</span>
                              )}
                            </TableCell>
                            <TableCell className="text-right font-bold">
                              {formatCurrency(s.totalCollection)}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                      {staffTableData.length > 1 && grandTotal && (
                        <TableFooter>
                          <TableRow>
                            <TableCell colSpan={3} className="font-bold">
                              Grand Total
                            </TableCell>
                            <TableCell className="text-center font-bold">
                              {grandTotal.orderCount}
                            </TableCell>
                            <TableCell className="text-right font-bold text-green-600 dark:text-green-400">
                              {formatCurrency(grandTotal.cash)}
                            </TableCell>
                            <TableCell className="text-right font-bold text-indigo-600 dark:text-indigo-400">
                              {formatCurrency(grandTotal.upi)}
                            </TableCell>
                            <TableCell className="text-right font-bold hidden md:table-cell">
                              {grandTotal.coupon60.count}× (
                              {formatCurrency(grandTotal.coupon60.amount)})
                            </TableCell>
                            <TableCell className="text-right font-bold hidden md:table-cell">
                              {grandTotal.coupon100.count}× (
                              {formatCurrency(grandTotal.coupon100.amount)})
                            </TableCell>
                            <TableCell className="text-right font-bold text-lg">
                              {formatCurrency(grandTotal.totalCollection)}
                            </TableCell>
                          </TableRow>
                        </TableFooter>
                      )}
                    </Table>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </>
      )}
    </div>
  );
};
