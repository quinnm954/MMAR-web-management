import { createContext, lazy, Suspense, useCallback, useContext, useMemo, useState, ReactNode } from 'react';
import { BrainCircuit } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/useAuth';
import { canUseMechanic } from '@/lib/masterMechanic';

// Loaded on first open so the public website never downloads the assistant.
const MasterMechanicDrawer = lazy(() => import('./MasterMechanicDrawer'));

interface Ctx { openMechanic: (opts?: { appointmentId?: string | null }) => void; available: boolean }
const MechanicContext = createContext<Ctx>({ openMechanic: () => {}, available: false });

export const useMasterMechanic = () => useContext(MechanicContext);

export const MasterMechanicProvider = ({ children }: { children: ReactNode }) => {
  const { roles } = useAuth();
  const available = canUseMechanic(roles);
  const [open, setOpen] = useState(false);
  const [everOpened, setEverOpened] = useState(false);
  const [appointmentId, setAppointmentId] = useState<string | null>(null);
  const openMechanic = useCallback((opts?: { appointmentId?: string | null }) => {
    setAppointmentId(opts?.appointmentId ?? null);
    setEverOpened(true);
    setOpen(true);
  }, []);
  const value = useMemo(() => ({ openMechanic, available }), [openMechanic, available]);
  return (
    <MechanicContext.Provider value={value}>
      {children}
      {available && everOpened && (
        <Suspense fallback={null}>
          <MasterMechanicDrawer open={open} onOpenChange={setOpen} appointmentId={appointmentId} />
        </Suspense>
      )}
    </MechanicContext.Provider>
  );
};

/** Opens the assistant; pass appointmentId to attach the work order's vehicle and fault codes. */
export const MasterMechanicButton = ({ appointmentId, variant = 'nav', className = '' }: { appointmentId?: string | null; variant?: 'nav' | 'job'; className?: string }) => {
  const { openMechanic, available } = useMasterMechanic();
  if (!available) return null;
  if (variant === 'job') {
    return (
      <Button type="button" variant="outline" size="sm" className={`min-h-11 border-accent/50 text-accent hover:bg-accent/10 hover:text-accent ${className}`} onClick={() => openMechanic({ appointmentId })}>
        <BrainCircuit className="h-4 w-4 mr-1.5" /> Ask Master Mechanic
      </Button>
    );
  }
  return (
    <Button type="button" variant="ghost" size="sm" title="AI Master Mechanic" aria-label="Open AI Master Mechanic" className={`text-accent hover:text-accent ${className}`} onClick={() => openMechanic()}>
      <BrainCircuit className="h-4 w-4 lg:mr-1.5" /><span className="hidden lg:inline">Master Mechanic</span>
    </Button>
  );
};
