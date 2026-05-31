import { useEffect, useState } from "react";
import {
  Card,
  CardContent,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Plus, Tag, Trash2, X } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
} from "@/components/ui/table";
import { apiGet, apiPost, apiDelete } from "@/api/apis";
import { useSelector } from "react-redux";
import { AppState } from "@/store/storeTypes";

// ─── Types ──────────────────────────────────────────────

interface Category {
  id: number;
  name: string;
  description: string | null;
  status: string | boolean | number;
  canteenId: number;
  createdAt: number;
  updatedAt: number;
}

interface CategoryRow {
  name: string;
  description: string;
}

// ─── Component ──────────────────────────────────────────

const CategoriesList: React.FC = () => {
  const currentUserData = useSelector(
    (state: AppState) => state.currentUserData
  );

  const canteenId = currentUserData?.canteenId || 0;

  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState<boolean>(false);

  // Canteens — single top-level selector
  const [canteens, setCanteens] = useState<Array<{ id: number; name: string }>>([]);
  const [selectedCanteenId, setSelectedCanteenId] = useState<number | undefined>(undefined);

  // Add Modal — multiple rows
  const [isAddModalOpen, setIsAddModalOpen] = useState<boolean>(false);
  const [categoryRows, setCategoryRows] = useState<CategoryRow[]>([{ name: "", description: "" }]);
  const [addFormError, setAddFormError] = useState<string>("");
  const [addSubmitting, setAddSubmitting] = useState<boolean>(false);

  // Delete confirm
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState<boolean>(false);

  // Toast
  const [toast, setToast] = useState<{
    title: string;
    description: string;
    variant?: string;
  } | null>(null);

  const showToast = (title: string, description: string, variant = "default") => {
    setToast({ title, description, variant });
    setTimeout(() => setToast(null), 4000);
  };

  // ─── Fetch Canteens ──────────────────────────────────────
  const fetchCanteensForUser = async () => {
    if (!currentUserData) return;
    const userId = currentUserData?.id;
    if (!userId) return;

    try {
      const response = await apiGet(`/admin/getCanteensByUserId/${userId}`);
      if (response?.status === 200) {
        const rawData = response.data;
        const canteenArray = Array.isArray(rawData)
          ? rawData
          : rawData?.data || rawData?.canteens || [];

        const mapped = canteenArray.map((c: { id: number; name?: string }) => ({
          id: Number(c.id),
          name: c.name || "Unnamed Canteen",
        }));
        setCanteens(mapped);

        if (mapped.length > 0 && !selectedCanteenId) {
          setSelectedCanteenId(mapped[0].id);
        }
      }
    } catch (error) {
      console.error("Error fetching canteens:", error);
    }
  };

  // ─── Fetch Categories ────────────────────────────────────
  const fetchCategories = async () => {
    const canteenToFetch = selectedCanteenId || canteenId;
    if (!canteenToFetch) return;
    setLoading(true);
    try {
      const response = await apiGet(`/categories/getAllCategories/${canteenToFetch}`);
      if (response?.status === 200) {
        setCategories(response.data?.data || []);
      }
    } catch (error) {
      console.error("Error fetching categories:", error);
    } finally {
      setLoading(false);
    }
  };

  // ─── Effects ─────────────────────────────────────────────
  useEffect(() => {
    fetchCanteensForUser();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canteenId]);

  useEffect(() => {
    if (selectedCanteenId) {
      fetchCategories();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCanteenId]);

  // ─── Multi-row helpers ───────────────────────────────────
  const handleRowChange = (index: number, field: keyof CategoryRow, value: string) => {
    setCategoryRows((prev) =>
      prev.map((row, i) => (i === index ? { ...row, [field]: value } : row))
    );
  };

  const addRow = () => {
    setCategoryRows((prev) => [...prev, { name: "", description: "" }]);
  };

  const removeRow = (index: number) => {
    setCategoryRows((prev) => prev.filter((_, i) => i !== index));
  };

  // ─── Add Categories (bulk) ───────────────────────────────
  const handleAddCategories = async () => {
    setAddFormError("");

    if (!selectedCanteenId) {
      setAddFormError("Please select a canteen first.");
      return;
    }

    const validRows = categoryRows.filter((r) => r.name.trim() !== "");
    if (validRows.length === 0) {
      setAddFormError("Please enter at least one category name.");
      return;
    }

    setAddSubmitting(true);
    try {
      const payload = validRows.map((r) => ({
        name: r.name.trim(),
        description: r.description.trim(),
        status: true,
        canteenId: selectedCanteenId,
      }));

      const response = await apiPost("/categories/createCategory", payload);

      if (response?.status === 201 || response?.status === 200) {
        showToast("Success", `${validRows.length} category${validRows.length > 1 ? "s" : ""} created successfully.`);
        setIsAddModalOpen(false);
        resetAddForm();
        fetchCategories();
      } else {
        setAddFormError("Failed to create categories.");
      }
    } catch (error: unknown) {
      const err = error as { response?: { data?: { message?: string } } };
      const message = err?.response?.data?.message || "Failed to create categories.";
      setAddFormError(message);
      showToast("Error", message, "destructive");
    } finally {
      setAddSubmitting(false);
    }
  };

  const resetAddForm = () => {
    setCategoryRows([{ name: "", description: "" }]);
    setAddFormError("");
  };

  const handleAddModalClose = (open: boolean) => {
    if (!open) resetAddForm();
    setIsAddModalOpen(open);
  };

  // ─── Delete Category ─────────────────────────────────────
  const openDeleteDialog = (id: number) => {
    setDeletingId(id);
    setIsDeleteDialogOpen(true);
  };

  const handleDeleteCategory = async () => {
    if (!deletingId) return;
    try {
      const response = await apiDelete(`/categories/deleteCategory/${deletingId}`, {});
      if (response?.status === 200) {
        showToast("Success", "Category deleted successfully.");
        setCategories((prev) => prev.filter((c) => c.id !== deletingId));
      } else {
        showToast("Error", "Failed to delete category.", "destructive");
      }
    } catch (error: unknown) {
      const err = error as { response?: { data?: { message?: string } } };
      const message = err?.response?.data?.message || "Failed to delete category.";
      showToast("Error", message, "destructive");
    } finally {
      setDeletingId(null);
      setIsDeleteDialogOpen(false);
    }
  };

  // ─── Render ──────────────────────────────────────────────
  return (
    <div className="p-6 space-y-6">
      {/* Toast */}
      {toast && (
        <div
          className={`fixed top-4 right-4 z-50 p-4 rounded-lg shadow-lg ${
            toast.variant === "destructive"
              ? "bg-red-500 text-white"
              : "bg-green-500 text-white"
          }`}
        >
          <p className="font-semibold">{toast.title}</p>
          <p className="text-sm">{toast.description}</p>
        </div>
      )}

      {/* ── Top Header with Canteen selector ─────────────── */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Categories</h1>
          <p className="text-muted-foreground">
            Manage item categories for your canteen
          </p>
        </div>
        <div className="flex items-center gap-3">
          {/* Common Canteen Selector */}
          <Select
            value={selectedCanteenId ? String(selectedCanteenId) : ""}
            onValueChange={(v) => setSelectedCanteenId(Number(v))}
            disabled={canteens.length === 0}
          >
            <SelectTrigger className="w-56">
              <SelectValue
                placeholder={
                  canteens.length === 0 ? "Loading canteens..." : "Select Canteen"
                }
              />
            </SelectTrigger>
            <SelectContent>
              {canteens.map((c) => (
                <SelectItem key={c.id} value={String(c.id)}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Button
            onClick={() => setIsAddModalOpen(true)}
            className="flex items-center gap-2"
            disabled={!selectedCanteenId}
          >
            <Plus className="h-4 w-4" />
            Add Categories
          </Button>
        </div>
      </div>

      {/* ── Categories Table ──────────────────────────────── */}
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <p className="text-muted-foreground">Loading categories...</p>
        </div>
      ) : categories.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Tag className="h-12 w-12 text-muted-foreground mb-4" />
            <p className="text-muted-foreground text-lg">No categories found</p>
            <p className="text-muted-foreground text-sm mt-1">
              Click "Add Categories" to create new categories.
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead className="w-12 text-center">#</TableHead>
                  <TableHead>Category Name</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead className="text-center">Status</TableHead>
                  <TableHead className="text-center w-28">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {categories.map((cat, index) => (
                  <TableRow key={cat.id} className="hover:bg-muted/30">
                    <TableCell className="text-center text-muted-foreground text-sm">
                      {index + 1}
                    </TableCell>
                    <TableCell className="font-medium">{cat.name}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {cat.description ?? "—"}
                    </TableCell>
                    <TableCell className="text-center">
                      <Badge
                        className={
                          cat.status === 1 || cat.status === true || cat.status === "active" || cat.status === "true"
                            ? "bg-green-100 text-green-800"
                            : "bg-gray-100 text-gray-600"
                        }
                      >
                        {cat.status === 1 || cat.status === true || cat.status === "active" || cat.status === "true"
                          ? "Active"
                          : "Inactive"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-center">
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => openDeleteDialog(cat.id)}
                      >
                        <Trash2 className="h-4 w-4 mr-1" />
                        Delete
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* ── Add Categories Modal (multi-row) ──────────────── */}
      <Dialog open={isAddModalOpen} onOpenChange={handleAddModalClose}>
        <DialogContent className="sm:max-w-[520px] max-h-[90vh] flex flex-col">
          <DialogHeader>
            <DialogTitle>Add Categories</DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-2 overflow-y-auto flex-1">
            {/* Canteen — shown as read-only info since it's set at page level */}
            <div className="flex items-center gap-2 px-1 py-2 bg-gray-50 rounded-lg border border-gray-200">
              <span className="text-sm text-gray-500 font-medium">Canteen:</span>
              <span className="text-sm font-semibold text-gray-800">
                {canteens.find((c) => c.id === selectedCanteenId)?.name ?? "—"}
              </span>
            </div>

            {/* Column headers */}
            <div className="grid grid-cols-[1fr_1fr_32px] gap-2 px-1">
              <Label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
                Category Name <span className="text-red-500">*</span>
              </Label>
              <Label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
                Description
              </Label>
              <span />
            </div>

            {/* Dynamic rows */}
            {categoryRows.map((row, index) => (
              <div key={index} className="grid grid-cols-[1fr_1fr_32px] gap-2 items-start">
                <Input
                  placeholder="e.g. Starters"
                  value={row.name}
                  onChange={(e) => handleRowChange(index, "name", e.target.value)}
                />
                <Input
                  placeholder="Optional"
                  value={row.description}
                  onChange={(e) => handleRowChange(index, "description", e.target.value)}
                />
                <Button
                  size="icon"
                  variant="ghost"
                  className="text-red-400 hover:text-red-600 hover:bg-red-50 mt-0.5"
                  onClick={() => removeRow(index)}
                  disabled={categoryRows.length === 1}
                  title="Remove row"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            ))}

            {/* Add row button */}
            <Button
              variant="outline"
              size="sm"
              className="w-full border-dashed"
              onClick={addRow}
            >
              <Plus className="h-4 w-4 mr-2" />
              Add Another Category
            </Button>

            {addFormError && (
              <p className="text-sm text-red-500">{addFormError}</p>
            )}
          </div>

          <DialogFooter className="pt-2">
            <Button
              variant="outline"
              onClick={() => handleAddModalClose(false)}
              disabled={addSubmitting}
            >
              Cancel
            </Button>
            <Button onClick={handleAddCategories} disabled={addSubmitting}>
              {addSubmitting
                ? "Creating..."
                : `Create ${categoryRows.filter((r) => r.name.trim()).length || ""} Categor${categoryRows.filter((r) => r.name.trim()).length === 1 ? "y" : "ies"}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Delete Confirm Dialog ─────────────────────────── */}
      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent className="sm:max-w-[380px]">
          <DialogHeader>
            <DialogTitle>Delete Category</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground py-2">
            Are you sure you want to delete this category? This action cannot be undone.
          </p>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsDeleteDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDeleteCategory}>
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default CategoriesList;

