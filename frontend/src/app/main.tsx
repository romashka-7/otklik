import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/index.css'
import App from './App.tsx'
import {QueryClientProvider} from "@tanstack/react-query";
import {queryClient} from "@/shared/api";
import {SessionProvider} from "@/app/providers/SessionProvider.tsx";

const enabledMocks = async () => {
  if (import.meta.env.VITE_USE_MOCKS !== 'true') return

  const { worker } = await import('./mocks/browser.ts')

  await worker.start({
    onUnhandledFrame: 'bypass'
  })
}

enabledMocks().then(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <SessionProvider>
          <App />
        </SessionProvider>
        {/*<App />*/}
      </QueryClientProvider>
    </StrictMode>,
  )
})


