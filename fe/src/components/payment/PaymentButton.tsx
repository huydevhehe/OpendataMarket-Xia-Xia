"use client";

import { tr } from "@/lib/i18n";
import { useLanguage } from "@/context/LanguageContext";
import { useState } from "react";
import PaymentPopup, { type PayableDataset } from "./PaymentPopup";

export default function PaymentButton({ dataset, token }: { dataset: PayableDataset; token: string }) {
  useLanguage(); // vẽ lại khi đổi ngôn ngữ
    const [open, setOpen] = useState(false);

    const handleClose = (success?: boolean) => {
        setOpen(false);
        if (success) {
            window.location.href = "/history"; // chuyển đến lịch sử
        }
    };

    return (
        <>
            <button
                onClick={() => setOpen(true)}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg"
            >
                {tr("Thanh toán")}
            </button>

            <PaymentPopup 
                open={open}
                onClose={handleClose}
                dataset={dataset}
                userToken={token}
            />
        </>
    );
}
