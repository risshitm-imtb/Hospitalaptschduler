import { useState } from 'react';
import { api } from '../services/api';
import { useAction } from '../hooks/useApi';
import { longDate, time } from '../utils/format';
import type { Appointment } from '../types';
import { SlotPicker } from './SlotPicker';
import { useToast } from './Toast';
import { Button, Dialog, DialogActions, FormError, TextArea } from './ui';

type Props = { visit: Appointment; staff?: boolean; onClose: () => void; onDone: () => void };

export function MoveDialog({ visit, onClose, onDone }: Props) {
  const [slot, setSlot] = useState(''), act = useAction(), toast = useToast();
  const [round, setRound] = useState(0);
  const save = async () => {
    const err = await act.run(async () => {
      const a = await api<Appointment>(`/appointments/${visit.id}/reschedule`, 'POST', { startsAt: slot });
      toast(a.status === 'requested' ? 'New time requested. We will confirm it soon.' : 'Appointment moved.'); onDone();
    });
    if (err?.status === 409) { setSlot(''); setRound(r => r + 1); }
  };
  return (
    <Dialog open onClose={onClose} title="Choose a new time" wide>
      <p className="mb-5 text-muted">{visit.doctor_name}, currently {longDate(visit.starts_at)} at {time(visit.starts_at)}. Your current time is kept until you save.</p>
      <FormError>{act.error}</FormError>
      <div className="mt-4"><SlotPicker key={round} doctorId={visit.doctor_id} moving={visit.id} current={visit.starts_at} value={slot} onPick={setSlot} /></div>
      <DialogActions><Button look="secondary" onClick={onClose}>Keep current time</Button><Button disabled={!slot} busy={act.busy} onClick={save}>{slot ? `Move to ${time(slot)}` : 'Choose a time'}</Button></DialogActions>
    </Dialog>
  );
}

export function CancelDialog({ visit, staff, onClose, onDone }: Props) {
  const [note, setNote] = useState(''), act = useAction(), toast = useToast();
  const save = () => act.run(async () => { await api(`/appointments/${visit.id}/cancel`, 'POST', { note }); toast('Appointment cancelled.'); onDone(); });
  return (
    <Dialog open onClose={onClose} title="Cancel this appointment?">
      <p className="mb-5">{staff ? `${visit.patient_name} with ${visit.doctor_name}` : visit.doctor_name}, {longDate(visit.starts_at)} at {time(visit.starts_at)}. The time will be offered to someone else.</p>
      <TextArea label={staff ? 'Message to the patient' : 'Reason'} optional value={note} onChange={setNote} maxLength={300} error={act.fields.note} />
      <div className="mt-4"><FormError>{act.error}</FormError></div>
      <DialogActions><Button look="secondary" onClick={onClose}>Keep appointment</Button><Button look="danger" busy={act.busy} onClick={save}>Cancel appointment</Button></DialogActions>
    </Dialog>
  );
}
