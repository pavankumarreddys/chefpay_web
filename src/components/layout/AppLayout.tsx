import { ReactNode } from "react";
import { SidebarProvider } from "@/components/ui/sidebar";
import { AppHeader } from "./AppHeader";
import { AppSidebar } from "./AppSidebar";
import { AppFooter } from "./AppFooter";

interface AppLayoutProps {
  children: ReactNode;
}

export function AppLayout({ children }: AppLayoutProps) {
  return (
    <SidebarProvider>
      <div className="relative min-h-screen flex w-full bg-background">
        {/* Sidebar – always present (collapses to icon mode or hidden on mobile) */}
        <AppSidebar />

        {/* Main content area */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Header */}
          <AppHeader />

          {/* Scrollable main content */}
          <main className="flex-1 overflow-auto p-4 sm:p-6">
            <div className="max-w-7xl mx-auto w-full">
              {children}
            </div>
          </main>

          {/* Footer */}
          <AppFooter />
        </div>
      </div>
    </SidebarProvider>
  );
}