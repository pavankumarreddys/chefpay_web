import { useEffect, useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Plus, Edit, Trash2, Upload, Download, FileSpreadsheet } from "lucide-react";
import ItemAddModal from "@/common/ItemAddModal";
import CreateMenuModal from "@/common/CreateMenuModal";
import EditMenuModal from "@/common/EditMenuModal";
import ItemEditModal from "@/common/ItemEditModal";
import * as XLSX from "xlsx";
import { saveAs } from "file-saver";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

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
  DialogFooter,
} from "@/components/ui/dialog";
import { apiGet, apiPost, apiPut, apiDelete } from "@/api/apis";
import { useSelector } from "react-redux";
import { AppState } from "@/store/storeTypes";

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
  price: number;
  categoryId: number;
  categoryName: string;
  foodType: "veg" | "non-veg";
  isVeg: boolean;
  image: string;
  canteenId: number;
  canteenName: string;
  status: number;
  createdAt: string;
  updatedAt: string;
}

interface ApiCategory {
  id: number;
  name: string;
  description: string | null;
  status: string;
  createdAt: number;
  updatedAt: number;
}

const ItemsList: React.FC = () => {
  const currentUserData = useSelector((state: AppState) => state.currentUserData);

  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [isCreateMenuModalOpen, setIsCreateMenuModalOpen] = useState<boolean>(false);
  const [isEditMenuModalOpen, setIsEditMenuModalOpen] = useState<boolean>(false);
  const [modalMode, setModalMode] = useState<"add" | "edit">("add");

  const [items, setItems] = useState<MenuItem[]>([]);
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>("home");
  const [newCategoryName, setNewCategoryName] = useState<string>("");

  const [categories, setCategories] = useState<Category[]>([
    { id: 0, name: "Home", count: 0, active: true },
  ]);
  const [apiCategories, setApiCategories] = useState<ApiCategory[]>([]);

  // Canteens state
  const [canteens, setCanteens] = useState<Array<{ id: number; name: string }>>([]);
  const [selectedCanteen, setSelectedCanteen] = useState<number | undefined>(undefined);

  const [menuData, setMenuData] = useState<any | null>(null);
  const [toast, setToast] = useState<{ title: string; description: string; variant?: string } | null>(null);

  const showToast = (title: string, description: string, variant = "default") => {
    setToast({ title, description, variant });
    setTimeout(() => setToast(null), 4000);
  };

  // Fetch canteens for logged-in user
  const fetchCanteensForUser = async () => {
    if (!currentUserData) {
      console.log("No currentUserData yet, skipping canteen fetch");
      return;
    }

    // Try multiple possible user ID fields
    const userId = currentUserData?.id || currentUserData?.userId || currentUserData?.user_id;
    
    if (!userId) {
      console.error("User ID not found in currentUserData:", currentUserData);
      return;
    }

    console.log("Fetching canteens for user ID:", userId);

    try {
      const response = await apiGet(`/admin/getCanteensByUserId/${userId}`);
      console.log("Canteens API response:", response);

      if (response?.status === 200) {
        const rawData = response.data;
        const canteenArray = Array.isArray(rawData)
          ? rawData
          : rawData?.data || rawData?.canteens || [];

        const mapped = canteenArray.map((c: any) => ({
          id: Number(c.id),
          name: c.name || "Unnamed Canteen",
        }));

        console.log("Mapped canteens:", mapped);
        setCanteens(mapped);

        // Auto-select first canteen if none selected
        if (mapped.length > 0 && !selectedCanteen) {
          setSelectedCanteen(mapped[0].id);
          console.log("Auto-selected canteen:", mapped[0].id);
        }
      }
    } catch (error: any) {
      console.error("Error fetching canteens:", error.response || error);
    }
  };

  // Fetch items by selected canteen
  const fetchItems = async () => {
    if (!selectedCanteen) return;

    try {
      const response = await apiGet(`/items/getItemsByCanteenforweb/${selectedCanteen}`);
      if (response.status === 200) {
        setItems(response.data.data || []);
      }
    } catch (error) {
      console.error("Error fetching items:", error);
    }
  };

  // Fetch menu
  const fetchMenuByCanteenID = async () => {
    if (!selectedCanteen) return;

    try {
      const response = await apiGet(`/menus/getMenuByCanteenID/${selectedCanteen}`);
      if (response.status === 200 && response.data.data) {
        setMenuData(response.data.data);
      } else {
        setMenuData(null);
      }
    } catch (error) {
      setMenuData(null);
      console.error("Error fetching menu:", error);
    }
  };

  // Fetch categories from API
  const fetchCategories = async () => {
    try {
      if (!selectedCanteen) return;
      console.log("selectedCanteenboom:", selectedCanteen);
      const response = await apiGet(`/categories/getAllCategories/${selectedCanteen}`);
      const apiData: ApiCategory[] = response.data?.data || [];
      setApiCategories(apiData);

      // Always start fresh: Home + only what API returns
      const freshCategories: Category[] = [
        { id: 0, name: "Home", count: 0, active: true },
      ];

      apiData.forEach((apiCat) => {
        freshCategories.push({
          id: apiCat.id,
          name: apiCat.name,
          count: 0,
          active: false,
        });
      });

      setCategories(freshCategories);
      setSelectedCategory("home");
    } catch (error) {
      console.error("Error fetching categories:", error);
      // On error, reset to only Home
      setCategories([{ id: 0, name: "Home", count: 0, active: true }]);
      setSelectedCategory("home");
    }
  };

  console.log("ItemsList render - selectedCanteen:", selectedCanteen);
  // Effects
  useEffect(() => {
    console.log("currentUserData updated:", currentUserData);
    if (currentUserData) {
      fetchCanteensForUser();
    }
  }, [currentUserData]);

  useEffect(() => {
    console.log("selectedCanteen changed:", selectedCanteen);
    if (selectedCanteen) {
      fetchItems();
      fetchMenuByCanteenID();
      fetchCategories();

    }
  }, [selectedCanteen]);

  useEffect(() => {
    console.log("canteens state updated:", canteens);
  }, [canteens]);

  // Dynamic category counts
  const getCategoryCount = (categoryName: string): number => {
    if (categoryName.toLowerCase() === "home") return items.length;
    return items.filter(item => item.categoryName?.toLowerCase() === categoryName.toLowerCase()).length;
  };

  const updatedCategories = categories.map(cat => ({
    ...cat,
    count: getCategoryCount(cat.name),
    active: selectedCategory === cat.name.toLowerCase(),
  }));

  const filteredMenuItems =
    selectedCategory === "home"
      ? items
      : items.filter(item => item.categoryName?.toLowerCase() === selectedCategory.toLowerCase());

  const handleCategoryClick = (name: string) => setSelectedCategory(name.toLowerCase());
  const handleAddItem = () => {
    setModalMode("add");
    setEditingItem(null);
    setIsModalOpen(true);
  };
  const handleEditItem = (item: MenuItem) => {
    setModalMode("edit");
    setEditingItem(item);
    setIsModalOpen(true);
  };

  const handleDeleteItem = async (itemId: number) => {
    if (!confirm("Are you sure you want to delete this item?")) return;

    try {
      const response = await apiDelete(`/items/deleteItem/${itemId}`, {});
      if (response.status === 200) {
        setItems(prev => prev.filter(item => item.id !== itemId));
        showToast("Success", "Item deleted successfully", "success");
      }
    } catch (error) {
      showToast("Error", "Failed to delete item", "destructive");
    }
  };

  const handleModalSubmit = async (
    idOrFormData: number | any,
    formData?: any
  ): Promise<void> => {
    if (modalMode === "add") {
      try {
        idOrFormData = {
          ...idOrFormData,
          canteenId: selectedCanteen
        };

        const response = await apiPost("/items/createItem", idOrFormData);
        if (response.status === 201) {
          fetchItems();
          showToast("Success", "Item created successfully", "success");
          setIsModalOpen(false);
        } else {
          showToast("Error", "Failed to create item", "destructive");
        }
      } catch (error) {
        console.error("Error creating item:", error);
        showToast("Error", "Failed to create item", "destructive");
      }
    } else if (modalMode === "edit" && editingItem && formData) {
      try {
        const id = idOrFormData; // first arg is ID
        // Merge existing item and form values
        const mergedData = { ...editingItem, ...formData };
        mergedData.canteenId = selectedCanteen;

        // Build payload exactly as backend expects
        const payload = {
          description: mergedData.description ?? "",
          price: mergedData.price ?? 0,
          staffPrice: mergedData.staffPrice ?? 0,
          foodType: mergedData.foodType ?? "",
          image: mergedData.image ?? "",
          canteenId: mergedData.canteenId ?? 1,
          categoryId: mergedData.categoryId ?? 1,
        };

        console.log("Updating item with ID:", id, payload);

        const response = await apiPut(`/items/updateItem/${id}`, payload);
        if (response.status === 200) {
          fetchItems();
          showToast("Success", "Item updated successfully", "success");
          setIsModalOpen(false);
        } else {
          showToast("Error", "Failed to update item", "destructive");
        }
      } catch (error) {
        console.error("Error updating item:", error);
        showToast("Error", "Failed to update item", "destructive");
      }
    }
  };

  const handleCreateMenuSubmit = async (menuData: any) => {
    menuData.canteenId = selectedCanteen;
    try {
      const response = await apiPost("/menus/createMenu", menuData);
      if (response.status === 201) {
        showToast("Success", "Menu created successfully", "success");
        setIsCreateMenuModalOpen(false);
        fetchMenuByCanteenID();
      }
    } catch (error) {
      showToast("Error", "Failed to create menu", "destructive");
    }
  };

  // Download Excel template with prefilled column headers from ItemAddModal keys
  const handleDownloadTemplate = () => {
    const templateHeaders = [
      "name",
      "description",
      "price",
      "staffPrice",
      "categoryId",
      "foodType",
      "image",
    ];

    // Build category data (exclude "Home")
    const categoryData = categories
      .filter((c) => c.name.toLowerCase() !== "home")
      .map((c) => ({ categoryId: c.id, categoryName: c.name }));

    // Create a sample row using first real category if available
    const sampleRow = {
      name: "Example Item",
      description: "A short description of the item",
      price: 99,
      staffPrice: 80,
      categoryId: categoryData.length > 0 ? categoryData[0].categoryId : 1,
      foodType: "veg",
      image: "https://example.com/image.jpg",
    };

    const worksheet = XLSX.utils.json_to_sheet([sampleRow], {
      header: templateHeaders,
    });

    // Set column widths for readability
    worksheet["!cols"] = [
      { wch: 20 }, // name
      { wch: 40 }, // description
      { wch: 10 }, // price
      { wch: 12 }, // staffPrice
      { wch: 12 }, // categoryId
      { wch: 12 }, // foodType
      { wch: 40 }, // image
      { wch: 5 },  // gap
      { wch: 15 }, // Category ID
      { wch: 25 }, // Category Name
      { wch: 5 },  // gap
      { wch: 15 }, // Food Type Options
    ];

    // Add category reference table to the right side (columns I & J)
    if (categoryData.length > 0) {
      const catHeaderIdCell = XLSX.utils.encode_cell({ r: 0, c: 8 });
      const catHeaderNameCell = XLSX.utils.encode_cell({ r: 0, c: 9 });
      worksheet[catHeaderIdCell] = { v: "Category ID", t: "s" };
      worksheet[catHeaderNameCell] = { v: "Category Name", t: "s" };

      categoryData.forEach((cat, index) => {
        const idCell = XLSX.utils.encode_cell({ r: index + 1, c: 8 });
        const nameCell = XLSX.utils.encode_cell({ r: index + 1, c: 9 });
        worksheet[idCell] = { v: cat.categoryId, t: "n" };
        worksheet[nameCell] = { v: cat.categoryName, t: "s" };
      });
    }

    // Add foodType reference (column L, index 11)
    const foodTypeHeader = XLSX.utils.encode_cell({ r: 0, c: 11 });
    worksheet[foodTypeHeader] = { v: "Food Type Options", t: "s" };
    const foodTypeVeg = XLSX.utils.encode_cell({ r: 1, c: 11 });
    worksheet[foodTypeVeg] = { v: "veg", t: "s" };
    const foodTypeNonVeg = XLSX.utils.encode_cell({ r: 2, c: 11 });
    worksheet[foodTypeNonVeg] = { v: "non-veg", t: "s" };

    // Update the sheet range to include all reference columns
    const totalRows = Math.max(3, categoryData.length + 1); // at least 3 rows for foodType
    worksheet["!ref"] = XLSX.utils.encode_range(
      { r: 0, c: 0 },
      { r: totalRows - 1, c: 11 }
    );

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Items");

    const excelBuffer = XLSX.write(workbook, {
      bookType: "xlsx",
      type: "array",
    });
    const blob = new Blob([excelBuffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    saveAs(blob, "items_upload_template.xlsx");
    showToast("Success", "Template downloaded! Fill it and upload.", "success");
  };

  // Handle Excel file upload and bulk create items
  const handleUploadExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Reset file input so the same file can be re-uploaded if needed
    e.target.value = "";

    try {
      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data, { type: "array" });
      const sheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[sheetName];

      // Parse all rows, using defval to keep rows that have some empty cells
      const allRows: Record<string, string | number>[] = XLSX.utils.sheet_to_json(worksheet, {
        defval: "",
      });

      // Filter to only rows that have a valid "name" (ignore category reference columns & empty rows)
      const jsonData = allRows.filter(
        (row) => row.name && String(row.name).trim() !== "" && String(row.name).trim() !== "Category ID"
      );

      console.log("Parsed rows from Excel:", jsonData.length, jsonData);

      if (jsonData.length === 0) {
        showToast("Error", "The uploaded Excel file has no data rows.", "destructive");
        return;
      }

      // Validate required columns
      const requiredKeys = ["name", "description", "price", "categoryId", "foodType"];
      const firstRow = jsonData[0];
      const missingKeys = requiredKeys.filter((key) => !(key in firstRow));

      if (missingKeys.length > 0) {
        showToast(
          "Error",
          `Missing columns: ${missingKeys.join(", ")}. Please use the downloaded template.`,
          "destructive"
        );
        return;
      }

      // Build items array for bulk API
      const itemsToUpload = [];

      for (const row of jsonData) {
        // Normalize foodType: handle "Veg", "VEG", "Non-Veg", "NON-VEG", "nonveg", "Non Veg", etc.
        const rawFoodType = String(row.foodType || "veg").trim().toLowerCase().replace(/[\s_-]/g, "");
        const normalizedFoodType: "veg" | "non-veg" = rawFoodType.includes("non") ? "non-veg" : "veg";

        const item = {
          name: String(row.name || "").trim(),
          description: String(row.description || "").trim(),
          price: Number(row.price) || 0,
          staffPrice: Number(row.staffPrice) || 0,
          categoryId: Number(row.categoryId) || 1,
          foodType: normalizedFoodType,
          image: String(row.image || "").trim() || "https://cdn-icons-png.freepik.com/256/11680/11680860.png",
        };

        // Basic validation - skip rows with invalid price
        if (item.price <= 0) {
          continue;
        }

        itemsToUpload.push(item);
      }

      if (itemsToUpload.length === 0) {
        showToast("Error", "No valid items found in the Excel file.", "destructive");
        return;
      }

      // Send bulk request with canteenId + items array
      const bulkPayload = {
        canteenId: selectedCanteen!,
        items: itemsToUpload,
      };

      console.log("Bulk upload payload:", bulkPayload);

      try {
        const response = await apiPost("/items/bulkCreateItems", bulkPayload);
        if (response.status === 201 || response.status === 200) {
          fetchItems();
          showToast("Success", `${itemsToUpload.length} items uploaded successfully!`, "success");
        } else {
          showToast("Error", "Failed to upload items.", "destructive");
        }
      } catch (err: unknown) {
        const error = err as { response?: { data?: { message?: string } } };
        const message = error?.response?.data?.message || "Failed to upload items.";
        console.error("Bulk upload error:", error);
        showToast("Error", message, "destructive");
      }
    } catch (error) {
      console.error("Error parsing Excel file:", error);
      showToast("Error", "Failed to parse the Excel file. Please check the format.", "destructive");
    }
  };


  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-primary bg-clip-text text-transparent">
            Item List 
          </h1>
          <p className="text-muted-foreground mt-1">Manage your menu items and categories</p>
        </div>
        <div className="flex gap-3 items-center">
          {/* Canteen Selector */}
          <Select
            value={selectedCanteen ? String(selectedCanteen) : ""}
            onValueChange={(v) => setSelectedCanteen(Number(v))}
            disabled={canteens.length === 0}
          >
            <SelectTrigger className="w-64">
              <SelectValue placeholder={canteens.length === 0 ? "Loading canteens..." : "Select Canteen"} />
            </SelectTrigger>
            <SelectContent>
              {canteens.length === 0 ? (
                <SelectItem value="loading" disabled>Loading...</SelectItem>
              ) : (
                canteens.map((c) => (
                  <SelectItem key={c.id} value={String(c.id)}>
                    {c.name}
                  </SelectItem>
                ))
              )}
            </SelectContent>
          </Select>

          {menuData ? (
            <Button className="bg-gradient-primary" onClick={() => setIsEditMenuModalOpen(true)}>
              <Edit className="h-4 w-4 mr-2" />
              Edit Menu
            </Button>
          ) : (
            <Button variant="outline" onClick={() => setIsCreateMenuModalOpen(true)}>
              <Plus className="h-4 w-4 mr-2" />
              Create Menu
            </Button>
          )}

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline">
                <FileSpreadsheet className="h-4 w-4 mr-2" />
                Upload Items Excel
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={handleDownloadTemplate}>
                <Download className="h-4 w-4 mr-2" />
                Download Template
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => document.getElementById("excel-upload-input")?.click()}>
                <Upload className="h-4 w-4 mr-2" />
                Upload Excel
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <input
            id="excel-upload-input"
            type="file"
            accept=".xlsx,.xls,.csv,.numbers"
            className="hidden"
            onChange={handleUploadExcel}
          />

          <Button className="bg-gradient-primary" onClick={handleAddItem}>
            <Plus className="h-4 w-4 mr-2" />
            Add Item
          </Button>
        </div>
      </div>

      {/* Rest of your UI (Categories + Items Grid) - unchanged */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Categories Sidebar */}
        <div className="lg:col-span-1">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Categories</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {updatedCategories.map((category) => (
                <div
                  key={category.id}
                  onClick={() => handleCategoryClick(category.name)}
                  className={`flex items-center justify-between p-3 rounded-lg cursor-pointer transition-all ${
                    category.active
                      ? "bg-gradient-primary text-white shadow-md"
                      : "hover:bg-muted"
                  }`}
                >
                  <span className="font-medium">{category.name}</span>
                  <Badge variant={category.active ? "secondary" : "outline"}>
                    {category.count}
                  </Badge>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>

        {/* Items Grid */}
        <div className="lg:col-span-3">
          <div className="mb-4 flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              Showing {filteredMenuItems.length} item{filteredMenuItems.length !== 1 && "s"}
            </p>
          </div>

          {filteredMenuItems.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
              {filteredMenuItems.map((item) => (
                <Card key={item.id} className="hover:shadow-lg transition-all group">
                  <CardContent className="p-0">
                    <div className="relative aspect-square overflow-hidden rounded-t-lg">
                      <img
                        src={item.image || "https://cdn-icons-png.freepik.com/256/11680/11680860.png"}
                        alt={item.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                      />
                      <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-3">
                        <Button size="sm" onClick={() => handleEditItem(item)}>
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button size="sm" variant="destructive" onClick={() => handleDeleteItem(item.id)}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                    <div className="p-4">
                      <h3 className="font-semibold">{item.name}</h3>
                      <p className="text-sm text-muted-foreground">{item.categoryName}</p>
                      <p className="text-sm text-muted-foreground line-clamp-2 mt-1">
                        {item.description}
                      </p>
                      <div className="flex justify-between items-center mt-3">
                        <span className="text-lg font-bold">₹{item.price}</span>
                        <Badge variant={item.foodType === "veg" ? "default" : "destructive"}>
                          {item.foodType === "veg" ? "Veg" : "Non-Veg"}
                        </Badge>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <div className="text-center py-12">
              <h3 className="text-lg font-semibold">No items found</h3>
              <Button onClick={handleAddItem} className="mt-4">
                <Plus className="h-4 w-4 mr-2" />
                Add First Item
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Modals */}
      {modalMode === "add" ? (
        <ItemAddModal open={isModalOpen} onOpenChange={setIsModalOpen} mode="add" onSubmit={handleModalSubmit} categories={categories} />
      ) : (
        <ItemEditModal open={isModalOpen} onOpenChange={setIsModalOpen} editItem={editingItem!} onSubmit={handleModalSubmit} categories={categories} />
      )}

      <CreateMenuModal
        open={isCreateMenuModalOpen}
        onOpenChange={setIsCreateMenuModalOpen}
        menuItems={items}
        onSubmit={handleCreateMenuSubmit}
        categories={categories}
      />

      <EditMenuModal
        open={isEditMenuModalOpen}
        onOpenChange={setIsEditMenuModalOpen}
        menuItems={items}
        categories={categories}
        selectedCanteen={selectedCanteen!}
      />

      {/* Toast */}
      {toast && (
        <div className={`fixed top-4 right-4 z-50 p-4 rounded-lg shadow-lg ${toast.variant === "destructive" ? "bg-red-500 text-white" : "bg-green-500 text-white"}`}>
          <h4 className="font-bold">{toast.title}</h4>
          <p>{toast.description}</p>
        </div>
      )}
    </div>
  );
};

export default ItemsList;