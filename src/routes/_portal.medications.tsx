import { createFileRoute } from '@tanstack/react-router';
import { MedicationAssistant } from '../components/MedicationAssistant';

export const Route = createFileRoute('/_portal/medications')({
  component: MedicationAssistant,
});
