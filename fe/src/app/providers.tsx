'use client';

import { Router } from "wouter";
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';
import { LanguageProvider } from "@/context/LanguageContext";
import { setupApiClient } from "@/lib/session";

setupApiClient();

export default function Providers({ children }: { children: React.ReactNode }) {
    const [queryClient] = useState(() => new QueryClient());

    return (
        <QueryClientProvider client={queryClient}>
            <LanguageProvider>
                <Router>{children}</Router>
            </LanguageProvider>
        </QueryClientProvider>
    );
}
