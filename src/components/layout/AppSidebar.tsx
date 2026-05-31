import {
  Home,
  UtensilsCrossed,
  FileBarChart,
  Settings,
  Store,
  Users,
  LayoutList,
} from "lucide-react";
import { NavLink, useLocation } from "react-router-dom";
import { useSelector } from "react-redux";

import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { AppState } from "@/store/storeTypes";
import USER_ROLE from "@/utils/utils";

// role: "restaurant-admin"
const navigationAdminItems = [
  { title: "Dashboard", url: "/admin-dashboard", icon: Home },
  { title: "Canteen", url: "/restaurants-admin", icon: UtensilsCrossed },
  { title: "Reports", url: "/admin-reports", icon: FileBarChart },
];

// role: "restaurant-manager"
const navigationRestaurantManagerItems = [
  { title: "Dashboard", url: "/restaurant-manager-dashboard", icon: Home },
  { title: "Orders", url: "/restaurant-orders", icon: UtensilsCrossed },
  { title: "Canteen", url: "/restaurants-admin", icon: Store },
  { title: "Items List", url: "/restaurant-items", icon: Settings },
  { title: "Menu", url: "/restaurant-menu", icon: FileBarChart },
  { title: "Categories", url: "/restaurant-categories", icon: LayoutList },
  { title: "Users", url: "/restaurant-users", icon: Users },
  { title: "Reports", url: "/restaurant-reports", icon: FileBarChart },
];

// role: "canteen-staff"
const navigationStaffItems = [
  { title: "Items", url: "/restaurant-staff-items", icon: UtensilsCrossed },
];

export function AppSidebar() {
  const { state } = useSidebar();
  const collapsed = state === "collapsed";
  const location = useLocation();
  const currentPath = location.pathname;

  const currentUserData = useSelector(
    (state: AppState) => state.currentUserData,
  );
  const userRole = useSelector((state: AppState) => state.role);
  //console.log("userRole",userRole)
  //pick nav items based on role
  const navigationItems =
    userRole === USER_ROLE.ADMIN
      ? navigationAdminItems
      : userRole === USER_ROLE.CANTEEN_MANAGER
        ? navigationRestaurantManagerItems
        : userRole === USER_ROLE.STAFF
          ? navigationStaffItems
          : [];

  const isActive = (path: string) => currentPath.startsWith(path);

  const getNavCls = (active: boolean) =>
    active
      ? "bg-sidebar-accent text-sidebar-primary font-medium border-r-2 border-sidebar-primary"
      : "hover:bg-sidebar-accent/50 text-sidebar-foreground";

  return (
    <Sidebar
      className={`transition-all duration-300 ${collapsed ? "w-16" : "w-64"}`}
    >
      <SidebarContent className="bg-sidebar border-r border-sidebar-border">
        {/* Logo + Title */}
        <div className="p-4">
          <div className="flex items-center gap-3">
            <div className="h-8 w-8 bg-gradient-primary rounded-lg flex items-center justify-center shrink-0">
              <span className="text-primary-foreground font-bold text-sm">
                EP
              </span>
            </div>
            {!collapsed && (
              <h2 className="font-semibold text-sidebar-foreground">EatPot</h2>
            )}
          </div>
        </div>

        {/* Navigation */}
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu className="space-y-1 px-2">
              {navigationItems.map((item) => {
                const active = isActive(item.url);
                return (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton asChild>
                      <NavLink
                        to={item.url}
                        className={`flex items-center gap-3 px-3 py-2 rounded-lg transition-all duration-200 ${getNavCls(
                          active,
                        )}`}
                      >
                        <item.icon className="h-5 w-5 shrink-0" />
                        {!collapsed && (
                          <span className="truncate">{item.title}</span>
                        )}
                      </NavLink>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  );
}
