export type Role = 'patient' | 'doctor' | 'admin';
export type User = { id: number; role: Role; name: string; email: string };
export type Status = 'requested' | 'confirmed' | 'in_progress' | 'completed' | 'cancelled' | 'no_show';

export type Department = {
  id: number; name: string; about: string; icon: string; duration_min: number; gap_min: number; notice_hours: number; window_days: number;
  needs_approval: boolean; question: string | null; preparation: string | null; active: boolean; doctors: number;
};
export type Hours = { weekday: number; start_time: string; end_time: string };
export type Leave = { id: number; start_date: string; end_date: string; note: string | null };
export type Doctor = {
  id: number; name: string; email?: string; department_id: number; department_name: string; specialization: string; qualifications: string; practising_since: number;
  fee: number; languages: string; bio: string; portrait: number | null; active: boolean; next_slot?: string | null; hours?: Hours[];
};
export type Day = { date: string; slots: string[]; closed: 'day_off' | 'leave' | 'full' | null };
export type Appointment = {
  id: number; ref: string; starts_at: string; ends_at: string; status: Status; reason: string; answer: string | null; cancel_note: string | null;
  patient_id: number; doctor_id: number; department_id: number; doctor_name: string; patient_name: string; specialization: string; portrait: number | null; fee: number;
  department_name: string; question: string | null; preparation: string | null; has_summary: boolean;
};
export type Medicine = { name: string; dose: string; duration: string };
export type SummaryText = { diagnosis: string; treatment: string; advice: string | null; medicines: Medicine[] };
export type Summary = SummaryText & {
  id: number; ref: string; starts_at: string; reason: string; patient_id: number; doctor_id: number; patient_name: string; doctor_name: string; portrait: number | null; department_name: string;
};
export type Medical = { blood_group: string | null; allergies: string | null; conditions: string | null; medicines: string | null };
export type Profile = Medical & {
  name: string; email: string; phone: string; dob: string; gender: string | null; address: string; emergency_name: string | null; emergency_phone: string | null; share_history: boolean;
};
export type Notice = { id: number; kind: 'booking' | 'reminder' | 'change' | 'cancellation' | 'record' | 'announcement'; title: string; body: string; link: string | null; read_at: string | null; created_at: string };
export type LogEntry = { id: number; action: string; detail?: string | null; created_at: string; actor_name: string | null; actor_role: Role | null; patient_name?: string | null };
