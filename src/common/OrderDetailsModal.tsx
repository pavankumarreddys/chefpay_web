import React, { useState } from "react";
import { Printer } from "lucide-react";
import { printReceipt, isRunningInElectron } from "@/utils/electronPrinter";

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

const OrderDetailsModal: React.FC<{
  order: Order | null;
  onClose: () => void;
}> = ({ order, onClose }) => {
  const [isPrinting, setIsPrinting] = useState(false);
  const [printMessage, setPrintMessage] = useState<string | null>(null);

  if (!order) return null;

  const handlePrint = async () => {
    setIsPrinting(true);
    setPrintMessage(null);

    const result = await printReceipt({
      orderId: order.orderId,
      orderNo: order.orderNo,
      customerNumber: order.customerNumber,
      items: order.items.map((i) => ({ itemName: i.itemName, quantity: i.quantity })),
      amount: order.amount,
      time: order.time,
      date: order.date ? new Date(order.date).toLocaleDateString("en-IN") : undefined,
      paymentStatus: order.paymentStatus,
    });

    setIsPrinting(false);

    if (result.success) {
      setPrintMessage(isRunningInElectron() ? "✅ Printed successfully!" : "✅ Print dialog opened");
    } else {
      setPrintMessage(`❌ Print failed: ${result.error || "Unknown error"}`);
    }

    setTimeout(() => setPrintMessage(null), 4000);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "Completed":
        return "text-green-700 bg-green-100 dark:text-green-300 dark:bg-green-900/50";
      case "Pending":
        return "text-yellow-700 bg-yellow-100 dark:text-yellow-300 dark:bg-yellow-900/50";
      case "Processing":
        return "text-blue-700 bg-blue-100 dark:text-blue-300 dark:bg-blue-900/50";
      case "Placed":
        return "text-purple-700 bg-purple-100 dark:text-purple-300 dark:bg-purple-900/50";
      case "Cancelled":
        return "text-red-700 bg-red-100 dark:text-red-300 dark:bg-red-900/50";
      default:
        return "text-gray-700 bg-gray-100 dark:text-gray-300 dark:bg-gray-800";
    }
  };

  console.log("order", order);

  return (
    <div
      className="fixed inset-0 bg-black/50 backdrop-blur-sm flex justify-center items-center z-50 p-4"
      onClick={onClose}
    >
      <div
        className="bg-background rounded-2xl shadow-xl w-full max-w-3xl max-h-[90vh] overflow-y-auto border border-border"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-border">
          <h2 className="text-2xl font-bold text-foreground">
            Order #{order.orderId}
          </h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-accent rounded-lg transition-colors"
          >
            ✕
          </button>
        </div>

        {/* Order Summary */}
        <div className="p-6 space-y-6">
          <div className="bg-card rounded-xl p-4 border border-border">
            <h3 className="text-lg font-semibold text-foreground mb-4">
              Order Summary
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <p className="text-foreground">
                <span className="text-muted-foreground">Order ID:</span> {order.orderId}
              </p>
              <p className="text-foreground">
                <span className="text-muted-foreground">Time:</span>{" "}
                {order?.time}
              </p>
              <p className="text-foreground">
                <span className="text-muted-foreground">Status:</span>{" "}
                <span
                  className={`px-3 py-1 rounded-full text-sm font-semibold ${getStatusColor(
                    order.status
                  )}`}
                >
                  {order.status}
                </span>
              </p>
              {/* <p className="text-foreground">
                <span className="text-muted-foreground">Payment:</span>{" "}
                {order.paymentStatus}
              </p> */}
            </div>
            <p className="text-foreground font-bold text-lg mt-4">
              Total Amount: ₹{order.amount}
            </p>
          </div>

          {/* Customer Info */}
          <div className="bg-card rounded-xl p-4 border border-border">
            <h3 className="text-lg font-semibold text-foreground mb-4">
              Customer Info
            </h3>
            <p className="text-foreground">
              <span className="text-muted-foreground">Mobile:</span>{" "}
              {order.customerNumber}
            </p>
          </div>

          {/* Order Items */}
          <div>
            <h3 className="text-lg font-semibold text-foreground mb-4">
              Ordered Items
            </h3>
            <div className="bg-card border border-border rounded-lg overflow-hidden">
              <table className="w-full">
                <thead>
                  <tr className="text-muted-foreground text-sm">
                    <th className="px-4 py-2 text-left">Item</th>
                    <th className="px-4 py-2">Qty</th>
                    <th className="px-4 py-2">Name</th>
                  </tr>
                </thead>
                <tbody>
                  {order.items.map((item, idx) => (
                    <tr
                      key={idx}
                      className="border-t border-border hover:bg-accent"
                    >
                      <td className="px-4 py-2 flex items-center gap-3">
                        <img
                          src={item.image}
                          alt={item.itemName}
                          className="w-12 h-12 rounded-lg object-cover"
                        />
                        <div>
                          <p className="text-foreground">{item.itemName}</p>
                          <p className="text-xs text-muted-foreground">
                            {item.foodType}
                          </p>
                        </div>
                      </td>
                      <td className="px-4 py-2 text-center text-foreground">
                        {item.quantity}
                      </td>
                      <td className="px-4 py-2 text-center text-muted-foreground">
                        {item.categoryName}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between p-6 border-t border-border flex-wrap gap-3">
          {/* Print feedback message */}
          {printMessage && (
            <span className="text-sm font-medium text-foreground">{printMessage}</span>
          )}
          {!printMessage && <span />}

          <div className="flex items-center gap-3">
           

            <button
              onClick={onClose}
              className="px-6 py-2 text-sm font-medium text-foreground bg-secondary border border-border rounded-lg hover:bg-accent"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default OrderDetailsModal;
