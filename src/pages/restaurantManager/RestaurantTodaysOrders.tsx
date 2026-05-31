// RestaurantTodaysOrders.tsx  (Bar chart version)
import React, { useMemo } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";
import { Package } from "lucide-react";


// Redefine ItemCount type locally (should match RestaurantManagerDashboard)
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

interface RestaurantTodaysOrdersProps {
  itemsCount: ItemCount[];
  isLoading?: boolean;
}

const COLORS = [
  "#8b5cf6",
  "#ec4899",
  "#f59e0b",
  "#10b981",
  "#3b82f6",
  "#14b8a6",
  "#f43f5e",
  "#84cc16",
  "#6366f1",
];


const RestaurantTodaysOrders: React.FC<RestaurantTodaysOrdersProps> = ({
  itemsCount,
  isLoading = false,
}) => {
  // Sort and take top 15 by totalQuantity
  const chartData = useMemo(() => {
    return itemsCount
      .slice()
      .sort((a, b) => (b.totalQuantity ?? 0) - (a.totalQuantity ?? 0))
      .slice(0, 15)
      .map((item) => ({
        name: item.itemName,
        quantity: item.totalQuantity ?? 0,
      }));
  }, [itemsCount]);


  if (isLoading) {
    return (
      <div className="rounded-lg border bg-card p-8 shadow-sm">
        <div className="flex flex-col items-center justify-center gap-4">
          <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
          <p className="text-muted-foreground">Loading chart...</p>
        </div>
      </div>
    );
  }

  if (!itemsCount || itemsCount.length === 0 || chartData.length === 0) {
    return (
      <div className="rounded-lg border bg-card p-12 shadow-sm">
        <div className="flex flex-col items-center justify-center text-center text-muted-foreground">
          <Package className="w-16 h-16 mb-4 opacity-30" />
          <p className="text-lg font-medium">No items found</p>
          <p className="text-sm mt-1">
            Item chart will appear when items are available.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border bg-card p-6 shadow-sm">
      <h2 className="text-xl font-semibold mb-6 flex items-center gap-2">
        <Package className="w-6 h-6" />
        Item-wise Order Count (Top {chartData.length})
      </h2>

      <div className="h-96 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={chartData}
            margin={{ top: 20, right: 30, left: 20, bottom: 80 }}
          >
            <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
            <XAxis
              dataKey="name"
              angle={-45}
              textAnchor="end"
              height={100}
              tick={{ fontSize: 12 }}
            />
            <YAxis allowDecimals={false} />
            <Tooltip
              contentStyle={{
                backgroundColor: "hsl(var(--background))",
                border: "1px solid hsl(var(--border))",
                borderRadius: "8px",
              }}
              formatter={(value: number) => [`${value} units`, "Quantity"]}
            />
            {/* <Bar dataKey="quantity" radius={[8, 8, 0, 0]}>
              {chartData.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
              ))}
            </Bar> */}

            <Bar
              dataKey="quantity"
              radius={[8, 8, 0, 0]}
              label={{ position: "top", fontSize: 12, fill: "#fff" }}
            >
              {chartData.map((entry, index) => (
                <Cell
                  key={`cell-${index}`}
                  fill={COLORS[index % COLORS.length]}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      {itemsCount.length > 15 && (
        <p className="text-center text-sm text-muted-foreground mt-4">
          Showing top 15 items • {itemsCount.length - 15} more items not displayed
        </p>
      )}
    </div>
  );
};

export default RestaurantTodaysOrders;
