import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-3 left-3 z-[65] flex items-center gap-1.5 rounded-sm border border-amber-400/50 bg-[#1f1606]/95 px-2.5 py-1 text-[11px] font-semibold text-amber-200 shadow-lg">
      <WifiOff className="h-3.5 w-3.5 text-amber-300" />
      <span>Offline Mode — Playing from local cache</span>
    </div>
  );
}
