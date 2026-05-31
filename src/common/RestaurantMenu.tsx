import React, { useState, useMemo, useEffect } from "react";
import { apiGet } from "@/api/apis";
import { AppState } from "@/store/storeTypes";
import { useSelector } from "react-redux";
import {
  Card,
  CardContent,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type Restaurant = {
  id: string;
  name: string;
  adminName: string;
  mobileNumber: string;
  location: string;
  totalOrders: number;
  completedOrders: number;
  todayRevenue: number;
  image: string;
};

type ApiCategory = {
  id: number;
  name: string;
};

type ApiMenuItem = {
  itemId: number;
  itemName: string;
  categoryId: number;
  categoryName: string;
  price: string;
  foodType: "veg" | "non-veg";
  image: string;
  status: boolean;
  days: string[];
};

type MenuItem = {
  id: string;
  name: string;
  description: string;
  price: number;
  category: string;
  isVeg: boolean;
  image: string;
  availableDays: string[];
};

type Props = {
  restaurant: Restaurant;
};

const RestaurantMenu: React.FC<Props> = ({ restaurant }) => {
  const currentUserData = useSelector((state: AppState) => state.currentUserData);

  // Canteen Selection State
  const [canteens, setCanteens] = useState<Array<{ id: number; name: string }>>([]);
  const [selectedCanteen, setSelectedCanteen] = useState<number | null>(null);

  const [selectedCategory, setSelectedCategory] = useState("All Items");
  const [viewMode, setViewMode] = useState<"veg" | "non-veg" | "all">("all");
  const [selectedDay, setSelectedDay] = useState(() => {
    const today = new Date().getDay();
    const dayKeys = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    return dayKeys[today];
  });

  const [categories, setCategories] = useState<string[]>(["All Items"]);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState(true);

  const daysOfWeek = [
    { key: "Mon", label: "Monday", display: "Mon" },
    { key: "Tue", label: "Tuesday", display: "Tue" },
    { key: "Wed", label: "Wednesday", display: "Wed" },
    { key: "Thu", label: "Thursday", display: "Thu" },
    { key: "Fri", label: "Friday", display: "Fri" },
    { key: "Sat", label: "Saturday", display: "Sat" },
    { key: "Sun", label: "Sunday", display: "Sun" },
  ];

  const getCurrentDay = () => {
    const today = new Date().getDay();
    const dayKeys = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    return dayKeys[today];
  };

  // Fetch canteens for the logged-in user
  const fetchCanteens = async () => {
    if (!currentUserData) return;

    const userId = currentUserData?.id || currentUserData?.userId;
    if (!userId) {
      console.error("No userId found:", currentUserData);
      return;
    }

    try {
      const response = await apiGet(`/admin/getCanteensByUserId/${userId}`);
      if (response?.status === 200) {
        const raw = response.data;
        const list = Array.isArray(raw) ? raw : raw?.data || [];

        const mapped = list.map((c: any) => ({
          id: Number(c.id),
          name: c.name || "Unknown Canteen",
        }));

        setCanteens(mapped);

        // Auto-select first canteen from backend
        if (mapped.length > 0) {
          setSelectedCanteen(mapped[0].id);
        }
      }
    } catch (error) {
      console.error("Failed to fetch canteens:", error);
    }
  };

  // Fetch categories
  const fetchCategories = async () => {
    try {
      if (!selectedCanteen) return;
      const response = await apiGet(`/categories/getAllCategories/${selectedCanteen}`);
      const apiData: ApiCategory[] = response.data.data || [];
      const newCategories = apiData.map((cat) => cat.name);
      setCategories(["All Items", ...newCategories]);
    } catch (error) {
      console.error("Error fetching categories:", error);
    }
  };

  // Fetch menu for selected canteen
  const fetchMenuItems = async () => {
    if (!selectedCanteen) return;

    setLoading(true);
    try {
      const response = await apiGet(`/menus/getMenuByCanteenID/${selectedCanteen}`);

      const menus = response.data.data || [];
      const dayMap: Record<string, string[]> = {};

      const transformed: MenuItem[] = [];

      menus.forEach((menu: any) => {
        const dayKey = menu.dayOfWeek?.substring(0, 3) || "Mon";
        (menu.items || []).forEach((item: any) => {
          const id = String(item.id || item.itemId);

          if (!dayMap[id]) dayMap[id] = [];
          dayMap[id].push(dayKey);

          if (!transformed.find(t => t.id === id)) {
            transformed.push({
              id,
              name: item.name || item.itemName,
              description: item.description || `${item.categoryName} special`,
              price: Number(item.price),
              category: item.categoryName,
              isVeg: item.foodType === "veg",
              image: item.image || "",
              availableDays: [],
            });
          }
        });
      });

      const finalItems = transformed.map(item => ({
        ...item,
        availableDays: dayMap[item.id] || [],
      }));

      setMenuItems(finalItems);
    } catch (error) {
      console.error("Error fetching menu:", error);
      setMenuItems([]);
    } finally {
      setLoading(false);
    }
  };

  // Initial load
  useEffect(() => {
    if (currentUserData) {
      fetchCanteens();
    }
  }, [currentUserData]);

  // Reload menu when canteen changes
  useEffect(() => {
    if (selectedCanteen) {
      fetchMenuItems();
      fetchCategories();

    }
  }, [selectedCanteen]);

  // Filtered items logic
  const dayFilteredItems = useMemo(() => {
    return menuItems.filter((item) => {
      const dayMatch = item.availableDays.includes(selectedDay);
      const vegMatch =
        viewMode === "all" ||
        (viewMode === "veg" && item.isVeg) ||
        (viewMode === "non-veg" && !item.isVeg);
      return dayMatch && vegMatch;
    });
  }, [menuItems, selectedDay, viewMode]);

  const filteredItems = useMemo(() => {
    return dayFilteredItems.filter((item) =>
      selectedCategory === "All Items" || item.category === selectedCategory
    );
  }, [dayFilteredItems, selectedCategory]);

  const getCategoryCount = (category: string) => {
    if (category === "All Items") return dayFilteredItems.length;
    return dayFilteredItems.filter((i) => i.category === category).length;
  };

  const getActiveItemsText = () => {
    const count = filteredItems.length;
    const name = selectedCategory === "All Items" ? "all" : selectedCategory;
    return `Showing ${count} ${name.toLowerCase()} items`;
  };

  return (
    <div className="space-y-6">
      {/* Header with Canteen Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-primary bg-clip-text text-transparent">
            Menu Items
          </h1>
          <p className="text-muted-foreground mt-1">
            Browse the menu for {restaurant.name}
          </p>
        </div>

        {/* Canteen Dropdown */}
        <div className="flex items-center gap-4">
          <Select
            value={selectedCanteen ? String(selectedCanteen) : ""}
            onValueChange={(v) => setSelectedCanteen(Number(v))}
            disabled={canteens.length === 0}
          >
            <SelectTrigger className="w-64">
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
                <SelectItem value="none" disabled>
                  No canteens found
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

          {/* Veg/Non-Veg Filters */}
          <div className="flex gap-2">
            {[
              { key: "all", label: "All", icon: "🍽️" },
              { key: "veg", label: "Veg", icon: "🥗" },
              { key: "non-veg", label: "Non-Veg", icon: "🍖" },
            ].map((opt) => (
              <Button
                key={opt.key}
                size="sm"
                variant={viewMode === opt.key ? "default" : "outline"}
                onClick={() => setViewMode(opt.key as any)}
                className={viewMode === opt.key ? "bg-gradient-primary" : ""}
              >
                <span className="mr-1">{opt.icon}</span>
                {opt.label}
              </Button>
            ))}
          </div>
        </div>
      </div>

      {/* Loading State */}
      {loading && selectedCanteen && (
        <div className="text-center py-12">
          <p className="text-muted-foreground">Loading menu items...</p>
        </div>
      )}

      {/* Main Grid */}
      {!loading && selectedCanteen && (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Categories */}
          <div className="lg:col-span-1">
            <Card>
              <CardContent className="p-4 space-y-2">
                <h4 className="text-lg font-semibold text-white mb-3">Categories</h4>
                {categories.map((cat) => {
                  const count = getCategoryCount(cat);
                  return (
                    <div
                      key={cat}
                      onClick={() => setSelectedCategory(cat)}
                      className={`flex justify-between p-3 rounded-lg cursor-pointer transition-all ${
                        selectedCategory === cat
                          ? "bg-gradient-primary text-white"
                          : "hover:bg-muted"
                      }`}
                    >
                      <span>{cat}</span>
                      <Badge variant={selectedCategory === cat ? "secondary" : "outline"}>
                        {count}
                      </Badge>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          </div>

          {/* Menu Items */}
          <div className="lg:col-span-3 space-y-6">
            {/* Day Selector */}
            <Card>
              <CardContent className="p-4">
                <div className="flex justify-between items-center mb-3">
                  <h4 className="font-semibold text-white">Available Days</h4>
                  <span className="text-sm text-gray-400">Today: {getCurrentDay()}</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {daysOfWeek.map((day) => {
                    const isToday = getCurrentDay() === day.key;
                    const isActive = selectedDay === day.key;
                    return (
                      <Button
                        key={day.key}
                        size="sm"
                        variant={isActive ? "default" : "outline"}
                        onClick={() => setSelectedDay(day.key)}
                        className={isActive ? "bg-gradient-primary" : ""}
                      >
                        {day.display}
                        {isToday && <span className="ml-1">•</span>}
                      </Button>
                    );
                  })}
                </div>
              </CardContent>
            </Card>

            {/* Items Grid */}
            <div className="mb-4 text-sm text-muted-foreground">
              {getActiveItemsText()}
            </div>

            {filteredItems.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
                {filteredItems.map((item) => (
                  <Card key={item.id} className="overflow-hidden hover:shadow-lg transition-all group">
                    <div className="aspect-square relative overflow-hidden bg-gray-900">
                      <img
                        src={item.image}
                        alt={item.name}
                        className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300"
                        onError={(e) => {
                          (e.target as HTMLImageElement).src = "/placeholder-food.jpg";
                        }}
                      />
                    </div>
                    <CardContent className="p-4 space-y-3">
                      <div>
                        <h3 className="font-bold text-white">{item.name}</h3>
                        <p className="text-sm text-gray-400">{item.category}</p>
                      </div>
                      <p className="text-sm text-gray-300 line-clamp-2">{item.description}</p>
                      <div className="flex justify-between items-center">
                        <span className="text-xl font-bold text-white">₹{item.price}</span>
                        <Badge variant={item.isVeg ? "default" : "destructive"}>
                          {item.isVeg ? "Veg" : "Non-Veg"}
                        </Badge>
                      </div>
                      <p className="text-xs text-gray-500">
                        Available: {item.availableDays.length === 7 ? "All Days" : item.availableDays.join(", ")}
                      </p>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
              <div className="text-center py-16">
                <p className="text-gray-400 text-lg">No items available for selected filters</p>
                <p className="text-sm text-gray-500 mt-2">
                  Try changing day, category, or dietary preference.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default RestaurantMenu;