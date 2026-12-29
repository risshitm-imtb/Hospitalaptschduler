import { HoursEditor } from '../../components/HoursEditor';
import { PageHeader } from '../../components/ui';
import { useTitle } from '../../hooks/useTitle';
export function Availability() { useTitle('My hours'); return <div className="max-w-3xl"><PageHeader title="My hours" intro="Set when patients can book you, and when you are away." /><HoursEditor base="/doctor/me" /></div>; }
