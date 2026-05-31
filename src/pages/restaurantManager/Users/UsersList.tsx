import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Card,
  CardContent,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Plus, Users, Trash2, KeyRound, History } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import { apiGet, apiPost, apiDelete, apiPut } from "@/api/apis";
import { useSelector } from "react-redux";
import { AppState } from "@/store/storeTypes";

// ─── Types ──────────────────────────────────────────────

interface StaffUser {
  id: number;
  mobile: string;
  firstName: string | null;
  lastName: string | null;
  fullName: string | null;
  role: string;
  status: number;
  roleId: number;
  roleName: string;
  canteenId: number | null;
  assignedAt: string;
  pinId: number | null;
  pin: string | null;
  pinIsActive: number | null;
  pinCreatedAt: string | null;
  pinUpdatedAt: string | null;
  latestSession?: {
    userId: number;
    sessionId: number;
    deviceId: string;
    actionType: string;
    loginMethod: string;
    ipAddress: string;
    userAgent: string;
    isActive: number;
    tokenIssuedAt: string;
    loggedOutAt: string | null;
    sessionTime: string;
  } | null;
}

interface RoleOption {
  id: number;
  role_name: string;
}

// ─── Component ──────────────────────────────────────────

const UsersList: React.FC = () => {
  const navigate = useNavigate();
  const currentUserData = useSelector(
    (state: AppState) => state.currentUserData
  );

  const [users, setUsers] = useState<StaffUser[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [isAddStaffModalOpen, setIsAddStaffModalOpen] = useState<boolean>(false);

  // Add Staff form state
  const [firstName, setFirstName] = useState<string>("");
  const [lastName, setLastName] = useState<string>("");
  const [mobile, setMobile] = useState<string>("");
  const [roleId, setRoleId] = useState<string>("");
  const [formError, setFormError] = useState<string>("");
  const [submitting, setSubmitting] = useState<boolean>(false);

  // Toast state
  const [toast, setToast] = useState<{
    title: string;
    description: string;
    variant?: string;
  } | null>(null);

  const showToast = (
    title: string,
    description: string,
    variant = "default"
  ) => {
    setToast({ title, description, variant });
    setTimeout(() => setToast(null), 4000);
  };

  const canteenId = currentUserData?.canteenId || 0;

  // Available roles for staff creation
  const [roleOptions, setRoleOptions] = useState<RoleOption[]>([]);

  // Canteens state
  const [canteens, setCanteens] = useState<Array<{ id: number; name: string }>>([]);
  const [selectedCanteenId, setSelectedCanteenId] = useState<string>("");

  // Filter canteen for user list
  const [filterCanteenId, setFilterCanteenId] = useState<number | undefined>(undefined);

  // Fetch canteens for logged-in user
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

        // Auto-select first canteen if none selected
        if (mapped.length > 0 && !selectedCanteenId) {
          setSelectedCanteenId(String(mapped[0].id));
        }

        // Auto-select filter canteen
        if (mapped.length > 0 && !filterCanteenId) {
          setFilterCanteenId(mapped[0].id);
        }
      }
    } catch (error) {
      console.error("Error fetching canteens:", error);
    }
  };

  // fetch roles
  const fetchRoles = async () => {
    try {
      const response = await apiGet("/user/get-roles");
      console.log("Roles response:", response);
      if (response?.data) {
        const roles = Array.isArray(response.data) ? response.data : [];
        setRoleOptions(roles.filter((r: RoleOption) => !["admin", "user"].includes(r.role_name?.toLowerCase())));
      }
    } catch (error) {
      console.error("Error fetching roles:", error);
    }
  };

  // ─── Fetch Users ────────────────────────────────────────
  const fetchUsers = async () => {
    const canteenToFetch = filterCanteenId || canteenId;
    if (!canteenToFetch) return;
    setLoading(true);
    try {
      const response = await apiGet(`/user/getStaffByCanteen/${canteenToFetch}`);
      if (response?.data) {
        setUsers(Array.isArray(response.data.data) ? response.data.data : []);
      }
    } catch (error) {
      console.error("Error fetching users:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRoles();
    fetchCanteensForUser();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canteenId]);

  // Re-fetch users when filter canteen changes
  useEffect(() => {
    if (filterCanteenId) {
      fetchUsers();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterCanteenId]);

  // ─── Add Staff ──────────────────────────────────────────
  const handleAddStaff = async () => {
    setFormError("");

    // Validation
    if (!firstName.trim()) {
      setFormError("Please enter a first name.");
      return;
    }
    if (!mobile || mobile.length < 10) {
      setFormError("Please enter a valid 10-digit mobile number.");
      return;
    }
    if (!roleId) {
      setFormError("Please select a role.");
      return;
    }
    if (!selectedCanteenId) {
      setFormError("Please select a canteen.");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        mobile: mobile,
        roleId: Number(roleId),
        canteenId: Number(selectedCanteenId),
      };

      const response = await apiPost("/user/createStaff", payload);

      if (response?.data) {
        showToast("Success", "Staff member added successfully.");
        setIsAddStaffModalOpen(false);
        resetForm();
        fetchUsers();
      }
    } catch (error: unknown) {
      const err = error as { response?: { data?: { message?: string } } };
      const message =
        err?.response?.data?.message || "Failed to add staff member.";
      setFormError(message);
      showToast("Error", message, "destructive");
    } finally {
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setFirstName("");
    setLastName("");
    setMobile("");
    setRoleId("");
    setSelectedCanteenId(canteens.length > 0 ? String(canteenId || canteens[0].id) : "");
    setFormError("");
  };

  // ─── Delete Staff ───────────────────────────────────────
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [userToDelete, setUserToDelete] = useState<StaffUser | null>(null);
  const [deleting, setDeleting] = useState(false);

  const openDeleteModal = (user: StaffUser) => {
    setUserToDelete(user);
    setIsDeleteModalOpen(true);
  };

  const handleDeleteStaff = async () => {
    if (!userToDelete) return;
    setDeleting(true);
    try {
      const response = await apiDelete(`/user/deleteUser/${userToDelete.id}`);
      if (response?.data) {
        showToast("Success", "Staff member deleted successfully.");
        setIsDeleteModalOpen(false);
        setUserToDelete(null);
        fetchUsers();
      }
    } catch (error: unknown) {
      const err = error as { response?: { data?: { message?: string } } };
      const message = err?.response?.data?.message || "Failed to delete staff member.";
      showToast("Error", message, "destructive");
    } finally {
      setDeleting(false);
    }
  };

  // ─── Change Pin ─────────────────────────────────────────
  const [isChangePinModalOpen, setIsChangePinModalOpen] = useState(false);
  const [userToChangePin, setUserToChangePin] = useState<StaffUser | null>(null);
  const [newPin, setNewPin] = useState("");
  const [pinError, setPinError] = useState("");
  const [changingPin, setChangingPin] = useState(false);

  const openChangePinModal = (user: StaffUser) => {
    setUserToChangePin(user);
    setNewPin("");
    setPinError("");
    setIsChangePinModalOpen(true);
  };

  const handleChangePin = async () => {
    setPinError("");
    if (!newPin || newPin.length < 4) {
      setPinError("Please enter a valid PIN (minimum 4 digits).");
      return;
    }
    if (!userToChangePin) return;
    setChangingPin(true);
    try {
      const isUpdate = !!userToChangePin.pin;
      let response;

      if (isUpdate) {
        // Update existing PIN: PUT /user/pin/:userId
        response = await apiPut(`/user/pin/${userToChangePin.id}`, {
          pin: newPin,
        });
      } else {
        // Create new PIN: POST /user/pin
        response = await apiPost("/user/pin", {
          userId: userToChangePin.id,
          pin: newPin,
        });
      }

      if (response?.data) {
        showToast("Success", isUpdate ? "PIN changed successfully." : "PIN added successfully.");
        setIsChangePinModalOpen(false);
        setUserToChangePin(null);
        setNewPin("");
        fetchUsers();
      }
    } catch (error: unknown) {
      const err = error as { response?: { data?: { message?: string } } };
      const message = err?.response?.data?.message || "Failed to change PIN.";
      setPinError(message);
      showToast("Error", message, "destructive");
    } finally {
      setChangingPin(false);
    }
  };

  const handleModalClose = (open: boolean) => {
    if (!open) {
      resetForm();
    }
    setIsAddStaffModalOpen(open);
  };

  const getRoleBadgeColor = (role: string) => {
    switch (role?.toLowerCase()) {
      case "admin":
        return "bg-red-100 text-red-800";
      case "canteenmanager":
      case "canteen manager":
        return "bg-blue-100 text-blue-800";
      case "canteenstaff":
      case "canteen staff":
        return "bg-green-100 text-green-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  // ─── Render ─────────────────────────────────────────────
  return (
    <div className="p-6 space-y-6">
      {/* Toast Notification */}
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

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Users</h1>
          <p className="text-muted-foreground">
            Manage staff members for your canteen
          </p>
        </div>
        <div className="flex items-center gap-3">
          {/* Canteen Filter */}
          <Select
            value={filterCanteenId ? String(filterCanteenId) : ""}
            onValueChange={(v) => setFilterCanteenId(Number(v))}
            disabled={canteens.length === 0}
          >
            <SelectTrigger className="w-56">
              <SelectValue placeholder={canteens.length === 0 ? "Loading canteens..." : "Select Canteen"} />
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
            onClick={() => setIsAddStaffModalOpen(true)}
            className="flex items-center gap-2"
          >
            <Plus className="h-4 w-4" />
            Add Staff
          </Button>
        </div>
      </div>

      {/* Users Table */}
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <p className="text-muted-foreground">Loading users...</p>
        </div>
      ) : users.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Users className="h-12 w-12 text-muted-foreground mb-4" />
            <p className="text-muted-foreground text-lg">No users found</p>
            <p className="text-muted-foreground text-sm mt-1">
              Click "Add Staff" to add a new staff member.
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Mobile</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>PIN</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map((user) => (
                  <TableRow
                    key={user.id}
                    className="cursor-pointer hover:bg-muted/50"
                    onClick={() =>
                      navigate(`/restaurant-users/${user.id}/history`, {
                        state: {
                          name:
                            user.fullName ||
                            `${user.firstName || ""} ${user.lastName || ""}`.trim() ||
                            "User",
                          mobile: user.mobile,
                        },
                      })
                    }
                  >
                    <TableCell className="font-medium">
                      {user.fullName || 
                        (user.firstName || user.lastName
                          ? `${user.firstName || ""} ${user.lastName || ""}`.trim()
                          : "N/A")}
                    </TableCell>
                    <TableCell>{user.mobile}</TableCell>
                    <TableCell>
                      <Badge className={getRoleBadgeColor(user.role)}>
                        {user.role || "N/A"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {user.latestSession?.isActive === 1 ? (
                        <span className="inline-flex items-center gap-1.5">
                          <span className="relative flex h-2.5 w-2.5">
                            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-400 opacity-75"></span>
                            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-green-500"></span>
                          </span>
                          <span className="text-xs font-medium text-green-600 dark:text-green-400">Online</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5">
                          <span className="relative flex h-2.5 w-2.5">
                            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-red-500"></span>
                          </span>
                          <span className="text-xs font-medium text-red-600 dark:text-red-400">Offline</span>
                        </span>
                      )}
                    </TableCell>
                    <TableCell>{user.pin || "—"}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-2" onClick={(e) => e.stopPropagation()}>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            navigate(`/restaurant-users/${user.id}/history`, {
                              state: {
                                name:
                                  user.fullName ||
                                  `${user.firstName || ""} ${user.lastName || ""}`.trim() ||
                                  "User",
                                mobile: user.mobile,
                              },
                            })
                          }
                          className="flex items-center gap-1"
                        >
                          <History className="h-4 w-4" />
                          History
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openChangePinModal(user)}
                          className="flex items-center gap-1"
                        >
                          <KeyRound className="h-4 w-4" />
                          {user.pin ? "Change Pin" : "Add Pin"}
                        </Button>
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => openDeleteModal(user)}
                          className="flex items-center gap-1"
                        >
                          <Trash2 className="h-4 w-4" />
                          Delete
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Add Staff Modal */}
      <Dialog open={isAddStaffModalOpen} onOpenChange={handleModalClose}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Add Staff Member</DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-4">
            {/* First Name */}
            <div className="space-y-2">
              <Label htmlFor="firstName">First Name</Label>
              <Input
                id="firstName"
                type="text"
                placeholder="Enter first name"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
              />
            </div>

            {/* Last Name */}
            <div className="space-y-2">
              <Label htmlFor="lastName">Last Name</Label>
              <Input
                id="lastName"
                type="text"
                placeholder="Enter last name"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
              />
            </div>

            {/* Mobile Number */}
            <div className="space-y-2">
              <Label htmlFor="mobile">Mobile Number</Label>
              <Input
                id="mobile"
                type="tel"
                placeholder="Enter 10-digit mobile number"
                value={mobile}
                onChange={(e) => {
                  const value = e.target.value.replace(/\D/g, "").slice(0, 10);
                  setMobile(value);
                }}
                maxLength={10}
              />
            </div>

            {/* Role Selection */}
            <div className="space-y-2">
              <Label htmlFor="role">Role</Label>
              <Select value={roleId} onValueChange={setRoleId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select a role" />
                </SelectTrigger>
                <SelectContent>
                  {roleOptions.map((role) => (
                    <SelectItem key={role.id} value={String(role.id)}>
                      {role.role_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Canteen Selection */}
            <div className="space-y-2">
              <Label htmlFor="canteen">Canteen</Label>
              <Select value={selectedCanteenId} onValueChange={setSelectedCanteenId}>
                <SelectTrigger>
                  <SelectValue placeholder={canteens.length === 0 ? "Loading canteens..." : "Select a canteen"} />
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

            {/* Error Message */}
            {formError && (
              <p className="text-sm text-red-500">{formError}</p>
            )}
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => handleModalClose(false)}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button onClick={handleAddStaff} disabled={submitting}>
              {submitting ? "Adding..." : "Add Staff"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Modal */}
      <Dialog open={isDeleteModalOpen} onOpenChange={setIsDeleteModalOpen}>
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle>Delete Staff Member</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground py-4">
            Are you sure you want to delete{" "}
            <span className="font-semibold text-foreground">
              {userToDelete
                ? userToDelete.fullName || `${userToDelete.firstName || ""} ${userToDelete.lastName || ""}`.trim() || "this user"
                : "this user"}
            </span>
            ? This action cannot be undone.
          </p>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsDeleteModalOpen(false)}
              disabled={deleting}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDeleteStaff}
              disabled={deleting}
            >
              {deleting ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Change Pin Modal */}
      <Dialog open={isChangePinModalOpen} onOpenChange={setIsChangePinModalOpen}>
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle>{userToChangePin?.pin ? "Change PIN" : "Add PIN"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <p className="text-sm text-muted-foreground">
              {userToChangePin?.pin ? "Change" : "Set"} PIN for{" "}
              <span className="font-semibold text-foreground">
                {userToChangePin
                  ? userToChangePin.fullName || `${userToChangePin.firstName || ""} ${userToChangePin.lastName || ""}`.trim() || "this user"
                  : "this user"}
              </span>
            </p>
            <div className="space-y-2">
              <Label htmlFor="newPin">New PIN</Label>
              <Input
                id="newPin"
                type="text"
                placeholder={userToChangePin?.pin ? "Enter new PIN" : "Enter PIN"}
                value={newPin}
                onChange={(e) => {
                  const value = e.target.value.replace(/\D/g, "").slice(0, 6);
                  setNewPin(value);
                }}
                maxLength={6}
              />
            </div>
            {pinError && (
              <p className="text-sm text-red-500">{pinError}</p>
            )}
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsChangePinModalOpen(false)}
              disabled={changingPin}
            >
              Cancel
            </Button>
            <Button onClick={handleChangePin} disabled={changingPin}>
              {changingPin ? (userToChangePin?.pin ? "Updating..." : "Adding...") : (userToChangePin?.pin ? "Update PIN" : "Add PIN")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default UsersList;
