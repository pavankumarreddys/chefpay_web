import { useEffect, useState, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { format } from "date-fns";
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ArrowLeft,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  History,
  Loader2,
  LogIn,
  LogOut,
  Monitor,
  Smartphone,
} from "lucide-react";
import { apiGet } from "@/api/apis";

// ─── Types ──────────────────────────────────────────────

interface SessionEntry {
  sessionId: number;
  deviceId: string;
  actionType: string;
  loginMethod: string;
  ipAddress: string;
  userAgent: string;
  isActive: number;
  tokenIssuedAt: string;
  loggedOutAt: string | null;
  createdAt: string;
}

interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

interface HistoryResponse {
  message: string;
  pagination: Pagination;
  data: SessionEntry[];
}

// ─── Helpers ────────────────────────────────────────────

const parseUserAgent = (ua: string) => {
  if (!ua) return { browser: "Unknown", os: "Unknown", isMobile: false };

  let browser = "Unknown";
  if (ua.includes("Edg/")) browser = "Edge";
  else if (ua.includes("Chrome/")) browser = "Chrome";
  else if (ua.includes("Firefox/")) browser = "Firefox";
  else if (ua.includes("Safari/") && !ua.includes("Chrome")) browser = "Safari";

  let os = "Unknown";
  if (ua.includes("Windows")) os = "Windows";
  else if (ua.includes("Mac OS")) os = "macOS";
  else if (ua.includes("Linux")) os = "Linux";
  else if (ua.includes("Android")) os = "Android";
  else if (ua.includes("iPhone") || ua.includes("iPad")) os = "iOS";

  const isMobile = ua.includes("Mobile") || ua.includes("Android") || ua.includes("iPhone");

  return { browser, os, isMobile };
};

const formatDateTime = (dateStr: string | null) => {
  if (!dateStr) return "—";
  return format(new Date(dateStr), "dd MMM yyyy, hh:mm a");
};

const getSessionDuration = (loginTime: string, logoutTime: string | null) => {
  if (!logoutTime || !loginTime) return null;
  const loginMs = new Date(loginTime).getTime();
  const logoutMs = new Date(logoutTime).getTime();
  if (isNaN(loginMs) || isNaN(logoutMs)) return null;
  const diff = logoutMs - loginMs;
  if (diff < 0 || diff > 30 * 24 * 60 * 60 * 1000) return null; // invalid or > 30 days
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
  if (days > 0) return `${days}d ${hours}h ${minutes}m`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  if (minutes > 0) return `${minutes}m`;
  return "< 1m";
};

// ─── Component ──────────────────────────────────────────

const UserHistory: React.FC = () => {
  const { userId } = useParams<{ userId: string }>();
  const navigate = useNavigate();

  // Filter state
  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);
  const [itemsPerPage, setItemsPerPage] = useState(20);

  // Data state
  const [sessions, setSessions] = useState<SessionEntry[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [loading, setLoading] = useState(false);

  // User info from location state
  const [userName, setUserName] = useState("User");
  const [userMobile, setUserMobile] = useState("");

  useEffect(() => {
    // Read user info passed via navigation state
    const state = window.history.state?.usr;
    if (state?.name) setUserName(state.name);
    if (state?.mobile) setUserMobile(state.mobile);
  }, []);

  // ─── Fetch History ──────────────────────────────────────

  const fetchHistory = useCallback(async () => {
    if (!userId) return;
    setLoading(true);

    try {
      let url = `/session/history/${userId}?page=${currentPage}&limit=${itemsPerPage}`;
      if (startDate) url += `&startDate=${format(startDate, "yyyy-MM-dd")}`;
      if (endDate) url += `&endDate=${format(endDate, "yyyy-MM-dd")}`;

      const response = await apiGet<HistoryResponse>(url);
      if (response?.data) {
        setSessions(response.data.data || []);
        setPagination(response.data.pagination || null);
      }
    } catch (error) {
      console.error("Error fetching login history:", error);
      setSessions([]);
      setPagination(null);
    } finally {
      setLoading(false);
    }
  }, [userId, currentPage, itemsPerPage, startDate, endDate]);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  // ─── Pagination Helpers ─────────────────────────────────

  const totalPages = pagination?.totalPages || 1;

  const getPageNumbers = () => {
    const pages: (number | string)[] = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      pages.push(1);
      if (currentPage > 3) pages.push("...");
      const start = Math.max(2, currentPage - 1);
      const end = Math.min(totalPages - 1, currentPage + 1);
      for (let i = start; i <= end; i++) pages.push(i);
      if (currentPage < totalPages - 2) pages.push("...");
      pages.push(totalPages);
    }
    return pages;
  };

  // ─── Render ─────────────────────────────────────────────

  return (
    <div className="w-full space-y-6 p-2 md:p-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="icon"
            onClick={() => navigate(-1)}
            className="shrink-0"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight flex items-center gap-2">
              <History className="h-7 w-7 text-primary" />
              Login History
            </h1>
            <p className="text-muted-foreground text-sm mt-1">
              {userName}
              {userMobile ? ` • ${userMobile}` : ""}
            </p>
          </div>
        </div>
        {pagination && (
          <Badge variant="secondary" className="text-sm">
            {pagination.total} total session{pagination.total !== 1 ? "s" : ""}
          </Badge>
        )}
      </div>

      {/* ─── Filters ──────────────────────────────────────── */}
      <Card>
        <CardContent className="pt-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {/* Date Range */}
            <div className="space-y-1.5 sm:col-span-2 lg:col-span-2">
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
                    setCurrentPage(1);
                  }}
                  placeholderText="All time — select to filter"
                  isClearable
                  wrapperClassName="w-full"
                  className="flex h-10 w-full rounded-md border border-input bg-background pl-10 pr-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
                  dateFormat="MM/dd/yyyy"
                  maxDate={new Date()}
                />
              </div>
            </div>

            {/* Items Per Page */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                Per Page
              </label>
              <Select
                value={String(itemsPerPage)}
                onValueChange={(v) => {
                  setItemsPerPage(Number(v));
                  setCurrentPage(1);
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="10">10 / page</SelectItem>
                  <SelectItem value="20">20 / page</SelectItem>
                  <SelectItem value="50">50 / page</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* ─── Loading ──────────────────────────────────────── */}
      {loading && (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <span className="ml-3 text-muted-foreground">Loading history…</span>
        </div>
      )}

      {/* ─── No Data ──────────────────────────────────────── */}
      {!loading && sessions.length === 0 && (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <History className="h-12 w-12 text-muted-foreground/40 mb-4" />
            <h3 className="text-lg font-semibold">No Login History</h3>
            <p className="text-sm text-muted-foreground mt-1 max-w-md">
              No login sessions found for this user. Try changing the date range filter.
            </p>
          </CardContent>
        </Card>
      )}

      {/* ─── Sessions Table ───────────────────────────────── */}
      {!loading && sessions.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Session History</CardTitle>
            <CardDescription>
              Showing {sessions.length} of {pagination?.total || sessions.length} sessions
              {startDate && endDate
                ? ` from ${format(startDate, "dd MMM yyyy")} to ${format(endDate, "dd MMM yyyy")}`
                : startDate
                  ? ` from ${format(startDate, "dd MMM yyyy")}`
                  : ""}
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[50px]">#</TableHead>
                    <TableHead>Login Time</TableHead>
                    <TableHead>Logout Time</TableHead>
                    <TableHead>Duration</TableHead>
                    <TableHead>Method</TableHead>
                    <TableHead>Device</TableHead>
                    <TableHead>IP Address</TableHead>
                    <TableHead className="text-center">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sessions.map((session, idx) => {
                    const { browser, os, isMobile } = parseUserAgent(session.userAgent);
                    const duration = getSessionDuration(session.tokenIssuedAt, session.loggedOutAt);
                    const serialNo = (currentPage - 1) * itemsPerPage + idx + 1;

                    return (
                      <TableRow key={session.sessionId}>
                        <TableCell className="text-muted-foreground font-medium">
                          {serialNo}
                        </TableCell>

                        {/* Login Time */}
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <LogIn className="h-3.5 w-3.5 text-green-500 shrink-0" />
                            <span className="text-sm">{formatDateTime(session.tokenIssuedAt)}</span>
                          </div>
                        </TableCell>

                        {/* Logout Time */}
                        <TableCell>
                          {session.loggedOutAt ? (
                            <div className="flex items-center gap-2">
                              <LogOut className="h-3.5 w-3.5 text-red-500 shrink-0" />
                              <span className="text-sm">{formatDateTime(session.loggedOutAt)}</span>
                            </div>
                          ) : (
                            <span className="text-muted-foreground text-sm">—</span>
                          )}
                        </TableCell>

                        {/* Duration */}
                        <TableCell>
                          {duration ? (
                            <span className="text-sm font-medium">{duration}</span>
                          ) : session.isActive === 1 ? (
                            <span className="text-xs text-green-600 dark:text-green-400 font-medium">Active now</span>
                          ) : (
                            <span className="text-muted-foreground text-sm">—</span>
                          )}
                        </TableCell>

                        {/* Method */}
                        <TableCell>
                          <Badge variant="outline" className="text-xs capitalize">
                            {session.loginMethod || "—"}
                          </Badge>
                        </TableCell>

                        {/* Device */}
                        <TableCell>
                          <div className="flex items-center gap-1.5">
                            {isMobile ? (
                              <Smartphone className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                            ) : (
                              <Monitor className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                            )}
                            <span className="text-xs text-muted-foreground">
                              {browser} / {os}
                            </span>
                          </div>
                        </TableCell>

                        {/* IP */}
                        <TableCell>
                          <code className="text-xs bg-muted px-1.5 py-0.5 rounded">
                            {session.ipAddress || "—"}
                          </code>
                        </TableCell>

                        {/* Status */}
                        <TableCell className="text-center">
                          {session.isActive === 1 ? (
                            <span className="inline-flex items-center gap-1.5">
                              <span className="relative flex h-2 w-2">
                                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-400 opacity-75"></span>
                                <span className="relative inline-flex h-2 w-2 rounded-full bg-green-500"></span>
                              </span>
                              <span className="text-xs font-medium text-green-600 dark:text-green-400">Active</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5">
                              <span className="h-2 w-2 rounded-full bg-gray-400"></span>
                              <span className="text-xs font-medium text-muted-foreground">Ended</span>
                            </span>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>

            {/* ─── Pagination ─────────────────────────────── */}
            {pagination && totalPages > 1 && (
              <div className="flex items-center justify-between px-6 py-4 border-t">
                <p className="text-sm text-muted-foreground">
                  Page {currentPage} of {totalPages}
                </p>
                <div className="flex items-center gap-1">
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-8 w-8"
                    disabled={!pagination.hasPrevPage}
                    onClick={() => setCurrentPage((p) => p - 1)}
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  {getPageNumbers().map((pg, i) =>
                    pg === "..." ? (
                      <span key={`dot-${i}`} className="px-2 text-muted-foreground text-sm">
                        …
                      </span>
                    ) : (
                      <Button
                        key={pg}
                        variant={currentPage === pg ? "default" : "outline"}
                        size="icon"
                        className="h-8 w-8 text-xs"
                        onClick={() => setCurrentPage(pg as number)}
                      >
                        {pg}
                      </Button>
                    )
                  )}
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-8 w-8"
                    disabled={!pagination.hasNextPage}
                    onClick={() => setCurrentPage((p) => p + 1)}
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default UserHistory;
