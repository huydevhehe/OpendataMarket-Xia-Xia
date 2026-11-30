import { render, screen, waitFor } from "@testing-library/react";
import React from "react";
import { describe, expect, it, vi } from "vitest";
import PaymentPopup from "./PaymentPopup";

vi.mock("@/components/ui/dialog", () => ({
  Dialog: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  DialogContent: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  DialogHeader: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  DialogTitle: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock("@/components/ui/button", () => ({
  Button: ({ children, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) => (
    <button {...props}>{children}</button>
  ),
}));

vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

describe("PaymentPopup", () => {
  it("hiển thị số dư từ response wallet của API", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ wallet: { balance: 1200 } }),
      }),
    );

    render(
      <PaymentPopup
        open
        onClose={vi.fn()}
        dataset={{ dataset_id: "dataset-1", title: "Dataset", price_vnd: 500 }}
        userToken="token"
      />,
    );

    await waitFor(() => {
      expect(screen.getByText("NT$ 1,200 元")).toBeTruthy();
      expect(screen.getByText("NT$ 700 元")).toBeTruthy();
    });
  });
});
